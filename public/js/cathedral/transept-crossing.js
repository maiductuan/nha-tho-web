/**
 * 26.8m Octagonal Crossing Dome, Rose Windows, and Left/Right Transept Chapels
 * (Đền Đức Mẹ Maria & Đền Thánh Cả Giuse).
 *
 * @module public/js/cathedral/transept-crossing
 */

import * as THREE from 'three';
import { TRANSEPT_CROSSING_CONFIG } from '../config/cathedral-config.js';
import {
  buildFlowerBouquet,
  addBox,
  addCylinder,
  addSphere,
  addTorus,
  addPlane,
  addCircle,
  addRing,
  addGlowSprite
} from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const EIGHTH_PI = Math.PI / 8;
const SIDES = [-1, 1];
const HALF_FACTOR = 0.5;

/**
 * Builds the solid crossing pendentive ring deck and gable arch walls at y = 17.5..20.0m.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildCrossingPendentivesAndGables(ctx) {
  const cfg = TRANSEPT_CROSSING_CONFIG;
  addRing(
    ctx.root,
    [cfg.drumRadius - cfg.pendentiveInnerSub, cfg.pendentiveOuterR, cfg.pendentiveSeg],
    ctx.mats.vaultAzure,
    [0, cfg.pendentiveY, cfg.domeZ],
    [HALF_PI, 0, 0]
  );

  for (const side of SIDES) {
    addBox(ctx.root, cfg.sideDeckGeo, ctx.mats.roofSlate, [side * cfg.sideDeckX, cfg.sideDeckY, cfg.domeZ]);
  }

  for (const gz of cfg.gableZs) {
    for (const side of SIDES) {
      addBox(
        ctx.root,
        cfg.gableSlopeGeo,
        ctx.mats.stoneWarm,
        [side * cfg.gableSlopeX, cfg.gableSlopeY, gz],
        [0, 0, -side * cfg.gableSlopeRotZ]
      );
    }
    addBox(ctx.root, cfg.gableApexGeo, ctx.mats.stoneWarm, [0, cfg.gableApexY, gz]);
  }
}

/**
 * Builds the 26.8m octagonal crossing drum, 8 stained-glass drum windows, and starry cupola vault.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildCrossingOctagonalDome(ctx) {
  const cfg = TRANSEPT_CROSSING_CONFIG;
  const r = cfg.drumRadius;
  const domeGroup = new THREE.Group();
  domeGroup.position.set(0, cfg.domeBaseY, cfg.domeZ);

  addTorus(domeGroup, [r + cfg.baseRingAddR, cfg.baseRingTube, cfg.baseRingRadSeg, cfg.baseRingTubSeg], ctx.mats.gold, null, [HALF_PI, 0, 0]);

  const drumMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.brickWall,
    color: cfg.drumColor,
    emissive: cfg.drumEmissive,
    emissiveIntensity: cfg.drumEmissiveInt,
    roughness: cfg.drumRoughness,
    side: THREE.DoubleSide
  });
  addCylinder(domeGroup, [r, r + cfg.drumBotAddR, cfg.drumH, cfg.drumSeg, 1, true], drumMat, [0, cfg.drumY, 0]);

  for (let i = 0; i < cfg.drumSeg; i++) {
    const ang = i * QUARTER_PI;
    const winR = r - cfg.drumWinInset;
    const wTex = i % 2 === 0 ? ctx.textures.glassRoyal : ctx.textures.glassAmber;
    const wMat = new THREE.MeshStandardMaterial({
      map: wTex,
      emissiveMap: wTex,
      emissive: cfg.drumWinEmissive,
      emissiveIntensity: cfg.drumWinEmissiveInt,
      roughness: cfg.drumWinRoughness
    });
    addPlane(domeGroup, cfg.drumWinSize, wMat, [Math.sin(ang) * winR, cfg.drumWinY, Math.cos(ang) * winR], [0, ang + Math.PI, 0]);

    const ribAng = ang + EIGHTH_PI;
    const ribR = r - cfg.drumRibInset;
    addCylinder(domeGroup, cfg.drumRibGeo, ctx.mats.gold, [Math.sin(ribAng) * ribR, cfg.drumWinY, Math.cos(ribAng) * ribR]);
  }

  addTorus(domeGroup, [r, cfg.upperRingTube, cfg.upperRingRadSeg, cfg.baseRingTubSeg], ctx.mats.brightGold, [0, cfg.upperRingY, 0], [HALF_PI, 0, 0]);
  addSphere(domeGroup, [r + cfg.cupolaAddR, cfg.cupolaWSeg, cfg.cupolaHSeg, 0, Math.PI * 2, 0, Math.PI * cfg.cupolaThetaFactor], ctx.mats.vaultAzure, [0, cfg.cupolaY, 0]);

  for (let i = 0; i < cfg.meridianCount; i++) {
    addTorus(domeGroup, [r - cfg.meridianSubR, cfg.meridianTube, cfg.meridianRadSeg, cfg.meridianTubSeg, Math.PI], ctx.mats.brightGold, [0, cfg.cupolaY, 0], [0, i * QUARTER_PI, 0]);
  }

  const oculusR = r * cfg.oculusYScale;
  addTorus(domeGroup, cfg.oculusRingGeo, ctx.mats.brightGold, [0, cfg.cupolaY + oculusR, 0], [HALF_PI, 0, 0]);
  const oculusMat = new THREE.MeshBasicMaterial({ color: cfg.oculusGlowColor, side: THREE.DoubleSide });
  addCircle(domeGroup, cfg.oculusGlowGeo, oculusMat, [0, cfg.oculusGlowBaseY + oculusR, 0], [HALF_PI, 0, 0]);

  ctx.root.add(domeGroup);
}

/**
 * Builds the walls, barrel ceiling, roof, rose window, and shrine for one transept arm.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} side - Side sign (-1 for Marian Chapel, +1 for St. Joseph Chapel)
 */
