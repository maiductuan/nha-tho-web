/**
 * Socket.IO connection lifecycle and player session handlers:
 * - Initial snapshot sync & `church:requestSync`
 * - Single-browser session transfer, FIFO waiting queue admission & `player:join`
 * - Live profile editing (`player:updateProfile`)
 * - 12.5 Hz batched WASD/joystick movement delegation (`player:move`)
 * - Graceful disconnect & manual leave (`player:leave`, `disconnect`)
 *
 * Ensures single-avatar-per-browser integrity across multiple tabs and
 * coordinates admission from the FIFO waiting queue when capacity frees up.
 *
 * @module src/realtime/socket-player-handlers
 */
'use strict';

const crypto = require('crypto');
const { attachAdminSocketLifecycle } = require('../services/auth');
const {
  parseAccountUserIdFromPlayerId,
  getUserById,
  updateUserProfileAndState,
  serializePublicUserAccount
} = require('../infra/db');
const { logServerEvent } = require('../infra/logger');
const {
  MAX_WAITING_QUEUE_SIZE,
  QUEUE_DISCONNECT_GRACE_MS,
  PLAYER_DISCONNECT_GRACE_MS,
  SYNC_REQUEST_THROTTLE_MS
} = require('../config/server-constants');
const { hashSocketIp } = require('../http/security-headers');
const { sanitizeNickname, sanitizeCharacterLook } = require('../http/validators');
const {
  state,
  getRoomContext,
  pushRecentEvent,
  serializePublicPlayer,
  serializePlayer,
  broadcastPlayerUpdated,
  broadcastOnlineStats,
  getRealPlayersCount,
  getMaxRealPlayers,
  serializeRoomSnapshot
} = require('./room-state');
const {
  clearQueueDisconnectTimer,
  notifyWaitingQueuePositions,
  removeFromWaitingQueue,
  notifyAndDetachOtherTabSocket,
  createAndSpawnRealPlayer,
  processWaitingQueue,
  removePlayerImmediate
} = require('./queue-manager');
const { handlePlayerMove } = require('./movement-batcher');
const { registerSocketSocialHandlers } = require('./socket-social-handlers');
const { registerSocketAdminHandlers } = require('./socket-admin-handlers');

/** Byte length for fallback ephemeral player IDs */
const EPHEMERAL_FALLBACK_BYTES = 10;

/** Invokes an optional Socket.IO acknowledgement callback */
function replyAck(ack, payload) {
  if (typeof ack === 'function') ack(payload);
}

/**
 * Resolves queue position info for a socket currently waiting in `state.waitingQueue`.
 */
function resolveSocketQueueInfo(socket) {
  if (!socket.data.queuedPlayerId) return null;
  const qIdx = state.waitingQueue.findIndex(
    (q) => q.playerId === socket.data.queuedPlayerId && q.socketId === socket.id
  );
  if (qIdx === -1) return null;
  return {
    position: qIdx + 1,
    queueLength: state.waitingQueue.length,
    realOnlineCount: getRealPlayersCount(),
    maxRealPlayers: getMaxRealPlayers()
  };
}

/**
 * Handles `church:requestSync` to re-synchronize a client's room snapshot and queue/player state.
 */
async function handleRequestSync(socket, socketState, payloadOrAck, maybeAck) {
  const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
  const now = Date.now();
  if (now - socketState.lastSyncReqAt < SYNC_REQUEST_THROTTLE_MS) {
    return replyAck(ack, { ok: false, throttled: true });
  }
  socketState.lastSyncReqAt = now;
  try {
    const snap = await serializeRoomSnapshot({ includeAdminData: false });
    const bPid = socket.data.boundPlayerId;
    const boundObj = bPid ? state.players.get(bPid) : null;
    const isBoundActive = Boolean(boundObj && !boundObj.isBot && boundObj.socketId === socket.id);
    const boundPlayer = isBoundActive ? serializePlayer(boundObj) : null;
    const queueInfo = resolveSocketQueueInfo(socket);

    const { confessionalManager } = getRoomContext();
    if (isBoundActive && confessionalManager) confessionalManager.onPlayerSocketUpdated(boundObj);

    if (typeof ack === 'function') {
      ack({ ok: true, snapshot: snap, boundPlayer, queueInfo });
    } else if (socket.connected) {
      socket.emit('church:init', snap);
    }
  } catch (err) {
    replyAck(ack, { ok: false, error: err.message || 'Lỗi đồng bộ trạng thái phòng' });
  }
}

