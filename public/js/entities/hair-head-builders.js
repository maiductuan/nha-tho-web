/**
 * @fileoverview Expressive 3D Faces, Curved Hairstyles & Articulated Limb Builders.
 * Builds non-blocky eyes, eyebrows, blush, ears, smiles, 12 female/male hairstyles,
 * and articulated arms/legs for parishioners, priests, and lectors.
 */
import * as THREE from 'three';
import {
  getSphereGeo,
  getCylGeo,
  getTorusGeo,
  getCircleGeo,
  getSharedStdMat,
  getSharedBasicMat
} from './shared-assets.js';

/**
 * Creates a single expressive eye group (sclera, iris, catchlight) at `yPos`, `zPos`.
 *
 * @param {number} side - `-1` for right eye, `1` for left eye
 * @param {number} yPos - Vertical eye offset
 * @param {number} zPos - Forward eye offset
 * @param {number} scleraRadius - Sclera sphere radius
 * @param {number} irisRadius - Iris sphere radius
 * @param {THREE.Material} eyeWhiteMat - Sclera material
 * @param {THREE.Material} irisMat - Iris material
 * @returns {THREE.Group} Eye mesh group
 */
function createSingleEyeGroup(side, yPos, zPos, scleraRadius, irisRadius, eyeWhiteMat, irisMat) {
  const eg = new THREE.Group();
  eg.position.set(side * 0.042, yPos, zPos);

  const sclera = new THREE.Mesh(getSphereGeo(scleraRadius, 10, 8), eyeWhiteMat);
  sclera.scale.set(1.15, 0.92, 0.55);
  eg.add(sclera);

  const iris = new THREE.Mesh(getSphereGeo(irisRadius, 10, 8), irisMat);
  iris.scale.set(1.0, 1.0, 0.55);
  iris.position.z = 0.005;
  eg.add(iris);

  const catchlight = new THREE.Mesh(getSphereGeo(0.004, 6, 6), eyeWhiteMat);
  catchlight.position.set(side * 0.003, 0.004, 0.011);
  eg.add(catchlight);

  return eg;
}

/**
 * Builds expressive face details (eyes, eyebrows, blush, ears, nose, smile) on `char.headGroup`.
 *
 * @param {object} char - ParishionerCharacter instance
 * @param {boolean} isFemale - Gender flag
 * @param {THREE.Material} skinMat - Skin material
 * @param {THREE.Material} hairMat - Hair material
 */
export function buildExpressiveFace(char, isFemale, skinMat, hairMat) {
  const eyeWhiteMat = getSharedBasicMat({ color: 0xffffff });
  const irisMat = getSharedStdMat({ color: 0x261710, roughness: 0.2 });
  const lipMat = getSharedStdMat({ color: isFemale ? 0xd97378 : 0xc47e72, roughness: 0.42 });
  const blushMat = getSharedBasicMat({
    color: 0xf28d8d,
    transparent: true,
    opacity: isFemale ? 0.28 : 0.14
  });

  const eyeGroups = [];
  for (const side of [-1, 1]) {
    const eg = createSingleEyeGroup(side, 0.168, 0.111, 0.016, 0.0115, eyeWhiteMat, irisMat);
    char.headGroup.add(eg);
    eyeGroups.push(eg);

    const brow = new THREE.Mesh(getCylGeo(0.0035, 0.0035, 0.030, 6), hairMat);
    brow.rotation.z = Math.PI / 2 - side * (isFemale ? 0.10 : 0.06);
    brow.position.set(side * 0.043, 0.194, 0.112);
    char.headGroup.add(brow);

    const blush = new THREE.Mesh(getCircleGeo(0.017, 10), blushMat);
    blush.position.set(side * 0.062, 0.142, 0.107);
    blush.rotation.y = side * 0.35;
    char.headGroup.add(blush);

    const ear = new THREE.Mesh(getSphereGeo(0.022, 8, 8), skinMat);
    ear.scale.set(0.55, 1.05, 0.72);
    ear.position.set(side * 0.118, 0.156, -0.005);
    char.headGroup.add(ear);
  }

  char.leftEyeMesh = eyeGroups[0];
  char.rightEyeMesh = eyeGroups[1];

  const nose = new THREE.Mesh(getSphereGeo(0.013, 8, 8), skinMat);
  nose.scale.set(0.82, 1.15, 1.15);
  nose.position.set(0, 0.148, 0.123);
  char.headGroup.add(nose);

  const smile = new THREE.Mesh(getTorusGeo(0.019, 0.0038, 6, 12, Math.PI * 0.78), lipMat);
  smile.rotation.z = Math.PI + Math.PI * 0.11;
  smile.position.set(0, 0.126, 0.114);
  char.headGroup.add(smile);
}

