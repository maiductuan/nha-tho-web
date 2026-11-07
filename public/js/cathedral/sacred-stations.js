/**
 * Interactive sacred stations inside the Basilica:
 * - 4 Votive Candle Racks (72 prayer candles)
 * - 2 Grand 3D Honor Donation Boards at the Crossing Plaza
 * - 3D Confessional Booth with 4 numbered floor queue medallions
 * - Ornate Octagonal Marble Baptistery Font & Paschal Candle
 *
 * @module public/js/cathedral/sacred-stations
 */

import * as THREE from 'three';
import {
  createHonorBoardTexture, renderHonorBoardCanvas,
  createConfessionalSignTexture, renderConfessionalSignCanvas, createQueueFloorBadgeTexture
} from '../textures.js';
import { SACRED_STATIONS_CONFIG } from '../config/cathedral-config.js';
import {
  createFlameSprite, addMesh, addBox, addCylinder, addSphere, addCone, addTorus, addPlane, addCircle, addRing, addGlowSprite
} from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const HALF_FACTOR = 0.5;

/**
 * Populates a single tier of 6 votive candles on a votive candle stand.
 */
function buildSingleVotiveTier(ctx, rackGroup, sc, standIdx, tier, sharedTrayGeo, sharedCupGeo) {
  const vCfg = SACRED_STATIONS_CONFIG.votive;
  const ty = vCfg.tierBaseY + tier * vCfg.tierStepY;
  const tz = -tier * vCfg.tierStepZ;
  addMesh(rackGroup, sharedTrayGeo, ctx.mats.gold, [0, ty, tz]);

  const cosR = Math.cos(sc.rotY);
  const sinR = Math.sin(sc.rotY);

  for (let c = 0; c < vCfg.cols; c++) {
    const cx = vCfg.colStartX + c * vCfg.colStepX;
    const preLit = tier === 0 && vCfg.preLitCols.includes(c);
    const cup = addMesh(rackGroup, sharedCupGeo, preLit ? ctx.litWaxMat : ctx.unlitWaxMat, [cx, ty + vCfg.cupAddY, tz]);

    const flame = createFlameSprite(ctx, vCfg.flameSize);
    flame.position.set(cx, ty + vCfg.flameAddY, tz);
    flame.visible = preLit;
    rackGroup.add(flame);

    const wx = sc.x + cx * cosR + tz * sinR;
    const wz = sc.z - cx * sinR + tz * cosR;
    const candleIndex = standIdx * vCfg.candlesPerStand + tier * vCfg.cols + c;
    ctx.votiveCandles.push({
      waxMesh: cup,
      flameSprite: flame,
      baseY: ty + vCfg.flameAddY,
      lit: preLit,
      worldPos: new THREE.Vector3(wx, sc.y + ty + vCfg.flameAddY, wz),
      phase: candleIndex * vCfg.phaseStep
    });
  }
}

/**
 * Builds 4 golden votive candle stands (72 prayer candles across Sanctuary and Transept Chapels).
 */
export function buildVotiveCandleRacks(ctx) {
  const vCfg = SACRED_STATIONS_CONFIG.votive;
  ctx.unlitWaxMat = new THREE.MeshStandardMaterial({ color: vCfg.unlitWax.color, roughness: vCfg.unlitWax.roughness });
  ctx.litWaxMat = new THREE.MeshStandardMaterial({
    color: vCfg.litWax.color,
    emissive: vCfg.litWax.emissive,
    emissiveIntensity: vCfg.litWax.emissiveInt,
    roughness: vCfg.litWax.roughness
  });

  const sharedCupGeo = new THREE.CylinderGeometry(...vCfg.cupGeo);
  const sharedTrayGeo = new THREE.BoxGeometry(...vCfg.trayGeo);
  const sharedStemGeo = new THREE.CylinderGeometry(...vCfg.stemGeo);

  vCfg.stands.forEach((sc, standIdx) => {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(sc.x, sc.y, sc.z);
    rackGroup.rotation.y = sc.rotY;
    addMesh(rackGroup, sharedStemGeo, ctx.mats.gold, [0, vCfg.stemY, 0]);
    for (let tier = 0; tier < vCfg.tiers; tier++) {
      buildSingleVotiveTier(ctx, rackGroup, sc, standIdx, tier, sharedTrayGeo, sharedCupGeo);
    }
    ctx.root.add(rackGroup);
  });
}

