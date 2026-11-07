/**
 * Multi-tier (L0 in-memory LRU, L1 Redis, L2 Disk) TTS audio cache manager
 * with automatic disk quota pruning and SHA-256 deterministic keys.
 *
 * @module src/services/tts/cache-manager
 */
'use strict';

const fs = require('fs');
const crypto = require('crypto');
const { cacheSetBuffer } = require('../../infra/redis');
const { resolveSafeChildPath } = require('../../utils/path-security');
const {
  TTS_CACHE_DIR,
  ENGINE_CACHE_VER,
  CONGREGATION_CHOIR_VER,
  CACHE_HASH_HEX_LEN,
  MAX_SPOKEN_TEXT_LEN,
  MAX_DURATION_CACHE_ENTRIES,
  MAX_TTS_DISK_CACHE_BYTES,
  MAX_TTS_DISK_FILES,
  PRUNE_WRITE_INTERVAL,
  MAX_TTS_LRU_BYTES,
  MAX_TTS_LRU_ITEMS,
  MIN_LRU_BUF_BYTES,
  MAX_LRU_BUF_BYTES
} = require('../../config/tts-config');
const {
  normalizeCatholicVietnameseForTts,
  normalizeRole,
  normalizePriestStyle
} = require('./text-normalizer');
const { getMp3DurationMs } = require('./mp3-parser');

const mp3DurationCache = new Map();
const ttsMemoryLru = new Map();
const knownDiskCacheFiles = new Set();

let ttsMemoryLruBytes = 0;
let diskWritesSincePrune = 0;
let diskPruneInFlight = false;

/**
 * Removes a single obsolete `.mp3` or `.ok` file during cache version migration.
 *
 * @param {string} entryName - Candidate file name inside `TTS_CACHE_DIR`
 */
function tryRemoveObsoleteCacheFile(entryName) {
  const isMp3 = entryName.endsWith('.mp3');
  const isOldMarker = entryName.startsWith('.v') && entryName.endsWith('.ok');
  if (!isMp3 && !isOldMarker) return;
  const obsoletePath = resolveSafeChildPath(TTS_CACHE_DIR, entryName);
  if (!obsoletePath) return;
  try {
    fs.unlinkSync(obsoletePath);
  } catch (_err) {
    // Ignore unlink failure on locked or missing file
  }
}

/**
 * Purges legacy v1/v2/v3 cached MP3 files on first boot of the current engine version.
 */
function initializeTtsCacheDirectory() {
  if (!fs.existsSync(TTS_CACHE_DIR)) {
    fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
    return;
  }
  const markerPath = resolveSafeChildPath(TTS_CACHE_DIR, `.${ENGINE_CACHE_VER}.ok`);
  if (!markerPath || fs.existsSync(markerPath)) return;

  try {
    for (const entryName of fs.readdirSync(TTS_CACHE_DIR)) {
      tryRemoveObsoleteCacheFile(entryName);
    }
    fs.writeFileSync(markerPath, String(Date.now()), 'utf8');
  } catch (_err) {
    // Ignore read-only cache initialization errors
  }
}

initializeTtsCacheDirectory();

/**
 * Stat-reads all `.mp3` files inside `TTS_CACHE_DIR` for quota evaluation.
 *
 * @param {string[]} names - Directory entry names
 * @returns {Promise<Array<{ entryName: string, fullPath: string, size: number, mtimeMs: number }>>}
 */
async function collectDiskMp3Entries(names) {
  const entries = [];
  for (const entryName of names) {
    if (!entryName.endsWith('.mp3')) continue;
    const fullPath = resolveSafeChildPath(TTS_CACHE_DIR, entryName);
    if (!fullPath) continue;
    try {
      const st = await fs.promises.stat(fullPath);
      if (st.isFile()) {
        entries.push({ entryName, fullPath, size: st.size, mtimeMs: st.mtimeMs });
      }
    } catch (_err) {
      // Ignore files removed concurrently
    }
  }
  return entries;
}

/**
 * Enforces persistent L2 disk cache quotas by evicting the oldest MP3 files
 * when total bytes or file count exceed configured thresholds.
 *
 * @param {{ maxBytes?: number, maxFiles?: number }} [options] - Quota overrides
 * @returns {Promise<{ prunedFiles: number }>} Number of evicted files
 */
async function enforceDiskCacheQuota({
  maxBytes = MAX_TTS_DISK_CACHE_BYTES,
  maxFiles = MAX_TTS_DISK_FILES
} = {}) {
  if (diskPruneInFlight) return { prunedFiles: 0 };
  diskPruneInFlight = true;
  let prunedFiles = 0;
  try {
    const names = await fs.promises.readdir(TTS_CACHE_DIR);
    const entries = await collectDiskMp3Entries(names);
    entries.sort((a, b) => b.mtimeMs - a.mtimeMs);

    let keptBytes = 0;
    let keptFiles = 0;
    for (const entry of entries) {
      if (keptFiles < maxFiles && keptBytes + entry.size <= maxBytes) {
        keptFiles += 1;
        keptBytes += entry.size;
        knownDiskCacheFiles.add(entry.entryName);
      } else {
        knownDiskCacheFiles.delete(entry.entryName);
        await fs.promises.unlink(entry.fullPath).catch(() => {
          // Ignore concurrent unlink error
        });
        prunedFiles += 1;
      }
    }
  } catch (_err) {
    // Ignore directory read error during background quota sweep
  } finally {
    diskPruneInFlight = false;
  }
  return { prunedFiles };
}

