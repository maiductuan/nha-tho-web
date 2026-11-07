/**
 * Administrator user accounts (`admin_users`) and session management (`admin_sessions`)
 * backed by PostgreSQL and Redis session caching.
 *
 * @module src/infra/db/admin-auth-repo
 */
'use strict';

const {
  cacheGetJson,
  cacheSetJson,
  cacheDel,
  cacheDelByPrefix
} = require('../redis');
const { buildParamPlaceholders } = require('./db-config');
const { pool } = require('./pool');

/** Maximum Redis TTL in seconds for cached admin sessions (15 minutes) */
const MAX_SESSION_REDIS_TTL_SEC = 900;

/** Milliseconds per second divisor */
const MS_PER_SECOND = 1000;

/** Field length bounds for session metadata */
const MAX_SESSION_IP_LEN = 80;
const MAX_SESSION_UA_LEN = 200;

/**
 * Formats the Redis sub-key for a session hash.
 *
 * @param {string} sessionHash - SHA-256 session hash
 * @returns {string} Redis sub-key
 */
function sessionCacheKey(sessionHash) {
  return `admin:session:${sessionHash}`;
}

/**
 * Computes the bounded Redis TTL in seconds for a session expiring at `expiresAt`.
 *
 * @param {number} expiresAt - Expiration timestamp in milliseconds
 * @param {number} now - Current timestamp in milliseconds
 * @returns {number} Bounded TTL in seconds
 */
function computeSessionTtlSec(expiresAt, now) {
  const remainingSec = Math.floor((expiresAt - now) / MS_PER_SECOND);
  return Math.max(1, Math.min(MAX_SESSION_REDIS_TTL_SEC, remainingSec));
}

/**
 * Counts the total number of administrator accounts in `admin_users`.
 *
 * @returns {Promise<number>} Admin user count
 */
async function countAdminUsers() {
  const res = await pool.query(`SELECT COUNT(*) AS total FROM admin_users`);
  return Number(res.rows[0] && res.rows[0].total) || 0;
}

/**
 * Finds an administrator account by case-insensitive username.
 *
 * @param {string} username - Candidate username
 * @returns {Promise<object|null>} Admin user row or null
 */
async function getAdminByUsername(username) {
  const clean = String(username || '').trim();
  if (!clean) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
     FROM admin_users
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [clean]
  );
  return res.rows[0] || null;
}

/**
 * Finds an administrator account by numeric ID.
 *
 * @param {number|string} id - Admin user ID
 * @returns {Promise<object|null>} Admin user row or null
 */
async function getAdminById(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash, role, created_at, updated_at
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [numId]
  );
  return res.rows[0] || null;
}

/**
 * Creates a new administrator user in `admin_users`.
 *
 * @param {object} user - Admin credentials (`{ username, passwordSalt, passwordHash, role }`)
 * @returns {Promise<number>} Inserted user ID
 */
async function createAdminUser({ username, passwordSalt, passwordHash, role = 'admin' }) {
  const now = Date.now();
  const res = await pool.query(
    `INSERT INTO admin_users (username, password_salt, password_hash, role, created_at, updated_at)
     VALUES (${buildParamPlaceholders(6)})
     RETURNING id`,
    [
      String(username).trim(),
      String(passwordSalt),
      String(passwordHash),
      String(role || 'admin'),
      now,
      now
    ]
  );
  return Number(res.rows[0].id);
}

/**
 * Updates an administrator's username and password hash and purges cached sessions.
 *
 * @param {object} creds - Updated credentials (`{ id, username, passwordSalt, passwordHash }`)
 * @returns {Promise<boolean>} True if updated
 */
async function updateAdminCredentials({ id, username, passwordSalt, passwordHash }) {
  const now = Date.now();
  const cleanUser = String(username).trim();
  const numId = Number(id);
  const res = await pool.query(
    `UPDATE admin_users
     SET username = $1, password_salt = $2, password_hash = $3, updated_at = $4
     WHERE id = $5`,
    [cleanUser, String(passwordSalt), String(passwordHash), now, numId]
  );
  await pool.query(`UPDATE admin_sessions SET username = $1 WHERE user_id = $2`, [
    cleanUser,
    numId
  ]);
  await cacheDelByPrefix('admin:session:');
  return res.rowCount > 0;
}

/**
 * Creates a persistent admin session in PostgreSQL and warms the Redis session cache.
 *
 * @param {object} session - Session details
 * @returns {Promise<void>}
 */
