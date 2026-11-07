/**
 * Waiting room FIFO queue manager, real-player narthex spawner,
 * cross-tab session handoff notifier, and slot promotion engine.
 *
 * @module src/realtime/queue-manager
 */
'use strict';

const { randomFloat } = require('../utils/random');
const {
  state,
  getRoomContext,
  hasAdminSockets,
  pushRecentEvent,
  serializePublicPlayer,
  serializeAdminPlayer,
  broadcastPlayerUpdated,
  broadcastOnlineStats,
  getRealPlayersCount,
  getMaxRealPlayers,
  scheduleTrafficMetricFlush
} = require('./room-state');
const { deletePendingPublicMove } = require('./movement-batcher');

/** Spawn coordinate bounds on the Grand Basilica Red Carpet Narthex */
const SPAWN_X_SPREAD = 1.65;
const SPAWN_X_OFFSET = 0.5;
const SPAWN_Z_BASE = 25.4;
const SPAWN_Z_SPREAD = 2.2;
const SPAWN_COORD_DECIMALS = 3;

/**
 * Clears any pending disconnect grace timer for a queued player.
 *
 * @param {string} playerId - Player identifier
 */
function clearQueueDisconnectTimer(playerId) {
  const pending = state.queueDisconnectTimers.get(playerId);
  if (pending) {
    clearTimeout(pending);
    state.queueDisconnectTimers.delete(playerId);
  }
}

/**
 * Emits updated queue positions (`church:queueUpdated`) to all connected waiting clients.
 */
function notifyWaitingQueuePositions() {
  const queueLength = state.waitingQueue.length;
  const { io } = getRoomContext();
  if (queueLength === 0 || !io) return;
  const realOnlineCount = getRealPlayersCount();
  const maxRealPlayers = getMaxRealPlayers();
  for (let i = 0; i < queueLength; i++) {
    const entry = state.waitingQueue[i];
    if (entry && entry.socketId) {
      const s = io.sockets.sockets.get(entry.socketId);
      if (!s || !s.connected) continue;
      io.to(entry.socketId).emit('church:queueUpdated', {
        position: i + 1,
        queueLength,
        realOnlineCount,
        maxRealPlayers
      });
    }
  }
}

/**
 * Removes a player from the FIFO waiting queue and optionally broadcasts updated queue stats.
 *
 * @param {string} playerId - Player identifier
 * @param {object} [options] - Removal options
 * @param {boolean} [options.broadcast=true] - Whether to broadcast updated stats
 * @returns {boolean} True if an entry was removed
 */
function removeFromWaitingQueue(playerId, { broadcast = true } = {}) {
  clearQueueDisconnectTimer(playerId);
  const idx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
  if (idx === -1) return false;
  const [removed] = state.waitingQueue.splice(idx, 1);
  const { io } = getRoomContext();
  if (removed && removed.socketId && io) {
    const s = io.sockets.sockets.get(removed.socketId);
    if (s && s.data && s.data.queuedPlayerId === playerId) {
      s.data.queuedPlayerId = null;
    }
  }
  if (broadcast) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return true;
}

/**
 * Detaches and notifies an older browser tab socket when a newer tab takes over the session.
 *
 * @param {string} currentSocketId - Socket ID of the active new tab
 * @param {string} prevSocketId - Socket ID of the previous tab
 * @param {string} playerId - Canonical player ID
 * @param {string} newNickname - Updated nickname
 * @param {string} message - Notification message for the replaced tab
 * @returns {boolean} True if a connected tab was notified
 */
