/**
 * Multi-tab session ownership, background-tab anti-stutter loading curtain,
 * authoritative resynchronization on wake, and 5-minute idle background tab auto-leave.
 *
 * @module public/js/core/tab-lifecycle
 */

import { STORAGE_KEYS, UI_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { state, actions, getLocalEntry } from './app-state.js';
import { dom, clearChildren } from './dom-registry.js';
import { loadSavedProfile, writeStorageItem } from './profile-storage.js';
import { createOrUpdatePlayerEntity, removePlayerEntity } from './remote-players.js';
import { snapSceneAndRenderCleanFrame } from './scene-renderer.js';

const MIN_PROGRESS_PCT = 5;
const PROGRESS_SCALE_PRECISION = 3;

/**
 * Claims active character session ownership for this browser tab via localStorage and BroadcastChannel.
 */
export function claimBrowserTabOwnership() {
  writeStorageItem(STORAGE_KEYS.ACTIVE_TAB, `${state.myTabInstanceId}:${Date.now()}`);
  if (!state.browserSessionChannel) return;
  try {
    state.browserSessionChannel.postMessage({
      type: 'SESSION_CLAIMED',
      tabId: state.myTabInstanceId,
      profile: state.myProfile,
      at: Date.now()
    });
  } catch (_err) {
    // Ignore BroadcastChannel post errors when tab is closing
  }
}

/**
 * Resets HUD panels, modals, and camera back to the unjoined overview state.
 */
function resetClientHudToOverview() {
  state.keysDown.clear();
  actions.setJoinedHudVisible?.(false);
  dom.joystickZone?.classList.add('is-hidden');
  dom.chatPanel?.classList.add('is-hidden');
  dom.btnChatFab?.classList.remove('is-active');
  dom.candleModal?.classList.add('is-hidden');
  dom.onlinePopover?.classList.add('is-hidden');
  actions.closeDonateModal?.();
  actions.closeHonorBoardModal?.();
  actions.resetConfessionalClientState?.();
  actions.syncHonorBoardsVisibility?.();
  state.cameraMode = 'overview';
  actions.updateCameraModeLabel?.();
}

/**
 * Demotes this tab's active character session when the same browser opens a newer tab.
 */
export function demoteSessionToAnotherTab(noticeMsg = '') {
  if (!state.hasJoined && !state.isWaitingInQueue) return;

  const prevPid = state.myPlayerId;
  state.hasJoined = false;
  state.isWaitingInQueue = false;
  state.isEditingProfile = false;
  state.myQueuePosition = 0;
  state.myPlayerId = null;

  // Keep the character visible in the 3D Cathedral background as a remote entity
  const prevEntry = prevPid ? state.playersMap.get(prevPid) : null;
  if (prevEntry) {
    prevEntry.char.isLocal = false;
    prevEntry.char.buildBodyMesh(prevEntry.char.seed);
    prevEntry.char.applyPoseImmediate(prevEntry.char.poseState, 0);
    prevEntry.pillEl.classList.remove('is-self');
    const genderBadge = prevEntry.char.gender === 'female' ? '👩' : '👨';
    prevEntry.pillEl.textContent = `${genderBadge} ${prevEntry.char.nickname}`;
  }

  resetClientHudToOverview();
  state.myProfile = loadSavedProfile();
  actions.openEntryModal?.({ editMode: false });
  actions.showEntryError?.(noticeMsg || UI_MESSAGES.TAB_DEMOTED_NOTICE, { isNotice: true });
}

/**
 * Clears any pending background-tab pre-arm or auto-leave timers.
 */
export function clearTabBackgroundTimers() {
  if (state.tabPreArmOverlayTimer) {
    clearTimeout(state.tabPreArmOverlayTimer);
    state.tabPreArmOverlayTimer = null;
  }
  if (state.tabAutoLeaveTimer) {
    clearTimeout(state.tabAutoLeaveTimer);
    state.tabAutoLeaveTimer = null;
  }
}

/**
 * Updates the progress bar percentage inside the tab synchronization curtain.
 */
export function setTabSyncProgress(progressPct = null) {
  if (!dom.tabSyncProgressWrapEl || !dom.tabSyncProgressFillEl) return;
  if (typeof progressPct === 'number' && Number.isFinite(progressPct)) {
    const pct = Math.max(MIN_PROGRESS_PCT, Math.min(100, Math.round(progressPct)));
    dom.tabSyncProgressWrapEl.classList.remove('is-hidden');
    const scaleStr = (pct / 100).toFixed(PROGRESS_SCALE_PRECISION);
    dom.tabSyncProgressFillEl.style.transform = `scaleX(${scaleStr})`;
    if (dom.tabSyncPctEl) dom.tabSyncPctEl.textContent = `${pct}%`;
  } else {
    dom.tabSyncProgressWrapEl.classList.add('is-hidden');
  }
}

/**
 * Displays the dark smoked-glass synchronization overlay curtain.
 */
export function showTabSyncOverlay(
  title = 'Đang đồng bộ Thánh Đường...',
  subtext = 'Đang cập nhật vị trí và trạng thái trực tuyến',
  { progressPct = null } = {}
) {
  if (!dom.tabSyncOverlay) return;
  if (state.tabOverlayFadeTimer) {
    clearTimeout(state.tabOverlayFadeTimer);
    state.tabOverlayFadeTimer = null;
  }
  if (dom.tabSyncTitleEl) dom.tabSyncTitleEl.textContent = title;
  if (dom.tabSyncSubtextEl) dom.tabSyncSubtextEl.textContent = subtext;
  setTabSyncProgress(progressPct);
  dom.tabSyncOverlay.classList.remove('is-fading-out', 'is-hidden');
}

/**
 * Hides the tab synchronization overlay immediately without transition.
 */
export function hideTabSyncOverlayImmediate() {
  if (!dom.tabSyncOverlay) return;
  if (state.tabOverlayFadeTimer) {
    clearTimeout(state.tabOverlayFadeTimer);
    state.tabOverlayFadeTimer = null;
  }
  dom.tabSyncOverlay.classList.remove('is-fading-out');
  dom.tabSyncOverlay.classList.add('is-hidden');
}

/**
 * Smoothly fades out and hides the tab synchronization overlay curtain.
 */
export function hideTabSyncOverlaySmooth() {
  if (!dom.tabSyncOverlay || dom.tabSyncOverlay.classList.contains('is-hidden')) return;
  if (state.tabOverlayFadeTimer) clearTimeout(state.tabOverlayFadeTimer);
  dom.tabSyncOverlay.classList.add('is-fading-out');
  state.tabOverlayFadeTimer = setTimeout(() => {
    state.tabOverlayFadeTimer = null;
    dom.tabSyncOverlay?.classList.add('is-hidden');
    dom.tabSyncOverlay?.classList.remove('is-fading-out');
  }, UI_CONFIG.TAB_FADE_OUT_MS);
}

/**
 * Clears transient keyboard/pointer inputs when the window loses focus or hides.
 */
export function clearTransientInputsOnBlur() {
  state.keysDown.clear();
  actions.resetJoystick?.();
  state.canvasPointers.clear();
  state.activeCamPointerId = null;
  state.lastPinchDist = 0;

  const local = getLocalEntry();
  if (state.hasJoined && local && (local.char.poseState === 'walking' || state.hasUnflushedTurnRot)) {
    if (local.char.poseState === 'walking') local.char.poseState = 'standing';
    actions.emitLocalMoveImmediate?.();
  }
}

/**
 * Automatically leaves the room when the tab remains in the background for >= 5 minutes.
 */
export function performAutoLeaveDueToLongBackgroundTab() {
  if ((state.hasJoined || state.isWaitingInQueue) && state.socket?.connected) {
    state.socket.emit('player:leave', () => {
      // Server acknowledged auto-leave
    });
  }
  if (state.myPlayerId) removePlayerEntity(state.myPlayerId, { walkOut: false });
  state.hasJoined = false;
  state.isWaitingInQueue = false;
  state.isEditingProfile = false;
  state.myQueuePosition = 0;
  state.myPlayerId = null;

  resetClientHudToOverview();
  state.audio?.clearLiturgicalSpeech();
  actions.openEntryModal?.({ editMode: false });
  actions.showEntryError?.(UI_MESSAGES.TAB_AUTO_LEAVE_NOTICE, { isNotice: true });
}

/**
 * Applies the server response when re-binding a suspended player session.
 */
function applyReboundPlayerResponse(joinRes, savedPos) {
  if (!joinRes?.ok) return;
  if (joinRes.queued) {
    if (state.myPlayerId) removePlayerEntity(state.myPlayerId, { walkOut: false });
    state.hasJoined = false;
    state.myPlayerId = null;
    resetClientHudToOverview();
    state.myQueuePosition = joinRes.position || 1;
    state.waitingQueueTotalCount = joinRes.queueLength || 1;
    dom.entryModal?.classList.remove('is-hidden');
    actions.setQueueViewActive?.(true);
    return;
  }
  if (!joinRes.player) return;
  state.myPlayerId = joinRes.player.playerId;
  const ent = createOrUpdatePlayerEntity(joinRes.player);
  if (savedPos && ent) {
    ent.char.group.position.set(savedPos.x, savedPos.y, savedPos.z);
    ent.char.targetRotationY = savedPos.rotY;
    ent.char.group.rotation.y = savedPos.rotY;
    ent.char.poseState = savedPos.pose;
    ent.char.pewSeat = savedPos.pewSeat;
    ent.char.kneelSlot = savedPos.kneelSlot;
    ent.char.applyPoseImmediate(savedPos.pose, 0);
    state.socket.emit('player:move', savedPos);
  }
}

/**
 * Re-binds the local player session after a mobile/OS background socket suspension.
 */
function rebindSuspendedPlayerSession(savedPos, onDone) {
  state.socket.emit(
    'player:join',
    {
      token: state.clientToken,
      nickname: state.myProfile.nickname,
      gender: state.myProfile.gender,
      outfitId: state.myProfile.outfitId,
      bodyType: state.myProfile.bodyType,
      hairId: state.myProfile.hairId,
      accessoryId: state.myProfile.accessoryId
    },
    (joinRes) => {
      applyReboundPlayerResponse(joinRes, savedPos);
      onDone();
    }
  );
}

/**
 * Captures the local character's position/pose prior to requesting a room resync.
 */
function captureLocalSyncSnapshot(verifySession) {
  const savedLocal = getLocalEntry();
  if (!verifySession || !state.hasJoined || !savedLocal) return null;
  return {
    x: savedLocal.char.group.position.x,
    y: savedLocal.char.group.position.y,
    z: savedLocal.char.group.position.z,
    rotY: savedLocal.char.targetRotationY,
    pose: savedLocal.char.poseState,
    pewSeat: savedLocal.char.pewSeat,
    kneelSlot: savedLocal.char.kneelSlot
  };
}

/**
 * Processes the `church:requestSync` callback payload and triggers re-bind if needed.
 */
function processAuthoritativeSyncResult(res, verifySession, savedPos, done) {
  if (!res?.ok || !res.snapshot) return void done(res || null);
  actions.applyRoomSnapshot?.(res.snapshot, { isTabResync: true });
  if (verifySession && state.isWaitingInQueue && res.queueInfo) {
    state.myQueuePosition = res.queueInfo.position || state.myQueuePosition || 1;
    state.waitingQueueTotalCount = res.queueInfo.queueLength || state.waitingQueueTotalCount;
    actions.renderCapacityAndQueueUi?.();
  }
  if (verifySession && state.hasJoined && !res.boundPlayer && state.myProfile.nickname) {
    rebindSuspendedPlayerSession(savedPos, () => done(res));
    return;
  }
  done(res);
}

/**
 * Requests an authoritative room snapshot from the server upon tab wake.
 */
export function requestAuthoritativeTabSync({ verifySession = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const fallbackTimer = setTimeout(() => finish(null), UI_CONFIG.TAB_SYNC_TIMEOUT_MS);

    if (!state.socket) {
      clearTimeout(fallbackTimer);
      return void finish(null);
    }
    if (!state.socket.connected) {
      try {
        state.socket.connect();
      } catch (_err) {
        // Ignore reconnect race errors
      }
    }

    const savedPos = captureLocalSyncSnapshot(verifySession);
    state.socket.emit('church:requestSync', (res) => {
      processAuthoritativeSyncResult(res, verifySession, savedPos, (finalVal) => {
        clearTimeout(fallbackTimer);
        finish(finalVal);
      });
    });
  });
}

