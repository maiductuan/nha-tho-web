/**
 * Rear Narthex Facade Wall, Open Triple Portals (Vòm Cửa Tam Quan),
 * Twin Holy Water Fonts, Elevated Choir Loft Balcony, Giant Pipe Organ,
 * and Articulated Bell Tower Tolling & Clock Hands Controller.
 *
 * @module public/js/cathedral/narthex-organ
 */

import * as THREE from 'three';
import { NARTHEX_ORGAN_CONFIG, ANIMATOR_CONFIG } from '../config/cathedral-config.js';
import {
  addBox,
  addCylinder,
  addSphere,
  addTorus,
  addCircle,
  addRing,
  addGlowSprite
} from './materials-registry.js';
import { buildRoseWindow } from './transept-crossing.js';
import { buildTwinGothicBellTowersAndExteriorFacade } from './facade-towers.js';

const HALF_PI = Math.PI / 2;
const TWO_PI = Math.PI * 2;
const HALF_FACTOR = 0.5;
const SIDES = [-1, 1];
const SMOOTHSTEP_C1 = 3;
const SMOOTHSTEP_C2 = 2;

/**
 * Builds the split rear facade brick wall, side portal lintels, and 4 vertical piers.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildRearWallAndPiers(ctx) {
  const cfg = NARTHEX_ORGAN_CONFIG;
  const rearZ = cfg.rearZ;
  addBox(ctx.root, cfg.upperWallGeo, ctx.mats.wallRich, [0, cfg.upperWallY, rearZ]);
  for (const sx of cfg.lintelXs) {
    addBox(ctx.root, cfg.lintelGeo, ctx.mats.wallRich, [sx, cfg.lintelY, rearZ]);
  }
  for (const pc of cfg.piers) {
    addBox(ctx.root, [pc.w, cfg.pierH, cfg.pierD], ctx.mats.wallRich, [pc.x, cfg.pierY, rearZ], null, null, {
      castShadow: true, receiveShadow: true
    });
  }
}

/**
 * Builds the golden portal casing, stained-glass tympanum, archivolts, and pointed Wimperg gable for one doorway.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {object} dc - Door configuration { x, w, h, isCentral }
 * @param {number} rearZ - Rear wall Z position
 */
