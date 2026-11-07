/**
 * Redis connection lifecycle, health check, and shared client state.
 * Manages primary string client, binary buffer client, reconnection hooks,
 * and cache telemetry counters with graceful fallback when Redis is offline.
 *
 * @module src/infra/redis/redis-client
 */
'use strict';

require('../../config/env-config');
const { createClient, RESP_TYPES } = require('redis');

/** Configured Redis connection URL */
const REDIS_URL = String(process.env.REDIS_URL || 'redis://127.0.0.1:6379').trim();

/** Optional standalone Redis password */
const REDIS_PASSWORD = String(process.env.REDIS_PASSWORD || '').trim();

/** Whether Redis caching is enabled for this process */
const REDIS_ENABLED = process.env.REDIS_ENABLED !== '0' && Boolean(REDIS_URL);

/** Namespace prefix prepended to all Redis keys */
const KEY_PREFIX = String(process.env.REDIS_KEY_PREFIX || 'nhatho:').trim() || 'nhatho:';

/** Socket connection timeout in milliseconds */
const SOCKET_CONNECT_TIMEOUT_MS = 3500;

/** Initial connect race timeout in milliseconds */
const INIT_CONNECT_RACE_MS = 3800;

/** Reconnect backoff step in milliseconds */
const RECONNECT_BACKOFF_STEP_MS = 400;

/** Maximum reconnect backoff delay in milliseconds */
const RECONNECT_BACKOFF_MAX_MS = 5000;

/** Minimum interval between logged Redis connection warnings */
const ERROR_LOG_THROTTLE_MS = 15000;

/** Shared cache hit/miss/write/invalidation counters */
const cacheStats = {
  hits: 0,
  misses: 0,
  writes: 0,
  invalidations: 0
};

/** Internal connection state */
const state = {
  client: null,
  bufferClient: null,
  ready: false,
  hasConnectedOnce: false,
  hadDisconnectSinceReady: false,
  lastErrorLoggedAt: 0,
  onReconnectPurge: null
};

/**
 * Masks any embedded password inside a Redis connection URL for safe logging.
 *
 * @param {string} rawUrl - Raw Redis URL string
 * @returns {string} Masked URL safe for logs and health responses
 */
function maskRedisUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.password) parsed.password = '***';
    return parsed.toString();
  }
  catch (_err) {
    // Fallback mask if URL cannot be parsed
    return 'redis://***';
  }
}

/**
 * Prepends the configured namespace prefix to a logical cache key.
 *
 * @param {string} subKey - Logical key name
 * @returns {string} Fully-qualified Redis key
 */
function buildKey(subKey) {
  return `${KEY_PREFIX}${subKey}`;
}

/**
 * Checks whether the Redis client is enabled, connected, and ready for commands.
 *
 * @returns {boolean} True when Redis commands can be issued safely
 */
function isRedisReady() {
  if (!REDIS_ENABLED || !state.client || !state.ready) {
    return false;
  }
  return Boolean(state.client.isOpen);
}

/**
 * Returns the active primary Redis client instance, or null if not initialized.
 *
 * @returns {object|null} Redis client
 */
function getRedisClient() {
  return state.client;
}

/**
 * Returns the binary Buffer-mapped Redis client (or primary client fallback).
 *
 * @returns {object|null} Buffer-capable Redis client
 */
function getRedisBufferClient() {
  return state.bufferClient || state.client;
}

/**
 * Registers a callback invoked when Redis reconnects after an intermediate disconnect.
 *
 * @param {Function} fn - Async cleanup hook
 */
function registerReconnectPurgeHook(fn) {
  state.onReconnectPurge = typeof fn === 'function' ? fn : null;
}

/**
 * Checks whether `rawUrl` already contains an embedded password component.
 *
 * @param {string} rawUrl - Redis connection URL
 * @returns {boolean} True if URL includes a password
 */
function hasEmbeddedPassword(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return Boolean(parsed.password);
  }
  catch (_err) {
    // URL is malformed or relative
    return false;
  }
}

/**
 * Instantiates a new node-redis client with socket timeouts and backoff strategy.
 *
 * @returns {object} Configured Redis client instance
 */
function buildRedisClientInstance() {
  const useExplicitPass = !hasEmbeddedPassword(REDIS_URL) && Boolean(REDIS_PASSWORD);
  const options = {
    url: REDIS_URL,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: SOCKET_CONNECT_TIMEOUT_MS,
      reconnectStrategy: (retries) =>
        Math.min(retries * RECONNECT_BACKOFF_STEP_MS, RECONNECT_BACKOFF_MAX_MS)
    }
  };
  if (useExplicitPass) {
    options.password = REDIS_PASSWORD;
  }
  return createClient(options);
}

/**
 * Safely invokes the registered reconnect purge callback without throwing.
 *
 * @returns {Promise<void>}
 */
async function runReconnectPurgeSafe() {
  if (!state.onReconnectPurge) return;
  try {
    await state.onReconnectPurge();
  }
  catch (_err) {
    // Ignore background session cache purge errors
  }
}

/**
 * Handles the Redis client `ready` event and triggers stale session purge on reconnect.
 */
function handleRedisReady() {
  state.ready = true;
  const shouldPurge = state.hasConnectedOnce && state.hadDisconnectSinceReady;
  state.hasConnectedOnce = true;
  state.hadDisconnectSinceReady = false;
  process.stdout.write(
    ` ⚡ [Redis] Đã kết nối Redis Cache thành công (${maskRedisUrl(REDIS_URL)})\n`
  );
  if (shouldPurge) {
    runReconnectPurgeSafe();
  }
}

