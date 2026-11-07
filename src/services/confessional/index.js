/**
 * Confessional Booth Domain Service Index & Manager Factory (`createConfessionalManager`,
 * `createConfessionalSystem`).
 *
 * Coordinates the 1-by-1 FIFO queue, pastoral counseling, 5-minute hard session timer,
 * inactivity watchdog, Holy Mass suspension hooks, and Admin live state telemetry.
 *
 * @module src/services/confessional
 */
'use strict';

const crypto = require('crypto');
const { logServerEvent } = require('../../infra/logger');
const { formatConfessionalTextForSpeech } = require('../tts');
const {
  BOOTH_WORLD_INFO, PENANCE_PRAYERS, DEFAULT_MAX_CONFESSION_MS, DEFAULT_IDLE_WARN_MS,
  DEFAULT_IDLE_TIMEOUT_MS, DEFAULT_TURN_COOLDOWN_MS, DEFAULT_MAX_CONFESSION_TURNS,
  MASS_CONFESSION_BLOCKED_MSG, MIN_SESSION_MAX_MS, MIN_IDLE_WARN_MS, IDLE_WARN_MAX_RATIO,
  IDLE_TIMEOUT_EXTRA_MS, IDLE_TIMEOUT_MAX_RATIO, MIN_TURN_COOLDOWN_MS, MIN_MAX_TURNS,
  MAX_MAX_TURNS, MIN_WATCHDOG_TICK_MS, DEFAULT_WATCHDOG_TICK_MS, MS_PER_SECOND,
  SECONDS_PER_MINUTE, SESSION_TOKEN_BYTES, RADIX_BASE36, POST_ABSOLUTION_EXIT_DELAY_MS,
  WARN_TIME_THRESHOLD_MAX_MS, WARN_TIME_THRESHOLD_RATIO, ADMIN_LIVE_TICK_INTERVAL_MS,
  IDLE_REMINDER_TEXT
} = require('../../config/confessional-data');
const {
  getQueueSpotCoords, generatePastoralCounsel, looksLikePrayerRecitation,
  clearPlayerConfessionalMask, trimTranscriptInPlace, checkAllowedConfessionalSpeech
} = require('./pastoral-counsel');
const {
  normalizeConfessionForCacheKey, matchSensitiveConfessionGuardrail, renderCachedCounselTemplate, generatePriestCounselWithCache
} = require('./gemini-counsel');
const sessionManager = require('./session-manager');
const {
  CONTROL_CHARS_REGEX, ABSOLUTION_TURN_OFFSET_MS, MAX_CONFESSION_MSG_LEN,
  MIN_CONFESSION_MSG_LEN, ABSOLUTION_DISPLAY_TEXT, clearHardLimitTimer, isMassActive,
  getSessionRemainingMs, getPriestDisplayName, hasAdminListeners, getPublicState,
  getAdminLiveState, buildClientSessionPayload, broadcastStateUpdates,
  persistSessionToDb, releaseActiveSession, enterOrQueue, appendPriestCounselTurn
} = sessionManager;

/**
 * Releases the active session if Holy Mass started while `playerId` was inside the booth.
 */
async function abortIfMassStarted(ctx, playerId) {
  if (!isMassActive(ctx)) return null;
  if (ctx.activeSession && ctx.activeSession.playerId === playerId) {
    await releaseActiveSession(ctx, 'mass_started');
  }
  return { ok: false, code: 'MASS_ACTIVE', error: MASS_CONFESSION_BLOCKED_MSG };
}

/**
 * Validates rate limits, session ownership, and message length for a confession turn.
 */