function buildPortalArchAndWimperg(ctx, dc, rearZ) {
  const pCfg = NARTHEX_ORGAN_CONFIG.portal;
  const halfW = dc.w * HALF_FACTOR;
  addBox(ctx.root, [dc.w + pCfg.topBarAddW, pCfg.topBarH, pCfg.topBarD], ctx.mats.gold, [dc.x, dc.h + pCfg.topBarAddY, rearZ + pCfg.casingZOff]);

  for (const s of SIDES) {
    addBox(ctx.root, [pCfg.jambW, dc.h + pCfg.jambAddH, pCfg.jambD], ctx.mats.gold, [dc.x + s * (halfW + pCfg.jambXOff), (dc.h + pCfg.jambAddH) * HALF_FACTOR, rearZ + pCfg.casingZOff]);
    addCylinder(ctx.root, [pCfg.col1TopR, pCfg.col1BotR, dc.h + pCfg.col1AddH, pCfg.colSeg], ctx.mats.stoneLight, [dc.x + s * (halfW + pCfg.col1XOff), (dc.h + pCfg.col1AddY) * HALF_FACTOR, rearZ + pCfg.col1ZOff]);
    addCylinder(ctx.root, [pCfg.col2TopR, pCfg.col2BotR, dc.h + pCfg.col2AddH, pCfg.colSeg], ctx.mats.gold, [dc.x + s * (halfW + pCfg.col2XOff), (dc.h + pCfg.col2AddY) * HALF_FACTOR, rearZ + pCfg.col2ZOff]);
  }

  const archR = dc.w * pCfg.archRScale;
  const archY = dc.h + pCfg.archAddY;
  const glassTex = dc.isCentral ? ctx.textures.glassRoyal : ctx.textures.glassAmber;
  const tympanumMat = new THREE.MeshStandardMaterial({
    map: glassTex, emissiveMap: glassTex, emissive: pCfg.tympanumEmissive,
    emissiveIntensity: pCfg.tympanumEmissiveInt, roughness: pCfg.tympanumRoughness
  });
  addCircle(ctx.root, [archR, pCfg.tympanumSeg, 0, Math.PI], tympanumMat, [dc.x, archY, rearZ + pCfg.tympanumZOff]);
  addTorus(ctx.root, [archR + pCfg.innerArchAddR, pCfg.innerArchTube, pCfg.innerArchRadSeg, pCfg.innerArchTubSeg, Math.PI], ctx.mats.gold, [dc.x, archY, rearZ + pCfg.innerArchZOff]);
  addTorus(ctx.root, [archR + pCfg.outerArchAddR, pCfg.outerArchTube, pCfg.innerArchRadSeg, pCfg.outerArchTubSeg, Math.PI], ctx.mats.stoneLight, [dc.x, archY, rearZ + pCfg.outerArchZOff]);

  const gableSpan = archR + pCfg.gableSpanAdd;
  const gableApexY = archY + archR + (dc.isCentral ? pCfg.centralGableAddY : pCfg.sideGableAddY);
  const dy = gableApexY - (archY + pCfg.gableBaseAddY);
  const slopeLen = Math.hypot(gableSpan, dy);
  for (const s of SIDES) {
    addBox(ctx.root, [slopeLen, pCfg.slopeBeamH, pCfg.slopeBeamD], ctx.mats.gold,
      [dc.x + s * (gableSpan * HALF_FACTOR), archY + pCfg.gableBaseAddY + dy * HALF_FACTOR, rearZ + pCfg.col2ZOff],
      [0, 0, -s * Math.atan2(dy, gableSpan)]);
  }
  addBox(ctx.root, pCfg.finialVGeo, ctx.mats.brightGold, [dc.x, gableApexY + pCfg.finialVAddY, rearZ + pCfg.finialZOff]);
  addBox(ctx.root, pCfg.finialHGeo, ctx.mats.brightGold, [dc.x, gableApexY + pCfg.finialHAddY, rearZ + pCfg.finialZOff]);
}

/**
 * Builds the swung-open double walnut & gold door leaves for one portal entrance.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {object} dc - Door configuration { x, w, h, isCentral }
 * @param {number} rearZ - Rear wall Z position
 */
function buildPortalDoorLeaves(ctx, dc, rearZ) {
  const pCfg = NARTHEX_ORGAN_CONFIG.portal;
  const leafW = dc.w * pCfg.leafWScale;
  const halfH = dc.h * HALF_FACTOR;

  for (const s of SIDES) {
    const pivot = new THREE.Group();
    pivot.position.set(dc.x + s * (dc.w * HALF_FACTOR - pCfg.pivotInX), 0, rearZ + pCfg.pivotZOff);
    pivot.rotation.y = s * pCfg.openRotY;
    addBox(pivot, [leafW, dc.h, pCfg.leafD], ctx.mats.darkWalnut, [-s * (leafW * HALF_FACTOR), halfH, 0]);
    addBox(pivot, [pCfg.trimW, dc.h, pCfg.trimD], ctx.mats.gold, [-s * (leafW - pCfg.trimInX), halfH, 0]);
    const ringX = -s * (leafW * pCfg.ringXFactor);
    addTorus(pivot, pCfg.ringGeo, ctx.mats.brightGold, [ringX, pCfg.ringY, -pCfg.ringZOff]);
    addTorus(pivot, pCfg.ringGeo, ctx.mats.brightGold, [ringX, pCfg.ringY, pCfg.ringZOff]);
    ctx.root.add(pivot);
  }
}

