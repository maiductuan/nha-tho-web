/**
 * Expansive Exterior Courtyard Plaza, Perimeter Fence & South Gate,
 * 10 Granite Courtyard Benches, and Hang Đá Bêlem Nativity Grotto.
 *
 * @module public/js/cathedral/courtyard-exterior
 */

import * as THREE from 'three';
import { COURTYARD_GROTTO_CONFIG } from '../config/cathedral-config.js';
import {
  addMesh, addBox, addCylinder, addSphere, addCone, addTorus, addPlane, addGlowSprite, batchStaticGroup
} from './materials-registry.js';
import { buildSkyDomeAndCelestialBodies, buildFairyStringLights } from './lighting-rig.js';
import { buildCourtyardStoneBenches } from './furniture-pews.js';
import { buildParishCommunityHall } from './community-hall.js';
import { buildSacredWordBlessingTrees, updateWordTreeCounterSign } from './sacred-word-tree.js';

export { buildSkyDomeAndCelestialBodies, buildCourtyardStoneBenches, updateWordTreeCounterSign };

const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const HALF_FACTOR = 0.5;
const MOD_3 = 3;
const MOD_5 = 5;
const MOD_7 = 7;
const ANISOTROPY_LEVEL = 4;
const DEFAULT_CUTOUT_BOOST = 0.42;
const DEFAULT_CUTOUT_ALPHA = 0.28;
const BACK_INDEX_OFFSET = 5;

/**
 * Builds the outer park lawn, marble courtyard plaza, processional red carpets, and compass medallions.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 */
function buildCourtyardLawnAndCarpets(ctx, courtyardGroup) {
  const lc = COURTYARD_GROTTO_CONFIG.lawn;
  const lawnMat = new THREE.MeshStandardMaterial({
    color: lc.color, emissive: lc.emissive, emissiveIntensity: lc.emissiveInt, roughness: lc.roughness
  });
  addPlane(ctx.root, lc.size, lawnMat, lc.pos, [-HALF_PI, 0, 0], null, { receiveShadow: true });

  const plazaMarbleTex = ctx.textures.marble.clone();
  plazaMarbleTex.wrapS = THREE.RepeatWrapping;
  plazaMarbleTex.wrapT = THREE.RepeatWrapping;
  plazaMarbleTex.repeat.set(...lc.plazaRepeat);
  plazaMarbleTex.needsUpdate = true;
  const plazaMat = new THREE.MeshStandardMaterial({
    map: plazaMarbleTex, color: lc.plazaColor, roughness: lc.plazaRoughness, metalness: lc.plazaMetalness
  });
  addPlane(ctx.root, lc.plazaSize, plazaMat, lc.plazaPos, [-HALF_PI, 0, 0], null, { receiveShadow: true });

  const extCarpetMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.redCarpet, roughness: lc.carpetRoughness, metalness: lc.carpetMetalness
  });
  addPlane(ctx.root, lc.extCarpetSize, extCarpetMat, lc.extCarpetPos, [-HALF_PI, 0, 0], null, { receiveShadow: true });
  for (const side of lc.extTrimSides) {
    addBox(courtyardGroup, lc.extTrimGeo, ctx.mats.gold, [side, lc.extTrimY, lc.extTrimZ]);
  }

  addPlane(ctx.root, lc.branchSize, extCarpetMat, lc.grottoBranchPos, [-HALF_PI, 0, 0], null, { receiveShadow: true });
  addPlane(ctx.root, lc.branchSize, extCarpetMat, lc.hallBranchPos, [-HALF_PI, 0, 0], null, { receiveShadow: true });
  for (const zSide of lc.branchTrimSides) {
    addBox(courtyardGroup, lc.branchTrimGeo, ctx.mats.gold, [lc.branchTrimX, lc.branchTrimY, lc.branchZ + zSide]);
    addBox(courtyardGroup, lc.branchTrimGeo, ctx.mats.gold, [-lc.branchTrimX, lc.branchTrimY, lc.branchZ + zSide]);
  }

  const medallionMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.crossingMedallion, transparent: true, roughness: lc.medallionRoughness, metalness: lc.medallionMetalness
  });
  addPlane(ctx.root, lc.medallion1Size, medallionMat, lc.medallion1Pos, [-HALF_PI, 0, 0]);
  addPlane(ctx.root, lc.medallion2Size, medallionMat, lc.medallion2Pos, [-HALF_PI, 0, 0]);
}

