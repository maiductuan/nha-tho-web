/**
 * Central multiplayer cathedral room state, player/Mass serializers,
 * coalesced snapshot builder, online stats broadcaster, and traffic metric flusher.
 *
 * Responsibilities:
 * - Maintains connected players, candles, waiting queue, and active Holy Mass state
 * - Serializes public and Admin player lists (masking anonymous confessional state)
 * - Coalesces PostgreSQL room snapshots for high-concurrency initial handshakes
 * - Batches and broadcasts real-time online statistics and traffic metrics
 * - Provides graceful timer cleanup on server shutdown
 * - Coordinates with AI Parishioner Director and Confessional Manager
 * - Enforces bounded player capacity and event log history limits
 * - Pre-lights 8 sanctuary votive candles across all 4 stands on boot
 * - Tracks peak real-player, total-entity, and waiting-queue concurrency
 *
 * @module src/realtime/room-state
 */
'use strict';

const {
  getRecentWebChats, getPublicDonationsSnapshot, countPendingDonations,
  getPublicGoodDeedsSnapshot, countPendingGoodDeeds,
  recordTrafficMetricPoint, pruneOldTrafficMetrics
} = require('../infra/db');
const { LITURGY_SETS } = require('../services/liturgy');
const { PRIEST_VOICE_STYLES } = require('../services/tts');
const { randomHex } = require('../utils/random');
const { getMusicPlaylistCached } = require('../config/music-catalog');
const {
  sanitizeSettings, sanitizePublicSettings, sanitizePublicDonationsSnapshot
} = require('../http/validators');
const {
  TOTAL_CANDLES, INITIAL_LIT_CANDLE_INDICES, DEFAULT_SETTINGS,
  PUBLIC_SNAPSHOT_CACHE_TTL_MS, RECENT_CHATS_SNAPSHOT_LIMIT,
  TOP_DONATIONS_SNAPSHOT_LIMIT, RECENT_DONATIONS_SNAPSHOT_LIMIT,
  GOOD_DEED_PUBLIC_LIMIT, RECENT_EVENTS_MAX_LEN, ADMIN_SNAPSHOT_EVENTS_LIMIT,
  TRAFFIC_FLUSH_DEBOUNCE_MS, TRAFFIC_PERIODIC_FLUSH_MS, TRAFFIC_PRUNE_INTERVAL_MS,
  TRAFFIC_RETENTION_DAYS, ADMIN_STATS_DEBOUNCE_MS, PUBLIC_STATS_DEBOUNCE_MS
} = require('../config/server-constants');
const { DEFAULT_GROTTO_WISH_STARS } = require('../config/sacred-word-wishes-data');

/** Coordinate rounding precision and event formatting constants */
const COORD_DECIMALS = 3;
const EVENT_TOKEN_BYTES = 3;
const DEFAULT_TOTAL_MASS_STEPS = 15;
const MIN_REAL_PLAYERS_CAP = 1;
const MAX_REAL_PLAYERS_CAP = 500;

const VI_TIME_FMT = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
});

/** Shared mutable runtime state for the 3D Cathedral room */
const state = {
  players: new Map(), disconnectTimers: new Map(),
  waitingQueue: [], queueDisconnectTimers: new Map(),
  candles: new Array(TOTAL_CANDLES).fill(null),
  nextCandleCursor: 0, totalCandlesLit: 0, wordDrawsCount: 38, recentEvents: [],
  wishStars: DEFAULT_GROTTO_WISH_STARS.map((item) => ({ ...item })),
  settings: sanitizeSettings({}, DEFAULT_SETTINGS),
  mass: {
    active: false, sessionCounter: 0, liturgySetId: '', liturgyThemeTitle: '',
    firstReadingTitle: '', psalmTitle: '', gospelSummary: '', selectedHymns: null,
    activeRites: [], stepIndex: -1, totalSteps: DEFAULT_TOTAL_MASS_STEPS,
    riteId: '', sectionTitle: '', riteTitle: '', subtitle: '', congregationResponse: '',
    posture: 'sit', priestStation: 'hidden', priestGesture: 'folded_hands',
    lectorStation: 'hidden', lectorGesture: 'folded_hands',
    lectorRoleLabel: '📖 Người Phục Vụ', altarEffect: 'none', bell: 'none',
    massHymn: null, dialogue: [], postHymnDelayMs: 0, startedAt: null,
    stepStartedAt: null, stepDurationMs: 0, nextScheduledAtMs: null,
    nextScheduledTimeStr: '', customTargetAtMs: null, lastAutoTriggeredKey: '',
    announced5MinForAt: null, announced1MinForAt: null
  }
};

