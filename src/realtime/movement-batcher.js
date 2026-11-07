/**
 * Batched 12.5 Hz (80 ms) world-state movement broadcaster, coordinate bounds clamping,
 * real-player pew seat / altar kneel slot collision resolver, and `player:move` handler.
 *
 * @module src/realtime/movement-batcher
 */
'use strict';

const { computePewSeatWorldCoords } = require('../services/ai-parishioners');
const { BOOTH_WORLD_INFO } = require('../services/confessional');
const {
  MOVE_BATCH_INTERVAL_MS,
  MIN_MOVE_BROADCAST_GAP_MS,
  MIN_MOVE_RETRY_WAIT_MS,
  TOTAL_PEW_SEATS,
  TOTAL_KNEEL_SLOTS,
  ALLOWED_PLAYER_POSES,
  KNEEL_SLOT_WORLD_COORDS
} = require('../config/server-constants');
const { state, getRoomContext, hasAdminSockets } = require('./room-state');

/** Coordinate boundaries and delta thresholds for 3D movement validation */
const MIN_WORLD_X = -29.5;
const MAX_WORLD_X = 27.5;
const MIN_WORLD_Y = 0;
const MAX_WORLD_Y = 1.85;
const MIN_WORLD_Z = -9.3;
const MAX_WORLD_Z = 69.5;
const MAX_KNEEL_SEARCH_DIST_SQ = 3.8 * 3.8;
const COORD_PRECISION = 3;
const POS_DELTA_EPSILON = 0.001;
const ROT_DELTA_EPSILON = 0.002;

const pendingPublicMoveBatch = new Map();
let moveBatchTimer = null;

/**
 * Immediately flushes all queued public movement updates to `cathedral_viewers`.
 */
function flushPublicMoveBatchNow() {
  if (moveBatchTimer) {
    clearTimeout(moveBatchTimer);
    moveBatchTimer = null;
  }
  if (pendingPublicMoveBatch.size === 0) return;
  const list = Array.from(pendingPublicMoveBatch.values());
  pendingPublicMoveBatch.clear();
  const { io } = getRoomContext();
  if (!io) return;
  if (list.length === 1) {
    io.to('cathedral_viewers').emit('church:playerMoved', list[0]);
  } else {
    io.to('cathedral_viewers').emit('church:playersMovedBatch', list);
  }
}

/**
 * Enqueues a public player movement update into the 80ms batch window, or emits
 * immediately when a pose/seat transition occurs.
 *
 * @param {object} movePayload - Serialized movement packet
 * @param {object} [options] - Broadcast options
 * @param {boolean} [options.immediate=false] - Whether to emit immediately
 */
function queuePublicMoveBroadcast(movePayload, { immediate = false } = {}) {
  if (!movePayload || !movePayload.playerId) return;
  const { io } = getRoomContext();
  if (immediate) {
    pendingPublicMoveBatch.delete(movePayload.playerId);
    if (io) io.to('cathedral_viewers').emit('church:playerMoved', movePayload);
    return;
  }
  pendingPublicMoveBatch.set(movePayload.playerId, movePayload);
  if (!moveBatchTimer) {
    moveBatchTimer = setTimeout(flushPublicMoveBatchNow, MOVE_BATCH_INTERVAL_MS);
    if (typeof moveBatchTimer.unref === 'function') moveBatchTimer.unref();
  }
}

/**
 * Removes any pending batched movement packet for a player who just left.
 *
 * @param {string} playerId - Player identifier
 */
function deletePendingPublicMove(playerId) {
  pendingPublicMoveBatch.delete(playerId);
}

/**
 * Collects all pew seat indices currently occupied by other visible real players.
 */
function collectOccupiedPewSeats(excludePlayerId) {
  const occupied = new Set();
  for (const other of state.players.values()) {
    if (other.isBot || other.playerId === excludePlayerId || other.inConfessional) continue;
    const otherSeat =
      other.inConfessionalQueue && other.publicShadow ? other.publicShadow.pewSeat : other.pewSeat;
    if (otherSeat !== null && otherSeat !== undefined) occupied.add(Number(otherSeat));
  }
  return occupied;
}

/**
 * Collects all kneel slot indices currently occupied by other visible real players.
 */