function validateConfessionTurn(ctx, playerId, clean, now) {
  if (!ctx.activeSession || ctx.activeSession.playerId !== playerId) {
    return { ok: false, error: 'Hiện chưa đến lượt bạn trong Bục Xưng Tội.' };
  }
  if (ctx.activeSession.inFlightTurn) {
    return { ok: false, error: 'Cha đang lắng nghe lời vừa rồi của con, xin chờ giây lát nhé.' };
  }
  if (clean.length < MIN_CONFESSION_MSG_LEN) {
    return { ok: false, error: 'Con hãy viết đôi lời tâm sự hoặc điều muốn xưng tội nhé.' };
  }
  if (ctx.activeSession.lastConfessionMsgAt && now - ctx.activeSession.lastConfessionMsgAt < ctx.effectiveTurnCooldownMs) {
    return { ok: false, error: 'Con hãy bình tâm chia sẻ từng lời một nhé.' };
  }
  if (ctx.activeSession.confessionTexts.length >= ctx.effectiveMaxTurns && !looksLikePrayerRecitation(clean)) {
    return {
      ok: false,
      error: 'Con đã giãi bày đầy đủ tâm tình. Hãy thành tâm đọc Kinh Sám Hối Cha đã giao để lãnh Phép Xá Giải nhé.'
    };
  }
  return null;
}

/**
 * Processes a private confession message submitted by the active penitent inside the booth.
 * @param {object} ctx - Confessional manager context
 * @param {string} playerId - Active penitent player ID
 * @param {string} [rawMessage=''] - Submitted confession text
 * @returns {Promise<object>} Turn result payload
 */
async function handleConfessionMessage(ctx, playerId, rawMessage = '') {
  const massAbort = await abortIfMassStarted(ctx, playerId);
  if (massAbort) return massAbort;

  const clean = String(rawMessage || '').replace(CONTROL_CHARS_REGEX, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CONFESSION_MSG_LEN);
  const now = Date.now();
  const turnErr = validateConfessionTurn(ctx, playerId, clean, now);
  if (turnErr) return turnErr;

  const currentSession = ctx.activeSession;
  currentSession.inFlightTurn = true;
  try {
    currentSession.lastConfessionMsgAt = now;
    currentSession.lastActivityAt = now;
    currentSession.warnedIdle = false;
    const penitentTurn = { id: `m_${now}_p`, sender: 'penitent', senderLabel: '🙏 Con (Ẩn danh)', text: clean, at: now };
    currentSession.transcript.push(penitentTurn);
    trimTranscriptInPlace(currentSession);

    if (currentSession.hasConfessed && currentSession.penance && !currentSession.penanceCompleted && looksLikePrayerRecitation(clean)) {
      currentSession.inFlightTurn = false;
      return await completePenance(ctx, playerId, { alreadyAppendedPrayerText: true });
    }
    const priestTurn = await appendPriestCounselTurn(ctx, currentSession, clean, now);
    if (ctx.activeSession !== currentSession) {
      return { ok: false, error: 'Phiên xưng tội đã kết thúc.' };
    }
    await persistSessionToDb(ctx, currentSession, 'active');
    if (hasAdminListeners(ctx)) {
      ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
    }
    return {
      ok: true, penitentTurn, priestTurn, penance: currentSession.penance,
      penanceCompleted: currentSession.penanceCompleted, session: buildClientSessionPayload(ctx, currentSession)
    };
  } finally {
    currentSession.inFlightTurn = false;
  }
}

/**
 * Builds and appends the Penance Prayer turn and Sacramental Absolution turn onto `s.transcript`.
 */
function appendPenanceAndAbsolutionTurns(ctx, s, now, alreadyAppendedPrayerText) {
  let prayerTurn = null;
  if (!alreadyAppendedPrayerText) {
    prayerTurn = {
      id: `m_${now}_pray`, sender: 'penitent', senderLabel: `📿 Con đọc ${s.penance.title}`,
      text: `🙏 "${s.penance.prayerText}"`, isPrayer: true,
      voiceRole: s.gender === 'female' ? 'penitent_female' : 'penitent_male',
      spokenText: formatConfessionalTextForSpeech(s.penance.prayerText), at: now
    };
    s.transcript.push(prayerTurn);
  }
  const absolutionTurn = {
    id: `m_${now + ABSOLUTION_TURN_OFFSET_MS}_abs`, sender: 'priest',
    senderLabel: `✟ ${getPriestDisplayName(ctx)} (Phép Xá Giải)`, text: ABSOLUTION_DISPLAY_TEXT,
    isAbsolution: true, voiceRole: 'priest',
    spokenText: formatConfessionalTextForSpeech(ABSOLUTION_DISPLAY_TEXT),
    at: now + ABSOLUTION_TURN_OFFSET_MS
  };
  s.transcript.push(absolutionTurn);
  s.priestAdvices.push('[Phép Xá Giải] Cha tha tội cho con, hãy ra về bình an.');
  return { prayerTurn, absolutionTurn };
}