for (const idx of INITIAL_LIT_CANDLE_INDICES) {
  state.candles[idx] = { index: idx, litBy: 'Nhà Thờ Bình An', litAt: Date.now() };
}

/** Bound runtime references (`io`, `aiDirector`, `confessionalManager`, `serverReady`) */
const runtimeCtx = { io: null, aiDirector: null, confessionalManager: null, serverReady: false };

let cachedPublicSnapshot = null;
let cachedPublicSnapshotExp = 0;
let inflightPublicSnapshotPromise = null;
let publicOnlineStatsTimer = null;
let adminOnlineStatsTimer = null;
let trafficFlushTimer = null;
let trafficPeriodicInterval = null;
let trafficPruneInterval = null;
let pendingTrafficJoins = 0;
let pendingTrafficPeakReal = 0;
let pendingTrafficPeakQueue = 0;
let pendingTrafficPeakTotal = 0;

/** Binds `io`, `aiDirector`, and `confessionalManager` into the room state module. */
function bindRoomContext(deps = {}) {
  if (deps.io) runtimeCtx.io = deps.io;
  if (deps.aiDirector) runtimeCtx.aiDirector = deps.aiDirector;
  if (deps.confessionalManager) runtimeCtx.confessionalManager = deps.confessionalManager;
}

/** Updates the server readiness flag. */
function setServerReady(ready) { runtimeCtx.serverReady = Boolean(ready); }

/** Updates the server shutting-down flag. */
function setServerShuttingDown(flag) { runtimeCtx.shuttingDown = Boolean(flag); }

/** Immediately records a traffic metric tick to PostgreSQL. */
async function recordTrafficMetricTick() {
  scheduleTrafficMetricFlush({ immediate: true });
}

/** Returns true once the server has completed startup initialization. */
function isServerReady() { return runtimeCtx.serverReady; }

/** Returns the bound runtime context object. */
function getRoomContext() { return runtimeCtx; }

/** Checks whether any authenticated Admin sockets are currently connected. */
function hasAdminSockets() {
  const io = runtimeCtx.io;
  const rooms = io && io.sockets && io.sockets.adapter && io.sockets.adapter.rooms;
  const adminRoom = rooms && rooms.get('admins');
  return Boolean(adminRoom && adminRoom.size > 0);
}

/** Appends an activity event to `state.recentEvents` and emits it to connected Admin dashboards. */
function pushRecentEvent(type, text) {
  const entry = {
    id: `${Date.now()}_${randomHex(EVENT_TOKEN_BYTES)}`,
    time: VI_TIME_FMT.format(new Date()),
    type,
    text
  };
  state.recentEvents.unshift(entry);
  if (state.recentEvents.length > RECENT_EVENTS_MAX_LEN) {
    state.recentEvents.length = RECENT_EVENTS_MAX_LEN;
  }
  if (hasAdminSockets() && runtimeCtx.io) {
    runtimeCtx.io.to('admins').emit('admin:eventLog', entry);
  }
}

/** Rounds a coordinate value to 3 decimal places, using `fallback` when non-finite. */
function roundCoord(val, fallback = 0) {
  const num = Number(val);
  return Number((Number.isFinite(num) ? num : fallback).toFixed(COORD_DECIMALS));
}

