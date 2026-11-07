/**
 * 100% Anonymous 3D Confessional Booth, Pastoral Advice, Penance & 1-by-1 Queue UI.
 *
 * Key responsibilities:
 * - Manages the local player's confessional lifecycle (`idle`, `queued`, `active`) and
 *   synchronizes the 3D Confessional Booth occupancy indicator (`sync3dConfessionalBoothState`).
 * - Enforces movement/action locks while kneeling inside the booth (`guardBlockedWhileInConfessional`)
 *   and displays the floating minimized queue/session pill (`syncConfessQueueFloatingPill`).
 * - Renders the 100% anonymous 1-on-1 confession transcript, starter chips, assigned
 *   Penance prayer card ("Kinh Ăn Năn Tội"), and post-absolution exit bar.
 * - Delegates private confessional voice synthesis and turn DOM cards to `./chat-voice-ui.js`
 *   while re-exporting them for callers.
 *
 * @module public/js/ui/confessional-ui
 */

import { PHYSICS_CONFIG, UI_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { SACRED_SPOTS, PROXIMITY_RADII } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom, clearChildren, isConfessionalModalOpen, showCenterToast } from '../core/dom-registry.js';
import { getLocalEntry, refreshKneelerFloorHalos } from '../core/remote-players.js';
import { emitLocalMoveImmediate } from '../core/player-physics.js';
import {
  syncConfessionalSpeechHighlights, speakPrivateConfessionalTurns,
  resumeConfessionalVoiceAfterUnmuteIfNeeded, maybeSpeakInitialPriestGreeting,
  appendConfessionalTurnUI, handleConfessVoiceToggleClick, handleListenPenanceClick
} from './chat-voice-ui.js';

export {
  syncConfessionalSpeechHighlights, speakPrivateConfessionalTurns,
  resumeConfessionalVoiceAfterUnmuteIfNeeded, maybeSpeakInitialPriestGreeting, appendConfessionalTurnUI
};

const MS_PER_SEC = 1000;
const SEC_PER_MIN = 60;
const PAD_DIGITS = 2;

let lastConfessionalLockToastAt = 0;

/**
 * Shows a rate-limited toast reminding the player they are currently inside the Confessional Booth.
 */
export function notifyLockedInsideConfessional() {
  const now = performance.now();
  if (now - lastConfessionalLockToastAt < UI_CONFIG.CONFESS_LOCK_TOAST_COOLDOWN_MS) return;
  lastConfessionalLockToastAt = now;
  showCenterToast(UI_MESSAGES.CONFESS_LOCKED_TOAST);
}

/**
 * Guards actions blocked while actively confessing inside the booth.
 * Re-opens the Confessional Modal and notifies the player if active.
 *
 * @returns {boolean} True if the caller action is blocked
 */
export function guardBlockedWhileInConfessional() {
  if (state.myConfessionalStatus !== 'active') return false;
  if (!state.activeConfessionSession) {
    resetConfessionalClientState();
    return false;
  }
  state.keysDown.clear();
  openConfessionalModalUi();
  notifyLockedInsideConfessional();
  return true;
}

/**
 * Synchronizes the 3D Confessional Booth status sign and occupancy lamp in the Cathedral scene.
 */
export function sync3dConfessionalBoothState() {
  state.cathedral?.updateConfessionalBooth({
    busy: state.publicConfessionalState.busy,
    queueCount: state.publicConfessionalState.queueCount,
    massActive: Boolean(actions.isMassCurrentlyActive?.())
  });
}

/**
 * Formats a duration in seconds as `MM:SS`.
 *
 * @param {number} totalSec - Remaining seconds
 * @returns {string} Formatted `MM:SS` string
 */
export function formatConfessMmSs(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mm = String(Math.floor(s / SEC_PER_MIN)).padStart(PAD_DIGITS, '0');
  const ss = String(s % SEC_PER_MIN).padStart(PAD_DIGITS, '0');
  return `${mm}:${ss}`;
}

/** Computes remaining seconds until a `performance.now()` deadline (`0` if expired). */
function getRemainingSecUntilPerf(deadlinePerf, nowPerf = performance.now()) {
  return deadlinePerf > 0 ? Math.max(0, Math.ceil((deadlinePerf - nowPerf) / MS_PER_SEC)) : 0;
}

