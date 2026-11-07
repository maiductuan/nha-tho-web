/**
 * Holy Mass Liturgical HUD, Server Settings Sync, Day/Night & Bell Tower Badge,
 * and Santa Sky Event Announcements.
 *
 * Key responsibilities:
 * - Synchronizes server settings (`applySettingsToClient`) across the 3D Cathedral time mode,
 *   room capacity limits, church title, and liturgical audio engine.
 * - Updates the top-left Day/Night, Bell Tower, and Santa Sky HUD badge (`syncDayNightHudBadge`)
 *   and announces Santa Claus flying across the Cathedral square (`announceSantaSkyAppearance`).
 * - Renders the live Holy Mass Liturgical HUD card, progress bar, posture badge, and
 *   countdown banner (`renderMassHudTick`, `applyMassStateUpdate`).
 * - Synchronizes 3D Priest/Lector liturgy states, parishioner postures, hymn audio,
 *   and turn-by-turn liturgical voice dialogue.
 *
 * @module public/js/ui/mass-liturgy-ui
 */

import { STORAGE_KEYS, UI_CONFIG } from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom, showCenterToast } from '../core/dom-registry.js';
import { writeStorageItem } from '../core/profile-storage.js';
import { getLocalEntry } from '../core/remote-players.js';

const MS_PER_SEC = 1000;
const SEC_PER_MIN = 60;
const SEC_PER_HOUR = 3600;
const PAD_DIGITS = 2;
const HOURS_ON_CLOCK_FACE = 12;
const DEFAULT_MUSIC_VOL = 0.42;
const DEFAULT_BELL_VOL = 0.65;
const DEFAULT_TTS_VOL = 0.88;
const DEFAULT_TRACK_FILE = 'ave-maria-piano.mp3';
const DEFAULT_MASS_TIME_STR = '17:30';
const MIDNIGHT_BELL_LABEL = 'Chuông Nửa Đêm (12 tiếng)';

const TIME_OVERRIDE_TOASTS = {
  auto: '🔄 Admin đã đặt thời gian Nhà Thờ: Chu kỳ Ngày & Đêm Tự Động',
  day: '☀️ Admin đã chuyển không gian Nhà Thờ sang: Ban Ngày',
  sunset: '🌇 Admin đã chuyển không gian Nhà Thờ sang: Hoàng Hôn',
  night: '🌙 Admin đã chuyển không gian Nhà Thờ sang: Đêm Bêlem (Đèn nháy rực rỡ)'
};

const POSTURE_NAMES = { sit: 'Ngồi', stand: 'Đứng', kneel: 'Quỳ' };
const TURN_ROLE_ICONS = { congregation: '👥', lector: '📖', priest: '✟' };

/**
 * Returns true if Holy Mass is currently being celebrated on the Sanctuary Altar.
 *
 * @returns {boolean} True when Mass is active
 */
export function isMassCurrentlyActive() {
  return Boolean(state.currentMassState?.active || state.publicConfessionalState.massActive);
}

/**
 * Synchronizes the collapsed/expanded visual state of the Holy Mass subtitle card.
 */
export function syncMassCardCollapseUi() {
  const collapsed = Boolean(state.massCardCollapsed);
  document.body.classList.toggle('is-mass-card-collapsed', collapsed);
  if (!dom.massLiturgyCardEl) return;
  dom.massLiturgyCardEl.classList.toggle('is-collapsed', collapsed);
  if (dom.btnMassCardToggle) {
    dom.btnMassCardToggle.textContent = collapsed ? '▾' : '▴';
    dom.btnMassCardToggle.title = collapsed ? 'Mở phụ đề Thánh Lễ' : 'Thu gọn phụ đề Thánh Lễ';
  }
}

/**
 * Computes the acoustic volume multiplier for the Twin Bell Towers based on player Z position.
 *
 * @returns {number} Volume scale multiplier
 */
