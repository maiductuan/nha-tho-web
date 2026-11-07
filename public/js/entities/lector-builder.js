/**
 * @fileoverview 3D Lay Liturgical Server & Lector Builder & Animator.
 * Constructs the altar server / lector avatar (crimson cassock, crisp white cotta
 * surplice, Marian blue sash, golden pectoral cross, chignon bun) and manages
 * sanctuary station navigation and reading/cantor gestures.
 */
import * as THREE from 'three';
import {
  addLiturgicalFaceDetails,
  createRoundedLiturgicalLeg
} from './hair-head-builders.js';
import { lerpLiturgicalJoints } from './priest-animator.js';

const DEFAULT_SANCTUARY_TOP_Y = 1.05;
const LECTOR_AMBO_X = -4.71;
const LECTOR_AMBO_Z = -10.23;
const LECTOR_SERVER_X = -2.18;
const LECTOR_SERVER_Z = -11.08;
const LECTOR_SIDE_X = -5.42;
const LECTOR_SIDE_Z = -11.25;
const LECTOR_AMBO_DEST_Z = -10.4;

/** Sanctuary station coordinate presets for the Lay Lector / Altar Server */
const LECTOR_STATION_COORDS = {
  ambo: { x: LECTOR_AMBO_X, z: LECTOR_AMBO_Z, rotY: 0.12 },
  altar_server: { x: LECTOR_SERVER_X, z: LECTOR_SERVER_Z, rotY: 0.32 },
  sanctuary_side: { x: LECTOR_SIDE_X, z: LECTOR_SIDE_Z, rotY: 0.24 }
};

const LECTOR_PROCESSION_IN_Z = 24.6;
const LECTOR_PROCESSION_OUT_Z = 25.8;
const LECTOR_STEPS_BASE_Z = -7.20;
const LECTOR_BYPASS_Y = 0.63;
const LECTOR_BYPASS_Z = -8.55;
const LECTOR_CORNER_X = -2.85;
const LECTOR_CORNER_Z = -9.90;
const LECTOR_AMBO_ROUTE_Z = -10.8;
const LECTOR_AMBO_WAYPOINT_X = -4.95;
const LECTOR_AMBO_WAYPOINT_Z = -10.35;
const LECTOR_OUT_BOW_MS = 1700;

/**
 * Creates an articulated altar server / lector arm (`{ root, elbow }`).
 */
export function createServerArm(surpliceMat, trimMat, skinMat) {
  const root = new THREE.Group();
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 10), surpliceMat);
  root.add(shoulder);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.23, 14), surpliceMat);
  upper.position.y = -0.105;
  root.add(upper);

  const elbow = new THREE.Group();
  elbow.position.y = -0.21;
  root.add(elbow);

  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.049, 12, 10), surpliceMat);
  elbow.add(elbowJoint);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.21, 14), surpliceMat);
  forearm.position.y = -0.095;
  elbow.add(forearm);

  const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.061, 0.024, 14), trimMat);
  cuffTrim.position.y = -0.19;
  elbow.add(cuffTrim);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.033, 12, 10), skinMat);
  hand.scale.set(0.84, 1.15, 0.72);
  hand.position.y = -0.22;
  elbow.add(hand);

  return { root, elbow };
}

/**
 * Builds the lector's crimson cassock skirt, white surplice cotta, Marian sash, and cross medal.
 */
function buildLectorTorsoAndRobes(lector, mats) {
  const cassockSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.238, 0.66, 18), mats.cassockMat);
  cassockSkirt.position.y = -0.33;
  cassockSkirt.castShadow = true;
  lector.hips.add(cassockSkirt);

  const cottaSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.214, 0.34, 18), mats.surpliceMat);
  cottaSkirt.position.y = -0.15;
  cottaSkirt.castShadow = true;
  lector.hips.add(cottaSkirt);

  const laceHem = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.217, 0.028, 18), mats.goldTrimMat);
  laceHem.position.y = -0.31;
  lector.hips.add(laceHem);

  lector.torso = new THREE.Group();
  lector.torso.position.y = 0.05;
  lector.hips.add(lector.torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.145, 0.42, 16), mats.surpliceMat);
  chest.position.y = 0.21;
  chest.scale.set(1.06, 1, 0.78);
  chest.castShadow = true;
  lector.torso.add(chest);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.072, 0.048, 14), mats.cassockMat);
  collar.position.y = 0.43;
  lector.torso.add(collar);

  for (const side of [-1, 1]) {
    const sash = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.018), mats.marianBlueMat);
    sash.position.set(side * 0.045, 0.30, 0.114);
    sash.rotation.z = -side * 0.22;
    lector.torso.add(sash);
  }

  const medalCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.09, 0.022), mats.goldTrimMat);
  medalCrossV.position.set(0, 0.17, 0.118);
  lector.torso.add(medalCrossV);
  const medalCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.02, 0.022), mats.goldTrimMat);
  medalCrossH.position.set(0, 0.185, 0.118);
  lector.torso.add(medalCrossH);
}