/**
 * Builds the courtyard perimeter stone & gold fence, posts, and south entrance gate arch.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 */
function buildCourtyardFenceAndSouthGate(ctx, courtyardGroup) {
  const fc = COURTYARD_GROTTO_CONFIG.fence;
  for (const side of [-1, 1]) {
    addBox(courtyardGroup, fc.railGeo, ctx.mats.gold, [side * fc.sideX, fc.railY, fc.sideZ]);
    addBox(courtyardGroup, fc.lowWallGeo, ctx.mats.stoneWarm, [side * fc.sideX, fc.lowWallY, fc.sideZ]);
    for (let fz = fc.postStartZ; fz <= fc.postEndZ; fz += fc.postStepZ) {
      addBox(courtyardGroup, fc.postGeo, ctx.mats.stoneLight, [side * fc.sideX, fc.postY, fz]);
      addSphere(courtyardGroup, fc.capGeo, ctx.mats.gold, [side * fc.sideX, fc.capY, fz]);
    }

    const backWingX = side * (fc.backGateHalfW + fc.backWingW * HALF_FACTOR);
    addBox(courtyardGroup, fc.backWallGeo, ctx.mats.stoneWarm, [backWingX, fc.lowWallY, fc.backZ]);
    addBox(courtyardGroup, fc.backRailGeo, ctx.mats.gold, [backWingX, fc.railY, fc.backZ]);
    for (let bx = fc.backPostStartX; bx <= fc.backPostEndX; bx += fc.backPostStepX) {
      addBox(courtyardGroup, fc.postGeo, ctx.mats.stoneLight, [side * bx, fc.postY, fc.backZ]);
      addSphere(courtyardGroup, fc.capGeo, ctx.mats.gold, [side * bx, fc.capY, fc.backZ]);
    }

    const gpx = side * fc.gatePillarX;
    addBox(courtyardGroup, fc.gatePillarGeo, ctx.mats.wallRich, [gpx, fc.gatePillarY, fc.backZ], null, null, {
      castShadow: true, receiveShadow: true
    });
    for (const qx of fc.quoinOffs) {
      for (const qz of fc.quoinOffs) {
        addBox(courtyardGroup, fc.quoinGeo, ctx.mats.stoneLight, [gpx + qx, fc.quoinY, fc.backZ + qz]);
      }
    }
    for (const bandY of fc.bandYs) {
      addBox(courtyardGroup, fc.stoneBandGeo, ctx.mats.stoneLight, [gpx, bandY, fc.backZ]);
      addBox(courtyardGroup, fc.goldBandGeo, ctx.mats.gold, [gpx, bandY + fc.goldBandAddY, fc.backZ]);
    }
    addBox(courtyardGroup, fc.plinthGeo, ctx.mats.stoneLight, [gpx, fc.plinthY, fc.backZ]);
    addBox(courtyardGroup, fc.baseGoldGeo, ctx.mats.gold, [gpx, fc.baseGoldY, fc.backZ]);
    addBox(courtyardGroup, fc.gateCapGeo, ctx.mats.gold, [gpx, fc.gateCapY, fc.backZ]);
    addCone(courtyardGroup, fc.gateSpireGeo, ctx.mats.gold, [gpx, fc.gateSpireY, fc.backZ], [0, QUARTER_PI, 0]);
  }

  addBox(courtyardGroup, fc.archBeamGeo, ctx.mats.gold, [0, fc.archBeamY, fc.backZ]);
  addBox(courtyardGroup, fc.archFriezeGeo, ctx.mats.stoneLight, [0, fc.archFriezeY, fc.backZ]);
  addBox(courtyardGroup, fc.crossVGeo, ctx.mats.brightGold, [0, fc.crossVY, fc.backZ]);
  addBox(courtyardGroup, fc.crossHGeo, ctx.mats.brightGold, [0, fc.crossHY, fc.backZ]);
}

/**
 * Builds the 12 warm vintage courtyard streetlamps along the avenue and cross-walks.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 */
