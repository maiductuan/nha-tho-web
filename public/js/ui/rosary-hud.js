/**
 * Floating Rosary HUD (Heads-Up Display) — a minimal bead-counting panel
 * that replaces the heavy Rosary modal with a compact overlay while the user
 * walks around the 3D cathedral.
 *
 * Key responsibilities:
 * - Activates / deactivates the rosary-in-hand mode with the floating HUD panel.
 * - Renders bead dot indicators, prayer text, TTS status, and daily stats.
 * - Advances beads one-by-one with chime + TTS gating (locked while speaking).
 * - Keyboard shortcut: Space to advance bead when HUD is open.
 *
 * @module public/js/ui/rosary-hud
 */

import {
  ROSARY_MYSTERIES, getTodayMysteryGroupKey, buildDecadeBeadSteps
} from '../config/rosary-prayers-config.js';
import { state, actions, isTypingInInput } from '../core/app-state.js';
import { dom, clearChildren, isRosaryPrayerModalOpen, showCenterToast } from '../core/dom-registry.js';
import {
  speakDevotionalText, stopRosaryAutoPlay, playRosaryBeadChime,
  trigger3dDevotionalKneelAndBubble, getTodayRosaryStats, updateTodayRosaryStats
} from './rosary-audio-helper.js';
import { getLocalEntry } from '../core/remote-players.js';

const MAX_PRAYER_PREVIEW = 120;

/**
 * Returns current rosary context from shared state.
 *
 * @returns {{ group: object, decade: object, steps: object[], activeStep: object, stepIdx: number, decIdx: number }}
 */
function getHudRosaryContext() {
  if (!state.rosaryGroupKey) state.rosaryGroupKey = getTodayMysteryGroupKey();
  const group = ROSARY_MYSTERIES[state.rosaryGroupKey] || ROSARY_MYSTERIES.vui;
  const decIdx = Math.max(0, Math.min(4, Number(state.rosaryDecadeIdx) || 0));
  const steps = buildDecadeBeadSteps(group.key, decIdx);
  const stepIdx = Math.max(0, Math.min(steps.length - 1, Number(state.rosaryStepIdx) || 0));
  const decade = group.decades[decIdx];
  return { group, decade, steps, activeStep: steps[stepIdx], stepIdx, decIdx };
}

/**
 * Sets the rosary prop visibility on the local 3D character.
 *
 * @param {boolean} visible - Whether to show the rosary prop
 */
function setLocalRosaryPropVisible(visible) {
  const local = getLocalEntry();
  if (local?.char?.handRosaryGroup) {
    local.char.handRosaryGroup.visible = visible;
  }
  actions.emitLocalMoveImmediate?.();
}

/**
 * Truncates prayer text to a maximum length with ellipsis.
 *
 * @param {string} text - Full prayer text
 * @returns {string} Truncated text
 */
function truncatePrayerText(text) {
  const str = String(text || '');
  return str.length > MAX_PRAYER_PREVIEW ? str.slice(0, MAX_PRAYER_PREVIEW) + '...' : str;
}

/**
 * Renders the bead dot indicators into the HUD dot container.
 *
 * @param {object[]} steps - Decade bead step array
 * @param {number} stepIdx - Current active step index
 */
function renderBeadDots(steps, stepIdx) {
  if (!dom.rosaryHudBeadDots) return;
  clearChildren(dom.rosaryHudBeadDots);
  for (let i = 0; i < steps.length; i++) {
    const dot = document.createElement('span');
    if (i < stepIdx) {
      dot.className = 'rosary-hud-dot is-done';
    } else if (i === stepIdx) {
      dot.className = 'rosary-hud-dot is-active';
    } else {
      dot.className = 'rosary-hud-dot is-pending';
    }
    dom.rosaryHudBeadDots.appendChild(dot);
  }
}

/**
 * Updates the daily stats badge in the HUD.
 */
