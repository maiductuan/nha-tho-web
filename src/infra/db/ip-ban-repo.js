/**
 * IP ban list persistence for the Admin moderation system.
 * Stores hashed IP addresses banned by administrators with CRUD operations.
 *
 * @module src/infra/db/ip-ban-repo
 */
'use strict';

const { pool } = require('./pool');

/**
 * Inserts a new IP ban record into `ip_bans`.
 *
 * @param {string} ipHash - SHA-256 hash of the banned IP address
 * @param {string} [reason=''] - Human-readable ban reason
 * @param {string} [bannedBy='admin'] - Username of the banning administrator
 * @returns {Promise<object>} Created ban record
 */
async function createIpBan(ipHash, reason = '', bannedBy = 'admin') {
  const hash = String(ipHash || '').slice(0, 64);
  if (!hash) throw new Error('ipHash is required');
  const res = await pool.query(
    `INSERT INTO ip_bans (ip_hash, reason, banned_by, created_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (ip_hash) DO UPDATE SET reason = $2, banned_by = $3, created_at = $4
     RETURNING id`,
    [hash, String(reason || '').slice(0, 200), String(bannedBy || 'admin').slice(0, 120), Date.now()]
  );
  return {
    id: Number(res.rows[0] && res.rows[0].id),
    ipHash: hash,
    reason: String(reason || ''),
    bannedBy: String(bannedBy || 'admin'),
    createdAt: Date.now()
  };
}

/**
 * Removes an IP ban record by its hash.
 *
 * @param {string} ipHash - SHA-256 hash of the IP to unban
 * @returns {Promise<boolean>} True if a row was deleted
 */
async function removeIpBan(ipHash) {
  const hash = String(ipHash || '').slice(0, 64);
  if (!hash) return false;
  const res = await pool.query(`DELETE FROM ip_bans WHERE ip_hash = $1`, [hash]);
  return (res.rowCount || 0) > 0;
}

/**
 * Checks whether an IP hash is currently banned.
 *
 * @param {string} ipHash - SHA-256 hash to check
 * @returns {Promise<boolean>} True if the IP is banned
 */
async function isIpBanned(ipHash) {
  const hash = String(ipHash || '').slice(0, 64);
  if (!hash) return false;
  const res = await pool.query(
    `SELECT 1 AS found FROM ip_bans WHERE ip_hash = $1 LIMIT 1`,
    [hash]
  );
  return res.rows.length > 0;
}

/**
 * Returns all IP ban records ordered by most recent first.
 *
 * @returns {Promise<object[]>} Array of ban records
 */
async function getAllIpBans() {
  const res = await pool.query(
    `SELECT id, ip_hash, reason, banned_by, created_at FROM ip_bans ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: Number(r.id),
    ipHash: r.ip_hash,
    reason: r.reason || '',
    bannedBy: r.banned_by || 'admin',
    createdAt: Number(r.created_at)
  }));
}

/**
 * Returns a single IP ban record by hash, or null if not found.
 *
 * @param {string} ipHash - SHA-256 hash to look up
 * @returns {Promise<object|null>} Ban record or null
 */
async function getIpBanByHash(ipHash) {
  const hash = String(ipHash || '').slice(0, 64);
  if (!hash) return null;
  const res = await pool.query(
    `SELECT id, ip_hash, reason, banned_by, created_at FROM ip_bans WHERE ip_hash = $1 LIMIT 1`,
    [hash]
  );
  if (!res.rows.length) return null;
  const r = res.rows[0];
  return {
    id: Number(r.id),
    ipHash: r.ip_hash,
    reason: r.reason || '',
    bannedBy: r.banned_by || 'admin',
    createdAt: Number(r.created_at)
  };
}

module.exports = {
  createIpBan,
  removeIpBan,
  isIpBanned,
  getAllIpBans,
  getIpBanByHash
};