function buildCourtyardStreetlamps(ctx, courtyardGroup) {
  const fc = COURTYARD_GROTTO_CONFIG.fence;
  const lc = COURTYARD_GROTTO_CONFIG.lamps;
  const ironMat = new THREE.MeshStandardMaterial({
    color: fc.ironColor, roughness: fc.ironRoughness, metalness: fc.ironMetalness
  });
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: lc.glassColor, emissive: lc.glassEmissive, emissiveIntensity: lc.glassEmissiveInt, roughness: lc.glassRoughness
  });
  for (const lp of lc.positions) {
    addCylinder(courtyardGroup, lc.poleGeo, ironMat, [lp.x, lc.poleY, lp.z]);
    addCylinder(courtyardGroup, lc.baseGeo, ctx.mats.gold, [lp.x, lc.baseY, lp.z]);
    addCylinder(courtyardGroup, lc.lanternGeo, lampGlassMat, [lp.x, lc.lanternY, lp.z]);
    addCone(courtyardGroup, lc.capGeo, ctx.mats.gold, [lp.x, lc.capY, lp.z]);
    ctx.courtyardLanternHalos.push(
      addGlowSprite(ctx.root, ctx.textures.softGlow, lc.haloColor, lc.haloOpacity, lc.haloScale, [lp.x, lc.haloY, lp.z])
    );
  }
}

/**
 * Builds the Hang Đá Bêlem cave arch boulders and snow-frosted crags.
 *
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 * @param {object} gc - Grotto configuration
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 * @param {object} mats - Grotto rock material palette
 */
function buildGrottoCaveBoulders(courtyardGroup, gc, toWorldGrotto, mats) {
  const boulderGeo = new THREE.DodecahedronGeometry(gc.boulderR, gc.boulderDetail);
  boulderGeo.userData.shared = true;
  const addRock = (lx, ly, lz, sc, rot, mat) => {
    const wp = toWorldGrotto(lx, ly, lz);
    addMesh(courtyardGroup, boulderGeo, mat, [wp.x, wp.y, wp.z], [rot[0], rot[1] + gc.rotY, rot[2]], [sc[2], sc[1], sc[0]], {
      castShadow: true, receiveShadow: true
    });
  };

  for (let i = 0; i <= gc.archSteps; i++) {
    const u = (i / gc.archSteps) * 2 - 1;
    const archLX = u * gc.archSpanX;
    const archLY = Math.max(gc.archMinY, (1 - u * u * gc.archCurveFactor) * gc.archMaxY);
    const archLZ = gc.archBaseZ - Math.abs(u) * gc.archZDrop;
    const s = gc.archBaseS + ((i * MOD_7) % MOD_5) * gc.archStepS;
    addRock(archLX, archLY, archLZ, gc.archScale1.map((v) => s * v), gc.archRot1.map((v) => i * v), i % MOD_3 === 0 ? mats.warm : mats.dark);
    addRock(archLX * gc.archInX, archLY * gc.archInY, archLZ - gc.archInZOff, gc.archScale2.map((v) => s * v), gc.archRot2.map((v) => i * v), i % 2 === 0 ? mats.dark : mats.warm);
    if (archLY > gc.snowMinY && i % 2 === 0) {
      addRock(archLX * gc.snowInX, archLY + gc.snowAddY, archLZ + gc.snowAddZ, gc.snowScale.map((v) => s * v), [i * gc.snowRot[0], i * gc.snowRot[1], gc.snowRot[2]], mats.snow);
    }
  }

  for (let row = 0; row < gc.backRows; row++) {
    const ry = gc.backBaseY + row * gc.backStepY;
    const maxSpan = gc.backBaseSpan - row * gc.backSpanDrop;
    for (let bx = -maxSpan; bx <= maxSpan; bx += gc.backStepX) {
      const idx = Math.round((bx + BACK_INDEX_OFFSET) * MOD_3 + row * MOD_7);
      addRock(bx, ry, gc.backBaseZ + row * gc.backStepZ, gc.backScale, gc.backRot.map((v) => idx * v), idx % 2 === 0 ? mats.dark : mats.warm);
    }
  }
}