/**
 * Builds the twin marble & gold Holy Water Fonts ("Bình Nước Thánh") flanking the central portal
 * with sculpted Gothic plinth, gilded colonnettes, scalloped basin, raised Cross crest,
 * animated concentric water ripples, floating blessing motes, and interactive hitboxes.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildHolyWaterFonts(ctx) {
  const fCfg = NARTHEX_ORGAN_CONFIG.font;
  if (!ctx.holyWaterHitMeshes) ctx.holyWaterHitMeshes = [];
  if (!ctx.holyWaterRipples) ctx.holyWaterRipples = [];
  if (!ctx.holyWaterMotes) ctx.holyWaterMotes = [];

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3ec8e8,
    emissive: 0x1a7f9e,
    emissiveIntensity: 0.82,
    roughness: 0.08,
    metalness: 0.35
  });
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffeb99,
    transparent: true,
    opacity: 0.85
  });

  for (const side of SIDES) {
    const fontGroup = new THREE.Group();
    fontGroup.position.set(side * fCfg.x, 0, fCfg.z);
    const hitOpts = { userData: { isHolyWaterFont: true, side } };

    // 1. Two-tier octagonal marble & rose-marble plinth with golden torus collar
    addCylinder(fontGroup, [0.46, 0.52, 0.11, 8], ctx.mats.marbleRose, [0, 0.055, 0], null, null, hitOpts);
    addCylinder(fontGroup, fCfg.baseGeo, ctx.mats.marbleCream, [0, fCfg.baseY + 0.04, 0], null, null, hitOpts);
    addTorus(fontGroup, [0.34, 0.024, 10, 24], ctx.mats.brightGold, [0, 0.19, 0], [HALF_PI, 0, 0]);

    // 2. Central fluted column + 4 surrounding miniature gilded colonnettes
    addCylinder(fontGroup, [0.15, 0.19, 0.66, 12], ctx.mats.marbleCream, [0, fCfg.pedY, 0], null, null, hitOpts);
    addTorus(fontGroup, [0.18, 0.022, 10, 20], ctx.mats.brightGold, [0, 0.52, 0], [HALF_PI, 0, 0]);
    addTorus(fontGroup, [0.21, 0.025, 10, 20], ctx.mats.brightGold, [0, 0.82, 0], [HALF_PI, 0, 0]);
    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) / 2 + Math.PI / 4;
      addCylinder(
        fontGroup,
        [0.024, 0.024, 0.60, 8],
        ctx.mats.gold,
        [Math.cos(ang) * 0.21, fCfg.pedY, Math.sin(ang) * 0.21]
      );
    }

    // 3. Ornate scalloped double-rim Gothic basin & 8 golden shell bosses
    addCylinder(fontGroup, [0.43, 0.22, 0.14, 12], ctx.mats.marbleRose, [0, fCfg.bowlY - 0.08, 0], null, null, hitOpts);
    const bowlMesh = addCylinder(
      fontGroup,
      [0.49, 0.36, 0.22, 16],
      ctx.mats.marbleCream,
      [0, fCfg.bowlY + 0.02, 0],
      null,
      null,
      { castShadow: true, receiveShadow: true, ...hitOpts }
    );
    addTorus(fontGroup, [0.48, 0.028, 12, 28], ctx.mats.brightGold, [0, fCfg.waterY + 0.015, 0], [HALF_PI, 0, 0]);
    for (let b = 0; b < 8; b++) {
      const bAng = (b * TWO_PI) / 8;
      addSphere(
        fontGroup,
        [0.036, 10, 8],
        ctx.mats.brightGold,
        [Math.cos(bAng) * 0.47, fCfg.bowlY + 0.03, Math.sin(bAng) * 0.47],
        null,
        [1.2, 0.8, 1.2]
      );
    }

    // 4. Shimmering Holy Water disc + 2 animated concentric ripple rings + 3 floating blessing motes
    const waterMesh = addCircle(fontGroup, [0.43, 24], waterMat, [0, fCfg.waterY + 0.01, 0], [-HALF_PI, 0, 0], null, hitOpts);
    for (let r = 0; r < 2; r++) {
      const rippleMat = new THREE.MeshBasicMaterial({
        color: r === 0 ? 0x9ef3ff : 0xffe48f,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ripple = addRing(
        fontGroup,
        [0.10 + r * 0.11, 0.125 + r * 0.11, 28],
        rippleMat,
        [0, fCfg.waterY + 0.016 + r * 0.002, 0],
        [-HALF_PI, 0, 0]
      );
      ctx.holyWaterRipples.push({ mesh: ripple, mat: rippleMat, phase: r * 1.57 + (side > 0 ? 0.8 : 0) });
    }

    for (let m = 0; m < 3; m++) {
      const mAng = (m * TWO_PI) / 3 + (side > 0 ? 0.4 : 0);
      const mote = addSphere(
        fontGroup,
        [0.018, 8, 8],
        moteMat,
        [Math.cos(mAng) * 0.18, fCfg.waterY + 0.08 + m * 0.09, Math.sin(mAng) * 0.18]
      );
      ctx.holyWaterMotes.push({
        mesh: mote,
        baseX: Math.cos(mAng) * 0.18,
        baseZ: Math.sin(mAng) * 0.18,
        baseY: fCfg.waterY + 0.06,
        phase: m * 2.1 + (side > 0 ? 1.1 : 0)
      });
    }

    // 5. Rear Gothic arch stele crowned with a raised Golden Liturgical Cross & halo
    addBox(fontGroup, [0.34, 0.56, 0.06], ctx.mats.marbleRose, [0, fCfg.waterY + 0.26, 0.36], null, null, hitOpts);
    addBox(fontGroup, [0.38, 0.60, 0.04], ctx.mats.gold, [0, fCfg.waterY + 0.26, 0.38]);
    addCylinder(fontGroup, [0.16, 0.16, 0.05, 16], ctx.mats.brightGold, [0, fCfg.waterY + 0.62, 0.36], [HALF_PI, 0, 0]);
    addBox(fontGroup, [0.055, 0.32, 0.055], ctx.mats.brightGold, [0, fCfg.waterY + 0.64, 0.33], null, null, hitOpts);
    addBox(fontGroup, [0.22, 0.055, 0.055], ctx.mats.brightGold, [0, fCfg.waterY + 0.69, 0.33], null, null, hitOpts);

    if (ctx.textures?.softGlow) {
      addGlowSprite(fontGroup, ctx.textures.softGlow, 0x8deeff, 0.42, 0.95, [0, fCfg.waterY + 0.18, 0]);
      addGlowSprite(fontGroup, ctx.textures.softGlow, 0xffdf80, 0.48, 0.68, [0, fCfg.waterY + 0.65, 0.31]);
    }

    // Invisible generous click hitbox for easy raycast interaction
    const hitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const hitBox = addCylinder(fontGroup, [0.58, 0.58, 1.85, 12], hitBoxMat, [0, 0.92, 0], null, null, hitOpts);
    ctx.holyWaterHitMeshes.push(bowlMesh, waterMesh, hitBox);

    ctx.root.add(fontGroup);
  }
}

/**
 * Builds the elevated Choir Loft balcony, balustrade, and interior Rose Window.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} rearZ - Rear wall Z position
 */
