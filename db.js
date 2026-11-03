require('./env');
const fs = require('fs');
const path = require('path');
const { Pool, types } = require('pg');
const {
  cacheGetJson,
  cacheSetJson,
  cacheDel,
  cacheDelByPrefix
} = require('./redis_cache');

// ============================================================================
// POSTGRESQL + REDIS CACHE DATA LAYER (nha-tho-web)
// ============================================================================

// Parse PostgreSQL INT8 / BIGINT (OID 20) into JS Number safely (timestamps, counts, VND amounts)
types.setTypeParser(20, (val) => (val === null ? null : Number(val)));

const DATA_DIR = path.resolve(process.env.NHA_THO_DATA_DIR || path.join(__dirname, 'data'));
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const LEGACY_SQLITE_PATH = path.join(DATA_DIR, 'web_church.sqlite');
const RETIRED_SQLITE_PATH = `${LEGACY_SQLITE_PATH}.migrated`;
const PG_MIGRATED_SENTINEL_PATH = path.join(DATA_DIR, '.pg_migrated_v1');
const SETTINGS_JSON_PATH = path.join(DATA_DIR, 'settings.json');

function buildDatabaseUrl() {
  if (process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim()) {
    return String(process.env.DATABASE_URL).trim();
  }
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'nhatho');
  const rawPass = String(process.env.POSTGRES_PASSWORD || '');
  const passPart = rawPass ? `:${encodeURIComponent(rawPass)}` : '';
  const host = process.env.POSTGRES_HOST || '127.0.0.1';
  const port = Number(process.env.POSTGRES_PORT || process.env.PG_HOST_PORT || 5438);
  const dbName = encodeURIComponent(process.env.POSTGRES_DB || 'nha_tho_web');
  return `postgresql://${user}${passPart}@${host}:${port}/${dbName}`;
}

/**
 * Formula-injection-safe RFC 4180 CSV cell formatter.
 * Prefixes string values whose raw or left-trimmed text begins with
 * `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading single quote `'`.
 */
function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  let str = String(val);
  let formulaEscaped = false;
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
    formulaEscaped = true;
  }
  if (formulaEscaped || /[",;\t\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function maskDatabaseUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.password) u.password = '***';
    return u.toString();
  } catch (_e) {
    return 'postgresql://***';
  }
}

const DATABASE_URL = buildDatabaseUrl();
const DB_PATH = maskDatabaseUrl(DATABASE_URL);

const useSsl =
  process.env.DATABASE_SSL === '1' ||
  process.env.DATABASE_SSL === 'true' ||
  process.env.PGSSLMODE === 'require' ||
  /[?&]sslmode=require/i.test(DATABASE_URL);

const VI_DATETIME_FMT = new Intl.DateTimeFormat('vi-VN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

function formatViDateTime(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  return VI_DATETIME_FMT.format(new Date(num));
}

const pgPool = new Pool({
  connectionString: DATABASE_URL,
  max: Math.min(50, Math.max(2, Number(process.env.PG_POOL_MAX) || 15)),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  query_timeout: 10000,
  statement_timeout: 10000,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {})
});

let sqliteFallbackDb = null;
let pgConnected = false;
let lastPgErrorAt = 0;

pgPool.on('error', (err) => {
  const now = Date.now();
  if (now - lastPgErrorAt > 15000) {
    lastPgErrorAt = now;
    console.error(' ⚠️ [PostgreSQL Pool Error]:', err.message || err);
  }
});

const pool = {
  get totalCount() {
    return sqliteFallbackDb ? 1 : pgPool.totalCount;
  },
  get idleCount() {
    return sqliteFallbackDb ? 1 : pgPool.idleCount;
  },
  get waitingCount() {
    return sqliteFallbackDb ? 0 : pgPool.waitingCount;
  },
  connect: (...args) => pgPool.connect(...args),
  end: (...args) => pgPool.end(...args),
  on: (...args) => pgPool.on(...args),
  async query(sql, params = []) {
    if (!sqliteFallbackDb) {
      return pgPool.query(sql, params);
    }
    const expandedParams = [];
    const sqliteSql = String(sql)
      .replace(/::jsonb/gi, '')
      .replace(/\bILIKE\b/gi, 'LIKE')
      .replace(/\$(\d+)/g, (_m, idxStr) => {
        const val = params[Number(idxStr) - 1];
        expandedParams.push(val === undefined ? null : val);
        return '?';
      });
    const stmt = sqliteFallbackDb.prepare(sqliteSql);
    const returnsRows =
      /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sqliteSql) || /\bRETURNING\b/i.test(sqliteSql);
    if (returnsRows) {
      const rows = stmt.all(...expandedParams).map((r) => ({ ...r }));
      return { rows, rowCount: rows.length };
    }
    const info = stmt.run(...expandedParams);
    return { rows: [], rowCount: Number(info.changes) || 0 };
  }
};

