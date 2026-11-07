/**
 * Parish Community Hall — Good Deeds Wall repository (`web_good_deeds`).
 * Manages photo story submissions, two-tier public wall caching, Admin moderation,
 * and CSV exports.
 *
 * @module src/infra/db/good-deeds-repo
 */
'use strict';

const {
  cacheGetJson,
  cacheSetJson,
  cacheDel
} = require('../redis');
const {
  formatViDateTime,
  escapeCsvCell,
  buildParamPlaceholders,
  composeSqlQuery
} = require('./db-config');
const { pool } = require('./pool');

/** Redis cache identifiers for the Good Deeds wall */
const CACHE_PUBLIC_GOOD_DEEDS = 'good_deeds:public:v1';
const CACHE_PENDING_GOOD_DEEDS_CNT = 'good_deeds:pending_count';

/** Field length bounds */
const MAX_PLAYER_ID_LEN = 64;
const MAX_AUTHOR_NAME_LEN = 32;
const MAX_STORY_TEXT_LEN = 220;
const MAX_IMAGE_FILE_LEN = 160;
const MAX_IP_HASH_LEN = 64;

/** Pagination, caching, and export bounds */
const DEFAULT_PUBLIC_DEEDS_LIMIT = 24;
const MIN_PUBLIC_DEEDS_LIMIT = 4;
const MAX_PUBLIC_DEEDS_LIMIT = 60;
const MEM_DEEDS_CACHE_TTL_MS = 8000;
const REDIS_PUBLIC_DEEDS_TTL_SEC = 60;
const REDIS_PENDING_DEEDS_TTL_SEC = 45;
const DEFAULT_ADMIN_DEEDS_LIMIT = 120;
const MAX_ADMIN_DEEDS_LIMIT = 300;
const CSV_EXPORT_MAX_ROWS = 5000;
const IP_HASH_CSV_PREFIX_LEN = 12;

/** Short-lived in-memory snapshot state */
const snapshotState = {
  data: null,
  updatedAt: 0
};

/**
 * Invalidates in-memory and Redis Good Deeds caches.
 */
function invalidateGoodDeedsCache() {
  snapshotState.data = null;
  snapshotState.updatedAt = 0;
  cacheDel(CACHE_PUBLIC_GOOD_DEEDS, CACHE_PENDING_GOOD_DEEDS_CNT).catch(() => {
    // Ignore background Redis cache invalidation failure
  });
}

/**
 * Builds the public image URL for a Good Deed photo filename.
 *
 * @param {string} imageFile - Stored image filename
 * @returns {string} Relative API image URL or empty string
 */
function buildGoodDeedImageUrl(imageFile) {
  return imageFile ? `/api/good-deeds/image/${encodeURIComponent(imageFile)}` : '';
}

/**
 * Maps a raw `web_good_deeds` database row into a camelCase Good Deed object.
 *
 * @param {object|null|undefined} r - Database row
 * @returns {object|null} Mapped Good Deed object or null
 */
function mapGoodDeedRow(r) {
  if (!r) return null;
  const imageFile = String(r.image_file || '');
  return {
    id: Number(r.id),
    playerId: String(r.player_id || ''),
    authorName: String(r.author_name || 'Giáo dân'),
    story: String(r.story || ''),
    imageFile,
    imageUrl: buildGoodDeedImageUrl(imageFile),
    status: String(r.status || 'pending'),
    ipHash: String(r.ip_hash || ''),
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  };
}

/**
 * Normalizes whitespace and bounds length on a text input string.
 *
 * @param {string} input - Raw string
 * @param {number} maxLen - Maximum character length
 * @returns {string} Cleaned string
 */
