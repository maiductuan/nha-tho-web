/**
 * Monumental 3D Parish Community House ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt").
 * A walkable 16.8m × 11.4m 3D Parish House on the Left Courtyard featuring:
 * - Stepped marble foundation, covered colonnade porch, and pitched terracotta roof
 * - Enclosed plaster & brick-dado walls with glowing amber windows and open double doors
 * - 14.8m wide "Bức Tường Việc Tốt" interior gallery wall with 6 framed photo + story slots
 *
 * @module public/js/cathedral/community-hall
 */

import * as THREE from 'three';
import {
  createGoodDeedWallFrameTexture,
  renderGoodDeedWallFrameCanvas
} from '../textures.js';
import { COMMUNITY_HALL_CONFIG } from '../config/cathedral-config.js';
import {
  addBox, addCylinder, addTorus, addPlane, addGlowSprite, buildFlowerBouquet
} from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const HALF_FACTOR = 0.5;
const GRID_COLS = 3;

/**
 * Creates the architectural material palette for the Parish Community Hall.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @returns {object} Dictionary of Community Hall materials
 */
function createCommunityHallMaterials(ctx) {
  const mc = COMMUNITY_HALL_CONFIG.mats;
  const ic = COMMUNITY_HALL_CONFIG.interiorAndWall;
  const std = (c, map = null) => new THREE.MeshStandardMaterial({
    ...(map ? { map } : {}), color: c.color, emissive: c.emissive,
    emissiveIntensity: c.emissiveInt, roughness: c.roughness, metalness: c.metalness || 0
  });
  return {
    terracottaRoofMat: std(mc.terracotta),
    galleryPanelMat: new THREE.MeshStandardMaterial({
      map: ctx.textures.wood, color: mc.galleryPanel.color,
      roughness: mc.galleryPanel.roughness, metalness: mc.galleryPanel.metalness
    }),
    warmPlasterMat: std(mc.warmPlaster, ctx.textures.stoneAshlar),
    brickDadoMat: std(mc.brickDado, ctx.textures.brickWall),
    shutterGreenMat: std(mc.shutterGreen),
    warmWindowGlassMat: std(mc.warmGlass, ctx.textures.glassAmber),
    shareCtaMat: new THREE.MeshStandardMaterial({
      map: ctx.textures.communityWallShareCta, emissiveMap: ctx.textures.communityWallShareCta,
      emissive: ic.ctaEmissive, emissiveIntensity: ic.ctaEmissiveInt,
      roughness: ic.ctaRoughness, metalness: ic.ctaMetalness
    })
  };
}

/**
 * Builds the raised stone foundation, indoor marble floor, carpet runner, and entrance steps.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 */
function buildHallFoundationAndSteps(ctx, hallGroup) {
  const fc = COMMUNITY_HALL_CONFIG.foundation;
  addBox(hallGroup, fc.baseGeo, ctx.mats.stoneWarm, fc.basePos, null, null, { receiveShadow: true });
  addBox(hallGroup, fc.floorGeo, ctx.mats.marbleCream, fc.floorPos, null, null, { receiveShadow: true });
  addBox(hallGroup, fc.rimGeo, ctx.mats.gold, fc.rimPos);

  const hallRunnerMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.redCarpet, roughness: fc.runnerRoughness, metalness: fc.runnerMetalness
  });
  addPlane(hallGroup, fc.runnerSize, hallRunnerMat, fc.runnerPos, [-HALF_PI, 0, 0], null, { receiveShadow: true });
  for (const rSide of fc.runnerTrimSides) {
    addBox(hallGroup, fc.runnerTrimGeo, ctx.mats.gold, [rSide, fc.runnerTrimY, fc.runnerTrimZ]);
  }

  addBox(hallGroup, fc.stepUpperGeo, ctx.mats.marbleCream, fc.stepUpperPos, null, null, { receiveShadow: true });
  addBox(hallGroup, fc.stepLowerGeo, ctx.mats.marbleCream, fc.stepLowerPos, null, null, { receiveShadow: true });
  addBox(hallGroup, fc.stepTrimGeo, ctx.mats.gold, fc.stepTrimPos);
}

