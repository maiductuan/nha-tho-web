/**
 * Marble floor foundation, inlaid compass star medallions, velvet carpet runners,
 * and the 3D Santa Claus & Reindeer Sleigh assembly and flight controller.
 *
 * @module public/js/cathedral/floor-foundation
 */

import * as THREE from 'three';
import { FLOOR_CONFIG, SANTA_SLEIGH_CONFIG } from '../config/cathedral-config.js';
import { addPlane, addMesh, addBox, addCylinder, addSphere, addCone, addTorus } from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const TWO_PI = Math.PI * 2;
const SIDE_SIGNS = [-1, 1];
const SPARKLE_COLOR_MOD = 3;
const EVEN_DIVISOR = 2;
const MS_TO_SEC = 0.001;
const SMOOTHSTEP_C1 = 3;
const SMOOTHSTEP_C2 = 2;
const MIN_HORIZ_DIST = 0.0001;
const DOUBLE_FREQ = 2.0;
const TRIPLE_FREQ = 3.0;

/**
 * Builds the main basilica marble floor, transept floor, crossing & narthex
 * compass star medallions, and velvet carpet runners with gold trim.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildNaveFloorAndCarpets(ctx) {
  const cfg = FLOOR_CONFIG;
  const floorRot = [-HALF_PI, 0, 0];
  const floorMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.marble, roughness: cfg.marbleRoughness, metalness: cfg.marbleMetalness
  });
  addPlane(ctx.root, cfg.mainFloorSize, floorMat, cfg.mainFloorPos, floorRot, null, { receiveShadow: true });
  addPlane(ctx.root, cfg.transeptFloorSize, floorMat, cfg.transeptFloorPos, floorRot, null, { receiveShadow: true });

  const medallionMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.crossingMedallion, transparent: true,
    roughness: cfg.medallionRoughness, metalness: cfg.medallionMetalness
  });
  addPlane(ctx.root, cfg.crossingStarSize, medallionMat, cfg.crossingStarPos, floorRot, null, { receiveShadow: true });
  addPlane(ctx.root, cfg.narthexStarSize, medallionMat, cfg.narthexStarPos, floorRot, null, { receiveShadow: true });

  const carpetMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.redCarpet, roughness: cfg.carpetRoughness, metalness: cfg.carpetMetalness
  });
  addPlane(ctx.root, cfg.mainCarpetSize, carpetMat, cfg.mainCarpetPos, floorRot, null, { receiveShadow: true });

  const trimGeo = new THREE.BoxGeometry(...cfg.trimGeo);
  for (const side of cfg.trimSides) {
    addMesh(ctx.root, trimGeo, ctx.mats.gold, [side, cfg.trimY, cfg.trimZ]);
  }
  addPlane(ctx.root, cfg.crossCarpetSize, carpetMat, cfg.crossCarpetPos, [-HALF_PI, 0, HALF_PI], null, { receiveShadow: true });
}

/**
 * Creates a fog-exempt standard material for the sky-flying Santa sleigh.
 */
function makeSantaStdMat(m) {
  return new THREE.MeshStandardMaterial({
    color: m.color, roughness: m.roughness, metalness: m.metalness,
    emissive: m.emissive, emissiveIntensity: m.emissiveInt, fog: false
  });
}

/**
 * Instantiates the material palette for the Santa sleigh, suit, and reindeer.
 */
function createSantaSleighMaterials(mCfg) {
  return {
    crimsonVelvet: makeSantaStdMat(mCfg.crimsonVelvet),
    santaSuit: makeSantaStdMat(mCfg.santaSuit),
    goldTrim: makeSantaStdMat(mCfg.goldTrim),
    whiteFur: makeSantaStdMat(mCfg.whiteFur),
    darkLeather: makeSantaStdMat(mCfg.darkLeather),
    skin: makeSantaStdMat(mCfg.skin),
    deerFur: makeSantaStdMat(mCfg.deerFur),
    deerBelly: makeSantaStdMat(mCfg.deerBelly),
    antler: makeSantaStdMat(mCfg.antler),
    sack: makeSantaStdMat(mCfg.sack),
    rudolphNose: new THREE.MeshBasicMaterial({ color: mCfg.rudolphNoseColor, fog: false }),
    lanternCore: new THREE.MeshBasicMaterial({ color: mCfg.lanternCoreColor, fog: false }),
    rein: new THREE.MeshBasicMaterial({ color: mCfg.reinColor, fog: false })
  };
}

