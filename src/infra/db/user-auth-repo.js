/**
 * @fileoverview Parishioner User Accounts (`web_users`) & Sessions (`user_sessions`) Repository.
 *
 * Persists registered parishioner accounts, avatar profiles, completed quests,
 * rosary stats, UI/audio preferences, activity counters, and guest-to-account
 * migration across chat messages, donations, confessions, and good deeds.
 */

const { pool } = require('./pool');
const { cacheGetJson, cacheSetJson, cacheDel } = require('../redis');

const SESSION_TTL_DIVISOR_MS = 1000;
const MIN_SESSION_TTL_SEC = 60;
const LIMIT_SESSION_HASH_LEN = 128;
const LIMIT_USERNAME_LEN = 64;
const LIMIT_IP_LEN = 80;
const LIMIT_USER_AGENT_LEN = 240;

const ACCOUNT_PID_PREFIX = 'acc_';

/**
 * Derives the canonical player ID for an authenticated parishioner account.
 *
 * @param {number|string} userId - Database user ID
 * @returns {string} Canonical player ID (`acc_<id>`)
 */
function deriveAccountPlayerId(userId) {
  const num = Number(userId);
  if (!Number.isInteger(num) || num <= 0) return '';
  return `${ACCOUNT_PID_PREFIX}${num}`;
}

/**
 * Extracts the numeric user ID from an `acc_<id>` canonical player ID, or returns null.
 *
 * @param {string} playerId - Player identifier
 * @returns {number|null}
 */
function parseAccountUserIdFromPlayerId(playerId) {
  const str = String(playerId || '').trim();
  if (!str.startsWith(ACCOUNT_PID_PREFIX)) return null;
  const num = Number(str.slice(ACCOUNT_PID_PREFIX.length));
  return Number.isInteger(num) && num > 0 ? num : null;
}

/**
 * Safely parses a JSON string column with a fallback value.
 *
 * @param {string} raw - Raw JSON text
 * @param {*} fallback - Fallback value on parse failure
 * @returns {*}
 */
function parseJsonColumnSafe(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
  } catch (_err) {
    return fallback;
  }
}

/**
 * Normalizes a database row from `web_users` into a safe public user object.
 *
 * @param {Object|null} row - Raw DB row
 * @returns {Object|null}
 */
function serializePublicUserAccount(row) {
  if (!row || !row.id) return null;
  const userId = Number(row.id);
  const completedQuests = parseJsonColumnSafe(row.completed_quests_json, []);
  const rosaryStats = parseJsonColumnSafe(row.rosary_stats_json, {});
  const prefs = parseJsonColumnSafe(row.prefs_json, {});
  return {
    id: userId,
    playerId: deriveAccountPlayerId(userId),
    username: String(row.username || ''),
    profile: {
      nickname: String(row.nickname || row.username || 'Giáo Dân'),
      gender: row.gender === 'female' ? 'female' : 'male',
      outfitId: Number(row.outfit_id) || 0,
      bodyType: String(row.body_type || 'balanced'),
      hairId: Number(row.hair_id) || 0,
      accessoryId: Number(row.accessory_id) || 0,
    },
    completedQuests: Array.isArray(completedQuests) ? completedQuests : [],
    rosaryStats: !Array.isArray(rosaryStats) ? rosaryStats : {},
    prefs: !Array.isArray(prefs) ? prefs : {},
    stats: {
      candlesLitCount: Number(row.candles_lit_count) || 0,
      messagesCount: Number(row.messages_count) || 0,
      rosaryBeadsCount: Number(row.rosary_beads_count) || 0,
    },
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
  };
}

/**
 * Looks up a parishioner user row by username (case-insensitive).
 *
 * @param {string} username - Account username
 * @returns {Promise<Object|null>}
 */
