/**
 * Monumental Twin Gothic Bell Towers (40.4m), Pitched Slate Roof, Central Gable,
 * Galerie des Rois, Illuminated Roman-Numeral Clock Faces, and Articulated Swinging Bells.
 *
 * @module public/js/cathedral/facade-towers
 */

import * as THREE from 'three';
import { FACADE_TOWERS_CONFIG } from '../config/cathedral-config.js';
import {
  batchStaticGroup,
  addMesh,
  addBox,
  addCylinder,
  addSphere,
  addCone,
  addTorus,
  addCircle,
  addGlowSprite
} from './materials-registry.js';
import { buildStainedLancetWindow } from './nave-arcade.js';

const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const EIGHTH_PI = Math.PI / 8;
const THIRD_PI = Math.PI / 3;
const HALF_FACTOR = 0.5;
const SIDES = [-1, 1];

/**
 * Builds the pitched slate main roof and 3D extruded triangular brick gable with raking cornices.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {number} rearZ - Rear facade wall Z coordinate
 */
function buildNaveRoofAndCentralGable(ctx, extGroup, rearZ) {
  const rCfg = FACADE_TOWERS_CONFIG.roofAndGable;
  const gableRise = rCfg.gableApexY - rCfg.gableBaseY;
  const gableSlopeLen = Math.hypot(rCfg.gableHalfW, gableRise);
  const gableSlopeAngle = Math.atan2(gableRise, rCfg.gableHalfW);
  const midSlopeY = rCfg.gableBaseY + gableRise * HALF_FACTOR;

  for (const side of SIDES) {
    const slopeX = side * (rCfg.gableHalfW * HALF_FACTOR);
    const rot = [0, 0, -side * gableSlopeAngle];
    addBox(extGroup, [gableSlopeLen, rCfg.roofSlopeThick, rCfg.roofLen], ctx.mats.roofSlate, [slopeX, midSlopeY - rCfg.roofSlopeYSub, rCfg.roofMidZ], rot);
    addBox(extGroup, [gableSlopeLen + rCfg.rakingStoneAddL, rCfg.rakingStoneH, rCfg.rakingStoneD], ctx.mats.stoneLight, [slopeX, midSlopeY, rearZ + rCfg.rakingStoneZOff], rot);
    addBox(extGroup, [gableSlopeLen + rCfg.rakingGoldAddL, rCfg.rakingGoldH, rCfg.rakingGoldD], ctx.mats.gold, [slopeX, midSlopeY + rCfg.rakingGoldAddY, rearZ + rCfg.rakingGoldZOff], rot);
  }
  addBox(extGroup, [...rCfg.roofRidgeSize, rCfg.roofLen], ctx.mats.brightGold, [0, rCfg.gableApexY - rCfg.roofRidgeYSub, rCfg.roofMidZ]);

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-rCfg.gableHalfW, rCfg.gableBaseY);
  gableShape.lineTo(rCfg.gableHalfW, rCfg.gableBaseY);
  gableShape.lineTo(0, rCfg.gableApexY);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: rCfg.gableDepth, bevelEnabled: false });
  const gUv = gableGeo.attributes.uv;
  if (gUv) {
    for (let i = 0; i < gUv.count; i++) {
      gUv.setXY(i, gUv.getX(i) * rCfg.gableUvScaleX, gUv.getY(i) * rCfg.gableUvScaleY);
    }
    gUv.needsUpdate = true;
  }
  addMesh(extGroup, gableGeo, ctx.mats.wallRich, [0, 0, rearZ + rCfg.gableZOff]);
}

/**
 * Builds the central gable oculus medallion, rooftop cross, and Galerie des Rois arcade.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {number} rearZ - Rear facade wall Z coordinate
 */
