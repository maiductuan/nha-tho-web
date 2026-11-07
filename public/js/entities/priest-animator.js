/**
 * @fileoverview Priest Liturgical Station Navigation, Choreography & Pose Animator.
 * Handles sanctuary station coordinates, entrance/recessional processions,
 * Baldachin column avoidance, liturgical gestures, and shared waypoint stepping.
 */
import * as THREE from 'three';

const DEFAULT_SANCTUARY_TOP_Y = 1.05;
const STATION_ALTAR_BACK_Z = -11.15;
const STATION_ALTAR_FRONT_Z = -11.02;
const STATION_AMBO_X = -4.71;
const STATION_AMBO_Z = -10.23;
const STATION_CHAIR_X = 4.59;
const STATION_CHAIR_Z = -9.79;
const STATION_COMMUNION_Z = -9.85;

/** Sanctuary station coordinate presets for the Celebrant Priest */
const PRIEST_STATION_COORDS = {
  altar_facing_altar: { x: 0.0, z: STATION_ALTAR_BACK_Z, rotY: Math.PI },
  altar_facing_people: { x: 0.0, z: STATION_ALTAR_FRONT_Z, rotY: 0 },
  ambo: { x: STATION_AMBO_X, z: STATION_AMBO_Z, rotY: 0.12 },
  chair: { x: STATION_CHAIR_X, z: STATION_CHAIR_Z, rotY: -0.18 },
  communion_front: { x: 0.0, z: STATION_COMMUNION_Z, rotY: 0 }
};

const PROCESSION_IN_START_Z = 26.8;
const PROCESSION_OUT_END_Z = 27.6;
const NAVE_STEPS_BASE_Z = -7.20;
const KNEELER_BYPASS_X = -1.05;
const KNEELER_BYPASS_Y = 0.63;
const KNEELER_BYPASS_Z = -8.55;
const SANCTUARY_LANDING_Z = -10.45;
const ALTAR_ARRIVAL_Z = -11.10;
const ALTAR_DEPART_Z = -11.08;
const BALDACHIN_INNER_X = 2.55;
const BALDACHIN_OUTER_X = 3.55;
const BALDACHIN_Z_LIMIT = -10.15;
const BALDACHIN_BYPASS_X = 2.85;
const BALDACHIN_BYPASS_Z = -9.90;
const PROCESSION_IN_BOW_MS = 2400;
const PROCESSION_OUT_BOW_MS = 2100;
const ELEVATE_HIGH_ARM_X = -2.22;

/**
 * Returns the 3D sanctuary coordinates `{ x, y, z, rotY }` for the given `station`.
 */
export function getPriestStationCoords(priest, station) {
  const topY = priest.cathedral?.sanctuaryTopY || DEFAULT_SANCTUARY_TOP_Y;
  const preset = PRIEST_STATION_COORDS[station] || PRIEST_STATION_COORDS.altar_facing_people;
  return { x: preset.x, y: topY, z: preset.z, rotY: preset.rotY };
}

/**
 * Snaps the priest immediately to `nextStation` without walking animation.
 */
function snapPriestToStationInstant(priest, nextStation) {
  priest.waypoints = [];
  priest.isWalking = false;
  if (nextStation === 'hidden') {
    priest.group.visible = false;
    priest.currentStation = 'hidden';
    return;
  }
  priest.group.visible = true;
  const destKey =
    nextStation === 'procession_in' || nextStation === 'procession_out'
      ? 'altar_facing_people'
      : nextStation;
  const dest = priest.getStationCoords(destKey);
  priest.group.position.set(dest.x, dest.y, dest.z);
  priest.group.rotation.y = dest.rotY;
  priest.targetRotationY = dest.rotY;
  priest.currentStation = nextStation;
}

/**
 * Starts the entrance procession (`procession_in`) from the rear nave to the altar.
 */
