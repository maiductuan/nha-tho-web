/**
 * Double-aisle Gothic arcade pillars, stained-glass lancet windows, 14 Stations
 * of the Cross, upper triforium galleries, clerestory, and pointed ribbed vaults.
 *
 * @module public/js/cathedral/nave-arcade
 */

import * as THREE from 'three';
import {
  PILLAR_LANCET_CONFIG,
  NAVE_ARCADE_CONFIG
} from '../config/cathedral-config.js';
import {
  batchStaticGroup,
  addBox,
  addCylinder,
  addCone,
  addSphere,
  addPlane,
  addCircle,
  addRing
} from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const HALF_FACTOR = 0.5;
const SIDES = [-1, 1];
const STATION_PAD_LEN = 2;

/**
 * Builds a clustered Gothic stone & marble pillar with engaged colonnettes and gilded capital.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} x - World X coordinate
 * @param {number} z - World Z coordinate
 * @param {number} [height] - Total pillar height in meters
 * @param {number} [radius] - Core shaft radius in meters
 * @returns {THREE.Group} Pillar group
 */
export function buildClusteredGothicPillar(
  ctx,
  x,
  z,
  height = PILLAR_LANCET_CONFIG.defaultHeight,
  radius = PILLAR_LANCET_CONFIG.defaultRadius
) {
  const cfg = PILLAR_LANCET_CONFIG;
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const baseW = radius * cfg.base1Scale;
  addBox(g, [baseW, cfg.base1H, baseW], ctx.mats.marbleCream, [0, cfg.base1Y, 0], null, null, { receiveShadow: true });
  addCylinder(g, [radius * cfg.base2TopScale, radius * cfg.base2BotScale, cfg.base2H, cfg.base2Seg], ctx.mats.stoneLight, [0, cfg.base2Y, 0]);
  addCylinder(g, [radius * cfg.ringLowScale, radius * cfg.ringLowScale, cfg.ringLowH, cfg.ringLowSeg], ctx.mats.gold, [0, cfg.ringLowY, 0]);

  const shaftH = height - cfg.shaftSubH;
  const shaftMidY = cfg.shaftBaseY + shaftH * HALF_FACTOR;
  addCylinder(
    g,
    [radius * cfg.coreTopScale, radius * cfg.coreBotScale, shaftH, cfg.coreSeg],
    ctx.mats.stoneLight,
    [0, shaftMidY, 0],
    null,
    null,
    { castShadow: true, receiveShadow: true }
  );

  const off = radius * cfg.subOffsetScale;
  const subOffsets = [[off, 0], [-off, 0], [0, off], [0, -off]];
  for (const [ox, oz] of subOffsets) {
    addCylinder(
      g,
      [radius * cfg.subTopScale, radius * cfg.subBotScale, shaftH, cfg.subSeg],
      ctx.mats.marbleCream,
      [ox, shaftMidY, oz]
    );
  }

  addCylinder(g, [radius * cfg.midBandScale, radius * cfg.midBandScale, cfg.midBandH, cfg.ringLowSeg], ctx.mats.gold, [0, height * cfg.midBandYFactor, 0]);
  addCylinder(g, [radius * cfg.capTopScale, radius * cfg.capBotScale, cfg.capH, cfg.base2Seg], ctx.mats.gold, [0, height - cfg.capSubY, 0]);
  addBox(g, [baseW, cfg.abacusH, baseW], ctx.mats.stoneLight, [0, height + cfg.abacusAddY, 0]);

  batchStaticGroup(ctx, g);
  return g;
}

/**
 * Builds an illuminated Gothic stained-glass lancet window with pointed arch crown.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} x - World X coordinate
 * @param {number} y - World Y coordinate
 * @param {number} z - World Z coordinate
 * @param {number} rotY - Y-axis rotation in radians
 * @param {number} width - Pane width
 * @param {number} height - Pane height
 * @param {THREE.Texture} glassTex - Stained-glass procedural texture
 */