/**
 * Builds the rear wall, left/right side walls, stepped triangular gables, and side windows.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildHallSideWallsAndGables(ctx, hallGroup, hm) {
  const wc = COMMUNITY_HALL_CONFIG.walls;
  addBox(hallGroup, wc.backCoreGeo, hm.warmPlasterMat, wc.backCorePos, null, null, { castShadow: true, receiveShadow: true });
  addBox(hallGroup, wc.backDadoGeo, hm.brickDadoMat, wc.backDadoPos);

  for (const side of [-1, 1]) {
    const sideX = side * wc.sideX;
    addBox(hallGroup, wc.sideWallGeo, hm.warmPlasterMat, [sideX, wc.sideWallY, wc.sideWallZ], null, null, { castShadow: true, receiveShadow: true });
    addBox(hallGroup, wc.sideDadoGeo, hm.brickDadoMat, [sideX, wc.sideDadoY, wc.sideWallZ]);
    addBox(hallGroup, wc.sideDadoCapGeo, ctx.mats.gold, [sideX, wc.sideDadoCapY, wc.sideWallZ]);

    for (let t = 0; t < wc.gableTiers; t++) {
      const frac = t / wc.gableTiers;
      const nextFrac = (t + 1) / wc.gableTiers;
      const tierH = wc.gableTotalH / wc.gableTiers + wc.gablePadH;
      const tierY = wc.gableBaseY + (frac + nextFrac) * HALF_FACTOR * wc.gableTotalH;
      const tierDepth = Math.max(wc.gableMinD, wc.gableBaseD * (1 - frac * wc.gableTaper));
      const tierCenterZ = wc.gableZEnd * frac + wc.gableZStart * (1 - frac);
      addBox(hallGroup, [wc.gableBlockW, tierH, tierDepth], hm.warmPlasterMat, [sideX, tierY, tierCenterZ], null, null, { castShadow: true });
    }

    for (const wz of wc.sideWinZs) {
      addBox(hallGroup, wc.sideWinFrameGeo, ctx.mats.darkWalnut, [sideX, wc.sideWinY, wz]);
      addBox(hallGroup, wc.sideWinGlassGeo, hm.warmWindowGlassMat, [sideX, wc.sideWinY, wz]);
      addBox(hallGroup, wc.sideWinSillGeo, ctx.mats.gold, [sideX, wc.sideWinSillY, wz]);
      for (const shSide of wc.sideShutterOffs) {
        addBox(hallGroup, wc.sideShutterGeo, hm.shutterGreenMat, [sideX, wc.sideWinY, wz + shSide]);
      }
    }
  }
}

/**
 * Builds the front facade wings, front windows, doorway lintel, and swung-open double doors.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildHallFrontWallAndDoorway(ctx, hallGroup, hm) {
  const wc = COMMUNITY_HALL_CONFIG.walls;
  for (const side of [-1, 1]) {
    const wingX = side * wc.frontWingX;
    addBox(hallGroup, wc.frontWingGeo, hm.warmPlasterMat, [wingX, wc.frontWingY, wc.frontZ], null, null, { castShadow: true, receiveShadow: true });
    addBox(hallGroup, wc.frontDadoGeo, hm.brickDadoMat, [wingX, wc.frontDadoY, wc.frontZ]);
    addBox(hallGroup, wc.frontRailGeo, ctx.mats.gold, [wingX, wc.frontRailY, wc.frontZ]);

    const fWinX = side * wc.frontWinX;
    addBox(hallGroup, wc.frontWinFrameGeo, ctx.mats.darkWalnut, [fWinX, wc.frontWinY, wc.frontZ]);
    addBox(hallGroup, wc.frontWinGlassGeo, hm.warmWindowGlassMat, [fWinX, wc.frontWinY, wc.frontZ]);
    addBox(hallGroup, wc.frontWinArchGeo, ctx.mats.gold, [fWinX, wc.frontWinArchY, wc.frontZ]);
    addBox(hallGroup, wc.frontWinSillGeo, ctx.mats.stoneLight, [fWinX, wc.frontWinSillY, wc.frontWinSillZ]);
    for (const shSide of wc.frontShutterOffs) {
      addBox(hallGroup, wc.frontShutterGeo, hm.shutterGreenMat, [fWinX + shSide, wc.frontWinY, wc.frontShutterZ]);
    }
  }

  addBox(hallGroup, wc.doorHeaderGeo, hm.warmPlasterMat, wc.doorHeaderPos);
  addBox(hallGroup, wc.doorLintelGeo, ctx.mats.gold, wc.doorLintelPos);

  for (const side of [-1, 1]) {
    addBox(hallGroup, wc.jambGeo, ctx.mats.darkWalnut, [side * wc.jambX, wc.jambY, wc.frontZ]);
    addBox(hallGroup, wc.jambGoldGeo, ctx.mats.gold, [side * wc.jambGoldX, wc.jambY, wc.frontZ]);
    const doorPos = [side * wc.doorLeafX, wc.doorLeafY, wc.doorLeafZ];
    const doorRot = [0, side * wc.doorLeafRotY, 0];
    const doorLeaf = addBox(hallGroup, wc.doorLeafGeo, ctx.mats.darkWalnut, doorPos, doorRot, null, {
      castShadow: true, userData: { isCommunityHall: true }
    });
    ctx.communityHallHitMeshes.push(doorLeaf);
    addBox(hallGroup, wc.doorGlassGeo, hm.warmWindowGlassMat, [side * wc.doorLeafX, wc.doorGlassY, wc.doorLeafZ], doorRot);
  }
}

/**
 * Builds the covered front porch balustrades and 4 colonnade pillars.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildHallPorchColonnade(ctx, hallGroup, hm) {
  const pr = COMMUNITY_HALL_CONFIG.porchAndRoof;
  for (const side of [-1, 1]) {
    addBox(hallGroup, pr.porchSideRailGeo, hm.warmPlasterMat, [side * pr.porchSideRailPos[0], pr.porchSideRailPos[1], pr.porchSideRailPos[2]]);
    addBox(hallGroup, pr.porchSideCapGeo, ctx.mats.gold, [side * pr.porchSideRailPos[0], pr.porchSideCapY, pr.porchSideRailPos[2]]);
    addBox(hallGroup, pr.porchFrontBalGeo, hm.warmPlasterMat, [side * pr.porchFrontBalPos[0], pr.porchFrontBalPos[1], pr.porchFrontBalPos[2]]);
    addBox(hallGroup, pr.porchFrontCapGeo, ctx.mats.gold, [side * pr.porchFrontBalPos[0], pr.porchFrontCapY, pr.porchFrontBalPos[2]]);
  }
  for (const px of pr.pillarXs) {
    addBox(hallGroup, pr.pBaseGeo, ctx.mats.gold, [px, pr.pBaseY, pr.pillarZ]);
    addCylinder(hallGroup, pr.pShaftGeo, ctx.mats.marbleCream, [px, pr.pShaftY, pr.pillarZ], null, null, { castShadow: true });
    addBox(hallGroup, pr.pCapGeo, ctx.mats.gold, [px, pr.pCapY, pr.pillarZ]);
  }
}

/**
 * Builds the pitched terracotta roof, front gable pediment, and rooftop golden cross.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildHallRoofAndCross(ctx, hallGroup, hm) {
  const pr = COMMUNITY_HALL_CONFIG.porchAndRoof;
  addBox(hallGroup, pr.roofEaveGeo, ctx.mats.darkWalnut, pr.roofEavePos);
  addBox(hallGroup, pr.roofCorniceGeo, ctx.mats.gold, pr.roofCornicePos);

  for (const zSlopeSide of [-1, 1]) {
    const slopeZ = pr.slopeBaseZ + zSlopeSide * pr.slopeOffZ;
    const slopeRot = [zSlopeSide * pr.slopeRotX, 0, 0];
    addBox(hallGroup, pr.slopeGeo, hm.terracottaRoofMat, [0, pr.slopeY, slopeZ], slopeRot, null, { castShadow: true, receiveShadow: true });
    for (const xEdge of pr.bargeEdges) {
      addBox(hallGroup, pr.bargeGeo, ctx.mats.gold, [xEdge, pr.bargeY, slopeZ], slopeRot);
    }
  }

  addBox(hallGroup, pr.ridgeGeo, ctx.mats.gold, pr.ridgePos);
  addBox(hallGroup, pr.pedBackingGeo, hm.warmPlasterMat, pr.pedBackingPos);
  for (const side of [-1, 1]) {
    const pedRot = [0, 0, -side * pr.pedRotZ];
    addBox(hallGroup, pr.pedSlopeGeo, hm.terracottaRoofMat, [side * pr.pedSlopePos[0], pr.pedSlopePos[1], pr.pedSlopePos[2]], pedRot);
    addBox(hallGroup, pr.pedTrimGeo, ctx.mats.gold, [side * pr.pedTrimPos[0], pr.pedTrimPos[1], pr.pedTrimPos[2]], pedRot);
  }

  addBox(hallGroup, pr.crossPedGeo, ctx.mats.brightGold, pr.crossPedPos);
  addBox(hallGroup, pr.crossVGeo, ctx.mats.brightGold, pr.crossVPos);
  addBox(hallGroup, pr.crossHGeo, ctx.mats.brightGold, pr.crossHPos);
  addGlowSprite(hallGroup, ctx.textures.softGlow, pr.haloColor, pr.haloOpacity, pr.haloScale, pr.haloPos);
}

/**
 * Builds the front facade signboard, entrance CTA banner, and cozy interior furnishings.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildHallSignageAndFurnishings(ctx, hallGroup, hm) {
  const ic = COMMUNITY_HALL_CONFIG.interiorAndWall;
  const hitOpts = { userData: { isCommunityHall: true } };

  ctx.communityHallHitMeshes.push(addBox(hallGroup, ic.signBackingGeo, ctx.mats.gold, ic.signBackingPos, null, null, hitOpts));
  const signMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.communityHallSign, emissiveMap: ctx.textures.communityHallSign,
    emissive: ic.signEmissive, emissiveIntensity: ic.signEmissiveInt, roughness: ic.signRoughness, metalness: ic.signMetalness
  });
  ctx.communityHallHitMeshes.push(addPlane(hallGroup, ic.signPlaneSize, signMat, ic.signPlanePos, null, null, hitOpts));
  ctx.communityHallHitMeshes.push(addBox(hallGroup, ic.frontCtaBackingGeo, ctx.mats.gold, ic.frontCtaBackingPos, null, null, hitOpts));
  ctx.communityHallHitMeshes.push(addPlane(hallGroup, ic.frontCtaPlaneSize, hm.shareCtaMat, ic.frontCtaPlanePos, null, null, hitOpts));

  for (const side of [-1, 1]) {
    addBox(hallGroup, ic.benchSeatGeo, ctx.mats.darkWalnut, [side * ic.benchSeatPos[0], ic.benchSeatPos[1], ic.benchSeatPos[2]]);
    addBox(hallGroup, ic.benchBackGeo, ctx.mats.darkWalnut, [side * ic.benchBackPos[0], ic.benchBackPos[1], ic.benchBackPos[2]]);
    for (const bz of ic.benchLegZs) {
      addBox(hallGroup, ic.benchLegGeo, ctx.mats.gold, [side * ic.benchSeatPos[0], ic.benchLegY, bz]);
    }
    addCylinder(hallGroup, ic.chandRodGeo, ctx.mats.gold, [side * ic.chandX, ic.chandRodY, ic.chandZ]);
    addTorus(hallGroup, ic.chandRingGeo, ctx.mats.brightGold, [side * ic.chandX, ic.chandRingY, ic.chandZ], [HALF_PI, 0, 0]);
  }
}

/**
 * Builds a single framed photo + story display panel on the Good Deeds Wall.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} ic - Interior and wall configuration
 * @param {number} r - Row index (0..1)
 * @param {number} c - Column index (0..2)
 */