async function getUserByUsername(username) {
  const clean = String(username || '').trim();
  if (!clean) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash,
            nickname, gender, outfit_id, body_type, hair_id, accessory_id,
            completed_quests_json, rosary_stats_json, prefs_json,
            candles_lit_count, messages_count, rosary_beads_count,
            created_at, updated_at
     FROM web_users
     WHERE LOWER(username) = LOWER($1)
     LIMIT 1`,
    [clean]
  );
  return res.rows[0] || null;
}

/**
 * Looks up a parishioner user row by primary key `id`.
 *
 * @param {number} id - User ID
 * @returns {Promise<Object|null>}
 */
async function getUserById(id) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  const res = await pool.query(
    `SELECT id, username, password_salt, password_hash,
            nickname, gender, outfit_id, body_type, hair_id, accessory_id,
            completed_quests_json, rosary_stats_json, prefs_json,
            candles_lit_count, messages_count, rosary_beads_count,
            created_at, updated_at
     FROM web_users
     WHERE id = $1
     LIMIT 1`,
    [numId]
  );
  return res.rows[0] || null;
}

/**
 * Normalizes initial profile and JSON fields for `createWebUser`.
 *
 * @param {Object} data - Input user creation payload
 * @returns {Object} Normalized fields
 */
function normalizeNewUserFields(data = {}) {
  const cleanUser = String(data.username || '').trim().slice(0, LIMIT_USERNAME_LEN);
  const quests = Array.isArray(data.completedQuests) ? data.completedQuests.slice(0, 50) : [];
  const rosary = data.rosaryStats && typeof data.rosaryStats === 'object' ? data.rosaryStats : {};
  const prefs = data.prefs && typeof data.prefs === 'object' ? data.prefs : {};
  return {
    cleanUser,
    nickname: String(data.nickname || cleanUser || 'Giáo Dân').trim().slice(0, 64),
    gender: data.gender === 'female' ? 'female' : 'male',
    outfitId: Math.max(0, Number(data.outfitId) || 0),
    bodyType: String(data.bodyType || 'balanced').slice(0, 32),
    hairId: Math.max(0, Number(data.hairId) || 0),
    accessoryId: Math.max(0, Number(data.accessoryId) || 0),
    questsJson: JSON.stringify(quests),
    rosaryJson: JSON.stringify(rosary),
    prefsJson: JSON.stringify(prefs),
    candles: Math.max(0, Number(data.candlesLitCount) || 0),
    messages: Math.max(0, Number(data.messagesCount) || 0),
    rosaryBeads: Math.max(0, Number(data.rosaryBeadsCount) || 0),
  };
}

/**
 * Creates a new parishioner account in `web_users`.
 *
 * @param {Object} data - User account creation data
 * @returns {Promise<Object|null>} Newly created user row
 */
async function createWebUser(data = {}) {
  const now = Date.now();
  const f = normalizeNewUserFields(data);
  await pool.query(
    `INSERT INTO web_users (
      username, password_salt, password_hash,
      nickname, gender, outfit_id, body_type, hair_id, accessory_id,
      completed_quests_json, rosary_stats_json, prefs_json,
      candles_lit_count, messages_count, rosary_beads_count,
      created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
    [
      f.cleanUser,
      String(data.passwordSalt || ''),
      String(data.passwordHash || ''),
      f.nickname,
      f.gender,
      f.outfitId,
      f.bodyType,
      f.hairId,
      f.accessoryId,
      f.questsJson,
      f.rosaryJson,
      f.prefsJson,
      f.candles,
      f.messages,
      f.rosaryBeads,
      now,
      now,
    ]
  );
  return getUserByUsername(f.cleanUser);
}

/**
 * Merges incoming profile and state patches onto an existing `web_users` row.
 *
 * @param {Object} current - Existing DB row
 * @param {Object} patch - Partial update payload
 * @returns {Object} Merged column values
 */
