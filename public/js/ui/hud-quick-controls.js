/**
 * Top HUD bar, Online Parishioners Directory Popover, Right Vertical Action Dock,
 * Camera Mode Toggle, Fullscreen Toggle, Local Audio Controls, and Leave Button.
 *
 * Key responsibilities:
 * - Toggles Clean HUD mode (hiding all 2D overlays for 3D Cathedral photography/viewing).
 * - Renders the Online Parishioners header counters and live popover list.
 * - Updates right-dock and bottom-left sacred action button states and Confessional badges.
 * - Manages local speaker mute, master volume slider, and music info toast.
 *
 * @module public/js/ui/hud-quick-controls
 */

import { STORAGE_KEYS, PHYSICS_CONFIG, UI_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';
import { state, actions, getLocalEntry, isMassCurrentlyActive } from '../core/app-state.js';
import {
  dom,
  clearChildren,
  isMobileUiViewport,
  showCenterToast
} from '../core/dom-registry.js';
import { writeStorageItem } from '../core/profile-storage.js';
import { removePlayerEntity } from '../core/remote-players.js';

/** Hides or restores all 2D HUD panels so the user can admire the 3D Cathedral unobstructed. */
export function setCleanHudHidden(hidden) {
  state.isCleanHudHidden = Boolean(hidden) && state.hasJoined;
  document.body.classList.toggle('is-hud-hidden', state.isCleanHudHidden);
  dom.btnRestoreHud?.classList.toggle('is-hidden', !state.isCleanHudHidden);
}

/** Shows or hides the joined-player HUD docks and toolbars. */
export function setJoinedHudVisible(visible) {
  const show = Boolean(visible);
  if (!show) {
    setCleanHudHidden(false);
    dom.localVolPopover?.classList.add('is-hidden');
    dom.quickPrayersPopover?.classList.add('is-hidden');
  }
  for (const el of [
    dom.playerHudRight, dom.rightActionDock, dom.bottomLeftControls,
    dom.bottomDock, dom.bottomRightAudio, dom.questTrackerWrapEl
  ]) {
    el?.classList.toggle('is-hidden', !show);
  }
}

/** Schedules the bottom-left keyboard/touch controls hint to fade out after a short delay. */
export function scheduleControlsHintAutoFade() {
  if (!dom.controlsHintEl) return;
  dom.controlsHintEl.style.opacity = '';
  dom.controlsHintEl.classList.remove('is-faded');
  if (state.controlsHintTimer) clearTimeout(state.controlsHintTimer);
  state.controlsHintTimer = setTimeout(() => {
    dom.controlsHintEl?.classList.add('is-faded');
  }, PHYSICS_CONFIG.CONTROLS_HINT_FADE_MS);
}

/** Maps a character pose state to a Vietnamese status label for the Online Directory. */
function poseToVietnameseLabel(pose) {
  if (pose === 'seated') return '🪑 Đang ngồi ghế';
  if (pose === 'kneeling_altar' || pose === 'kneeling_vip') return '🧎 Đang quỳ cầu nguyện';
  if (pose === 'praying' || pose === 'confessing' || pose === 'queuing_confession') {
    return '🙏 Đang cầu nguyện';
  }
  return pose === 'walking' ? '🚶 Đang đi dạo' : '🧍 Đang đứng';
}

/** Renders the top-left online count, candles lit count, and Online Parishioners Popover list. */
export function renderOnlineHeaderAndPopover() {
  const count = state.onlineDirectory.length;
  if (dom.onlineCountText) {
    dom.onlineCountText.textContent =
      state.waitingQueueTotalCount > 0
        ? `${count} đang online (+${state.waitingQueueTotalCount})`
        : `${count} đang online`;
  }
  if (dom.candlesCountText) {
    dom.candlesCountText.textContent =
      state.totalCandlesLitCount <= UI_CONFIG.MAX_CANDLE_SLOTS
        ? `${state.totalCandlesLitCount} / ${UI_CONFIG.MAX_CANDLE_SLOTS} nến sáng`
        : `${state.totalCandlesLitCount} nến đã thắp`;
  }
  actions.renderCapacityAndQueueUi?.();

  if (!dom.onlinePlayersListEl) return;
  clearChildren(dom.onlinePlayersListEl);
  if (count === 0) {
    const empty = document.createElement('div');
    empty.className = 'online-item';
    empty.textContent = 'Chưa có ai trong nhà thờ';
    return void dom.onlinePlayersListEl.appendChild(empty);
  }

  state.onlineDirectory.forEach((p) => {
    const item = document.createElement('div');
    const isMe = p.playerId === state.myPlayerId;
    item.className = `online-item${isMe ? ' is-me' : ''}`;
    const left = document.createElement('span');
    left.className = 'online-item-name-wrap';
    const lv = isMe
      ? Math.max(1, Number(state.myLevel) || Number(p.level) || 1)
      : Math.max(1, Number(p.level) || Number(state.playersMap.get(p.playerId)?.char?.level) || 1);
    const badgeEl = actions.createGunnyLevelBadgeNode?.(lv, { showLvText: true, compact: true });
    if (badgeEl) left.appendChild(badgeEl);
    const nameSpan = document.createElement('span');
    nameSpan.textContent = `${p.nickname}${isMe ? ' (Bạn)' : ''}`;
    left.appendChild(nameSpan);
    const right = document.createElement('span');
    right.className = 'online-item-pose';
    right.textContent = poseToVietnameseLabel(p.pose);
    item.append(left, right);
    dom.onlinePlayersListEl.appendChild(item);
  });
}

/** Updates the camera mode label and active state on the camera toggle buttons. */
export function updateCameraModeLabel() {
  const isOverview = state.cameraMode === 'overview';
  if (dom.cameraModeLabel) dom.cameraModeLabel.textContent = isOverview ? 'Toàn cảnh' : 'Theo nhân vật';
  dom.btnCameraMode?.classList.toggle('is-active', isOverview);
  dom.btnBlCamera?.classList.toggle('is-active', isOverview);
}

/** Toggles between third-person follow camera and sanctuary/courtyard overview camera. */
function toggleCameraMode() {
  state.cameraMode = state.cameraMode === 'follow' ? 'overview' : 'follow';
  updateCameraModeLabel();
  showCenterToast(
    state.cameraMode === 'overview'
      ? '🎥 Góc nhìn: Toàn cảnh Thánh Đường'
      : '🎥 Góc nhìn: Theo chân nhân vật'
  );
}

/** Updates the bottom-right speaker icon, mute state, and volume slider UI. */
export function renderLocalAudioButton() {
  const effectiveMuted = state.localMuted || state.localVolPct <= 0;
  dom.svgSpeakerOn?.classList.toggle('is-hidden', effectiveMuted);
  dom.svgSpeakerOff?.classList.toggle('is-hidden', !effectiveMuted);
  dom.btnAudioToggle?.classList.toggle('is-muted', effectiveMuted);
  if (dom.lblLocalVol) dom.lblLocalVol.textContent = state.localMuted ? '0%' : `${state.localVolPct}%`;
  if (dom.inpLocalVol) dom.inpLocalVol.value = String(state.localMuted ? 0 : state.localVolPct);
}

/**
 * Computes button labels for the Confessional dock and bottom-left buttons.
 */
function computeConfessButtonLabels(massLocked, qCnt) {
  if (massLocked) return { dockLabel: 'Đang Lễ', blLabel: '⛪ Tòa giải tội (Đang Lễ)' };
  if (state.myConfessionalStatus === 'active') {
    return { dockLabel: 'Trong bục', blLabel: 'Trong tòa giải tội' };
  }
  if (state.myConfessionalStatus === 'queued') {
    const pos = state.myConfessQueuePos || 1;
    return { dockLabel: `Chờ #${pos}`, blLabel: `Tòa giải tội (#${pos})` };
  }
  if (state.publicConfessionalState.busy) {
    const blBusy = qCnt > 0 ? `Tòa giải tội (${qCnt} chờ)` : 'Tòa giải tội (Đang bận)';
    return { dockLabel: 'Xếp hàng', blLabel: blBusy };
  }
  return { dockLabel: 'Xưng tội', blLabel: 'Tòa giải tội' };
}

/**
 * Synchronizes the Confessional dock button, badge, and bottom-left button states.
 */
function syncConfessActionButtons() {
  const massLocked = isMassCurrentlyActive();
  const isEngaged =
    !massLocked && (state.myConfessionalStatus === 'active' || state.myConfessionalStatus === 'queued');
  const qCnt = massLocked ? 0 : Math.max(0, Number(state.publicConfessionalState.queueCount) || 0);
  const titleText = massLocked
    ? UI_MESSAGES.MASS_NO_CONFESS_TOAST
    : 'Vào Bục Xưng Tội 100% Ẩn danh (Phím C)';
  const { dockLabel, blLabel } = computeConfessButtonLabels(massLocked, qCnt);

  for (const [btn, lbl, text] of [
    [dom.btnActConfess, dom.lblActConfess, dockLabel],
    [dom.btnBlConfessRoom, dom.lblBlConfess, blLabel]
  ]) {
    if (!btn || !lbl) continue;
    btn.classList.toggle('is-active', isEngaged);
    btn.classList.toggle('is-mass-locked', massLocked);
    btn.setAttribute('aria-disabled', massLocked ? 'true' : 'false');
    btn.title = titleText;
    lbl.textContent = text;
  }

  if (dom.confessDockBadge) {
    const showBadge = !massLocked && (qCnt > 0 || state.publicConfessionalState.busy);
    dom.confessDockBadge.classList.toggle('is-hidden', !showBadge);
    if (showBadge) dom.confessDockBadge.textContent = String(qCnt > 0 ? qCnt : 1);
  }
}

/**
 * Updates Grotto and Community Hall active states on the action dock.
 */
function syncCourtyardActionButtons(local) {
  const pz = local.char.group.position.z;
  const px = local.char.group.position.x;
  const inCourtyard = pz > WAYPOINT_BOUNDS.COURTYARD_GROTTO_Z;
  const nearHall = inCourtyard && px < WAYPOINT_BOUNDS.COMMUNITY_HALL_MAX_X;

  dom.btnActGrotto?.classList.toggle('is-active', inCourtyard && !nearHall);
  if (dom.lblActGrotto) dom.lblActGrotto.textContent = inCourtyard ? 'Vào Nhà Thờ' : 'Hang Đá';
  dom.btnBlGrotto?.classList.toggle('is-active', inCourtyard);
  if (dom.lblBlGrotto) dom.lblBlGrotto.textContent = inCourtyard ? '⛪ Vào Nhà Thờ' : 'Hang Đá Bêlem';
  dom.btnActCommunityHall?.classList.toggle('is-active', nearHall);
}

/**
 * Updates all right-dock and bottom-left sacred action buttons according to pose and location.
 */
export function updateActionBarButtons() {
  const local = getLocalEntry();
  if (!local) {
    if (dom.lblActSit) dom.lblActSit.textContent = 'Ngồi ghế';
    if (dom.lblActKneel) dom.lblActKneel.textContent = 'Quỳ lễ';
    return;
  }
  const pose = local.char.poseState;
  const isSeated = pose === 'seated';
  const isKneeling = pose === 'kneeling_altar' || pose === 'kneeling_vip';
  const lockedInBooth = state.myConfessionalStatus === 'active';

  dom.btnActSit?.classList.toggle('is-active', isSeated);
  dom.btnBlSit?.classList.toggle('is-active', isSeated);
  if (dom.lblActSit) dom.lblActSit.textContent = isSeated ? 'Đứng dậy' : 'Ngồi ghế';

  dom.btnActKneel?.classList.toggle('is-active', isKneeling);
  if (dom.lblActKneel) dom.lblActKneel.textContent = isKneeling ? 'Đứng dậy' : 'Quỳ lễ';
  dom.btnActPray?.classList.toggle('is-active', pose === 'praying');

  const lockableBtns = [
    dom.btnActSit, dom.btnActKneel, dom.btnActCandle, dom.btnActRosary, dom.btnActGrotto,
    dom.btnActCommunityHall, dom.btnActPray, dom.btnActDonate,
    dom.btnDockHonor, dom.btnBlSit, dom.btnBlGrotto
  ];
  for (const btn of lockableBtns) {
    if (!btn) continue;
    btn.classList.toggle('is-disabled', lockedInBooth);
    btn.disabled = lockedInBooth;
  }

  syncCourtyardActionButtons(local);
  syncConfessActionButtons();
}

/**
 * Handles clicking the bottom-right Music Info / Next Noel Track button.
 */
async function handleMusicInfoClick() {
  await state.audio?.unlock().catch(() => {
    // Ignore unlock failure
  });
  if (state.audio?.inCourtyard) {
    if (state.lastServerSettings.audioEnabled === false) {
      return void showCenterToast('🔇 Nhạc nền hiện đang tạm tắt');
    }
    state.audio.nextNoelTrack();
    const noelTrack = state.audio.getCurrentNoelTrack();
    if (noelTrack) {
      showCenterToast(
        `🎄 Nhạc Noel Sân Nhà Thờ (${state.audio.noelTrackIndex + 1}/${state.audio.noelPlaylist.length}): ${noelTrack.title}`
      );
    }
    return;
  }
  if (state.currentMassState?.active) {
    const rite =
      state.currentMassState.riteTitle ||
      state.currentMassState.sectionTitle ||
      'Phụng vụ Thánh Lễ';
    return void showCenterToast(`🎵 Đang cử hành Thánh Lễ: ${rite}`);
  }
  const mode = state.lastServerSettings.musicMode;
  if (state.lastServerSettings.audioEnabled === false || mode === 'off') {
    return void showCenterToast('🔇 Nhạc nền Nhà Thờ hiện đang tạm tắt');
  }
  if (mode === 'synth') {
    return void showCenterToast('🎹 Đang phát: Đàn Đại Quản Cầm Nhà Thờ (Synth Organ)');
  }
  const defaultTrack = '01-ave-maria-hoa-tau.mp3';
  const curFile = state.audio?.currentTrackFile || defaultTrack;
  const cleanName =
    curFile === defaultTrack
      ? 'Ave Maria Hòa Tấu (Nhạc nền không lời nhẹ nhàng)'
      : curFile.replace(/\.(mp3|ogg)$/i, '').replace(/[-_]+/g, ' ');
  showCenterToast(`🎹 Nhạc nền Thánh Đường: ${cleanName}`);
}

/**
 * Persists local audio mute/volume preferences and synchronizes the audio engine.
 */
async function persistAndApplyLocalAudio(wasMuted) {
  writeStorageItem(STORAGE_KEYS.LOCAL_VOL, String(state.localVolPct));
  writeStorageItem(STORAGE_KEYS.LOCAL_MUTE, state.localMuted ? '1' : '0');
  renderLocalAudioButton();
  state.audio?.applySettings({
    localMuted: state.localMuted,
    localMasterVolume: state.localVolPct / 100
  });
  if (!state.localMuted) {
    await state.audio?.unlock().catch(() => {
      // Ignore unlock error
    });
    if (wasMuted) actions.resumeConfessionalVoiceAfterUnmuteIfNeeded?.();
  }
}

/**
 * Binds audio mute/volume controls and music info button in the bottom-right HUD.
 */
function bindAudioHudControls() {
  renderLocalAudioButton();

  dom.btnAudioToggle?.addEventListener('click', () => {
    const wasMuted = state.localMuted;
    state.localMuted = !state.localMuted;
    if (!state.localMuted && state.localVolPct <= 0) state.localVolPct = UI_CONFIG.DEFAULT_VOL_PCT;
    persistAndApplyLocalAudio(wasMuted);
  });

  if (dom.btnVolPct && dom.localVolPopover) {
    dom.btnVolPct.addEventListener('click', (e) => {
      e.stopPropagation();
      dom.localVolPopover.classList.toggle('is-hidden');
    });
  }

  dom.inpLocalVol?.addEventListener('input', () => {
    const wasMuted = state.localMuted;
    const val = Math.max(0, Math.min(100, Math.round(Number(dom.inpLocalVol.value) || 0)));
    state.localVolPct = val;
    state.localMuted = val <= 0;
    persistAndApplyLocalAudio(wasMuted);
  });

  dom.btnMusicInfo?.addEventListener('click', handleMusicInfoClick);
}

/**
 * Binds outside-click dismissal for floating popovers (Online list, Quick Prayers, Volume).
 */
function bindOutsidePopoverDismissal() {
  document.addEventListener('pointerdown', (e) => {
    if (
      dom.onlinePopover &&
      !dom.onlinePopover.classList.contains('is-hidden') &&
      !dom.onlinePopover.contains(e.target) &&
      !dom.btnOnlineToggle?.contains(e.target) &&
      !dom.btnBlOnline?.contains(e.target)
    ) {
      dom.onlinePopover.classList.add('is-hidden');
    }
    if (
      dom.quickPrayersPopover &&
      !dom.quickPrayersPopover.classList.contains('is-hidden') &&
      !dom.quickPrayersPopover.contains(e.target) &&
      !dom.btnQuickPrayerToggle?.contains(e.target)
    ) {
      dom.quickPrayersPopover.classList.add('is-hidden');
      dom.btnQuickPrayerToggle?.classList.remove('is-active');
    }
    if (
      dom.localVolPopover &&
      !dom.localVolPopover.classList.contains('is-hidden') &&
      !dom.localVolPopover.contains(e.target) &&
      !dom.btnVolPct?.contains(e.target)
    ) {
      dom.localVolPopover.classList.add('is-hidden');
    }
  });
}

/**
 * Handles clicking the Leave Church button and resets local session state.
 */
function handleLeaveChurchClick() {
  if (!state.hasJoined) return;
  state.socket?.emit('player:leave', () => {
    if (state.myPlayerId) removePlayerEntity(state.myPlayerId, { walkOut: false });
    state.hasJoined = false;
    state.myPlayerId = null;
    setJoinedHudVisible(false);
    dom.joystickZone?.classList.add('is-hidden');
    dom.chatPanel?.classList.add('is-hidden');
    dom.btnChatFab?.classList.remove('is-active');
    actions.closeDonateModal?.();
    actions.closeHonorBoardModal?.();
    actions.resetConfessionalClientState?.();
    actions.syncHonorBoardsVisibility?.();
    state.cameraMode = 'overview';
    updateCameraModeLabel();
    actions.openEntryModal?.({ editMode: false });
  });
}

/**
 * Binds fullscreen, clean HUD, camera mode, and leave-church buttons.
 */
function bindFullscreenAndLeaveControls() {
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Ignore fullscreen rejection
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        // Ignore exit fullscreen error
      });
    }
  };
  dom.btnTopFullscreen?.addEventListener('click', toggleFullscreen);
  dom.btnBlFullscreen?.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', () => {
    const isFs = Boolean(document.fullscreenElement);
    dom.btnTopFullscreen?.classList.toggle('is-active', isFs);
    dom.btnBlFullscreen?.classList.toggle('is-active', isFs);
  });

  dom.btnCleanHud?.addEventListener('click', () => {
    setCleanHudHidden(true);
    showCenterToast('👁️ Đã ẩn giao diện để ngắm Nhà Thờ (nhấn phím H hoặc nút góc phải để hiện lại)');
  });
  dom.btnRestoreHud?.addEventListener('click', () => setCleanHudHidden(false));

  dom.btnCameraMode?.addEventListener('click', toggleCameraMode);
  dom.btnBlCamera?.addEventListener('click', toggleCameraMode);
  dom.btnBlSit?.addEventListener('click', () => actions.handleToggleSit?.());
  dom.btnBlConfessRoom?.addEventListener('click', () => actions.openOrJoinConfessional?.());
  dom.btnLeaveChurch?.addEventListener('click', handleLeaveChurchClick);
}

