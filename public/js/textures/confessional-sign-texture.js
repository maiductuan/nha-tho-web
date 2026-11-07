/**
 * Confessional booth carved diamond lattice grille, dynamic occupancy sign,
 * and numbered golden queue floor badge textures.
 *
 * @module public/js/textures/confessional-sign-texture
 */

import { TWO_PI, ANISOTROPY_MED, CONFESSIONAL_TEX_CFG } from '../config/textures-config.js';
import {
  createCanvas2D,
  buildCanvasTexture,
  drawRoundRectPath,
  clampCanvasText
} from './canvas-helpers.js';

/** Standard canvas sizes */
const SIZE_256 = 256;
const SIZE_512 = 512;
const HALF = 0.5;

/**
 * Generates the carved wooden diamond lattice grille texture for the confessional booth.
 *
 * @returns {import('three').CanvasTexture} Confessional grille texture
 */
export function createConfessionalGrilleTexture() {
  const c = CONFESSIONAL_TEX_CFG;
  const { canvas, ctx } = createCanvas2D(c.grilleSize, c.grilleSize);

  const bg = ctx.createRadialGradient(c.center, c.center, c.r0, c.center, c.center, c.r1);
  bg.addColorStop(0, '#ffd47e');
  bg.addColorStop(c.stopMid, '#b8681e');
  bg.addColorStop(1, '#3d1d09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.grilleSize, c.grilleSize);

  ctx.fillStyle = 'rgba(255, 240, 195, 0.36)';
  ctx.fillRect(c.crossVX, c.crossVY, c.crossVW, c.crossVH);
  ctx.fillRect(c.crossHX, c.crossHY, c.crossHW, c.crossVW);

  ctx.strokeStyle = '#2d1406';
  ctx.lineWidth = c.slatW;
  for (let i = -c.grilleSize; i <= SIZE_512; i += c.step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + c.grilleSize, c.grilleSize);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, c.grilleSize);
    ctx.lineTo(i + c.grilleSize, 0);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(235, 180, 92, 0.45)';
  ctx.lineWidth = c.bevelW;
  for (let i = -c.grilleSize; i <= SIZE_512; i += c.step) {
    ctx.beginPath();
    ctx.moveTo(i + c.bevelW, 0);
    ctx.lineTo(i + c.bevelEnd, c.grilleSize);
    ctx.stroke();
  }

  ctx.strokeStyle = '#d4a348';
  ctx.lineWidth = c.frameW;
  ctx.strokeRect(c.framePad, c.framePad, c.frameSize, c.frameSize);

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_MED });
}

/**
 * Draws the backdrop, gilded borders, and anonymous header banner of the confessional sign.
 *
 * @param {CanvasRenderingContext2D} ctx - Sign 2D context
 * @param {number} W - Canvas width
 * @param {number} H - Canvas height
 */
function drawConfessionalSignHeader(ctx, W, H) {
  const c = CONFESSIONAL_TEX_CFG;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a1219');
  bg.addColorStop(HALF, '#1e0c10');
  bg.addColorStop(1, '#130709');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawRoundRectPath(ctx, c.outerPad, c.outerPad, W - c.outerShrink, H - c.outerShrink, c.outerRad);
  ctx.strokeStyle = '#f2c76e';
  ctx.lineWidth = c.outerLineW;
  ctx.stroke();

  drawRoundRectPath(ctx, c.innerPad, c.innerPad, W - c.innerShrink, H - c.innerShrink, c.innerRad);
  ctx.strokeStyle = 'rgba(242, 199, 110, 0.42)';
  ctx.lineWidth = c.innerLineW;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffd884';
  ctx.font = '800 32px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('✟ BỤC XƯNG TỘI • TÒA GIẢI TỘI ✟', W * HALF, c.headerY);

  drawRoundRectPath(ctx, c.anonX, c.anonY, W - c.anonMarginW, c.anonH, c.anonRad);
  const anonGrad = ctx.createLinearGradient(c.anonX, c.anonY, W - c.anonX, c.anonBotY);
  anonGrad.addColorStop(0, 'rgba(246, 196, 69, 0.24)');
  anonGrad.addColorStop(HALF, 'rgba(255, 217, 112, 0.34)');
  anonGrad.addColorStop(1, 'rgba(246, 196, 69, 0.24)');
  ctx.fillStyle = anonGrad;
  ctx.fill();
  ctx.strokeStyle = '#ffe082';
  ctx.lineWidth = c.anonLineW;
  ctx.stroke();

  ctx.fillStyle = '#fff6d6';
  ctx.font = '800 40px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('🔒 XƯNG TỘI 100% ẨN DANH', W * HALF, c.anonTextY);

  ctx.fillStyle = '#edd1a1';
  ctx.font = '600 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('Xưng tội từng người 1 • Cha khuyên nhủ & đọc kinh sám hối', W * HALF, c.subTextY);
}

/**
 * Renders the dynamic 3D Confessional Booth Sign canvas.
 *
 * @param {HTMLCanvasElement} canvas - Target canvas element
 * @param {object} [options={}] - Live occupancy and Mass state
 */