/**
 * Handles Case A of `player:join`: Player is already inside the Cathedral (reconnect or tab handoff).
 */
function handleReconnectExistingPlayer(socket, existing, joinParams, ack) {
  const { playerId, nickname, look, isEphemeralNoCookie, ipHash } = joinParams;
  const tookOverTab = notifyAndDetachOtherTabSocket(
    socket.id, existing.socketId, playerId, nickname,
    'Phiên điều khiển nhân vật đã được chuyển sang tab mới trên trình duyệt này.'
  );

  const existingQ = state.waitingQueue.find((q) => q.playerId === playerId);
  if (existingQ && existingQ.socketId && existingQ.socketId !== socket.id) {
    notifyAndDetachOtherTabSocket(
      socket.id, existingQ.socketId, playerId, nickname,
      'Phiên của bạn đã được chuyển sang tab mới trên trình duyệt này.'
    );
  }
  removeFromWaitingQueue(playerId, { broadcast: false });
  socket.data.queuedPlayerId = null;
  socket.data.boundPlayerId = playerId;
  socket.data.playerId = playerId;

  const prevNickname = existing.nickname;
  Object.assign(existing, { socketId: socket.id, nickname, ...look, isEphemeralNoCookie, ipHash: ipHash || existing.ipHash || '' });
  const serialized = serializePublicPlayer(existing);
  broadcastPlayerUpdated(existing);
  broadcastOnlineStats();

  if (tookOverTab) {
    const renameNote = prevNickname && prevNickname !== nickname ? ` (đổi từ ${prevNickname})` : '';
    pushRecentEvent('join', `🔄 ${nickname}${renameNote} đã chuyển phiên sang tab mới`);
  }
  replyAck(ack, { ok: true, queued: false, isReconnect: true, tookOverTab, player: serialized });
  const { confessionalManager } = getRoomContext();
  if (confessionalManager) confessionalManager.onPlayerSocketUpdated(existing);
}

/**
 * Inserts a joining player into `state.waitingQueue` or takes over an existing queue entry.
 */
function enqueueOrTakeOverQueueSlot(socket, existingQueueIdx, joinParams, maxLimit, currentRealCount) {
  const { playerId, nickname, look, isEphemeralNoCookie, ipHash } = joinParams;
  if (existingQueueIdx !== -1) {
    const tookOverQueueTab = notifyAndDetachOtherTabSocket(
      socket.id, state.waitingQueue[existingQueueIdx].socketId, playerId, nickname,
      'Lượt xếp hàng vào Nhà Thờ đã được chuyển sang tab mới trên trình duyệt này.'
    );
    Object.assign(state.waitingQueue[existingQueueIdx], {
      socketId: socket.id, nickname, ...look, isEphemeralNoCookie
    });
    return { ok: true, position: existingQueueIdx + 1, tookOverQueueTab };
  }
  if (state.waitingQueue.length >= MAX_WAITING_QUEUE_SIZE) {
    return { ok: false, error: 'Hàng chờ vào Nhà Thờ hiện đã đầy, xin vui lòng thử lại sau ít phút nhé.' };
  }
  state.waitingQueue.push({
    playerId, socketId: socket.id, nickname, ...look, isEphemeralNoCookie, queuedAt: Date.now()
  });
  const position = state.waitingQueue.length;
  pushRecentEvent(
    'queue',
    `⏳ ${nickname} xếp hàng chờ vào Nhà Thờ (vị trí #${position}, hiện diện ${currentRealCount}/${maxLimit})`
  );
  return { ok: true, position, tookOverQueueTab: false };
}

/**
 * Handles Case B of `player:join`: Cathedral is at capacity or FIFO queue has active waiters ahead.
 */
function handleQueuePlayerJoin(socket, existingQueueIdx, joinParams, maxLimit, currentRealCount, ack) {
  const { playerId } = joinParams;
  const enqueued = enqueueOrTakeOverQueueSlot(socket, existingQueueIdx, joinParams, maxLimit, currentRealCount);
  if (!enqueued.ok) return replyAck(ack, { ok: false, error: enqueued.error });

  socket.data.boundPlayerId = null;
  socket.data.queuedPlayerId = playerId;

  if (getRealPlayersCount() < maxLimit) {
    processWaitingQueue();
    const admittedNow = state.players.get(playerId);
    if (admittedNow && !admittedNow.isBot) {
      return replyAck(ack, {
        ok: true, queued: false, isReconnect: false,
        tookOverTab: enqueued.tookOverQueueTab, player: serializePublicPlayer(admittedNow)
      });
    }
  }

  const updatedIdx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
  const finalPos = updatedIdx !== -1 ? updatedIdx + 1 : enqueued.position;
  notifyWaitingQueuePositions();
  broadcastOnlineStats();

  replyAck(ack, {
    ok: true, queued: true, tookOverTab: enqueued.tookOverQueueTab,
    position: finalPos, queueLength: state.waitingQueue.length,
    realOnlineCount: getRealPlayersCount(), maxRealPlayers: maxLimit
  });
}

