/**
 * @file audio.js
 * @description CathedralAudio engine facade for the 3D Virtual Cathedral.
 * Delegates Web Audio synthesis, convolution reverb, HTML5 MP3 hymn & Noel playback,
 * output device sink routing, and TTS voice queues to public/js/audio/ modules.
 */

import {
  buildCathedralImpulse,
  buildWebAudioGraph,
  cancelMediaRamp,
  clampVol,
  ensureMediaElements,
  initAudioContext,
  midiToFreq,
  rampMediaVolume,
} from './audio/audio-context.js';
import {
  duckMusicForBellTowerStrike,
  playAltarBell,
  playCandleChime,
  playCathedralBellAudioFile,
  playHourlyCathedralBellTower,
  playSanctusConsecrationBells,
  playSingleTowerBellStrike,
  playSoftCommentTick,
  playVipCathedralBells,
  restoreMusicAfterBellTower,
  stopCathedralBellAudioFile,
  strikeBronzeBell,
  strikeTowerBell,
} from './audio/bell-synth.js';
import {
  fetchPrivateConfessionalTtsBlob,
  notifyConfessSpeechState,
  playConfessTtsBlob,
  setConfessionalVoiceEnabled,
  setInConfessionalBooth,
  speakConfessionalSequence,
  stopConfessionalSpeech,
} from './audio/confessional-tts-player.js';
import {
  applyAudioSettings,
  getCurrentNoelTrack,
  getHymnTargetVolume,
  getMassHymnTargetVolume,
  getNoelTargetVolume,
  getTargetBellVolume,
  getTargetConfessionalVoiceVolume,
  getTargetTtsVolume,
  isGentleInstrumentalTrack,
  nextNoelTrack,
  nextTrack,
  playMassLiturgicalHymn,
  playNoelTrackByIndex,
  playTrackByFile,
  resumeHolyMassAudioIfNeeded,
  setInCourtyard,
  setPlaylist,
  startActiveMusic,
  startNoelMusic,
  stopAllMusic,
  stopMassLiturgicalHymn,
  stopNoelMusic,
  syncHolyMassAudio,
} from './audio/hymn-player.js';
import { playOrganChord, startOrganLoop, stopOrganLoop } from './audio/organ-synth.js';
import {
  applySinkToMediaElement,
  listOutputDevices,
  rebuildAudioContextForSink,
  resolveTargetSinkId,
  setOutputDevice,
  supportsOutputSelection,
  unlockAudioEngine,
} from './audio/sink-manager.js';
import {
  clearLiturgicalSpeech,
  clearNonPrioritySpeech,
  enqueueLiturgicalDialogue,
  enqueueSpeech,
  fetchTtsBlob,
  playTtsBlob,
  processNextSpeech,
  runLiturgicalDialogueSequence,
  setMusicDucking,
  speakBrowserFallback,
  stopActiveSpeechNow,
} from './audio/tts-voice-player.js';
import {
  AUDIO_ENGINE_CFG,
  DEFAULT_CHORD_PROGRESSION,
  NOEL_PLAYLIST,
} from './config/audio-config.js';

const DEVICE_CHANGE_DEBOUNCE_MS = 550;
const DEFAULT_MASS_STOP_FADE_SEC = 1.8;
const DEFAULT_BELL_HOUR = 12;

/**
 * Populates default Web Audio graph and volume settings on CathedralAudio.
 *
 * @param {CathedralAudio} audio - Target instance
 */
function initCathedralCoreAudioState(audio) {
  const c = AUDIO_ENGINE_CFG;
  Object.assign(audio, {
    ctx: null,
    activeCtxSinkId: '',
    unlocked: false,
    musicEnabled: true,
    sfxEnabled: true,
    ttsEnabled: true,
    musicVolume: c.defaultMusicVol,
    sfxVolume: c.defaultSfxVol,
    ttsVolume: c.defaultTtsVol,
    localMuted: false,
    localMasterVolume: 1.0,
    settings: {
      hymnEnabled: true,
      organEnabled: true,
      bellEnabled: true,
      voiceEnabled: true,
      muted: false,
      hymnVolume: c.defaultMusicVol,
      organVolume: c.defaultMusicVol,
      bellVolume: c.defaultSfxVol,
      voiceVolume: c.defaultTtsVol,
    },
    masterMusicGain: null,
    masterSfxGain: null,
    reverbNode: null,
    organFilter: null,
    sfxBus: null,
    organTimer: null,
    chordStep: 0,
    lastCommentSfxAt: 0,
    chordProgression: DEFAULT_CHORD_PROGRESSION.map((row) => [...row]),
  });
}