const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS web_chat_messages (
    id BIGSERIAL PRIMARY KEY,
    player_id VARCHAR(64) NOT NULL,
    nickname VARCHAR(64) NOT NULL,
    gender VARCHAR(16) DEFAULT 'male',
    outfit_id INTEGER DEFAULT 0,
    message TEXT NOT NULL,
    msg_type VARCHAR(24) DEFAULT 'chat',
    created_at BIGINT NOT NULL
  );

  DROP INDEX IF EXISTS idx_web_chat_created_at;
  DROP INDEX IF EXISTS idx_web_chat_nickname;

  CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(120) PRIMARY KEY,
    value_json JSONB NOT NULL,
    updated_at BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(120) NOT NULL UNIQUE,
    password_salt VARCHAR(128) NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'admin',
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_admin_users_username_lower ON admin_users (LOWER(username));

  CREATE TABLE IF NOT EXISTS admin_sessions (
    session_hash VARCHAR(128) PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    username VARCHAR(120) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'admin',
    csrf_token VARCHAR(128) NOT NULL,
    ip VARCHAR(96) DEFAULT '',
    user_agent VARCHAR(256) DEFAULT '',
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON admin_sessions(user_id);

  CREATE TABLE IF NOT EXISTS web_donations (
    id BIGSERIAL PRIMARY KEY,
    player_id VARCHAR(64) DEFAULT '',
    donor_name VARCHAR(64) NOT NULL,
    amount BIGINT NOT NULL DEFAULT 0,
    message VARCHAR(200) DEFAULT '',
    transfer_code VARCHAR(64) DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    ip_hash VARCHAR(64) DEFAULT '',
    created_at BIGINT NOT NULL,
    approved_at BIGINT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_web_donations_status_amount
    ON web_donations(status, amount DESC, approved_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_donations_status_recent
    ON web_donations(status, approved_at DESC, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_donations_client_pending
    ON web_donations(status, player_id, ip_hash);
  CREATE INDEX IF NOT EXISTS idx_web_donations_approved_coalesce
    ON web_donations ((COALESCE(approved_at, created_at)) DESC, id DESC) WHERE status = 'approved';
  CREATE INDEX IF NOT EXISTS idx_web_donations_approved_donor_key
    ON web_donations ((LOWER(TRIM(donor_name))), (COALESCE(approved_at, created_at)) DESC, id DESC) WHERE status = 'approved';
  CREATE INDEX IF NOT EXISTS idx_web_donations_pending_ip
    ON web_donations (ip_hash) WHERE status = 'pending';

  CREATE TABLE IF NOT EXISTS web_confessions (
    id BIGSERIAL PRIMARY KEY,
    session_key VARCHAR(64) NOT NULL UNIQUE,
    player_id VARCHAR(64) NOT NULL,
    nickname VARCHAR(64) NOT NULL,
    gender VARCHAR(16) DEFAULT 'male',
    confession_text TEXT DEFAULT '',
    priest_advice TEXT DEFAULT '',
    penance_prayer VARCHAR(120) DEFAULT '',
    penance_completed INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'active',
    transcript_json TEXT DEFAULT '[]',
    ip_hash VARCHAR(64) DEFAULT '',
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_web_confessions_created_at
    ON web_confessions(created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_confessions_status
    ON web_confessions(status, created_at DESC);

  CREATE TABLE IF NOT EXISTS web_traffic_metrics (
    bucket_ts BIGINT PRIMARY KEY,
    real_online INTEGER NOT NULL DEFAULT 0,
    peak_real INTEGER NOT NULL DEFAULT 0,
    total_entities INTEGER NOT NULL DEFAULT 0,
    waiting_queue INTEGER NOT NULL DEFAULT 0,
    unique_joins INTEGER NOT NULL DEFAULT 0,
    updated_at BIGINT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS web_good_deeds (
    id BIGSERIAL PRIMARY KEY,
    player_id VARCHAR(64) DEFAULT '',
    author_name VARCHAR(64) NOT NULL,
    story VARCHAR(320) NOT NULL,
    image_file VARCHAR(180) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    ip_hash VARCHAR(64) NOT NULL,
    created_at BIGINT NOT NULL,
    approved_at BIGINT DEFAULT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_status_approved
    ON web_good_deeds(status, approved_at DESC, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_ip_hash
    ON web_good_deeds(ip_hash);
`;

async function migrateFromLegacySqliteIfNeeded() {
  const checkRes = await pool.query(
    `SELECT value_json FROM app_settings WHERE key = 'sqlite_migrated_v1' LIMIT 1`
  );
  if (checkRes.rowCount > 0) {
    return { migrated: false, reason: 'already_migrated' };
  }

  if (!fs.existsSync(LEGACY_SQLITE_PATH)) {
    await pool.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ('sqlite_migrated_v1', $1::jsonb, $2)
       ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify({ migratedAt: Date.now(), source: 'fresh_postgres' }), Date.now()]
    );
    return { migrated: false, reason: 'no_sqlite_file' };
  }

  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch (_e) {
    return { migrated: false, reason: 'node_sqlite_unavailable' };
  }

  let sqliteDb = null;
  let pgClient = null;
  try {
    sqliteDb = new DatabaseSync(LEGACY_SQLITE_PATH);
    const hasTable = (tbl) => {
      const row = sqliteDb
        .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
        .get(tbl);
      return Boolean(row && row.name);
    };

    const settingsRows = hasTable('app_settings')
      ? sqliteDb.prepare(`SELECT key, value_json, updated_at FROM app_settings`).all()
      : [];
    const adminRows = hasTable('admin_users')
      ? sqliteDb
          .prepare(
            `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
             FROM admin_users ORDER BY id ASC`
          )
          .all()
      : [];
    const sessionRows = hasTable('admin_sessions')
      ? sqliteDb
          .prepare(
            `SELECT session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
             FROM admin_sessions WHERE expires_at > ?`
          )
          .all(Date.now())
      : [];
    const chatRows = hasTable('web_chat_messages')
      ? sqliteDb
          .prepare(
            `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
             FROM web_chat_messages ORDER BY id ASC`
          )
          .all()
      : [];
    const donationRows = hasTable('web_donations')
      ? sqliteDb
          .prepare(
            `SELECT id, player_id, donor_name, amount, message, transfer_code, status, ip_hash, created_at, approved_at
             FROM web_donations ORDER BY id ASC`
          )
          .all()
      : [];

    pgClient = await pool.connect();
    await pgClient.query('BEGIN');

    for (const s of settingsRows) {
      let jsonPayload = '{}';
      try {
        const parsed = JSON.parse(s.value_json);
        jsonPayload = JSON.stringify(parsed);
      } catch (_e) {
        jsonPayload = JSON.stringify(String(s.value_json || ''));
      }
      await pgClient.query(
        `INSERT INTO app_settings (key, value_json, updated_at)
         VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (key) DO NOTHING`,
        [String(s.key), jsonPayload, Number(s.updated_at) || Date.now()]
      );
    }

    for (const u of adminRows) {
      await pgClient.query(
        `INSERT INTO admin_users (id, username, password_salt, password_hash, role, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT DO NOTHING`,
        [
          Number(u.id),
          String(u.username).trim(),
          String(u.password_salt),
          String(u.password_hash),
          String(u.role || 'admin'),
          Number(u.created_at) || Date.now(),
          Number(u.updated_at) || Date.now()
        ]
      );
    }
    await pgClient.query(
      `SELECT setval(
         pg_get_serial_sequence('admin_users', 'id'),
         COALESCE((SELECT MAX(id) FROM admin_users), 1),
         (SELECT COUNT(*) > 0 FROM admin_users)
       )`
    );

    for (const sess of sessionRows) {
      await pgClient.query(
        `INSERT INTO admin_sessions (
           session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
         )
         SELECT $1, id, $3, $4, $5, $6, $7, $8, $9
         FROM admin_users WHERE id = $2
         ON CONFLICT (session_hash) DO NOTHING`,
        [
          String(sess.session_hash),
          Number(sess.user_id),
          String(sess.username),
          String(sess.role || 'admin'),
          String(sess.csrf_token),
          String(sess.ip || '').slice(0, 96),
          String(sess.user_agent || '').slice(0, 256),
          Number(sess.created_at) || Date.now(),
          Number(sess.expires_at)
        ]
      );
    }

    for (const c of chatRows) {
      await pgClient.query(
        `INSERT INTO web_chat_messages (
           id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          Number(c.id),
          String(c.player_id || '').slice(0, 64),
          String(c.nickname || 'Giáo dân').slice(0, 64),
          c.gender === 'female' ? 'female' : 'male',
          Number(c.outfit_id) || 0,
          String(c.message || ''),
          String(c.msg_type || 'chat').slice(0, 24),
          Number(c.created_at) || Date.now()
        ]
      );
    }
    await pgClient.query(
      `SELECT setval(
         pg_get_serial_sequence('web_chat_messages', 'id'),
         COALESCE((SELECT MAX(id) FROM web_chat_messages), 1),
         (SELECT COUNT(*) > 0 FROM web_chat_messages)
       )`
    );

    for (const d of donationRows) {
      await pgClient.query(
        `INSERT INTO web_donations (
           id, player_id, donor_name, amount, message, transfer_code, status, ip_hash, created_at, approved_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          Number(d.id),
          String(d.player_id || '').slice(0, 64),
          String(d.donor_name || 'Giáo dân').slice(0, 64),
          Math.max(0, Number(d.amount) || 0),
          String(d.message || '').slice(0, 200),
          String(d.transfer_code || '').slice(0, 64),
          String(d.status || 'pending').slice(0, 24),
          String(d.ip_hash || '').slice(0, 64),
          Number(d.created_at) || Date.now(),
          d.approved_at ? Number(d.approved_at) : null
        ]
      );
    }
    await pgClient.query(
      `SELECT setval(
         pg_get_serial_sequence('web_donations', 'id'),
         COALESCE((SELECT MAX(id) FROM web_donations), 1),
         (SELECT COUNT(*) > 0 FROM web_donations)
       )`
    );

    const summary = {
      migratedAt: Date.now(),
      source: path.basename(LEGACY_SQLITE_PATH),
      counts: {
        settings: settingsRows.length,
        admins: adminRows.length,
        sessions: sessionRows.length,
        chats: chatRows.length,
        donations: donationRows.length
      }
    };

    await pgClient.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ('sqlite_migrated_v1', $1::jsonb, $2)
       ON CONFLICT (key) DO UPDATE SET
         value_json = EXCLUDED.value_json,
         updated_at = EXCLUDED.updated_at`,
      [JSON.stringify(summary), Date.now()]
    );

    await pgClient.query('COMMIT');
    console.log(
      ` 🔄 [Migration] Đã chuyển dữ liệu từ SQLite sang PostgreSQL: ` +
        `${adminRows.length} Admin, ${chatRows.length} Chat, ${donationRows.length} Công ích`
    );
    return { migrated: true, ...summary };
  } catch (err) {
    if (pgClient) {
      try {
        await pgClient.query('ROLLBACK');
      } catch (_e) {}
    }
    console.warn(' ⚠️ [Migration] Bỏ qua migrate SQLite cũ:', err.message || err);
    return { migrated: false, error: err.message || String(err) };
  } finally {
    if (pgClient) pgClient.release();
    if (sqliteDb) {
      try {
        sqliteDb.close();
      } catch (_e) {}
    }
  }
}

async function seedInitialDonationsIfNeeded() {
  // Never seed fake/sample or AI bot donations so Bảng Công Ích always shows 100% real user numbers!
  // Also purge any legacy seeded rows (seed_1, seed_2, CONGICH101, CONGICH102) or bot_* / npc_* rows.
  await pool.query(
    `DELETE FROM web_donations
     WHERE player_id IN ('seed_1', 'seed_2')
        OR transfer_code IN ('CONGICH101', 'CONGICH102')
        OR player_id LIKE 'bot_%'
        OR player_id LIKE 'npc_%'`
  );
  await invalidateDonationsCache();

  // Purge any AI bot / NPC chat or candle messages from PostgreSQL so Admin Chat History only stores real users
  try {
    const chatPurge = await pool.query(
      `DELETE FROM web_chat_messages
       WHERE player_id LIKE 'bot_%'
          OR player_id LIKE 'npc_%'`
    );
    if (chatPurge && chatPurge.rowCount > 0) {
      memTotalChatCount = null;
      await invalidateChatsCache();
    }
  } catch (_e) {}
}

const SQLITE_FALLBACK_SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS web_chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    nickname TEXT NOT NULL,
    gender TEXT DEFAULT 'male',
    outfit_id INTEGER DEFAULT 0,
    message TEXT NOT NULL,
    msg_type TEXT DEFAULT 'chat',
    created_at INTEGER NOT NULL
  );
  DROP INDEX IF EXISTS idx_web_chat_created_at;
  DROP INDEX IF EXISTS idx_web_chat_nickname;
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_sessions (
    session_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    csrf_token TEXT NOT NULL,
    ip TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_id ON admin_sessions(user_id);
  CREATE TABLE IF NOT EXISTS web_donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT DEFAULT '',
    donor_name TEXT NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,
    message TEXT DEFAULT '',
    transfer_code TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    ip_hash TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    approved_at INTEGER DEFAULT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_web_donations_status_amount
    ON web_donations(status, amount DESC, approved_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_donations_status_recent
    ON web_donations(status, approved_at DESC, created_at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS web_confessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_key TEXT NOT NULL UNIQUE,
    player_id TEXT NOT NULL,
    nickname TEXT NOT NULL,
    gender TEXT DEFAULT 'male',
    confession_text TEXT DEFAULT '',
    priest_advice TEXT DEFAULT '',
    penance_prayer TEXT DEFAULT '',
    penance_completed INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    transcript_json TEXT DEFAULT '[]',
    ip_hash TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_web_confessions_created_at
    ON web_confessions(created_at DESC, id DESC);
  CREATE TABLE IF NOT EXISTS web_traffic_metrics (
    bucket_ts INTEGER PRIMARY KEY,
    real_online INTEGER NOT NULL DEFAULT 0,
    peak_real INTEGER NOT NULL DEFAULT 0,
    total_entities INTEGER NOT NULL DEFAULT 0,
    waiting_queue INTEGER NOT NULL DEFAULT 0,
    unique_joins INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS web_good_deeds (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT DEFAULT '',
    author_name TEXT NOT NULL,
    story TEXT NOT NULL,
    image_file TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    ip_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    approved_at INTEGER DEFAULT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_status_approved
    ON web_good_deeds(status, approved_at DESC, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_ip_hash
    ON web_good_deeds(ip_hash);
`;

function retireLegacySqliteAfterPgReady() {
  try {
    if (!fs.existsSync(PG_MIGRATED_SENTINEL_PATH)) {
      fs.writeFileSync(
        PG_MIGRATED_SENTINEL_PATH,
        JSON.stringify({ retiredAt: Date.now() }),
        { encoding: 'utf8', mode: 0o600 }
      );
    }
  } catch (_e) {}

  for (const suffix of ['', '-wal', '-shm']) {
    const src = `${LEGACY_SQLITE_PATH}${suffix}`;
    const dst = `${RETIRED_SQLITE_PATH}${suffix}`;
    if (!fs.existsSync(src)) continue;
    try {
      fs.renameSync(src, dst);
      try {
        fs.chmodSync(dst, 0o600);
      } catch (_e2) {}
    } catch (_e) {}
  }
}

function canUseLocalSqliteFallback(err) {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.RUNNING_IN_DOCKER === '1' ||
    process.env.DISABLE_SQLITE_FALLBACK === '1' ||
    fs.existsSync(PG_MIGRATED_SENTINEL_PATH)
  ) {
    return false;
  }
  const code = String((err && err.code) || '');
  const isConnRefused =
    code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(String((err && err.message) || ''));
  const isLocalHost = /@(localhost|127\.0\.0\.1)(:|\/)/i.test(DATABASE_URL);
  return isConnRefused && isLocalHost;
}

async function initDatabase({
  maxRetries = Number(process.env.DB_INIT_MAX_RETRIES) || 15,
  retryDelayMs = Number(process.env.DB_INIT_RETRY_DELAY_MS) || 1800
} = {}) {
  let lastErr = null;
  const safeMaxRetries = Math.max(1, Number(maxRetries) || 15);
  for (let attempt = 1; attempt <= safeMaxRetries; attempt++) {
    try {
      await pgPool.query('SELECT 1');
      sqliteFallbackDb = null;
      pgConnected = true;
      await pgPool.query(SCHEMA_SQL);
      await migrateFromLegacySqliteIfNeeded();
      retireLegacySqliteAfterPgReady();
      await seedInitialDonationsIfNeeded();
      console.log(` 🐘 [PostgreSQL] Đã kết nối & khởi tạo schema thành công (${DB_PATH})`);
      return true;
    } catch (err) {
      lastErr = err;
      pgConnected = false;

      const devFallbackAttemptThreshold = Math.min(2, safeMaxRetries);
      if (attempt >= devFallbackAttemptThreshold && canUseLocalSqliteFallback(err)) {
        try {
          const { DatabaseSync } = require('node:sqlite');
          sqliteFallbackDb = new DatabaseSync(LEGACY_SQLITE_PATH);
          sqliteFallbackDb.function('lower', { deterministic: true }, (v) =>
            v === null || v === undefined ? null : String(v).toLowerCase()
          );
          sqliteFallbackDb.exec(SQLITE_FALLBACK_SCHEMA_SQL);
          await seedInitialDonationsIfNeeded();
          console.log(
            ` 💾 [Database Fallback] PostgreSQL (${DB_PATH}) chưa bật -> Tự động dùng SQLite cục bộ (${LEGACY_SQLITE_PATH})`
          );
          return true;
        } catch (sqliteErr) {
          console.warn(' ⚠️ [SQLite Fallback Error]:', sqliteErr.message || sqliteErr);
        }
      }

      if (attempt < safeMaxRetries) {
        console.warn(
          ` ⏳ [PostgreSQL] Đang chờ kết nối DB (lần ${attempt}/${safeMaxRetries}): ${err.code || err.message}...`
        );
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }
  }
  throw new Error(
    `Không thể kết nối tới PostgreSQL tại ${DB_PATH}: ${(lastErr && (lastErr.message || lastErr.code)) || 'Unknown error'}`
  );
}

async function closeDatabase() {
  pgConnected = false;
  if (sqliteFallbackDb) {
    try {
      sqliteFallbackDb.close();
    } catch (_e) {}
    sqliteFallbackDb = null;
  }
  try {
    await pgPool.end();
  } catch (_e) {}
}

async function getPostgresHealth() {
  if (sqliteFallbackDb) {
    try {
      const t0 = performance.now();
      sqliteFallbackDb.prepare('SELECT 1').get();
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
  try {
    const t0 = performance.now();
    await pgPool.query('SELECT 1');
    const pingMs = Number((performance.now() - t0).toFixed(2));
    pgConnected = true;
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
    pgConnected = false;
    return {
      engine: 'postgresql',
      connected: false,
      url: DB_PATH,
      error: err.code || err.message
    };
  }
}

// ============================================================================
// WEB CHAT MESSAGES (POSTGRESQL + REDIS CACHE)
// ============================================================================
const MAX_CHAT_RETENTION_ROWS = 50000;
const activeChatCacheKeys = new Set(['chats:recent:40', 'chats:recent:45', 'chats:total_count']);
const memRecentChatsByLimit = new Map();
let memTotalChatCount = null;
let memTotalChatCountExp = 0;

async function pruneOldWebChatMessages() {
  try {
    const res = await pool.query(
      `DELETE FROM web_chat_messages
       WHERE id < (
         SELECT id FROM web_chat_messages ORDER BY id DESC OFFSET $1 LIMIT 1
       )`,
      [MAX_CHAT_RETENTION_ROWS]
    );
    if (res.rowCount > 0) {
      memTotalChatCount = null;
      await invalidateChatsCache();
    }
  } catch (_e) {}
}

setInterval(() => {
  pruneOldWebChatMessages().catch(() => {});
}, 30 * 60 * 1000).unref();

async function invalidateChatsCache() {
  memRecentChatsByLimit.clear();
  await cacheDel(...activeChatCacheKeys);
}

async function saveWebChatMessage({
  playerId = '',
  nickname = 'Giáo dân',
  gender = 'male',
  outfitId = 0,
  message = '',
  msgType = 'chat',
  createdAt = Date.now()
} = {}) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) return null;

  const pId = String(playerId || '').slice(0, 64);
  // Never persist AI bot / NPC chat or candle messages to PostgreSQL/Redis
  if (/^(bot_|npc_)/i.test(pId)) {
    return null;
  }
  const nick = String(nickname || 'Giáo dân').slice(0, 32);
  const gen = gender === 'female' ? 'female' : 'male';
  const outId = Number(outfitId) || 0;
  const msg = cleanMsg.slice(0, 280);
  const mType = String(msgType || 'chat').slice(0, 24);
  const ts = Number(createdAt) || Date.now();

  const res = await pool.query(
    `INSERT INTO web_chat_messages (player_id, nickname, gender, outfit_id, message, msg_type, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [pId, nick, gen, outId, msg, mType, ts]
  );

  if (memTotalChatCount !== null && Date.now() < memTotalChatCountExp) {
    memTotalChatCount += 1;
  } else {
    memTotalChatCount = null;
  }
  await invalidateChatsCache();

  return {
    id: Number(res.rows[0].id),
    playerId: pId,
    nickname: nick,
    gender: gen,
    outfitId: outId,
    message: msg,
    msgType: mType,
    createdAt: ts
  };
}

async function getRecentWebChats(limit = 40) {
  const lim = Math.min(120, Math.max(1, Number(limit) || 40));
  const now = Date.now();
  const memEntry = memRecentChatsByLimit.get(lim);
  if (memEntry && now < memEntry.exp) {
    return memEntry.items;
  }

  const cacheKey = `chats:recent:${lim}`;
  if (activeChatCacheKeys.size < 32) {
    activeChatCacheKeys.add(cacheKey);
  }
  const cached = await cacheGetJson(cacheKey);
  if (Array.isArray(cached)) {
    memRecentChatsByLimit.set(lim, { items: cached, exp: now + 500 });
    return cached;
  }

  const res = await pool.query(
    `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
     ORDER BY id DESC
     LIMIT $1`,
    [lim]
  );

  const items = res.rows
    .slice()
    .reverse()
    .map((r) => ({
      id: Number(r.id),
      playerId: r.player_id,
      nickname: r.nickname,
      gender: r.gender,
      outfitId: Number(r.outfit_id) || 0,
      message: r.message,
      msgType: r.msg_type,
      createdAt: Number(r.created_at)
    }));

  memRecentChatsByLimit.set(lim, { items, exp: Date.now() + 500 });
  await cacheSetJson(cacheKey, items, 180);
  return items;
}

async function getUnfilteredChatTotalCount() {
  const now = Date.now();
  if (memTotalChatCount !== null && now < memTotalChatCountExp) {
    return memTotalChatCount;
  }
  const cached = await cacheGetJson('chats:total_count');
  if (typeof cached === 'number' && Number.isFinite(cached)) {
    memTotalChatCount = cached;
    memTotalChatCountExp = now + 15000;
    return cached;
  }
  const countRes = await pool.query(
    `SELECT COUNT(*) AS total
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'`
  );
  const total = Number(countRes.rows[0] && countRes.rows[0].total) || 0;
  memTotalChatCount = total;
  memTotalChatCountExp = Date.now() + 15000;
  await cacheSetJson('chats:total_count', total, 60);
  return total;
}

async function queryWebChatHistory({ q = '', limit = 50, offset = 0 } = {}) {
  const lim = Math.min(200, Math.max(1, Number(limit) || 50));
  const off = Math.max(0, Number(offset) || 0);
  const query = String(q || '').trim();

  let rowsRes;
  let totalCount = 0;

  if (query) {
    const pattern = `%${query}%`;
    const [rRes, cRes] = await Promise.all([
      pool.query(
        `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
         FROM web_chat_messages
         WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
           AND (nickname ILIKE $1 OR message ILIKE $1)
         ORDER BY id DESC
         LIMIT $2 OFFSET $3`,
        [pattern, lim, off]
      ),
      pool.query(
        `SELECT COUNT(*) AS total
         FROM web_chat_messages
         WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
           AND (nickname ILIKE $1 OR message ILIKE $1)`,
        [pattern]
      )
    ]);
    rowsRes = rRes;
    totalCount = Number(cRes.rows[0] && cRes.rows[0].total) || 0;
  } else {
    const [rRes, cachedTotal] = await Promise.all([
      pool.query(
        `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
         FROM web_chat_messages
         WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
         ORDER BY id DESC
         LIMIT $1 OFFSET $2`,
        [lim, off]
      ),
      getUnfilteredChatTotalCount()
    ]);
    rowsRes = rRes;
    totalCount = cachedTotal;
  }

  const rows = rowsRes.rows.map((r) => ({
    id: Number(r.id),
    player_id: r.player_id,
    nickname: r.nickname,
    gender: r.gender,
    outfit_id: Number(r.outfit_id) || 0,
    message: r.message,
    msg_type: r.msg_type,
    created_at: Number(r.created_at)
  }));

  return {
    rows,
    total: totalCount
  };
}

async function deleteWebChatMessage(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `DELETE FROM web_chat_messages WHERE id = $1 RETURNING id, player_id, message`,
    [numId]
  );
  if (res.rowCount > 0) {
    if (memTotalChatCount !== null && memTotalChatCount > 0) memTotalChatCount -= 1;
    await invalidateChatsCache();
    const row = res.rows[0] || {};
    return {
      id: Number(row.id) || numId,
      playerId: row.player_id || '',
      message: row.message || ''
    };
  }
  return null;
}

async function clearWebChatHistory() {
  const res = await pool.query(`DELETE FROM web_chat_messages`);
  memTotalChatCount = 0;
  memTotalChatCountExp = Date.now() + 15000;
  await invalidateChatsCache();
  return Number(res.rowCount) || 0;
}

async function exportWebChatsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, nickname, gender, msg_type, message
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
     ORDER BY id DESC
     LIMIT 10000`
  );

  const header = 'ID,ThoiGian,TenHienThi,GioiTinh,Loai,NoiDung';
  const lines = res.rows.map((r) => {
    const iso = formatViDateTime(r.created_at);
    const genderLabel = r.gender === 'female' ? 'Nữ' : 'Nam';
    return [r.id, iso, r.nickname, genderLabel, r.msg_type, r.message].map(escapeCsvCell).join(',');
  });

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

// ============================================================================
// APP SETTINGS (POSTGRESQL JSONB + REDIS CACHE)
// ============================================================================
const SETTINGS_CACHE_KEY = 'settings:church_web_settings';

async function loadPersistedSettings(defaults = {}) {
  const cached = await cacheGetJson(SETTINGS_CACHE_KEY);
  if (cached && typeof cached === 'object') {
    return { ...defaults, ...cached };
  }

  let loaded = null;
  try {
    const res = await pool.query(
      `SELECT value_json FROM app_settings WHERE key = 'church_web_settings' LIMIT 1`
    );
    if (res.rowCount > 0 && res.rows[0].value_json) {
      const val = res.rows[0].value_json;
      loaded = typeof val === 'string' ? JSON.parse(val) : val;
    }
  } catch (_e) {}

  if (!loaded) {
    try {
      const rawJson = await fs.promises.readFile(SETTINGS_JSON_PATH, 'utf8');
      loaded = JSON.parse(rawJson);
    } catch (_e) {}
  }

  if (loaded && typeof loaded === 'object') {
    await cacheSetJson(SETTINGS_CACHE_KEY, loaded, 3600);
    return { ...defaults, ...loaded };
  }
  return { ...defaults };
}

async function savePersistedSettings(settings = {}) {
  const json = JSON.stringify(settings, null, 2);
  const now = Date.now();
  await pool.query(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ('church_web_settings', $1::jsonb, $2)
     ON CONFLICT (key) DO UPDATE SET
       value_json = EXCLUDED.value_json,
       updated_at = EXCLUDED.updated_at`,
    [json, now]
  );
  await cacheSetJson(SETTINGS_CACHE_KEY, settings, 3600);
  try {
    await fs.promises.writeFile(SETTINGS_JSON_PATH, json, 'utf8');
  } catch (_e) {}
}

async function loadAppStateJson(key, fallback = null) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) return fallback;
  try {
    const res = await pool.query(
      `SELECT value_json FROM app_settings WHERE key = $1 LIMIT 1`,
      [cleanKey]
    );
    if (res.rowCount > 0 && res.rows[0].value_json !== undefined && res.rows[0].value_json !== null) {
      const val = res.rows[0].value_json;
      return typeof val === 'string' ? JSON.parse(val) : val;
    }
  } catch (_e) {}
  return fallback;
}

async function saveAppStateJson(key, data) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) return;
  const json = JSON.stringify(data ?? {});
  const now = Date.now();
  await pool.query(
    `INSERT INTO app_settings (key, value_json, updated_at)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (key) DO UPDATE SET
       value_json = EXCLUDED.value_json,
       updated_at = EXCLUDED.updated_at`,
    [cleanKey, json, now]
  );
}

// ============================================================================
// ADMIN USERS & SESSIONS (POSTGRESQL + REDIS SESSION CACHE)
// ============================================================================
function sessionCacheKey(sessionHash) {
  return `admin:session:${sessionHash}`;
}

async function countAdminUsers() {
  const res = await pool.query(`SELECT COUNT(*) AS total FROM admin_users`);
  return Number(res.rows[0] && res.rows[0].total) || 0;
}

async function getAdminByUsername(username) {
  const clean = String(username || '').trim();
  if (!clean) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
     FROM admin_users
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [clean]
  );
  return res.rows[0] || null;
}

async function getAdminById(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [numId]
  );
  return res.rows[0] || null;
}

async function createAdminUser({ username, passwordSalt, passwordHash, role = 'admin' }) {
  const now = Date.now();
  const res = await pool.query(
    `INSERT INTO admin_users (username, password_salt, password_hash, role, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      String(username).trim(),
      String(passwordSalt),
      String(passwordHash),
      String(role || 'admin'),
      now,
      now
    ]
  );
  return Number(res.rows[0].id);
}

async function updateAdminCredentials({ id, username, passwordSalt, passwordHash }) {
  const now = Date.now();
  const cleanUser = String(username).trim();
  const numId = Number(id);
  const res = await pool.query(
    `UPDATE admin_users
     SET username = $1, password_salt = $2, password_hash = $3, updated_at = $4
     WHERE id = $5`,
    [cleanUser, String(passwordSalt), String(passwordHash), now, numId]
  );
  await pool.query(`UPDATE admin_sessions SET username = $1 WHERE user_id = $2`, [
    cleanUser,
    numId
  ]);
  await cacheDelByPrefix('admin:session:');
  return res.rowCount > 0;
}

async function createAdminSession({
  sessionHash,
  userId,
  username,
  role = 'admin',
  csrfToken,
  ip = '',
  userAgent = '',
  expiresAt
}) {
  const now = Date.now();
  const exp = Number(expiresAt);
  const hashStr = String(sessionHash);

  await pool.query(
    `INSERT INTO admin_sessions (
       session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      hashStr,
      Number(userId),
      String(username),
      String(role || 'admin'),
      String(csrfToken),
      String(ip || '').slice(0, 80),
      String(userAgent || '').slice(0, 200),
      now,
      exp
    ]
  );

  const ttlSec = Math.max(1, Math.min(900, Math.floor((exp - now) / 1000)));
  if (exp > now) {
    await cacheSetJson(
      sessionCacheKey(hashStr),
      {
        sessionHash: hashStr,
        userId: Number(userId),
        username: String(username),
        role: String(role || 'admin'),
        csrfToken: String(csrfToken),
        createdAt: now,
        expiresAt: exp
      },
      ttlSec
    );
  }
}

async function getAdminSessionByHash(sessionHash) {
  if (!sessionHash) return null;
  const hashStr = String(sessionHash);
  const now = Date.now();

  const cached = await cacheGetJson(sessionCacheKey(hashStr));
  if (cached && typeof cached === 'object') {
    if (Number(cached.expiresAt) > now) {
      return cached;
    }
    await cacheDel(sessionCacheKey(hashStr));
  }

  const res = await pool.query(
    `SELECT session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
     FROM admin_sessions
     WHERE session_hash = $1
     LIMIT 1`,
    [hashStr]
  );
  const row = res.rows[0];
  if (!row) return null;

  const exp = Number(row.expires_at);
  if (exp <= now) {
    await pool.query(`DELETE FROM admin_sessions WHERE session_hash = $1`, [hashStr]);
    await cacheDel(sessionCacheKey(hashStr));
    return null;
  }

  const sessionObj = {
    sessionHash: row.session_hash,
    userId: Number(row.user_id),
    username: row.username,
    role: row.role,
    csrfToken: row.csrf_token,
    createdAt: Number(row.created_at),
    expiresAt: exp
  };

  const ttlSec = Math.max(1, Math.min(900, Math.floor((exp - now) / 1000)));
  await cacheSetJson(sessionCacheKey(hashStr), sessionObj, ttlSec);
  return sessionObj;
}

async function deleteAdminSessionByHash(sessionHash) {
  if (!sessionHash) return false;
  const hashStr = String(sessionHash);
  await cacheDel(sessionCacheKey(hashStr));
  const res = await pool.query(`DELETE FROM admin_sessions WHERE session_hash = $1`, [hashStr]);
  return res.rowCount > 0;
}

async function deleteOtherAdminSessions({ userId, exceptSessionHash = '' }) {
  let res;
  if (!exceptSessionHash) {
    res = await pool.query(`DELETE FROM admin_sessions WHERE user_id = $1`, [Number(userId)]);
  } else {
    res = await pool.query(
      `DELETE FROM admin_sessions WHERE user_id = $1 AND session_hash != $2`,
      [Number(userId), String(exceptSessionHash)]
    );
  }
  await cacheDelByPrefix('admin:session:');
  return Number(res.rowCount) || 0;
}

async function deleteAllAdminSessions() {
  const res = await pool.query(`DELETE FROM admin_sessions`);
  await cacheDelByPrefix('admin:session:');
  return Number(res.rowCount) || 0;
}

async function pruneExpiredAdminSessions() {
  const res = await pool.query(`DELETE FROM admin_sessions WHERE expires_at <= $1`, [Date.now()]);
  return Number(res.rowCount) || 0;
}

// ============================================================================
// HONOR BOARD DONATIONS (POSTGRESQL + REDIS CACHE)
// ============================================================================
const activeDonationCacheKeys = new Set([
  'donations:public:v3:25:40',
  'donations:pending_count'
]);
const memDonationSnapshots = new Map();

async function invalidateDonationsCache() {
  memDonationSnapshots.clear();
  await cacheDel(...activeDonationCacheKeys);
}

function mapDonationRow(r) {
  if (!r) return null;
  return {
    id: Number(r.id),
    playerId: r.player_id || '',
    donorName: r.donor_name,
    amount: Number(r.amount) || 0,
    message: r.message || '',
    transferCode: r.transfer_code || '',
    status: r.status || 'pending',
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  };
}

async function createWebDonation({
  playerId = '',
  donorName = 'Ẩn danh',
  amount = 0,
  message = '',
  transferCode = '',
  status = 'pending',
  ipHash = '',
  createdAt = Date.now()
} = {}) {
  const cleanPid = String(playerId || '').trim().slice(0, 48);
  if (/^(bot_|npc_|seed_)/i.test(cleanPid)) {
    throw new Error('Không cho phép AI hoặc dữ liệu mẫu tạo bản ghi công ích');
  }
  const cleanStatus = status === 'approved' ? 'approved' : 'pending';
  const now = Number(createdAt) || Date.now();
  const approvedAt = cleanStatus === 'approved' ? now : null;
  const cleanAmount = Math.max(0, Math.min(1000000000, Math.round(Number(amount) || 0)));

  const res = await pool.query(
    `INSERT INTO web_donations (
       player_id, donor_name, amount, message, transfer_code, status, ip_hash, created_at, approved_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at`,
    [
      cleanPid,
      String(donorName || 'Giáo dân').trim().slice(0, 28),
      cleanAmount,
      String(message || '').trim().slice(0, 120),
      String(transferCode || '').trim().slice(0, 32),
      cleanStatus,
      String(ipHash || '').slice(0, 64),
      now,
      approvedAt
    ]
  );

  await invalidateDonationsCache();
  return mapDonationRow(res.rows[0]);
}

async function getWebDonationById(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at
     FROM web_donations
     WHERE id = $1
     LIMIT 1`,
    [numId]
  );
  return mapDonationRow(res.rows[0]);
}

async function getPublicDonationsSnapshot({ topLimit = 25, recentLimit = 40 } = {}) {
  const tLim = Math.min(50, Math.max(1, Number(topLimit) || 25));
  const rLim = Math.min(60, Math.max(1, Number(recentLimit) || 40));
  const cacheKey = `donations:public:v3:${tLim}:${rLim}`;
  if (activeDonationCacheKeys.size < 32) {
    activeDonationCacheKeys.add(cacheKey);
  }

  const now = Date.now();
  const memHit = memDonationSnapshots.get(cacheKey);
  if (memHit && now < memHit.exp) {
    return memHit.snapshot;
  }

  const cached = await cacheGetJson(cacheKey);
  if (cached && typeof cached === 'object' && Array.isArray(cached.topDonations)) {
    memDonationSnapshots.set(cacheKey, { snapshot: cached, exp: now + 1000 });
    return cached;
  }

  const [topRes, recentRes, statsRes] = await Promise.all([
    pool.query(
      `WITH grouped AS (
         SELECT
           LOWER(TRIM(donor_name)) AS donor_key,
           SUM(amount) AS total_amount,
           MAX(COALESCE(approved_at, created_at)) AS last_ts
         FROM web_donations
         WHERE status = 'approved'
         GROUP BY LOWER(TRIM(donor_name))
       ),
       ranked_entries AS (
         SELECT
           LOWER(TRIM(donor_name)) AS donor_key,
           id,
           player_id,
           donor_name,
           message,
           transfer_code,
           status,
           created_at,
           approved_at,
           ROW_NUMBER() OVER (
             PARTITION BY LOWER(TRIM(donor_name))
             ORDER BY
               (CASE WHEN LENGTH(TRIM(COALESCE(message, ''))) > 0 THEN 0 ELSE 1 END) ASC,
               amount DESC,
               COALESCE(approved_at, created_at) DESC,
               id DESC
           ) AS rn
         FROM web_donations
         WHERE status = 'approved'
       )
       SELECT
         re.id,
         re.player_id,
         re.donor_name,
         g.total_amount AS amount,
         re.message,
         re.transfer_code,
         re.status,
         re.created_at,
         re.approved_at
       FROM grouped g
       JOIN ranked_entries re ON re.donor_key = g.donor_key AND re.rn = 1
       ORDER BY g.total_amount DESC, g.last_ts DESC, re.id DESC
       LIMIT $1`,
      [tLim]
    ),
    pool.query(
      `SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at
       FROM web_donations
       WHERE status = 'approved'
       ORDER BY COALESCE(approved_at, created_at) DESC, id DESC
       LIMIT $1`,
      [rLim]
    ),
    pool.query(
      `SELECT COUNT(*) AS total_count, COALESCE(SUM(amount), 0) AS total_amount
       FROM web_donations
       WHERE status = 'approved'`
    )
  ]);

  const statsRow = statsRes.rows[0] || {};
  const snapshot = {
    topDonations: topRes.rows.map(mapDonationRow),
    recentDonations: recentRes.rows.map(mapDonationRow),
    totalApprovedCount: Number(statsRow.total_count) || 0,
    totalApprovedAmount: Number(statsRow.total_amount) || 0
  };

  memDonationSnapshots.set(cacheKey, { snapshot, exp: Date.now() + 1000 });
  await cacheSetJson(cacheKey, snapshot, 300);
  return snapshot;
}

async function countPendingDonations() {
  const cacheKey = 'donations:pending_count';
  const cached = await cacheGetJson(cacheKey);
  if (typeof cached === 'number' && Number.isFinite(cached)) {
    return cached;
  }

  const res = await pool.query(
    `SELECT COUNT(*) AS pending_count FROM web_donations WHERE status = 'pending'`
  );
  const count = Number(res.rows[0] && res.rows[0].pending_count) || 0;
  await cacheSetJson(cacheKey, count, 180);
  return count;
}

async function countClientPendingDonations({ playerId = '', ipHash = '' } = {}) {
  if (!playerId && !ipHash) return 0;
  const res = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM web_donations
     WHERE status = 'pending'
       AND (($1 <> '' AND player_id = $1) OR ($2 <> '' AND ip_hash = $2))`,
    [String(playerId || ''), String(ipHash || '')]
  );
  return Number(res.rows[0] && res.rows[0].cnt) || 0;
}

async function queryAdminDonations({ status = 'all', q = '', limit = 100, offset = 0 } = {}) {
  const lim = Math.min(250, Math.max(1, Number(limit) || 100));
  const off = Math.max(0, Number(offset) || 0);
  const cleanQ = String(q || '').trim();
  const cleanStatus = ['pending', 'approved', 'rejected'].includes(status) ? status : 'all';

  const whereParts = [];
  const params = [];

  if (cleanStatus !== 'all') {
    params.push(cleanStatus);
    whereParts.push(`status = $${params.length}`);
  }
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    const pIdx = params.length;
    whereParts.push(
      `(donor_name ILIKE $${pIdx} OR message ILIKE $${pIdx} OR transfer_code ILIKE $${pIdx})`
    );
  }

  const whereSql = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;

  const [rowsRes, countRes, statsRes, pendingCount, approvedIdentRes] = await Promise.all([
    pool.query(
      `SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at
       FROM web_donations
       ${whereSql}
       ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC, id DESC
       LIMIT $${limIdx} OFFSET $${offIdx}`,
      [...params, lim, off]
    ),
    pool.query(`SELECT COUNT(*) AS total FROM web_donations ${whereSql}`, params),
    pool.query(
      `SELECT COUNT(*) AS total_count, COALESCE(SUM(amount), 0) AS total_amount
       FROM web_donations WHERE status = 'approved'`
    ),
    countPendingDonations(),
    pool.query(
      `SELECT LOWER(TRIM(donor_name)) AS donor_key, player_id
       FROM web_donations
       WHERE status = 'approved' AND player_id <> ''`
    )
  ]);

  const approvedPlayersByName = new Map();
  for (const ar of approvedIdentRes.rows) {
    const key = String(ar.donor_key || '').trim();
    const pid = String(ar.player_id || '').trim();
    if (!key || !pid || pid === 'seed_1' || pid === 'seed_2' || pid === 'admin_manual') continue;
    let set = approvedPlayersByName.get(key);
    if (!set) {
      set = new Set();
      approvedPlayersByName.set(key, set);
    }
    set.add(pid);
  }

  const mappedRows = rowsRes.rows.map((rawRow) => {
    const item = mapDonationRow(rawRow);
    const key = String(item.donorName || '').trim().toLowerCase();
    const approvedPids = approvedPlayersByName.get(key);
    let nameConflictWarning = false;
    if (approvedPids && approvedPids.size > 0 && item.playerId !== 'admin_manual') {
      if (!item.playerId) {
        nameConflictWarning = item.status === 'pending';
      } else if (!approvedPids.has(item.playerId) || approvedPids.size > 1) {
        nameConflictWarning = true;
      }
    }
    return {
      ...item,
      nameConflictWarning
    };
  });

  const statsRow = statsRes.rows[0] || {};
  return {
    rows: mappedRows,
    total: Number(countRes.rows[0] && countRes.rows[0].total) || 0,
    pendingCount,
    approvedCount: Number(statsRow.total_count) || 0,
    totalApprovedAmount: Number(statsRow.total_amount) || 0
  };
}

