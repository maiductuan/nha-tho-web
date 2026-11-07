/**
 * Neural TTS & 6-Voice Congregation Choir service barrel.
 * Assembles the TTS subsystem for liturgical dialogue synthesis, confessional speech,
 * MP3 frame duration parsing, and multi-tier caching.
 *
 * @module src/services/tts
 */
'use strict';

const {
  TTS_CACHE_DIR,
  PRIEST_VOICE_STYLES,
  CORE_CONGREGATION_TEXTS
} = require('../../config/tts-config');
const {
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle
} = require('./text-normalizer');
const { getMp3DurationMs } = require('./mp3-parser');
const {
  enforceDiskCacheQuota,
  getTtsRequestMeta
} = require('./cache-manager');
const { createConcurrencySemaphore } = require('./choir-mixer');
const {
  synthesizeTtsBuffer,
  getCachedDialogueDurationMs,
  measureDialogueDurationMs
} = require('./voice-synthesizer');
const {
  prewarmDialogueTurns,
  stopPrewarmQueue
} = require('./prewarm-queue');

/**
 * Factory returning the complete Neural TTS & Choir Mixer engine interface.
 *
 * @returns {object} TTS Engine API
 */
function createTtsEngine() {
  return {
    TTS_CACHE_DIR,
    PRIEST_VOICE_STYLES,
    CORE_CONGREGATION_TEXTS,
    createConcurrencySemaphore,
    enforceDiskCacheQuota,
    normalizeCatholicVietnameseForTts,
    formatConfessionalTextForSpeech,
    normalizeRole,
    normalizePriestStyle,
    getTtsRequestMeta,
    getMp3DurationMs,
    synthesizeTtsBuffer,
    getCachedDialogueDurationMs,
    measureDialogueDurationMs,
    prewarmDialogueTurns,
    stopPrewarmQueue
  };
}

module.exports = {
  createTtsEngine,
  TTS_CACHE_DIR,
  PRIEST_VOICE_STYLES,
  CORE_CONGREGATION_TEXTS,
  createConcurrencySemaphore,
  enforceDiskCacheQuota,
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  getTtsRequestMeta,
  getMp3DurationMs,
  synthesizeTtsBuffer,
  getCachedDialogueDurationMs,
  measureDialogueDurationMs,
  prewarmDialogueTurns,
  stopPrewarmQueue
};
