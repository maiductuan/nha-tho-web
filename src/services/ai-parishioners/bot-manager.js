/**
 * Autonomous AI Parishioner Spawning, Visitor Rotation, 10 Hz Physics Loop,
 * Liturgical Mass Gathering, and Director Factory (`createAiParishionerDirector`).
 *
 * @module src/services/ai-parishioners/bot-manager
 */
'use strict';

const { randomFloat, randomRange, randomInt, randomChoice } = require('../../utils/random');
const {
  AI_PROFILES, CHAT_ENTRANCE_LINES, CHAT_PRAYER_LINES, CHAT_ADMIRE_LINES,
  COORD_PRECISION, DEFAULT_TOTAL_CANDLES, RECENT_PHRASE_MAX, RECENT_ENTRANCE_MAX,
  CROSSING_Z, LEAVE_DOOR_X, COIN_FLIP_CHANCE, DEFAULT_AMBIENT_BOTS, MIN_AMBIENT_BOTS,
  STAGGER_MODULO, STAGGER_CENTER_OFFSET, LANE_OFFSET_STEP, DEFAULT_START_Z,
  DEFAULT_WALK_SPEED, INITIAL_DECISION_MIN_MS, INITIAL_DECISION_MAX_MS,
  DOOR_START_X_MIN, DOOR_START_X_MAX, DOOR_START_Z_MIN, DOOR_START_Z_MAX,
  DOOR_TARGET_Z_MIN, DOOR_TARGET_Z_MAX, DOOR_REV_MIN_MS, DOOR_REV_MAX_MS,
  DOOR_CHAT_CHANCE, DOOR_CHAT_DELAY_MS, BOOT_PEW_MIN_MS, BOOT_PEW_MAX_MS,
  BOOT_KNEEL_MIN_MS, BOOT_KNEEL_MAX_MS, BOOT_AISLE_Z_MIN, BOOT_AISLE_Z_MAX,
  BOOT_AISLE_MIN_MS, BOOT_AISLE_MAX_MS, BOOT_SHRINE_X, BOOT_SHRINE_MIN_MS,
  BOOT_SHRINE_MAX_MS, ROTATION_RESPAWN_MIN_MS, ROTATION_RESPAWN_MAX_MS,
  ROTATION_STAGGER_MAX, PHYSICS_TICK_MS, DT_MAX_SEC, DT_MIN_SEC, MS_PER_SEC,
  MASS_GATHER_BASE_MS, MASS_GATHER_STEP_MS, MASS_RESP_DELAY_MIN_MS,
  MASS_RESP_DELAY_MAX_MS, WP_REACH_MIN_DIST, WP_ROT_MIN_DIST,
  AMBIENT_CHAT_INTERVAL_MS, AMBIENT_CHAT_IDLE_MIN_MS, AMBIENT_PRAYER_POOL_CHANCE
} = require('../../config/ai-parishioners-data');
const {
  getFloorElevationAt, computePewSeatWorldCoords, pickFreePewSeat, pickFreeAltarKneelSlot
} = require('./seat-finder');
const {
  pickAntiRepeat, hasConnectedViewers, emitBotMove, emitBotChat,
  onRealPlayerJoined, onRealPlayerChat, onRealPlayerCandle
} = require('./bot-social');
const { decideNextBotTask, onRealPlayerMoved } = require('./bot-navigation');

/** Boot distribution mode constants */
const BOOT_MODE_PEW_A = 0;
const BOOT_MODE_KNEEL = 1;
const BOOT_MODE_AISLE = 2;
const BOOT_MODE_PEW_B = 3;
const PARITY_DIVISOR = 2;
const DEFAULT_HAIR_FALLBACK = -1;

/**
 * Selects the next unused AI parishioner profile from the circular cursor.
 *
 * @param {object} ctx - AI director context
 * @returns {object|null} Unused profile template or null
 */
