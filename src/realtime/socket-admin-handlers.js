/**
 * Holy Mass 15-rite liturgical step engine, automatic schedule ticker,
 * and authenticated Admin Socket.IO command handlers (`admin:*`).
 *
 * Responsibilities:
 * 1. Orchestrates real-time progression through the 15 Catholic Mass rites:
 *    - Introit, Penitential Act, Gloria, Collect
 *    - First Reading, Responsorial Psalm, Gospel Acclamation, Gospel, Homily, Creed, Prayer of the Faithful
 *    - Offertory, Eucharistic Prayer & Consecration, Communion Rite
 *    - Concluding Rite & Dismissal
 * 2. Refines uncached TTS dialogue durations dynamically from MP3 frame measurements
 *    so step transitions wait for the Celebrant Priest and Lector audio to finish cleanly.
 * 3. Runs a 1-second schedule ticker emitting 5-minute and 1-minute pre-Mass tower bell
 *    announcements and triggering scheduled Masses automatically in Asia/Ho_Chi_Minh timezone.
 * 4. Handles authenticated `admin:*` Socket.IO commands for settings updates, hymn track
 *    switching, player moderation, church-wide announcements, and Confessional overrides.
 *
 * All public functions in this module operate on the shared `state` singleton from
 * `./room-state` and broadcast updates over the bound Socket.IO instance.
 * Liturgical step timers are automatically cleared on server shutdown or manual reset.
 * Scheduled Mass evaluations use Asia/Ho_Chi_Minh wall-clock timestamps.
 *
 * @module src/realtime/socket-admin-handlers
 */
'use strict';

const { savePersistedSettings, saveAppStateJson, saveWebChatMessage } = require('../infra/db');
const { exportMassRandomHistory, buildMassSessionRites } = require('../services/liturgy');
const { getCachedDialogueDurationMs, measureDialogueDurationMs, prewarmDialogueTurns } = require('../services/tts');
const { requireSocketAdmin } = require('../services/auth');
const { getTrackFileName } = require('../utils/path-security');
const {
  getMusicPlaylistCached, getMusicPlaylistFastSync, selectPlaylistTrack, computeNextScheduledMass
} = require('../config/music-catalog');
const {
  MASS_TAIL_PAUSE_MS, MASS_MIN_EXACT_DURATION_MS, MASS_MIN_STEP_DURATION_MS, MASS_DEFAULT_STEP_DURATION_MS,
  MASS_POST_HYMN_MIN_DELAY_MS, MASS_DEFAULT_POST_HYMN_DELAY_MS, MASS_REFINED_REMAINING_MIN_MS,
  MASS_REFINED_DIFF_THRESHOLD_MS, MASS_COUNTDOWN_5M_UPPER_MS, MASS_COUNTDOWN_5M_LOWER_MS,
  MASS_COUNTDOWN_1M_UPPER_MS, MASS_COUNTDOWN_1M_LOWER_MS, MASS_AUTO_TRIGGER_UPPER_MS,
  MASS_AUTO_TRIGGER_LOWER_MS, MASS_SCHEDULE_5M_SKIP_SEC, MASS_SCHEDULE_1M_SKIP_SEC
} = require('../config/server-constants');
const { sanitizeSettings } = require('../http/validators');
const { registerAllowedPublicTtsText } = require('../http/routes/tts-routes');
const { emitDonationsUpdated } = require('../http/routes/donations-routes');
const {
  state, getRoomContext, isServerReady, pushRecentEvent, broadcastSettingsUpdated,
  broadcastOnlineStats, serializeMassState, invalidatePublicRoomSnapshot
} = require('./room-state');
const { notifyWaitingQueuePositions, processWaitingQueue, removePlayerImmediate } = require('./queue-manager');
/** Bounds for custom Mass countdown and Admin announcement messages */
const MIN_COUNTDOWN_SEC = 5;
const MAX_COUNTDOWN_SEC = 3600;
const DEFAULT_COUNTDOWN_SEC = 60;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;
const MAX_ADMIN_ANNOUNCEMENT_LEN = 200;
const TIME_OVERRIDE_LABELS = {
  auto: '🔄 Chu kỳ Ngày & Đêm Tự Động (1 giờ = 1 ngày đêm)',
  day: '☀️ Luôn Ban Ngày',
  sunset: '🌇 Luôn Hoàng Hôn',
  night: '🌙 Luôn Đêm Bêlem (Đèn nháy rực rỡ)'
};
let massStepTimer = null;
let activeMassStepToken = 0;
let massScheduleInterval = null;