/**
 * Adds twin sculpted braids on a single side of a female headGroup.
 */
function addSingleSideBraid(headGroup, side, hairMat, accentMat) {
  for (let k = 0; k < 4; k++) {
    const bead = new THREE.Mesh(getSphereGeo(0.032 - k * 0.003, 10, 8), hairMat);
    bead.position.set(side * (0.095 + k * 0.006), 0.10 - k * 0.048, -0.05 + k * 0.028);
    headGroup.add(bead);
  }
  const bow = new THREE.Mesh(getSphereGeo(0.018, 8, 8), accentMat);
  bow.scale.set(1.4, 0.8, 0.8);
  bow.position.set(side * 0.112, -0.05, 0.035);
  headGroup.add(bow);
}

/**
 * Builds female hair styles 0..4 (Low Chignon, Wavy Long, Bob, Twin Braids, High Crown Bun).
 */
function buildFemaleStyledHair(headGroup, styleIdx, hairMat, accentMat, goldMat) {
  if (styleIdx === 0) {
    const bun = new THREE.Mesh(getSphereGeo(0.068, 14, 12), hairMat);
    bun.scale.set(1.08, 0.95, 0.95);
    bun.position.set(0, 0.122, -0.145);
    headGroup.add(bun);

    const pin = new THREE.Mesh(getCylGeo(0.006, 0.006, 0.17, 8), goldMat);
    pin.rotation.z = Math.PI / 2 + 0.16;
    pin.position.set(0, 0.128, -0.158);
    headGroup.add(pin);

    const pearl = new THREE.Mesh(getSphereGeo(0.015, 10, 8), goldMat);
    pearl.position.set(0.086, 0.142, -0.158);
    headGroup.add(pearl);
  } else if (styleIdx === 1) {
    const waveShell = new THREE.Mesh(
      getCylGeo(0.118, 0.138, 0.30, 16, 3, true, Math.PI * 0.62, Math.PI * 0.76),
      hairMat
    );
    waveShell.position.set(0, 0.01, -0.015);
    headGroup.add(waveShell);

    for (const sx of [-0.075, -0.025, 0.025, 0.075]) {
      const lock = new THREE.Mesh(getSphereGeo(0.044, 10, 10), hairMat);
      lock.scale.set(0.85, 2.2, 0.68);
      lock.position.set(sx, -0.05, -0.115 + Math.abs(sx) * 0.18);
      headGroup.add(lock);
    }
  } else if (styleIdx === 2) {
    const bobShell = new THREE.Mesh(
      getCylGeo(0.128, 0.122, 0.18, 16, 1, true, Math.PI * 0.32, Math.PI * 1.36),
      hairMat
    );
    bobShell.position.set(0, 0.095, -0.008);
    headGroup.add(bobShell);
  } else if (styleIdx === 3) {
    addSingleSideBraid(headGroup, -1, hairMat, accentMat);
    addSingleSideBraid(headGroup, 1, hairMat, accentMat);
  } else {
    const highBun = new THREE.Mesh(getSphereGeo(0.064, 14, 12), hairMat);
    highBun.position.set(0, 0.295, -0.045);
    headGroup.add(highBun);

    const wrap = new THREE.Mesh(getTorusGeo(0.055, 0.012, 8, 16), goldMat);
    wrap.rotation.x = Math.PI / 2 - 0.25;
    wrap.position.set(0, 0.265, -0.04);
    headGroup.add(wrap);
  }
}

/**
 * Builds female hairstyle geometry (side bangs + Mấn Lụa hat or styled hair).
 */
