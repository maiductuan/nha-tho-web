/**
 * 1-by-1 Anonymous Confessional Booth & FIFO Waiting Line Session Manager.
 *
 * Enforces strict public anonymity (`publicShadow`), 5-minute hard limits,
 * inactivity timeouts, Holy Mass suspension, and real-time Admin monitoring.
 *
 * @module src/services/confessional/session-manager
 */
'use strict';

const { logServerEvent } = require('../../infra/logger');
const { formatConfessionalTextForSpeech } = require('../tts');
const {
  BOOTH_WORLD_INFO, MASS_CONFESSION_BLOCKED_MSG, MS_PER_SECOND, MS_PER_MINUTE,
  MAX_QUEUE_SIZE, MAX_CONFESSION_MSG_LEN, MIN_CONFESSION_MSG_LEN, ABSOLUTION_DISPLAY_TEXT
} = require('../../config/confessional-data');
const {
  getQueueSpotCoords, generatePastoralCounsel, looksLikePrayerRecitation,
  capturePlayerPublicShadowIfNeeded, clearPlayerConfessionalMask, trimTranscriptInPlace,
  createInitialSessionState, prewarmConfessionTurnAudio, appendReleaseReasonTurn
} = require('./pastoral-counsel');
const { generatePriestCounselWithCache } = require('./gemini-counsel');

/** Control character and angle-bracket sanitization regex */
const CONTROL_CHARS_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F<>]/g;
const ABSOLUTION_TURN_OFFSET_MS = 2;

/**
 * Clears the hard 5-minute session timeout timer if active.
 * @param {object} ctx - Confessional manager context
 */
function clearHardLimitTimer(ctx) {
  if (ctx.activeHardLimitTimer) {
    clearTimeout(ctx.activeHardLimitTimer);
    ctx.activeHardLimitTimer = null;
  }
}

/**
 * Checks whether Holy Mass is currently being celebrated on the Sanctuary.
 * @param {object} ctx - Confessional manager context
 * @returns {boolean} True if Mass is active
 */
function isMassActive(ctx) {
  return Boolean(ctx.state && ctx.state.mass && ctx.state.mass.active);
}

/**
 * Computes remaining milliseconds before `session` hits the hard 5-minute cap.
 * @param {object|null} session - Active session state
 * @param {number} [now=Date.now()] - Current epoch ms
 * @returns {number} Remaining time in ms
 */
function getSessionRemainingMs(session, now = Date.now()) {
  if (!session || !Number.isFinite(session.expiresAt)) return 0;
  return Math.max(0, session.expiresAt - now);
}

/**
 * Returns the configured Confessor Priest display name.
 * @param {object} ctx - Confessional manager context
 * @returns {string} Priest display name
 */
function getPriestDisplayName(ctx) {
  return (ctx.state.settings && ctx.state.settings.massPriestName) || 'Cha Giuse';
}

/**
 * Checks if any authenticated Admin sockets are currently subscribed to the `admins` room.
 * @param {object} ctx - Confessional manager context
 * @returns {boolean} True if at least one Admin socket is listening
 */
function hasAdminListeners(ctx) {
  const rooms = ctx.io && ctx.io.sockets && ctx.io.sockets.adapter && ctx.io.sockets.adapter.rooms;
  const adminRoom = rooms && rooms.get('admins');
  return Boolean(adminRoom && adminRoom.size > 0);
}

/**
 * Returns the 100% anonymous public booth state for all 3D clients.
 * @param {object} ctx - Confessional manager context
 * @returns {object} Public booth state
 */
function getPublicState(ctx) {
  const now = Date.now();
  return {
    busy: Boolean(ctx.activeSession),
    massActive: isMassActive(ctx),
    queueCount: ctx.queue.length,
    maxDurationMs: ctx.sessionMaxMs,
    activeRemainingMs: ctx.activeSession ? getSessionRemainingMs(ctx.activeSession, now) : 0,
    boothCoords: BOOTH_WORLD_INFO
  };
}

/**
 * Returns the full real-identity live monitor state strictly for authenticated Admins.
 * @param {object} ctx - Confessional manager context
 * @returns {object} Admin live state payload
 */
