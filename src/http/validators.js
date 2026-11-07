/**
 * Request payload validators, church settings sanitizers, VND currency normalizers,
 * image magic-byte detectors, and 3D character appearance sanitizers.
 *
 * @module src/http/validators
 */
'use strict';

const crypto = require('crypto');
const { LITURGY_SETS } = require('../services/liturgy');
const { sanitizeTrackFilename, normalizeTimeHHMM } = require('../config/music-catalog');
const {
  CUSTOM_QR_FILENAME_RE,
  SPAM_LINK_REGEX,
  ALLOWED_BODY_TYPES,
  GOOD_DEED_MAX_STORY_LEN,
  GOOD_DEED_MIN_STORY_LEN,
  GOOD_DEED_MAX_WORD_LEN,
  DONATION_MIN_AMOUNT_VND,
  DONATION_MAX_AMOUNT_VND,
  DONATION_MIN_MSG_LEN,
  DONATION_MAX_MSG_LEN,
  DONATION_DEFAULT_MAX_MSG_LEN,
  DONATION_MAX_WORD_LEN,
  DEFAULT_SETTINGS
} = require('../config/server-constants');

/** Bounds and lengths for settings fields and player profile attributes */
const MAX_CHURCH_TITLE_LEN = 48;
const MAX_WELCOME_NOTICE_LEN = 180;
const MIN_CHAT_COOLDOWN_MS = 250;
const MAX_CHAT_COOLDOWN_MS = 5000;
const MIN_REAL_PLAYERS_CAP = 1;
const MAX_REAL_PLAYERS_CAP = 500;
const MIN_AMBIENT_BOTS = 2;
const MAX_AMBIENT_BOTS = 28;
const MAX_MASS_TIMES_STR_LEN = 600;
const MIN_MASS_INTERVAL_MIN = 15;
const MAX_MASS_INTERVAL_MIN = 720;
const MAX_MASS_TITLE_LEN = 56;
const MAX_PRIEST_NAME_LEN = 36;
const MAX_BANK_ID_LEN = 20;
const MAX_BANK_NAME_LEN = 42;
const MAX_BANK_ACCOUNT_NO_LEN = 30;
const MAX_BANK_ACCOUNT_NAME_LEN = 52;
const MAX_TRANSFER_PREFIX_LEN = 14;
const MAX_BOARD_TITLE_LEN = 36;
const MIN_DISPLAY_NAME_LEN = 2;
const MAX_DISPLAY_NAME_LEN = 28;
const MAX_TRANSFER_CODE_LEN = 32;
const MIN_IMAGE_HEADER_BYTES = 32;
const MAX_PLAYER_ID_LEN = 40;
const EPHEMERAL_ID_RANDOM_BYTES = 6;
const OUTFIT_COUNT = 12;
const HAIR_STYLE_COUNT = 6;
const ACCESSORY_COUNT = 5;

/** Binary magic-byte signatures for PNG, JPEG, and WEBP image validation */
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const RIFF_MAGIC = Buffer.from([0x52, 0x49, 0x46, 0x46]);
const WEBP_MAGIC = Buffer.from([0x57, 0x45, 0x42, 0x50]);

/**
 * Clamps a numeric input between `min` and `max`, using `fallback` when non-numeric.
 */
function clampNumber(rawVal, min, max, fallback, round = false) {
  const num = Number(rawVal ?? fallback);
  const safe = Number.isFinite(num) ? num : fallback;
  const clamped = Math.min(max, Math.max(min, safe));
  return round ? Math.round(clamped) : clamped;
}

/**
 * Returns `val` if included in `allowedList`, otherwise `fallback`.
 */
function pickAllowedValue(val, allowedList, fallback) {
  return allowedList.includes(val) ? val : fallback;
}

/**
 * Sanitizes core church identity, audio, and capacity fields of the settings object.
 */
