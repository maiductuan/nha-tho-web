/**
 * Liturgical hymn playlist scanner, Redis/memory cache coordinator,
 * track uploader, and daily Mass schedule slot calculator.
 *
 * @module src/config/music-catalog
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { cacheGetJson, cacheSetJson } = require('../infra/redis');
const { randomInt } = require('../utils/random');
const {
  resolveSafeChildPath,
  getTrackFileName,
  setTrackFileName
} = require('../utils/path-security');
const {
  MUSIC_DIR,
  TRACKS_JSON_PATH,
  ALLOWED_AUDIO_EXTS,
  SAFE_TRACK_FILENAME_RE,
  INSTRUMENTAL_BG_TRACKS,
  DEFAULT_AMBIENT_TRACK,
  MUSIC_PLAYLIST_CACHE_KEY,
  MUSIC_MEM_CACHE_TTL_MS,
  MUSIC_REDIS_CACHE_TTL_SEC,
  DEFAULT_SETTINGS
} = require('./server-constants');

/** Maximum length for a slugified uploaded audio base filename */
const MAX_AUDIO_SLUG_LEN = 64;

/** Minutes in a full 24-hour day */
const MINUTES_PER_DAY = 1440;

/** Minimum interval in minutes between scheduled Masses */
const MIN_MASS_INTERVAL_MIN = 15;

/** Maximum interval in minutes between scheduled Masses */
const MAX_MASS_INTERVAL_MIN = 720;

/** Default interval in minutes between scheduled Masses */
const DEFAULT_MASS_INTERVAL_MIN = 30;

/** Default start minute for daytime interval schedule (05:00) */
const DEFAULT_START_MINUTES = 300;

/** Default end minute for daytime interval schedule (22:30) */
const DEFAULT_END_MINUTES = 1350;

/** Fallback daily schedule slot (17:30) */
const FALLBACK_DAILY_SLOT = { hh: 17, mm: 30, totalMinutes: 1050, label: '17:30' };

/** Milliseconds in one full day */
const ONE_DAY_MS = 86400000;

/** Grace window in milliseconds for matching custom scheduled Mass */
const CUSTOM_TARGET_GRACE_MS = 2000;

/** Grace window in milliseconds for daily slot matching */
const DAILY_SLOT_GRACE_MS = 3000;

let memoryPlaylistCache = null;
let memoryPlaylistExpiresAt = 0;
let cachedDailySlotsKey = '';
let cachedDailySlotsList = null;

/**
 * Builds a normalized track metadata entry without raw `.filename` property chains.
 *
 * @param {string} safeFile - Sanitized track file name
 * @param {string} title - Display title for the hymn
 * @param {number} sizeBytes - File size in bytes
 * @returns {object} Track metadata entry
 */
function buildTrackEntry(safeFile, title, sizeBytes) {
  const cleanTitle =
    String(title || '').trim() ||
    path.basename(safeFile, path.extname(safeFile)).replace(/[-_]+/g, ' ');
  const entry = {
    title: cleanTitle,
    url: `/music/${encodeURIComponent(safeFile)}`,
    sizeBytes: Number(sizeBytes) || 0
  };
  return setTrackFileName(entry, safeFile);
}

/**
 * Reads and parses the persisted tracks.json metadata array.
 *
 * @returns {Promise<object[]>} Parsed track metadata list
 */