/**
 * Ignites a votive candle by index and returns its world position.
 */
export function igniteVotiveCandle(ctx, index) {
  const c = ctx.votiveCandles[index % ctx.votiveCandles.length];
  if (!c) return null;
  c.lit = true;
  c.waxMesh.material = ctx.litWaxMat;
  c.flameSprite.visible = true;
  return c.worldPos.clone();
}

/**
 * Resets all 72 votive candles to their default pre-lit state.
 */
export function resetVotiveCandles(ctx) {
  const vCfg = SACRED_STATIONS_CONFIG.votive;
  ctx.votiveCandles.forEach((c, idx) => {
    const preLit = vCfg.preLitCols.includes(idx % vCfg.candlesPerStand);
    c.lit = preLit;
    c.waxMesh.material = preLit ? ctx.litWaxMat : ctx.unlitWaxMat;
    c.flameSprite.visible = preLit;
  });
}

/**
 * Builds the carved marble plinth, wood cabinet, columns, and cross crest of an Honor Donation Board.
 */
function buildHonorBoardFrame(ctx, group, hitData) {
  const bCfg = SACRED_STATIONS_CONFIG.boards;
  addBox(group, bCfg.plinthLowerGeo, ctx.mats.marbleCream, [0, bCfg.plinthLowerY, 0], null, null, { receiveShadow: true });
  addBox(group, bCfg.plinthUpperGeo, ctx.mats.gold, [0, bCfg.plinthUpperY, 0]);

  const backBody = addBox(group, bCfg.backBodyGeo, ctx.mats.wood, [0, bCfg.backBodyY, 0], null, null, {
    castShadow: true, receiveShadow: true, userData: hitData
  });
  const goldOuterTrim = addBox(group, bCfg.outerTrimGeo, ctx.mats.gold, bCfg.outerTrimPos, null, null, { userData: hitData });
  ctx.donationBoardHitMeshes.push(backBody, goldOuterTrim);

  for (const sx of bCfg.colXs) {
    addCylinder(group, bCfg.colGeo, ctx.mats.gold, [sx, bCfg.colY, bCfg.colZ]);
    addBox(group, bCfg.capGeo, ctx.mats.brightGold, [sx, bCfg.capY, bCfg.colZ]);
  }
  addBox(group, bCfg.corniceGeo, ctx.mats.gold, bCfg.cornicePos);
  addBox(group, bCfg.crestPedGeo, ctx.mats.brightGold, bCfg.crestPedPos);
  addBox(group, bCfg.crossVGeo, ctx.mats.brightGold, bCfg.crossVPos);
  addBox(group, bCfg.crossHGeo, ctx.mats.brightGold, bCfg.crossHPos);
  addGlowSprite(group, ctx.textures.softGlow, bCfg.glowColor, bCfg.glowOpacity, bCfg.glowScale, bCfg.glowPos);
}

/**
 * Builds one ornate 3D Honor Donation Board monument at the Crossing Plaza.
 */
function buildSingleHonorBoard(ctx, cfg) {
  const bCfg = SACRED_STATIONS_CONFIG.boards;
  const group = new THREE.Group();
  group.position.set(cfg.x, 0, cfg.z);
  group.rotation.y = cfg.rotY;
  group.scale.setScalar(bCfg.scale);

  const hitData = { isDonationBoard: true, boardSide: cfg.key };
  buildHonorBoardFrame(ctx, group, hitData);

  const { canvas, texture } = createHonorBoardTexture({
    mode: cfg.mode, title: cfg.title, subtitle: cfg.subtitle, items: [], showAmount: true, totalCount: 0
  });
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: texture, emissiveMap: texture, emissive: bCfg.plaqueEmissive,
    emissiveIntensity: bCfg.plaqueEmissiveInt, roughness: bCfg.plaqueRoughness, metalness: bCfg.plaqueMetalness
  });
  const plaqueMesh = addPlane(group, bCfg.plaqueSize, plaqueMat, bCfg.plaquePos, null, null, { userData: hitData });
  ctx.donationBoardHitMeshes.push(plaqueMesh);

  ctx.root.add(group);
  ctx.donationBoards[cfg.key] = {
    group, canvas, texture, plaqueMesh, mode: cfg.mode, worldX: cfg.x, worldZ: cfg.z,
    lastRenderSig: JSON.stringify([cfg.title, true, 0, []])
  };
}

