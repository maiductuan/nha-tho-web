/**
 * @file settings-sync.js
 * @description Live volume, mute, track, and mode settings synchronization
 * for HTML5 media elements and Web Audio API gain nodes on CathedralAudio.
 */

import { cancelMediaRamp, clampVol, ensureMediaElements, rampMediaVolume } from './audio-context.js';
import {
  getHymnTargetVolume,
  getMassHymnTargetVolume,
  getNoelTargetVolume,
  getTargetBellVolume,
  getTargetConfessionalVoiceVolume,
  getTargetTtsVolume,
  playTrackByFile,
  startActiveMusic,
  startNoelMusic,
  stopAllMusic,
  stopNoelMusic,
} from './hymn-player.js';
import { resumeHolyMassAudioIfNeeded } from './mass-settings-sync.js';

const SETTINGS_RAMP_MS = 180;
const MASS_SETTINGS_RAMP_MS = 200;
const MUTE_TC_SEC = 0.03;
const UNMUTE_MUSIC_TC_SEC = 0.2;
const UNMUTE_SFX_TC_SEC = 0.08;
const COURTYARD_STOP_FADE_MS = 120;
const COURTYARD_START_FADE_MS = 320;

/**
 * Synchronizes hymn and Mass HTML5 audio elements when settings change.
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} trackChanged - Whether currentTrackFile changed
 * @param {boolean} prevLocalMuted - Previous localMuted state
 */
function syncHymnAndMassElementsOnSettings(audio, trackChanged, prevLocalMuted) {
  if (audio.hymnAudioEl) {
    audio.hymnAudioEl.muted = Boolean(audio.localMuted);
    const targetVol = getHymnTargetVolume(audio);
    const shouldSmoothRamp =
      targetVol > 0 && !audio.hymnAudioEl.paused && !trackChanged && prevLocalMuted === audio.localMuted;
    if (shouldSmoothRamp) {
      rampMediaVolume(audio, audio.hymnAudioEl, targetVol, SETTINGS_RAMP_MS);
    } else {
      cancelMediaRamp(audio, audio.hymnAudioEl);
      audio.hymnAudioEl.volume = targetVol;
    }
  }
  if (!audio.massHymnAudioEl) return;
  audio.massHymnAudioEl.muted = Boolean(audio.localMuted);
  if (audio.inCourtyard || audio.localMuted) {
    cancelMediaRamp(audio, audio.massHymnAudioEl);
    audio.massHymnAudioEl.volume = 0;
  } else if (audio.activeMassHymnKey && !audio.massHymnAudioEl.paused) {
    rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), MASS_SETTINGS_RAMP_MS);
  }
}

/**
 * Synchronizes TTS, confessional, Noel, and bell HTML5 audio elements when settings change.
 * @param {object} audio - CathedralAudio instance
 */
function syncAuxiliaryMediaElementsOnSettings(audio) {
  if (audio.ttsAudioEl) {
    audio.ttsAudioEl.muted = Boolean(audio.localMuted);
    audio.ttsAudioEl.volume = getTargetTtsVolume(audio);
  }
  if (audio.confessAudioEl) {
    audio.confessAudioEl.muted = Boolean(audio.localMuted);
    audio.confessAudioEl.volume = getTargetConfessionalVoiceVolume(audio);
  }
  if (audio.noelAudioEl) {
    audio.noelAudioEl.muted = Boolean(audio.localMuted);
    const noelVol = getNoelTargetVolume(audio);
    if (noelVol > 0 && !audio.noelAudioEl.paused) {
      rampMediaVolume(audio, audio.noelAudioEl, noelVol, SETTINGS_RAMP_MS);
    } else {
      cancelMediaRamp(audio, audio.noelAudioEl);
      audio.noelAudioEl.volume = noelVol;
    }
  }
  if (!audio.bellAudioEl) return;
  audio.bellAudioEl.muted = Boolean(audio.localMuted);
  if (audio.localMuted || !audio.sfxEnabled) {
    cancelMediaRamp(audio, audio.bellAudioEl);
    audio.bellAudioEl.volume = 0;
    if (!audio.bellAudioEl.paused) audio.bellAudioEl.pause();
    return;
  }
  if (!audio.bellAudioEl.paused && audio.isBellTowerRinging) {
    if (!audio.volumeRampTimers?.has(audio.bellAudioEl)) {
      rampMediaVolume(audio, audio.bellAudioEl, getTargetBellVolume(audio), SETTINGS_RAMP_MS);
    }
  } else {
    audio.bellAudioEl.volume = getTargetBellVolume(audio);
  }
}