function collectOccupiedKneelSlots(excludePlayerId) {
  const occupied = new Set();
  for (const other of state.players.values()) {
    if (other.isBot || other.playerId === excludePlayerId || other.inConfessional) continue;
    const otherSlot =
      other.inConfessionalQueue && other.publicShadow ? other.publicShadow.kneelSlot : other.kneelSlot;
    if (otherSlot !== null && otherSlot !== undefined) occupied.add(Number(otherSlot));
  }
  return occupied;
}

/**
 * Finds the nearest unoccupied pew seat to the player's current coordinates.
 */
function findNearestFreePewSeat(player, occupiedSeats) {
  let bestSeat = null;
  let bestDistSq = Infinity;
  for (let idx = 0; idx < TOTAL_PEW_SEATS; idx++) {
    if (occupiedSeats.has(idx)) continue;
    const c = computePewSeatWorldCoords(idx);
    const dSq = (c.x - player.x) * (c.x - player.x) + (c.z - player.z) * (c.z - player.z);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSeat = c;
    }
  }
  return bestSeat;
}

/**
 * Finds the nearest unoccupied altar kneel slot within 3.8m of the player.
 */
function findNearestFreeKneelSlot(player, occupiedKneel) {
  let bestSlot = null;
  let bestDistSq = MAX_KNEEL_SEARCH_DIST_SQ;
  for (const s of KNEEL_SLOT_WORLD_COORDS) {
    if (occupiedKneel.has(s.slotIndex)) continue;
    const dSq = (s.x - player.x) * (s.x - player.x) + (s.z - player.z) * (s.z - player.z);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestSlot = s;
    }
  }
  return bestSlot;
}

/**
 * Resolves pew seat and altar kneel slot collisions between real players by
 * relocating the incoming player to the nearest free seat/slot.
 *
 * @param {object} player - Player record
 * @returns {boolean} True if the player's seat or kneel slot was adjusted
 */
function resolveRealPlayerSeatAndKneelCollision(player) {
  if (!player || player.isBot) return false;

  if (player.pewSeat !== null) {
    const occupiedSeats = collectOccupiedPewSeats(player.playerId);
    if (occupiedSeats.has(player.pewSeat)) {
      const bestSeat = findNearestFreePewSeat(player, occupiedSeats);
      if (bestSeat) {
        Object.assign(player, {
          pewSeat: bestSeat.seatIndex, kneelSlot: null,
          x: bestSeat.x, y: bestSeat.y, z: bestSeat.z, rotY: Math.PI, pose: 'seated'
        });
      } else {
        player.pewSeat = null;
        player.pose = 'standing';
      }
      return true;
    }
  }

  if (player.kneelSlot !== null) {
    const occupiedKneel = collectOccupiedKneelSlots(player.playerId);
    if (occupiedKneel.has(player.kneelSlot)) {
      const bestSlot = findNearestFreeKneelSlot(player, occupiedKneel);
      if (bestSlot) {
        Object.assign(player, {
          kneelSlot: bestSlot.slotIndex, pewSeat: null,
          x: bestSlot.x, y: bestSlot.y, z: bestSlot.z, rotY: Math.PI,
          pose: bestSlot.tier === 'vip' ? 'kneeling_vip' : 'kneeling_altar'
        });
      } else {
        player.kneelSlot = null;
        player.pose = 'kneeling_altar';
        player.rotY = Math.PI;
      }
      return true;
    }
  }
  return false;
}

/**
 * Validates an integer slot index within `[0, maxExclusive)`.
 */
function parseBoundedSlotIndex(rawVal, maxExclusive) {
  if (rawVal === null || rawVal === undefined) return null;
  const num = Number(rawVal);
  return Number.isInteger(num) && num >= 0 && num < maxExclusive ? num : null;
}

/**
 * Applies bounded coordinate, rotation, pose, and slot updates from a movement packet.
 */
function applyMovementPacketToPlayer(player, pkt) {
  if (Number.isFinite(pkt.x)) player.x = Math.max(MIN_WORLD_X, Math.min(MAX_WORLD_X, Number(pkt.x)));
  if (Number.isFinite(pkt.y)) player.y = Math.max(MIN_WORLD_Y, Math.min(MAX_WORLD_Y, Number(pkt.y)));
  if (Number.isFinite(pkt.z)) player.z = Math.max(MIN_WORLD_Z, Math.min(MAX_WORLD_Z, Number(pkt.z)));
  if (Number.isFinite(pkt.rotY)) player.rotY = Number(pkt.rotY);
  if (ALLOWED_PLAYER_POSES.has(pkt.pose)) player.pose = pkt.pose;
  player.pewSeat = parseBoundedSlotIndex(pkt.pewSeat, TOTAL_PEW_SEATS);
  player.kneelSlot = parseBoundedSlotIndex(pkt.kneelSlot, TOTAL_KNEEL_SLOTS);
}