/**
 * Builds the 2 Grand 3D Honor Donation Boards flanking the Crossing Plaza.
 */
export function buildHonorDonationBoards(ctx) {
  for (const cfg of SACRED_STATIONS_CONFIG.boards.configs) {
    buildSingleHonorBoard(ctx, cfg);
  }
}

/**
 * Synchronizes a single Honor Donation Board canvas texture if its signature changed.
 */
function syncSingleDonationBoard(board, enabled, mode, title, subtitle, items, showAmount, totalCount) {
  if (!board) return;
  board.group.visible = enabled;
  if (!enabled) return;
  const sig = JSON.stringify([title, showAmount, totalCount, items]);
  if (board.lastRenderSig !== sig) {
    board.lastRenderSig = sig;
    renderHonorBoardCanvas(board.canvas, { mode, title, subtitle, items, showAmount, totalCount });
    board.texture.needsUpdate = true;
  }
}

/**
 * Updates both Honor Donation Boards and the Grotto Donation Box visibility from live server data.
 */
export function updateDonationBoards(
  ctx,
  { topDonations = [], recentDonations = [], totalApprovedCount = 0, settings = {} } = {}
) {
  const bCfg = SACRED_STATIONS_CONFIG.boards;
  const [leftCfg, rightCfg] = bCfg.configs;
  const enabled = settings.donationEnabled !== false;
  const showAmount = settings.donationShowAmount !== false;

  const titleLeft =
    !settings.donationTitleLeft || settings.donationTitleLeft === 'BẢNG VÀNG CÔNG ÍCH'
      ? leftCfg.title
      : settings.donationTitleLeft;
  const titleRight =
    !settings.donationTitleRight || settings.donationTitleRight === 'CÔNG ÍCH MỚI NHẤT'
      ? rightCfg.title
      : settings.donationTitleRight;

  syncSingleDonationBoard(
    ctx.donationBoards.left, enabled, leftCfg.mode, titleLeft, leftCfg.subtitle,
    topDonations.slice(0, bCfg.maxItems), showAmount, totalApprovedCount
  );
  syncSingleDonationBoard(
    ctx.donationBoards.right, enabled, rightCfg.mode, titleRight, rightCfg.subtitle,
    recentDonations.slice(0, bCfg.maxItems), showAmount, totalApprovedCount
  );

  if (ctx.grottoDonationBox && ctx.grottoDonationBox.group) {
    ctx.grottoDonationBox.group.visible = enabled;
  }
}

/**
 * Builds the mahogany cabinet, priest door, lattice grilles, and penitent kneeler of the Confessional Booth.
 */
function buildConfessionalCabinetAndDoor(ctx, group, richMahoganyMat, kneelerPadMat, grilleMat) {
  const cCfg = SACRED_STATIONS_CONFIG.confessional;
  const wallCenterY = cCfg.wallBaseY + cCfg.wallH * HALF_FACTOR;

  addBox(group, cCfg.basePlinthGeo, ctx.mats.darkWalnut, [0, cCfg.basePlinthY, 0], null, null, { receiveShadow: true });
  addBox(group, cCfg.baseTrimGeo, ctx.mats.gold, [0, cCfg.baseTrimY, 0]);
  addBox(group, [cCfg.backWallW, cCfg.wallH, cCfg.backWallD], ctx.mats.darkWalnut, [0, wallCenterY, cCfg.backWallZ], null, null, { castShadow: true, receiveShadow: true });

  for (const sideX of cCfg.sideWallXs) {
    addBox(group, [cCfg.sideWallW, cCfg.wallH, cCfg.sideWallD], ctx.mats.darkWalnut, [sideX, wallCenterY, 0], null, null, { castShadow: true, receiveShadow: true });
  }

  addBox(group, cCfg.divLowerGeo, richMahoganyMat, [0, cCfg.divLowerY, 0]);
  addBox(group, cCfg.divUpperGeo, richMahoganyMat, [0, cCfg.divUpperY, 0]);
  addPlane(group, cCfg.intGrilleSize, grilleMat, cCfg.intGrillePos, [0, HALF_PI, 0]);

  addBox(group, cCfg.priestDoorGeo, richMahoganyMat, cCfg.priestDoorPos, null, null, { castShadow: true });
  addBox(group, cCfg.priestFrameGeo, ctx.mats.gold, cCfg.priestDoorPos);
  addBox(group, cCfg.priestInnerGeo, ctx.mats.darkWalnut, cCfg.priestDoorPos);
  addPlane(group, cCfg.frontGrilleSize, grilleMat, cCfg.frontGrillePos);
  addSphere(group, cCfg.knobGeo, ctx.mats.brightGold, cCfg.knobPos);

  addBox(group, cCfg.kneelerStepGeo, ctx.mats.darkWalnut, cCfg.kneelerStepPos);
  addBox(group, cCfg.kneelerCushionGeo, kneelerPadMat, cCfg.kneelerCushionPos);
  addBox(group, cCfg.shelfGeo, richMahoganyMat, cCfg.shelfPos, [0, 0, cCfg.shelfRotZ]);
}