/** Builds the shared profile fields for serialized player objects. */
function buildBasePlayerFields(p, src) {
  const rawHair = Number(p.hairId);
  const rawAcc = Number(p.accessoryId);
  return {
    playerId: p.playerId, nickname: p.nickname, gender: p.gender, outfitId: p.outfitId,
    bodyType: p.bodyType || 'balanced',
    hairId: Number.isFinite(rawHair) ? rawHair : -1,
    accessoryId: Number.isFinite(rawAcc) ? rawAcc : 0,
    x: roundCoord(src.x, 0), y: roundCoord(src.y, 0), z: roundCoord(src.z, 0),
    rotY: roundCoord(src.rotY, Math.PI), isBot: Boolean(p.isBot),
    joinedAt: p.joinedAt, messagesCount: p.messagesCount || 0,
    candlesLitCount: p.candlesLitCount || 0,
    rosaryBeadsCount: p.rosaryBeadsCount || 0,
    level: Math.max(1, Math.min(99, Math.floor(Number(p.level) || 1))),
    exp: Math.max(0, Math.floor(Number(p.exp) || 0))
  };
}

/** Serializes a player record for public cathedral viewers, masking Confessional Booth activity. */
function serializePublicPlayer(p) {
  const masked = !p.isBot && (p.inConfessional || p.inConfessionalQueue) && p.publicShadow;
  const src = masked ? p.publicShadow : p;
  return {
    ...buildBasePlayerFields(p, src),
    pose: masked ? src.pose || 'standing' : p.pose,
    pewSeat: masked ? (src.pewSeat ?? null) : p.pewSeat,
    kneelSlot: masked ? (src.kneelSlot ?? null) : p.kneelSlot,
    holdingCandle: masked ? false : Boolean(p.holdingCandle)
  };
}

/** Serializes a player record for Admin dashboards, including true Confessional states. */
function serializeAdminPlayer(p) {
  const realPose = p.inConfessional
    ? 'confessing'
    : p.inConfessionalQueue ? 'queuing_confession' : p.pose;
  return {
    ...buildBasePlayerFields(p, p),
    pose: realPose, pewSeat: p.pewSeat, kneelSlot: p.kneelSlot,
    holdingCandle: Boolean(p.holdingCandle),
    ipHash: p.ipHash || ''
  };
}

const serializePlayer = serializePublicPlayer;

/** Returns the list of all online players serialized for public cathedral viewers. */
function getPublicOnlinePlayersList() {
  return Array.from(state.players.values()).map(serializePublicPlayer);
}

/** Returns the list of all online players serialized for Admin dashboards. */
function getAdminOnlinePlayersList() {
  return Array.from(state.players.values()).map(serializeAdminPlayer);
}

/** Broadcasts an updated player profile/state to public viewers and Admins. */
function broadcastPlayerUpdated(player) {
  if (!player || !runtimeCtx.io) return;
  runtimeCtx.io.to('cathedral_viewers').emit('church:playerUpdated', serializePublicPlayer(player));
  if (hasAdminSockets()) {
    runtimeCtx.io.to('admins').emit('church:playerUpdated', serializeAdminPlayer(player));
  }
}

/** Broadcasts updated church settings to public viewers (sanitized) and Admins (full). */
function broadcastSettingsUpdated() {
  if (!runtimeCtx.io) return;
  runtimeCtx.io.to('cathedral_viewers').emit('church:settingsUpdated', sanitizePublicSettings(state.settings));
  if (hasAdminSockets()) {
    runtimeCtx.io.to('admins').emit('church:settingsUpdated', state.settings);
  }
}

/** Counts the number of non-bot real human players currently inside the Cathedral. */
function getRealPlayersCount() {
  let count = 0;
  for (const p of state.players.values()) {
    if (!p.isBot) count++;
  }
  return count;
}

