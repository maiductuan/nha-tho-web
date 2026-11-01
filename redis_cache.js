require('./env');
const { createClient, RESP_TYPES } = require('redis');

// ============================================================================
// REDIS CACHE & DISTRIBUTED RATE-LIMIT LAYER (nha-tho-web)
// ============================================================================
// Caches hot reads (settings, public 2-sided Honor Boards, recent Cathedral
// chats, active Admin sessions, music playlist metadata, and Neural TTS MP3s)
// with graceful fallback to PostgreSQL/disk if Redis is temporarily offline.
// ============================================================================

const REDIS_URL = String(process.env.REDIS_URL || 'redis://127.0.0.1:6379').trim();
const REDIS_PASSWORD = String(process.env.REDIS_PASSWORD || '').trim();
const REDIS_ENABLED = process.env.REDIS_ENABLED !== '0' && Boolean(REDIS_URL);
const KEY_PREFIX = String(process.env.REDIS_KEY_PREFIX || 'nhatho:').trim() || 'nhatho:';

let redisClient = null;
let redisBufferClient = null;
let redisReady = false;
let hasConnectedOnce = false;
let hadDisconnectSinceReady = false;
let lastErrorLoggedAt = 0;

const cacheStats = {
  hits: 0,
  misses: 0,
  writes: 0,
  invalidations: 0
};

function maskRedisUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.password) u.password = '***';
    return u.toString();
  } catch (_e) {
    return 'redis://***';
  }
}

function buildKey(subKey) {
  return `${KEY_PREFIX}${subKey}`;
}

function isRedisReady() {
  return Boolean(REDIS_ENABLED && redisClient && redisReady && redisClient.isOpen);
}

async function initRedis() {
  if (!REDIS_ENABLED) {
    console.log(' ℹ️ [Redis] Đã tắt Redis cache qua REDIS_ENABLED=0');
    return false;
  }
  if (redisClient) {
    return isRedisReady();
  }

  let urlHasEmbeddedPassword = false;
  try {
    const parsed = new URL(REDIS_URL);
    urlHasEmbeddedPassword = Boolean(parsed.password);
  } catch (_e) {}

  redisClient = createClient({
    url: REDIS_URL,
    ...(!urlHasEmbeddedPassword && REDIS_PASSWORD ? { password: REDIS_PASSWORD } : {}),
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 3500,
      reconnectStrategy: (retries) => Math.min(retries * 400, 5000)
    }
  });
  redisBufferClient =
    typeof redisClient.withTypeMapping === 'function'
      ? redisClient.withTypeMapping({ [RESP_TYPES.BLOB_STRING]: Buffer })
      : null;

  redisClient.on('ready', () => {
    redisReady = true;
    const shouldPurgeStaleSessions = hasConnectedOnce && hadDisconnectSinceReady;
    hasConnectedOnce = true;
    hadDisconnectSinceReady = false;
    console.log(` ⚡ [Redis] Đã kết nối Redis Cache thành công (${maskRedisUrl(REDIS_URL)})`);
    if (shouldPurgeStaleSessions) {
      cacheDelByPrefix('admin:session:').catch(() => {});
    }
  });

  redisClient.on('end', () => {
    redisReady = false;
    if (hasConnectedOnce) hadDisconnectSinceReady = true;
  });

  redisClient.on('reconnecting', () => {
    redisReady = false;
    if (hasConnectedOnce) hadDisconnectSinceReady = true;
  });

  redisClient.on('error', (err) => {
    redisReady = false;
    if (hasConnectedOnce) hadDisconnectSinceReady = true;
    const now = Date.now();
    if (now - lastErrorLoggedAt > 15000) {
      lastErrorLoggedAt = now;
      console.warn(` ⚠️ [Redis] Chưa kết nối được Redis (${err.code || err.message}) — tự động dùng fallback trực tiếp PostgreSQL`);
    }
  });

  let connectTimer = null;
  try {
    await Promise.race([
      redisClient.connect(),
      new Promise((_, reject) => {
        connectTimer = setTimeout(() => reject(new Error('REDIS_CONNECT_TIMEOUT')), 3800);
        if (typeof connectTimer.unref === 'function') connectTimer.unref();
      })
    ]);
    return isRedisReady();
  } catch (_err) {
    // Reconnect strategy continues trying in the background automatically
    return false;
  } finally {
    if (connectTimer) clearTimeout(connectTimer);
  }
}

async function closeRedis() {
  if (!redisClient) return;
  const client = redisClient;
  redisClient = null;
  redisBufferClient = null;
  redisReady = false;
  try {
    if (client.isOpen) {
      await client.quit();
    }
  } catch (_e) {
    try {
      client.destroy();
    } catch (_e2) {}
  }
}

async function getRedisHealth() {
  const ready = isRedisReady();
  let pingMs = null;
  if (ready) {
    try {
      const t0 = performance.now();
      await redisClient.ping();
      pingMs = Number((performance.now() - t0).toFixed(2));
    } catch (_e) {}
  }
  return {
    enabled: REDIS_ENABLED,
    connected: ready,
    url: maskRedisUrl(REDIS_URL),
    keyPrefix: KEY_PREFIX,
    pingMs,
    stats: { ...cacheStats }
  };
}

async function cacheGetJson(subKey) {
  if (!isRedisReady()) return null;
  try {
    const raw = await redisClient.get(buildKey(subKey));
    if (raw === null || raw === undefined) {
      cacheStats.misses++;
      return null;
    }
    cacheStats.hits++;
    return JSON.parse(raw);
  } catch (_e) {
    return null;
  }
}

