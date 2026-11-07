/**
 * Throttled, deduplicated background TTS pre-warmer queue so active Mass
 * and Confessional turns are already cached before clients request `/api/tts`.
 *
 * @module src/services/tts/prewarm-queue
 */
'use strict';

const path = require('path');
const {
  MAX_PREWARM_QUEUE_SIZE,
  BOOT_PREWARM_DELAY_MS,
  CORE_CONGREGATION_TEXTS
} = require('../../config/tts-config');
const {
  normalizeCatholicVietnameseForTts,
  normalizeRole,
  normalizePriestStyle
} = require('./text-normalizer');
const {
  buildCacheFilePath,
  isTurnAlreadyCached
} = require('./cache-manager');
const {
  hasInflightSynthesis,
  synthesizeTtsBuffer
} = require('./voice-synthesizer');

let prewarmQueue = [];
const prewarmQueuedPaths = new Set();
let activePrewarmWorkers = 0;
let prewarmStopped = false;
let bootPrewarmTimer = null;

/**
 * Stops the background pre-warmer queue and clears any pending items.
 */
function stopPrewarmQueue() {
  prewarmStopped = true;
  if (bootPrewarmTimer) {
    clearTimeout(bootPrewarmTimer);
    bootPrewarmTimer = null;
  }
  prewarmQueue = [];
  prewarmQueuedPaths.clear();
}

/**
 * Drains the pre-warmer queue with at most 1 background worker at a time.
 */
function pumpPrewarmQueue() {
  if (prewarmStopped || process.env.TTS_PREWARM_ENABLED === '0') return;
  while (activePrewarmWorkers < 1 && prewarmQueue.length > 0) {
    const item = prewarmQueue.shift();
    if (item && item.cachePath) {
      prewarmQueuedPaths.delete(item.cachePath);
    }
    activePrewarmWorkers += 1;
    synthesizeTtsBuffer(item)
      .catch(() => {
        // Ignore background prewarm error
      })
      .finally(() => {
        activePrewarmWorkers -= 1;
        pumpPrewarmQueue();
      });
  }
}

/**
 * Evaluates a single turn for pre-warming and returns a queue item if not already cached/queued.
 *
 * @param {object} turn - Raw turn `{ role, text }`
 * @param {string} normStyle - Canonical priest style
 * @returns {{ text: string, role: string, priestStyle: string, cachePath: string }|null}
 */
function buildPrewarmQueueItem(turn, normStyle) {
  if (!turn || !turn.text) return null;
  const role = normalizeRole(turn.role);
  const spokenText = normalizeCatholicVietnameseForTts(turn.text);
  if (!spokenText) return null;

  const cachePath = buildCacheFilePath(spokenText, role, normStyle);
  const cacheEntryName = path.basename(cachePath);
  if (
    isTurnAlreadyCached(cachePath, cacheEntryName) ||
    prewarmQueuedPaths.has(cachePath) ||
    hasInflightSynthesis(cachePath)
  ) {
    return null;
  }
  prewarmQueuedPaths.add(cachePath);
  return { text: spokenText, role, priestStyle: normStyle, cachePath };
}

/**
 * Enqueues liturgical or confessional dialogue turns for background synthesis pre-warming.
 *
 * @param {Array<{ role?: string, text?: string }>} [turns=[]] - Turns to prewarm
 * @param {string} [priestStyle='warm_baritone'] - Celebrant voice style
 * @param {{ urgent?: boolean }} [options] - Priority options
 */
function prewarmDialogueTurns(turns = [], priestStyle = 'warm_baritone', { urgent = true } = {}) {
  if (prewarmStopped || process.env.TTS_PREWARM_ENABLED === '0') return;
  if (!Array.isArray(turns) || turns.length === 0) return;

  const normStyle = normalizePriestStyle(priestStyle);
  const newItems = [];
  for (const turn of turns) {
    const item = buildPrewarmQueueItem(turn, normStyle);
    if (item) newItems.push(item);
  }
  if (newItems.length === 0) return;

  if (urgent) {
    prewarmQueue = [...newItems, ...prewarmQueue];
  } else {
    prewarmQueue.push(...newItems);
  }
  while (prewarmQueue.length > MAX_PREWARM_QUEUE_SIZE) {
    const dropped = prewarmQueue.pop();
    if (dropped && dropped.cachePath) {
      prewarmQueuedPaths.delete(dropped.cachePath);
    }
  }
  pumpPrewarmQueue();
}

/**
 * Schedules a non-blocking boot pre-warm of recurring Catholic congregation responses.
 */
function scheduleBootPrewarm() {
  if (process.env.TTS_PREWARM_ENABLED === '0') return;
  bootPrewarmTimer = setTimeout(() => {
    bootPrewarmTimer = null;
    prewarmDialogueTurns(
      CORE_CONGREGATION_TEXTS.map((text) => ({ role: 'congregation', text })),
      'warm_baritone',
      { urgent: false }
    );
  }, BOOT_PREWARM_DELAY_MS);
  if (typeof bootPrewarmTimer.unref === 'function') {
    bootPrewarmTimer.unref();
  }
}

scheduleBootPrewarm();

module.exports = {
  prewarmDialogueTurns,
  stopPrewarmQueue
};
