/**
 * Rosary & Catholic Prayer Book Audio Synthesis, Bead Chimes, 3D Posture Sync,
 * and Daily Devotion Persistence Helpers.
 *
 * Key responsibilities:
 * - Persists daily Rosary bead & decade progress in `localStorage` (`STORAGE_KEYS.ROSARY_STATS`)
 *   and Prayer Book font scale preference (`STORAGE_KEYS.PRAYER_FONT_SIZE`).
 * - Plays gentle liturgical chimes as the user advances through large and small Rosary beads.
 * - Synthesizes and plays Vietnamese spoken prayers via `/api/tts` (`fetchTtsBlob` + `playTtsBlob`)
 *   with automatic Web Speech API fallback (`speakBrowserFallback`).
 * - Drives the hands-free Auto-Play Rosary loop ("Tự động lần hạt & đọc kinh") across all
 *   13 steps of a decade.
 * - Synchronizes the local 3D character into a kneeling prayer posture with an overhead
 *   intentions bubble and completes starter pilgrimage quests.
 *
 * @module public/js/ui/rosary-audio-helper
 */

import { STORAGE_KEYS, UI_CONFIG } from '../config/web-config.js';
import { state, actions } from '../core/app-state.js';
import { showCenterToast } from '../core/dom-registry.js';
import { readStorageItem, writeStorageItem } from '../core/profile-storage.js';
import { getLocalEntry } from '../core/remote-players.js';
import { ensureGlobalAudioUnmutedForExplicitVoiceClick } from './chat-voice-ui.js';

const AUTO_STEP_PAUSE_MS = 650;
const SILENT_FALLBACK_STEP_MS = 3800;
const MIN_FONT_SCALE = 0.88;
const MAX_FONT_SCALE = 1.32;

let autoAdvanceTimer = null;

/**
 * Returns today's date string in `YYYY-MM-DD` local time.
 *
 * @returns {string} Local date key
 */
function getLocalTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Reads today's Rosary progress counters from `localStorage`.
 *
 * @returns {{ date: string, beads: number, decades: number }}
 */
export function getTodayRosaryStats() {
  const today = getLocalTodayDateKey();
  try {
    const raw = readStorageItem(STORAGE_KEYS.ROSARY_STATS, '');
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.date === today) {
      return {
        date: today,
        beads: Math.max(0, Number(parsed.beads) || 0),
        decades: Math.max(0, Number(parsed.decades) || 0)
      };
    }
  } catch (_err) {
    // Ignore malformed storage JSON
  }
  return { date: today, beads: 0, decades: 0 };
}

/**
 * Increments and persists today's Rosary bead / decade counters.
 *
 * @param {{ addBeads?: number, addDecades?: number }} delta - Increments to apply
 * @returns {{ date: string, beads: number, decades: number }} Updated stats
 */
export function updateTodayRosaryStats({ addBeads = 0, addDecades = 0 } = {}) {
  const cur = getTodayRosaryStats();
  const prevTotalBeads = Number(state.accountRosaryStats?.totalBeads) || cur.beads;
  const prevTotalDecades = Number(state.accountRosaryStats?.totalDecades) || cur.decades;
  const dBeads = Math.max(0, Number(addBeads) || 0);
  const dDecades = Math.max(0, Number(addDecades) || 0);
  const next = {
    date: cur.date,
    beads: cur.beads + dBeads,
    decades: cur.decades + dDecades,
    totalBeads: prevTotalBeads + dBeads,
    totalDecades: prevTotalDecades + dDecades
  };
  state.accountRosaryStats = next;
  writeStorageItem(STORAGE_KEYS.ROSARY_STATS, JSON.stringify(next));
  actions.syncAccountState?.();
  return next;
}

/**
 * Loads the saved Prayer Book font scale from `localStorage`.
 *
 * @returns {number} Clamped font scale in `[0.88, 1.32]`
 */
export function loadSavedPrayerFontScale() {
  const raw = Number(readStorageItem(STORAGE_KEYS.PRAYER_FONT_SIZE, '1'));
  if (!Number.isFinite(raw)) return 1.0;
  return Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, raw));
}

/**
 * Adjusts and persists the Prayer Book font scale preference.
 *
 * @param {number} delta - Scale adjustment step (e.g. `+0.08` or `-0.08`)
 * @returns {number} Updated font scale
 */
export function adjustPrayerFontScale(delta) {
  const next = Math.min(
    MAX_FONT_SCALE,
    Math.max(MIN_FONT_SCALE, Math.round((state.prayerFontScale + delta) * 100) / 100)
  );
  state.prayerFontScale = next;
  writeStorageItem(STORAGE_KEYS.PRAYER_FONT_SIZE, String(next));
  actions.syncAccountState?.();
  return next;
}

/**
 * Plays a gentle liturgical bell or chime sound matching the Rosary bead type.
 *
 * @param {{ kind?: string }|null} step - Active Rosary step descriptor
 */