function buildChoirLoftBalcony(ctx, rearZ) {
  const cfg = NARTHEX_ORGAN_CONFIG;
  const lCfg = cfg.loft;
  addBox(ctx.root, lCfg.slabGeo, ctx.mats.stoneWarm, lCfg.slabPos);
  addBox(ctx.root, lCfg.frontTrimGeo, ctx.mats.gold, lCfg.frontTrimPos);
  for (const cx of lCfg.colXs) {
    addCylinder(ctx.root, lCfg.colGeo, ctx.mats.marbleCream, [cx, lCfg.colY, lCfg.colZ]);
  }
  addBox(ctx.root, lCfg.railTopGeo, ctx.mats.gold, lCfg.railTopPos);
  for (let bx = -lCfg.balSpanX; bx <= lCfg.balSpanX; bx += lCfg.balStepX) {
    addCylinder(ctx.root, lCfg.balGeo, ctx.mats.marbleCream, [bx, lCfg.balY, lCfg.balZ]);
  }
  buildRoseWindow(ctx, 0, cfg.extRoseY, rearZ - lCfg.intRoseZOff, Math.PI, cfg.extRoseR, ctx.textures.roseRoyal);
}

/**
 * Builds the 34-pipe split-tower Grand Pipe Organ ("Đại Phong Cầm") on the Choir Loft.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildGrandPipeOrgan(ctx) {
  const oCfg = NARTHEX_ORGAN_CONFIG.organ;
  for (const side of SIDES) {
    const organTower = new THREE.Group();
    organTower.position.set(side * oCfg.towerX, oCfg.towerY, oCfg.towerZ);
    addBox(organTower, oCfg.caseGeo, ctx.mats.darkWalnut, [0, oCfg.caseY, 0]);
    addBox(organTower, oCfg.crownGeo, ctx.mats.gold, [0, oCfg.crownY, 0]);
    for (let p = 0; p < oCfg.pipeCount; p++) {
      const norm = 1 - Math.abs(p - oCfg.pipeCenterIdx) / oCfg.pipeDivisor;
      const pipeH = oCfg.pipeBaseH + norm * oCfg.pipeSpanH;
      const pipeR = oCfg.pipeBaseR + norm * oCfg.pipeSpanR;
      addCylinder(organTower, [pipeR, pipeR, pipeH, oCfg.pipeSeg], ctx.mats.brightGold,
        [oCfg.pipeStartX + p * oCfg.pipeStepX, oCfg.pipeBaseY + pipeH * HALF_FACTOR, oCfg.pipeZ]);
    }
    ctx.root.add(organTower);
  }
  addBox(ctx.root, oCfg.positivGeo, ctx.mats.darkWalnut, oCfg.positivPos);
  for (let p = 0; p < oCfg.posPipeCount; p++) {
    const norm = 1 - Math.abs(p - oCfg.posPipeCenterIdx) / oCfg.posPipeDivisor;
    const ph = oCfg.posPipeBaseH + norm * oCfg.posPipeSpanH;
    addCylinder(ctx.root, [oCfg.posPipeR, oCfg.posPipeR, ph, oCfg.posPipeSeg], ctx.mats.gold,
      [oCfg.posPipeStartX + p * oCfg.posPipeStepX, oCfg.posPipeBaseY + ph * HALF_FACTOR, oCfg.posPipeZ]);
  }
}

/**
 * Builds the Rear Narthex wall, open Triple Portals, Exterior Bell Towers,
 * Holy Water Fonts, Choir Loft Balcony, and Giant Pipe Organ.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildRearNarthexChoirLoftAndOrgan(ctx) {
  const cfg = NARTHEX_ORGAN_CONFIG;
  const rearZ = cfg.rearZ;
  buildRearWallAndPiers(ctx);
  buildRoseWindow(ctx, 0, cfg.extRoseY, rearZ + cfg.extRoseZOff, 0, cfg.extRoseR, ctx.textures.roseRoyal);
  buildTwinGothicBellTowersAndExteriorFacade(ctx, rearZ);
  for (const dc of cfg.doors) {
    buildPortalArchAndWimperg(ctx, dc, rearZ);
    buildPortalDoorLeaves(ctx, dc, rearZ);
  }
  buildHolyWaterFonts(ctx);
  buildChoirLoftBalcony(ctx, rearZ);
  buildGrandPipeOrgan(ctx);
}

/**
 * Builds the strike event schedule for midnight or regular canonical hours.
 */