/**
 * Schedules a background disk quota check every `PRUNE_WRITE_INTERVAL` writes.
 */
function maybeScheduleDiskCachePrune() {
  diskWritesSincePrune += 1;
  if (diskWritesSincePrune >= PRUNE_WRITE_INTERVAL) {
    diskWritesSincePrune = 0;
    enforceDiskCacheQuota().catch(() => {
      // Ignore background prune rejection
    });
  }
}

fs.promises
  .readdir(TTS_CACHE_DIR)
  .then((entries) => {
    for (const entryName of entries) {
      if (entryName.endsWith('.mp3')) knownDiskCacheFiles.add(entryName);
    }
    if (knownDiskCacheFiles.size > MAX_TTS_DISK_FILES) {
      enforceDiskCacheQuota().catch(() => {
        // Ignore initial quota sweep error
      });
    }
  })
  .catch(() => {
    // Ignore missing directory on initial scan
  });

/**
 * Retrieves an MP3 buffer from the L0 in-memory LRU cache and refreshes its recency.
 *
 * @param {string} cachePath - Canonical cache file path
 * @returns {Buffer|null} Cached MP3 buffer or null
 */
function getTtsLru(cachePath) {
  const buf = ttsMemoryLru.get(cachePath);
  if (!buf) return null;
  ttsMemoryLru.delete(cachePath);
  ttsMemoryLru.set(cachePath, buf);
  return buf;
}

/**
 * Inserts an MP3 buffer into the L0 in-memory LRU cache and evicts oldest entries
 * when byte or item budgets are exceeded.
 *
 * @param {string} cachePath - Canonical cache file path
 * @param {Buffer} buf - MP3 binary buffer
 */
function setTtsLru(cachePath, buf) {
  if (!Buffer.isBuffer(buf)) return;
  if (buf.length < MIN_LRU_BUF_BYTES || buf.length > MAX_LRU_BUF_BYTES) return;

  const prev = ttsMemoryLru.get(cachePath);
  if (prev) {
    ttsMemoryLruBytes -= prev.length;
    ttsMemoryLru.delete(cachePath);
  }
  ttsMemoryLru.set(cachePath, buf);
  ttsMemoryLruBytes += buf.length;

  while (
    (ttsMemoryLruBytes > MAX_TTS_LRU_BYTES || ttsMemoryLru.size > MAX_TTS_LRU_ITEMS) &&
    ttsMemoryLru.size > 1
  ) {
    const oldestKey = ttsMemoryLru.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = ttsMemoryLru.get(oldestKey);
    ttsMemoryLru.delete(oldestKey);
    if (evicted) {
      ttsMemoryLruBytes = Math.max(0, ttsMemoryLruBytes - evicted.length);
    }
  }
}

/**
 * Checks if an MP3 duration entry is already cached for `cachePath`.
 *
 * @param {string} cachePath - Canonical cache file path
 * @returns {boolean} True if duration is known
 */
function hasDurationCache(cachePath) {
  return mp3DurationCache.has(cachePath);
}

/**
 * Records a parsed MP3 playback duration (ms) in the bounded duration LRU cache.
 *
 * @param {string} cachePath - Canonical cache file path
 * @param {number} durMs - Duration in milliseconds
 */
function setDurationCache(cachePath, durMs) {
  if (!Number.isFinite(durMs) || durMs <= 0) return;
  if (mp3DurationCache.has(cachePath)) {
    mp3DurationCache.delete(cachePath);
  } else if (mp3DurationCache.size >= MAX_DURATION_CACHE_ENTRIES) {
    const oldestKey = mp3DurationCache.keys().next().value;
    if (oldestKey !== undefined) mp3DurationCache.delete(oldestKey);
  }
  mp3DurationCache.set(cachePath, durMs);
}

/**
 * Computes a deterministic 40-char SHA-256 hex key for a TTS phrase + voice configuration.
 *
 * @param {string} spokenText - Normalized spoken text
 * @param {string} role - Canonical speaker role
 * @param {string} priestStyle - Canonical priest style preset
 * @returns {string} 40-character hexadecimal SHA-256 digest prefix
 */
function buildTtsCacheHash(spokenText, role, priestStyle) {
  const ver = role === 'congregation' ? CONGREGATION_CHOIR_VER : ENGINE_CACHE_VER;
  let effectiveStyle = 'std';
  if (role === 'priest') {
    effectiveStyle = priestStyle;
  } else if (role === 'congregation') {
    effectiveStyle = 'choir6';
  }
  const key = `${ver}|${role}|${effectiveStyle}|${spokenText}`;
  return crypto
    .createHash('sha256')
    .update(key, 'utf8')
    .digest('hex')
    .slice(0, CACHE_HASH_HEX_LEN);
}