/**
 * Builds the velvet curtain, status lantern gem, illuminated sign, cross finial, and hitbox for the Confessional Booth.
 */
function buildConfessionalSignAndCrown(ctx, group, velvetCurtainMat, lanternGemMat) {
  const cCfg = SACRED_STATIONS_CONFIG.confessional;

  addCylinder(group, cCfg.rodGeo, ctx.mats.brightGold, cCfg.rodPos, [0, 0, HALF_PI]);
  const curtainMesh = addBox(group, cCfg.curtainGeo, velvetCurtainMat, cCfg.curtainPos, null, [cCfg.curtainInitScaleX, 1, 1], { castShadow: true });

  for (const px of cCfg.pilasterXs) {
    addCylinder(group, cCfg.pilasterGeo, ctx.mats.gold, [px, cCfg.pilasterY, cCfg.pilasterZ]);
  }

  addBox(group, cCfg.lanternHouseGeo, ctx.mats.gold, cCfg.lanternHousePos);
  addSphere(group, cCfg.lanternGemGeo, lanternGemMat, cCfg.lanternGemPos);
  addBox(group, cCfg.lowerCorniceGeo, ctx.mats.gold, cCfg.lowerCornicePos);
  addBox(group, cCfg.signBackingGeo, ctx.mats.darkWalnut, cCfg.signBackingPos, null, null, { castShadow: true });
  addBox(group, cCfg.signFrameGeo, ctx.mats.gold, cCfg.signFramePos);

  const { canvas: signCanvas, texture: signTexture } = createConfessionalSignTexture({ busy: false, queueCount: 0 });
  const signMat = new THREE.MeshStandardMaterial({
    map: signTexture, emissiveMap: signTexture, emissive: cCfg.signEmissive,
    emissiveIntensity: cCfg.signEmissiveInt, roughness: cCfg.signRoughness, metalness: cCfg.signMetalness
  });
  const signMesh = addPlane(group, cCfg.signPlaneSize, signMat, cCfg.signPlanePos, null, null, { userData: { isConfessionalBooth: true } });

  addBox(group, cCfg.topCapGeo, ctx.mats.gold, cCfg.topCapPos);
  addBox(group, cCfg.spireBaseGeo, ctx.mats.brightGold, cCfg.spireBasePos);
  addBox(group, cCfg.crossVGeo, ctx.mats.brightGold, cCfg.crossVPos);
  addBox(group, cCfg.crossHGeo, ctx.mats.brightGold, cCfg.crossHPos);
  addGlowSprite(group, ctx.textures.softGlow, cCfg.auraColor, cCfg.auraOpacity, cCfg.auraScale, cCfg.crossVPos);

  const hitBox = addBox(group, cCfg.hitBoxGeo, new THREE.MeshBasicMaterial({ visible: false }), cCfg.hitBoxPos, null, null, { userData: { isConfessionalBooth: true } });
  ctx.confessionalHitMeshes.push(hitBox, signMesh);
  return { curtainMesh, signCanvas, signTexture };
}

/**
 * Creates the specialized materials for the Confessional Booth.
 */