function startPriestProcessionIn(priest, topY) {
  priest.group.visible = true;
  priest.group.position.set(0, 0, PROCESSION_IN_START_Z);
  priest.group.rotation.y = Math.PI;
  priest.targetRotationY = Math.PI;
  priest.walkSpeed = 2.45;
  priest.waypoints = [
    new THREE.Vector3(0, 0, NAVE_STEPS_BASE_Z),
    new THREE.Vector3(KNEELER_BYPASS_X, KNEELER_BYPASS_Y, KNEELER_BYPASS_Z),
    new THREE.Vector3(KNEELER_BYPASS_X, topY, SANCTUARY_LANDING_Z),
    new THREE.Vector3(0, topY, ALTAR_ARRIVAL_Z)
  ];
  priest.isWalking = true;
  priest.onArriveCallback = () => {
    priest.isWalking = false;
    priest.targetRotationY = Math.PI;
    const prevGesture = priest.gesture;
    priest.gesture = 'bow_altar';
    setTimeout(() => {
      if (priest.currentStation !== 'procession_in') return;
      priest.targetRotationY = 0;
      priest.gesture = prevGesture === 'bow_altar' ? 'folded_hands' : prevGesture;
    }, PROCESSION_IN_BOW_MS);
  };
  priest.currentStation = 'procession_in';
}

/**
 * Starts the recessional procession (`procession_out`) after bowing to the altar.
 */
function startPriestProcessionOut(priest, topY) {
  priest.group.visible = true;
  priest.currentStation = 'procession_out';
  priest.isWalking = false;
  priest.waypoints = [];
  priest.targetRotationY = Math.PI;
  priest.gesture = 'bow_altar';

  setTimeout(() => {
    if (priest.currentStation !== 'procession_out') return;
    priest.gesture = 'folded_hands';
    priest.walkSpeed = 2.45;
    priest.waypoints = [
      new THREE.Vector3(0, topY, ALTAR_DEPART_Z),
      new THREE.Vector3(KNEELER_BYPASS_X, topY, SANCTUARY_LANDING_Z),
      new THREE.Vector3(KNEELER_BYPASS_X, KNEELER_BYPASS_Y, KNEELER_BYPASS_Z),
      new THREE.Vector3(0, 0, NAVE_STEPS_BASE_Z),
      new THREE.Vector3(0, 0, PROCESSION_OUT_END_Z)
    ];
    priest.isWalking = true;
    priest.onArriveCallback = () => {
      priest.isWalking = false;
      priest.group.visible = false;
    };
  }, PROCESSION_OUT_BOW_MS);
}

/**
 * Routes the priest between sanctuary stations while avoiding Baldachin front columns.
 */
function routePriestBetweenStations(priest, nextStation, topY) {
  priest.group.visible = true;
  const dest = priest.getStationCoords(nextStation);
  priest.walkSpeed = 2.15;
  const curX = priest.group.position.x;
  const curZ = priest.group.position.z;
  const route = [];
  const deepInSanctuary = curZ < BALDACHIN_Z_LIMIT || dest.z < BALDACHIN_Z_LIMIT;

  const crossesLeftColumn =
    (curX > -BALDACHIN_INNER_X && dest.x < -BALDACHIN_OUTER_X) ||
    (curX < -BALDACHIN_OUTER_X && dest.x > -BALDACHIN_INNER_X);
  if (crossesLeftColumn && deepInSanctuary) {
    route.push(new THREE.Vector3(-BALDACHIN_BYPASS_X, topY, BALDACHIN_BYPASS_Z));
  }

  const crossesRightColumn =
    (curX < BALDACHIN_INNER_X && dest.x > BALDACHIN_OUTER_X) ||
    (curX > BALDACHIN_OUTER_X && dest.x < BALDACHIN_INNER_X);
  if (crossesRightColumn && deepInSanctuary) {
    route.push(new THREE.Vector3(BALDACHIN_BYPASS_X, topY, BALDACHIN_BYPASS_Z));
  }

  route.push(new THREE.Vector3(dest.x, dest.y, dest.z));
  priest.waypoints = route;
  priest.isWalking = true;
  priest.onArriveCallback = () => {
    priest.isWalking = false;
    priest.targetRotationY = dest.rotY;
  };
  priest.currentStation = nextStation;
}

