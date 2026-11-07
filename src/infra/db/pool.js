/**
 * PostgreSQL connection pool, automatic SQLite dev fallback adapter,
 * database initialization lifecycle, and health check probes.
 *
 * @module src/infra/db/pool
 */
'use strict';

const { Pool, types } = require('pg');
const {
  LEGACY_SQLITE_PATH,
  DEFAULT_PG_POOL_MAX,
  MIN_PG_POOL_MAX,
  MAX_PG_POOL_MAX,
  PG_IDLE_TIMEOUT_MS,
  PG_CONN_TIMEOUT_MS,
  PG_QUERY_TIMEOUT_MS,
  DATABASE_URL,
  DB_PATH,
  useSsl,
  verifySslCert
} = require('./db-config');
const {
  SCHEMA_SQL,
  SQLITE_FALLBACK_SCHEMA_SQL,
  retireLegacySqliteAfterPgReady,
  canUseLocalSqliteFallback
} = require('./schema-migration');
const { migrateFromLegacySqliteIfNeeded } = require('./sqlite-migration');

/** PostgreSQL BIGINT / INT8 OID (20) */
const PG_INT8_OID = 20;

/** Minimum interval between logged PostgreSQL pool errors */
const PG_ERROR_THROTTLE_MS = 15000;

/** Default database initialization retry count and delay */
const DEFAULT_INIT_RETRIES = 15;
const DEFAULT_INIT_RETRY_DELAY_MS = 1800;

// Parse PostgreSQL INT8 / BIGINT (OID 20) into JS Number safely
types.setTypeParser(PG_INT8_OID, (val) => (val === null ? null : Number(val)));

/** Underlying node-postgres Pool instance */
const pgPool = new Pool({
  connectionString: DATABASE_URL,
  max: Math.min(
    MAX_PG_POOL_MAX,
    Math.max(MIN_PG_POOL_MAX, Number(process.env.PG_POOL_MAX) || DEFAULT_PG_POOL_MAX)
  ),
  idleTimeoutMillis: PG_IDLE_TIMEOUT_MS,
  connectionTimeoutMillis: PG_CONN_TIMEOUT_MS,
  query_timeout: PG_QUERY_TIMEOUT_MS,
  statement_timeout: PG_QUERY_TIMEOUT_MS,
  ...(useSsl ? { ssl: { rejectUnauthorized: verifySslCert } } : {})
});

/** Mutable connection & fallback state */
const poolState = {
  sqliteFallbackDb: null,
  pgConnected: false,
  lastPgErrorAt: 0,
  onAfterInitSeed: null
};

pgPool.on('error', (err) => {
  const now = Date.now();
  if (now - poolState.lastPgErrorAt > PG_ERROR_THROTTLE_MS) {
    poolState.lastPgErrorAt = now;
    process.stderr.write(` ⚠️ [PostgreSQL Pool Error]: ${(err && err.message) || err}\n`);
  }
});

/**
 * Executes a parameterized PostgreSQL-flavored query against the local SQLite fallback DB.
 *
 * @param {object} sqliteDb - `DatabaseSync` instance
 * @param {string} sql - SQL query with `$1, $2` placeholders
 * @param {unknown[]} params - Query parameter values
 * @returns {{ rows: object[], rowCount: number }} Query result compatible with `pg`
 */
function executeSqliteFallbackQuery(sqliteDb, sql, params = []) {
  const expandedParams = [];
  const sqliteSql = String(sql)
    .replace(/::jsonb/gi, '')
    .replace(/\bILIKE\b/gi, 'LIKE')
    .replace(/\$(\d+)/g, (_m, idxStr) => {
      const val = params[Number(idxStr) - 1];
      expandedParams.push(val === undefined ? null : val);
      return '?';
    });
  const stmt = sqliteDb.prepare(sqliteSql);
  const returnsRows =
    /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sqliteSql) || /\bRETURNING\b/i.test(sqliteSql);
  if (returnsRows) {
    const rows = stmt.all(...expandedParams).map((r) => ({ ...r }));
    return { rows, rowCount: rows.length };
  }
  const info = stmt.run(...expandedParams);
  return { rows: [], rowCount: Number(info.changes) || 0 };
}

/** Unified database pool facade supporting PostgreSQL and dev SQLite fallback */
const pool = {
  get totalCount() {
    return poolState.sqliteFallbackDb ? 1 : pgPool.totalCount;
  },
  get idleCount() {
    return poolState.sqliteFallbackDb ? 1 : pgPool.idleCount;
  },
  get waitingCount() {
    return poolState.sqliteFallbackDb ? 0 : pgPool.waitingCount;
  },
  connect: (...args) => pgPool.connect(...args),
  end: (...args) => pgPool.end(...args),
  on: (...args) => pgPool.on(...args),
  async query(sql, params = []) {
    if (!poolState.sqliteFallbackDb) {
      return pgPool.query(sql, params);
    }
    return executeSqliteFallbackQuery(poolState.sqliteFallbackDb, sql, params);
  }
};

/**
 * Registers a post-initialization seed/cleanup hook invoked after schema setup.
 *
 * @param {Function} fn - Async hook function
 */
function registerAfterInitSeedHook(fn) {
  poolState.onAfterInitSeed = typeof fn === 'function' ? fn : null;
}

/**
 * Runs the registered post-initialization seed/cleanup hook if present.
 *
 * @returns {Promise<void>}
 */
async function runAfterInitSeedHook() {
  if (poolState.onAfterInitSeed) {
    await poolState.onAfterInitSeed();
  }
}

/**
 * Attempts to initialize the local SQLite fallback database during development.
 *
 * @returns {Promise<boolean>} True if SQLite fallback initialized
 */
