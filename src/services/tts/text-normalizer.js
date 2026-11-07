/**
 * Text normalization, phonetic substitution, and role/style sanitization
 * for Vietnamese Catholic liturgical and confessional speech synthesis.
 *
 * @module src/services/tts/text-normalizer
 */
'use strict';

const {
  PRIEST_VOICE_STYLES,
  CATHOLIC_VI_PHONETIC_RULES,
  GOOGLE_CHUNK_MAX_LEN
} = require('../../config/tts-config');

/** Allowed speaker roles for liturgical and confessional TTS */
const ALLOWED_ROLES = new Set([
  'priest',
  'lector',
  'congregation',
  'announcer',
  'penitent_male',
  'penitent_female'
]);

/** Minimum phrase lengths when grouping short communal exclamations */
const MIN_ACC_PHRASE_LEN = 18;
const MIN_PART_PHRASE_LEN = 14;
const UNICODE_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

/**
 * Normalizes Catholic proper nouns and Latin liturgical terms into phonetic
 * Vietnamese spellings so Neural TTS never switches to English pronunciation.
 *
 * @param {string} [rawText=''] - Raw Vietnamese liturgical text
 * @returns {string} Phonetically normalized text
 */
function normalizeCatholicVietnameseForTts(rawText = '') {
  let out = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!out) return '';
  for (const [regex, replacement] of CATHOLIC_VI_PHONETIC_RULES) {
    out = out.replace(regex, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Strips UI timers, parenthetical Bible shorthand, emojis, and markdown symbols
 * from Confessional booth messages so they sound natural when spoken aloud.
 *
 * @param {string} [rawText=''] - Raw confessional message text
 * @returns {string} Speech-ready text
 */
function formatConfessionalTextForSpeech(rawText = '') {
  let s = String(rawText || '');
  if (!s) return '';

  s = s.replace(/\([^)]*Thời gian tối đa mỗi lượt[^)]*\)/gi, ' ');
  s = s.replace(
    /\(\s*(?:[1-3]\s*)?[A-Za-zĐđÀ-ỹ]{1,6}\s+\d+\s*[,:]\s*\d+(?:\s*[-–]\s*\d+)?\s*\)/g,
    ''
  );

  s = s.replace(/\(Thánh Phanxicô\)/gi, 'của Thánh Phanxicô');
  s = s.replace(/💡\s*Lời khuyên của Cha\s*:/gi, '');
  s = s.replace(/📖\s*/g, '');
  s = s.replace(/📿\s*Việc đền tội sám hối\s*:/gi, 'Về việc đền tội sám hối,');
  s = s.replace(/\bở khung bên dưới\b/gi, '');
  s = s.replace(/\bngay bên dưới\b/gi, '');
  s = s.replace(/\bbên dưới\b/gi, '');
  s = s.replace(/\b100%/g, 'một trăm phần trăm');
  s = s.replace(/\bđọc\s+1\s+(Kinh|Lời Nguyện)\b/gi, 'đọc một $1');

  return s
    .replace(/[†✟✨🙏📿🕯️💛🔒⏳⏱️💡📖🔴🟢•*"]/g, ' ')
    .replace(UNICODE_EMOJI_RE, ' ')
    .replace(/\s+([,.;:?!])/g, '$1')
    .replace(/—/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalizes a requested speaker role identifier to a supported TTS role.
 *
 * @param {string} role - Candidate role name
 * @returns {string} Canonical role name
 */
function normalizeRole(role) {
  const r = String(role || 'announcer').toLowerCase().trim();
  return ALLOWED_ROLES.has(r) ? r : 'announcer';
}

/**
 * Normalizes a requested Priest voice style key to a valid preset key.
 *
 * @param {string} style - Candidate priest voice style
 * @returns {string} Canonical preset key
 */
function normalizePriestStyle(style) {
  const s = String(style || 'warm_baritone').toLowerCase().trim();
  return PRIEST_VOICE_STYLES[s] ? s : 'warm_baritone';
}

/**
 * Splits a long sentence by words when it exceeds `maxLen`.
 *
 * @param {string} sentence - Long sentence string
 * @param {number} maxLen - Maximum chunk length
 * @param {string[]} chunks - Destination chunk array
 * @returns {string} Remaining trailing sub-chunk
 */
function splitLongSentenceByWords(sentence, maxLen, chunks) {
  const words = sentence.split(' ');
  let sub = '';
  for (const w of words) {
    const candidate = (sub + ' ' + w).trim();
    if (candidate.length <= maxLen) {
      sub = candidate;
    } else {
      if (sub) chunks.push(sub);
      sub = w;
    }
  }
  return sub;
}

/**
 * Splits text into sentence/word chunks bounded by `maxLen` for chunked HTTP TTS fallbacks.
 *
 * @param {string} text - Input text
 * @param {number} [maxLen=GOOGLE_CHUNK_MAX_LEN] - Maximum characters per chunk
 * @returns {string[]} Array of bounded text chunks
 */
function splitTextIntoChunks(text, maxLen = GOOGLE_CHUNK_MAX_LEN) {
  const sentences = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.?!;:])\s+/);

  const chunks = [];
  let current = '';

  for (const s of sentences) {
    if (!s) continue;
    const combined = (current + ' ' + s).trim();
    if (combined.length <= maxLen) {
      current = combined;
    } else {
      if (current) chunks.push(current);
      current = s.length <= maxLen ? s : splitLongSentenceByWords(s, maxLen, chunks);
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Groups short exclamations (e.g. "Thánh! Thánh! Thánh!") while splitting sentences
 * cleanly so all 6 choir voices take communal breaths together.
 *
 * @param {string} spokenText - Normalized spoken text
 * @returns {string[]} Array of choir phrase segments
 */
function splitIntoCongregationPhrases(spokenText) {
  const rawParts = String(spokenText || '')
    .split(/(?<=[.?!;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawParts.length <= 1) {
    return rawParts.length ? rawParts : [spokenText];
  }

  const phrases = [];
  let acc = '';
  for (const part of rawParts) {
    if (!acc) {
      acc = part;
      continue;
    }
    if (acc.length < MIN_ACC_PHRASE_LEN || part.length < MIN_PART_PHRASE_LEN) {
      acc = `${acc} ${part}`;
    } else {
      phrases.push(acc);
      acc = part;
    }
  }
  if (acc) phrases.push(acc);
  return phrases;
}

/**
 * Normalizes a single raw dialogue turn entry into `{ role, text, spokenText }`.
 *
 * @param {string|object} raw - Raw turn entry
 * @returns {{ role: string, text: string, spokenText: string }|null} Normalized turn or null
 */
function normalizeSingleDialogueTurn(raw) {
  if (!raw) return null;
  const isStr = typeof raw === 'string';
  const role = isStr ? 'priest' : normalizeRole(raw.role || 'priest');
  const text = isStr ? raw.trim() : String(raw.text || '').trim();
  const spokenText = normalizeCatholicVietnameseForTts(text);
  if (!spokenText) return null;
  return { role, text, spokenText };
}

/**
 * Normalizes an array of raw liturgical dialogue turns into non-empty spoken turn descriptors.
 *
 * @param {Array<string|object>} [turns=[]] - Raw dialogue turns
 * @returns {Array<{ role: string, text: string, spokenText: string }>} Normalized turns
 */
function normalizeDialogueTurnsList(turns = []) {
  if (!Array.isArray(turns) || turns.length === 0) return [];
  const list = [];
  for (const raw of turns) {
    const normalized = normalizeSingleDialogueTurn(raw);
    if (normalized) list.push(normalized);
  }
  return list;
}

module.exports = {
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  splitTextIntoChunks,
  splitIntoCongregationPhrases,
  normalizeDialogueTurnsList
};