/**
 * Builds the lector's head, chignon hair bun, golden hair pin, and expressive face.
 *
 * @param {object} lector - LectorCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildLectorHead(lector, mats) {
  lector.headGroup = new THREE.Group();
  lector.headGroup.position.y = 0.46;
  lector.torso.add(lector.headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 14), mats.skinMat);
  neck.position.y = 0.03;
  lector.headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.124, 20, 18), mats.skinMat);
  head.position.y = 0.152;
  head.scale.set(0.94, 1.04, 0.95);
  head.castShadow = true;
  lector.headGroup.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.130, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
    mats.hairMat
  );
  hairCap.position.set(0, 0.162, -0.012);
  hairCap.rotation.x = -0.22;
  lector.headGroup.add(hairCap);

  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), mats.hairMat);
  hairBun.position.set(0, 0.132, -0.132);
  lector.headGroup.add(hairBun);

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), mats.goldTrimMat);
  pin.rotation.z = Math.PI / 2;
  pin.position.set(0, 0.136, -0.144);
  lector.headGroup.add(pin);

  lector.eyeMeshes = addLiturgicalFaceDetails(lector.headGroup, mats.skinMat, mats.hairMat, {
    isFemale: true,
    withGlasses: false
  });
}

/**
 * Builds the lector's articulated arms, legs, and Marian blue ground halo.
 *
 * @param {object} lector - LectorCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildLectorLimbsAndHalo(lector, mats) {
  lector.leftArm = createServerArm(mats.surpliceMat, mats.marianBlueMat, mats.skinMat);
  lector.leftArm.root.position.set(0.195, 0.37, 0);
  lector.torso.add(lector.leftArm.root);

  lector.rightArm = createServerArm(mats.surpliceMat, mats.marianBlueMat, mats.skinMat);
  lector.rightArm.root.position.set(-0.195, 0.37, 0);
  lector.torso.add(lector.rightArm.root);

  lector.leftLeg = createRoundedLiturgicalLeg(mats.cassockMat, mats.shoeMat);
  lector.leftLeg.root.position.set(0.07, -0.03, 0);
  lector.hips.add(lector.leftLeg.root);

  lector.rightLeg = createRoundedLiturgicalLeg(mats.cassockMat, mats.shoeMat);
  lector.rightLeg.root.position.set(-0.07, -0.03, 0);
  lector.hips.add(lector.rightLeg.root);

  if (lector.glowTex) {
    lector.groundHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.26, 1.26),
      new THREE.MeshBasicMaterial({
        map: lector.glowTex,
        color: 0x9ec8ff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    lector.groundHalo.rotation.x = -Math.PI / 2;
    lector.groundHalo.position.y = 0.025;
    lector.group.add(lector.groundHalo);
  }
}

/**
 * Builds the lector's head, chignon hair bun, expressive face, limbs, and ground halo.
 *
 * @param {object} lector - LectorCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildLectorHeadAndLimbs(lector, mats) {
  buildLectorHead(lector, mats);
  buildLectorLimbsAndHalo(lector, mats);
}

/**
 * Constructs the complete 3D Lector / Altar Server mesh hierarchy on `lector`.
 */
export function buildLectorServerMesh(lector) {
  const mats = {
    skinMat: new THREE.MeshStandardMaterial({ color: 0xf4ceb0, roughness: 0.50 }),
    hairMat: new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.45 }),
    shoeMat: new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.40 }),
    cassockMat: new THREE.MeshStandardMaterial({
      color: 0x7c1520,
      emissive: 0x260509,
      emissiveIntensity: 0.22,
      roughness: 0.48
    }),
    surpliceMat: new THREE.MeshStandardMaterial({
      color: 0xfdfcf8,
      emissive: 0x222633,
      emissiveIntensity: 0.16,
      roughness: 0.42
    }),
    marianBlueMat: new THREE.MeshStandardMaterial({
      color: 0x24569c,
      emissive: 0x0b1f40,
      emissiveIntensity: 0.28,
      roughness: 0.36
    }),
    goldTrimMat: new THREE.MeshStandardMaterial({
      color: 0xffdf8c,
      emissive: 0xd99b2e,
      emissiveIntensity: 0.55,
      roughness: 0.26,
      metalness: 0.75
    })
  };

  buildLectorTorsoAndRobes(lector, mats);
  buildLectorHeadAndLimbs(lector, mats);
}