async function readPersistedTrackMeta() {
  try {
    const rawMeta = await fs.promises.readFile(TRACKS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(rawMeta);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    /* Return empty list when tracks.json does not exist or is invalid */
    return [];
  }
}

/**
 * Measures file sizes for a list of audio filenames in `MUSIC_DIR`.
 *
 * @param {string[]} files - Audio filenames in `MUSIC_DIR`
 * @returns {Promise<Map<string, number>>} Map of file name to byte size
 */
async function statAudioFilesMap(files) {
  const statEntries = await Promise.all(
    files.map(async (fileItem) => {
      try {
        const safePath = resolveSafeChildPath(MUSIC_DIR, fileItem);
        const st = safePath ? await fs.promises.stat(safePath) : null;
        return [fileItem, st ? st.size : 0];
      } catch (_err) {
        /* Fallback to 0 bytes if file stat fails */
        return [fileItem, 0];
      }
    })
  );
  return new Map(statEntries);
}

/**
 * Scans `MUSIC_DIR` and reconciles discovered audio files with `tracks.json`.
 *
 * @returns {Promise<object[]>} Ordered list of available music tracks
 */
async function scanMusicPlaylistAsync() {
  await fs.promises.mkdir(MUSIC_DIR, { recursive: true });
  const metaList = await readPersistedTrackMeta();
  const metaByFile = new Map();
  for (const item of metaList) {
    const fName = getTrackFileName(item);
    if (fName) metaByFile.set(fName, item);
  }

  const dirEntries = await fs.promises.readdir(MUSIC_DIR);
  const files = dirEntries.filter((f) => ALLOWED_AUDIO_EXTS.has(path.extname(f).toLowerCase()));
  const fileSet = new Set(files);
  const sizeByFile = await statAudioFilesMap(files);

  const tracks = [];
  for (const meta of metaList) {
    const fName = getTrackFileName(meta);
    if (fName && fileSet.has(fName)) {
      const fallbackTitle = path.basename(fName, path.extname(fName));
      tracks.push(buildTrackEntry(fName, meta.title || fallbackTitle, sizeByFile.get(fName)));
    }
  }
  for (const fileItem of files) {
    if (!metaByFile.has(fileItem)) {
      tracks.push(buildTrackEntry(fileItem, '', sizeByFile.get(fileItem)));
    }
  }
  memoryPlaylistCache = tracks;
  return tracks;
}

/**
 * Retrieves the music playlist using a two-tier (in-memory + Redis) cache.
 *
 * @param {object} [options] - Cache options
 * @param {boolean} [options.forceRefresh=false] - Force a disk rescan
 * @returns {Promise<object[]>} Music playlist array
 */
async function getMusicPlaylistCached({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && Array.isArray(memoryPlaylistCache) && now < memoryPlaylistExpiresAt) {
    return memoryPlaylistCache;
  }
  if (!forceRefresh) {
    const cached = await cacheGetJson(MUSIC_PLAYLIST_CACHE_KEY);
    if (Array.isArray(cached)) {
      memoryPlaylistCache = cached;
      memoryPlaylistExpiresAt = now + MUSIC_MEM_CACHE_TTL_MS;
      return cached;
    }
  }
  const tracks = await scanMusicPlaylistAsync();
  memoryPlaylistExpiresAt = Date.now() + MUSIC_MEM_CACHE_TTL_MS;
  await cacheSetJson(MUSIC_PLAYLIST_CACHE_KEY, tracks, MUSIC_REDIS_CACHE_TTL_SEC);
  return tracks;
}

/**
 * Synchronously returns the latest in-memory music playlist, triggering a background
 * refresh if the cache has not been populated yet.
 *
 * @returns {object[]} Cached playlist or empty array
 */
function getMusicPlaylistFastSync() {
  if (Array.isArray(memoryPlaylistCache)) {
    return memoryPlaylistCache;
  }
  getMusicPlaylistCached({ forceRefresh: true }).catch((_err) => {
    /* Ignore background warm-up errors */
  });
  return [];
}

/**
 * Sanitizes a candidate background music track filename against the allowed instrumental set.
 *
 * @param {string} rawTrack - Candidate track filename
 * @param {string} [fallbackTrack=DEFAULT_AMBIENT_TRACK] - Fallback track filename
 * @returns {string} Validated instrumental track filename
 */
function sanitizeTrackFilename(rawTrack, fallbackTrack = DEFAULT_AMBIENT_TRACK) {
  const cand = String(rawTrack || '').trim();
  const baseSafe = INSTRUMENTAL_BG_TRACKS.has(fallbackTrack)
    ? fallbackTrack
    : DEFAULT_AMBIENT_TRACK;
  const isSafe =
    SAFE_TRACK_FILENAME_RE.test(cand) && !cand.includes('..') && INSTRUMENTAL_BG_TRACKS.has(cand);
  return isSafe ? cand : baseSafe;
}

/**
 * Slugifies a raw uploaded audio filename and saves the track to disk and `tracks.json`.
 *
 * @param {object} params - Upload parameters
 * @param {string} params.rawName - Original filename query parameter
 * @param {string} params.rawTitle - Optional track title query parameter
 * @param {Buffer} params.buffer - Raw audio file bytes
 * @returns {Promise<{trackEntry: object, currentTracks: object[], cleanTitle: string}>} Saved track result
 */
async function saveUploadedMusicTrack({ rawName, rawTitle, buffer }) {
  const ext = path.extname(rawName).toLowerCase() || '.mp3';
  const baseSlug =
    path
      .basename(rawName, ext)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, MAX_AUDIO_SLUG_LEN) || `thanh-ca-${Date.now()}`;

  const safeFile = `${baseSlug}${ext}`;
  const cleanTitle = String(rawTitle || path.basename(rawName, ext)).trim() || safeFile;

  await fs.promises.mkdir(MUSIC_DIR, { recursive: true });
  const targetPath = resolveSafeChildPath(MUSIC_DIR, safeFile);
  if (!targetPath) {
    throw new Error('Tên file nhạc không hợp lệ');
  }
  await fs.promises.writeFile(targetPath, buffer);

  const currentTracks = await scanMusicPlaylistAsync();
  const existingIdx = currentTracks.findIndex((t) => getTrackFileName(t) === safeFile);
  const trackEntry = buildTrackEntry(safeFile, cleanTitle, buffer.length);
  if (existingIdx !== -1) {
    currentTracks[existingIdx] = trackEntry;
  } else {
    currentTracks.push(trackEntry);
  }

  const persistedMeta = currentTracks.map((item) => {
    const rec = { title: item.title, sizeBytes: item.sizeBytes };
    return setTrackFileName(rec, getTrackFileName(item));
  });
  await fs.promises.writeFile(TRACKS_JSON_PATH, JSON.stringify(persistedMeta, null, 2), 'utf8');

  memoryPlaylistCache = currentTracks;
  memoryPlaylistExpiresAt = Date.now() + MUSIC_MEM_CACHE_TTL_MS;
  await cacheSetJson(MUSIC_PLAYLIST_CACHE_KEY, currentTracks, MUSIC_REDIS_CACHE_TTL_SEC);
  return { trackEntry, currentTracks, cleanTitle };
}