/** Returns the configured maximum real players capacity clamped to [1, 500]. */
function getMaxRealPlayers() {
  const raw = Math.round(Number(state.settings.maxRealPlayers) || DEFAULT_SETTINGS.maxRealPlayers);
  return Math.min(MAX_REAL_PLAYERS_CAP, Math.max(MIN_REAL_PLAYERS_CAP, raw));
}

/** Serializes the current Holy Mass liturgical state for clients. */
function serializeMassState() {
  const m = state.mass;
  const s = state.settings;
  return {
    active: m.active, liturgySetId: m.liturgySetId, liturgyThemeTitle: m.liturgyThemeTitle,
    firstReadingTitle: m.firstReadingTitle, psalmTitle: m.psalmTitle,
    gospelSummary: m.gospelSummary, selectedHymns: m.selectedHymns,
    stepIndex: m.stepIndex, totalSteps: m.totalSteps, riteId: m.riteId,
    sectionTitle: m.sectionTitle, riteTitle: m.riteTitle, subtitle: m.subtitle,
    congregationResponse: m.congregationResponse, posture: m.posture,
    priestStation: m.priestStation, priestGesture: m.priestGesture,
    lectorStation: m.lectorStation, lectorGesture: m.lectorGesture,
    lectorRoleLabel: m.lectorRoleLabel, altarEffect: m.altarEffect,
    bell: m.bell, massHymn: m.massHymn, dialogue: m.dialogue,
    postHymnDelayMs: m.postHymnDelayMs, massTitle: s.massTitle,
    priestName: s.massPriestName, priestVoiceStyle: s.massPriestVoiceStyle,
    voiceEnabled: s.massVoiceEnabled, scheduleEnabled: s.massScheduleEnabled,
    scheduleMode: s.massScheduleMode || 'fixed',
    intervalMinutes: s.massIntervalMinutes || DEFAULT_SETTINGS.massIntervalMinutes,
    intervalAllDay: s.massIntervalAllDay !== false,
    intervalStart: s.massIntervalStart || DEFAULT_SETTINGS.massIntervalStart,
    intervalEnd: s.massIntervalEnd || DEFAULT_SETTINGS.massIntervalEnd,
    massTimes: s.massTimes, startedAt: m.startedAt, stepStartedAt: m.stepStartedAt,
    stepDurationMs: m.stepDurationMs, nextScheduledAtMs: m.nextScheduledAtMs,
    nextScheduledTimeStr: m.nextScheduledTimeStr, serverNowMs: Date.now()
  };
}

/** Invalidates the short-lived coalesced public room snapshot cache. */
function invalidatePublicRoomSnapshot() {
  cachedPublicSnapshot = null;
  cachedPublicSnapshotExp = 0;
}

/** Attaches Admin-only live metadata fields onto a room snapshot object. */
function attachAdminSnapshotFields(base, pendingDonationsCount, pendingGoodDeedsCount) {
  const cm = runtimeCtx.confessionalManager;
  base.confessionalAdminLive = cm ? cm.getAdminLiveState() : {};
  base.waitingQueue = state.waitingQueue.map((q, idx) => ({
    position: idx + 1, playerId: q.playerId, nickname: q.nickname, gender: q.gender, queuedAt: q.queuedAt
  }));
  base.pendingDonationsCount = pendingDonationsCount;
  base.pendingGoodDeedsCount = pendingGoodDeedsCount;
  base.recentEvents = state.recentEvents.slice(0, ADMIN_SNAPSHOT_EVENTS_LIMIT);
  base.liturgySets = LITURGY_SETS.map((s) => ({ id: s.id, themeTitle: s.themeTitle }));
  base.priestVoiceStyles = Object.entries(PRIEST_VOICE_STYLES).map(([id, v]) => ({ id, label: v.label }));
}

