/**
 * Socket.IO social & spiritual interaction handlers:
 * - Real-time cathedral chat (`player:chat`)
 * - Sanctuary votive candle lighting (`player:lightCandle`)
 * - Honor board donation submission (`player:submitDonation`)
 * - 100% Anonymous Confessional Booth (`confessional:*`)
 *
 * @module src/realtime/socket-social-handlers
 */
'use strict';

const crypto = require('crypto');
const {
  saveWebChatMessage,
  saveAppStateJson,
  createWebDonation,
  countPendingDonations,
  countClientPendingDonations,
  parseAccountUserIdFromPlayerId,
  incrementUserActivityCounters
} = require('../infra/db');
const { tryAcquireCooldown } = require('../infra/redis');
const {
  TOTAL_CANDLES,
  DEFAULT_SETTINGS,
  BOUNDED_MAP_MAX_ENTRIES,
  DONATION_COOLDOWN_MAP_MAX,
  CHAT_COOKIE_IP_MAX_COOLDOWN_MS,
  CHAT_MAX_MSG_LEN,
  CANDLE_ACTOR_COOLDOWN_MS,
  CANDLE_COOKIE_IP_COOLDOWN_MS,
  CANDLE_HOLD_DURATION_MS,
  CANDLE_PRAYER_MAX_LEN,
  DONATION_DEFAULT_MAX_MSG_LEN,
  DONATION_CLIENT_MAX_PENDING,
  DONATION_ACTOR_COOLDOWN_MS,
  DONATION_IP_COOLDOWN_MS
} = require('../config/server-constants');
const {
  validateAndCleanDonationInput,
  formatVndText
} = require('../http/validators');
const { emitDonationsUpdated } = require('../http/routes/donations-routes');
const {
  state,
  getRoomContext,
  pushRecentEvent,
  invalidatePublicRoomSnapshot,
  broadcastOnlineStats,
  getRosaryLeaderboard
} = require('./room-state');

/** Random bytes length for fallback ephemeral player IDs */
const EPHEMERAL_FALLBACK_BYTES = 10;

const donationIpCooldownMap = new Map();
const donationActorCooldownMap = new Map();
const donationInFlightLocks = new Set();
const chatCooldownByActor = new Map();
const candleCooldownByActor = new Map();
const wishCooldownByActor = new Map();
const wishAmenDedupMap = new Map();
const wordDrawDedupMap = new Map();

const WISH_STAR_COOLDOWN_MS = 5500;
const WISH_STAR_MAX_LEN = 140;
const MAX_GROTTO_WISH_STARS = 60;
const VALID_WISH_ORNAMENTS = new Set([
  'star_gold',
  'dove_peace',
  'heart_love',
  'bell_grace',
  'rose_marian'
]);

/**
 * Inserts a timestamp into a bounded LRU-like cooldown Map, evicting the oldest entry if full.
 *
 * @param {Map<string, number>} map - Target cooldown map
 * @param {string} key - Actor or IP key
 * @param {number} ts - Current epoch timestamp
 * @param {number} [maxEntries=BOUNDED_MAP_MAX_ENTRIES] - Capacity limit
 */