function mergeUserRowPatch(current, patch = {}) {
  const prof = patch.profile && typeof patch.profile === 'object' ? patch.profile : patch;
  const nickname = prof.nickname !== undefined
    ? String(prof.nickname || current.nickname || current.username).trim().slice(0, 64)
    : String(current.nickname || current.username);
  const gender = prof.gender !== undefined
    ? (prof.gender === 'female' ? 'female' : 'male')
    : String(current.gender || 'male');
  const outfitId = prof.outfitId !== undefined ? Math.max(0, Number(prof.outfitId) || 0) : Number(current.outfit_id) || 0;
  const bodyType = prof.bodyType !== undefined ? String(prof.bodyType || 'balanced').slice(0, 32) : String(current.body_type || 'balanced');
  const hairId = prof.hairId !== undefined ? Math.max(0, Number(prof.hairId) || 0) : Number(current.hair_id) || 0;
  const accessoryId = prof.accessoryId !== undefined ? Math.max(0, Number(prof.accessoryId) || 0) : Number(current.accessory_id) || 0;

  const questsJson = Array.isArray(patch.completedQuests)
    ? JSON.stringify(patch.completedQuests.slice(0, 50))
    : String(current.completed_quests_json || '[]');
  const rosaryJson = patch.rosaryStats && typeof patch.rosaryStats === 'object' && !Array.isArray(patch.rosaryStats)
    ? JSON.stringify(patch.rosaryStats)
    : String(current.rosary_stats_json || '{}');
  const existingPrefs = parseJsonColumnSafe(current.prefs_json, {});
  const prefsJson = patch.prefs && typeof patch.prefs === 'object' && !Array.isArray(patch.prefs)
    ? JSON.stringify({ ...existingPrefs, ...patch.prefs })
    : String(current.prefs_json || '{}');

  return { nickname, gender, outfitId, bodyType, hairId, accessoryId, questsJson, rosaryJson, prefsJson };
}

/**
 * Updates profile appearance, quests, rosary stats, or preferences for a parishioner account.
 *
 * @param {number} userId - User ID
 * @param {Object} patch - Partial fields to update
 * @returns {Promise<Object|null>} Updated user row
 */
async function updateUserProfileAndState(userId, patch = {}) {
  const current = await getUserById(userId);
  if (!current) return null;
  const m = mergeUserRowPatch(current, patch);
  const now = Date.now();
  await pool.query(
    `UPDATE web_users
     SET nickname = $1, gender = $2, outfit_id = $3, body_type = $4,
         hair_id = $5, accessory_id = $6, completed_quests_json = $7,
         rosary_stats_json = $8, prefs_json = $9, updated_at = $10
     WHERE id = $11`,
    [
      m.nickname,
      m.gender,
      m.outfitId,
      m.bodyType,
      m.hairId,
      m.accessoryId,
      m.questsJson,
      m.rosaryJson,
      m.prefsJson,
      now,
      Number(userId),
    ]
  );
  return getUserById(userId);
}

/**
 * Atomically increments activity counters (`candles_lit_count`, `messages_count`, `rosary_beads_count`).
 *
 * @param {number} userId - User ID
 * @param {Object} deltas - Counter increments (`{ candles, messages, rosaryBeads }`)
 */
async function incrementUserActivityCounters(userId, deltas = {}) {
  const numId = Number(userId);
  if (!Number.isInteger(numId) || numId <= 0) return;
  const dCandles = Math.max(0, Number(deltas.candles) || 0);
  const dMessages = Math.max(0, Number(deltas.messages) || 0);
  const dRosary = Math.max(0, Number(deltas.rosaryBeads) || 0);
  if (dCandles === 0 && dMessages === 0 && dRosary === 0) return;
  await pool.query(
    `UPDATE web_users
     SET candles_lit_count = candles_lit_count + $1,
         messages_count = messages_count + $2,
         rosary_beads_count = rosary_beads_count + $3,
         updated_at = $4
     WHERE id = $5`,
    [dCandles, dMessages, dRosary, Date.now(), numId]
  );
}

/**
 * Migrates historical guest records (`web_chat_messages`, `web_donations`, `web_confessions`, `web_good_deeds`)
 * from a guest `player_id` to the canonical account `player_id` (`acc_<userId>`).
 *
 * @param {string} guestPlayerId - Guest player ID (`pub_...` or `ephem_...`)
 * @param {string} accountPlayerId - Canonical account player ID (`acc_<id>`)
 */
async function migrateGuestDataToAccount(guestPlayerId, accountPlayerId) {
  const fromId = String(guestPlayerId || '').trim();
  const toId = String(accountPlayerId || '').trim();
  if (!fromId || !toId || fromId === toId || fromId.startsWith(ACCOUNT_PID_PREFIX)) return;

  await pool.query(`UPDATE web_chat_messages SET player_id = $1 WHERE player_id = $2`, [toId, fromId]);
  await pool.query(`UPDATE web_donations SET player_id = $1 WHERE player_id = $2`, [toId, fromId]);
  await pool.query(`UPDATE web_confessions SET player_id = $1 WHERE player_id = $2`, [toId, fromId]);

  const existingDeed = await pool.query(
    `SELECT id FROM web_good_deeds WHERE player_id = $1 LIMIT 1`,
    [toId]
  );
  if (!existingDeed.rows[0]) {
    await pool.query(`UPDATE web_good_deeds SET player_id = $1 WHERE player_id = $2`, [toId, fromId]);
  }
}