/**
 * Populates default HTML5 media elements and playlist fields on CathedralAudio.
 *
 * @param {CathedralAudio} audio - Target instance
 */
function initCathedralMediaElementsState(audio) {
  Object.assign(audio, {
    musicMode: 'playlist',
    playlist: [],
    currentTrackIndex: 0,
    currentTrackFile: '',
    selectedTrackFile: '',
    musicShuffle: false,
    hymnAudioEl: null,
    massHymnAudioEl: null,
    ttsAudioEl: null,
    confessAudioEl: null,
    noelAudioEl: null,
    bellAudioEl: null,
    hymnAudio: null,
    massHymnAudio: null,
    ttsAudio: null,
    confessAudio: null,
    noelAudio: null,
    bellTowerAudio: null,
    pendingBellTrack: null,
    _bellStopTimer: null,
    _bellDuckRestoreTimer: null,
    isBellTowerRinging: false,
    lastBellVolumeScale: 1.0,
    volumeRampTimers: new WeakMap(),
    onTrackChanged: null,
    onTrackChange: null,
    onNoelTrackChanged: null,
    inCourtyard: false,
    noelTrackIndex: 0,
    currentNoelIndex: 0,
    noelPlaylist: NOEL_PLAYLIST.map((item) => ({ ...item })),
  });
}

/**
 * Binds automatic output sink recovery on hardware audio `devicechange` events.
 *
 * @param {CathedralAudio} audio - Target instance
 */
function bindDeviceChangeAutoRecovery(audio) {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
  if (typeof navigator.mediaDevices.addEventListener !== 'function') return;

  let deviceChangeTimer = null;
  const recoverOutputDevice = () => {
    if (!audio.unlocked) return;
    audio
      .setOutputDevice(audio.sinkId, audio.sinkLabelHint, { forceRebuildCtx: true })
      .catch(() => {
        // Ignore hot-plug sink switch error
      });
  };
  navigator.mediaDevices.addEventListener('devicechange', () => {
    clearTimeout(deviceChangeTimer);
    deviceChangeTimer = setTimeout(recoverOutputDevice, DEVICE_CHANGE_DEBOUNCE_MS);
  });
}

/**
 * Populates default TTS speech, confessional voice, Holy Mass, and output sink properties.
 *
 * @param {CathedralAudio} audio - Target instance
 */
function initCathedralSpeechAndMassState(audio) {
  Object.assign(audio, {
    speechQueue: [],
    isSpeaking: false,
    isLiturgicalLoopRunning: false,
    isDuckedForSpeech: false,
    activeTtsAbort: null,
    liturgicalSessionToken: 0,
    pendingLiturgicalBundle: null,
    currentLiturgicalBundle: null,
    priestVoiceStyle: 'warm_baritone',
    inConfessionalBooth: false,
    confessionalVoiceEnabled: true,
    isConfessSpeaking: false,
    confessPausedByGlobalMute: false,
    activeConfessTurnId: null,
    confessSpeechToken: 0,
    activeConfessAbort: null,
    onConfessSpeechStateChange: null,
    onConfessSpeechChange: null,
    sinkId: '',
    sinkLabelHint: '',
    resolvedSinkId: '',
    _switchingSinkPromise: null,
    inHolyMass: false,
    massModeActive: false,
    activeMassHymnKey: '',
    activeMassHymnBaseSpec: null,
    massStepStartedAtLocal: 0,
    pendingMassHymn: null,
    massHymnPauseTimer: null,
    massHymnPhraseEndTimer: null,
    currentMassHymnTargetVol: 0,
  });
  bindDeviceChangeAutoRecovery(audio);
}

