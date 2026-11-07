/**
 * @file audio-context.js
 * @description Web Audio API context initialization, cathedral convolution reverb impulse
 * generation, HTML5 media element creation, and smooth cosine volume ramp helpers.
 */

import { AUDIO_ENGINE_CFG, TOWER_BELL_FILES } from '../config/audio-config.js';
import { randomFloat } from '../core/math-utils.js';

const MIDI_A4 = 69;
const FREQ_A4 = 440;
const SEMITONES_PER_OCTAVE = 12;
const MIN_DURATION_MS = 30;
const MIN_VOL_DELTA = 0.01;
const STEREO_CHANNELS = 2;
const REVERB_MIN_SAMPLE_RATE = 32000;
const DEFAULT_SAMPLE_RATE = 48000;
const ATTACK_FRACTION = 0.04;
const WHITE_NOISE_PREV = 0.78;
const WHITE_NOISE_CUR = 0.22;
const IMPULSE_SCALE = 0.8;
const ORGAN_FILTER_Q = 0.6;
const ORGAN_DRY_REVERB = 0.48;
const ORGAN_DRY_PLAIN = 0.85;
const ORGAN_WET_GAIN = 0.68;
const SFX_DRY_REVERB = 0.74;
const SFX_DRY_PLAIN = 0.95;
const SFX_WET_GAIN = 0.42;
const ERROR_RETRY_DELAY_MS = 600;

/**
 * Converts a MIDI note number to frequency in Hz.
 *
 * @param {number} midi - MIDI note number (69 = A4 = 440Hz)
 * @returns {number} Frequency in Hz
 */
export function midiToFreq(midi) {
  return FREQ_A4 * Math.pow(2, (midi - MIDI_A4) / SEMITONES_PER_OCTAVE);
}

/**
 * Clamps a numeric volume level safely into the [0, 1] range.
 *
 * @param {number} val - Raw volume value
 * @returns {number} Clamped volume in [0, 1]
 */
