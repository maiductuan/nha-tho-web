/**
 * Procedural surface textures for the 3D Cathedral: royal red carpet,
 * basilica marble floor, carved wood, altar cloth, terracotta brick wall,
 * and limestone ashlar masonry.
 *
 * @module public/js/textures/surface-textures
 */

import * as THREE from 'three';
import { randomFloat, randomInt } from '../core/math-utils.js';
import {
  TWO_PI,
  HALF_PI,
  ANISOTROPY_HIGH,
  CARPET_BORDER_STRIPS,
  BRICK_WALL_PALETTE,
  STONE_ASHLAR_SHADES,
  SURFACE_TEX_CFG
} from '../config/textures-config.js';
import { createCanvas2D, buildCanvasTexture } from './canvas-helpers.js';

/** Canvas dimensions and repeat constants for surface textures */
const SIZE_256 = 256;
const SIZE_512 = 512;
const SIZE_1024 = 1024;
const TILE_128 = 128;
const CARPET_NOISE_COUNT = 420;
const CARPET_NOISE_SPECK = 2;
const HALF_PROB = 0.5;
const CARPET_REPEAT_Y = 14;
const MARBLE_REPEAT_X = 12;
const MARBLE_REPEAT_Y = 20;
const DEFAULT_BRICK_REPEAT_X = 6;
const DEFAULT_BRICK_REPEAT_Y = 5;
const DEFAULT_ASHLAR_REPEAT = 4;

/**
 * Stamps a repeatable velvet micro-pile noise pattern onto the carpet canvas.
 *
 * @param {CanvasRenderingContext2D} ctx - Carpet canvas 2D context
 */
function fillCarpetVelvetNoise(ctx) {
  const { canvas: noiseTile, ctx: nCtx } = createCanvas2D(TILE_128, TILE_128);
  for (let i = 0; i < CARPET_NOISE_COUNT; i++) {
    const x = randomInt(0, TILE_128);
    const y = randomInt(0, TILE_128);
    nCtx.fillStyle = randomFloat() > HALF_PROB ? 'rgba(255,205,140,0.035)' : 'rgba(30,0,5,0.07)';
    nCtx.fillRect(x, y, CARPET_NOISE_SPECK, CARPET_NOISE_SPECK);
  }
  const velvetPattern = ctx.createPattern(noiseTile, 'repeat');
  if (velvetPattern) {
    ctx.fillStyle = velvetPattern;
    ctx.fillRect(0, 0, SIZE_512, SIZE_1024);
  }
}

/**
 * Draws the golden side border strips and scroll rings along the red carpet.
 *
 * @param {CanvasRenderingContext2D} ctx - Carpet canvas 2D context
 */
function drawCarpetBordersAndScrolls(ctx) {
  const c = SURFACE_TEX_CFG.carpet;
  for (const [bx, bw, col] of CARPET_BORDER_STRIPS) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 0, bw, SIZE_1024);
  }
  ctx.strokeStyle = '#ecc067';
  ctx.lineWidth = c.scrollLineW;
  for (let y = c.scrollStartY; y < SIZE_1024; y += c.scrollStepY) {
    ctx.beginPath();
    ctx.arc(c.scrollLeftX, y, c.scrollRadius, 0, TWO_PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.scrollRightX, y, c.scrollRadius, 0, TWO_PI);
    ctx.stroke();
  }
}

/**
 * Draws a single sacred golden floral-cross medallion on the center aisle carpet.
 *
 * @param {CanvasRenderingContext2D} ctx - Carpet canvas 2D context
 * @param {number} cy - Center Y coordinate of the medallion
 */
