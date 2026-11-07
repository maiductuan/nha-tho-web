/**
 * Anti-repeat CSPRNG liturgical randomizer and congregational hymn slot
 * resolver for Holy Mass celebrations.
 *
 * @module src/services/liturgy/hymn-resolver
 */
'use strict';

const crypto = require('crypto');
const { getTrackFileName, setTrackFileName } = require('../../utils/path-security');
const {
  HYMN_TRACK_PROFILES,
  CONGREGATIONAL_HYMN_POOLS,
  RANDOM_BUCKETS,
  MAX_RANDOM_HISTORY,
  AVOID_POOL_RATIO,
  DEFAULT_SING_SEC,
  HYMN_FADEOUT_SEC,
  DEFAULT_SEEK_SEC,
  DEFAULT_FAST_SING_SEC,
  DEFAULT_STD_SING_SEC,
  DEFAULT_SOLEMN_SING_SEC
} = require('../../config/liturgy-hymns-data');

/** In-memory anti-repeat history buckets persisted across restarts */
const randomHistory = {
  liturgySet: [],
  firstReading: [],
  psalmRefrain: [],
  entrance: [],
  psalm: [],
  offertory: [],
  recessional: []
};

/**
 * Hydrates the anti-repeat randomizer history from a persisted state snapshot.
 *
 * @param {object} saved - Persisted history map
 */
function hydrateMassRandomHistory(saved) {
  if (!saved || typeof saved !== 'object') return;
  for (const bucket of RANDOM_BUCKETS) {
    if (Array.isArray(saved[bucket])) {
      randomHistory[bucket] = saved[bucket]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .slice(-MAX_RANDOM_HISTORY);
    }
  }
}

/**
 * Exports a defensive copy of the current anti-repeat randomizer history.
 *
 * @returns {Record<string, string[]>} Serialized history map
 */
function exportMassRandomHistory() {
  const out = {};
  for (const bucket of RANDOM_BUCKETS) {
    out[bucket] = Array.isArray(randomHistory[bucket])
      ? randomHistory[bucket].slice(-MAX_RANDOM_HISTORY)
      : [];
  }
  return out;
}

/**
 * Filters `available` items to avoid the most recently selected ~55% of the pool.
 *
 * @param {Array<any>} available - Candidate items
 * @param {(item: any) => string} getKey - Key extractor
 * @param {string} bucket - History bucket name
 * @returns {Array<any>} Filtered pool
 */
function filterOutRecentBucketItems(available, getKey, bucket) {
  const hist = randomHistory[bucket];
  if (!bucket || !Array.isArray(hist) || available.length <= 1) return available;

  const avoidCount = Math.min(
    available.length - 1,
    Math.max(1, Math.ceil(available.length * AVOID_POOL_RATIO))
  );
  const recentBlocked = new Set(hist.slice(-avoidCount));
  const freshPool = available.filter((item) => !recentBlocked.has(String(getKey(item) || '')));
  if (freshPool.length > 0) return freshPool;

  const lastKey = hist[hist.length - 1];
  const nonImmediate = available.filter((item) => String(getKey(item) || '') !== lastKey);
  return nonImmediate.length > 0 ? nonImmediate : available;
}

/**
 * Appends `key` to the anti-repeat history bucket while preserving `MAX_RANDOM_HISTORY`.
 *
 * @param {string} bucket - History bucket name
 * @param {string} key - Picked item key
 */
function recordRandomBucketPick(bucket, key) {
  if (!bucket || !key) return;
  const nextHist = (randomHistory[bucket] || []).filter((k) => k !== key);
  nextHist.push(key);
  randomHistory[bucket] = nextHist.slice(-MAX_RANDOM_HISTORY);
}

/**
 * Selects an item using Node's CSPRNG while avoiding recent picks in `bucket`
 * and any keys in `forbiddenKeys`.
 *
 * @param {Array<any>} items - Source candidate list
 * @param {(item: any) => string} getKey - Item key extractor
 * @param {string} bucket - History bucket identifier
 * @param {Set<string>|null} [forbiddenKeys=null] - Keys already used in this session
 * @returns {any|null} Selected item or null if `items` is empty
 */
function pickRandomAvoidingRecent(items, getKey, bucket, forbiddenKeys = null) {
  if (!Array.isArray(items) || items.length === 0) return null;
  if (items.length === 1) {
    recordRandomBucketPick(bucket, String(getKey(items[0]) || ''));
    return items[0];
  }

  const forbidden = forbiddenKeys instanceof Set ? forbiddenKeys : new Set();
  const nonForbidden = items.filter((item) => !forbidden.has(String(getKey(item) || '')));
  const available = nonForbidden.length > 0 ? nonForbidden : items.slice();

  const pool = filterOutRecentBucketItems(available, getKey, bucket);
  const chosenIdx = pool.length === 1 ? 0 : crypto.randomInt(0, pool.length);
  const chosen = pool[chosenIdx];
  recordRandomBucketPick(bucket, String(getKey(chosen) || ''));
  return chosen;
}

/**
 * Strips bracketed category tags and parenthetical choir labels from a hymn title.
 *
 * @param {string} [rawTitle=''] - Raw track title
 * @returns {string} Clean display title
 */