function sanitizeCoreAndAudioSettings(merged, base) {
  const fb = base && base.currentTrackFile ? base.currentTrackFile : DEFAULT_SETTINGS.currentTrackFile;
  return {
    churchTitle: String(merged.churchTitle || DEFAULT_SETTINGS.churchTitle).trim().slice(0, MAX_CHURCH_TITLE_LEN),
    welcomeNotice: String(merged.welcomeNotice ?? DEFAULT_SETTINGS.welcomeNotice).trim().slice(0, MAX_WELCOME_NOTICE_LEN),
    timeOverrideMode: pickAllowedValue(merged.timeOverrideMode, ['auto', 'day', 'sunset', 'night'], 'auto'),
    audioEnabled: Boolean(merged.audioEnabled),
    musicMode: pickAllowedValue(merged.musicMode, ['mp3', 'synth', 'off'], 'mp3'),
    currentTrackFile: sanitizeTrackFilename(merged.currentTrackFile, fb),
    musicShuffle: Boolean(merged.musicShuffle),
    musicVolume: clampNumber(merged.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
    bellVolume: clampNumber(merged.bellVolume, 0, 1, DEFAULT_SETTINGS.bellVolume),
    ttsEnabled: Boolean(merged.ttsEnabled),
    ttsVolume: clampNumber(merged.ttsVolume, 0, 1, DEFAULT_SETTINGS.ttsVolume),
    chatCooldownMs: clampNumber(merged.chatCooldownMs, MIN_CHAT_COOLDOWN_MS, MAX_CHAT_COOLDOWN_MS, DEFAULT_SETTINGS.chatCooldownMs),
    maxRealPlayers: clampNumber(merged.maxRealPlayers, MIN_REAL_PLAYERS_CAP, MAX_REAL_PLAYERS_CAP, DEFAULT_SETTINGS.maxRealPlayers, true),
    ambientBotsEnabled: Boolean(merged.ambientBotsEnabled),
    ambientBotsCount: clampNumber(merged.ambientBotsCount, MIN_AMBIENT_BOTS, MAX_AMBIENT_BOTS, DEFAULT_SETTINGS.ambientBotsCount, true)
  };
}

/**
 * Sanitizes Holy Mass schedule, voice, and liturgy fields of the settings object.
 */
function sanitizeMassSettings(merged) {
  const validLiturgyId = LITURGY_SETS.some((s) => s.id === merged.massLiturgySetMode);
  const rawInterval = merged.massIntervalMinutes || DEFAULT_SETTINGS.massIntervalMinutes;
  return {
    massScheduleEnabled: Boolean(merged.massScheduleEnabled),
    massScheduleMode: merged.massScheduleMode === 'interval' ? 'interval' : 'fixed',
    massTimes: String(merged.massTimes || DEFAULT_SETTINGS.massTimes).trim().slice(0, MAX_MASS_TIMES_STR_LEN),
    massIntervalMinutes: clampNumber(rawInterval, MIN_MASS_INTERVAL_MIN, MAX_MASS_INTERVAL_MIN, DEFAULT_SETTINGS.massIntervalMinutes, true),
    massIntervalAllDay: merged.massIntervalAllDay !== false,
    massIntervalStart: normalizeTimeHHMM(merged.massIntervalStart, DEFAULT_SETTINGS.massIntervalStart),
    massIntervalEnd: normalizeTimeHHMM(merged.massIntervalEnd, DEFAULT_SETTINGS.massIntervalEnd),
    massTitle: String(merged.massTitle || DEFAULT_SETTINGS.massTitle).trim().slice(0, MAX_MASS_TITLE_LEN),
    massPriestName: String(merged.massPriestName || DEFAULT_SETTINGS.massPriestName).trim().slice(0, MAX_PRIEST_NAME_LEN),
    massPace: pickAllowedValue(merged.massPace, ['solemn', 'standard', 'compact'], 'standard'),
    massShowCountdownBanner: Boolean(merged.massShowCountdownBanner),
    massVoiceEnabled: Boolean(merged.massVoiceEnabled),
    massPriestVoiceStyle: pickAllowedValue(merged.massPriestVoiceStyle, ['warm_baritone', 'elder_pastor', 'bright_clear'], 'warm_baritone'),
    massLiturgySetMode: validLiturgyId ? merged.massLiturgySetMode : 'random'
  };
}

/**
 * Normalizes a custom board column title, migrating legacy default labels.
 */
function normalizeDonationBoardTitle(rawTitle, legacyDefault, currentDefault) {
  const raw = String(rawTitle || '').trim();
  if (!raw || raw === legacyDefault) return currentDefault;
  return raw.slice(0, MAX_BOARD_TITLE_LEN);
}

/**
 * Normalizes the VietQR transfer memo prefix to ASCII uppercase alphanumeric characters.
 */
function sanitizeTransferPrefix(rawPrefix) {
  const cleaned = String(rawPrefix || DEFAULT_SETTINGS.donationTransferPrefix)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'D')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, MAX_TRANSFER_PREFIX_LEN);
  return cleaned || DEFAULT_SETTINGS.donationTransferPrefix;
}