export function buildStainedLancetWindow(ctx, x, y, z, rotY, width, height, glassTex) {
  const lCfg = PILLAR_LANCET_CONFIG.lancet;
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;

  addBox(wg, [width + lCfg.framePad, height + lCfg.framePad, lCfg.frameDepth], ctx.mats.gold);

  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    emissiveMap: glassTex,
    emissive: lCfg.emissive,
    emissiveIntensity: lCfg.emissiveIntensity,
    roughness: lCfg.roughness
  });
  addPlane(wg, [width, height], glassMat, [0, 0, lCfg.paneZ]);
  addCircle(wg, [width * lCfg.crownRadiusScale, lCfg.crownSeg], glassMat, [0, height * HALF_FACTOR, lCfg.crownZ]);
  addRing(
    wg,
    [width * lCfg.ringInnerScale, width * lCfg.ringOuterScale, lCfg.ringSeg],
    ctx.mats.gold,
    [0, height * HALF_FACTOR, lCfg.ringZ]
  );

  ctx.root.add(wg);
}

/**
 * Builds a single framed Station of the Cross ("Chặng Đàng Thánh Giá") painting on the outer aisle wall.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.TextureLoader} stationTexLoader - TextureLoader instance
 * @param {number} wallX - Outer wall X position
 * @param {number} side - Side sign (-1 left, +1 right)
 * @param {number} bz - Bay Z position
 * @param {number} idx - Bay index (0..6)
 */
function buildStationOfTheCross(ctx, stationTexLoader, wallX, side, bz, idx) {
  const cfg = NAVE_ARCADE_CONFIG;
  const stCfg = cfg.station;
  const stationNum = side === -1 ? idx + 1 : cfg.rightStationBase + (cfg.rightStationMaxIdx - idx);
  const stationCode = String(stationNum).padStart(STATION_PAD_LEN, '0');
  const stTex = stationTexLoader.load(`/img/stations/station_${stationCode}.jpg?v=20261103stations`);
  stTex.colorSpace = THREE.SRGBColorSpace;
  stTex.anisotropy = cfg.stationAnisotropy;

  const stArtMat = new THREE.MeshStandardMaterial({
    map: stTex,
    roughness: stCfg.roughness,
    metalness: stCfg.metalness,
    emissive: stCfg.emissive,
    emissiveMap: stTex,
    emissiveIntensity: stCfg.emissiveIntensity
  });

  const stGroup = new THREE.Group();
  stGroup.position.set(wallX - side * stCfg.inOffX, stCfg.y, bz);
  stGroup.rotation.y = side === -1 ? HALF_PI : -HALF_PI;

  addBox(stGroup, stCfg.frameGeo, ctx.mats.gold);
  addBox(stGroup, stCfg.panelGeo, ctx.mats.darkWalnut);
  addBox(stGroup, stCfg.crossVGeo, ctx.mats.brightGold, [0, stCfg.crossVY, 0]);
  addBox(stGroup, stCfg.crossHGeo, ctx.mats.brightGold, [0, stCfg.crossHY, 0]);
  addPlane(stGroup, stCfg.canvasGeo, stArtMat, [0, 0, stCfg.canvasZ]);

  batchStaticGroup(ctx, stGroup);
}

/**
 * Builds the 7 outer-wall bays on one side (pilasters, exterior buttresses, lancets, and Stations).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Texture[]} glassList - Stained-glass textures
 * @param {THREE.TextureLoader} stationTexLoader - TextureLoader for Stations
 * @param {number} wallX - Outer wall X position
 * @param {number} side - Side sign (-1 or +1)
 */