/**
 * Stores the active confession session and computes the local `performance.now()` deadline.
 *
 * @param {Object|null} session - Active confession session payload or null
 */
export function setActiveConfessionSession(session) {
  state.activeConfessionSession = session || null;
  if (!session) {
    state.confessionLocalDeadlinePerf = 0;
    return;
  }
  const remMs = Number.isFinite(Number(session.remainingMs))
    ? Math.max(0, Number(session.remainingMs))
    : Math.max(0, Number(session.maxDurationMs) || UI_CONFIG.CONFESS_MAX_DURATION_MS);
  state.confessionLocalDeadlinePerf = performance.now() + remMs;
}

/**
 * Updates the inline feedback banner inside the Confessional Modal.
 *
 * @param {string} [msg] - Feedback text
 * @param {'error'|'success'} [type] - Banner style
 */
export function setConfessFeedback(msg = '', type = 'error') {
  if (!dom.confessFeedbackEl) return;
  dom.confessFeedbackEl.textContent = msg || '';
  dom.confessFeedbackEl.classList.toggle('is-hidden', !msg);
  dom.confessFeedbackEl.classList.toggle('is-error', Boolean(msg) && type !== 'success');
  dom.confessFeedbackEl.classList.toggle('is-success', Boolean(msg) && type === 'success');
}

/**
 * Synchronizes the top floating confessional status pill when the modal is minimized.
 */
export function syncConfessQueueFloatingPill() {
  if (!dom.confessQueuePillEl) return;
  const modalOpen = isConfessionalModalOpen();
  const showActive = state.hasJoined && state.myConfessionalStatus === 'active' && !modalOpen;
  const showQueued = state.hasJoined && state.myConfessionalStatus === 'queued' && !modalOpen;
  dom.confessQueuePillEl.classList.toggle('is-hidden', !(showActive || showQueued));

  if (!dom.confessQueuePillTextEl) return;
  if (showActive) {
    const remSec = getRemainingSecUntilPerf(state.confessionLocalDeadlinePerf);
    const remLabel = remSec > 0 ? ` (${formatConfessMmSs(remSec)})` : '';
    dom.confessQueuePillTextEl.textContent = `🕯️ Đang trong Bục Xưng Tội${remLabel} — Nhấn [E] hoặc chạm để mở lại / Bước ra`;
  } else if (showQueued) {
    dom.confessQueuePillTextEl.textContent =
      `⏳ Xếp hàng Xưng Tội: #${state.myConfessQueuePos || 1} (${state.myConfessQueueTotal || 1} người chờ) — Nhấn để xem`;
  }
}

/** Updates countdown labels when the local player is actively inside the Confessional Booth. */
function updateActiveConfessionCountdown(nowPerf) {
  const remSec = getRemainingSecUntilPerf(state.confessionLocalDeadlinePerf, nowPerf);
  const mmSs = formatConfessMmSs(remSec);
  if (dom.confessTimerPillEl) {
    dom.confessTimerPillEl.textContent = `⏱️ Còn lại: ${mmSs}`;
    dom.confessTimerPillEl.classList.toggle('is-warn', remSec <= UI_CONFIG.CONFESS_WARN_SEC && remSec > UI_CONFIG.CONFESS_URGENT_SEC);
    dom.confessTimerPillEl.classList.toggle('is-urgent', remSec <= UI_CONFIG.CONFESS_URGENT_SEC);
  }
  if (dom.lblActConfess) dom.lblActConfess.textContent = `Trong bục ${mmSs}`;
  if (dom.confessQueuePillTextEl && !dom.confessQueuePillEl?.classList.contains('is-hidden') && !isConfessionalModalOpen()) {
    dom.confessQueuePillTextEl.textContent = `🕯️ Đang trong Bục Xưng Tội (${mmSs}) — Nhấn [E] hoặc chạm để mở lại / Bước ra`;
  }
}