/**
 * Handles the document transitioning into the hidden/background state.
 */
export function handleTabHidden() {
  clearTransientInputsOnBlur();
  if (dom.toastLayer) clearChildren(dom.toastLayer);

  if (state.tabHiddenSinceMs <= 0) {
    state.tabHiddenSinceMs = Date.now();
    state.tabAutoLeftWhileHidden = false;
  }
  clearTabBackgroundTimers();

  if (!state.hasJoined && !state.isWaitingInQueue) return;

  // Pre-arm loading curtain after 3s hidden so frame 0 upon returning has zero UI stutter
  state.tabPreArmOverlayTimer = setTimeout(() => {
    state.tabPreArmOverlayTimer = null;
    if (document.hidden && (state.hasJoined || state.isWaitingInQueue)) {
      showTabSyncOverlay(
        'Đang đồng bộ Thánh Đường...',
        'Đang cập nhật vị trí và trạng thái trực tuyến'
      );
    }
  }, UI_CONFIG.TAB_SYNC_OVERLAY_THRESHOLD_MS);

  // Auto-leave after 5 minutes in another tab to prevent sync drift & free capacity
  state.tabAutoLeaveTimer = setTimeout(() => {
    state.tabAutoLeaveTimer = null;
    if (document.hidden && (state.hasJoined || state.isWaitingInQueue)) {
      state.tabAutoLeftWhileHidden = true;
      showTabSyncOverlay(
        'Đang làm mới Thánh Đường...',
        'Tự động tạm rời phòng do chuyển tab quá 5 phút'
      );
      performAutoLeaveDueToLongBackgroundTab();
    }
  }, UI_CONFIG.TAB_AUTO_LEAVE_MS);
}

