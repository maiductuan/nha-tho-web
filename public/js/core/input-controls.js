/**
 * Free-roam input controls: keyboard shortcuts, multi-touch virtual joystick,
 * 3D canvas camera orbit/pinch-zoom, and 3D raycast hit-testing.
 * @module public/js/core/input-controls
 */

import * as THREE from 'three';
import { VIEWPORT_CONFIG, CAMERA_CONFIG, PHYSICS_CONFIG } from '../config/web-config.js';
import { state, actions, isTypingInInput } from './app-state.js';
import {
  dom, getCanvasRectFast, isDonateModalOpen, isHonorBoardModalOpen,
  isConfessionalModalOpen, isCommunityHallModalOpen, isRosaryPrayerModalOpen,
  isWordWishModalOpen, isCandleModalOpen, isAccountPromptModalOpen, isAnyModalBlockingWorldLook,
  isPortraitMobileViewport, isTouchCapable, isRosaryHudActive
} from './dom-registry.js';

// Shared 3D raycaster instances and movement key lookup set
const boardRaycaster = new THREE.Raycaster();
const boardPointerNdc = new THREE.Vector2();
const MOVEMENT_KEY_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
]);

/** Toggles the on-screen touch joystick visibility based on device and chat state. */
export function updateTouchJoystickVisibility() {
  if (!dom.joystickZone) return;
  const blockedByMobileChat = isPortraitMobileViewport() && !state.isChatMinimized;
  const shouldShow =
    state.hasJoined &&
    !blockedByMobileChat &&
    (isTouchCapable() || window.innerWidth <= VIEWPORT_CONFIG.TOUCH_JOYSTICK_MAX_WIDTH);
  dom.joystickZone.classList.toggle('is-hidden', !shouldShow);
}

/** Updates virtual joystick knob position and normalized vector from pointer coordinates. */
function updateJoystickFromPointer(clientX, clientY) {
  if (!dom.joystickBase || !dom.joystickStick) return;
  const rect = dom.joystickBase.getBoundingClientRect();
  const baseWidth = rect.width || PHYSICS_CONFIG.JOYSTICK_FALLBACK_WIDTH;
  const maxRadius = Math.max(
    PHYSICS_CONFIG.JOYSTICK_MIN_RADIUS,
    baseWidth * PHYSICS_CONFIG.JOYSTICK_RADIUS_RATIO
  );
  let dx = clientX - (rect.left + rect.width / 2);
  let dy = clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }
  // Translate visual knob and normalize [-1, 1] movement vector
  dom.joystickStick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  state.joyVector.x = dx / maxRadius;
  state.joyVector.y = -dy / maxRadius;
}

/** Resets the virtual joystick state and returns the stick to center. */
export function resetJoystick() {
  state.activeJoyPointerId = null;
  state.joyVector.x = 0;
  state.joyVector.y = 0;
  if (dom.joystickStick) dom.joystickStick.style.transform = 'translate(0px, 0px)';
}

/** Shared raycast utility against a list of 3D cathedral hit meshes. */
function raycastCathedralMeshes(meshes, clientX, clientY) {
  if (!state.hasJoined || !state.camera || !meshes || meshes.length === 0) return [];
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return [];
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, state.camera);
  return boardRaycaster.intersectObjects(meshes, false);
}

/** Checks 3D community hall hit meshes and returns a modal open action if hit. */
function findCommunityHallHitAction(cath, clientX, clientY) {
  const hits = raycastCathedralMeshes(cath.communityHallHitMeshes, clientX, clientY);
  if (!hits.length) return null;
  for (const h of hits) {
    const slotIdx = h.object?.userData?.goodDeedSlotIndex;
    if (Number.isFinite(slotIdx)) return () => actions.openCommunityHallModal?.({ slotIndex: slotIdx });
  }
  return () => actions.openCommunityHallModal?.({ slotIndex: null });
}

/**
 * Evaluates all interactive 3D landmarks under the given screen coordinate in priority order
 * and returns the corresponding interaction callback, or null if no landmark was hit.
 */
