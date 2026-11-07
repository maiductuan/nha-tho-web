/**
 * Procedural 3D Honor Board (Bảng Vàng Công Ích & Đóng Góp Gần Đây)
 * canvas renderer and THREE.CanvasTexture builder.
 *
 * @module public/js/textures/honor-board-texture
 */

import { TWO_PI, HONOR_BOARD_CFG } from '../config/textures-config.js';
import {
  createCanvas2D,
  buildCanvasTexture,
  drawRoundRectPath,
  clampCanvasText,
  wrapTwoLinesCanvas,
  formatRelativePlaqueTime
} from './canvas-helpers.js';

/** Half multiplier for center alignment */
const HALF = 0.5;

/**
 * Draws the royal lacquer background, golden glow, ornate borders, and corner medallions.
 *
 * @param {CanvasRenderingContext2D} ctx - Honor board 2D context
 * @param {number} W - Canvas width
 * @param {number} H - Canvas height
 */
function drawHonorBoardBackdrop(ctx, W, H) {
  const c = HONOR_BOARD_CFG;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#36130b');
  bg.addColorStop(c.stop1, '#280e07');
  bg.addColorStop(c.stop2, '#1a0803');
  bg.addColorStop(1, '#120502');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const topGlow = ctx.createRadialGradient(W * HALF, c.glowY, c.glowR0, W * HALF, c.glowY, c.glowR1);
  topGlow.addColorStop(0, 'rgba(255, 206, 102, 0.28)');
  topGlow.addColorStop(c.glowStop, 'rgba(230, 152, 40, 0.08)');
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, c.glowH);

  ctx.strokeStyle = '#e7b854';
  ctx.lineWidth = c.outerLineW;
  drawRoundRectPath(ctx, c.outerPad, c.outerPad, W - c.outerShrink, H - c.outerShrink, c.outerRad);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 228, 156, 0.68)';
  ctx.lineWidth = c.innerLineW;
  drawRoundRectPath(ctx, c.innerPad, c.innerPad, W - c.innerShrink, H - c.innerShrink, c.innerRad);
  ctx.stroke();

  const corners = [
    [c.cornerInset, c.cornerInset],
    [W - c.cornerInset, c.cornerInset],
    [c.cornerInset, H - c.cornerInset],
    [W - c.cornerInset, H - c.cornerInset]
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#ffd97d';
    ctx.beginPath();
    ctx.arc(cx, cy, c.cornerRadius, 0, TWO_PI);
    ctx.fill();
  }
}

/**
 * Draws the sacred cross emblem, board title, subtitle, purpose note, and diamond divider.
 *
 * @param {CanvasRenderingContext2D} ctx - Honor board 2D context
 * @param {number} W - Canvas width
 * @param {string} title - Board title text
 * @param {string} subtitle - Board subtitle text
 * @param {number} totalCount - Total contributor count
 */
function drawHonorBoardHeader(ctx, W, title, subtitle, totalCount) {
  const c = HONOR_BOARD_CFG;
  const centerX = W * HALF;

  ctx.fillStyle = '#ffe294';
  ctx.font = '700 42px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✟', centerX, c.crossY);

  ctx.fillStyle = '#ffe08c';
  ctx.font = '800 33px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(clampCanvasText(ctx, title.toUpperCase(), W - c.titleMargin), centerX, c.titleY);

  const subText = totalCount > 0 ? `${subtitle} • ${totalCount} TẤM LÒNG` : subtitle;
  ctx.fillStyle = '#e8c488';
  ctx.font = '600 19px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(clampCanvasText(ctx, subText, W - c.titleMargin), centerX, c.subY);

  ctx.fillStyle = '#ffd984';
  ctx.font = '600 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(
    clampCanvasText(ctx, 'Chi phí để duy trì server cho Nhà Thờ và ủng hộ tác giả', W - c.noteMargin),
    centerX,
    c.noteY
  );

  ctx.strokeStyle = 'rgba(255, 214, 122, 0.55)';
  ctx.lineWidth = c.divLineW;
  ctx.beginPath();
  ctx.moveTo(c.divX, c.divY);
  ctx.lineTo(W - c.divX, c.divY);
  ctx.stroke();

  ctx.fillStyle = '#ffd97d';
  ctx.beginPath();
  ctx.moveTo(centerX, c.diamondTopY);
  ctx.lineTo(centerX + c.diamondHalfW, c.divY);
  ctx.lineTo(centerX, c.diamondBotY);
  ctx.lineTo(centerX - c.diamondHalfW, c.divY);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws the right-aligned amount and relative timestamp metadata on a donor row card,
 * returning the total occupied width on the right edge.
 *
 * @param {CanvasRenderingContext2D} ctx - Honor board 2D context
 * @param {object} item - Donor row item
 * @param {string} mode - 'top' or 'recent'
 * @param {boolean} showAmount - Whether to render the donation amount
 * @param {number} rightEdgeX - Right edge X coordinate
 * @param {number} badgeY - Vertical center of the top row
 * @returns {number} Width occupied by right metadata
 */