function createConfessionalMaterials(ctx) {
  const cCfg = SACRED_STATIONS_CONFIG.confessional;
  return {
    richMahoganyMat: new THREE.MeshStandardMaterial({ map: ctx.textures.wood, ...cCfg.mahogany }),
    velvetCurtainMat: new THREE.MeshStandardMaterial({
      color: cCfg.curtain.color, emissive: cCfg.curtain.emissive, emissiveIntensity: cCfg.curtain.emissiveInt,
      roughness: cCfg.curtain.roughness, metalness: cCfg.curtain.metalness, side: THREE.DoubleSide
    }),
    kneelerPadMat: new THREE.MeshStandardMaterial(cCfg.kneelerPad),
    grilleMat: new THREE.MeshStandardMaterial({
      map: ctx.textures.confessionalGrille, emissiveMap: ctx.textures.confessionalGrille,
      emissive: cCfg.grille.emissive, emissiveIntensity: cCfg.grille.emissiveInt,
      roughness: cCfg.grille.roughness, metalness: cCfg.grille.metalness, side: THREE.DoubleSide
    }),
    lanternGemMat: new THREE.MeshStandardMaterial({
      color: cCfg.lanternGem.color, emissive: cCfg.lanternGem.emissive,
      emissiveIntensity: cCfg.lanternGem.emissiveInt, roughness: cCfg.lanternGem.roughness, metalness: cCfg.lanternGem.metalness
    })
  };
}

/**
 * Builds the 3D Confessional Booth in the Left Narthex and 4 numbered floor queue medallions.
 */
export function buildConfessionalBooth(ctx) {
  const cCfg = SACRED_STATIONS_CONFIG.confessional;
  const group = new THREE.Group();
  group.position.set(cCfg.x, 0, cCfg.z);
  group.rotation.y = cCfg.rotY;

  const mats = createConfessionalMaterials(ctx);
  buildConfessionalCabinetAndDoor(ctx, group, mats.richMahoganyMat, mats.kneelerPadMat, mats.grilleMat);
  const { curtainMesh, signCanvas, signTexture } = buildConfessionalSignAndCrown(ctx, group, mats.velvetCurtainMat, mats.lanternGemMat);
  ctx.root.add(group);

  const queueFloorMeshes = cCfg.queueCoords.map((pt, idx) => {
    const badgeMat = new THREE.MeshBasicMaterial({
      map: createQueueFloorBadgeTexture(idx + 1), transparent: true,
      opacity: idx === 0 ? cCfg.badgeFirstOp : cCfg.badgeOtherOp, depthWrite: false
    });
    return addPlane(ctx.root, cCfg.badgeSize, badgeMat, [pt.x, cCfg.badgeY, pt.z], [-HALF_PI, 0, 0]);
  });

  ctx.confessionalBooth = {
    group, worldX: cCfg.x, worldZ: cCfg.z, busy: false, queueCount: 0, massActive: false, _initialized: true,
    signCanvas, signTexture, curtainMesh, lanternGemMat: mats.lanternGemMat, grilleMat: mats.grilleMat, queueFloorMeshes
  };
}

/**
 * Updates the Confessional Booth sign, status lantern gem color, and floor queue medallion opacities.
 */
export function updateConfessionalBooth(ctx, { busy = false, queueCount = 0, massActive = false } = {}) {
  if (!ctx.confessionalBooth) return;
  const cCfg = SACRED_STATIONS_CONFIG.confessional;
  const b = ctx.confessionalBooth;
  const nextMassActive = Boolean(massActive);
  const nextBusy = !nextMassActive && Boolean(busy);
  const nextQueue = nextMassActive ? 0 : Math.max(0, Number(queueCount) || 0);
  if (b._initialized && b.busy === nextBusy && b.queueCount === nextQueue && b.massActive === nextMassActive) {
    return;
  }

  b._initialized = true;
  b.busy = nextBusy;
  b.queueCount = nextQueue;
  b.massActive = nextMassActive;

  renderConfessionalSignCanvas(b.signCanvas, { busy: nextBusy, queueCount: nextQueue, massActive: nextMassActive });
  b.signTexture.needsUpdate = true;

  if (nextMassActive) {
    b.lanternGemMat.color.setHex(cCfg.gemMassColor);
    b.lanternGemMat.emissive.setHex(cCfg.gemMassEmissive);
  } else if (nextBusy) {
    b.lanternGemMat.color.setHex(cCfg.gemBusyColor);
    b.lanternGemMat.emissive.setHex(cCfg.gemBusyEmissive);
  } else {
    b.lanternGemMat.color.setHex(cCfg.lanternGem.color);
    b.lanternGemMat.emissive.setHex(cCfg.lanternGem.emissive);
  }

  b.queueFloorMeshes.forEach((disc, idx) => {
    if (nextMassActive) {
      disc.material.opacity = cCfg.badgeMassOp;
      return;
    }
    const isOccupied = idx < nextQueue;
    disc.material.opacity = isOccupied
      ? cCfg.badgeOccupiedOp
      : nextBusy
        ? cCfg.badgeBusyOp
        : idx === 0
          ? cCfg.badgeFirstOp
          : cCfg.badgeOtherOp;
  });
}

