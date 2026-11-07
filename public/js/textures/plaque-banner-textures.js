/**
 * Procedural plaques and banners for Hang Đá Bêlem (Nativity Grotto),
 * Grotto Donation Box (Hòm Công Đức), and Parish Community Hall (Nhà Sinh Hoạt).
 *
 * @module public/js/textures/plaque-banner-textures
 */

import { TWO_PI, ANISOTROPY_HIGH, PLAQUE_BANNER_CFG } from '../config/textures-config.js';
import { createCanvas2D, buildCanvasTexture } from './canvas-helpers.js';

/** Standard canvas sizes */
const SIZE_160 = 160;
const SIZE_176 = 176;
const SIZE_256 = 256;
const SIZE_512 = 512;
const HALF = 0.5;

/**
 * Draws an 8-point Bethlehem star motif at (cx, cy).
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 * @param {number} rOuter - Outer star point radius
 * @param {number} rInner - Inner star vertex radius
 */
function drawBethlehemStarMotif(ctx, cx, cy, rOuter, rInner) {
  const vertices = 16;
  const angleDiv = 8;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffe89e';
  ctx.beginPath();
  for (let i = 0; i < vertices; i++) {
    const a = (i * Math.PI) / angleDiv;
    const r = i % 2 === 0 ? rOuter : rInner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Draws a shadowed two-line headline and subtitle on a banner canvas.
 *
 * @param {CanvasRenderingContext2D} ctx - Banner 2D context
 * @param {object} c - Banner config
 * @param {string} line1 - Top headline text
 * @param {string} line2 - Bottom subtitle text
 * @param {string} [col1='#fff5cc'] - Top headline color
 * @param {string} [font2='700 27px "Be Vietnam Pro", sans-serif'] - Subtitle font
 */
function drawBannerShadowedHeadlines(ctx, c, line1, line2, col1 = '#fff5cc', font2 = '700 27px "Be Vietnam Pro", sans-serif') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = c.shadowBlur;
  ctx.shadowOffsetY = c.shadowY;

  ctx.fillStyle = col1;
  ctx.font = '800 44px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText(line1, c.cx, c.line1Y);

  ctx.fillStyle = '#ffd97d';
  ctx.font = font2;
  ctx.fillText(line2, c.cx, c.line2Y);
  ctx.restore();
}

/**
 * Generates the festive Gloria Excelsis Deo ribbon banner texture for Hang Đá Bêlem.
 *
 * @returns {import('three').CanvasTexture} Gloria banner texture
 */
export function createNativityGloriaBannerTexture() {
  const c = PLAQUE_BANNER_CFG.gloria;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  ctx.clearRect(0, 0, c.w, c.h);

  const bg = ctx.createLinearGradient(0, c.gradTop, c.w, c.gradBot);
  bg.addColorStop(0, '#5e0d14');
  bg.addColorStop(c.stop1, '#8a141e');
  bg.addColorStop(HALF, '#a81c26');
  bg.addColorStop(c.stop2, '#8a141e');
  bg.addColorStop(1, '#5e0d14');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(c.rectX, c.rectY, c.rectW, c.rectH, c.rectRad);
  ctx.fill();

  const radial = ctx.createRadialGradient(c.cx, c.cy, c.glowR0, c.cx, c.cy, c.glowR1);
  radial.addColorStop(0, 'rgba(255, 230, 140, 0.28)');
  radial.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.roundRect(c.rectX, c.rectY, c.rectW, c.rectH, c.rectRad);
  ctx.fill();

  ctx.lineWidth = c.b1LineW;
  ctx.strokeStyle = '#ffd875';
  ctx.beginPath();
  ctx.roundRect(c.b1X, c.b1Y, c.b1W, c.b1H, c.b1Rad);
  ctx.stroke();

  ctx.lineWidth = c.b2LineW;
  ctx.strokeStyle = '#fff3c4';
  ctx.beginPath();
  ctx.roundRect(c.b2X, c.b2Y, c.b2W, c.b2H, c.b2Rad);
  ctx.stroke();

  drawBethlehemStarMotif(ctx, c.starLeftX, c.cy, c.starOuterR, c.starInnerR);
  drawBethlehemStarMotif(ctx, c.starRightX, c.cy, c.starOuterR, c.starInnerR);
  drawBannerShadowedHeadlines(
    ctx,
    c,
    'VINH DANH THIÊN CHÚA TRÊN TRỜI',
    '✦ BÌNH AN DƯỚI THẾ CHO NGƯỜI THIỆN TÂM ✦'
  );

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}

/**
 * Generates the engraved stone and gold plaque texture for Hang Đá Bêlem.
 *
 * @returns {import('three').CanvasTexture} Grotto plaque texture
 */
export function createGrottoPlaqueTexture() {
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_160);
  const outerPad = 6;
  const outerW = 500;
  const outerH = 148;
  const outerRad = 20;
  const strokeW = 5;
  const innerPad = 10;
  const innerW = 492;
  const innerH = 140;
  const innerRad = 16;
  const line1Y = 62;
  const line2Y = 112;

  ctx.fillStyle = '#22150e';
  ctx.beginPath();
  ctx.roundRect(outerPad, outerPad, outerW, outerH, outerRad);
  ctx.fill();

  ctx.lineWidth = strokeW;
  ctx.strokeStyle = '#e7b95a';
  ctx.beginPath();
  ctx.roundRect(innerPad, innerPad, innerW, innerH, innerRad);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe8a3';
  ctx.font = '800 34px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('★ HANG ĐÁ BÊLEM ★', SIZE_256, line1Y);

  ctx.fillStyle = '#f5cfa0';
  ctx.font = '600 21px "Be Vietnam Pro", sans-serif';
  ctx.fillText('MỪNG CHÚA GIÁNG SINH • EMMANUEL', SIZE_256, line2Y);

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}

