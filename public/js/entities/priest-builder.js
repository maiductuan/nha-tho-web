/**
 * @fileoverview 3D Catholic Priest Celebrant Vestments & Chasuble Mesh Builder.
 * Constructs the priest's flared white alb, golden chasuble mantle, front/back
 * crimson orphreys and golden crosses, head/hair/glasses, articulated arms/legs,
 * held golden ciborium + glowing Eucharistic host, and ground halo.
 */
import * as THREE from 'three';
import {
  addLiturgicalFaceDetails,
  createRoundedLiturgicalLeg
} from './hair-head-builders.js';

/**
 * Creates an articulated priest arm (`{ root, elbow }`) with alb sleeve and golden cuff trim.
 */
export function createPriestArm(albMat, goldMat, skinMat) {
  const root = new THREE.Group();
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), albMat);
  root.add(shoulder);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.24, 14), albMat);
  upper.position.y = -0.11;
  root.add(upper);

  const elbow = new THREE.Group();
  elbow.position.y = -0.22;
  root.add(elbow);

  const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.053, 12, 10), albMat);
  elbow.add(elbowJoint);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.066, 0.22, 14), albMat);
  forearm.position.y = -0.10;
  elbow.add(forearm);

  const cuffTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.067, 0.028, 14), goldMat);
  cuffTrim.position.y = -0.20;
  elbow.add(cuffTrim);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), skinMat);
  hand.scale.set(0.85, 1.15, 0.72);
  hand.position.y = -0.23;
  elbow.add(hand);

  return { root, elbow };
}

/**
 * Creates the standard materials used for the priest's vestments, skin, hair, and shoes.
 */
function createPriestMaterials() {
  return {
    skinMat: new THREE.MeshStandardMaterial({ color: 0xf1c9a7, roughness: 0.52 }),
    hairMat: new THREE.MeshStandardMaterial({ color: 0x3b332f, roughness: 0.46 }),
    shoeMat: new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.40 }),
    albMat: new THREE.MeshStandardMaterial({
      color: 0xfbf8f0,
      emissive: 0x292015,
      emissiveIntensity: 0.18,
      roughness: 0.46
    }),
    chasubleMat: new THREE.MeshStandardMaterial({
      color: 0xf4dc9c,
      emissive: 0x5c3c10,
      emissiveIntensity: 0.32,
      roughness: 0.35,
      metalness: 0.18,
      side: THREE.DoubleSide
    }),
    crimsonOrphreyMat: new THREE.MeshStandardMaterial({
      color: 0x9b1824,
      emissive: 0x3b070c,
      emissiveIntensity: 0.25,
      roughness: 0.44,
      side: THREE.DoubleSide
    }),
    goldEmblemMat: new THREE.MeshStandardMaterial({
      color: 0xffe699,
      emissive: 0xffb83d,
      emissiveIntensity: 0.92,
      roughness: 0.2,
      metalness: 0.85
    })
  };
}

/**
 * Builds the priest's alb skirt, chest, Roman clerical collar, and front/back chasuble shells.
 */
function buildPriestAlbAndChasuble(priest, mats) {
  const albSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.255, 0.68, 18), mats.albMat);
  albSkirt.position.y = -0.34;
  albSkirt.castShadow = true;
  priest.hips.add(albSkirt);

  const albHem = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.258, 0.042, 18), mats.goldEmblemMat);
  albHem.position.y = -0.66;
  priest.hips.add(albHem);

  priest.torso = new THREE.Group();
  priest.torso.position.y = 0.05;
  priest.hips.add(priest.torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.44, 16), mats.albMat);
  chest.position.y = 0.22;
  chest.scale.set(1.12, 1, 0.8);
  chest.castShadow = true;
  priest.torso.add(chest);

  const blackCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.075, 0.055, 14),
    new THREE.MeshStandardMaterial({ color: 0x181515, roughness: 0.5 })
  );
  blackCollar.position.y = 0.445;
  priest.torso.add(blackCollar);

  const romanTab = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.02), mats.albMat);
  romanTab.position.set(0, 0.445, 0.068);
  priest.torso.add(romanTab);

  const shoulderMantle = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), mats.chasubleMat);
  shoulderMantle.position.y = 0.37;
  shoulderMantle.scale.set(1.26, 0.48, 0.86);
  priest.torso.add(shoulderMantle);

  buildChasublePanels(priest, mats);
}

