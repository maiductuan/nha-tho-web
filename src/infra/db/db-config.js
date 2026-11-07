/**
 * Database configuration, filesystem paths, PostgreSQL connection URL builder,
 * RFC 4180 formula-safe CSV cell escaping, and Vietnamese date formatting.
 *
 * @module src/infra/db/db-config
 */
'use strict';

require('../../config/env-config');
const fs = require('fs');
const path = require('path');

/** Root directory for persistent application data */
const DATA_DIR = path.resolve(
  process.env.NHA_THO_DATA_DIR || path.resolve(__dirname, '..', '..', '..', 'data')
);

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/** Legacy local SQLite database path */
const LEGACY_SQLITE_PATH = path.join(DATA_DIR, 'web_church.sqlite');

/** Retired SQLite path after migration to PostgreSQL */
const RETIRED_SQLITE_PATH = `${LEGACY_SQLITE_PATH}.migrated`;

/** Sentinel file indicating PostgreSQL migration has completed */
const PG_MIGRATED_SENTINEL_PATH = path.join(DATA_DIR, '.pg_migrated_v1');

/** Fallback JSON file path for church web settings */
const SETTINGS_JSON_PATH = path.join(DATA_DIR, 'settings.json');

/** Default PostgreSQL host port on local Docker setup */
const DEFAULT_PG_PORT = 5438;

/** PostgreSQL connection pool sizing and timeout constants */
const DEFAULT_PG_POOL_MAX = 15;
const MIN_PG_POOL_MAX = 2;
const MAX_PG_POOL_MAX = 50;
const PG_IDLE_TIMEOUT_MS = 30000;
const PG_CONN_TIMEOUT_MS = 5000;
const PG_QUERY_TIMEOUT_MS = 10000;

/**
 * Constructs the PostgreSQL connection URI from `DATABASE_URL` or discrete `POSTGRES_*` variables.
 *
 * @returns {string} PostgreSQL connection URI
 */
function buildDatabaseUrl() {
  if (process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim()) {
    return String(process.env.DATABASE_URL).trim();
  }
  const user = encodeURIComponent(process.env.POSTGRES_USER || 'nhatho');
  const rawPass = String(process.env.POSTGRES_PASSWORD || '');
  const passPart = rawPass ? `:${encodeURIComponent(rawPass)}` : '';
  const host = process.env.POSTGRES_HOST || '127.0.0.1';
  const port = Number(process.env.POSTGRES_PORT || process.env.PG_HOST_PORT || DEFAULT_PG_PORT);
  const dbName = encodeURIComponent(process.env.POSTGRES_DB || 'nha_tho_web');
  return `postgresql://${user}${passPart}@${host}:${port}/${dbName}`;
}

/**
 * Masks the password component of a PostgreSQL connection URL for safe display.
 *
 * @param {string} rawUrl - Raw PostgreSQL URL
 * @returns {string} Masked URL string
 */
function maskDatabaseUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.password) parsed.password = '***';
    return parsed.toString();
  } catch (_err) {
    // Fallback mask if URL cannot be parsed
    return 'postgresql://***';
  }
}

/** Active PostgreSQL connection URI */
const DATABASE_URL = buildDatabaseUrl();

/** Masked PostgreSQL connection string for logs and health checks */
const DB_PATH = maskDatabaseUrl(DATABASE_URL);

/** Whether TLS/SSL is enabled for the PostgreSQL connection */
const useSsl =
  process.env.DATABASE_SSL === '1' ||
  process.env.DATABASE_SSL === 'true' ||
  process.env.PGSSLMODE === 'require' ||
  /[?&]sslmode=require/i.test(DATABASE_URL);

/** Whether TLS certificate chain verification is enforced */
const verifySslCert = process.env.PGSSL_ALLOW_SELF_SIGNED !== '1';

/** Shared Vietnamese date-time formatter */
const VI_DATETIME_FMT = new Intl.DateTimeFormat('vi-VN', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

/**
 * Formats an epoch millisecond timestamp as a Vietnamese date-time string.
 *
 * @param {number|string} ts - Epoch timestamp in milliseconds
 * @returns {string} Formatted date-time or empty string
 */
function formatViDateTime(ts) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return '';
  return VI_DATETIME_FMT.format(new Date(num));
}

/**
 * Formula-injection-safe RFC 4180 CSV cell formatter.
 * Prefixes string values whose raw or left-trimmed text begins with
 * `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading single quote `'`.
 *
 * @param {unknown} val - Raw cell value
 * @returns {string} Escaped CSV cell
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

/**
 * Generates a comma-separated list of PostgreSQL positional parameter placeholders (`$1, $2, ...`).
 *
 * @param {number} count - Number of placeholders to generate
 * @param {number} [startIdx=1] - Starting 1-based parameter index
 * @returns {string} Placeholder list (e.g. `'$1, $2, $3'`)
 */
function buildParamPlaceholders(count, startIdx = 1) {
  return Array.from({ length: count }, (_, idx) => `$${startIdx + idx}`).join(', ');
}

/**
 * Joins non-empty SQL clauses with a single space without template interpolation inside `.query()`.
 *
 * @param {...string} clauses - SQL clause fragments
 * @returns {string} Combined SQL query text
 */
function composeSqlQuery(...clauses) {
  return clauses
    .map((c) => String(c || '').trim())
    .filter(Boolean)
    .join(' ');
}

module.exports = {
  DATA_DIR,
  LEGACY_SQLITE_PATH,
  RETIRED_SQLITE_PATH,
  PG_MIGRATED_SENTINEL_PATH,
  SETTINGS_JSON_PATH,
  DEFAULT_PG_POOL_MAX,
  MIN_PG_POOL_MAX,
  MAX_PG_POOL_MAX,
  PG_IDLE_TIMEOUT_MS,
  PG_CONN_TIMEOUT_MS,
  PG_QUERY_TIMEOUT_MS,
  DATABASE_URL,
  DB_PATH,
  useSsl,
  verifySslCert,
  buildDatabaseUrl,
  maskDatabaseUrl,
  formatViDateTime,
  escapeCsvCell,
  buildParamPlaceholders,
  composeSqlQuery
};