/** Updates countdown labels when the local player is waiting in the 1-by-1 Confessional queue. */
function updateQueuedConfessionCountdown(nowPerf) {
  const remBoothSec = state.publicConfessionalState.busy
    ? getRemainingSecUntilPerf(state.publicBoothDeadlinePerf, nowPerf)
    : 0;
  const remSuffix = remBoothSec > 0 ? ` (tối đa ${formatConfessMmSs(remBoothSec)})` : '';
  if (dom.confessQBoothStatusEl) dom.confessQBoothStatusEl.textContent = `🔴 Đang giải tội${remSuffix}`;
  if (dom.confessQueuePillTextEl && !dom.confessQueuePillEl?.classList.contains('is-hidden')) {
    const waitDetail = remBoothSec > 0 ? ` • Lượt trước còn ≤ ${formatConfessMmSs(remBoothSec)}` : '';
    dom.confessQueuePillTextEl.textContent =
      `⏳ Xếp hàng Xưng Tội: #${state.myConfessQueuePos || 1} (${state.myConfessQueueTotal || 1} người chờ)${waitDetail} — Nhấn để xem`;
  }
}

/**
 * Updates live countdown timers inside the Confessional Modal, dock button, and floating pill.
 */
export function updateConfessionalCountdownUi() {
  const nowPerf = performance.now();
  if (state.myConfessionalStatus === 'active' && state.activeConfessionSession && state.confessionLocalDeadlinePerf > 0) {
    updateActiveConfessionCountdown(nowPerf);
  } else if (state.myConfessionalStatus === 'queued') {
    updateQueuedConfessionCountdown(nowPerf);
  }
}

/** Renders the assigned Penance prayer card and post-absolution exit bar. */
function syncConfessionalPenanceAndAbsolutionDom(s) {
  const showPenance = Boolean(s.penance && !s.penanceCompleted);
  if (dom.confessPenanceCardEl) {
    dom.confessPenanceCardEl.classList.toggle('is-hidden', !showPenance);
    if (showPenance) {
      if (dom.confessPenanceTitleEl) dom.confessPenanceTitleEl.textContent = s.penance.title || 'Kinh Ăn Năn Tội';
      if (dom.confessPenanceTextEl) dom.confessPenanceTextEl.textContent = `"${s.penance.prayerText || ''}"`;
    }
  }
  dom.confessAbsolvedBarEl?.classList.toggle('is-hidden', !s.penanceCompleted);
}

/**
 * Renders the active 1-on-1 confession view inside the Confessional Modal.
 */
function renderActiveConfessionView(s) {
  dom.confessQueueViewEl?.classList.add('is-hidden');
  dom.confessChatViewEl?.classList.remove('is-hidden');

  const priestName = s.priestName || state.lastServerSettings.massPriestName || 'Cha Giuse';
  if (dom.confessPriestLabelEl) {
    dom.confessPriestLabelEl.textContent = `✟ ${priestName} đang lắng nghe con qua vách lưới (100% Ẩn danh)`;
  }
  if (dom.confessOutsideWaitersEl) {
    const waitCnt = Math.max(0, Number(state.publicConfessionalState.queueCount ?? s.queueWaitingOutside) || 0);
    dom.confessOutsideWaitersEl.textContent = waitCnt > 0 ? `⏳ Bên ngoài chờ: ${waitCnt} người` : '🟢 Bên ngoài chưa có người chờ';
  }
  if (dom.confessMessagesEl) {
    clearChildren(dom.confessMessagesEl);
    if (Array.isArray(s.transcript)) s.transcript.forEach((turn) => appendConfessionalTurnUI(turn));
  }
  dom.confessStarterChipsEl?.classList.toggle('is-hidden', Boolean(s.hasConfessed));
  syncConfessionalPenanceAndAbsolutionDom(s);
}

/**
 * Renders either the queue waiting view or the active confession view inside the modal.
 */
export function renderConfessionalModalView() {
  if (!dom.confessionalModal) return;
  setConfessFeedback('');
  if (state.myConfessionalStatus === 'queued') {
    dom.confessQueueViewEl?.classList.remove('is-hidden');
    dom.confessChatViewEl?.classList.add('is-hidden');
    if (dom.confessQPosEl) dom.confessQPosEl.textContent = `#${state.myConfessQueuePos || 1}`;
    if (dom.confessQTotalEl) dom.confessQTotalEl.textContent = `${state.myConfessQueueTotal || 1} người`;
  } else if (state.myConfessionalStatus === 'active' && state.activeConfessionSession) {
    renderActiveConfessionView(state.activeConfessionSession);
  }
  syncConfessQueueFloatingPill();
  actions.updateActionBarButtons?.();
  updateConfessionalCountdownUi();
  syncConfessionalSpeechHighlights();
}

