/**
 * @file hymn-player.js
 * @description MP3 playlist management, courtyard Noel music crossfading, and
 * target volume calculation for CathedralAudio.
 */

import { AUDIO_ENGINE_CFG, GENTLE_INSTRUMENTAL_TRACKS, getTrackFile, NOEL_PLAYLIST } from '../config/audio-config.js';
import { randomInt } from '../core/math-utils.js';
import { cancelMediaRamp, clampVol, ensureMediaElements, rampMediaVolume } from './audio-context.js';
import {
  applyAudioSettings,
  playMassLiturgicalHymn,
  resumeHolyMassAudioIfNeeded,
  stopMassLiturgicalHymn,
  syncHolyMassAudio,
} from './mass-settings-sync.js';

export {
  applyAudioSettings,
  playMassLiturgicalHymn,
  resumeHolyMassAudioIfNeeded,
  stopMassLiturgicalHymn,
  syncHolyMassAudio,
};

const BOOTH_BG_HYMN_SCALE = 0.24;
const SPEECH_DUCK_SCALE = 0.42;
const BELL_DUCK_BG_SCALE = 0.03;
const BOOTH_MASS_HYMN_SCALE = 0.14;
const BELL_DUCK_MASS_SCALE = 0.04;
const BOOTH_TTS_SCALE = 0.1;
const MIN_CONFESS_VOL = 0.78;
const DEFAULT_NOEL_FADE_IN_MS = 520;
const NEXT_NOEL_FADE_IN_MS = 420;
const STOP_NOEL_FADE_OUT_MS = 420;
const COURTYARD_ENTER_FADE_MS = 560;
const COURTYARD_LEAVE_FADE_MS = 440;
const ORGAN_MUTE_TC_SEC = 0.16;
const ORGAN_UNMUTE_TC_SEC = 0.18;
const MIN_FADE_THRESHOLD_MS = 40;
const FAST_RAMP_MS = 220;
const DEFAULT_HYMN_FILE = '01-ave-maria-hoa-tau.mp3';
const DEFAULT_HYMN_TITLE = 'Ave Maria Hòa Tấu Thánh Đường (Nhạc nền nhẹ nhàng)';

/**
 * Computes the target volume for interior MP3 hymn playback.
 * @param {object} audio - CathedralAudio instance
 * @returns {number} Clamped volume in [0, 1]
 */
export function getHymnTargetVolume(audio) {
  if (audio.inCourtyard || audio.inHolyMass || audio.localMuted || !audio.musicEnabled) return 0;
  const c = AUDIO_ENGINE_CFG;
  const boothScale = audio.inConfessionalBooth ? BOOTH_BG_HYMN_SCALE : 1.0;
  const duckScale = audio.isDuckedForSpeech ? SPEECH_DUCK_SCALE : 1.0;
  const bellDuck = audio.isBellTowerRinging ? BELL_DUCK_BG_SCALE : 1.0;
  const gentleBase = Math.min(c.bgHymnMaxVol, audio.musicVolume * c.bgHymnFactor);
  return clampVol(gentleBase * boothScale * duckScale * bellDuck * audio.localMasterVolume);
}

/**
 * Computes the target volume for Holy Mass liturgical hymn accompaniment.
 * @param {object} audio - CathedralAudio instance
 * @returns {number} Clamped volume in [0, 1]
 */
export function getMassHymnTargetVolume(audio) {
  if (audio.inCourtyard || audio.localMuted || audio.musicVolume <= 0) return 0;
  const c = AUDIO_ENGINE_CFG;
  const boothScale = audio.inConfessionalBooth ? BOOTH_MASS_HYMN_SCALE : 1.0;
  const bellDuck = audio.isBellTowerRinging ? BELL_DUCK_MASS_SCALE : 1.0;
  const base = Math.min(c.massHymnMaxVol, Math.max(c.massHymnMinVol, audio.musicVolume * c.massHymnFactor));
  return clampVol(base * boothScale * bellDuck * audio.localMasterVolume);
}

/**
 * Computes the target volume for public liturgical & prayer TTS playback.
 * @param {object} audio - CathedralAudio instance
 * @returns {number} Clamped volume in [0, 1]
 */
export function getTargetTtsVolume(audio) {
  if (audio.inCourtyard || audio.localMuted || !audio.ttsEnabled) return 0;
  const boothScale = audio.inConfessionalBooth ? BOOTH_TTS_SCALE : 1.0;
  return clampVol(audio.ttsVolume * boothScale * audio.localMasterVolume);
}