/** Invokes an optional Socket.IO acknowledgement callback */
function replyAck(ack, payload) {
  if (typeof ack === 'function') ack(payload);
}
/** Swallows non-critical background promise rejections while keeping linting clean */
function ignoreNonCriticalError(err) {
  return Boolean(err);
}
/** Cancels any active Holy Mass step progression timer and increments the step token */
function clearMassTimers() {
  activeMassStepToken++;
  if (massStepTimer) {
    clearTimeout(massStepTimer);
    massStepTimer = null;
  }
}
/** Broadcasts the current Holy Mass state (`church:massState`) to all connected clients */
function broadcastMassState(extra = {}) {
  const { io } = getRoomContext();
  if (io) io.emit('church:massState', { ...serializeMassState(), ...extra });
}
/** Recomputes the next scheduled Mass timestamp and broadcasts if changed or forced */
function refreshMassScheduleState(emitUpdate = false) {
  const next = computeNextScheduledMass(state.mass, state.settings, Date.now());
  const changed = state.mass.nextScheduledAtMs !== next.targetAtMs || state.mass.nextScheduledTimeStr !== next.timeStr;
  state.mass.nextScheduledAtMs = next.targetAtMs;
  state.mass.nextScheduledTimeStr = next.timeStr;
  if (emitUpdate || changed) broadcastMassState();
}
/** Pre-warms TTS audio buffers for the next upcoming spoken rite in the active Mass session */
function prewarmNextSpokenRite(rites, currentIdx, priestStyle) {
  for (let nextIdx = currentIdx + 1; nextIdx < rites.length; nextIdx++) {
    const nextRite = rites[nextIdx];
    if (nextRite && !nextRite.hymnSlot && Array.isArray(nextRite.dialogue) && nextRite.dialogue.length > 0) {
      prewarmDialogueTurns(nextRite.dialogue, priestStyle);
      break;
    }
  }
}

/** Computes initial step duration and checks if exact MP3 frame timing is already cached */
function resolveInitialStepDuration(rite, spokenDialogue, priestStyle, postHymnDelayMs) {
  const estMs = Number(rite.estimatedDurationMs) || MASS_DEFAULT_STEP_DURATION_MS;
  let durationMs = Math.max(MASS_MIN_STEP_DURATION_MS, estMs);
  let hasExactDuration = Boolean(rite.hymnSlot) || spokenDialogue.length === 0;
  if (!hasExactDuration) {
    const cachedExactMs = getCachedDialogueDurationMs(spokenDialogue, {
      priestStyle, postHymnDelayMs, tailPauseMs: MASS_TAIL_PAUSE_MS
    });
    if (Number.isFinite(cachedExactMs) && cachedExactMs >= MASS_MIN_EXACT_DURATION_MS) {
      durationMs = cachedExactMs;
      hasExactDuration = true;
    }
  }
  return { durationMs, hasExactDuration };
}

/** Asynchronously measures uncached TTS dialogue duration and refines the active step timer */
function refineUncachedStepDuration({ stepToken, stepIdx, spokenDialogue, priestStyle, postHymnDelayMs }) {
  measureDialogueDurationMs(spokenDialogue, { priestStyle, postHymnDelayMs, tailPauseMs: MASS_TAIL_PAUSE_MS })
    .then((exactDurationMs) => {
      const stillCurrent =
        Number.isFinite(exactDurationMs) && stepToken === activeMassStepToken &&
        state.mass.active && state.mass.stepIndex === stepIdx;
      if (!stillCurrent) return;
      const elapsedMs = Math.max(0, Date.now() - state.mass.stepStartedAt);
      const remainingMs = Math.max(MASS_REFINED_REMAINING_MIN_MS, exactDurationMs - elapsedMs);
      const effectiveTotalMs = Math.max(exactDurationMs, elapsedMs + remainingMs);
      if (Math.abs(effectiveTotalMs - state.mass.stepDurationMs) < MASS_REFINED_DIFF_THRESHOLD_MS) return;

      if (massStepTimer) clearTimeout(massStepTimer);
      state.mass.stepDurationMs = effectiveTotalMs;
      massStepTimer = setTimeout(() => applyMassStep(stepIdx + 1), remainingMs);
      broadcastMassState({ stepChanged: false, durationRefined: true });
    })
    .catch((err) => {
      ignoreNonCriticalError(err);
    });
}