function buildFemaleHairVariant(headGroup, styleIdx, wearHaloHat, outfit, hairMat, accentMat, goldMat) {
  for (const side of [-1, 1]) {
    const bang = new THREE.Mesh(getSphereGeo(0.056, 12, 10), hairMat);
    bang.scale.set(1.15, 0.56, 0.65);
    bang.position.set(side * 0.044, 0.236, 0.082);
    bang.rotation.z = -side * 0.34;
    headGroup.add(bang);
  }

  if (wearHaloHat) {
    const manMat = outfit.style === 'aodai_brocade' ? accentMat : goldMat;
    const manRing = new THREE.Mesh(getTorusGeo(0.126, 0.036, 12, 24), manMat);
    manRing.rotation.x = Math.PI / 2 - 0.24;
    manRing.position.set(0, 0.245, -0.015);
    headGroup.add(manRing);

    const lowBun = new THREE.Mesh(getSphereGeo(0.062, 14, 12), hairMat);
    lowBun.position.set(0, 0.12, -0.142);
    headGroup.add(lowBun);
    return;
  }

  buildFemaleStyledHair(headGroup, styleIdx, hairMat, accentMat, goldMat);
}

/**
 * Builds male hairstyle geometry (Khăn Đóng, Side-Part, Undercut, Crew Cut, Fringe, or Pompadour).
 */
function buildMaleHairVariant(headGroup, styleIdx, wearHaloHat, outfit, hairMat) {
  if (wearHaloHat) {
    const khanMat = getSharedStdMat({
      color: outfit.top === 0xc48f36 ? 0x3b2314 : 0x192842,
      roughness: 0.48
    });
    for (let tier = 0; tier < 3; tier++) {
      const ring = new THREE.Mesh(getTorusGeo(0.118 - tier * 0.005, 0.022, 10, 22), khanMat);
      ring.rotation.x = Math.PI / 2 - 0.14;
      ring.position.set(0, 0.22 + tier * 0.022, -0.006);
      headGroup.add(ring);
    }
    return;
  }

  if (styleIdx === 0) {
    const wave = new THREE.Mesh(getSphereGeo(0.078, 12, 10), hairMat);
    wave.scale.set(1.38, 0.52, 0.88);
    wave.position.set(0.022, 0.258, 0.046);
    wave.rotation.z = -0.18;
    headGroup.add(wave);
  } else if (styleIdx === 1) {
    const crown = new THREE.Mesh(getSphereGeo(0.086, 12, 10), hairMat);
    crown.scale.set(1.05, 0.58, 1.32);
    crown.position.set(0, 0.268, 0.015);
    crown.rotation.x = -0.18;
    headGroup.add(crown);
  } else if (styleIdx === 2) {
    const front = new THREE.Mesh(getSphereGeo(0.072, 12, 10), hairMat);
    front.scale.set(1.3, 0.42, 0.72);
    front.position.set(0, 0.252, 0.056);
    headGroup.add(front);
  } else if (styleIdx === 3) {
    for (const side of [-1, 1]) {
      const tuft = new THREE.Mesh(getSphereGeo(0.062, 12, 10), hairMat);
      tuft.scale.set(1.15, 0.58, 0.82);
      tuft.position.set(side * 0.042, 0.246, 0.068);
      tuft.rotation.z = -side * 0.26;
      headGroup.add(tuft);
    }
  } else {
    const pomp = new THREE.Mesh(getSphereGeo(0.082, 12, 10), hairMat);
    pomp.scale.set(1.16, 0.64, 1.05);
    pomp.position.set(0, 0.272, 0.042);
    pomp.rotation.x = 0.22;
    headGroup.add(pomp);
  }
}

/**
 * Builds the cranial hair dome, nape, and gender-specific hairstyle on `char.headGroup`.
 */
export function buildHairGeometry(char, isFemale, styleIdx, outfit, hairMat, accentMat, goldMat) {
  const dome = new THREE.Mesh(
    getSphereGeo(0.132, 18, 14, 0, Math.PI * 2, 0, isFemale ? Math.PI * 0.62 : Math.PI * 0.54),
    hairMat
  );
  dome.position.set(0, 0.168, -0.008);
  dome.rotation.x = -0.22;
  char.headGroup.add(dome);

  const nape = new THREE.Mesh(getSphereGeo(0.125, 16, 12), hairMat);
  nape.position.set(0, 0.150, -0.026);
  nape.scale.set(0.95, isFemale ? 0.96 : 0.85, 0.90);
  char.headGroup.add(nape);

  const wearHaloHat =
    styleIdx === 5 || outfit.style === 'aodai_brocade' || outfit.style === 'aodai_male';

  if (isFemale) {
    buildFemaleHairVariant(char.headGroup, styleIdx, wearHaloHat, outfit, hairMat, accentMat, goldMat);
  } else {
    buildMaleHairVariant(char.headGroup, styleIdx, wearHaloHat, outfit, hairMat);
  }
}