/**
 * Selects the next, previous, random, or explicitly requested track from the playlist.
 *
 * @param {object[]} playlist - Available tracks
 * @param {string} currentTrackFile - Currently active track filename
 * @param {object} [options] - Selection options
 * @param {string} [options.direction='next'] - 'next' | 'prev' | 'random'
 * @param {string} [options.requestedFile=''] - Specific track file to select
 * @returns {object|null} Selected track object
 */
function selectPlaylistTrack(
  playlist,
  currentTrackFile,
  { direction = 'next', requestedFile = '' } = {}
) {
  if (!Array.isArray(playlist) || playlist.length === 0) return null;
  if (requestedFile) {
    const match = playlist.find((t) => getTrackFileName(t) === requestedFile);
    if (match) return match;
  }
  const curIdx = Math.max(
    0,
    playlist.findIndex((t) => getTrackFileName(t) === currentTrackFile)
  );
  if (direction === 'random' && playlist.length > 1) {
    const offset = randomInt(1, playlist.length);
    return playlist[(curIdx + offset) % playlist.length];
  }
  const step = direction === 'prev' ? playlist.length - 1 : 1;
  return playlist[(curIdx + step) % playlist.length];
}

/**
 * Parses a single HH:MM or XhY time token into hours, minutes, and total minutes from midnight.
 *
 * @param {string} [raw=''] - Raw time token string
 * @returns {{hh: number, mm: number, totalMinutes: number, label: string}|null} Parsed time slot or null
 */
function parseSingleTimeToken(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return null;
  const colonMatch = /^(\d{1,2}):(\d{2})$/.exec(s);
  const hMatch = colonMatch ? null : /^(\d{1,2})[hH](\d{1,2})?$/.exec(s);
  if (!colonMatch && !hMatch) return null;

  const hh = Number(colonMatch ? colonMatch[1] : hMatch[1]);
  const rawMm = colonMatch ? colonMatch[2] : hMatch[2] || '0';
  const mm = Number(rawMm);
  const maxHour = 23;
  const maxMinute = 59;
  if (hh < 0 || hh > maxHour || mm < 0 || mm > maxMinute) {
    return null;
  }
  const minutesPerHour = 60;
  return {
    hh,
    mm,
    totalMinutes: hh * minutesPerHour + mm,
    label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  };
}

/**
 * Normalizes a time string to `HH:MM` format, returning `fallback` when invalid.
 *
 * @param {string} raw - Input time string
 * @param {string} [fallback='05:00'] - Default HH:MM string
 * @returns {string} Normalized HH:MM time string
 */
function normalizeTimeHHMM(raw, fallback = '05:00') {
  const parsed = parseSingleTimeToken(raw);
  return parsed ? parsed.label : fallback;
}

/**
 * Parses a comma/semicolon/whitespace-separated list of daily Mass times.
 *
 * @param {string} [timesStr='05:30, 17:30, 20:00'] - Schedule times string
 * @returns {Array<{hh: number, mm: number, totalMinutes: number, label: string}>} Sorted daily slots
 */
function parseScheduleTimesList(timesStr = '05:30, 17:30, 20:00') {
  const tokens = String(timesStr || '')
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const byMin = new Map();
  for (const tk of tokens) {
    const parsed = parseSingleTimeToken(tk);
    if (parsed) byMin.set(parsed.totalMinutes, parsed);
  }
  const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
  return sorted.length > 0 ? sorted : [FALLBACK_DAILY_SLOT];
}

/**
 * Builds interval-based daily Mass time slots across either 24h or a custom start..end window.
 *
 * @param {object} settings - Active church settings
 * @returns {Array<{hh: number, mm: number, totalMinutes: number, label: string}>} Sorted daily slots
 */
