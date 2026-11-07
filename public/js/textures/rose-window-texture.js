/**
 * Radial 12-Petal Gothic Rose Window Mandala Texture Generator.
 *
 * @module public/js/textures/rose-window-texture
 */

import {
  TWO_PI,
  ANISOTROPY_HIGH,
  ROSE_WINDOW_PALETTES,
  ROSE_WINDOW_CFG
} from '../config/textures-config.js';
import { createCanvas2D, buildCanvasTexture } from './canvas-helpers.js';

/**
 * Draws the 12 stained-glass lancet petals and roundels of a Gothic rose window.
 *
 * @param {CanvasRenderingContext2D} ctx - Rose window canvas context
 * @param {string[]} cols - Palette colors
 */
function drawRoseWindowPetals(ctx, cols) {
  const c = ROSE_WINDOW_CFG;
  for (let i = 0; i < c.petalCount; i++) {
    ctx.save();
    ctx.rotate((i * TWO_PI) / c.petalCount);

    ctx.beginPath();
    ctx.moveTo(0, c.startY);
    ctx.quadraticCurveTo(c.ctrlX, c.ctrlY, 0, c.tipY);
    ctx.quadraticCurveTo(-c.ctrlX, c.ctrlY, 0, c.startY);
    ctx.closePath();
    ctx.fillStyle = cols[i % cols.length];
    ctx.fill();
    ctx.lineWidth = c.petalStrokeW;
    ctx.strokeStyle = '#211009';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, c.roundelY, c.roundelOuterR, 0, TWO_PI);
    ctx.fillStyle = cols[(i + c.colShift) % cols.length];
    ctx.fill();
    ctx.lineWidth = c.roundelStrokeW;
    ctx.strokeStyle = '#211009';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, c.roundelY, c.roundelInnerR, 0, TWO_PI);
    ctx.fillStyle = 'rgba(255, 250, 224, 0.88)';
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws the concentric Gothic tracery rings, spokes, and center cross of a rose window.
 *
 * @param {CanvasRenderingContext2D} ctx - Rose window canvas context
 */
function drawRoseWindowTraceryAndCore(ctx) {
  const c = ROSE_WINDOW_CFG;
  for (const r of c.traceryRadii) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TWO_PI);
    ctx.lineWidth = r === c.auraFillR ? c.outerStrokeW : c.innerStrokeW;
    ctx.strokeStyle = '#221109';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r - c.goldInset, 0, TWO_PI);
    ctx.lineWidth = c.goldStrokeW;
    ctx.strokeStyle = 'rgba(255, 219, 138, 0.55)';
    ctx.stroke();
  }

  for (let i = 0; i < c.petalCount; i++) {
    ctx.save();
    ctx.rotate((i * TWO_PI) / c.petalCount + Math.PI / c.petalCount);
    ctx.strokeStyle = '#241109';
    ctx.lineWidth = c.spokeW;
    ctx.beginPath();
    ctx.moveTo(0, c.spokeStart);
    ctx.lineTo(0, c.spokeEnd);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(0, 0, c.coreR, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#d99826';
  ctx.fillRect(-c.crossShort, -c.crossLong, c.crossSpanShort, c.crossSpanLong);
  ctx.fillRect(-c.crossHPos, -c.crossShort, c.crossHSpan, c.crossSpanShort);
}

/**
 * Generates a radial 12-petal Gothic Rose Window mandala texture.
 *
 * @param {string} [paletteType='royal'] - Palette key ('royal' | 'marian' | 'joseph')
 * @returns {import('three').CanvasTexture} Rose window texture
 */
export function createRoseWindowTexture(paletteType = 'royal') {
  const c = ROSE_WINDOW_CFG;
  const { canvas, ctx } = createCanvas2D(c.size, c.size);
  ctx.clearRect(0, 0, c.size, c.size);

  const cols = ROSE_WINDOW_PALETTES[paletteType] || ROSE_WINDOW_PALETTES.royal;
  ctx.save();
  ctx.translate(c.center, c.center);

  ctx.fillStyle = '#1b0d07';
  ctx.beginPath();
  ctx.arc(0, 0, c.rimR, 0, TWO_PI);
  ctx.fill();

  const aura = ctx.createRadialGradient(0, 0, c.auraR0, 0, 0, c.auraR1);
  aura.addColorStop(0, '#fffbe0');
  aura.addColorStop(c.stop1, cols[c.primaryIdx]);
  aura.addColorStop(c.stop2, cols[0]);
  aura.addColorStop(1, '#1a0c08');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, c.auraFillR, 0, TWO_PI);
  ctx.fill();

  drawRoseWindowPetals(ctx, cols);
  drawRoseWindowTraceryAndCore(ctx);
  ctx.restore();

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}
