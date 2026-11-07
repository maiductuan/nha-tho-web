/**
 * @fileoverview Parishioner Body Mesh Builder & Appearance Updater.
 * Constructs the 3D parishioner avatar (pelvis, sculpted Lathe torso, garments,
 * expressive head/hair/accessories, articulated limbs, lit candle, ground glow,
 * and local player ring) and handles live appearance updates.
 */
import * as THREE from 'three';
import {
  HAIR_COLORS,
  SKIN_TONES_FEMALE,
  SKIN_TONES_MALE
} from '../config/entities-config.js';
import {
  getBodyTypeConfig,
  getSphereGeo,
  getCylGeo,
  getPlaneGeo,
  getRingGeo,
  getSharedStdMat,
  getSharedFlameSpriteMat,
  disposeCharacterSubtree,
  getSculptedTorsoGeometry
} from './shared-assets.js';
import { buildGarmentDetails, buildCharacterAccessories } from './garment-builders.js';
import {
  buildExpressiveFace,
  buildHairGeometry,
  createSculptedArm,
  createSculptedLeg
} from './hair-head-builders.js';
import { buildHeldRosaryProp } from './rosary-prop-builder.js';

const SKIRT_PELVIS_STYLES = new Set([
  'midi_dress',
  'blouse_skirt',
  'tntt_female',
  'blazer_skirt',
  'choir_robe'
]);

const BARE_LOWER_LEG_STYLES = new Set([
  'midi_dress',
  'blouse_skirt',
  'tntt_female',
  'blazer_skirt'
]);

const ACCENT_TORSO_STYLES = new Set(['suit_tie', 'vest_shirt', 'blazer_skirt']);

/**
 * Disposes any existing child meshes on `char.hips`, `char.groundGlow`, and `char.selfRing`.
 */
function clearPreviousParishionerMeshes(char) {
  while (char.hips.children.length > 0) {
    const child = char.hips.children[0];
    disposeCharacterSubtree(child);
    char.hips.remove(child);
  }
  if (char.groundGlow) {
    disposeCharacterSubtree(char.groundGlow);
    char.group.remove(char.groundGlow);
    char.groundGlow = null;
  }
  if (char.selfRing) {
    disposeCharacterSubtree(char.selfRing);
    char.group.remove(char.selfRing);
    char.selfRing = null;
  }
  if (char.blessingAuraRing) {
    disposeCharacterSubtree(char.blessingAuraRing);
    char.group.remove(char.blessingAuraRing);
    char.blessingAuraRing = null;
  }
}

/**
 * Resolves and caches shared materials for the parishioner's skin, hair, outfit, and shoes.
 */
function createParishionerMaterials(outfit, isFemale, bodyCfg, seed) {
  const hairColor = bodyCfg.silverHair ? 0xcfd3da : HAIR_COLORS[seed % HAIR_COLORS.length];
  const skinToneList = isFemale ? SKIN_TONES_FEMALE : SKIN_TONES_MALE;
  const skinColor = skinToneList[seed % skinToneList.length];

  return {
    skinMat: getSharedStdMat({ color: skinColor, roughness: 0.52 }),
    topMat: getSharedStdMat({ color: outfit.top, roughness: 0.54 }),
    skirtMat: getSharedStdMat({
      color: outfit.skirt ?? outfit.top,
      roughness: 0.54,
      side: THREE.DoubleSide
    }),
    pantsMat: getSharedStdMat({ color: outfit.pants, roughness: 0.62 }),
    accentMat: getSharedStdMat({
      color: outfit.accent || 0xe2b24a,
      roughness: 0.36,
      metalness: 0.32
    }),
    goldMat: getSharedStdMat({
      color: 0xf2c65e,
      emissive: 0x6b4308,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.85
    }),
    hairMat: getSharedStdMat({ color: hairColor, roughness: 0.46 }),
    shoeMat: getSharedStdMat({ color: outfit.shoe || 0x241812, roughness: 0.40 })
  };
}

/**
 * Resolves sleeve style string from `outfit.style`.
 */
function resolveSleeveStyle(style) {
  if (style === 'midi_dress' || style === 'blouse_skirt') return 'puff_three_quarter';
  if (style === 'tntt_female' || style === 'tntt_male' || style === 'polo_casual') return 'short_sleeve';
  if (style === 'choir_robe' || style === 'altar_server') return 'bell_robe';
  return 'long_sleeve';
}

/**
 * Builds the head group, neck, expressive face, hairstyle, and accessories.
 */