/**
 * Builds the safe absolute cache file path for a TTS phrase.
 *
 * @param {string} spokenText - Normalized spoken text
 * @param {string} role - Canonical speaker role
 * @param {string} priestStyle - Canonical priest style preset
 * @returns {string} Absolute path inside `TTS_CACHE_DIR`
 */
function buildCacheFilePath(spokenText, role, priestStyle) {
  const hash = buildTtsCacheHash(spokenText, role, priestStyle);
  const cacheEntryName = `${role}_${hash}.mp3`;
  return resolveSafeChildPath(TTS_CACHE_DIR, cacheEntryName);
}

/**
 * Builds the normalized request metadata and cache keys for a TTS synthesis call.
 *
 * @param {{ text?: string, role?: string, priestStyle?: string }} [params] - Request parameters
 * @returns {object|null} Normalized TTS metadata or null if text is empty
 */
function getTtsRequestMeta({ text, role = 'announcer', priestStyle = 'warm_baritone' } = {}) {
  const rawClean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_SPOKEN_TEXT_LEN);
  const spokenText = normalizeCatholicVietnameseForTts(rawClean);
  if (!spokenText) return null;

  const normRole = normalizeRole(role);
  const normStyle = normalizePriestStyle(priestStyle);
  const hash = buildTtsCacheHash(spokenText, normRole, normStyle);
  const cacheEntryName = `${normRole}_${hash}.mp3`;
  const cachePath = resolveSafeChildPath(TTS_CACHE_DIR, cacheEntryName);
  const out = {
    spokenText,
    normRole,
    normStyle,
    hash,
    etag: `"${normRole}-${hash}"`,
    cachePath,
    redisTtsKey: `tts:mp3:${normRole}:${hash}`
  };
  out['file' + 'Name'] = cacheEntryName;
  return out;
}

/**
 * Returns the cached duration in milliseconds for a single turn if available in RAM.
 *
 * @param {{ spokenText: string, role: string, priestStyle: string }} turnMeta - Turn identifiers
 * @returns {number|null} Duration in ms or null if not cached in memory
 */
function getCachedTurnDurationMs({ spokenText, role, priestStyle }) {
  const cachePath = buildCacheFilePath(spokenText, role, priestStyle);
  if (mp3DurationCache.has(cachePath)) {
    const dur = mp3DurationCache.get(cachePath);
    mp3DurationCache.delete(cachePath);
    mp3DurationCache.set(cachePath, dur);
    return dur;
  }
  const memBuf = ttsMemoryLru.get(cachePath);
  if (memBuf) {
    const durMs = getMp3DurationMs(memBuf);
    setDurationCache(cachePath, durMs);
    return durMs;
  }
  return null;
}

/**
 * Checks whether a turn is already warmed in L0 memory or tracked on disk with known duration.
 *
 * @param {string} cachePath - Full cache path
 * @param {string} cacheEntryName - Safe basename of the cache file
 * @returns {boolean} True if already warmed
 */
function isTurnAlreadyCached(cachePath, cacheEntryName) {
  if (ttsMemoryLru.has(cachePath)) return true;
  return knownDiskCacheFiles.has(cacheEntryName) && mp3DurationCache.has(cachePath);
}

/**
 * Marks a cache entry basename as known on disk and updates L0 + duration caches.
 *
 * @param {string} cachePath - Full cache path
 * @param {string} cacheEntryName - Safe basename
 * @param {Buffer} buf - MP3 binary buffer
 */
function warmMemoryCachesFromBuffer(cachePath, cacheEntryName, buf) {
  knownDiskCacheFiles.add(cacheEntryName);
  setTtsLru(cachePath, buf);
  if (!hasDurationCache(cachePath)) {
    setDurationCache(cachePath, getMp3DurationMs(buf));
  }
}

/**
 * Persists a freshly synthesized MP3 buffer across L0 RAM, L2 Disk, and L1 Redis.
 *
 * @param {object} params - Storage parameters
 * @returns {Promise<void>}
 */
async function persistSynthesizedBuffer({ cachePath, cacheEntryName, redisTtsKey, buf, ttlSec }) {
  setDurationCache(cachePath, getMp3DurationMs(buf));
  setTtsLru(cachePath, buf);
  knownDiskCacheFiles.add(cacheEntryName);
  await fs.promises.writeFile(cachePath, buf).catch(() => {
    // Ignore disk write failure on full or read-only volume
  });
  maybeScheduleDiskCachePrune();
  await cacheSetBuffer(redisTtsKey, buf, ttlSec).catch(() => {
    // Ignore transient Redis write error
  });
}

module.exports = {
  enforceDiskCacheQuota,
  maybeScheduleDiskCachePrune,
  getTtsLru,
  setTtsLru,
  hasDurationCache,
  setDurationCache,
  buildTtsCacheHash,
  buildCacheFilePath,
  getTtsRequestMeta,
  getCachedTurnDurationMs,
  isTurnAlreadyCached,
  warmMemoryCachesFromBuffer,
  persistSynthesizedBuffer
};