function buildHourlyBellStrikeEvents(isMidnight, b) {
  const strikeEvents = [];
  if (isMidnight) {
    for (let i = 0; i < b.midnightChimeTimes.length; i++) {
      strikeEvents.push({
        time: b.midnightChimeTimes[i], kind: 'chime', freq: b.chimeFreq,
        subFreq: b.chimeSubFreq, amp: b.chimeAmp, decay: b.chimeDecay, bellIdx: i % b.bellModulo
      });
    }
    for (let i = 0; i < b.midnightTollCount; i++) {
      strikeEvents.push({
        time: b.midnightFirstToll + i * b.midnightTollInterval, kind: 'toll',
        tollIndex: i + 1, totalTolls: b.midnightTollCount, freq: b.tollFreq,
        subFreq: b.tollSubFreq, amp: b.midnightTollAmp, decay: b.midnightTollDecay, bellIdx: -1
      });
    }
  } else {
    for (let i = 0; i < b.hourlyTollCount; i++) {
      strikeEvents.push({
        time: b.hourlyFirstToll + i * b.hourlyTollInterval, kind: 'toll',
        tollIndex: i + 1, totalTolls: b.hourlyTollCount, freq: b.tollFreq,
        subFreq: b.tollSubFreq, amp: b.hourlyTollAmp, decay: b.hourlyTollDecay, bellIdx: -1
      });
    }
  }
  return strikeEvents;
}

