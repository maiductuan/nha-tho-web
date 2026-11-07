/**
 * Admin Honor Board management, donor identity spoofing detection,
 * status transitions, bulk clearing, and CSV export (`web_donations`).
 *
 * @module src/infra/db/donations-admin-repo
 */
'use strict';

const {
  formatViDateTime,
  escapeCsvCell,
  composeSqlQuery
} = require('./db-config');
const { pool } = require('./pool');
const {
  invalidateDonationsCache,
  mapDonationRow,
  countPendingDonations
} = require('./donations-repo');

/** Admin pagination and CSV export bounds */
const DEFAULT_ADMIN_DONATIONS_LIMIT = 100;
const MAX_ADMIN_DONATIONS_LIMIT = 250;
const CSV_EXPORT_MAX_ROWS = 10000;

/** Set of synthetic player IDs excluded from donor identity conflict checks */
const IGNORED_CONFLICT_PIDS = new Set(['seed_1', 'seed_2', 'admin_manual']);

/**
 * Builds the parameterized WHERE clause and bind values for `queryAdminDonations`.
 *
 * @param {string} status - Status filter (`all`, `pending`, `approved`, `rejected`)
 * @param {string} q - Search query
 * @returns {{ whereSql: string, params: unknown[] }} Filter clause and parameters
 */
function buildAdminDonationsFilter(status, q) {
  const cleanQ = String(q || '').trim();
  const cleanStatus = ['pending', 'approved', 'rejected'].includes(status) ? status : 'all';
  const whereParts = [];
  const params = [];

  if (cleanStatus !== 'all') {
    params.push(cleanStatus);
    whereParts.push(`status = $${params.length}`);
  }
  if (cleanQ) {
    params.push(`%${cleanQ}%`);
    const pIdx = params.length;
    whereParts.push(
      `(donor_name ILIKE $${pIdx} OR message ILIKE $${pIdx} OR transfer_code ILIKE $${pIdx})`
    );
  }
  return {
    whereSql: whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '',
    params
  };
}

/**
 * Builds a map of lowercase donor names to their set of approved `player_id`s.
 *
 * @param {object[]} rows - Approved donor identity rows
 * @returns {Map<string, Set<string>>} Map of `donor_key -> Set<player_id>`
 */
function buildApprovedPlayersByNameMap(rows) {
  const map = new Map();
  for (const ar of rows) {
    const donorKey = String(ar.donor_key || '').trim();
    const pid = String(ar.player_id || '').trim();
    if (!donorKey || !pid || IGNORED_CONFLICT_PIDS.has(pid)) continue;
    let set = map.get(donorKey);
    if (!set) {
      set = new Set();
      map.set(donorKey, set);
    }
    set.add(pid);
  }
  return map;
}

/**
 * Checks whether a donation item has a potential donor-name spoofing conflict.
 *
 * @param {object} item - Mapped donation item
 * @param {Map<string, Set<string>>} approvedPlayersByName - Approved player IDs by name
 * @returns {boolean} True if a name conflict warning should be surfaced
 */
function hasDonorNameConflict(item, approvedPlayersByName) {
  const donorKey = String(item.donorName || '').trim().toLowerCase();
  const approvedPids = approvedPlayersByName.get(donorKey);
  if (!approvedPids || approvedPids.size === 0 || item.playerId === 'admin_manual') {
    return false;
  }
  if (!item.playerId) {
    return item.status === 'pending';
  }
  return !approvedPids.has(item.playerId) || approvedPids.size > 1;
}

/**
 * Executes the parallel PostgreSQL queries needed for the Admin donations table.
 *
 * @param {string} whereSql - Parameterized WHERE clause
 * @param {unknown[]} params - Bind parameters
 * @param {number} lim - Page size limit
 * @param {number} off - Page offset
 * @returns {Promise<Array<any>>} Resolved query results tuple
 */
function fetchAdminDonationsData(whereSql, params, lim, off) {
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;
  const selectSql = composeSqlQuery(
    'SELECT id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at',
    'FROM web_donations',
    whereSql,
    "ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END ASC, id DESC",
    `LIMIT $${limIdx} OFFSET $${offIdx}`
  );
  const countSql = composeSqlQuery('SELECT COUNT(*) AS total FROM web_donations', whereSql);

  return Promise.all([
    pool.query(selectSql, [...params, lim, off]),
    pool.query(countSql, params),
    pool.query(
      `SELECT COUNT(*) AS total_count, COALESCE(SUM(amount), 0) AS total_amount
       FROM web_donations WHERE status = 'approved'`
    ),
    countPendingDonations(),
    pool.query(
      `SELECT LOWER(TRIM(donor_name)) AS donor_key, player_id
       FROM web_donations
       WHERE status = 'approved' AND player_id <> ''`
    )
  ]);
}