/**
 * Builds the ornate octagonal Marble & Gold Baptistery Font ("Giếng Rửa Tội")
 * and Paschal Candle ("Nến Phục Sinh") in the Right Narthex with 8 gilded colonnettes,
 * a central Golden Cross & Holy Spirit Dove centerpiece, cascading water streams,
 * animated concentric water ripples, crimson-cross Paschal Candle, and interactive hitboxes.
 */
export function buildBaptisteryFont(ctx) {
  const bCfg = SACRED_STATIONS_CONFIG.baptistery;
  if (!ctx.baptisteryHitMeshes) ctx.baptisteryHitMeshes = [];
  if (!ctx.baptisteryWaterRipples) ctx.baptisteryWaterRipples = [];

  const bg = new THREE.Group();
  bg.position.set(...bCfg.pos);
  const hitOpts = { userData: { isBaptisteryFont: true } };

  // 1. Sculpted 3-tier octagonal sanctuary steps with golden trim rings
  addCylinder(bg, bCfg.step1Geo, ctx.mats.marbleCream, [0, bCfg.step1Y, 0], null, null, { receiveShadow: true, ...hitOpts });
  addCylinder(bg, [1.52, 1.56, 0.03, 8], ctx.mats.gold, [0, 0.145, 0]);
  addCylinder(bg, bCfg.step2Geo, ctx.mats.marbleRose, [0, bCfg.step2Y, 0], null, null, hitOpts);
  addCylinder(bg, [1.14, 1.18, 0.03, 8], ctx.mats.brightGold, [0, 0.285, 0]);

  // 2. Central fluted column + 8 gilded Gothic corner colonnettes around the octagonal basin
  addCylinder(bg, bCfg.stemGeo, ctx.mats.gold, [0, bCfg.stemY, 0], null, null, hitOpts);
  addTorus(bg, [0.46, 0.035, 10, 24], ctx.mats.brightGold, [0, 0.36, 0], [HALF_PI, 0, 0]);
  addTorus(bg, [0.48, 0.035, 10, 24], ctx.mats.brightGold, [0, 0.78, 0], [HALF_PI, 0, 0]);

  const basinMesh = addCylinder(
    bg,
    bCfg.basinGeo,
    ctx.mats.marbleCream,
    [0, bCfg.basinY, 0],
    null,
    null,
    { castShadow: true, receiveShadow: true, ...hitOpts }
  );
  addCylinder(bg, [1.03, 0.96, 0.07, 8], ctx.mats.marbleRose, [0, bCfg.waterY + 0.01, 0], null, null, hitOpts);
  addTorus(bg, [0.96, 0.038, 12, 32], ctx.mats.brightGold, [0, bCfg.waterY + 0.045, 0], [HALF_PI, 0, 0]);

  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 + Math.PI / 8;
    const colR = 0.88;
    addCylinder(
      bg,
      [0.038, 0.042, 0.44, 10],
      ctx.mats.brightGold,
      [Math.cos(ang) * colR, bCfg.basinY - 0.01, Math.sin(ang) * colR]
    );
    addSphere(
      bg,
      [0.052, 10, 8],
      ctx.mats.brightGold,
      [Math.cos(ang) * 0.95, bCfg.waterY + 0.05, Math.sin(ang) * 0.95]
    );
  }

  // 3. Shimmering Living Water + 3 animated concentric ripple rings + 4 cascading water arcs
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x35c9e8,
    emissive: 0x167896,
    emissiveIntensity: 0.86,
    roughness: 0.06,
    metalness: 0.38
  });
  const waterMesh = addCircle(bg, bCfg.waterGeo, waterMat, [0, bCfg.waterY + 0.02, 0], [-HALF_PI, 0, 0], null, hitOpts);

  for (let r = 0; r < 3; r++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: r % 2 === 0 ? 0x9cf4ff : 0xffe48f,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const rMesh = addRing(
      bg,
      [0.22 + r * 0.19, 0.255 + r * 0.19, 32],
      rMat,
      [0, bCfg.waterY + 0.028 + r * 0.002, 0],
      [-HALF_PI, 0, 0]
    );
    ctx.baptisteryWaterRipples.push({ mesh: rMesh, mat: rMat, phase: r * 1.1 });
  }

  // 4. Central Golden Pedestal, Cascading Fountain Streams, Cross & Holy Spirit Dove
  addCylinder(bg, [0.11, 0.16, 0.46, 8], ctx.mats.brightGold, [0, bCfg.waterY + 0.21, 0], null, null, hitOpts);
  addCylinder(bg, [0.22, 0.12, 0.07, 12], ctx.mats.brightGold, [0, bCfg.waterY + 0.44, 0]);

  const streamMat = new THREE.MeshBasicMaterial({
    color: 0xa6f4ff,
    transparent: true,
    opacity: 0.68
  });
  for (let s = 0; s < 4; s++) {
    const sAng = (s * Math.PI) / 2 + Math.PI / 4;
    addCylinder(
      bg,
      [0.012, 0.024, 0.36, 8],
      streamMat,
      [Math.cos(sAng) * 0.22, bCfg.waterY + 0.20, Math.sin(sAng) * 0.22],
      [Math.sin(sAng) * 0.38, 0, -Math.cos(sAng) * 0.38]
    );
  }

  // Golden Cross & Holy Spirit Dove hovering over the living water
  const doveGroup = new THREE.Group();
  doveGroup.position.set(0, bCfg.waterY + 0.68, 0);
  addBox(doveGroup, [0.055, 0.44, 0.055], ctx.mats.brightGold, [0, -0.04, -0.04], null, null, hitOpts);
  addBox(doveGroup, [0.28, 0.055, 0.055], ctx.mats.brightGold, [0, 0.04, -0.04], null, null, hitOpts);
  addTorus(doveGroup, [0.19, 0.018, 10, 24], ctx.mats.brightGold, [0, 0.02, -0.04]);

  const doveMat = ctx.mats.ivoryStatue || ctx.mats.marbleCream;
  addSphere(doveGroup, [0.068, 12, 10], doveMat, [0, 0.02, 0.05], null, [0.85, 0.78, 1.35]);
  addSphere(doveGroup, [0.042, 10, 10], doveMat, [0, 0.065, 0.13]);
  addCone(doveGroup, [0.016, 0.045, 6], ctx.mats.brightGold, [0, 0.06, 0.18], [HALF_PI, 0, 0]);
  for (const wSide of [-1, 1]) {
    addBox(
      doveGroup,
      [0.22, 0.018, 0.095],
      doveMat,
      [wSide * 0.13, 0.055, 0.04],
      [0.18, wSide * -0.22, wSide * 0.36]
    );
  }
  bg.add(doveGroup);
  ctx.baptisteryDoveGroup = doveGroup;

  if (ctx.textures?.softGlow) {
    addGlowSprite(bg, ctx.textures.softGlow, 0x99f2ff, 0.48, 1.45, [0, bCfg.waterY + 0.22, 0]);
    addGlowSprite(bg, ctx.textures.softGlow, 0xffe48f, 0.58, 1.05, [0, bCfg.waterY + 0.68, 0]);
  }

  // 5. Ornate Paschal Candle ("Nến Phục Sinh") with tiered gold stand & crimson-gold Cross relief
  const [px, , pz] = bCfg.paschalStandPos;
  addCylinder(bg, [0.28, 0.34, 0.12, 8], ctx.mats.brightGold, [px, 0.06, pz], null, null, hitOpts);
  addCylinder(bg, bCfg.paschalStandGeo, ctx.mats.brightGold, bCfg.paschalStandPos, null, null, hitOpts);
  addSphere(bg, [0.11, 12, 10], ctx.mats.brightGold, [px, 0.62, pz]);
  addCylinder(bg, [0.20, 0.12, 0.08, 12], ctx.mats.brightGold, [px, 1.14, pz]);

  const waxMat = new THREE.MeshStandardMaterial({
    color: bCfg.paschalWaxColor,
    emissive: bCfg.paschalWaxEmissive,
    emissiveIntensity: bCfg.paschalWaxEmissiveInt,
    roughness: 0.32
  });
  const paschalWaxMesh = addCylinder(bg, bCfg.paschalWaxGeo, waxMat, bCfg.paschalWaxPos, null, null, hitOpts);
  const [wx, wy, wz] = bCfg.paschalWaxPos;
  addTorus(bg, [0.094, 0.012, 8, 20], ctx.mats.brightGold, [wx, wy - 0.34, wz], [HALF_PI, 0, 0]);
  addTorus(bg, [0.094, 0.012, 8, 20], ctx.mats.brightGold, [wx, wy + 0.34, wz], [HALF_PI, 0, 0]);

  // Crimson & Gold Paschal Cross + 5 red incense grains on the front of the Paschal Candle
  const crimsonMat = ctx.mats.crimsonVelvet;
  addBox(bg, [0.026, 0.34, 0.018], crimsonMat, [wx, wy + 0.04, wz - 0.092]);
  addBox(bg, [0.14, 0.026, 0.018], crimsonMat, [wx, wy + 0.10, wz - 0.092]);
  for (const [gx, gy] of [
    [0, wy + 0.10],
    [0, wy + 0.20],
    [0, wy - 0.08],
    [-0.055, wy + 0.10],
    [0.055, wy + 0.10]
  ]) {
    addSphere(bg, [0.016, 8, 8], ctx.mats.brightGold, [wx + gx, gy, wz - 0.098]);
  }

  const pFlame = createFlameSprite(ctx, bCfg.flameSize * 1.18);
  pFlame.position.set(...bCfg.flamePos);
  bg.add(pFlame);
  ctx.altarFlames.push({ sprite: pFlame, baseY: bCfg.flamePos[1], phase: bCfg.flamePhase });
  if (ctx.textures?.softGlow) {
    addGlowSprite(bg, ctx.textures.softGlow, 0xffd269, 0.55, 1.15, bCfg.flamePos);
  }

  // Invisible generous click hitbox for Baptistery Font & Paschal Candle
  const hitBoxMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const hitBox = addCylinder(bg, [1.55, 1.55, 2.35, 12], hitBoxMat, [0, 1.18, 0], null, null, hitOpts);
  ctx.baptisteryHitMeshes.push(basinMesh, waterMesh, paschalWaxMesh, hitBox);

  ctx.root.add(bg);
}