/** Queries PostgreSQL and builds a fresh room snapshot object. */
async function buildRoomSnapshotRaw({ includeAdminData = false } = {}) {
  const [recentChats, donations, goodDeeds, musicPlaylist, pendingDonations, pendingGoodDeeds] =
    await Promise.all([
      getRecentWebChats(RECENT_CHATS_SNAPSHOT_LIMIT),
      getPublicDonationsSnapshot({ topLimit: TOP_DONATIONS_SNAPSHOT_LIMIT, recentLimit: RECENT_DONATIONS_SNAPSHOT_LIMIT }),
      getPublicGoodDeedsSnapshot({ limit: GOOD_DEED_PUBLIC_LIMIT }),
      getMusicPlaylistCached(),
      includeAdminData ? countPendingDonations() : Promise.resolve(0),
      includeAdminData ? countPendingGoodDeeds() : Promise.resolve(0)
    ]);

  const cm = runtimeCtx.confessionalManager;
  const base = {
    settings: includeAdminData ? state.settings : sanitizePublicSettings(state.settings),
    players: includeAdminData ? getAdminOnlinePlayersList() : getPublicOnlinePlayersList(),
    onlineCount: state.players.size, realOnlineCount: getRealPlayersCount(),
    maxRealPlayers: getMaxRealPlayers(), waitingQueueCount: state.waitingQueue.length,
    candles: state.candles, totalCandlesLit: state.totalCandlesLit, recentChats,
    donations: includeAdminData ? donations : sanitizePublicDonationsSnapshot(donations, state.settings),
    goodDeeds, musicPlaylist, mass: serializeMassState(),
    confessional: cm ? cm.getPublicState() : {},
    rosaryLeaderboard: getRosaryLeaderboard(),
    wishStars: state.wishStars,
    wordDrawsCount: state.wordDrawsCount
  };
  if (includeAdminData) attachAdminSnapshotFields(base, pendingDonations, pendingGoodDeeds);
  return base;
}

/** Overlays live in-memory player, candle, Mass, and rosary fields onto a cached public snapshot. */
function overlayLivePublicSnapshotFields(snap) {
  const cm = runtimeCtx.confessionalManager;
  return {
    ...snap, settings: sanitizePublicSettings(state.settings),
    players: getPublicOnlinePlayersList(), onlineCount: state.players.size,
    realOnlineCount: getRealPlayersCount(), maxRealPlayers: getMaxRealPlayers(),
    waitingQueueCount: state.waitingQueue.length, candles: state.candles,
    totalCandlesLit: state.totalCandlesLit, mass: serializeMassState(),
    confessional: cm ? cm.getPublicState() : {}, rosaryLeaderboard: getRosaryLeaderboard(),
    wishStars: state.wishStars,
    wordDrawsCount: state.wordDrawsCount
  };
}

/** Returns a coalesced room snapshot for public clients or a fresh full snapshot for Admins. */
async function serializeRoomSnapshot({ includeAdminData = false } = {}) {
  if (includeAdminData) return buildRoomSnapshotRaw({ includeAdminData: true });
  const now = Date.now();
  if (cachedPublicSnapshot && now < cachedPublicSnapshotExp) {
    return overlayLivePublicSnapshotFields(cachedPublicSnapshot);
  }
  if (inflightPublicSnapshotPromise) {
    return inflightPublicSnapshotPromise.then(overlayLivePublicSnapshotFields);
  }
  inflightPublicSnapshotPromise = buildRoomSnapshotRaw({ includeAdminData: false })
    .then((snap) => {
      cachedPublicSnapshot = snap;
      cachedPublicSnapshotExp = Date.now() + PUBLIC_SNAPSHOT_CACHE_TTL_MS;
      return snap;
    })
    .finally(() => {
      inflightPublicSnapshotPromise = null;
    });
  return inflightPublicSnapshotPromise;
}