function findInteractive3dLandmarkAt(clientX, clientY) {
  const cath = state.cathedral;
  if (!state.hasJoined || !cath) return null;
  const donateOn = state.lastServerSettings.donationEnabled !== false;

  if (raycastCathedralMeshes(cath.confessionalHitMeshes, clientX, clientY).length > 0) {
    return () => actions.openOrJoinConfessional?.();
  }
  if (
    donateOn &&
    (!cath.grottoDonationBox || cath.grottoDonationBox.group.visible) &&
    raycastCathedralMeshes(cath.grottoDonationBoxHitMeshes, clientX, clientY).length > 0
  ) {
    return () => actions.openDonateModal?.();
  }
  const chAction = findCommunityHallHitAction(cath, clientX, clientY);
  if (chAction) return chAction;

  if (raycastCathedralMeshes(cath.holyWaterHitMeshes, clientX, clientY).length > 0) {
    return () => actions.walkToHolyWaterFont3d?.();
  }
  if (raycastCathedralMeshes(cath.baptisteryHitMeshes, clientX, clientY).length > 0) {
    return () => actions.walkToBaptisteryFont3d?.();
  }
  const wishHits = raycastCathedralMeshes(cath.wishTreeHitMeshes, clientX, clientY);
  if (wishHits.length > 0) {
    const isStand = Boolean(wishHits[0]?.object?.userData?.isWordWishStand);
    return () => (isStand ? actions.walkAndPluckSacredWord3d?.() : actions.openWordWishModal?.('wish'));
  }

  const shrineHits = raycastCathedralMeshes(cath.shrineHitMeshes, clientX, clientY);
  const shrineType = shrineHits[0]?.object?.userData?.shrineType;
  if (shrineType === 'mary') return () => actions.handlePrayAtMarianShrine?.();
  if (shrineType === 'joseph') return () => actions.handlePrayAtJosephShrine?.();

  const benchHits = raycastCathedralMeshes(cath.courtyardBenchHitMeshes, clientX, clientY);
  const benchIndex = benchHits[0]?.object?.userData?.benchIndex;
  if (Number.isFinite(benchIndex)) return () => actions.handleSitAtCourtyardBench?.(benchIndex);

  if (donateOn) {
    const boardHits = raycastCathedralMeshes(cath.donationBoardHitMeshes, clientX, clientY);
    if (boardHits.length > 0) {
      const tab = boardHits[0].object?.userData?.boardSide === 'right' ? 'recent' : 'top';
      return () => actions.openHonorBoardModal?.(tab);
    }
  }
  return null;
}

/** Dispatches 3D object interactions when the user taps/clicks on the canvas without dragging. */
function dispatchCanvasTapInteraction(clientX, clientY) {
  if (isAnyModalBlockingWorldLook()) return;
  const actionFn = findInteractive3dLandmarkAt(clientX, clientY);
  if (actionFn) actionFn();
}

/** Updates cursor style on desktop mouse hover over interactive 3D landmarks. */
function handleCanvasMouseHover(e) {
  state.isMouseOverCanvas = true;
  const nowPerf = performance.now();
  if (!state.hasJoined || isAnyModalBlockingWorldLook()) return;

  // Throttle raycast hover checks to avoid excessive CPU usage on high-Hz mice
  if (nowPerf - state.lastHoverRaycastAt >= PHYSICS_CONFIG.HOVER_RAYCAST_INTERVAL_MS) {
    state.lastHoverRaycastAt = nowPerf;
    const hoverInteractive = findInteractive3dLandmarkAt(e.clientX, e.clientY) !== null;
    const nextCursor = hoverInteractive ? 'pointer' : '';
    if (dom.canvas && dom.canvas.style.cursor !== nextCursor) dom.canvas.style.cursor = nextCursor;
  }
  state.lastFreeMouseX = e.clientX;
  state.lastFreeMouseY = e.clientY;
  state.lastFreeMouseMoveAt = nowPerf;
}