/**
 * Populates the forearm and hand meshes inside the elbow pivot group.
 */
function populateForearmAndHand(elbow, sleeveStyle, rTop, rMid, rWrist, sleeveMat, lowerMat, skinMat) {
  if (sleeveStyle === 'bell_robe') {
    const bell = new THREE.Mesh(getCylGeo(rMid, rTop * 1.48, 0.21, 14), sleeveMat);
    bell.position.y = -0.105;
    elbow.add(bell);
  } else if (sleeveStyle === 'puff_three_quarter') {
    const threeQ = new THREE.Mesh(getCylGeo(rMid * 0.98, rWrist * 1.1, 0.11, 14), sleeveMat);
    threeQ.position.y = -0.055;
    elbow.add(threeQ);
    const bareWrist = new THREE.Mesh(getCylGeo(rWrist * 1.04, rWrist * 0.92, 0.11, 14), skinMat);
    bareWrist.position.y = -0.155;
    elbow.add(bareWrist);
  } else {
    const forearm = new THREE.Mesh(getCylGeo(rMid * 0.96, rWrist, 0.21, 14), lowerMat);
    forearm.position.y = -0.105;
    elbow.add(forearm);
  }

  const handGroup = new THREE.Group();
  handGroup.position.y = -0.225;
  const palm = new THREE.Mesh(getSphereGeo(0.031, 12, 10), skinMat);
  palm.scale.set(0.84, 1.18, 0.68);
  handGroup.add(palm);

  const thumb = new THREE.Mesh(getSphereGeo(0.013, 8, 8), skinMat);
  thumb.position.set(0, 0.01, 0.022);
  handGroup.add(thumb);
  elbow.add(handGroup);
}

/**
 * Creates a sculpted articulated arm (`{ root, elbow }`) with shoulder/elbow joint spheres.
 */