export function computeBellTowerVolumeScale() {
  const local = getLocalEntry();
  const pz = local?.char?.group?.position?.z;
  if (!Number.isFinite(pz)) return 1;
  return pz > WAYPOINT_BOUNDS.BELL_COURTYARD_Z ? UI_CONFIG.BELL_VOL_COURTYARD : UI_CONFIG.BELL_VOL_NAVE;
}

const SANTA_COURTYARD_TOAST = '🎅 Ho Ho Ho! Ông Già Noel cưỡi đàn tuần lộc vừa xuất hiện trên bầu trời Quảng Trường — hãy ngước lên xem!';
const SANTA_NAVE_TOAST = '🎅 Chuông tuần lộc ngân vang! Ông Già Noel vừa xuất hiện trên bầu trời Quảng Trường — mau đi ra sân hoặc bấm [Ra Hang Đá] để ngắm!';
const SANTA_CHAT_MSG = '🎅 Ông Già Noel cưỡi đàn tuần lộc vừa xuất hiện trên bầu trời Quảng Trường! Mọi người hãy bước ra sân Hang Đá Bêlem để chiêm ngưỡng nhé.';

/** Announces Santa Claus and his reindeer sleigh appearing in the sky above the courtyard. */
export function announceSantaSkyAppearance() {
  if (!state.hasJoined) return;
  const now = Date.now();
  if (now - state.lastSantaAnnouncedAt < UI_CONFIG.SANTA_ANNOUNCE_COOLDOWN_MS) return;
  state.lastSantaAnnouncedAt = now;

  syncDayNightHudBadge(true);
  state.audio?.playCandleChime();

  const inCourtyardNow = Boolean((getLocalEntry()?.char?.group?.position?.z || 0) > WAYPOINT_BOUNDS.COURTYARD_PORTAL_Z);
  showCenterToast(
    inCourtyardNow ? SANTA_COURTYARD_TOAST : SANTA_NAVE_TOAST,
    inCourtyardNow ? UI_CONFIG.SANTA_TOAST_COURTYARD_MS : UI_CONFIG.SANTA_TOAST_NAVE_MS
  );
  actions.appendChatMessageUI?.(
    { id: `santa_sky_${now}`, playerId: '__system_santa__', nickname: 'Sự Kiện Giáng Sinh', msgType: 'system', message: SANTA_CHAT_MSG, createdAt: new Date(now).toISOString() },
    { playSound: false, countUnread: true }
  );
}

/** Resolves the phase label text for the Day/Night HUD badge. */
function resolveDayNightPhaseLabel(st) {
  if (st.bellRinging) {
    if (st.bellMode === 'pre_mass') return 'Chuông Báo Lễ';
    if (st.bellMode === 'midnight') return MIDNIGHT_BELL_LABEL;
    const strikeNum = st.bellHour % HOURS_ON_CLOCK_FACE === 0 ? HOURS_ON_CLOCK_FACE : st.bellHour % HOURS_ON_CLOCK_FACE;
    return `Chuông điểm ${strikeNum} tiếng`;
  }
  if (st.santaFlying) return 'Ông Già Noel đang bay!';
  return st.mode === 'auto' ? st.phaseLabel : `${st.phaseLabel} (Cố định)`;
}

/**
 * Updates the top-left Day/Night, Bell Tower, and Santa Sky HUD badge when its state key changes.
 *
 * @param {boolean} [force=false] - Force DOM update even if cached key matches
 */