/**
 * Dispatches the priest's transition toward `nextStation` (`hidden`, `procession_in`, `procession_out`, or sanctuary station).
 *
 * @param {object} priest - PriestCharacter instance
 * @param {string} nextStation - Target station identifier
 */
function dispatchPriestStationTransition(priest, nextStation) {
  if (nextStation === 'hidden') {
    if (!(priest.currentStation === 'procession_out' && priest.isWalking)) {
      priest.group.visible = false;
      priest.waypoints = [];
      priest.isWalking = false;
    }
    priest.currentStation = 'hidden';
    return;
  }

  const topY = priest.cathedral?.sanctuaryTopY || DEFAULT_SANCTUARY_TOP_Y;
  if (nextStation === 'procession_in') {
    startPriestProcessionIn(priest, topY);
  } else if (nextStation === 'procession_out') {
    startPriestProcessionOut(priest, topY);
  } else {
    routePriestBetweenStations(priest, nextStation, topY);
  }
}

/**
 * Hides the priest when Holy Mass is inactive.
 *
 * @param {object} priest - PriestCharacter instance
 */
function hidePriestWhenMassInactive(priest) {
  if (priest.group.visible && priest.currentStation !== 'procession_out') {
    priest.group.visible = false;
  }
  priest.currentStation = 'hidden';
  if (priest.heldCommunionGroup) priest.heldCommunionGroup.visible = false;
}

/**
 * Synchronizes the priest's station, gesture, and visibility with the server Mass state.
 *
 * @param {object} priest - PriestCharacter instance
 * @param {object} [massState={}] - Server Holy Mass state payload
 * @param {object|boolean} [opts={}] - Options (`{ instant: true }` or boolean)
 */
export function syncPriestMassState(priest, massState = {}, opts = {}) {
  const instant = typeof opts === 'boolean' ? opts : Boolean(opts?.instant);

  if (!massState || !massState.active) {
    hidePriestWhenMassInactive(priest);
    return;
  }

  if (massState.priestName) priest.name = massState.priestName;

  const nextStation = massState.priestStation || massState.station || 'altar_facing_people';
  const nextGesture = massState.priestGesture || massState.gesture || 'folded_hands';
  priest.gesture = nextGesture;
  if (priest.heldCommunionGroup) {
    priest.heldCommunionGroup.visible = nextGesture === 'holding_host';
  }

  if (instant) {
    snapPriestToStationInstant(priest, nextStation);
    return;
  }
  if (nextStation !== priest.currentStation) {
    dispatchPriestStationTransition(priest, nextStation);
  }
}

