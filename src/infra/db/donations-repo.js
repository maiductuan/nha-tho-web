/**
 * Public Honor Board & Donations core repository (`web_donations`).
 * Handles donation creation, two-sided Honor Board aggregation (Top Donors + Recent Approved),
 * pending counts, and cache invalidation.
 *
 * @module src/infra/db/donations-repo
 */
'use strict';

const {
  cacheGetJson,
  cacheSetJson,
  cacheDel
} = require('../redis');
const { buildParamPlaceholders } = require('./db-config');
const { pool, registerAfterInitSeedHook } = require('./pool');
const { resetChatCountAndInvalidateCache } = require('./chat-repo');

/** Field length and amount bounds for donations */
const MAX_DONOR_PID_LEN = 48;
const MAX_DONOR_NAME_LEN = 28;
const MAX_DONATION_MSG_LEN = 120;
const MAX_TRANSFER_CODE_LEN = 32;
const MAX_IP_HASH_LEN = 64;
const MAX_DONATION_VND = 1000000000;

/** Snapshot limits */
const DEFAULT_TOP_LIMIT = 25;
const MAX_TOP_LIMIT = 50;
const DEFAULT_RECENT_LIMIT = 40;
const MAX_RECENT_LIMIT = 60;
const MAX_ACTIVE_DONATION_KEYS = 32;

/** Cache TTLs */
const MEM_SNAPSHOT_TTL_MS = 1000;
const REDIS_SNAPSHOT_TTL_SEC = 300;
const REDIS_PENDING_TTL_SEC = 180;

/** SQL query aggregating top approved donors by cumulative amount */
const TOP_DONATIONS_SQL = `
  WITH grouped AS (
    SELECT
      LOWER(TRIM(donor_name)) AS donor_key,
      SUM(amount) AS total_amount,
      MAX(COALESCE(approved_at, created_at)) AS last_ts
    FROM web_donations
    WHERE status = 'approved'
    GROUP BY LOWER(TRIM(donor_name))
  ),
  ranked_entries AS (
    SELECT
      LOWER(TRIM(donor_name)) AS donor_key,
      id,
      player_id,
      donor_name,
      message,
      transfer_code,
      status,
      created_at,
      approved_at,
      ROW_NUMBER() OVER (
        PARTITION BY LOWER(TRIM(donor_name))
        ORDER BY
          (CASE WHEN LENGTH(TRIM(COALESCE(message, ''))) > 0 THEN 0 ELSE 1 END) ASC,
          amount DESC,
          COALESCE(approved_at, created_at) DESC,
          id DESC
      ) AS rn
    FROM web_donations
    WHERE status = 'approved'
  )
  SELECT
    re.id,
    re.player_id,
    re.donor_name,
    g.total_amount AS amount,
    re.message,
    re.transfer_code,
    re.status,
    re.created_at,
    re.approved_at
  FROM grouped g
  JOIN ranked_entries re ON re.donor_key = g.donor_key AND re.rn = 1
  ORDER BY g.total_amount DESC, g.last_ts DESC, re.id DESC
  LIMIT $1
`;

/** Tracked Redis cache keys for donation invalidation */
const activeDonationCacheKeys = new Set([
  'donations:public:v3:25:40',
  'donations:pending_count'
]);

/** Short-lived in-memory cache of public donation snapshots */
const memDonationSnapshots = new Map();

/**
 * Invalidates in-memory and Redis donation caches.
 *
 * @returns {Promise<void>}
 */
async function invalidateDonationsCache() {
  memDonationSnapshots.clear();
  await cacheDel(...activeDonationCacheKeys);
}

/**
 * Purges any legacy seed or bot records from `web_donations` and `web_chat_messages` on DB init.
 *
 * @returns {Promise<void>}
 */