function buildGableOculusAndGalerieDesRois(ctx, extGroup, rearZ) {
  const rCfg = FACADE_TOWERS_CONFIG.roofAndGable;
  const gCfg = FACADE_TOWERS_CONFIG.galerie;

  addTorus(extGroup, rCfg.oculusRimGeo, ctx.mats.gold, [0, rCfg.oculusY, rearZ + rCfg.oculusRimZOff]);
  const oculusMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.crossingMedallion,
    emissiveMap: ctx.textures.crossingMedallion,
    emissive: rCfg.oculusEmissive,
    emissiveIntensity: rCfg.oculusEmissiveInt,
    roughness: rCfg.oculusRoughness
  });
  addCircle(extGroup, rCfg.oculusPaneGeo, oculusMat, [0, rCfg.oculusY, rearZ + rCfg.oculusPaneZOff]);

  addBox(extGroup, rCfg.crossPedGeo, ctx.mats.stoneLight, [0, rCfg.crossPedY, rearZ + rCfg.crossZOff]);
  addBox(extGroup, rCfg.crossVGeo, ctx.mats.brightGold, [0, rCfg.crossVY, rearZ + rCfg.crossZOff]);
  addBox(extGroup, rCfg.crossHGeo, ctx.mats.brightGold, [0, rCfg.crossHY, rearZ + rCfg.crossZOff]);

  addBox(extGroup, gCfg.botCorniceGeo, ctx.mats.stoneLight, [0, gCfg.botCorniceY, rearZ + gCfg.botCorniceZOff]);
  addBox(extGroup, gCfg.topCorniceGeo, ctx.mats.stoneLight, [0, gCfg.topCorniceY, rearZ + gCfg.topCorniceZOff]);
  addBox(extGroup, gCfg.goldFriezeGeo, ctx.mats.gold, [0, gCfg.goldFriezeY, rearZ + gCfg.goldFriezeZOff]);

  for (let gx = -gCfg.colSpanX; gx <= gCfg.colSpanX; gx += gCfg.colStepX) {
    addCylinder(extGroup, gCfg.colGeo, ctx.mats.stoneLight, [gx, gCfg.colY, rearZ + gCfg.colZOff]);
    addBox(extGroup, gCfg.capGeo, ctx.mats.gold, [gx, gCfg.capY, rearZ + gCfg.colZOff]);
    if (gx < gCfg.colSpanX) {
      const nicheX = gx + gCfg.nicheOffX;
      addCylinder(extGroup, gCfg.statueGeo, ctx.mats.gold, [nicheX, gCfg.statueY, rearZ + gCfg.goldFriezeZOff]);
      addSphere(extGroup, gCfg.headGeo, ctx.mats.brightGold, [nicheX, gCfg.headY, rearZ + gCfg.goldFriezeZOff]);
    }
  }

  for (const bx of gCfg.buttressXs) {
    addBox(extGroup, gCfg.buttressGeo, ctx.mats.stoneLight, [bx, gCfg.buttressY, rearZ + gCfg.buttressZOff]);
    for (const by of gCfg.ringYs) {
      addBox(extGroup, gCfg.ringGeo, ctx.mats.gold, [bx, by, rearZ + gCfg.ringZOff]);
    }
  }

  addBox(extGroup, gCfg.centralTopCorniceGeo, ctx.mats.stoneLight, [0, gCfg.centralTopCorniceY, rearZ + gCfg.buttressZOff]);
  addBox(extGroup, gCfg.centralTopGoldGeo, ctx.mats.gold, [0, gCfg.centralTopGoldY, rearZ + gCfg.ringZOff]);
}

/**
 * Builds the lower/mid brick tower shafts, corner ashlar buttresses, belt courses, and Tier 1-3 lancet windows.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {number} side - Tower side (-1 left, +1 right)
 * @param {number} tx - Tower center X
 * @param {number} towerFrontZ - Tower front face Z
 * @param {number} towerMidZ - Upper tower square center Z
 * @param {number} rearZ - Rear facade wall Z
 */
