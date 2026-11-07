/**
 * Cathedral web chat and candle message repository (`web_chat_messages`).
 * Combines PostgreSQL persistence with two-tier (in-memory + Redis) read caching
 * and manual retention pruning.
 *
 * @module src/infra/db/chat-repo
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
  buildParamPlaceholders
} = require('./db-config');
const { pool } = require('./pool');

/** Maximum chat rows retained before background pruning */
const MAX_CHAT_RETENTION_ROWS = 50000;

/** Background pruning interval in milliseconds (30 minutes) */
const PRUNE_INTERVAL_MS = 30 * 60 * 1000;

/** Default and maximum limits for recent chat queries */
const DEFAULT_RECENT_LIMIT = 40;
const MAX_RECENT_LIMIT = 120;
const MAX_ACTIVE_CACHE_KEYS = 32;

/** Field length bounds for chat records */
const MAX_PLAYER_ID_LEN = 64;
const MAX_NICKNAME_LEN = 32;
const MAX_CHAT_MESSAGE_LEN = 280;
const MAX_MSG_TYPE_LEN = 24;

/** Cache TTLs in milliseconds and seconds */
const MEM_RECENT_TTL_MS = 500;
const MEM_TOTAL_COUNT_TTL_MS = 15000;
const REDIS_RECENT_TTL_SEC = 180;
const REDIS_TOTAL_COUNT_TTL_SEC = 60;

/** Admin history pagination and CSV export bounds */
const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 200;
const CSV_EXPORT_MAX_ROWS = 10000;

/** Tracked Redis cache keys for chat invalidation */
const activeChatCacheKeys = new Set([
  'chats:recent:40',
  'chats:recent:45',
  'chats:total_count'
]);

/** Short-lived in-memory recent chat cache keyed by limit */
const memRecentChatsByLimit = new Map();

/** Short-lived in-memory total chat count state */
const countState = {
  total: null,
  exp: 0
};

/**
 * Invalidates both in-memory and Redis recent chat caches.
 *
 * @returns {Promise<void>}
 */
async function invalidateChatsCache() {
  memRecentChatsByLimit.clear();
  await cacheDel(...activeChatCacheKeys);
}

/**
 * Resets the cached total chat counter and invalidates all chat caches.
 *
 * @returns {Promise<void>}
 */
async function resetChatCountAndInvalidateCache() {
  countState.total = null;
  await invalidateChatsCache();
}

/**
 * Prunes oldest `web_chat_messages` rows beyond `MAX_CHAT_RETENTION_ROWS`.
 *
 * @returns {Promise<void>}
 */
async function pruneOldWebChatMessages() {
  try {
    const res = await pool.query(
      `DELETE FROM web_chat_messages
       WHERE id < (
         SELECT id FROM web_chat_messages ORDER BY id DESC OFFSET $1 LIMIT 1
       )`,
      [MAX_CHAT_RETENTION_ROWS]
    );
    if (res.rowCount > 0) {
      await resetChatCountAndInvalidateCache();
    }
  } catch (_err) {
    // Ignore background prune errors when DB is temporarily offline
  }
}

// Auto-prune disabled — call pruneOldWebChatMessages() manually if needed.
// setInterval(() => {
//   pruneOldWebChatMessages().catch(() => {});
// }, PRUNE_INTERVAL_MS).unref();

/**
 * Persists a real user's Cathedral chat or candle message and invalidates caches.
 * AI bot and NPC messages (`bot_*`, `npc_*`) are ignored.
 *
 * @param {object} [options={}] - Chat message fields
 * @returns {Promise<object|null>} Saved chat object or null if skipped
 */
async function saveWebChatMessage({
  playerId = '',
  nickname = 'Giáo dân',
  gender = 'male',
  outfitId = 0,
  message = '',
  msgType = 'chat',
  createdAt = Date.now()
} = {}) {
  const cleanMsg = String(message || '').trim();
  const pId = String(playerId || '').slice(0, MAX_PLAYER_ID_LEN);
  if (!cleanMsg || /^(bot_|npc_)/i.test(pId)) {
    return null;
  }

  const nick = String(nickname || 'Giáo dân').slice(0, MAX_NICKNAME_LEN);
  const gen = gender === 'female' ? 'female' : 'male';
  const outId = Number(outfitId) || 0;
  const msg = cleanMsg.slice(0, MAX_CHAT_MESSAGE_LEN);
  const mType = String(msgType || 'chat').slice(0, MAX_MSG_TYPE_LEN);
  const ts = Number(createdAt) || Date.now();

  const res = await pool.query(
    `INSERT INTO web_chat_messages (player_id, nickname, gender, outfit_id, message, msg_type, created_at)
     VALUES (${buildParamPlaceholders(7)})
     RETURNING id`,
    [pId, nick, gen, outId, msg, mType, ts]
  );

  if (countState.total !== null && Date.now() < countState.exp) {
    countState.total += 1;
  } else {
    countState.total = null;
  }
  await invalidateChatsCache();

  return {
    id: Number(res.rows[0].id),
    playerId: pId,
    nickname: nick,
    gender: gen,
    outfitId: outId,
    message: msg,
    msgType: mType,
    createdAt: ts
  };
}