function drawDonorCardRightMeta(ctx, item, mode, showAmount, rightEdgeX, badgeY) {
  let rightMetaWidth = 0;
  const amtGap = 14;
  const timeGap = 16;

  if (showAmount && Number(item.amount) > 0) {
    const amtStr = `${new Intl.NumberFormat('vi-VN').format(Number(item.amount))}đ`;
    ctx.font = '800 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillStyle = '#ffd975';
    ctx.textAlign = 'right';
    ctx.fillText(amtStr, rightEdgeX, badgeY);
    rightMetaWidth += ctx.measureText(amtStr).width + amtGap;
  }

  if (mode === 'recent') {
    const timeStr = formatRelativePlaqueTime(item);
    if (timeStr) {
      ctx.font = '600 16px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(232, 204, 156, 0.80)';
      ctx.textAlign = 'right';
      ctx.fillText(timeStr, rightEdgeX - rightMetaWidth, badgeY + 1);
      rightMetaWidth += ctx.measureText(timeStr).width + timeGap;
    }
  }
  return rightMetaWidth;
}

/**
 * Draws a single donor row card on the honor board.
 *
 * @param {CanvasRenderingContext2D} ctx - Honor board 2D context
 * @param {object} item - Donor entry
 * @param {number} idx - Row index (0-4)
 * @param {number} curY - Card top Y coordinate
 * @param {number} cardW - Card width
 * @param {string} mode - Board mode ('top' | 'recent')
 * @param {boolean} showAmount - Whether to show donation amount
 */
function drawHonorBoardDonorCard(ctx, item, idx, curY, cardW, mode, showAmount) {
  const c = HONOR_BOARD_CFG;
  const isTopThree = mode === 'top' && idx < c.topCutoff;

  drawRoundRectPath(ctx, c.cardX, curY, cardW, c.cardH, c.cardRadius);
  ctx.fillStyle = isTopThree ? 'rgba(255, 198, 86, 0.14)' : 'rgba(255, 236, 196, 0.065)';
  ctx.fill();

  ctx.strokeStyle = isTopThree ? 'rgba(255, 217, 122, 0.62)' : 'rgba(255, 210, 120, 0.26)';
  ctx.lineWidth = isTopThree ? c.topLineW : c.regLineW;
  ctx.stroke();

  const badgeX = c.cardX + c.badgeOffsetX;
  const badgeY = curY + c.badgeOffsetY;
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, c.badgeRadius, 0, TWO_PI);
  ctx.fillStyle = isTopThree ? c.topThreeColors[idx] : 'rgba(255, 212, 122, 0.22)';
  ctx.fill();

  ctx.fillStyle = isTopThree ? '#261203' : '#ffe29a';
  ctx.font = '800 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mode === 'top' ? `#${idx + 1}` : '✟', badgeX, badgeY + 1);

  const rightMetaW = drawDonorCardRightMeta(ctx, item, mode, showAmount, c.cardX + cardW - c.rightPad, badgeY);

  ctx.font = '700 23.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillStyle = '#fff7e6';
  ctx.textAlign = 'left';
  const maxNameW = Math.max(c.minNameW, cardW - c.namePadW - rightMetaW);
  ctx.fillText(clampCanvasText(ctx, item.donorName || 'Giáo dân', maxNameW), c.cardX + c.nameOffsetX, badgeY);

  const msgRaw = String(item.message || '').trim() || 'Cầu bình an cho gia đình và cộng đoàn';
  ctx.font = 'italic 500 18.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillStyle = '#ebd0a2';
  const msgLines = wrapTwoLinesCanvas(ctx, `"${msgRaw}"`, cardW - c.msgPadW);
  if (msgLines[0]) ctx.fillText(msgLines[0], c.cardX + c.msgOffsetX, curY + c.line1OffsetY);
  if (msgLines[1]) ctx.fillText(msgLines[1], c.cardX + c.msgOffsetX, curY + c.line2OffsetY);
}