/**
 * Web Audio API + HTML5 Media Audio Engine for the 3D Virtual Cathedral.
 */
export class CathedralAudio {
  /** Creates a new CathedralAudio engine instance. */
  constructor() {
    initCathedralCoreAudioState(this);
    initCathedralMediaElementsState(this);
    initCathedralSpeechAndMassState(this);
    ensureMediaElements(this);
  }

  /** @returns {number} Frequency in Hz for MIDI note */
  midiToFreq(midi) { return midiToFreq(midi); }
  /** @returns {number} Clamps a volume value into [0, 1] */
  clampVol(val) { return clampVol(val); }
  /** Cancels any active volume fade timer on mediaEl. */
  cancelMediaRamp(mediaEl) { cancelMediaRamp(this, mediaEl); }
  /** Smoothly ramps an HTMLMediaElement volume. */
  rampMediaVolume(mediaEl, targetVolume, durationMs = AUDIO_ENGINE_CFG.fadeFastMs, onComplete = null) {
    rampMediaVolume(this, mediaEl, targetVolume, durationMs, onComplete);
  }

  /** @returns {number} Target interior background hymn volume */
  getTargetBgHymnVolume() { return getHymnTargetVolume(this); }
  /** @returns {number} Target interior hymn volume (alias) */
  getHymnTargetVolume() { return getHymnTargetVolume(this); }
  /** @returns {number} Target Holy Mass hymn volume */
  getTargetMassHymnVolume() { return getMassHymnTargetVolume(this); }
  /** @returns {number} Target Holy Mass hymn volume (alias) */
  getMassHymnTargetVolume() { return getMassHymnTargetVolume(this); }
  /** @returns {number} Target public TTS volume */
  getTargetTtsVolume() { return getTargetTtsVolume(this); }
  /** @returns {number} Target courtyard Noel volume */
  getTargetNoelVolume() { return getNoelTargetVolume(this); }
  /** @returns {number} Target courtyard Noel volume (alias) */
  getNoelTargetVolume() { return getNoelTargetVolume(this); }
  /** @returns {number} Target private confessional voice volume */
  getTargetConfessionalVoiceVolume() { return getTargetConfessionalVoiceVolume(this); }
  /** @returns {number} Target bell tower MP3 volume */
  getTargetBellVolume(volumeScale) { return getTargetBellVolume(this, volumeScale); }

  /** Ensures HTML5 audio elements are initialized. */
  ensureMediaElements() { ensureMediaElements(this); }
  /** @returns {Promise<void>} Applies sinkId to a media element */
  applySinkToMediaElement(el, targetId) { return applySinkToMediaElement(el, targetId); }
  /** Initializes or resumes the Web Audio API context. */
  initContext() { initAudioContext(this); }
  /** Builds the Web Audio API mixing graph. */
  buildWebAudioGraph() { buildWebAudioGraph(this); }
  /** Builds the Web Audio API mixing graph (alias). */
  buildAudioGraph() { buildWebAudioGraph(this); }
  /** Generates the cathedral convolution reverb impulse buffer. */
  buildCathedralImpulse(durationSec, decay) { return buildCathedralImpulse(this, durationSec, decay); }

  /** @returns {boolean} True if output sink selection is supported */
  supportsOutputSelection() { return supportsOutputSelection(); }
  /** @returns {Promise<Array<object>>} Available audio output devices */
  listOutputDevices(opts) { return listOutputDevices(this, opts); }
  /** @returns {Promise<string>} Resolved target sink deviceId */
  resolveTargetSinkId(sinkId = '', sinkLabelHint = '') { return resolveTargetSinkId(this, sinkId, sinkLabelHint); }
  /** @returns {Promise<void>} Rebuilds AudioContext for target sinkId */
  rebuildAudioContextForSink(targetId) { return rebuildAudioContextForSink(this, targetId); }
  /** @returns {Promise<{ ok: boolean, sinkId: string }>} Sets preferred output device */
  setOutputDevice(sinkId = '', sinkLabelHint = '', opts = {}) { return setOutputDevice(this, sinkId, sinkLabelHint, opts); }
  /** @returns {Promise<boolean>} Unlocks Web Audio and HTML5 media playback on user interaction */
  unlock() { return unlockAudioEngine(this); }