export function syncDayNightHudBadge(force = false) {
  const st = state.cathedral?.dayNightState;
  if (!st) return;
  const bellPart = st.bellRinging ? `${st.bellMode}_${st.bellHour}` : 'idle';
  const santaPart = st.santaFlying ? 'santa' : 'nosanta';
  const key = `${st.icon}|${st.clockText}|${st.phaseLabel}|${st.mode}|${bellPart}|${santaPart}`;
  if (!force && key === state.lastDayNightHudKey) return;
  state.lastDayNightHudKey = key;

  if (dom.daynightIconEl) {
    dom.daynightIconEl.textContent = st.bellRinging ? '🔔' : st.santaFlying ? '🎅' : st.icon;
  }
  if (dom.daynightClockTextEl) dom.daynightClockTextEl.textContent = st.clockText;
  if (dom.daynightPhaseTextEl) dom.daynightPhaseTextEl.textContent = resolveDayNightPhaseLabel(st);
  if (dom.btnDaynightToggle) {
    dom.btnDaynightToggle.classList.toggle('is-manual', st.mode !== 'auto');
    dom.btnDaynightToggle.classList.toggle('is-bell-ringing', Boolean(st.bellRinging));
  }
}

/** Synchronizes the 3D Cathedral time-of-day override when server settings change. */
function syncTimeOverrideFromSettings(prevTimeMode) {
  const rawMode = state.lastServerSettings.timeOverrideMode;
  const nextTimeMode = ['auto', 'day', 'sunset', 'night'].includes(rawMode) ? rawMode : 'auto';
  if (!state.cathedral || (state.cathedral.timeOverrideMode === nextTimeMode && prevTimeMode === nextTimeMode)) {
    return;
  }
  state.cathedral.setTimeOverrideMode(nextTimeMode);
  if (state.cathedral.isBuilt) {
    state.cathedral.updateDayNightAndGrottoLights(state.clock.elapsedTime);
    syncDayNightHudBadge(true);
  }
  if (state.hasJoined && prevTimeMode !== nextTimeMode) {
    showCenterToast(TIME_OVERRIDE_TOASTS[nextTimeMode] || TIME_OVERRIDE_TOASTS.auto);
  }
}

/** Forwards updated server audio/music/TTS settings to the client audio engine. */
function syncAudioFromServerSettings(settings) {
  const audioOn = settings.audioEnabled !== false;
  state.audio?.applySettings({
    localMuted: state.localMuted,
    localMasterVolume: state.localVolPct / 100,
    musicEnabled: audioOn && settings.musicMode !== 'off',
    sfxEnabled: audioOn,
    ttsEnabled: settings.ttsEnabled !== false,
    musicVolume: settings.musicVolume ?? DEFAULT_MUSIC_VOL,
    sfxVolume: settings.bellVolume ?? DEFAULT_BELL_VOL,
    ttsVolume: settings.ttsVolume ?? DEFAULT_TTS_VOL,
    musicMode: settings.musicMode === 'synth' ? 'organ_synth' : 'playlist',
    currentTrackFile: settings.currentTrackFile || DEFAULT_TRACK_FILE,
    musicShuffle: Boolean(settings.musicShuffle),
    massPriestVoiceStyle: settings.massPriestVoiceStyle || 'warm_baritone'
  });
}

/**
 * Applies server-side Cathedral settings (`church:init` or `church:settingsUpdated`) to the client.
 *
 * @param {Object} [settings] - Server settings payload
 */
export function applySettingsToClient(settings = {}) {
  if (!settings || typeof settings !== 'object') return;
  const prevTimeMode = state.lastServerSettings.timeOverrideMode || 'auto';
  state.lastServerSettings = { ...state.lastServerSettings, ...settings };
  syncTimeOverrideFromSettings(prevTimeMode);

  const maxPlayers = Number(settings.maxRealPlayers);
  if (Number.isFinite(maxPlayers) && maxPlayers >= 1) state.maxRealPlayersLimit = Math.round(maxPlayers);
  actions.renderCapacityAndQueueUi?.();

  if (settings.churchTitle) {
    if (dom.churchTitleDisplay) dom.churchTitleDisplay.textContent = settings.churchTitle;
    if (!state.isEditingProfile && dom.entryModalHeading) dom.entryModalHeading.textContent = settings.churchTitle;
  }
  syncAudioFromServerSettings(settings);
}