/**
 * Builds the royal crimson & gold sleigh coach, runners, lanterns, and gift sack.
 */
function buildSleighCoachAndGifts(ctx, sleighGroup, mats, s) {
  const runnerGeo = new THREE.BoxGeometry(...s.runnerGeo);
  const curlGeo = new THREE.TorusGeometry(...s.curlGeo);
  const strutGeo = new THREE.CylinderGeometry(...s.strutGeo);
  for (const side of SIDE_SIGNS) {
    const rx = side * s.runnerX;
    addMesh(sleighGroup, runnerGeo, mats.goldTrim, [rx, s.runnerY, s.runnerZ]);
    addMesh(sleighGroup, curlGeo, mats.goldTrim, [rx, s.curlY, s.curlZ], [0, s.curlRotY, s.curlRotZ]);
    for (const sz of s.strutZs) {
      addMesh(sleighGroup, strutGeo, mats.goldTrim, [rx, s.strutY, sz]);
    }
    addBox(sleighGroup, s.sideWallGeo, mats.crimsonVelvet, [side * s.sideWallX, s.sideWallY, s.sideWallZ]);
    addCylinder(sleighGroup, s.sideTrimGeo, mats.goldTrim, [side * s.sideWallX, s.sideTrimY, s.sideWallZ], [HALF_PI, 0, 0]);
    const lantern = addSphere(sleighGroup, s.lanternGeo, mats.lanternCore, [side * s.lanternX, s.lanternY, s.lanternZ]);
    if (ctx.textures.softGlow) {
      const lSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ctx.textures.softGlow, color: s.lanternSpriteColor, transparent: true,
        opacity: s.lanternSpriteOpacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      }));
      lSprite.scale.set(s.lanternSpriteScale, s.lanternSpriteScale, 1);
      lSprite.position.copy(lantern.position);
      sleighGroup.add(lSprite);
    }
  }
  for (const cz of s.crossBarZs) {
    addCylinder(sleighGroup, s.crossBarGeo, mats.goldTrim, [0, s.crossBarY, cz], [0, 0, HALF_PI]);
  }
  addBox(sleighGroup, s.floorGeo, mats.crimsonVelvet, s.floorPos);
  addBox(sleighGroup, s.backrestGeo, mats.crimsonVelvet, s.backrestPos, [s.backrestRotX, 0, 0]);
  addCylinder(sleighGroup, s.backCrestGeo, mats.goldTrim, s.backCrestPos, [s.backCrestRotX, 0, HALF_PI]);
  addBox(sleighGroup, s.frontHoodGeo, mats.crimsonVelvet, s.frontHoodPos, [s.frontHoodRotX, 0, 0]);
  addCylinder(sleighGroup, s.frontTrimGeo, mats.goldTrim, s.frontTrimPos, [0, 0, HALF_PI]);
  addBox(sleighGroup, s.benchGeo, mats.goldTrim, s.benchPos);
  addSphere(sleighGroup, s.toySackGeo, mats.sack, s.toySackPos, null, s.toySackScale);
  for (const gc of s.gifts) {
    const gMat = new THREE.MeshStandardMaterial({
      color: gc.col, roughness: s.giftRoughness, metalness: s.giftMetalness,
      emissive: gc.col, emissiveIntensity: s.giftEmissiveInt, fog: false
    });
    addBox(sleighGroup, gc.size, gMat, gc.pos);
    addBox(sleighGroup, [gc.size[0] * s.giftRibScale[0], gc.size[1] * s.giftRibScale[1], gc.size[2] * s.giftRibScale[2]], mats.goldTrim, gc.pos);
  }
}

/**
 * Builds the Santa Claus figure with an articulated waving right arm.
 */