export function playRosaryBeadChime(step) {
  if (!state.audio || state.localMuted) return;
  state.audio.unlock().catch(() => {
    // Ignore audio unlock error
  });
  if (!step || step.type === 'hail_mary') {
    state.audio.playCandleChime();
    return;
  }
  state.audio.playAltarBell();
}

/**
 * Immediately stops any active Rosary or Prayer Book spoken TTS playback and clears timers.
 */
export function stopRosaryAndPrayerSpeech() {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
  state.rosarySpeechToken += 1;
  state.rosarySpeaking = false;
  state.prayerSpeakingId = '';
  if (state.audio) {
    state.audio.stopActiveSpeechNow();
    state.audio.setMusicDucking(false);
  }
  actions.syncRosarySpeechButtonsUi?.();
}

/**
 * Stops the hands-free Rosary Auto-Play mode and halts active speech.
 */
export function stopRosaryAutoPlay() {
  state.rosaryAutoPlaying = false;
  stopRosaryAndPrayerSpeech();
}

/**
 * Requests neural TTS audio for a prayer text and awaits playback completion.
 *
 * @param {string} spokenText - Vietnamese prayer text in server TTS allowlist
 * @param {number} token - Monotonic speech cancellation token
 * @returns {Promise<void>}
 */
async function playSpokenTextWithFallback(spokenText, token) {
  if (!state.audio || state.localMuted) {
    await new Promise((r) => setTimeout(r, SILENT_FALLBACK_STEP_MS));
    return;
  }
  const role = state.myProfile.gender === 'female' ? 'female_parishioner' : 'announcer';
  const style = state.audio.priestVoiceStyle || 'warm_baritone';
  try {
    const blob = await state.audio.fetchTtsBlob(spokenText, role, style);
    if (token !== state.rosarySpeechToken) return;
    await state.audio.playTtsBlob(blob);
  } catch (_err) {
    if (token !== state.rosarySpeechToken) return;
    await state.audio.speakBrowserFallback(spokenText);
  }
}

/**
 * Speaks a single Rosary bead or Prayer Book item out loud and invokes `onDone` if uninterrupted.
 *
 * @param {string} spokenText - Text to synthesize and play
 * @param {{ prayerId?: string, onFinished?: () => void }} [options] - Optional tracking ID and callback
 */
export async function speakDevotionalText(spokenText, { prayerId = '', onFinished = null } = {}) {
  const clean = String(spokenText || '').trim();
  if (!clean) return;

  ensureGlobalAudioUnmutedForExplicitVoiceClick();
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }

  state.rosarySpeechToken += 1;
  const token = state.rosarySpeechToken;
  state.rosarySpeaking = true;
  state.prayerSpeakingId = prayerId;
  actions.syncRosarySpeechButtonsUi?.();

  if (state.audio) {
    await state.audio.unlock().catch(() => {});
    state.audio.stopActiveSpeechNow();
    state.audio.setMusicDucking(true);
  }

  await playSpokenTextWithFallback(clean, token);
  if (token !== state.rosarySpeechToken) return;

  state.rosarySpeaking = false;
  state.prayerSpeakingId = '';
  state.audio?.setMusicDucking(false);
  actions.syncRosarySpeechButtonsUi?.();
  if (typeof onFinished === 'function') onFinished();
}

/**
 * Schedules the next bead step during hands-free Rosary Auto-Play mode.
 *
 * @param {() => void} advanceStepFn - Callback that moves to the next bead or finishes the decade
 */
export function scheduleAutoPlayNextStep(advanceStepFn) {
  if (!state.rosaryAutoPlaying) return;
  const token = state.rosarySpeechToken;
  autoAdvanceTimer = setTimeout(() => {
    autoAdvanceTimer = null;
    if (!state.rosaryAutoPlaying || token !== state.rosarySpeechToken) return;
    advanceStepFn();
  }, AUTO_STEP_PAUSE_MS);
}

/**
 * Places the local 3D character into a kneeling prayer posture with an overhead bubble
 * and completes the kneeling & prayer starter quests.
 *
 * @param {string} bubbleText - Overhead 3D prayer bubble message
 * @param {string} [toastText] - Optional toast notification
 */
export function trigger3dDevotionalKneelAndBubble(bubbleText, toastText = '') {
  const local = getLocalEntry();
  if (!local || !local.char) return;
  const char = local.char;
  const pose = char.poseState || '';
  const isSeated = pose === 'seated';
  const isKneeling = pose === 'kneeling_altar' || pose === 'kneeling_vip';
  if (!isSeated && !isKneeling) {
    char.kneelInPlace(char.group.rotation.y);
  }
  char.triggerCommentBubble(bubbleText, UI_CONFIG.PRAYER_BUBBLE_MS);
  state.audio?.playAltarBell();
  actions.emitLocalMoveImmediate?.();
  actions.updateActionBarButtons?.();
  actions.completeStarterQuest?.('kneel');
  actions.completeStarterQuest?.('pray_church');
  if (toastText) showCenterToast(toastText);
}