/** Copies rite fields onto `state.mass` for the active liturgical step */
function assignRiteStepState(rite, stepIdx, totalSteps, spokenDialogue, postHymnDelayMs, durationMs) {
  Object.assign(state.mass, {
    active: true, stepIndex: stepIdx, totalSteps,
    riteId: rite.id, sectionTitle: rite.sectionTitle, riteTitle: rite.riteTitle,
    subtitle: rite.subtitle, congregationResponse: rite.congregationResponse, posture: rite.posture,
    priestStation: rite.priestStation, priestGesture: rite.priestGesture,
    lectorStation: rite.lectorStation || 'sanctuary_side', lectorGesture: rite.lectorGesture || 'folded_hands',
    lectorRoleLabel: rite.lectorRoleLabel || '📖 Người Phục Vụ',
    altarEffect: rite.altarEffect, bell: rite.bell, massHymn: rite.resolvedHymn || null,
    dialogue: spokenDialogue, postHymnDelayMs, stepStartedAt: Date.now(), stepDurationMs: durationMs
  });
}

/** Applies a single liturgical rite step (`0..totalSteps-1`) to `state.mass` and schedules the next step */
function applyMassStep(stepIdx) {
  clearMassTimers();
  const stepToken = activeMassStepToken;
  const rites = Array.isArray(state.mass.activeRites) ? state.mass.activeRites : [];
  if (stepIdx < 0 || stepIdx >= rites.length) return stopCatholicMass('completed');

  const prevWasHymn = Boolean(stepIdx > 0 && rites[stepIdx - 1] && rites[stepIdx - 1].hymnSlot);
  const rite = rites[stepIdx];
  const voiceAllowed = state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false;
  const spokenDialogue = voiceAllowed && Array.isArray(rite.dialogue) ? rite.dialogue : [];
  const priestStyle = state.settings.massPriestVoiceStyle || 'warm_baritone';
  const rawDelay = Number(rite.postHymnDelayMs);
  const postHymnDelayMs = prevWasHymn
    ? Math.max(MASS_POST_HYMN_MIN_DELAY_MS, rawDelay || MASS_POST_HYMN_MIN_DELAY_MS)
    : rawDelay || MASS_DEFAULT_POST_HYMN_DELAY_MS;

  const { durationMs, hasExactDuration } = resolveInitialStepDuration(rite, spokenDialogue, priestStyle, postHymnDelayMs);
  if (voiceAllowed) prewarmNextSpokenRite(rites, stepIdx, priestStyle);

  assignRiteStepState(rite, stepIdx, rites.length, spokenDialogue, postHymnDelayMs, durationMs);
  broadcastMassState({ stepChanged: true, dialogue: spokenDialogue, postHymnDelayMs });
  pushRecentEvent('mass', `✟ [Thánh Lễ ${stepIdx + 1}/${rites.length}] ${rite.sectionTitle}: ${rite.riteTitle}`);

  massStepTimer = setTimeout(() => applyMassStep(stepIdx + 1), durationMs);
  if (!hasExactDuration) {
    refineUncachedStepDuration({ stepToken, stepIdx, spokenDialogue, priestStyle, postHymnDelayMs });
  }
}

/** Registers all liturgical dialogue phrases in the TTS allowlist and prewarms synthesis */
function prewarmSessionDialogues(rites) {
  const allSessionTurns = [];
  for (const r of rites) {
    for (const t of (r && r.dialogue) || []) {
      if (t && t.text) registerAllowedPublicTtsText(t.text);
      allSessionTurns.push(t);
    }
  }
  if (state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false) {
    prewarmDialogueTurns(allSessionTurns, state.settings.massPriestVoiceStyle || 'warm_baritone');
  }
}