/** Opens the Confessional Modal UI and focuses the message input when active. */
export function openConfessionalModalUi() {
  if (!dom.confessionalModal) return;
  renderConfessionalModalView();
  dom.confessionalModal.classList.remove('is-hidden');
  syncConfessQueueFloatingPill();
  if (state.myConfessionalStatus === 'active' && dom.inpConfessMsg && !state.activeConfessionSession?.penanceCompleted) {
    setTimeout(() => dom.inpConfessMsg.focus(), UI_CONFIG.FOCUS_DELAY_MS);
  }
}

/** Minimizes the Confessional Modal into the floating top status pill. */
export function minimizeConfessionalModal() {
  if (!dom.confessionalModal) return;
  dom.confessionalModal.classList.add('is-hidden');
  syncConfessQueueFloatingPill();
}

/** Resets local confessional state to `'idle'` and hides the modal. */
export function resetConfessionalClientState() {
  state.myConfessionalStatus = 'idle';
  state.myConfessQueuePos = 0;
  state.myConfessQueueTotal = 0;
  setActiveConfessionSession(null);
  state.audio?.setInConfessionalBooth(false);
  dom.confessionalModal?.classList.add('is-hidden');
  syncConfessQueueFloatingPill();
  actions.updateActionBarButtons?.();
}

/** Applies an active confession session response to the local character and opens the modal. */
function applyConfessionalActiveAdmission(session) {
  state.myConfessionalStatus = 'active';
  setActiveConfessionSession(session);
  state.audio?.setInConfessionalBooth(true);
  const local = getLocalEntry();
  if (local && session.boothSpot) {
    local.char.enterConfessionalKneel(session.boothSpot);
    state.camYaw = SACRED_SPOTS.CONFESSIONAL_KNEEL_CAM_YAW;
    emitLocalMoveImmediate();
  }
  openConfessionalModalUi();
  maybeSpeakInitialPriestGreeting(session);
}

/** Applies a queued confession ticket response to the local character and opens the modal. */
function applyConfessionalQueuedAdmission(res) {
  state.myConfessionalStatus = 'queued';
  state.myConfessQueuePos = res.position || 1;
  state.myConfessQueueTotal = res.queueCount || 1;
  const local = getLocalEntry();
  if (local && res.queueSpot) {
    local.char.standInConfessionalQueue(res.queueSpot);
    state.camYaw = SACRED_SPOTS.CONFESSIONAL_QUEUE_CAM_YAW;
    emitLocalMoveImmediate();
  }
  openConfessionalModalUi();
}

/** Requests to enter the Confessional Booth or join its 1-by-1 waiting queue. */
export function openOrJoinConfessional() {
  if (!state.hasJoined || !state.socket) return;
  state.audio?.unlock().catch(() => {
    // Ignore audio unlock rejection
  });
  if (actions.isMassCurrentlyActive?.()) return void showCenterToast(UI_MESSAGES.MASS_NO_CONFESS_TOAST);

  state.socket.emit('confessional:enterOrQueue', (res) => {
    if (!res || !res.ok) return void showCenterToast(res?.error || 'Không thể kết nối Tòa Giải Tội.');
    actions.completeStarterQuest?.('confess');
    if (res.status === 'active' && res.session) applyConfessionalActiveAdmission(res.session);
    else if (res.status === 'queued') applyConfessionalQueuedAdmission(res);
  });
}

