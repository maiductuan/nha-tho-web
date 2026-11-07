/**
 * AI Parishioner Social Interactions, Ambiance Chat, Votive Candle Lighting,
 * and Real-Player Greeting/Chat/Candle Hooks.
 *
 * @module src/services/ai-parishioners/bot-social
 */
'use strict';

const { randomFloat, randomRange, randomChoice, randomHex } = require('../../utils/random');
const {
  CANDLE_PRAYER_NOTES,
  COORD_PRECISION,
  MAX_BOT_CHAT_LEN,
  GLOBAL_CHAT_COOLDOWN_MS,
  BOT_ID_HEX_BYTES,
  CANDLES_PER_STAND,
  MAX_STAND_INDEX,
  HOLD_CANDLE_DURATION_MS,
  RECENT_CANDLE_MAX,
  DEFAULT_ANTI_REPEAT_MAX,
  NEARBY_RESPONDER_POOL_SIZE,
  WELCOME_COOLDOWN_MS,
  WELCOME_DELAY_MIN_MS,
  WELCOME_DELAY_MAX_MS,
  SOCIAL_CHAT_COOLDOWN_MS,
  SOCIAL_GENERIC_REPLY_CHANCE,
  SOCIAL_REPLY_DELAY_MIN_MS,
  SOCIAL_REPLY_DELAY_MAX_MS,
  SOCIAL_CANDLE_COOLDOWN_MS,
  SOCIAL_CANDLE_DELAY_MIN_MS,
  SOCIAL_CANDLE_DELAY_MAX_MS
} = require('../../config/ai-parishioners-data');

/**
 * Selects a line from `list` using CSPRNG while avoiding items in `recentSet`.
 *
 * @param {string[]} list - Candidate strings
 * @param {Set<string>} recentSet - Recently used strings
 * @param {number} [maxRecent=DEFAULT_ANTI_REPEAT_MAX] - Maximum history size
 * @returns {string} Selected string
 */
function pickAntiRepeat(list, recentSet, maxRecent = DEFAULT_ANTI_REPEAT_MAX) {
  if (!Array.isArray(list) || list.length === 0) return '';
  const candidates = list.filter((item) => !recentSet.has(item));
  const pool = candidates.length > 0 ? candidates : list;
  const chosen = randomChoice(pool) || pool[0];
  recentSet.add(chosen);
  if (recentSet.size > maxRecent) {
    const first = recentSet.values().next().value;
    recentSet.delete(first);
  }
  return chosen;
}

/**
 * Checks whether any 3D browser viewers are currently connected to the cathedral room.
 *
 * @param {object} ctx - AI director context
 * @returns {boolean} True if at least one viewer is connected
 */
function hasConnectedViewers(ctx) {
  const rooms = ctx.io && ctx.io.sockets && ctx.io.sockets.adapter && ctx.io.sockets.adapter.rooms;
  const viewerRoom = rooms && rooms.get('cathedral_viewers');
  if (viewerRoom) return viewerRoom.size > 0;
  return Boolean(ctx.io && ctx.io.engine && ctx.io.engine.clientsCount > 0);
}

/**
 * Emits a movement packet for `bot` to connected 3D cathedral viewers.
 *
 * @param {object} ctx - AI director context
 * @param {object} bot - AI parishioner state object
 */
function emitBotMove(ctx, bot) {
  if (!hasConnectedViewers(ctx)) return;
  const pkt = {
    playerId: bot.playerId,
    x: Number(bot.x.toFixed(COORD_PRECISION)),
    y: Number(bot.y.toFixed(COORD_PRECISION)),
    z: Number(bot.z.toFixed(COORD_PRECISION)),
    rotY: Number(bot.rotY.toFixed(COORD_PRECISION)),
    pose: bot.pose,
    pewSeat: bot.pewSeat,
    kneelSlot: bot.kneelSlot
  };
  if (typeof ctx.queuePublicMoveBroadcast === 'function') {
    ctx.queuePublicMoveBroadcast(pkt, { immediate: false });
  } else {
    ctx.io.to('cathedral_viewers').emit('church:playerMoved', pkt);
  }
}

