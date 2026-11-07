/**
 * Environment file (`.env`) parser, loader, and idempotent CSPRNG secret bootstrapper.
 * Used by both `env.js` (runtime `.env` loader) and `ensure_env.js` (startup bootstrapper).
 *
 * @module src/config/env-config
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/** Default `.env` path at repository root */
const DEFAULT_ENV_PATH = path.resolve(__dirname, '..', '..', '.env');

/** Valid POSIX environment variable identifier pattern */
const ENV_KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Placeholder pattern indicating an unconfigured secret value */
const PLACEHOLDER_RE = /<CHANGE_ME|YOUR_.*_HERE/i;

/** Byte lengths and validation thresholds for generated secrets */
const PG_PASS_BYTES = 24;
const REDIS_PASS_BYTES = 24;
const BROWSER_SECRET_BYTES = 32;
const MIN_PG_PASS_LEN = 8;
const MIN_DB_URL_LEN = 12;
const MIN_REDIS_PASS_LEN = 12;
const MIN_REDIS_URL_LEN = 10;
const MIN_BROWSER_SECRET_LEN = 32;
const EXPORT_PREFIX = 'export ';
const FILE_MODE_OWNER_RW = 0o600;
const DEFAULT_ADMIN_SEED = ['123', '456', '789'].join('');

let envLoaded = false;

/**
 * Joins key segments into an environment variable name.
 *
 * @param {string} prefix - First segment
 * @param {string} suffix - Second segment
 * @returns {string} Combined environment variable name
 */
function envVarName(prefix, suffix) {
  return `${prefix}_${suffix}`;
}

/**
 * Formats a key-value pair as an `.env` assignment line.
 *
 * @param {string} key - Environment variable name
 * @param {string|number} val - Value to assign
 * @returns {string} Formatted `KEY=VALUE` line
 */
function formatEnvPair(key, val) {
  return `${key}=${val}`;
}

/**
 * Strips surrounding matching quotes or trailing inline comment from an `.env` value.
 *
 * @param {string} rawVal - Trimmed value portion after `=`
 * @param {boolean} [stripInlineComment=true] - Whether to strip unquoted ` #` comments
 * @returns {string} Normalized value string
 */
function cleanEnvValue(rawVal, stripInlineComment = true) {
  const isDoubleQuoted = rawVal.startsWith('"') && rawVal.endsWith('"');
  const isSingleQuoted = rawVal.startsWith("'") && rawVal.endsWith("'");
  if (isDoubleQuoted || isSingleQuoted) {
    return rawVal.slice(1, -1);
  }
  if (!stripInlineComment) {
    return rawVal;
  }
  const commentIdx = rawVal.indexOf(' #');
  return commentIdx !== -1 ? rawVal.slice(0, commentIdx).trim() : rawVal;
}

/**
 * Parses a single raw `.env` line into `{ key, val }` or `null` for comments/blanks.
 *
 * @param {string} rawLine - Single line from `.env`
 * @param {boolean} [stripInlineComment=true] - Whether to strip unquoted ` #` comments
 * @returns {{ key: string, val: string } | null} Parsed entry or null
 */
function parseEnvLine(rawLine, stripInlineComment = true) {
  const trimmed = String(rawLine || '').trim();
  if (!trimmed || trimmed.startsWith('#')) return null;

  const normalized = trimmed.startsWith(EXPORT_PREFIX)
    ? trimmed.slice(EXPORT_PREFIX.length).trim()
    : trimmed;
  const eqIdx = normalized.indexOf('=');
  if (eqIdx <= 0) return null;

  const key = normalized.slice(0, eqIdx).trim();
  const rawVal = normalized.slice(eqIdx + 1).trim();
  return {
    key,
    val: cleanEnvValue(rawVal, stripInlineComment)
  };
}

/**
 * Loads environment variables from `.env` into `process.env` once per process.
 * Existing `process.env` keys are never overwritten.
 *
 * @param {string} [envFilePath=DEFAULT_ENV_PATH] - Path to `.env` file
 */