/**
 * Queries paginated donations for the Admin panel with status/search filters and spoofing flags.
 *
 * @param {object} [options={}] - Query options (`{ status, q, limit, offset }`)
 * @returns {Promise<object>} Paginated admin donations response
 */
async function queryAdminDonations({
  status = 'all',
  q = '',
  limit = DEFAULT_ADMIN_DONATIONS_LIMIT,
  offset = 0
} = {}) {
  const lim = Math.min(
    MAX_ADMIN_DONATIONS_LIMIT,
    Math.max(1, Number(limit) || DEFAULT_ADMIN_DONATIONS_LIMIT)
  );
  const off = Math.max(0, Number(offset) || 0);
  const { whereSql, params } = buildAdminDonationsFilter(status, q);

  const [rowsRes, countRes, statsRes, pendingCount, approvedIdentRes] =
    await fetchAdminDonationsData(whereSql, params, lim, off);

  const approvedPlayersByName = buildApprovedPlayersByNameMap(approvedIdentRes.rows);
  const mappedRows = rowsRes.rows.map((rawRow) => {
    const item = mapDonationRow(rawRow);
    return {
      ...item,
      nameConflictWarning: hasDonorNameConflict(item, approvedPlayersByName)
    };
  });

  const statsRow = statsRes.rows[0] || {};
  return {
    rows: mappedRows,
    total: Number(countRes.rows[0] && countRes.rows[0].total) || 0,
    pendingCount,
    approvedCount: Number(statsRow.total_count) || 0,
    totalApprovedAmount: Number(statsRow.total_amount) || 0
  };
}

/**
 * Updates the approval status (`pending`, `approved`, `rejected`) of a donation.
 *
 * @param {number|string} id - Donation ID
 * @param {string} [nextStatus='approved'] - Target status
 * @returns {Promise<object|null>} Updated donation or null
 */
async function updateWebDonationStatus(id, nextStatus = 'approved') {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const cleanStatus = ['pending', 'approved', 'rejected'].includes(nextStatus)
    ? nextStatus
    : 'approved';
  const approvedAt = cleanStatus === 'approved' ? Date.now() : null;

  const res = await pool.query(
    `UPDATE web_donations
     SET status = $1, approved_at = $2
     WHERE id = $3
     RETURNING id, player_id, donor_name, amount, message, transfer_code, status, created_at, approved_at`,
    [cleanStatus, approvedAt, numId]
  );
  if (!res.rowCount) return null;

  await invalidateDonationsCache();
  return mapDonationRow(res.rows[0]);
}

/**
 * Deletes a single donation record by ID and invalidates caches.
 *
 * @param {number|string} id - Donation ID
 * @returns {Promise<boolean>} True if deleted
 */
async function deleteWebDonation(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return false;
  const res = await pool.query(`DELETE FROM web_donations WHERE id = $1`, [numId]);
  if (res.rowCount > 0) {
    await invalidateDonationsCache();
    return true;
  }
  return false;
}

/**
 * Clears either `pending` or `all` donation records from `web_donations`.
 *
 * @param {string} [mode='all'] - Clear mode (`'pending'` or `'all'`)
 * @returns {Promise<number>} Number of deleted records
 */
async function clearWebDonations(mode = 'all') {
  const res =
    mode === 'pending'
      ? await pool.query(`DELETE FROM web_donations WHERE status = 'pending'`)
      : await pool.query(`DELETE FROM web_donations`);
  await invalidateDonationsCache();
  return Number(res.rowCount) || 0;
}

/**
 * Maps a donation status code to its Vietnamese display label for CSV export.
 *
 * @param {string} status - Status string
 * @returns {string} Vietnamese status label
 */
function formatDonationStatusLabel(status) {
  if (status === 'approved') return 'Đã duyệt';
  if (status === 'rejected') return 'Từ chối';
  return 'Chờ duyệt';
}

/**
 * Exports up to 10,000 donation records as a UTF-8 BOM CSV document.
 *
 * @returns {Promise<string>} CSV document
 */
async function exportWebDonationsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, approved_at, donor_name, amount, transfer_code, status, message
     FROM web_donations
     ORDER BY id DESC
     LIMIT $1`,
    [CSV_EXPORT_MAX_ROWS]
  );

  const header =
    'ID,ThoiGianGui,ThoiGianDuyet,TenCongIch,SoTienVND,MaChuyenKhoan,TrangThai,LoiNhan';
  const lines = res.rows.map((r) =>
    [
      r.id,
      formatViDateTime(r.created_at),
      r.approved_at ? formatViDateTime(r.approved_at) : '',
      r.donor_name,
      r.amount,
      r.transfer_code,
      formatDonationStatusLabel(r.status),
      r.message
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  queryAdminDonations,
  updateWebDonationStatus,
  deleteWebDonation,
  clearWebDonations,
  exportWebDonationsAsCsv
};
