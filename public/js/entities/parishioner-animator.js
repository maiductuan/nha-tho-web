/**
 * @fileoverview Parishioner Skeletal Pose Interpolation, Remote Sync & 60 FPS Movement Tick.
 * Handles remote multiplayer state packets, autonomous exit pathfinding, eye blinking,
 * waypoint walking, ground glow transitions, and smooth skeletal limb rotations.
 */
import * as THREE from 'three';

const EXIT_PEW_THRESHOLD_Z = 23.2;
const EXIT_NARTHEX_Z = 26.8;
const EXIT_DOOR_Z = 31.2;
const COURTYARD_Z_THRESHOLD = 32.8;
const SNAP_DISTANCE_THRESHOLD = 6.5;

const STATIC_NET_POSES = new Set(['seated', 'kneeling_altar', 'kneeling_vip', 'confessing']);
const KNEELING_POSE_STATES = new Set(['kneeling_altar', 'kneeling_vip', 'confessing']);

/**
 * Applies a remote multiplayer movement/pose packet to a non-local parishioner.
 */
export function syncParishionerRemoteState(char, packet = {}) {
  if (char.isLocal || char.isExiting) return;
  if (Number.isFinite(packet.x) && Number.isFinite(packet.z)) {
    const py = Number.isFinite(packet.y)
      ? packet.y
      : char.cathedral
        ? char.cathedral.getFloorElevationAt(packet.x, packet.z)
        : 0;
    char.netTargetPos.set(packet.x, py, packet.z);
  }
  if (Number.isFinite(packet.rotY)) {
    char.targetRotationY = packet.rotY;
  }
  if (packet.pose) {
    char.netPose = packet.pose;
  }
  char.pewSeat = packet.pewSeat ?? null;
  char.kneelSlot = packet.kneelSlot ?? null;
  if (typeof packet.holdingCandle === 'boolean' && packet.holdingCandle) {
    if (char.candleHoldTimer <= 0) char.candleHoldTimer = 6.0;
    if (char.handCandleGroup) char.handCandleGroup.visible = true;
  }
  if (typeof packet.holdingRosary === 'boolean') {
    if (char.handRosaryGroup) char.handRosaryGroup.visible = packet.holdingRosary;
  }

  if (typeof document !== 'undefined' && document.hidden) {
    char.group.position.copy(char.netTargetPos);
    char.group.rotation.y = char.targetRotationY;
    char.poseState = char.netPose;
  }
}

/**
 * Immediately snaps a parishioner to its network target position and rotation.
 */
export function snapParishionerToTargetImmediate(char) {
  if (char.isExiting) return;
  char.waypoints = [];
  if (!char.isLocal) {
    char.group.position.copy(char.netTargetPos);
    char.poseState = char.netPose;
  }
  char.group.rotation.y = char.targetRotationY;
  char.applyPoseImmediate(char.poseState, 0);
}

/**
 * Routes an exiting parishioner out of its pew and down the nave aisle to the exit door.
 */
export function walkOutParishionerAndExit(char, onComplete) {
  char.isExiting = true;
  const curPos = char.group.position.clone();
  const laneSign = curPos.x >= 0 ? 1 : -1;
  const aisleLaneX = Math.abs(curPos.x) > 5.4 ? laneSign * 5.95 : laneSign * 0.65;

  char.poseState = 'walking';
  char.walkSpeed = 3.15;
  char.activeComment = null;
  if (char.handCandleGroup) char.handCandleGroup.visible = false;

  char.waypoints = [];
  if (Math.abs(curPos.x) > 1.45 && curPos.z < EXIT_PEW_THRESHOLD_Z) {
    const seat = char.pewSeat !== null && char.cathedral
      ? char.cathedral.getPewSeatPosition(char.pewSeat)
      : null;
    const clearZ = seat ? seat.aisleZ : curPos.z - 0.45;
    char.waypoints.push(new THREE.Vector3(curPos.x, 0, clearZ));
    char.waypoints.push(new THREE.Vector3(aisleLaneX, 0, clearZ));
  }
  char.waypoints.push(new THREE.Vector3(aisleLaneX, 0, EXIT_NARTHEX_Z));
  char.waypoints.push(new THREE.Vector3(laneSign * 0.65, 0, EXIT_DOOR_Z));

  char.onArriveCallback = () => {
    if (typeof onComplete === 'function') onComplete();
  };
}