/**
 * Checks whether any connected sockets are waiting ahead of `playerId` in `state.waitingQueue`.
 */
function hasConnectedQueueWaitersAhead(playerId) {
  const { io } = getRoomContext();
  if (!io) return false;
  return state.waitingQueue.some((q) => {
    if (q.playerId === playerId) return false;
    const s = io.sockets.sockets.get(q.socketId);
    return Boolean(s && s.connected);
  });
}

/**
 * Clears disconnect timers and detaches stale bound/queued identities on `player:join`.
 */
function cleanupStaleSocketJoinState(socket, playerId) {
  const pendingTimer = state.disconnectTimers.get(playerId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    state.disconnectTimers.delete(playerId);
  }
  clearQueueDisconnectTimer(playerId);

  if (socket.data.boundPlayerId && socket.data.boundPlayerId !== playerId) {
    removePlayerImmediate(socket.data.boundPlayerId, { walkOut: false, reason: 'rejoin' });
    socket.data.boundPlayerId = null;
  }
  if (socket.data.queuedPlayerId && socket.data.queuedPlayerId !== playerId) {
    removeFromWaitingQueue(socket.data.queuedPlayerId, { broadcast: true });
    socket.data.queuedPlayerId = null;
  }
}

/**
 * Hydrates a spawned or reconnected player's cumulative stats from their parishioner account
 * and persists their current profile look back to `web_users`.
 */
async function syncJoinedPlayerWithAccount(player, look) {
  const userId = parseAccountUserIdFromPlayerId(player && player.playerId);
  if (!userId) return;
  try {
    const updatedRow = await updateUserProfileAndState(userId, {
      profile: { nickname: player.nickname, ...look }
    });
    const row = updatedRow || (await getUserById(userId));
    if (!row) return;
    const acc = serializePublicUserAccount(row);
    player.candlesLitCount = Math.max(Number(player.candlesLitCount) || 0, acc.stats.candlesLitCount);
    player.messagesCount = Math.max(Number(player.messagesCount) || 0, acc.stats.messagesCount);
    player.rosaryBeadsCount = Math.max(Number(player.rosaryBeadsCount) || 0, acc.stats.rosaryBeadsCount);
    if (acc.prefs && typeof acc.prefs === 'object') {
      if (Number.isFinite(Number(acc.prefs.level)) && Number(acc.prefs.level) > 0) {
        player.level = Math.max(Number(player.level) || 1, Math.min(99, Math.floor(Number(acc.prefs.level))));
      }
      if (Number.isFinite(Number(acc.prefs.totalExp)) && Number(acc.prefs.totalExp) >= 0) {
        player.exp = Math.max(Number(player.exp) || 0, Math.floor(Number(acc.prefs.totalExp)));
      }
    }
  } catch (_err) {
    /* Non-blocking account sync on join */
  }
}

/**
 * Handles `player:join` when a parishioner enters the Cathedral or joins the waiting queue.
 */
