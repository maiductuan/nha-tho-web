/**
 * One-time data migration from legacy `web_church.sqlite` into PostgreSQL.
 * Transfers `app_settings`, `admin_users`, `admin_sessions`, `web_chat_messages`,
 * and `web_donations` inside a single ACID transaction and resets sequences.
 *
 * @module src/infra/db/sqlite-migration
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { LEGACY_SQLITE_PATH } = require('./db-config');

/**
 * Checks whether a table exists in the given SQLite database instance.
 *
 * @param {object} sqliteDb - `DatabaseSync` instance
 * @param {string} tableName - Table name to check
 * @returns {boolean} True if table exists
 */
function hasSqliteTable(sqliteDb, tableName) {
  const row = sqliteDb
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
    .get(tableName);
  return Boolean(row && row.name);
}

/**
 * Reads all rows from a legacy SQLite table if the table exists.
 *
 * @param {object} sqliteDb - `DatabaseSync` instance
 * @param {string} tableName - Table name
 * @param {string} sql - SELECT query
 * @param {...unknown} params - Optional bind parameters
 * @returns {object[]} Array of rows
 */
function readSqliteRowsIfPresent(sqliteDb, tableName, sql, ...params) {
  if (!hasSqliteTable(sqliteDb, tableName)) return [];
  return sqliteDb.prepare(sql).all(...params);
}

/**
 * Loads all migratable table rows from the legacy SQLite database.
 *
 * @param {object} sqliteDb - `DatabaseSync` instance
 * @returns {object} Grouped table rows
 */
function loadLegacySqliteDataset(sqliteDb) {
  return {
    settingsRows: readSqliteRowsIfPresent(
      sqliteDb,
      'app_settings',
      `SELECT key, value_json, updated_at FROM app_settings`
    ),
    adminRows: readSqliteRowsIfPresent(
      sqliteDb,
      'admin_users',
      `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
       FROM admin_users ORDER BY id ASC`
    ),
    sessionRows: readSqliteRowsIfPresent(
      sqliteDb,
      'admin_sessions',
      `SELECT session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
       FROM admin_sessions WHERE expires_at > ?`,
      Date.now()
    ),
    chatRows: readSqliteRowsIfPresent(
      sqliteDb,
      'web_chat_messages',
      `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
       FROM web_chat_messages ORDER BY id ASC`
    ),
    donationRows: readSqliteRowsIfPresent(
      sqliteDb,
      'web_donations',
      `SELECT id, player_id, donor_name, amount, message, transfer_code, status, ip_hash, created_at, approved_at
       FROM web_donations ORDER BY id ASC`
    )
  };
}

/**
 * Migrates `app_settings` rows into PostgreSQL.
 *
 * @param {object} pgClient - Connected PostgreSQL transaction client
 * @param {object[]} settingsRows - Legacy settings rows
 */