function buildSingleGoodDeedFrame(ctx, hallGroup, ic, r, c) {
  const slotIndex = r * GRID_COLS + c;
  const fx = ic.colLx[c];
  const fy = ic.rowLy[r];
  const wallZ = ic.wallZ;
  const slotData = { isCommunityHall: true, goodDeedSlotIndex: slotIndex };

  const outerFrame = addBox(hallGroup, ic.outerFrameGeo, ctx.mats.gold, [fx, fy, wallZ + ic.outerFrameZOff], null, null, {
    castShadow: true, userData: slotData
  });
  const innerBevel = addBox(hallGroup, ic.innerBevelGeo, ctx.mats.darkWalnut, [fx, fy, wallZ + ic.innerBevelZOff], null, null, {
    userData: slotData
  });
  addBox(hallGroup, ic.lampArmGeo, ctx.mats.brightGold, [fx, fy + ic.lampArmAddY, wallZ + ic.lampArmZOff]);

  const { canvas, texture } = createGoodDeedWallFrameTexture(slotIndex);
  const frameMat = new THREE.MeshStandardMaterial({
    map: texture, emissiveMap: texture, emissive: ic.frameEmissive,
    emissiveIntensity: ic.frameEmissiveInt, roughness: ic.frameRoughness, metalness: ic.frameMetalness
  });
  const framePlane = addPlane(hallGroup, ic.framePlaneSize, frameMat, [fx, fy, wallZ + ic.framePlaneZOff], null, null, {
    userData: slotData
  });
  ctx.communityHallHitMeshes.push(outerFrame, innerBevel, framePlane);
  ctx.communityHallFrames.push({
    slotIndex, canvas, texture, mat: frameMat, mesh: framePlane, item: null, lastSig: `empty:${slotIndex}`
  });
}

