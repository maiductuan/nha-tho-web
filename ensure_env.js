'use strict';

/**
 * Idempotent `.env` bootstrapper for local Docker / Node startup.
 * - Never prints secret values to stdout/stderr.
 * - Never overwrites an existing POSTGRES_PASSWORD or DATABASE_URL so live
 *   PostgreSQL volumes (`pgdata`) remain intact across upgrades.
 * - Appends CSPRNG REDIS_PASSWORD and BROWSER_TOKEN_SECRET if missing.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PLACEHOLDER_RE = /<CHANGE_ME|YOUR_.*_HERE/i;

function parseEnvKeys(rawContent) {
  const map = new Map();
  const lines = String(rawContent || '').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    map.set(key, val);
  }
  return map;
}

function upsertEnvKeysInRaw(rawContent, updatesMap) {
  const lines = String(rawContent || '').split(/\r?\n/);
  const seen = new Set();
  const updatedLines = lines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return line;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) return line;
    const key = trimmed.slice(0, eqIdx).trim();
    if (updatesMap.has(key)) {
      seen.add(key);
      return `${key}=${updatesMap.get(key)}`;
    }
    return line;
  });

  const additions = [];
  for (const [k, v] of updatesMap.entries()) {
    if (!seen.has(k)) {
      additions.push(`${k}=${v}`);
    }
  }

  let result = updatedLines.join('\n');
  if (additions.length > 0) {
    const prefixNewline = result.endsWith('\n') ? '' : '\n';
    result = `${result}${prefixNewline}\n# Added automatically by ensure_env.js\n${additions.join('\n')}\n`;
  }
  return result;
}

function ensureEnvFile(targetPath = path.join(__dirname, '.env')) {
  const resolvedPath = path.resolve(targetPath);

  if (!fs.existsSync(resolvedPath)) {
    const pgPass = crypto.randomBytes(24).toString('hex');
    const redisPass = crypto.randomBytes(24).toString('hex');
    const browserSecret = crypto.randomBytes(32).toString('hex');

    const initialContent = [
      '# Auto-generated local environment configuration (CSPRNG secrets)',
      'PORT=3889',
      'TZ=Asia/Ho_Chi_Minh',
      '',
      'POSTGRES_USER=nhatho',
      `POSTGRES_PASSWORD=${pgPass}`,
      'POSTGRES_DB=nha_tho_web',
      'PG_HOST_PORT=5438',
      `DATABASE_URL=postgresql://nhatho:${pgPass}@127.0.0.1:5438/nha_tho_web`,
      'DATABASE_SSL=0',
      'PG_POOL_MAX=15',
      '',
      'REDIS_HOST_PORT=6388',
      `REDIS_PASSWORD=${redisPass}`,
      `REDIS_URL=redis://:${redisPass}@127.0.0.1:6388`,
      'REDIS_KEY_PREFIX=nhatho:',
      '',
      `BROWSER_TOKEN_SECRET=${browserSecret}`,
      '',
      'ADMIN_USERNAME=admin@gmail.com',
      'ADMIN_PASSWORD=123456789',
      '',
    ].join('\n');

    fs.writeFileSync(resolvedPath, initialContent, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(resolvedPath, 0o600);
    } catch (_) {}
    return { created: true, updatedKeys: ['POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'BROWSER_TOKEN_SECRET'] };
  }

  const existingRaw = fs.readFileSync(resolvedPath, 'utf8');
  const existingMap = parseEnvKeys(existingRaw);
  const updatesMap = new Map();
  const updatedKeys = [];

  const hasValidValue = (key, minLen = 8) => {
    const v = existingMap.get(key) || '';
    return v.length >= minLen && !PLACEHOLDER_RE.test(v);
  };

  if (!hasValidValue('POSTGRES_PASSWORD', 8)) {
    const pgPass = crypto.randomBytes(24).toString('hex');
    updatesMap.set('POSTGRES_PASSWORD', pgPass);
    updatedKeys.push('POSTGRES_PASSWORD');
    if (!hasValidValue('DATABASE_URL', 12)) {
      const pgUser = existingMap.get('POSTGRES_USER') || 'nhatho';
      const pgPort = existingMap.get('PG_HOST_PORT') || '5438';
      const pgDb = existingMap.get('POSTGRES_DB') || 'nha_tho_web';
      updatesMap.set('DATABASE_URL', `postgresql://${pgUser}:${pgPass}@127.0.0.1:${pgPort}/${pgDb}`);
      updatedKeys.push('DATABASE_URL');
    }
  }

  if (!hasValidValue('REDIS_PASSWORD', 12)) {
    const redisPass = crypto.randomBytes(24).toString('hex');
    updatesMap.set('REDIS_PASSWORD', redisPass);
    updatedKeys.push('REDIS_PASSWORD');
    if (!hasValidValue('REDIS_URL', 10)) {
      const redisPort = existingMap.get('REDIS_HOST_PORT') || '6388';
      updatesMap.set('REDIS_URL', `redis://:${redisPass}@127.0.0.1:${redisPort}`);
      updatedKeys.push('REDIS_URL');
    }
  }

  if (!hasValidValue('BROWSER_TOKEN_SECRET', 32)) {
    const browserSecret = crypto.randomBytes(32).toString('hex');
    updatesMap.set('BROWSER_TOKEN_SECRET', browserSecret);
    updatedKeys.push('BROWSER_TOKEN_SECRET');
  }

  if (updatesMap.size > 0) {
    const nextContent = upsertEnvKeysInRaw(existingRaw, updatesMap);
    fs.writeFileSync(resolvedPath, nextContent, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(resolvedPath, 0o600);
    } catch (_) {}
  }

  return { created: false, updatedKeys };
}

if (require.main === module) {
  const targetIdx =
    process.argv.indexOf('--target') >= 0
      ? process.argv.indexOf('--target')
      : process.argv.indexOf('--env-file');
  const customFile = targetIdx >= 0 && process.argv[targetIdx + 1]
    ? process.argv[targetIdx + 1]
    : path.join(__dirname, '.env');
  const res = ensureEnvFile(customFile);
  if (res.created) {
    console.log('[ENV] Created new .env file with strong random secrets.');
  } else if (res.updatedKeys.length > 0) {
    console.log(`[ENV] Added missing secret keys to .env: ${res.updatedKeys.join(', ')}`);
  }
}

module.exports = {
  ensureEnvFile,
  parseEnvKeys,
};