async function cacheSetJson(subKey, value, ttlSec = 300) {
  if (!isRedisReady()) return false;
  try {
    const serialized = JSON.stringify(value);
    const safeTtl = Math.max(1, Math.round(Number(ttlSec) || 300));
    await redisClient.set(buildKey(subKey), serialized, { EX: safeTtl });
    cacheStats.writes++;
    return true;
  } catch (_e) {
    return false;
  }
}

async function cacheGetBuffer(subKey) {
  if (!isRedisReady()) return null;
  try {
    const reader = redisBufferClient || redisClient;
    const raw = await reader.get(buildKey(subKey));
    if (!raw || raw.length === 0) {
      cacheStats.misses++;
      return null;
    }
    cacheStats.hits++;
    if (Buffer.isBuffer(raw)) {
      // Raw binary MP3 starts with 'ID3' (0x49,0x44,0x33) or MPEG frame sync (0xff, >=0xe0)
      const isRawBinaryMp3 =
        (raw.length >= 3 && raw[0] === 0x49 && raw[1] === 0x44 && raw[2] === 0x33) ||
        (raw.length >= 2 && raw[0] === 0xff && (raw[1] & 0xe0) === 0xe0);
      if (isRawBinaryMp3) return raw;
      // Backwards-compatible decode for any legacy Base64-encoded entries
      const headAscii = raw.subarray(0, Math.min(64, raw.length)).toString('ascii');
      if (/^[A-Za-z0-9+/=\r\n]+$/.test(headAscii)) {
        return Buffer.from(raw.toString('ascii'), 'base64');
      }
      return raw;
    }
    return Buffer.from(String(raw), 'base64');
  } catch (_e) {
    return null;
  }
}

async function cacheSetBuffer(subKey, buf, ttlSec = 86400, maxBytes = 1600000) {
  if (!isRedisReady() || !Buffer.isBuffer(buf) || buf.length === 0 || buf.length > maxBytes) {
    return false;
  }
  try {
    const safeTtl = Math.max(10, Math.round(Number(ttlSec) || 86400));
    await redisClient.set(buildKey(subKey), buf, { EX: safeTtl });
    cacheStats.writes++;
    return true;
  } catch (_e) {
    return false;
  }
}

async function cacheDel(...subKeys) {
  if (!isRedisReady() || !subKeys.length) return 0;
  try {
    const fullKeys = subKeys.filter(Boolean).map(buildKey);
    if (!fullKeys.length) return 0;
    const count = await redisClient.del(fullKeys);
    cacheStats.invalidations += Number(count) || 0;
    return Number(count) || 0;
  } catch (_e) {
    return 0;
  }
}

async function cacheDelByPrefix(subPrefix) {
  if (!isRedisReady()) return 0;
  try {
    const pattern = `${buildKey(subPrefix)}*`;
    const batch = [];
    for await (const key of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      if (Array.isArray(key)) {
        batch.push(...key);
      } else if (key) {
        batch.push(key);
      }
    }
    if (!batch.length) return 0;
    const count = await redisClient.del(batch);
    cacheStats.invalidations += Number(count) || 0;
    return Number(count) || 0;
  } catch (_e) {
    return 0;
  }
}

const COOLDOWN_LUA = `
if redis.call('SET', KEYS[1], '1', 'NX', 'PX', tonumber(ARGV[1])) then
  return { 1, 0 }
end
local pttl = redis.call('PTTL', KEYS[1])
return { 0, pttl }
`;

const RATE_WINDOW_LUA = `
local c = redis.call('INCR', KEYS[1])
if c == 1 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call('TTL', KEYS[1])
if ttl < 0 then
  redis.call('EXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return { c, ttl }
`;

/**
 * Atomic Redis NX+PX cooldown lock (e.g. donation IP anti-spam).
 * Returns null if Redis is offline so caller can fall back to in-memory Map.
 */
async function tryAcquireCooldown(subKey, ttlMs) {
  if (!isRedisReady()) return null;
  try {
    const fullKey = buildKey(subKey);
    const safeMs = Math.max(250, Math.round(Number(ttlMs) || 1000));
    const reply = await redisClient.eval(COOLDOWN_LUA, {
      keys: [fullKey],
      arguments: [String(safeMs)]
    });
    if (Array.isArray(reply) && Number(reply[0]) === 1) {
      return { allowed: true, retryAfterMs: 0 };
    }
    const pttl = Array.isArray(reply) ? Number(reply[1]) : -1;
    return {
      allowed: false,
      retryAfterMs: pttl > 0 ? pttl : safeMs
    };
  } catch (_e) {
    return null;
  }
}

/**
 * Distributed fixed-window counter (e.g. Admin login rate limiting).
 * Returns null if Redis is offline so caller can fall back to in-memory Map.
 */
async function incrementRateWindow(subKey, windowSec) {
  if (!isRedisReady()) return null;
  try {
    const fullKey = buildKey(subKey);
    const safeSec = Math.max(1, Math.round(Number(windowSec) || 60));
    const reply = await redisClient.eval(RATE_WINDOW_LUA, {
      keys: [fullKey],
      arguments: [String(safeSec)]
    });
    const count = Array.isArray(reply) ? Number(reply[0]) : 1;
    const ttl = Array.isArray(reply) ? Number(reply[1]) : safeSec;
    return {
      count,
      ttlSec: ttl > 0 ? ttl : safeSec
    };
  } catch (_e) {
    return null;
  }
}

module.exports = {
  REDIS_URL,
  KEY_PREFIX,
  initRedis,
  closeRedis,
  isRedisReady,
  getRedisHealth,
  cacheGetJson,
  cacheSetJson,
  cacheGetBuffer,
  cacheSetBuffer,
  cacheDel,
  cacheDelByPrefix,
  tryAcquireCooldown,
  incrementRateWindow
};