function drawSingleCarpetMedallion(ctx, cy) {
  const c = SURFACE_TEX_CFG.carpet;
  ctx.save();
  ctx.translate(SIZE_256, cy);
  ctx.strokeStyle = 'rgba(243, 199, 107, 0.72)';
  ctx.lineWidth = c.outerLineW;
  ctx.beginPath();
  ctx.moveTo(0, -c.diamondY);
  ctx.lineTo(c.diamondX, 0);
  ctx.lineTo(0, c.diamondY);
  ctx.lineTo(-c.diamondX, 0);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 221, 145, 0.85)';
  ctx.lineWidth = c.innerLineW;
  ctx.beginPath();
  ctx.arc(0, 0, c.ringRadius, 0, TWO_PI);
  ctx.stroke();

  ctx.fillStyle = 'rgba(238, 189, 92, 0.55)';
  for (let a = 0; a < c.petalCount; a++) {
    ctx.save();
    ctx.rotate(a * HALF_PI);
    ctx.beginPath();
    ctx.moveTo(0, c.petalStart);
    ctx.quadraticCurveTo(c.petalCtrlX, c.petalCtrlY, 0, c.petalTipY);
    ctx.quadraticCurveTo(-c.petalCtrlX, c.petalCtrlY, 0, c.petalStart);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = '#ffe099';
  ctx.beginPath();
  ctx.arc(0, 0, c.centerDotRadius, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

/**
 * Generates the royal crimson and gold velvet center-aisle carpet texture.
 *
 * @returns {THREE.CanvasTexture} Red carpet texture
 */
export function createRedCarpetTexture() {
  const c = SURFACE_TEX_CFG.carpet;
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_1024);
  const bg = ctx.createLinearGradient(0, 0, SIZE_512, 0);
  bg.addColorStop(0, '#680a10');
  bg.addColorStop(c.stopOuter, '#8f1119');
  bg.addColorStop(c.stopMid, '#a91922');
  bg.addColorStop(c.stopInner, '#8f1119');
  bg.addColorStop(1, '#680a10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SIZE_512, SIZE_1024);

  fillCarpetVelvetNoise(ctx);
  drawCarpetBordersAndScrolls(ctx);

  for (let cy = TILE_128; cy < SIZE_1024; cy += SIZE_256) {
    drawSingleCarpetMedallion(ctx, cy);
  }

  return buildCanvasTexture(canvas, {
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: 1,
    repeatY: CARPET_REPEAT_Y,
    anisotropy: ANISOTROPY_HIGH
  });
}

/**
 * Draws a single veined marble tile cell and grout border.
 *
 * @param {CanvasRenderingContext2D} ctx - Marble floor context
 * @param {number} gx - Grid X index
 * @param {number} gy - Grid Y index
 */
function drawMarbleTileCell(ctx, gx, gy) {
  const c = SURFACE_TEX_CFG.marble;
  const step = TILE_128;
  const x0 = gx * step;
  const y0 = gy * step;

  ctx.fillStyle = (gx + gy) % 2 === 0 ? 'rgba(255, 236, 200, 0.16)' : 'rgba(130, 88, 42, 0.10)';
  ctx.fillRect(x0, y0, step, step);

  ctx.strokeStyle = 'rgba(255, 244, 222, 0.22)';
  ctx.lineWidth = c.veinW;
  ctx.beginPath();
  ctx.moveTo(x0 + c.startOffX, y0 + c.startBaseY + ((gx * c.startHashMult) % c.startHashMod));
  ctx.bezierCurveTo(x0 + c.cp1x, y0 + c.cp1y, x0 + c.cp2x, y0 + c.cp2y, x0 + c.endX, y0 + c.endY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(110, 72, 34, 0.32)';
  ctx.lineWidth = c.groutW;
  ctx.strokeRect(x0, y0, step, step);
}

/**
 * Generates the warm honey-cream tiled basilica marble floor texture.
 *
 * @returns {THREE.CanvasTexture} Marble floor texture
 */
export function createMarbleFloorTexture() {
  const c = SURFACE_TEX_CFG.marble;
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_512);
  ctx.fillStyle = '#c8a574';
  ctx.fillRect(0, 0, SIZE_512, SIZE_512);

  for (let gx = 0; gx < c.gridCount; gx++) {
    for (let gy = 0; gy < c.gridCount; gy++) {
      drawMarbleTileCell(ctx, gx, gy);
    }
  }

  ctx.fillStyle = 'rgba(155, 102, 46, 0.42)';
  for (let gx = 1; gx < c.gridCount; gx++) {
    for (let gy = 1; gy < c.gridCount; gy++) {
      const x = gx * TILE_128;
      const y = gy * TILE_128;
      ctx.beginPath();
      ctx.moveTo(x, y - c.diamondHalf);
      ctx.lineTo(x + c.diamondHalf, y);
      ctx.lineTo(x, y + c.diamondHalf);
      ctx.lineTo(x - c.diamondHalf, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  return buildCanvasTexture(canvas, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX: MARBLE_REPEAT_X,
    repeatY: MARBLE_REPEAT_Y,
    anisotropy: ANISOTROPY_HIGH
  });
}

/**
 * Generates a warm walnut wood grain procedural texture.
 *
 * @returns {THREE.CanvasTexture} Wood grain texture
 */
export function createWoodTexture() {
  const c = SURFACE_TEX_CFG.wood;
  const { canvas, ctx } = createCanvas2D(SIZE_256, SIZE_256);
  ctx.fillStyle = '#4a2614';
  ctx.fillRect(0, 0, SIZE_256, SIZE_256);

  for (let y = 0; y < SIZE_256; y += c.rowStep) {
    const v = Math.sin(y * c.freqY) * c.waveAmp + (randomFloat() * c.noiseRange - c.noiseOffset);
    const r = Math.min(c.maxByte, Math.max(c.minR, c.baseR + v));
    const g = Math.min(c.maxByte, Math.max(c.minG, c.baseG + v * c.scaleG));
    const b = Math.min(c.maxByte, Math.max(c.minB, c.baseB + v * c.scaleB));
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, y, SIZE_256, c.rowStep);
  }

  return buildCanvasTexture(canvas, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping
  });
}

/**
 * Draws the central golden medallion and flanking crosses on the altar cloth.
 *
 * @param {CanvasRenderingContext2D} ctx - Altar cloth canvas context
 */
function drawAltarMedallionAndCrosses(ctx) {
  const c = SURFACE_TEX_CFG.altar;
  ctx.save();
  ctx.translate(SIZE_256, c.medY);
  ctx.strokeStyle = '#c8922e';
  ctx.lineWidth = c.outerW;
  ctx.beginPath();
  ctx.arc(0, 0, c.outerR, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = '#e7b958';
  ctx.lineWidth = c.innerW;
  ctx.beginPath();
  ctx.arc(0, 0, c.innerR, 0, TWO_PI);
  ctx.stroke();

  ctx.fillStyle = '#cf962c';
  ctx.fillRect(c.vX, c.vY, c.vW, c.vH);
  ctx.fillRect(c.hX, c.hY, c.hW, c.hH);
  ctx.restore();

  for (const fx of c.flankXs) {
    ctx.fillStyle = 'rgba(207, 150, 44, 0.75)';
    ctx.fillRect(fx - c.flankVX, c.flankVY, c.flankVW, c.flankVH);
    ctx.fillRect(fx - c.flankHX, c.flankHY, c.flankHW, c.flankHH);
  }
}

/**
 * Generates the ivory-white liturgical altar cloth texture with golden brocade.
 *
 * @returns {THREE.CanvasTexture} Altar cloth texture
 */
export function createAltarClothTexture() {
  const c = SURFACE_TEX_CFG.altar;
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_256);

  const grad = ctx.createLinearGradient(0, 0, 0, SIZE_256);
  grad.addColorStop(0, '#fffdf7');
  grad.addColorStop(c.stopMid, '#f5ebd8');
  grad.addColorStop(1, '#e6d2ad');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SIZE_512, SIZE_256);

  ctx.fillStyle = '#d4a03e';
  ctx.fillRect(0, 0, SIZE_512, c.topTrimH);
  ctx.fillRect(0, c.botTrimY, SIZE_512, c.botTrimH);

  ctx.fillStyle = '#ecc268';
  for (let x = c.laceStartX; x < SIZE_512; x += c.laceStepX) {
    ctx.beginPath();
    ctx.arc(x, c.laceY, c.laceRadius, 0, Math.PI);
    ctx.fill();
  }

  drawAltarMedallionAndCrosses(ctx);
  return buildCanvasTexture(canvas);
}

/**
 * Iterates over a staggered masonry grid and invokes cellRenderer for each visible block.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {number} rows - Number of horizontal courses
 * @param {number} cols - Number of blocks per course
 * @param {Function} cellRenderer - Block renderer callback
 */
function renderStaggeredMasonryGrid(ctx, rows, cols, cellRenderer) {
  const rowH = SIZE_512 / rows;
  const colW = SIZE_512 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * HALF_PROB);
    const y = r * rowH;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      if (x + colW <= 0 || x >= SIZE_512) continue;
      cellRenderer(ctx, r, col, x, y, colW, rowH);
    }
  }
}

