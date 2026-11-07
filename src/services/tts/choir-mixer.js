/**
 * 6-Voice stereo Congregation Choir synthesizer and FFmpeg audio filter graph
 * mixer with concurrency semaphores.
 *
 * @module src/services/tts/choir-mixer
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { EdgeTTS } = require('@andresaya/edge-tts');
const { resolveSafeChildPath } = require('../../utils/path-security');
const {
  CONGREGATION_CHOIR_VOICES,
  SINGLE_VOICE_CONCURRENCY,
  CHOIR_VOICE_CONCURRENCY,
  FFMPEG_CONCURRENCY,
  EDGE_TTS_TIMEOUT_MS,
  FFMPEG_TIMEOUT_MS,
  FFMPEG_MAX_BUFFER_BYTES,
  MIN_LRU_BUF_BYTES
} = require('../../config/tts-config');
const { splitIntoCongregationPhrases } = require('./text-normalizer');

/** Audio DSP constants for multi-voice congregation choir mixing */
const EDGE_TICKS_PER_SEC = 1e7;
const DEFAULT_FIRST_SPEECH_SEC = 0.04;
const MIN_SPEECH_END_SEC = 0.4;
const MIN_VOICE_SPAN_SEC = 0.2;
const MIN_LAST_OFFSET_PAD_SEC = 0.18;
const TRIM_START_PAD_SEC = 0.035;
const TRIM_END_PAD_SEC = 0.24;
const MIN_ATEMPO = 0.88;
const MAX_ATEMPO = 1.14;
const ATEMPO_EPSILON = 0.012;
const GAIN_DECIMALS = 3;
const TRIM_DECIMALS = 3;
const TEMPO_DECIMALS = 4;

/**
 * Creates a lightweight promise semaphore limiting concurrent async tasks.
 *
 * @param {number} maxConcurrent - Maximum simultaneous permits
 * @returns {(fn: () => Promise<any>) => Promise<any>} Permit wrapper function
 */
function createConcurrencySemaphore(maxConcurrent) {
  let active = 0;
  const waiters = [];
  return async function withPermit(fn) {
    if (active >= maxConcurrent) {
      await new Promise((resolve) => waiters.push(resolve));
    }
    active += 1;
    try {
      return await fn();
    } finally {
      active -= 1;
      const next = waiters.shift();
      if (next) next();
    }
  };
}

const withSingleVoicePermit = createConcurrencySemaphore(SINGLE_VOICE_CONCURRENCY);
const withChoirVoicePermit = createConcurrencySemaphore(CHOIR_VOICE_CONCURRENCY);
const withFfmpegPermit = createConcurrencySemaphore(FFMPEG_CONCURRENCY);

/**
 * Synthesizes Vietnamese speech via Microsoft Edge Neural TTS with a hard timeout.
 *
 * @param {string} text - Normalized Vietnamese text
 * @param {string} voice - EdgeTTS voice identifier
 * @param {object} [options={}] - Rate and pitch options
 * @returns {Promise<{ audio: Buffer, wordBoundaries?: Array<object>, duration?: number }>}
 */
async function generateNaturalEdgeResult(text, voice, options = {}) {
  const tts = new EdgeTTS();
  let timer = null;
  try {
    const res = await Promise.race([
      tts.generate(text, voice, options),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('EDGE_TTS_TIMEOUT')), EDGE_TTS_TIMEOUT_MS);
        if (typeof timer.unref === 'function') timer.unref();
      })
    ]);
    if (!res || !Buffer.isBuffer(res.audio) || res.audio.length < MIN_LRU_BUF_BYTES) {
      throw new Error('Empty EdgeTTS audio buffer');
    }
    return res;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Synthesizes a single-voice MP3 buffer via Edge Neural TTS.
 *
 * @param {string} text - Normalized Vietnamese text
 * @param {string} voice - EdgeTTS voice identifier
 * @param {object} [options={}] - Rate and pitch options
 * @returns {Promise<Buffer>} MP3 audio buffer
 */
async function generateNaturalEdgeMp3(text, voice, options = {}) {
  const res = await generateNaturalEdgeResult(text, voice, options);
  return res.audio;
}

/**
 * Executes an FFmpeg subprocess bounded by `withFfmpegPermit` and `FFMPEG_TIMEOUT_MS`.
 *
 * @param {string[]} args - FFmpeg CLI arguments
 * @returns {Promise<{ stdout: string, stderr: string }>} Subprocess output
 */
