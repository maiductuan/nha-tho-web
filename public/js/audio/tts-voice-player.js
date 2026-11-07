/**
 * @file tts-voice-player.js
 * @description Prayer intention TTS queue, Holy Mass liturgical dialogue playback,
 * server /api/tts synthesis, and Web Speech API fallback for CathedralAudio.
 */

import { clampVol, ensureMediaElements, rampMediaVolume } from './audio-context.js';
import { getHymnTargetVolume, getTargetTtsVolume } from './hymn-player.js';
import { applySinkToMediaElement } from './sink-manager.js';

const MAX_QUEUE_LEN = 6;
const MIN_BLOB_BYTES = 128;
const DEFAULT_POST_HYMN_DELAY_MS = 450;
const MIN_INITIAL_WAIT_MS = 80;
const MAX_SILENT_CADENCE_MS = 4800;
const MIN_SILENT_CADENCE_MS = 1400;
const WORD_CADENCE_MS = 260;
const DIFF_ROLE_PAUSE_MS = 360;
const SAME_ROLE_PAUSE_MS = 480;
const DUCK_RAMP_MS = 220;
const DUCK_ORGAN_TC_SEC = 0.22;
const PRIORITY_PRE_DELAY_MS = 180;
const NORMAL_PRE_DELAY_MS = 280;
const NEXT_SPEECH_DELAY_MS = 200;
const DEFAULT_SPEECH_RATE = 0.96;
const MIN_WORD_EST_MS = 6500;
const WORD_FALLBACK_MS = 460;
const FALLBACK_PAD_MS = 2000;

/**
 * Immediately stops active public TTS audio and cancels any pending Web Speech synthesis.
 * @param {object} audio - CathedralAudio instance
 */
export function stopActiveSpeechNow(audio) {
  if (typeof audio.activeTtsAbort === 'function') {
    const abortFn = audio.activeTtsAbort;
    audio.activeTtsAbort = null;
    abortFn();
  }
  if (audio.ttsAudioEl) {
    try {
      audio.ttsAudioEl.pause();
      audio.ttsAudioEl.removeAttribute('src');
    } catch (_err) {
      // Ignore pause error
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_err) {
      // Ignore speechSynthesis cancel failure
    }
  }
  audio.isSpeaking = false;
}

/**
 * Clears queued non-priority prayer speeches so high-priority speech plays immediately.
 * @param {object} audio - CathedralAudio instance
 */
export function clearNonPrioritySpeech(audio) {
  audio.speechQueue = audio.speechQueue.filter((item) => item && item.priority);
}

/**
 * Cancels any queued or running Holy Mass liturgical dialogue sequence.
 * @param {object} audio - CathedralAudio instance
 */
export function clearLiturgicalSpeech(audio) {
  audio.liturgicalSessionToken++;
  audio.isLiturgicalLoopRunning = false;
  audio.pendingLiturgicalBundle = null;
  audio.currentLiturgicalBundle = null;
  audio.speechQueue = audio.speechQueue.filter((item) => !item.priority);
  stopActiveSpeechNow(audio);
  if (!audio.inHolyMass && audio.speechQueue.length > 0 && audio.unlocked && !audio.localMuted) {
    processNextSpeech(audio);
  }
}

/**
 * Normalizes options passed to enqueueSpeech.
 * @param {object} audio - CathedralAudio instance
 * @param {object|string} optsOrSpeaker - Options or speaker name
 * @param {object} maybeOpts - Secondary options object
 * @returns {{ priority: boolean, role: string, style: string }} Normalized options
 */
function normalizeSpeechOptions(audio, optsOrSpeaker, maybeOpts) {
  const raw = typeof optsOrSpeaker === 'string' ? { ...maybeOpts, speakerName: optsOrSpeaker } : optsOrSpeaker || {};
  return {
    priority: Boolean(raw.priority),
    role: raw.role || 'announcer',
    style: raw.style || audio.priestVoiceStyle || 'warm_baritone',
  };
}