function buildTowerShaftButtressesAndLancets(ctx, extGroup, side, tx, towerFrontZ, towerMidZ, rearZ) {
  const tCfg = FACADE_TOWERS_CONFIG.towers;
  const tw = tCfg.tw;
  const td = tCfg.td;

  addBox(extGroup, [tw, tCfg.lowerShaftH, tCfg.lowerShaftD], ctx.mats.wallRich, [tx, tCfg.lowerShaftY, rearZ + tCfg.lowerShaftZOff], null, null, { castShadow: true, receiveShadow: true });
  addBox(extGroup, [tw, tCfg.midShaftH, td], ctx.mats.wallRich, [tx, tCfg.midShaftY, towerMidZ], null, null, { castShadow: true, receiveShadow: true });

  const cornerXOff = tw * tCfg.cornerFactor;
  for (const cxOff of [-cornerXOff, cornerXOff]) {
    addBox(extGroup, tCfg.fButtressGeo, ctx.mats.stoneLight, [tx + cxOff, tCfg.fButtressY, towerFrontZ - tCfg.fButtressZSub]);
    addBox(extGroup, tCfg.rButtressGeo, ctx.mats.stoneLight, [tx + cxOff, tCfg.rButtressY, towerMidZ - td * tCfg.cornerFactor]);
  }

  for (const tierY of tCfg.tierYs) {
    const isFull = tierY >= tCfg.fullSquareMinY;
    const cDepth = isFull ? td + tCfg.courseAddD : tCfg.frontCourseD;
    const cZ = isFull ? towerMidZ : rearZ + tCfg.frontCourseZOff;
    addBox(extGroup, [tw + tCfg.stoneCourseAddW, tCfg.stoneCourseH, cDepth], ctx.mats.stoneLight, [tx, tierY, cZ]);
    addBox(extGroup, [tw + tCfg.goldCourseAddW, tCfg.goldCourseH, cDepth + tCfg.goldCourseAddD], ctx.mats.gold, [tx, tierY + tCfg.goldCourseAddY, cZ]);
  }

  const fWinZ = towerFrontZ + tCfg.winZOff;
  buildStainedLancetWindow(ctx, tx, tCfg.tier1WinY, fWinZ, 0, tCfg.tier1WinW, tCfg.tier1WinH, side === -1 ? ctx.textures.glassMarian : ctx.textures.glassAmber);

  const tier2Tex = side === -1 ? ctx.textures.glassRoyal : ctx.textures.glassRose;
  for (const lxOff of tCfg.twinLancetOffs) {
    buildStainedLancetWindow(ctx, tx + lxOff, tCfg.tier2WinY, fWinZ, 0, tCfg.tier2WinW, tCfg.tier2WinH, tier2Tex);
    buildStainedLancetWindow(ctx, tx + lxOff, tCfg.tier3WinY, fWinZ, 0, tCfg.tier2WinW, tCfg.tier3WinH, ctx.textures.glassEmerald);
    buildStainedLancetWindow(
      ctx,
      tx + side * (tw * HALF_FACTOR + tCfg.winZOff),
      tCfg.tier3WinY,
      towerMidZ + lxOff,
      side === -1 ? -HALF_PI : HALF_PI,
      tCfg.tier3SideWinW,
      tCfg.tier2WinH,
      ctx.textures.glassAmber
    );
  }
}

/**
 * Builds the 3 illuminated Roman-numeral clock faces and dynamic 3D hour/minute hands for one bell tower.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {THREE.Material} clockMat - Shared illuminated clock face material
 * @param {number} side - Tower side (-1 or +1)
 * @param {number} tx - Tower center X
 * @param {number} towerFrontZ - Tower front face Z
 * @param {number} towerMidZ - Upper tower square center Z
 */
function buildTowerClockStage(ctx, extGroup, clockMat, side, tx, towerFrontZ, towerMidZ) {
  const tCfg = FACADE_TOWERS_CONFIG.towers;
  const sideXOff = tCfg.tw * HALF_FACTOR + tCfg.clockZOff;
  const clockFaces = [
    { x: tx, y: tCfg.clockY, z: towerFrontZ + tCfg.clockZOff, rotY: 0 },
    { x: tx + side * sideXOff, y: tCfg.clockY, z: towerMidZ, rotY: side * HALF_PI },
    { x: tx - side * sideXOff, y: tCfg.clockY, z: towerMidZ, rotY: -side * HALF_PI }
  ];

  for (const cf of clockFaces) {
    const cg = new THREE.Group();
    cg.position.set(cf.x, cf.y, cf.z);
    cg.rotation.y = cf.rotY;

    addTorus(cg, tCfg.bezelStoneGeo, ctx.mats.stoneLight);
    addTorus(cg, tCfg.bezelGoldGeo, ctx.mats.brightGold, [0, 0, tCfg.bezelGoldZ]);
    addCircle(cg, tCfg.dialGeo, clockMat, [0, 0, tCfg.dialZ]);
    extGroup.add(cg);

    const handsRoot = new THREE.Group();
    handsRoot.position.set(cf.x, cf.y, cf.z);
    handsRoot.rotation.y = cf.rotY;

    const hourHandPivot = new THREE.Group();
    hourHandPivot.position.z = tCfg.hourPivotZ;
    addBox(hourHandPivot, tCfg.hourShaftGeo, ctx.mats.darkWalnut, [0, tCfg.hourShaftY, 0]);
    addCone(hourHandPivot, tCfg.hourTipGeo, ctx.mats.brightGold, [0, tCfg.hourTipY, 0], [0, QUARTER_PI, 0]);
    handsRoot.add(hourHandPivot);

    const minuteHandPivot = new THREE.Group();
    minuteHandPivot.position.z = tCfg.minPivotZ;
    addBox(minuteHandPivot, tCfg.minShaftGeo, ctx.mats.darkWalnut, [0, tCfg.minShaftY, 0]);
    addCone(minuteHandPivot, tCfg.minTipGeo, ctx.mats.brightGold, [0, tCfg.minTipY, 0], [0, QUARTER_PI, 0]);
    handsRoot.add(minuteHandPivot);

    addCylinder(handsRoot, tCfg.centerPinGeo, ctx.mats.brightGold, [0, 0, tCfg.centerPinZ], [HALF_PI, 0, 0]);
    ctx.root.add(handsRoot);
    ctx.clockHandSets.push({ hourHandPivot, minuteHandPivot });
  }
}