function pickNextUnusedProfile(ctx) {
  for (let i = 0; i < AI_PROFILES.length; i++) {
    const candidate = AI_PROFILES[(ctx.profileRotationCursor + i) % AI_PROFILES.length];
    if (!ctx.state.players.has(candidate.id)) {
      ctx.profileRotationCursor = (ctx.profileRotationCursor + i + 1) % AI_PROFILES.length;
      return candidate;
    }
  }
  return null;
}

/**
 * Configures initial coordinates and arrival reverence for a bot entering through the Narthex doors.
 */
function configureEnteringDoorPlacement(ctx, tpl, ctrl) {
  const sideSign = randomFloat() < COIN_FLIP_CHANCE ? -1 : 1;
  const startX = Number((sideSign * randomRange(DOOR_START_X_MIN, DOOR_START_X_MAX)).toFixed(COORD_PRECISION));
  const startZ = Number(randomRange(DOOR_START_Z_MIN, DOOR_START_Z_MAX).toFixed(COORD_PRECISION));
  ctrl.activity = 'entering_narthex';
  ctrl.waypoints = [{ x: startX, z: randomRange(DOOR_TARGET_Z_MIN, DOOR_TARGET_Z_MAX) }];
  ctrl.pendingArrivalAction = () => {
    const b = ctx.state.players.get(tpl.id);
    if (!b) return;
    b.rotY = Math.PI;
    b.pose = 'praying';
    ctrl.activity = 'entrance_reverence';
    ctrl.nextDecisionAt = Date.now() + randomRange(DOOR_REV_MIN_MS, DOOR_REV_MAX_MS);
    emitBotMove(ctx, b);
    if (!ctx.state.mass.active && randomFloat() < DOOR_CHAT_CHANCE) {
      setTimeout(() => {
        const cur = ctx.state.players.get(tpl.id);
        if (cur) emitBotChat(ctx, cur, pickAntiRepeat(CHAT_ENTRANCE_LINES, ctx.recentPhrases, RECENT_ENTRANCE_MAX));
      }, DOOR_CHAT_DELAY_MS);
    }
  };
  return { x: startX, y: 0, z: startZ, rotY: Math.PI, pose: 'walking', pewSeat: null, kneelSlot: null };
}

/**
 * Configures initial boot placement across pews, altar kneelers, central aisle, and shrines.
 */
function configureInitialBootPlacement(ctx, tpl, ctrl, staggerIdx, now) {
  const mode = staggerIdx % STAGGER_MODULO;
  if (mode === BOOT_MODE_PEW_A || mode === BOOT_MODE_PEW_B || ctx.state.mass.active) {
    const seatIdx = pickFreePewSeat(ctx, tpl.id, false);
    const seat = computePewSeatWorldCoords(seatIdx);
    ctrl.activity = 'seated_pew';
    ctrl.nextDecisionAt = now + randomRange(BOOT_PEW_MIN_MS, BOOT_PEW_MAX_MS);
    return { x: seat.x, y: 0, z: seat.z, rotY: Math.PI, pose: 'seated', pewSeat: seatIdx, kneelSlot: null };
  }
  if (mode === BOOT_MODE_KNEEL) {
    const slot = pickFreeAltarKneelSlot(ctx, tpl.id);
    if (slot) {
      ctrl.activity = 'kneeling_prayer';
      ctrl.nextDecisionAt = now + randomRange(BOOT_KNEEL_MIN_MS, BOOT_KNEEL_MAX_MS);
      return { x: slot.x, y: slot.y, z: slot.z, rotY: Math.PI, pose: 'kneeling_altar', pewSeat: null, kneelSlot: slot.slotIndex };
    }
    const seatIdx = pickFreePewSeat(ctx, tpl.id, false);
    const seat = computePewSeatWorldCoords(seatIdx);
    return { x: seat.x, y: 0, z: seat.z, rotY: Math.PI, pose: 'seated', pewSeat: seatIdx, kneelSlot: null };
  }
  const side = staggerIdx % PARITY_DIVISOR === 0 ? -1 : 1;
  if (mode === BOOT_MODE_AISLE) {
    ctrl.nextDecisionAt = now + randomRange(BOOT_AISLE_MIN_MS, BOOT_AISLE_MAX_MS);
    return { x: side * LEAVE_DOOR_X, y: 0, z: randomRange(BOOT_AISLE_Z_MIN, BOOT_AISLE_Z_MAX), rotY: Math.PI, pose: 'standing', pewSeat: null, kneelSlot: null };
  }
  ctrl.nextDecisionAt = now + randomRange(BOOT_SHRINE_MIN_MS, BOOT_SHRINE_MAX_MS);
  return {
    x: side * BOOT_SHRINE_X, y: 0, z: CROSSING_Z,
    rotY: side < 0 ? -Math.PI / 2 : Math.PI / 2, pose: 'praying', pewSeat: null, kneelSlot: null
  };
}