function buildOuterSideWallBays(ctx, glassList, stationTexLoader, wallX, side) {
  const cfg = NAVE_ARCADE_CONFIG;
  cfg.bayZ.forEach((bz, idx) => {
    const pilZ = bz + cfg.pilasterZOff;
    addBox(ctx.root, cfg.pilasterGeo, ctx.mats.stoneWarm, [wallX - side * cfg.pilasterXOff, cfg.pilasterY, pilZ]);
    addBox(ctx.root, cfg.extButtressGeo, ctx.mats.stoneLight, [wallX + side * cfg.extButtressXOff, cfg.extButtressY, pilZ]);
    addCone(
      ctx.root,
      cfg.extButtressCapGeo,
      ctx.mats.gold,
      [wallX + side * cfg.extButtressXOff, cfg.extButtressCapY, pilZ],
      [0, QUARTER_PI, 0]
    );

    const tex = glassList[(idx + (side === 1 ? 2 : 0)) % glassList.length];
    const inRot = side === -1 ? HALF_PI : -HALF_PI;
    buildStainedLancetWindow(ctx, wallX - side * cfg.outerWinOffX, cfg.outerWinY, bz, inRot, cfg.outerWinW, cfg.outerWinH, tex);
    buildStainedLancetWindow(ctx, wallX + side * cfg.outerWinOffX, cfg.outerWinY, bz, -inRot, cfg.outerWinW, cfg.outerWinH, tex);

    buildStationOfTheCross(ctx, stationTexLoader, wallX, side, bz, idx);
  });
}

/**
 * Builds outer basilica side walls, side-aisle pitched roofs, ceilings, and transverse ribs.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Texture[]} glassList - Stained-glass textures
 * @param {THREE.TextureLoader} stationTexLoader - TextureLoader for Stations
 */
function buildOuterSideWallsAndAisleCeilings(ctx, glassList, stationTexLoader) {
  const cfg = NAVE_ARCADE_CONFIG;
  const cCfg = cfg.sideAisleCeil;

  for (const side of SIDES) {
    const wallX = side * cfg.outerWallX;
    addBox(ctx.root, cfg.naveOuterWallGeo, ctx.mats.wallRich, [wallX, cfg.naveOuterWallPos[1], cfg.naveOuterWallPos[2]], null, null, { receiveShadow: true });
    addBox(ctx.root, cfg.choirOuterWallGeo, ctx.mats.wallRich, [wallX, cfg.choirOuterWallPos[1], cfg.choirOuterWallPos[2]]);

    buildOuterSideWallBays(ctx, glassList, stationTexLoader, wallX, side);

    addBox(ctx.root, cCfg.extCorniceGeo, ctx.mats.stoneLight, [wallX + side * cCfg.extCorniceOffX, cCfg.extCorniceY, cCfg.naveZ]);
    addBox(ctx.root, cCfg.roofSlopeGeo, ctx.mats.roofSlate, [side * cCfg.roofSlopeX, cCfg.roofSlopeY, cCfg.naveZ], [0, 0, -side * cCfg.roofSlopeRotZ]);
    addBox(ctx.root, cCfg.ceilGeo, ctx.mats.vaultCream, [side * cCfg.ceilX, cCfg.ceilY, cCfg.naveZ]);
    addBox(ctx.root, cCfg.choirCeilGeo, ctx.mats.vaultCream, [side * cCfg.ceilX, cCfg.ceilY, cCfg.choirZ]);
    addBox(ctx.root, cCfg.choirRoofGeo, ctx.mats.roofSlate, [side * cCfg.roofSlopeX, cCfg.roofSlopeY, cCfg.choirZ], [0, 0, -side * cCfg.roofSlopeRotZ]);
    addBox(ctx.root, cCfg.choirEndWallGeo, ctx.mats.wallRich, [side * cCfg.ceilX, cCfg.choirEndWallY, cCfg.choirEndWallZ]);

    const endGlass = side === -1 ? ctx.textures.glassMarian : ctx.textures.glassAmber;
    buildStainedLancetWindow(ctx, side * cCfg.ceilX, cCfg.choirWinY, cCfg.choirWinZ, 0, cCfg.choirWinW, cCfg.choirWinH, endGlass);

    for (const rz of cCfg.ribZs) {
      addBox(ctx.root, cCfg.ribGeo, ctx.mats.gold, [side * cCfg.ceilX, cCfg.ribY, rz]);
    }
  }
}