/**
 * Enqueues a parishioner prayer or announcement for spoken TTS playback.
 * @param {object} audio - CathedralAudio instance
 * @param {string} text - Text to speak
 * @param {object|string} [optsOrSpeaker={}] - Options `{ priority, role, style }` or speakerName
 * @param {object} [maybeOpts={}] - Options when second param is speakerName
 */
export function enqueueSpeech(audio, text, optsOrSpeaker = {}, maybeOpts = {}) {
  if (!audio.ttsEnabled || audio.localMuted) return;
  const { priority, role, style } = normalizeSpeechOptions(audio, optsOrSpeaker, maybeOpts);
  if (audio.inHolyMass && !priority) return;

  const clean = String(text || '').trim();
  if (!clean) return;

  if (!priority && audio.speechQueue.length >= MAX_QUEUE_LEN) {
    const idx = audio.speechQueue.findIndex((item) => !item.priority);
    if (idx !== -1) audio.speechQueue.splice(idx, 1);
  }
  audio.speechQueue.push({ text: clean, role, style, priority });
  if (audio.unlocked && !audio.isSpeaking) processNextSpeech(audio);
}

/**
 * Requests neural Vietnamese TTS audio from `/api/tts` and returns the audio Blob.
 * @param {object} audio - CathedralAudio instance
 * @param {string} text - Vietnamese text to synthesize
 * @param {string} [role='announcer'] - Voice role
 * @param {string} [style='warm_baritone'] - Priest voice style
 * @returns {Promise<Blob>} Synthesized MP3 blob
 */
export async function fetchTtsBlob(audio, text, role = 'announcer', style = 'warm_baritone') {
  const effectiveStyle = style || audio?.priestVoiceStyle || 'warm_baritone';
  const url =
    `/api/tts?role=${encodeURIComponent(role)}` +
    `&style=${encodeURIComponent(effectiveStyle)}&v=choir6_v1&text=${encodeURIComponent(text)}`;
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const blob = await resp.blob();
  if (!blob || blob.size < MIN_BLOB_BYTES) throw new Error('Empty TTS audio');
  return blob;
}

/**
 * Plays a fetched TTS audio Blob through the dedicated `ttsAudioEl` element.
 * @param {object} audio - CathedralAudio instance
 * @param {Blob} blob - MP3 audio blob
 * @returns {Promise<boolean>} Resolves true when playback finishes
 */
export async function playTtsBlob(audio, blob) {
  ensureMediaElements(audio);
  if (!audio.ttsAudioEl || !blob) return false;
  if (audio.resolvedSinkId) await applySinkToMediaElement(audio.ttsAudioEl, audio.resolvedSinkId);

  const objUrl = URL.createObjectURL(blob);
  return new Promise((resolve) => {
    let settled = false;
    const cleanup = (ok) => {
      if (settled) return;
      settled = true;
      if (audio.activeTtsAbort === onAbort) audio.activeTtsAbort = null;
      audio.ttsAudioEl.removeEventListener('ended', onEnded);
      audio.ttsAudioEl.removeEventListener('error', onError);
      URL.revokeObjectURL(objUrl);
      resolve(ok);
    };
    const onEnded = () => cleanup(true);
    const onError = () => cleanup(false);
    const onAbort = () => {
      try {
        audio.ttsAudioEl.pause();
      } catch (_err) {
        // Ignore pause error
      }
      cleanup(true);
    };

    audio.activeTtsAbort = onAbort;
    audio.ttsAudioEl.addEventListener('ended', onEnded, { once: true });
    audio.ttsAudioEl.addEventListener('error', onError, { once: true });
    audio.ttsAudioEl.muted = Boolean(audio.localMuted);
    audio.ttsAudioEl.volume = getTargetTtsVolume(audio);
    audio.ttsAudioEl.playbackRate = 1.0;
    audio.ttsAudioEl.src = objUrl;
    audio.ttsAudioEl.play().catch(() => cleanup(false));
  });
}

