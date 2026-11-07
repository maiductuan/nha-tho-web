/**
 * LocalStorage, SessionStorage, BroadcastChannel, and parishioner profile
 * persistence utilities for the 3D Cathedral Web Client.
 *
 * Uses cryptographically backed random token generation (`math-utils.js`)
 * and safe try/catch storage wrappers.
 *
 * @module public/js/core/profile-storage
 */

import { BODY_TYPES } from '../characters.js';
import { randomInt } from './math-utils.js';
import { state, actions } from './app-state.js';
import { dom, clearChildren, isMobileUiViewport, isTouchCapable } from './dom-registry.js';

export { isTouchCapable };
import {
  PROFILE_LIMITS,
  STORAGE_KEYS,
  UI_CONFIG,
  UI_MESSAGES,
  VIEWPORT_CONFIG
} from '../config/web-config.js';
import { STARTER_QUESTS } from '../config/web-quests-config.js';

const BASE36_RADIX = 36;
const RANDOM_TOKEN_MAX = 0x7fffffff;
const MS_PER_SEC = 1000;
const SEC_PER_MIN = 60;
const MIN_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const DAYS_PER_MONTH = 30;
const DIACRITIC_REGEX = /[\u0300-\u036f]/g;
const NON_ASCII_ALNUM_REGEX = /[^A-Z0-9 ]/g;

/**
 * Generates a unique base-36 identifier with the given prefix using Web Crypto.
 *
 * @param {string} prefix - Token prefix (e.g. 'tab', 'web', 't')
 * @returns {string} Unique alphanumeric token
 */
export function createRandomIdToken(prefix = 'id') {
  const tsPart = Date.now().toString(BASE36_RADIX);
  const randPart = randomInt(1, RANDOM_TOKEN_MAX).toString(BASE36_RADIX);
  return `${prefix}_${tsPart}_${randPart}`;
}

/**
 * Safely reads a string value from `localStorage`.
 *
 * @param {string} key - Storage key
 * @param {string|null} [fallback] - Fallback value on error or missing key
 * @returns {string|null} Stored string or fallback
 */
export function readStorageItem(key, fallback = null) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch (_err) {
    // Storage access may be restricted in private browsing or sandboxed iframes
    return fallback;
  }
}

/**
 * Safely writes a string value to `localStorage`.
 *
 * @param {string} key - Storage key
 * @param {string} value - String value to persist
 */
export function writeStorageItem(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (_err) {
    // Ignore quota or private-browsing storage write restrictions
  }
}

/**
 * Retrieves or creates the persistent browser session token.
 *
 * @returns {string} Browser token string
 */
export function getOrCreateBrowserToken() {
  const existing = readStorageItem(STORAGE_KEYS.BROWSER_TOKEN, null);
  if (existing) return existing;

  let legacyTabTk = null;
  try {
    legacyTabTk = sessionStorage.getItem(STORAGE_KEYS.LEGACY_TAB_TOKEN);
  } catch (_err) {
    // Ignore sessionStorage access restrictions
  }

  const token = legacyTabTk || createRandomIdToken('web');
  writeStorageItem(STORAGE_KEYS.BROWSER_TOKEN, token);
  return token;
}

/**
 * Normalizes a bounded integer field from a raw parsed profile object.
 *
 * @param {unknown} rawVal - Raw numeric value
 * @param {number} maxInclusive - Maximum allowed integer
 * @param {number} [modWrap] - Optional modulo wrap (0 to disable)
 * @returns {number} Sanitized integer ID
 */
function sanitizeBoundedId(rawVal, maxInclusive, modWrap = 0) {
  const num = Number(rawVal);
  if (!Number.isFinite(num) || num < 0) return 0;
  const floored = Math.floor(num);
  if (modWrap > 0) return floored % modWrap;
  return floored <= maxInclusive ? floored : 0;
}

/**
 * Loads and validates the saved parishioner profile from `localStorage`.
 *
 * @returns {{ nickname: string, gender: string, outfitId: number, bodyType: string, hairId: number, accessoryId: number }}
 */
