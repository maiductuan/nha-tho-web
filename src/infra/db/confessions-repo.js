/**
 * Anonymous Confessional Booth logs repository (`web_confessions`).
 * Strictly Admin-only visibility: handles bounded transcript JSON serialization,
 * session upserts, filtered Admin queries, deletions, and CSV export.
 *
 * @module src/infra/db/confessions-repo
 */
'use strict';

const {
  formatViDateTime,
  escapeCsvCell,
  buildParamPlaceholders,
  composeSqlQuery
} = require('./db-config');
const { pool } = require('./pool');

/** Transcript and field length bounds */
const DEFAULT_MAX_TRANSCRIPT_CHARS = 24000;
const MAX_ROLE_LEN = 24;
const MAX_TURN_TEXT_LEN = 1200;
const MAX_ID_FIELD_LEN = 64;
const MAX_CONFESSION_TEXT_LEN = 8000;
const MAX_PRIEST_ADVICE_LEN = 12000;
const MAX_PENANCE_PRAYER_LEN = 120;
const MAX_STATUS_LEN = 24;
const CONFESSION_INSERT_COLS = 13;

/** Admin query and CSV export limits */
const DEFAULT_ADMIN_CONFESSIONS_LIMIT = 80;
const MAX_ADMIN_CONFESSIONS_LIMIT = 250;
const CSV_EXPORT_MAX_ROWS = 10000;

/**
 * Safely parses a JSON array string into an array, returning `[]` on error.
 *
 * @param {string} rawJson - Raw JSON text
 * @returns {unknown[]} Parsed array or empty array
 */
function parseTranscriptArraySafe(rawJson) {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    // Return empty transcript on malformed JSON
    return [];
  }
}

/**
 * Maps a raw `web_confessions` database row into a camelCase confession object.
 *
 * @param {object|null|undefined} r - Database row
 * @returns {object|null} Mapped confession record or null
 */
function mapConfessionRow(r) {
  if (!r) return null;
  return {
    id: Number(r.id),
    sessionKey: r.session_key || '',
    playerId: r.player_id || '',
    nickname: r.nickname || 'Giáo dân',
    gender: r.gender === 'female' ? 'female' : 'male',
    confessionText: r.confession_text || '',
    priestAdvice: r.priest_advice || '',
    penancePrayer: r.penance_prayer || '',
    penanceCompleted: Boolean(Number(r.penance_completed)),
    status: r.status || 'active',
    transcript: parseTranscriptArraySafe(r.transcript_json),
    createdAt: Number(r.created_at) || 0,
    updatedAt: Number(r.updated_at) || 0
  };
}

/**
 * Normalizes and bounds a confessional transcript array into a JSON string ≤ `maxChars`.
 *
 * @param {unknown[]|string} transcriptInput - Raw transcript array or JSON string
 * @param {number} [maxChars=DEFAULT_MAX_TRANSCRIPT_CHARS] - Maximum serialized character length
 * @returns {string} Bounded JSON array string
 */
function serializeBoundedTranscriptJson(
  transcriptInput,
  maxChars = DEFAULT_MAX_TRANSCRIPT_CHARS
) {
  let arr = [];
  if (Array.isArray(transcriptInput)) {
    arr = transcriptInput;
  } else if (typeof transcriptInput === 'string' && transcriptInput.trim()) {
    arr = parseTranscriptArraySafe(transcriptInput);
  }

  const normalized = arr
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      role: String(item.role || 'penitent').slice(0, MAX_ROLE_LEN),
      text: String(item.text || '').slice(0, MAX_TURN_TEXT_LEN),
      ts: Number(item.ts) || 0
    }));

  let serialized = JSON.stringify(normalized);
  while (serialized.length > maxChars && normalized.length > 0) {
    if (normalized.length > 2) {
      normalized.splice(1, 1);
    } else {
      normalized.shift();
    }
    serialized = JSON.stringify(normalized);
  }
  return serialized.length <= maxChars ? serialized : '[]';
}

/**
 * Builds the ordered parameter array for `createOrUpdateConfessionRecord`.
 *
 * @param {object} opts - Confession record fields
 * @param {string} cleanKey - Trimmed session identifier
 * @param {string} safeTranscriptJson - Bounded JSON transcript string
 * @returns {unknown[]} Ordered SQL bind parameters
 */