/**
 * Computes the target volume for exterior courtyard Noel music.
 * @param {object} audio - CathedralAudio instance
 * @returns {number} Clamped volume in [0, 1]
 */
export function getNoelTargetVolume(audio) {
  if (!audio.inCourtyard || audio.localMuted || !audio.musicEnabled) return 0;
  const c = AUDIO_ENGINE_CFG;
  const bellDuck = audio.isBellTowerRinging ? BELL_DUCK_BG_SCALE : 1.0;
  const gentleNoel = Math.min(c.noelMaxVol, Math.max(c.noelMinVol, audio.musicVolume * c.noelBaseFactor));
  return clampVol(gentleNoel * bellDuck * audio.localMasterVolume);
}

/**
 * Computes the target volume for private confessional booth speech.
 * @param {object} audio - CathedralAudio instance
 * @returns {number} Clamped volume in [0, 1]
 */
export function getTargetConfessionalVoiceVolume(audio) {
  if (audio.localMuted || !audio.confessionalVoiceEnabled) return 0;
  const rawTts = Number.isFinite(audio.ttsVolume) && audio.ttsVolume > 0 ? audio.ttsVolume : AUDIO_ENGINE_CFG.defaultTtsVol;
  return clampVol(Math.max(MIN_CONFESS_VOL, rawTts) * audio.localMasterVolume);
}

/**
 * Computes the target volume for recorded cathedral bell tower audio.
 * @param {object} audio - CathedralAudio instance
 * @param {number} [volumeScale] - Optional distance/location scale multiplier
 * @returns {number} Clamped volume in [0, 1]
 */
export function getTargetBellVolume(audio, volumeScale) {
  if (audio.localMuted || !audio.sfxEnabled) return 0;
  const c = AUDIO_ENGINE_CFG;
  const rawSfx = Number.isFinite(audio.sfxVolume) ? audio.sfxVolume : c.defaultSfxVol;
  const scale =
    Number.isFinite(volumeScale) && volumeScale > 0
      ? volumeScale
      : Number.isFinite(audio.lastBellVolumeScale) && audio.lastBellVolumeScale > 0
        ? audio.lastBellVolumeScale
        : 1.0;
  const baseVol = Math.min(c.bellMaxVol, rawSfx * c.bellBaseFactor);
  return clampVol(baseVol * scale * audio.localMasterVolume);
}

/**
 * Resolves the active courtyard Noel playlist array.
 * @param {object} audio - CathedralAudio instance
 * @returns {Array<object>} Active Noel playlist
 */
function resolveNoelPlaylist(audio) {
  return Array.isArray(audio.noelPlaylist) && audio.noelPlaylist.length > 0 ? audio.noelPlaylist : NOEL_PLAYLIST;
}

/**
 * Returns the currently selected courtyard Noel track object.
 * @param {object} audio - CathedralAudio instance
 * @returns {object|null} Noel track descriptor
 */
export function getCurrentNoelTrack(audio) {
  const list = resolveNoelPlaylist(audio);
  if (list.length === 0) return null;
  const idx = ((audio.noelTrackIndex % list.length) + list.length) % list.length;
  return list[idx] || list[0];
}

/**
 * Starts playback on the Noel audio element with automatic reload fallback.
 * @param {object} audio - CathedralAudio instance
 * @param {number} fadeInMs - Fade-in duration in ms
 * @param {boolean} trackChanged - Whether track source changed
 */
function startNoelElementPlayback(audio, fadeInMs, trackChanged) {
  const targetVol = getNoelTargetVolume(audio);
  audio.isPlayingNoel = true;
  const useFullFade = fadeInMs > MIN_FADE_THRESHOLD_MS && (audio.noelAudioEl.paused || trackChanged);
  if (useFullFade) {
    cancelMediaRamp(audio, audio.noelAudioEl);
    audio.noelAudioEl.volume = 0;
  }
  audio.noelAudioEl
    .play()
    .then(() => {
      audio.unlocked = true;
    })
    .catch(() => {
      try {
        audio.noelAudioEl.load();
        audio.noelAudioEl.play().catch(() => {
          // Autoplay blocked until next user gesture
        });
      } catch (_err) {
        // Ignore reload error
      }
    });
  rampMediaVolume(audio, audio.noelAudioEl, targetVol, useFullFade ? fadeInMs : FAST_RAMP_MS);
}

/**
 * Plays a specific courtyard Noel track by index with smooth fade-in.
 * @param {object} audio - CathedralAudio instance
 * @param {number} [index=0] - Noel track index
 * @param {object} [options={}] - Playback options
 */