export function loadSavedProfile() {
  const raw = readStorageItem(STORAGE_KEYS.PROFILE, null);
  if (raw) {
    try {
      const p = JSON.parse(raw) || {};
      const validBody = BODY_TYPES.some((b) => b.id === p.bodyType);
      return {
        nickname: String(p.nickname || '').slice(0, PROFILE_LIMITS.MAX_NICKNAME_LEN),
        gender: p.gender === 'female' ? 'female' : PROFILE_LIMITS.DEFAULT_GENDER,
        outfitId: sanitizeBoundedId(p.outfitId, PROFILE_LIMITS.OUTFIT_COUNT, PROFILE_LIMITS.OUTFIT_COUNT),
        bodyType: validBody ? p.bodyType : PROFILE_LIMITS.DEFAULT_BODY_TYPE,
        hairId: sanitizeBoundedId(p.hairId, PROFILE_LIMITS.MAX_HAIR_ID),
        accessoryId: sanitizeBoundedId(p.accessoryId, PROFILE_LIMITS.MAX_ACCESSORY_ID)
      };
    } catch (_err) {
      // Fall back to default profile if stored JSON is malformed
    }
  }
  return {
    nickname: '',
    gender: PROFILE_LIMITS.DEFAULT_GENDER,
    outfitId: 0,
    bodyType: PROFILE_LIMITS.DEFAULT_BODY_TYPE,
    hairId: 0,
    accessoryId: 0
  };
}

/**
 * Persists the parishioner profile object to `localStorage`.
 *
 * @param {Record<string, any>} profile - Profile object to save
 */
export function saveProfileLocal(profile) {
  writeStorageItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
  actions.syncAccountState?.();
}

/**
 * Loads the initial collapsed state for a 2D Honor Board side panel.
 *
 * @param {string} storageKey - Storage key for left or right board
 * @returns {boolean} True if board should start collapsed
 */
export function loadStoredHonorCollapsed(storageKey) {
  if (isMobileUiViewport()) return true;
  const saved = readStorageItem(storageKey, null);
  if (saved !== null) return saved === '1';
  return window.innerWidth <= VIEWPORT_CONFIG.SIDE_BOARD_COLLAPSE_WIDTH;
}

/**
 * Persists the completed starter quests set to `localStorage`.
 */
export function saveStarterQuestsLocal() {
  const serialized = JSON.stringify(Array.from(state.completedQuestsSet));
  writeStorageItem(STORAGE_KEYS.STARTER_QUESTS, serialized);
  actions.syncAccountState?.();
}

/**
 * Loads completed starter quests from `localStorage` into `state.completedQuestsSet`.
 */
function loadSavedStarterQuests() {
  state.completedQuestsSet.clear();
  const raw = readStorageItem(STORAGE_KEYS.STARTER_QUESTS, '[]');
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return;
    parsed.forEach((id) => {
      if (STARTER_QUESTS.some((q) => q.id === id)) {
        state.completedQuestsSet.add(id);
      }
    });
  } catch (_err) {
    // Ignore malformed quest array in localStorage
  }
}

/**
 * Initializes all stored client tokens, profile fields, audio settings,
 * honor board preferences, and starter quest progress into `state`.
 */
export function initStoredClientPreferences() {
  state.myTabInstanceId = createRandomIdToken('tab');
  state.browserSessionChannel =
    typeof BroadcastChannel !== 'undefined'
      ? new BroadcastChannel(STORAGE_KEYS.BROADCAST_CHANNEL)
      : null;
  state.clientToken = getOrCreateBrowserToken();

  const profile = loadSavedProfile();
  state.myProfile = profile;
  state.formGender = profile.gender;
  state.formOutfitId = profile.outfitId;
  state.formBodyType = profile.bodyType || PROFILE_LIMITS.DEFAULT_BODY_TYPE;
  state.formHairId = Number.isFinite(profile.hairId) ? profile.hairId : 0;
  state.formAccessoryId = Number.isFinite(profile.accessoryId) ? profile.accessoryId : 0;

  state.massCardCollapsed = readStorageItem(STORAGE_KEYS.MASS_CARD_COLLAPSED, '0') === '1';
  state.localMuted = readStorageItem(STORAGE_KEYS.LOCAL_MUTE, '0') === '1';

  const savedVolRaw = Number(readStorageItem(STORAGE_KEYS.LOCAL_VOL, String(UI_CONFIG.DEFAULT_VOL_PCT)));
  state.localVolPct =
    Number.isFinite(savedVolRaw) && savedVolRaw >= 0 && savedVolRaw <= UI_CONFIG.DEFAULT_VOL_PCT
      ? Math.round(savedVolRaw)
      : UI_CONFIG.DEFAULT_VOL_PCT;

  state.wasMobileUiViewport = isMobileUiViewport();
  state.honorLeftCollapsed = loadStoredHonorCollapsed(STORAGE_KEYS.HONOR_LEFT_COLLAPSED);
  state.honorRightCollapsed = loadStoredHonorCollapsed(STORAGE_KEYS.HONOR_RIGHT_COLLAPSED);

  loadSavedStarterQuests();
  state.questCardCollapsed = readStorageItem(STORAGE_KEYS.STARTER_QUESTS_COLLAPSED, '0') === '1';
  state.confessPrivateVoiceOn = readStorageItem(STORAGE_KEYS.CONFESS_VOICE, '1') !== '0';
}