/**
 * Draws the crimson backdrop, radial glow, and double gold borders of the Grotto Donation Box.
 *
 * @param {CanvasRenderingContext2D} ctx - Donation box canvas context
 */
function drawDonationBoxBackdrop(ctx) {
  const c = PLAQUE_BANNER_CFG.donationBox;
  const bg = ctx.createLinearGradient(0, 0, 0, c.h);
  bg.addColorStop(0, '#5a0e16');
  bg.addColorStop(HALF, '#3b080e');
  bg.addColorStop(1, '#220408');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(c.outerPad, c.outerPad, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  const glow = ctx.createRadialGradient(c.cx, c.glowY, c.glowR0, c.cx, c.glowY, c.glowR1);
  glow.addColorStop(0, 'rgba(255, 220, 120, 0.30)');
  glow.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(c.outerPad, c.outerPad, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  ctx.lineWidth = c.b1LineW;
  ctx.strokeStyle = '#f5c862';
  ctx.beginPath();
  ctx.roundRect(c.b1Pad, c.b1Pad, c.b1W, c.b1H, c.b1Rad);
  ctx.stroke();

  ctx.lineWidth = c.b2LineW;
  ctx.strokeStyle = 'rgba(255, 238, 186, 0.72)';
  ctx.beginPath();
  ctx.roundRect(c.b2Pad, c.b2Pad, c.b2W, c.b2H, c.b2Rad);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c.cx, c.medY, c.medR1, 0, TWO_PI);
  ctx.fillStyle = 'rgba(245, 196, 82, 0.18)';
  ctx.fill();
  ctx.lineWidth = c.medW1;
  ctx.strokeStyle = '#ffd97a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c.cx, c.medY, c.medR2, 0, TWO_PI);
  ctx.lineWidth = c.medW2;
  ctx.strokeStyle = '#fff1bf';
  ctx.stroke();
}

/**
 * Generates the ornate gilded front plaque texture for the Grotto Donation Box (Hòm Công Đức).
 *
 * @returns {import('three').CanvasTexture} Grotto donation box texture
 */
export function createGrottoDonationBoxTexture() {
  const c = PLAQUE_BANNER_CFG.donationBox;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  drawDonationBoxBackdrop(ctx);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe596';
  ctx.font = '800 46px "Be Vietnam Pro", serif';
  ctx.fillText('✟', c.cx, c.crossY);

  ctx.fillStyle = '#fff4c8';
  ctx.font = '800 42px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('HÒM CÔNG ĐỨC', c.cx, c.titleY);

  ctx.fillStyle = '#ffd678';
  ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText('✦ HANG ĐÁ BÊLEM • BÁC ÁI ✦', c.cx, c.subY);

  ctx.fillStyle = '#ffe89e';
  ctx.font = '700 68px "Be Vietnam Pro", sans-serif';
  ctx.fillText('💛', c.cx, c.heartY);

  ctx.fillStyle = '#f8e3b8';
  ctx.font = '600 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Chi phí duy trì server Nhà Thờ & ủng hộ tác giả', c.cx, c.note1Y);
  ctx.fillStyle = '#ebd09a';
  ctx.font = '500 18.5px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Ghi danh trang trọng trên Bảng Vàng', c.cx, c.note2Y);

  ctx.fillStyle = '#e5a93c';
  ctx.beginPath();
  ctx.roundRect(c.btnX, c.btnY, c.btnW, c.btnH, c.btnRad);
  ctx.fill();
  ctx.lineWidth = c.btnStrokeW;
  ctx.strokeStyle = '#fff5cf';
  ctx.stroke();

  ctx.fillStyle = '#241004';
  ctx.font = '800 25px "Be Vietnam Pro", sans-serif';
  ctx.fillText('👆 BẤM ĐỂ CÔNG ĐỨC • QR', c.cx, c.btnTextY);

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}