async function tryActivateSqliteFallback() {
  try {
    const { DatabaseSync } = require('node:sqlite');
    const sqliteDb = new DatabaseSync(LEGACY_SQLITE_PATH);
    sqliteDb.function('lower', { deterministic: true }, (v) =>
      v === null || v === undefined ? null : String(v).toLowerCase()
    );
    sqliteDb.exec(SQLITE_FALLBACK_SCHEMA_SQL);
    poolState.sqliteFallbackDb = sqliteDb;
    await runAfterInitSeedHook();
    process.stdout.write(
      ` 💾 [Database Fallback] PostgreSQL (${DB_PATH}) chưa bật -> Tự động dùng SQLite cục bộ (${LEGACY_SQLITE_PATH})\n`
    );
    return true;
  } catch (sqliteErr) {
    process.stderr.write(` ⚠️ [SQLite Fallback Error]: ${sqliteErr.message || sqliteErr}\n`);
    return false;
  }
}

/**
 * Initializes the PostgreSQL connection and schema, migrating legacy SQLite if needed.
 *
 * @param {object} [options={}] - Retry configuration (`{ maxRetries, retryDelayMs }`)
 * @returns {Promise<boolean>} True once initialized
 */
async function initDatabase({
  maxRetries = Number(process.env.DB_INIT_MAX_RETRIES) || DEFAULT_INIT_RETRIES,
  retryDelayMs = Number(process.env.DB_INIT_RETRY_DELAY_MS) || DEFAULT_INIT_RETRY_DELAY_MS
} = {}) {
  let lastErr = null;
  const safeMaxRetries = Math.max(1, Number(maxRetries) || DEFAULT_INIT_RETRIES);
  const devFallbackThreshold = Math.min(2, safeMaxRetries);

  for (let attempt = 1; attempt <= safeMaxRetries; attempt++) {
    try {
      await pgPool.query('SELECT 1');
      poolState.sqliteFallbackDb = null;
      poolState.pgConnected = true;
      await pgPool.query(SCHEMA_SQL);
      await migrateFromLegacySqliteIfNeeded(pool);
      retireLegacySqliteAfterPgReady();
      await runAfterInitSeedHook();
      process.stdout.write(
        ` 🐘 [PostgreSQL] Đã kết nối & khởi tạo schema thành công (${DB_PATH})\n`
      );
      return true;
    } catch (err) {
      lastErr = err;
      poolState.pgConnected = false;

      if (attempt >= devFallbackThreshold && canUseLocalSqliteFallback(err)) {
        const activated = await tryActivateSqliteFallback();
        if (activated) return true;
      }

      if (attempt < safeMaxRetries) {
        process.stderr.write(
          ` ⏳ [PostgreSQL] Đang chờ kết nối DB (lần ${attempt}/${safeMaxRetries}): ${err.code || err.message}...\n`
        );
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }
  }
  const errReason = (lastErr && (lastErr.message || lastErr.code)) || 'Unknown error';
  throw new Error(`Không thể kết nối tới PostgreSQL tại ${DB_PATH}: ${errReason}`);
}

/**
 * Closes the active SQLite fallback handle if open.
 */
function closeSqliteFallbackSafe() {
  if (!poolState.sqliteFallbackDb) return;
  try {
    poolState.sqliteFallbackDb.close();
  } catch (_err) {
    // Ignore SQLite close error
  }
  poolState.sqliteFallbackDb = null;
}

/**
 * Closes all active database connections (SQLite fallback and PostgreSQL pool).
 *
 * @returns {Promise<void>}
 */
async function closeDatabase() {
  poolState.pgConnected = false;
  closeSqliteFallbackSafe();
  try {
    await pgPool.end();
  } catch (_err) {
    // Ignore pool end error if already closed
  }
}

/**
 * Builds the health check report when running on the local SQLite fallback engine.
 *
 * @param {object} sqliteDb - Active `DatabaseSync` instance
 * @returns {object} Health snapshot
 */
function getSqliteFallbackHealth(sqliteDb) {
  try {
    const t0 = performance.now();
    sqliteDb.prepare('SELECT 1').get();
    const pingMs = Number((performance.now() - t0).toFixed(2));
    return {
      engine: 'sqlite-local-fallback',
      connected: true,
      url: LEGACY_SQLITE_PATH,
      pingMs,
      poolTotal: 1,
      poolIdle: 1,
      poolWaiting: 0
    };
  } catch (err) {
    return {
      engine: 'sqlite-local-fallback',
      connected: false,
      url: LEGACY_SQLITE_PATH,
      error: err.message
    };
  }
}

/**
 * Probes the active database (PostgreSQL or SQLite fallback) and returns health metrics.
 *
 * @returns {Promise<object>} Database health report
 */
async function getPostgresHealth() {
  if (poolState.sqliteFallbackDb) {
    return getSqliteFallbackHealth(poolState.sqliteFallbackDb);
  }
  try {
    const t0 = performance.now();
    await pgPool.query('SELECT 1');
    const pingMs = Number((performance.now() - t0).toFixed(2));
    poolState.pgConnected = true;
    return {
      engine: 'postgresql',
      connected: true,
      url: DB_PATH,
      pingMs,
      poolTotal: pgPool.totalCount,
      poolIdle: pgPool.idleCount,
      poolWaiting: pgPool.waitingCount
    };
  } catch (err) {
    poolState.pgConnected = false;
    return {
      engine: 'postgresql',
      connected: false,
      url: DB_PATH,
      error: err.code || err.message
    };
  }
}

module.exports = {
  pool,
  registerAfterInitSeedHook,
  initDatabase,
  closeDatabase,
  getPostgresHealth
};