async function createAdminSession({
  sessionHash,
  userId,
  username,
  role = 'admin',
  csrfToken,
  ip = '',
  userAgent = '',
  expiresAt
}) {
  const now = Date.now();
  const exp = Number(expiresAt);
  const hashStr = String(sessionHash);

  await pool.query(
    `INSERT INTO admin_sessions (
       session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
     )
     VALUES (${buildParamPlaceholders(9)})`,
    [
      hashStr,
      Number(userId),
      String(username),
      String(role || 'admin'),
      String(csrfToken),
      String(ip || '').slice(0, MAX_SESSION_IP_LEN),
      String(userAgent || '').slice(0, MAX_SESSION_UA_LEN),
      now,
      exp
    ]
  );

  if (exp > now) {
    const ttlSec = computeSessionTtlSec(exp, now);
    await cacheSetJson(
      sessionCacheKey(hashStr),
      {
        sessionHash: hashStr,
        userId: Number(userId),
        username: String(username),
        role: String(role || 'admin'),
        csrfToken: String(csrfToken),
        createdAt: now,
        expiresAt: exp
      },
      ttlSec
    );
  }
}

/**
 * Looks up an active admin session by hash from Redis or PostgreSQL, pruning expired sessions.
 *
 * @param {string} sessionHash - SHA-256 session token hash
 * @returns {Promise<object|null>} Active session object or null
 */
async function getAdminSessionByHash(sessionHash) {
  if (!sessionHash) return null;
  const hashStr = String(sessionHash);
  const now = Date.now();

  const cached = await cacheGetJson(sessionCacheKey(hashStr));
  if (cached && typeof cached === 'object') {
    if (Number(cached.expiresAt) > now) {
      return cached;
    }
    await cacheDel(sessionCacheKey(hashStr));
  }

  const res = await pool.query(
    `SELECT session_hash, user_id, username, role, csrf_token, ip, user_agent, created_at, expires_at
     FROM admin_sessions
     WHERE session_hash = $1
     LIMIT 1`,
    [hashStr]
  );
  const row = res.rows[0];
  if (!row) return null;

  const exp = Number(row.expires_at);
  if (exp <= now) {
    await pool.query(`DELETE FROM admin_sessions WHERE session_hash = $1`, [hashStr]);
    await cacheDel(sessionCacheKey(hashStr));
    return null;
  }

  const sessionObj = {
    sessionHash: row.session_hash,
    userId: Number(row.user_id),
    username: row.username,
    role: row.role,
    csrfToken: row.csrf_token,
    createdAt: Number(row.created_at),
    expiresAt: exp
  };

  await cacheSetJson(sessionCacheKey(hashStr), sessionObj, computeSessionTtlSec(exp, now));
  return sessionObj;
}

/**
 * Deletes a single admin session by hash from Redis and PostgreSQL.
 *
 * @param {string} sessionHash - SHA-256 session hash
 * @returns {Promise<boolean>} True if deleted
 */
async function deleteAdminSessionByHash(sessionHash) {
  if (!sessionHash) return false;
  const hashStr = String(sessionHash);
  await cacheDel(sessionCacheKey(hashStr));
  const res = await pool.query(`DELETE FROM admin_sessions WHERE session_hash = $1`, [hashStr]);
  return res.rowCount > 0;
}

/**
 * Deletes all sessions belonging to `userId` except `exceptSessionHash`.
 *
 * @param {object} options - Options (`{ userId, exceptSessionHash }`)
 * @returns {Promise<number>} Number of sessions deleted
 */
async function deleteOtherAdminSessions({ userId, exceptSessionHash = '' }) {
  const res = exceptSessionHash
    ? await pool.query(
        `DELETE FROM admin_sessions WHERE user_id = $1 AND session_hash != $2`,
        [Number(userId), String(exceptSessionHash)]
      )
    : await pool.query(`DELETE FROM admin_sessions WHERE user_id = $1`, [Number(userId)]);
  await cacheDelByPrefix('admin:session:');
  return Number(res.rowCount) || 0;
}

/**
 * Deletes all admin sessions from PostgreSQL and Redis.
 *
 * @returns {Promise<number>} Number of sessions deleted
 */
async function deleteAllAdminSessions() {
  const res = await pool.query(`DELETE FROM admin_sessions`);
  await cacheDelByPrefix('admin:session:');
  return Number(res.rowCount) || 0;
}

/**
 * Removes expired admin sessions from PostgreSQL.
 *
 * @returns {Promise<number>} Number of expired sessions removed
 */
async function pruneExpiredAdminSessions() {
  const res = await pool.query(`DELETE FROM admin_sessions WHERE expires_at <= $1`, [Date.now()]);
  return Number(res.rowCount) || 0;
}

module.exports = {
  countAdminUsers,
  getAdminByUsername,
  getAdminById,
  createAdminUser,
  updateAdminCredentials,
  createAdminSession,
  getAdminSessionByHash,
  deleteAdminSessionByHash,
  deleteOtherAdminSessions,
  deleteAllAdminSessions,
  pruneExpiredAdminSessions
};
