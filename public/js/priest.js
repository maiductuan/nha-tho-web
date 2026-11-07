/**
 * @fileoverview 3D Catholic Priest Celebrant & Lay Lector (Grand Basilica Sanctuary).
 * Exports PriestCharacter and LectorCharacter with full liturgical station navigation,
 * entrance/recessional choreography, and 60 FPS skeletal pose animation.
 */
import * as THREE from 'three';
import { LITURGICAL_VESTMENT_COLORS } from './config/entities-config.js';
import { disposeCharacterSubtree } from './entities/shared-assets.js';
import {
  createPriestArm,
  buildPriestVestmentsMesh
} from './entities/priest-builder.js';
import {
  getPriestStationCoords,
  syncPriestMassState,
  stepLiturgicalCharacter,
  applyPriestLiturgicalPose
} from './entities/priest-animator.js';
import {
  createServerArm,
  buildLectorServerMesh,
  getLectorStationCoords,
  syncLectorMassState,
  applyLectorPose
} from './entities/lector-builder.js';

/**
 * 3D Celebrant Priest (`Cha Chủ Tế`) presiding over Holy Mass in the Sanctuary.
 */
export class PriestCharacter {
  constructor(cathedral = null, glowTex = null) {
    this.cathedral = cathedral;
    this.glowTex = glowTex;
    this.name = 'Cha Chủ Tế';
    this.liturgicalColor = 'gold';
    this.disposed = false;

    this.group = new THREE.Group();
    this.group.scale.setScalar(1.13);
    this.group.visible = false;

    this.hips = new THREE.Group();
    this.group.add(this.hips);

    this.standingHipY = 0.76;
    this.hips.position.y = this.standingHipY;

    this.currentStation = 'hidden';
    this.gesture = 'folded_hands';
    this.isWalking = false;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 2.35;
    this.targetRotationY = 0;
    this.eyeMeshes = [];

    this.buildPriestVestmentsMesh();
  }

  /**
   * Builds the priest's flared alb, golden chasuble, head, limbs, and communion host mesh.
   */
  buildPriestVestmentsMesh() {
    buildPriestVestmentsMesh(this);
  }

  /**
   * Creates an articulated priest arm (`{ root, elbow }`) with alb sleeve and golden cuff trim.
   */
  createPriestArm(albMat, goldMat, skinMat) {
    return createPriestArm(albMat, goldMat, skinMat);
  }

  /**
   * Updates the liturgical color of the priest's chasuble (`gold`, `white`, `green`, `violet`, `red`, `rose`).
   */
  setVestmentColor(colorKey) {
    const palette = LITURGICAL_VESTMENT_COLORS[colorKey] || LITURGICAL_VESTMENT_COLORS.gold;
    this.liturgicalColor = colorKey;
    if (this.chasubleMat) {
      this.chasubleMat.color.setHex(palette.chasuble);
    }
  }

  /**
   * Alias for `setVestmentColor` used by `cathedral-scene.js`.
   */
  setLiturgicalColor(colorKey) {
    this.setVestmentColor(colorKey);
  }

  /**
   * Returns the 3D sanctuary coordinates `{ x, y, z, rotY }` for the given `station`.
   */
  getStationCoords(station) {
    return getPriestStationCoords(this, station);
  }

  /**
   * Moves or snaps the priest to the target sanctuary `station` and `gesture`.
   */
  moveToStation(station, gesture = 'folded_hands', instant = false) {
    this.syncMassState(
      { active: true, priestStation: station, priestGesture: gesture },
      { instant }
    );
  }

  /**
   * Synchronizes the priest's station, gesture, and visibility with the server Mass state.
   */
  syncMassState(massState = {}, opts = {}) {
    syncPriestMassState(this, massState, opts);
  }

  /**
   * Per-frame animation tick (`elapsedSec`, `dt`) for blinking, waypoint walking, and gestures.
   */
  update(elapsedSec = 0, dt = 0.016) {
    if (!stepLiturgicalCharacter(this, elapsedSec, dt, 1.1, 4.8)) return;
    this.applyLiturgicalPose(elapsedSec, dt);
  }

  /**
   * Applies the active liturgical gesture or walking cycle to the priest's skeleton.
   */
  applyLiturgicalPose(t, dt) {
    applyPriestLiturgicalPose(this, t, dt);
  }

  /**
   * Computes the world position for the priest's floating HUD nameplate.
   */
  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    outVec.y += 0.06;
    return outVec;
  }

  /**
   * Disposes the priest's 3D geometries and materials.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    disposeCharacterSubtree(this.group);
  }
}

/**
 * 3D Lay Liturgical Server & Lector (`📖 Người Phục Vụ`) proclamation and altar ministry character.
 */
export class LectorCharacter {
  constructor(cathedral = null, glowTex = null) {
    this.cathedral = cathedral;
    this.glowTex = glowTex;
    this.roleLabel = '📖 Người Phục Vụ';
    this.disposed = false;

    this.group = new THREE.Group();
    this.group.scale.setScalar(1.04);
    this.group.visible = false;

    this.hips = new THREE.Group();
    this.group.add(this.hips);

    this.standingHipY = 0.74;
    this.hips.position.y = this.standingHipY;

    this.currentStation = 'hidden';
    this.gesture = 'folded_hands';
    this.isWalking = false;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 2.25;
    this.targetRotationY = 0;
    this.eyeMeshes = [];

    this.buildLectorServerMesh();
  }

  /**
   * Builds the lector's crimson cassock, white cotta surplice, Marian sash, head, and limbs.
   */
  buildLectorServerMesh() {
    buildLectorServerMesh(this);
  }

  /**
   * Creates an articulated altar server arm (`{ root, elbow }`).
   */
  createServerArm(surpliceMat, trimMat, skinMat) {
    return createServerArm(surpliceMat, trimMat, skinMat);
  }

  /**
   * Returns the 3D sanctuary coordinates `{ x, y, z, rotY }` for the given Lector `station`.
   */
  getStationCoords(station) {
    return getLectorStationCoords(this, station);
  }

  /**
   * Moves or snaps the lector to the target sanctuary `station` and `gesture`.
   */
  moveToStation(station, gesture = 'folded_hands', instant = false) {
    this.syncMassState(
      { active: true, lectorStation: station, lectorGesture: gesture },
      { instant }
    );
  }

  /**
   * Synchronizes the lector's station, role label, and gesture with the server Mass state.
   */
  syncMassState(massState = {}, opts = {}) {
    syncLectorMassState(this, massState, opts);
  }

  /**
   * Per-frame animation tick (`elapsedSec`, `dt`) for blinking, waypoint walking, and gestures.
   */
  update(elapsedSec = 0, dt = 0.016) {
    if (!stepLiturgicalCharacter(this, elapsedSec, dt, 2.4, 4.5)) return;
    this.applyPose(elapsedSec, dt);
  }

  /**
   * Applies the active liturgical gesture or walking cycle to the lector's skeleton.
   */
  applyPose(t, dt) {
    applyLectorPose(this, t, dt);
  }

  /**
   * Computes the world position for the lector's floating HUD nameplate.
   */
  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    outVec.y += 0.05;
    return outVec;
  }

  /**
   * Disposes the lector's 3D geometries and materials.
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    disposeCharacterSubtree(this.group);
  }
}