/**
 * Builds the Hang Đá Bêlem platform, cave boulders, stalactites, and wooden stable rafters.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
function buildGrottoCaveAndStable(ctx, courtyardGroup, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  const makeMat = (cfg, flat = true) => new THREE.MeshStandardMaterial({
    color: cfg.color, emissive: cfg.emissive, emissiveIntensity: cfg.emissiveInt,
    roughness: cfg.roughness, metalness: cfg.metalness || 0, flatShading: flat
  });
  const mats = { dark: makeMat(gc.rockDark), warm: makeMat(gc.rockWarm), snow: makeMat(gc.snowFrost), straw: makeMat(gc.straw, false) };

  addBox(courtyardGroup, gc.baseGeo, mats.dark, [gc.cx, gc.baseY, gc.cz]);
  const strawPos = toWorldGrotto(...gc.strawLocalPos);
  addCylinder(courtyardGroup, gc.strawGeo, mats.straw, [strawPos.x, strawPos.y, strawPos.z], null, gc.strawScale);

  buildGrottoCaveBoulders(courtyardGroup, gc, toWorldGrotto, mats);

  const stalGeo = new THREE.ConeGeometry(...gc.stalGeo);
  stalGeo.userData.shared = true;
  for (let i = -gc.stalMaxIdx; i <= gc.stalMaxIdx; i++) {
    const u = i / gc.stalDiv;
    const sy = (1 - u * u * gc.stalCurve) * gc.stalMaxY - gc.stalSubY;
    if (sy < gc.stalMinY) continue;
    const wp = toWorldGrotto(u * gc.stalSpanX, sy, gc.stalBaseZ - Math.abs(u) * gc.stalZDrop);
    addMesh(courtyardGroup, stalGeo, i % 2 === 0 ? mats.snow : mats.warm, [wp.x, wp.y, wp.z], [Math.PI, 0, 0]);
  }

  for (const side of [-1, 1]) {
    const pPos = toWorldGrotto(side * gc.postLocalPos[0], gc.postLocalPos[1], gc.postLocalPos[2]);
    addCylinder(courtyardGroup, gc.postGeo, ctx.mats.darkWalnut, [pPos.x, pPos.y, pPos.z]);
    const rPos = toWorldGrotto(side * gc.rafterLocalPos[0], gc.rafterLocalPos[1], gc.rafterLocalPos[2]);
    addBox(courtyardGroup, gc.rafterGeo, ctx.mats.wood, [rPos.x, rPos.y, rPos.z], [side * gc.rafterRotX, 0, 0]);
  }
  const cbPos = toWorldGrotto(...gc.crossBeamLocalPos);
  addBox(courtyardGroup, gc.crossBeamGeo, ctx.mats.darkWalnut, [cbPos.x, cbPos.y, cbPos.z]);
}

/**
 * Builds the 2.5D Nativity statue cutouts and Gloria banner inside Hang Đá Bêlem.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 * @returns {THREE.MeshStandardMaterial} Christmas tree cutout material
 */
function buildNativityCutouts(ctx, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  const cc = gc.cutouts;
  const texLoader = new THREE.TextureLoader();
  const loadCutout = (url, emissiveBoost = DEFAULT_CUTOUT_BOOST, alphaTest = DEFAULT_CUTOUT_ALPHA) => {
    const tex = texLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = ANISOTROPY_LEVEL;
    return new THREE.MeshStandardMaterial({
      map: tex, emissive: cc.emissive, emissiveMap: tex, emissiveIntensity: emissiveBoost,
      transparent: true, alphaTest, side: THREE.DoubleSide, roughness: cc.roughness, metalness: cc.metalness
    });
  };

  const grottoSceneGroup = new THREE.Group();
  grottoSceneGroup.position.set(gc.cx, 0, gc.cz);
  grottoSceneGroup.rotation.y = gc.rotY;
  ctx.root.add(grottoSceneGroup);

  addPlane(grottoSceneGroup, cc.holyFamilySize, loadCutout(cc.holyFamilyUrl, cc.holyFamilyBoost), cc.holyFamilyPos);
  const babyHaloWorld = toWorldGrotto(...cc.babyHaloLocalPos);
  ctx.babyJesusHalo = addGlowSprite(ctx.root, ctx.textures.softGlow, cc.babyHaloColor, cc.babyHaloOpacity, cc.babyHaloScale, [
    babyHaloWorld.x, babyHaloWorld.y, babyHaloWorld.z
  ]);

  addPlane(grottoSceneGroup, cc.threeKingsSize, loadCutout(cc.threeKingsUrl, cc.threeKingsBoost), cc.threeKingsPos, [0, cc.threeKingsRotY, 0]);
  addPlane(grottoSceneGroup, cc.shepherdsSize, loadCutout(cc.shepherdsUrl, cc.shepherdsBoost), cc.shepherdsPos, [0, cc.shepherdsRotY, 0]);

  const sheepMat = loadCutout(cc.sheepUrl, cc.sheepBoost);
  addPlane(grottoSceneGroup, cc.sheepLeftSize, sheepMat, cc.sheepLeftPos, [0, cc.sheepLeftRotY, 0]);
  addPlane(grottoSceneGroup, cc.sheepRightSize, sheepMat, cc.sheepRightPos, [0, cc.sheepRightRotY, 0], [-1, 1, 1]);
  addPlane(grottoSceneGroup, cc.sheepLawnSize, sheepMat, cc.sheepLawnPos, [0, cc.sheepLawnRotY, 0]);

  const makeBannerMat = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
  addPlane(grottoSceneGroup, cc.gloriaSize, makeBannerMat(ctx.textures.gloriaBanner), cc.gloriaPos);
  addPlane(grottoSceneGroup, cc.plaqueSize, makeBannerMat(ctx.textures.grottoPlaque), cc.plaquePos);

  return loadCutout(cc.treeUrl, cc.treeBoost, cc.treeAlpha);
}