/**
 * Sanitizes Honor Board donation and VietQR banking fields of the settings object.
 */
function sanitizeDonationSettings(merged) {
  const rawQr = String(merged.donationCustomQrFile ?? '').trim();
  const safeQr = CUSTOM_QR_FILENAME_RE.test(rawQr) ? rawQr : '';
  const cleanBankId =
    String(merged.donationBankId || DEFAULT_SETTINGS.donationBankId)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .toUpperCase()
      .slice(0, MAX_BANK_ID_LEN) || DEFAULT_SETTINGS.donationBankId;
  const cleanAcctName = String(merged.donationAccountName ?? DEFAULT_SETTINGS.donationAccountName)
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_BANK_ACCOUNT_NAME_LEN);

  return {
    donationEnabled: merged.donationEnabled !== false,
    donationAutoApprove: Boolean(merged.donationAutoApprove),
    donationShowAmount: merged.donationShowAmount !== false,
    donationMaxMsgLen: clampNumber(merged.donationMaxMsgLen, DONATION_MIN_MSG_LEN, DONATION_MAX_MSG_LEN, DONATION_DEFAULT_MAX_MSG_LEN, true),
    donationBankId: cleanBankId,
    donationBankName: String(merged.donationBankName || DEFAULT_SETTINGS.donationBankName).trim().slice(0, MAX_BANK_NAME_LEN),
    donationAccountNo: String(merged.donationAccountNo ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, MAX_BANK_ACCOUNT_NO_LEN),
    donationAccountName: cleanAcctName,
    donationTransferPrefix: sanitizeTransferPrefix(merged.donationTransferPrefix),
    donationCustomQrFile: safeQr,
    donationCustomQrUpdatedAt: safeQr ? Number(merged.donationCustomQrUpdatedAt) || 0 : 0,
    donationTitleLeft: normalizeDonationBoardTitle(merged.donationTitleLeft, 'BẢNG VÀNG CÔNG ÍCH', DEFAULT_SETTINGS.donationTitleLeft),
    donationTitleRight: normalizeDonationBoardTitle(merged.donationTitleRight, 'CÔNG ÍCH MỚI NHẤT', DEFAULT_SETTINGS.donationTitleRight)
  };
}

/**
 * Merges and sanitizes a partial church settings update against a base settings object.
 */
function sanitizeSettings(partial = {}, base = DEFAULT_SETTINGS) {
  const merged = { ...base, ...partial };
  return {
    ...sanitizeCoreAndAudioSettings(merged, base),
    ...sanitizeMassSettings(merged),
    ...sanitizeDonationSettings(merged)
  };
}

/**
 * Strips private banking account details from the public settings view when donations are disabled.
 */
function sanitizePublicSettings(s = DEFAULT_SETTINGS) {
  if (!s || typeof s !== 'object') return { ...DEFAULT_SETTINGS };
  if (s.donationEnabled === false) {
    return {
      ...s,
      donationAccountNo: '',
      donationAccountName: '',
      donationCustomQrFile: '',
      donationCustomQrUpdatedAt: 0
    };
  }
  return { ...s };
}

/**
 * Formats a single donation entry for public display, masking `amount` when disabled.
 */
function sanitizePublicDonationEntry(item, { showAmount = true } = {}) {
  if (!item || typeof item !== 'object') return null;
  const out = {
    id: item.id,
    donorName: item.donorName,
    amount: showAmount ? item.amount : null,
    message: item.message || '',
    status: item.status || 'approved',
    createdAt: item.createdAt,
    approvedAt: item.approvedAt
  };
  if (item.donationsCount !== undefined) out.donationsCount = item.donationsCount;
  return out;
}

/**
 * Sanitizes the full public donations snapshot according to current church settings.
 */
function sanitizePublicDonationsSnapshot(snap, s = DEFAULT_SETTINGS) {
  if (!snap || typeof snap !== 'object' || (s && s.donationEnabled === false)) {
    return { topDonations: [], recentDonations: [], totalApprovedCount: 0, totalApprovedAmount: null };
  }
  const showAmount = !s || s.donationShowAmount !== false;
  const mapEntries = (list) =>
    Array.isArray(list) ? list.map((it) => sanitizePublicDonationEntry(it, { showAmount })).filter(Boolean) : [];
  return {
    topDonations: mapEntries(snap.topDonations),
    recentDonations: mapEntries(snap.recentDonations),
    totalApprovedCount: Number(snap.totalApprovedCount) || 0,
    totalApprovedAmount: showAmount ? Number(snap.totalApprovedAmount) || 0 : null
  };
}