function cleanHymnDisplayTitle(rawTitle = '') {
  return String(rawTitle || '')
    .replace(/^\s*\[[^\]]+\]\s*/g, '')
    .replace(
      /\s*\((?:Thánh\s*Ca\s*Việt|Hát\s*Tập\s*Thể(?:\s*Cộng\s*Đoàn)?|Hợp\s*Ca(?:\s*Cộng\s*Đoàn)?|Top\s*Ca|Hợp\s*Xướng|Đàn\s*Organ)\)\s*$/i,
      ''
    )
    .trim();
}

/**
 * Normalizes a requested Mass pace string to `'fast'`, `'standard'`, or `'solemn'`.
 *
 * @param {string} [pace='standard'] - Requested pace
 * @returns {'fast'|'standard'|'solemn'} Normalized pace key
 */
function normalizePaceKey(pace = 'standard') {
  if (pace === 'fast' || pace === 'compact') return 'fast';
  if (pace === 'solemn') return 'solemn';
  return 'standard';
}

/**
 * Collects candidate track filenames for an auto-selected hymn slot.
 *
 * @param {object} poolMeta - Pool metadata from `CONGREGATIONAL_HYMN_POOLS`
 * @param {Array<object>} playlist - Current parish music playlist
 * @returns {string[]} Candidate track identifiers
 */
function collectAutoSlotCandidates(poolMeta, playlist) {
  const candidateSet = new Set();
  for (const fn of poolMeta.files) {
    const existsInPlaylist =
      playlist.length === 0 || playlist.some((t) => getTrackFileName(t) === fn);
    if (existsInPlaylist) {
      candidateSet.add(fn);
    }
  }
  if (poolMeta.autoTagRegex) {
    for (const track of playlist) {
      const trackFile = getTrackFileName(track);
      const trackTitle = String((track && track.title) || '');
      const matchesTag =
        Boolean(trackFile) &&
        (poolMeta.autoTagRegex.test(trackFile) || poolMeta.autoTagRegex.test(trackTitle));
      if (matchesTag) {
        candidateSet.add(trackFile);
      }
    }
  }
  return candidateSet.size > 0 ? Array.from(candidateSet) : poolMeta.files.slice();
}

/**
 * Finds the matching playlist track record for `candidateFile` or falls back to curated pool.
 *
 * @param {string} candidateFile - Selected track file identifier
 * @param {Array<object>} playlist - Current parish music playlist
 * @param {object} poolMeta - Slot pool configuration
 * @returns {object|null} Resolved track object or null
 */
function findMatchingTrackRecord(candidateFile, playlist, poolMeta) {
  const exact = playlist.find((t) => getTrackFileName(t) === candidateFile);
  if (exact) return exact;
  if (candidateFile && HYMN_TRACK_PROFILES[candidateFile]) {
    return setTrackFileName(
      { title: candidateFile.replace(/\.[^.]+$/, '') },
      candidateFile
    );
  }
  const poolFallback = playlist.find((t) => poolMeta.files.includes(getTrackFileName(t)));
  return poolFallback || playlist[0] || null;
}

/**
 * Resolves the liturgical hymn track, vocal entry offset, and sing duration for a Mass slot.
 *
 * @param {object} params - Slot resolution parameters
 * @returns {object|null} Resolved hymn descriptor or null
 */
function resolveHymnForSlot({
  slot,
  settings = {},
  playlist = [],
  pace = 'standard',
  usedFilesInSession = null
}) {
  const poolMeta = CONGREGATIONAL_HYMN_POOLS[slot];
  if (!poolMeta) return null;

  const rawSetting = String(settings[poolMeta.settingKey] || 'auto').trim();
  const isAuto = !rawSetting || rawSetting === 'auto' || rawSetting === 'random';
  const sessionUsed = usedFilesInSession instanceof Set ? usedFilesInSession : new Set();

  let candidateFile = rawSetting;
  if (isAuto) {
    const list = collectAutoSlotCandidates(poolMeta, playlist);
    candidateFile = pickRandomAvoidingRecent(list, (fn) => fn, slot, sessionUsed) || list[0];
  }

  const found = findMatchingTrackRecord(candidateFile, playlist, poolMeta);
  if (!found) return null;

  const foundFile = getTrackFileName(found);
  sessionUsed.add(foundFile);

  const profile = HYMN_TRACK_PROFILES[foundFile] || {
    seekSec: DEFAULT_SEEK_SEC,
    singDur: {
      fast: DEFAULT_FAST_SING_SEC,
      standard: DEFAULT_STD_SING_SEC,
      solemn: DEFAULT_SOLEMN_SING_SEC
    }
  };
  const paceKey = normalizePaceKey(pace);
  const singDurationSec = profile.singDur[paceKey] || profile.singDur.standard || DEFAULT_SING_SEC;

  const hymnRecord = {
    slot,
    label: poolMeta.label,
    title: found.title,
    cleanTitle: cleanHymnDisplayTitle(found.title),
    seekSec: profile.seekSec,
    singDurationSec,
    fadeOutSec: HYMN_FADEOUT_SEC
  };
  return setTrackFileName(hymnRecord, foundFile);
}

module.exports = {
  hydrateMassRandomHistory,
  exportMassRandomHistory,
  pickRandomAvoidingRecent,
  cleanHymnDisplayTitle,
  normalizePaceKey,
  resolveHymnForSlot
};