/**
 * Initializes top HUD, right action dock, camera/fullscreen toggles, and audio buttons.
 */
export function initHudQuickControls() {
  actions.setCleanHudHidden = setCleanHudHidden;
  actions.setJoinedHudVisible = setJoinedHudVisible;
  actions.scheduleControlsHintAutoFade = scheduleControlsHintAutoFade;
  actions.renderOnlineHeaderAndPopover = renderOnlineHeaderAndPopover;
  actions.updateCameraModeLabel = updateCameraModeLabel;
  actions.updateActionBarButtons = updateActionBarButtons;

  const toggleOnline = (e) => {
    e?.stopPropagation();
    dom.onlinePopover?.classList.toggle('is-hidden');
  };
  dom.btnOnlineToggle?.addEventListener('click', toggleOnline);
  dom.btnBlOnline?.addEventListener('click', toggleOnline);
  dom.btnCloseOnline?.addEventListener('click', () => dom.onlinePopover?.classList.add('is-hidden'));

  bindOutsidePopoverDismissal();

  dom.btnEditProfile?.addEventListener('click', () => actions.openEntryModal?.({ editMode: true }));
  dom.myProfileBadge?.addEventListener('click', () => actions.openEntryModal?.({ editMode: true }));
  dom.btnDockCollapse?.addEventListener('click', () =>
    dom.rightActionDock?.classList.toggle('is-collapsed')
  );

  dom.btnTopHonorPill?.addEventListener('click', () => actions.openHonorBoardModal?.('recent'));
  dom.btnDockHonor?.addEventListener('click', () => actions.openHonorBoardModal?.('recent'));
  dom.btnToggleSideBoards?.addEventListener('click', () => {
    if (state.lastServerSettings.donationEnabled === false) {
      return void showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
    }
    state.sideBoardsPinned = !state.sideBoardsPinned;
    if (state.sideBoardsPinned) {
      state.honorLeftCollapsed = false;
      state.honorRightCollapsed = isMobileUiViewport();
    }
    actions.syncHonorBoardsVisibility?.();
    showCenterToast(
      state.sideBoardsPinned
        ? '📌 Đã bật 2 Bảng Công Ích nổi 2 bên màn hình'
        : '✨ Đã ẩn 2 Bảng Công Ích nổi cho thoáng màn hình (bấm "Bảng vàng" để xem)'
    );
  });

  bindFullscreenAndLeaveControls();
  bindAudioHudControls();
}