function getAdminLiveState(ctx) {
  const now = Date.now();
  const s = ctx.activeSession;
  return {
    busy: Boolean(s),
    massActive: isMassActive(ctx),
    maxDurationMs: ctx.sessionMaxMs,
    active: s
      ? {
          sessionKey: s.sessionKey, playerId: s.playerId, nickname: s.nickname, gender: s.gender,
          startedAt: s.startedAt, expiresAt: s.expiresAt, maxDurationMs: s.maxDurationMs,
          remainingMs: getSessionRemainingMs(s, now), hasConfessed: s.hasConfessed,
          penanceTitle: s.penance ? s.penance.title : '', penanceCompleted: s.penanceCompleted,
          turnsCount: s.confessionTexts.length
        }
      : null,
    queue: ctx.queue.map((q, idx) => ({
      position: idx + 1, playerId: q.playerId, nickname: q.nickname, gender: q.gender,
      waitingSec: Math.max(0, Math.round((now - q.joinedAt) / MS_PER_SECOND))
    }))
  };
}

/**
 * Builds the private session payload sent only to the active penitent inside the booth.
 * @param {object} ctx - Confessional manager context
 * @param {object|null} session - Active session state
 * @returns {object|null} Client session payload
 */
function buildClientSessionPayload(ctx, session) {
  if (!session) return null;
  const now = Date.now();
  return {
    sessionKey: session.sessionKey,
    priestName: getPriestDisplayName(ctx),
    startedAt: session.startedAt,
    expiresAt: session.expiresAt,
    maxDurationMs: session.maxDurationMs || ctx.sessionMaxMs,
    remainingMs: getSessionRemainingMs(session, now),
    hasConfessed: session.hasConfessed,
    penance: session.penance,
    penanceCompleted: session.penanceCompleted,
    queueWaitingOutside: ctx.queue.length,
    boothSpot: BOOTH_WORLD_INFO.penitentInside,
    transcript: session.transcript
  };
}

/**
 * Broadcasts public booth status, private queue tickets, active penitent ticket, and Admin live monitor.
 * @param {object} ctx - Confessional manager context
 */
function broadcastStateUpdates(ctx) {
  ctx.io.emit('church:confessionalState', getPublicState(ctx));
  ctx.queue.forEach((item, idx) => {
    if (item.socketId) {
      ctx.io.to(item.socketId).emit('confessional:ticket', {
        status: 'queued', position: idx + 1, queueCount: ctx.queue.length, queueSpot: getQueueSpotCoords(idx)
      });
    }
  });
  if (ctx.activeSession && ctx.activeSession.socketId) {
    ctx.io.to(ctx.activeSession.socketId).emit('confessional:ticket', {
      status: 'active', position: 0, queueCount: ctx.queue.length,
      boothSpot: BOOTH_WORLD_INFO.penitentInside, session: buildClientSessionPayload(ctx, ctx.activeSession)
    });
  }
  ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
  if (typeof ctx.onAdminStatsChanged === 'function') {
    try {
      ctx.onAdminStatsChanged();
    } catch (err) {
      logServerEvent('warn', 'Confessional admin stats callback failed', { error: err.message });
    }
  }
}

/**
 * Persists a confession session to the database once at least one confession message was sent.
 * @param {object} ctx - Confessional manager context
 * @param {object} session - Session to persist
 * @param {string|null} [statusOverride=null] - Optional status override
 * @returns {Promise<object|null>} Saved DB record or null
 */
async function persistSessionToDb(ctx, session, statusOverride = null) {
  if (ctx.isStopped || !session || typeof ctx.createOrUpdateConfessionRecord !== 'function') return null;
  if (!session.hasConfessed && !session.dbPersisted) return null;
  trimTranscriptInPlace(session);
  const finalStatus = statusOverride || (session.penanceCompleted ? 'absolved' : session.status || 'active');
  try {
    const saved = await ctx.createOrUpdateConfessionRecord({
      sessionKey: session.sessionKey, playerId: session.playerId, nickname: session.nickname, gender: session.gender,
      confessionText: session.confessionTexts.join('\n---\n'),
      priestAdvice: session.priestAdvices.join('\n---\n'),
      penancePrayer: session.penance ? session.penance.title : '',
      penanceCompleted: session.penanceCompleted, status: finalStatus,
      transcriptJson: JSON.stringify(session.transcript),
      ipHash: session.ipHash || '', createdAt: session.startedAt, updatedAt: Date.now()
    });
    session.dbPersisted = true;
    if (saved && hasAdminListeners(ctx)) {
      ctx.io.to('admins').emit('admin:confessionRecordUpdated', { record: saved });
    }
    return saved;
  } catch (err) {
    logServerEvent('error', 'Confessional DB persist error', { error: err.message });
    return null;
  }
}