function setBoundedCooldown(map, key, ts, maxEntries = BOUNDED_MAP_MAX_ENTRIES) {
  map.delete(key);
  map.set(key, ts);
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

/**
 * Invokes an optional Socket.IO acknowledgement callback with a response object.
 */
function replyAck(ack, response) {
  if (typeof ack === 'function') ack(response);
}

/**
 * Resolves the authenticated real player bound to the socket.
 */
function getBoundRealPlayer(socket, missingError) {
  const pid = socket.data.boundPlayerId;
  if (!pid) return { player: null, error: missingError };
  const player = state.players.get(pid);
  if (!player || player.isBot) return { player: null, error: 'Phiên kết nối không hợp lệ' };
  return { player, error: null };
}

/**
 * Checks whether a chat attempt violates per-socket, per-player, or per-IP cooldowns.
 */
function isChatRateLimited(player, socketState, now) {
  const cooldown = state.settings.chatCooldownMs || DEFAULT_SETTINGS.chatCooldownMs;
  const pidChatKey = `pid:${player.playerId}`;
  const ipChatKey = `ip:${socketState.socketIpHash}`;
  const ipCooldown = player.isEphemeralNoCookie
    ? cooldown
    : Math.min(cooldown, CHAT_COOKIE_IP_MAX_COOLDOWN_MS);

  const hitCooldown =
    now - socketState.lastChatAt < cooldown ||
    now - (chatCooldownByActor.get(pidChatKey) || 0) < cooldown ||
    now - (chatCooldownByActor.get(ipChatKey) || 0) < ipCooldown;
  if (!hitCooldown) {
    socketState.lastChatAt = now;
    setBoundedCooldown(chatCooldownByActor, pidChatKey, now);
    setBoundedCooldown(chatCooldownByActor, ipChatKey, now);
  }
  return hitCooldown;
}

/**
 * Handles `player:chat` to validate, persist, and broadcast a cathedral chat message.
 */
async function handlePlayerChat(socket, socketState, payload = {}, ack) {
  try {
    const { player, error } = getBoundRealPlayer(socket, 'Bạn cần bước vào nhà thờ trước khi chat');
    if (!player) return replyAck(ack, { ok: false, error });

    const now = Date.now();
    if (isChatRateLimited(player, socketState, now)) {
      return replyAck(ack, {
        ok: false,
        error: 'Bạn đang gửi tin nhắn hơi nhanh, xin chờ một chút nhé'
      });
    }

    const cleanMsg = String(payload.message || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, CHAT_MAX_MSG_LEN);
    if (!cleanMsg) return replyAck(ack, { ok: false, error: 'Nội dung tin nhắn trống' });

    player.messagesCount = (player.messagesCount || 0) + 1;
    const accUserId = parseAccountUserIdFromPlayerId(player.playerId);
    if (accUserId) incrementUserActivityCounters(accUserId, { messages: 1 }).catch(() => {});
    const saved = await saveWebChatMessage({
      playerId: player.playerId,
      nickname: player.nickname,
      gender: player.gender,
      outfitId: player.outfitId,
      message: cleanMsg,
      msgType: 'chat',
      createdAt: now
    });
    if (saved && typeof saved === 'object') {
      saved.level = Math.max(1, Number(player.level) || 1);
    }

    invalidatePublicRoomSnapshot();
    const { io, aiDirector } = getRoomContext();
    if (io) io.emit('church:chatMessage', saved);
    pushRecentEvent('chat', `💬 ${player.nickname}: "${cleanMsg}"`);
    broadcastOnlineStats({ adminOnly: true });
    if (aiDirector) aiDirector.onRealPlayerChat(player, cleanMsg);

    replyAck(ack, { ok: true, chat: saved });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi gửi tin nhắn' });
  }
}

/**
 * Checks whether a candle-lighting attempt violates per-socket, per-player, or per-IP cooldowns.
 */
function isCandleRateLimited(player, socketState, now) {
  const pidCandleKey = `pid:${player.playerId}`;
  const ipCandleKey = `ip:${socketState.socketIpHash}`;
  const ipCooldown = player.isEphemeralNoCookie
    ? CANDLE_ACTOR_COOLDOWN_MS
    : CANDLE_COOKIE_IP_COOLDOWN_MS;

  const hitCooldown =
    now - socketState.lastCandleAt < CANDLE_ACTOR_COOLDOWN_MS ||
    now - (candleCooldownByActor.get(pidCandleKey) || 0) < CANDLE_ACTOR_COOLDOWN_MS ||
    now - (candleCooldownByActor.get(ipCandleKey) || 0) < ipCooldown;
  if (!hitCooldown) {
    socketState.lastCandleAt = now;
    setBoundedCooldown(candleCooldownByActor, pidCandleKey, now);
    setBoundedCooldown(candleCooldownByActor, ipCandleKey, now);
  }
  return hitCooldown;
}

/**
 * Updates in-memory votive candle slots and player candle counters.
 */
function recordLitCandleState(player, now) {
  const candleIndex = state.nextCandleCursor % TOTAL_CANDLES;
  state.nextCandleCursor = (state.nextCandleCursor + 1) % TOTAL_CANDLES;
  state.totalCandlesLit++;
  player.candlesLitCount = (player.candlesLitCount || 0) + 1;
  const accUserId = parseAccountUserIdFromPlayerId(player.playerId);
  if (accUserId) incrementUserActivityCounters(accUserId, { candles: 1 }).catch(() => {});
  player.holdingCandle = true;
  setTimeout(() => {
    const cur = state.players.get(player.playerId);
    if (cur) cur.holdingCandle = false;
  }, CANDLE_HOLD_DURATION_MS).unref();

  const candleObj = {
    index: candleIndex,
    litBy: player.nickname,
    playerId: player.playerId,
    litAt: now
  };
  state.candles[candleIndex] = candleObj;
  return { candleIndex, candleObj };
}

/**
 * Handles `player:lightCandle` to light a sanctuary votive candle and broadcast prayer intention.
 */
async function handlePlayerLightCandle(socket, socketState, payload = {}, ack) {
  try {
    if (!socket.data.boundPlayerId) {
      return replyAck(ack, { ok: false, error: 'Vui lòng vào nhà thờ trước' });
    }
    const player = state.players.get(socket.data.boundPlayerId);
    if (!player || player.isBot) return;

    const now = Date.now();
    if (isCandleRateLimited(player, socketState, now)) {
      return replyAck(ack, { ok: false, error: 'Xin chờ giây lát trước khi thắp thêm nến' });
    }

    const { candleIndex, candleObj } = recordLitCandleState(player, now);
    const optionalNote = String(payload.prayer || '').trim().slice(0, CANDLE_PRAYER_MAX_LEN);
    const chatNote = optionalNote
      ? `🕯️ Đã thắp nến cầu nguyện: "${optionalNote}"`
      : '🕯️ Đã thắp một ngọn nến cầu nguyện bình an';

    const savedChat = await saveWebChatMessage({
      playerId: player.playerId,
      nickname: player.nickname,
      gender: player.gender,
      outfitId: player.outfitId,
      message: chatNote,
      msgType: 'candle',
      createdAt: now
    });

    invalidatePublicRoomSnapshot();
    const { io, aiDirector } = getRoomContext();
    if (io) {
      io.emit('church:candleLit', {
        candle: candleObj,
        playerId: player.playerId,
        nickname: player.nickname,
        gender: player.gender,
        totalCandlesLit: state.totalCandlesLit,
        chat: savedChat
      });
    }
    pushRecentEvent('candle', `🕯️ ${player.nickname} vừa thắp nến cầu nguyện (ô #${candleIndex + 1})`);
    broadcastOnlineStats({ adminOnly: true });
    if (aiDirector) aiDirector.onRealPlayerCandle(player);

    replyAck(ack, { ok: true, candle: candleObj });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi thắp nến' });
  }
}

/**
 * Checks whether a client's donation submission is within memory/Redis cooldowns and pending limits.
 */
async function validateDonationSubmissionEligibility({ pid, pidLockKey, socketState, now }) {
  const prevPidAt = donationActorCooldownMap.get(pidLockKey) || 0;
  const prevIpAt = donationIpCooldownMap.get(socketState.socketIpHash) || 0;
  if (
    now - socketState.lastDonationAt < DONATION_ACTOR_COOLDOWN_MS ||
    now - prevPidAt < DONATION_ACTOR_COOLDOWN_MS ||
    now - prevIpAt < DONATION_IP_COOLDOWN_MS
  ) {
    return {
      ok: false,
      error: 'Bạn vừa gửi xác nhận công ích, vui lòng đợi khoảng 20 giây trước khi gửi tiếp nhé.'
    };
  }
  if (!state.settings.donationAutoApprove) {
    const pendingByClient = await countClientPendingDonations({
      playerId: pid,
      ipHash: socketState.socketIpHash
    });
    if (pendingByClient >= DONATION_CLIENT_MAX_PENDING) {
      return {
        ok: false,
        error: 'Bạn đang có các khoản công ích chờ Admin duyệt, xin vui lòng đợi giây lát.'
      };
    }
  }
  const redisCooldown = await tryAcquireCooldown(
    `cooldown:donation:${socketState.socketIpHash}`,
    DONATION_IP_COOLDOWN_MS
  );
  if (redisCooldown && !redisCooldown.allowed) {
    return {
      ok: false,
      error: 'Bạn vừa gửi xác nhận công ích, vui lòng đợi khoảng 20 giây trước khi gửi tiếp nhé.'
    };
  }
  return { ok: true };
}

/**
 * Persists a validated donation submission and notifies Admins or public viewers.
 */
async function persistAndNotifyDonation({ pid, check, socketIpHash, now }) {
  const autoApprove = Boolean(state.settings.donationAutoApprove);
  const created = await createWebDonation({
    playerId: pid,
    donorName: check.donorName,
    amount: check.amount,
    message: check.message,
    transferCode: check.transferCode,
    status: autoApprove ? 'approved' : 'pending',
    ipHash: socketIpHash,
    createdAt: now
  });

  if (autoApprove) {
    await emitDonationsUpdated({ newlyApproved: created });
  } else {
    const pendingCount = await countPendingDonations();
    const { io } = getRoomContext();
    if (io) {
      io.to('admins').emit('admin:donationPending', { donation: created, pendingCount });
    }
    const msgSuffix = created.message ? `: "${created.message}"` : '';
    pushRecentEvent(
      'donation',
      `⏳ [Chờ duyệt Công Ích] ${created.donorName} (${formatVndText(created.amount)})${msgSuffix}`
    );
  }
  return { autoApprove, created };
}

/**
 * Handles `player:submitDonation` to validate and record a parishioner's Honor Board donation.
 */
async function handlePlayerSubmitDonation(socket, socketState, payload = {}, ack) {
  const fallbackId = `ephem_${crypto.randomBytes(EPHEMERAL_FALLBACK_BYTES).toString('hex')}`;
  const pid = socket.data.boundPlayerId || socket.data.canonicalPlayerId || fallbackId;
  const ipLockKey = `ip:${socketState.socketIpHash}`;
  const pidLockKey = `pid:${pid}`;

  if (donationInFlightLocks.has(ipLockKey) || donationInFlightLocks.has(pidLockKey)) {
    const busyMsg = 'Yêu cầu xác nhận công ích trước đó đang được xử lý, vui lòng đợi giây lát.';
    return replyAck(ack, { ok: false, error: busyMsg });
  }

  donationInFlightLocks.add(ipLockKey);
  donationInFlightLocks.add(pidLockKey);
  try {
    if (state.settings.donationEnabled === false) {
      return replyAck(ack, { ok: false, error: 'Bảng Công Ích hiện đang tạm đóng.' });
    }
    const maxMsgLen = state.settings.donationMaxMsgLen || DONATION_DEFAULT_MAX_MSG_LEN;
    const check = validateAndCleanDonationInput(payload, maxMsgLen);
    if (!check.ok) return replyAck(ack, { ok: false, error: check.error });

    const now = Date.now();
    const eligibility = await validateDonationSubmissionEligibility({ pid, pidLockKey, socketState, now });
    if (!eligibility.ok) return replyAck(ack, { ok: false, error: eligibility.error });

    socketState.lastDonationAt = now;
    setBoundedCooldown(donationActorCooldownMap, pidLockKey, now, DONATION_COOLDOWN_MAP_MAX);
    setBoundedCooldown(donationIpCooldownMap, socketState.socketIpHash, now, DONATION_COOLDOWN_MAP_MAX);

    const { autoApprove, created } = await persistAndNotifyDonation({
      pid,
      check,
      socketIpHash: socketState.socketIpHash,
      now
    });
    replyAck(ack, { ok: true, autoApproved: autoApprove, donation: created });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi ghi nhận công ích' });
  } finally {
    donationInFlightLocks.delete(ipLockKey);
    donationInFlightLocks.delete(pidLockKey);
  }
}

/**
 * Executes an async Confessional Booth action for a bound player and replies via `ack`.
 */
async function invokeConfessionalAction(socket, payloadOrAck, maybeAck, fallbackError, actionFn) {
  const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
  try {
    const pid = socket.data.boundPlayerId;
    const { confessionalManager } = getRoomContext();
    if (!confessionalManager) {
      if (typeof ack === 'function') ack({ ok: false, error: fallbackError });
      return;
    }
    const result = await actionFn(confessionalManager, pid);
    if (typeof ack === 'function') ack(result);
  } catch (err) {
    if (typeof ack === 'function') {
      ack({ ok: false, error: err.message || fallbackError });
    }
  }
}

/**
 * Handles `player:hangWishStar` to hang a prayer ornament on the Grotto Wish Trees
 * and broadcast the wish in real time to all connected parishioners.
 */
async function handlePlayerHangWishStar(socket, socketState, payload = {}, ack) {
  try {
    const { player, error } = getBoundRealPlayer(
      socket,
      'Vui lòng bước vào nhà thờ trước khi treo Thẻ Nguyện Ước'
    );
    if (!player) return replyAck(ack, { ok: false, error });

    const now = Date.now();
    const pidKey = `pid:${player.playerId}`;
    const ipKey = `ip:${socketState.socketIpHash}`;
    if (
      now - (wishCooldownByActor.get(pidKey) || 0) < WISH_STAR_COOLDOWN_MS ||
      now - (wishCooldownByActor.get(ipKey) || 0) < WISH_STAR_COOLDOWN_MS
    ) {
      return replyAck(ack, {
        ok: false,
        error: 'Xin chờ vài giây trước khi treo thêm Thẻ Nguyện Ước nhé.'
      });
    }

    const cleanMsg = String(payload.message || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, WISH_STAR_MAX_LEN);
    if (cleanMsg.length < 3) {
      return replyAck(ack, {
        ok: false,
        error: 'Vui lòng viết lời nguyện ước ít nhất 3 ký tự.'
      });
    }

    const rawOrnament = String(payload.ornament || 'star_gold').trim();
    const ornament = VALID_WISH_ORNAMENTS.has(rawOrnament) ? rawOrnament : 'star_gold';

    setBoundedCooldown(wishCooldownByActor, pidKey, now);
    setBoundedCooldown(wishCooldownByActor, ipKey, now);

    if (!Array.isArray(state.wishStars)) state.wishStars = [];
    const treeIndex = state.wishStars.length % 4;
    const wishStar = {
      id: `wish_${now}_${crypto.randomBytes(3).toString('hex')}`,
      playerId: player.playerId,
      nickname: player.nickname,
      ornament,
      message: cleanMsg,
      amenCount: 1,
      treeIndex,
      createdAt: new Date(now).toISOString()
    };

    state.wishStars.unshift(wishStar);
    if (state.wishStars.length > MAX_GROTTO_WISH_STARS) {
      state.wishStars.length = MAX_GROTTO_WISH_STARS;
    }
    saveAppStateJson('grotto_wish_stars_v1', state.wishStars).catch(() => {});

    const chatNote = `🌟 Đã treo Thẻ Nguyện Ước tại Hang Đá: "${cleanMsg}"`;
    const savedChat = await saveWebChatMessage({
      playerId: player.playerId,
      nickname: player.nickname,
      gender: player.gender,
      outfitId: player.outfitId,
      message: chatNote,
      msgType: 'candle',
      createdAt: now
    });

    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:wishStarAdded', {
        wishStar,
        playerId: player.playerId,
        nickname: player.nickname,
        chat: savedChat
      });
    }
    pushRecentEvent('wish', `🌟 ${player.nickname} vừa treo Thẻ Nguyện Ước: "${cleanMsg}"`);
    replyAck(ack, { ok: true, wishStar, chat: savedChat });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi treo Thẻ Nguyện Ước' });
  }
}