async function handlePlayerJoin(socket, payload = {}, ack) {
  const nickname = sanitizeNickname(payload.nickname);
  if (!nickname) return replyAck(ack, { ok: false, error: 'Vui lòng nhập tên hiển thị của bạn' });

  const look = sanitizeCharacterLook(payload);
  const fallbackId = `ephem_${crypto.randomBytes(EPHEMERAL_FALLBACK_BYTES).toString('hex')}`;
  const playerId = socket.data.canonicalPlayerId || fallbackId;
  const isEphemeralNoCookie = Boolean(socket.data.isEphemeralNoCookie);
  const joinParams = { playerId, nickname, look, isEphemeralNoCookie, ipHash: socket.data.socketIpHash || '' };

  cleanupStaleSocketJoinState(socket, playerId);

  // Check IP ban
  const { isIpBanned } = require('../infra/db');
  try {
    const banned = await isIpBanned(joinParams.ipHash);
    if (banned) {
      return replyAck(ack, { ok: false, error: 'IP của bạn đã bị chặn bởi Quản trị viên.' });
    }
  } catch (_err) { /* ignore ban check failure */ }

  const existing = state.players.get(playerId);
  if (existing && !existing.isBot) {
    syncJoinedPlayerWithAccount(existing, look);
    return handleReconnectExistingPlayer(socket, existing, joinParams, ack);
  }

  const maxLimit = getMaxRealPlayers();
  const currentRealCount = getRealPlayersCount();
  const existingQueueIdx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
  if (currentRealCount >= maxLimit || hasConnectedQueueWaitersAhead(playerId)) {
    return handleQueuePlayerJoin(socket, existingQueueIdx, joinParams, maxLimit, currentRealCount, ack);
  }

  if (existingQueueIdx !== -1) {
    notifyAndDetachOtherTabSocket(
      socket.id, state.waitingQueue[existingQueueIdx].socketId, playerId, nickname,
      'Phiên của bạn đã được chuyển sang tab mới trên trình duyệt này.'
    );
    state.waitingQueue.splice(existingQueueIdx, 1);
  }
  socket.data.queuedPlayerId = null;
  socket.data.boundPlayerId = playerId;
  socket.data.playerId = playerId;

  const player = createAndSpawnRealPlayer({
    playerId, socketId: socket.id, nickname, ...look, isEphemeralNoCookie, fromQueue: false
  });
  syncJoinedPlayerWithAccount(player, look);
  notifyWaitingQueuePositions();
  broadcastOnlineStats();
  replyAck(ack, { ok: true, queued: false, isReconnect: false, player: serializePublicPlayer(player) });
}

/**
 * Handles `player:updateProfile` to update name, gender, and outfit live inside the Cathedral.
 */
function handlePlayerUpdateProfile(socket, payload = {}, ack) {
  if (!socket.data.boundPlayerId) return;
  const player = state.players.get(socket.data.boundPlayerId);
  if (!player || player.isBot) return;

  const nickname = sanitizeNickname(payload.nickname);
  if (!nickname) return replyAck(ack, { ok: false, error: 'Tên không được để trống' });
  const look = sanitizeCharacterLook(payload);
  Object.assign(player, { nickname, ...look });
  syncJoinedPlayerWithAccount(player, look);

  const serialized = serializePlayer(player);
  broadcastPlayerUpdated(player);
  broadcastOnlineStats();
  replyAck(ack, { ok: true, player: serialized });
}

/**
 * Schedules the 5-second disconnect grace timer for a queued player.
 */
function scheduleQueueDisconnectGrace(qid, socketId) {
  const qEntry = state.waitingQueue.find((q) => q.playerId === qid);
  if (!qEntry || qEntry.socketId !== socketId) return;
  clearQueueDisconnectTimer(qid);
  const qTimer = setTimeout(() => {
    state.queueDisconnectTimers.delete(qid);
    const curQ = state.waitingQueue.find((q) => q.playerId === qid);
    if (curQ && curQ.socketId === socketId) removeFromWaitingQueue(qid, { broadcast: true });
  }, QUEUE_DISCONNECT_GRACE_MS);
  state.queueDisconnectTimers.set(qid, qTimer);
}

/**
 * Handles socket `disconnect` with a 5s grace window for queued players and 2.5s for active players.
 */
function handleSocketDisconnect(socket, socketState) {
  socketState.clearPendingMoveBroadcast();
  if (socket.data.queuedPlayerId) scheduleQueueDisconnectGrace(socket.data.queuedPlayerId, socket.id);
  const pid = socket.data.boundPlayerId;
  if (!pid) return;
  const existing = state.players.get(pid);
  if (!existing || existing.isBot || existing.socketId !== socket.id) return;

  const timer = setTimeout(() => {
    state.disconnectTimers.delete(pid);
    const current = state.players.get(pid);
    if (current && current.socketId === socket.id) {
      removePlayerImmediate(pid, { walkOut: true, reason: 'disconnect' });
    }
  }, PLAYER_DISCONNECT_GRACE_MS);
  state.disconnectTimers.set(pid, timer);
}

/**
 * Creates the per-socket state container for rate limiting and deferred move timers.
 */