/**
 * Updates chat highlight timer, held candle timer, and natural eye blink animation.
 */
function tickTimersAndBlink(char, elapsedSec, dt, isDistant) {
  if (char.chatHighlightTimer > 0) {
    char.chatHighlightTimer = Math.max(0, char.chatHighlightTimer - dt);
  }
  if (char.holyBlessingTimer > 0) {
    char.holyBlessingTimer = Math.max(0, char.holyBlessingTimer - dt);
  }
  if (char.pluckingTimer > 0) {
    char.pluckingTimer = Math.max(0, char.pluckingTimer - dt);
    if (char.pluckingTimer === 0 && char.poseState === 'plucking_blessing') {
      char.poseState = 'praying';
      char.netPose = 'praying';
    }
  }
  if (char.candleHoldTimer > 0) {
    char.candleHoldTimer = Math.max(0, char.candleHoldTimer - dt);
    if (char.candleHoldTimer === 0 && char.handCandleGroup && char.poseState !== 'kneeling_vip') {
      char.handCandleGroup.visible = false;
    }
  }

  if (!isDistant && char.leftEyeMesh && char.rightEyeMesh) {
    const blinkCycle = (elapsedSec + char.animPhase * 1.7) % 4.6;
    const blinkScaleY = blinkCycle < 0.13 ? Math.max(0.12, Math.abs(blinkCycle - 0.065) * 14) : 1.0;
    char.leftEyeMesh.scale.y = blinkScaleY;
    char.rightEyeMesh.scale.y = blinkScaleY;
  }
}

/**
 * Advances the parishioner along `char.waypoints`, returning `true` when moving.
 */
function tickWaypointMovement(char, dt) {
  const target = char.waypoints[0];
  const pos = char.group.position;
  const dx = target.x - pos.x;
  const dz = target.z - pos.z;
  const planarDist = Math.hypot(dx, dz);

  if (planarDist < 0.11) {
    const elevY = char.cathedral ? char.cathedral.getFloorElevationAt(target.x, target.z) : target.y;
    pos.set(target.x, elevY, target.z);
    char.netTargetPos.copy(pos);
    char.waypoints.shift();
    if (char.waypoints.length === 0) {
      char.walkSpeed = 3.15;
      char.poseState = 'standing';
      const cb = char.onArriveCallback;
      char.onArriveCallback = null;
      if (cb) cb();
    }
    return true;
  }

  const step = Math.min(planarDist, char.walkSpeed * dt);
  const nextX = pos.x + (dx / planarDist) * step;
  const nextZ = pos.z + (dz / planarDist) * step;
  const elevY = char.cathedral ? char.cathedral.getFloorElevationAt(nextX, nextZ) : target.y;
  pos.set(nextX, elevY, nextZ);
  char.netTargetPos.copy(pos);
  if (planarDist > 0.02) {
    char.targetRotationY = Math.atan2(dx, dz);
  }
  char.poseState = 'walking';
  return true;
}

/**
 * Smoothly interpolates remote parishioners toward `char.netTargetPos`.
 */
function tickRemoteInterpolation(char, dt) {
  const pos = char.group.position;
  const dx = char.netTargetPos.x - pos.x;
  const dy = char.netTargetPos.y - pos.y;
  const dz = char.netTargetPos.z - pos.z;
  const planarDist = Math.hypot(dx, dz);

  if (planarDist > SNAP_DISTANCE_THRESHOLD) {
    pos.copy(char.netTargetPos);
    char.poseState = char.netPose;
    return false;
  }

  if (planarDist > 0.035 && !STATIC_NET_POSES.has(char.netPose)) {
    const lerpAmt = Math.min(1, dt * 11.5);
    pos.x += dx * lerpAmt;
    pos.y += dy * lerpAmt;
    pos.z += dz * lerpAmt;
    char.poseState = 'walking';
    return true;
  }

  if (planarDist > 0.001 || Math.abs(dy) > 0.001) {
    pos.lerp(char.netTargetPos, Math.min(1, dt * 14));
  }
  char.poseState = char.netPose;
  return false;
}

/**
 * Updates ground prayer glow opacity and local player ring pulse.
 */