/**
 * Performs a curtain-guarded async sync and clean frame render before lifting the curtain.
 */
async function runCurtainGuardedWakeFlow(title, subtext, verifySession, beforeSync) {
  const seq = ++state.tabWakeSyncSeq;
  const wakeStartedAt = performance.now();
  showTabSyncOverlay(title, subtext);
  if (beforeSync) beforeSync();

  await requestAuthoritativeTabSync({ verifySession });
  if (seq !== state.tabWakeSyncSeq) return;

  snapSceneAndRenderCleanFrame();
  const waitMore = Math.max(0, UI_CONFIG.TAB_MIN_WAKE_CURTAIN_MS - (performance.now() - wakeStartedAt));
  if (waitMore > 0) await new Promise((r) => setTimeout(r, waitMore));
  if (seq !== state.tabWakeSyncSeq) return;
  requestAnimationFrame(() => hideTabSyncOverlaySmooth());
}

/**
 * Handles the document returning to the visible/foreground state.
 */
export async function handleTabVisible() {
  if (state.isInitialBooting) return;
  clearTabBackgroundTimers();
  const now = Date.now();
  const hiddenDurationMs = state.tabHiddenSinceMs > 0 ? Math.max(0, now - state.tabHiddenSinceMs) : 0;
  state.tabHiddenSinceMs = 0;
  state.clock?.getDelta();

  const isActiveOrQueued = state.hasJoined || state.isWaitingInQueue;
  const exceededAutoLeave =
    state.tabAutoLeftWhileHidden ||
    (isActiveOrQueued && hiddenDurationMs >= UI_CONFIG.TAB_AUTO_LEAVE_MS);

  if (exceededAutoLeave) {
    await runCurtainGuardedWakeFlow(
      'Đang làm mới Thánh Đường...',
      'Tự động tạm rời phòng do chuyển tab quá 5 phút',
      false,
      () => {
        if (!state.tabAutoLeftWhileHidden && isActiveOrQueued) {
          performAutoLeaveDueToLongBackgroundTab();
        }
        state.tabAutoLeftWhileHidden = false;
      }
    );
    return;
  }

  const overlayShowing = dom.tabSyncOverlay && !dom.tabSyncOverlay.classList.contains('is-hidden');
  if (
    isActiveOrQueued &&
    (hiddenDurationMs >= UI_CONFIG.TAB_SYNC_OVERLAY_THRESHOLD_MS || overlayShowing)
  ) {
    await runCurtainGuardedWakeFlow(
      'Đang đồng bộ Thánh Đường...',
      'Đang cập nhật vị trí và trạng thái trực tuyến',
      true
    );
    return;
  }

  hideTabSyncOverlayImmediate();
  if (hiddenDurationMs >= UI_CONFIG.TAB_SYNC_OVERLAY_THRESHOLD_MS) {
    requestAuthoritativeTabSync({ verifySession: false }).then(() => {
      if (!document.hidden) snapSceneAndRenderCleanFrame();
    });
  } else {
    snapSceneAndRenderCleanFrame();
  }
}

/**
 * Initializes multi-tab coordination channels and visibility/focus lifecycle listeners.
 */
export function initTabLifecycle() {
  actions.claimBrowserTabOwnership = claimBrowserTabOwnership;
  actions.demoteSessionToAnotherTab = demoteSessionToAnotherTab;
  actions.setTabSyncProgress = setTabSyncProgress;
  actions.showTabSyncOverlay = showTabSyncOverlay;
  actions.hideTabSyncOverlaySmooth = hideTabSyncOverlaySmooth;

  if (state.browserSessionChannel) {
    state.browserSessionChannel.addEventListener('message', (ev) => {
      const data = ev?.data;
      if (!data || data.type !== 'SESSION_CLAIMED' || data.tabId === state.myTabInstanceId) return;
      demoteSessionToAnotherTab();
    });
  }

  window.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEYS.ACTIVE_TAB && ev.newValue) {
      const claimedTabId = String(ev.newValue).split(':')[0];
      if (claimedTabId && claimedTabId !== state.myTabInstanceId) demoteSessionToAnotherTab();
    }
  });

  window.addEventListener('blur', clearTransientInputsOnBlur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) handleTabHidden();
    else handleTabVisible();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && !document.hidden) handleTabVisible();
  });
}