/**
 * Completes the assigned Penance Prayer and grants sacramental Absolution.
 * @param {object} ctx - Confessional manager context
 * @param {string} playerId - Active penitent player ID
 * @param {{ alreadyAppendedPrayerText?: boolean }} [options] - Recitation options
 * @returns {Promise<object>} Absolution response
 */
async function completePenance(ctx, playerId, { alreadyAppendedPrayerText = false } = {}) {
  const massAbort = await abortIfMassStarted(ctx, playerId);
  if (massAbort) return massAbort;

  const s = ctx.activeSession;
  if (!s || s.playerId !== playerId) {
    return { ok: false, error: 'Phiên xưng tội không còn hiệu lực.' };
  }
  if (!s.hasConfessed || !s.penance) {
    return { ok: false, error: 'Con hãy mở lòng chia sẻ điều muốn xưng tội cùng Cha trước khi đọc kinh đền tội nhé.' };
  }
  if (s.penanceCompleted) {
    return { ok: true, alreadyCompleted: true, session: buildClientSessionPayload(ctx, s) };
  }
  const now = Date.now();
  s.lastActivityAt = now;
  s.warnedIdle = false;
  s.penanceCompleted = true;
  s.absolvedAt = now;
  s.status = 'absolved';

  const { prayerTurn, absolutionTurn } = appendPenanceAndAbsolutionTurns(ctx, s, now, alreadyAppendedPrayerText);
  await persistSessionToDb(ctx, s, 'absolved');
  ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
  return {
    ok: true, prayerTurn, absolutionTurn,
    queueWaitingOutside: ctx.queue.length, session: buildClientSessionPayload(ctx, s)
  };
}

/**
 * Removes a player from the Confessional Booth or waiting queue when they leave or disconnect.
 * @param {object} ctx - Confessional manager context
 * @param {string} playerId - Player ID
 * @param {string} [reason='manual_leave'] - Departure reason
 * @returns {Promise<object>} Leave result
 */
async function leaveBoothOrQueue(ctx, playerId, reason = 'manual_leave') {
  if (!playerId) return { ok: true };
  if (ctx.activeSession && ctx.activeSession.playerId === playerId) {
    await releaseActiveSession(ctx, reason);
    return { ok: true, wasActive: true };
  }
  const qIdx = ctx.queue.findIndex((q) => q.playerId === playerId);
  if (qIdx !== -1) {
    const [removed] = ctx.queue.splice(qIdx, 1);
    const qp = ctx.state.players.get(playerId);
    const exitSpot = qp && !qp.isBot ? clearPlayerConfessionalMask(qp) : null;
    if (removed && removed.socketId) {
      ctx.io.to(removed.socketId).emit('confessional:ticket', {
        status: 'idle', position: 0, queueCount: ctx.queue.length, exitSpot
      });
    }
    broadcastStateUpdates(ctx);
    return { ok: true, wasQueued: true, exitSpot };
  }
  return { ok: true };
}

/**
 * Rebinds a player's socket ID when they reconnect after a brief network drop.
 */
function onPlayerSocketUpdated(ctx, player) {
  if (!player) return;
  if (ctx.activeSession && ctx.activeSession.playerId === player.playerId) {
    ctx.activeSession.socketId = player.socketId;
    ctx.activeSession.nickname = player.nickname;
    if (player.socketId) {
      ctx.io.to(player.socketId).emit('confessional:sessionStarted', {
        fromQueue: false, isResume: true, session: buildClientSessionPayload(ctx, ctx.activeSession)
      });
    }
    ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
    return;
  }
  const qIdx = ctx.queue.findIndex((q) => q.playerId === player.playerId);
  if (qIdx !== -1) {
    ctx.queue[qIdx].socketId = player.socketId;
    ctx.queue[qIdx].nickname = player.nickname;
    if (player.socketId) {
      ctx.io.to(player.socketId).emit('confessional:ticket', {
        status: 'queued', position: qIdx + 1, queueCount: ctx.queue.length, queueSpot: getQueueSpotCoords(qIdx)
      });
    }
    ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
  }
}