function normalizeSingleLineText(input, maxLen) {
  return String(input || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Creates a new Good Deed post in `web_good_deeds` and invalidates caches.
 *
 * @param {object} post - Good deed submission fields
 * @returns {Promise<object>} Created Good Deed record
 */
async function createGoodDeedPost({
  playerId = '',
  authorName = 'Giáo dân',
  story = '',
  imageFile = '',
  status = 'pending',
  ipHash = '',
  createdAt = Date.now(),
  approvedAt = null
}) {
  const safeAuthor = normalizeSingleLineText(authorName, MAX_AUTHOR_NAME_LEN) || 'Giáo dân';
  const safeStory = normalizeSingleLineText(story, MAX_STORY_TEXT_LEN);
  const safeImageFile = String(imageFile || '').trim().slice(0, MAX_IMAGE_FILE_LEN);
  const safeStatus = status === 'approved' ? 'approved' : 'pending';
  const safeCreatedAt = Number(createdAt) || Date.now();
  const safeApprovedAt = safeStatus === 'approved' ? approvedAt || safeCreatedAt : null;
  const safePid = String(playerId || '').slice(0, MAX_PLAYER_ID_LEN);
  const safeIp = String(ipHash || '').slice(0, MAX_IP_HASH_LEN);

  const res = await pool.query(
    `INSERT INTO web_good_deeds (
       player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     )
     VALUES (${buildParamPlaceholders(8)})
     RETURNING id`,
    [safePid, safeAuthor, safeStory, safeImageFile, safeStatus, safeIp, safeCreatedAt, safeApprovedAt]
  );

  invalidateGoodDeedsCache();
  return {
    id: Number(res.rows[0] && res.rows[0].id),
    playerId: safePid,
    authorName: safeAuthor,
    story: safeStory,
    imageFile: safeImageFile,
    imageUrl: buildGoodDeedImageUrl(safeImageFile),
    status: safeStatus,
    ipHash: safeIp,
    createdAt: safeCreatedAt,
    approvedAt: safeApprovedAt
  };
}

/**
 * Fetches a single Good Deed post by numeric ID.
 *
 * @param {number|string} id - Good Deed ID
 * @returns {Promise<object|null>} Good Deed record or null
 */
async function getGoodDeedById(id) {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const res = await pool.query(
    `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds
     WHERE id = $1
     LIMIT 1`,
    [safeId]
  );
  return mapGoodDeedRow(res.rows[0]);
}

/** Fetches the most recent Good Deed post submitted by `ipHash` or `playerId`. */
async function getGoodDeedByIpHash(ipHash) {
  const safeIp = String(ipHash || '').trim().slice(0, MAX_IP_HASH_LEN);
  if (!safeIp) return null;
  const res = await pool.query(
    `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds WHERE ip_hash = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
    [safeIp]
  );
  return mapGoodDeedRow(res.rows[0]);
}

async function getGoodDeedByPlayerId(playerId) {
  const safePid = String(playerId || '').trim().slice(0, MAX_PLAYER_ID_LEN);
  if (!safePid) return null;
  const res = await pool.query(
    `SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds WHERE player_id = $1 ORDER BY created_at DESC, id DESC LIMIT 1`,
    [safePid]
  );
  return mapGoodDeedRow(res.rows[0]);
}

/**
 * Maps an approved database row into the public Good Deeds wall item structure.
 *
 * @param {object} r - Database row
 * @returns {object} Public Good Deed card item
 */
function mapPublicGoodDeedCard(r) {
  const imageFile = String(r.image_file || '');
  return {
    id: Number(r.id),
    authorName: String(r.author_name || 'Giáo dân'),
    story: String(r.story || ''),
    imageFile,
    imageUrl: buildGoodDeedImageUrl(imageFile),
    createdAt: Number(r.created_at) || 0,
    approvedAt: r.approved_at ? Number(r.approved_at) : null
  };
}

/**
 * Returns the public Good Deeds Wall snapshot (approved items + total approved count).
 *
 * @param {object} [options={}] - Options (`{ limit }`)
 * @returns {Promise<{ items: object[], totalApprovedCount: number }>} Public wall snapshot
 */
async function getPublicGoodDeedsSnapshot({ limit = DEFAULT_PUBLIC_DEEDS_LIMIT } = {}) {
  const safeLimit = Math.min(
    MAX_PUBLIC_DEEDS_LIMIT,
    Math.max(MIN_PUBLIC_DEEDS_LIMIT, Number(limit) || DEFAULT_PUBLIC_DEEDS_LIMIT)
  );
  const now = Date.now();
  if (snapshotState.data && now - snapshotState.updatedAt < MEM_DEEDS_CACHE_TTL_MS) {
    return {
      items: snapshotState.data.items.slice(0, safeLimit),
      totalApprovedCount: snapshotState.data.totalApprovedCount
    };
  }

  const fromRedis = await cacheGetJson(CACHE_PUBLIC_GOOD_DEEDS);
  if (fromRedis && Array.isArray(fromRedis.items)) {
    snapshotState.data = fromRedis;
    snapshotState.updatedAt = now;
    return {
      items: fromRedis.items.slice(0, safeLimit),
      totalApprovedCount: Number(fromRedis.totalApprovedCount) || fromRedis.items.length
    };
  }

  const [rowsRes, countRes] = await Promise.all([
    pool.query(
      `SELECT id, player_id, author_name, story, image_file, status, created_at, approved_at
       FROM web_good_deeds
       WHERE status = 'approved'
       ORDER BY COALESCE(approved_at, created_at) DESC, id DESC
       LIMIT $1`,
      [MAX_PUBLIC_DEEDS_LIMIT]
    ),
    pool.query(`SELECT COUNT(*) AS c FROM web_good_deeds WHERE status = 'approved'`)
  ]);

  const items = rowsRes.rows.map(mapPublicGoodDeedCard);
  const totalApprovedCount = Number(countRes.rows[0] && countRes.rows[0].c) || items.length;
  const snap = { items, totalApprovedCount };

  snapshotState.data = snap;
  snapshotState.updatedAt = now;
  cacheSetJson(CACHE_PUBLIC_GOOD_DEEDS, snap, REDIS_PUBLIC_DEEDS_TTL_SEC).catch(() => {
    // Ignore background Redis write failure
  });

  return {
    items: items.slice(0, safeLimit),
    totalApprovedCount
  };
}

/**
 * Counts the number of Good Deed posts awaiting moderation (`pending`).
 *
 * @returns {Promise<number>} Pending count
 */
async function countPendingGoodDeeds() {
  const cached = await cacheGetJson(CACHE_PENDING_GOOD_DEEDS_CNT);
  if (typeof cached === 'number') {
    return cached;
  }
  const res = await pool.query(
    `SELECT COUNT(*) AS c FROM web_good_deeds WHERE status = 'pending'`
  );
  const count = Number(res.rows[0] && res.rows[0].c) || 0;
  cacheSetJson(CACHE_PENDING_GOOD_DEEDS_CNT, count, REDIS_PENDING_DEEDS_TTL_SEC).catch(() => {
    // Ignore background Redis write failure
  });
  return count;
}

/**
 * Builds the parameterized WHERE clause and bind values for `queryAdminGoodDeeds`.
 *
 * @param {string} status - Status filter (`all`, `pending`, `approved`)
 * @param {string} q - Search substring
 * @returns {{ whereClause: string, params: unknown[] }} Filter clause and parameters
 */
function buildAdminGoodDeedsFilter(status, q) {
  const cleanQ = String(q || '').trim();
  const cleanStatus = status === 'pending' || status === 'approved' ? status : 'all';
  const conds = [];
  const params = [];

  if (cleanStatus !== 'all') {
    params.push(cleanStatus);
    conds.push(`status = $${params.length}`);
  }
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    const pIdx = params.length;
    conds.push(`(LOWER(author_name) LIKE LOWER($${pIdx}) OR LOWER(story) LIKE LOWER($${pIdx}))`);
  }
  return {
    whereClause: conds.length ? `WHERE ${conds.join(' AND ')}` : '',
    params
  };
}

/**
 * Queries paginated Good Deed posts for the Admin dashboard.
 *
 * @param {object} [options={}] - Query options (`{ status, q, limit, offset }`)
 * @returns {Promise<object>} Paginated rows and status counts
 */
async function queryAdminGoodDeeds({
  status = 'all',
  q = '',
  limit = DEFAULT_ADMIN_DEEDS_LIMIT,
  offset = 0
} = {}) {
  const safeLimit = Math.min(
    MAX_ADMIN_DEEDS_LIMIT,
    Math.max(1, Number(limit) || DEFAULT_ADMIN_DEEDS_LIMIT)
  );
  const safeOffset = Math.max(0, Number(offset) || 0);
  const { whereClause, params } = buildAdminGoodDeedsFilter(status, q);
  const limitParam = params.length + 1;
  const offsetParam = params.length + 2;

  const selectSql = composeSqlQuery(
    'SELECT id, player_id, author_name, story, image_file, status, ip_hash, created_at, approved_at',
    'FROM web_good_deeds',
    whereClause,
    "ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC, created_at DESC, id DESC",
    `LIMIT $${limitParam} OFFSET $${offsetParam}`
  );
  const countSql = composeSqlQuery('SELECT COUNT(*) AS c FROM web_good_deeds', whereClause);

  const [rowsRes, countRes, statsRes] = await Promise.all([
    pool.query(selectSql, [...params, safeLimit, safeOffset]),
    pool.query(countSql, params),
    pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_cnt,
         COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved_cnt
       FROM web_good_deeds`
    )
  ]);

  const st = statsRes.rows[0] || {};
  return {
    rows: rowsRes.rows.map(mapGoodDeedRow),
    total: Number(countRes.rows[0] && countRes.rows[0].c) || 0,
    pendingCount: Number(st.pending_cnt) || 0,
    approvedCount: Number(st.approved_cnt) || 0
  };
}