/**
 * Builds a single articulated bronze-gold swinging church bell with yoke, wheel, shell, and clapper.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {THREE.Material} bronzeBellMat - Cast bronze-gold bell material
 * @param {number} side - Tower side (-1 or +1)
 * @param {number} tx - Tower center X
 * @param {number} towerFrontZ - Tower front face Z
 * @param {number} bellOffX - Bell X offset inside the belfry arch
 */
function buildSingleArticulatedBell(ctx, extGroup, bronzeBellMat, side, tx, towerFrontZ, bellOffX) {
  const tCfg = FACADE_TOWERS_CONFIG.towers;
  const bx = tx + bellOffX;
  const bz = towerFrontZ - tCfg.bellZSub;
  const pivotY = tCfg.bellY + tCfg.bellPivotAddY;

  for (const brkSide of tCfg.brkSides) {
    addBox(extGroup, tCfg.axleBrkGeo, ctx.mats.gold, [bx + brkSide, pivotY + tCfg.axleBrkAddY, bz]);
  }

  const bellPivotGroup = new THREE.Group();
  bellPivotGroup.position.set(bx, pivotY, bz);
  addBox(bellPivotGroup, tCfg.yokeGeo, ctx.mats.darkWalnut);

  for (const strapX of tCfg.strapXs) {
    addBox(bellPivotGroup, tCfg.strapGeo, ctx.mats.brightGold, [strapX, 0, 0]);
  }

  const wheelX = bellOffX < 0 ? -tCfg.wheelX : tCfg.wheelX;
  addTorus(bellPivotGroup, tCfg.wheelRimGeo, ctx.mats.gold, [wheelX, tCfg.wheelY, 0], [0, HALF_PI, 0]);
  for (let sp = 0; sp < tCfg.spokeCount; sp++) {
    addBox(bellPivotGroup, tCfg.spokeGeo, ctx.mats.gold, [wheelX, tCfg.wheelY, 0], [sp * THIRD_PI, 0, 0]);
  }

  const bellShellGroup = new THREE.Group();
  addCylinder(bellShellGroup, tCfg.bellCrownGeo, bronzeBellMat, [0, tCfg.bellCrownY, 0]);
  addCylinder(bellShellGroup, tCfg.bellBodyGeo, bronzeBellMat, [0, tCfg.bellBodyY, 0]);
  addTorus(bellShellGroup, tCfg.upperReliefGeo, ctx.mats.brightGold, [0, tCfg.upperReliefY, 0], [HALF_PI, 0, 0]);
  addTorus(bellShellGroup, tCfg.lowerReliefGeo, ctx.mats.brightGold, [0, tCfg.lowerReliefY, 0], [HALF_PI, 0, 0]);
  addTorus(bellShellGroup, tCfg.bellLipGeo, ctx.mats.brightGold, [0, tCfg.bellLipY, 0], [HALF_PI, 0, 0]);
  bellPivotGroup.add(bellShellGroup);

  const clapperPivot = new THREE.Group();
  clapperPivot.position.set(0, tCfg.clapperPivotY, 0);
  addCylinder(clapperPivot, tCfg.clapperRodGeo, ctx.mats.gold, [0, tCfg.clapperRodY, 0]);
  addSphere(clapperPivot, tCfg.clapperBallGeo, ctx.mats.brightGold, [0, tCfg.clapperBallY, 0]);
  bellPivotGroup.add(clapperPivot);
  ctx.root.add(bellPivotGroup);

  ctx.towerBells.push({
    pivotGroup: bellPivotGroup,
    shellGroup: bellShellGroup,
    clapperPivot,
    towerSide: side,
    archSide: bellOffX < 0 ? -1 : 1,
    bellIndex: ctx.towerBells.length
  });
}

