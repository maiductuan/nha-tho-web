/**
 * Basilica liturgical furniture: 15 Altar & VIP Prie-Dieu Kneelers,
 * 56 Velvet-Cushioned Wooden Pews (336 seats), and 8 Suspended Golden Chandeliers.
 *
 * @module public/js/cathedral/furniture-pews
 */

import * as THREE from 'three';
import { FURNITURE_PEWS_CONFIG, COURTYARD_GROTTO_CONFIG } from '../config/cathedral-config.js';
import {
  batchStaticGroup,
  createFlameSprite,
  addBox,
  addCylinder,
  addSphere,
  addTorus,
  addPlane
} from './materials-registry.js';

const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const HALF_FACTOR = 0.5;
const SIDES = [-1, 1];

/**
 * Builds the 3 VIP Sanctuary Prie-Dieu kneelers on the upper Sanctuary terrace (slots 0..2).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Material} vipVelvetMat - VIP velvet material
 */
function buildVipKneelers(ctx, vipVelvetMat) {
  const kCfg = FURNITURE_PEWS_CONFIG.kneelers;

  kCfg.vipPositions.forEach((cfg, idx) => {
    const kGroup = new THREE.Group();
    kGroup.position.set(cfg.x, cfg.y, cfg.z);

    addBox(kGroup, kCfg.vipBaseGeo, ctx.mats.gold, [0, kCfg.vipBaseY, 0]);
    addBox(kGroup, kCfg.vipCushionGeo, vipVelvetMat, [0, kCfg.vipCushionY, 0]);
    addBox(kGroup, kCfg.vipDeskGeo, ctx.mats.wood, kCfg.vipDeskPos);
    addBox(kGroup, kCfg.vipArmGeo, vipVelvetMat, kCfg.vipArmPos, [kCfg.vipArmRotX, 0, 0]);

    const haloMat = new THREE.MeshBasicMaterial({
      map: ctx.textures.haloRing,
      transparent: true,
      opacity: kCfg.vipHaloOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloMesh = addPlane(kGroup, kCfg.vipHaloSize, haloMat, [0, kCfg.vipHaloY, 0], [-HALF_PI, 0, 0]);

    const beamMat = new THREE.MeshBasicMaterial({
      map: ctx.textures.lightBeam,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beamMesh = addPlane(kGroup, kCfg.vipBeamSize, beamMat, kCfg.vipBeamPos, null, null, { visible: false });

    ctx.root.add(kGroup);
    ctx.kneelSlotPositions[idx] = {
      x: cfg.x,
      y: cfg.y + kCfg.vipSlotAddY,
      z: cfg.z + kCfg.vipSlotAddZ,
      tier: 'vip',
      haloMesh,
      beamMesh
    };
  });
}

/**
 * Builds the 12 velvet Altar Rail kneelers spanning the Sanctuary steps (slots 3..14).
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildAltarRailKneelers(ctx) {
  const kCfg = FURNITURE_PEWS_CONFIG.kneelers;
  const ky = kCfg.altarY;
  const kz = kCfg.altarZ;

  kCfg.altarXOrder.forEach((ax, i) => {
    const slotIndex = kCfg.altarStartSlot + i;
    const kGroup = new THREE.Group();
    kGroup.position.set(ax, ky, kz);

    addBox(kGroup, kCfg.altarTrimGeo, ctx.mats.gold, [0, kCfg.altarTrimY, 0]);
    addBox(kGroup, kCfg.altarPadGeo, ctx.mats.crimsonVelvet, [0, kCfg.altarPadY, 0]);

    const haloMat = new THREE.MeshBasicMaterial({
      map: ctx.textures.softGlow,
      color: kCfg.altarHaloColor,
      transparent: true,
      opacity: kCfg.altarHaloOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloMesh = addPlane(kGroup, kCfg.altarHaloSize, haloMat, [0, kCfg.altarHaloY, 0], [-HALF_PI, 0, 0]);

    ctx.root.add(kGroup);
    ctx.kneelSlotPositions[slotIndex] = {
      x: ax,
      y: ky + kCfg.altarSlotAddY,
      z: kz + kCfg.altarSlotAddZ,
      tier: 'altar',
      haloMesh,
      beamMesh: null
    };
  });
}

/**
 * Builds all 15 Altar & VIP Prie-Dieu kneeling spots.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildKneelers(ctx) {
  const kCfg = FURNITURE_PEWS_CONFIG.kneelers;
  const vipVelvetMat = new THREE.MeshStandardMaterial({
    color: kCfg.vipVelvet.color,
    emissive: kCfg.vipVelvet.emissive,
    emissiveIntensity: kCfg.vipVelvet.emissiveInt,
    roughness: kCfg.vipVelvet.roughness
  });
  buildVipKneelers(ctx, vipVelvetMat);
  buildAltarRailKneelers(ctx);
}

/**
 * Builds a single carved wooden pew bench group with plush crimson velvet cushion and gold trim.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} pewWidth - Pew width in meters
 * @returns {THREE.Group} Pew bench group
 */
export function buildPewBenchGroup(ctx, pewWidth) {
  const pCfg = FURNITURE_PEWS_CONFIG.pews;
  const pewGroup = new THREE.Group();

  addBox(pewGroup, [pewWidth, pCfg.benchH, pCfg.benchD], ctx.mats.wood, [0, pCfg.benchY, 0], null, null, { castShadow: true, receiveShadow: true });
  addBox(pewGroup, [pewWidth - pCfg.cushionSubW, pCfg.cushionH, pCfg.cushionD], ctx.mats.crimsonVelvet, [0, pCfg.cushionY, pCfg.cushionZ]);
  addBox(pewGroup, [pewWidth, pCfg.backH, pCfg.backD], ctx.mats.wood, [0, pCfg.backY, pCfg.backZ], [pCfg.backRotX, 0, 0], null, { castShadow: true });
  addBox(pewGroup, [pewWidth + pCfg.trimAddW, pCfg.trimH, pCfg.trimD], ctx.mats.gold, [0, pCfg.trimY, pCfg.trimZ]);

  const halfEnd = pewWidth * HALF_FACTOR + pCfg.endXOff;
  for (const endX of [-halfEnd, halfEnd]) {
    addBox(pewGroup, pCfg.endPanelGeo, ctx.mats.darkWalnut, [endX, pCfg.endPanelY, pCfg.endPanelZ], null, null, { castShadow: true });
    addSphere(pewGroup, pCfg.finialGeo, ctx.mats.gold, [endX, pCfg.finialY, pCfg.endPanelZ]);
  }

  addBox(pewGroup, pCfg.midLegGeo, ctx.mats.darkWalnut, [0, pCfg.midLegY, 0]);
  return pewGroup;
}

/**
 * Builds 56 wooden pews arranged in 14 rows × 4 blocks (336 synchronized seat positions).
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildPews(ctx) {
  const pCfg = FURNITURE_PEWS_CONFIG.pews;
  ctx.pewSeatPositions = new Array(pCfg.numRows * pCfg.seatsPerRow);

  for (let row = 0; row < pCfg.numRows; row++) {
    const rz = pCfg.firstRowZ + row * pCfg.rowSpacing;
    const baseIdx = row * pCfg.seatsPerRow;

    for (const side of SIDES) {
      const innerPew = buildPewBenchGroup(ctx, pCfg.innerW);
      innerPew.position.set(side * pCfg.innerX, 0, rz);
      batchStaticGroup(ctx, innerPew);

      for (let col = 0; col < pCfg.innerCols; col++) {
        const sx = side * (pCfg.innerStartX + col * pCfg.innerStepX);
        const seatIdx = side === -1 ? baseIdx + col : baseIdx + pCfg.innerCols + col;
        ctx.pewSeatPositions[seatIdx] = {
          x: sx,
          y: 0,
          z: rz + pCfg.seatZOff,
          aisleZ: rz + pCfg.aisleZOff,
          side
        };
      }

      const outerPew = buildPewBenchGroup(ctx, pCfg.outerW);
      outerPew.position.set(side * pCfg.outerX, 0, rz);
      batchStaticGroup(ctx, outerPew);

      for (let col = 0; col < pCfg.outerCols; col++) {
        const sx = side * (pCfg.outerStartX + col * pCfg.outerStepX);
        const seatIdx =
          side === -1
            ? baseIdx + pCfg.outerLeftBase + col
            : baseIdx + pCfg.outerRightBase + col;
        ctx.pewSeatPositions[seatIdx] = {
          x: sx,
          y: 0,
          z: rz + pCfg.seatZOff,
          aisleZ: rz + pCfg.aisleZOff,
          side
        };
      }
    }
  }
}

/**
 * Builds 8 suspended two-tier golden basilica chandeliers with 8 candle flames each.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildChandeliers(ctx) {
  const cCfg = FURNITURE_PEWS_CONFIG.chandeliers;

  for (const cz of cCfg.zList) {
    for (const side of SIDES) {
      const cg = new THREE.Group();
      cg.position.set(side * cCfg.x, cCfg.y, cz);

      addCylinder(cg, cCfg.chainGeo, ctx.mats.gold, [0, cCfg.chainY, 0]);
      addTorus(cg, cCfg.wheel1Geo, ctx.mats.brightGold, null, [HALF_PI, 0, 0]);
      addTorus(cg, cCfg.wheel2Geo, ctx.mats.brightGold, [0, cCfg.wheel2Y, 0], [HALF_PI, 0, 0]);
      addSphere(cg, cCfg.finialGeo, ctx.mats.brightGold, [0, cCfg.finialY, 0]);

      for (let k = 0; k < cCfg.candleCount; k++) {
        const a = k * QUARTER_PI;
        const fl = createFlameSprite(ctx, cCfg.flameSize);
        fl.position.set(Math.cos(a) * cCfg.candleR, cCfg.candleY, Math.sin(a) * cCfg.candleR);
        cg.add(fl);
      }

      batchStaticGroup(ctx, cg);
    }
  }
}

/**
 * Builds a single sculpted granite & marble courtyard bench group.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {object} bc - Bench placement config { x, z, rotY }
 * @returns {THREE.Group} Constructed bench group
 */
function buildSingleStoneBench(ctx, bc) {
  const b = COURTYARD_GROTTO_CONFIG.benches;
  const bg = new THREE.Group();
  bg.position.set(bc.x, 0, bc.z);
  bg.rotation.y = bc.rotY;

  for (const legX of b.legXs) {
    addBox(bg, b.footPlinthGeo, ctx.mats.stoneWarm, [legX, b.footPlinthY, b.legZ]);
    addBox(bg, b.legPedGeo, ctx.mats.stoneLight, [legX, b.legPedY, b.legZ], null, null, { castShadow: true, receiveShadow: true });
    addBox(bg, b.legTrimGeo, ctx.mats.gold, [legX, b.legTrimY, b.legZ]);
  }

  addBox(bg, b.seatSlabGeo, ctx.mats.marbleCream, b.seatSlabPos, null, null, { castShadow: true, receiveShadow: true });
  addBox(bg, b.seatInlayGeo, ctx.mats.marbleRose, b.seatInlayPos);
  addCylinder(bg, b.bullnoseGeo, ctx.mats.marbleCream, b.bullnosePos, [0, 0, HALF_PI]);

  for (const armSide of SIDES) {
    const ax = armSide * (b.w * HALF_FACTOR - b.armInX);
    addBox(bg, b.armPostGeo, ctx.mats.stoneLight, [ax, b.armPostY, b.armPostZ]);
    addBox(bg, b.armBarGeo, ctx.mats.marbleCream, [ax, b.armBarY, b.armBarZ], null, null, { castShadow: true });
    addSphere(bg, b.armFinialGeo, ctx.mats.gold, [ax, b.armFinialY, b.armFinialZ]);
  }

  const backRot = [b.backRotX, 0, 0];
  addBox(bg, b.backrestGeo, ctx.mats.marbleCream, b.backrestPos, backRot, null, { castShadow: true, receiveShadow: true });
  addBox(bg, b.backInlayGeo, ctx.mats.marbleRose, b.backInlayPos, backRot);
  addBox(bg, b.backTopGoldGeo, ctx.mats.gold, b.backTopGoldPos);
  addBox(bg, b.crossVGeo, ctx.mats.brightGold, b.crossVPos, backRot);
  addBox(bg, b.crossHGeo, ctx.mats.brightGold, b.crossHPos, backRot);
  return bg;
}

/**
 * Builds the 10 sculpted granite & marble courtyard benches (30 seats total).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} courtyardGroup - Batched static courtyard group
 */
export function buildCourtyardStoneBenches(ctx, courtyardGroup) {
  const b = COURTYARD_GROTTO_CONFIG.benches;
  ctx.courtyardBenchConfigs = b.configs;
  const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });

  b.configs.forEach((bc, bIdx) => {
    courtyardGroup.add(buildSingleStoneBench(ctx, bc));

    const hitBox = addBox(ctx.root, b.hitBoxGeo, hitBoxMat, [bc.x, b.hitBoxY, bc.z], [0, bc.rotY, 0], null, {
      userData: { isCourtyardBench: true, benchIndex: bIdx }
    });
    ctx.courtyardBenchHitMeshes.push(hitBox);

    const cosR = Math.cos(bc.rotY);
    const sinR = Math.sin(bc.rotY);
    for (const lx of b.seatLxs) {
      ctx.courtyardBenchSeats.push({
        seatIndex: ctx.courtyardBenchSeats.length, benchIndex: bIdx,
        x: bc.x + lx * cosR + b.seatLz * sinR, y: 0, z: bc.z - lx * sinR + b.seatLz * cosR,
        rotY: bc.rotY,
        aisleX: bc.x + lx * cosR + b.aisleLz * sinR, aisleZ: bc.z - lx * sinR + b.aisleLz * cosR
      });
    }
  });
}