function buildSantaClausFigure(ctx, sleighGroup, mats, st) {
  const santaGroup = new THREE.Group();
  santaGroup.position.set(...st.pos);
  sleighGroup.add(santaGroup);

  addCylinder(santaGroup, st.torsoGeo, mats.santaSuit, st.torsoPos);
  addSphere(santaGroup, st.bellyGeo, mats.santaSuit, st.bellyPos, null, st.bellyScale);
  addTorus(santaGroup, st.coatHemGeo, mats.whiteFur, st.coatHemPos, [HALF_PI, 0, 0]);
  addBox(santaGroup, st.frontStripGeo, mats.whiteFur, st.frontStripPos);
  addTorus(santaGroup, st.beltGeo, mats.darkLeather, st.beltPos, [HALF_PI, 0, 0]);
  addBox(santaGroup, st.buckleGeo, mats.goldTrim, st.bucklePos);
  addSphere(santaGroup, st.headGeo, mats.skin, st.headPos);
  addSphere(santaGroup, st.noseGeo, mats.santaSuit, st.nosePos);
  addSphere(santaGroup, st.beardGeo, mats.whiteFur, st.beardPos, null, st.beardScale);
  for (const side of SIDE_SIGNS) {
    addSphere(santaGroup, st.mustacheGeo, mats.whiteFur, [side * st.mustacheX, st.mustacheY, st.mustacheZ], null, st.mustacheScale);
  }
  addTorus(santaGroup, st.hatBrimGeo, mats.whiteFur, st.hatBrimPos, [st.hatBrimRotX, 0, 0]);
  addCone(santaGroup, st.hatConeGeo, mats.santaSuit, st.hatConePos, [st.hatConeRotX, 0, 0]);
  addSphere(santaGroup, st.hatPomGeo, mats.whiteFur, st.hatPomPos);
  addCylinder(santaGroup, st.leftArmGeo, mats.santaSuit, st.leftArmPos, [st.leftArmRotX, 0, st.leftArmRotZ]);
  addTorus(santaGroup, st.leftCuffGeo, mats.whiteFur, st.leftCuffPos);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(...st.rightPivotPos);
  santaGroup.add(rightArmPivot);
  addCylinder(rightArmPivot, st.rightArmGeo, mats.santaSuit, st.rightArmPos, [0, 0, st.rightArmRotZ]);
  addTorus(rightArmPivot, st.rightCuffGeo, mats.whiteFur, st.rightCuffPos);
  addSphere(rightArmPivot, st.rightMittenGeo, mats.whiteFur, st.rightMittenPos);
  ctx.santaArmPivot = rightArmPivot;
}

/**
 * Builds one articulated reindeer leg pivot for galloping animation.
 */
function buildReindeerLeg(deerGroup, lx, lz, geos, mats, d) {
  const pivot = new THREE.Group();
  pivot.position.set(lx, d.legPivotY, lz);
  deerGroup.add(pivot);
  addMesh(pivot, geos.legUpper, mats.deerFur, d.legUpperPos);
  addMesh(pivot, geos.legLower, mats.deerFur, d.legLowerPos, [d.legLowerRotX, 0, 0]);
  addBox(pivot, d.hoofGeo, mats.darkLeather, d.hoofPos);
  return pivot;
}

/**
 * Builds a single reindeer with antlers, harness bell, and 4 articulated legs.
 */
function buildSingleReindeer(ctx, rootGroup, dc, geos, mats, d) {
  const deerGroup = new THREE.Group();
  deerGroup.position.set(dc.x, d.baseY, dc.z);
  rootGroup.add(deerGroup);

  addMesh(deerGroup, geos.body, mats.deerFur, d.torsoPos, [HALF_PI, 0, 0]);
  addMesh(deerGroup, geos.chest, mats.deerBelly, d.chestPos);
  addMesh(deerGroup, geos.chest, mats.deerFur, d.rumpPos);
  addMesh(deerGroup, geos.tail, mats.whiteFur, d.tailPos, [d.tailRotX, 0, 0]);
  addMesh(deerGroup, geos.neck, mats.deerFur, d.neckPos, [d.neckRotX, 0, 0]);
  addTorus(deerGroup, d.collarGeo, mats.santaSuit, d.collarPos, [d.collarRotX, 0, 0]);
  addSphere(deerGroup, d.bellGeo, mats.goldTrim, d.bellPos);
  addMesh(deerGroup, geos.head, mats.deerFur, d.headPos);
  addMesh(deerGroup, geos.snout, mats.deerBelly, d.snoutPos);
  const noseR = dc.isRudolph ? d.rudolphNoseR : d.normalNoseR;
  addSphere(deerGroup, [noseR, d.noseSeg, d.noseSeg], dc.isRudolph ? mats.rudolphNose : mats.darkLeather, d.nosePos);

  if (dc.isRudolph && ctx.textures.softGlow) {
    const noseHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctx.textures.softGlow, color: d.rudolphHaloColor, transparent: true,
      opacity: d.rudolphHaloOpacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    noseHalo.scale.set(d.rudolphHaloScale, d.rudolphHaloScale, 1);
    noseHalo.position.set(...d.rudolphHaloPos);
    deerGroup.add(noseHalo);
    ctx.santaRudolphHalo = noseHalo;
  }

  for (const side of SIDE_SIGNS) {
    addMesh(deerGroup, geos.ear, mats.deerFur, [side * d.earX, d.earY, d.earZ], [0, 0, -side * d.earRotZ]);
    const antGroup = new THREE.Group();
    antGroup.position.set(side * d.antX, d.antY, d.antZ);
    antGroup.rotation.set(d.antRotX, 0, -side * d.antRotZ);
    deerGroup.add(antGroup);
    addMesh(antGroup, geos.antStem, mats.antler, d.stemPos);
    addMesh(antGroup, geos.antTine, mats.antler, [side * d.tine1X, d.tine1Y, d.tine1Z], [d.tine1RotX, 0, -side * d.tine1RotZ]);
    addMesh(antGroup, geos.antTine, mats.antler, [-side * d.tine2X, d.tine2Y, d.tine2Z], [d.tine2RotX, 0, side * d.tine2RotZ]);
  }

  const fl = buildReindeerLeg(deerGroup, -d.legX, d.legZ, geos, mats, d);
  const fr = buildReindeerLeg(deerGroup, d.legX, d.legZ, geos, mats, d);
  const bl = buildReindeerLeg(deerGroup, -d.legX, -d.legZ, geos, mats, d);
  const br = buildReindeerLeg(deerGroup, d.legX, -d.legZ, geos, mats, d);
  ctx.santaReindeers.push({ group: deerGroup, baseY: d.baseY, phase: dc.phase, fl, fr, bl, br });
}

