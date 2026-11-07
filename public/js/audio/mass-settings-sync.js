/**
 * @file mass-settings-sync.js
 * @description Holy Mass liturgical hymn synchronization and late-join offset seek
 * for CathedralAudio.
 */

import { getTrackFile } from '../config/audio-config.js';
import { cancelMediaRamp, ensureMediaElements, rampMediaVolume } from './audio-context.js';
import {
  getHymnTargetVolume,
  getMassHymnTargetVolume,
  getTargetTtsVolume,
  startActiveMusic,
  stopAllMusic,
} from './hymn-player.js';
import { applyAudioSettings } from './settings-sync.js';

export { applyAudioSettings };

const ORGAN_MUTE_TC_SEC = 0.16;
const ORGAN_RESTORE_TC_SEC = 0.3;
const FAST_RAMP_MS = 220;
const DEFAULT_SING_DUR_SEC = 46;
const MIN_REMAINING_SING_SEC = 3.5;
const MIN_CLAMPED_SING_SEC = 5;
const OFFSET_THRESHOLD_SEC = 1.5;
const MS_PER_SEC = 1000;
const EST_TURN_DURATION_MS = 4800;
const SHORT_POST_HYMN_DELAY_MS = 120;
const ELAPSED_THRESHOLD_MS = 1200;
const DEFAULT_FADE_OUT_SEC = 2.2;
const MIN_FADE_OUT_SEC = 1.2;
const STOP_MASS_DEFAULT_SEC = 1.8;
const STOP_MASS_END_SEC = 1.4;
const STOP_MASS_NONE_SEC = 1.6;
const MIN_STOP_FADE_MS = 180;
const MIN_VALID_DUR_SEC = 6;
const SEEK_MARGIN_SEC = 5;
const MASS_PLAY_FADE_MS = 550;
const MASS_RESUME_FADE_MS = 350;
const MASS_END_BG_FADE_MS = 400;

/**
 * Resumes active Holy Mass liturgical dialogue bundle after unmuting or returning indoors.
 * @param {object} audio - CathedralAudio instance
 * @param {object} bundle - Pending or active dialogue bundle
 * @param {boolean} useFixedDelay - Whether to use short post-hymn delay
 */
function resumeLiturgicalBundlePlayback(audio, bundle, useFixedDelay) {
  const elapsedMs = Math.max(0, Date.now() - (bundle.enqueuedAt || Date.now()));
  const estTurnIdx = Math.min(
    bundle.turns.length - 1,
    Math.max(bundle.nextTurnIndex || 0, Math.floor(elapsedMs / EST_TURN_DURATION_MS))
  );
  const token = ++audio.liturgicalSessionToken;
  const postHymnDelayMs =
    useFixedDelay || elapsedMs > ELAPSED_THRESHOLD_MS
      ? SHORT_POST_HYMN_DELAY_MS
      : bundle.options.postHymnDelayMs;
  audio.runLiturgicalDialogueSequence(token, bundle.turns, {
    ...bundle.options,
    postHymnDelayMs,
    startIndex: estTurnIdx,
    bundleRef: bundle,
  });
}

/**
 * Resumes the active Holy Mass choir hymn when unmuted or unlocked.
 * @param {object} audio - CathedralAudio instance
 */
function resumeMassHymnOnUnlock(audio) {
  if (audio.localMuted || audio.musicVolume <= 0) return;
  if (audio.activeMassHymnKey && audio.massHymnAudioEl && !audio.massHymnAudioEl.paused) {
    audio.massHymnAudioEl.muted = false;
    rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), FAST_RAMP_MS);
    return;
  }
  const baseSpec = audio.activeMassHymnBaseSpec;
  const baseFile = getTrackFile(baseSpec);
  if (baseSpec && baseFile) {
    const baseSeek = Number(baseSpec.seekSec) || 0;
    const baseSingDur = Number(baseSpec.singDurationSec) || DEFAULT_SING_DUR_SEC;
    const offsetSec =
      audio.massStepStartedAtLocal > 0
        ? Math.max(0, (Date.now() - audio.massStepStartedAtLocal) / MS_PER_SEC)
        : 0;
    const activeOffset = offsetSec > OFFSET_THRESHOLD_SEC ? offsetSec : 0;
    const remainingSingSec = baseSingDur - activeOffset;
    if (remainingSingSec > MIN_REMAINING_SING_SEC) {
      const liveHymnSpec = {
        ...baseSpec,
        seekSec: baseSeek + activeOffset,
        remainingSingSec: Math.max(MIN_CLAMPED_SING_SEC, remainingSingSec),
        stepKey: `${baseSpec.stepIndex}_${baseSpec.slot}_${baseFile}`,
      };
      audio.pendingMassHymn = liveHymnSpec;
      playMassLiturgicalHymn(audio, liveHymnSpec);
    }
    return;
  }
  if (audio.pendingMassHymn) playMassLiturgicalHymn(audio, audio.pendingMassHymn);
}