/**
 * Emits an in-memory ambiance chat message from `bot` to 3D cathedral viewers.
 *
 * @param {object} ctx - AI director context
 * @param {object} bot - AI parishioner state object
 * @param {string} rawMessage - Chat message text
 * @param {{ force?: boolean }} [options] - Force bypass of global cooldown
 */
async function emitBotChat(ctx, bot, rawMessage, { force = false } = {}) {
  if (!bot || !ctx.state.players.has(bot.playerId)) return;
  const cleanMsg = String(rawMessage || '').trim().slice(0, MAX_BOT_CHAT_LEN);
  if (!cleanMsg) return;

  const now = Date.now();
  if (!force && now - ctx.lastGlobalBotChatAt < GLOBAL_CHAT_COOLDOWN_MS) return;
  ctx.lastGlobalBotChatAt = now;
  bot.messagesCount = (bot.messagesCount || 0) + 1;

  if (hasConnectedViewers(ctx)) {
    ctx.io.to('cathedral_viewers').emit('church:chatMessage', {
      id: `bot_${now}_${randomHex(BOT_ID_HEX_BYTES)}`,
      playerId: bot.playerId,
      nickname: bot.nickname,
      gender: bot.gender,
      outfitId: bot.outfitId,
      message: cleanMsg,
      msgType: 'chat',
      isBot: true,
      createdAt: now
    });
  }
}

/**
 * Finds the next available candle index on the specified votive stand (`0..3`).
 *
 * @param {object} ctx - AI director context
 * @param {number} standIndex - Votive stand index (0..3)
 * @returns {number} Selected candle index (0..71)
 */
function selectNextCandleIndexOnStand(ctx, standIndex) {
  const clampedStand = Math.max(0, Math.min(MAX_STAND_INDEX, Number(standIndex) || 0));
  const baseOffset = (clampedStand * CANDLES_PER_STAND) % ctx.totalCandles;
  let chosenIdx = baseOffset + (ctx.state.nextCandleCursor % CANDLES_PER_STAND);
  for (let offset = 0; offset < CANDLES_PER_STAND; offset++) {
    const idx = baseOffset + ((ctx.state.nextCandleCursor + offset) % CANDLES_PER_STAND);
    if (!ctx.state.candles[idx]) {
      chosenIdx = idx;
      break;
    }
  }
  ctx.state.nextCandleCursor = (ctx.state.nextCandleCursor + 1) % ctx.totalCandles;
  return chosenIdx;
}

/**
 * Lights a votive candle on `standIndex` on behalf of `bot` and broadcasts the visual event.
 *
 * @param {object} ctx - AI director context
 * @param {object} bot - AI parishioner state object
 * @param {number} [standIndex=0] - Votive stand index
 */
async function performBotLightCandle(ctx, bot, standIndex = 0) {
  if (!bot || !ctx.state.players.has(bot.playerId)) return;
  const now = Date.now();
  ctx.lastGlobalBotCandleAt = now;

  const chosenIdx = selectNextCandleIndexOnStand(ctx, standIndex);
  bot.candlesLitCount = (bot.candlesLitCount || 0) + 1;
  bot.holdingCandle = true;

  setTimeout(() => {
    const cur = ctx.state.players.get(bot.playerId);
    if (cur) cur.holdingCandle = false;
  }, HOLD_CANDLE_DURATION_MS);

  const candleObj = {
    index: chosenIdx,
    litBy: bot.nickname,
    playerId: bot.playerId,
    isBot: true,
    litAt: now
  };
  ctx.state.candles[chosenIdx] = candleObj;

  const note = pickAntiRepeat(CANDLE_PRAYER_NOTES, ctx.recentCandleNotes, RECENT_CANDLE_MAX);
  const botCandleChat = {
    id: `bot_candle_${now}`,
    playerId: bot.playerId,
    nickname: bot.nickname,
    gender: bot.gender,
    outfitId: bot.outfitId,
    message: `🕯️ Đã thắp nến cầu nguyện: "${note}"`,
    msgType: 'candle',
    isBot: true,
    createdAt: now
  };

  if (hasConnectedViewers(ctx)) {
    ctx.io.to('cathedral_viewers').emit('church:candleLit', {
      candle: candleObj,
      playerId: bot.playerId,
      nickname: bot.nickname,
      gender: bot.gender,
      isBot: true,
      totalCandlesLit: ctx.state.totalCandlesLit,
      chat: botCandleChat
    });
  }
}