function notifyAndDetachOtherTabSocket(
  currentSocketId,
  prevSocketId,
  playerId,
  newNickname,
  message
) {
  const { io } = getRoomContext();
  if (!io || !prevSocketId || prevSocketId === currentSocketId) return false;
  const prevSocket = io.sockets.sockets.get(prevSocketId);
  if (!prevSocket) return false;
  if (prevSocket.data && typeof prevSocket.data.clearPendingMoveBroadcast === 'function') {
    prevSocket.data.clearPendingMoveBroadcast();
  }
  prevSocket.data.boundPlayerId = null;
  prevSocket.data.queuedPlayerId = null;
  if (prevSocket.connected) {
    prevSocket.emit('church:sessionReplaced', {
      playerId,
      nickname: newNickname,
      message
    });
    return true;
  }
  return false;
}

/**
 * Builds a fresh real player state record spawned on the Narthex carpet facing the High Altar.
 *
 * @param {object} params - Player initialization fields
 * @returns {object} Initialized player record
 */
function buildSpawnedPlayerRecord(params) {
  const spawnX = Number(((randomFloat() - SPAWN_X_OFFSET) * SPAWN_X_SPREAD).toFixed(SPAWN_COORD_DECIMALS));
  const spawnZ = Number((SPAWN_Z_BASE + randomFloat() * SPAWN_Z_SPREAD).toFixed(SPAWN_COORD_DECIMALS));
  return {
    playerId: params.playerId,
    socketId: params.socketId,
    nickname: params.nickname,
    gender: params.gender,
    outfitId: params.outfitId,
    bodyType: params.bodyType || 'balanced',
    hairId: params.hairId ?? -1,
    accessoryId: params.accessoryId ?? 0,
    isEphemeralNoCookie: Boolean(params.isEphemeralNoCookie),
    ipHash: params.ipHash || '',
    x: spawnX,
    y: 0,
    z: spawnZ,
    rotY: Math.PI,
    pose: 'standing',
    pewSeat: null,
    kneelSlot: null,
    holdingCandle: false,
    isBot: false,
    joinedAt: Date.now(),
    messagesCount: 0,
    candlesLitCount: 0,
    rosaryBeadsCount: 0,
    level: Math.max(1, Math.min(99, Math.floor(Number(params.level) || 1))),
    exp: Math.max(0, Math.floor(Number(params.exp) || 0))
  };
}

/**
 * Creates, registers, and broadcasts a newly spawned real human player inside the Cathedral.
 *
 * @param {object} params - Spawn parameters
 * @returns {object} Created player record
 */
function createAndSpawnRealPlayer(params) {
  const player = buildSpawnedPlayerRecord(params);
  state.players.set(player.playerId, player);
  scheduleTrafficMetricFlush({ addJoin: 1 });

  const { io, aiDirector } = getRoomContext();
  if (io) {
    if (hasAdminSockets()) {
      io.to('admins').emit('admin:trafficJoin', { ts: Date.now() });
      io.to('admins').emit('church:playerJoined', serializeAdminPlayer(player));
    }
    const viewersTarget = player.socketId
      ? io.to('cathedral_viewers').except(player.socketId)
      : io.to('cathedral_viewers');
    viewersTarget.emit('church:playerJoined', serializePublicPlayer(player));
  }

  const genderLabel = player.gender === 'female' ? 'Nữ' : 'Nam';
  pushRecentEvent(
    'join',
    params.fromQueue
      ? `⛪ ${player.nickname} (${genderLabel}) đã vào Nhà Thờ từ hàng chờ`
      : `⛪ ${player.nickname} (${genderLabel}) vừa bước vào Nhà Thờ`
  );
  if (aiDirector) {
    aiDirector.onRealPlayerJoined(player);
  }
  return player;
}

/**
 * Promotes a single waiting queue entry into an active Cathedral player.
 *
 * @param {object} entry - Waiting queue entry
 * @param {import('socket.io').Socket} targetSocket - Connected client socket
 * @returns {object} Admitted player record
 */