/**
 * Draws a single terracotta brick with sunlit bevel and shadow edges.
 *
 * @param {CanvasRenderingContext2D} ctx - Brick wall canvas context
 * @param {number} r - Row index
 * @param {number} col - Column index
 * @param {number} x - Block X coordinate
 * @param {number} y - Block Y coordinate
 * @param {number} colW - Brick column width
 * @param {number} rowH - Brick row height
 */
function drawSingleBrick(ctx, r, col, x, y, colW, rowH) {
  const c = SURFACE_TEX_CFG.brick;
  const hash = Math.abs((r * c.hashRowMult + (col + c.hashColOffset) * c.hashColMult + r * col * c.hashCrossMult) % BRICK_WALL_PALETTE.length);
  const baseHex = BRICK_WALL_PALETTE[hash];

  const bx = x + c.mortar * c.half;
  const by = y + c.mortar * c.half;
  const bw = colW - c.mortar;
  const bh = rowH - c.mortar;

  const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, '#7d3b24');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by, bw, bh);

  ctx.fillStyle = 'rgba(255, 228, 196, 0.28)';
  ctx.fillRect(bx, by, bw, c.bevelLight);
  ctx.fillRect(bx, by, c.bevelLight, bh);

  ctx.fillStyle = 'rgba(42, 16, 8, 0.36)';
  ctx.fillRect(bx, by + bh - c.bevelDark, bw, c.bevelDark);
  ctx.fillRect(bx + bw - c.bevelDark, by, c.bevelDark, bh);

  ctx.fillStyle = (r + col) % 2 === 0 ? 'rgba(255, 240, 215, 0.06)' : 'rgba(30, 12, 5, 0.07)';
  ctx.fillRect(bx + c.grainPadX, by + c.grainPadY, bw - c.grainPadW, bh * c.grainScaleH);
}