/**
 * Generates the overhead sign texture for the Grotto Donation Box.
 *
 * @returns {import('three').CanvasTexture} Grotto donation sign texture
 */
export function createGrottoDonationSignTexture() {
  const { canvas, ctx } = createCanvas2D(SIZE_512, SIZE_176);
  const outerPad = 6;
  const outerW = 500;
  const outerH = 164;
  const outerRad = 28;
  const strokeW = 6;
  const innerPad = 10;
  const innerW = 492;
  const innerH = 156;
  const innerRad = 24;
  const line1Y = 64;
  const line2Y = 120;

  const bg = ctx.createLinearGradient(0, 0, SIZE_512, SIZE_176);
  bg.addColorStop(0, '#4a0c12');
  bg.addColorStop(HALF, '#7a121c');
  bg.addColorStop(1, '#4a0c12');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(outerPad, outerPad, outerW, outerH, outerRad);
  ctx.fill();

  ctx.lineWidth = strokeW;
  ctx.strokeStyle = '#ffd978';
  ctx.beginPath();
  ctx.roundRect(innerPad, innerPad, innerW, innerH, innerRad);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5c8';
  ctx.font = '800 33px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('💛 HÒM CÔNG ĐỨC 💛', SIZE_256, line1Y);

  ctx.fillStyle = '#ffd97d';
  ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText('BẤM VÀO ĐỂ DÂNG LỄ • QUÉT MÃ QR', SIZE_256, line2Y);

  return buildCanvasTexture(canvas, { anisotropy: ANISOTROPY_HIGH });
}

/**
 * Generates the Parish Community Hall gable sign texture ("NHÀ SINH HOẠT GIÁO XỨ").
 *
 * @returns {import('three').CanvasTexture} Community hall sign texture
 */