/**
 * Triggers the hourly or midnight cathedral bell peal and notifies listeners.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} hour - Canonical hour (0..23)
 * @param {number} [elapsedSec=0] - Elapsed runtime seconds
 * @returns {object} Bell ring state
 */
export function triggerHourlyBellRing(ctx, hour, elapsedSec = 0) {
  const b = ANIMATOR_CONFIG.bell;
  const normHour = ((Math.floor(hour) % b.hoursInDay) + b.hoursInDay) % b.hoursInDay;
  const strikeCount = normHour % b.hoursInHalfDay === 0 ? b.hoursInHalfDay : normHour % b.hoursInHalfDay;
  const isMidnight = normHour === 0;
  const isAngelus = b.angelusHours.includes(normHour);
  const strikeEvents = buildHourlyBellStrikeEvents(isMidnight, b);
  const mode = isMidnight ? 'midnight' : 'hourly';

  ctx.bellRingState = {
    active: true, mode, hour: normHour, strikeCount, isAngelus,
    startedAtElapsed: elapsedSec,
    lastStrikeRelTime: strikeEvents[strikeEvents.length - 1].time,
    totalDuration: isMidnight ? b.midnightDuration : b.hourlyDuration,
    strikeEvents, lastTriggeredEventIdx: -1,
    lastTriggeredStrikeAt: elapsedSec, lastTriggeredKind: 'toll'
  };
  ctx.dayNightState.bellRinging = true;
  ctx.dayNightState.bellMode = mode;
  ctx.dayNightState.bellHour = normHour;
  if (typeof ctx.onHourlyBellTrigger === 'function') {
    ctx.onHourlyBellTrigger(normHour, ctx.bellRingState);
  }
  return ctx.bellRingState;
}

/**
 * Triggers the 5-strike solemn pre-Mass bell tolling sequence.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} [elapsedSec=0] - Elapsed runtime seconds
 * @returns {object} Bell ring state
 */