/**
 * Maps a raw `web_chat_messages` row to camelCase public chat format.
 *
 * @param {object} r - Database row
 * @returns {object} Public chat item
 */
function mapRecentChatItem(r) {
  return {
    id: Number(r.id),
    playerId: r.player_id,
    nickname: r.nickname,
    gender: r.gender,
    outfitId: Number(r.outfit_id) || 0,
    message: r.message,
    msgType: r.msg_type,
    createdAt: Number(r.created_at)
  };
}

/**
 * Retrieves the most recent real-user Cathedral chat messages in chronological order.
 *
 * @param {number} [limit=DEFAULT_RECENT_LIMIT] - Number of messages to fetch
 * @returns {Promise<object[]>} Chronological array of chat items
 */
async function getRecentWebChats(limit = DEFAULT_RECENT_LIMIT) {
  const lim = Math.min(MAX_RECENT_LIMIT, Math.max(1, Number(limit) || DEFAULT_RECENT_LIMIT));
  const now = Date.now();
  const memEntry = memRecentChatsByLimit.get(lim);
  if (memEntry && now < memEntry.exp) {
    return memEntry.items;
  }

  const cacheKey = `chats:recent:${lim}`;
  if (activeChatCacheKeys.size < MAX_ACTIVE_CACHE_KEYS) {
    activeChatCacheKeys.add(cacheKey);
  }
  const cached = await cacheGetJson(cacheKey);
  if (Array.isArray(cached)) {
    memRecentChatsByLimit.set(lim, { items: cached, exp: now + MEM_RECENT_TTL_MS });
    return cached;
  }

  const res = await pool.query(
    `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
     ORDER BY id DESC
     LIMIT $1`,
    [lim]
  );

  const items = res.rows.slice().reverse().map(mapRecentChatItem);
  memRecentChatsByLimit.set(lim, { items, exp: Date.now() + MEM_RECENT_TTL_MS });
  await cacheSetJson(cacheKey, items, REDIS_RECENT_TTL_SEC);
  return items;
}

/**
 * Returns the cached or freshly queried total count of non-bot chat messages.
 *
 * @returns {Promise<number>} Total message count
 */
async function getUnfilteredChatTotalCount() {
  const now = Date.now();
  if (countState.total !== null && now < countState.exp) {
    return countState.total;
  }
  const cached = await cacheGetJson('chats:total_count');
  if (typeof cached === 'number' && Number.isFinite(cached)) {
    countState.total = cached;
    countState.exp = now + MEM_TOTAL_COUNT_TTL_MS;
    return cached;
  }
  const countRes = await pool.query(
    `SELECT COUNT(*) AS total
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'`
  );
  const total = Number(countRes.rows[0] && countRes.rows[0].total) || 0;
  countState.total = total;
  countState.exp = Date.now() + MEM_TOTAL_COUNT_TTL_MS;
  await cacheSetJson('chats:total_count', total, REDIS_TOTAL_COUNT_TTL_SEC);
  return total;
}

/**
 * Maps a raw `web_chat_messages` row to snake_case admin history format.
 *
 * @param {object} r - Database row
 * @returns {object} Admin chat history row
 */
function mapAdminChatHistoryRow(r) {
  return {
    id: Number(r.id),
    player_id: r.player_id,
    nickname: r.nickname,
    gender: r.gender,
    outfit_id: Number(r.outfit_id) || 0,
    message: r.message,
    msg_type: r.msg_type,
    created_at: Number(r.created_at)
  };
}

/**
 * Queries paginated chat history for the Admin dashboard with optional search,
 * message type, and date range filters.
 *
 * @param {object} [options={}] - Query parameters (`{ q, limit, offset, msgType, since }`)
 * @returns {Promise<{ rows: object[], total: number }>} Paginated chat rows and total count
 */
