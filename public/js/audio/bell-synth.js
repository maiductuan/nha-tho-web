/**
 * @file bell-synth.js
 * @description Additive bronze bell synthesis (altar bells, candle chimes, Sanctus
 * consecration bells, VIP carillon) and real recorded cathedral tower bell MP3 playback.
 */

import { AUDIO_ENGINE_CFG, BELL_PARTIALS, TOWER_BELL_FILES } from '../config/audio-config.js';
import { cancelMediaRamp, ensureMediaElements, rampMediaVolume } from './audio-context.js';
import {
  getHymnTargetVolume,
  getMassHymnTargetVolume,
  getNoelTargetVolume,
  getTargetBellVolume,
} from './hymn-player.js';

const MIN_GAIN = 0.0001;
const MIN_PEAK = 0.0002;
const MAX_PEAK = 0.95;
const CANDLE_NOTES = [659.25, 987.77, 1318.51];
const CANDLE_STEP_SEC = 0.08;
const CANDLE_BASE_GAIN = 0.11;
const CANDLE_ATTACK_SEC = 0.015;
const CANDLE_DECAY_SEC = 1.35;
const CANDLE_STOP_SEC = 1.45;
const ALTAR_FREQ_D5 = 587.33;
const ALTAR_FREQ_A5 = 880.0;
const ALTAR_AMP_1 = 0.12;
const ALTAR_AMP_2 = 0.17;
const ALTAR_DELAY_2 = 0.24;
const ALTAR_DUR_1 = 2.6;
const ALTAR_DUR_2 = 2.8;
const VIP_FREQ_C5 = 523.25;
const VIP_FREQ_E5 = 659.25;
const VIP_FREQ_G5 = 783.99;
const VIP_FREQ_C6 = 1046.5;
const SANCTUS_RINGS = 3;
const SANCTUS_RING_INTERVAL = 0.85;
const SANCTUS_FREQ_C6 = 1046.5;
const SANCTUS_FREQ_E6 = 1318.51;
const SANCTUS_FREQ_G6 = 1567.98;
const BELL_ATTACK_SEC = 0.045;
const TOWER_ATTACK_SEC = 0.085;
const STOP_PAD_SEC = 0.05;
const MIN_PARTIAL_DUR = 0.25;
const DEFAULT_BELL_DUR_SEC = 20;
const SINGLE_BELL_DUR_SEC = 4.2;
const MIN_DUCK_MS = 4000;
const DUCK_PAD_MS = 600;
const BELL_DUCK_FADE_MS = 1100;
const BELL_INITIAL_FADE_VOL = 0.02;
const MAX_OFFSET_SEC = 18;
const MS_PER_SEC = 1000;
const MIN_PLAY_MS = 2500;
const STOP_FADE_MS = 1400;
const DEFAULT_STOP_FADE_MS = 950;
const MIN_FADE_THRESHOLD_MS = 40;
const RESTORE_FADE_MS = 900;
const DEFAULT_RESTORE_MS = 20000;
const COMMENT_COOLDOWN_MS = 350;
const TICK_FREQ_START = 740;
const TICK_FREQ_END = 520;
const TICK_SWEEP_SEC = 0.09;
const TICK_PEAK_GAIN = 0.035;
const TICK_ATTACK_SEC = 0.01;
const TICK_DECAY_SEC = 0.14;
const TICK_STOP_SEC = 0.16;