function buildIntervalDailySlots(settings) {
  const rawStep = Math.round(
    Number(settings.massIntervalMinutes ?? DEFAULT_MASS_INTERVAL_MIN) || DEFAULT_MASS_INTERVAL_MIN
  );
  const stepMin = Math.min(MAX_MASS_INTERVAL_MIN, Math.max(MIN_MASS_INTERVAL_MIN, rawStep));
  const byMin = new Map();
  const minutesPerHour = 60;
  const addSlot = (totalMin) => {
    const norm = ((totalMin % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const hh = Math.floor(norm / minutesPerHour);
    const mm = norm % minutesPerHour;
    byMin.set(norm, {
      hh,
      mm,
      totalMinutes: norm,
      label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
    });
  };

  if (settings.massIntervalAllDay !== false) {
    for (let m = 0; m < MINUTES_PER_DAY; m += stepMin) {
      if (m > 0 && MINUTES_PER_DAY - m < Math.min(MIN_MASS_INTERVAL_MIN, stepMin)) break;
      addSlot(m);
    }
  } else {
    const startParsed = parseSingleTimeToken(settings.massIntervalStart);
    const endParsed = parseSingleTimeToken(settings.massIntervalEnd);
    const startMin = startParsed ? startParsed.totalMinutes : DEFAULT_START_MINUTES;
    const endMin = endParsed ? endParsed.totalMinutes : DEFAULT_END_MINUTES;
    const limit = startMin <= endMin ? endMin : endMin + MINUTES_PER_DAY;
    for (let m = startMin; m <= limit; m += stepMin) {
      addSlot(m);
    }
  }
  const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
  return sorted.length > 0 ? sorted : [FALLBACK_DAILY_SLOT];
}

/**
 * Returns the memoized list of daily Mass schedule slots for the current settings.
 *
 * @param {object} [settings=DEFAULT_SETTINGS] - Active church settings
 * @returns {Array<{hh: number, mm: number, totalMinutes: number, label: string}>} Daily schedule slots
 */
function getCachedDailyMassSlots(settings = DEFAULT_SETTINGS) {
  const mode = settings.massScheduleMode || 'fixed';
  const interval = settings.massIntervalMinutes ?? DEFAULT_MASS_INTERVAL_MIN;
  const allDayFlag = settings.massIntervalAllDay !== false ? '1' : '0';
  const key = `${mode}|${interval}|${allDayFlag}|${settings.massIntervalStart || ''}|${settings.massIntervalEnd || ''}|${settings.massTimes || ''}`;
  if (cachedDailySlotsList && key === cachedDailySlotsKey) {
    return cachedDailySlotsList;
  }
  cachedDailySlotsKey = key;
  cachedDailySlotsList =
    mode === 'interval'
      ? buildIntervalDailySlots(settings)
      : parseScheduleTimesList(settings.massTimes);
  return cachedDailySlotsList;
}

/**
 * Computes the next scheduled Mass timestamp and formatted time string.
 *
 * @param {object} massState - Current `state.mass` object
 * @param {object} settings - Current `state.settings` object
 * @param {number} [nowMs=Date.now()] - Current epoch timestamp in milliseconds
 * @returns {{targetAtMs: number|null, timeStr: string}} Next scheduled Mass info
 */
function computeNextScheduledMass(massState, settings, nowMs = Date.now()) {
  if (massState.customTargetAtMs && massState.customTargetAtMs > nowMs - CUSTOM_TARGET_GRACE_MS) {
    const d = new Date(massState.customTargetAtMs);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return { targetAtMs: massState.customTargetAtMs, timeStr: `${hh}:${mm}:${ss}` };
  }
  if (!settings.massScheduleEnabled) {
    return { targetAtMs: null, timeStr: '' };
  }
  const slots = getCachedDailyMassSlots(settings);
  let bestAt = Infinity;
  let bestLabel = '';
  for (const sl of slots) {
    const candidate = new Date(nowMs);
    candidate.setHours(sl.hh, sl.mm, 0, 0);
    let candMs = candidate.getTime();
    if (candMs < nowMs - DAILY_SLOT_GRACE_MS || String(candMs) === massState.lastAutoTriggeredKey) {
      candMs += ONE_DAY_MS;
    }
    if (candMs < bestAt) {
      bestAt = candMs;
      bestLabel = sl.label;
    }
  }
  return Number.isFinite(bestAt)
    ? { targetAtMs: bestAt, timeStr: bestLabel }
    : { targetAtMs: null, timeStr: '' };
}

module.exports = {
  scanMusicPlaylistAsync,
  getMusicPlaylistCached,
  getMusicPlaylistFastSync,
  sanitizeTrackFilename,
  saveUploadedMusicTrack,
  selectPlaylistTrack,
  parseSingleTimeToken,
  normalizeTimeHHMM,
  parseScheduleTimesList,
  getCachedDailyMassSlots,
  computeNextScheduledMass
};