/**
 * Builds the 8-pointed Star of Bethlehem, comet tail, light beam, and grotto point lights.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
function buildBethlehemStarAndLights(ctx, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  const sc = gc.star;
  ctx.bethlehemStarGroup = new THREE.Group();
  const starWorld = toWorldGrotto(...sc.localPos);
  ctx.bethlehemStarGroup.position.set(starWorld.x, starWorld.y, starWorld.z);
  ctx.bethlehemStarGroup.rotation.y = gc.rotY;

  for (let i = 0; i < sc.rayCount; i++) {
    const isMajor = i % 2 === 0;
    const rayLen = isMajor ? sc.majorLen : sc.minorLen;
    const angle = i * QUARTER_PI;
    addCone(ctx.bethlehemStarGroup, [isMajor ? sc.majorR : sc.minorR, rayLen, sc.raySeg], ctx.mats.brightGold, [
      Math.cos(angle) * rayLen * sc.rayPosScale, Math.sin(angle) * rayLen * sc.rayPosScale, 0
    ], [0, 0, angle - HALF_PI]);
  }
  addCone(ctx.bethlehemStarGroup, sc.tailGeo, new THREE.MeshBasicMaterial({
    color: sc.tailColor, transparent: true, opacity: sc.tailOpacity
  }), sc.tailPos, [0, 0, sc.tailRotZ]);
  ctx.root.add(ctx.bethlehemStarGroup);

  const starHaloWorld = toWorldGrotto(...sc.haloLocalPos);
  ctx.bethlehemStarHalo = addGlowSprite(ctx.root, ctx.textures.softGlow, sc.haloColor, sc.haloOpacity, sc.haloScale, [
    starHaloWorld.x, starHaloWorld.y, starHaloWorld.z
  ]);

  const beamWorld = toWorldGrotto(...sc.beamLocalPos);
  const starBeam = addPlane(ctx.root, sc.beamSize, new THREE.MeshBasicMaterial({
    map: ctx.textures.lightBeam, color: sc.beamColor, transparent: true, opacity: sc.beamOpacity,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }), [beamWorld.x, beamWorld.y, beamWorld.z], [0, gc.rotY, 0]);
  ctx.godRays.push({ mesh: starBeam, baseOpacity: sc.beamOpacity, phase: sc.beamPhase });

  for (const lc of [sc.mangerLight, sc.plazaLight]) {
    const lw = toWorldGrotto(...lc.localPos);
    const pt = new THREE.PointLight(lc.color, lc.intensity, lc.distance, lc.decay);
    pt.position.set(lw.x, lw.y, lw.z);
    ctx.root.add(pt);
    ctx.grottoPointLights.push({ light: pt, base: lc.intensity, phase: lc.phase });
  }
}

/**
 * Builds the ornate 3D Grotto Offering & Charity Box ("Hòm Công Đức Hang Đá Bêlem").
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
function buildGrottoDonationBox(ctx, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  const db = gc.donationBox;
  const gBoxWorld = toWorldGrotto(...db.localPos);
  const gBoxGroup = new THREE.Group();
  gBoxGroup.position.set(gBoxWorld.x, 0, gBoxWorld.z);
  gBoxGroup.rotation.y = gc.rotY + db.rotYOff;
  const hitOpts = { userData: { isGrottoDonationBox: true } };

  addBox(gBoxGroup, db.plinthLowerGeo, ctx.mats.marbleCream, [0, db.plinthLowerY, 0], null, null, { receiveShadow: true });
  addBox(gBoxGroup, db.plinthUpperGeo, ctx.mats.gold, [0, db.plinthUpperY, 0]);

  const gbBody = addBox(gBoxGroup, db.bodyGeo, ctx.mats.darkWalnut, [0, db.bodyY, 0], null, null, {
    castShadow: true, receiveShadow: true, userData: { isGrottoDonationBox: true }
  });
  addBox(gBoxGroup, db.insetGeo, ctx.mats.crimsonVelvet, [0, db.bodyY, 0]);
  for (const sx of db.colXs) {
    for (const sz of db.colZs) addCylinder(gBoxGroup, db.colGeo, ctx.mats.gold, [sx, db.bodyY, sz]);
  }

  const gbLidBase = addBox(gBoxGroup, db.lidBaseGeo, ctx.mats.gold, [0, db.lidBaseY, 0], null, null, hitOpts);
  addBox(gBoxGroup, db.lidCrownGeo, ctx.mats.crimsonVelvet, [0, db.lidCrownY, 0]);
  addBox(gBoxGroup, db.slotRimGeo, ctx.mats.brightGold, [0, db.slotRimY, 0]);
  addBox(gBoxGroup, db.slotHoleGeo, new THREE.MeshBasicMaterial({ color: db.slotHoleColor }), [0, db.slotHoleY, 0]);

  const gbPlaqueMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.grottoDonationBox, emissiveMap: ctx.textures.grottoDonationBox,
    emissive: db.plaqueEmissive, emissiveIntensity: db.plaqueEmissiveInt, roughness: db.plaqueRoughness, metalness: db.plaqueMetalness
  });
  const gbPlaqueMesh = addPlane(gBoxGroup, db.plaqueSize, gbPlaqueMat, db.plaquePos, null, null, hitOpts);

  for (const sx of db.postXs) addCylinder(gBoxGroup, db.postGeo, ctx.mats.gold, [sx, db.postY, 0]);
  const gbSignBacking = addBox(gBoxGroup, db.signBackingGeo, ctx.mats.gold, [0, db.signY, 0], null, null, hitOpts);
  const gbSignMat = new THREE.MeshBasicMaterial({ map: ctx.textures.grottoDonationSign, side: THREE.DoubleSide });
  const gbSignFront = addPlane(gBoxGroup, db.signFrontSize, gbSignMat, [0, db.signY, db.signFrontZ], null, null, hitOpts);

  addBox(gBoxGroup, db.crossVGeo, ctx.mats.brightGold, [0, db.crossVY, 0]);
  addBox(gBoxGroup, db.crossHGeo, ctx.mats.brightGold, [0, db.crossHY, 0]);
  addGlowSprite(gBoxGroup, ctx.textures.softGlow, db.glowColor, db.glowOpacity, db.glowScale, db.glowPos);

  const hitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const gbHitBox = addBox(gBoxGroup, db.hitBoxGeo, hitBoxMat, db.hitBoxPos, null, null, hitOpts);
  ctx.grottoDonationBoxHitMeshes.push(gbBody, gbLidBase, gbPlaqueMesh, gbSignBacking, gbSignFront, gbHitBox);

  ctx.root.add(gBoxGroup);
  ctx.grottoDonationBox = { group: gBoxGroup, worldX: gBoxWorld.x, worldZ: gBoxWorld.z };
}

/**
 * Ornament color palette by style ID for the Grotto Wish Trees.
 */