/**
 * Allows an Admin to force-release the current booth session if needed.
 */
async function forceReleaseByAdmin(ctx) {
  if (!ctx.activeSession) return { ok: true, released: false };
  await releaseActiveSession(ctx, 'admin_released');
  return { ok: true, released: true };
}

/**
 * Suspends the Confessional Booth and drains the waiting queue when Holy Mass begins.
 */
async function onMassStarted(ctx) {
  const queuedItems = ctx.queue.splice(0, ctx.queue.length);
  for (const item of queuedItems) {
    if (!item) continue;
    const qp = ctx.state.players.get(item.playerId);
    const exitSpot = qp && !qp.isBot ? clearPlayerConfessionalMask(qp) : null;
    if (item.socketId) {
      ctx.io.to(item.socketId).emit('confessional:ticket', {
        status: 'idle', position: 0, queueCount: 0, exitSpot,
        reason: 'mass_started', notice: MASS_CONFESSION_BLOCKED_MSG
      });
    }
  }
  if (ctx.activeSession) {
    await releaseActiveSession(ctx, 'mass_started');
  } else {
    broadcastStateUpdates(ctx);
  }
}

/**
 * Purges in-memory confession buffers when an Admin deletes a specific record or clears all logs.
 */
function purgeSessionMemory(ctx, { sessionKey = '', all = false } = {}) {
  if (!ctx.activeSession) return false;
  const matches = all === true || (Boolean(sessionKey) && ctx.activeSession.sessionKey === String(sessionKey));
  if (!matches) return false;
  const now = Date.now();
  const suffix = crypto.randomBytes(SESSION_TOKEN_BYTES).toString('hex');
  ctx.activeSession.sessionKey = `cf_${now.toString(RADIX_BASE36)}_${suffix}`;
  ctx.activeSession.confessionTexts = [];
  ctx.activeSession.priestAdvices = [];
  ctx.activeSession.transcript = ctx.activeSession.transcript.slice(0, 1);
  ctx.activeSession.hasConfessed = false;
  ctx.activeSession.dbPersisted = false;
  if (hasAdminListeners(ctx)) {
    ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
  }
  return true;
}

/**
 * Appends a Priest reminder turn to `ctx.activeSession` and emits `confessional:priestReminder`.
 */
function emitWatchdogPriestReminder(ctx, idSuffix, text, now) {
  const s = ctx.activeSession;
  if (!s) return;
  const turn = {
    id: `m_${now}_${idSuffix}`, sender: 'priest', senderLabel: `✟ ${getPriestDisplayName(ctx)}`,
    text, voiceRole: 'priest', spokenText: formatConfessionalTextForSpeech(text), at: now
  };
  s.transcript.push(turn);
  trimTranscriptInPlace(s);
  if (s.socketId) ctx.io.to(s.socketId).emit('confessional:priestReminder', { turn });
}

/**
 * Checks inactivity thresholds for an unabsolved session, releasing or reminding as needed.
 */
function checkIdleTimeoutOrReminder(ctx, now, hasQueueWaiting) {
  const s = ctx.activeSession;
  if (!s || s.penanceCompleted) return false;
  const idleElapsedMs = Math.max(0, now - (s.lastActivityAt || s.startedAt || now));
  if (idleElapsedMs >= ctx.effectiveIdleTimeoutMs && (!s.hasConfessed || hasQueueWaiting)) {
    releaseActiveSession(ctx, 'idle_timeout').catch((err) => {
      logServerEvent('warn', 'Confessional idle timeout release failed', { error: err.message });
    });
    return true;
  }
  if (idleElapsedMs >= ctx.effectiveIdleWarnMs && !s.warnedIdle) {
    s.warnedIdle = true;
    emitWatchdogPriestReminder(ctx, 'idlewarn', IDLE_REMINDER_TEXT, now);
  }
  return false;
}