/**
 * Starts a new private confession session for `candidate` and arms the 5-minute timer.
 * @param {object} ctx - Confessional manager context
 * @param {object} candidate - Penitent candidate descriptor
 * @param {{ fromQueue?: boolean }} [options] - Admission options
 */
function startSessionForCandidate(ctx, candidate, { fromQueue = false } = {}) {
  clearHardLimitTimer(ctx);
  const priestName = getPriestDisplayName(ctx);
  const priestStyle = (ctx.state.settings && ctx.state.settings.massPriestVoiceStyle) || 'warm_baritone';
  const session = createInitialSessionState(candidate, ctx.sessionMaxMs, priestName, priestStyle);
  ctx.activeSession = session;

  ctx.activeHardLimitTimer = setTimeout(() => {
    if (ctx.activeSession && ctx.activeSession.sessionKey === session.sessionKey) {
      releaseActiveSession(ctx, 'max_time_expired').catch((err) => {
        logServerEvent('warn', 'Confessional hard limit release failed', { error: err.message });
      });
    }
  }, ctx.sessionMaxMs);
  if (typeof ctx.activeHardLimitTimer.unref === 'function') ctx.activeHardLimitTimer.unref();

  const p = ctx.state.players.get(candidate.playerId);
  if (p && !p.isBot) {
    capturePlayerPublicShadowIfNeeded(p);
    p.pewSeat = null;
    p.kneelSlot = null;
    p.inConfessionalQueue = false;
    p.inConfessional = true;
  }
  const maxMinLabel = Math.max(1, Math.round(ctx.sessionMaxMs / MS_PER_MINUTE));
  if (typeof ctx.pushRecentEvent === 'function') {
    ctx.pushRecentEvent('confession', `🙏 [Tòa Giải Tội - Ẩn danh] ${candidate.nickname} đã bước vào Bục Xưng Tội (tối đa ${maxMinLabel}p)`);
  }
  broadcastStateUpdates(ctx);
  if (candidate.socketId) {
    ctx.io.to(candidate.socketId).emit('confessional:sessionStarted', {
      fromQueue, session: buildClientSessionPayload(ctx, ctx.activeSession)
    });
  }
}

/**
 * Admits the next connected penitent from the FIFO queue if the booth is free and Mass is not active.
 * @param {object} ctx - Confessional manager context
 */
function advanceQueueIfPossible(ctx) {
  if (ctx.activeSession) return;
  if (isMassActive(ctx)) {
    broadcastStateUpdates(ctx);
    return;
  }
  while (ctx.queue.length > 0) {
    const next = ctx.queue.shift();
    const livePlayer = ctx.state.players.get(next.playerId);
    if (livePlayer && !livePlayer.isBot && livePlayer.socketId) {
      next.socketId = livePlayer.socketId;
      next.nickname = livePlayer.nickname;
      next.gender = livePlayer.gender;
      startSessionForCandidate(ctx, next, { fromQueue: true });
      return;
    }
  }
  broadcastStateUpdates(ctx);
}

/**
 * Formats and records the admin event log entry when a confession session concludes.
 */
function recordConfessionReleaseEvent(ctx, finished, reason) {
  const shouldLog =
    typeof ctx.pushRecentEvent === 'function' &&
    (finished.hasConfessed || reason === 'max_time_expired' || reason === 'mass_started');
  if (!shouldLog) return;

  let logText = `🚪 [Tòa Giải Tội] ${finished.nickname} đã bước ra khỏi Bục Xưng Tội`;
  if (finished.penanceCompleted) {
    logText = `✨ [Tòa Giải Tội] ${finished.nickname} đã đọc kinh sám hối & lãnh ơn xá giải`;
  } else if (reason === 'max_time_expired') {
    logText = `⏱️ [Tòa Giải Tội] ${finished.nickname} đã hết 5 phút xưng tội và tự động bị đưa ra khỏi bục`;
  } else if (reason === 'mass_started') {
    logText = `⛪ [Tòa Giải Tội] ${finished.nickname} tạm rời Bục Xưng Tội để tham dự Thánh Lễ`;
  }
  ctx.pushRecentEvent('confession', logText);
}