function buildTranseptWingEnclosure(ctx, side) {
  const cfg = TRANSEPT_CROSSING_CONFIG;
  const endX = side * cfg.endX;

  addBox(ctx.root, cfg.endWallGeo, ctx.mats.wallRich, [endX, cfg.endWallY, cfg.domeZ]);

  for (const wz of cfg.gableZs) {
    addBox(ctx.root, cfg.wingWallGeo, ctx.mats.wallRich, [side * cfg.wingWallX, cfg.wingWallY, wz]);
    addBox(ctx.root, cfg.aisleSpandrelGeo, ctx.mats.wallRich, [side * cfg.aisleSpandrelX, cfg.aisleSpandrelY, wz]);
    addBox(ctx.root, cfg.aisleBeamGeo, ctx.mats.gold, [side * cfg.aisleSpandrelX, cfg.aisleBeamY, wz]);
  }

  addBox(ctx.root, cfg.sideSpandrelGeo, ctx.mats.stoneWarm, [side * cfg.sideSpandrelX, cfg.sideSpandrelY, cfg.domeZ]);
  addBox(ctx.root, cfg.sideGoldGeo, ctx.mats.gold, [side * cfg.sideSpandrelX, cfg.sideGoldY, cfg.domeZ]);
  addBox(ctx.root, cfg.wingCeilGeo, ctx.mats.vaultAzure, [side * cfg.wingCeilX, cfg.wingCeilY, cfg.domeZ]);
  addBox(ctx.root, cfg.wingExtRoofGeo, ctx.mats.roofSlate, [side * cfg.wingExtRoofX, cfg.wingExtRoofY, cfg.domeZ]);

  const roseTex = side === -1 ? ctx.textures.roseMarian : ctx.textures.roseJoseph;
  buildRoseWindow(
    ctx,
    endX - side * cfg.roseInX,
    cfg.roseY,
    cfg.domeZ,
    side === -1 ? HALF_PI : -HALF_PI,
    cfg.roseRadius,
    roseTex
  );

  buildTranseptShrine(ctx, side, cfg.domeZ);
}

