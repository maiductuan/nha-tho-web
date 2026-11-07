/**
 * Procedural stained glass, light beam, halo ring, crossing floor medallion,
 * and bell tower clock face textures.
 *
 * @module public/js/textures/stained-glass-textures
 */

import {
  TWO_PI,
  HALF_PI,
  ANISOTROPY_HIGH,
  STAINED_GLASS_PALETTES,
  STAINED_GLASS_CFG,
  CROSSING_MEDALLION_CFG,
  BELL_CLOCK_CFG
} from '../config/textures-config.js';
import { createCanvas2D, buildCanvasTexture } from './canvas-helpers.js';

/** Standard canvas sizes */
const SIZE_128 = 128;
const SIZE_256 = 256;
const SIZE_512 = 512;

/**
 * Fills the mosaic diamond/stone cells of a stained-glass window.
 *
 * @param {CanvasRenderingContext2D} ctx - Stained glass canvas context
 * @param {string[]} colors - Active color palette
 */
function fillStainedGlassMosaicCells(ctx, colors) {
  const c = STAINED_GLASS_CFG;
  for (let y = c.startPad; y < c.endY; y += c.cellH) {
    for (let x = c.startPad; x < c.endX; x += c.cellW) {
      const col = colors[Math.floor((x * c.hashX + y * c.hashY) % colors.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + c.outerPad, y + c.outerPad, c.cellW - c.outerShrink, c.cellH - c.outerShrink);

      ctx.fillStyle = 'rgba(255,255,230,0.28)';
      ctx.fillRect(x + c.innerPad, y + c.innerPad, c.cellW - c.innerShrink, c.cellH - c.innerShrink);
    }
  }
}

/**
 * Generates an arched stained-glass window texture with mosaic cells and a central cross.
 *
 * @param {string} [paletteType='amber'] - Palette key ('amber' | 'rose' | 'royal' | 'marian' | 'emerald')
 * @returns {import('three').CanvasTexture} Stained glass texture
 */
export function createStainedGlassTexture(paletteType = 'amber') {
  const c = STAINED_GLASS_CFG;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  ctx.fillStyle = '#1d0e08';
  ctx.fillRect(0, 0, c.w, c.h);

  const colors = STAINED_GLASS_PALETTES[paletteType] || STAINED_GLASS_PALETTES.amber;
  fillStainedGlassMosaicCells(ctx, colors);

  const glow = ctx.createRadialGradient(c.glowX, c.glowY, c.glowR0, c.glowX, c.glowY, c.glowR1);
  glow.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
  glow.addColorStop(c.glowStopMid, 'rgba(255, 198, 88, 0.45)');
  glow.addColorStop(1, 'rgba(255, 140, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, c.w, c.h);

  ctx.fillStyle = '#fff5cc';
  ctx.strokeStyle = '#24120b';
  ctx.lineWidth = c.crossLineW;
  ctx.fillRect(c.vX, c.vY, c.vW, c.vH);
  ctx.strokeRect(c.vX, c.vY, c.vW, c.vH);
  ctx.fillRect(c.hX, c.hY, c.hW, c.hH);
  ctx.strokeRect(c.hX, c.hY, c.hW, c.hH);

  ctx.strokeStyle = '#211009';
  ctx.lineWidth = c.borderW;
  ctx.strokeRect(c.borderPad, c.borderPad, c.borderWRect, c.borderHRect);
  ctx.beginPath();
  ctx.arc(c.glowX, c.archY, c.archR, 0, TWO_PI);
  ctx.stroke();

  return buildCanvasTexture(canvas);
}

/**
 * Generates a soft radial candle/halo glow sprite texture.
 *
 * @returns {import('three').CanvasTexture} Soft glow texture
 */
export function createSoftGlowTexture() {
  const { canvas, ctx } = createCanvas2D(SIZE_128, SIZE_128);
  const center = 64;
  const innerR = 2;
  const outerR = 62;
  const stop1 = 0.25;
  const stop2 = 0.6;
  const g = ctx.createRadialGradient(center, center, innerR, center, center, outerR);
  g.addColorStop(0, 'rgba(255, 252, 232, 1)');
  g.addColorStop(stop1, 'rgba(255, 214, 120, 0.85)');
  g.addColorStop(stop2, 'rgba(255, 152, 48, 0.28)');
  g.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE_128, SIZE_128);

  return buildCanvasTexture(canvas);
}

/**
 * Generates the sacred golden VIP halo ring texture with 16 radial rays.
 *
 * @returns {import('three').CanvasTexture} Halo ring texture
 */
export function createHaloRingTexture() {
  const { canvas, ctx } = createCanvas2D(SIZE_256, SIZE_256);
  const center = 128;
  const r0 = 40;
  const r1 = 124;
  const stop1 = 0.68;
  const stop2 = 0.84;
  const g = ctx.createRadialGradient(center, center, r0, center, center, r1);
  g.addColorStop(0, 'rgba(255, 215, 105, 0.16)');
  g.addColorStop(stop1, 'rgba(255, 210, 95, 0.55)');
  g.addColorStop(stop2, 'rgba(255, 244, 190, 0.92)');
  g.addColorStop(1, 'rgba(255, 190, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE_256, SIZE_256);

  const rayCount = 16;
  const rayInner = 78;
  const rayOuter = 106;
  const rayLineW = 2.5;
  ctx.save();
  ctx.translate(center, center);
  ctx.strokeStyle = 'rgba(255, 244, 195, 0.7)';
  ctx.lineWidth = rayLineW;
  for (let i = 0; i < rayCount; i++) {
    ctx.rotate(TWO_PI / rayCount);
    ctx.beginPath();
    ctx.moveTo(rayInner, 0);
    ctx.lineTo(rayOuter, 0);
    ctx.stroke();
  }
  ctx.restore();

  return buildCanvasTexture(canvas);
}

/**
 * Generates a volumetric window light-beam gradient texture.
 *
 * @returns {import('three').CanvasTexture} Light beam texture
 */
export function createLightBeamTexture() {
  const { canvas, ctx } = createCanvas2D(SIZE_128, SIZE_512);
  const midStop = 0.5;
  const vStop1 = 0.18;
  const vStop2 = 0.75;

  const hGrad = ctx.createLinearGradient(0, 0, SIZE_128, 0);
  hGrad.addColorStop(0, 'rgba(255, 220, 140, 0)');
  hGrad.addColorStop(midStop, 'rgba(255, 232, 175, 0.42)');
  hGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, SIZE_128, SIZE_512);

  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, SIZE_512);
  vGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vGrad.addColorStop(vStop1, 'rgba(0,0,0,0.95)');
  vGrad.addColorStop(vStop2, 'rgba(0,0,0,0.45)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, SIZE_128, SIZE_512);

  return buildCanvasTexture(canvas);
}

/**
 * Draws the 8-point Basilica compass star and center cross of the crossing medallion.
 *
 * @param {CanvasRenderingContext2D} ctx - Crossing medallion context
 */
function drawCrossingCompassStar(ctx) {
  const c = CROSSING_MEDALLION_CFG;
  for (let i = 0; i < c.points; i++) {
    ctx.save();
    ctx.rotate(i * c.angleStep);
    ctx.beginPath();
    ctx.moveTo(0, c.tipY);
    ctx.lineTo(c.sideX, c.sideY);
    ctx.lineTo(0, c.baseY);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#fff2cf' : '#852420';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, c.tipY);
    ctx.lineTo(-c.sideX, c.sideY);
    ctx.lineTo(0, c.baseY);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#d8a548' : '#591614';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(0, 0, c.centerDiscR, 0, TWO_PI);
  ctx.fillStyle = '#7c1e1c';
  ctx.fill();
  ctx.lineWidth = c.centerStrokeW;
  ctx.strokeStyle = '#f5cb70';
  ctx.stroke();

  ctx.fillStyle = '#ffe39c';
  ctx.fillRect(-c.cShort, -c.cLong, c.cSpanShort, c.cSpanLong);
  ctx.fillRect(-c.cLong, -c.cShort, c.cSpanLong, c.cSpanShort);
}

/**
 * Generates the grand inlaid marble and gold crossing compass star floor medallion texture.
 *
 * @returns {import('three').CanvasTexture} Crossing medallion texture
 */
export function createCrossingMedallionTexture() {
  const c = CROSSING_MEDALLION_CFG;
  const { canvas, ctx } = createCanvas2D(c.size, c.size);
  ctx.clearRect(0, 0, c.size, c.size);
  ctx.save();
  ctx.translate(c.center, c.center);

  for (const [radius, fillCol] of c.baseDiscs) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TWO_PI);
    ctx.fillStyle = fillCol;
    ctx.fill();
  }

  for (const r of c.ringRadii) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.lineWidth = c.ringLineW;
    ctx.strokeStyle = '#e7b95a';
    ctx.stroke();
  }

  drawCrossingCompassStar(ctx);
  ctx.restore();

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}