export function clampVol(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * Cancels any active volume fade interval on a given HTMLMediaElement.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {HTMLMediaElement} mediaEl - Target media element
 */
export function cancelMediaRamp(audio, mediaEl) {
  if (!mediaEl || !audio.volumeRampTimers) return;
  const prev = audio.volumeRampTimers.get(mediaEl);
  if (prev) {
    clearInterval(prev);
    audio.volumeRampTimers.delete(mediaEl);
  }
}

/**
 * Smoothly ramps an HTMLMediaElement's volume over durationMs milliseconds using cosine easing.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {HTMLMediaElement} mediaEl - Target HTML5 audio element
 * @param {number} targetVolume - Destination volume in [0, 1]
 * @param {number} [durationMs=240] - Fade duration in milliseconds
 * @param {() => void} [onComplete] - Optional callback when ramp completes
 */
export function rampMediaVolume(
  audio,
  mediaEl,
  targetVolume,
  durationMs = AUDIO_ENGINE_CFG.fadeFastMs,
  onComplete = null
) {
  if (!mediaEl) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  cancelMediaRamp(audio, mediaEl);

  const target = clampVol(targetVolume);
  const start = clampVol(mediaEl.volume);
  if (durationMs <= MIN_DURATION_MS || Math.abs(target - start) < MIN_VOL_DELTA) {
    mediaEl.volume = target;
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const stepMs = AUDIO_ENGINE_CFG.rampStepMs;
  const totalSteps = Math.max(1, Math.round(durationMs / stepMs));
  let step = 0;

  const timer = setInterval(() => {
    step++;
    const t = Math.min(1, step / totalSteps);
    const eased = 0.5 - 0.5 * Math.cos(t * Math.PI);
    mediaEl.volume = clampVol(start + (target - start) * eased);
    if (t >= 1) {
      cancelMediaRamp(audio, mediaEl);
      mediaEl.volume = target;
      if (typeof onComplete === 'function') onComplete();
    }
  }, stepMs);

  audio.volumeRampTimers.set(mediaEl, timer);
}

/**
 * Creates a configured HTML5 Audio element with preload and loop attributes.
 *
 * @param {string} preload - Preload mode ('auto' or 'none')
 * @param {boolean} loop - Loop flag
 * @param {boolean} muted - Initial mute state
 * @param {number} volume - Initial volume in [0, 1]
 * @returns {HTMLAudioElement} Configured audio element
 */
function createAudioElement(preload, loop, muted, volume) {
  const el = new Audio();
  el.preload = preload;
  el.playsInline = true;
  el.loop = loop;
  el.muted = Boolean(muted);
  el.volume = clampVol(volume);
  return el;
}

/**
 * Advances to the next Noel track after a brief delay if a media error occurs while in the courtyard.
 *
 * @param {object} audio - CathedralAudio instance
 */
function handleNoelMediaError(audio) {
  if (!audio.inCourtyard || audio.noelPlaylist.length <= 1) return;
  setTimeout(() => {
    if (audio.inCourtyard) audio.nextNoelTrack();
  }, ERROR_RETRY_DELAY_MS);
}

/**
 * Ensures the outdoor Noel and cathedral bell tower HTML5 Audio elements exist.
 *
 * @param {object} audio - CathedralAudio instance
 */
function ensureNoelAndBellElements(audio) {
  if (!audio.noelAudioEl) {
    audio.noelAudioEl = createAudioElement('auto', false, audio.localMuted, 0);
    audio.noelAudio = audio.noelAudioEl;
    audio.noelAudioEl.addEventListener('ended', () => {
      if (audio.inCourtyard) audio.nextNoelTrack();
    });
    audio.noelAudioEl.addEventListener('error', () => handleNoelMediaError(audio));
  }
  if (!audio.bellAudioEl) {
    audio.bellAudioEl = createAudioElement('auto', false, audio.localMuted, audio.getTargetBellVolume());
    audio.bellAudioEl.src = TOWER_BELL_FILES.default;
    audio.bellTowerAudio = audio.bellAudioEl;
    audio.bellAudioEl.addEventListener('ended', () => {
      audio.restoreMusicAfterBellTower();
    });
  }
}

/**
 * Ensures all HTML5 Audio elements (hymn, mass hymn, Noel, TTS, confessional, tower bell) exist.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function ensureMediaElements(audio) {
  if (!audio.hymnAudioEl) {
    audio.hymnAudioEl = createAudioElement('auto', true, audio.localMuted, audio.getTargetBgHymnVolume());
    audio.hymnAudio = audio.hymnAudioEl;
  }
  if (!audio.massHymnAudioEl) {
    audio.massHymnAudioEl = createAudioElement('none', false, audio.localMuted, 0);
    audio.massHymnAudio = audio.massHymnAudioEl;
  }
  if (!audio.ttsAudioEl) {
    audio.ttsAudioEl = createAudioElement('none', false, audio.localMuted, audio.getTargetTtsVolume());
    audio.ttsAudio = audio.ttsAudioEl;
  }
  if (!audio.confessAudioEl) {
    audio.confessAudioEl = createAudioElement(
      'none',
      false,
      audio.localMuted,
      audio.getTargetConfessionalVoiceVolume()
    );
    audio.confessAudio = audio.confessAudioEl;
  }
  ensureNoelAndBellElements(audio);
}

/**
 * Generates a stereo cathedral impulse response buffer for the ConvolverNode.
 *
 * @param {object} audio - CathedralAudio instance with initialized ctx
 * @param {number} [durationSec=2.6] - Impulse length in seconds
 * @param {number} [decay=2.5] - Exponential decay power
 * @returns {AudioBuffer|null} Generated stereo AudioBuffer
 */
export function buildCathedralImpulse(
  audio,
  durationSec = AUDIO_ENGINE_CFG.impulseDurationSec,
  decay = AUDIO_ENGINE_CFG.impulseDecay
) {
  if (!audio.ctx) return null;
  const rate = audio.ctx.sampleRate || DEFAULT_SAMPLE_RATE;
  const length = Math.floor(rate * durationSec);
  const impulse = audio.ctx.createBuffer(STEREO_CHANNELS, length, rate);
  const invLen = length > 0 ? 1 / length : 0;
  const attackSamples = rate * ATTACK_FRACTION;
  const invAttack = attackSamples > 0 ? 1 / attackSamples : 1;
  const fastDecay25 = decay === AUDIO_ENGINE_CFG.impulseDecay;

  for (let ch = 0; ch < STEREO_CHANNELS; ch++) {
    const data = impulse.getChannelData(ch);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      const u = 1 - i * invLen;
      const decayEnv = fastDecay25 ? u * u * Math.sqrt(u) : Math.pow(u, decay);
      const env = decayEnv * (i < attackSamples ? i * invAttack : 1);
      const white = randomFloat() * 2 - 1;
      prev = prev * WHITE_NOISE_PREV + white * WHITE_NOISE_CUR;
      data[i] = prev * env * IMPULSE_SCALE;
    }
  }
  return impulse;
}

/**
 * Connects the organ lowpass bus and sanctuary bell SFX bus to dry/reverb master gains.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} useReverb - Whether stereo convolution reverb is active
 */
function connectOrganAndSfxBuses(audio, useReverb) {
  audio.organFilter = audio.ctx.createBiquadFilter();
  audio.organFilter.type = 'lowpass';
  audio.organFilter.frequency.value = AUDIO_ENGINE_CFG.organLowpassHz;
  audio.organFilter.Q.value = ORGAN_FILTER_Q;

  const organDry = audio.ctx.createGain();
  organDry.gain.value = useReverb ? ORGAN_DRY_REVERB : ORGAN_DRY_PLAIN;
  audio.organFilter.connect(organDry);
  organDry.connect(audio.masterMusicGain);

  if (audio.reverbNode) {
    const organWet = audio.ctx.createGain();
    organWet.gain.value = ORGAN_WET_GAIN;
    audio.organFilter.connect(audio.reverbNode);
    audio.reverbNode.connect(organWet);
    organWet.connect(audio.masterMusicGain);
  }
  audio.masterMusicGain.connect(audio.ctx.destination);

  audio.sfxBus = audio.ctx.createGain();
  const sfxDry = audio.ctx.createGain();
  sfxDry.gain.value = useReverb ? SFX_DRY_REVERB : SFX_DRY_PLAIN;
  audio.sfxBus.connect(sfxDry);
  sfxDry.connect(audio.masterSfxGain);

  if (audio.reverbNode) {
    audio.sfxBus.connect(audio.reverbNode);
    const sfxReverbTap = audio.ctx.createGain();
    sfxReverbTap.gain.value = SFX_WET_GAIN;
    audio.reverbNode.connect(sfxReverbTap);
    sfxReverbTap.connect(audio.masterSfxGain);
  }
  audio.masterSfxGain.connect(audio.ctx.destination);
}

/**
 * Builds the Web Audio API mixing graph (organ filter, convolver reverb, master gains, SFX bus).
 *
 * @param {object} audio - CathedralAudio instance
 */
export function buildWebAudioGraph(audio) {
  if (!audio.ctx) return;

  const organCanPlay =
    !audio.inHolyMass && !audio.localMuted && audio.musicEnabled && audio.musicMode === 'organ_synth';
  audio.masterMusicGain = audio.ctx.createGain();
  audio.masterMusicGain.gain.value = organCanPlay ? audio.musicVolume : 0;

  audio.masterSfxGain = audio.ctx.createGain();
  audio.masterSfxGain.gain.value = !audio.localMuted && audio.sfxEnabled ? audio.sfxVolume : 0;

  const useReverb = (audio.ctx.sampleRate || DEFAULT_SAMPLE_RATE) >= REVERB_MIN_SAMPLE_RATE;
  if (useReverb) {
    audio.reverbNode = audio.ctx.createConvolver();
    audio.reverbNode.buffer = buildCathedralImpulse(audio);
  } else {
    audio.reverbNode = null;
  }

  connectOrganAndSfxBuses(audio, useReverb);
}

/**
 * Initializes the Web Audio API context at the active output device's sampleRate.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function initAudioContext(audio) {
  ensureMediaElements(audio);
  if (audio.ctx) return;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const sinkOpt = audio.resolvedSinkId || '';
  try {
    const opts = { latencyHint: 'playback' };
    if (sinkOpt && 'setSinkId' in AudioCtx.prototype) {
      opts.sinkId = sinkOpt;
    }
    audio.ctx = new AudioCtx(opts);
    audio.activeCtxSinkId = sinkOpt;
  } catch (_err) {
    try {
      audio.ctx = new AudioCtx({ latencyHint: 'playback' });
      audio.activeCtxSinkId = '';
      if (sinkOpt && typeof audio.ctx.setSinkId === 'function') {
        audio.ctx
          .setSinkId(sinkOpt)
          .then(() => {
            audio.activeCtxSinkId = sinkOpt;
          })
          .catch(() => {
            // Ignore sink rejection
          });
      }
    } catch (_err2) {
      return;
    }
  }

  buildWebAudioGraph(audio);
}