/**
 * Handles `player:amenWishStar` to join in prayer ("Hiệp ý Amen +1") on a Grotto Wish Star.
 */
function handlePlayerAmenWishStar(socket, socketState, payload = {}, ack) {
  try {
    const wishId = String(payload.wishId || '').trim();
    if (!wishId || !Array.isArray(state.wishStars)) {
      return replyAck(ack, { ok: false, error: 'Không tìm thấy Thẻ Nguyện Ước này' });
    }
    const targetWish = state.wishStars.find((w) => w && w.id === wishId);
    if (!targetWish) {
      return replyAck(ack, { ok: false, error: 'Thẻ Nguyện Ước không còn tồn tại' });
    }

    const pid = socket.data.boundPlayerId || socket.data.canonicalPlayerId || socket.id;
    const dedupKey = `${wishId}:${pid}:${socketState.socketIpHash}`;
    if (wishAmenDedupMap.has(dedupKey)) {
      return replyAck(ack, {
        ok: false,
        alreadyAmened: true,
        error: 'Bạn đã hiệp ý cầu nguyện cho Thẻ Nguyện Ước này rồi.'
      });
    }
    setBoundedCooldown(wishAmenDedupMap, dedupKey, Date.now());

    targetWish.amenCount = Math.max(1, (Number(targetWish.amenCount) || 0) + 1);
    saveAppStateJson('grotto_wish_stars_v1', state.wishStars).catch(() => {});
    invalidatePublicRoomSnapshot();

    const player = socket.data.boundPlayerId ? state.players.get(socket.data.boundPlayerId) : null;
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:wishStarAmened', {
        wishId: targetWish.id,
        amenCount: targetWish.amenCount,
        byNickname: player ? player.nickname : 'Giáo dân'
      });
    }
    replyAck(ack, { ok: true, wishId: targetWish.id, amenCount: targetWish.amenCount });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi hiệp ý cầu nguyện' });
  }
}