export function renderConfessionalSignCanvas(
  canvas,
  { busy = false, queueCount = 0, massActive = false } = {}
) {
  const c = CONFESSIONAL_TEX_CFG;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);
  drawConfessionalSignHeader(ctx, W, H);

  drawRoundRectPath(ctx, c.pillX, c.pillY, W - c.pillMarginW, c.pillH, c.pillRad);
  if (massActive) {
    ctx.fillStyle = 'rgba(196, 128, 18, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#ffd269';
    ctx.lineWidth = c.pillLineW;
    ctx.stroke();

    ctx.fillStyle = '#fff1c4';
    ctx.font = '800 25px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(
      clampCanvasText(ctx, '⛪ ĐANG CỬ HÀNH THÁNH LỄ — TẠM NGƯNG GIẢI TỘI', W - c.pillTextMargin),
      W * HALF,
      c.pillTextY
    );
  } else if (busy) {
    ctx.fillStyle = 'rgba(185, 34, 48, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#ff7b86';
    ctx.lineWidth = c.pillLineW;
    ctx.stroke();

    ctx.fillStyle = '#ffd4d8';
    ctx.font = '800 25px "Be Vietnam Pro", "Segoe UI", sans-serif';
    const qLabel =
      queueCount > 0
        ? `🔴 ĐANG XƯNG TỘI (1/1) • ĐANG XẾP HÀNG: ${queueCount} NGƯỜI`
        : '🔴 ĐANG CÓ NGƯỜI XƯNG TỘI • BẤM ĐỂ XẾP HÀNG';
    ctx.fillText(clampCanvasText(ctx, qLabel, W - c.pillTextMargin), W * HALF, c.pillTextY);
  } else {
    ctx.fillStyle = 'rgba(26, 138, 76, 0.38)';
    ctx.fill();
    ctx.strokeStyle = '#6cf0a6';
    ctx.lineWidth = c.pillLineW;
    ctx.stroke();

    ctx.fillStyle = '#d7ffe7';
    ctx.font = '800 26px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('🟢 ĐANG TRỐNG — BẤM VÀO BỤC ĐỂ XƯNG TỘI', W * HALF, c.pillTextY);
  }

  ctx.fillStyle = 'rgba(255, 224, 156, 0.85)';
  ctx.font = '600 19px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(
    massActive
      ? 'Cha đang dâng Lễ trên Cung Thánh • Mở lại Bục Xưng Tội sau khi tan Lễ'
      : 'Chạm trực tiếp vào Bục Xưng Tội hoặc nhấn phím [C] để vào / xếp hàng',
    W * HALF,
    c.hintY
  );
}

/**
 * Creates the Confessional Booth Sign canvas and THREE.CanvasTexture pair.
 *
 * @param {object} [initialData={}] - Initial occupancy state
 * @returns {{ canvas: HTMLCanvasElement, texture: import('three').CanvasTexture }}
 */
export function createConfessionalSignTexture(initialData = {}) {
  const { canvas } = createCanvas2D(CONFESSIONAL_TEX_CFG.signW, CONFESSIONAL_TEX_CFG.signH);
  renderConfessionalSignCanvas(canvas, initialData);
  const texture = buildCanvasTexture(canvas, { noMipmaps: true });
  return { canvas, texture };
}

/**
 * Generates a numbered golden floor marker texture (#1..#4) for the confessional queue.
 *
 * @param {number} [positionNum=1] - Queue spot number
 * @returns {import('three').CanvasTexture} Queue floor badge texture
 */
export function createQueueFloorBadgeTexture(positionNum = 1) {
  const { canvas, ctx } = createCanvas2D(SIZE_256, SIZE_256);
  const center = 128;
  const r0 = 42;
  const r1 = 124;
  const stopMid = 0.75;
  const fillR = 122;
  const ring1R = 96;
  const ring1W = 7;
  const ring2R = 82;
  const ring2W = 2.5;
  const labelY = 92;
  const numY = 144;

  ctx.clearRect(0, 0, SIZE_256, SIZE_256);

  const rad = ctx.createRadialGradient(center, center, r0, center, center, r1);
  rad.addColorStop(0, 'rgba(54, 24, 14, 0.88)');
  rad.addColorStop(stopMid, 'rgba(38, 15, 9, 0.82)');
  rad.addColorStop(1, 'rgba(255, 206, 104, 0.0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(center, center, fillR, 0, TWO_PI);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 214, 118, 0.88)';
  ctx.lineWidth = ring1W;
  ctx.beginPath();
  ctx.arc(center, center, ring1R, 0, TWO_PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 224, 150, 0.42)';
  ctx.lineWidth = ring2W;
  ctx.beginPath();
  ctx.arc(center, center, ring2R, 0, TWO_PI);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97e';
  ctx.font = '700 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('XẾP HÀNG', center, labelY);

  ctx.fillStyle = '#fff7df';
  ctx.font = '800 54px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(`#${positionNum}`, center, numY);

  return buildCanvasTexture(canvas);
}