/** Calculates Euclidean distance between two active touch pointers on the canvas. */
function getTwoPointerDistance() {
  const pts = Array.from(state.canvasPointers.values());
  return pts.length < 2 ? 0 : Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

/** Handles 2-finger pinch zoom gesture on the 3D canvas. */
function handleCanvasPinchMove() {
  const newDist = getTwoPointerDistance();
  if (state.lastPinchDist > 0 && newDist > 0) {
    const delta = state.lastPinchDist - newDist;
    if (state.cameraMode !== 'follow') {
      state.cameraMode = 'follow';
      actions.updateCameraModeLabel?.();
    }
    const pinchScale =
      state.camDist > CAMERA_CONFIG.PINCH_DIST_THRESHOLD
        ? CAMERA_CONFIG.PINCH_SCALE_FAR
        : CAMERA_CONFIG.PINCH_SCALE_NEAR;
    state.camDist = Math.max(
      CAMERA_CONFIG.MIN_DIST,
      Math.min(CAMERA_CONFIG.MAX_DIST, state.camDist + delta * pinchScale)
    );
  }
  state.lastPinchDist = newDist;
}

/** Normalizes active pointer tracking before registering a new canvas pointerdown. */
function prepareCanvasPointerTracking(e) {
  // On mobile portrait, touching the 3D world dismisses open chat so user can roam
  if (state.hasJoined && isPortraitMobileViewport() && !state.isChatMinimized) {
    if (document.activeElement === dom.chatInput) dom.chatInput.blur();
    actions.setChatMinimized?.(true);
  }
  if (e.pointerType === 'mouse') {
    state.canvasPointers.clear();
    state.activeCamPointerId = null;
    state.lastPinchDist = 0;
    state.lastFreeMouseX = e.clientX;
    state.lastFreeMouseY = e.clientY;
    state.lastFreeMouseMoveAt = performance.now();
    state.isMouseOverCanvas = true;
  } else if (state.activeCamPointerId !== null && !state.canvasPointers.has(state.activeCamPointerId)) {
    state.activeCamPointerId = null;
  }
}

/** Handles pointerdown on the 3D canvas for orbit dragging or pinch-zoom initialization. */
function handleCanvasPointerDown(e) {
  if (e.pointerId === state.activeJoyPointerId) return;
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;

  prepareCanvasPointerTracking(e);
  state.canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    dom.canvas?.setPointerCapture(e.pointerId);
  } catch (_err) {
    // Ignore pointer capture errors on synthetic events
  }

  if (state.canvasPointers.size === 2) {
    state.lastPinchDist = getTwoPointerDistance();
    state.camPointerMovedDist = PHYSICS_CONFIG.PINCH_DISABLE_TAP_DIST;
    return;
  }
  if (state.activeCamPointerId === null) {
    state.activeCamPointerId = e.pointerId;
    state.lastCamDragX = e.clientX;
    state.lastCamDragY = e.clientY;
    state.camPointerMovedDist = 0;
  }
}

/** Handles pointermove on the 3D canvas for pinch-zoom, hover raycast, or camera orbit. */
function handleCanvasPointerMove(e) {
  if (e.pointerType === 'mouse' && e.buttons === 0 && state.activeCamPointerId === e.pointerId) {
    releaseCanvasPointer(e, false);
  }
  if (state.canvasPointers.has(e.pointerId)) {
    state.canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  if (state.canvasPointers.size >= 2 && state.hasJoined) return void handleCanvasPinchMove();
  if (e.pointerType === 'mouse' && e.buttons === 0 && e.pointerId !== state.activeCamPointerId) {
    return void handleCanvasMouseHover(e);
  }
  if (e.pointerId !== state.activeCamPointerId) return;

  // Apply orbit camera yaw & pitch delta from pointer drag
  const dx = e.clientX - state.lastCamDragX;
  const dy = e.clientY - state.lastCamDragY;
  state.camPointerMovedDist += Math.hypot(dx, dy);
  state.lastCamDragX = e.clientX;
  state.lastCamDragY = e.clientY;
  if (e.pointerType === 'mouse') {
    state.lastFreeMouseX = e.clientX;
    state.lastFreeMouseY = e.clientY;
    state.lastFreeMouseMoveAt = performance.now();
  }
  if (state.cameraMode !== 'follow' && state.hasJoined) {
    state.cameraMode = 'follow';
    actions.updateCameraModeLabel?.();
  }
  state.camYaw -= dx * CAMERA_CONFIG.DRAG_YAW_FACTOR;
  state.camPitch = Math.max(
    CAMERA_CONFIG.MIN_PITCH,
    Math.min(CAMERA_CONFIG.MAX_PITCH, state.camPitch + dy * CAMERA_CONFIG.DRAG_PITCH_FACTOR)
  );
}

/** Releases an active pointer from the 3D canvas and triggers tap interaction if stationary. */
function releaseCanvasPointer(e, allowTap) {
  state.canvasPointers.delete(e.pointerId);
  if (state.canvasPointers.size < 2) state.lastPinchDist = 0;
  if (e.pointerId !== state.activeCamPointerId) return;

  const wasTap =
    allowTap &&
    state.camPointerMovedDist < PHYSICS_CONFIG.TAP_MAX_MOVE_PX &&
    state.canvasPointers.size === 0;
  state.activeCamPointerId = null;

  if (state.canvasPointers.size === 1) {
    const [remId, remPt] = state.canvasPointers.entries().next().value;
    state.activeCamPointerId = remId;
    state.lastCamDragX = remPt.x;
    state.lastCamDragY = remPt.y;
    state.camPointerMovedDist = PHYSICS_CONFIG.PINCH_DISABLE_TAP_DIST;
  }
  if (wasTap && state.hasJoined) dispatchCanvasTapInteraction(e.clientX, e.clientY);
}

/** Handles Escape key dismissal of open modals, inputs, or clean HUD mode. */
function handleEscapeKey(e) {
  if (isConfessionalModalOpen()) {
    e.preventDefault();
    if (state.myConfessionalStatus === 'active' && state.activeConfessionSession?.penanceCompleted) {
      actions.leaveConfessionalOrQueue?.();
    } else {
      actions.minimizeConfessionalModal?.();
    }
    return true;
  }
  const modalClosers = [
    [isAccountPromptModalOpen, () => actions.closeAccountPromptModal?.()],
    [isRosaryHudActive, () => actions.deactivateRosaryMode?.()],
    [isRosaryPrayerModalOpen, () => actions.closeRosaryPrayerModal?.()],
    [isWordWishModalOpen, () => actions.closeWordWishModal?.()],
    [isCommunityHallModalOpen, () => actions.closeCommunityHallModal?.()],
    [isDonateModalOpen, () => actions.closeDonateModal?.()],
    [isHonorBoardModalOpen, () => actions.closeHonorBoardModal?.()],
    [isCandleModalOpen, () => actions.closeCandleModal?.()]
  ];
  for (const [isOpenFn, closeFn] of modalClosers) {
    if (isOpenFn()) {
      e.preventDefault();
      closeFn();
      return true;
    }
  }
  if (isTypingInInput()) {
    document.activeElement.blur();
    return true;
  }
  if (state.isCleanHudHidden) {
    e.preventDefault();
    actions.setCleanHudHidden?.(false);
    return true;
  }
  return false;
}

/** Handles keyboard pagination and tab switching when the Honor Board Modal is open. */
function handleHonorModalKeys(e) {
  if (!isHonorBoardModalOpen() || isTypingInInput()) return false;
  if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    return actions.stepHonorModalPage?.(-1), true;
  }
  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    return actions.stepHonorModalPage?.(1), true;
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    return actions.setHonorModalTab?.(e.key === 'ArrowLeft' ? 'top' : 'recent'), true;
  }
  return false;
}