/**
 * Registers chat, candle, rosary, wish tree, donation, and Confessional socket listeners for a connected client.
 *
 * @param {import('socket.io').Socket} socket - Connected client socket
 * @param {object} socketState - Per-socket rate-limit state `{ socketIpHash, lastChatAt, lastCandleAt, lastDonationAt }`
 */
function registerSocketSocialHandlers(socket, socketState) {
  socket.on('player:chat', (payload, ack) => handlePlayerChat(socket, socketState, payload, ack));
  socket.on('player:lightCandle', (payload, ack) =>
    handlePlayerLightCandle(socket, socketState, payload, ack)
  );
  socket.on('player:submitDonation', (payload, ack) =>
    handlePlayerSubmitDonation(socket, socketState, payload, ack)
  );
  socket.on('player:hangWishStar', (payload, ack) =>
    handlePlayerHangWishStar(socket, socketState, payload, ack)
  );
  socket.on('player:amenWishStar', (payload, ack) =>
    handlePlayerAmenWishStar(socket, socketState, payload, ack)
  );

  socket.on('player:drawSacredWord', (payload = {}, ack) => {
    const pid =
      socket.data?.boundPlayerId ||
      socket.data?.canonicalPlayerId ||
      socket.data?.playerId ||
      socket.id;
    const player = socket.data?.boundPlayerId ? state.players.get(socket.data.boundPlayerId) : null;
    const actorKey = `pid:${pid}`;
    if ((player && player.hasDrawnSacredWord) || wordDrawDedupMap.has(actorKey)) {
      if (typeof ack === 'function') {
        ack({
          ok: false,
          alreadyDrawn: true,
          wordDrawsCount: state.wordDrawsCount,
          cardId: player?.drawnWordCardId || wordDrawDedupMap.get(actorKey) || ''
        });
      }
      return;
    }

    const cardId = String(payload.cardId || '').slice(0, 48);
    if (player) {
      player.hasDrawnSacredWord = true;
      player.drawnWordCardId = cardId;
    }
    setBoundedCooldown(wordDrawDedupMap, actorKey, cardId || Date.now());

    state.wordDrawsCount = Math.max(1, (Number(state.wordDrawsCount) || 38) + 1);
    saveAppStateJson('sacred_word_draws_count_v1', { count: state.wordDrawsCount }).catch(() => {});
    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:wordDrawn', {
        wordDrawsCount: state.wordDrawsCount,
        playerId: player ? player.playerId : '',
        nickname: player ? player.nickname : 'Giáo dân',
        reference: String(payload.reference || '').slice(0, 64)
      });
    }
    if (typeof ack === 'function') ack({ ok: true, wordDrawsCount: state.wordDrawsCount });
  });

  socket.on('player:rosaryBead', (payload, ack) => {
    const pid = socket.data?.boundPlayerId || socket.data?.playerId;
    const player = pid ? state.players.get(pid) : null;
    if (!player || player.isBot) return;
    const count = Math.max(1, Math.min(10, Number(payload?.count) || 1));
    player.rosaryBeadsCount = (player.rosaryBeadsCount || 0) + count;
    const accUserId = parseAccountUserIdFromPlayerId(player.playerId);
    if (accUserId) incrementUserActivityCounters(accUserId, { rosaryBeads: count }).catch(() => {});
    const ctx = getRoomContext();
    if (ctx?.io) {
      ctx.io.to('cathedral_viewers').emit('rosary:leaderboard', getRosaryLeaderboard());
    }
    if (typeof ack === 'function') ack({ ok: true, total: player.rosaryBeadsCount });
  });

  socket.on('confessional:enterOrQueue', (payloadOrAck, maybeAck) =>
    invokeConfessionalAction(
      socket,
      payloadOrAck,
      maybeAck,
      'Không thể vào Tòa Giải Tội',
      (cm, pid) => {
        const player = pid ? state.players.get(pid) : null;
        return cm.enterOrQueue(player, { socketId: socket.id, ipHash: socketState.socketIpHash });
      }
    )
  );

  socket.on('confessional:message', (payload = {}, ack) =>
    invokeConfessionalAction(socket, payload, ack, 'Lỗi gửi lời xưng tội', (cm, pid) => {
      if (!pid) return { ok: false, error: 'Phiên kết nối không hợp lệ' };
      return cm.handleConfessionMessage(pid, payload.message);
    })
  );

  socket.on('confessional:completePenance', (payloadOrAck, maybeAck) =>
    invokeConfessionalAction(
      socket,
      payloadOrAck,
      maybeAck,
      'Lỗi xác nhận đọc kinh sám hối',
      (cm, pid) => {
        if (!pid) return { ok: false, error: 'Phiên kết nối không hợp lệ' };
        return cm.completePenance(pid);
      }
    )
  );

  socket.on('confessional:leave', (payloadOrAck, maybeAck) =>
    invokeConfessionalAction(socket, payloadOrAck, maybeAck, 'Lỗi rời Bục Xưng Tội', (cm, pid) =>
      cm.leaveBoothOrQueue(pid, 'manual_leave')
    )
  );
}

module.exports = {
  registerSocketSocialHandlers
};