/**
 * Builds a single upper arcade bay (arch spandrel, triforium gallery balustrade, and clerestory window).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} px - Arcade X position
 * @param {number} side - Side sign (-1 or +1)
 * @param {number} z1 - Bay start Z
 * @param {number} z2 - Bay end Z
 * @param {THREE.Texture} cTex - Clerestory stained-glass texture
 */
function buildSingleArcadeBay(ctx, px, side, z1, z2, cTex) {
  const aCfg = NAVE_ARCADE_CONFIG.arcade;
  const midZ = (z1 + z2) * HALF_FACTOR;
  const span = Math.abs(z2 - z1) + aCfg.spanPad;

  addBox(ctx.root, [aCfg.archBeamW, aCfg.archBeamH, span], ctx.mats.stoneWarm, [px, aCfg.archBeamY, midZ]);

  for (const dir of SIDES) {
    addBox(
      ctx.root,
      [aCfg.archLegW, aCfg.archLegH, span * aCfg.archLegSpanScale],
      ctx.mats.gold,
      [px, aCfg.archLegY, midZ + dir * span * aCfg.archLegZScale],
      [dir * aCfg.archLegRotX, 0, 0]
    );
  }

  addBox(ctx.root, [aCfg.triforiumWallW, aCfg.triforiumWallH, span], ctx.mats.wallRich, [px + side * aCfg.triforiumWallOffX, aCfg.triforiumWallY, midZ]);
  addBox(ctx.root, [aCfg.triforiumTopW, aCfg.triforiumTopH, span], ctx.mats.gold, [px, aCfg.triforiumTopY, midZ]);

  const balCount = Math.max(2, Math.round(span / aCfg.balDivisor));
  for (let k = 0; k < balCount; k++) {
    const bz = midZ + (k / (balCount - 1) - HALF_FACTOR) * (span - aCfg.balMargin);
    addCylinder(ctx.root, aCfg.balGeo, ctx.mats.marbleCream, [px - side * aCfg.balOffX, aCfg.balY, bz]);
  }

  addBox(ctx.root, [aCfg.clerestoryWallW, aCfg.clerestoryWallH, span], ctx.mats.wallRich, [px, aCfg.clerestoryWallY, midZ]);

  if (span >= aCfg.minWinSpan) {
    buildStainedLancetWindow(
      ctx,
      px - side * aCfg.winOffX,
      aCfg.winY,
      midZ,
      side === -1 ? HALF_PI : -HALF_PI,
      aCfg.winW,
      aCfg.winH,
      cTex
    );
  }
}

/**
 * Builds the inner nave and sanctuary arcade pillar rows and upper clerestory bays.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Texture[]} glassList - Stained-glass textures
 */
function buildNaveAndSanctuaryArcades(ctx, glassList) {
  const aCfg = NAVE_ARCADE_CONFIG.arcade;
  const pH = PILLAR_LANCET_CONFIG.defaultHeight;

  for (const side of SIDES) {
    const px = side * aCfg.pillarX;
    aCfg.navePillarZ.forEach((pz, idx) => {
      if (idx < aCfg.navePillarZ.length - 1) {
        const radius = idx === 0 ? aCfg.crossingPierR : aCfg.navePierR;
        buildClusteredGothicPillar(ctx, px, pz, pH, radius);
        const cTex = glassList[(idx + 1) % glassList.length];
        buildSingleArcadeBay(ctx, px, side, pz, aCfg.navePillarZ[idx + 1], cTex);
      }
    });

    for (const sp of aCfg.sanctPillars) {
      buildClusteredGothicPillar(ctx, px, sp.z, pH, sp.r);
    }
    for (const sb of aCfg.sanctBays) {
      buildSingleArcadeBay(ctx, px, side, sb.z1, sb.z2, ctx.textures[sb.tex]);
    }
  }
}