/**
 * Resumes Holy Mass choir hymn and liturgical dialogue after user interaction unlock or returning indoors.
 * @param {object} audio - CathedralAudio instance
 */
export function resumeHolyMassAudioIfNeeded(audio) {
  if (!audio.unlocked || !audio.inHolyMass) return;
  resumeMassHymnOnUnlock(audio);

  if (audio.ttsAudioEl) {
    audio.ttsAudioEl.muted = Boolean(audio.localMuted);
    audio.ttsAudioEl.volume = getTargetTtsVolume(audio);
  }
  if (audio.pendingLiturgicalBundle) {
    const pending = audio.pendingLiturgicalBundle;
    audio.pendingLiturgicalBundle = null;
    if (audio.ttsEnabled && !audio.isLiturgicalLoopRunning && !pending.completed) {
      resumeLiturgicalBundlePlayback(audio, pending, false);
    }
    return;
  }
  const curBundle = audio.currentLiturgicalBundle;
  const canResumeCur = audio.ttsEnabled && !audio.localMuted && curBundle && !curBundle.completed;
  if (canResumeCur && !audio.isLiturgicalLoopRunning) {
    resumeLiturgicalBundlePlayback(audio, curBundle, true);
  }
}

/**
 * Seeks and plays the Mass hymn element from a target seek position.
 * @param {object} audio - CathedralAudio instance
 * @param {string} stepKey - Step key identifier
 * @param {number} seekSec - Target seek position in seconds
 * @param {Function} schedulePhraseEndFade - Callback to schedule phrase fade-out
 */
function seekAndStartMassHymnElement(audio, stepKey, seekSec, schedulePhraseEndFade) {
  if (audio.activeMassHymnKey !== stepKey || !audio.inHolyMass) return;
  try {
    const dur = audio.massHymnAudioEl.duration;
    if (Number.isFinite(dur) && dur > MIN_VALID_DUR_SEC) {
      audio.massHymnAudioEl.currentTime = seekSec < dur - SEEK_MARGIN_SEC ? seekSec : 0;
    } else {
      audio.massHymnAudioEl.currentTime = seekSec > 0 ? seekSec : 0;
    }
  } catch (_err) {
    // Ignore seek error before metadata ready
  }
  if (!audio.unlocked) return;
  audio.massHymnAudioEl.muted = Boolean(audio.localMuted);
  audio.massHymnAudioEl.play().catch(() => {
    // Ignore play error before user gesture
  });
  rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), MASS_PLAY_FADE_MS);
  schedulePhraseEndFade();
}

/**
 * Configures source, seek position, and phrase fade timer for a new Mass hymn track.
 * @param {object} audio - CathedralAudio instance
 * @param {object} spec - Normalized hymn spec
 * @param {string} hymnFile - Track filename
 * @param {string} stepKey - Active step key
 */
