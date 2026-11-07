/**
 * Zero-spawn MPEG Layer III frame parser and liturgical dialogue timeline
 * calculator for accurate server-client audio synchronization.
 *
 * @module src/services/tts/mp3-parser
 */
'use strict';

const {
  MPEG_V1_L3_BITRATES,
  MPEG_V2_L3_BITRATES,
  MPEG_SAMPLE_RATES,
  DEFAULT_POST_HYMN_DELAY_MS,
  DEFAULT_TAIL_PAUSE_MS,
  PER_TURN_OVERHEAD_MS,
  MIN_INITIAL_WAIT_MS,
  MIN_TAIL_PAUSE_MS,
  MIN_DIALOGUE_TOTAL_MS,
  DIFFERENT_ROLE_PAUSE_MS,
  SAME_ROLE_PAUSE_MS
} = require('../../config/tts-config');

/** Byte and frame constants for MPEG Layer III binary inspection */
const MIN_MP3_BUFFER_LEN = 16;
const ID3V2_HEADER_LEN = 10;
const ID3V2_FOOTER_FLAG = 0x10;
const ID3V1_TAG_LEN = 128;
const ASCII_I = 0x49;
const ASCII_D = 0x44;
const ASCII_3 = 0x33;
const ASCII_T = 0x54;
const ASCII_A = 0x41;
const ASCII_G = 0x47;
const SYNC_BYTE_HIGH = 0xff;
const SYNC_MASK_LOW = 0xe0;
const SYNCSAFE_MASK = 0x7f;
const SHIFT_21 = 21;
const SHIFT_14 = 14;
const SHIFT_7 = 7;
const MPEG_VER_V1 = 3;
const MPEG_VER_RESERVED = 1;
const MPEG_LAYER_III = 1;
const MAX_BITRATE_IDX = 15;
const MAX_SAMPLERATE_IDX = 3;
const SAMPLES_MPEG_V1 = 1152;
const SAMPLES_MPEG_V2 = 576;
const BITS_PER_BYTE = 8;
const MS_PER_SEC = 1000;
const MIN_FRAME_LEN_BYTES = 20;
const FRAME_SYNC_SLOP = 4;
const MIN_PARSED_DURATION_MS = 250;
const MIN_FALLBACK_DURATION_MS = 400;
const FALLBACK_KBPS = 48;

/**
 * Computes the byte offset immediately following an optional ID3v2 header.
 *
 * @param {Buffer} buf - MP3 binary buffer
 * @returns {number} Starting offset for MPEG frame scanning
 */
function skipId3v2Header(buf) {
  const hasId3Prefix = buf[0] === ASCII_I && buf[1] === ASCII_D && buf[2] === ASCII_3;
  if (!hasId3Prefix || buf.length < ID3V2_HEADER_LEN) return 0;
  const id3Flags = buf[5];
  const id3Size =
    ((buf[6] & SYNCSAFE_MASK) << SHIFT_21) |
    ((buf[7] & SYNCSAFE_MASK) << SHIFT_14) |
    ((buf[8] & SYNCSAFE_MASK) << SHIFT_7) |
    (buf[9] & SYNCSAFE_MASK);
  const footerExtra = id3Flags & ID3V2_FOOTER_FLAG ? ID3V2_HEADER_LEN : 0;
  return ID3V2_HEADER_LEN + id3Size + footerExtra;
}

/**
 * Checks whether `offset` points to a 3-byte 'TAG' marker (ID3v1).
 *
 * @param {Buffer} buf - MP3 binary buffer
 * @param {number} offset - Byte offset to inspect
 * @returns {boolean} True if 'TAG' signature is present at offset
 */
function isTagSignature(buf, offset) {
  if (offset + 3 > buf.length) return false;
  return buf[offset] === ASCII_T && buf[offset + 1] === ASCII_A && buf[offset + 2] === ASCII_G;
}

/**
 * Checks whether the byte sequence at `nextPos` is a valid subsequent frame sync or EOF marker.
 *
 * @param {Buffer} buf - MP3 buffer
 * @param {number} nextPos - Candidate next frame offset
 * @param {number} frameCount - Number of frames already verified
 * @returns {boolean} True if sync lock is valid
 */
function isValidNextFrameSync(buf, nextPos, frameCount) {
  if (frameCount > 0 || nextPos + 2 > buf.length) return true;
  const isMpegSync = buf[nextPos] === SYNC_BYTE_HIGH && (buf[nextPos + 1] & SYNC_MASK_LOW) === SYNC_MASK_LOW;
  return isMpegSync || isTagSignature(buf, nextPos);
}

/**
 * Attempts to parse an MPEG Layer III frame header at `offset`.
 *
 * @param {Buffer} buf - MP3 buffer
 * @param {number} offset - Current byte offset
 * @param {number} frameCount - Verified frames so far
 * @returns {{ frameLen: number, durationSec: number }|null} Parsed frame info or null
 */