/**
 * Triggers the appropriate 3D tower bell or liturgical sanctuary bell for a Mass step.
 *
 * @param {string} bellType - Bell identifier (`'tower_pre_mass'`, `'procession'`, `'sanctus'`, `'altar'`, etc.)
 */
export function playMassBellByType(bellType) {
  if (!bellType || bellType === 'none') return;
  if (bellType === 'tower_pre_mass' || bellType === 'tower') {
    state.cathedral?.triggerPreMassBellRing(state.clock.elapsedTime);
    syncDayNightHudBadge(true);
  } else if (bellType === 'procession') {
    state.audio?.playVipCathedralBells();
  } else if (bellType === 'sanctus' || bellType === 'consecration') {
    state.audio?.playSanctusConsecrationBells();
  } else if (bellType === 'altar') {
    state.audio?.playAltarBell();
  }
}

/**
 * Formats a countdown duration in milliseconds as a concise Vietnamese string.
 *
 * @param {number} ms - Milliseconds remaining
 * @returns {string} Formatted countdown string
 */
export function formatCountdownDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / MS_PER_SEC));
  const h = Math.floor(totalSec / SEC_PER_HOUR);
  const m = Math.floor((totalSec % SEC_PER_HOUR) / SEC_PER_MIN);
  const s = totalSec % SEC_PER_MIN;
  if (h > 0) return `${h}g ${String(m).padStart(PAD_DIGITS, '0')}p`;
  if (m > 0) return `${m}p ${String(s).padStart(PAD_DIGITS, '0')}s`;
  return `${s} giây`;
}

/** Computes the progress bar percentage (`0..100`) for the current Holy Mass step. */
function computeActiveMassStepProgressPct(m, estServerNow) {
  const dur = Math.max(MS_PER_SEC, m.stepDurationMs || UI_CONFIG.MASS_DEFAULT_STEP_MS);
  const elapsed = Math.max(0, estServerNow - (m.stepStartedAt || estServerNow));
  let pct = Math.max(0, Math.min(100, (elapsed / dur) * 100));
  if (state.localStepSpeechDoneAt > 0) {
    const tailElapsed = Date.now() - state.localStepSpeechDoneAt;
    const tailPct = Math.min(100, UI_CONFIG.MASS_TAIL_START_PCT + (tailElapsed / UI_CONFIG.MASS_TAIL_DURATION_MS) * UI_CONFIG.MASS_TAIL_SPAN_PCT);
    pct = Math.max(pct, tailPct);
  }
  return pct;
}

/** Safely sets element textContent when the element exists. */
function setText(el, text) {
  if (el) el.textContent = text;
}

/** Renders the active Holy Mass liturgical card, posture badge, subtitles, and progress bar. */
function renderActiveMassCard(estServerNow) {
  const m = state.currentMassState;
  document.body.classList.remove('has-mass-banner');
  const stepNum = (m.stepIndex || 0) + 1;
  const totalSteps = m.totalSteps || UI_CONFIG.MASS_DEFAULT_TOTAL_STEPS;
  dom.massStatusBannerEl?.classList.remove('is-hidden');
  dom.massStatusBannerEl?.classList.add('is-active');
  setText(dom.massStatusTextEl, `Đang cử hành Lễ (${stepNum}/${totalSteps})`);

  dom.massLiturgyCardEl?.classList.remove('is-hidden');
  setText(dom.massRiteHeadingEl, `${m.riteTitle || m.sectionTitle || 'THÁNH LỄ'} (${stepNum}/${totalSteps})`);
  setText(dom.massPostureBadgeEl, POSTURE_NAMES[m.posture] || 'Trang nghiêm');
  setText(dom.massSubtitleTextEl, state.liveDialogueSubtitle || m.subtitle || '');
  setText(dom.massResponseTextEl, state.liveDialogueFooter || m.congregationResponse || '');

  const pct = computeActiveMassStepProgressPct(m, estServerNow);
  if (dom.massProgressFillEl) dom.massProgressFillEl.style.width = `${pct.toFixed(1)}%`;
}