/**
 * Persists a parishioner session in `user_sessions` and caches it in Redis.
 *
 * @param {Object} session - Session details
 */
async function createUserSession({ sessionHash, userId, username, ip = '', userAgent = '', expiresAt }) {
  const cleanHash = String(sessionHash || '').slice(0, LIMIT_SESSION_HASH_LEN);
  const numUserId = Number(userId);
  const cleanUser = String(username || '').slice(0, LIMIT_USERNAME_LEN);
  const cleanIp = String(ip || '').slice(0, LIMIT_IP_LEN);
  const cleanUa = String(userAgent || '').slice(0, LIMIT_USER_AGENT_LEN);
  const now = Date.now();
  const exp = Number(expiresAt);

  await pool.query(
    `INSERT INTO user_sessions (session_hash, user_id, username, ip, user_agent, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (session_hash) DO UPDATE SET
       user_id = EXCLUDED.user_id,
       username = EXCLUDED.username,
       ip = EXCLUDED.ip,
       user_agent = EXCLUDED.user_agent,
       created_at = EXCLUDED.created_at,
       expires_at = EXCLUDED.expires_at`,
    [cleanHash, numUserId, cleanUser, cleanIp, cleanUa, now, exp]
  );

  const ttlSec = Math.max(MIN_SESSION_TTL_SEC, Math.ceil((exp - now) / SESSION_TTL_DIVISOR_MS));
  await cacheSetJson(
    `user:session:${cleanHash}`,
    {
      session_hash: cleanHash,
      user_id: numUserId,
      username: cleanUser,
      ip: cleanIp,
      user_agent: cleanUa,
      created_at: now,
      expires_at: exp,
    },
    ttlSec
  );
}

/**
 * Resolves a parishioner session by SHA-256 session hash.
 *
 * @param {string} sessionHash - SHA-256 token digest
 * @returns {Promise<Object|null>}
 */
async function getUserSessionByHash(sessionHash) {
  if (!sessionHash) return null;
  const cleanHash = String(sessionHash).slice(0, LIMIT_SESSION_HASH_LEN);
  const cacheKey = `user:session:${cleanHash}`;

  const cached = await cacheGetJson(cacheKey);
  if (cached && Number(cached.expires_at) > Date.now()) {
    return cached;
  }

  const res = await pool.query(
    `SELECT session_hash, user_id, username, ip, user_agent, created_at, expires_at
     FROM user_sessions
     WHERE session_hash = $1
     LIMIT 1`,
    [cleanHash]
  );
  const row = res.rows[0] || null;
  if (row && Number(row.expires_at) > Date.now()) {
    const ttlSec = Math.max(
      MIN_SESSION_TTL_SEC,
      Math.ceil((Number(row.expires_at) - Date.now()) / SESSION_TTL_DIVISOR_MS)
    );
    await cacheSetJson(cacheKey, row, ttlSec);
  }
  return row;
}

/**
 * Deletes a single parishioner session by hash.
 *
 * @param {string} sessionHash - SHA-256 token digest
 */
async function deleteUserSessionByHash(sessionHash) {
  if (!sessionHash) return;
  const cleanHash = String(sessionHash).slice(0, LIMIT_SESSION_HASH_LEN);
  await pool.query(`DELETE FROM user_sessions WHERE session_hash = $1`, [cleanHash]);
  await cacheDel(`user:session:${cleanHash}`);
}

/**
 * Purges expired rows from `user_sessions`.
 */
async function pruneExpiredUserSessions() {
  await pool.query(`DELETE FROM user_sessions WHERE expires_at <= $1`, [Date.now()]);
}

module.exports = {
  deriveAccountPlayerId,
  parseAccountUserIdFromPlayerId,
  serializePublicUserAccount,
  getUserByUsername,
  getUserById,
  createWebUser,
  updateUserProfileAndState,
  incrementUserActivityCounters,
  migrateGuestDataToAccount,
  createUserSession,
  getUserSessionByHash,
  deleteUserSessionByHash,
  pruneExpiredUserSessions,
};