function buildParishionerHead(char, outfit, isFemale, bodyCfg, seed, mats) {
  char.headGroup = new THREE.Group();
  char.headGroup.position.y = 0.455;
  const invW = 1 / bodyCfg.widthScale;
  const invY = 1 / bodyCfg.scaleY;
  const invD = 1 / bodyCfg.depthScale;
  const hs = bodyCfg.headScale;
  char.headGroup.scale.set(hs * ((1 + invW) * 0.5), hs * ((1 + invY) * 0.5), hs * ((1 + invD) * 0.5));
  char.torso.add(char.headGroup);

  const neck = new THREE.Mesh(getCylGeo(0.046, 0.055, 0.10, 14), mats.skinMat);
  neck.position.y = 0.035;
  char.headGroup.add(neck);

  const head = new THREE.Mesh(getSphereGeo(0.126, 20, 18), mats.skinMat);
  head.position.y = 0.16;
  head.scale.set(0.95, 1.05, 0.96);
  head.castShadow = true;
  char.headGroup.add(head);

  buildExpressiveFace(char, isFemale, mats.skinMat, mats.hairMat);
  const resolvedHairIdx = char.resolveHairStyleIndex(seed);
  buildHairGeometry(char, isFemale, resolvedHairIdx, outfit, mats.hairMat, mats.accentMat, mats.goldMat);
  buildCharacterAccessories(char, isFemale, outfit, mats.goldMat, mats.accentMat);
}

/**
 * Builds the articulated arms and legs on `char.torso` and `char.hips`.
 */
function buildParishionerLimbs(char, outfit, isFemale, mats) {
  const shoulderX = isFemale ? 0.174 : 0.194;
  const sleeveStyle = resolveSleeveStyle(outfit.style);
  const armSleeveMat =
    outfit.style === 'vest_shirt'
      ? getSharedStdMat({ color: outfit.accent || 0xf6f0e4, roughness: 0.5 })
      : mats.topMat;

  char.leftArm = createSculptedArm(armSleeveMat, mats.skinMat, mats.accentMat, sleeveStyle, isFemale);
  char.leftArm.root.position.set(shoulderX, 0.385, 0);
  char.torso.add(char.leftArm.root);

  char.rightArm = createSculptedArm(armSleeveMat, mats.skinMat, mats.accentMat, sleeveStyle, isFemale);
  char.rightArm.root.position.set(-shoulderX, 0.385, 0);
  char.torso.add(char.rightArm.root);

  const showLowerSkin = BARE_LOWER_LEG_STYLES.has(outfit.style);
  const upperLegMat = showLowerSkin ? mats.skirtMat : mats.pantsMat;
  const lowerLegMat = showLowerSkin ? mats.skinMat : mats.pantsMat;

  char.leftLeg = createSculptedLeg(upperLegMat, lowerLegMat, mats.shoeMat, isFemale);
  char.leftLeg.root.position.set(0.074, -0.025, 0);
  char.hips.add(char.leftLeg.root);

  char.rightLeg = createSculptedLeg(upperLegMat, lowerLegMat, mats.shoeMat, isFemale);
  char.rightLeg.root.position.set(-0.074, -0.025, 0);
  char.hips.add(char.rightLeg.root);
}

/**
 * Builds the held prayer candle on `char.torso`.
 */
function buildHeldPrayerCandle(char, goldMat) {
  char.handCandleGroup = new THREE.Group();
  char.handCandleGroup.position.set(0, 0.26, 0.24);
  char.handCandleGroup.visible = false;

  const miniCup = new THREE.Mesh(getCylGeo(0.032, 0.02, 0.035, 10), goldMat);
  miniCup.position.y = -0.03;
  char.handCandleGroup.add(miniCup);

  const miniWax = new THREE.Mesh(
    getCylGeo(0.017, 0.017, 0.115, 10),
    getSharedStdMat({ color: 0xfff8e7, emissive: 0xffb84d, emissiveIntensity: 0.78 })
  );
  char.handCandleGroup.add(miniWax);

  if (char.glowTex) {
    const miniFlame = new THREE.Sprite(getSharedFlameSpriteMat(char.glowTex));
    miniFlame.scale.set(0.22, 0.32, 1);
    miniFlame.position.y = 0.10;
    char.handCandleGroup.add(miniFlame);
  }
  char.torso.add(char.handCandleGroup);
}

/**
 * Builds the ground glow plane, local player ring, and shadow mesh list on `char`.
 */