/** Walks the local character to the Confessional Booth and opens/joins the session. */
export function handleWalkToConfessionalAndOpen() {
  if (actions.isMassCurrentlyActive?.()) return void showCenterToast(UI_MESSAGES.MASS_NO_CONFESS_TOAST);
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const nearBooth = state.cathedral?.isNearConfessionalBooth(
    char.group.position.x,
    char.group.position.z,
    PROXIMITY_RADII.CONFESSIONAL_ENTER
  );
  if (state.myConfessionalStatus !== 'idle' || nearBooth) return void openOrJoinConfessional();

  const dest = SACRED_SPOTS.CONFESSIONAL_APPROACH;
  actions.walkLocalCharacterTo?.(
    dest.x,
    dest.z,
    () => {
      char.targetRotationY = dest.rotY;
      char.group.rotation.y = dest.rotY;
      state.camYaw = dest.camYaw;
      emitLocalMoveImmediate();
      actions.updateActionBarButtons?.();
      actions.updateProximityPrompt?.(true);
      openOrJoinConfessional();
    },
    { walkToast: '🚶 Đang đi bộ tới Tòa Giải Tội (cuối cánh trái Nhà Thờ)...' }
  );
}

/** Restores the local character outside the Confessional Booth upon exiting or session end. */
export function finalizeClientExitFromBooth(exitSpot = null) {
  const wasActive = state.myConfessionalStatus === 'active';
  resetConfessionalClientState();
  const local = getLocalEntry();
  if (local) {
    const fallbackSpot =
      exitSpot || (wasActive || local.char.poseState === 'confessing' ? SACRED_SPOTS.CONFESSIONAL_EXIT : null);
    if (fallbackSpot) {
      const safe = state.cathedral.resolveFreeRoamMovement(
        fallbackSpot.x,
        fallbackSpot.z,
        fallbackSpot.x,
        fallbackSpot.z,
        PHYSICS_CONFIG.PLAYER_COLLIDER_RADIUS
      );
      local.char.group.position.set(safe.x, safe.y, safe.z);
      local.char.netTargetPos.set(safe.x, safe.y, safe.z);
      local.char.targetRotationY = Number.isFinite(fallbackSpot.rotY) ? fallbackSpot.rotY : Math.PI;
    }
    local.char.standUpForFreeRoam();
    refreshKneelerFloorHalos();
  }
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.();
}

/** Leaves the active Confessional Booth or the 1-by-1 waiting queue cleanly. */
export function leaveConfessionalOrQueue() {
  if (!state.socket) return void finalizeClientExitFromBooth();
  const prevStatus = state.myConfessionalStatus;
  let cleanedUp = false;
  const ensureCleanExit = (toastMsg = '') => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (state.myConfessionalStatus !== 'idle') {
      finalizeClientExitFromBooth();
      if (toastMsg) showCenterToast(toastMsg);
    }
  };
  const exitMsg = prevStatus === 'queued' ? 'Đã rời hàng chờ Bục Xưng Tội.' : '🙏 Bạn đã bước ra khỏi Bục Xưng Tội.';
  const fallbackTimer = setTimeout(() => ensureCleanExit(exitMsg), UI_CONFIG.CONFESS_LEAVE_TIMEOUT_MS);

  state.socket.emit('confessional:leave', () => {
    clearTimeout(fallbackTimer);
    if (prevStatus === 'queued' || state.myConfessionalStatus !== 'idle') ensureCleanExit(exitMsg);
  });
}

/** Submits a private confession message to the server (`confessional:message`). */
function submitConfessionMessage(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean || state.myConfessionalStatus !== 'active') return;
  state.audio?.unlock().catch(() => {
    // Ignore audio unlock error
  });
  const prevBtnLabel = dom.btnConfessSend ? dom.btnConfessSend.textContent : '🙏 Thưa Cùng Cha';
  if (dom.btnConfessSend) {
    dom.btnConfessSend.disabled = true;
    dom.btnConfessSend.textContent = '✟ Cha đang lắng nghe...';
  }
  setConfessFeedback('');

  state.socket?.emit('confessional:message', { message: clean }, (res) => {
    if (dom.btnConfessSend) {
      dom.btnConfessSend.disabled = false;
      dom.btnConfessSend.textContent = prevBtnLabel;
    }
    if (!res || !res.ok) return void setConfessFeedback(res?.error || 'Không thể gửi lời xưng tội, xin thử lại.', 'error');
    if (dom.inpConfessMsg) dom.inpConfessMsg.value = '';
    if (res.session) setActiveConfessionSession(res.session);
    state.audio?.playSoftCommentTick();
    renderConfessionalModalView();
    if (res.priestTurn) speakPrivateConfessionalTurns([res.priestTurn]);
  });
}