/**
 * Builds the 26.8m Octagonal Crossing Dome and both Transept Chapels.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildCrossingDomeAndTranseptChapels(ctx) {
  buildCrossingPendentivesAndGables(ctx);
  buildCrossingOctagonalDome(ctx);
  for (const side of SIDES) {
    buildTranseptWingEnclosure(ctx, side);
  }
}

/**
 * Builds a circular stained-glass Gothic Rose Window with golden torus rim and soft aura sprite.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} x - World X coordinate
 * @param {number} y - World Y coordinate
 * @param {number} z - World Z coordinate
 * @param {number} rotY - Y rotation in radians
 * @param {number} radius - Rose window radius
 * @param {THREE.Texture} roseTexture - Rose window procedural texture
 */
export function buildRoseWindow(ctx, x, y, z, rotY, radius, roseTexture) {
  const rCfg = TRANSEPT_CROSSING_CONFIG.roseWindow;
  const rg = new THREE.Group();
  rg.position.set(x, y, z);
  rg.rotation.y = rotY;

  addTorus(rg, [radius + rCfg.rimAddR, rCfg.rimTube, rCfg.rimRadSeg, rCfg.rimTubSeg], ctx.mats.gold);

  const glassMat = new THREE.MeshStandardMaterial({
    map: roseTexture,
    emissiveMap: roseTexture,
    emissive: rCfg.emissive,
    emissiveIntensity: rCfg.emissiveInt,
    transparent: true,
    roughness: rCfg.roughness
  });
  addCircle(rg, [radius, rCfg.discSeg], glassMat, [0, 0, rCfg.discZ]);
  addGlowSprite(rg, ctx.textures.softGlow, rCfg.auraColor, rCfg.auraOpacity, radius * rCfg.auraScale, [0, 0, rCfg.auraZ]);

  ctx.root.add(rg);
}

/**
 * Builds the 2.5D high-res statue cutout, halo sprite, and clickable veneration hitbox for a transept shrine.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} sg - Shrine group
 * @param {number} side - Side sign (-1 Mary, +1 Joseph)
 */
function buildShrineStatueAndHitbox(ctx, sg, side) {
  const sCfg = TRANSEPT_CROSSING_CONFIG.shrine;
  const statue = new THREE.Group();
  statue.position.set(...sCfg.statuePos);

  const texLoader = new THREE.TextureLoader();
  const statueUrl = side === -1 ? sCfg.maryUrl : sCfg.josephUrl;
  const statueTex = texLoader.load(statueUrl);
  statueTex.colorSpace = THREE.SRGBColorSpace;
  statueTex.anisotropy = sCfg.statueAnisotropy;

  const statueMat = new THREE.MeshStandardMaterial({
    map: statueTex,
    emissive: sCfg.statueEmissive,
    emissiveMap: statueTex,
    emissiveIntensity: sCfg.statueEmissiveInt,
    transparent: true,
    alphaTest: sCfg.statueAlphaTest,
    side: THREE.DoubleSide,
    roughness: sCfg.statueRoughness,
    metalness: sCfg.statueMetalness
  });

  const statueH = sCfg.statueH;
  const statueW = statueH * (side === -1 ? sCfg.maryAspect : sCfg.josephAspect);
  for (const dz of sCfg.layerZOffsets) {
    addPlane(statue, [statueW, statueH], statueMat, [0, statueH * HALF_FACTOR, dz]);
  }

  const glowCol = side === -1 ? sCfg.maryGlowColor : sCfg.josephGlowColor;
  addGlowSprite(statue, ctx.textures.softGlow, glowCol, sCfg.glowOpacity, sCfg.glowScale, sCfg.glowPos);
  sg.add(statue);

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const shrineHitBox = addBox(sg, sCfg.hitBoxGeo, hitMat, sCfg.hitBoxPos, null, null, {
    userData: { shrineType: side === -1 ? 'mary' : 'joseph' }
  });
  ctx.shrineHitMeshes.push(shrineHitBox);
}