async function purgeSyntheticSeedAndBotRows() {
  await pool.query(
    `DELETE FROM web_donations
     WHERE player_id IN ('seed_1', 'seed_2')
        OR transfer_code IN ('CONGICH101', 'CONGICH102')
        OR player_id LIKE 'bot_%'
        OR player_id LIKE 'npc_%'`
  );
  await invalidateDonationsCache();

  try {
    const chatPurge = await pool.query(
      `DELETE FROM web_chat_messages
       WHERE player_id LIKE 'bot_%'
          OR player_id LIKE 'npc_%'`
    );
    if (chatPurge && chatPurge.rowCount > 0) {
      await resetChatCountAndInvalidateCache();
    }
  } catch (_err) {
    // Ignore optional chat bot cleanup error during startup
  }
}

registerAfterInitSeedHook(purgeSyntheticSeedAndBotRows);

/**
 * Maps a raw `web_donations` database row to camelCase donation object.
 *
 * @param {object|null|undefined} r - Database row
 * @returns {object|null} Mapped donation record or null
 */
function mapDonationRow(r) {
  if (!r) return null;
  return {
    id: Number(r.id),
    playerId: r.player_id || '',
    donorName: r.donor_name,
    amount: Number(r.amount) || 0,
    message: r.message || '',
    transferCode: r.transfer_code || '',
    status: r.status || 'pending',
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  };
}

/**
 * Creates a new Honor Board donation record and invalidates caches.
 *
 * @param {object} [options={}] - Donation submission fields
 * @returns {Promise<object>} Created donation record
 */
async function createWebDonation({
  playerId = '',
  donorName = 'Ẩn danh',
  amount = 0,
  message = '',
  transferCode = '',
  status = 'pending',
  ipHash = '',
  createdAt = Date.now()
} = {}) {
  const cleanPid = String(playerId || '').trim().slice(0, MAX_DONOR_PID_LEN);
  if (/^(bot_|npc_|seed_)/i.test(cleanPid)) {
    throw new Error('Không cho phép AI hoặc dữ liệu mẫu tạo bản ghi công ích');
  }
  const cleanStatus = status === 'approved' ? 'approved' : 'pending';
  const now = Number(createdAt) || Date.now();
  const approvedAt = cleanStatus === 'approved' ? now : null;
  const cleanAmount = Math.max(0, Math.min(MAX_DONATION_VND, Math.round(Number(amount) || 0)));

  const res = await pool.query(
    `INSERT INTO web_donations (
       player_id, donor_name, amount, message, transfer_code, status, ip_hash, created_at, approved_at
     )
     VALUES (${buildParamPlaceholders(9)})
     RETURNING id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at`,
    [
      cleanPid,
      String(donorName || 'Giáo dân').trim().slice(0, MAX_DONOR_NAME_LEN),
      cleanAmount,
      String(message || '').trim().slice(0, MAX_DONATION_MSG_LEN),
      String(transferCode || '').trim().slice(0, MAX_TRANSFER_CODE_LEN),
      cleanStatus,
      String(ipHash || '').slice(0, MAX_IP_HASH_LEN),
      now,
      approvedAt
    ]
  );

  await invalidateDonationsCache();
  return mapDonationRow(res.rows[0]);
}

/**
 * Fetches a single donation record by numeric ID.
 *
 * @param {number|string} id - Donation ID
 * @returns {Promise<object|null>} Donation object or null
 */