/**
 * Builds the 14.8m wide "Bức Tường Việc Tốt" interior back wall and 6 framed display panels.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} hallGroup - Community Hall root group
 * @param {object} hm - Community Hall materials dictionary
 */
function buildGoodDeedsWallAndFrames(ctx, hallGroup, hm) {
  const ic = COMMUNITY_HALL_CONFIG.interiorAndWall;
  const wallZ = ic.wallZ;
  const hitOpts = { userData: { isCommunityHall: true } };

  const board = addBox(hallGroup, ic.boardGeo, hm.galleryPanelMat, [0, ic.boardY, wallZ], null, null, {
    receiveShadow: true, userData: { isCommunityHall: true }
  });
  ctx.communityHallHitMeshes.push(board);

  for (const py of ic.railYs) addBox(hallGroup, ic.railGeo, ctx.mats.gold, [0, py, wallZ + ic.railZOff]);
  for (const px of ic.pilasterXs) addBox(hallGroup, ic.pilasterGeo, ctx.mats.gold, [px, ic.boardY, wallZ + ic.pilasterZOff]);

  const bannerMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.communityWallBanner, emissiveMap: ctx.textures.communityWallBanner,
    emissive: ic.bannerEmissive, emissiveIntensity: ic.bannerEmissiveInt, roughness: ic.bannerRoughness, metalness: ic.bannerMetalness
  });
  ctx.communityHallHitMeshes.push(
    addBox(hallGroup, ic.bannerFrameGeo, ctx.mats.gold, [0, ic.bannerY, wallZ + ic.bannerFrameZOff], null, null, hitOpts),
    addPlane(hallGroup, ic.bannerPlaneSize, bannerMat, [0, ic.bannerY, wallZ + ic.bannerPlaneZOff], null, null, hitOpts),
    addBox(hallGroup, ic.wallCtaFrameGeo, ctx.mats.gold, [0, ic.wallCtaY, wallZ + ic.bannerFrameZOff], null, null, hitOpts),
    addPlane(hallGroup, ic.wallCtaPlaneSize, hm.shareCtaMat, [0, ic.wallCtaY, wallZ + ic.bannerPlaneZOff], null, null, hitOpts)
  );

  ctx.communityHallFrames = [];
  for (let r = 0; r < ic.rowLy.length; r++) {
    for (let c = 0; c < ic.colLx.length; c++) buildSingleGoodDeedFrame(ctx, hallGroup, ic, r, c);
  }

  const hitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  ctx.communityHallHitMeshes.push(
    addBox(hallGroup, ic.wallHitBoxGeo, hitBoxMat, [0, ic.boardY, wallZ - ic.wallHitBoxSubZ], null, null, hitOpts)
  );
}