/**
 * Updates the moderation status (`approved` or `pending`) of a Good Deed post.
 *
 * @param {number|string} id - Good Deed ID
 * @param {string} [nextStatus='approved'] - Target status
 * @returns {Promise<object|null>} Updated Good Deed record or null
 */
async function updateGoodDeedStatus(id, nextStatus = 'approved') {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const safeStatus = nextStatus === 'approved' ? 'approved' : 'pending';
  const approvedAt = safeStatus === 'approved' ? Date.now() : null;

  await pool.query(
    `UPDATE web_good_deeds
     SET status = $1, approved_at = $2
     WHERE id = $3`,
    [safeStatus, approvedAt, safeId]
  );
  invalidateGoodDeedsCache();
  return getGoodDeedById(safeId);
}

/**
 * Deletes a single Good Deed post by ID and returns the removed record (including `imageFile`).
 *
 * @param {number|string} id - Good Deed ID
 * @returns {Promise<object|null>} Deleted record or null
 */
async function deleteGoodDeedPost(id) {
  const safeId = Number(id) || 0;
  if (!safeId) return null;
  const existing = await getGoodDeedById(safeId);
  if (!existing) return null;
  await pool.query(`DELETE FROM web_good_deeds WHERE id = $1`, [safeId]);
  invalidateGoodDeedsCache();
  return existing;
}