async function getWebDonationById(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at
     FROM web_donations
     WHERE id = $1
     LIMIT 1`,
    [numId]
  );
  return mapDonationRow(res.rows[0]);
}

/**
 * Queries PostgreSQL for the top donors, recent approved donations, and aggregate totals.
 *
 * @param {number} tLim - Top donors limit
 * @param {number} rLim - Recent donations limit
 * @returns {Promise<object>} Snapshot object
 */
async function queryFreshDonationsSnapshot(tLim, rLim) {
  const [topRes, recentRes, statsRes] = await Promise.all([
    pool.query(TOP_DONATIONS_SQL, [tLim]),
    pool.query(
      `SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at
       FROM web_donations
       WHERE status = 'approved'
       ORDER BY COALESCE(approved_at, created_at) DESC, id DESC
       LIMIT $1`,
      [rLim]
    ),
    pool.query(
      `SELECT COUNT(*) AS total_count, COALESCE(SUM(amount), 0) AS total_amount
       FROM web_donations
       WHERE status = 'approved'`
    )
  ]);

  const statsRow = statsRes.rows[0] || {};
  return {
    topDonations: topRes.rows.map(mapDonationRow),
    recentDonations: recentRes.rows.map(mapDonationRow),
    totalApprovedCount: Number(statsRow.total_count) || 0,
    totalApprovedAmount: Number(statsRow.total_amount) || 0
  };
}

/**
 * Returns the public two-sided Honor Board snapshot (Top Donors + Recent Approved + totals).
 *
 * @param {object} [options={}] - Limits (`{ topLimit, recentLimit }`)
 * @returns {Promise<object>} Public donations snapshot
 */
async function getPublicDonationsSnapshot({
  topLimit = DEFAULT_TOP_LIMIT,
  recentLimit = DEFAULT_RECENT_LIMIT
} = {}) {
  const tLim = Math.min(MAX_TOP_LIMIT, Math.max(1, Number(topLimit) || DEFAULT_TOP_LIMIT));
  const rLim = Math.min(MAX_RECENT_LIMIT, Math.max(1, Number(recentLimit) || DEFAULT_RECENT_LIMIT));
  const cacheKey = `donations:public:v3:${tLim}:${rLim}`;
  if (activeDonationCacheKeys.size < MAX_ACTIVE_DONATION_KEYS) {
    activeDonationCacheKeys.add(cacheKey);
  }

  const now = Date.now();
  const memHit = memDonationSnapshots.get(cacheKey);
  if (memHit && now < memHit.exp) {
    return memHit.snapshot;
  }

  const cached = await cacheGetJson(cacheKey);
  if (cached && typeof cached === 'object' && Array.isArray(cached.topDonations)) {
    memDonationSnapshots.set(cacheKey, { snapshot: cached, exp: now + MEM_SNAPSHOT_TTL_MS });
    return cached;
  }

  const snapshot = await queryFreshDonationsSnapshot(tLim, rLim);
  memDonationSnapshots.set(cacheKey, { snapshot, exp: Date.now() + MEM_SNAPSHOT_TTL_MS });
  await cacheSetJson(cacheKey, snapshot, REDIS_SNAPSHOT_TTL_SEC);
  return snapshot;
}

/**
 * Counts all donations currently in `pending` status.
 *
 * @returns {Promise<number>} Pending donation count
 */
async function countPendingDonations() {
  const cacheKey = 'donations:pending_count';
  const cached = await cacheGetJson(cacheKey);
  if (typeof cached === 'number' && Number.isFinite(cached)) {
    return cached;
  }

  const res = await pool.query(
    `SELECT COUNT(*) AS pending_count FROM web_donations WHERE status = 'pending'`
  );
  const count = Number(res.rows[0] && res.rows[0].pending_count) || 0;
  await cacheSetJson(cacheKey, count, REDIS_PENDING_TTL_SEC);
  return count;
}

/**
 * Counts pending donations submitted by a specific `playerId` or `ipHash`.
 *
 * @param {object} [options={}] - Client identifiers (`{ playerId, ipHash }`)
 * @returns {Promise<number>} Pending submission count for this client
 */
async function countClientPendingDonations({ playerId = '', ipHash = '' } = {}) {
  if (!playerId && !ipHash) return 0;
  const res = await pool.query(
    `SELECT COUNT(*) AS cnt
     FROM web_donations
     WHERE status = 'pending'
       AND (($1 <> '' AND player_id = $1) OR ($2 <> '' AND ip_hash = $2))`,
    [String(playerId || ''), String(ipHash || '')]
  );
  return Number(res.rows[0] && res.rows[0].cnt) || 0;
}

module.exports = {
  invalidateDonationsCache,
  mapDonationRow,
  createWebDonation,
  getWebDonationById,
  getPublicDonationsSnapshot,
  countPendingDonations,
  countClientPendingDonations
};