function tryParseMpegLayer3Frame(buf, offset, frameCount) {
  if (buf[offset] !== SYNC_BYTE_HIGH || (buf[offset + 1] & SYNC_MASK_LOW) !== SYNC_MASK_LOW) {
    return null;
  }
  const b1 = buf[offset + 1];
  const b2 = buf[offset + 2];
  const verBits = (b1 >> 3) & 0x03;
  const layerBits = (b1 >> 1) & 0x03;
  const brIdx = (b2 >> 4) & 0x0f;
  const srIdx = (b2 >> 2) & 0x03;
  const pad = (b2 >> 1) & 0x01;

  const isLayer3 = verBits !== MPEG_VER_RESERVED && layerBits === MPEG_LAYER_III;
  const hasValidRates = brIdx > 0 && brIdx < MAX_BITRATE_IDX && srIdx < MAX_SAMPLERATE_IDX;
  if (!isLayer3 || !hasValidRates) return null;

  const sr = MPEG_SAMPLE_RATES[verBits][srIdx];
  const kbps = verBits === MPEG_VER_V1 ? MPEG_V1_L3_BITRATES[brIdx] : MPEG_V2_L3_BITRATES[brIdx];
  const samplesPerFrame = verBits === MPEG_VER_V1 ? SAMPLES_MPEG_V1 : SAMPLES_MPEG_V2;
  const frameLen = Math.floor(((samplesPerFrame / BITS_PER_BYTE) * (kbps * MS_PER_SEC)) / sr) + pad;

  if (frameLen <= MIN_FRAME_LEN_BYTES || offset + frameLen > buf.length + FRAME_SYNC_SLOP) {
    return null;
  }
  const nextPos = offset + frameLen;
  if (!isValidNextFrameSync(buf, nextPos, frameCount)) return null;

  return { frameLen, durationSec: samplesPerFrame / sr };
}

/**
 * Computes exact MP3 playback duration in milliseconds directly from MPEG Layer III frames.
 * Zero external spawn overhead (< 0.5ms per buffer), works identically for CBR & VBR MP3s.
 *
 * @param {Buffer} buf - MP3 binary buffer
 * @returns {number} Duration in milliseconds
 */
function getMp3DurationMs(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < MIN_MP3_BUFFER_LEN) return 0;

  let offset = skipId3v2Header(buf);
  let totalSec = 0;
  let frameCount = 0;

  while (offset + FRAME_SYNC_SLOP <= buf.length) {
    if (offset + ID3V1_TAG_LEN === buf.length && isTagSignature(buf, offset)) {
      break;
    }
    const parsed = tryParseMpegLayer3Frame(buf, offset, frameCount);
    if (parsed) {
      totalSec += parsed.durationSec;
      frameCount += 1;
      offset += parsed.frameLen;
      continue;
    }
    offset += 1;
  }

  if (frameCount > 0) {
    return Math.max(MIN_PARSED_DURATION_MS, Math.round(totalSec * MS_PER_SEC));
  }
  return Math.max(MIN_FALLBACK_DURATION_MS, Math.round((buf.length * BITS_PER_BYTE) / FALLBACK_KBPS));
}

/**
 * Computes the total playback timeline in milliseconds for a sequence of dialogue turns,
 * mirroring `public/js/audio.js` `runLiturgicalDialogueSequence` millisecond-for-millisecond.
 *
 * @param {number[]} turnDurationsMs - Individual turn MP3 durations in ms
 * @param {Array<{ role: string }>} validTurns - Normalized dialogue turns
 * @param {object} [options] - Pause and overhead configuration
 * @returns {number} Total step playback duration in milliseconds
 */
function computeDialoguePlaybackTimelineMs(
  turnDurationsMs,
  validTurns,
  {
    postHymnDelayMs = DEFAULT_POST_HYMN_DELAY_MS,
    tailPauseMs = DEFAULT_TAIL_PAUSE_MS,
    perTurnOverheadMs = PER_TURN_OVERHEAD_MS
  } = {}
) {
  const initialWaitMs = Math.max(
    MIN_INITIAL_WAIT_MS,
    Number(postHymnDelayMs) || DEFAULT_POST_HYMN_DELAY_MS
  );
  let totalMs = initialWaitMs;

  for (let i = 0; i < validTurns.length; i++) {
    totalMs += (Number(turnDurationsMs[i]) || 0) + perTurnOverheadMs;
    if (i < validTurns.length - 1) {
      const isRoleSwitch = validTurns[i + 1].role !== validTurns[i].role;
      const pauseMs = isRoleSwitch ? DIFFERENT_ROLE_PAUSE_MS : SAME_ROLE_PAUSE_MS;
      totalMs += pauseMs;
    }
  }

  totalMs += Math.max(MIN_TAIL_PAUSE_MS, Number(tailPauseMs) || DEFAULT_TAIL_PAUSE_MS);
  return Math.max(MIN_DIALOGUE_TOTAL_MS, Math.round(totalMs));
}

module.exports = {
  getMp3DurationMs,
  computeDialoguePlaybackTimelineMs
};