  /** @returns {object|null} Currently selected courtyard Noel track */
  getCurrentNoelTrack() { return getCurrentNoelTrack(this); }
  /** Plays a courtyard Noel track by index. */
  playNoelTrackByIndex(index = 0, opts = {}) { playNoelTrackByIndex(this, index, opts); }
  /** Advances to the next courtyard Noel track. */
  nextNoelTrack() { nextNoelTrack(this); }
  /** Starts courtyard Noel music. */
  startNoelMusic(opts = {}) { startNoelMusic(this, opts); }
  /** Stops courtyard Noel music. */
  stopNoelMusic(optsOrImmediate = {}) { stopNoelMusic(this, optsOrImmediate); }
  /** Crossfades between interior cathedral audio and exterior courtyard Noel music. */
  setInCourtyard(isOutside) { setInCourtyard(this, isOutside); }

  /** Resumes Holy Mass audio after user interaction unlock. */
  resumeHolyMassAudioIfNeeded() { resumeHolyMassAudioIfNeeded(this); }
  /** Sets the MP3 hymn playlist. */
  setPlaylist(tracks) { setPlaylist(this, tracks); }
  /** Starts the active interior music source. */
  startActiveMusic() { startActiveMusic(this); }
  /** Stops all active indoor music playback. */
  stopAllMusic() { stopAllMusic(this); }
  /** Plays a liturgical hymn for the active Holy Mass step. */
  playMassLiturgicalHymn(hymnSpec, title = '') { playMassLiturgicalHymn(this, hymnSpec, title); }
  /** Stops or fades out the Holy Mass liturgical hymn. */
  stopMassLiturgicalHymn(fadeSecOrImmediate = DEFAULT_MASS_STOP_FADE_SEC) { stopMassLiturgicalHymn(this, fadeSecOrImmediate); }
  /** Synchronizes audio with the active Holy Mass state. */
  syncHolyMassAudio(massState, opts = {}) { syncHolyMassAudio(this, massState, opts); }
  /** @returns {boolean} True if filename is a gentle instrumental track */
  isGentleInstrumentalTrack(filename) { return isGentleInstrumentalTrack(filename); }
  /** Plays a specific MP3 hymn track by filename. */
  playTrackByFile(filename, forceRestart = true) { playTrackByFile(this, filename, forceRestart); }
  /** Advances to the next hymn track in the playlist. */
  nextTrack() { nextTrack(this); }
  /** Applies updated audio volume and enable settings. */
  applySettings(newSettings) { applyAudioSettings(this, newSettings); }

  /** Starts the procedural pipe organ chord loop. */
  startOrganLoop() { startOrganLoop(this); }
  /** Stops the procedural pipe organ chord loop. */
  stopOrganLoop() { stopOrganLoop(this); }
  /** Synthesizes a single pipe organ chord. */
  playOrganChord(midiNotes, durationSec) { playOrganChord(this, midiNotes, durationSec); }

  /** Plays the ascending candle lighting chime. */
  playCandleChime() { playCandleChime(this); }
  /** Plays the sanctuary altar bell chord. */
  playAltarBell() { playAltarBell(this); }
  /** Plays the VIP benefactor cathedral carillon. */
  playVipCathedralBells() { playVipCathedralBells(this); }
  /** Rings the triple Sanctus / Consecration bells. */
  playSanctusConsecrationBells() { playSanctusConsecrationBells(this); }
  /** Synthesizes a bright sanctuary altar bell strike. */
  strikeBell(fundamental, startTime, amplitude, decaySec) { strikeBronzeBell(this, fundamental, startTime, amplitude, decaySec); }
  /** Plays the recorded cathedral bell MP3 file. */
  playCathedralBellAudioFile(mode = 'hourly', opts = {}) { return playCathedralBellAudioFile(this, mode, opts); }
  /** Stops the recorded cathedral bell MP3 file. */
  stopCathedralBellAudioFile(fadeOutMs = AUDIO_ENGINE_CFG.fadeSlowMs) { stopCathedralBellAudioFile(this, fadeOutMs); }
  /** Restores music volumes after bell tower strikes finish. */
  restoreMusicAfterBellTower() { restoreMusicAfterBellTower(this); }
  /** Plays a single tower bell strike. */
  playSingleTowerBellStrike(ev = {}, options = {}) { return playSingleTowerBellStrike(this, ev, options); }
  /** Ducks background music during bell tower strikes. */
  duckMusicForBellTowerStrike(restoreAfterMs = AUDIO_ENGINE_CFG.towerDuckDefaultMs) { duckMusicForBellTowerStrike(this, restoreAfterMs); }
  /** Tolls the hourly cathedral bell tower. */
  playHourlyCathedralBellTower(hour = DEFAULT_BELL_HOUR, options = {}) { return playHourlyCathedralBellTower(this, hour, options); }
  /** Synthesizes a deep bronze tower bell strike. */
  strikeTowerBell(fundamental, startTime, amplitude, decaySec, options = {}) { strikeTowerBell(this, fundamental, startTime, amplitude, decaySec, options); }
  /** Plays a subtle comment arrival tick. */
  playSoftCommentTick() { playSoftCommentTick(this); }

