/**
 *PostgreSQL and SQLite fallback schema definitions, legacy SQLite retirement,
 * and initial data hygiene helpers.
 *
 * Schema Overview:
 * - `web_chat_messages`: Real-user Cathedral chat and candle messages.
 * - `app_settings`: JSONB key-value store for church web settings and runtime state.
 * - `admin_users`: Administrator accounts with salted password hashes and roles.
 * - `admin_sessions`: Active administrator sessions with CSRF tokens and expiry.
 * - `web_donations`: Public Honor Board (Bảng Vàng Công Ích) submissions and approvals.
 * - `web_confessions`: Confidential confessional booth transcripts (Admin-only).
 * - `web_traffic_metrics`: 1-minute bucketed CCU and queue timeline metrics.
 * - `web_good_deeds`: Parish Community Hall (Bức Tường Việc Tốt) photo stories.
 *
 * @module src/infra/db/schema-migration
 */
'use strict';

const fs = require('fs');
const {
  DATABASE_URL,
  LEGACY_SQLITE_PATH,
  RETIRED_SQLITE_PATH,
  PG_MIGRATED_SENTINEL_PATH
} = require('./db-config');

/** Owner-only read/write file mode (0600) */
const FILE_MODE_OWNER_RW = 0o600;

/** Primary PostgreSQL DDL schema for all application tables and indexes */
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
  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_player_id
    ON web_good_deeds(player_id);

  CREATE TABLE IF NOT EXISTS web_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(80) NOT NULL UNIQUE,
    password_salt VARCHAR(128) NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    nickname VARCHAR(64) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'male',
    outfit_id INTEGER NOT NULL DEFAULT 0,
    body_type VARCHAR(32) NOT NULL DEFAULT 'balanced',
    hair_id INTEGER NOT NULL DEFAULT 0,
    accessory_id INTEGER NOT NULL DEFAULT 0,
    completed_quests_json TEXT NOT NULL DEFAULT '[]',
    rosary_stats_json TEXT NOT NULL DEFAULT '{}',
    prefs_json TEXT NOT NULL DEFAULT '{}',
    candles_lit_count INTEGER NOT NULL DEFAULT 0,
    messages_count INTEGER NOT NULL DEFAULT 0,
    rosary_beads_count INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_web_users_username_lower
    ON web_users (LOWER(username));

  CREATE TABLE IF NOT EXISTS user_sessions (
    session_hash VARCHAR(128) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES web_users(id) ON DELETE CASCADE,
    username VARCHAR(80) NOT NULL,
    ip VARCHAR(96) DEFAULT '',
    user_agent VARCHAR(256) DEFAULT '',
    created_at BIGINT NOT NULL,
    expires_at BIGINT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);

  CREATE TABLE IF NOT EXISTS ip_bans (
    id BIGSERIAL PRIMARY KEY,
    ip_hash VARCHAR(64) NOT NULL UNIQUE,
    reason VARCHAR(200) DEFAULT '',
    banned_by VARCHAR(120) DEFAULT 'admin',
    created_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ip_bans_ip_hash ON ip_bans(ip_hash);
`;

/**
 * Local development SQLite fallback DDL schema mirroring all 8 PostgreSQL tables:
 * - Uses `AUTOINCREMENT` integer keys and `TEXT` columns compatible with `node:sqlite`.
 * - Enables `WAL` journal mode and foreign key constraints.
 */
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
  CREATE INDEX IF NOT EXISTS idx_web_good_deeds_player_id
    ON web_good_deeds(player_id);
  CREATE TABLE IF NOT EXISTS web_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    nickname TEXT NOT NULL DEFAULT '',
    gender TEXT NOT NULL DEFAULT 'male',
    outfit_id INTEGER NOT NULL DEFAULT 0,
    body_type TEXT NOT NULL DEFAULT 'balanced',
    hair_id INTEGER NOT NULL DEFAULT 0,
    accessory_id INTEGER NOT NULL DEFAULT 0,
    completed_quests_json TEXT NOT NULL DEFAULT '[]',
    rosary_stats_json TEXT NOT NULL DEFAULT '{}',
    prefs_json TEXT NOT NULL DEFAULT '{}',
    candles_lit_count INTEGER NOT NULL DEFAULT 0,
    messages_count INTEGER NOT NULL DEFAULT 0,
    rosary_beads_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user_sessions (
    session_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    username TEXT NOT NULL,
    ip TEXT DEFAULT '',
    user_agent TEXT DEFAULT '',
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);

  CREATE TABLE IF NOT EXISTS ip_bans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_hash TEXT NOT NULL UNIQUE,
    reason TEXT DEFAULT '',
    banned_by TEXT DEFAULT 'admin',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ip_bans_ip_hash ON ip_bans(ip_hash);
`;

/**
 * Applies owner-only permissions (0600) to a file path, ignoring Windows chmod limitations.
 *
 * @param {string} filePath - Target path
 */
function chmodRestrictedSafe(filePath) {
  try {
    fs.chmodSync(filePath, FILE_MODE_OWNER_RW);
  } catch (_err) {
    // Ignore chmod error on Windows
  }
}

/**
 * Renames a single SQLite file artifact (``, `-wal`, `-shm`) to its `.migrated` counterpart.
 *
 * @param {string} suffix - File suffix
 */
function renameSqliteArtifactSafe(suffix) {
  const src = `${LEGACY_SQLITE_PATH}${suffix}`;
  const dst = `${RETIRED_SQLITE_PATH}${suffix}`;
  if (!fs.existsSync(src)) return;
  try {
    fs.renameSync(src, dst);
    chmodRestrictedSafe(dst);
  } catch (_err) {
    // Ignore rename errors if file is locked
  }
}

/**
 * Writes the `.pg_migrated_v1` sentinel and renames legacy SQLite files after PostgreSQL is active.
 */
function retireLegacySqliteAfterPgReady() {
  try {
    if (!fs.existsSync(PG_MIGRATED_SENTINEL_PATH)) {
      fs.writeFileSync(
        PG_MIGRATED_SENTINEL_PATH,
        JSON.stringify({ retiredAt: Date.now() }),
        { encoding: 'utf8', mode: FILE_MODE_OWNER_RW }
      );
    }
  } catch (_err) {
    // Ignore sentinel write failure
  }

  for (const suffix of ['', '-wal', '-shm']) {
    renameSqliteArtifactSafe(suffix);
  }
}

/**
 * Determines whether local development SQLite fallback is permitted when PostgreSQL is unreachable.
 *
 * @param {Error & { code?: string }} err - Connection error from PostgreSQL
 * @returns {boolean} True if local SQLite fallback is allowed
 */
function canUseLocalSqliteFallback(err) {
  const isProdOrDocker =
    process.env.NODE_ENV === 'production' ||
    process.env.RUNNING_IN_DOCKER === '1' ||
    process.env.DISABLE_SQLITE_FALLBACK === '1';
  if (isProdOrDocker || fs.existsSync(PG_MIGRATED_SENTINEL_PATH)) {
    return false;
  }
  const code = String((err && err.code) || '');
  const msg = String((err && err.message) || '');
  const isConnRefused = code === 'ECONNREFUSED' || /ECONNREFUSED/i.test(msg);
  const isLocalHost = /@(localhost|127\.0\.0\.1)(:|\/)/i.test(DATABASE_URL);
  return isConnRefused && isLocalHost;
}

module.exports = {
  SCHEMA_SQL,
  SQLITE_FALLBACK_SCHEMA_SQL,
  retireLegacySqliteAfterPgReady,
  canUseLocalSqliteFallback
};
