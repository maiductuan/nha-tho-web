/**
 * @file confessional-tts-player.js
 * @description Private Sacrament of Reconciliation (Tòa Giải Tội) voice synthesis
 * (`POST /api/confessional/tts`) and sequential playback isolated from public cathedral speech.
 */

import { ensureMediaElements, rampMediaVolume } from './audio-context.js';
import {
  getHymnTargetVolume,
  getMassHymnTargetVolume,
  getTargetConfessionalVoiceVolume,
  getTargetTtsVolume,
} from './hymn-player.js';
import { applySinkToMediaElement } from './sink-manager.js';
import { speakBrowserFallback } from './tts-voice-player.js';

const BOOTH_RAMP_MS = 280;
const BOOTH_ORGAN_TC_SEC = 0.25;
const MIN_BLOB_BYTES = 128;
const MUTE_POLL_MS = 140;
const TURN_PAUSE_MS = 380;

/**
 * Notifies any registered UI listener when confessional voice speaking state changes.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function notifyConfessSpeechState(audio) {
  const payload = {
    speaking: Boolean(audio.isConfessSpeaking),
    turnId: audio.isConfessSpeaking ? audio.activeConfessTurnId : null,
    enabled: Boolean(audio.confessionalVoiceEnabled),
  };
  if (typeof audio.onConfessSpeechStateChange === 'function') {
    try {
      audio.onConfessSpeechStateChange(payload);
    } catch (_err) {
      // Ignore UI callback error
    }
  }
  if (typeof audio.onConfessSpeechChange === 'function') {
    try {
      audio.onConfessSpeechChange(payload);
    } catch (_err) {
      // Ignore UI callback error
    }
  }
}

/**
 * Enables or disables private confessional voice synthesis.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} enabled - True to enable confessional voice
 */
export function setConfessionalVoiceEnabled(audio, enabled) {
  audio.confessionalVoiceEnabled = Boolean(enabled);
  if (!audio.confessionalVoiceEnabled) {
    stopConfessionalSpeech(audio);
  } else if (audio.confessAudioEl) {
    audio.confessAudioEl.volume = getTargetConfessionalVoiceVolume(audio);
  }
  notifyConfessSpeechState(audio);
}

/**
 * Updates whether the user is currently inside the private Confessional Booth
 * and ducks indoor cathedral background audio accordingly.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} inBooth - True when inside the confessional booth
 */
export function setInConfessionalBooth(audio, inBooth) {
  const next = Boolean(inBooth);
  if (audio.inConfessionalBooth === next) return;
  audio.inConfessionalBooth = next;
  if (!next) {
    stopConfessionalSpeech(audio);
  }
  ensureMediaElements(audio);
  if (audio.hymnAudioEl) {
    rampMediaVolume(audio, audio.hymnAudioEl, getHymnTargetVolume(audio), BOOTH_RAMP_MS);
  }
  if (audio.massHymnAudioEl && audio.activeMassHymnKey) {
    rampMediaVolume(audio, audio.massHymnAudioEl, getMassHymnTargetVolume(audio), BOOTH_RAMP_MS);
  }
  if (audio.ttsAudioEl) {
    audio.ttsAudioEl.volume = getTargetTtsVolume(audio);
  }
  if (audio.ctx && audio.masterMusicGain && audio.musicMode === 'organ_synth') {
    const organVol =
      !audio.inHolyMass && !audio.localMuted && audio.musicEnabled ? getHymnTargetVolume(audio) : 0;
    audio.masterMusicGain.gain.setTargetAtTime(organVol, audio.ctx.currentTime, BOOTH_ORGAN_TC_SEC);
  }
}

/**
 * Immediately stops any active or queued private confessional speech.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function stopConfessionalSpeech(audio) {
  audio.confessSpeechToken++;
  audio.confessPausedByGlobalMute = false;
  const wasConfessSpeaking = audio.isConfessSpeaking;
  if (typeof audio.activeConfessAbort === 'function') {
    const abortFn = audio.activeConfessAbort;
    audio.activeConfessAbort = null;
    abortFn();
  }
  if (audio.confessAudioEl) {
    try {
      audio.confessAudioEl.pause();
      audio.confessAudioEl.removeAttribute('src');
    } catch (_err) {
      // Ignore pause error
    }
  }
  if (
    wasConfessSpeaking &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    !audio.isSpeaking
  ) {
    try {
      window.speechSynthesis.cancel();
    } catch (_err) {
      // Ignore cancel error
    }
  }
  audio.isConfessSpeaking = false;
  audio.activeConfessTurnId = null;
  notifyConfessSpeechState(audio);
}

/**
 * Fetches private confessional TTS audio from `POST /api/confessional/tts`.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {string} text - Vietnamese text to synthesize
 * @param {string} [role='priest'] - 'priest', 'penitent_male', or 'penitent_female'
 * @param {string} [style=''] - Optional priest voice style
 * @returns {Promise<Blob>} Synthesized MP3 blob
 */
export async function fetchPrivateConfessionalTtsBlob(
  audio,
  text,
  role = 'priest',
  style = ''
) {
  const resp = await fetch('/api/confessional/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      role: role || 'priest',
      style: style || audio.priestVoiceStyle || 'warm_baritone',
    }),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  if (!blob || blob.size < MIN_BLOB_BYTES) throw new Error('Empty private confessional TTS');
  return blob;
}

/**
 * Plays a single confessional TTS audio Blob through `audio.confessAudioEl`.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {Blob} blob - MP3 audio blob
 * @returns {Promise<boolean>} True if played to completion
 */