/**
 * Marks the Redis client as temporarily disconnected.
 */
function handleRedisDisconnect() {
  state.ready = false;
  if (state.hasConnectedOnce) {
    state.hadDisconnectSinceReady = true;
  }
}

/**
 * Handles Redis client socket/command errors with rate-limited warning output.
 *
 * @param {Error} err - Redis error
 */
function handleRedisError(err) {
  handleRedisDisconnect();
  const now = Date.now();
  if (now - state.lastErrorLoggedAt > ERROR_LOG_THROTTLE_MS) {
    state.lastErrorLoggedAt = now;
    const reason = (err && (err.code || err.message)) || 'unknown';
    process.stderr.write(
      ` ⚠️ [Redis] Chưa kết nối được Redis (${reason}) — tự động dùng fallback trực tiếp PostgreSQL\n`
    );
  }
}

/**
 * Unrefs a timer handle if supported by the current runtime.
 *
 * @param {NodeJS.Timeout|null} timer - Timer handle
 */
function unrefTimerIfSupported(timer) {
  if (timer && typeof timer.unref === 'function') {
    timer.unref();
  }
}

/**
 * Creates a timeout promise and timer handle for bounding initial Redis connection.
 *
 * @param {number} timeoutMs - Timeout in milliseconds
 * @returns {object} Timeout race helper
 */
function createConnectTimeoutRace(timeoutMs) {
  let connectTimer = null;
  const promise = new Promise((_, reject) => {
    connectTimer = setTimeout(() => reject(new Error('REDIS_CONNECT_TIMEOUT')), timeoutMs);
    unrefTimerIfSupported(connectTimer);
  });
  return {
    promise,
    getTimer: () => connectTimer
  };
}

/**
 * Connects the Redis client bounded by a startup timeout so boot is never blocked.
 *
 * @param {object} client - Redis client instance
 * @returns {Promise<boolean>} True if Redis became ready within the timeout
 */
async function connectClientBounded(client) {
  const race = createConnectTimeoutRace(INIT_CONNECT_RACE_MS);
  try {
    await Promise.race([client.connect(), race.promise]);
    return isRedisReady();
  }
  catch (_err) {
    // Reconnect strategy continues trying in the background automatically
    return false;
  }
  finally {
    const timer = race.getTimer();
    if (timer) clearTimeout(timer);
  }
}

/**
 * Initializes the shared Redis client connection if enabled.
 *
 * @returns {Promise<boolean>} True if connected and ready
 */
async function initRedis() {
  if (!REDIS_ENABLED) {
    process.stdout.write(' ℹ️ [Redis] Đã tắt Redis cache qua REDIS_ENABLED=0\n');
    return false;
  }
  if (state.client) {
    return isRedisReady();
  }

  const client = buildRedisClientInstance();
  state.client = client;
  state.bufferClient =
    typeof client.withTypeMapping === 'function'
      ? client.withTypeMapping({ [RESP_TYPES.BLOB_STRING]: Buffer })
      : null;

  client.on('ready', handleRedisReady);
  client.on('end', handleRedisDisconnect);
  client.on('reconnecting', handleRedisDisconnect);
  client.on('error', handleRedisError);

  return connectClientBounded(client);
}

/**
 * Force-destroys a Redis client socket if graceful quit fails.
 *
 * @param {object} client - Redis client instance
 */
function destroyClientSafe(client) {
  try {
    client.destroy();
  }
  catch (_destroyErr) {
    // Ignore secondary socket destroy failure
  }
}

/**
 * Gracefully closes the active Redis connection and resets client state.
 *
 * @returns {Promise<void>}
 */
async function closeRedis() {
  if (!state.client) return;
  const client = state.client;
  state.client = null;
  state.bufferClient = null;
  state.ready = false;
  if (!client.isOpen) return;
  try {
    await client.quit();
  }
  catch (_err) {
    destroyClientSafe(client);
  }
}

/**
 * Measures round-trip Redis PING latency in milliseconds.
 *
 * @param {object} client - Active Redis client
 * @returns {Promise<number|null>} Latency in ms or null on failure
 */
async function measureRedisPingMs(client) {
  try {
    const t0 = performance.now();
    await client.ping();
    return Number((performance.now() - t0).toFixed(2));
  }
  catch (_err) {
    // Keep pingMs as null if ping fails
    return null;
  }
}

/**
 * Measures Redis ping latency and returns a structured health snapshot.
 *
 * @returns {Promise<object>} Redis health report
 */
async function getRedisHealth() {
  const ready = isRedisReady();
  const pingMs = ready && state.client ? await measureRedisPingMs(state.client) : null;
  return {
    enabled: REDIS_ENABLED,
    connected: ready,
    url: maskRedisUrl(REDIS_URL),
    keyPrefix: KEY_PREFIX,
    pingMs,
    stats: { ...cacheStats }
  };
}

module.exports = {
  REDIS_URL,
  REDIS_ENABLED,
  KEY_PREFIX,
  cacheStats,
  maskRedisUrl,
  buildKey,
  isRedisReady,
  getRedisClient,
  getRedisBufferClient,
  registerReconnectPurgeHook,
  initRedis,
  closeRedis,
  getRedisHealth
};
