/**
 * High-level Redis JSON, binary Buffer (MP3/TTS), and key invalidation operations.
 * Automatically degrades to no-op / cache-miss when Redis is unavailable.
 *
 * @module src/infra/redis/cache-ops
 */
'use strict';

const {
  cacheStats,
  buildKey,
  isRedisReady,
  getRedisClient,
  getRedisBufferClient,
  registerReconnectPurgeHook
} = require('./redis-client');

/** Default TTL in seconds for JSON cache entries */
const DEFAULT_JSON_TTL_SEC = 300;

/** Default TTL in seconds for binary audio Buffer cache entries (24 hours) */
const DEFAULT_BUFFER_TTL_SEC = 86400;

/** Minimum TTL in seconds for binary Buffer cache entries */
const MIN_BUFFER_TTL_SEC = 10;

/** Default maximum byte size for cached binary buffers (~1.6 MB) */
const DEFAULT_MAX_BUFFER_BYTES = 1600000;

/** Scan batch count when iterating keys by prefix */
const SCAN_BATCH_COUNT = 100;

/** ASCII inspection prefix length for legacy Base64 buffer detection */
const BASE64_SNIFF_BYTES = 64;

/** MP3 ID3v2 header magic bytes ('I', 'D', '3') and MPEG frame sync constants */
const ID3_MAGIC_0 = 0x49;
const ID3_MAGIC_1 = 0x44;
const ID3_MAGIC_2 = 0x33;
const MPEG_SYNC_0 = 0xff;
const MPEG_SYNC_MASK = 0xe0;

/**
 * Reads and parses a JSON value from Redis by logical key.
 *
 * @param {string} subKey - Logical cache key without prefix
 * @returns {Promise<any|null>} Parsed JSON value or null on miss/error
 */
async function cacheGetJson(subKey) {
  if (!isRedisReady()) return null;
  try {
    const client = getRedisClient();
    const raw = await client.get(buildKey(subKey));
    if (raw === null || raw === undefined) {
      cacheStats.misses++;
      return null;
    }
    cacheStats.hits++;
    return JSON.parse(raw);
  } catch (_err) {
    // Treat parse or socket error as cache miss
    return null;
  }
}

/**
 * Serializes and stores a JSON value in Redis with an expiration TTL.
 *
 * @param {string} subKey - Logical cache key without prefix
 * @param {any} value - Value to serialize as JSON
 * @param {number} [ttlSec=DEFAULT_JSON_TTL_SEC] - Expiration time in seconds
 * @returns {Promise<boolean>} True if stored
 */
async function cacheSetJson(subKey, value, ttlSec = DEFAULT_JSON_TTL_SEC) {
  if (!isRedisReady()) return false;
  try {
    const client = getRedisClient();
    const serialized = JSON.stringify(value);
    const safeTtl = Math.max(1, Math.round(Number(ttlSec) || DEFAULT_JSON_TTL_SEC));
    await client.set(buildKey(subKey), serialized, { EX: safeTtl });
    cacheStats.writes++;
    return true;
  } catch (_err) {
    // Ignore cache write errors during degraded Redis state
    return false;
  }
}

/**
 * Checks whether a Buffer begins with raw MP3 binary headers (ID3v2 or MPEG sync).
 *
 * @param {Buffer} buf - Candidate buffer
 * @returns {boolean} True if buffer starts with MP3 binary header bytes
 */
function isRawMp3BinaryBuffer(buf) {
  const hasId3Header =
    buf.length >= 3 &&
    buf[0] === ID3_MAGIC_0 &&
    buf[1] === ID3_MAGIC_1 &&
    buf[2] === ID3_MAGIC_2;
  if (hasId3Header) return true;
  return buf.length >= 2 && buf[0] === MPEG_SYNC_0 && (buf[1] & MPEG_SYNC_MASK) === MPEG_SYNC_MASK;
}

/**
 * Normalizes a raw Redis response (Buffer or legacy Base64 string) into a binary Buffer.
 *
 * @param {Buffer|string} raw - Value returned by Redis client
 * @returns {Buffer} Decoded binary buffer
 */
function normalizeCachedBuffer(raw) {
  if (!Buffer.isBuffer(raw)) {
    return Buffer.from(String(raw), 'base64');
  }
  if (isRawMp3BinaryBuffer(raw)) {
    return raw;
  }
  const headAscii = raw.subarray(0, Math.min(BASE64_SNIFF_BYTES, raw.length)).toString('ascii');
  if (/^[A-Za-z0-9+/=\r\n]+$/.test(headAscii)) {
    return Buffer.from(raw.toString('ascii'), 'base64');
  }
  return raw;
}