/**
 * Spawns an AI parishioner from `tpl` and broadcasts `church:playerJoined`.
 *
 * @param {object} ctx - AI director context
 * @param {object} tpl - Profile template
 * @param {{ enterFromDoor?: boolean, staggerIdx?: number }} [options] - Spawn options
 * @returns {object|null} Spawned bot state or null
 */
function spawnBotFromProfile(ctx, tpl, { enterFromDoor = false, staggerIdx = 0 } = {}) {
  if (!tpl || ctx.state.players.has(tpl.id)) return null;
  const now = Date.now();
  const laneOffset = ((staggerIdx % STAGGER_MODULO) - STAGGER_CENTER_OFFSET) * LANE_OFFSET_STEP;
  const ctrl = {
    trait: tpl.trait || 'warm',
    walkSpeed: tpl.speed || DEFAULT_WALK_SPEED,
    laneOffset,
    activity: 'idle',
    lastTaskType: '',
    waypoints: [],
    pendingArrivalAction: null,
    reservedPewSeat: null,
    reservedKneelSlot: null,
    nextDecisionAt: now + randomRange(INITIAL_DECISION_MIN_MS, INITIAL_DECISION_MAX_MS)
  };

  const placement = enterFromDoor
    ? configureEnteringDoorPlacement(ctx, tpl, ctrl)
    : configureInitialBootPlacement(ctx, tpl, ctrl, staggerIdx, now);

  const bot = {
    playerId: tpl.id,
    socketId: null,
    nickname: tpl.nickname,
    gender: tpl.gender,
    outfitId: tpl.outfitId,
    bodyType: tpl.bodyType || 'balanced',
    hairId: Number.isFinite(tpl.hairId) ? tpl.hairId : DEFAULT_HAIR_FALLBACK,
    accessoryId: Number.isFinite(tpl.accessoryId) ? tpl.accessoryId : 0,
    x: placement.x,
    y: placement.y,
    z: placement.z ?? DEFAULT_START_Z,
    rotY: placement.rotY,
    pose: placement.pose,
    pewSeat: placement.pewSeat,
    kneelSlot: placement.kneelSlot,
    holdingCandle: false,
    isBot: true,
    joinedAt: now,
    messagesCount: 0,
    candlesLitCount: 0,
    rosaryBeadsCount: 0,
    level: Math.max(1, Number(tpl.level) || 5),
    exp: 0
  };

  ctx.state.players.set(bot.playerId, bot);
  ctx.botControllers.set(bot.playerId, ctrl);
  ctx.io.emit('church:playerJoined', ctx.serializePlayer(bot));
  return bot;
}

/**
 * Despawns `botId` when reaching the Narthex exit and schedules a replacement visitor arrival.
 *
 * @param {object} ctx - AI director context
 * @param {string} botId - Departing bot player ID
 */