/**
 * Updates the Holy Mass status banner or active liturgical subtitle card on each tick.
 */
export function renderMassHudTick() {
  const estServerNow = Date.now() + state.serverClockSkewMs;
  const isMassActive = Boolean(state.currentMassState?.active);
  document.body.classList.toggle('is-mass-active', isMassActive);
  if (isMassActive) return void renderActiveMassCard(estServerNow);

  dom.massLiturgyCardEl?.classList.add('is-hidden');
  const targetAt = state.currentMassState?.nextScheduledAtMs;
  const showBanner =
    state.lastServerSettings.massShowCountdownBanner !== false &&
    state.currentMassState?.scheduleEnabled !== false &&
    Boolean(targetAt);

  document.body.classList.toggle('has-mass-banner', showBanner);
  dom.massStatusBannerEl?.classList.remove('is-hidden', 'is-active');
  if (!showBanner) {
    if (dom.massStatusTextEl) dom.massStatusTextEl.textContent = 'Thánh đường mở cửa';
    return;
  }
  const diffMs = Math.max(0, targetAt - estServerNow);
  if (dom.massStatusTextEl) {
    const schedTime = state.currentMassState.nextScheduledTimeStr || DEFAULT_MASS_TIME_STR;
    dom.massStatusTextEl.textContent = `Lễ ${schedTime} • Còn ${formatCountdownDuration(diffMs)}`;
  }
}

/** Updates live subtitle and speaker footer when a liturgical dialogue turn begins. */
function handleDialogueTurnStart(turn, idx, total, capturedStep) {
  if (!state.currentMassState.active || state.currentMassState.stepIndex !== capturedStep) return;
  const icon = TURN_ROLE_ICONS[turn.role] || TURN_ROLE_ICONS.priest;
  const roleDefaults = {
    congregation: 'Cộng đoàn đồng thanh',
    lector: 'Người Phục Vụ Phụng Vụ'
  };
  const label = turn.label || roleDefaults[turn.role] || state.currentMassState.priestName || 'Cha Chủ Tế';
  const raw = String(turn.text || '').trim();
  state.liveDialogueSubtitle = raw.length > UI_CONFIG.MASS_SUBTITLE_MAX_LEN
    ? `${raw.slice(0, UI_CONFIG.MASS_SUBTITLE_SLICE_LEN)}...`
    : raw;
  state.liveDialogueFooter = `${icon} ${label} (${idx + 1}/${total})`;
  renderMassHudTick();
}

/** Enqueues turn-by-turn liturgical speech dialogue for the current Holy Mass step. */
function enqueueMassStepDialogue(massPayload, instant) {
  const m = state.currentMassState;
  const turns = Array.isArray(massPayload.dialogue)
    ? massPayload.dialogue
    : Array.isArray(m.dialogue)
      ? m.dialogue
      : [];
  const voiceAllowed = state.lastServerSettings.ttsEnabled !== false && state.lastServerSettings.massVoiceEnabled !== false;
  if (!voiceAllowed || turns.length === 0) return void state.audio?.clearLiturgicalSpeech();

  const capturedStep = m.stepIndex;
  const postDelay = instant
    ? UI_CONFIG.MASS_POST_HYMN_DELAY_MS
    : (massPayload.postHymnDelayMs ?? m.postHymnDelayMs ?? UI_CONFIG.MASS_POST_HYMN_DELAY_MS);

  state.audio?.enqueueLiturgicalDialogue(turns, {
    stepIndex: capturedStep,
    priestStyle: m.priestVoiceStyle || state.lastServerSettings.massPriestVoiceStyle || 'warm_baritone',
    postHymnDelayMs: postDelay,
    onTurnStart: (turn, idx, total) => handleDialogueTurnStart(turn, idx, total, capturedStep),
    onAllDone: ({ stepIndex }) => {
      if (!state.currentMassState.active || state.currentMassState.stepIndex !== stepIndex) return;
      state.localStepSpeechDoneAt = Date.now();
      renderMassHudTick();
    }
  });
}