/**
 * Builds the Tier 5 open Gothic belfry arches, hanging bells, and warm belfry glow sprite.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {THREE.Material} belfryCoreMat - Dark resonant belfry core material
 * @param {THREE.Material} bronzeBellMat - Cast bronze-gold bell material
 * @param {number} side - Tower side (-1 or +1)
 * @param {number} tx - Tower center X
 * @param {number} towerFrontZ - Tower front face Z
 * @param {number} towerMidZ - Upper tower square center Z
 */
function buildTowerOpenBelfryStage(ctx, extGroup, belfryCoreMat, bronzeBellMat, side, tx, towerFrontZ, towerMidZ) {
  const tCfg = FACADE_TOWERS_CONFIG.towers;
  const tw = tCfg.tw;
  const td = tCfg.td;

  addBox(extGroup, [tw - tCfg.belfryCoreSubW, tCfg.belfryCoreH, td - tCfg.belfryCoreSubD], belfryCoreMat, [tx, tCfg.belfryCoreY, towerMidZ - tCfg.belfryCoreZSub]);
  addBox(extGroup, [tw, tCfg.belfryTopWallH, td], ctx.mats.wallRich, [tx, tCfg.belfryTopWallY, towerMidZ]);

  for (const zSide of SIDES) {
    const fz = towerMidZ + zSide * (td * tCfg.cornerFactor);
    addBox(extGroup, tCfg.midPierGeo, ctx.mats.stoneLight, [tx, tCfg.midPierY, fz]);
    for (const archOff of tCfg.bArchOffs) {
      addTorus(
        extGroup,
        tCfg.bArchGeo,
        ctx.mats.gold,
        [tx + archOff, tCfg.bArchY, fz + zSide * tCfg.bArchZOff],
        zSide === -1 ? [0, Math.PI, 0] : null
      );
    }
  }

  for (const xSide of SIDES) {
    addBox(extGroup, tCfg.midPierGeo, ctx.mats.stoneLight, [tx + xSide * (tw * tCfg.cornerFactor), tCfg.midPierY, towerMidZ]);
  }

  for (const bellOffX of tCfg.bArchOffs) {
    buildSingleArticulatedBell(ctx, extGroup, bronzeBellMat, side, tx, towerFrontZ, bellOffX);
  }

  const belfryGlow = addGlowSprite(
    ctx.root,
    ctx.textures.softGlow,
    tCfg.belfryGlowColor,
    tCfg.belfryGlowOpacity,
    tCfg.belfryGlowScale,
    [tx, tCfg.belfryGlowY, towerFrontZ - tCfg.belfryGlowZSub]
  );
  ctx.belfryGlows.push({
    sprite: belfryGlow,
    baseScale: tCfg.belfryGlowScale,
    baseOpacity: tCfg.belfryGlowOpacity,
    towerSide: side
  });
}

/**
 * Builds the Tier 6 belfry cornice, 4 corner pinnacles, and Tier 7 octagonal lantern drum & spire.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} extGroup - Static exterior facade group
 * @param {number} side - Tower side (-1 or +1)
 * @param {number} tx - Tower center X
 * @param {number} towerMidZ - Upper tower square center Z
 */