function despawnBotForRotation(ctx, botId) {
  const existing = ctx.state.players.get(botId);
  ctx.botControllers.delete(botId);
  if (!existing || !existing.isBot) return;

  ctx.state.players.delete(botId);
  ctx.io.emit('church:playerLeft', {
    playerId: botId, nickname: existing.nickname, gender: existing.gender, walkOut: false, reason: 'left'
  });
  ctx.broadcastOnlineStats();

  if (ctx.pendingRotationSpawnTimer) clearTimeout(ctx.pendingRotationSpawnTimer);
  ctx.pendingRotationSpawnTimer = setTimeout(() => {
    ctx.pendingRotationSpawnTimer = null;
    if (!ctx.state.settings.ambientBotsEnabled) return;
    const desired = Math.min(AI_PROFILES.length, ctx.state.settings.ambientBotsCount || DEFAULT_AMBIENT_BOTS);
    if (ctx.botControllers.size < desired) {
      const nextTpl = pickNextUnusedProfile(ctx);
      if (nextTpl) {
        spawnBotFromProfile(ctx, nextTpl, { enterFromDoor: true, staggerIdx: randomInt(0, ROTATION_STAGGER_MAX) });
        ctx.broadcastOnlineStats();
      }
    }
  }, randomRange(ROTATION_RESPAWN_MIN_MS, ROTATION_RESPAWN_MAX_MS));
}

/**
 * Synchronizes active AI parishioners with `state.settings.ambientBotsEnabled` and `ambientBotsCount`.
 *
 * @param {object} ctx - AI director context
 */
function syncAmbientBots(ctx) {
  const enabled = Boolean(ctx.state.settings.ambientBotsEnabled);
  const targetCount = Math.min(
    AI_PROFILES.length,
    Math.max(MIN_AMBIENT_BOTS, Number(ctx.state.settings.ambientBotsCount) || DEFAULT_AMBIENT_BOTS)
  );

  if (!enabled) {
    if (ctx.pendingRotationSpawnTimer) {
      clearTimeout(ctx.pendingRotationSpawnTimer);
      ctx.pendingRotationSpawnTimer = null;
    }
    let removedAny = false;
    for (const [pid, p] of Array.from(ctx.state.players.entries())) {
      if (p.isBot) {
        ctx.state.players.delete(pid);
        ctx.botControllers.delete(pid);
        ctx.io.emit('church:playerLeft', { playerId: pid, nickname: p.nickname, walkOut: false });
        removedAny = true;
      }
    }
    if (removedAny) ctx.broadcastOnlineStats();
    return;
  }

  const currentBotIds = Array.from(ctx.botControllers.keys());
  if (currentBotIds.length > targetCount) {
    for (const pid of currentBotIds.slice(targetCount)) {
      const p = ctx.state.players.get(pid);
      ctx.state.players.delete(pid);
      ctx.botControllers.delete(pid);
      if (p) ctx.io.emit('church:playerLeft', { playerId: pid, nickname: p.nickname, walkOut: true });
    }
  }

  const existingCount = ctx.botControllers.size;
  const needed = targetCount - existingCount;
  for (let i = 0; i < needed; i++) {
    const tpl = pickNextUnusedProfile(ctx);
    if (!tpl) break;
    spawnBotFromProfile(ctx, tpl, { enterFromDoor: existingCount > 0 && i > 0, staggerIdx: existingCount + i });
  }
  ctx.broadcastOnlineStats();
}

/**
 * Gathers wandering bots into pews when Mass begins and emits congregational responses on step transitions.
 */
