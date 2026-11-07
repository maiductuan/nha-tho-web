/**
 * Distributed Redis rate-limiting primitives using atomic Lua scripts.
 * Executes server-side Lua scripts via `sendCommand(['EVAL', ...])` and
 * returns `null` when Redis is offline so callers can fall back to in-memory Maps.
 *
 * @module src/infra/redis/rate-limiter
 */
'use strict';

const {
  buildKey,
  isRedisReady,
  getRedisClient
} = require('./redis-client');

/** Minimum cooldown lock duration in milliseconds */
const MIN_COOLDOWN_MS = 250;

/** Default cooldown lock duration in milliseconds */
const DEFAULT_COOLDOWN_MS = 1000;

/** Default rate-limit window in seconds */
const DEFAULT_RATE_WINDOW_SEC = 60;

/** Atomic NX+PX cooldown script returning `{ acquiredFlag, remainingPttlMs }` */
const COOLDOWN_LUA = `
if redis.call('SET', KEYS[1], '1', 'NX', 'PX', tonumber(ARGV[1])) then
  return { 1, 0 }
end
local pttl = redis.call('PTTL', KEYS[1])
return { 0, pttl }
`;

/** Atomic fixed-window counter script returning `{ currentCount, remainingTtlSec }` */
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
 * Executes a single-key Redis Lua script via `sendCommand`.
 *
 * @param {string} subKey - Logical key name
 * @param {string} luaScript - Lua script body
 * @param {number} numericArg - Single numeric argument (`ARGV[1]`)
 * @returns {Promise<unknown>} Raw Redis array reply
 */
async function runSingleKeyLua(subKey, luaScript, numericArg) {
  const client = getRedisClient();
  const fullKey = buildKey(subKey);
  return client.sendCommand(['EVAL', luaScript, '1', fullKey, String(numericArg)]);
}

/**
 * Attempts to acquire an atomic Redis NX+PX cooldown lock (e.g., donation IP anti-spam).
 * Returns `null` if Redis is offline so the caller can fall back to an in-memory Map.
 *
 * @param {string} subKey - Logical cooldown key
 * @param {number} ttlMs - Cooldown window in milliseconds
 * @returns {Promise<{ allowed: boolean, retryAfterMs: number } | null>} Lock result or null
 */
async function tryAcquireCooldown(subKey, ttlMs) {
  if (!isRedisReady()) return null;
  try {
    const safeMs = Math.max(MIN_COOLDOWN_MS, Math.round(Number(ttlMs) || DEFAULT_COOLDOWN_MS));
    const reply = await runSingleKeyLua(subKey, COOLDOWN_LUA, safeMs);
    if (Array.isArray(reply) && Number(reply[0]) === 1) {
      return { allowed: true, retryAfterMs: 0 };
    }
    const pttl = Array.isArray(reply) ? Number(reply[1]) : -1;
    return {
      allowed: false,
      retryAfterMs: pttl > 0 ? pttl : safeMs
    };
  } catch (_err) {
    // Fall back to caller's in-memory limiter if Redis command fails
    return null;
  }
}

/**
 * Increments a distributed fixed-window counter (e.g., Admin login rate limiting).
 * Returns `null` if Redis is offline so the caller can fall back to an in-memory Map.
 *
 * @param {string} subKey - Logical rate-limit counter key
 * @param {number} windowSec - Window duration in seconds
 * @returns {Promise<{ count: number, ttlSec: number } | null>} Counter state or null
 */
async function incrementRateWindow(subKey, windowSec) {
  if (!isRedisReady()) return null;
  try {
    const safeSec = Math.max(1, Math.round(Number(windowSec) || DEFAULT_RATE_WINDOW_SEC));
    const reply = await runSingleKeyLua(subKey, RATE_WINDOW_LUA, safeSec);
    const count = Array.isArray(reply) ? Number(reply[0]) : 1;
    const ttl = Array.isArray(reply) ? Number(reply[1]) : safeSec;
    return {
      count,
      ttlSec: ttl > 0 ? ttl : safeSec
    };
  } catch (_err) {
    // Fall back to caller's in-memory counter if Redis command fails
    return null;
  }
}

module.exports = {
  tryAcquireCooldown,
  incrementRateWindow
};