export function triggerPreMassBellRing(ctx, elapsedSec = 0) {
  const b = ANIMATOR_CONFIG.bell;
  const strikeEvents = [];
  for (let i = 0; i < b.preMassStrikeCount; i++) {
    strikeEvents.push({
      time: b.preMassFirstToll + i * b.preMassInterval, kind: 'toll',
      tollIndex: i + 1, totalTolls: b.preMassStrikeCount, freq: b.tollFreq,
      subFreq: b.tollSubFreq, amp: b.preMassAmp, decay: b.preMassDecay, bellIdx: -1
    });
  }
  const curHour = Math.floor(ctx.dayNightState.clockSolarHour || b.defaultSolarHour) % b.hoursInDay;
  ctx.bellRingState = {
    active: true, mode: 'pre_mass', hour: curHour, strikeCount: b.preMassStrikeCount,
    isAngelus: false, startedAtElapsed: elapsedSec,
    lastStrikeRelTime: b.preMassFirstToll + (b.preMassStrikeCount - 1) * b.preMassInterval,
    totalDuration: b.preMassDuration, strikeEvents,
    lastTriggeredEventIdx: -1, lastTriggeredStrikeAt: elapsedSec, lastTriggeredKind: 'toll'
  };
  ctx.dayNightState.bellRinging = true;
  ctx.dayNightState.bellMode = 'pre_mass';
  ctx.dayNightState.bellHour = curHour;
  if (typeof ctx.onHourlyBellTrigger === 'function') {
    ctx.onHourlyBellTrigger(curHour, ctx.bellRingState);
  }
  return ctx.bellRingState;
}

/**
 * Stops any active bell ringing sequence immediately.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function stopBellRing(ctx) {
  if (ctx.bellRingState) ctx.bellRingState.active = false;
  ctx.dayNightState.bellRinging = false;
}

/**
 * Smoothly damps all tower bells back to their resting vertical orientation.
 */
function dampBellsToRest(ctx, dt, bCfg) {
  const damp = Math.min(1, dt * bCfg.restDampRate);
  for (let i = 0; i < ctx.towerBells.length; i++) {
    const b = ctx.towerBells[i];
    b.pivotGroup.rotation.z += (0 - b.pivotGroup.rotation.z) * damp;
    b.pivotGroup.rotation.x += (0 - b.pivotGroup.rotation.x) * damp;
    b.clapperPivot.rotation.z += (0 - b.clapperPivot.rotation.z) * damp;
    b.clapperPivot.rotation.x += (0 - b.clapperPivot.rotation.x) * damp;
    b.shellGroup.rotation.set(0, 0, 0);
    b.shellGroup.position.set(0, 0, 0);
    b.shellGroup.scale.set(1, 1, 1);
  }
}

/**
 * Applies pendulum swing, clapper snap, and metallic shell tremor to tower bells.
 */