/**
 * Returns the 3D sanctuary coordinates `{ x, y, z, rotY }` for the given Lector `station`.
 */
export function getLectorStationCoords(lector, station) {
  const topY = lector.cathedral?.sanctuaryTopY || DEFAULT_SANCTUARY_TOP_Y;
  const preset = LECTOR_STATION_COORDS[station] || LECTOR_STATION_COORDS.sanctuary_side;
  return { x: preset.x, y: topY, z: preset.z, rotY: preset.rotY };
}

/**
 * Snaps the lector immediately to `nextStation` without walking animation.
 */
function snapLectorToStationInstant(lector, nextStation) {
  lector.waypoints = [];
  lector.isWalking = false;
  if (nextStation === 'hidden') {
    lector.group.visible = false;
    lector.currentStation = 'hidden';
    return;
  }
  lector.group.visible = true;
  const destKey =
    nextStation === 'procession_in' || nextStation === 'procession_out'
      ? 'sanctuary_side'
      : nextStation;
  const dest = lector.getStationCoords(destKey);
  lector.group.position.set(dest.x, dest.y, dest.z);
  lector.group.rotation.y = dest.rotY;
  lector.targetRotationY = dest.rotY;
  lector.currentStation = nextStation;
}

/**
 * Starts the lector's entrance or recessional procession.
 */
function startLectorProcession(lector, nextStation, topY) {
  lector.group.visible = true;
  lector.currentStation = nextStation;

  if (nextStation === 'procession_in') {
    lector.group.position.set(0, 0, LECTOR_PROCESSION_IN_Z);
    lector.group.rotation.y = Math.PI;
    lector.targetRotationY = Math.PI;
    lector.walkSpeed = 2.48;
    lector.waypoints = [
      new THREE.Vector3(0, 0, LECTOR_STEPS_BASE_Z),
      new THREE.Vector3(-1.35, LECTOR_BYPASS_Y, LECTOR_BYPASS_Z),
      new THREE.Vector3(LECTOR_CORNER_X, topY, LECTOR_CORNER_Z),
      new THREE.Vector3(LECTOR_SIDE_X, topY, LECTOR_SIDE_Z)
    ];
    lector.isWalking = true;
    lector.onArriveCallback = () => {
      lector.isWalking = false;
      lector.targetRotationY = 0.24;
    };
    return;
  }

  lector.isWalking = false;
  lector.waypoints = [];
  lector.targetRotationY = Math.PI;
  lector.gesture = 'bow_altar';

  setTimeout(() => {
    if (lector.currentStation !== 'procession_out') return;
    lector.gesture = 'folded_hands';
    lector.walkSpeed = 2.48;
    lector.waypoints = [
      new THREE.Vector3(LECTOR_CORNER_X, topY, LECTOR_CORNER_Z),
      new THREE.Vector3(-1.15, LECTOR_BYPASS_Y, LECTOR_BYPASS_Z),
      new THREE.Vector3(0, 0, LECTOR_STEPS_BASE_Z),
      new THREE.Vector3(0, 0, LECTOR_PROCESSION_OUT_Z)
    ];
    lector.isWalking = true;
    lector.onArriveCallback = () => {
      lector.isWalking = false;
      lector.group.visible = false;
    };
  }, LECTOR_OUT_BOW_MS);
}

/**
 * Routes the lector to `nextStation` (`hidden`, `procession_in`, `procession_out`, or sanctuary station).
 *
 * @param {object} lector - LectorCharacter instance
 * @param {string} nextStation - Target station identifier
 */
function dispatchLectorStationTransition(lector, nextStation) {
  if (nextStation === 'hidden') {
    if (!(lector.currentStation === 'procession_out' && lector.isWalking)) {
      lector.group.visible = false;
      lector.waypoints = [];
      lector.isWalking = false;
    }
    lector.currentStation = 'hidden';
    return;
  }

  const topY = lector.cathedral?.sanctuaryTopY || DEFAULT_SANCTUARY_TOP_Y;
  if (nextStation === 'procession_in' || nextStation === 'procession_out') {
    startLectorProcession(lector, nextStation, topY);
    return;
  }

  lector.group.visible = true;
  const dest = lector.getStationCoords(nextStation);
  lector.walkSpeed = 2.20;
  const route = [];
  if (lector.group.position.z < LECTOR_AMBO_ROUTE_Z && dest.z > LECTOR_AMBO_DEST_Z) {
    route.push(new THREE.Vector3(LECTOR_AMBO_WAYPOINT_X, topY, LECTOR_AMBO_WAYPOINT_Z));
  }
  route.push(new THREE.Vector3(dest.x, dest.y, dest.z));
  lector.waypoints = route;
  lector.isWalking = true;
  lector.onArriveCallback = () => {
    lector.isWalking = false;
    lector.targetRotationY = dest.rotY;
  };
  lector.currentStation = nextStation;
}