async function queryWebChatHistory({
  q = '', limit = DEFAULT_HISTORY_LIMIT, offset = 0,
  msgType = '', since = 0
} = {}) {
  const lim = Math.min(MAX_HISTORY_LIMIT, Math.max(1, Number(limit) || DEFAULT_HISTORY_LIMIT));
  const off = Math.max(0, Number(offset) || 0);
  const query = String(q || '').trim();
  const sinceMs = Number(since) || 0;
  const filterChat = msgType === 'chat';

  const baseClauses = [`player_id NOT LIKE 'bot_%'`, `player_id NOT LIKE 'npc_%'`];
  const params = [];

  if (query) {
    params.push(`%${query}%`);
    baseClauses.push(`(nickname ILIKE $${params.length} OR message ILIKE $${params.length})`);
  }
  if (filterChat) {
    baseClauses.push(`msg_type = 'chat'`);
  }
  if (sinceMs > 0) {
    params.push(sinceMs);
    baseClauses.push(`created_at >= $${params.length}`);
  }

  const whereStr = baseClauses.join(' AND ');
  const hasExtraFilters = query || filterChat || sinceMs > 0;

  const dataParams = [...params, lim, off];
  const limIdx = dataParams.length - 1;
  const offIdx = dataParams.length;
  const dataSQL =
    `SELECT id, player_id, nickname, gender, outfit_id, message, msg_type, created_at
     FROM web_chat_messages WHERE ${whereStr}
     ORDER BY id DESC LIMIT $${limIdx} OFFSET $${offIdx}`;

  if (hasExtraFilters) {
    const countSQL = `SELECT COUNT(*) AS total FROM web_chat_messages WHERE ${whereStr}`;
    const [rRes, cRes] = await Promise.all([
      pool.query(dataSQL, dataParams),
      pool.query(countSQL, params)
    ]);
    return {
      rows: rRes.rows.map(mapAdminChatHistoryRow),
      total: Number(cRes.rows[0] && cRes.rows[0].total) || 0
    };
  }

  const [rRes, cachedTotal] = await Promise.all([
    pool.query(dataSQL, dataParams),
    getUnfilteredChatTotalCount()
  ]);
  return {
    rows: rRes.rows.map(mapAdminChatHistoryRow),
    total: cachedTotal
  };
}

/**
 * Deletes a single chat message by ID and invalidates chat caches.
 *
 * @param {number|string} id - Message ID
 * @returns {Promise<{ id: number, playerId: string, message: string } | null>} Deleted summary or null
 */
async function deleteWebChatMessage(id) {
  const numId = Number(id);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  const res = await pool.query(
    `DELETE FROM web_chat_messages WHERE id = $1 RETURNING id, player_id, message`,
    [numId]
  );
  if (!res.rowCount) return null;

  if (countState.total !== null && countState.total > 0) {
    countState.total -= 1;
  }
  await invalidateChatsCache();
  const row = res.rows[0] || {};
  return {
    id: Number(row.id) || numId,
    playerId: row.player_id || '',
    message: row.message || ''
  };
}

/**
 * Deletes all rows from `web_chat_messages` and clears chat caches.
 *
 * @returns {Promise<number>} Number of deleted rows
 */
async function clearWebChatHistory() {
  const res = await pool.query(`DELETE FROM web_chat_messages`);
  countState.total = 0;
  countState.exp = Date.now() + MEM_TOTAL_COUNT_TTL_MS;
  await invalidateChatsCache();
  return Number(res.rowCount) || 0;
}

/**
 * Exports up to 10,000 real-user chat messages as a UTF-8 BOM CSV string.
 *
 * @returns {Promise<string>} CSV document
 */
async function exportWebChatsAsCsv() {
  const res = await pool.query(
    `SELECT id, created_at, nickname, gender, msg_type, message
     FROM web_chat_messages
     WHERE player_id NOT LIKE 'bot_%' AND player_id NOT LIKE 'npc_%'
     ORDER BY id DESC
     LIMIT $1`,
    [CSV_EXPORT_MAX_ROWS]
  );

  const header = 'ID,ThoiGian,TenHienThi,GioiTinh,Loai,NoiDung';
  const lines = res.rows.map((r) => {
    const iso = formatViDateTime(r.created_at);
    const genderLabel = r.gender === 'female' ? 'Nữ' : 'Nam';
    return [r.id, iso, r.nickname, genderLabel, r.msg_type, r.message]
      .map(escapeCsvCell)
      .join(',');
  });

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  pruneOldWebChatMessages,
  invalidateChatsCache,
  resetChatCountAndInvalidateCache,
  saveWebChatMessage,
  getRecentWebChats,
  getUnfilteredChatTotalCount,
  queryWebChatHistory,
  deleteWebChatMessage,
  clearWebChatHistory,
  exportWebChatsAsCsv
};