export function playNoelTrackByIndex(audio, index = 0, { fadeInMs = DEFAULT_NOEL_FADE_IN_MS, restart = false } = {}) {
  ensureMediaElements(audio);
  const list = resolveNoelPlaylist(audio);
  if (!audio.noelAudioEl || list.length === 0) return;

  const normIdx = ((Math.floor(Number(index) || 0) % list.length) + list.length) % list.length;
  audio.noelTrackIndex = normIdx;
  audio.currentNoelIndex = normIdx;
  const track = list[normIdx];
  if (typeof audio.onNoelTrackChanged === 'function') audio.onNoelTrackChanged(track);

  const trackFile = getTrackFile(track);
  const currentAttr = audio.noelAudioEl.getAttribute('data-noel-track');
  const trackChanged = currentAttr !== trackFile || !audio.noelAudioEl.src;

  if (trackChanged || restart) {
    audio.noelAudioEl.setAttribute('data-noel-track', trackFile);
    audio.noelAudioEl.src = track.url || `/music/noel/${encodeURIComponent(trackFile)}`;
    audio.noelAudioEl.currentTime = 0;
  }

  audio.noelAudioEl.muted = Boolean(audio.localMuted);
  if (getNoelTargetVolume(audio) > 0) startNoelElementPlayback(audio, fadeInMs, trackChanged);
}

/**
 * Advances to the next Noel track in the courtyard playlist.
 * @param {object} audio - CathedralAudio instance
 */
export function nextNoelTrack(audio) {
  const list = resolveNoelPlaylist(audio);
  if (list.length === 0) return;
  audio.noelTrackIndex = (audio.noelTrackIndex + 1) % list.length;
  audio.currentNoelIndex = audio.noelTrackIndex;
  playNoelTrackByIndex(audio, audio.noelTrackIndex, { fadeInMs: NEXT_NOEL_FADE_IN_MS, restart: true });
}

/**
 * Starts or resumes exterior courtyard Noel music.
 * @param {object} audio - CathedralAudio instance
 * @param {object} [options={}] - Playback options
 */
export function startNoelMusic(audio, { fadeInMs = DEFAULT_NOEL_FADE_IN_MS } = {}) {
  ensureMediaElements(audio);
  if (!audio.inCourtyard || !audio.musicEnabled || audio.localMuted) return;
  playNoelTrackByIndex(audio, audio.noelTrackIndex, { fadeInMs, restart: false });
}

/**
 * Fades out or immediately stops courtyard Noel music.
 * @param {object} audio - CathedralAudio instance
 * @param {object|boolean} [optsOrImmediate={}] - Options `{ fadeOutMs }` or boolean `immediate`
 */
export function stopNoelMusic(audio, optsOrImmediate = {}) {
  audio.isPlayingNoel = false;
  if (!audio.noelAudioEl) return;

  const fadeOutMs =
    typeof optsOrImmediate === 'boolean'
      ? optsOrImmediate
        ? 0
        : STOP_NOEL_FADE_OUT_MS
      : optsOrImmediate?.fadeOutMs ?? STOP_NOEL_FADE_OUT_MS;

  if (fadeOutMs <= MIN_FADE_THRESHOLD_MS || audio.noelAudioEl.paused) {
    cancelMediaRamp(audio, audio.noelAudioEl);
    audio.noelAudioEl.volume = 0;
    if (!audio.noelAudioEl.paused) audio.noelAudioEl.pause();
    return;
  }
  rampMediaVolume(audio, audio.noelAudioEl, 0, fadeOutMs, () => {
    if (!audio.inCourtyard && audio.noelAudioEl && !audio.noelAudioEl.paused) {
      audio.noelAudioEl.pause();
    }
  });
}

/**
 * Mutes indoor music and TTS sources when stepping outside into the courtyard.
 * @param {object} audio - CathedralAudio instance
 */
function transitionToCourtyardAudio(audio) {
  audio.stopOrganLoop();
  if (audio.ctx && audio.masterMusicGain) {
    const now = audio.ctx.currentTime;
    audio.masterMusicGain.gain.cancelScheduledValues(now);
    audio.masterMusicGain.gain.setValueAtTime(audio.masterMusicGain.gain.value, now);
    audio.masterMusicGain.gain.setTargetAtTime(0, now, ORGAN_MUTE_TC_SEC);
  }
  if (audio.hymnAudioEl) {
    rampMediaVolume(audio, audio.hymnAudioEl, 0, NEXT_NOEL_FADE_IN_MS, () => {
      if (audio.inCourtyard && audio.hymnAudioEl && !audio.hymnAudioEl.paused) audio.hymnAudioEl.pause();
    });
  }
  if (audio.massHymnAudioEl) rampMediaVolume(audio, audio.massHymnAudioEl, 0, NEXT_NOEL_FADE_IN_MS);
  if (audio.ttsAudioEl) audio.ttsAudioEl.volume = 0;
  if (!audio.inConfessionalBooth && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_err) {
      // Ignore speech cancel error
    }
  }
  if (audio.musicEnabled && !audio.localMuted) startNoelMusic(audio, { fadeInMs: COURTYARD_ENTER_FADE_MS });
}