/**
 * Strictly parses a VND amount (integer or thousand-grouped string) into an integer.
 */
function parseStrictVndInteger(rawAmount) {
  if (typeof rawAmount === 'number') return Number.isInteger(rawAmount) ? rawAmount : NaN;
  if (typeof rawAmount !== 'string') return NaN;
  const trimmed = rawAmount.replace(/[\sđ₫]+$/i, '').trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  if (/^\d{1,3}([.,]\d{3})+$/.test(trimmed)) return Number(trimmed.replace(/[.,]/g, ''));
  return NaN;
}

/**
 * Formats a numeric VND amount with Vietnamese thousand separators and `đ` suffix.
 */
function formatVndText(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Number(amount) || 0))}đ`;
}

/**
 * Validates and cleans a public author/donor display name against length and spam rules.
 */
function validatePublicDisplayName(rawName, minLenError, maxLenError) {
  const cleanName = String(rawName || '')
    .replace(/[\x00-\x1F\x7F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(.)\1{4,}/gu, '$1$1$1')
    .trim();

  if (cleanName.length < MIN_DISPLAY_NAME_LEN) return { ok: false, error: minLenError };
  if (cleanName.length > MAX_DISPLAY_NAME_LEN) return { ok: false, error: maxLenError };
  if (SPAM_LINK_REGEX.test(cleanName)) {
    return { ok: false, error: 'Tên hiển thị không được chứa đường dẫn (link).' };
  }
  return { ok: true, name: cleanName };
}

/**
 * Validates and sanitizes a public or admin donation submission payload.
 */
function validateAndCleanDonationInput(
  { donorName = '', amount = 0, message = '', transferCode = '' } = {},
  maxMsgLen = DONATION_DEFAULT_MAX_MSG_LEN
) {
  const safeMaxLen = clampNumber(maxMsgLen, DONATION_MIN_MSG_LEN, DONATION_MAX_MSG_LEN, DONATION_DEFAULT_MAX_MSG_LEN);
  const nameCheck = validatePublicDisplayName(
    donorName,
    'Vui lòng nhập Tên hiển thị trên Bảng Công Ích (tối thiểu 2 ký tự).',
    'Tên hiển thị tối đa 28 ký tự.'
  );
  if (!nameCheck.ok) return nameCheck;

  const numAmount = parseStrictVndInteger(amount);
  if (!Number.isInteger(numAmount) || numAmount < DONATION_MIN_AMOUNT_VND) {
    return { ok: false, error: 'Số tiền đóng góp tối thiểu là 1.000đ (số nguyên hợp lệ).' };
  }
  if (numAmount > DONATION_MAX_AMOUNT_VND) {
    return { ok: false, error: 'Số tiền nhập vượt quá hạn mức cho phép.' };
  }

  const rawMsg = String(message || '').replace(/[\x00-\x1F\x7F<>]/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (Array.from(rawMsg).length > safeMaxLen) {
    return { ok: false, error: `Lời nhắn tối đa ${safeMaxLen} ký tự để tránh quá dài trên Bảng Công Ích.` };
  }
  const collapsedMsg = rawMsg.replace(/(.)\1{4,}/gu, '$1$1$1');
  if (collapsedMsg && SPAM_LINK_REGEX.test(collapsedMsg)) {
    return { ok: false, error: 'Lời nhắn không được chứa đường dẫn (link) quảng cáo.' };
  }
  if (collapsedMsg.split(' ').some((tk) => Array.from(tk).length > DONATION_MAX_WORD_LEN)) {
    return { ok: false, error: 'Lời nhắn chứa từ quá dài không hợp lệ, vui lòng viết ngắn gọn.' };
  }

  const cleanCode = String(transferCode || '').replace(/[^a-zA-Z0-9 _-]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_TRANSFER_CODE_LEN);
  return {
    ok: true,
    donorName: nameCheck.name,
    amount: numAmount,
    message: Array.from(collapsedMsg).slice(0, safeMaxLen).join(''),
    transferCode: cleanCode
  };
}

/**
 * Validates and sanitizes a Good Deed Wall story submission.
 */
function validateAndCleanGoodDeedInput({ authorName = '', story = '' } = {}) {
  const nameCheck = validatePublicDisplayName(
    authorName,
    'Vui lòng nhập Tên Thánh / Tên người chia sẻ (tối thiểu 2 ký tự).',
    'Tên người chia sẻ tối đa 28 ký tự.'
  );
  if (!nameCheck.ok) return nameCheck;

  const rawStory = String(story || '').replace(/[\x00-\x1F\x7F<>]/g, ' ').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const charCount = Array.from(rawStory).length;
  if (charCount < GOOD_DEED_MIN_STORY_LEN) {
    return { ok: false, error: 'Vui lòng viết câu chuyện ngắn về bức ảnh việc tốt (tối thiểu 8 ký tự).' };
  }
  if (charCount > GOOD_DEED_MAX_STORY_LEN) {
    return { ok: false, error: `Câu chuyện giới hạn tối đa ${GOOD_DEED_MAX_STORY_LEN} ký tự (1 đoạn ngắn vừa phải).` };
  }

  const collapsedStory = rawStory.replace(/(.)\1{4,}/gu, '$1$1$1');
  if (SPAM_LINK_REGEX.test(collapsedStory)) {
    return { ok: false, error: 'Câu chuyện không được chứa đường dẫn (link) website.' };
  }
  if (collapsedStory.split(' ').some((tk) => Array.from(tk).length > GOOD_DEED_MAX_WORD_LEN)) {
    return { ok: false, error: 'Câu chuyện chứa từ quá dài không hợp lệ, vui lòng viết tự nhiên.' };
  }

  return {
    ok: true,
    authorName: nameCheck.name,
    story: Array.from(collapsedStory).slice(0, GOOD_DEED_MAX_STORY_LEN).join('')
  };
}

/**
 * Inspects binary magic bytes of an image buffer to verify PNG, JPEG, or WEBP format.
 */
function detectValidImageBufferFormat(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < MIN_IMAGE_HEADER_BYTES) return null;
  if (buf.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    return { ext: '.png', mime: 'image/png' };
  }
  if (buf.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC)) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  const riffSlice = 4;
  const webpStart = 8;
  const webpEnd = 12;
  const isWebp = buf.subarray(0, riffSlice).equals(RIFF_MAGIC) && buf.subarray(webpStart, webpEnd).equals(WEBP_MAGIC);
  return isWebp ? { ext: '.webp', mime: 'image/webp' } : null;
}

/**
 * Sanitizes a player nickname for 3D overhead nametags and chat.
 */
function sanitizeNickname(raw) {
  return String(raw || '').replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_DISPLAY_NAME_LEN);
}

/**
 * Sanitizes a raw player ID token or generates a fallback identifier.
 */
function sanitizePlayerId(rawToken) {
  const cleaned = String(rawToken || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, MAX_PLAYER_ID_LEN);
  return cleaned || `p_${crypto.randomBytes(EPHEMERAL_ID_RANDOM_BYTES).toString('hex')}`;
}

/**
 * Sanitizes 3D parishioner gender, outfit, body type, hair, and accessory indices.
 */
function sanitizeCharacterLook(payload = {}) {
  const gender = payload.gender === 'female' ? 'female' : 'male';
  const outfitId = Math.abs(Math.round(Number(payload.outfitId) || 0)) % OUTFIT_COUNT;
  const bodyType = ALLOWED_BODY_TYPES.has(payload.bodyType) ? payload.bodyType : 'balanced';
  const rawHair = Number(payload.hairId);
  const hairId = Number.isFinite(rawHair) && rawHair >= 0 ? Math.abs(Math.round(rawHair)) % HAIR_STYLE_COUNT : -1;
  const accessoryId = Math.abs(Math.round(Number(payload.accessoryId) || 0)) % ACCESSORY_COUNT;
  const rawLevel = Number(payload.level);
  const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.min(99, Math.floor(rawLevel)) : 1;
  const rawExp = Number(payload.exp);
  const exp = Number.isFinite(rawExp) && rawExp >= 0 ? Math.min(10000000, Math.floor(rawExp)) : 0;
  return { gender, outfitId, bodyType, hairId, accessoryId, level, exp };
}

module.exports = {
  sanitizeSettings,
  sanitizePublicSettings,
  sanitizePublicDonationEntry,
  sanitizePublicDonationsSnapshot,
  parseStrictVndInteger,
  formatVndText,
  validateAndCleanDonationInput,
  validateAndCleanGoodDeedInput,
  detectValidImageBufferFormat,
  sanitizeNickname,
  sanitizePlayerId,
  sanitizeCharacterLook
};
