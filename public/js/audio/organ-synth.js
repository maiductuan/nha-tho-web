/**
 * @file organ-synth.js
 * @description Procedural pipe organ synthesis routed through `audio.organFilter`
 * for meditative cathedral communion ambience.
 */

import { AUDIO_ENGINE_CFG, DEFAULT_CHORD_PROGRESSION } from '../config/audio-config.js';
import { midiToFreq } from './audio-context.js';

const MIN_ENV_GAIN = 0.0001;
const BASS_PEAK_GAIN = 0.095;
const VOICE_PEAK_GAIN = 0.055;
const ATTACK_SEC = 0.95;
const SUSTAIN_FACTOR = 0.92;
const RELEASE_LEAD_SEC = 1.1;
const RELEASE_TAIL_SEC = 0.7;
const STOP_TAIL_SEC = 0.8;
const DETUNE_STEP_CENTS = 2.2;
const OCTAVE_MULT = 2;
const BASS_SUB_GAIN = 0.25;
const VOICE_SUB_GAIN = 0.18;

/**
 * Synthesizes a single pipe organ voice (fundamental + octave harmonic) into `audio.organFilter`.
 *
 * @param {AudioContext} ctx - Active Web Audio context
 * @param {AudioNode} dest - Organ lowpass filter node
 * @param {number} midi - MIDI note number
 * @param {number} idx - Voice index in chord
 * @param {number} now - Scheduled start time
 * @param {number} durationSec - Chord duration in seconds
 */
function spawnOrganVoice(ctx, dest, midi, idx, now, durationSec) {
  const freq = midiToFreq(midi);
  const isBass = idx === 0;

  const noteGain = ctx.createGain();
  const peak = isBass ? BASS_PEAK_GAIN : VOICE_PEAK_GAIN;
  noteGain.gain.setValueAtTime(MIN_ENV_GAIN, now);
  noteGain.gain.linearRampToValueAtTime(peak, now + ATTACK_SEC);
  noteGain.gain.setValueAtTime(peak * SUSTAIN_FACTOR, now + durationSec - RELEASE_LEAD_SEC);
  noteGain.gain.exponentialRampToValueAtTime(MIN_ENV_GAIN, now + durationSec + RELEASE_TAIL_SEC);

  const osc1 = ctx.createOscillator();
  osc1.type = isBass ? 'sine' : 'triangle';
  osc1.frequency.setValueAtTime(freq, now);
  osc1.detune.setValueAtTime((idx - 2) * DETUNE_STEP_CENTS, now);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * OCTAVE_MULT, now);
  const subGain2 = ctx.createGain();
  subGain2.gain.value = isBass ? BASS_SUB_GAIN : VOICE_SUB_GAIN;

  osc1.connect(noteGain);
  osc2.connect(subGain2);
  subGain2.connect(noteGain);
  noteGain.connect(dest);

  let endedCount = 0;
  const cleanupOrganNodes = () => {
    endedCount++;
    if (endedCount < 2) return;
    try {
      osc1.disconnect();
      osc2.disconnect();
      subGain2.disconnect();
      noteGain.disconnect();
    } catch (_err) {
      // Ignore disconnect error
    }
  };
  osc1.onended = cleanupOrganNodes;
  osc2.onended = cleanupOrganNodes;

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + durationSec + STOP_TAIL_SEC);
  osc2.stop(now + durationSec + STOP_TAIL_SEC);
}

/**
 * Synthesizes a multi-voice pipe organ chord on the Web Audio graph.
 *
 * @param {object} audio - CathedralAudio instance
 * @param {number[]} midiNotes - Array of MIDI note numbers
 * @param {number} [durationSec=4.4] - Chord duration in seconds
 */
export function playOrganChord(
  audio,
  midiNotes,
  durationSec = AUDIO_ENGINE_CFG.organNoteDurationSec
) {
  if (!audio.ctx || !audio.organFilter || !Array.isArray(midiNotes)) return;
  const now = audio.ctx.currentTime;
  midiNotes.forEach((midi, idx) => {
    spawnOrganVoice(audio.ctx, audio.organFilter, midi, idx, now, durationSec);
  });
}

/**
 * Starts the continuous sacred pipe organ chord progression loop.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function startOrganLoop(audio) {
  if (audio.organTimer || audio.inHolyMass || audio.inCourtyard) return;
  audio.isPlayingOrgan = true;
  const progression =
    Array.isArray(audio.chordProgression) && audio.chordProgression.length > 0
      ? audio.chordProgression
      : DEFAULT_CHORD_PROGRESSION;

  const playStep = () => {
    if (
      !audio.ctx ||
      !audio.unlocked ||
      !audio.musicEnabled ||
      audio.localMuted ||
      audio.inHolyMass ||
      audio.inCourtyard
    ) {
      return;
    }
    const chord = progression[audio.chordStep % progression.length];
    audio.chordStep++;
    playOrganChord(audio, chord, AUDIO_ENGINE_CFG.organNoteDurationSec);
  };

  playStep();
  audio.organTimer = setInterval(playStep, AUDIO_ENGINE_CFG.organChordIntervalMs);
}

/**
 * Stops the procedural pipe organ chord loop.
 *
 * @param {object} audio - CathedralAudio instance
 */
export function stopOrganLoop(audio) {
  audio.isPlayingOrgan = false;
  if (audio.organTimer) {
    clearInterval(audio.organTimer);
    audio.organTimer = null;
  }
}