function buildConfessionUpsertParams(opts, cleanKey, safeTranscriptJson) {
  return [
    cleanKey,
    String(opts.playerId || '').slice(0, MAX_ID_FIELD_LEN),
    String(opts.nickname || 'Giáo dân').slice(0, MAX_ID_FIELD_LEN),
    opts.gender === 'female' ? 'female' : 'male',
    String(opts.confessionText || '').slice(0, MAX_CONFESSION_TEXT_LEN),
    String(opts.priestAdvice || '').slice(0, MAX_PRIEST_ADVICE_LEN),
    String(opts.penancePrayer || '').slice(0, MAX_PENANCE_PRAYER_LEN),
    opts.penanceCompleted ? 1 : 0,
    String(opts.status || 'active').slice(0, MAX_STATUS_LEN),
    safeTranscriptJson,
    String(opts.ipHash || '').slice(0, MAX_ID_FIELD_LEN),
    Number(opts.createdAt) || Date.now(),
    Number(opts.updatedAt) || Date.now()
  ];
}

/**
 * Creates or updates a confessional booth session record by `sessionKey`.
 *
 * @param {object} [options={}] - Confession session payload
 * @returns {Promise<object|null>} Upserted confession record or null
 */
async function createOrUpdateConfessionRecord(options = {}) {
  const cleanKey = String(options.sessionKey || '').trim().slice(0, MAX_ID_FIELD_LEN);
  if (!cleanKey) return null;

  const safeTranscript = serializeBoundedTranscriptJson(
    options.transcriptJson !== undefined ? options.transcriptJson : '[]',
    DEFAULT_MAX_TRANSCRIPT_CHARS
  );
  const params = buildConfessionUpsertParams(options, cleanKey, safeTranscript);

  const res = await pool.query(
    `INSERT INTO web_confessions (
       session_key, player_id, nickname, gender, confession_text, priest_advice,
       penance_prayer, penance_completed, status, transcript_json, ip_hash, created_at, updated_at
     )
     VALUES (${buildParamPlaceholders(CONFESSION_INSERT_COLS)})
     ON CONFLICT (session_key) DO UPDATE SET
       nickname = EXCLUDED.nickname,
       confession_text = EXCLUDED.confession_text,
       priest_advice = EXCLUDED.priest_advice,
       penance_prayer = EXCLUDED.penance_prayer,
       penance_completed = EXCLUDED.penance_completed,
       status = EXCLUDED.status,
       transcript_json = EXCLUDED.transcript_json,
       updated_at = EXCLUDED.updated_at
     RETURNING id, session_key, player_id, nickname, gender, confession_text, priest_advice,
               penance_prayer, penance_completed, status, transcript_json, created_at, updated_at`,
    params
  );

  return mapConfessionRow(res.rows[0]);
}

/**
 * Builds the parameterized WHERE clause and bind values for `queryAdminConfessions`.
 *
 * @param {string} status - Status filter (`all`, `active`, `absolved`, `left`)
 * @param {string} q - Search query
 * @returns {{ whereSql: string, params: unknown[] }} Filter clause and parameters
 */
function buildConfessionsAdminFilter(status, q) {
  const cleanQ = String(q || '').trim();
  const cleanStatus = ['active', 'absolved', 'left'].includes(status) ? status : 'all';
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
      `(nickname ILIKE $${pIdx} OR player_id ILIKE $${pIdx} OR confession_text ILIKE $${pIdx} OR penance_prayer ILIKE $${pIdx})`
    );
  }
  return {
    whereSql: whereParts.length ? `WHERE ${whereParts.join(' AND ')}` : '',
    params
  };
}

/**
 * Queries paginated confessional booth records for the Admin dashboard.
 *
 * @param {object} [options={}] - Query options (`{ status, q, limit, offset }`)
 * @returns {Promise<object>} Paginated confessions and summary counts
 */
