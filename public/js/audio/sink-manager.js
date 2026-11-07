/**
 * @file sink-manager.js
 * @description Audio output device enumeration, Bluetooth Hands-Free profile avoidance,
 * HTML5 / WebAudio setSinkId routing, and async user-gesture audio engine unlock.
 */

import { HANDS_FREE_REGEX } from '../config/audio-config.js';
import { ensureMediaElements, initAudioContext } from './audio-context.js';

const BT_SETTLE_DELAY_MS = 650;
const WASAPI_SETTLE_MS = 80;
const DEFAULT_BELL_DUR_SEC = 20;
const MIN_REMAINING_BELL_SEC = 1.5;
const MS_PER_SEC = 1000;
const MIN_TOKEN_LEN = 3;

/**
 * Checks whether the current browser supports setSinkId output device routing.
 *
 * @returns {boolean} True if setSinkId is supported on HTMLMediaElement or AudioContext
 */
export function supportsOutputSelection() {
  const hasAudioElSink =
    typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const hasCtxSink = Boolean(AudioCtx && 'setSinkId' in AudioCtx.prototype);
  return hasAudioElSink || hasCtxSink;
}

/**
 * Resumes playback on `el` if it was playing before sink assignment.
 *
 * @param {HTMLMediaElement} el - Media element
 * @param {boolean} wasPlaying - Whether it was playing
 */
async function resumeIfWasPlaying(el, wasPlaying) {
  if (!wasPlaying || !el.paused) return;
  await el.play().catch(() => {
    // Ignore resume failure
  });
}

/**
 * Applies a target audio sink ID to a single HTMLMediaElement if supported.
 *
 * @param {HTMLMediaElement} el - Target media element
 * @param {string} targetId - Target output device ID
 * @returns {Promise<void>}
 */
export async function applySinkToMediaElement(el, targetId) {
  if (!el || typeof el.setSinkId !== 'function') return;
  const currentSink = String(el.sinkId || '');
  if (currentSink === targetId) return;

  const wasPlaying = !el.paused && !el.ended && Boolean(el.src);
  try {
    await el.setSinkId(targetId);
    await resumeIfWasPlaying(el, wasPlaying);
  } catch (_err) {
    if (targetId === '') return;
    try {
      await el.setSinkId('');
      await resumeIfWasPlaying(el, wasPlaying);
    } catch (_err2) {
      // Ignore fallback sink error
    }
  }
}

/**
 * Temporarily requests audio permission to reveal hidden output device labels,
 * closing the stream immediately so Bluetooth headphones remain in Stereo mode.
 *
 * @param {MediaDeviceInfo[]} rawDevices - Initial device list
 * @returns {Promise<MediaDeviceInfo[]>} Updated device list
 */
async function probeLabelsWithTempMicPermission(rawDevices) {
  try {
    const nonBtMic = rawDevices.find(
      (d) =>
        d.kind === 'audioinput' &&
        d.label &&
        !/bluetooth|hands-free|airpods|buds|headset/i.test(d.label)
    );
    const audioConstraint =
      nonBtMic && nonBtMic.deviceId
        ? {
            deviceId: { exact: nonBtMic.deviceId },
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          }
        : { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraint,
      video: false,
    });
    stream.getTracks().forEach((t) => t.stop());
    await new Promise((r) => setTimeout(r, BT_SETTLE_DELAY_MS));
    return await navigator.mediaDevices.enumerateDevices();
  } catch (_err) {
    return rawDevices;
  }
}

/**
 * Formats raw MediaDeviceInfo entries into user-facing audio output options.
 *
 * @param {MediaDeviceInfo[]} rawDevices - Enumerated device entries
 * @returns {Array<{ deviceId: string, label: string, isHandsFree: boolean, disabled: boolean }>}
 */
function formatAudioOutputList(rawDevices) {
  const rawOutputs = rawDevices.filter(
    (d) => d.kind === 'audiooutput' && d.deviceId && d.deviceId !== 'communications'
  );
  const hasStereoTwin = rawOutputs.some(
    (d) =>
      d.label &&
      /headphones|stereo|tai nghe/i.test(d.label) &&
      !HANDS_FREE_REGEX.test(d.label)
  );

  const result = [];
  rawOutputs.forEach((d, idx) => {
    const label =
      d.label ||
      (d.deviceId === 'default'
        ? 'Loa mặc định của Windows'
        : `Cổng âm thanh #${idx + 1} (Bấm Quét để hiện tên)`);
    const isHandsFree = HANDS_FREE_REGEX.test(label);
    if (isHandsFree && hasStereoTwin) return;
    result.push({
      deviceId: d.deviceId,
      label,
      isHandsFree,
      disabled: isHandsFree,
    });
  });
  return result;
}