/**
 * Ducks or restores indoor background music volume while speech is active.
 * @param {object} audio - CathedralAudio instance
 * @param {boolean} ducked - True when ducked for speech
 */
export function setMusicDucking(audio, ducked) {
  audio.isDuckedForSpeech = Boolean(ducked);
  if (audio.inCourtyard || audio.inHolyMass || !audio.musicEnabled || audio.localMuted) return;
  const target = getHymnTargetVolume(audio);
  if (audio.hymnAudioEl) rampMediaVolume(audio, audio.hymnAudioEl, target, DUCK_RAMP_MS);
  if (audio.ctx && audio.masterMusicGain && audio.musicMode === 'organ_synth') {
    audio.masterMusicGain.gain.setTargetAtTime(target, audio.ctx.currentTime, DUCK_ORGAN_TC_SEC);
  }
}

/**
 * Normalizes an array of raw liturgical dialogue turns into `{ role, label, text }` objects.
 * @param {Array<object|string>} turns - Raw dialogue turns
 * @returns {Array<{ role: string, label: string, text: string }>} Validated turns
 */
function normalizeLiturgicalTurns(turns) {
  if (!Array.isArray(turns)) return [];
  return turns
    .map((t) =>
      typeof t === 'string'
        ? { role: 'priest', label: 'Cha Chủ Tế', text: t.trim() }
        : { role: t.role || 'priest', label: t.label || '', text: String(t.text || '').trim() }
    )
    .filter((t) => t.text.length > 0);
}

/**
 * Enqueues a Holy Mass liturgical dialogue sequence (Priest / Lector / Congregation).
 * @param {object} audio - CathedralAudio instance
 * @param {Array<object|string>} [turns=[]] - Dialogue turns
 * @param {object} [options={}] - Sequence options
 */
export function enqueueLiturgicalDialogue(
  audio,
  turns = [],
  { stepIndex = 0, priestStyle = '', postHymnDelayMs = DEFAULT_POST_HYMN_DELAY_MS, onTurnStart = null, onAllDone = null } = {}
) {
  const validTurns = normalizeLiturgicalTurns(turns);
  if (validTurns.length === 0) {
    clearLiturgicalSpeech(audio);
    return;
  }

  const token = ++audio.liturgicalSessionToken;
  audio.isLiturgicalLoopRunning = false;
  audio.speechQueue = [];
  stopActiveSpeechNow(audio);

  const effectivePriestStyle = priestStyle || audio.priestVoiceStyle || 'warm_baritone';
  const seqOpts = { stepIndex, priestStyle: effectivePriestStyle, postHymnDelayMs, onTurnStart, onAllDone };
  const bundle = { turns: validTurns, options: seqOpts, enqueuedAt: Date.now(), nextTurnIndex: 0, completed: false };
  audio.currentLiturgicalBundle = bundle;

  if (!audio.ttsEnabled) return;
  if (!audio.unlocked) {
    audio.pendingLiturgicalBundle = bundle;
    return;
  }
  runLiturgicalDialogueSequence(audio, token, validTurns, { ...seqOpts, startIndex: 0, bundleRef: bundle });
}

/**
 * Checks whether the given liturgical dialogue session token is still active.
 * @param {object} audio - CathedralAudio instance
 * @param {number} token - Session token
 * @returns {boolean} True if session is still active
 */
function isLiturgicalSessionActive(audio, token) {
  return token === audio.liturgicalSessionToken && Boolean(audio.inHolyMass && audio.ttsEnabled);
}

/**
 * Plays a single turn inside the liturgical dialogue loop.
 * @param {object} audio - CathedralAudio instance
 * @param {number} token - Session token
 * @param {object} turn - Dialogue turn
 * @param {Promise<Blob|null>} blobPromise - Prefetched TTS blob promise
 * @returns {Promise<boolean>} True if sequence should continue
 */