/**
 * Clears either `pending` or `all` Good Deed posts and returns their image filenames for cleanup.
 *
 * @param {string} [mode='pending'] - Clear mode (`'pending'` or `'all'`)
 * @returns {Promise<string[]>} List of deleted image filenames
 */
async function clearGoodDeeds(mode = 'pending') {
  let rowsToDelete = [];
  if (mode === 'all') {
    const res = await pool.query(`SELECT id, image_file FROM web_good_deeds`);
    rowsToDelete = res.rows || [];
    await pool.query(`DELETE FROM web_good_deeds`);
  } else {
    const res = await pool.query(
      `SELECT id, image_file FROM web_good_deeds WHERE status = 'pending'`
    );
    rowsToDelete = res.rows || [];
    await pool.query(`DELETE FROM web_good_deeds WHERE status = 'pending'`);
  }
  invalidateGoodDeedsCache();
  return rowsToDelete.map((r) => String(r.image_file || '')).filter(Boolean);
}

/**
 * Exports up to 5,000 Good Deed posts as a UTF-8 BOM CSV document.
 *
 * @returns {Promise<string>} CSV document
 */
async function exportGoodDeedsAsCsv() {
  const res = await pool.query(
    `SELECT id, author_name, story, image_file, status, ip_hash, created_at, approved_at
     FROM web_good_deeds
     ORDER BY created_at DESC, id DESC
     LIMIT $1`,
    [CSV_EXPORT_MAX_ROWS]
  );
  const header = [
    'ID',
    'Người Chia Sẻ',
    'Câu Chuyện Việc Tốt',
    'Tệp Ảnh',
    'Trạng Thái',
    'IP Hash',
    'Thời Gian Gửi',
    'Thời Gian Duyệt'
  ].join(',');

  const lines = res.rows.map((r) =>
    [
      r.id,
      r.author_name,
      r.story,
      r.image_file,
      r.status === 'approved' ? 'Đã duyệt lên tường' : 'Chờ duyệt',
      (r.ip_hash || '').slice(0, IP_HASH_CSV_PREFIX_LEN),
      formatViDateTime(r.created_at),
      r.approved_at ? formatViDateTime(r.approved_at) : ''
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  invalidateGoodDeedsCache,
  mapGoodDeedRow,
  createGoodDeedPost,
  getGoodDeedById,
  getGoodDeedByIpHash,
  getGoodDeedByPlayerId,
  getPublicGoodDeedsSnapshot,
  countPendingGoodDeeds,
  queryAdminGoodDeeds,
  updateGoodDeedStatus,
  deleteGoodDeedPost,
  clearGoodDeeds,
  exportGoodDeedsAsCsv
};
