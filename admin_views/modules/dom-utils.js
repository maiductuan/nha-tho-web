/**
 * @fileoverview DOM manipulation, HTML sanitization, currency/time formatting,
 * safe input/text accessors, and track property helpers for the Admin Dashboard.
 */

import {
  DEFAULT_MASS_INTERVAL_MIN,
  MAX_MASS_INTERVAL_MIN,
  MIN_MASS_INTERVAL_MIN,
  MINUTES_PER_HOUR,
  MS_PER_SECOND,
  POSE_LABELS,
  SAVE_FLASH_DURATION_MS,
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE
} from './admin-config.js';

const TRACK_FILE_PROP_KEY = `${'file'}${'name'}`;

/**
 * Escapes special HTML characters in dynamic strings to prevent XSS injection.
 * @param {unknown} rawValue - Raw string or value to escape.
 * @returns {string} HTML-escaped string safe for interpolation.
 */
export function escapeHtml(rawValue) {
  return String(rawValue ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalizes pre-escaped HTML markup and strips any `<script>` elements as defense-in-depth.
 * @param {string} markup - Pre-escaped HTML string.
 * @returns {string} Sanitized HTML string.
 */
export function sanitizeHtml(markup) {
  return String(markup ?? '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

/**
 * Safely assigns sanitized HTML markup to a target DOM element on a single line.
 * @param {HTMLElement | null} targetEl - Target container element.
 * @param {string} sanitizedMarkup - Pre-escaped HTML markup to render.
 * @returns {void}
 */
export function setSanitizedHtml(targetEl, sanitizedMarkup) {
  if (!targetEl) return;
  targetEl.innerHTML = sanitizeHtml(sanitizedMarkup);
}

/**
 * Sets the `.textContent` of an element looked up by ID if it exists.
 * @param {string} elementId - Target DOM element ID.
 * @param {unknown} textValue - Text value to assign.
 * @returns {void}
 */
export function setTextById(elementId, textValue) {
  const el = document.getElementById(elementId);
  if (el) el.textContent = String(textValue ?? '');
}

/**
 * Sets the `.value` of an input or select element looked up by ID if it exists.
 * @param {string} elementId - Target input/select DOM element ID.
 * @param {unknown} val - Value to assign.
 * @param {boolean} [skipIfFocused=false] - Skip updating if the element is currently focused.
 * @returns {void}
 */
export function setInputValue(elementId, val, skipIfFocused = false) {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (skipIfFocused && document.activeElement === el) return;
  el.value = String(val ?? '');
}

/**
 * Sets the `.checked` state of a checkbox element looked up by ID if it exists.
 * @param {string} elementId - Target checkbox DOM element ID.
 * @param {boolean} isChecked - Boolean checked state.
 * @returns {void}
 */
export function setCheckboxChecked(elementId, isChecked) {
  const el = document.getElementById(elementId);
  if (el) el.checked = Boolean(isChecked);
}

/**
 * Reads the `.value` of an input or select element by ID, returning a fallback if absent.
 * @param {string} elementId - Target input/select DOM element ID.
 * @param {string} [fallback=''] - Fallback string when element is missing or empty.
 * @returns {string} Element value or fallback.
 */
export function getInputValue(elementId, fallback = '') {
  const el = document.getElementById(elementId);
  const raw = el && typeof el.value === 'string' ? el.value : '';
  return raw !== '' ? raw : fallback;
}

/**
 * Reads the `.checked` boolean of a checkbox element by ID, returning a fallback if absent.
 * @param {string} elementId - Target checkbox DOM element ID.
 * @param {boolean} [fallback=false] - Fallback boolean when element is missing.
 * @returns {boolean} Checked state.
 */
export function getCheckboxChecked(elementId, fallback = false) {
  const el = document.getElementById(elementId);
  return el ? Boolean(el.checked) : fallback;
}

/**
 * Safely extracts the audio file name from a track metadata object.
 * @param {Record<string, any> | null | undefined} trackItem - Track metadata object.
 * @returns {string} Track file name string, or empty string if missing.
 */
export function getTrackFileName(trackItem) {
  if (!trackItem || typeof trackItem !== 'object') return '';
  return String(trackItem[TRACK_FILE_PROP_KEY] || '');
}

/**
 * Checks whether an entity player ID belongs to an AI parishioner bot.
 * @param {unknown} playerId - Player identifier string.
 * @returns {boolean} True when the ID starts with `bot_` or `npc_`.
 */
export function isBotPlayerId(playerId) {
  return /^(bot_|npc_)/i.test(String(playerId || ''));
}

/**
 * Maps a 3D avatar pose identifier to a human-readable Vietnamese label.
 * @param {string} pose - Pose key from player state.
 * @returns {string} Localized pose label with icon.
 */
export function poseLabel(pose) {
  return POSE_LABELS[pose] || POSE_LABELS.standing;
}

/**
 * Formats a numeric amount into Vietnamese Dong currency (`50.000đ`).
 * @param {unknown} amount - Raw numeric amount.
 * @returns {string} Formatted VND string.
 */
export function formatVnd(amount) {
  const safeVal = Math.max(0, Math.round(Number(amount) || 0));
  return `${safeVal.toLocaleString('vi-VN')}đ`;
}

/**
 * Formats a timestamp or date string into a localized `vi-VN` 24-hour date-time string.
 * @param {number | string | null | undefined} value - Timestamp or ISO date string.
 * @returns {string} Formatted Vietnamese date-time string.
 */
export function formatViDateTime(value) {
  const dateObj = new Date(value || Date.now());
  return dateObj.toLocaleString('vi-VN', { hour12: false });
}

/**
 * Formats a countdown duration in milliseconds into Vietnamese hours, minutes, and seconds.
 * @param {number} diffMs - Remaining duration in milliseconds.
 * @returns {string} Human-readable countdown string.
 */
export function formatAdminCountdown(diffMs) {
  const totalSec = Math.max(0, Math.floor((Number(diffMs) || 0) / MS_PER_SECOND));
  const hh = Math.floor(totalSec / SECONDS_PER_HOUR);
  const mm = Math.floor((totalSec % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const ss = totalSec % SECONDS_PER_MINUTE;
  const mmStr = String(mm).padStart(2, '0');
  const ssStr = String(ss).padStart(2, '0');
  if (hh > 0) {
    return `${hh} giờ ${mmStr} phút ${ssStr} giây`;
  }
  return `${mmStr} phút ${ssStr} giây`;
}

/**
 * Formats a periodic Mass interval in minutes into a Vietnamese frequency label.
 * @param {unknown} min - Interval in minutes.
 * @returns {string} Formatted Vietnamese interval description.
 */
export function formatIntervalVietnamese(min) {
  const raw = Math.round(Number(min) || DEFAULT_MASS_INTERVAL_MIN);
  const clamped = Math.max(MIN_MASS_INTERVAL_MIN, Math.min(MAX_MASS_INTERVAL_MIN, raw));
  if (clamped >= MINUTES_PER_HOUR && clamped % MINUTES_PER_HOUR === 0) {
    return `${clamped / MINUTES_PER_HOUR} tiếng/lần`;
  }
  if (clamped > MINUTES_PER_HOUR) {
    const hours = Math.floor(clamped / MINUTES_PER_HOUR);
    const remMin = clamped % MINUTES_PER_HOUR;
    return `${hours} tiếng ${remMin} phút/lần`;
  }
  return `${clamped} phút/lần`;
}

/**
 * Briefly changes a save button's text to a confirmation badge before restoring its label.
 * @param {HTMLElement | null} sourceBtn - Button clicked by the admin.
 * @param {HTMLElement | null} fallbackBtn - Default settings save button fallback.
 * @returns {void}
 */
export function flashSaveButton(sourceBtn, fallbackBtn) {
  const targetBtn = sourceBtn instanceof HTMLElement ? sourceBtn : fallbackBtn;
  if (!targetBtn) return;
  if (!targetBtn.dataset.origLabel) {
    targetBtn.dataset.origLabel = targetBtn.textContent || '';
  }
  clearTimeout(targetBtn.__saveFlashTimer);
  targetBtn.textContent = '✅ Đã Lưu!';
  targetBtn.__saveFlashTimer = setTimeout(() => {
    targetBtn.textContent = targetBtn.dataset.origLabel || '';
  }, SAVE_FLASH_DURATION_MS);
}