function tickGroundGlowAndRing(char, elapsedSec, dt) {
  if (char.groundGlow) {
    const targetOpacity = (char.chatHighlightTimer > 0 || char.poseState === 'praying') ? 0.62 : 0;
    if (targetOpacity > 0 || char.groundGlow.material.opacity > 0.004) {
      char.groundGlow.material.opacity +=
        (targetOpacity - char.groundGlow.material.opacity) * Math.min(1, dt * 6);
      const hideGlow = targetOpacity === 0 && char.groundGlow.material.opacity <= 0.005;
      if (hideGlow) char.groundGlow.material.opacity = 0;
      char.groundGlow.visible = !hideGlow;
    } else if (char.groundGlow.visible) {
      char.groundGlow.visible = false;
    }
  }

  if (char.selfRing) {
    char.selfRing.material.opacity = 0.58 + Math.sin(elapsedSec * 3.0) * 0.16;
  }

  if (char.blessingAuraRing) {
    const hasBless = (char.holyBlessingTimer || 0) > 0;
    if (hasBless) {
      char.blessingAuraRing.visible = true;
      char.blessingAuraRing.material.opacity = 0.55 + Math.sin(elapsedSec * 4.2) * 0.22;
      const pulse = 1.0 + Math.sin(elapsedSec * 3.2) * 0.06;
      char.blessingAuraRing.scale.set(pulse, pulse, 1);
    } else if (char.blessingAuraRing.visible) {
      char.blessingAuraRing.material.opacity = 0;
      char.blessingAuraRing.visible = false;
    }
  }
}

/**
 * Executes a single frame update for a ParishionerCharacter.
 */
export function updateParishionerTick(char, elapsedSec, dt, { isDistant = false, skipPoseTick = false } = {}) {
  tickTimersAndBlink(char, elapsedSec, dt, isDistant);

  let isActivelyMoving = false;
  if (char.waypoints.length > 0) {
    isActivelyMoving = tickWaypointMovement(char, dt);
  } else if (!char.isLocal) {
    isActivelyMoving = tickRemoteInterpolation(char, dt);
  }

  let angleDiff = char.targetRotationY - char.group.rotation.y;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  if (Math.abs(angleDiff) > 0.001) {
    char.group.rotation.y += angleDiff * Math.min(1, dt * 12);
  }

  if (isActivelyMoving || !skipPoseTick) {
    char.applyPoseSmooth(char.poseState, elapsedSec, skipPoseTick ? dt * 3 : dt);
  }

  tickGroundGlowAndRing(char, elapsedSec, dt);
}

/**
 * Sets folded-hands prayer arm angles on `pose`.
 */
function applyFoldedArmsToPose(pose, armX = -0.68, armZ = 0.26, elbowX = -1.05) {
  pose.lArmX = armX;
  pose.rArmX = armX;
  pose.lArmZ = -armZ;
  pose.rArmZ = armZ;
  pose.lElbowX = elbowX;
  pose.rElbowX = elbowX;
}

/**
 * Populates kneeling posture angles on `pose`.
 */
function applyKneelingTargets(pose, char, phase, baseTilt, bowScale, backTunicTarget) {
  pose.hipY = char.kneelHipY;
  const bowWave = (Math.sin(phase * 1.45) + 1) * 0.5;
  pose.torsoRotX = 0.10 + baseTilt + bowWave * bowScale;
  pose.headRotX = 0.14 + bowWave * 0.14;
  pose.lThighX = -0.06;
  pose.rThighX = -0.06;
  pose.lKneeX = Math.PI / 2 + 0.06;
  pose.rKneeX = Math.PI / 2 + 0.06;
  applyFoldedArmsToPose(pose, -0.74 - bowWave * 0.06, 0.28, -1.12);
  pose.frontTunicX = 0.08;
  pose.backTunicX = backTunicTarget;
}

/**
 * Computes target limb angles for the `walking` state.
 */