function renderHudDailyStat() {
  if (!dom.rosaryHudDailyStat) return;
  const stats = getTodayRosaryStats();
  dom.rosaryHudDailyStat.textContent =
    `🌹 Hôm nay: ${stats.beads} hạt • ${stats.decades} chục`;
}

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * Renders the rosary leaderboard rows into the HUD leaderboard container.
 */
function renderRosaryLeaderboard() {
  if (!dom.rosaryHudLeaderboard) return;
  clearChildren(dom.rosaryHudLeaderboard);
  const lb = state.rosaryLeaderboard || [];
  if (lb.length === 0) {
    const emptyEl = document.createElement('span');
    emptyEl.className = 'rosary-lb-empty';
    emptyEl.textContent = 'Chưa có ai lần hạt hôm nay';
    dom.rosaryHudLeaderboard.appendChild(emptyEl);
    return;
  }
  for (let i = 0; i < lb.length; i++) {
    const row = document.createElement('div');
    row.className = 'rosary-lb-row';
    const medal = MEDALS[i] || `#${i + 1}`;
    const name = document.createElement('span');
    name.className = 'rosary-lb-name';
    name.textContent = `${medal} ${lb[i].nickname}`;
    const count = document.createElement('span');
    count.className = 'rosary-lb-count';
    count.textContent = `${lb[i].beads} hạt`;
    row.append(name, count);
    dom.rosaryHudLeaderboard.appendChild(row);
  }
}

/**
 * Renders the floating Rosary HUD panel with current bead state.
 */
export function renderRosaryHud() {
  if (!dom.rosaryHudPanel) return;
  const { group, decade, steps, activeStep, stepIdx } = getHudRosaryContext();

  if (dom.rosaryHudMysteryLabel) {
    dom.rosaryHudMysteryLabel.textContent =
      `${group.title} • ${decade.name}: ${decade.title}`;
  }

  renderBeadDots(steps, stepIdx);

  if (dom.rosaryHudBeadCounter) {
    dom.rosaryHudBeadCounter.textContent = `Hạt ${stepIdx + 1} / ${steps.length}`;
  }
  if (dom.rosaryHudPrayerText) {
    dom.rosaryHudPrayerText.textContent = truncatePrayerText(activeStep.prayerText);
  }
  if (dom.rosaryHudTtsStatus) {
    dom.rosaryHudTtsStatus.textContent = state.rosarySpeaking ? '🔊 Đang đọc kinh...' : '';
  }
  if (dom.btnRosaryHudAdvance) {
    dom.btnRosaryHudAdvance.disabled = state.rosaryBeadLocked;
  }

  renderHudDailyStat();
  renderRosaryLeaderboard();
}

/**
 * Speaks the current HUD step and locks the bead until TTS finishes.
 */
function speakCurrentHudStep() {
  const { activeStep } = getHudRosaryContext();
  if (!activeStep?.spokenText) return;
  state.rosaryBeadLocked = true;
  renderRosaryHud();
  speakDevotionalText(activeStep.spokenText, {
    onFinished: () => {
      state.rosaryBeadLocked = false;
      renderRosaryHud();
    }
  });
}

/**
 * Handles decade completion: stats, bell, toast, advance or finish.
 *
 * @param {object} group - Active mystery group
 * @param {object} decade - Completed decade
 */
function handleDecadeComplete(group, decade) {
  updateTodayRosaryStats({ addBeads: 1, addDecades: 1 });
  emitRosaryBeadToServer(1);
  actions.awardPlayerExp?.('ROSARY_DECADE');
  state.audio?.playAltarBell();
  showCenterToast(`🌹 Hoàn thành ${decade.name}!`);

  if (state.rosaryDecadeIdx < group.decades.length - 1) {
    state.rosaryDecadeIdx += 1;
    state.rosaryStepIdx = 0;
    renderRosaryHud();
    speakCurrentHudStep();
  } else {
    state.rosaryDecadeIdx = 0;
    state.rosaryStepIdx = 0;
    renderRosaryHud();
    showCenterToast(`👑 Chúc mừng bạn đã lần trọn 5 Chục ${group.title}!`);
  }
}