export function createSculptedArm(sleeveMat, skinMat, accentMat, sleeveStyle, isFemale) {
  const root = new THREE.Group();
  const rTop = isFemale ? 0.042 : 0.047;
  const rMid = isFemale ? 0.036 : 0.040;
  const rWrist = isFemale ? 0.028 : 0.032;

  const shoulderJoint = new THREE.Mesh(
    getSphereGeo(sleeveStyle === 'puff_three_quarter' ? rTop * 1.24 : rTop * 1.05, 14, 12),
    sleeveMat
  );
  root.add(shoulderJoint);

  const upper = new THREE.Mesh(getCylGeo(rTop, rMid, 0.22, 14), sleeveMat);
  upper.position.y = -0.11;
  upper.castShadow = true;
  root.add(upper);

  if (sleeveStyle === 'short_sleeve') {
    const cuff = new THREE.Mesh(getTorusGeo(rMid * 1.02, 0.007, 6, 14), accentMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.17;
    root.add(cuff);
  }

  const elbow = new THREE.Group();
  elbow.position.y = -0.22;
  root.add(elbow);

  const lowerMat = sleeveStyle === 'short_sleeve' ? skinMat : sleeveMat;
  const elbowJoint = new THREE.Mesh(getSphereGeo(rMid * 0.98, 12, 10), lowerMat);
  elbow.add(elbowJoint);

  populateForearmAndHand(elbow, sleeveStyle, rTop, rMid, rWrist, sleeveMat, lowerMat, skinMat);
  return { root, elbow };
}

/**
 * Creates a sculpted articulated leg (`{ root, knee }`) with rounded dress shoe.
 */
export function createSculptedLeg(upperMat, lowerMat, shoeMat, isFemale) {
  const root = new THREE.Group();
  const rHip = isFemale ? 0.058 : 0.062;
  const rKnee = isFemale ? 0.045 : 0.049;
  const rAnkle = isFemale ? 0.034 : 0.039;

  const hipJoint = new THREE.Mesh(getSphereGeo(rHip * 0.98, 12, 10), upperMat);
  root.add(hipJoint);

  const thigh = new THREE.Mesh(getCylGeo(rHip, rKnee, 0.35, 14), upperMat);
  thigh.position.y = -0.175;
  thigh.castShadow = true;
  root.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.35;
  root.add(knee);

  const kneeJoint = new THREE.Mesh(getSphereGeo(rKnee * 0.98, 12, 10), lowerMat);
  knee.add(kneeJoint);

  const shin = new THREE.Mesh(getCylGeo(rKnee * 0.96, rAnkle, 0.33, 14), lowerMat);
  shin.position.y = -0.165;
  knee.add(shin);

  const shoeGroup = new THREE.Group();
  shoeGroup.position.set(0, -0.34, 0.028);

  const shoeBody = new THREE.Mesh(getSphereGeo(0.046, 14, 10), shoeMat);
  shoeBody.scale.set(0.88, 0.62, 1.65);
  shoeBody.position.y = 0.008;
  shoeGroup.add(shoeBody);

  const heel = new THREE.Mesh(getCylGeo(0.030, 0.028, 0.028, 10), shoeMat);
  heel.position.set(0, -0.008, -0.040);
  shoeGroup.add(heel);

  knee.add(shoeGroup);
  return { root, knee };
}

/**
 * Adds expressive liturgical face details (eyes, brows, ears, optional glasses, nose, smile)
 * for PriestCharacter and LectorCharacter, returning the `[leftEye, rightEye]` groups.
 */
export function addLiturgicalFaceDetails(headGroup, skinMat, hairMat, { isFemale = false, withGlasses = false } = {}) {
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.2 });
  const lipMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0xd67479 : 0xc07c70, roughness: 0.44 });
  const goldGlassMat = new THREE.MeshStandardMaterial({ color: 0xf0c665, metalness: 0.85, roughness: 0.2 });

  const eyeGroups = [];
  for (const side of [-1, 1]) {
    const eg = createSingleEyeGroup(side, 0.165, 0.112, 0.0155, 0.011, eyeWhiteMat, irisMat);
    headGroup.add(eg);
    eyeGroups.push(eg);

    const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.030, 6), hairMat);
    brow.rotation.z = Math.PI / 2 - side * 0.07;
    brow.position.set(side * 0.043, 0.191, 0.113);
    headGroup.add(brow);

    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), skinMat);
    ear.scale.set(0.55, 1.05, 0.72);
    ear.position.set(side * 0.118, 0.155, -0.005);
    headGroup.add(ear);

    if (withGlasses) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.0028, 8, 16), goldGlassMat);
      rim.position.set(side * 0.043, 0.165, 0.123);
      headGroup.add(rim);
    }
  }

  if (withGlasses) {
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.024, 6), goldGlassMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.167, 0.124);
    headGroup.add(bridge);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), skinMat);
  nose.scale.set(0.82, 1.15, 1.15);
  nose.position.set(0, 0.146, 0.123);
  headGroup.add(nose);

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0036, 6, 12, Math.PI * 0.76), lipMat);
  smile.rotation.z = Math.PI + Math.PI * 0.12;
  smile.position.set(0, 0.124, 0.114);
  headGroup.add(smile);

  return eyeGroups;
}

/**
 * Creates an articulated liturgical leg (`{ root, knee }`) for Priest and Lector characters.
 */
export function createRoundedLiturgicalLeg(robeMat, shoeMat) {
  const root = new THREE.Group();
  const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), robeMat);
  root.add(hipJoint);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.34, 12), robeMat);
  thigh.position.y = -0.17;
  root.add(thigh);

  const knee = new THREE.Group();
  knee.position.y = -0.34;
  root.add(knee);

  const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), robeMat);
  knee.add(kneeJoint);

  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.039, 0.33, 12), robeMat);
  shin.position.y = -0.165;
  knee.add(shin);

  const shoeGroup = new THREE.Group();
  shoeGroup.position.set(0, -0.34, 0.03);
  const shoeBody = new THREE.Mesh(new THREE.SphereGeometry(0.047, 14, 10), shoeMat);
  shoeBody.scale.set(0.90, 0.62, 1.65);
  shoeBody.position.y = 0.008;
  shoeGroup.add(shoeBody);
  knee.add(shoeGroup);

  return { root, knee };
}