/**
 * Draws the 8-point center star, 60 minute ticks, 12 Roman numerals, and center boss of the clock.
 *
 * @param {CanvasRenderingContext2D} ctx - Bell tower clock canvas context
 */
function drawClockTicksAndNumerals(ctx) {
  const c = BELL_CLOCK_CFG;
  for (let i = 0; i < c.starPoints; i++) {
    ctx.save();
    ctx.translate(c.cx, c.cy);
    ctx.rotate(i * c.starStep);
    ctx.beginPath();
    ctx.moveTo(0, c.starTipY);
    ctx.lineTo(c.starBaseX, c.starBaseY);
    ctx.lineTo(-c.starBaseX, c.starBaseY);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffd978' : '#d69e3a';
    ctx.fill();
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < c.totalTicks; i++) {
    const ang = (i * Math.PI) / c.halfTurnTicks - HALF_PI;
    const isHour = i % c.hourMod === 0;
    const r1 = isHour ? c.rHourIn : c.rMinIn;
    ctx.beginPath();
    ctx.moveTo(c.cx + Math.cos(ang) * r1, c.cy + Math.sin(ang) * r1);
    ctx.lineTo(c.cx + Math.cos(ang) * c.rTickOut, c.cy + Math.sin(ang) * c.rTickOut);
    ctx.lineWidth = isHour ? c.wHour : c.wMin;
    ctx.strokeStyle = '#3b1e0a';
    ctx.stroke();
  }

  for (let h = 0; h < c.totalHours; h++) {
    const ang = (h * Math.PI) / c.halfTurnHours - HALF_PI;
    ctx.fillStyle = '#2d1406';
    ctx.font = '800 30px "Cinzel", Georgia, serif';
    ctx.fillText(c.numerals[h], c.cx + Math.cos(ang) * c.numeralR, c.cy + Math.sin(ang) * c.numeralR);
  }

  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.bossR, 0, TWO_PI);
  ctx.fillStyle = '#ffd873';
  ctx.fill();
  ctx.lineWidth = c.bossStrokeW;
  ctx.strokeStyle = '#3b1e0a';
  ctx.stroke();
}