/**
 * Plays a gentle 3-note ascending chime when a prayer candle is lit.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function playCandleChime(audio) {
  if (!audio.unlocked || !audio.sfxEnabled || audio.localMuted || !audio.ctx || !audio.sfxBus) {
    return;
  }
  const now = audio.ctx.currentTime;
  CANDLE_NOTES.forEach((freq, i) => {
    const t = now + i * CANDLE_STEP_SEC;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(MIN_GAIN, t);
    gain.gain.linearRampToValueAtTime(CANDLE_BASE_GAIN / (i + 1), t + CANDLE_ATTACK_SEC);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t + CANDLE_DECAY_SEC);

    osc.connect(gain);
    gain.connect(audio.sfxBus);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_err) {
        // Ignore disconnect error
      }
    };
    osc.start(t);
    osc.stop(t + CANDLE_STOP_SEC);
  });
}

/**
 * Plays the bright sanctuary altar bell chord.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function playAltarBell(audio) {
  if (!audio.unlocked || !audio.sfxEnabled || audio.localMuted || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  strikeBronzeBell(audio, ALTAR_FREQ_D5, now, ALTAR_AMP_1, ALTAR_DUR_1);
  strikeBronzeBell(audio, ALTAR_FREQ_A5, now + ALTAR_DELAY_2, ALTAR_AMP_2, ALTAR_DUR_2);
}

/**
 * Plays the majestic 4-note VIP benefactor cathedral carillon (progressively swelling from soft to full).
 *
 * @param {object} audio - CathedralAudio instance
 */
export function playVipCathedralBells(audio) {
  if (!audio.unlocked || !audio.sfxEnabled || audio.localMuted || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  strikeBronzeBell(audio, VIP_FREQ_C5, now, 0.11, 3.4);
  strikeBronzeBell(audio, VIP_FREQ_E5, now + 0.22, 0.15, 3.4);
  strikeBronzeBell(audio, VIP_FREQ_G5, now + 0.44, 0.19, 3.8);
  strikeBronzeBell(audio, VIP_FREQ_C6, now + 0.68, 0.21, 4.2);
}

/**
 * Rings the triple Sanctus / Consecration sanctuary bell bursts during Holy Mass,
 * gradually swelling from the first gentle ring to the third ring.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function playSanctusConsecrationBells(audio) {
  if (!audio.unlocked || !audio.sfxEnabled || audio.localMuted || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  for (let ring = 0; ring < SANCTUS_RINGS; ring++) {
    const base = now + ring * SANCTUS_RING_INTERVAL;
    const swellScale = 0.55 + ring * 0.225;
    strikeBronzeBell(audio, SANCTUS_FREQ_C6, base, 0.18 * swellScale, 2.2);
    strikeBronzeBell(audio, SANCTUS_FREQ_E6, base + 0.11, 0.15 * swellScale, 2.2);
    strikeBronzeBell(audio, SANCTUS_FREQ_G6, base + 0.22, 0.14 * swellScale, 2.4);
  }
}

/**
 * Synthesizes a multi-partial sanctuary bronze bell strike.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} fundamental - Fundamental frequency in Hz
 * @param {number} startTime - AudioContext start time
 * @param {number} amplitude - Strike amplitude multiplier
 * @param {number} decaySec - Base ring decay duration in seconds
 */
export function strikeBronzeBell(audio, fundamental, startTime, amplitude, decaySec) {
  if (!audio.ctx || !audio.sfxBus) return;
  const t0 = startTime >= audio.ctx.currentTime ? startTime : audio.ctx.currentTime + Math.max(0, startTime);

  BELL_PARTIALS.altar.forEach((p) => {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fundamental * p.ratio, t0);

    const dur = decaySec * p.decay;
    gain.gain.setValueAtTime(MIN_GAIN, t0);
    gain.gain.linearRampToValueAtTime(amplitude * p.amp, t0 + BELL_ATTACK_SEC);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t0 + dur);

    osc.connect(gain);
    gain.connect(audio.sfxBus);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_err) {
        // Ignore disconnect error
      }
    };
    osc.start(t0);
    osc.stop(t0 + dur + STOP_PAD_SEC);
  });
}