function computeWalkingPose(pose, char, t, baseTilt, holdingCandle) {
  const cycle = t * 9.0 + char.animPhase;
  const swing = Math.sin(cycle);
  pose.hipY = char.standingHipY + Math.abs(Math.cos(cycle)) * 0.026;
  pose.torsoRotX = 0.04 + baseTilt;
  pose.lThighX = -swing * 0.50;
  pose.rThighX = swing * 0.50;
  pose.lKneeX = Math.max(0, swing * 0.46);
  pose.rKneeX = Math.max(0, -swing * 0.46);

  if (holdingCandle) {
    applyFoldedArmsToPose(pose, -0.68, 0.22, -0.95);
  } else {
    pose.lArmX = swing * 0.36;
    pose.rArmX = -swing * 0.36;
    pose.lElbowX = -0.18;
    pose.rElbowX = -0.18;
  }
  pose.frontTunicX = 0.16 + Math.abs(swing) * 0.14;
  pose.backTunicX = -0.16 - Math.abs(swing) * 0.14;
  pose.skirtScaleZ = 0.94 + Math.abs(swing) * 0.08;
}

/**
 * Computes target limb angles for the `standing` state.
 */
function computeStandingPose(pose, char, t, phase, baseTilt, isSpeaking, holdingCandle) {
  pose.hipY = char.standingHipY;
  const breath = Math.sin(phase * 1.6) * 0.02;
  pose.torsoRotX = 0.02 + baseTilt + breath;
  pose.headRotX = 0.02 + (isSpeaking ? Math.sin(t * 5.8) * 0.06 : Math.sin(phase * 0.8) * 0.02);

  if (holdingCandle || isSpeaking || char.massPosture === 'stand') {
    applyFoldedArmsToPose(pose, -0.68, 0.25, -1.04);
  } else {
    pose.lArmX = Math.sin(phase * 1.2) * 0.03;
    pose.rArmX = -Math.sin(phase * 1.2) * 0.03;
    pose.lArmZ = 0.09;
    pose.rArmZ = -0.09;
    pose.lElbowX = -0.12;
    pose.rElbowX = -0.12;
  }
}

/**
 * Computes target limb angles for the `seated` state (including Mass stand/kneel overrides).
 */
function computeSeatedPose(pose, char, t, phase, baseTilt, isSpeaking, holdingCandle) {
  const inCourtyard = char.group.position.z > COURTYARD_Z_THRESHOLD;
  if (!inCourtyard && char.massPosture === 'stand') {
    pose.hipY = char.standingHipY;
    pose.torsoRotX = 0.04 + baseTilt + Math.sin(phase * 1.5) * 0.02;
    pose.headRotX = 0.05 + (isSpeaking ? Math.sin(t * 6.0) * 0.06 : 0);
    applyFoldedArmsToPose(pose, -0.68, 0.26, -1.05);
    return;
  }
  if (!inCourtyard && char.massPosture === 'kneel') {
    applyKneelingTargets(pose, char, phase, baseTilt, 0.12, -0.32);
    return;
  }

  pose.hipY = char.seatedHipY;
  const breath = Math.sin(phase * 1.6) * 0.025;
  pose.torsoRotX = 0.03 + baseTilt + breath + (isSpeaking ? Math.sin(t * 5.0) * 0.06 : 0);
  pose.headRotX = 0.04 + (isSpeaking ? Math.sin(t * 6.0) * 0.07 : Math.sin(phase * 0.9) * 0.03);
  pose.lThighX = -Math.PI / 2 + 0.06;
  pose.rThighX = -Math.PI / 2 + 0.06;
  pose.lKneeX = Math.PI / 2 - 0.06;
  pose.rKneeX = Math.PI / 2 - 0.06;

  if (isSpeaking || holdingCandle) {
    applyFoldedArmsToPose(pose, -0.68, 0.26, -1.05);
  } else {
    applyFoldedArmsToPose(pose, -0.45, 0.12, -0.78);
  }
  pose.frontTunicX = -1.15;
  pose.backTunicX = -0.04;
  pose.skirtScaleZ = 1.15;
}

/**
 * Smoothly interpolates all character joints toward `pose` using `lerpFactor`.
 */