/**
 * Builds the 5-reindeer team, golden reins, and trailing starlight sparkles.
 */
function buildReindeerTeamAndSparkles(ctx, rootGroup, mats, d) {
  ctx.santaReindeers = [];
  const geos = {
    body: new THREE.CylinderGeometry(...d.bodyGeo), chest: new THREE.SphereGeometry(...d.chestGeo),
    neck: new THREE.CylinderGeometry(...d.neckGeo), head: new THREE.BoxGeometry(...d.headGeo),
    snout: new THREE.BoxGeometry(...d.snoutGeo), ear: new THREE.ConeGeometry(...d.earGeo),
    tail: new THREE.ConeGeometry(...d.tailGeo), legUpper: new THREE.CylinderGeometry(...d.legUpperGeo),
    legLower: new THREE.CylinderGeometry(...d.legLowerGeo), antStem: new THREE.CylinderGeometry(...d.antStemGeo),
    antTine: new THREE.CylinderGeometry(...d.antTineGeo)
  };
  for (const dc of d.configs) buildSingleReindeer(ctx, rootGroup, dc, geos, mats, d);
  for (const side of SIDE_SIGNS) {
    addCylinder(rootGroup, d.reinGeo, mats.rein, [side * d.reinX, d.reinY, d.reinZ], [HALF_PI, 0, 0]);
    addCylinder(rootGroup, d.leadReinGeo, mats.rein, [side * d.leadReinX, d.leadReinY, d.leadReinZ], [HALF_PI, 0, side * d.leadReinRotZ]);
  }
  ctx.santaSparkles = [];
  if (!ctx.textures.softGlow) return;
  const sleighAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: ctx.textures.softGlow, color: d.auraColor, transparent: true,
    opacity: d.auraOpacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
  }));
  sleighAura.scale.set(...d.auraScale);
  sleighAura.position.set(...d.auraPos);
  rootGroup.add(sleighAura);
  for (let i = 0; i < d.sparkleCount; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctx.textures.softGlow, color: d.sparkleColors[i % SPARKLE_COLOR_MOD], transparent: true,
      opacity: d.sparkleOpacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    const baseZ = d.sparkleBaseZ - i * d.sparkleStepZ;
    const baseX = ((i % EVEN_DIVISOR === 0 ? -1 : 1) * d.sparkleBaseX) + Math.sin(i * d.sparkleFreqX) * d.sparkleAmpX;
    const baseY = d.sparkleBaseY + Math.cos(i * d.sparkleFreqY) * d.sparkleAmpY;
    const baseScale = Math.max(d.sparkleMinScale, d.sparkleStartScale - i * d.sparkleStepScale);
    sp.position.set(baseX, baseY, baseZ);
    sp.scale.set(baseScale, baseScale, 1);
    rootGroup.add(sp);
    ctx.santaSparkles.push({ sprite: sp, baseX, baseY, baseZ, baseScale, phase: i * d.sparklePhaseStep });
  }
}