/**
 * Plays the recorded cathedral bell MP3 file (`/music/bells/*.mp3`) for the given bell mode,
 * starting softly and gradually swelling up so it never startles the listener.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} [mode='hourly'] - Bell mode ('midnight', 'pre_mass', 'single', or 'hourly')
 * @param {object} [options={}] - Playback options
 * @param {number} [options.durationSec=20] - Play duration in seconds
 * @param {number} [options.offsetSec=0] - Initial seek offset in seconds
 * @param {number} [options.volumeScale=1.0] - Distance/location scale multiplier
 * @param {number} [options.fadeInMs] - Optional custom fade-in duration in ms
 * @returns {boolean} True if triggered
 */
export function playCathedralBellAudioFile(
  audio,
  mode = 'hourly',
  { durationSec = DEFAULT_BELL_DUR_SEC, offsetSec = 0, volumeScale = 1.0, fadeInMs } = {}
) {
  ensureMediaElements(audio);
  if (audio.localMuted || !audio.sfxEnabled || !audio.bellAudioEl) return false;

  const scale = Number.isFinite(volumeScale) && volumeScale > 0 ? volumeScale : 1.0;
  audio.lastBellVolumeScale = scale;
  const targetVol = getTargetBellVolume(audio, scale);
  if (targetVol <= 0) return false;

  const targetSrc =
    mode === 'midnight'
      ? TOWER_BELL_FILES.midnight
      : mode === 'pre_mass'
        ? TOWER_BELL_FILES.pre_mass
        : mode === 'single'
          ? TOWER_BELL_FILES.single
          : TOWER_BELL_FILES.hourly;

  if (audio._bellStopTimer) {
    clearTimeout(audio._bellStopTimer);
    audio._bellStopTimer = null;
  }

  audio.isBellTowerRinging = true;
  duckMusicForBellTowerStrike(
    audio,
    Math.max(MIN_DUCK_MS, Math.round(durationSec * MS_PER_SEC) + DUCK_PAD_MS)
  );

  cancelMediaRamp(audio, audio.bellAudioEl);
  audio.bellAudioEl.muted = Boolean(audio.localMuted);
  audio.bellAudioEl.volume = Math.min(BELL_INITIAL_FADE_VOL, targetVol);

  const currentAttr = audio.bellAudioEl.getAttribute('data-bell-src');
  if (currentAttr !== targetSrc || !audio.bellAudioEl.src) {
    audio.bellAudioEl.setAttribute('data-bell-src', targetSrc);
    audio.bellAudioEl.src = targetSrc;
  }

  try {
    const safeOffset = Math.max(0, Math.min(MAX_OFFSET_SEC, Number(offsetSec) || 0));
    audio.bellAudioEl.currentTime = safeOffset;
  } catch (_err) {
    // Ignore currentTime seek error before metadata load
  }

  const defaultFadeMs =
    mode === 'single' ? AUDIO_ENGINE_CFG.bellSingleFadeInMs : AUDIO_ENGINE_CFG.bellFadeInMs;
  const effectiveFadeInMs =
    Number.isFinite(fadeInMs) && fadeInMs >= 0 ? fadeInMs : defaultFadeMs;
  rampMediaVolume(audio, audio.bellAudioEl, targetVol, effectiveFadeInMs);

  const playPromise = audio.bellAudioEl.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        audio.pendingBellTrack = null;
        audio.unlocked = true;
      })
      .catch(() => {
        audio.pendingBellTrack = {
          mode,
          startedAtMs: Date.now() - Math.round((Number(offsetSec) || 0) * MS_PER_SEC),
          durationSec,
          volumeScale: scale,
        };
      });
  }

  const playMs = Math.max(MIN_PLAY_MS, Math.round(durationSec * MS_PER_SEC));
  audio._bellStopTimer = setTimeout(() => {
    audio._bellStopTimer = null;
    stopCathedralBellAudioFile(audio, STOP_FADE_MS);
  }, playMs);

  return true;
}

/**
 * Stops or fades out the recorded cathedral bell MP3 file and restores background music.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} [fadeOutMs=950] - Fade-out duration in milliseconds
 */