/**
 * Crossfades between interior cathedral music/Mass audio and exterior courtyard Noel music.
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} isOutside - True when camera/player is outside in the courtyard
 */
export function setInCourtyard(audio, isOutside) {
  const next = Boolean(isOutside);
  if (audio.inCourtyard === next) return;
  audio.inCourtyard = next;
  ensureMediaElements(audio);

  if (next) {
    transitionToCourtyardAudio(audio);
    return;
  }

  stopNoelMusic(audio, { fadeOutMs: COURTYARD_LEAVE_FADE_MS });
  if (audio.ttsAudioEl) {
    audio.ttsAudioEl.muted = Boolean(audio.localMuted);
    audio.ttsAudioEl.volume = getTargetTtsVolume(audio);
  }
  if (audio.inHolyMass) {
    if (audio.unlocked && !audio.localMuted) resumeHolyMassAudioIfNeeded(audio);
  } else if (audio.unlocked && audio.musicEnabled && !audio.localMuted) {
    startActiveMusic(audio);
  }
}

/**
 * Checks whether indoor ambient music is currently allowed to play.
 * @param {object} audio - CathedralAudio instance
 * @returns {boolean} True when indoor music can play
 */
function canPlayIndoorMusic(audio) {
  return Boolean(
    audio.unlocked && audio.musicEnabled && !audio.localMuted && !audio.inHolyMass && !audio.inCourtyard
  );
}

/**
 * Sets the available MP3 hymn playlist and selects a preferred initial track.
 * @param {object} audio - CathedralAudio instance
 * @param {Array<object>} [tracks=[]] - Array of playlist track objects
 */
export function setPlaylist(audio, tracks = []) {
  audio.playlist = Array.isArray(tracks) ? tracks : [];
  if (audio.playlist.length > 0 && !audio.currentTrackFile) {
    audio.currentTrackIndex = 0;
    audio.currentTrackFile = getTrackFile(audio.playlist[0]);
    audio.selectedTrackFile = audio.currentTrackFile;
  } else if (audio.currentTrackFile) {
    const idx = audio.playlist.findIndex((t) => getTrackFile(t) === audio.currentTrackFile);
    if (idx !== -1) audio.currentTrackIndex = idx;
  }
  if (canPlayIndoorMusic(audio) && audio.musicMode === 'playlist' && audio.hymnAudioEl?.paused) {
    startActiveMusic(audio);
  }
}

/**
 * Starts the active interior music source (MP3 playlist or pipe organ synth).
 * @param {object} audio - CathedralAudio instance
 */
export function startActiveMusic(audio) {
  ensureMediaElements(audio);
  if (!canPlayIndoorMusic(audio)) return;
  if (audio.ctx?.state === 'suspended') {
    audio.ctx.resume().catch(() => {
      // Ignore suspended resume error
    });
  }
  if (audio.musicMode === 'playlist' && audio.playlist.length > 0) {
    audio.stopOrganLoop();
    if (!audio.currentTrackFile) {
      audio.currentTrackIndex = 0;
      audio.currentTrackFile = getTrackFile(audio.playlist[0]);
    }
    cancelMediaRamp(audio, audio.hymnAudioEl);
    audio.hymnAudioEl.muted = false;
    audio.hymnAudioEl.volume = getHymnTargetVolume(audio);
    playTrackByFile(audio, audio.currentTrackFile, false);
    return;
  }

  if (audio.hymnAudioEl && !audio.hymnAudioEl.paused) audio.hymnAudioEl.pause();
  if (audio.ctx && audio.masterMusicGain) {
    const now = audio.ctx.currentTime;
    audio.masterMusicGain.gain.cancelScheduledValues(now);
    audio.masterMusicGain.gain.setValueAtTime(audio.masterMusicGain.gain.value, now);
    audio.masterMusicGain.gain.setTargetAtTime(getHymnTargetVolume(audio), now, ORGAN_UNMUTE_TC_SEC);
  }
  audio.startOrganLoop();
}