/**
 * Emits a 1-minute remaining time warning before the 5-minute hard session limit expires.
 */
function checkRemainingTimeWarning(ctx, now, remainingMs) {
  const s = ctx.activeSession;
  if (!s || s.warnedTimeLimit || s.penanceCompleted) return;
  const warnThresholdMs = Math.min(WARN_TIME_THRESHOLD_MAX_MS, Math.floor(ctx.sessionMaxMs * WARN_TIME_THRESHOLD_RATIO));
  if (remainingMs > warnThresholdMs) return;

  s.warnedTimeLimit = true;
  const warnSec = Math.max(1, Math.round(remainingMs / MS_PER_SECOND));
  const timeLabel = warnSec >= SECONDS_PER_MINUTE ? `${Math.round(warnSec / SECONDS_PER_MINUTE)} phút` : `${warnSec} giây`;
  const reminderText =
    `⏳ Con ơi, thời gian xưng tội mỗi lượt là 5 phút (còn khoảng ${timeLabel} nữa là hết giờ) để tránh làm anh chị em bên ngoài phải chờ lâu. ` +
    (s.penance
      ? 'Con hãy thành tâm đọc Kinh Sám Hối Cha đã giao để lãnh ơn xá giải trước khi hết giờ nhé 🙏'
      : 'Con hãy tranh thủ thưa điều cần xưng tội và đọc kinh sám hối trước khi hết giờ nhé 🙏');

  emitWatchdogPriestReminder(ctx, 'timewarn', reminderText, now);
}

/**
 * Executes a single periodic watchdog tick for session expiration, post-absolution exit, and idle checks.
 */
function runWatchdogTick(ctx) {
  const s = ctx.activeSession;
  if (!s) return;
  const now = Date.now();
  const hasQueueWaiting = ctx.queue.length > 0;
  const remainingMs = getSessionRemainingMs(s, now);

  if (remainingMs <= 0) {
    releaseActiveSession(ctx, 'max_time_expired').catch((err) => {
      logServerEvent('warn', 'Confessional max time release failed', { error: err.message });
    });
    return;
  }
  if (s.penanceCompleted && s.absolvedAt && hasQueueWaiting && now - s.absolvedAt >= POST_ABSOLUTION_EXIT_DELAY_MS) {
    releaseActiveSession(ctx, 'completed_auto_exit').catch((err) => {
      logServerEvent('warn', 'Confessional post-absolution exit failed', { error: err.message });
    });
    return;
  }
  if (checkIdleTimeoutOrReminder(ctx, now, hasQueueWaiting)) return;
  checkRemainingTimeWarning(ctx, now, remainingMs);

  if (now - ctx.lastAdminTickAt >= ADMIN_LIVE_TICK_INTERVAL_MS) {
    ctx.lastAdminTickAt = now;
    if (hasAdminListeners(ctx)) {
      ctx.io.to('admins').emit('admin:confessionalLive', getAdminLiveState(ctx));
    }
  }
}

/**
 * Clamps and normalizes Confessional session timing options.
 */
function normalizeConfessionalTimings(opts = {}) {
  const sessionMaxMs = Math.max(MIN_SESSION_MAX_MS, Math.round(Number(opts.maxSessionDurationMs) || DEFAULT_MAX_CONFESSION_MS));
  const effectiveIdleWarnMs = Math.max(
    MIN_IDLE_WARN_MS,
    Math.min(Math.round(Number(opts.idleWarnMs) || DEFAULT_IDLE_WARN_MS), Math.floor(sessionMaxMs * IDLE_WARN_MAX_RATIO))
  );
  const effectiveIdleTimeoutMs = Math.max(
    effectiveIdleWarnMs + IDLE_TIMEOUT_EXTRA_MS,
    Math.min(Math.round(Number(opts.idleTimeoutMs) || DEFAULT_IDLE_TIMEOUT_MS), Math.floor(sessionMaxMs * IDLE_TIMEOUT_MAX_RATIO))
  );
  return {
    sessionMaxMs,
    effectiveIdleWarnMs,
    effectiveIdleTimeoutMs,
    effectiveTurnCooldownMs: Math.max(MIN_TURN_COOLDOWN_MS, Math.round(Number(opts.turnCooldownMs) || DEFAULT_TURN_COOLDOWN_MS)),
    effectiveMaxTurns: Math.max(MIN_MAX_TURNS, Math.min(MAX_MAX_TURNS, Math.round(Number(opts.maxTurns) || DEFAULT_MAX_CONFESSION_TURNS))),
    effectiveWatchdogTickMs: Math.max(MIN_WATCHDOG_TICK_MS, Math.round(Number(opts.watchdogTickMs) || DEFAULT_WATCHDOG_TICK_MS))
  };
}