export function stopCathedralBellAudioFile(audio, fadeOutMs = DEFAULT_STOP_FADE_MS) {
  if (audio._bellStopTimer) {
    clearTimeout(audio._bellStopTimer);
    audio._bellStopTimer = null;
  }
  if (!audio.bellAudioEl || audio.bellAudioEl.paused) {
    restoreMusicAfterBellTower(audio);
    return;
  }
  if (fadeOutMs <= MIN_FADE_THRESHOLD_MS) {
    cancelMediaRamp(audio, audio.bellAudioEl);
    audio.bellAudioEl.pause();
    audio.bellAudioEl.volume = 0;
    restoreMusicAfterBellTower(audio);
    return;
  }
  rampMediaVolume(audio, audio.bellAudioEl, 0, fadeOutMs, () => {
    if (audio.bellAudioEl && !audio.bellAudioEl.paused) {
      audio.bellAudioEl.pause();
    }
    if (audio.bellAudioEl) {
      audio.bellAudioEl.volume = 0;
    }
    restoreMusicAfterBellTower(audio);
  });
}

/**
 * Restores hymn, Mass hymn, or courtyard Noel volume after a bell tower sequence finishes.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function restoreMusicAfterBellTower(audio) {
  audio.isBellTowerRinging = false;
  if (audio._bellDuckRestoreTimer) {
    clearTimeout(audio._bellDuckRestoreTimer);
    audio._bellDuckRestoreTimer = null;
  }
  if (audio.localMuted) return;
  if (audio.inCourtyard && audio.noelAudioEl && !audio.noelAudioEl.paused) {
    rampMediaVolume(audio, audio.noelAudioEl, getNoelTargetVolume(audio), RESTORE_FADE_MS);
  } else if (
    !audio.inCourtyard &&
    !audio.inHolyMass &&
    audio.hymnAudioEl &&
    !audio.hymnAudioEl.paused
  ) {
    rampMediaVolume(audio, audio.hymnAudioEl, getHymnTargetVolume(audio), RESTORE_FADE_MS);
  } else if (audio.inHolyMass && audio.massHymnAudioEl && !audio.massHymnAudioEl.paused) {
    rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), RESTORE_FADE_MS);
  }
}

/**
 * Triggers a single cathedral tower bell strike if a full hourly peal is not already ringing.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {object} [_ev=null] - Optional strike event descriptor
 * @param {object} [options={}] - Playback options
 * @returns {boolean} True if handled
 */
export function playSingleTowerBellStrike(audio, _ev = null, options = {}) {
  if (audio.localMuted || !audio.sfxEnabled) return false;
  if (audio.isBellTowerRinging) return true;

  if (!audio.bellAudioEl || audio.bellAudioEl.paused || audio.bellAudioEl.ended) {
    playCathedralBellAudioFile(audio, 'single', {
      durationSec: SINGLE_BELL_DUR_SEC,
      offsetSec: 0,
      volumeScale: options.volumeScale || 1.0,
    });
  }
  return true;
}

/**
 * Smoothly ducks active background or courtyard Noel music as the cathedral bell tower swells in.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} [restoreAfterMs=20000] - Safety restore timeout in ms
 */
export function duckMusicForBellTowerStrike(audio, restoreAfterMs = DEFAULT_RESTORE_MS) {
  if (audio.localMuted) return;
  if (audio.noelAudioEl && !audio.noelAudioEl.paused) {
    rampMediaVolume(audio, audio.noelAudioEl, getNoelTargetVolume(audio), BELL_DUCK_FADE_MS);
  }
  if (audio.hymnAudioEl && !audio.hymnAudioEl.paused) {
    rampMediaVolume(audio, audio.hymnAudioEl, getHymnTargetVolume(audio), BELL_DUCK_FADE_MS);
  }
  if (audio.massHymnAudioEl && !audio.massHymnAudioEl.paused) {
    rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), BELL_DUCK_FADE_MS);
  }
  if (audio._bellDuckRestoreTimer) {
    clearTimeout(audio._bellDuckRestoreTimer);
  }
  audio._bellDuckRestoreTimer = setTimeout(() => {
    audio._bellDuckRestoreTimer = null;
    restoreMusicAfterBellTower(audio);
  }, Math.max(MIN_PLAY_MS, Number(restoreAfterMs) || DEFAULT_RESTORE_MS));
}