/** Intercepts movement and action keys while the player is locked inside the Confessional Booth. */
function handleActiveConfessionalKeys(e) {
  if (state.myConfessionalStatus !== 'active') return false;
  if (!state.activeConfessionSession) return actions.resetConfessionalClientState?.(), false;
  if (e.code === 'KeyE' || e.code === 'KeyC') {
    e.preventDefault();
    return actions.openConfessionalModalUi?.(), true;
  }
  if (MOVEMENT_KEY_CODES.has(e.code) || e.code === 'KeyF' || e.code === 'KeyG') {
    e.preventDefault();
    return actions.notifyLockedInsideConfessional?.(), true;
  }
  return false;
}

/** Dispatches single-key action hotkeys (E, F, C, G, B, V, R, Q) during free roam. */
function handleRoamActionHotkeys(e) {
  const hotkeyMap = {
    KeyE: () => actions.triggerProximityOrSitAction?.(),
    KeyF: () => actions.openCandleModal?.(),
    KeyC: () => actions.openOrJoinConfessional?.(),
    KeyG: () => state.lastServerSettings.donationEnabled !== false && actions.openDonateModal?.(),
    KeyB: () => actions.handleVisitOrLeaveGrotto?.(),
    KeyV: () => actions.openCommunityHallModal?.(),
    KeyR: () => actions.openRosaryPrayerModal?.(),
    KeyL: () => actions.walkAndPluckSacredWord3d?.(),
    KeyQ: () => actions.toggleQuestTrackerCard?.()
  };
  const handler = hotkeyMap[e.code];
  if (handler) {
    e.preventDefault();
    handler();
  }
}