/**
 * Picks a nearby AI parishioner to warmly respond to a real player's arrival, chat, or candle.
 *
 * @param {object} ctx - AI director context
 * @param {object|null} [nearPlayer=null] - Real player state
 * @returns {object|null} Selected AI bot or null
 */
function pickFriendlyResponderBot(ctx, nearPlayer = null) {
  const bots = Array.from(ctx.botControllers.keys())
    .map((id) => ctx.state.players.get(id))
    .filter(Boolean);
  if (bots.length === 0) return null;

  if (nearPlayer && Number.isFinite(nearPlayer.x) && Number.isFinite(nearPlayer.z)) {
    bots.sort(
      (a, b) =>
        Math.hypot(a.x - nearPlayer.x, a.z - nearPlayer.z) -
        Math.hypot(b.x - nearPlayer.x, b.z - nearPlayer.z)
    );
    const top = bots.slice(0, Math.min(NEARBY_RESPONDER_POOL_SIZE, bots.length));
    return randomChoice(top);
  }
  return randomChoice(bots);
}

/**
 * Welcomes a real player shortly after they enter the 3D Cathedral outside of Holy Mass.
 *
 * @param {object} ctx - AI director context
 * @param {object} player - Joined real player
 */
function onRealPlayerJoined(ctx, player) {
  if (!ctx.state.settings.ambientBotsEnabled || !player || player.isBot || ctx.state.mass.active) {
    return;
  }
  const now = Date.now();
  if (now - ctx.lastWelcomeReplyAt < WELCOME_COOLDOWN_MS) return;
  ctx.lastWelcomeReplyAt = now;

  setTimeout(() => {
    if (!ctx.state.players.has(player.playerId) || ctx.state.mass.active) return;
    const responder = pickFriendlyResponderBot(ctx, player);
    if (!responder) return;

    const greetings = [
      `Chào ${player.nickname} nhé! Chúc bạn giờ cầu nguyện thật bình an ⛪🙏`,
      `Mừng ${player.nickname} ghé thăm Đại Thánh Đường Bình An, chúc bạn và gia đình luôn an lành ✨`,
      `Xin chào ${player.nickname}, mời bạn cùng vào thắp nến và cầu nguyện nhé 🙏`
    ];
    if (responder.pose === 'standing' && responder.pewSeat === null && responder.kneelSlot === null) {
      responder.rotY = Math.atan2(player.x - responder.x, player.z - responder.z);
      emitBotMove(ctx, responder);
    }
    emitBotChat(ctx, responder, randomChoice(greetings), { force: true });
  }, randomRange(WELCOME_DELAY_MIN_MS, WELCOME_DELAY_MAX_MS));
}

/**
 * Builds candidate social replies for a real player's chat message.
 *
 * @param {string} nickname - Real player's nickname
 * @param {string} lower - Lowercased chat message
 * @returns {string[]|null} Candidate reply lines or null
 */