export function createCommunityHallSignTexture() {
  const c = PLAQUE_BANNER_CFG.hallSign;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  ctx.clearRect(0, 0, c.w, c.h);

  const bg = ctx.createLinearGradient(0, c.gradTop, c.w, c.gradBot);
  bg.addColorStop(0, '#163024');
  bg.addColorStop(c.stop1, '#1f4433');
  bg.addColorStop(HALF, '#26533e');
  bg.addColorStop(c.stop2, '#1f4433');
  bg.addColorStop(1, '#163024');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(c.outerPad, c.outerPad, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  const glow = ctx.createRadialGradient(c.cx, c.cy, c.glowR0, c.cx, c.cy, c.glowR1);
  glow.addColorStop(0, 'rgba(255, 230, 145, 0.25)');
  glow.addColorStop(1, 'rgba(255, 190, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(c.outerPad, c.outerPad, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  ctx.lineWidth = c.b1LineW;
  ctx.strokeStyle = '#f5cb6c';
  ctx.beginPath();
  ctx.roundRect(c.b1Pad, c.b1Pad, c.b1W, c.b1H, c.b1Rad);
  ctx.stroke();

  ctx.lineWidth = c.b2LineW;
  ctx.strokeStyle = 'rgba(255, 243, 198, 0.78)';
  ctx.beginPath();
  ctx.roundRect(c.b2Pad, c.b2Pad, c.b2W, c.b2H, c.b2Rad);
  ctx.stroke();

  drawBannerShadowedHeadlines(
    ctx,
    c,
    '✟ NHÀ SINH HOẠT GIÁO XỨ ✟',
    '🌱 BỨC TƯỜNG VIỆC TỐT • LAN TỎA YÊU THƯƠNG 🌱',
    '#fff6d1',
    '700 26px "Be Vietnam Pro", sans-serif'
  );

  return buildCanvasTexture(canvas, { noMipmaps: true });
}

/**
 * Generates the interior wall header banner texture for the Good Deeds Wall.
 *
 * @returns {import('three').CanvasTexture} Community wall banner texture
 */
export function createCommunityWallBannerTexture() {
  const c = PLAQUE_BANNER_CFG.wallBanner;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  ctx.save();
  ctx.scale(c.w / c.designW, c.h / c.designH);

  const bg = ctx.createLinearGradient(0, 0, c.designW, 0);
  bg.addColorStop(0, '#3a1a0e');
  bg.addColorStop(HALF, '#592715');
  bg.addColorStop(1, '#3a1a0e');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(c.outerX, c.outerY, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  ctx.lineWidth = c.strokeW;
  ctx.strokeStyle = '#f2c464';
  ctx.beginPath();
  ctx.roundRect(c.innerX, c.innerY, c.innerW, c.innerH, c.innerRad);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff4c8';
  ctx.font = '800 44px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('🌱 BỨC TƯỜNG VIỆC TỐT — GƯƠNG SÁNG GIÁO XỨ 🌱', c.cx, c.line1Y, c.maxTextW);

  ctx.fillStyle = '#ffd984';
  ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    '👆 BẤM TRỰC TIẾP VÀO TƯỜNG HOẶC KHUNG ẢNH ĐỂ ĐĂNG ẢNH VIỆC TỐT + CÂU CHUYỆN NGẮN',
    c.cx,
    c.line2Y,
    c.maxTextW
  );
  ctx.restore();

  return buildCanvasTexture(canvas, { noMipmaps: true });
}

/**
 * Generates the prominent Click-to-Share CTA plaque texture for the Good Deeds Wall.
 *
 * @returns {import('three').CanvasTexture} Community wall share CTA texture
 */
export function createCommunityWallShareCtaTexture() {
  const c = PLAQUE_BANNER_CFG.wallCta;
  const { canvas, ctx } = createCanvas2D(c.w, c.h);
  ctx.save();
  ctx.scale(c.w / c.designW, c.h / c.designH);

  const bg = ctx.createLinearGradient(0, 0, c.designW, 0);
  bg.addColorStop(0, '#0f3d26');
  bg.addColorStop(HALF, '#1b6b42');
  bg.addColorStop(1, '#0f3d26');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(c.outerX, c.outerY, c.outerW, c.outerH, c.outerRad);
  ctx.fill();

  ctx.lineWidth = c.b1StrokeW;
  ctx.strokeStyle = '#ffd86b';
  ctx.beginPath();
  ctx.roundRect(c.b1X, c.b1Y, c.b1W, c.b1H, c.b1Rad);
  ctx.stroke();

  ctx.lineWidth = c.b2StrokeW;
  ctx.strokeStyle = 'rgba(182, 255, 212, 0.75)';
  ctx.beginPath();
  ctx.roundRect(c.b2X, c.b2Y, c.b2W, c.b2H, c.b2Rad);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 42px "Be Vietnam Pro", sans-serif';
  ctx.fillText('➕ BẤM VÀO TƯỜNG ĐỂ ĐĂNG ẢNH & CÂU CHUYỆN VIỆC TỐT', c.cx, c.line1Y, c.maxTextW);

  ctx.fillStyle = '#d8ffe8';
  ctx.font = '600 27px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    'Mỗi IP gửi 1 câu chuyện đẹp (≤ 200 ký tự) • Hiển thị trên tường sau khi Admin duyệt',
    c.cx,
    c.line2Y,
    c.maxTextW
  );
  ctx.restore();

  return buildCanvasTexture(canvas, { noMipmaps: true });
}