function admitQueueEntryToCathedral(entry, targetSocket) {
  const existing = state.players.get(entry.playerId);
  if (existing && !existing.isBot) {
    existing.socketId = targetSocket.id;
    existing.nickname = entry.nickname;
    existing.gender = entry.gender;
    existing.outfitId = entry.outfitId;
    existing.bodyType = entry.bodyType || 'balanced';
    existing.hairId = Number.isFinite(entry.hairId) ? entry.hairId : -1;
    existing.accessoryId = Number.isFinite(entry.accessoryId) ? entry.accessoryId : 0;
    existing.isEphemeralNoCookie = Boolean(entry.isEphemeralNoCookie);
    broadcastPlayerUpdated(existing);
    return existing;
  }
  return createAndSpawnRealPlayer({
    ...entry,
    socketId: targetSocket.id,
    isEphemeralNoCookie: Boolean(entry.isEphemeralNoCookie),
    fromQueue: true
  });
}

/**
 * Promotes connected waiting parishioners from the FIFO queue into the Cathedral
 * whenever real player capacity is available.
 *
 * @returns {boolean} True if at least one waiting player was admitted
 */
function processWaitingQueue() {
  const { io } = getRoomContext();
  if (!io) return false;
  const maxLimit = getMaxRealPlayers();
  let promotedAny = false;

  while (getRealPlayersCount() < maxLimit && state.waitingQueue.length > 0) {
    const readyIdx = state.waitingQueue.findIndex((q) => {
      const s = io.sockets.sockets.get(q.socketId);
      return Boolean(s && s.connected);
    });
    if (readyIdx === -1) break;

    const [entry] = state.waitingQueue.splice(readyIdx, 1);
    clearQueueDisconnectTimer(entry.playerId);
    const targetSocket = io.sockets.sockets.get(entry.socketId);
    if (!targetSocket || !targetSocket.connected) continue;

    const player = admitQueueEntryToCathedral(entry, targetSocket);
    targetSocket.data.queuedPlayerId = null;
    targetSocket.data.boundPlayerId = player.playerId;
    targetSocket.emit('church:queueAdmitted', {
      ok: true,
      player: serializePublicPlayer(player)
    });
    promotedAny = true;
  }

  if (promotedAny) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return promotedAny;
}

/**
 * Immediately removes a real player from the Cathedral and promotes the next queued player.
 *
 * @param {string} playerId - Player identifier
 * @param {object} [options] - Removal options
 * @param {boolean} [options.walkOut=true] - Whether client avatars should play walk-out animation
 * @param {string} [options.reason='left'] - Removal reason code
 * @returns {boolean} True if the player was removed
 */
function removePlayerImmediate(playerId, { walkOut = true, reason = 'left' } = {}) {
  const pendingTimer = state.disconnectTimers.get(playerId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    state.disconnectTimers.delete(playerId);
  }
  const existing = state.players.get(playerId);
  if (!existing || existing.isBot) return false;

  const { io, confessionalManager } = getRoomContext();
  if (existing.socketId && io) {
    const s = io.sockets.sockets.get(existing.socketId);
    if (s && s.data && s.data.boundPlayerId === playerId) {
      s.data.boundPlayerId = null;
    }
  }

  state.players.delete(playerId);
  deletePendingPublicMove(playerId);
  if (confessionalManager) {
    Promise.resolve(confessionalManager.onPlayerRemoved(playerId)).catch((_err) => {
      /* Ignore cleanup errors on disconnected player removal */
    });
  }
  if (io) {
    io.emit('church:playerLeft', {
      playerId,
      nickname: existing.nickname,
      gender: existing.gender,
      walkOut,
      reason
    });
  }
  pushRecentEvent('leave', `🚶 ${existing.nickname} đã rời Nhà Thờ`);

  if (!processWaitingQueue()) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return true;
}

module.exports = {
  clearQueueDisconnectTimer,
  notifyWaitingQueuePositions,
  removeFromWaitingQueue,
  notifyAndDetachOtherTabSocket,
  createAndSpawnRealPlayer,
  processWaitingQueue,
  removePlayerImmediate
};
