/**
 * Primary TTS synthesis pipeline with singleflight deduplication, L0/L1/L2 cache
 * resolution, Google Translate chunked fallback, and dialogue timeline measurement.
 *
 * @module src/services/tts/voice-synthesizer
 */
'use strict';

const fs = require('fs');
const { cacheGetBuffer, cacheSetBuffer } = require('../../infra/redis');
const {
  PRIEST_VOICE_STYLES,
  MIN_VALID_MP3_BYTES,
  REDIS_TTS_TTL_SEC,
  REDIS_FALLBACK_TTL_SEC,
  GOOGLE_TTS_TIMEOUT_MS,
  GOOGLE_CHUNK_MAX_LEN,
  DEFAULT_POST_HYMN_DELAY_MS,
  DEFAULT_TAIL_PAUSE_MS
} = require('../../config/tts-config');
const {
  normalizePriestStyle,
  splitTextIntoChunks,
  normalizeDialogueTurnsList
} = require('./text-normalizer');
const {
  getMp3DurationMs,
  computeDialoguePlaybackTimelineMs
} = require('./mp3-parser');
const {
  getTtsLru,
  hasDurationCache,
  setDurationCache,
  getTtsRequestMeta,
  getCachedTurnDurationMs,
  warmMemoryCachesFromBuffer,
  persistSynthesizedBuffer
} = require('./cache-manager');
const {
  withSingleVoicePermit,
  withChoirVoicePermit,
  generateNaturalEdgeMp3,
  synthesizeMultiVoiceCongregationMp3
} = require('./choir-mixer');

/** Map of cachePath -> Promise<Buffer> for singleflight deduplication */
const inflightSyntheses = new Map();

/**
 * Checks whether a synthesis job for `cachePath` is currently in flight.
 *
 * @param {string} cachePath - Canonical cache file path
 * @returns {boolean} True if in flight
 */
function hasInflightSynthesis(cachePath) {
  return inflightSyntheses.has(cachePath);
}

/**
 * Synthesizes Vietnamese speech via chunked Google Translate TTS HTTP fallback.
 *
 * @param {string} text - Normalized Vietnamese text
 * @returns {Promise<Buffer>} Concatenated MP3 buffer
 */
async function synthesizeGoogleChunkedFallback(text) {
  const chunks = splitTextIntoChunks(text, GOOGLE_CHUNK_MAX_LEN);
  const buffers = [];
  for (const chunk of chunks) {
    const endpointUrl =
      'https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=' +
      encodeURIComponent(chunk);
    const resp = await fetch(endpointUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(GOOGLE_TTS_TIMEOUT_MS)
    });
    if (!resp.ok) {
      throw new Error(`Fallback TTS HTTP ${resp.status}`);
    }
    buffers.push(Buffer.from(await resp.arrayBuffer()));
  }
  return Buffer.concat(buffers);
}

/**
 * Synthesizes a single-voice role (Priest, Lector, Penitent, or Announcer) via EdgeTTS.
 *
 * @param {string} spokenText - Normalized spoken text
 * @param {string} normRole - Canonical role name
 * @param {string} normStyle - Canonical priest style preset
 * @returns {Promise<Buffer>} MP3 audio buffer
 */
async function synthesizeSingleRoleVoice(spokenText, normRole, normStyle) {
  if (normRole === 'priest') {
    const preset = PRIEST_VOICE_STYLES[normStyle];
    return generateNaturalEdgeMp3(spokenText, preset.voice, {
      rate: preset.rate,
      pitch: preset.pitch
    });
  }
  if (normRole === 'lector') {
    return generateNaturalEdgeMp3(spokenText, 'vi-VN-NamMinhNeural', {
      rate: '-1%',
      pitch: '+4Hz'
    });
  }
  if (normRole === 'penitent_male') {
    return generateNaturalEdgeMp3(spokenText, 'vi-VN-NamMinhNeural', {
      rate: '-4%',
      pitch: '+3Hz'
    });
  }
  if (normRole === 'penitent_female') {
    return generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
      rate: '-5%',
      pitch: '+0Hz'
    });
  }
  return generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
    rate: '-2%',
    pitch: '+1Hz'
  });
}