/**
 * Emits a rosary bead count increment to the server for leaderboard tracking.
 *
 * @param {number} count - Number of beads to report
 */
function emitRosaryBeadToServer(count) {
  if (state.socket) state.socket.emit('player:rosaryBead', { count });
}

/**
 * Advances to the next Rosary bead in the HUD, gated by TTS lock.
 */
function advanceRosaryHudBead() {
  if (state.rosaryBeadLocked || state.rosarySpeaking) return;
  const { group, decade, steps, activeStep, stepIdx } = getHudRosaryContext();

  if (activeStep.type === 'hail_mary' || activeStep.type === 'large_bead') {
    updateTodayRosaryStats({ addBeads: 1 });
    emitRosaryBeadToServer(1);
    actions.awardPlayerExp?.('ROSARY_BEAD');
  }

  if (stepIdx < steps.length - 1) {
    state.rosaryStepIdx += 1;
    playRosaryBeadChime(steps[state.rosaryStepIdx]);
    state.rosaryBeadLocked = true;
    renderRosaryHud();
    const newStep = steps[state.rosaryStepIdx];
    speakDevotionalText(newStep.spokenText, {
      onFinished: () => {
        state.rosaryBeadLocked = false;
        renderRosaryHud();
      }
    });
    return;
  }

  handleDecadeComplete(group, decade);
}

/**
 * Activates the floating Rosary HUD mode: shows panel, equips rosary prop,
 * triggers kneeling posture, and begins TTS for the current bead.
 */
export function activateRosaryMode() {
  state.rosaryActive = true;
  if (!state.rosaryGroupKey) state.rosaryGroupKey = getTodayMysteryGroupKey();

  if (dom.rosaryHudPanel) dom.rosaryHudPanel.classList.remove('is-hidden');

  trigger3dDevotionalKneelAndBubble('📿 Bắt đầu lần hạt Mân Côi...');
  setLocalRosaryPropVisible(true);
  renderRosaryHud();
  speakCurrentHudStep();
}

/**
 * Deactivates the floating Rosary HUD mode: hides panel, unequips rosary prop,
 * stops TTS playback.
 */
export function deactivateRosaryMode() {
  state.rosaryActive = false;
  state.rosaryBeadLocked = false;
  stopRosaryAutoPlay();

  if (dom.rosaryHudPanel) dom.rosaryHudPanel.classList.add('is-hidden');

  setLocalRosaryPropVisible(false);
}

/**
 * Returns whether the Rosary HUD is currently active and visible.
 *
 * @returns {boolean}
 */
export function isRosaryHudActive() {
  return Boolean(
    state.rosaryActive &&
    dom.rosaryHudPanel &&
    !dom.rosaryHudPanel.classList.contains('is-hidden')
  );
}

/**
 * Handles keyboard shortcut for the Rosary HUD: Space = advance bead.
 *
 * @param {KeyboardEvent} e - Keyboard event
 * @returns {boolean} True if the event was consumed
 */
function handleRosaryHudKeyDown(e) {
  if (!isRosaryHudActive()) return false;
  if (isRosaryPrayerModalOpen()) return false;
  if (e.code !== 'Space') return false;
  e.preventDefault();
  advanceRosaryHudBead();
  return true;
}

/**
 * Initializes the floating Rosary HUD: binds click listeners, registers
 * cross-module actions, and sets up keyboard shortcuts.
 */
export function initRosaryHud() {
  dom.btnRosaryHudAdvance?.addEventListener('click', advanceRosaryHudBead);
  dom.btnRosaryHudStop?.addEventListener('click', deactivateRosaryMode);

  Object.assign(actions, {
    activateRosaryMode,
    deactivateRosaryMode,
    renderRosaryHud
  });

  window.addEventListener('keydown', (e) => {
    if (!isTypingInInput()) handleRosaryHudKeyDown(e);
  });
}