/** Starts a full 15-rite Catholic Mass session (`manual` or `scheduled`) */
function startCatholicMass(triggerReason = 'manual') {
  clearMassTimers();
  state.mass.customTargetAtMs = null;
  state.mass.startedAt = Date.now();
  state.mass.sessionCounter = (Number(state.mass.sessionCounter) || 0) + 1;

  const session = buildMassSessionRites({ settings: state.settings, playlist: getMusicPlaylistFastSync() });
  Object.assign(state.mass, {
    activeRites: session.rites, liturgySetId: session.liturgySetId, liturgyThemeTitle: session.liturgyThemeTitle,
    firstReadingTitle: session.firstReadingTitle || '', psalmTitle: session.psalmTitle || '',
    gospelSummary: session.gospelSummary || '', selectedHymns: session.selectedHymns || null,
    totalSteps: session.rites.length
  });

  saveAppStateJson('mass_random_history_v1', exportMassRandomHistory()).catch((err) => {
    ignoreNonCriticalError(err);
  });
  prewarmSessionDialogues(session.rites);
  refreshMassScheduleState(false);

  const label = triggerReason === 'scheduled' ? 'theo lịch hẹn giờ' : 'theo lệnh Admin';
  const massTitle = state.settings.massTitle || 'THÁNH LỄ CẦU BÌNH AN';
  pushRecentEvent('mass', `🔔 Bắt đầu ${massTitle} (${label}) • Chủ đề: ${session.liturgyThemeTitle} • Bài Đọc I: ${session.firstReadingTitle} • Đáp Ca: ${session.psalmTitle}`);
  const { io, confessionalManager } = getRoomContext();
  if (io) {
    io.emit('church:massAnnouncement', {
      type: 'mass_started', title: massTitle,
      message: `🔔 ${massTitle} BẮT ĐẦU (${session.liturgyThemeTitle}) — Mời cộng đoàn cùng hiệp thông tham dự`,
      bell: 'none', ttsText: ''
    });
  }

  applyMassStep(0);
  invalidatePublicRoomSnapshot();
  if (confessionalManager) {
    confessionalManager.onMassStarted().catch((err) => {
      ignoreNonCriticalError(err);
    });
  }
}

/** Advances to the next rite step in the active Mass, or starts Mass if inactive */
function advanceMassStep() {
  if (!state.mass.active) return startCatholicMass('manual');
  applyMassStep(state.mass.stepIndex + 1);
}

/** Stops the active Catholic Mass and resets liturgical station states */
function stopCatholicMass(reason = 'stopped') {
  clearMassTimers();
  const wasActive = state.mass.active;
  Object.assign(state.mass, {
    active: false, activeRites: [], stepIndex: -1, riteId: '', sectionTitle: '', riteTitle: '',
    subtitle: '', congregationResponse: '', posture: 'sit', priestStation: 'hidden',
    priestGesture: 'folded_hands', lectorStation: 'hidden', lectorGesture: 'folded_hands',
    lectorRoleLabel: '📖 Người Phục Vụ', altarEffect: 'none', bell: 'none', massHymn: null,
    dialogue: [], postHymnDelayMs: 0, startedAt: null, stepStartedAt: null, stepDurationMs: 0
  });
  refreshMassScheduleState(false);
  broadcastMassState({ ended: true, reason });
  invalidatePublicRoomSnapshot();
  const { confessionalManager } = getRoomContext();
  if (confessionalManager) confessionalManager.onMassEnded();
  if (wasActive) {
    const doneMsg = '✨ Đã hoàn tất trọn vẹn Thánh Lễ — Tạ ơn Chúa!';
    pushRecentEvent('mass', reason === 'completed' ? doneMsg : '⏹️ Đã kết thúc nghi thức Thánh Lễ');
  }
}

/** Emits a pre-Mass tower bell announcement and registers its optional spoken TTS prompt */
function emitPreMassScheduleNotice(type, message, spokenPrompt) {
  const voiceAllowed = state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false;
  const ttsText = voiceAllowed ? spokenPrompt : '';
  if (ttsText) registerAllowedPublicTtsText(ttsText);
  const { io } = getRoomContext();
  if (io) {
    io.emit('church:massAnnouncement', {
      type, title: state.settings.massTitle || 'THÁNH LỄ CẦU BÌNH AN', message, bell: 'tower_pre_mass', ttsText
    });
  }
}

