/**
 * Dynamic 3D Framed Good Deed Photo and Short Story Canvas Renderer
 * for the Parish Community Hall Good Deeds Wall.
 *
 * @module public/js/textures/good-deed-frame-texture
 */

import { GOOD_DEED_CFG } from '../config/textures-config.js';
import {
  createCanvas2D,
  buildCanvasTexture,
  drawRoundRectPath,
  clampCanvasText,
  wrapMultiLinesCanvas,
  formatRelativePlaqueTime,
  drawFittedPhotoOnCanvas
} from './canvas-helpers.js';

/** Half multiplier for center alignment */
const HALF = 0.5;

/**
 * Draws the walnut gallery frame background and double gilded borders.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {number} W - Design width
 * @param {number} H - Design height
 */
function drawGoodDeedFrameBase(ctx, W, H) {
  const outerPad = 10;
  const outerShrink = 20;
  const outerRad = 20;
  const outerLineW = 8;
  const innerPad = 20;
  const innerShrink = 40;
  const innerRad = 14;
  const innerLineW = 2.5;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a160c');
  bg.addColorStop(HALF, '#1f1008');
  bg.addColorStop(1, '#160a05');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#eab957';
  ctx.lineWidth = outerLineW;
  drawRoundRectPath(ctx, outerPad, outerPad, W - outerShrink, H - outerShrink, outerRad);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 232, 168, 0.52)';
  ctx.lineWidth = innerLineW;
  drawRoundRectPath(ctx, innerPad, innerPad, W - innerShrink, H - innerShrink, innerRad);
  ctx.stroke();
}

/**
 * Draws the right-side invitation copy and CTA pill of an empty Good Deed frame.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {number} W - Design width
 */
function drawEmptyPlaceholderRightCta(ctx, W) {
  const c = GOOD_DEED_CFG;
  const rcx = c.rightStartX + (W - c.rightMarginW) * HALF;
  ctx.font = '800 30px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#fff1c8';
  ctx.fillText('MỖI NGƯỜI DÂN ĐÓNG GÓP 1 CÂU CHUYỆN ĐẸP', rcx, c.rHeadY);

  ctx.font = '500 24px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#e0be8b';
  ctx.fillText('Tải lên 1 tấm ảnh việc tốt kèm câu chuyện ngắn (≤ 200 ký tự).', rcx, c.rLine1Y);
  ctx.fillText('Sau khi Admin duyệt, ảnh & câu chuyện sẽ hiển thị', rcx, c.rLine2Y);
  ctx.fillText('trang trọng và sắc nét ngay trên bức tường này.', rcx, c.rLine3Y);

  const btnX = rcx - c.btnW * HALF;
  drawRoundRectPath(ctx, btnX, c.btnY, c.btnW, c.btnH, c.btnRad);
  ctx.fillStyle = 'rgba(36, 152, 88, 0.54)';
  ctx.fill();
  ctx.strokeStyle = '#92ffbe';
  ctx.lineWidth = c.btnLineW;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Be Vietnam Pro", sans-serif';
  ctx.fillText('➕ BẤM VÀO ĐÂY ĐỂ ĐĂNG ẢNH VIỆC TỐT', rcx, c.btnY + c.btnH * HALF);
}

/**
 * Draws the inviting empty placeholder state for an unfilled Good Deed wall frame.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {number} W - Design width
 * @param {number} H - Design height
 * @param {number} slotIndex - Zero-based frame slot index
 */
function drawEmptyGoodDeedPlaceholder(ctx, W, H, slotIndex) {
  const c = GOOD_DEED_CFG;
  const glow = ctx.createRadialGradient(W * HALF, H * HALF, c.emptyGlowR0, W * HALF, H * HALF, c.emptyGlowR1);
  glow.addColorStop(0, 'rgba(110, 210, 145, 0.16)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(c.emptyGlowPad, c.emptyGlowPad, W - c.emptyGlowShrink, H - c.emptyGlowShrink);

  drawRoundRectPath(ctx, c.lx, c.ly, c.lw, c.lh, c.lRad);
  ctx.fillStyle = 'rgba(255, 240, 205, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 203, 108, 0.35)';
  ctx.lineWidth = c.lLineW;
  ctx.stroke();

  const lcx = c.lx + c.lw * HALF;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 84px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#ffe59e';
  ctx.fillText('🌱', lcx, c.iconY);

  ctx.font = '800 32px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#ffe59c';
  ctx.fillText(`GÓC VIỆC TỐT #${slotIndex + 1}`, lcx, c.titleY);

  ctx.font = '600 22px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#dfc192';
  ctx.fillText('Chia sẻ bức ảnh làm việc tốt', lcx, c.sub1Y);
  ctx.fillText('& câu chuyện ngắn lan tỏa yêu thương', lcx, c.sub2Y);

  drawEmptyPlaceholderRightCta(ctx, W);
}

/**
 * Draws the left high-resolution photo region of a populated Good Deed wall frame.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {HTMLImageElement|null} loadedImg - Loaded image or null while loading
 */
function drawGoodDeedPhotoPanel(ctx, loadedImg) {
  const px = GOOD_DEED_CFG.photoX;
  const py = GOOD_DEED_CFG.photoY;
  const pw = GOOD_DEED_CFG.photoW;
  const ph = GOOD_DEED_CFG.photoH;
  const rad = 16;
  const bezelW = 3.5;
  const iconOffsetY = 22;
  const textOffsetY = 34;

  drawRoundRectPath(ctx, px, py, pw, ph, rad);
  ctx.fillStyle = '#100703';
  ctx.fill();

  if (loadedImg && (loadedImg.complete || loadedImg.naturalWidth > 0)) {
    try {
      drawFittedPhotoOnCanvas(ctx, loadedImg, px, py, pw, ph, rad);
    } catch (_err) {
      // Ignore cross-origin or incomplete image draw failure
    }
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd984';
    ctx.font = '700 58px "Be Vietnam Pro", sans-serif';
    ctx.fillText('🖼️', px + pw * HALF, py + ph * HALF - iconOffsetY);
    ctx.fillStyle = '#e4c493';
    ctx.font = '600 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Đang tải ảnh việc tốt...', px + pw * HALF, py + ph * HALF + textOffsetY);
    ctx.restore();
  }

  drawRoundRectPath(ctx, px, py, pw, ph, rad);
  ctx.strokeStyle = '#f2c464';
  ctx.lineWidth = bezelW;
  ctx.stroke();
}