/**
 * Generates the illuminated ornate Roman-numeral cathedral bell tower clock texture.
 *
 * @returns {import('three').CanvasTexture} Bell tower clock texture
 */
export function createBellTowerClockTexture() {
  const c = BELL_CLOCK_CFG;
  const { canvas, ctx } = createCanvas2D(c.size, c.size);
  ctx.clearRect(0, 0, c.size, c.size);

  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.outerR, 0, TWO_PI);
  ctx.fillStyle = '#3a1d0c';
  ctx.fill();
  ctx.lineWidth = c.outerStrokeW;
  ctx.strokeStyle = '#f3c662';
  ctx.stroke();

  const dialGrad = ctx.createRadialGradient(c.cx, c.cy, c.dialR0, c.cx, c.cy, c.dialR1);
  dialGrad.addColorStop(0, '#fffdf4');
  dialGrad.addColorStop(c.dialStop, '#f8e6bd');
  dialGrad.addColorStop(1, '#d7b06a');
  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.dialFillR, 0, TWO_PI);
  ctx.fillStyle = dialGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.filigreeR, 0, TWO_PI);
  ctx.lineWidth = c.filigreeW;
  ctx.strokeStyle = '#8c5818';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c.cx, c.cy, c.coreR, 0, TWO_PI);
  ctx.fillStyle = '#1d325e';
  ctx.fill();
  ctx.lineWidth = c.coreW;
  ctx.strokeStyle = '#f0c05a';
  ctx.stroke();

  drawClockTicksAndNumerals(ctx);
  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}