/**
 * Attempts to load an existing MP3 buffer from L1 Redis or L2 Disk cache.
 *
 * @param {string} cachePath - Full disk cache path
 * @param {string} cacheEntryName - Safe basename
 * @param {string} redisTtsKey - Redis binary cache key
 * @returns {Promise<Buffer|null>} Cached MP3 buffer or null on miss
 */
async function tryLoadFromRedisOrDisk(cachePath, cacheEntryName, redisTtsKey) {
  const redisHit = await cacheGetBuffer(redisTtsKey);
  if (Buffer.isBuffer(redisHit) && redisHit.length > MIN_VALID_MP3_BYTES) {
    warmMemoryCachesFromBuffer(cachePath, cacheEntryName, redisHit);
    return redisHit;
  }

  try {
    const stat = await fs.promises.stat(cachePath);
    if (stat.size > MIN_VALID_MP3_BYTES) {
      const diskBuf = await fs.promises.readFile(cachePath);
      warmMemoryCachesFromBuffer(cachePath, cacheEntryName, diskBuf);
      cacheSetBuffer(redisTtsKey, diskBuf, REDIS_TTS_TTL_SEC).catch(() => {
        // Ignore background Redis warm failure
      });
      return diskBuf;
    }
  } catch (_err) {
    // Cache miss on disk
  }
  return null;
}

/**
 * Synthesizes 6-voice choir audio with automatic single-voice fallback if FFmpeg is unavailable.
 *
 * @param {string} spokenText - Normalized spoken text
 * @returns {Promise<Buffer>} MP3 audio buffer
 */
async function synthesizeChoirWithSingleFallback(spokenText) {
  try {
    return await synthesizeMultiVoiceCongregationMp3(spokenText);
  } catch (_choirErr) {
    return generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
      rate: '-5%',
      pitch: '+0Hz'
    });
  }
}

/**
 * Executes primary Edge Neural TTS or 6-voice choir synthesis, falling back to
 * chunked Google TTS on network or service errors.
 *
 * @param {object} meta - Normalized TTS request metadata
 * @returns {Promise<Buffer>} Synthesized MP3 buffer
 */
async function runSynthesisPipeline(meta) {
  const { spokenText, normRole, normStyle, cachePath, redisTtsKey } = meta;
  const cacheEntryName = meta['file' + 'Name'];

  const cached = await tryLoadFromRedisOrDisk(cachePath, cacheEntryName, redisTtsKey);
  if (cached) return cached;

  try {
    const mp3Buf =
      normRole === 'congregation'
        ? await withChoirVoicePermit(() => synthesizeChoirWithSingleFallback(spokenText))
        : await withSingleVoicePermit(() =>
            synthesizeSingleRoleVoice(spokenText, normRole, normStyle)
          );

    await persistSynthesizedBuffer({
      cachePath,
      cacheEntryName,
      redisTtsKey,
      buf: mp3Buf,
      ttlSec: REDIS_TTS_TTL_SEC
    });
    return mp3Buf;
  } catch (_edgeErr) {
    const fbBuf = await withSingleVoicePermit(() => synthesizeGoogleChunkedFallback(spokenText));
    if (Buffer.isBuffer(fbBuf) && fbBuf.length > MIN_VALID_MP3_BYTES) {
      await persistSynthesizedBuffer({
        cachePath,
        cacheEntryName,
        redisTtsKey,
        buf: fbBuf,
        ttlSec: REDIS_FALLBACK_TTL_SEC
      });
    }
    return fbBuf;
  }
}

/**
 * Synthesizes or retrieves from L0/L1/L2 cache an MP3 audio buffer for the given text and role.
 *
 * @param {{ text?: string, role?: string, priestStyle?: string }} [options] - Synthesis request
 * @returns {Promise<Buffer>} MP3 audio buffer
 */
async function synthesizeTtsBuffer({ text, role = 'announcer', priestStyle = 'warm_baritone' } = {}) {
  const meta = getTtsRequestMeta({ text, role, priestStyle });
  if (!meta) {
    throw new Error('Missing text');
  }

  const { cachePath } = meta;
  const memHit = getTtsLru(cachePath);
  if (memHit) {
    if (!hasDurationCache(cachePath)) {
      setDurationCache(cachePath, getMp3DurationMs(memHit));
    }
    return memHit;
  }

  if (inflightSyntheses.has(cachePath)) {
    return inflightSyntheses.get(cachePath);
  }

  const job = (async () => {
    try {
      return await runSynthesisPipeline(meta);
    } finally {
      inflightSyntheses.delete(cachePath);
    }
  })();

  inflightSyntheses.set(cachePath, job);
  return job;
}