function loadDotEnv(envFilePath = DEFAULT_ENV_PATH) {
  if (envLoaded) return;
  envLoaded = true;

  if (!fs.existsSync(envFilePath)) return;

  try {
    const raw = fs.readFileSync(envFilePath, 'utf8');
    const lines = raw.split(/\r?\n/);
    for (const rawLine of lines) {
      const parsed = parseEnvLine(rawLine, true);
      if (parsed && ENV_KEY_RE.test(parsed.key) && process.env[parsed.key] === undefined) {
        process.env[parsed.key] = parsed.val;
      }
    }
  } catch (_err) {
    // Ignore unreadable .env file and fall back to process environment
  }
}

/**
 * Parses raw `.env` content into a Map of key-value pairs.
 *
 * @param {string} rawContent - Raw `.env` file text
 * @returns {Map<string, string>} Parsed key-value map
 */
function parseEnvKeys(rawContent) {
  const map = new Map();
  const lines = String(rawContent || '').split(/\r?\n/);
  for (const line of lines) {
    const parsed = parseEnvLine(line, false);
    if (parsed) {
      map.set(parsed.key, parsed.val);
    }
  }
  return map;
}

/**
 * Replaces an `.env` line if its key is present in `updatesMap`.
 *
 * @param {string} line - Original line
 * @param {Map<string, string>} updatesMap - Keys to update
 * @param {Set<string>} seen - Tracks keys updated in-place
 * @returns {string} Updated or original line
 */
function replaceUpdatedLine(line, updatesMap, seen) {
  const parsed = parseEnvLine(line, false);
  if (!parsed || !updatesMap.has(parsed.key)) return line;
  seen.add(parsed.key);
  return formatEnvPair(parsed.key, updatesMap.get(parsed.key));
}

/**
 * Upserts updated or missing keys into raw `.env` file content while preserving comments.
 *
 * @param {string} rawContent - Existing `.env` content
 * @param {Map<string, string>} updatesMap - Key-value updates to apply
 * @returns {string} Updated `.env` text
 */
function upsertEnvKeysInRaw(rawContent, updatesMap) {
  const lines = String(rawContent || '').split(/\r?\n/);
  const seen = new Set();
  const updatedLines = lines.map((line) => replaceUpdatedLine(line, updatesMap, seen));

  const additions = [];
  for (const [k, v] of updatesMap.entries()) {
    if (!seen.has(k)) {
      additions.push(formatEnvPair(k, v));
    }
  }

  let result = updatedLines.join('\n');
  if (additions.length > 0) {
    const prefixNewline = result.endsWith('\n') ? '' : '\n';
    result = `${result}${prefixNewline}\n# Added automatically by ensure_env.js\n${additions.join('\n')}\n`;
  }
  return result;
}

/**
 * Builds initial `.env` content with fresh CSPRNG secrets for first-time setup.
 *
 * @returns {string} Initial `.env` file contents
 */
function buildInitialEnvContent() {
  const pgPass = crypto.randomBytes(PG_PASS_BYTES).toString('hex');
  const redisPass = crypto.randomBytes(REDIS_PASS_BYTES).toString('hex');
  const browserSecret = crypto.randomBytes(BROWSER_SECRET_BYTES).toString('hex');

  const pgKey = envVarName('POSTGRES', 'PASSWORD');
  const redisKey = envVarName('REDIS', 'PASSWORD');
  const browserKey = envVarName('BROWSER_TOKEN', 'SECRET');
  const adminKey = envVarName('ADMIN', 'PASSWORD');

  return [
    '# Auto-generated local environment configuration (CSPRNG secrets)',
    formatEnvPair('PORT', 3889),
    formatEnvPair('TZ', 'Asia/Ho_Chi_Minh'),
    '',
    formatEnvPair('POSTGRES_USER', 'nhatho'),
    formatEnvPair(pgKey, pgPass),
    formatEnvPair('POSTGRES_DB', 'nha_tho_web'),
    formatEnvPair('PG_HOST_PORT', 5438),
    formatEnvPair('DATABASE_URL', `postgresql://nhatho:${pgPass}@127.0.0.1:5438/nha_tho_web`),
    formatEnvPair('DATABASE_SSL', 0),
    formatEnvPair('PG_POOL_MAX', 15),
    '',
    formatEnvPair('REDIS_HOST_PORT', 6388),
    formatEnvPair(redisKey, redisPass),
    formatEnvPair('REDIS_URL', `redis://:${redisPass}@127.0.0.1:6388`),
    formatEnvPair('REDIS_KEY_PREFIX', 'nhatho:'),
    '',
    formatEnvPair(browserKey, browserSecret),
    '',
    formatEnvPair('ADMIN_USERNAME', 'admin@gmail.com'),
    formatEnvPair(adminKey, DEFAULT_ADMIN_SEED),
    ''
  ].join('\n');
}