/**
 * Pauses active speech and confessional voice when global mute is activated.
 * @param {object} audio - CathedralAudio instance
 */
function pauseSpeechOnGlobalMute(audio) {
  audio.speechQueue = [];
  if (!audio.inHolyMass) {
    audio.stopActiveSpeechNow();
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_err) {
      // Ignore speech cancel error
    }
  }
  if (audio.isConfessSpeaking && audio.confessAudioEl && !audio.confessAudioEl.paused) {
    audio.confessPausedByGlobalMute = true;
    try {
      audio.confessAudioEl.pause();
    } catch (_err) {
      // Ignore pause error
    }
  }
}

/**
 * Handles mute/unmute transitions for active liturgical and confessional speech.
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} prevLocalMuted - Previous localMuted state
 */
function syncSpeechOnMuteTransition(audio, prevLocalMuted) {
  if (!prevLocalMuted && audio.localMuted) {
    pauseSpeechOnGlobalMute(audio);
    return;
  }
  if (!prevLocalMuted || audio.localMuted || !audio.confessPausedByGlobalMute) return;
  audio.confessPausedByGlobalMute = false;
  const el = audio.confessAudioEl;
  const canResume =
    audio.inConfessionalBooth && audio.confessionalVoiceEnabled && audio.isConfessSpeaking && el?.paused && el?.src;
  if (canResume) {
    el.muted = false;
    el.volume = getTargetConfessionalVoiceVolume(audio);
    el.play().catch(() => {
      // Ignore resume error
    });
  }
}

/**
 * Updates WebAudio organ and SFX master gain nodes after settings change.
 * @param {object} audio - CathedralAudio instance
 */
function syncWebAudioGainsOnSettings(audio) {
  if (!audio.ctx || !audio.masterMusicGain || !audio.masterSfxGain) return;
  const now = audio.ctx.currentTime;
  const organGain = audio.musicMode === 'organ_synth' ? getHymnTargetVolume(audio) : 0;
  audio.masterMusicGain.gain.cancelScheduledValues(now);
  audio.masterMusicGain.gain.setValueAtTime(audio.masterMusicGain.gain.value, now);
  audio.masterMusicGain.gain.setTargetAtTime(organGain, now, audio.localMuted ? MUTE_TC_SEC : UNMUTE_MUSIC_TC_SEC);

  const targetSfxGain = !audio.localMuted && audio.sfxEnabled ? clampVol(audio.sfxVolume * audio.localMasterVolume) : 0;
  audio.masterSfxGain.gain.cancelScheduledValues(now);
  audio.masterSfxGain.gain.setValueAtTime(audio.masterSfxGain.gain.value, now);
  audio.masterSfxGain.gain.setTargetAtTime(targetSfxGain, now, audio.localMuted ? MUTE_TC_SEC : UNMUTE_SFX_TC_SEC);
}

/**
 * Picks the first defined value between two candidate keys on `settings`.
 * @param {object} settings - Settings object
 * @param {string} primaryKey - Primary property name
 * @param {string} fallbackKey - Fallback alias property name
 * @returns {*} Selected value or undefined
 */
function pickSetting(settings, primaryKey, fallbackKey) {
  return settings[primaryKey] !== undefined ? settings[primaryKey] : settings[fallbackKey];
}

/**
 * Applies incoming partial settings fields onto `audio` and mirrors `audio.settings`.
 * @param {object} audio - CathedralAudio instance
 * @param {object} settings - Incoming settings object
 */
function assignIncomingAudioFields(audio, settings) {
  const mutedVal = pickSetting(settings, 'localMuted', 'muted');
  if (mutedVal !== undefined) audio.localMuted = Boolean(mutedVal);
  if (settings.localMasterVolume !== undefined) audio.localMasterVolume = clampVol(settings.localMasterVolume);
  const musicEn = pickSetting(settings, 'musicEnabled', 'hymnEnabled');
  if (musicEn !== undefined) audio.musicEnabled = Boolean(musicEn);
  const sfxEn = pickSetting(settings, 'sfxEnabled', 'bellEnabled');
  if (sfxEn !== undefined) audio.sfxEnabled = Boolean(sfxEn);
  const ttsEn = pickSetting(settings, 'ttsEnabled', 'voiceEnabled');
  if (ttsEn !== undefined) audio.ttsEnabled = Boolean(ttsEn);
  const musicVol = pickSetting(settings, 'musicVolume', 'hymnVolume');
  if (musicVol !== undefined) audio.musicVolume = Number(musicVol);
  const sfxVol = pickSetting(settings, 'sfxVolume', 'bellVolume');
  if (sfxVol !== undefined) audio.sfxVolume = Number(sfxVol);
  const ttsVol = pickSetting(settings, 'ttsVolume', 'voiceVolume');
  if (ttsVol !== undefined) audio.ttsVolume = Number(ttsVol);
  if (settings.musicShuffle !== undefined) audio.musicShuffle = Boolean(settings.musicShuffle);
  if (settings.massPriestVoiceStyle) audio.priestVoiceStyle = String(settings.massPriestVoiceStyle);
  if (settings.musicMode !== undefined) audio.musicMode = settings.musicMode;

  if (audio.settings) {
    Object.assign(audio.settings, {
      muted: audio.localMuted,
      hymnEnabled: audio.musicEnabled,
      organEnabled: audio.musicEnabled,
      bellEnabled: audio.sfxEnabled,
      voiceEnabled: audio.ttsEnabled,
      hymnVolume: audio.musicVolume,
      organVolume: audio.musicVolume,
      bellVolume: audio.sfxVolume,
      voiceVolume: audio.ttsVolume,
    });
  }
}