function buildTowerPinnaclesAndSpire(ctx, extGroup, side, tx, towerMidZ) {
  const tCfg = FACADE_TOWERS_CONFIG.towers;
  const tw = tCfg.tw;
  const td = tCfg.td;

  addBox(extGroup, [tw + tCfg.topCorniceAdd, tCfg.topCorniceH, td + tCfg.topCorniceAdd], ctx.mats.stoneLight, [tx, tCfg.topCorniceY, towerMidZ]);
  addBox(extGroup, [tw + tCfg.topGoldAdd, tCfg.topGoldH, td + tCfg.topGoldAdd], ctx.mats.gold, [tx, tCfg.topGoldY, towerMidZ]);

  const pxHalf = tw * tCfg.cornerFactor;
  const pzHalf = td * tCfg.cornerFactor;
  for (const pxOff of [-pxHalf, pxHalf]) {
    for (const pzOff of [-pzHalf, pzHalf]) {
      addBox(extGroup, tCfg.pinBaseGeo, ctx.mats.stoneLight, [tx + pxOff, tCfg.pinBaseY, towerMidZ + pzOff]);
      addCone(extGroup, tCfg.pinSpireGeo, ctx.mats.gold, [tx + pxOff, tCfg.pinSpireY, towerMidZ + pzOff], [0, QUARTER_PI, 0]);
    }
  }

  addCylinder(extGroup, tCfg.lanternDrumGeo, ctx.mats.wallRich, [tx, tCfg.lanternDrumY, towerMidZ]);
  addCylinder(extGroup, tCfg.lanternRingGeo, ctx.mats.gold, [tx, tCfg.lanternRingY, towerMidZ]);

  for (let i = 0; i < tCfg.ribColCount; i++) {
    const ang = i * QUARTER_PI + EIGHTH_PI;
    addCylinder(
      extGroup,
      tCfg.ribColGeo,
      ctx.mats.stoneLight,
      [tx + Math.sin(ang) * tCfg.ribColR, tCfg.lanternDrumY, towerMidZ + Math.cos(ang) * tCfg.ribColR]
    );

    const sAng = i * QUARTER_PI;
    addCylinder(
      extGroup,
      tCfg.spireRibGeo,
      ctx.mats.gold,
      [tx + Math.sin(sAng) * tCfg.spireRibR, tCfg.spireRibY, towerMidZ + Math.cos(sAng) * tCfg.spireRibR],
      [-Math.cos(sAng) * tCfg.spireRibTilt, 0, Math.sin(sAng) * tCfg.spireRibTilt]
    );
  }

  addCone(extGroup, tCfg.spireConeGeo, ctx.mats.roofSlate, [tx, tCfg.spireConeY, towerMidZ], null, null, { castShadow: true });
  addTorus(extGroup, tCfg.spireMidBandGeo, ctx.mats.gold, [tx, tCfg.spireMidBandY, towerMidZ], [HALF_PI, 0, 0]);
  addSphere(extGroup, tCfg.spireOrbGeo, ctx.mats.brightGold, [tx, tCfg.spireOrbY, towerMidZ]);
  addBox(extGroup, tCfg.spireCrossVGeo, ctx.mats.brightGold, [tx, tCfg.spireCrossVY, towerMidZ]);
  addBox(extGroup, tCfg.spireCrossHGeo, ctx.mats.brightGold, [tx, tCfg.spireCrossHY, towerMidZ]);

  addGlowSprite(ctx.root, ctx.textures.softGlow, tCfg.spireHaloColor, tCfg.spireHaloOpacity, tCfg.spireHaloScale, [tx, tCfg.spireHaloY, towerMidZ]);
}

/**
 * Builds the pitched nave roof, central facade gable, Galerie des Rois, and twin 40.4m Gothic Bell Towers.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} [rearZ] - Rear wall Z position
 */
export function buildTwinGothicBellTowersAndExteriorFacade(ctx, rearZ = FACADE_TOWERS_CONFIG.defaultRearZ) {
  const cfg = FACADE_TOWERS_CONFIG;
  const tCfg = cfg.towers;
  const extGroup = new THREE.Group();

  const clockMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.bellClock,
    emissiveMap: ctx.textures.bellClock,
    emissive: cfg.clockMat.emissive,
    emissiveIntensity: cfg.clockMat.emissiveIntensity,
    roughness: cfg.clockMat.roughness,
    metalness: cfg.clockMat.metalness
  });
  const belfryCoreMat = new THREE.MeshStandardMaterial(cfg.belfryCoreMat);
  const bronzeBellMat = new THREE.MeshStandardMaterial(cfg.bronzeBellMat);

  buildNaveRoofAndCentralGable(ctx, extGroup, rearZ);
  buildGableOculusAndGalerieDesRois(ctx, extGroup, rearZ);

  const towerFrontZ = rearZ + tCfg.towerFrontZOff;
  const towerMidZ = tCfg.towerMidZ;
  for (const side of SIDES) {
    const tx = side * tCfg.tx;
    buildTowerShaftButtressesAndLancets(ctx, extGroup, side, tx, towerFrontZ, towerMidZ, rearZ);
    buildTowerClockStage(ctx, extGroup, clockMat, side, tx, towerFrontZ, towerMidZ);
    buildTowerOpenBelfryStage(ctx, extGroup, belfryCoreMat, bronzeBellMat, side, tx, towerFrontZ, towerMidZ);
    buildTowerPinnaclesAndSpire(ctx, extGroup, side, tx, towerMidZ);
  }

  batchStaticGroup(ctx, extGroup);
}