function applyActiveBellKinematics(ctx, relT, elapsedSec, st, bCfg) {
  let swingEnv = 1.0;
  if (relT < bCfg.rampUpSec) {
    const u = Math.max(0, relT / bCfg.rampUpSec);
    swingEnv = u * u * (SMOOTHSTEP_C1 - SMOOTHSTEP_C2 * u);
  } else if (relT > st.lastStrikeRelTime + bCfg.ringDownLeadSec) {
    const ringDownSpan = Math.max(bCfg.minRingDownSpan, st.totalDuration - (st.lastStrikeRelTime + bCfg.ringDownLeadSec));
    const u = Math.min(1, (relT - (st.lastStrikeRelTime + bCfg.ringDownLeadSec)) / ringDownSpan);
    swingEnv = Math.pow(1 - u, bCfg.ringDownExp);
  }
  const dtStrike = Math.max(0, elapsedSec - st.lastTriggeredStrikeAt);
  const vibEnv = dtStrike < bCfg.strikeVibWindow ? Math.exp(-dtStrike * bCfg.strikeVibDecay) * bCfg.strikeVibAmp : 0;
  const vibSin = Math.sin(dtStrike * bCfg.vibFreqSin) * vibEnv;
  const vibCos = Math.cos(dtStrike * bCfg.vibFreqCos) * vibEnv;
  const omega = TWO_PI / bCfg.pendulumPeriod;

  for (let i = 0; i < ctx.towerBells.length; i++) {
    const b = ctx.towerBells[i];
    const phase = (b.archSide < 0 ? 0 : Math.PI) + (b.towerSide < 0 ? 0 : bCfg.towerPhaseOff);
    b.pivotGroup.rotation.z = Math.sin(relT * omega + phase) * bCfg.yokeSwingZ * swingEnv;
    b.pivotGroup.rotation.x = Math.cos(relT * omega + phase) * bCfg.yokeSwingX * swingEnv;
    const clapRaw = Math.sin(relT * omega + phase - bCfg.clapPhaseLag);
    const clapSnap = Math.sign(clapRaw) * Math.pow(Math.abs(clapRaw), bCfg.clapPow);
    b.clapperPivot.rotation.z = (clapSnap * bCfg.clapSwingZ + vibSin * bCfg.clapVibZ) * swingEnv;
    b.clapperPivot.rotation.x = (Math.cos(relT * omega + phase - bCfg.clapPhaseLag) * bCfg.clapSwingX + vibCos * bCfg.clapVibX) * swingEnv;
    b.shellGroup.rotation.set(vibCos * bCfg.shellRotX, 0, vibSin * bCfg.shellRotZ);
    b.shellGroup.position.set(vibSin * bCfg.shellPosX, 0, vibCos * bCfg.shellPosZ);
    const radialPulse = 1 + vibSin * bCfg.shellPulseR;
    b.shellGroup.scale.set(radialPulse, 1 - vibSin * bCfg.shellPulseY, radialPulse);
  }
  for (let i = 0; i < ctx.belfryGlows.length; i++) {
    const bg = ctx.belfryGlows[i];
    const glowScale = bg.baseScale + vibEnv * bCfg.glowVibScale + swingEnv * bCfg.glowSwingScale;
    bg.sprite.scale.set(glowScale, glowScale, 1);
    bg.sprite.material.opacity = Math.min(1.0, bg.baseOpacity + vibEnv * bCfg.glowVibOp);
  }
}

/**
 * Updates the 6 bell tower clock hands and swings the 3D bronze bells when active.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} elapsedSec - Elapsed runtime seconds
 * @param {number} dt - Frame delta seconds
 */
export function updateTowerBellsAnimation(ctx, elapsedSec, dt) {
  const bCfg = ANIMATOR_CONFIG.bell;
  if (ctx.clockHandSets && ctx.clockHandSets.length > 0) {
    const cHour = typeof ctx.dayNightState.clockSolarHour === 'number'
      ? ctx.dayNightState.clockSolarHour
      : ctx.dayNightState.solarHour || bCfg.defaultSolarHour;
    const minRotZ = -(cHour - Math.floor(cHour)) * TWO_PI;
    const hourRotZ = -((cHour % bCfg.hoursInHalfDay) / bCfg.hoursInHalfDay) * TWO_PI;
    for (let i = 0; i < ctx.clockHandSets.length; i++) {
      ctx.clockHandSets[i].minuteHandPivot.rotation.z = minRotZ;
      ctx.clockHandSets[i].hourHandPivot.rotation.z = hourRotZ;
    }
  }
  const st = ctx.bellRingState;
  if (!st || !st.active) {
    dampBellsToRest(ctx, dt, bCfg);
    return;
  }
  const relT = elapsedSec - st.startedAtElapsed;
  if (relT > st.totalDuration) {
    st.active = false;
    ctx.dayNightState.bellRinging = false;
    return;
  }
  for (let i = st.lastTriggeredEventIdx + 1; i < st.strikeEvents.length; i++) {
    const ev = st.strikeEvents[i];
    if (relT < ev.time) break;
    st.lastTriggeredEventIdx = i;
    st.lastTriggeredStrikeAt = elapsedSec;
    st.lastTriggeredKind = ev.kind;
    if (typeof ctx.onBellStrike === 'function') ctx.onBellStrike(ev, st);
  }
  applyActiveBellKinematics(ctx, relT, elapsedSec, st, bCfg);
}