async function queryAdminConfessions({
  status = 'all',
  q = '',
  limit = DEFAULT_ADMIN_CONFESSIONS_LIMIT,
  offset = 0
} = {}) {
  const lim = Math.min(
    MAX_ADMIN_CONFESSIONS_LIMIT,
    Math.max(1, Number(limit) || DEFAULT_ADMIN_CONFESSIONS_LIMIT)
  );
  const off = Math.max(0, Number(offset) || 0);
  const { whereSql, params } = buildConfessionsAdminFilter(status, q);
  const limIdx = params.length + 1;
  const offIdx = params.length + 2;

  const selectSql = composeSqlQuery(
    'SELECT id, session_key, player_id, nickname, gender, confession_text, priest_advice,',
    'penance_prayer, penance_completed, status, transcript_json, created_at, updated_at',
    'FROM web_confessions',
    whereSql,
    'ORDER BY id DESC',
    `LIMIT $${limIdx} OFFSET $${offIdx}`
  );
  const countSql = composeSqlQuery('SELECT COUNT(*) AS total FROM web_confessions', whereSql);

  const [rowsRes, countRes, statsRes] = await Promise.all([
    pool.query(selectSql, [...params, lim, off]),
    pool.query(countSql, params),
    pool.query(
      `SELECT
         COUNT(*) AS total_all,
         COALESCE(SUM(CASE WHEN penance_completed = 1 THEN 1 ELSE 0 END), 0) AS absolved_count
       FROM web_confessions`
    )
  ]);

  const st = statsRes.rows[0] || {};
  return {
    rows: rowsRes.rows.map(mapConfessionRow),
    total: Number(countRes.rows[0] && countRes.rows[0].total) || 0,
    totalAll: Number(st.total_all) || 0,
    absolvedCount: Number(st.absolved_count) || 0
  };
}

/**
 * Deletes a single confessional record by ID.
 *
 * @param {number|string} id - Confession ID
 * @returns {Promise<{ id: number, sessionKey: string, playerId: string } | null>} Deleted record summary
 */
async function deleteWebConfession(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `DELETE FROM web_confessions WHERE id = $1 RETURNING id, session_key, player_id`,
    [numId]
  );
  if (!res.rowCount) return null;
  const row = res.rows[0] || {};
  return {
    id: Number(row.id) || numId,
    sessionKey: row.session_key || '',
    playerId: row.player_id || ''
  };
}

/**
 * Deletes all confessional records from `web_confessions`.
 *
 * @returns {Promise<number>} Number of deleted records
 */
async function clearWebConfessions() {
  const res = await pool.query(`DELETE FROM web_confessions`);
  return Number(res.rowCount) || 0;
}

/**
 * Formats a confession status string into its Vietnamese CSV label.
 *
 * @param {string} status - Confession status
 * @returns {string} Vietnamese status label
 */
function formatConfessionStatusLabel(status) {
  if (status === 'absolved') return 'Đã xá giải';
  if (status === 'active') return 'Đang xưng tội';
  return 'Đã rời bục';
}

/**
 * Exports up to 10,000 confessional records as a UTF-8 BOM CSV document for Admins.
 *
 * @returns {Promise<string>} CSV document
 */
async function exportWebConfessionsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, updated_at, nickname, gender, player_id, confession_text,
            penance_prayer, penance_completed, status, priest_advice
     FROM web_confessions
     ORDER BY id DESC
     LIMIT $1`,
    [CSV_EXPORT_MAX_ROWS]
  );

  const header =
    'ID,ThoiGianVao,CapNhatCuoi,NguoiXungToi_AdminOnly,GioiTinh,PlayerID,LoiXungToi,KinhSamHoiGiao,DaDocKinh,TrangThai,LoiKhuyenCuaCha';
  const lines = res.rows.map((r) =>
    [
      r.id,
      formatViDateTime(r.created_at),
      formatViDateTime(r.updated_at),
      r.nickname,
      r.gender === 'female' ? 'Nữ' : 'Nam',
      r.player_id,
      r.confession_text,
      r.penance_prayer,
      Number(r.penance_completed) ? 'Đã đọc kinh' : 'Chưa đọc',
      formatConfessionStatusLabel(r.status),
      r.priest_advice
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  mapConfessionRow,
  serializeBoundedTranscriptJson,
  createOrUpdateConfessionRecord,
  queryAdminConfessions,
  deleteWebConfession,
  clearWebConfessions,
  exportWebConfessionsAsCsv
};