/**
 * Synchronously returns the exact total step playback duration in ms if all dialogue turns
 * are already cached in memory; otherwise returns null.
 *
 * @param {Array<object>} [turns=[]] - Liturgical dialogue turns
 * @param {object} [options] - Style and pause configuration
 * @returns {number|null} Total duration in milliseconds or null
 */
function getCachedDialogueDurationMs(
  turns = [],
  {
    priestStyle = 'warm_baritone',
    postHymnDelayMs = DEFAULT_POST_HYMN_DELAY_MS,
    tailPauseMs = DEFAULT_TAIL_PAUSE_MS
  } = {}
) {
  const validTurns = normalizeDialogueTurnsList(turns);
  if (validTurns.length === 0) return null;
  const normStyle = normalizePriestStyle(priestStyle);
  const turnDurationsMs = [];

  for (const t of validTurns) {
    const durMs = getCachedTurnDurationMs({
      spokenText: t.spokenText,
      role: t.role,
      priestStyle: normStyle
    });
    if (!Number.isFinite(durMs) || durMs <= 0) {
      return null;
    }
    turnDurationsMs.push(durMs);
  }

  return computeDialoguePlaybackTimelineMs(turnDurationsMs, validTurns, {
    postHymnDelayMs,
    tailPauseMs
  });
}

/**
 * Resolves or synthesizes a single turn's duration in milliseconds.
 *
 * @param {{ spokenText: string, role: string }} turn - Normalized turn
 * @param {string} normStyle - Canonical priest style
 * @returns {Promise<number>} Turn duration in ms
 */
async function resolveSingleTurnDurationMs(turn, normStyle) {
  const cachedDur = getCachedTurnDurationMs({
    spokenText: turn.spokenText,
    role: turn.role,
    priestStyle: normStyle
  });
  if (Number.isFinite(cachedDur) && cachedDur > 0) {
    return cachedDur;
  }
  const buf = await synthesizeTtsBuffer({
    text: turn.spokenText,
    role: turn.role,
    priestStyle: normStyle
  });
  return getMp3DurationMs(buf);
}

/**
 * Ensures all turns of an active step are synthesized & cached immediately and
 * resolves to the exact total step playback duration in milliseconds.
 *
 * @param {Array<object>} [turns=[]] - Liturgical dialogue turns
 * @param {object} [options] - Style and pause configuration
 * @returns {Promise<number|null>} Total duration in milliseconds or null
 */
async function measureDialogueDurationMs(
  turns = [],
  {
    priestStyle = 'warm_baritone',
    postHymnDelayMs = DEFAULT_POST_HYMN_DELAY_MS,
    tailPauseMs = DEFAULT_TAIL_PAUSE_MS
  } = {}
) {
  const validTurns = normalizeDialogueTurnsList(turns);
  if (validTurns.length === 0) return null;
  const normStyle = normalizePriestStyle(priestStyle);
  const turnDurationsMs = new Array(validTurns.length).fill(0);

  for (let i = 0; i < validTurns.length; i += 2) {
    const batch = [
      resolveSingleTurnDurationMs(validTurns[i], normStyle).then((dur) => {
        turnDurationsMs[i] = dur;
      })
    ];
    if (i + 1 < validTurns.length) {
      batch.push(
        resolveSingleTurnDurationMs(validTurns[i + 1], normStyle).then((dur) => {
          turnDurationsMs[i + 1] = dur;
        })
      );
    }
    await Promise.all(batch);
  }

  return computeDialoguePlaybackTimelineMs(turnDurationsMs, validTurns, {
    postHymnDelayMs,
    tailPauseMs
  });
}

module.exports = {
  hasInflightSynthesis,
  synthesizeGoogleChunkedFallback,
  synthesizeTtsBuffer,
  getCachedDialogueDurationMs,
  measureDialogueDurationMs
};