/**
 * Builds the complete 3D Parish Community House on the Left Courtyard.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildParishCommunityHall(ctx) {
  const { cx: hallCX, cz: hallCZ, rotY: hallRotY, interiorAndWall: ic } = COMMUNITY_HALL_CONFIG;
  const hallGroup = new THREE.Group();
  hallGroup.position.set(hallCX, 0, hallCZ);
  hallGroup.rotation.y = hallRotY;
  ctx.root.add(hallGroup);

  const hm = createCommunityHallMaterials(ctx);
  buildHallFoundationAndSteps(ctx, hallGroup);
  buildHallSideWallsAndGables(ctx, hallGroup, hm);
  buildHallFrontWallAndDoorway(ctx, hallGroup, hm);
  buildHallPorchColonnade(ctx, hallGroup, hm);
  buildHallRoofAndCross(ctx, hallGroup, hm);
  buildHallSignageAndFurnishings(ctx, hallGroup, hm);
  buildGoodDeedsWallAndFrames(ctx, hallGroup, hm);

  hallGroup.updateMatrixWorld(true);
  hallGroup.traverse((child) => {
    if (child !== hallGroup && child.isMesh) {
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    }
  });
  hallGroup.matrixAutoUpdate = false;
  hallGroup.updateMatrix();

  for (const [bx, by, bz, scale] of ic.bouquets) {
    buildFlowerBouquet(ctx, hallCX + bx, by, hallCZ + bz, scale);
  }
  for (const lc of [ic.interiorLight, ic.porchLight]) {
    const ptLight = new THREE.PointLight(lc.color, lc.intensity, lc.distance, lc.decay);
    ptLight.position.set(hallCX + lc.offX, lc.y, hallCZ);
    ctx.root.add(ptLight);
    ctx.grottoPointLights.push({ light: ptLight, base: lc.intensity, phase: lc.phase });
  }
  ctx.communityHall = { group: hallGroup, worldX: hallCX, worldZ: hallCZ };
}

/**
 * Loads a Good Deed photo asynchronously and re-renders the canvas frame once decoded.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {object} slot - Frame slot state object
 * @param {object} item - Good deed item payload
 * @param {number} slotIndex - Frame index (0..5)
 * @param {string} expectedSig - Signature at request time
 */