async function playSingleLiturgicalTurn(audio, token, turn, blobPromise) {
  audio.isSpeaking = true;
  const ttsBlob = await blobPromise;
  if (!isLiturgicalSessionActive(audio, token)) {
    audio.isSpeaking = false;
    return false;
  }

  const playedOk = ttsBlob ? await playTtsBlob(audio, ttsBlob) : false;
  if (!playedOk && isLiturgicalSessionActive(audio, token)) {
    if (audio.localMuted || audio.inCourtyard) {
      const silentCadenceMs = Math.min(
        MAX_SILENT_CADENCE_MS,
        Math.max(MIN_SILENT_CADENCE_MS, turn.text.split(/\s+/).length * WORD_CADENCE_MS)
      );
      await new Promise((r) => setTimeout(r, silentCadenceMs));
    } else {
      await speakBrowserFallback(audio, turn.text);
    }
  }

  audio.isSpeaking = false;
  return isLiturgicalSessionActive(audio, token);
}

/**
 * Safely invokes a liturgical callback without throwing.
 * @param {Function|null} fn - Callback function
 * @param {...*} args - Callback arguments
 */
function invokeSafeCallback(fn, ...args) {
  if (typeof fn !== 'function') return;
  try {
    fn(...args);
  } catch (_err) {
    // Ignore callback error
  }
}

/**
 * Sequentially prefetches and plays each line of a Holy Mass liturgical dialogue.
 * @param {object} audio - CathedralAudio instance
 * @param {number} token - Session token
 * @param {Array<object>} turns - Dialogue turns
 * @param {object} [options={}] - Sequence execution options
 */
export async function runLiturgicalDialogueSequence(
  audio,
  token,
  turns,
  { stepIndex, priestStyle, postHymnDelayMs, onTurnStart, onAllDone, startIndex = 0, bundleRef = null } = {}
) {
  audio.isLiturgicalLoopRunning = true;
  try {
    const firstIdx = Math.max(0, Math.min(turns.length - 1, Number(startIndex) || 0));
    const prefetched = new Array(turns.length).fill(null);
    const triggerPrefetch = (idx) => {
      if (idx < 0 || idx >= turns.length || prefetched[idx]) return;
      const t = turns[idx];
      prefetched[idx] = fetchTtsBlob(audio, t.text, t.role, priestStyle).catch(() => null);
    };

    triggerPrefetch(firstIdx);
    triggerPrefetch(firstIdx + 1);

    const waitMs = Math.max(MIN_INITIAL_WAIT_MS, Number(postHymnDelayMs) || DEFAULT_POST_HYMN_DELAY_MS);
    await new Promise((r) => setTimeout(r, waitMs));

    for (let i = firstIdx; i < turns.length; i++) {
      if (!isLiturgicalSessionActive(audio, token)) return;
      if (bundleRef) bundleRef.nextTurnIndex = i;
      triggerPrefetch(i + 1);
      triggerPrefetch(i + 2);

      const turn = turns[i];
      invokeSafeCallback(onTurnStart, turn, i, turns.length);
      if (!(await playSingleLiturgicalTurn(audio, token, turn, prefetched[i]))) return;

      if (bundleRef) bundleRef.nextTurnIndex = i + 1;
      if (i < turns.length - 1) {
        const pauseMs = turns[i + 1].role !== turn.role ? DIFF_ROLE_PAUSE_MS : SAME_ROLE_PAUSE_MS;
        await new Promise((r) => setTimeout(r, pauseMs));
      }
    }

    if (bundleRef) bundleRef.completed = true;
    if (isLiturgicalSessionActive(audio, token)) invokeSafeCallback(onAllDone, { stepIndex });
  } finally {
    if (token === audio.liturgicalSessionToken) {
      audio.isLiturgicalLoopRunning = false;
      audio.isSpeaking = false;
    }
  }
}