async function migrateSettingsRows(pgClient, settingsRows) {
  for (const s of settingsRows) {
    let jsonPayload = '{}';
    try {
      jsonPayload = JSON.stringify(JSON.parse(s.value_json));
    } catch (_err) {
      jsonPayload = JSON.stringify(String(s.value_json || ''));
    }
    await pgClient.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (key) DO NOTHING`,
      [String(s.key), jsonPayload, Number(s.updated_at) || Date.now()]
    );
  }
}

/**
 * Migrates `admin_users` rows and synchronizes the serial sequence.
 *
 * @param {object} pgClient - Connected PostgreSQL transaction client
 * @param {object[]} adminRows - Legacy admin user rows
 */
async function migrateAdminUserRows(pgClient, adminRows) {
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
}

/**
 * Migrates active `admin_sessions` rows into PostgreSQL.
 *
 * @param {object} pgClient - Connected PostgreSQL transaction client
 * @param {object[]} sessionRows - Legacy session rows
 */
async function migrateAdminSessionRows(pgClient, sessionRows) {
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
}

/**
 * Migrates `web_chat_messages` rows and synchronizes the serial sequence.
 *
 * @param {object} pgClient - Connected PostgreSQL transaction client
 * @param {object[]} chatRows - Legacy chat rows
 */
async function migrateChatMessageRows(pgClient, chatRows) {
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
}

/**
 * Migrates `web_donations` rows and synchronizes the serial sequence.
 *
 * @param {object} pgClient - Connected PostgreSQL transaction client
 * @param {object[]} donationRows - Legacy donation rows
 */
async function migrateDonationRows(pgClient, donationRows) {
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
}

/**
 * Executes the full dataset migration inside an open PostgreSQL transaction.
 *
 * @param {object} pgClient - PostgreSQL client
 * @param {object} data - Loaded SQLite dataset
 * @returns {Promise<object>} Migration summary metadata
 */
async function runTransactionalMigration(pgClient, data) {
  await pgClient.query('BEGIN');
  await migrateSettingsRows(pgClient, data.settingsRows);
  await migrateAdminUserRows(pgClient, data.adminRows);
  await migrateAdminSessionRows(pgClient, data.sessionRows);
  await migrateChatMessageRows(pgClient, data.chatRows);
  await migrateDonationRows(pgClient, data.donationRows);

  const summary = {
    migratedAt: Date.now(),
    source: path.basename(LEGACY_SQLITE_PATH),
    counts: {
      settings: data.settingsRows.length,
      admins: data.adminRows.length,
      sessions: data.sessionRows.length,
      chats: data.chatRows.length,
      donations: data.donationRows.length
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
  return summary;
}

/**
 * Safely rolls back a failed PostgreSQL transaction and closes resources.
 *
 * @param {object|null} pgClient - PostgreSQL client
 */
async function rollbackSafe(pgClient) {
  if (!pgClient) return;
  try {
    await pgClient.query('ROLLBACK');
  } catch (_err) {
    // Ignore rollback failure on broken connection
  }
}

/**
 * Safely closes a SQLite database handle.
 *
 * @param {object|null} sqliteDb - `DatabaseSync` instance
 */
function closeSqliteSafe(sqliteDb) {
  if (!sqliteDb) return;
  try {
    sqliteDb.close();
  } catch (_err) {
    // Ignore close error
  }
}

/**
 * Loads `DatabaseSync` from `node:sqlite` if supported by the current Node runtime.
 *
 * @returns {Function|null} `DatabaseSync` constructor or null
 */
function loadNodeSqliteConstructor() {
  try {
    const { DatabaseSync } = require('node:sqlite');
    return DatabaseSync;
  } catch (_err) {
    // node:sqlite not available in this Node version
    return null;
  }
}

/**
 * Migrates data from `web_church.sqlite` into PostgreSQL if not already migrated.
 *
 * @param {object} pool - Database pool facade
 * @returns {Promise<object>} Migration status result
 */
async function migrateFromLegacySqliteIfNeeded(pool) {
  const checkRes = await pool.query(
    `SELECT value_json FROM app_settings WHERE key = 'sqlite_migrated_v1' LIMIT 1`
  );
  if (checkRes.rowCount > 0) {
    return { migrated: false, reason: 'already_migrated' };
  }

  if (!fs.existsSync(LEGACY_SQLITE_PATH)) {
    const freshMeta = JSON.stringify({ migratedAt: Date.now(), source: 'fresh_postgres' });
    await pool.query(
      `INSERT INTO app_settings (key, value_json, updated_at)
       VALUES ('sqlite_migrated_v1', $1::jsonb, $2)
       ON CONFLICT (key) DO NOTHING`,
      [freshMeta, Date.now()]
    );
    return { migrated: false, reason: 'no_sqlite_file' };
  }

  const DatabaseSync = loadNodeSqliteConstructor();
  if (!DatabaseSync) {
    return { migrated: false, reason: 'node_sqlite_unavailable' };
  }

  let sqliteDb = null;
  let pgClient = null;
  try {
    sqliteDb = new DatabaseSync(LEGACY_SQLITE_PATH);
    const dataset = loadLegacySqliteDataset(sqliteDb);
    pgClient = await pool.connect();
    const summary = await runTransactionalMigration(pgClient, dataset);
    process.stdout.write(
      ` 🔄 [Migration] Đã chuyển dữ liệu từ SQLite sang PostgreSQL: ` +
        `${dataset.adminRows.length} Admin, ${dataset.chatRows.length} Chat, ${dataset.donationRows.length} Công ích\n`
    );
    return { migrated: true, ...summary };
  } catch (err) {
    await rollbackSafe(pgClient);
    process.stderr.write(` ⚠️ [Migration] Bỏ qua migrate SQLite cũ: ${err.message || err}\n`);
    return { migrated: false, error: err.message || String(err) };
  } finally {
    if (pgClient) pgClient.release();
    closeSqliteSafe(sqliteDb);
  }
}

module.exports = {
  migrateFromLegacySqliteIfNeeded
};