/** Formats a numeric VND amount with dot thousand separators (`100.000đ`). */
export function formatVndDisplay(amount) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  return `${num.toLocaleString('vi-VN')}đ`;
}

/** Clamps a pagination offset to a valid page boundary for `totalCount` items. */
export function clampPageOffset(offset, totalCount, pageSize) {
  if (totalCount <= 0) return 0;
  const maxPageStart = Math.max(0, Math.floor((totalCount - 1) / pageSize) * pageSize);
  const aligned = Math.max(0, Math.floor(offset / pageSize) * pageSize);
  return Math.min(aligned, maxPageStart);
}

/** Formats a donation record timestamp into a compact relative Vietnamese time string. */
export function formatRelativeDonationTime(item) {
  const ts = Number(item && (item.approvedAt || item.createdAt)) || 0;
  if (!ts) return 'Mới';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / MS_PER_SEC));
  if (diffSec < SEC_PER_MIN) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / SEC_PER_MIN);
  if (diffMin < MIN_PER_HOUR) return `${diffMin}p trước`;
  const diffHr = Math.floor(diffMin / MIN_PER_HOUR);
  if (diffHr < HOURS_PER_DAY) return `${diffHr}h trước`;
  const diffDay = Math.floor(diffHr / HOURS_PER_DAY);
  if (diffDay < DAYS_PER_MONTH) return `${diffDay} ngày`;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Formats a donation record timestamp into a detailed relative + `HH:MM DD/MM` string. */
export function formatDetailedDonationTime(item) {
  const rel = formatRelativeDonationTime(item);
  const ts = Number(item && (item.approvedAt || item.createdAt)) || 0;
  if (!ts) return rel;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${rel} • ${hh}:${mm} ${dd}/${mo}`;
}

/** Normalizes the Left Honor Board title. */
export function normalizeLeftBoardTitle(raw) {
  const s = String(raw || '').trim();
  return !s || s === 'BẢNG VÀNG CÔNG ÍCH' ? 'BẢNG VÀNG TOP CÔNG ÍCH' : s;
}

/** Normalizes the Right Honor Board title. */
export function normalizeRightBoardTitle(raw) {
  const s = String(raw || '').trim();
  return !s || s === 'CÔNG ÍCH MỚI NHẤT' ? 'CÔNG ÍCH GẦN ĐÂY' : s;
}

/** Converts Vietnamese text into uppercase ASCII alphanumeric bank transfer syntax. */
export function toBankAsciiCode(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(DIACRITIC_REGEX, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(NON_ASCII_ALNUM_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Computes the recommended bank transfer memo (`CONGICH <NAME>`). */
export function computeDonateTransferCode() {
  const prefix =
    toBankAsciiCode(state.lastServerSettings.donationTransferPrefix || 'CONGICH')
      .replace(/\s+/g, '')
      .slice(0, UI_CONFIG.DONATION_PREFIX_MAX_LEN) || 'CONGICH';
  const rawName = (dom.inpDonName && dom.inpDonName.value) || state.myProfile?.nickname || '';
  const nameAscii = toBankAsciiCode(rawName).slice(0, UI_CONFIG.DONATION_NAME_ASCII_MAX_LEN);
  return nameAscii ? `${prefix} ${nameAscii}` : prefix;
}

/** Builds the custom QR URL or VietQR image URL for the current server donation settings. */
export function buildDonateVietQrUrl() {
  const customQrFile = String(state.lastServerSettings.donationCustomQrFile || '').trim();
  if (customQrFile) {
    return `/api/donations/custom-qr?v=${encodeURIComponent(state.lastServerSettings.donationCustomQrUpdatedAt || 1)}`;
  }
  const accNo = String(state.lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();
  if (!accNo) return '';
  const bankId = String(state.lastServerSettings.donationBankId || 'MB').trim() || 'MB';
  const accName = String(state.lastServerSettings.donationAccountName || 'NHA THO BINH AN').trim();
  const transferCode = computeDonateTransferCode();
  const rawAmt = Number(dom.inpDonAmount && dom.inpDonAmount.value);
  const amt =
    Number.isFinite(rawAmt) && rawAmt >= UI_CONFIG.DONATION_MIN_VND
      ? Math.min(UI_CONFIG.DONATION_MAX_VND, Math.round(rawAmt))
      : 0;

  const params = new URLSearchParams();
  if (amt >= UI_CONFIG.DONATION_MIN_VND) params.set('amount', String(amt));
  if (transferCode) params.set('addInfo', transferCode);
  if (accName) params.set('accountName', accName);
  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accNo)}${UI_MESSAGES.VIETQR_TEMPLATE_SUFFIX}${params.toString()}`;
}