const PRIEST_GESTURE_BUILDERS = {
  bow_altar: (p) => {
    p.torsoX = 0.46;
    p.headX = 0.24;
  },
  orans: (p, t, breath) => {
    const wave = Math.sin(t * 1.4) * 0.04;
    p.torsoX = 0.02 + breath;
    p.headX = -0.04 + Math.sin(t * 1.2) * 0.03;
    p.lArmX = -0.88 + wave;
    p.rArmX = -0.88 + wave;
    p.lArmZ = 0.68;
    p.rArmZ = -0.68;
    p.lElbowX = -0.52;
    p.rElbowX = -0.52;
  },
  proclaim_book: (p, t, breath) => {
    p.torsoX = 0.08 + breath;
    p.headX = 0.14 + Math.sin(t * 2.6) * 0.05;
    p.lArmX = -0.72;
    p.lArmZ = 0.12;
    p.lElbowX = -0.65;
    p.rArmX = -0.95 + Math.sin(t * 2.2) * 0.14;
    p.rArmZ = -0.25;
    p.rElbowX = -0.55;
  },
  homily: (p, t, breath) => {
    p.torsoX = 0.03 + breath;
    p.headX = 0.03 + Math.sin(t * 2.4) * 0.05;
    p.lArmX = -0.78 + Math.sin(t * 1.9) * 0.14;
    p.rArmX = -0.78 + Math.cos(t * 1.9) * 0.14;
    p.lArmZ = 0.34;
    p.rArmZ = -0.34;
    p.lElbowX = -0.68;
    p.rElbowX = -0.68;
  },
  offertory_lift: (p) => {
    p.torsoX = 0.05;
    p.headX = -0.08;
    p.lArmX = -1.25;
    p.rArmX = -1.25;
    p.lArmZ = -0.16;
    p.rArmZ = 0.16;
    p.lElbowX = -0.48;
    p.rElbowX = -0.48;
  },
  elevate_high: (p) => {
    p.torsoX = -0.05;
    p.headX = -0.28;
    p.lArmX = ELEVATE_HIGH_ARM_X;
    p.rArmX = ELEVATE_HIGH_ARM_X;
    p.lArmZ = -0.12;
    p.rArmZ = 0.12;
    p.lElbowX = -0.28;
    p.rElbowX = -0.28;
  },
  holding_host: (p) => {
    p.torsoX = 0.03;
    p.headX = 0.02;
    p.lArmX = -0.78;
    p.lArmZ = -0.22;
    p.lElbowX = -0.92;
    p.rArmX = -1.12;
    p.rArmZ = 0.16;
    p.rElbowX = -0.74;
  },
  blessing: (p, t) => {
    p.torsoX = 0.02;
    p.headX = 0.02;
    p.lArmX = -0.66;
    p.lArmZ = -0.28;
    p.lElbowX = -1.12;
    p.rArmX = -1.48 + Math.sin(t * 2.1) * 0.20;
    p.rArmZ = -0.18 + Math.cos(t * 1.05) * 0.22;
    p.rElbowX = -0.42;
  },
  seated_listen: (p, t, breath, priest) => {
    p.hipY = priest.standingHipY - 0.23;
    p.torsoX = 0.03 + breath * 0.5;
    p.headX = 0.06 + Math.sin(t * 1.2) * 0.025;
    p.lThighX = -1.32;
    p.rThighX = -1.32;
    p.lKneeX = 1.32;
    p.rKneeX = 1.32;
    p.lArmX = -0.52;
    p.rArmX = -0.52;
    p.lArmZ = -0.16;
    p.rArmZ = 0.16;
    p.lElbowX = -0.82;
    p.rElbowX = -0.82;
  }
};

/**
 * Smoothly interpolates the skeletal joints of a Priest or Lector toward `pose`.
 */
export function lerpLiturgicalJoints(actor, pose, lerp) {
  actor.hips.position.y += (pose.hipY - actor.hips.position.y) * lerp;
  actor.torso.rotation.x += (pose.torsoX - actor.torso.rotation.x) * lerp;
  actor.headGroup.rotation.x += (pose.headX - actor.headGroup.rotation.x) * lerp;

  actor.leftLeg.root.rotation.x += (pose.lThighX - actor.leftLeg.root.rotation.x) * lerp;
  actor.rightLeg.root.rotation.x += (pose.rThighX - actor.rightLeg.root.rotation.x) * lerp;
  actor.leftLeg.knee.rotation.x += (pose.lKneeX - actor.leftLeg.knee.rotation.x) * lerp;
  actor.rightLeg.knee.rotation.x += (pose.rKneeX - actor.rightLeg.knee.rotation.x) * lerp;

  actor.leftArm.root.rotation.x += (pose.lArmX - actor.leftArm.root.rotation.x) * lerp;
  actor.rightArm.root.rotation.x += (pose.rArmX - actor.rightArm.root.rotation.x) * lerp;
  actor.leftArm.root.rotation.z += (pose.lArmZ - actor.leftArm.root.rotation.z) * lerp;
  actor.rightArm.root.rotation.z += (pose.rArmZ - actor.rightArm.root.rotation.z) * lerp;
  actor.leftArm.elbow.rotation.x += (pose.lElbowX - actor.leftArm.elbow.rotation.x) * lerp;
  actor.rightArm.elbow.rotation.x += (pose.rElbowX - actor.rightArm.elbow.rotation.x) * lerp;
}