/** Schedules a custom pre-Mass countdown in `seconds` and rings the tower bell */
function scheduleMassInSeconds(seconds = DEFAULT_COUNTDOWN_SEC) {
  const sec = Math.max(MIN_COUNTDOWN_SEC, Math.min(MAX_COUNTDOWN_SEC, Number(seconds) || DEFAULT_COUNTDOWN_SEC));
  const targetMs = Date.now() + sec * MS_PER_SECOND;
  state.mass.customTargetAtMs = targetMs;
  state.mass.announced5MinForAt = sec <= MASS_SCHEDULE_5M_SKIP_SEC ? targetMs : null;
  state.mass.announced1MinForAt = sec <= MASS_SCHEDULE_1M_SKIP_SEC ? targetMs : null;
  refreshMassScheduleState(true);

  const msg = `🔔 Thông báo: ${state.settings.massTitle || 'Thánh Lễ'} sẽ bắt đầu sau ${sec} giây (${state.mass.nextScheduledTimeStr})`;
  pushRecentEvent('mass', msg);
  const durationLabel = sec >= SECONDS_PER_MINUTE ? `${Math.round(sec / SECONDS_PER_MINUTE)} phút` : `${sec} giây`;
  emitPreMassScheduleNotice('pre_mass_notice', msg, `Xin cộng đoàn chuẩn bị tâm hồn, Thánh Lễ sẽ bắt đầu sau ${durationLabel}.`);
}

/** Evaluates the 1-second schedule tick to emit 5m/1m notices and auto-start Mass on time */
function evaluateMassScheduleTick() {
  if (!isServerReady() || state.mass.active) return;
  const now = Date.now();
  const next = computeNextScheduledMass(state.mass, state.settings, now);
  const schedChanged = state.mass.nextScheduledAtMs !== next.targetAtMs || state.mass.nextScheduledTimeStr !== next.timeStr;
  state.mass.nextScheduledAtMs = next.targetAtMs;
  state.mass.nextScheduledTimeStr = next.timeStr;
  if (schedChanged) broadcastMassState();
  if (!next.targetAtMs) return;

  const diffMs = next.targetAtMs - now;
  if (diffMs <= MASS_COUNTDOWN_5M_UPPER_MS && diffMs > MASS_COUNTDOWN_5M_LOWER_MS && state.mass.announced5MinForAt !== next.targetAtMs) {
    state.mass.announced5MinForAt = next.targetAtMs;
    const msg5m = `🔔 THÔNG BÁO: ${state.settings.massTitle} sẽ bắt đầu lúc ${next.timeStr} (còn 5 phút)`;
    const tts5m = `Xin thông báo cùng cộng đoàn, Thánh Lễ sẽ bắt đầu lúc ${next.timeStr}, còn 5 phút nữa.`;
    emitPreMassScheduleNotice('pre_mass_5m', msg5m, tts5m);
  }
  if (diffMs <= MASS_COUNTDOWN_1M_UPPER_MS && diffMs > MASS_COUNTDOWN_1M_LOWER_MS && state.mass.announced1MinForAt !== next.targetAtMs) {
    state.mass.announced1MinForAt = next.targetAtMs;
    const msg1m = `🔔 SẮP ĐẾN GIỜ LỄ (${next.timeStr}): Còn 1 phút nữa Cha Chủ Tế sẽ bắt đầu Thánh Lễ`;
    emitPreMassScheduleNotice('pre_mass_1m', msg1m, 'Xin cộng đoàn ổn định tâm hồn, Thánh Lễ sẽ bắt đầu sau một phút nữa.');
  }
  if (diffMs <= MASS_AUTO_TRIGGER_UPPER_MS && diffMs >= MASS_AUTO_TRIGGER_LOWER_MS && state.mass.lastAutoTriggeredKey !== `${next.targetAtMs}`) {
    state.mass.lastAutoTriggeredKey = `${next.targetAtMs}`;
    state.mass.customTargetAtMs = null;
    startCatholicMass('scheduled');
  }
}