/**
 * Releases the current confession session, restores the player's public shadow, and advances the queue.
 * @param {object} ctx - Confessional manager context
 * @param {string} [reason='left'] - Release reason code
 * @returns {Promise<object|null>} Released session or null
 */
async function releaseActiveSession(ctx, reason = 'left') {
  if (!ctx.activeSession) return null;
  clearHardLimitTimer(ctx);
  const finished = ctx.activeSession;
  ctx.activeSession = null;

  const p = ctx.state.players.get(finished.playerId);
  const exitSpot = p && !p.isBot ? clearPlayerConfessionalMask(p) : BOOTH_WORLD_INFO.exitStandSpot;
  appendReleaseReasonTurn(finished, reason, getPriestDisplayName(ctx));

  const finalStatus = finished.penanceCompleted ? 'absolved' : 'left';
  await persistSessionToDb(ctx, finished, finalStatus);

  if (finished.socketId) {
    ctx.io.to(finished.socketId).emit('confessional:ended', {
      reason, absolved: finished.penanceCompleted, exitSpot,
      notice: reason === 'mass_started' ? MASS_CONFESSION_BLOCKED_MSG : undefined
    });
  }
  recordConfessionReleaseEvent(ctx, finished, reason);
  advanceQueueIfPossible(ctx);
  return finished;
}

/**
 * Validates player and IP eligibility before entering or queuing at the Confessional Booth.
 */
function checkEntryEligibility(ctx, player, cleanIpHash) {
  if (!player || player.isBot) {
    return { ok: false, error: 'Vui lòng bước vào Nhà Thờ trước khi vào Bục Xưng Tội.' };
  }
  if (player.isEphemeralNoCookie) {
    return {
      ok: false, code: 'BROWSER_COOKIE_REQUIRED',
      error: 'Trình duyệt của bạn cần bật Cookie phiên hợp lệ để tham gia hàng chờ Tòa Giải Tội.'
    };
  }
  if (isMassActive(ctx)) {
    return { ok: false, code: 'MASS_ACTIVE', error: MASS_CONFESSION_BLOCKED_MSG };
  }
  if (cleanIpHash) {
    const ipInActive = ctx.activeSession && ctx.activeSession.ipHash === cleanIpHash && ctx.activeSession.playerId !== player.playerId;
    const ipInQueue = ctx.queue.some((q) => q.ipHash === cleanIpHash && q.playerId !== player.playerId);
    if (ipInActive || ipInQueue) {
      return {
        ok: false, code: 'IP_SLOT_LIMIT',
        error: 'Mỗi kết nối mạng chỉ có thể giữ 1 lượt tại Tòa Giải Tội cùng lúc. Xin vui lòng chờ lượt hiện tại hoàn tất nhé.'
      };
    }
  }
  return null;
}

/**
 * Returns an existing active session or queue ticket if `player` is already inside or queued.
 */
function tryResumeActiveOrQueuedPlayer(ctx, player, socketId) {
  if (!player || isMassActive(ctx)) return null;
  if (ctx.activeSession && ctx.activeSession.playerId === player.playerId) {
    ctx.activeSession.socketId = socketId || player.socketId;
    ctx.activeSession.lastActivityAt = Date.now();
    return {
      ok: true, status: 'active', position: 0, queueCount: ctx.queue.length,
      session: buildClientSessionPayload(ctx, ctx.activeSession)
    };
  }
  const existingIdx = ctx.queue.findIndex((q) => q.playerId === player.playerId);
  if (existingIdx !== -1) {
    ctx.queue[existingIdx].socketId = socketId || player.socketId;
    ctx.queue[existingIdx].nickname = player.nickname;
    return {
      ok: true, status: 'queued', position: existingIdx + 1,
      queueCount: ctx.queue.length, queueSpot: getQueueSpotCoords(existingIdx)
    };
  }
  return null;
}