/** Flushes accumulated peak concurrency and join counters to PostgreSQL. */
function executeTrafficMetricFlush() {
  trafficFlushTimer = null;
  const nowReal = getRealPlayersCount();
  const nowQueue = state.waitingQueue.length;
  const nowTotal = state.players.size;
  const joinsToSave = pendingTrafficJoins;
  const peakRealToSave = Math.max(nowReal, pendingTrafficPeakReal);
  const peakQueueToSave = Math.max(nowQueue, pendingTrafficPeakQueue);
  const peakTotalToSave = Math.max(nowTotal, pendingTrafficPeakTotal);
  pendingTrafficJoins = 0;
  pendingTrafficPeakReal = 0;
  pendingTrafficPeakQueue = 0;
  pendingTrafficPeakTotal = 0;

  recordTrafficMetricPoint({
    ts: Date.now(), realOnline: nowReal, peakReal: peakRealToSave,
    totalEntities: peakTotalToSave, waitingQueue: peakQueueToSave, addJoins: joinsToSave
  }).catch((_err) => {
    /* Ignore transient metric write failures */
  });
}

/** Schedules or immediately triggers a traffic metric flush to PostgreSQL. */
function scheduleTrafficMetricFlush({ addJoin = 0, immediate = false } = {}) {
  if (!runtimeCtx.serverReady) return;
  const curReal = getRealPlayersCount();
  const curQueue = state.waitingQueue.length;
  const curTotal = state.players.size;
  if (addJoin > 0) pendingTrafficJoins += addJoin;
  if (curReal > pendingTrafficPeakReal) pendingTrafficPeakReal = curReal;
  if (curQueue > pendingTrafficPeakQueue) pendingTrafficPeakQueue = curQueue;
  if (curTotal > pendingTrafficPeakTotal) pendingTrafficPeakTotal = curTotal;

  if (immediate) {
    if (trafficFlushTimer) {
      clearTimeout(trafficFlushTimer);
      trafficFlushTimer = null;
    }
    executeTrafficMetricFlush();
    return;
  }
  if (!trafficFlushTimer) {
    trafficFlushTimer = setTimeout(executeTrafficMetricFlush, TRAFFIC_FLUSH_DEBOUNCE_MS);
    if (typeof trafficFlushTimer.unref === 'function') trafficFlushTimer.unref();
  }
}

/** Builds the online statistics payload for public viewers or Admins. */
function buildOnlineStatsPayload({ includeAdminData = false } = {}) {
  const players = includeAdminData ? getAdminOnlinePlayersList() : getPublicOnlinePlayersList();
  return {
    onlineCount: players.length, realOnlineCount: getRealPlayersCount(),
    maxRealPlayers: getMaxRealPlayers(), waitingQueueCount: state.waitingQueue.length,
    totalCandlesLit: state.totalCandlesLit, players
  };
}

/** Immediately emits split online statistics to public viewers and Admins. */
function emitSplitOnlineStatsNow() {
  if (!runtimeCtx.io) return;
  runtimeCtx.io.to('cathedral_viewers').emit('church:onlineStats', buildOnlineStatsPayload({ includeAdminData: false }));
  if (hasAdminSockets()) {
    runtimeCtx.io.to('admins').emit('church:onlineStats', buildOnlineStatsPayload({ includeAdminData: true }));
  }
}