function createSocketState(socket) {
  const socketState = {
    socketIpHash: hashSocketIp(socket),
    lastChatAt: 0, lastCandleAt: 0, lastDonationAt: 0, lastSyncReqAt: 0, lastMoveBroadcastAt: 0,
    pendingMoveBroadcastTimer: null, lastBroadcastMove: null,
    clearPendingMoveBroadcast() {
      if (socketState.pendingMoveBroadcastTimer) {
        clearTimeout(socketState.pendingMoveBroadcastTimer);
        socketState.pendingMoveBroadcastTimer = null;
      }
    }
  };
  socket.data.clearPendingMoveBroadcast = socketState.clearPendingMoveBroadcast;
  return socketState;
}

/**
 * Registers core player lifecycle and movement socket listeners.
 */
function registerPlayerLifecycleEvents(socket, socketState) {
  socket.on('church:requestSync', (p, a) => handleRequestSync(socket, socketState, p, a));
  socket.on('player:join', (payload, ack) => handlePlayerJoin(socket, payload, ack));
  socket.on('player:leaveQueue', (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    if (socket.data.queuedPlayerId) {
      const qid = socket.data.queuedPlayerId;
      socket.data.queuedPlayerId = null;
      removeFromWaitingQueue(qid, { broadcast: true });
    }
    replyAck(ack, { ok: true });
  });
  socket.on('player:updateProfile', (p, a) => handlePlayerUpdateProfile(socket, p, a));
  socket.on('player:syncLevel', (payload = {}, ack) => {
    if (!socket.data.boundPlayerId) return replyAck(ack, { ok: false });
    const player = state.players.get(socket.data.boundPlayerId);
    if (!player || player.isBot) return replyAck(ack, { ok: false });
    const nextLv = Math.max(1, Math.min(99, Math.floor(Number(payload.level) || player.level || 1)));
    const nextExp = Math.max(0, Math.min(10000000, Math.floor(Number(payload.exp) || player.exp || 0)));
    const lvChanged = nextLv !== player.level;
    player.level = nextLv;
    player.exp = nextExp;
    if (lvChanged) {
      broadcastPlayerUpdated(player);
      broadcastOnlineStats();
    }
    replyAck(ack, { ok: true, level: player.level, exp: player.exp });
  });
  socket.on('player:move', (pkt) => handlePlayerMove(socket, socketState, pkt));
  socket.on('player:leave', (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    socketState.clearPendingMoveBroadcast();
    if (socket.data.queuedPlayerId) {
      const qid = socket.data.queuedPlayerId;
      socket.data.queuedPlayerId = null;
      removeFromWaitingQueue(qid, { broadcast: true });
    }
    if (socket.data.boundPlayerId) {
      const pid = socket.data.boundPlayerId;
      socket.data.boundPlayerId = null;
      removePlayerImmediate(pid, { walkOut: true, reason: 'manual_leave' });
    }
    replyAck(ack, { ok: true });
  });
  socket.on('disconnect', () => handleSocketDisconnect(socket, socketState));
}

/**
 * Handles a newly connected Socket.IO client, binds room memberships, emits `church:init`,
 * and registers player, social, and Admin event handlers.
 * @param {import('socket.io').Socket} socket - Connecting Socket.IO socket
 */
function handleSocketConnection(socket) {
  socket.data.boundPlayerId = null;
  socket.data.queuedPlayerId = null;
  const socketState = createSocketState(socket);

  const adminPrincipal = socket.data.adminPrincipal || null;
  const wantsAdmin = Boolean(socket.handshake && socket.handshake.auth && socket.handshake.auth.adminClient);
  if (wantsAdmin && !adminPrincipal) {
    socket.emit('admin:unauthorized', {
      code: 'UNAUTHORIZED',
      error: 'Yêu cầu đăng nhập quyền Quản trị viên (Admin).'
    });
    socket.disconnect(true);
    return;
  }

  const { io } = getRoomContext();
  if (adminPrincipal && io) {
    socket.join('admins');
    attachAdminSocketLifecycle(io, socket);
  }
  if (!wantsAdmin) socket.join('cathedral_viewers');

  serializeRoomSnapshot({ includeAdminData: Boolean(adminPrincipal) })
    .then((snap) => {
      if (socket.connected) socket.emit('church:init', snap);
    })
    .catch((err) => {
      logServerEvent({
        level: 'WARN', category: 'socket', event: 'socket_init_snapshot_error',
        message: err.message || String(err)
      });
    });

  registerPlayerLifecycleEvents(socket, socketState);
  registerSocketSocialHandlers(socket, socketState);
  registerSocketAdminHandlers(socket);
}

module.exports = {
  handleSocketConnection
};