/**
 * Checks whether indoor music playback should restart after a settings update.
 * @param {object} audio - CathedralAudio instance
 * @param {object} prev - Previous state snapshot
 * @returns {boolean} True if startActiveMusic should be called
 */
function shouldRestartIndoorMusic(audio, prev) {
  if (prev.localMuted !== audio.localMuted || prev.musicEnabled !== audio.musicEnabled) return true;
  if (prev.musicMode !== audio.musicMode) return true;
  if (audio.musicMode === 'playlist') return Boolean(audio.hymnAudioEl?.paused);
  return !audio.organTimer;
}

/**
 * Reconciles courtyard Noel or Holy Mass audio playback after settings change.
 * @param {object} audio - CathedralAudio instance
 * @param {object} prev - Previous state snapshot
 * @returns {boolean} True if handled by courtyard or Mass mode
 */
function reconcileCourtyardOrMassPlayback(audio, prev) {
  if (audio.inCourtyard) {
    stopAllMusic(audio);
    if (getNoelTargetVolume(audio) <= 0) {
      stopNoelMusic(audio, { fadeOutMs: COURTYARD_STOP_FADE_MS });
    } else if (audio.noelAudioEl?.paused) {
      startNoelMusic(audio, { fadeInMs: COURTYARD_START_FADE_MS });
    }
    return true;
  }
  if (!audio.inHolyMass) return false;
  stopAllMusic(audio);
  const needMassResume = prev.localMuted || Boolean(audio.massHymnAudioEl?.paused) || !prev.ttsEnabled;
  if (!audio.localMuted && needMassResume) resumeHolyMassAudioIfNeeded(audio);
  return true;
}

/**
 * Reconciles active music playback state after settings have been updated.
 * @param {object} audio - CathedralAudio instance
 * @param {object} prev - Previous state snapshot
 */
function reconcilePlaybackAfterSettings(audio, prev) {
  if (reconcileCourtyardOrMassPlayback(audio, prev)) return;
  if (!audio.musicEnabled || audio.localMuted) {
    stopAllMusic(audio);
    return;
  }
  if (prev.trackChanged && audio.musicMode === 'playlist') {
    playTrackByFile(audio, audio.currentTrackFile, true);
  } else if (shouldRestartIndoorMusic(audio, prev)) {
    startActiveMusic(audio);
  }
}

/**
 * Applies updated volume and enable/mute settings to WebAudio nodes and HTML5 elements.
 * @param {object} audio - CathedralAudio instance
 * @param {object} [settings={}] - Partial settings update object
 */
export function applyAudioSettings(audio, settings = {}) {
  ensureMediaElements(audio);
  const prev = {
    localMuted: audio.localMuted,
    ttsEnabled: audio.ttsEnabled,
    musicEnabled: audio.musicEnabled,
    musicMode: audio.musicMode,
    trackChanged: Boolean(settings.currentTrackFile && settings.currentTrackFile !== audio.currentTrackFile),
  };

  assignIncomingAudioFields(audio, settings);
  if (prev.trackChanged) audio.currentTrackFile = settings.currentTrackFile;

  if (!audio.localMuted && audio.ctx?.state === 'suspended') {
    audio.ctx.resume().catch(() => {
      // Ignore suspended resume error
    });
  }

  syncHymnAndMassElementsOnSettings(audio, prev.trackChanged, prev.localMuted);
  syncAuxiliaryMediaElementsOnSettings(audio);
  syncSpeechOnMuteTransition(audio, prev.localMuted);
  syncWebAudioGainsOnSettings(audio);

  if (audio.unlocked) reconcilePlaybackAfterSettings(audio, prev);
}