function lerpParishionerJoints(char, pose, lerpFactor) {
  char.hips.position.y += (pose.hipY - char.hips.position.y) * lerpFactor;
  char.torso.rotation.x += (pose.torsoRotX - char.torso.rotation.x) * lerpFactor;
  char.headGroup.rotation.x += (pose.headRotX - char.headGroup.rotation.x) * lerpFactor;

  char.leftLeg.root.rotation.x += (pose.lThighX - char.leftLeg.root.rotation.x) * lerpFactor;
  char.rightLeg.root.rotation.x += (pose.rThighX - char.rightLeg.root.rotation.x) * lerpFactor;
  char.leftLeg.knee.rotation.x += (pose.lKneeX - char.leftLeg.knee.rotation.x) * lerpFactor;
  char.rightLeg.knee.rotation.x += (pose.rKneeX - char.rightLeg.knee.rotation.x) * lerpFactor;

  char.leftArm.root.rotation.x += (pose.lArmX - char.leftArm.root.rotation.x) * lerpFactor;
  char.rightArm.root.rotation.x += (pose.rArmX - char.rightArm.root.rotation.x) * lerpFactor;
  char.leftArm.root.rotation.z += (pose.lArmZ - char.leftArm.root.rotation.z) * lerpFactor;
  char.rightArm.root.rotation.z += (pose.rArmZ - char.rightArm.root.rotation.z) * lerpFactor;
  char.leftArm.elbow.rotation.x += (pose.lElbowX - char.leftArm.elbow.rotation.x) * lerpFactor;
  char.rightArm.elbow.rotation.x += (pose.rElbowX - char.rightArm.elbow.rotation.x) * lerpFactor;

  if (char.frontTunic && char.backTunic) {
    char.frontTunic.rotation.x += (pose.frontTunicX - char.frontTunic.rotation.x) * lerpFactor;
    char.backTunic.rotation.x += (pose.backTunicX - char.backTunic.rotation.x) * lerpFactor;
  }

  if (char.flairSkirtMesh) {
    char.flairSkirtMesh.scale.z += (pose.skirtScaleZ - char.flairSkirtMesh.scale.z) * lerpFactor;
  }
}

/**
 * Smoothly updates skeletal joint angles for `char` according to `stateName`.
 */
export function applyParishionerPoseSmooth(char, stateName, t, dt) {
  const lerpFactor = Math.min(1, dt * 12);
  const phase = t + char.animPhase;
  const isSpeaking = char.chatHighlightTimer > 0;
  const holdingCandle = Boolean(char.handCandleGroup && char.handCandleGroup.visible);
  const baseTilt = char.activeBodyConfig ? char.activeBodyConfig.postureTilt || 0 : 0;

  const pose = {
    hipY: char.standingHipY,
    torsoRotX: baseTilt,
    headRotX: 0,
    lThighX: 0,
    rThighX: 0,
    lKneeX: 0,
    rKneeX: 0,
    lArmX: 0,
    rArmX: 0,
    lArmZ: 0.08,
    rArmZ: -0.08,
    lElbowX: -0.10,
    rElbowX: -0.10,
    frontTunicX: 0.04,
    backTunicX: -0.04,
    skirtScaleZ: 0.86
  };

  if (stateName === 'walking') {
    computeWalkingPose(pose, char, t, baseTilt, holdingCandle);
  } else if (stateName === 'plucking_blessing' || (char.pluckingTimer || 0) > 0) {
    const reachWave = Math.sin(t * 7.5);
    pose.hipY = char.standingHipY + 0.03;
    pose.torsoRotX = -0.10 + baseTilt;
    pose.headRotX = -0.34;
    pose.rArmX = -2.52 + reachWave * 0.14;
    pose.rArmZ = -0.16;
    pose.rElbowX = -0.26 + reachWave * 0.08;
    pose.lArmX = -0.52;
    pose.lArmZ = 0.18;
    pose.lElbowX = -0.78;
  } else if (stateName === 'standing') {
    computeStandingPose(pose, char, t, phase, baseTilt, isSpeaking, holdingCandle);
  } else if (stateName === 'praying' || stateName === 'queuing_confession') {
    const bow = (Math.sin(phase * 1.8) + 1) * 0.5;
    pose.torsoRotX = 0.12 + baseTilt + bow * 0.14;
    pose.headRotX = 0.14 + bow * 0.12;
    applyFoldedArmsToPose(pose, -0.74, 0.26, -1.08);
  } else if (stateName === 'seated') {
    computeSeatedPose(pose, char, t, phase, baseTilt, isSpeaking, holdingCandle);
  } else if (KNEELING_POSE_STATES.has(stateName)) {
    applyKneelingTargets(pose, char, phase, baseTilt, 0.16, -0.35);
  }

  lerpParishionerJoints(char, pose, lerpFactor);
}