function observeMassStepTransition(ctx, now) {
  const massKey = ctx.state.mass.active ? `${ctx.state.mass.sessionCounter}_${ctx.state.mass.stepIndex}` : 'inactive';
  if (massKey === ctx.lastObservedMassStepKey) return;

  const prevWasInactive = ctx.lastObservedMassStepKey === 'inactive';
  ctx.lastObservedMassStepKey = massKey;
  if (!ctx.state.mass.active) return;

  if (prevWasInactive) {
    let delayIdx = 0;
    for (const [pid, ctrl] of ctx.botControllers.entries()) {
      const bot = ctx.state.players.get(pid);
      if (bot && bot.pose !== 'seated' && bot.pose !== 'kneeling_altar') {
        ctrl.nextDecisionAt = now + MASS_GATHER_BASE_MS + delayIdx * MASS_GATHER_STEP_MS;
        ctrl.waypoints = [];
        ctrl.pendingArrivalAction = null;
        delayIdx++;
      }
    }
  }

  const respText = String(ctx.state.mass.congregationResponse || '').trim();
  if (!respText) return;
  const activeBots = Array.from(ctx.botControllers.keys()).map((id) => ctx.state.players.get(id)).filter(Boolean);
  const responder = randomChoice(activeBots);
  if (responder) {
    setTimeout(() => {
      if (ctx.state.mass.active && ctx.state.players.has(responder.playerId)) {
        emitBotChat(ctx, responder, `🙏 ${respText}`, { force: true });
      }
    }, randomRange(MASS_RESP_DELAY_MIN_MS, MASS_RESP_DELAY_MAX_MS));
  }
}

/**
 * Advances `bot` along `ctrl.waypoints[0]` for a single `dt` physics step.
 */
function stepBotAlongWaypoints(ctx, bot, ctrl, dt) {
  const wp = ctrl.waypoints[0];
  const dx = wp.x - bot.x;
  const dz = wp.z - bot.z;
  const dist = Math.hypot(dx, dz);
  const step = ctrl.walkSpeed * dt;

  if (dist > Math.max(WP_REACH_MIN_DIST, step)) {
    bot.x += (dx / dist) * step;
    bot.z += (dz / dist) * step;
    bot.y = getFloorElevationAt(bot.x, bot.z);
    bot.rotY = Math.atan2(dx, dz);
    bot.pose = 'walking';
    emitBotMove(ctx, bot);
    return;
  }

  bot.x = wp.x;
  bot.z = wp.z;
  bot.y = Number.isFinite(wp.y) ? wp.y : getFloorElevationAt(bot.x, bot.z);
  ctrl.waypoints.shift();

  if (ctrl.waypoints.length === 0) {
    if (typeof ctrl.pendingArrivalAction === 'function') {
      const fn = ctrl.pendingArrivalAction;
      ctrl.pendingArrivalAction = null;
      fn();
    } else {
      bot.pose = 'standing';
      emitBotMove(ctx, bot);
    }
    return;
  }

  const nextWp = ctrl.waypoints[0];
  const ndx = nextWp.x - bot.x;
  const ndz = nextWp.z - bot.z;
  if (Math.hypot(ndx, ndz) > WP_ROT_MIN_DIST) {
    bot.rotY = Math.atan2(ndx, ndz);
  }
  bot.pose = 'walking';
  emitBotMove(ctx, bot);
}

/**
 * Runs a single 10 Hz physics and task-decision tick across all active AI parishioners.
 *
 * @param {object} ctx - AI director context
 */
function runPhysicsTick(ctx) {
  const now = Date.now();
  const dt = Math.min(DT_MAX_SEC, Math.max(DT_MIN_SEC, (now - ctx.lastTickAt) / MS_PER_SEC));
  ctx.lastTickAt = now;

  if (!ctx.state.settings.ambientBotsEnabled || ctx.botControllers.size === 0) return;
  if (!hasConnectedViewers(ctx) && !ctx.state.mass.active) return;

  observeMassStepTransition(ctx, now);

  for (const [pid, ctrl] of ctx.botControllers.entries()) {
    const bot = ctx.state.players.get(pid);
    if (!bot || !bot.isBot) {
      ctx.botControllers.delete(pid);
      continue;
    }
    if (ctrl.waypoints.length > 0) {
      stepBotAlongWaypoints(ctx, bot, ctrl, dt);
      continue;
    }
    if (now >= ctrl.nextDecisionAt) {
      decideNextBotTask(ctx, bot, ctrl);
    }
  }
}