/**
 * Shared per-frame eye blink, waypoint movement, and yaw interpolation for Priest & Lector.
 */
export function stepLiturgicalCharacter(actor, elapsedSec, dt, blinkOffset, blinkPeriod) {
  if (!actor.group.visible) return false;

  if (actor.eyeMeshes.length === 2) {
    const blink = (elapsedSec + blinkOffset) % blinkPeriod;
    const sy = blink < 0.13 ? Math.max(0.12, Math.abs(blink - 0.065) * 14) : 1.0;
    actor.eyeMeshes[0].scale.y = sy;
    actor.eyeMeshes[1].scale.y = sy;
  }

  if (actor.isWalking && actor.waypoints.length > 0) {
    const target = actor.waypoints[0];
    const pos = actor.group.position;
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dy, dz);

    if (dist < 0.08) {
      pos.copy(target);
      actor.waypoints.shift();
      if (actor.waypoints.length === 0) {
        actor.isWalking = false;
        const cb = actor.onArriveCallback;
        actor.onArriveCallback = null;
        if (cb) cb();
      }
    } else {
      const step = Math.min(dist, actor.walkSpeed * dt);
      pos.x += (dx / dist) * step;
      pos.y += (dy / dist) * step;
      pos.z += (dz / dist) * step;
      if (Math.hypot(dx, dz) > 0.02) {
        actor.targetRotationY = Math.atan2(dx, dz);
      }
    }
  }

  let angleDiff = actor.targetRotationY - actor.group.rotation.y;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  actor.group.rotation.y += angleDiff * Math.min(1, dt * 8.5);
  return true;
}

/**
 * Applies the active liturgical gesture or walking cycle to `priest`.
 */
export function applyPriestLiturgicalPose(priest, t, dt) {
  const lerp = Math.min(1, dt * 8.5);
  const pose = {
    hipY: priest.standingHipY,
    torsoX: 0.02,
    headX: 0.03,
    lThighX: 0,
    rThighX: 0,
    lKneeX: 0,
    rKneeX: 0,
    lArmX: -0.68,
    rArmX: -0.68,
    lArmZ: -0.26,
    rArmZ: 0.26,
    lElbowX: -1.08,
    rElbowX: -1.08
  };

  if (priest.isWalking) {
    const cycle = t * 7.4;
    const swing = Math.sin(cycle);
    pose.hipY = priest.standingHipY + Math.abs(Math.cos(cycle)) * 0.02;
    pose.torsoX = 0.03;
    pose.lThighX = -swing * 0.36;
    pose.rThighX = swing * 0.36;
    pose.lKneeX = Math.max(0, swing * 0.34);
    pose.rKneeX = Math.max(0, -swing * 0.34);
  } else {
    const breath = Math.sin(t * 1.5) * 0.02;
    const builder = PRIEST_GESTURE_BUILDERS[priest.gesture];
    if (builder) {
      builder(pose, t, breath, priest);
    } else {
      pose.torsoX = 0.04 + breath;
      pose.headX = 0.06 + Math.sin(t * 1.3) * 0.03;
      pose.lArmX = -0.70;
      pose.rArmX = -0.70;
      pose.lElbowX = -1.10;
      pose.rElbowX = -1.10;
    }
  }

  lerpLiturgicalJoints(priest, pose, lerp);
}