const WISH_ORNAMENT_PALETTE = {
  star_gold: { color: 0xffdf72, emissive: 0xf59e0b },
  dove_peace: { color: 0x99e6ff, emissive: 0x38bdf8 },
  heart_love: { color: 0xff7597, emissive: 0xf43f5e },
  bell_grace: { color: 0xffc45c, emissive: 0xd97706 },
  rose_marian: { color: 0xff9cd8, emissive: 0xec4899 }
};

/**
 * Builds the 24 glowing 3D Wish Ornaments on the 4 primary Grotto pine trees
 * and the ornate "Đài Hái Lộc Lời Chúa & Nguyện Ước" stand at Hang Đá Bêlem.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
function buildGrottoWishTreeOrnamentsAndWordStand(ctx, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  if (!ctx.grottoWishOrnaments) ctx.grottoWishOrnaments = [];
  if (!ctx.wishTreeHitMeshes) ctx.wishTreeHitMeshes = [];

  const styleKeys = Object.keys(WISH_ORNAMENT_PALETTE);
  const primaryTrees = gc.trees.slice(0, 4);

  // 1. Hang 6 glowing 3D star/gem ornaments on each of the 4 Grotto Christmas trees
  primaryTrees.forEach((tc, treeIdx) => {
    const treeAnchor = new THREE.Group();
    treeAnchor.position.set(tc.x, 0, tc.z);
    const hitOpts = { userData: { isWishTreeOrnament: true, treeIndex: treeIdx } };

    for (let slot = 0; slot < 6; slot++) {
      const tier = Math.floor(slot / 2);
      const y = 1.45 + tier * 0.92 + (slot % 2) * 0.28;
      const radius = Math.max(0.42, (1 - y / (tc.h * 0.95)) * 1.38);
      const angle = (slot * Math.PI) / 3 + treeIdx * 0.65 + Math.PI * 0.85;
      const ox = Math.cos(angle) * radius;
      const oz = Math.sin(angle) * radius;

      const styleKey = styleKeys[(treeIdx * 6 + slot) % styleKeys.length];
      const pal = WISH_ORNAMENT_PALETTE[styleKey];
      const ornMat = new THREE.MeshStandardMaterial({
        color: pal.color,
        emissive: pal.emissive,
        emissiveIntensity: 0.92,
        roughness: 0.18,
        metalness: 0.72
      });

      const ornGroup = new THREE.Group();
      ornGroup.position.set(ox, y, oz);

      // Golden hanging cord + faceted octahedron star gem + golden ring halo
      addCylinder(ornGroup, [0.006, 0.006, 0.16, 6], ctx.mats.brightGold, [0, 0.11, 0]);
      const gemMesh = addMesh(
        ornGroup,
        new THREE.OctahedronGeometry(0.088, 0),
        ornMat,
        [0, 0, 0],
        null,
        [1.0, 1.25, 0.65],
        { userData: { isWishTreeOrnament: true, treeIndex: treeIdx, slotIndex: slot } }
      );
      addTorus(ornGroup, [0.105, 0.011, 8, 18], ctx.mats.brightGold, [0, 0, 0]);

      let haloSprite = null;
      if (ctx.textures?.softGlow) {
        haloSprite = addGlowSprite(ornGroup, ctx.textures.softGlow, pal.color, 0.56, 0.42, [0, 0, 0]);
      }

      treeAnchor.add(ornGroup);
      ctx.wishTreeHitMeshes.push(gemMesh);
      ctx.grottoWishOrnaments.push({
        group: ornGroup,
        gemMesh,
        mat: ornMat,
        haloSprite,
        baseY: y,
        phase: treeIdx * 1.7 + slot * 1.05,
        wishId: null
      });
    }

    // Invisible click cylinder around the lower/mid Grotto pine tree for easy clicking
    const treeHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const treeHit = addCylinder(treeAnchor, [1.15, 1.35, 3.4, 10], treeHitMat, [0, 1.7, 0], null, null, hitOpts);
    ctx.wishTreeHitMeshes.push(treeHit);
    ctx.root.add(treeAnchor);
  });

  // 2. Build the 3D Sacred Word Blessing Trees ("Cây Hái Lộc Lời Chúa") with live counter plaques
  buildSacredWordBlessingTrees(ctx);
}

/**
 * Synchronizes the 3D Grotto Wish Ornaments with the latest `wishStars` array from the server.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Array<object>} [wishStars=[]] - List of wish star records
 */
