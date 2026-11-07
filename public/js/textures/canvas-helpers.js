/**
 * Shared 2D HTML5 Canvas drawing, text wrapping, photo fitting, and
 * THREE.CanvasTexture factory utilities.
 *
 * @module public/js/textures/canvas-helpers
 */

import * as THREE from 'three';
import { TIME_THRESHOLDS } from '../config/textures-config.js';

/** Half multiplier for centering and radius clamping */
const HALF = 0.5;

/** Default photo corner radius in pixels */
const DEFAULT_PHOTO_RADIUS = 16;

/** Backdrop cover alpha for fitted photos */
const PHOTO_COVER_ALPHA = 0.26;

/** Max lines default for multi-line text wrapping */
const DEFAULT_MAX_LINES = 4;

/** Pad length for two-digit date formatting */
const DATE_PAD_LEN = 2;

/**
 * Creates an offscreen 2D canvas and returns both the element and its 2D context.
 *
 * @param {number} width - Canvas width in pixels
 * @param {number} height - Canvas height in pixels
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D }}
 */
export function createCanvas2D(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

/**
 * Wraps a rendered canvas into a configured sRGB THREE.CanvasTexture.
 *
 * @param {HTMLCanvasElement} canvas - Source canvas element
 * @param {object} [options={}] - Texture wrapping, repeat, filter, and anisotropy options
 * @returns {THREE.CanvasTexture} Configured Three.js canvas texture
 */
export function buildCanvasTexture(canvas, options = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (options.wrapS) tex.wrapS = options.wrapS;
  if (options.wrapT) tex.wrapT = options.wrapT;
  if (options.repeatX && options.repeatY) {
    tex.repeat.set(options.repeatX, options.repeatY);
  }
  if (options.anisotropy) {
    tex.anisotropy = options.anisotropy;
  }
  if (options.noMipmaps) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
  }
  return tex;
}

/**
 * Traces a rounded rectangle path on a 2D canvas context.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {number} x - Top-left X coordinate
 * @param {number} y - Top-left Y coordinate
 * @param {number} w - Rectangle width
 * @param {number} h - Rectangle height
 * @param {number} r - Corner radius
 */
export function drawRoundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * HALF, h * HALF);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Truncates text with an ellipsis so its measured canvas width fits within maxWidth.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context with active font
 * @param {string} text - Input string to clamp
 * @param {number} maxWidth - Maximum allowed width in pixels
 * @returns {string} Clamped text string
 */
export function clampCanvasText(ctx, text, maxWidth) {
  const str = String(text || '').trim();
  if (!str) return '';
  if (ctx.measureText(str).width <= maxWidth) return str;
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) * HALF);
    const candidate = `${str.slice(0, mid).trim()}…`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return `${str.slice(0, Math.max(1, lo)).trim()}…`;
}

/**
 * Wraps text into at most two lines that fit within maxWidth.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {string} text - Input text
 * @param {number} maxWidth - Maximum line width in pixels
 * @returns {string[]} Array of 0, 1, or 2 lines
 */
export function wrapTwoLinesCanvas(ctx, text, maxWidth) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const words = raw.split(' ');
  let line1 = '';
  let idx = 0;
  while (idx < words.length) {
    const test = line1 ? `${line1} ${words[idx]}` : words[idx];
    if (ctx.measureText(test).width <= maxWidth) {
      line1 = test;
      idx++;
    } else {
      if (!line1) {
        line1 = clampCanvasText(ctx, words[idx], maxWidth);
        idx++;
      }
      break;
    }
  }
  if (idx >= words.length) return [line1];
  const rest = words.slice(idx).join(' ');
  return [line1, clampCanvasText(ctx, rest, maxWidth)];
}

/**
 * Wraps text into multiple lines up to maxLines, clamping the final line with an ellipsis.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {string} text - Input paragraph text
 * @param {number} maxWidth - Maximum line width in pixels
 * @param {number} [maxLines=4] - Maximum number of lines
 * @returns {string[]} Wrapped lines
 */
export function wrapMultiLinesCanvas(ctx, text, maxWidth, maxLines = DEFAULT_MAX_LINES) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const words = raw.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (lines.length === maxLines - 1) {
      const rest = [current, ...words.slice(i)].filter(Boolean).join(' ');
      lines.push(clampCanvasText(ctx, rest, maxWidth));
      return lines;
    } else if (!current) {
      lines.push(clampCanvasText(ctx, word, maxWidth));
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(clampCanvasText(ctx, current, maxWidth));
  }
  return lines;
}

/**
 * Formats an item's timestamp into a concise Vietnamese relative time label.
 *
 * @param {object} item - Plaque or story item containing approvedAt or createdAt
 * @returns {string} Formatted relative time string
 */
export function formatRelativePlaqueTime(item) {
  const ts = Number(item?.approvedAt || item?.createdAt) || 0;
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / TIME_THRESHOLDS.msPerSec));
  if (diffSec < TIME_THRESHOLDS.secPerMin) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / TIME_THRESHOLDS.secPerMin);
  if (diffMin < TIME_THRESHOLDS.minPerHr) return `${diffMin}p trước`;
  const diffHr = Math.floor(diffMin / TIME_THRESHOLDS.minPerHr);
  if (diffHr < TIME_THRESHOLDS.hrPerDay) return `${diffHr}h trước`;
  const diffDay = Math.floor(diffHr / TIME_THRESHOLDS.hrPerDay);
  if (diffDay < TIME_THRESHOLDS.maxRelativeDays) return `${diffDay} ngày`;
  const d = new Date(ts);
  const dayStr = String(d.getDate()).padStart(DATE_PAD_LEN, '0');
  const monthStr = String(d.getMonth() + 1).padStart(DATE_PAD_LEN, '0');
  return `${dayStr}/${monthStr}`;
}

/**
 * Draws an image inside a rounded rectangle with a darkened cover backdrop
 * and an uncropped contain-fitted foreground photo.
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas 2D context
 * @param {HTMLImageElement} img - Loaded image element
 * @param {number} x - Target X coordinate
 * @param {number} y - Target Y coordinate
 * @param {number} w - Target width
 * @param {number} h - Target height
 * @param {number} [radius=16] - Corner radius
 */
export function drawFittedPhotoOnCanvas(ctx, img, x, y, w, h, radius = DEFAULT_PHOTO_RADIUS) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;

  ctx.save();
  drawRoundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const coverScale = Math.max(w / iw, h / ih);
  const csw = w / coverScale;
  const csh = h / coverScale;
  const csx = Math.max(0, (iw - csw) * HALF);
  const csy = Math.max(0, (ih - csh) * HALF);
  ctx.globalAlpha = PHOTO_COVER_ALPHA;
  ctx.drawImage(img, csx, csy, csw, csh, x, y, w, h);

  ctx.fillStyle = 'rgba(14, 7, 3, 0.52)';
  ctx.fillRect(x, y, w, h);

  ctx.globalAlpha = 1;
  const containScale = Math.min(w / iw, h / ih);
  const dw = iw * containScale;
  const dh = ih * containScale;
  const dx = x + (w - dw) * HALF;
  const dy = y + (h - dh) * HALF;
  ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);

  ctx.restore();
}