/**
 * Builds the complete flying Santa Claus & Reindeer Sleigh group in the courtyard sky.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildFlyingSantaSleigh(ctx) {
  if (ctx.santaSleighGroup) return;
  const cfg = SANTA_SLEIGH_CONFIG;
  const rootGroup = new THREE.Group();
  rootGroup.rotation.order = 'YXZ';
  rootGroup.scale.setScalar(cfg.rootScale);
  rootGroup.position.set(...cfg.rootPos);

  const mats = createSantaSleighMaterials(cfg.mats);
  const sleighGroup = new THREE.Group();
  rootGroup.add(sleighGroup);
  buildSleighCoachAndGifts(ctx, sleighGroup, mats, cfg.sleigh);
  buildSantaClausFigure(ctx, sleighGroup, mats, cfg.santa);
  buildReindeerTeamAndSparkles(ctx, rootGroup, mats, cfg.deer);

  rootGroup.visible = false;
  ctx.santaSleighGroup = rootGroup;
  ctx.root.add(rootGroup);
}

/**
 * Triggers an immediate Santa Claus sky flyover for the specified duration.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} [elapsedSec=0] - Current elapsed seconds
 * @param {number} [durationSec=65] - Flyover duration in seconds
 */
export function triggerSantaVisitNow(ctx, elapsedSec = 0, durationSec = SANTA_SLEIGH_CONFIG.flight.defaultVisitDur) {
  ctx.santaFlyState.manualStartElapsed = elapsedSec;
  ctx.santaFlyState.manualDurationSec = durationSec;
}

/**
 * Computes the vertical entry/exit cloud swoop offset for the flying Santa sleigh.
 */
function calcSantaAltitudeOffset(vSec, visitTotal, fl) {
  if (vSec < fl.fadeWindow) {
    const u = Math.max(0, Math.min(1, vSec / fl.fadeWindow));
    return (1 - u * u * (SMOOTHSTEP_C1 - SMOOTHSTEP_C2 * u)) * fl.entryAltOffset;
  }
  const rem = visitTotal - vSec;
  if (rem < fl.fadeWindow) {
    const u = Math.max(0, Math.min(1, rem / fl.fadeWindow));
    return (1 - u * u * (SMOOTHSTEP_C1 - SMOOTHSTEP_C2 * u)) * fl.exitAltOffset;
  }
  return 0;
}

/**
 * Updates the figure-8 flight position and pitch/yaw/roll banking orientation.
 */
function updateSantaFlightPose(ctx, visitElapsed, visitTotal, fl) {
  const t = visitElapsed * fl.speed;
  const tNext = t + fl.dtStep;
  const tNext2 = tNext + fl.dtStep;
  const vSec1 = visitElapsed + fl.dtStep / fl.speed;

  const p0x = Math.sin(t) * fl.ampX;
  const p0y = fl.baseY + Math.cos(t * DOUBLE_FREQ) * fl.ampY1 + Math.sin(t * TRIPLE_FREQ) * fl.ampY2 + calcSantaAltitudeOffset(visitElapsed, visitTotal, fl);
  const p0z = fl.baseZ + Math.sin(t * DOUBLE_FREQ) * fl.ampZ;

  const p1x = Math.sin(tNext) * fl.ampX;
  const p1y = fl.baseY + Math.cos(tNext * DOUBLE_FREQ) * fl.ampY1 + Math.sin(tNext * TRIPLE_FREQ) * fl.ampY2 + calcSantaAltitudeOffset(vSec1, visitTotal, fl);
  const p1z = fl.baseZ + Math.sin(tNext * DOUBLE_FREQ) * fl.ampZ;

  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;
  ctx.santaSleighGroup.position.set(p0x, p0y, p0z);

  const yaw = Math.atan2(dx, dz);
  const pitch = -Math.atan2(dy, Math.hypot(dx, dz) || MIN_HORIZ_DIST) * fl.pitchScale;
  const yawNext = Math.atan2(Math.sin(tNext2) * fl.ampX - p1x, (fl.baseZ + Math.sin(tNext2 * DOUBLE_FREQ) * fl.ampZ) - p1z);
  let dYaw = yawNext - yaw;
  while (dYaw > Math.PI) dYaw -= TWO_PI;
  while (dYaw < -Math.PI) dYaw += TWO_PI;
  ctx.santaSleighGroup.rotation.set(pitch, yaw, Math.max(-fl.maxRoll, Math.min(fl.maxRoll, -dYaw * fl.rollScale)));
}

/**
 * Animates Santa's waving arm, Rudolph's nose halo, galloping reindeer, and stardust trail.
 */