/**
 * Synthesizes and plays a single speech queue entry with browser fallback.
 * @param {object} audio - CathedralAudio instance
 * @param {object|string} entry - Speech queue item
 */
async function speakQueueEntryWithFallback(audio, entry) {
  const text = typeof entry === 'string' ? entry : entry.text;
  const role = (entry && entry.role) || 'announcer';
  const style = (entry && entry.style) || audio.priestVoiceStyle || 'warm_baritone';
  try {
    const ttsBlob = await fetchTtsBlob(audio, text, role, style);
    const playedOk = await playTtsBlob(audio, ttsBlob);
    if (!playedOk && !audio.localMuted && !audio.inCourtyard) {
      await speakBrowserFallback(audio, text);
    }
  } catch (_err) {
    if (!audio.localMuted && !audio.inCourtyard) {
      await speakBrowserFallback(audio, text);
    }
  }
}

/**
 * Processes the next pending speech item in the queue if not currently speaking.
 * @param {object} audio - CathedralAudio instance
 */
export async function processNextSpeech(audio) {
  if (audio.isSpeaking || audio.speechQueue.length === 0) return;
  if (!audio.ttsEnabled || audio.localMuted || audio.inCourtyard || !audio.unlocked) {
    audio.speechQueue.length = 0;
    return;
  }

  const prioIdx = audio.speechQueue.findIndex((item) => item.priority);
  const entry = audio.speechQueue.splice(prioIdx === -1 ? 0 : prioIdx, 1)[0];
  if (!entry) return;

  if (audio.inHolyMass && !entry.priority) {
    if (audio.speechQueue.length > 0) processNextSpeech(audio);
    return;
  }

  audio.isSpeaking = true;
  await new Promise((r) => setTimeout(r, entry.priority ? PRIORITY_PRE_DELAY_MS : NORMAL_PRE_DELAY_MS));
  setMusicDucking(audio, true);
  await speakQueueEntryWithFallback(audio, entry);
  audio.isSpeaking = false;

  if (audio.speechQueue.length > 0) {
    setTimeout(() => processNextSpeech(audio), NEXT_SPEECH_DELAY_MS);
  } else {
    setMusicDucking(audio, false);
  }
}

/**
 * Speaks a text string using the browser's built-in Web Speech API fallback.
 * @param {object} audio - CathedralAudio instance
 * @param {string|object} textOrItem - Text string or speech item
 * @returns {Promise<void>}
 */
export function speakBrowserFallback(audio, textOrItem) {
  const text = typeof textOrItem === 'string' ? textOrItem : String(textOrItem?.fullText || textOrItem?.text || '');
  return new Promise((resolve) => {
    const canSpeak =
      !audio.localMuted &&
      (!audio.inCourtyard || audio.inConfessionalBooth) &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      !audio.resolvedSinkId;
    if (!canSpeak) {
      resolve();
      return;
    }
    try {
      const viClean = String(text || '')
        .replace(/Giê-?su|Jesus/gi, 'Giê su')
        .replace(/Ki-?tô|Christ/gi, 'Ki tô')
        .replace(/Alleluia/gi, 'A lê lui a')
        .replace(/\bAmen\b/gi, 'A men');
      const utter = new SpeechSynthesisUtterance(viClean);
      utter.lang = 'vi-VN';
      utter.rate = DEFAULT_SPEECH_RATE;
      utter.volume = clampVol(audio.ttsVolume * audio.localMasterVolume);
      const voices = window.speechSynthesis.getVoices() || [];
      const viVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('vi'));
      if (viVoice) utter.voice = viVoice;
      const wordEstMs = Math.max(MIN_WORD_EST_MS, text.split(/\s+/).length * WORD_FALLBACK_MS + FALLBACK_PAD_MS);
      const safetyTimer = setTimeout(resolve, wordEstMs);
      const finish = () => {
        clearTimeout(safetyTimer);
        resolve();
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch (_err) {
      resolve();
    }
  });
}