/**
 * Retrieves a binary Buffer (such as cached Neural TTS MP3 audio) from Redis.
 *
 * @param {string} subKey - Logical cache key without prefix
 * @returns {Promise<Buffer|null>} Binary buffer or null on miss/error
 */
async function cacheGetBuffer(subKey) {
  if (!isRedisReady()) return null;
  try {
    const reader = getRedisBufferClient();
    const raw = await reader.get(buildKey(subKey));
    if (!raw || raw.length === 0) {
      cacheStats.misses++;
      return null;
    }
    cacheStats.hits++;
    return normalizeCachedBuffer(raw);
  } catch (_err) {
    // Treat read error as cache miss
    return null;
  }
}

/**
 * Stores a binary Buffer in Redis if within `maxBytes` size limit.
 *
 * @param {string} subKey - Logical cache key without prefix
 * @param {Buffer} buf - Binary payload to cache
 * @param {number} [ttlSec=DEFAULT_BUFFER_TTL_SEC] - Expiration TTL in seconds
 * @param {number} [maxBytes=DEFAULT_MAX_BUFFER_BYTES] - Max allowed buffer size
 * @returns {Promise<boolean>} True if stored
 */
async function cacheSetBuffer(
  subKey,
  buf,
  ttlSec = DEFAULT_BUFFER_TTL_SEC,
  maxBytes = DEFAULT_MAX_BUFFER_BYTES
) {
  const isValidBuf = Buffer.isBuffer(buf) && buf.length > 0 && buf.length <= maxBytes;
  if (!isRedisReady() || !isValidBuf) {
    return false;
  }
  try {
    const client = getRedisClient();
    const safeTtl = Math.max(MIN_BUFFER_TTL_SEC, Math.round(Number(ttlSec) || DEFAULT_BUFFER_TTL_SEC));
    await client.set(buildKey(subKey), buf, { EX: safeTtl });
    cacheStats.writes++;
    return true;
  } catch (_err) {
    // Ignore Redis write error
    return false;
  }
}

/**
 * Deletes one or more logical keys from Redis.
 *
 * @param {...string} subKeys - Logical keys to remove
 * @returns {Promise<number>} Number of keys deleted
 */
async function cacheDel(...subKeys) {
  if (!isRedisReady() || !subKeys.length) return 0;
  try {
    const fullKeys = subKeys.filter(Boolean).map(buildKey);
    if (!fullKeys.length) return 0;
    const client = getRedisClient();
    const count = await client.del(fullKeys);
    const deletedCount = Number(count) || 0;
    cacheStats.invalidations += deletedCount;
    return deletedCount;
  } catch (_err) {
    // Return 0 when deletion fails
    return 0;
  }
}

/**
 * Collects all Redis keys matching a scan pattern using `scanIterator`.
 *
 * @param {object} client - Active Redis client
 * @param {string} pattern - Glob pattern to scan
 * @returns {Promise<string[]>} Matching full keys
 */
async function scanMatchingKeys(client, pattern) {
  const batch = [];
  for await (const key of client.scanIterator({ MATCH: pattern, COUNT: SCAN_BATCH_COUNT })) {
    if (Array.isArray(key)) {
      batch.push(...key);
    } else if (key) {
      batch.push(key);
    }
  }
  return batch;
}

/**
 * Deletes all Redis keys starting with the given logical prefix.
 *
 * @param {string} subPrefix - Logical prefix without global namespace
 * @returns {Promise<number>} Number of keys deleted
 */
async function cacheDelByPrefix(subPrefix) {
  if (!isRedisReady()) return 0;
  try {
    const client = getRedisClient();
    const pattern = `${buildKey(subPrefix)}*`;
    const batch = await scanMatchingKeys(client, pattern);
    if (!batch.length) return 0;
    const count = await client.del(batch);
    const deletedCount = Number(count) || 0;
    cacheStats.invalidations += deletedCount;
    return deletedCount;
  } catch (_err) {
    // Return 0 on scan/del failure
    return 0;
  }
}

// Register stale admin session purge hook on Redis reconnect
registerReconnectPurgeHook(() => cacheDelByPrefix('admin:session:'));

module.exports = {
  cacheGetJson,
  cacheSetJson,
  cacheGetBuffer,
  cacheSetBuffer,
  cacheDel,
  cacheDelByPrefix
};
