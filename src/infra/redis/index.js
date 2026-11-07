/**
 * Redis Cache & Distributed Rate-Limit Barrel (`src/infra/redis/index.js`).
 * Re-exports connection lifecycle, JSON/Buffer cache operations, and
 * distributed Lua rate-limiting helpers from `src/infra/redis/*`.
 *
 * @module src/infra/redis
 */
'use strict';

const {
  REDIS_URL,
  KEY_PREFIX,
  initRedis,
  closeRedis,
  isRedisReady,
  getRedisHealth
} = require('./redis-client');

const {
  cacheGetJson,
  cacheSetJson,
  cacheGetBuffer,
  cacheSetBuffer,
  cacheDel,
  cacheDelByPrefix
} = require('./cache-ops');

const {
  tryAcquireCooldown,
  incrementRateWindow
} = require('./rate-limiter');

module.exports = {
  REDIS_URL,
  KEY_PREFIX,
  initRedis,
  closeRedis,
  initRedisClient: initRedis,
  closeRedisClient: closeRedis,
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