/**
 * Generates the seamless cathedral terracotta-brick and sandstone masonry wall texture.
 *
 * @param {number} [repeatX=6] - Horizontal tiling factor
 * @param {number} [repeatY=5] - Vertical tiling factor
 * @returns {THREE.CanvasTexture} Brick wall texture
 */
export function createCathedralBrickWallTexture(repeatX = DEFAULT_BRICK_REPEAT_X, repeatY = DEFAULT_BRICK_REPEAT_Y) {
  const c = SURFACE_TEX_CFG.brick;
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_512);
  ctx.fillStyle = '#d8c3a5';
  ctx.fillRect(0, 0, SIZE_512, SIZE_512);

  renderStaggeredMasonryGrid(ctx, c.rows, c.cols, drawSingleBrick);

  for (const bandY of [0, SIZE_256]) {
    ctx.fillStyle = '#e5cfaf';
    ctx.fillRect(0, bandY, SIZE_512, c.beltBandH);
    ctx.fillStyle = 'rgba(90, 50, 24, 0.45)';
    ctx.fillRect(0, bandY + c.beltShadowOffset, SIZE_512, c.beltShadowH);
  }

  return buildCanvasTexture(canvas, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX,
    repeatY,
    anisotropy: ANISOTROPY_HIGH
  });
}

/**
 * Draws a single carved limestone ashlar stone block.
 *
 * @param {CanvasRenderingContext2D} ctx - Stone ashlar canvas context
 * @param {number} r - Row index
 * @param {number} col - Column index
 * @param {number} x - Block X coordinate
 * @param {number} y - Block Y coordinate
 * @param {number} colW - Column width
 * @param {number} rowH - Row height
 */
function drawSingleAshlarBlock(ctx, r, col, x, y, colW, rowH) {
  const c = SURFACE_TEX_CFG.ashlar;
  const shade = STONE_ASHLAR_SHADES[Math.abs(r * c.rowMult + (col + c.colOffset) * c.colMult) % STONE_ASHLAR_SHADES.length];

  ctx.fillStyle = shade;
  ctx.fillRect(x + c.padOuter, y + c.padOuter, colW - c.padTotalOuter, rowH - c.padTotalOuter);

  ctx.strokeStyle = 'rgba(255, 250, 238, 0.45)';
  ctx.lineWidth = c.padOuter;
  ctx.strokeRect(x + c.padInner, y + c.padInner, colW - c.padTotalInner, rowH - c.padTotalInner);

  ctx.fillStyle = 'rgba(72, 48, 24, 0.25)';
  ctx.fillRect(x + c.padOuter, y + rowH - c.padTotalOuter, colW - c.padTotalOuter, c.padOuter);
}

/**
 * Generates the seamless carved limestone ashlar block texture for bell towers and buttresses.
 *
 * @param {number} [repeatX=4] - Horizontal tiling factor
 * @param {number} [repeatY=4] - Vertical tiling factor
 * @returns {THREE.CanvasTexture} Stone ashlar texture
 */
export function createStoneAshlarTexture(repeatX = DEFAULT_ASHLAR_REPEAT, repeatY = DEFAULT_ASHLAR_REPEAT) {
  const c = SURFACE_TEX_CFG.ashlar;
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_512);
  ctx.fillStyle = '#bfa37c';
  ctx.fillRect(0, 0, SIZE_512, SIZE_512);

  renderStaggeredMasonryGrid(ctx, c.rows, c.cols, drawSingleAshlarBlock);

  return buildCanvasTexture(canvas, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    repeatX,
    repeatY,
    anisotropy: ANISOTROPY_HIGH
  });
}