/**
 * Enumerates available audio output devices and hides Bluetooth Hands-Free telephony twins.
 *
 * @param {object} _audio - CathedralAudio instance
 * @param {object} [options={}] - Enumeration options
 * @param {boolean} [options.requestPermission=false] - Whether to request temporary mic permission
 * @returns {Promise<Array<{ deviceId: string, label: string, isHandsFree: boolean, disabled: boolean }>>}
 */
export async function listOutputDevices(_audio, { requestPermission = false } = {}) {
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') {
    return [];
  }

  let rawDevices = [];
  try {
    rawDevices = await navigator.mediaDevices.enumerateDevices();
  } catch (_err) {
    return [];
  }

  const alreadyHasLabels = rawDevices.some(
    (d) =>
      d.kind === 'audiooutput' &&
      d.deviceId !== 'default' &&
      d.deviceId !== 'communications' &&
      Boolean(d.label)
  );
  if (
    requestPermission &&
    !alreadyHasLabels &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  ) {
    rawDevices = await probeLabelsWithTempMicPermission(rawDevices);
  }

  return formatAudioOutputList(rawDevices);
}

/**
 * Matches a stereo output device by full or brand-token label hint.
 *
 * @param {Array<object>} outputs - Available output devices
 * @param {string} wantedLabel - Saved label hint
 * @returns {string} Matched deviceId or empty string
 */
function matchOutputByLabelHint(outputs, wantedLabel) {
  if (!wantedLabel) return '';
  const cleanHint = wantedLabel
    .replace(/hands-free|ag audio|headset/gi, '')
    .replace(/[()[\]]/g, ' ')
    .trim()
    .toLowerCase();
  const firstToken =
    cleanHint.split(/\s+/).filter((w) => w.length >= MIN_TOKEN_LEN)[0] || cleanHint;

  const byFullHint = outputs.find(
    (o) => !o.isHandsFree && o.label && o.label.toLowerCase().includes(wantedLabel.toLowerCase())
  );
  if (byFullHint) return byFullHint.deviceId === 'default' ? '' : byFullHint.deviceId;

  if (!firstToken) return '';
  const byBrandStereo = outputs.find(
    (o) => !o.isHandsFree && o.label && o.label.toLowerCase().includes(firstToken)
  );
  if (byBrandStereo) return byBrandStereo.deviceId === 'default' ? '' : byBrandStereo.deviceId;
  return '';
}

/**
 * Resolves the optimal output sink ID, avoiding Hands-Free Bluetooth telephony profiles.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} [sinkId=''] - Wanted sink device ID
 * @param {string} [sinkLabelHint=''] - Optional label hint
 * @returns {Promise<string>} Resolved sink deviceId
 */
export async function resolveTargetSinkId(audio, sinkId = '', sinkLabelHint = '') {
  let wantedId = String(sinkId || '').trim();
  const wantedLabel = String(sinkLabelHint || '').trim();

  if (wantedId === 'default' || wantedId === 'communications') {
    wantedId = '';
  }
  if (!wantedId && !wantedLabel) return '';

  const outputs = await listOutputDevices(audio, { requestPermission: false });
  if (outputs.length === 0) return wantedId;

  if (wantedId) {
    const exact = outputs.find((o) => o.deviceId === wantedId && !o.isHandsFree);
    if (exact) return exact.deviceId === 'default' ? '' : exact.deviceId;
  }

  return matchOutputByLabelHint(outputs, wantedLabel);
}

/**
 * Rebuilds the WebAudio AudioContext natively at the target output device's sampleRate.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} targetId - Target output device ID
 * @returns {Promise<void>}
 */
export async function rebuildAudioContextForSink(audio, targetId) {
  const wasRunning = audio.unlocked || (audio.ctx && audio.ctx.state === 'running');
  const wasOrganLooping = Boolean(audio.organTimer);
  if (wasOrganLooping) audio.stopOrganLoop();

  if (audio.ctx) {
    const oldCtx = audio.ctx;
    audio.ctx = null;
    audio.masterMusicGain = null;
    audio.masterSfxGain = null;
    audio.reverbNode = null;
    audio.organFilter = null;
    audio.sfxBus = null;
    try {
      await oldCtx.close();
    } catch (_err) {
      // Ignore close error
    }
  }

  audio.resolvedSinkId = targetId;
  if (!wasRunning) return;

  await new Promise((r) => setTimeout(r, WASAPI_SETTLE_MS));
  initAudioContext(audio);
  if (audio.ctx && audio.ctx.state === 'suspended') {
    await audio.ctx.resume().catch(() => {
      // Ignore resume error
    });
  }
  if (
    wasOrganLooping &&
    !audio.inHolyMass &&
    audio.musicEnabled &&
    !audio.localMuted &&
    audio.musicMode === 'organ_synth'
  ) {
    audio.startOrganLoop();
  }
}

/**
 * Routes all 6 HTML5 media elements to `targetId`.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} targetId - Target output sink ID
 * @returns {Promise<void>}
 */