/**
 * Builds the `church:localSeatResolved` correction payload for a client whose seat collided.
 */
function buildSeatResolvedPayload(player) {
  return {
    x: Number(player.x.toFixed(COORD_PRECISION)),
    y: Number(player.y.toFixed(COORD_PRECISION)),
    z: Number(player.z.toFixed(COORD_PRECISION)),
    rotY: Number(player.rotY.toFixed(COORD_PRECISION)),
    pose: player.pose,
    pewSeat: player.pewSeat,
    kneelSlot: player.kneelSlot
  };
}

/**
 * Evaluates whether a player's pose/seat changed or position/rotation moved beyond epsilon.
 */
function evaluateMovementDelta(player, ref) {
  const stateTransitioned =
    player.pose !== ref.pose || player.pewSeat !== ref.pewSeat || player.kneelSlot !== ref.kneelSlot;
  const movedSignificantly =
    Math.abs(player.x - ref.x) > POS_DELTA_EPSILON ||
    Math.abs(player.y - ref.y) > POS_DELTA_EPSILON ||
    Math.abs(player.z - ref.z) > POS_DELTA_EPSILON ||
    Math.abs(player.rotY - ref.rotY) > ROT_DELTA_EPSILON;
  return { stateTransitioned, movedSignificantly };
}

/**
 * Builds a rounded movement broadcast payload from a player or their public shadow.
 */
function buildMoveBroadcastPayload(player) {
  const src = player.inConfessionalQueue && player.publicShadow ? player.publicShadow : player;
  const rotVal = Number.isFinite(Number(src.rotY)) ? Number(src.rotY) : Math.PI;
  return {
    playerId: player.playerId,
    x: Number((Number(src.x) || 0).toFixed(COORD_PRECISION)),
    y: Number((Number(src.y) || 0).toFixed(COORD_PRECISION)),
    z: Number((Number(src.z) || 0).toFixed(COORD_PRECISION)),
    rotY: Number(rotVal.toFixed(COORD_PRECISION)),
    pose: src.pose || 'standing',
    pewSeat: src.pewSeat ?? null,
    kneelSlot: src.kneelSlot ?? null
  };
}

/**
 * Flushes a player's latest movement state to the 80ms batcher and notifies the AI Director.
 */
function flushPlayerMoveBroadcast(socketState, player, { immediate = false } = {}) {
  socketState.clearPendingMoveBroadcast();
  if (!player || player.isBot || !state.players.has(player.playerId)) return;
  if (player.inConfessional || (player.inConfessionalQueue && player.pose === 'queuing_confession')) return;

  const payload = buildMoveBroadcastPayload(player);
  socketState.lastMoveBroadcastAt = Date.now();
  socketState.lastBroadcastMove = { ...payload };
  queuePublicMoveBroadcast(payload, { immediate });
  const { aiDirector } = getRoomContext();
  if (aiDirector && (payload.pewSeat !== null || payload.kneelSlot !== null)) {
    aiDirector.onRealPlayerMoved(player);
  }
}

/**
 * Updates `player.publicShadow` and resolves seat collisions while a player is in the Confessional queue.
 */