/**
 * Admits a player into the Confessional Booth immediately or places them into the FIFO queue.
 * @param {object} ctx - Confessional manager context
 * @param {object} player - Requesting player state
 * @param {{ socketId?: string, ipHash?: string }} [options] - Connection metadata
 * @returns {object} Entry or queue ticket response
 */
function enterOrQueue(ctx, player, { socketId, ipHash = '' } = {}) {
  const resumed = tryResumeActiveOrQueuedPlayer(ctx, player, socketId);
  if (resumed) return resumed;

  const cleanIpHash = String(ipHash || '').trim();
  const denial = checkEntryEligibility(ctx, player, cleanIpHash);
  if (denial) return denial;

  if (!ctx.activeSession) {
    startSessionForCandidate(
      ctx,
      { playerId: player.playerId, socketId: socketId || player.socketId, nickname: player.nickname, gender: player.gender, ipHash: cleanIpHash },
      { fromQueue: false }
    );
    return {
      ok: true, status: 'active', position: 0, queueCount: ctx.queue.length,
      session: buildClientSessionPayload(ctx, ctx.activeSession)
    };
  }
  if (ctx.queue.length >= MAX_QUEUE_SIZE) {
    return { ok: false, error: 'Hàng chờ Tòa Giải Tội hiện đang quá đông, xin bạn quay lại sau ít phút nhé.' };
  }
  capturePlayerPublicShadowIfNeeded(player);
  player.pewSeat = null;
  player.kneelSlot = null;
  player.inConfessionalQueue = true;
  ctx.queue.push({
    playerId: player.playerId, socketId: socketId || player.socketId,
    nickname: player.nickname, gender: player.gender, ipHash: cleanIpHash, joinedAt: Date.now()
  });
  const pos = ctx.queue.length;
  if (typeof ctx.pushRecentEvent === 'function') {
    ctx.pushRecentEvent('confession', `⏳ [Hàng chờ Xưng Tội #${pos}] ${player.nickname} đang xếp hàng chờ vào Bục Xưng Tội`);
  }
  broadcastStateUpdates(ctx);
  return { ok: true, status: 'queued', position: pos, queueCount: pos, queueSpot: getQueueSpotCoords(pos - 1) };
}

/**
 * Generates and appends the Priest's pastoral response turn for `currentSession`.
 */
async function appendPriestCounselTurn(ctx, currentSession, clean, now) {
  currentSession.hasConfessed = true;
  currentSession.confessionTexts.push(clean);
  const priestName = getPriestDisplayName(ctx);
  const counsel = await generatePriestCounselWithCache(clean, {
    turnCount: currentSession.confessionTexts.length,
    priestName,
    penitentName: currentSession.nickname || ''
  });
  if (counsel.penance && !currentSession.penanceCompleted) {
    currentSession.penance = counsel.penance;
  }
  currentSession.priestAdvices.push(counsel.adviceText);
  const priestTurn = {
    id: `m_${now + 1}_f`, sender: 'priest', senderLabel: `✟ ${priestName}`,
    text: counsel.adviceText, voiceRole: 'priest',
    spokenText: formatConfessionalTextForSpeech(counsel.adviceText), at: now + 1
  };
  currentSession.transcript.push(priestTurn);
  trimTranscriptInPlace(currentSession);
  const priestStyle = (ctx.state.settings && ctx.state.settings.massPriestVoiceStyle) || 'warm_baritone';
  prewarmConfessionTurnAudio(currentSession, priestStyle);
  return priestTurn;
}

module.exports = {
  CONTROL_CHARS_REGEX, ABSOLUTION_TURN_OFFSET_MS, MAX_CONFESSION_MSG_LEN, MIN_CONFESSION_MSG_LEN, ABSOLUTION_DISPLAY_TEXT,
  clearHardLimitTimer, isMassActive, getSessionRemainingMs, getPriestDisplayName, hasAdminListeners,
  getPublicState, getAdminLiveState, buildClientSessionPayload, broadcastStateUpdates, persistSessionToDb,
  startSessionForCandidate, advanceQueueIfPossible, releaseActiveSession, enterOrQueue, appendPriestCounselTurn
};