async function routeAllMediaElementsToSink(audio, targetId) {
  await Promise.all([
    applySinkToMediaElement(audio.hymnAudioEl, targetId),
    applySinkToMediaElement(audio.massHymnAudioEl, targetId),
    applySinkToMediaElement(audio.ttsAudioEl, targetId),
    applySinkToMediaElement(audio.confessAudioEl, targetId),
    applySinkToMediaElement(audio.noelAudioEl, targetId),
    applySinkToMediaElement(audio.bellAudioEl, targetId),
  ]);
}

/**
 * Sets the preferred audio output device across all HTML5 media elements and Web Audio context.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} [sinkId=''] - Selected output device ID
 * @param {string} [sinkLabelHint=''] - Optional label hint
 * @param {object} [options={}] - Options
 * @param {boolean} [options.forceRebuildCtx=false] - Force AudioContext rebuild
 * @returns {Promise<{ ok: boolean, sinkId: string }>} Routing status
 */
export function setOutputDevice(
  audio,
  sinkId = '',
  sinkLabelHint = '',
  { forceRebuildCtx = false } = {}
) {
  audio.sinkId = String(sinkId || '');
  audio.sinkLabelHint = String(sinkLabelHint || '');
  ensureMediaElements(audio);

  const runSwitch = async () => {
    const targetId = await resolveTargetSinkId(audio, audio.sinkId, audio.sinkLabelHint);
    const sinkChanged = targetId !== audio.resolvedSinkId;
    audio.resolvedSinkId = targetId;

    await routeAllMediaElementsToSink(audio, targetId);
    if (audio.ctx && (sinkChanged || forceRebuildCtx || audio.activeCtxSinkId !== targetId)) {
      await rebuildAudioContextForSink(audio, targetId);
    }
    return { ok: true, sinkId: targetId };
  };

  const prev = audio._switchingSinkPromise || Promise.resolve();
  const next = prev.then(runSwitch, runSwitch);
  audio._switchingSinkPromise = next;
  return next;
}

/**
 * Replays any pending bell tower MP3 track queued prior to user gesture unlock.
 *
 * @param {object} audio - CathedralAudio instance
 */
function replayPendingBellAfterUnlock(audio) {
  if (!audio.pendingBellTrack || audio.localMuted) return;
  const pending = audio.pendingBellTrack;
  audio.pendingBellTrack = null;
  const elapsedSec = Math.max(0, (Date.now() - pending.startedAtMs) / MS_PER_SEC);
  const totalDur = pending.durationSec || DEFAULT_BELL_DUR_SEC;
  if (elapsedSec < totalDur - MIN_REMAINING_BELL_SEC) {
    audio.playCathedralBellAudioFile(pending.mode, {
      durationSec: totalDur - elapsedSec,
      offsetSec: elapsedSec,
      volumeScale: pending.volumeScale || 1.0,
    });
  }
}

/**
 * Starts the active soundscape (courtyard Noel, Holy Mass, or indoor music) after unlock.
 *
 * @param {object} audio - CathedralAudio instance
 */
function startSoundscapeAfterUnlock(audio) {
  if (audio.inCourtyard) {
    audio.stopAllMusic();
    if (audio.musicEnabled && !audio.localMuted) {
      audio.startNoelMusic();
    }
  } else if (audio.inHolyMass) {
    audio.stopAllMusic();
    audio.resumeHolyMassAudioIfNeeded();
  } else if (audio.musicEnabled && !audio.localMuted) {
    audio.startActiveMusic();
  }

  if (!audio.localMuted && !audio.inCourtyard && audio.speechQueue.length > 0 && !audio.isSpeaking) {
    audio.processNextSpeech();
  }
}

/**
 * Unlocks the Web Audio API context and HTML5 audio elements upon user interaction,
 * starting courtyard Noel music, Holy Mass audio, or indoor hymns as appropriate.
 *
 * @param {object} audio - CathedralAudio instance
 * @returns {Promise<boolean>} True once unlocked
 */
export async function unlockAudioEngine(audio) {
  ensureMediaElements(audio);
  initAudioContext(audio);
  const ctxResumePromise =
    audio.ctx && audio.ctx.state !== 'running'
      ? audio.ctx.resume().catch(() => {
          // Ignore resume failure before gesture
        })
      : Promise.resolve();

  if (audio.sinkId || audio.sinkLabelHint) {
    audio.resolvedSinkId = await resolveTargetSinkId(audio, audio.sinkId, audio.sinkLabelHint);
    await routeAllMediaElementsToSink(audio, audio.resolvedSinkId);
  }

  await ctxResumePromise;
  if (audio.ctx && audio.ctx.state === 'suspended') {
    await audio.ctx.resume().catch(() => {
      // Ignore suspended resume failure
    });
  }
  audio.unlocked = true;

  replayPendingBellAfterUnlock(audio);
  startSoundscapeAfterUnlock(audio);
  return audio.unlocked;
}