function buildGroundGlowAndShadowList(char) {
  if (char.glowTex) {
    char.groundGlow = new THREE.Mesh(
      getPlaneGeo(1.10, 1.10),
      new THREE.MeshBasicMaterial({
        map: char.glowTex,
        color: 0xffe094,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    char.groundGlow.rotation.x = -Math.PI / 2;
    char.groundGlow.position.y = 0.025;
    char.groundGlow.visible = false;
    char.group.add(char.groundGlow);
  }

  if (char.isLocal) {
    const ringGeo = getRingGeo(0.34, 0.41, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd875,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    char.selfRing = new THREE.Mesh(ringGeo, ringMat);
    char.selfRing.rotation.x = -Math.PI / 2;
    char.selfRing.position.y = 0.028;
    char.group.add(char.selfRing);
  }

  const blessRingGeo = getRingGeo(0.45, 0.54, 36);
  const blessRingMat = new THREE.MeshBasicMaterial({
    color: 0x7ceeff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  char.blessingAuraRing = new THREE.Mesh(blessRingGeo, blessRingMat);
  char.blessingAuraRing.rotation.x = -Math.PI / 2;
  char.blessingAuraRing.position.y = 0.036;
  char.blessingAuraRing.visible = false;
  char.group.add(char.blessingAuraRing);

  char.shadowMeshes = [];
  char.hips.traverse((child) => {
    if (child.isMesh && child.castShadow) {
      char.shadowMeshes.push(child);
    }
  });
  char.shadowsEnabled = true;
}

/**
 * Builds the complete 3D parishioner body mesh hierarchy on `char`.
 */
export function buildParishionerBodyMesh(char, seed) {
  clearPreviousParishionerMeshes(char);

  const outfit = char.getOutfitPalette();
  const isFemale = char.gender === 'female';
  const bodyCfg = getBodyTypeConfig(char.bodyType);
  char.activeBodyConfig = bodyCfg;
  char.bodyScaleGroup.scale.set(bodyCfg.widthScale, bodyCfg.scaleY, bodyCfg.depthScale);

  const mats = createParishionerMaterials(outfit, isFemale, bodyCfg, seed);

  char.standingHipY = 0.74;
  char.seatedHipY = 0.495 / bodyCfg.scaleY;
  char.kneelHipY = 0.415 / bodyCfg.scaleY;
  char.hips.position.y = char.standingHipY;

  const pelvisColorMat = SKIRT_PELVIS_STYLES.has(outfit.style) ? mats.skirtMat : mats.pantsMat;
  const pelvis = new THREE.Mesh(getSphereGeo(isFemale ? 0.136 : 0.140, 16, 12), pelvisColorMat);
  pelvis.scale.set(1.02, 0.78, 0.78);
  pelvis.position.y = 0.01;
  char.hips.add(pelvis);

  char.torso = new THREE.Group();
  char.torso.position.y = 0.045;
  char.hips.add(char.torso);

  const torsoBaseMat = ACCENT_TORSO_STYLES.has(outfit.style)
    ? getSharedStdMat({ color: outfit.accent || 0xf7f2e8, roughness: 0.5 })
    : mats.topMat;

  const torsoMesh = new THREE.Mesh(getSculptedTorsoGeometry(isFemale), torsoBaseMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  char.torso.add(torsoMesh);

  char.frontTunic = null;
  char.backTunic = null;
  char.flairSkirtMesh = null;

  buildGarmentDetails(char, outfit, isFemale, mats);
  buildParishionerHead(char, outfit, isFemale, bodyCfg, seed, mats);
  buildParishionerLimbs(char, outfit, isFemale, mats);
  buildHeldPrayerCandle(char, mats.goldMat);
  buildHeldRosaryProp(char);
  buildGroundGlowAndShadowList(char);
}

/**
 * Normalizes a numeric appearance field, falling back to `fallback` when non-finite.
 */
function normIntField(val, fallback) {
  const num = Number(val);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Updates a parishioner's appearance and rebuilds the 3D mesh if any visual field changed.
 */
export function updateParishionerAppearance(char, opts = {}) {
  if (opts.nickname) char.nickname = opts.nickname;

  const next = {
    gender: opts.gender === 'female' ? 'female' : 'male',
    outfitId: normIntField(opts.outfitId, 0),
    bodyType: opts.bodyType || char.bodyType || 'balanced',
    hairId: normIntField(opts.hairId, char.hairId),
    accessoryId: normIntField(opts.accessoryId, char.accessoryId)
  };

  const changed = ['gender', 'outfitId', 'bodyType', 'hairId', 'accessoryId'].some(
    (k) => next[k] !== char[k]
  );

  if (changed) {
    Object.assign(char, next);
    const wasHolding = Boolean(char.handCandleGroup && char.handCandleGroup.visible);
    const wasHoldingRosary = Boolean(char.handRosaryGroup && char.handRosaryGroup.visible);
    char.buildBodyMesh(char.seed);
    if (char.handCandleGroup) char.handCandleGroup.visible = wasHolding;
    if (char.handRosaryGroup) char.handRosaryGroup.visible = wasHoldingRosary;
    char.applyPoseImmediate(char.poseState, 0);
  }
}
