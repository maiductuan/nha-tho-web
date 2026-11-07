/**
 * Distributed Redis + in-memory fallback rate limiter for Admin login and
 * credential change endpoints.
 *
 * @module src/services/auth/login-limiter
 */
'use strict';

const {
  cacheGetJson,
  cacheSetJson,
  cacheDel,
  incrementRateWindow
} = require('../../infra/redis');
const {
  LOGIN_WINDOW_MS,
  LOGIN_WINDOW_SEC,
  LOGIN_LOCKOUT_MS,
  LOGIN_LOCKOUT_SEC,
  MAX_LOGIN_ATTEMPTS,
  MAX_LOGIN_ATTEMPTS_MAP_SIZE
} = require('../../config/auth-config');
const { hashIpForRedis } = require('./crypto-tokens');

/** Milliseconds per second divisor */
const MS_PER_SECOND = 1000;

/** In-memory fallback map of IP -> { count, firstAttemptAt, lockedUntil } */
const loginAttemptsByIp = new Map();

/**
 * Extracts the client IP address from an Express request, honoring proxy
 * headers only when TRUST_PROXY=1 is enabled.
 *
 * @param {object} req - Express HTTP request
 * @returns {string} Client IP address string
 */
function getClientIp(req) {
  const headers = req && req.headers;
  if (process.env.TRUST_PROXY === '1' && headers) {
    const cfIp = headers['cf-connecting-ip'];
    if (cfIp) return String(cfIp).split(',')[0].trim();
    const xff = headers['x-forwarded-for'];
    if (xff) return String(xff).split(',')[0].trim();
  }
  const socketAddr = req && req.socket && req.socket.remoteAddress;
  return String(socketAddr || 'unknown');
}

/**
 * Computes the remaining lockout duration in whole seconds.
 *
 * @param {number} lockedUntil - Lockout expiration epoch ms
 * @param {number} now - Current epoch ms
 * @returns {number} Positive retry-after seconds
 */
function computeRetryAfterSec(lockedUntil, now) {
  return Math.max(1, Math.ceil((Number(lockedUntil) - now) / MS_PER_SECOND));
}

/**
 * Checks whether an IP address is currently locked out from attempting login.
 *
 * @param {string} ip - Client IP address
 * @returns {Promise<{ blocked: boolean, retryAfterSec: number }>} Lockout status
 */
async function checkLoginRateLimit(ip) {
  const now = Date.now();
  const ipHash = hashIpForRedis(ip);
  const redisLock = await cacheGetJson(`ratelimit:admin_login_lock:${ipHash}`);
  if (redisLock && Number(redisLock.lockedUntil) > now) {
    return {
      blocked: true,
      retryAfterSec: computeRetryAfterSec(redisLock.lockedUntil, now)
    };
  }

  const rec = loginAttemptsByIp.get(ip);
  if (!rec) return { blocked: false, retryAfterSec: 0 };

  if (rec.lockedUntil && rec.lockedUntil > now) {
    return {
      blocked: true,
      retryAfterSec: computeRetryAfterSec(rec.lockedUntil, now)
    };
  }

  if (now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
    loginAttemptsByIp.delete(ip);
  }
  return { blocked: false, retryAfterSec: 0 };
}

/**
 * Records a failed login attempt in the in-memory fallback map.
 *
 * @param {string} ip - Client IP address
 * @param {number} now - Current timestamp in ms
 * @returns {{ count: number, firstAttemptAt: number, lockedUntil: number }} Updated record
 */
function recordInMemoryAttempt(ip, now) {
  let rec = loginAttemptsByIp.get(ip);
  if (!rec || now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
    rec = { count: 0, firstAttemptAt: now, lockedUntil: 0 };
  }
  rec.count += 1;
  if (rec.count >= MAX_LOGIN_ATTEMPTS) {
    rec.lockedUntil = now + LOGIN_LOCKOUT_MS;
  }
  if (!loginAttemptsByIp.has(ip) && loginAttemptsByIp.size >= MAX_LOGIN_ATTEMPTS_MAP_SIZE) {
    const oldestKey = loginAttemptsByIp.keys().next().value;
    if (oldestKey !== undefined) loginAttemptsByIp.delete(oldestKey);
  }
  loginAttemptsByIp.set(ip, rec);
  return rec;
}

/**
 * Records a failed login attempt for an IP in Redis (with in-memory fallback)
 * and triggers a temporary lockout when MAX_LOGIN_ATTEMPTS is reached.
 *
 * @param {string} ip - Client IP address
 * @returns {Promise<{ count: number, lockedUntil: number }>} Attempt counter and lock timestamp
 */
async function recordFailedLoginAttempt(ip) {
  const now = Date.now();
  const ipHash = hashIpForRedis(ip);
  const redisRate = await incrementRateWindow(
    `ratelimit:admin_login_win:${ipHash}`,
    LOGIN_WINDOW_SEC
  );

  if (redisRate && Number.isFinite(redisRate.count)) {
    let lockedUntil = 0;
    if (redisRate.count >= MAX_LOGIN_ATTEMPTS) {
      lockedUntil = now + LOGIN_LOCKOUT_MS;
      await cacheSetJson(
        `ratelimit:admin_login_lock:${ipHash}`,
        { lockedUntil },
        LOGIN_LOCKOUT_SEC
      );
    }
    return { count: redisRate.count, lockedUntil };
  }

  return recordInMemoryAttempt(ip, now);
}

/**
 * Clears any recorded failed login attempts and lockouts for an IP address.
 *
 * @param {string} ip - Client IP address
 * @returns {Promise<void>}
 */
async function clearLoginAttempts(ip) {
  loginAttemptsByIp.delete(ip);
  const ipHash = hashIpForRedis(ip);
  await cacheDel(
    `ratelimit:admin_login_win:${ipHash}`,
    `ratelimit:admin_login_lock:${ipHash}`
  );
}

/**
 * Prunes expired rate-limit entries from the in-memory fallback map.
 *
 * @param {number} [now=Date.now()] - Current epoch timestamp
 */
function pruneExpiredLoginAttempts(now = Date.now()) {
  for (const [ip, rec] of loginAttemptsByIp.entries()) {
    const lockExpired = !rec.lockedUntil || rec.lockedUntil <= now;
    if (lockExpired && now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
      loginAttemptsByIp.delete(ip);
    }
  }
}

module.exports = {
  getClientIp,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  pruneExpiredLoginAttempts
};