function buildChatReplyCandidates(nickname, lower) {
  if (/(xin chào|chào|hello|hi\b|alo|mọi người ơi)/i.test(lower)) {
    return [
      `Chào ${nickname} nhé! Chúc bạn một ngày tràn đầy niềm vui và bình an ✨`,
      `Xin chào ${nickname} 🙏 Rất vui được cùng cầu nguyện với bạn hôm nay!`,
      `Chào bạn ${nickname}, chúc bạn cùng gia đình luôn mạnh khỏe nhé ⛪`
    ];
  }
  if (/(amen|cầu nguyện|xin chúa|đức mẹ|thánh giuse|bình an|chữa lành|phù hộ|gia đình|ba mẹ)/i.test(lower)) {
    return [
      `Amen 🙏 Xin hiệp ý cầu nguyện cùng ${nickname}.`,
      `Amen! Nguyện xin Chúa nhận lời cầu nguyện của bạn ${nickname} 🙏`,
      `Hiệp thông cầu nguyện cùng ${nickname}, chúc bạn và gia đình mọi sự bình an ✨`
    ];
  }
  if (/(nhạc|thánh ca|hay quá|đẹp quá|hoành tráng|rộng|yên bình|thanh thản)/i.test(lower)) {
    return [
      `Đúng rồi ${nickname} ơi, nghe tiếng Thánh Ca vang dưới mái vòm thấy lòng bình yên thật sự 🎵`,
      `Không gian Đại Thánh Đường trang nghiêm và ấm cúng quá ${nickname} nhỉ ✨`
    ];
  }
  if (/(cảm ơn|tạ ơn)/i.test(lower)) {
    return [
      `Tạ ơn Chúa 🙏 Chúc ${nickname} luôn nhiều hồng ân nhé!`,
      `Amen, tạ ơn Chúa muôn đời ✨`
    ];
  }
  if (randomFloat() < SOCIAL_GENERIC_REPLY_CHANCE) {
    return [
      `Chúc ${nickname} luôn bình an và nhiều niềm vui nhé 🙏`,
      `Hiệp ý cùng bạn ${nickname} nơi ngôi thánh đường bình an này ✨`
    ];
  }
  return null;
}

/**
 * Responds to a real player's chat message when appropriate.
 *
 * @param {object} ctx - AI director context
 * @param {object} player - Real player
 * @param {string} message - Chat message
 */
function onRealPlayerChat(ctx, player, message) {
  if (!ctx.state.settings.ambientBotsEnabled || !player || player.isBot) return;
  const now = Date.now();
  if (now - ctx.lastSocialReplyAt < SOCIAL_CHAT_COOLDOWN_MS) return;

  const lower = String(message || '').toLowerCase();
  const replies = buildChatReplyCandidates(player.nickname, lower);
  if (!replies) return;
  ctx.lastSocialReplyAt = now;

  setTimeout(() => {
    if (!ctx.state.players.has(player.playerId)) return;
    const responder = pickFriendlyResponderBot(ctx, player);
    if (!responder) return;
    emitBotChat(ctx, responder, randomChoice(replies), { force: true });
  }, randomRange(SOCIAL_REPLY_DELAY_MIN_MS, SOCIAL_REPLY_DELAY_MAX_MS));
}

/**
 * Responds prayerfully when a real player lights a votive candle outside of Holy Mass.
 *
 * @param {object} ctx - AI director context
 * @param {object} player - Real player who lit the candle
 */
function onRealPlayerCandle(ctx, player) {
  if (!ctx.state.settings.ambientBotsEnabled || !player || player.isBot || ctx.state.mass.active) {
    return;
  }
  const now = Date.now();
  if (now - ctx.lastSocialReplyAt < SOCIAL_CANDLE_COOLDOWN_MS) return;
  ctx.lastSocialReplyAt = now;

  setTimeout(() => {
    if (!ctx.state.players.has(player.playerId)) return;
    const responder = pickFriendlyResponderBot(ctx, player);
    if (!responder) return;
    const lines = [
      `Amen 🙏 Xin hiệp lời cầu nguyện cùng ngọn nến của ${player.nickname}.`,
      `Nguyện xin ánh nến cầu nguyện mang thật nhiều bình an đến cho ${player.nickname} và gia đình 🕯️🙏`
    ];
    emitBotChat(ctx, responder, randomChoice(lines), { force: true });
  }, randomRange(SOCIAL_CANDLE_DELAY_MIN_MS, SOCIAL_CANDLE_DELAY_MAX_MS));
}

module.exports = {
  pickAntiRepeat,
  hasConnectedViewers,
  emitBotMove,
  emitBotChat,
  performBotLightCandle,
  pickFriendlyResponderBot,
  onRealPlayerJoined,
  onRealPlayerChat,
  onRealPlayerCandle
};