function prepareNewMassHymnPlayback(audio, spec, hymnFile, stepKey) {
  const fadeOutSec = Math.max(MIN_FADE_OUT_SEC, Number(spec.fadeOutSec) || DEFAULT_FADE_OUT_SEC);
  const rawRem = Number(spec.remainingSingSec) || Number(spec.singDurationSec) || DEFAULT_SING_DUR_SEC;
  const remainingSingSec = Math.max(MIN_CLAMPED_SING_SEC, rawRem);
  const schedulePhraseEndFade = () => {
    if (audio.massHymnPhraseEndTimer) clearTimeout(audio.massHymnPhraseEndTimer);
    audio.massHymnPhraseEndTimer = setTimeout(() => {
      if (audio.activeMassHymnKey === stepKey) stopMassLiturgicalHymn(audio, fadeOutSec);
    }, Math.round(remainingSingSec * MS_PER_SEC));
  };

  const currentAttr = audio.massHymnAudioEl.getAttribute('data-mass-track');
  const seekSec = Math.max(0, Number(spec.seekSec) || 0);
  cancelMediaRamp(audio, audio.massHymnAudioEl);
  audio.massHymnAudioEl.volume = 0;

  if (currentAttr !== hymnFile) {
    audio.massHymnAudioEl.setAttribute('data-mass-track', hymnFile);
    audio.massHymnAudioEl.src = `/music/${encodeURIComponent(hymnFile)}`;
  }

  const startFn = () => seekAndStartMassHymnElement(audio, stepKey, seekSec, schedulePhraseEndFade);
  if (audio.massHymnAudioEl.readyState >= 1 && currentAttr === hymnFile) {
    startFn();
  } else {
    audio.massHymnAudioEl.addEventListener('loadedmetadata', startFn, { once: true });
    audio.massHymnAudioEl.load();
  }
}

/**
 * Plays a specific liturgical hymn specification for the active Holy Mass step.
 * @param {object} audio - CathedralAudio instance
 * @param {object|string} [hymnSpec={}] - Hymn spec object `{ filename, slot, seekSec, ... }` or filename
 * @param {string} [title=''] - Optional title when called with string filename
 */
export function playMassLiturgicalHymn(audio, hymnSpec = {}, title = '') {
  const spec = typeof hymnSpec === 'string' ? { filename: hymnSpec, title, slot: 'mass' } : hymnSpec || {};
  const hymnFile = getTrackFile(spec);
  ensureMediaElements(audio);
  if (!hymnFile || !audio.massHymnAudioEl) return;

  if (audio.massHymnPauseTimer) clearTimeout(audio.massHymnPauseTimer);
  if (audio.massHymnPhraseEndTimer) clearTimeout(audio.massHymnPhraseEndTimer);
  audio.massHymnPauseTimer = null;
  audio.massHymnPhraseEndTimer = null;

  const stepKey = spec.stepKey || `${spec.slot || 'mass'}_${hymnFile}`;
  const sameStepPlaying = audio.activeMassHymnKey === stepKey && !audio.massHymnAudioEl.paused;
  audio.activeMassHymnKey = stepKey;
  audio.isPlayingMassHymn = true;
  audio.massHymnAudioEl.muted = Boolean(audio.localMuted);

  if (sameStepPlaying) {
    if (audio.unlocked) {
      rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), MASS_RESUME_FADE_MS);
    }
    return;
  }
  prepareNewMassHymnPlayback(audio, spec, hymnFile, stepKey);
}

/**
 * Stops or fades out the Holy Mass liturgical hymn accompaniment.
 * @param {object} audio - CathedralAudio instance
 * @param {number|boolean} [fadeSecOrImmediate=1.8] - Fade-out seconds or boolean immediate
 */
export function stopMassLiturgicalHymn(audio, fadeSecOrImmediate = STOP_MASS_DEFAULT_SEC) {
  audio.activeMassHymnKey = '';
  audio.isPlayingMassHymn = false;
  if (audio.massHymnPhraseEndTimer) clearTimeout(audio.massHymnPhraseEndTimer);
  if (audio.massHymnPauseTimer) clearTimeout(audio.massHymnPauseTimer);
  audio.massHymnPhraseEndTimer = null;
  audio.massHymnPauseTimer = null;
  if (!audio.massHymnAudioEl) return;

  if (fadeSecOrImmediate === true) {
    cancelMediaRamp(audio, audio.massHymnAudioEl);
    audio.massHymnAudioEl.pause();
    audio.massHymnAudioEl.volume = 0;
    return;
  }

  const fadeSec = Number(fadeSecOrImmediate) || STOP_MASS_DEFAULT_SEC;
  const fadeMs = Math.max(MIN_STOP_FADE_MS, Math.round(fadeSec * MS_PER_SEC));
  rampMediaVolume(audio, audio.massHymnAudioEl, 0, fadeMs, () => {
    if (!audio.activeMassHymnKey && audio.massHymnAudioEl && !audio.massHymnAudioEl.paused) {
      audio.massHymnAudioEl.pause();
    }
  });
}

/**
 * Restores background music after Holy Mass ends.
 * @param {object} audio - CathedralAudio instance
 */