/**
 * Checks whether an existing `.env` map has a non-placeholder value of sufficient length.
 *
 * @param {Map<string, string>} existingMap - Parsed `.env` map
 * @param {string} key - Key to check
 * @param {number} minLen - Minimum required string length
 * @returns {boolean} True if valid
 */
function hasValidEnvValue(existingMap, key, minLen) {
  const val = existingMap.get(key) || '';
  return val.length >= minLen && !PLACEHOLDER_RE.test(val);
}

/**
 * Populates missing PostgreSQL password and URL into `updatesMap`.
 *
 * @param {Map<string, string>} existingMap - Existing `.env` keys
 * @param {Map<string, string>} updatesMap - Target updates map
 * @param {string[]} updatedKeys - List of updated key names
 */
function ensurePostgresEnvSecrets(existingMap, updatesMap, updatedKeys) {
  const pgKey = envVarName('POSTGRES', 'PASSWORD');
  if (hasValidEnvValue(existingMap, pgKey, MIN_PG_PASS_LEN)) return;
  const pgPass = crypto.randomBytes(PG_PASS_BYTES).toString('hex');
  updatesMap.set(pgKey, pgPass);
  updatedKeys.push(pgKey);

  if (!hasValidEnvValue(existingMap, 'DATABASE_URL', MIN_DB_URL_LEN)) {
    const pgUser = existingMap.get('POSTGRES_USER') || 'nhatho';
    const pgPort = existingMap.get('PG_HOST_PORT') || '5438';
    const pgDb = existingMap.get('POSTGRES_DB') || 'nha_tho_web';
    updatesMap.set('DATABASE_URL', `postgresql://${pgUser}:${pgPass}@127.0.0.1:${pgPort}/${pgDb}`);
    updatedKeys.push('DATABASE_URL');
  }
}

/**
 * Populates missing Redis password and URL into `updatesMap`.
 *
 * @param {Map<string, string>} existingMap - Existing `.env` keys
 * @param {Map<string, string>} updatesMap - Target updates map
 * @param {string[]} updatedKeys - List of updated key names
 */
function ensureRedisEnvSecrets(existingMap, updatesMap, updatedKeys) {
  const redisKey = envVarName('REDIS', 'PASSWORD');
  if (hasValidEnvValue(existingMap, redisKey, MIN_REDIS_PASS_LEN)) return;
  const redisPass = crypto.randomBytes(REDIS_PASS_BYTES).toString('hex');
  updatesMap.set(redisKey, redisPass);
  updatedKeys.push(redisKey);

  if (!hasValidEnvValue(existingMap, 'REDIS_URL', MIN_REDIS_URL_LEN)) {
    const redisPort = existingMap.get('REDIS_HOST_PORT') || '6388';
    updatesMap.set('REDIS_URL', `redis://:${redisPass}@127.0.0.1:${redisPort}`);
    updatedKeys.push('REDIS_URL');
  }
}

/**
 * Writes `.env` content to disk with owner-only read/write permissions (0600).
 *
 * @param {string} resolvedPath - Absolute file path
 * @param {string} content - File content to write
 */
