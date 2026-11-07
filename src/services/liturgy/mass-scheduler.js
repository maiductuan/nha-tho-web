/**
 * Step duration estimation calibrated to Vietnamese Neural TTS syllable cadence
 * and sung congregational hymn profiles.
 *
 * @module src/services/liturgy/mass-scheduler
 */
'use strict';

const {
  DEFAULT_SING_SEC,
  HYMN_FADE_AND_SILENCE_SEC
} = require('../../config/liturgy-hymns-data');
const { normalizePaceKey } = require('./hymn-resolver');

/** Timing constants for silent reading and Vietnamese Neural TTS cadence */
const MS_PER_SEC = 1000;
const FAST_PACE_MULT = 0.65;
const SOLEMN_PACE_MULT = 1.3;
const STD_PACE_MULT = 1.0;
const WORDS_PER_READ_SEC = 4.8;
const READ_BASE_PAD_SEC = 5;
const MIN_READ_SEC = 12;
const LECTOR_SYLLABLES_PER_SEC = 4.25;
const CHOIR_SYLLABLES_PER_SEC = 3.85;
const PRIEST_SYLLABLES_PER_SEC = 4.05;
const MAJOR_PUNC_PAUSE_MS = 420;
const MINOR_PUNC_PAUSE_MS = 180;
const TURN_BASE_PAD_MS = 260;
const DIFF_ROLE_GAP_MS = 360;
const SAME_ROLE_GAP_MS = 480;
const TURN_END_OVERHEAD_MS = 55;
const MIN_INIT_WAIT_MS = 250;
const POST_HYMN_WAIT_MS = 1800;
const DEFAULT_STEP_WAIT_MS = 450;
const STEP_TAIL_PAD_MS = 2100;
const MIN_STEP_DURATION_MS = 6500;

/**
 * Counts whitespace-separated words in a Vietnamese text string.
 *
 * @param {string} [text=''] - Input string
 * @returns {number} Word count
 */
function countWords(text = '') {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Returns the speaking rate (syllables per second) for a given liturgical role.
 *
 * @param {string} role - Speaker role (`'lector'`, `'congregation'`, `'priest'`)
 * @returns {number} Syllables per second
 */
function getRoleSyllablesPerSec(role) {
  if (role === 'lector') return LECTOR_SYLLABLES_PER_SEC;
  if (role === 'congregation') return CHOIR_SYLLABLES_PER_SEC;
  return PRIEST_SYLLABLES_PER_SEC;
}

/**
 * Estimates the spoken duration in milliseconds for a single dialogue turn.
 *
 * @param {object} turn - Dialogue turn (`{ role, text }`)
 * @param {string|null} nextRole - Role of the following turn, or null if last turn
 * @returns {number} Estimated milliseconds for this turn plus inter-turn pause
 */
function estimateSingleTurnSpeechMs(turn, nextRole) {
  const txt = String((turn && turn.text) || '').trim();
  const words = countWords(txt);
  const majorPunc = (txt.match(/[.!?;:]/g) || []).length;
  const minorPunc = (txt.match(/[,]/g) || []).length;
  const role = (turn && turn.role) || 'priest';
  const syllablesPerSec = getRoleSyllablesPerSec(role);

  let ms =
    (words / syllablesPerSec) * MS_PER_SEC +
    majorPunc * MAJOR_PUNC_PAUSE_MS +
    minorPunc * MINOR_PUNC_PAUSE_MS +
    TURN_BASE_PAD_MS +
    TURN_END_OVERHEAD_MS;

  if (nextRole !== null) {
    ms += nextRole !== role ? DIFF_ROLE_GAP_MS : SAME_ROLE_GAP_MS;
  }
  return ms;
}

/**
 * Computes a realistic step duration in milliseconds so spoken readings/prayers
 * and sung hymns never feel rushed or leave dead-silence gaps.
 *
 * @param {object} rite - Rite step definition
 * @param {{ pace?: string, voiceEnabled?: boolean, prevWasHymn?: boolean }} [options] - Timing options
 * @returns {number} Estimated duration in milliseconds
 */
function estimateStepDurationMs(
  rite,
  { pace = 'standard', voiceEnabled = true, prevWasHymn = false } = {}
) {
  const paceKey = normalizePaceKey(pace);

  if (rite.hymnSlot && rite.resolvedHymn) {
    const singSec = Number(rite.resolvedHymn.singDurationSec) || DEFAULT_SING_SEC;
    return Math.round((singSec + HYMN_FADE_AND_SILENCE_SEC) * MS_PER_SEC);
  }

  const turns = Array.isArray(rite.dialogue) ? rite.dialogue : [];
  const totalWords = turns.reduce((acc, t) => acc + countWords(t.text), 0);

  if (!voiceEnabled || turns.length === 0) {
    let mult = STD_PACE_MULT;
    if (paceKey === 'fast') mult = FAST_PACE_MULT;
    else if (paceKey === 'solemn') mult = SOLEMN_PACE_MULT;
    const readSec = Math.max(
      MIN_READ_SEC,
      Math.round((totalWords / WORDS_PER_READ_SEC + READ_BASE_PAD_SEC) * mult)
    );
    return readSec * MS_PER_SEC;
  }

  let speechMs = 0;
  for (let i = 0; i < turns.length; i++) {
    const nextRole =
      i < turns.length - 1 ? (turns[i + 1] && turns[i + 1].role) || 'priest' : null;
    speechMs += estimateSingleTurnSpeechMs(turns[i], nextRole);
  }

  const rawPostHymn = Number(rite.postHymnDelayMs) || DEFAULT_STEP_WAIT_MS;
  const baseWait = prevWasHymn ? Math.max(POST_HYMN_WAIT_MS, rawPostHymn) : rawPostHymn;
  const initialWaitMs = Math.max(MIN_INIT_WAIT_MS, baseWait);

  return Math.max(MIN_STEP_DURATION_MS, Math.round(initialWaitMs + speechMs + STEP_TAIL_PAD_MS));
}

module.exports = {
  countWords,
  estimateStepDurationMs
};
