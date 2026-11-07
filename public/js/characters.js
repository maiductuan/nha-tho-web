/**
 * @fileoverview 3D Catholic Parishioner Character System.
 * Provides the ParishionerCharacter class and re-exports avatar customization presets
 * (BODY_TYPES, FEMALE_HAIR_STYLES, MALE_HAIR_STYLES, CHARACTER_ACCESSORIES,
 * FEMALE_OUTFITS, MALE_OUTFITS, getBodyTypeConfig) for the 3D scene and UI modals.
 */
import * as THREE from 'three';
import {
  BODY_TYPES,
  FEMALE_HAIR_STYLES,
  MALE_HAIR_STYLES,
  CHARACTER_ACCESSORIES,
  FEMALE_OUTFITS,
  MALE_OUTFITS
} from './config/entities-config.js';
import {
  hashString,
  getBodyTypeConfig,
  disposeCharacterSubtree
} from './entities/shared-assets.js';
import {
  buildParishionerBodyMesh,
  updateParishionerAppearance
} from './entities/parishioner-builder.js';
import {
  syncParishionerRemoteState,
  snapParishionerToTargetImmediate,
  walkOutParishionerAndExit,
  updateParishionerTick,
  applyParishionerPoseSmooth
} from './entities/parishioner-animator.js';

const COURTYARD_SHRINE_Z = 33.2;
const COURTYARD_SHRINE_X = 3.2;
const TRANSEPT_SHRINE_X = 12.0;
const TRANSEPT_SHRINE_Z = -2.8;
const DEFAULT_SPAWN_Z = 26.4;
const DEFAULT_COMMENT_DURATION_MS = 9500;
const DEFAULT_CONFESSIONAL_KNEEL_SPOT = { x: -9.24, y: 0.06, z: 26.71, rotY: -1.15 };
const DEFAULT_CONFESSIONAL_QUEUE_SPOT = { x: -8.35, y: 0, z: 27.62, rotY: -2.52 };

export {
  BODY_TYPES,
  FEMALE_HAIR_STYLES,
  MALE_HAIR_STYLES,
  CHARACTER_ACCESSORIES,
  FEMALE_OUTFITS,
  MALE_OUTFITS,
  getBodyTypeConfig
};

/**
 * Resolves a finite number or returns `fallback`.
 */