async function updateWebDonationStatus(id, nextStatus = 'approved') {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const cleanStatus = ['pending', 'approved', 'rejected'].includes(nextStatus)
    ? nextStatus
    : 'approved';
  const approvedAt = cleanStatus === 'approved' ? Date.now() : null;

  const res = await pool.query(
    `UPDATE web_donations
     SET status = $1, approved_at = $2
     WHERE id = $3
     RETURNING id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at`,
    [cleanStatus, approvedAt, numId]
  );
  if (!res.rowCount) return null;

  await invalidateDonationsCache();
  return mapDonationRow(res.rows[0]);
}

async function deleteWebDonation(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return false;
  const res = await pool.query(`DELETE FROM web_donations WHERE id = $1`, [numId]);
  if (res.rowCount > 0) {
    await invalidateDonationsCache();
    return true;
  }
  return false;
}

async function clearWebDonations(mode = 'all') {
  const res =
    mode === 'pending'
      ? await pool.query(`DELETE FROM web_donations WHERE status = 'pending'`)
      : await pool.query(`DELETE FROM web_donations`);
  await invalidateDonationsCache();
  return Number(res.rowCount) || 0;
}

async function exportWebDonationsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, approved_at, donor_name, amount, transfer_code, status, message
     FROM web_donations
     ORDER BY id DESC
     LIMIT 10000`
  );

  const header =
    'ID,ThoiGianGui,ThoiGianDuyet,TenCongIch,SoTienVND,MaChuyenKhoan,TrangThai,LoiNhan';
  const lines = res.rows.map((r) => {
    const createdStr = formatViDateTime(r.created_at);
    const approvedStr = r.approved_at ? formatViDateTime(r.approved_at) : '';
    const statusLabel =
      r.status === 'approved' ? 'Đã duyệt' : r.status === 'rejected' ? 'Từ chối' : 'Chờ duyệt';
    return [
      r.id,
      createdStr,
      approvedStr,
      r.donor_name,
      r.amount,
      r.transfer_code,
      statusLabel,
      r.message
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

// ============================================================================
// ANONYMOUS CONFESSIONAL BOOTH LOGS (STRICTLY ADMIN-ONLY VISIBILITY)
// ============================================================================
function mapConfessionRow(r) {
  if (!r) return null;
  let transcript = [];
  if (r.transcript_json) {
    try {
      const parsed = JSON.parse(r.transcript_json);
      if (Array.isArray(parsed)) transcript = parsed;
    } catch (_e) {}
  }
  return {
    id: Number(r.id),
    sessionKey: r.session_key || '',
    playerId: r.player_id || '',
    nickname: r.nickname || 'Giáo dân',
    gender: r.gender === 'female' ? 'female' : 'male',
    confessionText: r.confession_text || '',
    priestAdvice: r.priest_advice || '',
    penancePrayer: r.penance_prayer || '',
    penanceCompleted: Boolean(Number(r.penance_completed)),
    status: r.status || 'active',
    transcript,
    createdAt: Number(r.created_at) || 0,
    updatedAt: Number(r.updated_at) || 0
  };
}

function serializeBoundedTranscriptJson(transcriptInput, maxChars = 24000) {
  let arr = [];
  if (Array.isArray(transcriptInput)) {
    arr = transcriptInput;
  } else if (typeof transcriptInput === 'string' && transcriptInput.trim()) {
    try {
      const parsed = JSON.parse(transcriptInput);
      if (Array.isArray(parsed)) arr = parsed;
    } catch (_e) {
      arr = [];
    }
  }

  const normalized = arr
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      role: String(item.role || 'penitent').slice(0, 24),
      text: String(item.text || '').slice(0, 1200),
      ts: Number(item.ts) || 0
    }));

  let serialized = JSON.stringify(normalized);
  while (serialized.length > maxChars && normalized.length > 0) {
    if (normalized.length > 2) {
      normalized.splice(1, 1);
    } else {
      normalized.shift();
    }
    serialized = JSON.stringify(normalized);
  }
  return serialized.length <= maxChars ? serialized : '[]';
}

async function createOrUpdateConfessionRecord({
  sessionKey,
  playerId = '',
  nickname = 'Giáo dân',
  gender = 'male',
  confessionText = '',
  priestAdvice = '',
  penancePrayer = '',
  penanceCompleted = false,
  status = 'active',
  transcriptJson = '[]',
  ipHash = '',
  createdAt = Date.now(),
  updatedAt = Date.now()
} = {}) {
  const cleanKey = String(sessionKey || '').trim().slice(0, 64);
  if (!cleanKey) return null;

  const safeTranscriptJson = serializeBoundedTranscriptJson(transcriptJson, 24000);

  const res = await pool.query(
    `INSERT INTO web_confessions (
       session_key, player_id, nickname, gender, confession_text, priest_advice,
       penance_prayer, penance_completed, status, transcript_json, ip_hash, created_at, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     ON CONFLICT (session_key) DO UPDATE SET
       nickname = EXCLUDED.nickname,
       confession_text = EXCLUDED.confession_text,
       priest_advice = EXCLUDED.priest_advice,
       penance_prayer = EXCLUDED.penance_prayer,
       penance_completed = EXCLUDED.penance_completed,
       status = EXCLUDED.status,
       transcript_json = EXCLUDED.transcript_json,
       updated_at = EXCLUDED.updated_at
     RETURNING id, session_key, player_id, nickname, gender, confession_text, priest_advice,
               penance_prayer, penance_completed, status, transcript_json, created_at, updated_at`,
    [
      cleanKey,
      String(playerId || '').slice(0, 64),
      String(nickname || 'Giáo dân').slice(0, 64),
      gender === 'female' ? 'female' : 'male',
      String(confessionText || '').slice(0, 8000),
      String(priestAdvice || '').slice(0, 12000),
      String(penancePrayer || '').slice(0, 120),
      penanceCompleted ? 1 : 0,
      String(status || 'active').slice(0, 24),
      safeTranscriptJson,
      String(ipHash || '').slice(0, 64),
      Number(createdAt) || Date.now(),
      Number(updatedAt) || Date.now()
    ]
  );

  return mapConfessionRow(res.rows[0]);
}

async function queryAdminConfessions({ status = 'all', q = '', limit = 80, offset = 0 } = {}) {
  const lim = Math.min(250, Math.max(1, Number(limit) || 80));
  const off = Math.max(0, Number(offset) || 0);
  const cleanQ = String(q || '').trim();
  const cleanStatus = ['active', 'absolved', 'left'].includes(status) ? status : 'all';

  const whereParts = [];
  const params = [];

  if (cleanStatus !== 'all') {
    params.push(cleanStatus);
    whereParts.push(`status = $${params.length}`);
  }
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    const pIdx = params.length;
    whereParts.push(
      `(nickname ILIKE $${pIdx} OR player_id ILIKE $${pIdx} OR confession_text ILIKE $${pIdx} OR penance_prayer ILIKE $${pIdx})`
    );
  }

  const whereSql = whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '';
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;

  const [rowsRes, countRes, statsRes] = await Promise.all([
    pool.query(
      `SELECT id, session_key, player_id, nickname, gender, confession_text, priest_advice,
              penance_prayer, penance_completed, status, transcript_json, created_at, updated_at
       FROM web_confessions
       ${whereSql}
       ORDER BY id DESC
       LIMIT $${limIdx} OFFSET $${offIdx}`,
      [...params, lim, off]
    ),
    pool.query(`SELECT COUNT(*) AS total FROM web_confessions ${whereSql}`, params),
    pool.query(
      `SELECT
         COUNT(*) AS total_all,
         COALESCE(SUM(CASE WHEN penance_completed = 1 THEN 1 ELSE 0 END), 0) AS absolved_count
       FROM web_confessions`
    )
  ]);

  const st = statsRes.rows[0] || {};
  return {
    rows: rowsRes.rows.map(mapConfessionRow),
    total: Number(countRes.rows[0] && countRes.rows[0].total) || 0,
    totalAll: Number(st.total_all) || 0,
    absolvedCount: Number(st.absolved_count) || 0
  };
}

async function deleteWebConfession(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `DELETE FROM web_confessions WHERE id = $1 RETURNING id, session_key, player_id`,
    [numId]
  );
  if (!res.rowCount) return null;
  const row = res.rows[0] || {};
  return {
    id: Number(row.id) || numId,
    sessionKey: row.session_key || '',
    playerId: row.player_id || ''
  };
}

async function clearWebConfessions() {
  const res = await pool.query(`DELETE FROM web_confessions`);
  return Number(res.rowCount) || 0;
}

async function exportWebConfessionsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, updated_at, nickname, gender, player_id, confession_text,
            penance_prayer, penance_completed, status, priest_advice
     FROM web_confessions
     ORDER BY id DESC
     LIMIT 10000`
  );

  const header =
    'ID,ThoiGianVao,CapNhatCuoi,NguoiXungToi_AdminOnly,GioiTinh,PlayerID,LoiXungToi,KinhSamHoiGiao,DaDocKinh,TrangThai,LoiKhuyenCuaCha';
  const lines = res.rows.map((r) => {
    const tIn = formatViDateTime(r.created_at);
    const tUp = formatViDateTime(r.updated_at);
    const gLabel = r.gender === 'female' ? 'Nữ' : 'Nam';
    const doneLabel = Number(r.penance_completed) ? 'Đã đọc kinh' : 'Chưa đọc';
    const stLabel =
      r.status === 'absolved'
        ? 'Đã xá giải'
        : r.status === 'active'
          ? 'Đang xưng tội'
          : 'Đã rời bục';
    return [
      r.id,
      tIn,
      tUp,
      r.nickname,
      gLabel,
      r.player_id,
      r.confession_text,
      r.penance_prayer,
      doneLabel,
      stLabel,
      r.priest_advice
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

// ============================================================================
// ADMIN CONCURRENT USERS / TRAFFIC TIMELINE METRICS (PERSISTED 1-MIN BUCKETS)
// ============================================================================
const TRAFFIC_RANGE_SPECS = {
  '1h': {
    key: '1h',
    durationMs: 60 * 60 * 1000,
    bucketMs: 60 * 1000,
    label: '1 giờ qua (mỗi 1 phút)'
  },
  '6h': {
    key: '6h',
    durationMs: 6 * 3600 * 1000,
    bucketMs: 5 * 60 * 1000,
    label: '6 giờ qua (mỗi 5 phút)'
  },
  '24h': {
    key: '24h',
    durationMs: 24 * 3600 * 1000,
    bucketMs: 15 * 60 * 1000,
    label: '24 giờ qua (mỗi 15 phút)'
  },
  '7d': {
    key: '7d',
    durationMs: 7 * 86400 * 1000,
    bucketMs: 2 * 3600 * 1000,
    label: '7 ngày qua (mỗi 2 giờ)'
  },
  '30d': {
    key: '30d',
    durationMs: 30 * 86400 * 1000,
    bucketMs: 6 * 3600 * 1000,
    label: '30 ngày qua (mỗi 6 giờ)'
  }
};

async function recordTrafficMetricPoint({
  ts = Date.now(),
  realOnline = 0,
  peakReal = null,
  totalEntities = 0,
  waitingQueue = 0,
  addJoins = 0
} = {}) {
  const now = Math.max(0, Math.round(Number(ts) || Date.now()));
  const bucketTs = Math.floor(now / 60000) * 60000;
  const rOnline = Math.max(0, Math.round(Number(realOnline) || 0));
  const pReal = Math.max(
    rOnline,
    peakReal !== null && peakReal !== undefined ? Math.round(Number(peakReal) || 0) : rOnline
  );
  const tEntities = Math.max(rOnline, Math.round(Number(totalEntities) || 0));
  const wQueue = Math.max(0, Math.round(Number(waitingQueue) || 0));
  const joins = Math.max(0, Math.round(Number(addJoins) || 0));

  await pool.query(
    `INSERT INTO web_traffic_metrics (
       bucket_ts, real_online, peak_real, total_entities, waiting_queue, unique_joins, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (bucket_ts) DO UPDATE SET
       real_online = EXCLUDED.real_online,
       peak_real = CASE
         WHEN web_traffic_metrics.peak_real > EXCLUDED.peak_real
         THEN web_traffic_metrics.peak_real
         ELSE EXCLUDED.peak_real
       END,
       total_entities = CASE
         WHEN web_traffic_metrics.total_entities > EXCLUDED.total_entities
         THEN web_traffic_metrics.total_entities
         ELSE EXCLUDED.total_entities
       END,
       waiting_queue = CASE
         WHEN web_traffic_metrics.waiting_queue > EXCLUDED.waiting_queue
         THEN web_traffic_metrics.waiting_queue
         ELSE EXCLUDED.waiting_queue
       END,
       unique_joins = web_traffic_metrics.unique_joins + EXCLUDED.unique_joins,
       updated_at = EXCLUDED.updated_at`,
    [bucketTs, rOnline, pReal, tEntities, wQueue, joins, now]
  );
}

async function pruneOldTrafficMetrics(retentionDays = 35) {
  const cutoff = Date.now() - Math.max(7, Number(retentionDays) || 35) * 86400 * 1000;
  const res = await pool.query(`DELETE FROM web_traffic_metrics WHERE bucket_ts < $1`, [cutoff]);
  return Number(res.rowCount) || 0;
}

async function queryTrafficTimeline({ range = '24h', liveNow = null } = {}) {
  const spec = TRAFFIC_RANGE_SPECS[range] || TRAFFIC_RANGE_SPECS['24h'];
  const now = Date.now();
  const bucketMs = spec.bucketMs;
  const endBucketTs = Math.floor(now / bucketMs) * bucketMs;
  const numBuckets = Math.max(2, Math.round(spec.durationMs / bucketMs));
  const startBucketTs = endBucketTs - (numBuckets - 1) * bucketMs;

  const res = await pool.query(
    `SELECT bucket_ts, real_online, peak_real, total_entities, waiting_queue, unique_joins
     FROM web_traffic_metrics
     WHERE bucket_ts >= $1
     ORDER BY bucket_ts ASC`,
    [startBucketTs]
  );

  const grouped = new Map();
  for (const r of res.rows) {
    const rawTs = Number(r.bucket_ts) || 0;
    if (rawTs < startBucketTs) continue;
    const slotTs = Math.floor(rawTs / bucketMs) * bucketMs;
    let g = grouped.get(slotTs);
    if (!g) {
      g = {
        sumReal: 0,
        lastReal: 0,
        samples: 0,
        peakReal: 0,
        peakQueue: 0,
        peakTotal: 0,
        joins: 0
      };
      grouped.set(slotTs, g);
    }
    const rOnline = Math.max(0, Number(r.real_online) || 0);
    const pReal = Math.max(rOnline, Number(r.peak_real) || 0);
    const pQueue = Math.max(0, Number(r.waiting_queue) || 0);
    const pTotal = Math.max(pReal, Number(r.total_entities) || 0);
    const uJoins = Math.max(0, Number(r.unique_joins) || 0);

    g.sumReal += rOnline;
    g.lastReal = rOnline;
    g.samples += 1;
    if (pReal > g.peakReal) g.peakReal = pReal;
    if (pQueue > g.peakQueue) g.peakQueue = pQueue;
    if (pTotal > g.peakTotal) g.peakTotal = pTotal;
    g.joins += uJoins;
  }

  // Merge exact live in-memory snapshot into the rightmost current bucket
  if (liveNow && typeof liveNow === 'object') {
    const curReal = Math.max(0, Math.round(Number(liveNow.realOnline) || 0));
    const curQueue = Math.max(0, Math.round(Number(liveNow.waitingQueue) || 0));
    const curTotal = Math.max(curReal, Math.round(Number(liveNow.totalEntities) || 0));
    let g = grouped.get(endBucketTs);
    if (!g) {
      g = {
        sumReal: curReal,
        lastReal: curReal,
        samples: 1,
        peakReal: curReal,
        peakQueue: curQueue,
        peakTotal: curTotal,
        joins: 0
      };
      grouped.set(endBucketTs, g);
    } else {
      g.lastReal = curReal;
      if (curReal > g.peakReal) g.peakReal = curReal;
      if (curQueue > g.peakQueue) g.peakQueue = curQueue;
      if (curTotal > g.peakTotal) g.peakTotal = curTotal;
    }
  }

  const points = [];
  let peakReal = 0;
  let peakAt = 0;
  let peakQueue = 0;
  let peakTotalEntities = 0;
  let totalJoins = 0;
  let activeSumAvg = 0;
  let recordedBuckets = 0;

  for (let i = 0; i < numBuckets; i++) {
    const slotTs = startBucketTs + i * bucketMs;
    const g = grouped.get(slotTs);
    if (g && g.samples > 0) {
      const avgVal =
        bucketMs === 60000
          ? g.lastReal
          : Number((g.sumReal / g.samples).toFixed(1));
      points.push({
        ts: slotTs,
        realPeak: g.peakReal,
        realAvg: avgVal,
        realLast: g.lastReal,
        queuePeak: g.peakQueue,
        totalPeak: g.peakTotal,
        joins: g.joins,
        recorded: true
      });
      recordedBuckets++;
      activeSumAvg += g.sumReal / g.samples;
      totalJoins += g.joins;
      if (g.peakReal >= peakReal && g.peakReal > 0) {
        peakReal = g.peakReal;
        peakAt = slotTs;
      }
      if (g.peakQueue > peakQueue) peakQueue = g.peakQueue;
      if (g.peakTotal > peakTotalEntities) peakTotalEntities = g.peakTotal;
    } else {
      points.push({
        ts: slotTs,
        realPeak: 0,
        realAvg: 0,
        realLast: 0,
        queuePeak: 0,
        totalPeak: 0,
        joins: 0,
        recorded: false
      });
    }
  }

  return {
    range: spec.key,
    label: spec.label,
    bucketMs,
    startTs: startBucketTs,
    endTs: endBucketTs,
    serverNowMs: now,
    summary: {
      peakReal,
      peakAt,
      peakQueue,
      peakTotalEntities,
      avgReal: recordedBuckets > 0 ? Number((activeSumAvg / recordedBuckets).toFixed(1)) : 0,
      totalJoins,
      recordedBuckets,
      totalBuckets: numBuckets
    },
    points
  };
}

async function exportTrafficTimelineAsCsv({ range = '24h', liveNow = null } = {}) {
  const data = await queryTrafficTimeline({ range, liveNow });
  const header = [
    'Mốc Thời Gian',
    'Người Thật (Đỉnh)',
    'Người Thật (Trung Bình)',
    'Hàng Chờ (Đỉnh)',
    'Lượt Vào Phòng',
    'Tổng Nhân Vật (Cả AI)'
  ].join(',');

  const lines = data.points.map((pt) =>
    [
      formatViDateTime(pt.ts),
      pt.realPeak,
      pt.realAvg,
      pt.queuePeak,
      pt.joins,
      pt.totalPeak
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

// ============================================================================
// PARISH COMMUNITY HALL ("NHÀ SINH HOẠT GIÁO XỨ — BỨC TƯỜNG VIỆC TỐT")
// ============================================================================

const KEY_PUBLIC_GOOD_DEEDS = 'good_deeds:public:v1';
const KEY_PENDING_GOOD_DEEDS_COUNT = 'good_deeds:pending_count';

let cachedGoodDeedsSnapshot = null;
let cachedGoodDeedsSnapshotAt = 0;

function invalidateGoodDeedsCache() {
  cachedGoodDeedsSnapshot = null;
  cachedGoodDeedsSnapshotAt = 0;
  cacheDel(KEY_PUBLIC_GOOD_DEEDS, KEY_PENDING_GOOD_DEEDS_COUNT).catch(() => {});
}

function mapGoodDeedRow(r) {
  if (!r) return null;
  const imageFile = String(r.image_file || '');
  return {
    id: Number(r.id),
    playerId: String(r.player_id || ''),
    authorName: String(r.author_name || 'Giáo dân'),
    story: String(r.story || ''),
    imageFile,
    imageUrl: imageFile ? `/api/good-deeds/image/${encodeURIComponent(imageFile)}` : '',
    status: String(r.status || 'pending'),
    ipHash: String(r.ip_hash || ''),
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  };
}

async function createGoodDeedPost({
  playerId = '',
  authorName = 'Giáo dân',
  story = '',
  imageFile = '',
  status = 'pending',
  ipHash = '',
  createdAt = Date.now(),
  approvedAt = null
}) {
  const safeAuthor = String(authorName || 'Giáo dân').replace(/\s+/g, ' ').trim().slice(0, 32) || 'Giáo dân';
  const safeStory = String(story || '').replace(/\s+/g, ' ').trim().slice(0, 220);
  const safeImageFile = String(imageFile || '').trim().slice(0, 160);
  const safeStatus = status === 'approved' ? 'approved' : 'pending';
  const safeApprovedAt = safeStatus === 'approved' ? approvedAt || createdAt : null;

  const res = await pool.query(
    `INSERT INTO web_good_deeds (
       player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id`,
    [
      String(playerId || '').slice(0, 64),
      safeAuthor,
      safeStory,
      safeImageFile,
      safeStatus,
      String(ipHash || '').slice(0, 64),
      Number(createdAt) || Date.now(),
      safeApprovedAt
    ]
  );

  invalidateGoodDeedsCache();
  return {
    id: Number(res.rows[0] && res.rows[0].id),
    playerId: String(playerId || '').slice(0, 64),
    authorName: safeAuthor,
    story: safeStory,
    imageFile: safeImageFile,
    imageUrl: safeImageFile ? `/api/good-deeds/image/${encodeURIComponent(safeImageFile)}` : '',
    status: safeStatus,
    ipHash: String(ipHash || '').slice(0, 64),
    createdAt: Number(createdAt) || Date.now(),
    approvedAt: safeApprovedAt
  };
}

async function getGoodDeedById(id) {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const res = await pool.query(
    `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds
     WHERE id = $1
     LIMIT 1`,
    [safeId]
  );
  return mapGoodDeedRow(res.rows[0]);
}

async function getGoodDeedByIpHash(ipHash) {
  const safeIp = String(ipHash || '').trim().slice(0, 64);
  if (!safeIp) return null;
  const res = await pool.query(
    `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds
     WHERE ip_hash = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [safeIp]
  );
  return mapGoodDeedRow(res.rows[0]);
}

async function getPublicGoodDeedsSnapshot({ limit = 24 } = {}) {
  const safeLimit = Math.min(60, Math.max(4, Number(limit) || 24));
  const now = Date.now();
  if (cachedGoodDeedsSnapshot && now - cachedGoodDeedsSnapshotAt < 8000) {
    return {
      items: cachedGoodDeedsSnapshot.items.slice(0, safeLimit),
      totalApprovedCount: cachedGoodDeedsSnapshot.totalApprovedCount
    };
  }

  const fromRedis = await cacheGetJson(KEY_PUBLIC_GOOD_DEEDS);
  if (fromRedis && Array.isArray(fromRedis.items)) {
    cachedGoodDeedsSnapshot = fromRedis;
    cachedGoodDeedsSnapshotAt = now;
    return {
      items: fromRedis.items.slice(0, safeLimit),
      totalApprovedCount: Number(fromRedis.totalApprovedCount) || fromRedis.items.length
    };
  }

  const [rowsRes, countRes] = await Promise.all([
    pool.query(
      `SELECT id, player_id, author_name, story, image_file, status, created_at, approved_at
       FROM web_good_deeds
       WHERE status = 'approved'
       ORDER BY COALESCE(approved_at, created_at) DESC, id DESC
       LIMIT 60`
    ),
    pool.query(
      `SELECT COUNT(*) AS c FROM web_good_deeds WHERE status = 'approved'`
    )
  ]);

  const items = rowsRes.rows.map((r) => ({
    id: Number(r.id),
    authorName: String(r.author_name || 'Giáo dân'),
    story: String(r.story || ''),
    imageFile: String(r.image_file || ''),
    imageUrl: r.image_file ? `/api/good-deeds/image/${encodeURIComponent(r.image_file)}` : '',
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  }));
  const totalApprovedCount = Number(countRes.rows[0] && countRes.rows[0].c) || items.length;

  const snap = {
    items,
    totalApprovedCount
  };
  cachedGoodDeedsSnapshot = snap;
  cachedGoodDeedsSnapshotAt = now;
  cacheSetJson(KEY_PUBLIC_GOOD_DEEDS, snap, 60).catch(() => {});

  return {
    items: items.slice(0, safeLimit),
    totalApprovedCount
  };
}

async function countPendingGoodDeeds() {
  const cached = await cacheGetJson(KEY_PENDING_GOOD_DEEDS_COUNT);
  if (typeof cached === 'number') {
    return cached;
  }
  const res = await pool.query(
    `SELECT COUNT(*) AS c FROM web_good_deeds WHERE status = 'pending'`
  );
  const count = Number(res.rows[0] && res.rows[0].c) || 0;
  cacheSetJson(KEY_PENDING_GOOD_DEEDS_COUNT, count, 45).catch(() => {});
  return count;
}

async function queryAdminGoodDeeds({
  status = 'all',
  q = '',
  limit = 120,
  offset = 0
} = {}) {
  const safeLimit = Math.min(300, Math.max(1, Number(limit) || 120));
  const safeOffset = Math.max(0, Number(offset) || 0);
  const cleanQ = String(q || '').trim();
  const cleanStatus = status === 'pending' || status === 'approved' ? status : 'all';

  const conds = [];
  const params = [];
  if (cleanStatus !== 'all') {
    params.push(cleanStatus);
    conds.push(`status = $${params.length}`);
  }
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    const pIdx = params.length;
    conds.push(`(LOWER(author_name) LIKE LOWER($${pIdx}) OR LOWER(story) LIKE LOWER($${pIdx}))`);
  }

  const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const limitParam = params.length + 1;
  const offsetParam = params.length + 2;

  const [rowsRes, countRes, statsRes] = await Promise.all([
    pool.query(
      `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
       FROM web_good_deeds
       ${whereClause}
       ORDER BY
         CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC,
         created_at DESC,
         id DESC
       LIMIT $${limitParam} OFFSET $${offsetParam}`,
      [...params, safeLimit, safeOffset]
    ),
    pool.query(
      `SELECT COUNT(*) AS c FROM web_good_deeds ${whereClause}`,
      params
    ),
    pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_cnt,
         COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved_cnt
       FROM web_good_deeds`
    )
  ]);

  const rows = rowsRes.rows.map(mapGoodDeedRow);
  const total = Number(countRes.rows[0] && countRes.rows[0].c) || 0;
  const st = statsRes.rows[0] || {};
  return {
    rows,
    total,
    pendingCount: Number(st.pending_cnt) || 0,
    approvedCount: Number(st.approved_cnt) || 0
  };
}

async function updateGoodDeedStatus(id, nextStatus = 'approved') {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const safeStatus = nextStatus === 'approved' ? 'approved' : 'pending';
  const approvedAt = safeStatus === 'approved' ? Date.now() : null;

  await pool.query(
    `UPDATE web_good_deeds
     SET status = $1, approved_at = $2
     WHERE id = $3`,
    [safeStatus, approvedAt, safeId]
  );
  invalidateGoodDeedsCache();
  return getGoodDeedById(safeId);
}

async function deleteGoodDeedPost(id) {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const existing = await getGoodDeedById(safeId);
  if (!existing) return null;
  await pool.query(`DELETE FROM web_good_deeds WHERE id = $1`, [safeId]);
  invalidateGoodDeedsCache();
  return existing;
}

async function clearGoodDeeds(mode = 'pending') {
  let rowsToDelete = [];
  if (mode === 'all') {
    const res = await pool.query(`SELECT id, image_file FROM web_good_deeds`);
    rowsToDelete = res.rows || [];
    await pool.query(`DELETE FROM web_good_deeds`);
  } else {
    const res = await pool.query(
      `SELECT id, image_file FROM web_good_deeds WHERE status = 'pending'`
    );
    rowsToDelete = res.rows || [];
    await pool.query(`DELETE FROM web_good_deeds WHERE status = 'pending'`);
  }
  invalidateGoodDeedsCache();
  return rowsToDelete.map((r) => String(r.image_file || '')).filter(Boolean);
}

async function exportGoodDeedsAsCsv() {
  const res = await pool.query(
    `SELECT id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds
     ORDER BY created_at DESC, id DESC
     LIMIT 5000`
  );
  const header = [
    'ID',
    'Người Chia Sẻ',
    'Câu Chuyện Việc Tốt',
    'Tệp Ảnh',
    'Trạng Thái',
    'IP Hash',
    'Thời Gian Gửi',
    'Thời Gian Duyệt'
  ].join(',');

  const lines = res.rows.map((r) =>
    [
      r.id,
      r.author_name,
      r.story,
      r.image_file,
      r.status === 'approved' ? 'Đã duyệt lên tường' : 'Chờ duyệt',
      (r.ip_hash || '').slice(0, 12),
      formatViDateTime(r.created_at),
      r.approved_at ? formatViDateTime(r.approved_at) : ''
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  DATA_DIR,
  DB_PATH,
  DATABASE_URL,
  LEGACY_SQLITE_PATH,
  RETIRED_SQLITE_PATH,
  PG_MIGRATED_SENTINEL_PATH,
  SETTINGS_JSON_PATH,
  escapeCsvCell,
  serializeBoundedTranscriptJson,
  pool,
  initDatabase,
  closeDatabase,
  getPostgresHealth,
  saveWebChatMessage,
  getRecentWebChats,
  queryWebChatHistory,
  deleteWebChatMessage,
  clearWebChatHistory,
  exportWebChatsAsCsv,
  loadPersistedSettings,
  savePersistedSettings,
  loadAppStateJson,
  saveAppStateJson,
  countAdminUsers,
  getAdminByUsername,
  getAdminById,
  createAdminUser,
  updateAdminCredentials,
  createAdminSession,
  getAdminSessionByHash,
  deleteAdminSessionByHash,
  deleteOtherAdminSessions,
  deleteAllAdminSessions,
  pruneExpiredAdminSessions,
  createWebDonation,
  getWebDonationById,
  getPublicDonationsSnapshot,
  countPendingDonations,
  countClientPendingDonations,
  queryAdminDonations,
  updateWebDonationStatus,
  deleteWebDonation,
  clearWebDonations,
  exportWebDonationsAsCsv,
  createOrUpdateConfessionRecord,
  queryAdminConfessions,
  deleteWebConfession,
  clearWebConfessions,
  exportWebConfessionsAsCsv,
  recordTrafficMetricPoint,
  pruneOldTrafficMetrics,
  queryTrafficTimeline,
  exportTrafficTimelineAsCsv,
  createGoodDeedPost,
  getGoodDeedById,
  getGoodDeedByIpHash,
  getPublicGoodDeedsSnapshot,
  countPendingGoodDeeds,
  queryAdminGoodDeeds,
  updateGoodDeedStatus,
  deleteGoodDeedPost,
  clearGoodDeeds,
  exportGoodDeedsAsCsv
};