/**
 * Builds the pointed Gothic ribbed vault ceilings and exterior slate roofs over the Nave and Sanctuary.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildNaveAndSanctuaryVaults(ctx) {
  const aCfg = NAVE_ARCADE_CONFIG.arcade;
  const vCfg = NAVE_ARCADE_CONFIG.vault;

  for (const side of SIDES) {
    const rot = [0, 0, -side * vCfg.pitchAngle];
    addBox(ctx.root, [vCfg.slopeWidth, vCfg.slopeThick, vCfg.naveLen], ctx.mats.vaultAzure, [side * vCfg.slopeX, vCfg.slopeY, vCfg.naveMidZ], rot);
    addBox(ctx.root, [vCfg.slopeWidth + vCfg.extRoofAddW, vCfg.extRoofThick, vCfg.naveLen + vCfg.extRoofAddL], ctx.mats.roofSlate, [side * vCfg.extRoofX, vCfg.extRoofY, vCfg.naveMidZ], rot);
    addBox(ctx.root, [vCfg.slopeWidth, vCfg.slopeThick, vCfg.sanctVaultLen], ctx.mats.vaultAzure, [side * vCfg.slopeX, vCfg.slopeY, vCfg.sanctVaultMidZ], rot);
    addBox(ctx.root, [vCfg.slopeWidth + vCfg.extRoofAddW, vCfg.extRoofThick, vCfg.sanctVaultLen + vCfg.extRoofAddL], ctx.mats.roofSlate, [side * vCfg.extRoofX, vCfg.extRoofY, vCfg.sanctVaultMidZ], rot);
  }

  addBox(ctx.root, [...vCfg.ridgeRibSize, vCfg.naveLen], ctx.mats.gold, [0, vCfg.ridgeRibY, vCfg.naveMidZ]);
  addBox(ctx.root, [...vCfg.ridgeRibSize, vCfg.sanctVaultLen], ctx.mats.gold, [0, vCfg.ridgeRibY, vCfg.sanctVaultMidZ]);

  aCfg.navePillarZ.forEach((pz, idx) => {
    for (const side of SIDES) {
      addBox(ctx.root, vCfg.ribGeo, ctx.mats.gold, [side * vCfg.slopeX, vCfg.ribY, pz], [0, 0, -side * vCfg.pitchAngle]);
    }
    addSphere(ctx.root, vCfg.bossGeo, ctx.mats.brightGold, [0, vCfg.bossY, pz]);
    if (idx < aCfg.navePillarZ.length - 1) {
      const midZ = (pz + aCfg.navePillarZ[idx + 1]) * HALF_FACTOR;
      addSphere(ctx.root, vCfg.centerBossGeo, ctx.mats.brightGold, [0, vCfg.centerBossY, midZ]);
    }
  });

  for (const sz of vCfg.sanctRibZs) {
    for (const side of SIDES) {
      addBox(ctx.root, vCfg.ribGeo, ctx.mats.gold, [side * vCfg.slopeX, vCfg.ribY, sz], [0, 0, -side * vCfg.pitchAngle]);
    }
  }
}

/**
 * Orchestrates construction of the double-aisle Gothic arcade, side aisles,Stations of the Cross,
 * triforium, clerestory windows, and pointed ribbed vaults.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildDoubleAisleGothicArcadeAndVaults(ctx) {
  const glassList = [
    ctx.textures.glassAmber,
    ctx.textures.glassRose,
    ctx.textures.glassRoyal,
    ctx.textures.glassMarian,
    ctx.textures.glassEmerald
  ];
  const stationTexLoader = new THREE.TextureLoader();

  buildOuterSideWallsAndAisleCeilings(ctx, glassList, stationTexLoader);
  buildNaveAndSanctuaryArcades(ctx, glassList);
  buildNaveAndSanctuaryVaults(ctx);
}