/**
 * Creates a Confessional Booth & 1-by-1 Queue Manager instance.
 */
function createConfessionalManager(options = {}) {
  const timings = normalizeConfessionalTimings(options);
  const ctx = {
    io: options.io, state: options.state, pushRecentEvent: options.pushRecentEvent,
    createOrUpdateConfessionRecord: options.createOrUpdateConfessionRecord,
    onAdminStatsChanged: options.onAdminStatsChanged, ...timings,
    activeSession: null, activeHardLimitTimer: null, lastAdminTickAt: 0, isStopped: false, queue: []
  };

  const watchdogTimer = setInterval(() => runWatchdogTick(ctx), timings.effectiveWatchdogTickMs);
  if (typeof watchdogTimer.unref === 'function') watchdogTimer.unref();

  return {
    BOOTH_WORLD_INFO, PENANCE_PRAYERS, DEFAULT_MAX_CONFESSION_MS, MASS_CONFESSION_BLOCKED_MSG, getQueueSpotCoords,
    getPublicState: () => getPublicState(ctx),
    getAdminLiveState: () => getAdminLiveState(ctx),
    enterOrQueue: (player, opts) => enterOrQueue(ctx, player, opts),
    handleConfessionMessage: (playerId, msg) => handleConfessionMessage(ctx, playerId, msg),
    completePenance: (playerId, opts) => completePenance(ctx, playerId, opts),
    leaveBoothOrQueue: (playerId, reason) => leaveBoothOrQueue(ctx, playerId, reason),
    onPlayerRemoved: (playerId) => leaveBoothOrQueue(ctx, playerId, 'player_disconnected'),
    onPlayerSocketUpdated: (player) => onPlayerSocketUpdated(ctx, player),
    forceReleaseByAdmin: () => forceReleaseByAdmin(ctx),
    onMassStarted: () => onMassStarted(ctx),
    onMassEnded: () => broadcastStateUpdates(ctx),
    purgeSessionMemory: (opts) => purgeSessionMemory(ctx, opts),
    isAllowedConfessionalSpeech: (playerId, rawText) => checkAllowedConfessionalSpeech(ctx.activeSession, playerId, rawText),
    stop: () => {
      ctx.isStopped = true;
      clearHardLimitTimer(ctx);
      clearInterval(watchdogTimer);
    }
  };
}

/**
 * Factory function creating the Confessional Domain System.
 */
function createConfessionalSystem(deps = {}) {
  const baseApi = {
    BOOTH_WORLD_INFO, PENANCE_PRAYERS, DEFAULT_MAX_CONFESSION_MS, MASS_CONFESSION_BLOCKED_MSG,
    getQueueSpotCoords, generatePastoralCounsel, createConfessionalManager
  };
  return deps && deps.io && deps.state ? { ...baseApi, ...createConfessionalManager(deps) } : baseApi;
}

sessionManager.createConfessionalManager = createConfessionalManager;
sessionManager.handleConfessionMessage = handleConfessionMessage;
sessionManager.completePenance = completePenance;
sessionManager.leaveBoothOrQueue = leaveBoothOrQueue;

module.exports = {
  createConfessionalSystem, createConfessionalManager, BOOTH_WORLD_INFO, PENANCE_PRAYERS,
  DEFAULT_MAX_CONFESSION_MS, MASS_CONFESSION_BLOCKED_MSG, getQueueSpotCoords, generatePastoralCounsel,
  normalizeConfessionForCacheKey, matchSensitiveConfessionGuardrail, renderCachedCounselTemplate, generatePriestCounselWithCache
};