/**
 * Builds the 2 kneeling cushions, floor halos, and flanking flower bouquets for a transept shrine.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} side - Side sign (-1 Mary, +1 Joseph)
 * @param {number} centerZ - Transept center Z
 */
function buildShrineKneelersAndBouquets(ctx, side, centerZ) {
  const sCfg = TRANSEPT_CROSSING_CONFIG.shrine;
  const kneelWX = side * sCfg.kneelX;
  const padMat = side === -1 ? ctx.mats.marianBlue : ctx.mats.crimsonVelvet;
  const haloCol = side === -1 ? sCfg.maryHaloColor : sCfg.josephHaloColor;

  for (const dz of sCfg.kneelZOffsets) {
    const kz = centerZ + dz;
    addBox(ctx.root, sCfg.kFrameGeo, ctx.mats.gold, [kneelWX, sCfg.kFrameY, kz]);
    addBox(ctx.root, sCfg.kPadGeo, padMat, [kneelWX, sCfg.kPadY, kz]);

    const haloMat = new THREE.MeshBasicMaterial({
      map: ctx.textures.softGlow,
      color: haloCol,
      transparent: true,
      opacity: sCfg.kHaloOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    addPlane(ctx.root, sCfg.kHaloSize, haloMat, [kneelWX, sCfg.kHaloY, kz], [-HALF_PI, 0, 0]);

    const spot = { x: kneelWX, y: 0, z: kz, rotY: side === -1 ? -HALF_PI : HALF_PI };
    if (side === -1) {
      ctx.marianKneelPositions.push(spot);
    } else {
      ctx.josephKneelPositions.push(spot);
    }
  }

  buildFlowerBouquet(ctx, side * sCfg.bouquetX, sCfg.bouquetY, centerZ - sCfg.bouquetZOff, sCfg.bouquetScale);
  buildFlowerBouquet(ctx, side * sCfg.bouquetX, sCfg.bouquetY, centerZ + sCfg.bouquetZOff, sCfg.bouquetScale);
}

/**
 * Builds a complete Transept Shrine (Đền Đức Mẹ Maria at side=-1 or Đền Thánh Cả Giuse at side=+1).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} side - Side sign (-1 or +1)
 * @param {number} centerZ - Transept center Z coordinate
 */
export function buildTranseptShrine(ctx, side, centerZ) {
  const sCfg = TRANSEPT_CROSSING_CONFIG.shrine;
  const sg = new THREE.Group();
  sg.position.set(side * sCfg.x, 0, centerZ);
  sg.rotation.y = side === -1 ? HALF_PI : -HALF_PI;

  addBox(sg, sCfg.daisGeo, ctx.mats.marbleCream, sCfg.daisPos, null, null, { receiveShadow: true });
  addBox(sg, sCfg.altarBoxGeo, ctx.mats.marbleCream, sCfg.altarBoxPos, null, null, { castShadow: true });
  addBox(sg, sCfg.mensaGeo, ctx.mats.gold, sCfg.mensaPos);

  const frontalMat = side === -1 ? ctx.mats.marianBlue : ctx.mats.crimsonVelvet;
  addBox(sg, sCfg.frontalGeo, frontalMat, sCfg.frontalPos);

  for (const cx of sCfg.colXs) {
    addCylinder(sg, sCfg.colGeo, ctx.mats.gold, [cx, sCfg.colY, sCfg.colZ]);
  }
  addBox(sg, sCfg.archTopGeo, ctx.mats.gold, sCfg.archTopPos);
  addCylinder(sg, sCfg.pedGeo, ctx.mats.marbleRose, sCfg.pedPos);

  buildShrineStatueAndHitbox(ctx, sg, side);
  ctx.root.add(sg);
  buildShrineKneelersAndBouquets(ctx, side, centerZ);
}