/** Synchronizes hymn audio, liturgical bells, and spoken dialogue for a Mass state update. */
function syncMassStepAudioAndDialogue(massPayload, instant) {
  const m = state.currentMassState;
  const estServerNow = Date.now() + state.serverClockSkewMs;
  const elapsedStepSec = instant && m.active && m.stepStartedAt
    ? Math.max(0, (estServerNow - m.stepStartedAt) / MS_PER_SEC)
    : 0;
  state.audio?.syncHolyMassAudio(m, { elapsedStepSec });

  if (m.active && (massPayload.stepChanged || instant)) {
    state.liveDialogueSubtitle = '';
    state.liveDialogueFooter = '';
    state.localStepSpeechDoneAt = 0;
    if (massPayload.stepChanged && !document.hidden) playMassBellByType(massPayload.bell);
    enqueueMassStepDialogue(massPayload, instant);
  }
}

/** Returns true if active step audio is already playing and should not be restarted on tab wake. */
function shouldPreserveRunningMassStepAudio(massPayload, preserveActiveStepAudio) {
  if (!preserveActiveStepAudio || !state.currentMassState?.active || !massPayload.active) return false;
  if (state.currentMassState.stepIndex !== massPayload.stepIndex) return false;
  return Boolean(state.audio?.isSpeaking || (state.audio?.massHymnAudioEl && !state.audio.massHymnAudioEl.paused));
}

/** Updates 3D Priest/Lector nameplates, altar effects, and parishioner Mass postures. */
function syncMassVisualEntitiesAndPostures(instant, nextMassActive) {
  const m = state.currentMassState;
  if (state.priestNameplate?.pill) {
    state.priestNameplate.pill.textContent = `✟ ${m.priestName || state.lastServerSettings.massPriestName || 'Cha Chủ Tế'}`;
  }
  if (state.lectorNameplate?.pill) {
    state.lectorNameplate.pill.textContent = m.lectorRoleLabel || '📖 Người Phục Vụ';
  }
  state.priest?.syncMassState(m, { instant });
  state.lector?.syncMassState(m, { instant });
  state.cathedral?.setLiturgicalAltarEffect(nextMassActive ? (m.altarEffect || 'none') : 'none');

  const targetPosture = nextMassActive ? (m.posture || 'sit') : 'sit';
  for (const entry of state.playersMap.values()) entry.char.massPosture = targetPosture;
}

/** Resets the progress bar width and clears liturgical dialogue when Mass ends. */
function syncStepTransitionAndEndCleanup(massPayload, nextMassActive) {
  if (massPayload.stepChanged && dom.massProgressFillEl) {
    state.localStepSpeechDoneAt = 0;
    dom.massProgressFillEl.style.transition = 'none';
    dom.massProgressFillEl.style.width = '0%';
    void dom.massProgressFillEl.offsetWidth;
    dom.massProgressFillEl.style.transition = '';
  }
  if (massPayload.ended || !nextMassActive) {
    state.liveDialogueSubtitle = '';
    state.liveDialogueFooter = '';
    state.localStepSpeechDoneAt = 0;
    state.audio?.clearLiturgicalSpeech();
    state.cathedral?.setLiturgicalAltarEffect('none');
  }
}

/**
 * Applies an authoritative Holy Mass state update from the server.
 *
 * @param {Object} [massPayload] - Mass state payload
 * @param {Object} [options]
 * @param {boolean} [options.instant=false] - True on initial snapshot / tab resync
 * @param {boolean} [options.preserveActiveStepAudio=false] - Avoid restarting active step audio on tab wake
 */