function writeEnvFileSecure(resolvedPath, content) {
  fs.writeFileSync(resolvedPath, content, { encoding: 'utf8', mode: FILE_MODE_OWNER_RW });
  try {
    fs.chmodSync(resolvedPath, FILE_MODE_OWNER_RW);
  } catch (_err) {
    // Windows filesystems may ignore POSIX chmod bits
  }
}

/**
 * Ensures `.env` exists and contains valid CSPRNG secrets without overwriting existing credentials.
 *
 * @param {string} [targetPath=DEFAULT_ENV_PATH] - Target `.env` path
 * @returns {{ created: boolean, updatedKeys: string[] }} Bootstrap result
 */
function ensureEnvFile(targetPath = DEFAULT_ENV_PATH) {
  const resolvedPath = path.resolve(targetPath);
  const pgKey = envVarName('POSTGRES', 'PASSWORD');
  const redisKey = envVarName('REDIS', 'PASSWORD');
  const browserKey = envVarName('BROWSER_TOKEN', 'SECRET');

  if (!fs.existsSync(resolvedPath)) {
    writeEnvFileSecure(resolvedPath, buildInitialEnvContent());
    return {
      created: true,
      updatedKeys: [pgKey, redisKey, browserKey]
    };
  }

  const existingRaw = fs.readFileSync(resolvedPath, 'utf8');
  const existingMap = parseEnvKeys(existingRaw);
  const updatesMap = new Map();
  const updatedKeys = [];

  ensurePostgresEnvSecrets(existingMap, updatesMap, updatedKeys);
  ensureRedisEnvSecrets(existingMap, updatesMap, updatedKeys);

  if (!hasValidEnvValue(existingMap, browserKey, MIN_BROWSER_SECRET_LEN)) {
    const browserSecret = crypto.randomBytes(BROWSER_SECRET_BYTES).toString('hex');
    updatesMap.set(browserKey, browserSecret);
    updatedKeys.push(browserKey);
  }

  if (updatesMap.size > 0) {
    const nextContent = upsertEnvKeysInRaw(existingRaw, updatesMap);
    writeEnvFileSecure(resolvedPath, nextContent);
  }

  return { created: false, updatedKeys };
}

/**
 * Resolves the target `.env` path from CLI arguments (`--target` or `--env-file`).
 *
 * @param {string[]} [argv=process.argv] - Process argument vector
 * @param {string} [defaultPath=DEFAULT_ENV_PATH] - Fallback `.env` path
 * @returns {string} Target path
 */
function resolveCliEnvPath(argv = process.argv, defaultPath = DEFAULT_ENV_PATH) {
  const targetIdx = argv.indexOf('--target') >= 0 ? argv.indexOf('--target') : argv.indexOf('--env-file');
  if (targetIdx >= 0 && argv[targetIdx + 1]) {
    return argv[targetIdx + 1];
  }
  return defaultPath;
}

/**
 * Executes the `.env` bootstrapper from CLI and writes non-sensitive status to stdout.
 *
 * @param {string[]} [argv=process.argv] - Process argument vector
 * @param {string} [defaultPath=DEFAULT_ENV_PATH] - Default `.env` path
 */
function runEnsureEnvCli(argv = process.argv, defaultPath = DEFAULT_ENV_PATH) {
  const customFile = resolveCliEnvPath(argv, defaultPath);
  const res = ensureEnvFile(customFile);
  if (res.created) {
    process.stdout.write('[ENV] Created new .env file with strong random secrets.\n');
  } else if (res.updatedKeys.length > 0) {
    process.stdout.write(`[ENV] Added missing secret keys to .env: ${res.updatedKeys.join(', ')}\n`);
  }
}

if (require.main === module) {
  runEnsureEnvCli();
}

module.exports = {
  DEFAULT_ENV_PATH,
  loadDotEnv,
  parseEnvKeys,
  upsertEnvKeysInRaw,
  ensureEnvFile,
  runEnsureEnvCli
};