/**
 * Tolls the hourly cathedral bell tower MP3 recording.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} [_hour=12] - Hour number
 * @param {object} [options={}] - Playback options
 * @returns {boolean} True if triggered
 */
export function playHourlyCathedralBellTower(audio, _hour = 12, options = {}) {
  if (audio.localMuted) return false;
  return playCathedralBellAudioFile(audio, 'hourly', {
    durationSec: options.durationSec || DEFAULT_BELL_DUR_SEC,
    offsetSec: 0,
    volumeScale: options.volumeScale || 1.0,
  });
}

/**
 * Synthesizes a cast-bronze cathedral tower bell strike with clapper transient.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} fundamental - Fundamental frequency in Hz
 * @param {number} startTime - AudioContext start time
 * @param {number} amplitude - Strike amplitude
 * @param {number} decaySec - Ring decay duration in seconds
 * @param {object} [options={}] - Bourdon options
 */
export function strikeTowerBell(
  audio,
  fundamental,
  startTime,
  amplitude,
  decaySec,
  options = {}
) {
  if (!audio.ctx || !audio.sfxBus) return;
  const isBourdonToll = Boolean(options.isBourdonToll);
  const t0 = startTime >= audio.ctx.currentTime ? startTime : audio.ctx.currentTime + Math.max(0, startTime);

  BELL_PARTIALS.tower.forEach((p) => {
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = p.type || 'sine';
    osc.frequency.setValueAtTime(fundamental * p.ratio, t0);

    const dur = Math.max(MIN_PARTIAL_DUR, decaySec * p.decay);
    const peak = Math.max(MIN_PEAK, Math.min(MAX_PEAK, amplitude * p.amp));
    gain.gain.setValueAtTime(MIN_GAIN, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + TOWER_ATTACK_SEC);
    gain.gain.exponentialRampToValueAtTime(MIN_GAIN, t0 + dur);

    osc.connect(gain);
    gain.connect(audio.sfxBus);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_err) {
        // Ignore disconnect error
      }
    };
    osc.start(t0);
    osc.stop(t0 + dur + STOP_PAD_SEC);
  });

  if (isBourdonToll) {
    strikeBronzeBell(audio, fundamental * 2.0, t0, Math.min(0.44, amplitude * 0.55), decaySec * 0.78);
  } else {
    strikeBronzeBell(audio, fundamental * 1.5, t0, Math.min(0.38, amplitude * 0.48), decaySec * 0.75);
  }
}

/**
 * Plays a subtle wood-resonance tick when a new live prayer comment arrives.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function playSoftCommentTick(audio) {
  if (!audio.unlocked || !audio.sfxEnabled || audio.localMuted || !audio.ctx || !audio.sfxBus) {
    return;
  }
  const nowMs = performance.now();
  if (nowMs - audio.lastCommentSfxAt < COMMENT_COOLDOWN_MS) return;
  audio.lastCommentSfxAt = nowMs;

  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(TICK_FREQ_START, now);
  osc.frequency.exponentialRampToValueAtTime(TICK_FREQ_END, now + TICK_SWEEP_SEC);

  gain.gain.setValueAtTime(MIN_GAIN, now);
  gain.gain.linearRampToValueAtTime(TICK_PEAK_GAIN, now + TICK_ATTACK_SEC);
  gain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + TICK_DECAY_SEC);

  osc.connect(gain);
  gain.connect(audio.sfxBus);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch (_err) {
      // Ignore disconnect error
    }
  };
  osc.start(now);
  osc.stop(now + TICK_STOP_SEC);
}