  /** Immediately stops active public TTS speech. */
  stopActiveSpeechNow() { stopActiveSpeechNow(this); }
  /** Clears queued non-priority speeches. */
  clearNonPrioritySpeech() { clearNonPrioritySpeech(this); }
  /** Clears active or queued liturgical dialogue speech. */
  clearLiturgicalSpeech() { clearLiturgicalSpeech(this); }
  /** Enqueues a parishioner prayer for spoken TTS playback. */
  enqueueSpeech(text, optsOrSpeaker = {}, maybeOpts = {}) { enqueueSpeech(this, text, optsOrSpeaker, maybeOpts); }
  /** Requests neural Vietnamese TTS audio from /api/tts. */
  fetchTtsBlob(text, role = 'announcer', style = 'warm_baritone') { return fetchTtsBlob(this, text, role, style); }
  /** Plays a fetched TTS audio Blob. */
  playTtsBlob(blob) { return playTtsBlob(this, blob); }
  /** Enqueues a Holy Mass liturgical dialogue sequence. */
  enqueueLiturgicalDialogue(turns = [], opts = {}) { enqueueLiturgicalDialogue(this, turns, opts); }
  /** Runs a Holy Mass liturgical dialogue sequence. */
  runLiturgicalDialogueSequence(token, turns, opts = {}) { return runLiturgicalDialogueSequence(this, token, turns, opts); }
  /** Alias for enqueueLiturgicalDialogue. */
  enqueueLiturgicalSpeech(phrases = []) { enqueueLiturgicalDialogue(this, phrases); }
  /** Ducks or restores indoor background music for speech. */
  setMusicDucking(ducked) { setMusicDucking(this, ducked); }
  /** Processes the next queued speech item. */
  processNextSpeech() { return processNextSpeech(this); }
  /** Speaks text using browser speechSynthesis fallback. */
  speakBrowserFallback(text) { return speakBrowserFallback(this, text); }

  /** Notifies UI listener of confessional speech state change. */
  notifyConfessSpeechState() { notifyConfessSpeechState(this); }
  /** Enables or disables private confessional voice synthesis. */
  setConfessionalVoiceEnabled(enabled) { setConfessionalVoiceEnabled(this, enabled); }
  /** Updates whether the user is inside the private Confessional Booth. */
  setInConfessionalBooth(inBooth) { setInConfessionalBooth(this, inBooth); }
  /** Immediately stops private confessional speech. */
  stopConfessionalSpeech() { stopConfessionalSpeech(this); }
  /** Fetches private confessional TTS audio blob. */
  fetchPrivateConfessionalTtsBlob(text, role = 'priest', style = '') { return fetchPrivateConfessionalTtsBlob(this, text, role, style); }
  /** Plays a private confessional TTS audio blob. */
  playConfessTtsBlob(blob) { return playConfessTtsBlob(this, blob); }
  /** Speaks a sequence of confessional dialogue lines. */
  speakConfessionalSequence(turns = []) { return speakConfessionalSequence(this, turns); }
}