function restoreBackgroundMusicAfterMassEnd(audio) {
  const canPlayBg = audio.musicEnabled && !audio.localMuted;
  if (audio.hymnAudioEl) {
    audio.hymnAudioEl.muted = Boolean(audio.localMuted);
    rampMediaVolume(audio, audio.hymnAudioEl, canPlayBg ? getHymnTargetVolume(audio) : 0, MASS_END_BG_FADE_MS);
  }
  if (audio.ctx && audio.masterMusicGain) {
    const now = audio.ctx.currentTime;
    const organVol = canPlayBg && audio.musicMode === 'organ_synth' ? getHymnTargetVolume(audio) : 0;
    audio.masterMusicGain.gain.cancelScheduledValues(now);
    audio.masterMusicGain.gain.setValueAtTime(audio.masterMusicGain.gain.value, now);
    audio.masterMusicGain.gain.setTargetAtTime(organVol, now, ORGAN_RESTORE_TC_SEC);
  }
  if (audio.unlocked && canPlayBg) startActiveMusic(audio);
}

/**
 * Clears Holy Mass state fields when Mass ends and restores background music if needed.
 * @param {object} audio - CathedralAudio instance
 */
function clearHolyMassAudioState(audio) {
  const wasInMass = audio.inHolyMass;
  audio.inHolyMass = false;
  audio.massModeActive = false;
  audio.activeMassHymnBaseSpec = null;
  audio.massStepStartedAtLocal = 0;
  audio.pendingMassHymn = null;
  audio.pendingLiturgicalBundle = null;
  audio.currentLiturgicalBundle = null;
  stopMassLiturgicalHymn(audio, STOP_MASS_END_SEC);
  if (wasInMass) restoreBackgroundMusicAfterMassEnd(audio);
}

/**
 * Synchronizes hymn accompaniment and audio state with a Holy Mass state payload.
 * @param {object} audio - CathedralAudio instance
 * @param {object} [massState={}] - Active Holy Mass state
 * @param {object} [options={}] - Sync options
 */
export function syncHolyMassAudio(audio, massState = {}, { elapsedStepSec = 0 } = {}) {
  if (massState?.priestVoiceStyle) audio.priestVoiceStyle = massState.priestVoiceStyle;
  if (!massState?.active) {
    clearHolyMassAudioState(audio);
    return;
  }

  audio.inHolyMass = true;
  audio.massModeActive = true;
  const offsetSec = Math.max(0, Number(elapsedStepSec) || 0);
  audio.massStepStartedAtLocal = Date.now() - Math.round(offsetSec * MS_PER_SEC);
  audio.clearNonPrioritySpeech();

  if (audio.ctx && audio.masterMusicGain) {
    const now = audio.ctx.currentTime;
    audio.masterMusicGain.gain.cancelScheduledValues(now);
    audio.masterMusicGain.gain.setValueAtTime(audio.masterMusicGain.gain.value, now);
    audio.masterMusicGain.gain.setTargetAtTime(0, now, ORGAN_MUTE_TC_SEC);
  }
  stopAllMusic(audio);

  const hymnObj = massState.massHymn;
  const hymnFile = getTrackFile(hymnObj);
  if (!hymnObj || !hymnFile) {
    audio.activeMassHymnBaseSpec = null;
    audio.pendingMassHymn = null;
    stopMassLiturgicalHymn(audio, STOP_MASS_NONE_SEC);
    return;
  }

  audio.activeMassHymnBaseSpec = { ...hymnObj, stepIndex: massState.stepIndex };
  const baseSeek = Number(hymnObj.seekSec) || 0;
  const baseSingDur = Number(hymnObj.singDurationSec) || DEFAULT_SING_DUR_SEC;
  const activeOffset = offsetSec > OFFSET_THRESHOLD_SEC ? offsetSec : 0;
  const hymnSpec = {
    ...hymnObj,
    seekSec: baseSeek + activeOffset,
    remainingSingSec: Math.max(MIN_CLAMPED_SING_SEC, baseSingDur - activeOffset),
    stepKey: `${massState.stepIndex}_${hymnObj.slot}_${hymnFile}`,
  };
  audio.pendingMassHymn = hymnSpec;
  if (audio.unlocked) playMassLiturgicalHymn(audio, hymnSpec);
}
