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

const PLACEHOLDER_RE = /^<CHANGE_ME/i;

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
    ].join('\n');

    fs.writeFileSync(resolvedPath, initialContent, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(resolvedPath, 0o600);
    } catch (_) {}
    return { created: true, updatedKeys: ['POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'BROWSER_TOKEN_SECRET'] };
  }

  const existingRaw = fs.readFileSync(resolvedPath, 'utf8');
  const existingMap = parseEnvKeys(existingRaw);
  const additions = [];
  const updatedKeys = [];

  const hasValidValue = (key, minLen = 8) => {
    const v = existingMap.get(key) || '';
    return v.length >= minLen && !PLACEHOLDER_RE.test(v);
  };

  if (!hasValidValue('POSTGRES_PASSWORD', 8)) {
    const pgPass = crypto.randomBytes(24).toString('hex');
    additions.push(`POSTGRES_PASSWORD=${pgPass}`);
    updatedKeys.push('POSTGRES_PASSWORD');
    if (!hasValidValue('DATABASE_URL', 12)) {
      const pgUser = existingMap.get('POSTGRES_USER') || 'nhatho';
      const pgPort = existingMap.get('PG_HOST_PORT') || '5438';
      const pgDb = existingMap.get('POSTGRES_DB') || 'nha_tho_web';
      additions.push(`DATABASE_URL=postgresql://${pgUser}:${pgPass}@127.0.0.1:${pgPort}/${pgDb}`);
      updatedKeys.push('DATABASE_URL');
    }
  }

  if (!hasValidValue('REDIS_PASSWORD', 12)) {
    const redisPass = crypto.randomBytes(24).toString('hex');
    additions.push(`REDIS_PASSWORD=${redisPass}`);
    updatedKeys.push('REDIS_PASSWORD');
  }

  if (!hasValidValue('BROWSER_TOKEN_SECRET', 32)) {
    const browserSecret = crypto.randomBytes(32).toString('hex');
    additions.push(`BROWSER_TOKEN_SECRET=${browserSecret}`);
    updatedKeys.push('BROWSER_TOKEN_SECRET');
  }

  if (additions.length > 0) {
    const prefixNewline = existingRaw.endsWith('\n') ? '' : '\n';
    const block = `${prefixNewline}\n# Added automatically by ensure_env.js\n${additions.join('\n')}\n`;
    fs.appendFileSync(resolvedPath, block, { encoding: 'utf8' });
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