function runFfmpeg(args) {
  return withFfmpegPermit(
    () =>
      new Promise((resolve, reject) => {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), FFMPEG_TIMEOUT_MS);
        if (typeof timer.unref === 'function') timer.unref();
        execFile(
          'ffmpeg',
          args,
          {
            timeout: FFMPEG_TIMEOUT_MS,
            killSignal: 'SIGKILL',
            signal: ac.signal,
            maxBuffer: FFMPEG_MAX_BUFFER_BYTES
          },
          (err, stdout, stderr) => {
            clearTimeout(timer);
            if (err) {
              return reject(new Error(stderr || err.message));
            }
            return resolve({ stdout, stderr });
          }
        );
      })
  );
}

/**
 * Extracts first and last spoken word boundaries (in seconds) from an EdgeTTS result.
 *
 * @param {object} res - EdgeTTS synthesis response
 * @returns {{ firstSec: number, lastEndSec: number }} Speech start and end timestamps
 */
function getEdgeSpeechBounds(res) {
  const wb = Array.isArray(res.wordBoundaries) ? res.wordBoundaries : [];
  if (wb.length === 0) {
    return {
      firstSec: DEFAULT_FIRST_SPEECH_SEC,
      lastEndSec: Math.max(MIN_SPEECH_END_SEC, Number(res.duration) || 1.0)
    };
  }
  const firstSec = Math.max(0, (wb[0].offset || 0) / EDGE_TICKS_PER_SEC);
  const last = wb[wb.length - 1];
  const rawEndSec = ((last.offset || 0) + (last.duration || 0)) / EDGE_TICKS_PER_SEC;
  const lastEndSec = Math.max(firstSec + MIN_LAST_OFFSET_PAD_SEC, rawEndSec);
  return { firstSec, lastEndSec };
}

/**
 * Builds the per-voice FFmpeg filter chain aligning tempo, micro-delay, and stereo pan.
 *
 * @param {object} take - Synthesized voice take (`{ cfg, bounds }`)
 * @param {number} idx - Voice index
 * @param {number} leadSpan - Lead voice duration span in seconds
 * @returns {string} FFmpeg filter chain for voice `idx`
 */
function buildVoiceFilterChain(take, idx, leadSpan) {
  const trimStart = Math.max(0, take.bounds.firstSec - TRIM_START_PAD_SEC);
  const trimEnd = take.bounds.lastEndSec + TRIM_END_PAD_SEC;
  const span = Math.max(MIN_VOICE_SPAN_SEC, take.bounds.lastEndSec - take.bounds.firstSec);
  const tempo = Math.max(MIN_ATEMPO, Math.min(MAX_ATEMPO, span / leadSpan));
  const d = take.cfg.delayMs;
  const gL = take.cfg.gainL.toFixed(GAIN_DECIMALS);
  const gR = take.cfg.gainR.toFixed(GAIN_DECIMALS);

  return [
    `[${idx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono`,
    `atrim=start=${trimStart.toFixed(TRIM_DECIMALS)}:end=${trimEnd.toFixed(TRIM_DECIMALS)}`,
    'asetpts=PTS-STARTPTS',
    Math.abs(tempo - 1) > ATEMPO_EPSILON ? `atempo=${tempo.toFixed(TEMPO_DECIMALS)}` : null,
    d > 0 ? `adelay=${d}` : null,
    `pan=stereo|c0=${gL}*c0|c1=${gR}*c0[v${idx}]`
  ]
    .filter(Boolean)
    .join(',');
}

/**
 * Synthesizes all 6 parishioner voices for a single phrase and mixes them into a stereo WAV.
 *
 * @param {string} phraseText - Phrase text to synthesize
 * @param {string} tmpDir - Temporary working directory
 * @param {number} phraseIdx - Phrase sequence index
 * @returns {Promise<string>} Path to mixed WAV file
 */