/** Confirms reciting the assigned Penance prayer (`confessional:completePenance`). */
function submitRecitePenance() {
  if (state.myConfessionalStatus !== 'active' || !state.socket) return;
  state.audio?.unlock().catch(() => {
    // Ignore audio unlock error
  });
  if (dom.btnRecitePenance) dom.btnRecitePenance.disabled = true;
  setConfessFeedback('');

  state.socket.emit('confessional:completePenance', (res) => {
    if (dom.btnRecitePenance) dom.btnRecitePenance.disabled = false;
    if (!res || !res.ok) return void setConfessFeedback(res?.error || 'Chưa thể xác nhận đọc kinh sám hối.', 'error');
    if (res.session) setActiveConfessionSession(res.session);
    state.audio?.playCandleChime();
    actions.awardPlayerExp?.('CONFESSION_PENANCE');
    renderConfessionalModalView();
    const sequence = [res.prayerTurn, res.absolutionTurn].filter(Boolean);
    if (sequence.length > 0) speakPrivateConfessionalTurns(sequence);
  });
}

/** Binds voice toggle, penance preview, and modal action buttons for the Confessional UI. */
function bindConfessionalButtons() {
  dom.btnConfessVoiceToggle?.addEventListener('click', handleConfessVoiceToggleClick);
  dom.btnListenPenance?.addEventListener('click', handleListenPenanceClick);
  dom.btnActConfess?.addEventListener('click', openOrJoinConfessional);
  dom.confessQueuePillEl?.addEventListener('click', openConfessionalModalUi);
  dom.btnConfessClose?.addEventListener('click', () => {
    if (state.myConfessionalStatus === 'active' && state.activeConfessionSession?.penanceCompleted) {
      return void leaveConfessionalOrQueue();
    }
    minimizeConfessionalModal();
    if (state.myConfessionalStatus === 'active') {
      showCenterToast('🔒 Bạn vẫn đang ở trong Bục Xưng Tội (Nhấn [E] hoặc thanh trên cùng để mở lại, hoặc bấm "🚪 Bước ra" khi xong)');
    }
  });
  dom.btnConfessQMinimize?.addEventListener('click', minimizeConfessionalModal);
  [dom.btnConfessQLeave, dom.btnConfessLeaveActive, dom.btnConfessFinishExit].forEach((btn) =>
    btn?.addEventListener('click', leaveConfessionalOrQueue)
  );
  dom.btnRecitePenance?.addEventListener('click', submitRecitePenance);
}

/** Initializes the 3D Confessional Booth UI, speech callbacks, and countdown timer. */
export function initConfessionalUi() {
  Object.assign(actions, {
    notifyLockedInsideConfessional, guardBlockedWhileInConfessional, sync3dConfessionalBoothState,
    setActiveConfessionSession, setConfessFeedback, syncConfessQueueFloatingPill,
    resumeConfessionalVoiceAfterUnmuteIfNeeded, maybeSpeakInitialPriestGreeting,
    speakPrivateConfessionalTurns, appendConfessionalTurnUI, updateConfessionalCountdownUi,
    renderConfessionalModalView, openConfessionalModalUi, minimizeConfessionalModal,
    resetConfessionalClientState, openOrJoinConfessional, handleWalkToConfessionalAndOpen,
    finalizeClientExitFromBooth, leaveConfessionalOrQueue
  });

  if (state.audio) state.audio.onConfessSpeechStateChange = () => syncConfessionalSpeechHighlights();
  setInterval(() => !document.hidden && updateConfessionalCountdownUi(), UI_CONFIG.CONFESS_COUNTDOWN_INTERVAL_MS);
  bindConfessionalButtons();

  dom.confessForm?.addEventListener('submit', (e) => (e.preventDefault(), dom.inpConfessMsg && submitConfessionMessage(dom.inpConfessMsg.value)));
  dom.inpConfessMsg?.addEventListener('keydown', (e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), submitConfessionMessage(dom.inpConfessMsg.value)));
  document.querySelectorAll('.cfs-chip').forEach((chip) => chip.addEventListener('click', () => {
    const sample = chip.getAttribute('data-text') || '';
    if (dom.inpConfessMsg && sample) (dom.inpConfessMsg.value = sample, dom.inpConfessMsg.focus());
  }));
}