/**
 * Stops indoor background hymn and pipe organ loop.
 * @param {object} audio - CathedralAudio instance
 */
export function stopAllMusic(audio) {
  audio.stopOrganLoop();
  audio.isPlayingHymn = false;
  if (audio.hymnAudioEl) {
    cancelMediaRamp(audio, audio.hymnAudioEl);
    if (!audio.hymnAudioEl.paused) audio.hymnAudioEl.pause();
  }
}

/**
 * Checks whether a track filename is one of the gentle instrumental ambient tracks.
 * @param {string} [filename=''] - Track filename
 * @returns {boolean} True if gentle instrumental track
 */
export function isGentleInstrumentalTrack(filename = '') {
  return GENTLE_INSTRUMENTAL_TRACKS.includes(String(filename || '').trim().toLowerCase());
}

/**
 * Resolves a gentle instrumental track object from the active playlist.
 * @param {object} audio - CathedralAudio instance
 * @param {string} filename - Requested track filename
 * @returns {object} Resolved track object
 */
function resolvePlaylistHymnTrack(audio, filename) {
  const safeFilename = isGentleInstrumentalTrack(filename) ? filename : DEFAULT_HYMN_FILE;
  if (audio.playlist.length > 0) {
    let idx = audio.playlist.findIndex((t) => getTrackFile(t) === safeFilename);
    if (idx === -1) idx = audio.playlist.findIndex((t) => isGentleInstrumentalTrack(getTrackFile(t)));
    if (idx !== -1) {
      audio.currentTrackIndex = idx;
      return audio.playlist[idx];
    }
  }
  return { filename: DEFAULT_HYMN_FILE, title: DEFAULT_HYMN_TITLE };
}

/**
 * Starts playback on the indoor hymn element with automatic reload fallback.
 * @param {object} audio - CathedralAudio instance
 */
function triggerHymnElementPlay(audio) {
  audio.isPlayingHymn = true;
  audio.hymnAudioEl.play().catch(() => {
    try {
      audio.hymnAudioEl.load();
      audio.hymnAudioEl.play().catch(() => {
        // Wait for user interaction
      });
    } catch (_err) {
      // Ignore reload error
    }
  });
}

/**
 * Plays a specific MP3 hymn track by filename from `/music/`.
 * @param {object} audio - CathedralAudio instance
 * @param {string} filename - Track filename
 * @param {boolean} [forceRestart=true] - Whether to restart from 0:00 if already loaded
 */
export function playTrackByFile(audio, filename, forceRestart = true) {
  ensureMediaElements(audio);
  const track = resolvePlaylistHymnTrack(audio, filename);
  const resolvedFile = getTrackFile(track) || DEFAULT_HYMN_FILE;
  audio.currentTrackFile = resolvedFile;
  audio.selectedTrackFile = resolvedFile;

  if (typeof audio.onTrackChanged === 'function') audio.onTrackChanged(track);
  if (typeof audio.onTrackChange === 'function') audio.onTrackChange(track);
  if (!audio.hymnAudioEl) return;

  const currentAttr = audio.hymnAudioEl.getAttribute('data-track');
  if (currentAttr !== resolvedFile || forceRestart || !audio.hymnAudioEl.src) {
    audio.hymnAudioEl.setAttribute('data-track', resolvedFile);
    audio.hymnAudioEl.src = `/music/${encodeURIComponent(resolvedFile)}`;
    audio.hymnAudioEl.currentTime = 0;
  }

  cancelMediaRamp(audio, audio.hymnAudioEl);
  audio.hymnAudioEl.muted = Boolean(audio.localMuted);
  audio.hymnAudioEl.volume = getHymnTargetVolume(audio);

  if (canPlayIndoorMusic(audio) && audio.musicMode === 'playlist') triggerHymnElementPlay(audio);
}

/**
 * Advances to the next hymn track in the playlist.
 * @param {object} audio - CathedralAudio instance
 */
export function nextTrack(audio) {
  if (!audio.playlist.length) return;
  if (audio.musicShuffle && audio.playlist.length > 1) {
    let nextIdx = audio.currentTrackIndex;
    while (nextIdx === audio.currentTrackIndex) nextIdx = randomInt(0, audio.playlist.length);
    audio.currentTrackIndex = nextIdx;
  } else {
    audio.currentTrackIndex = (audio.currentTrackIndex + 1) % audio.playlist.length;
  }
  playTrackByFile(audio, getTrackFile(audio.playlist[audio.currentTrackIndex]), true);
}