async function synthesizeCongregationPhraseWav(phraseText, tmpDir, phraseIdx) {
  const takes = await Promise.all(
    CONGREGATION_CHOIR_VOICES.map(async (cfg, vIdx) => {
      const res = await generateNaturalEdgeResult(phraseText, cfg.voice, {
        rate: cfg.rate,
        pitch: cfg.pitch
      });
      const takePath = resolveSafeChildPath(tmpDir, `p${phraseIdx}_v${vIdx}.mp3`);
      await fs.promises.writeFile(takePath, res.audio);
      return { cfg, takePath, bounds: getEdgeSpeechBounds(res) };
    })
  );

  const leadSpan = Math.max(
    MIN_VOICE_SPAN_SEC,
    takes[0].bounds.lastEndSec - takes[0].bounds.firstSec
  );
  const inputs = [];
  const filterParts = [];
  const mixLabels = [];

  takes.forEach((take, idx) => {
    inputs.push('-i', take.takePath);
    filterParts.push(buildVoiceFilterChain(take, idx, leadSpan));
    mixLabels.push(`[v${idx}]`);
  });

  const outWav = resolveSafeChildPath(tmpDir, `phrase_${phraseIdx}.wav`);
  filterParts.push(
    `${mixLabels.join('')}amix=inputs=${takes.length}:duration=longest:dropout_transition=0:normalize=0,highpass=f=80,lowpass=f=13500,afade=t=in:st=0:d=0.015[outa]`
  );

  await runFfmpeg([
    '-y',
    ...inputs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[outa]',
    '-ar',
    '44100',
    '-ac',
    '2',
    outWav
  ]);

  return outWav;
}

/**
 * Synthesizes all phrase WAV files in batches of 2 to keep CPU usage smooth.
 *
 * @param {string[]} phrases - Split congregation phrases
 * @param {string} tmpDir - Temporary directory
 * @returns {Promise<string[]>} Array of synthesized WAV paths
 */
async function synthesizeAllPhraseWavs(phrases, tmpDir) {
  const wavs = new Array(phrases.length);
  for (let i = 0; i < phrases.length; i += 2) {
    const batch = [
      synthesizeCongregationPhraseWav(phrases[i], tmpDir, i).then((w) => {
        wavs[i] = w;
      })
    ];
    if (i + 1 < phrases.length) {
      batch.push(
        synthesizeCongregationPhraseWav(phrases[i + 1], tmpDir, i + 1).then((w) => {
          wavs[i + 1] = w;
        })
      );
    }
    await Promise.all(batch);
  }
  return wavs;
}

/**
 * Synthesizes a multi-phrase 6-voice stereo congregation response and encodes to 128kbps MP3.
 *
 * @param {string} spokenText - Normalized congregation response text
 * @returns {Promise<Buffer>} Final stereo MP3 buffer
 */
async function synthesizeMultiVoiceCongregationMp3(spokenText) {
  const tmpPrefix = path.join(os.tmpdir(), 'nha_tho_choir_');
  const tmpDir = await fs.promises.mkdtemp(tmpPrefix);
  try {
    const phrases = splitIntoCongregationPhrases(spokenText);
    const wavs = await synthesizeAllPhraseWavs(phrases, tmpDir);

    const inputs = [];
    const concatLabels = [];
    const filterParts = [];

    wavs.forEach((w, idx) => {
      inputs.push('-i', w);
      if (idx < wavs.length - 1) {
        filterParts.push(`[${idx}:a]apad=pad_dur=0.18[s${idx}]`);
        concatLabels.push(`[s${idx}]`);
      } else {
        concatLabels.push(`[${idx}:a]`);
      }
    });

    const outMp3 = resolveSafeChildPath(tmpDir, 'congregation_final.mp3');
    const postFilter =
      wavs.length > 1
        ? `${concatLabels.join('')}concat=n=${wavs.length}:v=0:a=1,volume=1.18,alimiter=limit=0.90:attack=5:release=60:level=false[final]`
        : '[0:a]volume=1.18,alimiter=limit=0.90:attack=5:release=60:level=false[final]';
    filterParts.push(postFilter);

    await runFfmpeg([
      '-y',
      ...inputs,
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[final]',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      outMp3
    ]);

    return await fs.promises.readFile(outMp3);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {
      // Ignore temporary directory cleanup failure
    });
  }
}

module.exports = {
  createConcurrencySemaphore,
  withSingleVoicePermit,
  withChoirVoicePermit,
  withFfmpegPermit,
  generateNaturalEdgeResult,
  generateNaturalEdgeMp3,
  runFfmpeg,
  getEdgeSpeechBounds,
  synthesizeCongregationPhraseWav,
  synthesizeMultiVoiceCongregationMp3
};