function updateSantaCrewAndSparkles(ctx, nowSec, fl) {
  if (ctx.santaArmPivot) {
    ctx.santaArmPivot.rotation.z = Math.sin(nowSec * fl.armFreqZ) * fl.armAmpZ;
    ctx.santaArmPivot.rotation.x = Math.cos(nowSec * fl.armFreqX) * fl.armAmpX;
  }
  if (ctx.santaRudolphHalo) {
    const s = fl.haloBase + Math.sin(nowSec * fl.haloFreq) * fl.haloAmp;
    ctx.santaRudolphHalo.scale.set(s, s, 1);
  }
  for (const deer of ctx.santaReindeers) {
    const gPhase = nowSec * fl.gallopFreq + deer.phase;
    const swing = Math.sin(gPhase) * fl.gallopSwing;
    const counterSwing = Math.sin(gPhase + fl.gallopCounterOff) * fl.gallopSwing;
    deer.fl.rotation.x = swing;
    deer.fr.rotation.x = counterSwing;
    deer.bl.rotation.x = -swing * fl.gallopBackScale;
    deer.br.rotation.x = -counterSwing * fl.gallopBackScale;
    deer.group.position.y = deer.baseY + Math.sin(gPhase) * fl.deerBobAmp;
    deer.group.rotation.x = Math.cos(gPhase) * fl.deerPitchAmp;
  }
  for (const sp of ctx.santaSparkles) {
    const pulse = fl.spBasePulse + fl.spAmpPulse * Math.sin(nowSec * fl.spFreq + sp.phase);
    const sc = sp.baseScale * (fl.spScaleBase + fl.spScaleAmp * pulse);
    sp.sprite.scale.set(sc, sc, 1);
    sp.sprite.material.opacity = fl.spOpBase + fl.spOpAmp * pulse;
    sp.sprite.position.y = sp.baseY + Math.sin(nowSec * fl.spWaveFreqY + sp.phase) * fl.spWaveAmpY;
    sp.sprite.position.x = sp.baseX + Math.cos(nowSec * fl.spWaveFreqX + sp.phase) * fl.spWaveAmpX;
  }
}

/**
 * Evaluates whether the Santa flyover window is currently active.
 */
function resolveSantaFlightWindow(st, nowSec, elapsedSec, fl) {
  const cycleSec = st.cycleSec || fl.defaultCycleSec;
  const visitDur = st.visitDurationSec || fl.defaultVisitDur;
  const slotSec = ((nowSec % cycleSec) + cycleSec) % cycleSec;
  if (slotSec < visitDur) {
    return { active: true, elapsed: slotSec, total: visitDur };
  }
  const manDur = st.manualDurationSec || visitDur;
  if (st.manualStartElapsed >= 0 && elapsedSec >= st.manualStartElapsed && elapsedSec - st.manualStartElapsed < manDur) {
    return { active: true, elapsed: elapsedSec - st.manualStartElapsed, total: manDur };
  }
  return { active: false, elapsed: 0, total: visitDur };
}

/**
 * Evaluates Santa flyover schedule and updates the 3D sleigh trajectory when active.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} elapsedSec - Elapsed runtime seconds
 * @param {number} dt - Frame delta seconds
 */
export function updateFlyingSantaSleigh(ctx, elapsedSec, dt) {
  if (!ctx.santaSleighGroup) return;
  const fl = SANTA_SLEIGH_CONFIG.flight;
  const st = ctx.santaFlyState;
  const nowSec = (Date.now() + (ctx.clockSkewMs || 0)) * MS_TO_SEC;
  const win = resolveSantaFlightWindow(st, nowSec, elapsedSec, fl);

  if (!win.active) {
    if (st.active) {
      st.active = false;
      ctx.dayNightState.santaFlying = false;
      ctx.santaSleighGroup.visible = false;
      if (typeof ctx.onSantaDepart === 'function') ctx.onSantaDepart();
    } else if (ctx.santaSleighGroup.visible) {
      ctx.santaSleighGroup.visible = false;
    }
    return;
  }
  if (!st.active) {
    st.active = true;
    ctx.dayNightState.santaFlying = true;
    ctx.santaSleighGroup.visible = true;
    if (typeof ctx.onSantaAppear === 'function') {
      ctx.onSantaAppear({ durationSec: win.total, remainingSec: Math.max(1, win.total - win.elapsed) });
    }
  }
  updateSantaFlightPose(ctx, win.elapsed, win.total, fl);
  updateSantaCrewAndSparkles(ctx, nowSec, fl);
}