function syncConfessionalQueueMovement(socket, socketState, player) {
  if (player.pose === 'queuing_confession') {
    socketState.clearPendingMoveBroadcast();
    const { io } = getRoomContext();
    if (hasAdminSockets() && io) {
      io.to('admins').emit('church:playerMoved', {
        playerId: player.playerId,
        x: Number(player.x.toFixed(COORD_PRECISION)),
        y: Number(player.y.toFixed(COORD_PRECISION)),
        z: Number(player.z.toFixed(COORD_PRECISION)),
        rotY: Number(player.rotY.toFixed(COORD_PRECISION)),
        pose: player.pose, pewSeat: null, kneelSlot: null
      });
    }
    return true;
  }

  const seatAdjusted = resolveRealPlayerSeatAndKneelCollision(player);
  const isKneeling = player.pose === 'kneeling_altar' || player.pose === 'kneeling_vip';
  player.publicShadow = {
    x: Number(player.x.toFixed(COORD_PRECISION)),
    y: Number(player.y.toFixed(COORD_PRECISION)),
    z: Number(player.z.toFixed(COORD_PRECISION)),
    rotY: Number(player.rotY.toFixed(COORD_PRECISION)),
    pose: player.pose,
    pewSeat: player.pose === 'seated' ? player.pewSeat : null,
    kneelSlot: isKneeling ? player.kneelSlot : null
  };
  if (seatAdjusted) socket.emit('church:localSeatResolved', buildSeatResolvedPayload(player));
  return false;
}

/**
 * Schedules a deferred movement broadcast when a socket sends movement packets faster than 45ms.
 */
function scheduleDeferredPlayerMove(socket, socketState, player, elapsedMs) {
  if (socketState.pendingMoveBroadcastTimer) return;
  const waitMs = Math.max(MIN_MOVE_RETRY_WAIT_MS, MIN_MOVE_BROADCAST_GAP_MS - elapsedMs);
  socketState.pendingMoveBroadcastTimer = setTimeout(() => {
    socketState.pendingMoveBroadcastTimer = null;
    if (socket.data.boundPlayerId !== player.playerId) return;
    const cur = state.players.get(player.playerId);
    if (cur && !cur.isBot && cur.socketId === socket.id) flushPlayerMoveBroadcast(socketState, cur);
  }, waitMs);
  if (typeof socketState.pendingMoveBroadcastTimer.unref === 'function') {
    socketState.pendingMoveBroadcastTimer.unref();
  }
}

/**
 * Handles movement packets when the player is locked inside or queuing at the Confessional Booth.
 */
function handleLockedConfessionalMove(socketState, player, pkt) {
  if (player.inConfessional) {
    socketState.clearPendingMoveBroadcast();
    Object.assign(player, {
      ...BOOTH_WORLD_INFO.penitentInside, pose: 'confessing', pewSeat: null, kneelSlot: null
    });
    return true;
  }
  if (player.inConfessionalQueue && (pkt.pose === 'queuing_confession' || pkt.pose === 'confessing')) {
    socketState.clearPendingMoveBroadcast();
    player.pose = 'queuing_confession';
    player.pewSeat = null;
    player.kneelSlot = null;
    return true;
  }
  return false;
}

/**
 * Handles `player:move` to update coordinates, resolve seat collisions, and queue batched broadcasts.
 */
function handlePlayerMove(socket, socketState, pkt = {}) {
  if (!socket.data.boundPlayerId) return;
  const player = state.players.get(socket.data.boundPlayerId);
  if (!player || player.isBot) return;
  if (handleLockedConfessionalMove(socketState, player, pkt)) return;

  const ref = socketState.lastBroadcastMove || {
    x: player.x, y: player.y, z: player.z, rotY: player.rotY,
    pose: player.pose, pewSeat: player.pewSeat, kneelSlot: player.kneelSlot
  };
  applyMovementPacketToPlayer(player, pkt);

  if (player.inConfessionalQueue) {
    if (syncConfessionalQueueMovement(socket, socketState, player)) return;
  } else if (resolveRealPlayerSeatAndKneelCollision(player)) {
    socket.emit('church:localSeatResolved', buildSeatResolvedPayload(player));
  }

  const { stateTransitioned, movedSignificantly } = evaluateMovementDelta(player, ref);
  if (!stateTransitioned && !movedSignificantly) return;

  const elapsedMs = Date.now() - socketState.lastMoveBroadcastAt;
  if (!stateTransitioned && elapsedMs < MIN_MOVE_BROADCAST_GAP_MS) {
    scheduleDeferredPlayerMove(socket, socketState, player, elapsedMs);
    return;
  }
  flushPlayerMoveBroadcast(socketState, player, { immediate: stateTransitioned });
}

module.exports = {
  flushPublicMoveBatchNow,
  queuePublicMoveBroadcast,
  deletePendingPublicMove,
  resolveRealPlayerSeatAndKneelCollision,
  applyMovementPacketToPlayer,
  buildSeatResolvedPayload,
  evaluateMovementDelta,
  handlePlayerMove
};