/**
 * Builds the front curved chasuble shell, crimson central pillar, and golden cross emblem.
 *
 * @param {object} priest - PriestCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildFrontChasublePanel(priest, mats) {
  priest.frontChasuble = new THREE.Group();
  priest.frontChasuble.position.set(0, 0.05, 0.01);
  priest.torso.add(priest.frontChasuble);

  const frontShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.215, 0.62, 16, 2, true, -0.72, 1.44),
    mats.chasubleMat
  );
  frontShell.scale.set(1.06, 1, 0.68);
  priest.frontChasuble.add(frontShell);

  const frontPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.188, 0.218, 0.61, 10, 1, true, -0.20, 0.40),
    mats.crimsonOrphreyMat
  );
  frontPillar.scale.set(1.06, 1, 0.69);
  priest.frontChasuble.add(frontPillar);

  const fCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.26, 0.018), mats.goldEmblemMat);
  fCrossV.position.set(0, 0.07, 0.142);
  priest.frontChasuble.add(fCrossV);

  const fCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.018), mats.goldEmblemMat);
  fCrossH.position.set(0, 0.12, 0.142);
  priest.frontChasuble.add(fCrossH);
}

/**
 * Builds the back curved chasuble shell, crimson orphrey, golden cross, and hanging stole ribbons.
 *
 * @param {object} priest - PriestCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildBackChasublePanelAndStole(priest, mats) {
  priest.backChasuble = new THREE.Group();
  priest.backChasuble.position.set(0, 0.05, -0.01);
  priest.torso.add(priest.backChasuble);

  const backShell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.225, 0.64, 16, 2, true, Math.PI - 0.74, 1.48),
    mats.chasubleMat
  );
  backShell.scale.set(1.06, 1, 0.68);
  priest.backChasuble.add(backShell);

  const backPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.193, 0.228, 0.63, 10, 1, true, Math.PI - 0.21, 0.42),
    mats.crimsonOrphreyMat
  );
  backPillar.scale.set(1.06, 1, 0.69);
  priest.backChasuble.add(backPillar);

  const bCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.30, 0.018), mats.goldEmblemMat);
  bCrossV.position.set(0, 0.07, -0.146);
  priest.backChasuble.add(bCrossV);

  const bCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.036, 0.018), mats.goldEmblemMat);
  bCrossH.position.set(0, 0.13, -0.146);
  priest.backChasuble.add(bCrossH);

  for (const sx of [-0.095, 0.095]) {
    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.68, 0.016), mats.goldEmblemMat);
    stole.position.set(sx, -0.06, 0.126);
    priest.torso.add(stole);
  }
}

/**
 * Builds the front and back curved chasuble shells, crimson orphreys, golden crosses, and stole.
 *
 * @param {object} priest - PriestCharacter instance
 * @param {object} mats - Material dictionary
 */
function buildChasublePanels(priest, mats) {
  buildFrontChasublePanel(priest, mats);
  buildBackChasublePanelAndStole(priest, mats);
}

/**
 * Builds the priest's head, dignified swept hair, glasses, arms, and legs.
 */
function buildPriestHeadAndLimbs(priest, mats) {
  priest.headGroup = new THREE.Group();
  priest.headGroup.position.y = 0.48;
  priest.torso.add(priest.headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.058, 0.085, 14), mats.skinMat);
  neck.position.y = 0.03;
  priest.headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 18), mats.skinMat);
  head.position.y = 0.155;
  head.scale.set(0.95, 1.05, 0.96);
  head.castShadow = true;
  priest.headGroup.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.134, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.hairMat
  );
  hairCap.position.set(0, 0.168, -0.012);
  hairCap.rotation.x = -0.24;
  priest.headGroup.add(hairCap);

  const hairWave = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), mats.hairMat);
  hairWave.scale.set(1.32, 0.50, 0.85);
  hairWave.position.set(0.018, 0.258, 0.044);
  priest.headGroup.add(hairWave);

  priest.eyeMeshes = addLiturgicalFaceDetails(priest.headGroup, mats.skinMat, mats.hairMat, {
    isFemale: false,
    withGlasses: true
  });

  priest.leftArm = createPriestArm(mats.albMat, mats.goldEmblemMat, mats.skinMat);
  priest.leftArm.root.position.set(0.215, 0.39, 0);
  priest.torso.add(priest.leftArm.root);

  priest.rightArm = createPriestArm(mats.albMat, mats.goldEmblemMat, mats.skinMat);
  priest.rightArm.root.position.set(-0.215, 0.39, 0);
  priest.torso.add(priest.rightArm.root);

  priest.leftLeg = createRoundedLiturgicalLeg(mats.albMat, mats.shoeMat);
  priest.leftLeg.root.position.set(0.075, -0.03, 0);
  priest.hips.add(priest.leftLeg.root);

  priest.rightLeg = createRoundedLiturgicalLeg(mats.albMat, mats.shoeMat);
  priest.rightLeg.root.position.set(-0.075, -0.03, 0);
  priest.hips.add(priest.rightLeg.root);
}

/**
 * Builds the held golden ciborium, glowing Eucharistic host, and ground halo on `priest`.
 */
function buildPriestCommunionAndHalo(priest, goldEmblemMat) {
  priest.heldCommunionGroup = new THREE.Group();
  priest.heldCommunionGroup.position.set(0, 0.32, 0.28);
  priest.heldCommunionGroup.visible = false;

  const ciborium = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.045, 0.11, 14), goldEmblemMat);
  priest.heldCommunionGroup.add(ciborium);

  const heldHost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, 0.018, 18),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe9a6, emissiveIntensity: 1.7 })
  );
  heldHost.rotation.x = Math.PI / 2;
  heldHost.position.y = 0.16;
  priest.heldCommunionGroup.add(heldHost);

  if (priest.glowTex) {
    const hostGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: priest.glowTex,
        color: 0xffe494,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    hostGlow.scale.set(0.75, 0.75, 1);
    hostGlow.position.y = 0.16;
    priest.heldCommunionGroup.add(hostGlow);

    priest.groundHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 1.65),
      new THREE.MeshBasicMaterial({
        map: priest.glowTex,
        color: 0xffe194,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    priest.groundHalo.rotation.x = -Math.PI / 2;
    priest.groundHalo.position.y = 0.03;
    priest.group.add(priest.groundHalo);
  }
  priest.torso.add(priest.heldCommunionGroup);
}

/**
 * Constructs the full 3D Priest vestments and skeletal mesh hierarchy on `priest`.
 */
export function buildPriestVestmentsMesh(priest) {
  const mats = createPriestMaterials();
  priest.chasubleMat = mats.chasubleMat;
  buildPriestAlbAndChasuble(priest, mats);
  buildPriestHeadAndLimbs(priest, mats);
  buildPriestCommunionAndHalo(priest, mats.goldEmblemMat);
}
