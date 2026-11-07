/**
 * Local parishioner free-roam movement physics, collision resolution,
 * network movement emission, and third-person / overview camera controller.
 *
 * @module public/js/core/player-physics
 */

import * as THREE from 'three';
import { actions, getLocalEntry, isTypingInInput, state } from './app-state.js';
import {
  dom,
  isAnyModalBlockingWorldLook,
  isConfessionalModalOpen
} from './dom-registry.js';
import {
  createOrUpdatePlayerEntity,
  refreshKneelerFloorHalos,
  removePlayerEntity
} from './remote-players.js';
import { CAMERA_CONFIG, PHYSICS_CONFIG } from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';

const tmpDesiredCamPos = new THREE.Vector3();
const tmpDesiredCamLook = new THREE.Vector3();
const SPRING_COS_SIN_EPS = 0.0001;
const MIN_HORIZ_ARM_EPS = 0.001;

/**
 * Wraps a radian angle into the `[-PI, PI]` interval.
 *
 * @param {number} a - Angle in radians
 * @returns {number} Normalized angle in `[-PI, PI]`
 */
export function normalizeAngleRad(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Emits the local player's authoritative position, rotation, and posture to the server.
 */
export function emitLocalMoveImmediate() {
  const local = getLocalEntry();
  if (!local || !state.socket) return;
  const c = local.char;
  const inConfessQueue =
    state.myConfessionalStatus === 'queued' && c.poseState === 'queuing_confession';
  if (state.myConfessionalStatus === 'active' || inConfessQueue) {
    refreshKneelerFloorHalos();
    return;
  }
  state.lastNetMoveSentAt = performance.now();
  state.hasUnflushedTurnRot = false;
  state.socket.emit('player:move', {
    x: c.group.position.x,
    y: c.group.position.y,
    z: c.group.position.z,
    rotY: c.targetRotationY,
    pose: c.poseState,
    pewSeat: c.pewSeat,
    kneelSlot: c.kneelSlot
  });
  refreshKneelerFloorHalos();
}

/**
 * Cancels any active auto-walk waypoint sequence on the local character.
 */
export function cancelLocalAutoWalk() {
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (char.waypoints && char.waypoints.length > 0) {
    char.waypoints = [];
    char.onArriveCallback = null;
    char.walkSpeed = PHYSICS_CONFIG.WALK_SPEED_DEFAULT;
  }
}

/**
 * Checks whether a pose state requires standing up before walking.
 *
 * @param {string} poseState - Current character pose
 * @returns {boolean} True when character should stand up
 */
export function isStationaryPosture(poseState) {
  return (
    poseState === 'seated' ||
    poseState === 'kneeling_altar' ||
    poseState === 'kneeling_vip' ||
    poseState === 'praying' ||
    poseState === 'queuing_confession'
  );
}

/**
 * Reads active keyboard movement axes (`forward`, `right`, `turnYaw`).
 */
function readKeyboardInputAxes() {
  if (isTypingInInput() || isAnyModalBlockingWorldLook() || state.myConfessionalStatus === 'active') {
    return { forward: 0, right: 0, turnYaw: 0 };
  }
  const kd = state.keysDown;
  const forward = (kd.has('KeyW') || kd.has('ArrowUp') ? 1 : 0) - (kd.has('KeyS') || kd.has('ArrowDown') ? 1 : 0);
  const right = (kd.has('KeyD') ? 1 : 0) - (kd.has('KeyA') ? 1 : 0);
  const turnYaw = (kd.has('ArrowLeft') ? 1 : 0) - (kd.has('ArrowRight') ? 1 : 0);
  return { forward, right, turnYaw };
}

/**
 * Applies left/right arrow key yaw rotation to the camera and standing character.
 */
function applyKeyboardTurnYaw(char, turnYaw, dt, nowMs) {
  if (turnYaw !== 0) {
    if (state.cameraMode !== 'follow') {
      state.cameraMode = 'follow';
      actions.updateCameraModeLabel?.();
    }
    state.camYaw += turnYaw * PHYSICS_CONFIG.TURN_YAW_SPEED * dt;
    if (char.poseState === 'standing') {
      char.targetRotationY = Math.atan2(-Math.sin(state.camYaw), -Math.cos(state.camYaw));
      if (nowMs - state.lastNetMoveSentAt >= PHYSICS_CONFIG.NET_TURN_INTERVAL_MS) {
        emitLocalMoveImmediate();
      } else {
        state.hasUnflushedTurnRot = true;
      }
    }
  } else if (state.hasUnflushedTurnRot && char.poseState === 'standing') {
    emitLocalMoveImmediate();
  }
}

/**
 * Steps the local character across the floor plane according to camera-relative input.
 */
function applyManualWalkStep(char, forward, right, inputLen, dt, nowMs) {
  if (char.waypoints && char.waypoints.length > 0) {
    cancelLocalAutoWalk();
  }
  const normF = forward / Math.max(1, inputLen);
  const normR = right / Math.max(1, inputLen);
  const speedMag = Math.min(1, inputLen);

  if (isStationaryPosture(char.poseState)) {
    char.standUpForFreeRoam();
    actions.updateActionBarButtons?.();
  }

  const moveDirX = -Math.sin(state.camYaw) * normF + Math.cos(state.camYaw) * normR;
  const moveDirZ = -Math.cos(state.camYaw) * normF - Math.sin(state.camYaw) * normR;
  const stepDist = PHYSICS_CONFIG.WALK_SPEED_FREE * speedMag * dt;
  const curX = char.group.position.x;
  const curZ = char.group.position.z;

  const resolved = state.cathedral.resolveFreeRoamMovement(
    curX,
    curZ,
    curX + moveDirX * stepDist,
    curZ + moveDirZ * stepDist,
    PHYSICS_CONFIG.PLAYER_COLLIDER_RADIUS
  );
  char.group.position.set(resolved.x, resolved.y, resolved.z);

  if (Math.hypot(moveDirX, moveDirZ) > PHYSICS_CONFIG.MOVE_ROT_MIN_LEN) {
    char.targetRotationY = Math.atan2(moveDirX, moveDirZ);
  }
  char.poseState = 'walking';

  if (!state.hasMovedOnce && dom.controlsHintEl) {
    state.hasMovedOnce = true;
    setTimeout(() => {
      if (dom.controlsHintEl) dom.controlsHintEl.classList.add('is-faded');
    }, PHYSICS_CONFIG.CONTROLS_HINT_MOVED_FADE_MS);
  }
  if (nowMs - state.lastNetMoveSentAt >= PHYSICS_CONFIG.NET_MOVE_INTERVAL_MS) {
    emitLocalMoveImmediate();
  }
}

/**
 * Gently aligns follow-camera yaw behind the local character while auto-walking.
 */
function updateAutoWalkFollowYaw(char, dt, nowMs) {
  const mouseIdle = nowMs - state.lastFreeMouseMoveAt > PHYSICS_CONFIG.AUTOWALK_MOUSE_IDLE_MS;
  if (state.cameraMode === 'follow' && mouseIdle && state.activeCamPointerId === null) {
    const desiredCamYaw = normalizeAngleRad(char.targetRotationY + Math.PI);
    const diff = normalizeAngleRad(desiredCamYaw - state.camYaw);
    state.camYaw = normalizeAngleRad(
      state.camYaw + diff * Math.min(1, dt * PHYSICS_CONFIG.AUTOWALK_YAW_LERP_SPEED)
    );
  }
  if (nowMs - state.lastNetMoveSentAt >= PHYSICS_CONFIG.NET_AUTOWALK_INTERVAL_MS) {
    emitLocalMoveImmediate();
  }
}

/**
 * Blends touch virtual joystick input and handles confessional booth lock warnings.
 */
function blendTouchJoystickAxes(forward, right) {
  if (state.myConfessionalStatus === 'active' && !state.activeConfessionSession) {
    actions.resetConfessionalClientState?.();
  }
  const joyLen = Math.hypot(state.joyVector.x, state.joyVector.y);
  if (
    state.myConfessionalStatus === 'active' &&
    !isConfessionalModalOpen() &&
    joyLen > PHYSICS_CONFIG.JOYSTICK_CONFESS_WARN_DEADZONE
  ) {
    actions.notifyLockedInsideConfessional?.();
  }
  if (
    state.myConfessionalStatus !== 'active' &&
    !isAnyModalBlockingWorldLook() &&
    joyLen > PHYSICS_CONFIG.JOYSTICK_DEADZONE
  ) {
    return { forward: forward + state.joyVector.y, right: right + state.joyVector.x };
  }
  return { forward, right };
}

/**
 * Updates local free-roam physics, joystick blending, and network movement emission.
 *
 * @param {number} dt - Frame delta seconds
 */
export function updateLocalFreeRoam(dt) {
  const local = getLocalEntry();
  if (!local || !state.hasJoined) return;
  const char = local.char;

  const nowMs = performance.now();

  const kb = readKeyboardInputAxes();
  applyKeyboardTurnYaw(char, kb.turnYaw, dt, nowMs);
  const { forward, right } = blendTouchJoystickAxes(kb.forward, kb.right);

  const inputLen = Math.hypot(right, forward);
  if (inputLen > PHYSICS_CONFIG.INPUT_MIN_LEN) {
    // Auto-stop rosary mode when player starts moving
    if (state.rosaryActive) actions.deactivateRosaryMode?.();
    applyManualWalkStep(char, forward, right, inputLen, dt, nowMs);
  } else if (char.waypoints && char.waypoints.length > 0) {
    updateAutoWalkFollowYaw(char, dt, nowMs);
  } else if (char.poseState === 'walking') {
    char.poseState = 'standing';
    emitLocalMoveImmediate();
  }

  actions.updateProximityPrompt?.(false);
}

/**
 * Resolves the maximum X wall boundary for the follow-camera spring arm at `(p, probeZ)`.
 */
function resolveSpringArmMaxX(p, probeZ) {
  if (p.z > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z && probeZ > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) {
    return CAMERA_CONFIG.SPRING_MAX_CAM_X_COURTYARD;
  }
  const inTransept =
    p.z >= CAMERA_CONFIG.SPRING_TRANSEPT_MIN_Z &&
    p.z <= CAMERA_CONFIG.SPRING_TRANSEPT_MAX_Z &&
    probeZ >= CAMERA_CONFIG.SPRING_TRANSEPT_MIN_Z &&
    probeZ <= CAMERA_CONFIG.SPRING_TRANSEPT_MAX_Z;
  return inTransept ? CAMERA_CONFIG.SPRING_MAX_CAM_X_TRANSEPT : CAMERA_CONFIG.SPRING_MAX_CAM_X_NAVE;
}

/**
 * Clamps a 1D ray segment `origin + dir * maxDist` within `[minBound, maxBound]`.
 */
function clampRayAxis(origin, dir, maxDist, minBound, maxBound) {
  if (dir > SPRING_COS_SIN_EPS && origin + dir * maxDist > maxBound) {
    return Math.min(maxDist, Math.max(0, (maxBound - origin) / dir));
  }
  if (dir < -SPRING_COS_SIN_EPS && origin + dir * maxDist < minBound) {
    return Math.min(maxDist, Math.max(0, (minBound - origin) / dir));
  }
  return maxDist;
}

/**
 * Clamps the follow-camera horizontal spring-arm distance against Basilica walls.
 */
function clampInteriorSpringArm(p, sinYaw, cosYaw, horizDist) {
  const absX = Math.abs(p.x);
  const inSideAisle =
    absX > CAMERA_CONFIG.SPRING_SIDE_AISLE_MIN_X && absX < CAMERA_CONFIG.SPRING_SIDE_AISLE_MAX_X;
  const inExteriorOrPortal =
    p.z > CAMERA_CONFIG.SPRING_PORTAL_Z ||
    absX < CAMERA_CONFIG.SPRING_CENTER_AISLE_X ||
    inSideAisle;
  const maxCamZ = inExteriorOrPortal
    ? CAMERA_CONFIG.SPRING_MAX_CAM_Z_EXTERIOR
    : CAMERA_CONFIG.SPRING_MAX_CAM_Z_INTERIOR;

  const zClampedDist = clampRayAxis(
    p.z,
    cosYaw,
    horizDist,
    CAMERA_CONFIG.SPRING_MIN_CAM_Z,
    maxCamZ
  );
  const probeZ = p.z + cosYaw * zClampedDist;
  const maxCamX = resolveSpringArmMaxX(p, probeZ);
  return clampRayAxis(p.x, sinYaw, zClampedDist, -maxCamX, maxCamX);
}

/**
 * Updates the third-person follow camera around the local character.
 */
function updateFollowCamera(local, dt) {
  const p = local.char.group.position;
  const isPanoramicZoom = state.camDist > CAMERA_CONFIG.PANORAMIC_DIST_THRESHOLD;
  const zoomExcess = Math.max(0, state.camDist - CAMERA_CONFIG.PANORAMIC_BASE_DIST);
  const panoramicLookLift = zoomExcess * CAMERA_CONFIG.PANORAMIC_LOOK_LIFT_FACTOR;
  const panoramicHeightBoost = zoomExcess * CAMERA_CONFIG.PANORAMIC_HEIGHT_BOOST_FACTOR;
  const upBoostFactor =
    p.z > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z
      ? CAMERA_CONFIG.UP_LOOK_BOOST_COURTYARD
      : CAMERA_CONFIG.UP_LOOK_BOOST_NAVE;
  const upLookBoost = state.camPitch < 0 ? -state.camPitch * upBoostFactor : 0;
  const eyeOffset =
    local.char.poseState === 'seated'
      ? CAMERA_CONFIG.EYE_HEIGHT_SEATED
      : CAMERA_CONFIG.EYE_HEIGHT_STANDING;
  const baseEyeY = p.y + eyeOffset;
  tmpDesiredCamLook.set(p.x, baseEyeY + upLookBoost + panoramicLookLift, p.z);

  const horizDist = Math.cos(state.camPitch) * state.camDist;
  const vertDist = Math.sin(state.camPitch) * state.camDist;
  const sinYaw = Math.sin(state.camYaw);
  const cosYaw = Math.cos(state.camYaw);

  const maxArmDist = isPanoramicZoom
    ? horizDist
    : clampInteriorSpringArm(p, sinYaw, cosYaw, horizDist);
  const effectiveArmDist = Math.max(CAMERA_CONFIG.SPRING_MIN_ARM_DIST, maxArmDist);
  const armRatio = horizDist > MIN_HORIZ_ARM_EPS ? effectiveArmDist / horizDist : 1;

  const desiredY = Math.max(
    Math.max(CAMERA_CONFIG.SPRING_MIN_Y_FLOOR, p.y + CAMERA_CONFIG.SPRING_MIN_Y_REL),
    Math.min(
      CAMERA_CONFIG.SPRING_MAX_Y,
      baseEyeY + vertDist * Math.max(CAMERA_CONFIG.SPRING_MIN_ARM_RATIO, armRatio) + panoramicHeightBoost
    )
  );
  tmpDesiredCamPos.set(p.x + sinYaw * effectiveArmDist, desiredY, p.z + cosYaw * effectiveArmDist);

  const followLerp = Math.min(1, dt * CAMERA_CONFIG.FOLLOW_LERP_SPEED);
  state.smoothCamPos.lerp(tmpDesiredCamPos, followLerp);
  state.smoothCamLook.lerp(tmpDesiredCamLook, followLerp);
  state.camera.position.copy(state.smoothCamPos);
  state.camera.lookAt(state.smoothCamLook);
}

/**
 * Updates the 3D PerspectiveCamera position and look-at target each frame.
 *
 * @param {number} elapsedSec - Elapsed clock time in seconds
 * @param {number} dt - Frame delta time in seconds
 */
export function updateCamera(elapsedSec, dt) {
  const local = getLocalEntry();
  if (!state.hasJoined || !local) {
    const swayX = Math.sin(elapsedSec * CAMERA_CONFIG.WELCOME_SWAY_FREQ) * CAMERA_CONFIG.WELCOME_SWAY_AMP;
    tmpDesiredCamPos.set(swayX, CAMERA_CONFIG.WELCOME_POS_Y, CAMERA_CONFIG.WELCOME_POS_Z);
    tmpDesiredCamLook.set(0, CAMERA_CONFIG.WELCOME_LOOK_Y, CAMERA_CONFIG.WELCOME_LOOK_Z);
    const lerpFactor = Math.min(1, dt * CAMERA_CONFIG.WELCOME_LERP_SPEED);
    state.smoothCamPos.lerp(tmpDesiredCamPos, lerpFactor);
    state.smoothCamLook.lerp(tmpDesiredCamLook, lerpFactor);
    state.camera.position.copy(state.smoothCamPos);
    state.camera.lookAt(state.smoothCamLook);
    return;
  }

  if (state.cameraMode === 'overview') {
    const swayX = Math.sin(elapsedSec * CAMERA_CONFIG.OVERVIEW_SWAY_FREQ) * CAMERA_CONFIG.OVERVIEW_SWAY_AMP;
    if (local.char.group.position.z > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) {
      tmpDesiredCamPos.set(
        swayX * CAMERA_CONFIG.OVERVIEW_COURTYARD_SWAY_MULT,
        CAMERA_CONFIG.OVERVIEW_COURTYARD_POS_Y,
        CAMERA_CONFIG.OVERVIEW_COURTYARD_POS_Z
      );
      tmpDesiredCamLook.set(0, CAMERA_CONFIG.OVERVIEW_COURTYARD_LOOK_Y, CAMERA_CONFIG.OVERVIEW_COURTYARD_LOOK_Z);
    } else {
      tmpDesiredCamPos.set(swayX, CAMERA_CONFIG.OVERVIEW_NAVE_POS_Y, CAMERA_CONFIG.OVERVIEW_NAVE_POS_Z);
      tmpDesiredCamLook.set(0, CAMERA_CONFIG.OVERVIEW_NAVE_LOOK_Y, CAMERA_CONFIG.OVERVIEW_NAVE_LOOK_Z);
    }
    const lerpFactor = Math.min(1, dt * CAMERA_CONFIG.OVERVIEW_LERP_SPEED);
    state.smoothCamPos.lerp(tmpDesiredCamPos, lerpFactor);
    state.smoothCamLook.lerp(tmpDesiredCamLook, lerpFactor);
    state.camera.position.copy(state.smoothCamPos);
    state.camera.lookAt(state.smoothCamLook);
    return;
  }

  updateFollowCamera(local, dt);
}

/**
 * Applies a single remote player movement packet and returns true if their kneelSlot changed.
 *
 * @param {Object} pkt - Remote movement packet
 * @returns {boolean} True if `kneelSlot` changed
 */
export function applyRemoteMovePacket(pkt) {
  if (!pkt || pkt.playerId === state.myPlayerId) return false;
  const entry = state.playersMap.get(pkt.playerId);
  if (!entry) return false;
  const prevKneelSlot = entry.char.kneelSlot;
  entry.char.syncRemoteState(pkt);
  return prevKneelSlot !== entry.char.kneelSlot;
}

/** Applies a server-resolved pew seat, altar kneeler slot, or fallback position to the local player. */
export function handleLocalSeatResolved(pkt = {}) {
  const local = getLocalEntry();
  if (!local || state.myConfessionalStatus === 'active') return;
  if (pkt.pewSeat !== null && pkt.pewSeat !== undefined) {
    local.char.sitAtPewSeat(pkt.pewSeat);
  } else if (pkt.kneelSlot !== null && pkt.kneelSlot !== undefined) {
    local.char.kneelAtAltarSlot(pkt.kneelSlot);
  } else {
    if (Number.isFinite(pkt.x) && Number.isFinite(pkt.z)) {
      local.char.group.position.set(pkt.x, Number.isFinite(pkt.y) ? pkt.y : 0, pkt.z);
      local.char.netTargetPos.copy(local.char.group.position);
    }
    if (Number.isFinite(pkt.rotY)) {
      local.char.targetRotationY = pkt.rotY;
      local.char.group.rotation.y = pkt.rotY;
    }
    if (pkt.pose) {
      local.char.poseState = pkt.pose;
      local.char.netPose = pkt.pose;
    }
    local.char.pewSeat = null;
    local.char.kneelSlot = null;
  }
  refreshKneelerFloorHalos();
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.();
}

/** Transitions a previously joined player into the FIFO waiting queue if the room filled while offline. */
function demoteReconnectedPlayerToQueue(res) {
  if (state.myPlayerId) removePlayerEntity(state.myPlayerId, { walkOut: false });
  state.hasJoined = false;
  state.myPlayerId = null;
  actions.setJoinedHudVisible?.(false);
  dom.joystickZone?.classList.add('is-hidden');
  dom.chatPanel?.classList.add('is-hidden');
  dom.btnChatFab?.classList.remove('is-active');
  actions.closeDonateModal?.();
  actions.closeHonorBoardModal?.();
  actions.syncHonorBoardsVisibility?.();
  state.myQueuePosition = res.position || 1;
  state.waitingQueueTotalCount = res.queueLength || 1;
  if (Number.isFinite(res.realOnlineCount)) state.realOnlinePlayersCount = res.realOnlineCount;
  if (Number.isFinite(res.maxRealPlayers)) state.maxRealPlayersLimit = res.maxRealPlayers;
  dom.entryModal?.classList.remove('is-hidden');
  actions.setQueueViewActive?.(true);
}

/** Restores an active local character's position and pose after a brief socket reconnect. */
export function handleReconnectWhileJoined(joinPayload) {
  const c = getLocalEntry()?.char;
  const savedPos = c
    ? { x: c.group.position.x, y: c.group.position.y, z: c.group.position.z, rotY: c.targetRotationY, pose: c.poseState, pewSeat: c.pewSeat, kneelSlot: c.kneelSlot }
    : null;

  state.socket?.emit('player:join', joinPayload, (res) => {
    if (!res || !res.ok) return;
    if (res.queued) return void demoteReconnectedPlayerToQueue(res);
    if (!res.player) return;
    state.myPlayerId = res.player.playerId;
    const ent = createOrUpdatePlayerEntity(res.player);
    if (savedPos && ent && state.myConfessionalStatus !== 'active') {
      ent.char.group.position.set(savedPos.x, savedPos.y, savedPos.z);
      ent.char.netTargetPos.set(savedPos.x, savedPos.y, savedPos.z);
      ent.char.targetRotationY = savedPos.rotY;
      ent.char.group.rotation.y = savedPos.rotY;
      ent.char.poseState = savedPos.pose;
      ent.char.netPose = savedPos.pose;
      ent.char.pewSeat = savedPos.pewSeat;
      ent.char.kneelSlot = savedPos.kneelSlot;
      ent.char.applyPoseImmediate(savedPos.pose, 0);
      state.socket?.emit('player:move', savedPos);
      refreshKneelerFloorHalos();
      actions.updateActionBarButtons?.();
    }
  });
}

actions.emitLocalMoveImmediate = emitLocalMoveImmediate;
actions.cancelLocalAutoWalk = cancelLocalAutoWalk;
actions.updateLocalFreeRoam = updateLocalFreeRoam;
actions.updateCamera = updateCamera;
actions.applyRemoteMovePacket = applyRemoteMovePacket;