/**
 * Runs the periodic ambient prayer/admiration chat tick outside of Holy Mass.
 *
 * @param {object} ctx - AI director context
 */
function runAmbientChatTick(ctx) {
  if (!ctx.state.settings.ambientBotsEnabled || ctx.state.mass.active) return;
  if (!hasConnectedViewers(ctx)) return;
  if (Date.now() - ctx.lastGlobalBotChatAt < AMBIENT_CHAT_IDLE_MIN_MS) return;

  const bots = Array.from(ctx.botControllers.keys())
    .map((id) => ctx.state.players.get(id))
    .filter((b) => b && b.pose !== 'walking');
  const speaker = randomChoice(bots);
  if (!speaker) return;

  const pool = randomFloat() < AMBIENT_PRAYER_POOL_CHANCE ? CHAT_PRAYER_LINES : CHAT_ADMIRE_LINES;
  emitBotChat(ctx, speaker, pickAntiRepeat(pool, ctx.recentPhrases, RECENT_PHRASE_MAX));
}

/**
 * Creates the Autonomous 3D AI Parishioner Director instance.
 *
 * @param {object} options - Director dependencies and state references
 * @returns {object} AI parishioner director API
 */
function createAiParishionerDirector({
  io, state, totalCandles = DEFAULT_TOTAL_CANDLES, serializePlayer,
  broadcastOnlineStats, pushRecentEvent, saveWebChatMessage, queuePublicMoveBroadcast
}) {
  const ctx = {
    io, state, totalCandles, serializePlayer, broadcastOnlineStats,
    pushRecentEvent, saveWebChatMessage, queuePublicMoveBroadcast,
    botControllers: new Map(), recentPhrases: new Set(), recentCandleNotes: new Set(),
    profileRotationCursor: 0, lastGlobalBotChatAt: 0, lastGlobalBotCandleAt: 0,
    lastGlobalRotationAt: Date.now(), lastWelcomeReplyAt: 0, lastSocialReplyAt: 0,
    lastObservedMassStepKey: '', pendingRotationSpawnTimer: null,
    lastTickAt: Date.now(), despawnBotForRotation: null
  };
  ctx.despawnBotForRotation = (botId) => despawnBotForRotation(ctx, botId);

  const loopTimer = setInterval(() => runPhysicsTick(ctx), PHYSICS_TICK_MS);
  if (typeof loopTimer.unref === 'function') loopTimer.unref();

  const ambientChatTimer = setInterval(() => runAmbientChatTick(ctx), AMBIENT_CHAT_INTERVAL_MS);
  if (typeof ambientChatTimer.unref === 'function') ambientChatTimer.unref();

  return {
    AI_PROFILES,
    computePewSeatWorldCoords,
    syncAmbientBots: () => syncAmbientBots(ctx),
    onRealPlayerJoined: (player) => onRealPlayerJoined(ctx, player),
    onRealPlayerChat: (player, msg) => onRealPlayerChat(ctx, player, msg),
    onRealPlayerCandle: (player) => onRealPlayerCandle(ctx, player),
    onRealPlayerMoved: (player) => onRealPlayerMoved(ctx, player),
    stop: () => {
      clearInterval(loopTimer);
      clearInterval(ambientChatTimer);
      if (ctx.pendingRotationSpawnTimer) {
        clearTimeout(ctx.pendingRotationSpawnTimer);
        ctx.pendingRotationSpawnTimer = null;
      }
    }
  };
}

module.exports = {
  pickNextUnusedProfile,
  spawnBotFromProfile,
  despawnBotForRotation,
  syncAmbientBots,
  runPhysicsTick,
  runAmbientChatTick,
  createAiParishionerDirector
};