export function updateGrottoWishOrnaments(ctx, wishStars = []) {
  if (!ctx || !Array.isArray(ctx.grottoWishOrnaments) || !ctx.grottoWishOrnaments.length) return;
  const list = Array.isArray(wishStars) ? wishStars : [];
  const styleKeys = Object.keys(WISH_ORNAMENT_PALETTE);

  ctx.grottoWishOrnaments.forEach((slotObj, idx) => {
    const wish = list[idx % Math.max(1, list.length)] || null;
    const styleKey = wish && WISH_ORNAMENT_PALETTE[wish.ornament]
      ? wish.ornament
      : styleKeys[idx % styleKeys.length];
    const pal = WISH_ORNAMENT_PALETTE[styleKey];
    slotObj.mat.color.setHex(pal.color);
    slotObj.mat.emissive.setHex(pal.emissive);
    slotObj.mat.emissiveIntensity = idx < list.length ? 1.15 : 0.78;
    if (slotObj.haloSprite) {
      slotObj.haloSprite.material.color.setHex(pal.color);
      slotObj.haloSprite.material.opacity = idx < list.length ? 0.72 : 0.45;
    }
    slotObj.wishId = wish ? wish.id : null;
    if (slotObj.gemMesh?.userData) {
      slotObj.gemMesh.userData.wishId = wish ? wish.id : null;
    }
  });
}