function numOr(val, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Initializes identity and appearance fields on a ParishionerCharacter instance.
 */
function assignInitialIdentity(char, player, cathedral, sharedGlowTex, isLocal) {
  char.playerId = player.playerId || player.id || 'anon';
  char.nickname = player.nickname || 'Giáo dân';
  char.gender = player.gender === 'female' ? 'female' : 'male';
  char.outfitId = numOr(player.outfitId, 0);
  char.bodyType = player.bodyType || 'balanced';
  char.hairId = numOr(player.hairId, -1);
  char.accessoryId = numOr(player.accessoryId, 0);
  char.isLocal = Boolean(isLocal || player.isLocal);
  char.isBot = Boolean(player.isBot);
  char.cathedral = cathedral;
  char.glowTex = sharedGlowTex;
}

/**
 * Initializes world transform, network interpolation targets, and timers on `char`.
 */
function assignInitialTransformAndState(char, player) {
  char.poseState = player.pose || 'standing';
  char.massPosture = 'sit';
  char.pewSeat = player.pewSeat ?? null;
  char.kneelSlot = player.kneelSlot ?? null;
  char.courtyardSeat = null;

  const startX = numOr(player.x, 0);
  const startY = numOr(player.y, 0);
  const startZ = numOr(player.z, DEFAULT_SPAWN_Z);
  const startRotY = numOr(player.rotY, Math.PI);

  char.group.position.set(startX, startY, startZ);
  char.group.rotation.y = startRotY;
  char.targetRotationY = startRotY;

  char.netTargetPos = new THREE.Vector3(startX, startY, startZ);
  char.targetPosition = char.netTargetPos;
  char.netPose = char.poseState;
  char.isExiting = false;
  char.waypoints = [];
  char.onArriveCallback = null;
  char.walkSpeed = 3.35;

  char.chatHighlightTimer = 0;
  char.holyBlessingTimer = 0;
  char.candleHoldTimer = player.holdingCandle ? 8.0 : 0;
  if (char.handCandleGroup) {
    char.handCandleGroup.visible = char.candleHoldTimer > 0;
  }

  char.activeComment = null;
  char.commentExpiresAt = 0;
  char.disposed = false;
}

/**
 * Resolves the target aisle coordinates when standing up from a pew or courtyard bench.
 */
function resolveStandingAisleTarget(char) {
  let targetX = char.group.position.x;
  let targetZ = char.group.position.z;
  if (char.poseState !== 'seated') return { targetX, targetZ };

  if (char.courtyardSeat) {
    targetX = numOr(char.courtyardSeat.aisleX, targetX);
    targetZ = numOr(char.courtyardSeat.aisleZ, targetZ);
    return { targetX, targetZ };
  }

  if (char.pewSeat !== null && char.cathedral?.getPewSeatPosition) {
    const seat = char.cathedral.getPewSeatPosition(char.pewSeat);
    if (seat) targetZ = seat.aisleZ;
  }
  return { targetX, targetZ };
}

/**
 * 3D Parishioner Avatar with customizable body type, hairstyle, Vietnamese/liturgical outfit,
 * sacred accessories, and interactive poses (standing, walking, seated, kneeling, praying, confessing).
 */
export class ParishionerCharacter {
  /**
   * Creates a new 3D ParishionerCharacter and builds its initial mesh and pose.
   */
  constructor(player = {}, cathedral = null, sharedGlowTex = null, { isLocal = false } = {}) {
    assignInitialIdentity(this, player, cathedral, sharedGlowTex, isLocal);

    const seed = hashString(`${this.playerId}_${this.nickname}`);
    this.seed = seed;
    this.animPhase = (seed % 1000) * 0.013;

    this.group = new THREE.Group();
    this.bodyScaleGroup = new THREE.Group();
    this.group.add(this.bodyScaleGroup);

    this.hips = new THREE.Group();
    this.bodyScaleGroup.add(this.hips);

    this.leftEyeMesh = null;
    this.rightEyeMesh = null;
    this.flairSkirtMesh = null;

    this.buildBodyMesh(seed);
    assignInitialTransformAndState(this, player);
    this.applyPoseImmediate(this.poseState, 0);
  }

  /**
   * Returns the active outfit palette object for this parishioner's gender and `outfitId`.
   */
  getOutfitPalette() {
    const list = this.gender === 'female' ? FEMALE_OUTFITS : MALE_OUTFITS;
    const idx = Math.abs(Math.round(this.outfitId)) % list.length;
    return list[idx] || list[0];
  }

  /**
   * Resolves the integer hairstyle index (0..5) from `hairId` or deterministic `seed`.
   */
  resolveHairStyleIndex(seed) {
    const list = this.gender === 'female' ? FEMALE_HAIR_STYLES : MALE_HAIR_STYLES;
    if (this.hairId >= 0) {
      return Math.abs(Math.round(this.hairId)) % list.length;
    }
    return seed % (list.length - 1);
  }

  /**
   * Rebuilds the 3D body mesh hierarchy using `seed`.
   */
  buildBodyMesh(seed = this.seed) {
    buildParishionerBodyMesh(this, seed);
  }

  /**
   * Enables or disables dynamic shadow casting on all child meshes of this character.
   */
  setShadowsEnabled(enabled) {
    const flag = Boolean(enabled);
    if (this.shadowsEnabled === flag) return;
    this.shadowsEnabled = flag;
    if (this.shadowMeshes) {
      for (let i = 0; i < this.shadowMeshes.length; i++) {
        this.shadowMeshes[i].castShadow = flag;
      }
    }
  }

  /**
   * Updates avatar customization fields and rebuilds the mesh when changed.
   */
  updateAppearance(appearance) {
    updateParishionerAppearance(this, appearance);
  }

  /**
   * Seats the parishioner at the specified nave pew seat index.
   */
  sitAtPewSeat(seatIndex) {
    const seat = this.cathedral?.getPewSeatPosition ? this.cathedral.getPewSeatPosition(seatIndex) : null;
    if (!seat) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = seatIndex;
    this.kneelSlot = null;
    this.courtyardSeat = null;
    this.group.position.set(seat.x, seat.y, seat.z);
    this.netTargetPos.set(seat.x, seat.y, seat.z);
    this.targetRotationY = Math.PI;
    this.poseState = 'seated';
    this.netPose = 'seated';
  }

  /**
   * Seats the parishioner on an exterior courtyard bench descriptor.
   */
  sitAtCourtyardBench(seat) {
    if (!seat) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.courtyardSeat = seat;
    this.group.position.set(seat.x, seat.y || 0, seat.z);
    this.netTargetPos.set(seat.x, seat.y || 0, seat.z);
    this.targetRotationY = numOr(seat.rotY, Math.PI);
    this.group.rotation.y = this.targetRotationY;
    this.poseState = 'seated';
    this.netPose = 'seated';
    this.applyPoseImmediate('seated', 0);
  }

  /**
   * Kneels the parishioner at the specified altar kneeler slot index.
   */
  kneelAtAltarSlot(slotIndex) {
    const slot = this.cathedral?.getKneelSlotPosition ? this.cathedral.getKneelSlotPosition(slotIndex) : null;
    if (!slot) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.kneelSlot = slotIndex;
    this.pewSeat = null;
    this.group.position.set(slot.x, slot.y, slot.z);
    this.netTargetPos.set(slot.x, slot.y, slot.z);
    this.targetRotationY = Math.PI;
    this.poseState = slot.tier === 'vip' ? 'kneeling_vip' : 'kneeling_altar';
    this.netPose = this.poseState;
  }

  /**
   * Kneels the parishioner in place, orienting toward the nearest shrine or altar.
   */
  kneelInPlace(facingRotY = null) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.netTargetPos.copy(this.group.position);
    if (Number.isFinite(facingRotY)) {
      this.targetRotationY = facingRotY;
      this.group.rotation.y = facingRotY;
    } else if (this.group.position.z > COURTYARD_SHRINE_Z && this.group.position.x > COURTYARD_SHRINE_X) {
      this.targetRotationY = Math.PI / 2;
      this.group.rotation.y = Math.PI / 2;
    } else if (this.group.position.x < -TRANSEPT_SHRINE_X && Math.abs(this.group.position.z - TRANSEPT_SHRINE_Z) < 4.5) {
      this.targetRotationY = -Math.PI / 2;
      this.group.rotation.y = -Math.PI / 2;
    } else if (this.group.position.x > TRANSEPT_SHRINE_X && Math.abs(this.group.position.z - TRANSEPT_SHRINE_Z) < 4.5) {
      this.targetRotationY = Math.PI / 2;
      this.group.rotation.y = Math.PI / 2;
    } else {
      this.targetRotationY = Math.PI;
    }
    this.poseState = 'kneeling_altar';
    this.netPose = 'kneeling_altar';
    this.applyPoseImmediate('kneeling_altar', 0);
  }

  /** Transitions a standing parishioner into the folded-hands Amen prayer posture. */
  prayStandingAmen() {
    this.waypoints = [];
    if (
      this.poseState !== 'seated' &&
      this.poseState !== 'kneeling_altar' &&
      this.poseState !== 'kneeling_vip'
    ) {
      this.poseState = 'praying';
      this.netPose = 'praying';
      this.targetRotationY = Math.PI;
    }
    this.chatHighlightTimer = 4.5;
  }

  /** Raises the parishioner's right hand overhead to pluck a Sacred Scripture blessing scroll from the tree. */
  pluckBlessingFromTree(durationSec = 1.35) {
    this.waypoints = [];
    this.pluckingTimer = durationSec;
    this.poseState = 'plucking_blessing';
    this.netPose = 'plucking_blessing';
    this.chatHighlightTimer = 5.0;
  }

  /** Displays the held lit votive candle for `durationSec` seconds. */
  holdLitCandle(durationSec = 8.0) {
    this.candleHoldTimer = durationSec;
    if (this.handCandleGroup) {
      this.handCandleGroup.visible = true;
    }
    this.chatHighlightTimer = 4.5;
  }

  /** Toggles the held lit candle visibility on or off. */
  setHoldingCandle(enabled) {
    if (enabled) {
      this.holdLitCandle(8.0);
    } else {
      this.candleHoldTimer = 0;
      if (this.handCandleGroup) this.handCandleGroup.visible = false;
    }
  }

  /** Shows the held rosary bead chain prop on the character's torso. */
  holdRosaryBeads() {
    if (this.handRosaryGroup) this.handRosaryGroup.visible = true;
    this.chatHighlightTimer = 4.5;
  }

  /** Hides the held rosary bead chain prop. */
  releaseRosaryBeads() {
    if (this.handRosaryGroup) this.handRosaryGroup.visible = false;
  }

  /** Activates a shimmering Holy Water / Baptismal blessing aura ring under the character. */
  triggerHolyBlessingAura(durationSec = 14.0, colorHex = 0x7ceeff) {
    this.holyBlessingTimer = durationSec;
    this.chatHighlightTimer = Math.max(this.chatHighlightTimer || 0, 5.5);
    if (this.blessingAuraRing) {
      this.blessingAuraRing.material.color.setHex(colorHex);
      this.blessingAuraRing.visible = true;
    }
  }

  /**
   * Stands the parishioner up into the nearest aisle for free-roam walking.
   */
  standUpForFreeRoam() {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    const { targetX, targetZ } = resolveStandingAisleTarget(this);
    this.courtyardSeat = null;
    const safePos = this.cathedral?.resolveFreeRoamMovement
      ? this.cathedral.resolveFreeRoamMovement(targetX, targetZ, targetX, targetZ, 0.27)
      : { x: targetX, y: 0, z: targetZ };
    this.group.position.set(safePos.x, safePos.y, safePos.z);
    this.netTargetPos.set(safePos.x, safePos.y, safePos.z);
    this.pewSeat = null;
    this.kneelSlot = null;
    this.poseState = 'standing';
    this.netPose = 'standing';
    this.applyPoseImmediate('standing', 0);
  }

  /**
   * Places the parishioner on the confessional booth kneeler.
   */
  enterConfessionalKneel(spot = DEFAULT_CONFESSIONAL_KNEEL_SPOT) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.group.position.set(spot.x, spot.y ?? 0.06, spot.z);
    this.netTargetPos.set(spot.x, spot.y ?? 0.06, spot.z);
    this.targetRotationY = numOr(spot.rotY, DEFAULT_CONFESSIONAL_KNEEL_SPOT.rotY);
    this.group.rotation.y = this.targetRotationY;
    this.poseState = 'confessing';
    this.netPose = 'confessing';
  }

  /**
   * Places the parishioner in the confessional waiting line outside the booth.
   */
  standInConfessionalQueue(spot = DEFAULT_CONFESSIONAL_QUEUE_SPOT) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.group.position.set(spot.x, spot.y ?? 0, spot.z);
    this.netTargetPos.set(spot.x, spot.y ?? 0, spot.z);
    this.targetRotationY = numOr(spot.rotY, DEFAULT_CONFESSIONAL_QUEUE_SPOT.rotY);
    this.poseState = 'queuing_confession';
    this.netPose = 'queuing_confession';
  }

  /**
   * Synchronizes remote multiplayer state packet onto this parishioner.
   */
  syncRemoteState(packet) {
    syncParishionerRemoteState(this, packet);
  }

  /**
   * Immediately snaps position, rotation, and pose to the network target.
   */
  snapToTargetImmediate() {
    snapParishionerToTargetImmediate(this);
  }

  /**
   * Walks the parishioner down the aisle to exit the cathedral.
   */
  walkOutAndExit(onComplete) {
    walkOutParishionerAndExit(this, onComplete);
  }

  /**
   * Triggers a floating speech bubble above the parishioner for `durationMs`.
   */
  triggerCommentBubble(commentText, durationMs = DEFAULT_COMMENT_DURATION_MS) {
    this.activeComment = commentText;
    this.commentExpiresAt = performance.now() + durationMs;
    this.chatHighlightTimer = 4.5;
  }

  /**
   * Advances movement, eye blinking, ground glow, and skeletal pose for one frame.
   */
  update(elapsedSec, dt = 0.016, opts = {}) {
    updateParishionerTick(this, elapsedSec, dt, opts);
  }

  /**
   * Applies the target skeletal pose immediately without interpolation delay.
   */
  applyPoseImmediate(stateName, t) {
    this.applyPoseSmooth(stateName, t, 1.0);
  }

  /**
   * Smoothly interpolates skeletal joints toward `stateName`.
   */
  applyPoseSmooth(stateName, t, dt) {
    applyParishionerPoseSmooth(this, stateName, t, dt);
  }

  /**
   * Writes the world position above the parishioner's head into `outVec`.
   */
  getHeadWorldPosition(outVec) {
    this.headGroup.getWorldPosition(outVec);
    outVec.y += 0.30;
    return outVec;
  }

  /**
   * Writes the world position for the parishioner's nameplate label into `outVec`.
   */
  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    if (this.poseState === 'seated') {
      outVec.y += 0.28;
    } else {
      outVec.y += 0.08;
    }
    return outVec;
  }

  /**
   * Disposes all non-shared Three.js geometries and materials owned by this character.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    disposeCharacterSubtree(this.group);
  }
}