/** Main window keydown listener for modals, chat focus, movement, and sacred action hotkeys. */
function handleWindowKeyDown(e) {
  if (e.key === 'Escape' && handleEscapeKey(e)) return;
  if (handleHonorModalKeys(e)) return;

  const canRoam = !isAnyModalBlockingWorldLook() && !isTypingInInput();
  if (e.key === 'Enter' && canRoam) {
    e.preventDefault();
    if (state.isCleanHudHidden) actions.setCleanHudHidden?.(false);
    dom.chatInput?.focus();
    return;
  }
  if (!canRoam) return;

  if (e.code === 'KeyH') {
    e.preventDefault();
    actions.setCleanHudHidden?.(!state.isCleanHudHidden);
    return;
  }
  if (handleActiveConfessionalKeys(e)) return;
  if (MOVEMENT_KEY_CODES.has(e.code)) state.keysDown.add(e.code);
  else handleRoamActionHotkeys(e);
}

/** Handles mouse wheel zoom on the 3D canvas. */
function handleCanvasWheel(e) {
  if (!state.hasJoined) return;
  e.preventDefault();
  if (state.cameraMode !== 'follow') {
    state.cameraMode = 'follow';
    actions.updateCameraModeLabel?.();
  }
  const zoomStepScale =
    state.camDist > CAMERA_CONFIG.WHEEL_DIST_FAR
      ? CAMERA_CONFIG.WHEEL_SCALE_FAR
      : state.camDist > CAMERA_CONFIG.WHEEL_DIST_MID
        ? CAMERA_CONFIG.WHEEL_SCALE_MID
        : CAMERA_CONFIG.WHEEL_SCALE_NEAR;
  state.camDist = Math.max(
    CAMERA_CONFIG.MIN_DIST,
    Math.min(CAMERA_CONFIG.MAX_DIST, state.camDist + e.deltaY * zoomStepScale)
  );
}

/** Binds pointer, contextmenu, and wheel events on the 3D canvas and window. */
function bindCanvasPointerEvents() {
  if (!dom.canvas) return;
  dom.canvas.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.isMouseOverCanvas = true;
    state.lastFreeMouseX = e.clientX;
    state.lastFreeMouseY = e.clientY;
    state.lastFreeMouseMoveAt = performance.now();
  });
  dom.canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.isMouseOverCanvas = false;
    state.lastFreeMouseX = null;
    state.lastFreeMouseY = null;
  });
  dom.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  dom.canvas.addEventListener('pointerdown', handleCanvasPointerDown);
  dom.canvas.addEventListener('pointermove', handleCanvasPointerMove);
  dom.canvas.addEventListener('pointerup', (e) => releaseCanvasPointer(e, true));
  dom.canvas.addEventListener('pointercancel', (e) => releaseCanvasPointer(e, false));
  dom.canvas.addEventListener('lostpointercapture', (e) => releaseCanvasPointer(e, false));

  const onWindowPointerRelease = (e) => {
    if (e.pointerId === state.activeCamPointerId || state.canvasPointers.has(e.pointerId)) {
      releaseCanvasPointer(e, false);
    }
  };
  window.addEventListener('pointerup', onWindowPointerRelease);
  window.addEventListener('pointercancel', onWindowPointerRelease);
  dom.canvas.addEventListener('wheel', handleCanvasWheel, { passive: false });
}

/** Initializes all keyboard, touch joystick, and 3D canvas pointer/wheel listeners. */
export function initInputControls() {
  actions.updateTouchJoystickVisibility = updateTouchJoystickVisibility;
  actions.resetJoystick = resetJoystick;

  window.addEventListener('keydown', handleWindowKeyDown);
  window.addEventListener('keyup', (e) => state.keysDown.delete(e.code));
  window.addEventListener('blur', () => {
    state.keysDown.clear();
    state.lastFreeMouseX = null;
    state.lastFreeMouseY = null;
    state.isMouseOverCanvas = false;
  });

  dom.chatInput?.addEventListener('focus', () => state.keysDown.clear());

  // Multi-touch safe virtual joystick pointer bindings
  dom.joystickBase?.addEventListener('pointerdown', (e) => {
    if (state.activeJoyPointerId !== null) return;
    state.activeJoyPointerId = e.pointerId;
    dom.joystickBase.setPointerCapture(e.pointerId);
    updateJoystickFromPointer(e.clientX, e.clientY);
  });
  dom.joystickBase?.addEventListener('pointermove', (e) => {
    if (e.pointerId === state.activeJoyPointerId) updateJoystickFromPointer(e.clientX, e.clientY);
  });
  dom.joystickBase?.addEventListener('pointerup', (e) => {
    if (e.pointerId === state.activeJoyPointerId) resetJoystick();
  });
  dom.joystickBase?.addEventListener('pointercancel', (e) => {
    if (e.pointerId === state.activeJoyPointerId) resetJoystick();
  });

  bindCanvasPointerEvents();
}