/**
 * Renders the complete Honor Board 2D canvas.
 *
 * @param {HTMLCanvasElement} canvas - Target canvas element
 * @param {object} [options={}] - Honor board rendering configuration
 */
export function renderHonorBoardCanvas(
  canvas,
  {
    mode = 'top',
    title = 'BẢNG VÀNG TOP CÔNG ÍCH',
    subtitle = 'VINH DANH TOP 5 ĐÓNG GÓP',
    items = [],
    showAmount = true,
    totalCount = 0
  } = {}
) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  drawHonorBoardBackdrop(ctx, W, H);
  drawHonorBoardHeader(ctx, W, title, subtitle, totalCount);

  const list = Array.isArray(items) ? items.slice(0, HONOR_BOARD_CFG.maxRows) : [];
  if (list.length === 0) {
    const emptyLine1Offset = 18;
    const emptyLine2Offset = 22;
    ctx.fillStyle = 'rgba(255, 232, 184, 0.78)';
    ctx.font = '600 24px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('Chưa có danh sách ghi danh', W * HALF, H * HALF - emptyLine1Offset);
    ctx.fillStyle = 'rgba(222, 192, 145, 0.72)';
    ctx.font = '500 20px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('Quét mã QR để đóng góp & lưu lời cầu nguyện', W * HALF, H * HALF + emptyLine2Offset);
  } else {
    let curY = HONOR_BOARD_CFG.cardStartY;
    const cardW = W - HONOR_BOARD_CFG.cardMarginW;
    list.forEach((item, idx) => {
      drawHonorBoardDonorCard(ctx, item, idx, curY, cardW, mode, showAmount);
      curY += HONOR_BOARD_CFG.cardH + HONOR_BOARD_CFG.cardGapY;
    });
  }

  const footerX = 56;
  const footerOffsetY = 84;
  const footerMarginW = 112;
  const footerH = 42;
  const footerRad = 21;
  const footerLineW = 1.8;
  const footerTextOffsetY = 63;
  drawRoundRectPath(ctx, footerX, H - footerOffsetY, W - footerMarginW, footerH, footerRad);
  ctx.fillStyle = 'rgba(240, 184, 72, 0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 125, 0.55)';
  ctx.lineWidth = footerLineW;
  ctx.stroke();

  ctx.fillStyle = '#ffe6a3';
  ctx.font = '700 18.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⛶ Bấm vào bảng để hiện lên màn hình • [G] Quét QR', W * HALF, H - footerTextOffsetY);
}

/**
 * Creates a dynamic Honor Board canvas and THREE.CanvasTexture pair.
 *
 * @param {object} [initialData={}] - Initial board data
 * @returns {{ canvas: HTMLCanvasElement, texture: import('three').CanvasTexture }}
 */
export function createHonorBoardTexture(initialData = {}) {
  const { canvas } = createCanvas2D(HONOR_BOARD_CFG.width, HONOR_BOARD_CFG.height);
  renderHonorBoardCanvas(canvas, initialData);
  const texture = buildCanvasTexture(canvas, { noMipmaps: true });
  return { canvas, texture };
}