/**
 * Spawns a shimmering 3D water & golden blessing particle fountain burst at `(x, y, z)`.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} x - World X coordinate
 * @param {number} y - World Y coordinate
 * @param {number} z - World Z coordinate
 * @param {number} [colorHex=0x7ceeff] - Primary droplet color hex
 */
export function triggerSacredWaterBlessingBurst(ctx, x, y, z, colorHex = 0x7ceeff) {
  if (!ctx || !ctx.root) return;
  if (!ctx.sacredWaterBursts) ctx.sacredWaterBursts = [];

  const group = new THREE.Group();
  group.position.set(x, y, z);
  const droplets = [];
  const dropGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const aquaMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.92 });

  const count = 18;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.2;
    const speedR = 0.45 + (i % 4) * 0.18;
    const speedY = 1.15 + (i % 5) * 0.22;
    const mesh = new THREE.Mesh(dropGeo, i % 2 === 0 ? aquaMat : goldMat);
    mesh.position.set(Math.cos(angle) * 0.12, 0.05, Math.sin(angle) * 0.12);
    group.add(mesh);
    droplets.push({
      mesh,
      vx: Math.cos(angle) * speedR,
      vy: speedY,
      vz: Math.sin(angle) * speedR
    });
  }

  ctx.root.add(group);
  ctx.sacredWaterBursts.push({
    group,
    droplets,
    dropGeo,
    aquaMat,
    goldMat,
    age: 0,
    duration: 1.35
  });
}