function loadGoodDeedSlotImage(ctx, slot, item, slotIndex, expectedSig) {
  if (typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx._goodDeedImageCache.set(item.imageUrl, img);
    if (slot.lastSig === expectedSig) {
      renderGoodDeedWallFrameCanvas(slot.canvas, { item, slotIndex, loadedImg: img });
      slot.texture.needsUpdate = true;
    }
  };
  img.src = item.imageUrl;
}

/**
 * Updates the 6 framed display panels on the Good Deeds Wall ("Bức Tường Việc Tốt").
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Array<object>} [items=[]] - Approved good deed submissions
 */
export function updateCommunityHallWall(ctx, items = []) {
  if (!ctx.communityHallFrames || !ctx.communityHallFrames.length) return;
  const safeItems = Array.isArray(items) ? items : [];

  for (let i = 0; i < ctx.communityHallFrames.length; i++) {
    const slot = ctx.communityHallFrames[i];
    const item = safeItems[i] || null;
    slot.item = item;
    const sig = item
      ? `${item.id}:${item.authorName}:${item.story}:${item.imageUrl}:${item.approvedAt || ''}`
      : `empty:${i}`;

    if (slot.lastSig === sig) continue;
    slot.lastSig = sig;

    if (!item || !item.imageUrl) {
      renderGoodDeedWallFrameCanvas(slot.canvas, { item: null, slotIndex: i, loadedImg: null });
      slot.texture.needsUpdate = true;
      continue;
    }

    const cached = ctx._goodDeedImageCache.get(item.imageUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      renderGoodDeedWallFrameCanvas(slot.canvas, { item, slotIndex: i, loadedImg: cached });
      slot.texture.needsUpdate = true;
      continue;
    }

    renderGoodDeedWallFrameCanvas(slot.canvas, { item, slotIndex: i, loadedImg: null });
    slot.texture.needsUpdate = true;
    loadGoodDeedSlotImage(ctx, slot, item, i, sig);
  }
}