export function applyMassStateUpdate(massPayload = {}, { instant = false, preserveActiveStepAudio = false } = {}) {
  if (!massPayload || typeof massPayload !== 'object') return;
  if (massPayload.serverNowMs) state.serverClockSkewMs = massPayload.serverNowMs - Date.now();

  if (massPayload.durationRefined && !massPayload.stepChanged && !instant) {
    if (Number.isFinite(massPayload.stepDurationMs)) state.currentMassState.stepDurationMs = massPayload.stepDurationMs;
    if (Number.isFinite(massPayload.stepStartedAt)) state.currentMassState.stepStartedAt = massPayload.stepStartedAt;
    return void renderMassHudTick();
  }

  const keepRunningStepAudio = shouldPreserveRunningMassStepAudio(massPayload, preserveActiveStepAudio);
  const prevMassActive = Boolean(state.currentMassState?.active);
  state.currentMassState = { ...state.currentMassState, ...massPayload };
  const nextMassActive = Boolean(state.currentMassState.active);
  if (nextMassActive && state.hasJoined) actions.completeStarterQuest?.('join_mass');

  if (prevMassActive !== nextMassActive || state.publicConfessionalState.massActive !== nextMassActive) {
    state.publicConfessionalState.massActive = nextMassActive;
    actions.sync3dConfessionalBoothState?.();
    actions.updateActionBarButtons?.();
    actions.updateProximityPrompt?.(true);
  }

  syncMassVisualEntitiesAndPostures(instant, nextMassActive);
  if (!keepRunningStepAudio) syncMassStepAudioAndDialogue(massPayload, instant);
  syncStepTransitionAndEndCleanup(massPayload, nextMassActive);
  renderMassHudTick();
}

/** Initializes the Holy Mass Liturgical HUD, Cathedral bell/Santa hooks, and audio gesture unlock. */
export function initMassLiturgyUi() {
  Object.assign(actions, {
    isMassCurrentlyActive, syncMassCardCollapseUi, computeBellTowerVolumeScale,
    announceSantaSkyAppearance, syncDayNightHudBadge, applySettingsToClient,
    playMassBellByType, renderMassHudTick, applyMassStateUpdate
  });

  syncMassCardCollapseUi();
  dom.massCardHeaderEl?.addEventListener('click', () => {
    state.massCardCollapsed = !state.massCardCollapsed;
    writeStorageItem(STORAGE_KEYS.MASS_CARD_COLLAPSED, state.massCardCollapsed ? '1' : '0');
    syncMassCardCollapseUi();
  });

  if (state.cathedral) {
    state.cathedral.onHourlyBellTrigger = (_hour, ringState) => {
      syncDayNightHudBadge(true);
      const mode = ringState?.mode || 'hourly';
      const durationSec = ringState?.totalDuration || UI_CONFIG.BELL_DEFAULT_DURATION_SEC;
      state.audio?.playCathedralBellAudioFile(mode, {
        durationSec, offsetSec: 0, volumeScale: computeBellTowerVolumeScale()
      });
    };
    state.cathedral.onBellStrike = (ev) => {
      state.audio?.playSingleTowerBellStrike(ev, { volumeScale: computeBellTowerVolumeScale() });
    };
    state.cathedral.onSantaAppear = () => announceSantaSkyAppearance();
    state.cathedral.onSantaDepart = () => syncDayNightHudBadge(true);
  }

  const handleGlobalAudioGestureUnlock = () => {
    if (!state.audio?.unlocked || state.audio?.pendingBellTrack || state.audio?.ctx?.state === 'suspended') {
      state.audio?.unlock().catch(() => {
        // Ignore gesture unlock error
      });
    }
  };
  window.addEventListener('pointerdown', handleGlobalAudioGestureUnlock, { passive: true });
  window.addEventListener('keydown', handleGlobalAudioGestureUnlock, { passive: true });
  window.addEventListener('touchstart', handleGlobalAudioGestureUnlock, { passive: true });

  setInterval(() => !document.hidden && renderMassHudTick(), UI_CONFIG.MASS_HUD_INTERVAL_MS);
}