/** Copies text to clipboard and temporarily changes the button label to `'Đã chép ✓'`. */
export function copyTextWithButtonFeedback(text, btnEl) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const prev = btnEl ? btnEl.textContent : '';
  const showCopied = () => {
    if (!btnEl) return;
    btnEl.textContent = 'Đã chép ✓';
    setTimeout(() => {
      btnEl.textContent = prev || 'Sao chép';
    }, UI_CONFIG.DONATION_COPY_FEEDBACK_MS);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(clean).then(showCopied).catch(() => {
      // Ignore clipboard write rejection
    });
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = clean;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showCopied();
  } catch (_e) {
    // Ignore legacy copy fallback error
  }
  ta.remove();
}

const TOP_MEDAL_COUNT = 3;
const HB_CARD_STYLES = {
  card: 'hb-item', top: 'hb-item-top', who: 'hb-item-who', badge: 'hb-rank-badge',
  name: 'hb-item-name', right: 'hb-item-right', time: 'hb-item-time',
  amt: 'hb-item-amt', msg: 'hb-item-msg', empty: 'hb-empty', isModal: false
};
const HBM_CARD_STYLES = {
  card: 'hbm-card', top: 'hbm-card-top', who: 'hbm-who', badge: 'hbm-rank-medal',
  name: 'hbm-donor-name', right: 'hbm-meta-right', time: 'hbm-time-pill',
  amt: 'hbm-amt-pill', msg: 'hbm-msg', empty: 'hbm-empty', isModal: true
};

/** Helper to create a DOM element with className and optional textContent. */
function makeDonorEl(tag, className, text = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** Resolves the rank badge or medal icon for a donor card. */
function resolveDonorRankBadgeText(rankIdx, isTopMode, isModal) {
  if (isTopMode) return ['🥇', '🥈', '🥉'][rankIdx] || `#${rankIdx + 1}`;
  if (rankIdx === 0) return '✨';
  return isModal ? `#${rankIdx + 1}` : '💛';
}

/** Creates a donor entry DOM card for either the 2D side board (`hb`) or modal (`hbm`). */
function createHonorDonorCard(item, rankIdx, isTopMode, showAmount, cls) {
  const card = makeDonorEl('div', `${cls.card}${isTopMode && rankIdx < TOP_MEDAL_COUNT ? ' is-top-rank' : ''}`);
  const topRow = makeDonorEl('div', cls.top);
  const whoWrap = makeDonorEl('div', cls.who);
  const donorLabel = item.donorName || 'Ẩn danh';
  const nameEl = makeDonorEl('span', cls.name, donorLabel);
  nameEl.title = donorLabel;
  whoWrap.append(makeDonorEl('span', cls.badge, resolveDonorRankBadgeText(rankIdx, isTopMode, cls.isModal)), nameEl);
  topRow.appendChild(whoWrap);

  const rightWrap = makeDonorEl('div', cls.right);
  if (!isTopMode) {
    const timeText = cls.isModal ? formatDetailedDonationTime(item) : formatRelativeDonationTime(item);
    rightWrap.appendChild(makeDonorEl('span', cls.time, timeText));
  }
  if (showAmount && Number(item.amount) > 0) {
    rightWrap.appendChild(makeDonorEl('span', cls.amt, formatVndDisplay(item.amount)));
  }
  if (rightWrap.childNodes.length > 0) topRow.appendChild(rightWrap);
  card.appendChild(topRow);

  const msgText = String(item.message || '').trim();
  if (msgText) {
    const msgEl = makeDonorEl('div', cls.msg, `“${msgText}”`);
    if (!cls.isModal) msgEl.title = msgText;
    card.appendChild(msgEl);
  }
  return card;
}

/** Populates a 2D side board list or modal list container with paginated donor cards. */
export function renderHonorListItems(listEl, items, { isTopMode = false, showAmount = true, offset = 0, maxItems = 5, isModal = false } = {}) {
  if (!listEl) return;
  clearChildren(listEl);
  const cls = isModal ? HBM_CARD_STYLES : HB_CARD_STYLES;
  if (!Array.isArray(items) || items.length === 0) {
    const emptyMsg = isTopMode
      ? 'Chưa có danh sách Top Công Ích. Hãy nhấn nút bên dưới để ủng hộ qua mã QR!'
      : 'Chưa có đóng góp gần đây. Hãy nhấn nút bên dưới để ủng hộ qua mã QR!';
    listEl.appendChild(makeDonorEl('div', cls.empty, emptyMsg));
    return;
  }
  items.slice(offset, offset + maxItems).forEach((item, idx) => {
    listEl.appendChild(createHonorDonorCard(item, offset + idx, isTopMode, showAmount, cls));
  });
}