/**
 * Synchronizes the lector's station, role label, and gesture with the server Mass state.
 *
 * @param {object} lector - LectorCharacter instance
 * @param {object} [massState={}] - Server Holy Mass state payload
 * @param {object|boolean} [opts={}] - Options (`{ instant: true }` or boolean)
 */
export function syncLectorMassState(lector, massState = {}, opts = {}) {
  const instant = typeof opts === 'boolean' ? opts : Boolean(opts?.instant);

  if (!massState || !massState.active) {
    if (lector.group.visible && lector.currentStation !== 'procession_out') {
      lector.group.visible = false;
    }
    lector.currentStation = 'hidden';
    return;
  }

  lector.roleLabel = massState.lectorRoleLabel || '📖 Người Phục Vụ';
  const nextStation = massState.lectorStation || massState.station || 'sanctuary_side';
  lector.gesture = massState.lectorGesture || massState.gesture || 'folded_hands';

  if (instant) {
    snapLectorToStationInstant(lector, nextStation);
    return;
  }
  if (nextStation !== lector.currentStation) {
    dispatchLectorStationTransition(lector, nextStation);
  }
}

const LECTOR_GESTURE_BUILDERS = {
  bow_altar: (p) => {
    p.torsoX = 0.44;
    p.headX = 0.22;
  },
  proclaim_book: (p, t, breath) => {
    p.torsoX = 0.08 + breath;
    p.headX = 0.13 + Math.sin(t * 2.5) * 0.045;
    p.lArmX = -0.74;
    p.lArmZ = 0.10;
    p.lElbowX = -0.62;
    p.rArmX = -0.86 + Math.sin(t * 2.1) * 0.10;
    p.rArmZ = -0.18;
    p.rElbowX = -0.58;
  },
  cantor_sing: (p, t, breath) => {
    p.torsoX = 0.03 + breath;
    p.headX = -0.03 + Math.sin(t * 2.2) * 0.045;
    p.lArmX = -0.74;
    p.lArmZ = 0.14;
    p.lElbowX = -0.66;
    p.rArmX = -1.02 + Math.sin(t * 2.0) * 0.12;
    p.rArmZ = -0.24;
    p.rElbowX = -0.52;
  },
  kneel_adore: (p, _t, breath, lector) => {
    p.hipY = lector.standingHipY - 0.31;
    p.torsoX = 0.08 + breath * 0.5;
    p.headX = -0.12;
    p.lThighX = -0.22;
    p.rThighX = -0.22;
    p.lKneeX = 1.56;
    p.rKneeX = 1.56;
  }
};

/**
 * Applies the active liturgical gesture or walking cycle to `lector`.
 */
export function applyLectorPose(lector, t, dt) {
  const lerp = Math.min(1, dt * 8.5);
  const pose = {
    hipY: lector.standingHipY,
    torsoX: 0.02,
    headX: 0.04,
    lThighX: 0,
    rThighX: 0,
    lKneeX: 0,
    rKneeX: 0,
    lArmX: -0.68,
    rArmX: -0.68,
    lArmZ: -0.25,
    rArmZ: 0.25,
    lElbowX: -1.08,
    rElbowX: -1.08
  };

  if (lector.isWalking) {
    const cycle = t * 7.6;
    const swing = Math.sin(cycle);
    pose.hipY = lector.standingHipY + Math.abs(Math.cos(cycle)) * 0.018;
    pose.lThighX = -swing * 0.34;
    pose.rThighX = swing * 0.34;
    pose.lKneeX = Math.max(0, swing * 0.32);
    pose.rKneeX = Math.max(0, -swing * 0.32);
  } else {
    const breath = Math.sin(t * 1.6) * 0.02;
    const builder = LECTOR_GESTURE_BUILDERS[lector.gesture];
    if (builder) {
      builder(pose, t, breath, lector);
    } else {
      pose.torsoX = 0.03 + breath;
      pose.headX = 0.04 + Math.sin(t * 1.2) * 0.025;
    }
  }

  lerpLiturgicalJoints(lector, pose, lerp);
}