export async function playConfessTtsBlob(audio, blob) {
  ensureMediaElements(audio);
  if (!audio.confessAudioEl || !blob) return false;
  if (audio.resolvedSinkId) {
    await applySinkToMediaElement(audio.confessAudioEl, audio.resolvedSinkId);
  }

  const objUrl = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    let settled = false;
    const cleanup = (ok) => {
      if (settled) return;
      settled = true;
      if (audio.activeConfessAbort === onAbort) {
        audio.activeConfessAbort = null;
      }
      audio.confessAudioEl.removeEventListener('ended', onEnded);
      audio.confessAudioEl.removeEventListener('error', onError);
      URL.revokeObjectURL(objUrl);
      resolve(ok);
    };
    const onEnded = () => cleanup(true);
    const onError = () => cleanup(false);
    const onAbort = () => {
      try {
        audio.confessAudioEl.pause();
      } catch (_err) {
        // Ignore pause error
      }
      cleanup(true);
    };

    audio.activeConfessAbort = onAbort;
    audio.confessAudioEl.addEventListener('ended', onEnded, { once: true });
    audio.confessAudioEl.addEventListener('error', onError, { once: true });
    audio.confessAudioEl.muted = Boolean(audio.localMuted);
    audio.confessAudioEl.volume = getTargetConfessionalVoiceVolume(audio);
    audio.confessAudioEl.playbackRate = 1.0;
    audio.confessAudioEl.src = objUrl;
    if (audio.localMuted) {
      audio.confessPausedByGlobalMute = true;
      return;
    }
    audio.confessAudioEl.play().catch(() => cleanup(false));
  });
}

/**
 * Waits while global audio is muted so confessional speech resumes once unmuted.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} token - Confessional session token
 */
async function waitWhileGloballyMuted(audio, token) {
  while (
    audio.localMuted &&
    token === audio.confessSpeechToken &&
    audio.inConfessionalBooth &&
    audio.confessionalVoiceEnabled
  ) {
    await new Promise((r) => setTimeout(r, MUTE_POLL_MS));
  }
}

/**
 * Speaks a single prefetched confessional turn item.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number} token - Confessional session token
 * @param {object} item - Normalized turn item `{ id, text, role }`
 * @param {Promise<Blob|null>} blobPromise - Prefetched blob promise
 * @returns {Promise<boolean>} True if sequence should continue
 */
async function speakSingleConfessionalTurn(audio, token, item, blobPromise) {
  await waitWhileGloballyMuted(audio, token);
  if (
    token !== audio.confessSpeechToken ||
    !audio.confessionalVoiceEnabled ||
    !audio.inConfessionalBooth
  ) {
    return false;
  }

  audio.isConfessSpeaking = true;
  audio.activeConfessTurnId = item.id || null;
  notifyConfessSpeechState(audio);

  const blob = await blobPromise;
  await waitWhileGloballyMuted(audio, token);
  if (
    token !== audio.confessSpeechToken ||
    !audio.confessionalVoiceEnabled ||
    !audio.inConfessionalBooth
  ) {
    audio.isConfessSpeaking = false;
    audio.activeConfessTurnId = null;
    notifyConfessSpeechState(audio);
    return false;
  }

  const playedOk = blob ? await playConfessTtsBlob(audio, blob) : false;
  if (
    !playedOk &&
    token === audio.confessSpeechToken &&
    audio.confessionalVoiceEnabled &&
    audio.inConfessionalBooth &&
    !audio.localMuted
  ) {
    await speakBrowserFallback(audio, item.text);
  }
  return token === audio.confessSpeechToken;
}

/**
 * Filters and normalizes raw confessional turn items for speech synthesis.
 *
 * @param {Array<object>} turns - Raw turn objects
 * @returns {Array<{ id: string, text: string, role: string }>} Normalized turns
 */
function normalizeValidConfessionalTurns(turns) {
  if (!Array.isArray(turns)) return [];
  return turns
    .filter((t) => t && (t.spokenText || t.text))
    .map((t) => ({
      id: String(t.id || ''),
      text: String(t.spokenText || t.text || '').trim(),
      role: t.voiceRole || (t.sender === 'priest' ? 'priest' : 'penitent_male'),
    }))
    .filter((t) => t.text.length > 0);
}

/**
 * Speaks a sequence of confessional dialogue turns (Priest guidance / absolution).
 *
 * @param {object} audio - CathedralAudio instance
 * @param {Array<object>} [turns=[]] - Sequence of turn objects
 * @returns {Promise<void>} Resolves when sequence completes or is cancelled
 */
export async function speakConfessionalSequence(audio, turns = []) {
  if (!audio.confessionalVoiceEnabled || audio.localMuted) return;
  const valid = normalizeValidConfessionalTurns(turns);
  if (valid.length === 0) return;

  stopConfessionalSpeech(audio);
  const token = ++audio.confessSpeechToken;
  if (!audio.unlocked) {
    await audio.unlock().catch(() => {
      // Ignore unlock error
    });
  }
  if (token !== audio.confessSpeechToken || !audio.confessionalVoiceEnabled) return;

  const style = audio.priestVoiceStyle || 'warm_baritone';
  const prefetched = valid.map((item) =>
    fetchPrivateConfessionalTtsBlob(audio, item.text, item.role, style).catch(() => null)
  );

  for (let i = 0; i < valid.length; i++) {
    const keepGoing = await speakSingleConfessionalTurn(audio, token, valid[i], prefetched[i]);
    if (!keepGoing) return;
    if (i < valid.length - 1) {
      await new Promise((r) => setTimeout(r, TURN_PAUSE_MS));
    }
  }

  if (token === audio.confessSpeechToken) {
    audio.isConfessSpeaking = false;
    audio.activeConfessTurnId = null;
    notifyConfessSpeechState(audio);
  }
}