/** Starts the 1-second Holy Mass schedule ticker interval */
function startMassScheduleTicker() {
  if (!massScheduleInterval) {
    massScheduleInterval = setInterval(evaluateMassScheduleTick, MS_PER_SECOND);
    if (typeof massScheduleInterval.unref === 'function') massScheduleInterval.unref();
  }
}
/** Stops the Holy Mass schedule ticker and any active step timers during server shutdown */
function stopMassScheduleTicker() {
  if (massScheduleInterval) {
    clearInterval(massScheduleInterval);
    massScheduleInterval = null;
  }
  clearMassTimers();
}
/** Broadcasts track changes when `currentTrackFile` is modified via `admin:updateSettings` */
async function notifyAdminTrackSettingChanged(newTrackFile) {
  const playlist = await getMusicPlaylistCached();
  const chosen = playlist.find((t) => getTrackFileName(t) === newTrackFile);
  const title = (chosen && chosen.title) || newTrackFile;
  const { io } = getRoomContext();
  if (io) io.emit('church:trackChanged', { filename: newTrackFile, title });
  pushRecentEvent('music', `🎵 Admin đã đổi nhạc Thánh Ca sang: "${title}"`);
}
/** Handles `admin:updateSettings` to persist and broadcast updated church settings */
async function handleAdminUpdateSettings(socket, partial = {}, ack) {
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    const prevTrack = state.settings.currentTrackFile;
    const prevTimeMode = state.settings.timeOverrideMode || 'auto';
    const prevDonationVis = `${state.settings.donationEnabled}:${state.settings.donationShowAmount}`;
    state.settings = sanitizeSettings(partial, state.settings);
    await savePersistedSettings(state.settings);
    const { aiDirector } = getRoomContext();
    if (aiDirector) aiDirector.syncAmbientBots();
    invalidatePublicRoomSnapshot();
    broadcastSettingsUpdated();

    if (state.settings.timeOverrideMode !== prevTimeMode) {
      const modeLabel = TIME_OVERRIDE_LABELS[state.settings.timeOverrideMode] || TIME_OVERRIDE_LABELS.auto;
      pushRecentEvent('admin', `🌤️ Admin đã chuyển thời gian Nhà Thờ sang: ${modeLabel}`);
    }
    if (`${state.settings.donationEnabled}:${state.settings.donationShowAmount}` !== prevDonationVis) {
      await emitDonationsUpdated({ newlyApproved: null });
    }
    if (!processWaitingQueue()) {
      notifyWaitingQueuePositions();
      broadcastOnlineStats();
    }
    if (state.settings.currentTrackFile && state.settings.currentTrackFile !== prevTrack) {
      await notifyAdminTrackSettingChanged(state.settings.currentTrackFile);
    }
    refreshMassScheduleState(true);
    replyAck(ack, { ok: true, savedAt: Date.now(), settings: state.settings });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Handles `admin:changeTrack` to switch the active hymn track */
async function handleAdminChangeTrack(socket, payload = {}, ack) {
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    const playlist = await getMusicPlaylistCached();
    const chosen = selectPlaylistTrack(playlist, state.settings.currentTrackFile, {
      direction: payload.direction || 'next', requestedFile: getTrackFileName(payload)
    });
    if (!chosen) return replyAck(ack, { ok: false, error: 'Kho nhạc đang trống' });
    const chosenFile = getTrackFileName(chosen);
    state.settings.currentTrackFile = chosenFile;
    await savePersistedSettings(state.settings);
    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) io.emit('church:trackChanged', { filename: chosenFile, title: chosen.title });
    broadcastSettingsUpdated();
    pushRecentEvent('music', `🎵 Admin đã đổi nhạc Thánh Ca sang: "${chosen.title}"`);
    replyAck(ack, { ok: true, track: chosen });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Handles `admin:kickPlayer` to remove a player from the Cathedral */
async function handleAdminKickPlayer(socket, { playerId } = {}, ack) {
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    if (!playerId) return replyAck(ack, { ok: false, error: 'Thiếu playerId' });
    const target = state.players.get(playerId);
    const { io } = getRoomContext();
    if (target && target.socketId && io) {
      io.to(target.socketId).emit('church:kicked', { message: 'Quản trị viên đã mời bạn rời khỏi phòng Nhà Thờ.' });
    }
    replyAck(ack, { ok: removePlayerImmediate(playerId, { walkOut: true, reason: 'kicked' }) });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Handles `admin:kickAndBanPlayer` to kick a player and ban their IP hash */
async function handleAdminKickAndBanPlayer(socket, { playerId, reason } = {}, ack) {
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    if (!playerId) return replyAck(ack, { ok: false, error: 'Thiếu playerId' });
    const target = state.players.get(playerId);
    if (!target || target.isBot) return replyAck(ack, { ok: false, error: 'Không tìm thấy người chơi' });
    const ipHash = target.ipHash || '';
    if (!ipHash) return replyAck(ack, { ok: false, error: 'Không có IP hash' });

    const { createIpBan } = require('../infra/db');
    await createIpBan(ipHash, reason || 'Chặn bởi Admin', 'admin');

    const { io } = getRoomContext();
    if (target.socketId && io) {
      io.to(target.socketId).emit('church:kicked', { message: 'IP của bạn đã bị chặn bởi Quản trị viên.' });
    }
    const kicked = removePlayerImmediate(playerId, { walkOut: true, reason: 'banned' });
    pushRecentEvent('admin', `🚫 Admin chặn IP + mời ra: ${target.nickname} (${ipHash.slice(0, 8)}...)`);
    replyAck(ack, { ok: kicked, ipHash });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Handles `admin:broadcastAnnouncement` to send a church-wide banner and system chat message */
async function handleAdminBroadcastAnnouncement(socket, { message, bell = 'altar' } = {}, ack) {
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    const clean = String(message || '').trim().slice(0, MAX_ADMIN_ANNOUNCEMENT_LEN);
    if (!clean) return replyAck(ack, { ok: false });
    const saved = await saveWebChatMessage({
      playerId: 'system_church', nickname: '⛪ Thông Báo Nhà Thờ', gender: 'male', outfitId: 0, message: clean, msgType: 'system'
    });
    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:chatMessage', saved);
      io.emit('church:massAnnouncement', {
        type: 'admin_notice', title: state.settings.churchTitle, message: `🔔 ${clean}`, bell, ttsText: ''
      });
    }
    pushRecentEvent('admin', `📢 Thông báo toàn nhà thờ: "${clean}"`);
    replyAck(ack, { ok: true });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Wraps a simple authenticated Admin socket command handler */
async function invokeSimpleAdminCommand(socket, payloadOrAck, maybeAck, actionFn) {
  const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
  try {
    if (!(await requireSocketAdmin(socket, ack))) return;
    const res = await actionFn(payloadOrAck);
    replyAck(ack, res || { ok: true });
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || String(err) });
  }
}
/** Registers all `admin:*` Socket.IO event listeners on a socket */
function registerSocketAdminHandlers(socket) {
  socket.on('admin:updateSettings', (p, a) => handleAdminUpdateSettings(socket, p, a));
  socket.on('admin:changeTrack', (p, a) => handleAdminChangeTrack(socket, p, a));
  socket.on('admin:kickPlayer', (p, a) => handleAdminKickPlayer(socket, p, a));
  socket.on('admin:kickAndBanPlayer', (p, a) => handleAdminKickAndBanPlayer(socket, p, a));
  socket.on('admin:broadcastAnnouncement', (p, a) => handleAdminBroadcastAnnouncement(socket, p, a));
  socket.on('admin:startMass', (p, a) => invokeSimpleAdminCommand(socket, p, a, () => startCatholicMass('manual')));
  socket.on('admin:nextMassStep', (p, a) => invokeSimpleAdminCommand(socket, p, a, () => advanceMassStep()));
  socket.on('admin:stopMass', (p, a) => invokeSimpleAdminCommand(socket, p, a, () => stopCatholicMass('admin_stopped')));
  socket.on('admin:scheduleMassCountdown', (p, a) => invokeSimpleAdminCommand(socket, p, a, (payload) => {
    scheduleMassInSeconds(payload && typeof payload === 'object' ? payload.seconds ?? DEFAULT_COUNTDOWN_SEC : DEFAULT_COUNTDOWN_SEC);
  }));
  socket.on('admin:ringTowerBell', (p, a) => invokeSimpleAdminCommand(socket, p, a, () => {
    const msg = '🔔 Đại Hồng Chung trên hai Tháp Chuông Nhà Thờ đang ngân vang!';
    pushRecentEvent('mass', msg);
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:massAnnouncement', {
        type: 'tower_bell_ring', title: state.settings.churchTitle || 'ĐẠI HỒNG CHUNG NHÀ THỜ',
        message: msg, bell: 'tower_pre_mass', ttsText: ''
      });
    }
  }));
  socket.on('admin:forceReleaseConfessional', (p, a) => invokeSimpleAdminCommand(socket, p, a, () => {
    const { confessionalManager } = getRoomContext();
    return confessionalManager ? confessionalManager.forceReleaseByAdmin() : { ok: false };
  }));
}

module.exports = {
  clearMassTimers, broadcastMassState, refreshMassScheduleState, applyMassStep,
  startCatholicMass, advanceMassStep, stopCatholicMass, scheduleMassInSeconds,
  startMassScheduleTicker, stopMassScheduleTicker, registerSocketAdminHandlers
};