/** Debounces and broadcasts online player statistics to public viewers and/or Admins. */
function broadcastOnlineStats({ adminOnly = false, immediate = false } = {}) {
  invalidatePublicRoomSnapshot();
  if (!adminOnly) scheduleTrafficMetricFlush();
  if (adminOnly) {
    if (!hasAdminSockets() || adminOnlineStatsTimer || publicOnlineStatsTimer) return;
    adminOnlineStatsTimer = setTimeout(() => {
      adminOnlineStatsTimer = null;
      if (hasAdminSockets() && runtimeCtx.io) {
        runtimeCtx.io.to('admins').emit('church:onlineStats', buildOnlineStatsPayload({ includeAdminData: true }));
      }
    }, ADMIN_STATS_DEBOUNCE_MS);
    if (typeof adminOnlineStatsTimer.unref === 'function') adminOnlineStatsTimer.unref();
    return;
  }

  if (adminOnlineStatsTimer) {
    clearTimeout(adminOnlineStatsTimer);
    adminOnlineStatsTimer = null;
  }
  if (immediate) {
    if (publicOnlineStatsTimer) {
      clearTimeout(publicOnlineStatsTimer);
      publicOnlineStatsTimer = null;
    }
    emitSplitOnlineStatsNow();
    return;
  }
  if (publicOnlineStatsTimer) return;
  publicOnlineStatsTimer = setTimeout(() => {
    publicOnlineStatsTimer = null;
    emitSplitOnlineStatsNow();
  }, PUBLIC_STATS_DEBOUNCE_MS);
  if (typeof publicOnlineStatsTimer.unref === 'function') publicOnlineStatsTimer.unref();
}

/** Starts background intervals for periodic traffic metric flushing and pruning. */
function startTrafficTimers() {
  if (!trafficPeriodicInterval) {
    trafficPeriodicInterval = setInterval(() => {
      if (runtimeCtx.serverReady) scheduleTrafficMetricFlush({ immediate: true });
    }, TRAFFIC_PERIODIC_FLUSH_MS);
    if (typeof trafficPeriodicInterval.unref === 'function') trafficPeriodicInterval.unref();
  }
  if (!trafficPruneInterval) {
    trafficPruneInterval = setInterval(() => {
      if (runtimeCtx.serverReady) {
        pruneOldTrafficMetrics(TRAFFIC_RETENTION_DAYS).catch((_err) => {
          /* Ignore background prune errors */
        });
      }
    }, TRAFFIC_PRUNE_INTERVAL_MS);
    if (typeof trafficPruneInterval.unref === 'function') trafficPruneInterval.unref();
  }
}

/** Stops all room timers and clears pending disconnect timeouts during shutdown. */
function stopRoomTimers() {
  if (trafficPeriodicInterval) clearInterval(trafficPeriodicInterval);
  if (trafficPruneInterval) clearInterval(trafficPruneInterval);
  if (trafficFlushTimer) clearTimeout(trafficFlushTimer);
  if (publicOnlineStatsTimer) clearTimeout(publicOnlineStatsTimer);
  if (adminOnlineStatsTimer) clearTimeout(adminOnlineStatsTimer);
  for (const t of state.disconnectTimers.values()) clearTimeout(t);
  state.disconnectTimers.clear();
  for (const t of state.queueDisconnectTimers.values()) clearTimeout(t);
  state.queueDisconnectTimers.clear();
}

/** Returns top rosary bead counters sorted descending, max 10 entries. */
function getRosaryLeaderboard() {
  const entries = [];
  for (const p of state.players.values()) {
    if (p.rosaryBeadsCount > 0) entries.push({ nickname: p.nickname, beads: p.rosaryBeadsCount });
  }
  return entries.sort((a, b) => b.beads - a.beads).slice(0, 10);
}

module.exports = {
  state, bindRoomContext, getRoomContext, setServerReady, setServerShuttingDown, isServerReady,
  hasAdminSockets, pushRecentEvent, serializePublicPlayer, serializeAdminPlayer, serializePlayer,
  getPublicOnlinePlayersList, getAdminOnlinePlayersList, broadcastPlayerUpdated, broadcastSettingsUpdated,
  getRealPlayersCount, getMaxRealPlayers, serializeMassState, invalidatePublicRoomSnapshot,
  serializeRoomSnapshot, scheduleTrafficMetricFlush, recordTrafficMetricTick, broadcastOnlineStats,
  startTrafficTimers, stopRoomTimers, stopTrafficTimers: stopRoomTimers, getRosaryLeaderboard
};