/**
 * Builds the 10 3D Christmas pine trees, grotto prayer rail, kneelers, Grotto Donation Box,
 * and Grotto Wish Tree Ornaments & Scripture Stand.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 * @param {THREE.Material} christmasTreeMat - Cutout tree material
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
function buildTreesKneelersAndDonationBox(ctx, courtyardGroup, christmasTreeMat, toWorldGrotto) {
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  for (const tc of gc.trees) {
    const treeW = tc.h * gc.treeAspect;
    const treeGroup = new THREE.Group();
    treeGroup.position.set(tc.x, tc.h * gc.treeYFactor, tc.z);
    treeGroup.rotation.y = tc.faceY;
    for (const ang of gc.treePlaneAngles) addPlane(treeGroup, [treeW, tc.h], christmasTreeMat, null, [0, ang, 0]);
    ctx.root.add(treeGroup);
  }

  for (const side of [-1, 1]) {
    const fbPos = toWorldGrotto(side * gc.fenceBarLx, gc.fenceBarLy, gc.railLz);
    addBox(courtyardGroup, gc.fenceBarGeo, ctx.mats.gold, [fbPos.x, fbPos.y, fbPos.z]);
    for (let fx = gc.fencePostStart; fx <= gc.fencePostEnd; fx += gc.fencePostStep) {
      const fpPos = toWorldGrotto(side * fx, gc.fencePostLy, gc.railLz);
      addCylinder(courtyardGroup, gc.fencePostGeo, ctx.mats.darkWalnut, [fpPos.x, fpPos.y, fpPos.z]);
    }
  }

  for (const klx of gc.kneelLxs) {
    const kp = toWorldGrotto(klx, 0, gc.kneelLz);
    addBox(courtyardGroup, gc.kFrameGeo, ctx.mats.gold, [kp.x, gc.kFrameY, kp.z]);
    addBox(courtyardGroup, gc.kPadGeo, ctx.mats.crimsonVelvet, [kp.x, gc.kPadY, kp.z]);
    ctx.grottoKneelPositions.push({ x: kp.x, y: 0, z: kp.z });
  }

  buildGrottoDonationBox(ctx, toWorldGrotto);
  buildGrottoWishTreeOrnamentsAndWordStand(ctx, toWorldGrotto);
}

/**
 * Builds the expansive exterior courtyard plaza, benches, Hang Đá Bêlem, Community Hall, and fairy lights.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildExteriorCourtyardAndNativityGrotto(ctx) {
  const courtyardGroup = new THREE.Group();
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  const toWorldGrotto = (lx, ly, lz) => ({ x: gc.cx - lz, y: ly, z: gc.cz + lx });

  buildCourtyardLawnAndCarpets(ctx, courtyardGroup);
  buildCourtyardFenceAndSouthGate(ctx, courtyardGroup);
  buildCourtyardStreetlamps(ctx, courtyardGroup);
  buildCourtyardStoneBenches(ctx, courtyardGroup);
  buildGrottoCaveAndStable(ctx, courtyardGroup, toWorldGrotto);

  const christmasTreeMat = buildNativityCutouts(ctx, toWorldGrotto);
  buildBethlehemStarAndLights(ctx, toWorldGrotto);
  buildTreesKneelersAndDonationBox(ctx, courtyardGroup, christmasTreeMat, toWorldGrotto);
  buildParishCommunityHall(ctx);
  batchStaticGroup(ctx, courtyardGroup);
  buildFairyStringLights(ctx, toWorldGrotto);
}