/**
 * Draws the wrapped story lines and bottom CTA strip inside the right story panel.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {object} item - Approved good deed item
 * @param {number} rx - Right panel X
 * @param {number} ry - Right panel Y
 * @param {number} rw - Right panel width
 * @param {number} rh - Right panel height
 * @param {number} padX - Inner text left X
 * @param {number} innerW - Inner text width
 */
function drawGoodDeedStoryBodyAndCta(ctx, item, rx, ry, rw, rh, padX, innerW) {
  const c = GOOD_DEED_CFG;
  const borderW = 2;
  const storyRaw = String(item.story || '').trim() || 'Lan tỏa yêu thương trong giáo xứ.';
  ctx.font = 'italic 500 23.5px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#fff5e0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapMultiLinesCanvas(ctx, `“${storyRaw}”`, innerW, c.maxStoryLines);
  let lineY = ry + c.storyStartOffY;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], padX, lineY);
    lineY += c.storyLineStep;
  }

  const ctaY = ry + rh - c.ctaH - c.ctaBottomPad;
  drawRoundRectPath(ctx, padX, ctaY, innerW, c.ctaH, c.ctaRad);
  ctx.fillStyle = 'rgba(242, 196, 100, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 136, 0.55)';
  ctx.lineWidth = borderW;
  ctx.stroke();

  ctx.fillStyle = '#ffe59e';
  ctx.font = '700 18.5px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🔍 Bấm xem ảnh lớn & chia sẻ', rx + rw * HALF, ctaY + c.ctaH * HALF);
}

/**
 * Draws the right author, timestamp, story text, and CTA plaque region.
 *
 * @param {CanvasRenderingContext2D} ctx - Frame canvas 2D context
 * @param {object} item - Approved good deed item
 */
function drawGoodDeedStoryPanel(ctx, item) {
  const c = GOOD_DEED_CFG;
  const rx = c.storyX;
  const ry = c.storyY;
  const rw = c.designW - rx - c.storyMarginRight;
  const rh = c.storyH;
  const borderW = 2;

  drawRoundRectPath(ctx, rx, ry, rw, rh, c.lRad);
  ctx.fillStyle = 'rgba(255, 240, 208, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 196, 100, 0.36)';
  ctx.lineWidth = borderW;
  ctx.stroke();

  const padX = rx + c.innerPad;
  const innerW = rw - c.innerShrink;

  ctx.font = '700 17px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#98f5be';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌟 GƯƠNG SÁNG VIỆC TỐT', padX, ry + c.badgeOffY);

  ctx.font = '800 29px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#ffe59c';
  ctx.fillText(clampCanvasText(ctx, `🌱 ${item.authorName || 'Giáo dân'}`, innerW), padX, ry + c.authorOffY);

  const timeStr = formatRelativePlaqueTime(item) || 'Đã duyệt lên tường';
  ctx.font = '600 18.5px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#d8b786';
  ctx.fillText(timeStr, padX, ry + c.timeOffY);

  ctx.strokeStyle = 'rgba(245, 200, 106, 0.32)';
  ctx.lineWidth = c.divLineW;
  ctx.beginPath();
  ctx.moveTo(padX, ry + c.divOffY);
  ctx.lineTo(rx + rw - c.innerPad, ry + c.divOffY);
  ctx.stroke();

  drawGoodDeedStoryBodyAndCta(ctx, item, rx, ry, rw, rh, padX, innerW);
}

/**
 * Renders the 3D Framed Good Deed Photo and Short Story onto a canvas.
 *
 * @param {HTMLCanvasElement} canvas - Target canvas element
 * @param {object} [options={}] - Item data, slot index, and preloaded image
 */
export function renderGoodDeedWallFrameCanvas(
  canvas,
  { item = null, slotIndex = 0, loadedImg = null } = {}
) {
  const W = GOOD_DEED_CFG.designW;
  const H = GOOD_DEED_CFG.designH;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

  drawGoodDeedFrameBase(ctx, W, H);

  if (!item) {
    drawEmptyGoodDeedPlaceholder(ctx, W, H, slotIndex);
    ctx.restore();
    return;
  }

  drawGoodDeedPhotoPanel(ctx, loadedImg);
  drawGoodDeedStoryPanel(ctx, item);
  ctx.restore();
}

/**
 * Creates a Good Deed Wall Frame canvas and THREE.CanvasTexture pair.
 *
 * @param {number} [slotIndex=0] - Frame slot index
 * @returns {{ canvas: HTMLCanvasElement, texture: import('three').CanvasTexture }}
 */
export function createGoodDeedWallFrameTexture(slotIndex = 0) {
  const { canvas } = createCanvas2D(GOOD_DEED_CFG.canvasW, GOOD_DEED_CFG.canvasH);
  renderGoodDeedWallFrameCanvas(canvas, { item: null, slotIndex });
  const texture = buildCanvasTexture(canvas, { noMipmaps: true });
  return { canvas, texture };
}
