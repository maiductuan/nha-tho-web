/**
 * Obstacle-Free Grand Basilica Waypoint Planner, Task Assigners, and Autonomous
 * Decision Engine for AI Parishioners.
 *
 * @module src/services/ai-parishioners/bot-navigation
 */
'use strict';

const { randomFloat, randomRange, randomInt } = require('../../utils/random');
const {
  AI_PROFILES, CHAT_PRAYER_LINES, CHAT_ADMIRE_LINES, CHAT_FAREWELL_LINES, PEW_OUTER_AISLE_X,
  RECENT_PHRASE_MAX, RECENT_ADMIRE_MAX, RECENT_FAREWELL_MAX, CROSSING_Z, REAR_NARTHEX_Z,
  MID_NAVE_SPLIT_Z, CENTER_LANE_BASE_X, CORRIDOR_LANE_BASE_X, PORTAL_LANE_BASE_X, KNEEL_APPROACH_Z,
  SANCTUARY_CANDLE_APPROACH_Z, EXTERIOR_BOUNDARY_Z, COURTYARD_FAR_Z, COURTYARD_MID_Z,
  COURTYARD_GROTTO_PASS_Z, NARTHEX_DOOR_Z, TRANSEPT_BOUNDARY_X, OUTER_AISLE_BOUNDARY_X,
  FRONT_NAVE_Z, FRONT_NAVE_BOUNDARY_X, DEEP_SANCTUARY_Z, RETRY_DECISION_DELAY_MS,
  SIT_DURATION_MIN_MS, SIT_DURATION_MAX_MS, SIT_CHAT_CHANCE, SIT_CHAT_DELAY_MIN_MS,
  SIT_CHAT_DELAY_MAX_MS, KNEEL_DURATION_MIN_MS, KNEEL_DURATION_MAX_MS, KNEEL_CHAT_CHANCE,
  KNEEL_CHAT_DELAY_MIN_MS, KNEEL_CHAT_DELAY_MAX_MS, SANC_CANDLE_X_MIN, SANC_CANDLE_X_MAX,
  SANC_CANDLE_Z, SANC_CANDLE_ROT_OFFSET, CHAPEL_CANDLE_X_MIN, CHAPEL_CANDLE_X_MAX,
  CHAPEL_CANDLE_Z_MIN, CHAPEL_CANDLE_Z_MAX, CANDLE_STAY_MIN_MS, CANDLE_STAY_MAX_MS,
  CANDLE_LIGHT_DELAY_MS, SHRINE_X_MIN, SHRINE_X_MAX, SHRINE_Z_MIN, SHRINE_Z_MAX,
  SHRINE_STAY_MIN_MS, SHRINE_STAY_MAX_MS, SHRINE_CHAT_CHANCE, SHRINE_CHAT_DELAY_MIN_MS,
  SHRINE_CHAT_DELAY_MAX_MS, BOARD_X_MIN, BOARD_X_MAX, BOARD_Z_MIN, BOARD_Z_MAX, BOARD_LOOK_X,
  BOARD_LOOK_Z, BOARD_STAY_MIN_MS, BOARD_STAY_MAX_MS, BOARD_CHAT_CHANCE, BOARD_CHAT_DELAY_MIN_MS,
  BOARD_CHAT_DELAY_MAX_MS, STROLL_Z_MIN, STROLL_Z_MAX, STROLL_ROT_OFFSET, STROLL_PRAY_CHANCE,
  STROLL_STAY_MIN_MS, STROLL_STAY_MAX_MS, STROLL_CHAT_CHANCE, STROLL_CHAT_DELAY_MIN_MS,
  STROLL_CHAT_DELAY_MAX_MS, PRAY_STAND_X_RANGE, PRAY_STAND_FRONT_CHANCE, PRAY_STAND_FRONT_Z_MIN,
  PRAY_STAND_FRONT_Z_MAX, PRAY_STAND_REAR_Z_MIN, PRAY_STAND_REAR_Z_MAX, PRAY_STAND_STAY_MIN_MS,
  PRAY_STAND_STAY_MAX_MS, GROTTO_X_MIN, GROTTO_X_MAX, GROTTO_Z_MIN, GROTTO_Z_MAX, GROTTO_LOOK_X,
  GROTTO_LOOK_Z, GROTTO_PRAY_CHANCE, GROTTO_STAY_MIN_MS, GROTTO_STAY_MAX_MS, GROTTO_CHAT_CHANCE,
  GROTTO_CHAT_DELAY_MIN_MS, GROTTO_CHAT_DELAY_MAX_MS, LEAVE_DOOR_X, LEAVE_CHAT_CHANCE,
  COIN_FLIP_CHANCE, MASS_STAY_MIN_MS, MASS_STAY_MAX_MS, MASS_KNEEL_CHANCE, PEW_STAND_PRAY_CHANCE,
  PEW_STAND_PRAY_MIN_MS, PEW_STAND_PRAY_MAX_MS, DEFAULT_AMBIENT_BOTS, ROTATION_GLOBAL_COOLDOWN_MS,
  ROTATION_MIN_TENURE_MS, ROTATION_CHANCE, CANDLE_GLOBAL_COOLDOWN_MS, WEIGHT_CANDLE_DEVOUT,
  WEIGHT_CANDLE_STD, WEIGHT_KNEEL_DEVOUT, WEIGHT_KNEEL_STD, WEIGHT_SIT_REPEAT, WEIGHT_SIT_FRESH,
  WEIGHT_SHRINE_DEVOUT, WEIGHT_SHRINE_STD, WEIGHT_STROLL_PILGRIM, WEIGHT_STROLL_STD,
  WEIGHT_PRAY_STAND, WEIGHT_GROTTO_HIGH, WEIGHT_GROTTO_STD, MAX_STAND_INDEX
} = require('../../config/ai-parishioners-data');
const {
  computePewSeatWorldCoords, getOccupiedPewSeats, getOccupiedKneelSlots,
  pickFreePewSeat, pickFreeAltarKneelSlot
} = require('./seat-finder');
const { pickAntiRepeat, emitBotMove, emitBotChat, performBotLightCandle } = require('./bot-social');

/**
 * Schedules a delayed ambiance chat message if `bot` remains in `expectedActivity` outside Mass.
 */
function scheduleActivityChatIfEligible(ctx, bot, ctrl, opts) {
  if (ctx.state.mass.active || randomFloat() >= opts.chance) return;
  setTimeout(() => {
    if (!ctx.state.players.has(bot.playerId) || ctx.state.mass.active) return;
    if (ctrl.activity === opts.expectedActivity) {
      emitBotChat(ctx, bot, pickAntiRepeat(opts.pool, ctx.recentPhrases, opts.maxRecent));
    }
  }, randomRange(opts.minDelay, opts.maxDelay));
}

/**
 * Finalizes arrival state for standing/praying/admiring tasks and schedules optional chat.
 */
function finishStandingArrival(ctx, bot, ctrl, opts) {
  const rotY = typeof opts.rotY === 'function' ? opts.rotY() : opts.rotY;
  Object.assign(bot, { pewSeat: null, kneelSlot: null, rotY, pose: opts.pose });
  ctrl.activity = opts.activity;
  ctrl.nextDecisionAt = Date.now() + randomRange(opts.minStay, opts.maxStay);
  emitBotMove(ctx, bot);
  if (opts.chat) {
    scheduleActivityChatIfEligible(ctx, bot, ctrl, { expectedActivity: opts.activity, ...opts.chat });
  }
}

/**
 * Appends a 3-point route through the Crossing Corridor (`z = -2.8`) toward `(tx, tz)`.
 */
function pushCrossingSideWaypoints(wps, side, laneOffset, tx, tz, corridorZ = CROSSING_Z) {
  const laneX = side * (CORRIDOR_LANE_BASE_X + laneOffset);
  wps.push({ x: laneX, z: corridorZ }, { x: tx, z: corridorZ }, { x: tx, z: tz });
}

/**
 * Builds exit waypoints when a bot is currently seated in a pew or kneeling at the altar rail.
 */
function buildSeatedOrKneelingExitWps(bot, laneJitter) {
  if (bot.pewSeat !== null && bot.pewSeat !== undefined) {
    const seat = computePewSeatWorldCoords(bot.pewSeat);
    bot.pewSeat = null;
    const wps = [{ x: bot.x, z: seat.walkwayZ }];
    const centerLaneX = seat.side * (CENTER_LANE_BASE_X + laneJitter);
    if (seat.block === 'outer') {
      const crossZ = seat.walkwayZ < MID_NAVE_SPLIT_Z ? CROSSING_Z : REAR_NARTHEX_Z;
      wps.push({ x: seat.aisleX, z: seat.walkwayZ }, { x: seat.aisleX, z: crossZ }, { x: centerLaneX, z: crossZ });
    } else {
      wps.push({ x: centerLaneX, z: seat.walkwayZ });
    }
    return wps;
  }
  if (bot.kneelSlot !== null && bot.kneelSlot !== undefined) {
    const sideSign = bot.x < 0 ? -1 : 1;
    bot.kneelSlot = null;
    return [{ x: bot.x, z: KNEEL_APPROACH_Z }, { x: sideSign * (CENTER_LANE_BASE_X + laneJitter), z: KNEEL_APPROACH_Z }];
  }
  return null;
}

/**
 * Builds obstacle-free waypoints guiding `bot` from its current zone back to the Central Aisle.
 *
 * @param {object} bot - AI parishioner state object
 * @param {object} ctrl - Bot navigation controller
 * @returns {Array<{ x: number, z: number, y?: number }>} Waypoint list
 */
function buildExitToCenterAisleWaypoints(bot, ctrl) {
  const laneJitter = ctrl.laneOffset;
  const fromSeatOrKneel = buildSeatedOrKneelingExitWps(bot, laneJitter);
  if (fromSeatOrKneel) return fromSeatOrKneel;

  const sideSign = bot.x < 0 ? -1 : 1;
  const corridorX = sideSign * (CORRIDOR_LANE_BASE_X + laneJitter);
  if (bot.z > EXTERIOR_BOUNDARY_Z) {
    const portalX = sideSign * (PORTAL_LANE_BASE_X + laneJitter);
    return [{ x: portalX, z: COURTYARD_FAR_Z }, { x: portalX, z: COURTYARD_MID_Z }, { x: portalX, z: NARTHEX_DOOR_Z }];
  }
  if (Math.abs(bot.x) > TRANSEPT_BOUNDARY_X) {
    return [{ x: bot.x, z: CROSSING_Z }, { x: corridorX, z: CROSSING_Z }];
  }
  if (Math.abs(bot.x) > OUTER_AISLE_BOUNDARY_X) {
    const crossZ = bot.z < MID_NAVE_SPLIT_Z ? CROSSING_Z : REAR_NARTHEX_Z;
    const aisleX = sideSign * PEW_OUTER_AISLE_X;
    return [{ x: aisleX, z: bot.z }, { x: aisleX, z: crossZ }, { x: corridorX, z: crossZ }];
  }
  if (bot.z < FRONT_NAVE_Z && Math.abs(bot.x) > FRONT_NAVE_BOUNDARY_X) {
    const safeZ = bot.z < DEEP_SANCTUARY_Z ? SANCTUARY_CANDLE_APPROACH_Z : CROSSING_Z;
    return [{ x: bot.x, z: safeZ }, { x: corridorX, z: safeZ }];
  }
  return Math.abs(bot.x) > FRONT_NAVE_BOUNDARY_X ? [{ x: corridorX, z: bot.z }] : [];
}

/**
 * Assigns a pew-sitting navigation route and arrival callback to `bot`.
 */
function assignSitPewTask(ctx, bot, ctrl, task, wps) {
  const seat = computePewSeatWorldCoords(task.seatIndex);
  ctrl.reservedPewSeat = seat.seatIndex;
  const centerLaneX = seat.side * (CENTER_LANE_BASE_X + ctrl.laneOffset);
  if (seat.block === 'outer') {
    const crossZ = seat.walkwayZ < MID_NAVE_SPLIT_Z ? CROSSING_Z : REAR_NARTHEX_Z;
    wps.push({ x: centerLaneX, z: crossZ }, { x: seat.aisleX, z: crossZ }, { x: seat.aisleX, z: seat.walkwayZ });
  } else {
    wps.push({ x: centerLaneX, z: seat.walkwayZ });
  }
  wps.push({ x: seat.x, z: seat.walkwayZ }, { x: seat.x, z: seat.z });
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_pew';
  ctrl.pendingArrivalAction = () => {
    ctrl.reservedPewSeat = null;
    if (getOccupiedPewSeats(ctx, bot.playerId).has(seat.seatIndex)) {
      ctrl.nextDecisionAt = Date.now() + RETRY_DECISION_DELAY_MS;
      bot.pose = 'standing';
      emitBotMove(ctx, bot);
      return;
    }
    Object.assign(bot, { pewSeat: seat.seatIndex, kneelSlot: null, x: seat.x, y: 0, z: seat.z, rotY: Math.PI, pose: 'seated' });
    ctrl.activity = 'seated_pew';
    ctrl.nextDecisionAt = Date.now() + randomRange(SIT_DURATION_MIN_MS, SIT_DURATION_MAX_MS);
    emitBotMove(ctx, bot);
    scheduleActivityChatIfEligible(ctx, bot, ctrl, {
      expectedActivity: 'seated_pew', pool: CHAT_PRAYER_LINES, maxRecent: RECENT_PHRASE_MAX,
      chance: SIT_CHAT_CHANCE, minDelay: SIT_CHAT_DELAY_MIN_MS, maxDelay: SIT_CHAT_DELAY_MAX_MS
    });
  };
}

/**
 * Assigns an Altar Rail kneeling navigation route and arrival callback to `bot`.
 */
function assignKneelAltarTask(ctx, bot, ctrl, task, wps) {
  const slot = task.slot;
  ctrl.reservedKneelSlot = slot.slotIndex;
  const laneX = (slot.x < 0 ? -1 : 1) * (CENTER_LANE_BASE_X + ctrl.laneOffset);
  wps.push({ x: laneX, z: KNEEL_APPROACH_Z }, { x: slot.x, z: KNEEL_APPROACH_Z }, { x: slot.x, z: slot.z, y: slot.y });
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_kneel';
  ctrl.pendingArrivalAction = () => {
    ctrl.reservedKneelSlot = null;
    if (getOccupiedKneelSlots(ctx, bot.playerId).has(slot.slotIndex)) {
      ctrl.nextDecisionAt = Date.now() + RETRY_DECISION_DELAY_MS;
      bot.pose = 'standing';
      emitBotMove(ctx, bot);
      return;
    }
    Object.assign(bot, { kneelSlot: slot.slotIndex, pewSeat: null, x: slot.x, y: slot.y, z: slot.z, rotY: Math.PI, pose: 'kneeling_altar' });
    ctrl.activity = 'kneeling_prayer';
    ctrl.nextDecisionAt = Date.now() + randomRange(KNEEL_DURATION_MIN_MS, KNEEL_DURATION_MAX_MS);
    emitBotMove(ctx, bot);
    scheduleActivityChatIfEligible(ctx, bot, ctrl, {
      expectedActivity: 'kneeling_prayer', pool: CHAT_PRAYER_LINES, maxRecent: RECENT_PHRASE_MAX,
      chance: KNEEL_CHAT_CHANCE, minDelay: KNEEL_CHAT_DELAY_MIN_MS, maxDelay: KNEEL_CHAT_DELAY_MAX_MS
    });
  };
}

/**
 * Assigns a Votive Candle lighting route and arrival callback to `bot`.
 */
function assignLightCandleTask(ctx, bot, ctrl, task, wps) {
  const standIdx = task.standIndex;
  let faceRot = Math.PI;
  if (standIdx === 0 || standIdx === 1) {
    const side = standIdx === 0 ? -1 : 1;
    const tx = side * randomRange(SANC_CANDLE_X_MIN, SANC_CANDLE_X_MAX);
    faceRot = Math.PI + (side < 0 ? SANC_CANDLE_ROT_OFFSET : -SANC_CANDLE_ROT_OFFSET);
    pushCrossingSideWaypoints(wps, side, ctrl.laneOffset, tx, SANC_CANDLE_Z, SANCTUARY_CANDLE_APPROACH_Z);
  } else {
    const side = standIdx === 2 ? -1 : 1;
    const tx = side * randomRange(CHAPEL_CANDLE_X_MIN, CHAPEL_CANDLE_X_MAX);
    faceRot = side < 0 ? -Math.PI / 2 : Math.PI / 2;
    pushCrossingSideWaypoints(wps, side, ctrl.laneOffset, tx, randomRange(CHAPEL_CANDLE_Z_MIN, CHAPEL_CANDLE_Z_MAX), CROSSING_Z);
  }
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_candle';
  ctrl.pendingArrivalAction = () => {
    finishStandingArrival(ctx, bot, ctrl, {
      rotY: faceRot, pose: 'praying', activity: 'lighting_candle',
      minStay: CANDLE_STAY_MIN_MS, maxStay: CANDLE_STAY_MAX_MS
    });
    setTimeout(() => {
      if (ctx.state.players.has(bot.playerId)) performBotLightCandle(ctx, bot, standIdx);
    }, CANDLE_LIGHT_DELAY_MS);
  };
}

/**
 * Assigns a Transept Shrine visit (Marian or St. Joseph Chapel) to `bot`.
 */
function assignVisitShrineTask(ctx, bot, ctrl, task, wps) {
  const side = task.side;
  const tx = side * randomRange(SHRINE_X_MIN, SHRINE_X_MAX);
  pushCrossingSideWaypoints(wps, side, ctrl.laneOffset, tx, randomRange(SHRINE_Z_MIN, SHRINE_Z_MAX), CROSSING_Z);
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_shrine';
  ctrl.pendingArrivalAction = () => finishStandingArrival(ctx, bot, ctrl, {
    rotY: side < 0 ? -Math.PI / 2 : Math.PI / 2, pose: 'praying', activity: 'praying_at_shrine',
    minStay: SHRINE_STAY_MIN_MS, maxStay: SHRINE_STAY_MAX_MS,
    chat: { pool: CHAT_PRAYER_LINES, maxRecent: RECENT_PHRASE_MAX, chance: SHRINE_CHAT_CHANCE, minDelay: SHRINE_CHAT_DELAY_MIN_MS, maxDelay: SHRINE_CHAT_DELAY_MAX_MS }
  });
}

/**
 * Assigns a 3D Honor Board admiration route to `bot`.
 */
function assignAdmireBoardTask(ctx, bot, ctrl, task, wps) {
  const side = task.side;
  const tx = side * randomRange(BOARD_X_MIN, BOARD_X_MAX);
  pushCrossingSideWaypoints(wps, side, ctrl.laneOffset, tx, randomRange(BOARD_Z_MIN, BOARD_Z_MAX), CROSSING_Z);
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_board';
  ctrl.pendingArrivalAction = () => finishStandingArrival(ctx, bot, ctrl, {
    rotY: () => Math.atan2(side * BOARD_LOOK_X - bot.x, BOARD_LOOK_Z - bot.z), pose: 'standing',
    activity: 'admiring_board', minStay: BOARD_STAY_MIN_MS, maxStay: BOARD_STAY_MAX_MS,
    chat: { pool: CHAT_ADMIRE_LINES, maxRecent: RECENT_ADMIRE_MAX, chance: BOARD_CHAT_CHANCE, minDelay: BOARD_CHAT_DELAY_MIN_MS, maxDelay: BOARD_CHAT_DELAY_MAX_MS }
  });
}

/**
 * Assigns an Outer Side Promenade stroll route to `bot`.
 */
function assignStrollSideAisleTask(ctx, bot, ctrl, task, wps) {
  const side = task.side;
  const entryZ = bot.z < MID_NAVE_SPLIT_Z ? CROSSING_Z : REAR_NARTHEX_Z;
  pushCrossingSideWaypoints(wps, side, ctrl.laneOffset, side * PEW_OUTER_AISLE_X, randomRange(STROLL_Z_MIN, STROLL_Z_MAX), entryZ);
  ctrl.waypoints = wps;
  ctrl.activity = 'strolling_aisle';
  ctrl.pendingArrivalAction = () => finishStandingArrival(ctx, bot, ctrl, {
    rotY: Math.PI + (side < 0 ? -STROLL_ROT_OFFSET : STROLL_ROT_OFFSET),
    pose: randomFloat() < STROLL_PRAY_CHANCE ? 'praying' : 'standing', activity: 'admiring_aisle',
    minStay: STROLL_STAY_MIN_MS, maxStay: STROLL_STAY_MAX_MS,
    chat: { pool: CHAT_ADMIRE_LINES, maxRecent: RECENT_ADMIRE_MAX, chance: STROLL_CHAT_CHANCE, minDelay: STROLL_CHAT_DELAY_MIN_MS, maxDelay: STROLL_CHAT_DELAY_MAX_MS }
  });
}

/**
 * Assigns a standing prayer spot in the Crossing Plaza or Rear Narthex to `bot`.
 */
function assignPrayStandingTask(ctx, bot, ctrl, _task, wps) {
  const spotX = randomRange(-PRAY_STAND_X_RANGE, PRAY_STAND_X_RANGE);
  const isFront = randomFloat() < PRAY_STAND_FRONT_CHANCE;
  const spotZ = isFront ? randomRange(PRAY_STAND_FRONT_Z_MIN, PRAY_STAND_FRONT_Z_MAX) : randomRange(PRAY_STAND_REAR_Z_MIN, PRAY_STAND_REAR_Z_MAX);
  wps.push({ x: spotX, z: spotZ });
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_pray';
  ctrl.pendingArrivalAction = () => finishStandingArrival(ctx, bot, ctrl, {
    rotY: Math.PI, pose: 'praying', activity: 'standing_prayer',
    minStay: PRAY_STAND_STAY_MIN_MS, maxStay: PRAY_STAND_STAY_MAX_MS
  });
}

/**
 * Assigns an exterior pilgrimage to the Bethlehem Nativity Grotto (`Hang Đá Bêlem`).
 */
function assignVisitGrottoTask(ctx, bot, ctrl, _task, wps) {
  const portalX = (randomFloat() < COIN_FLIP_CHANCE ? -1 : 1) * (PORTAL_LANE_BASE_X + ctrl.laneOffset);
  wps.push(
    { x: portalX, z: NARTHEX_DOOR_Z }, { x: portalX, z: COURTYARD_GROTTO_PASS_Z },
    { x: portalX, z: COURTYARD_FAR_Z },
    { x: randomRange(GROTTO_X_MIN, GROTTO_X_MAX), z: randomRange(GROTTO_Z_MIN, GROTTO_Z_MAX) }
  );
  ctrl.waypoints = wps;
  ctrl.activity = 'walking_to_grotto';
  ctrl.pendingArrivalAction = () => finishStandingArrival(ctx, bot, ctrl, {
    rotY: () => Math.atan2(GROTTO_LOOK_X - bot.x, GROTTO_LOOK_Z - bot.z),
    pose: randomFloat() < GROTTO_PRAY_CHANCE ? 'praying' : 'standing', activity: 'praying_at_grotto',
    minStay: GROTTO_STAY_MIN_MS, maxStay: GROTTO_STAY_MAX_MS,
    chat: { pool: CHAT_ADMIRE_LINES, maxRecent: RECENT_PHRASE_MAX, chance: GROTTO_CHAT_CHANCE, minDelay: GROTTO_CHAT_DELAY_MIN_MS, maxDelay: GROTTO_CHAT_DELAY_MAX_MS }
  });
}

/**
 * Assigns a departure route through the Grand Narthex Doors for visitor rotation.
 */
function assignLeaveChurchTask(ctx, bot, ctrl, _task, wps) {
  wps.push({ x: (bot.x < 0 ? -1 : 1) * LEAVE_DOOR_X, z: NARTHEX_DOOR_Z });
  ctrl.waypoints = wps;
  ctrl.activity = 'leaving_church';
  if (randomFloat() < LEAVE_CHAT_CHANCE) {
    emitBotChat(ctx, bot, pickAntiRepeat(CHAT_FAREWELL_LINES, ctx.recentPhrases, RECENT_FAREWELL_MAX));
  }
  ctrl.pendingArrivalAction = () => {
    if (typeof ctx.despawnBotForRotation === 'function') ctx.despawnBotForRotation(bot.playerId);
  };
}

/** Lookup map of task handlers by task type */
const TASK_ASSIGNERS = {
  sit_pew: assignSitPewTask, kneel_altar: assignKneelAltarTask, light_candle: assignLightCandleTask,
  visit_shrine: assignVisitShrineTask, admire_board: assignAdmireBoardTask,
  stroll_side_aisle: assignStrollSideAisleTask, pray_standing: assignPrayStandingTask,
  visit_grotto: assignVisitGrottoTask, leave_church: assignLeaveChurchTask
};

/**
 * Resets any previous reservations on `ctrl` and dispatches `task` to its waypoint handler.
 *
 * @param {object} ctx - AI director context
 * @param {object} bot - AI parishioner state object
 * @param {object} ctrl - Bot navigation controller
 * @param {object} task - Selected task descriptor
 */
function assignBotTask(ctx, bot, ctrl, task) {
  ctrl.reservedPewSeat = null;
  ctrl.reservedKneelSlot = null;
  ctrl.pendingArrivalAction = null;
  const wps = buildExitToCenterAisleWaypoints(bot, ctrl);
  const handler = task && TASK_ASSIGNERS[task.type];
  if (handler) handler(ctx, bot, ctrl, task, wps);
}

/**
 * Appends a candidate task choice if `ctrl.lastTaskType` differs from `task.type`.
 */
function pushChoiceIfNotLast(choices, ctrl, weight, task) {
  if (ctrl.lastTaskType !== task.type) choices.push({ weight, task });
}

/**
 * Builds the weighted list of candidate tasks for `bot` outside of Holy Mass.
 */
function buildFreeRoamTaskChoices(ctx, bot, ctrl, now) {
  const isDevout = ctrl.trait === 'devout';
  const isPilgrim = ctrl.trait === 'pilgrim';
  const choices = [{
    weight: ctrl.lastTaskType === 'sit_pew' ? WEIGHT_SIT_REPEAT : WEIGHT_SIT_FRESH,
    task: { type: 'sit_pew', seatIndex: pickFreePewSeat(ctx, bot.playerId, false) }
  }];
  if (now - ctx.lastGlobalBotCandleAt > CANDLE_GLOBAL_COOLDOWN_MS) {
    pushChoiceIfNotLast(choices, ctrl, isDevout ? WEIGHT_CANDLE_DEVOUT : WEIGHT_CANDLE_STD, {
      type: 'light_candle', standIndex: randomInt(0, MAX_STAND_INDEX)
    });
  }
  const freeKneel = pickFreeAltarKneelSlot(ctx, bot.playerId);
  if (freeKneel) {
    const kneelW = isDevout || ctrl.trait === 'contemplative' ? WEIGHT_KNEEL_DEVOUT : WEIGHT_KNEEL_STD;
    pushChoiceIfNotLast(choices, ctrl, kneelW, { type: 'kneel_altar', slot: freeKneel });
  }
  const randSide = () => (randomFloat() < COIN_FLIP_CHANCE ? -1 : 1);
  pushChoiceIfNotLast(choices, ctrl, isDevout ? WEIGHT_SHRINE_DEVOUT : WEIGHT_SHRINE_STD, { type: 'visit_shrine', side: randSide() });
  pushChoiceIfNotLast(choices, ctrl, isPilgrim ? WEIGHT_STROLL_PILGRIM : WEIGHT_STROLL_STD, { type: 'stroll_side_aisle', side: randSide() });
  pushChoiceIfNotLast(choices, ctrl, WEIGHT_PRAY_STAND, { type: 'pray_standing' });
  const grottoW = isPilgrim || ctrl.trait === 'warm' ? WEIGHT_GROTTO_HIGH : WEIGHT_GROTTO_STD;
  pushChoiceIfNotLast(choices, ctrl, grottoW, { type: 'visit_grotto' });
  return choices;
}

/**
 * Handles task assignment when Holy Mass is actively being celebrated.
 */
function decideMassBotTask(ctx, bot, ctrl, now) {
  if (bot.pose === 'seated' || bot.pose === 'kneeling_altar') {
    ctrl.nextDecisionAt = now + randomRange(MASS_STAY_MIN_MS, MASS_STAY_MAX_MS);
    return;
  }
  if (randomFloat() < MASS_KNEEL_CHANCE) {
    const freeKneel = pickFreeAltarKneelSlot(ctx, bot.playerId);
    if (freeKneel) {
      assignBotTask(ctx, bot, ctrl, { type: 'kneel_altar', slot: freeKneel });
      return;
    }
  }
  assignBotTask(ctx, bot, ctrl, { type: 'sit_pew', seatIndex: pickFreePewSeat(ctx, bot.playerId, true) });
}

/**
 * Checks whether `bot` should rotate out through the Narthex doors.
 */
function shouldRotateBotOut(ctx, bot, now) {
  const desiredCount = Math.min(AI_PROFILES.length, ctx.state.settings.ambientBotsCount || DEFAULT_AMBIENT_BOTS);
  return (
    ctx.botControllers.size >= desiredCount &&
    now - ctx.lastGlobalRotationAt > ROTATION_GLOBAL_COOLDOWN_MS &&
    now - bot.joinedAt > ROTATION_MIN_TENURE_MS &&
    !ctx.pendingRotationSpawnTimer &&
    randomFloat() < ROTATION_CHANCE
  );
}

/**
 * Selects and assigns the next liturgical or free-roam task for `bot`.
 *
 * @param {object} ctx - AI director context
 * @param {object} bot - AI parishioner state object
 * @param {object} ctrl - Bot navigation controller
 */
function decideNextBotTask(ctx, bot, ctrl) {
  const now = Date.now();
  if (ctx.state.mass.active) {
    decideMassBotTask(ctx, bot, ctrl, now);
    return;
  }
  if (bot.pose === 'seated' && randomFloat() < PEW_STAND_PRAY_CHANCE) {
    const seat = computePewSeatWorldCoords(bot.pewSeat);
    Object.assign(bot, { pose: 'praying', rotY: Math.PI }, seat ? { x: seat.x, z: seat.z } : {});
    ctrl.activity = 'pew_standing_prayer';
    ctrl.nextDecisionAt = now + randomRange(PEW_STAND_PRAY_MIN_MS, PEW_STAND_PRAY_MAX_MS);
    emitBotMove(ctx, bot);
    return;
  }
  if (shouldRotateBotOut(ctx, bot, now)) {
    ctx.lastGlobalRotationAt = now;
    assignBotTask(ctx, bot, ctrl, { type: 'leave_church' });
    return;
  }
  const choices = buildFreeRoamTaskChoices(ctx, bot, ctrl, now);
  let roll = randomFloat() * choices.reduce((sum, c) => sum + c.weight, 0);
  let picked = choices[0].task;
  for (const c of choices) {
    roll -= c.weight;
    if (roll <= 0) {
      picked = c.task;
      break;
    }
  }
  ctrl.lastTaskType = picked.type;
  assignBotTask(ctx, bot, ctrl, picked);
}

/**
 * Yields a pew seat or altar kneeler to a real player if they sit or kneel on a bot's spot.
 *
 * @param {object} ctx - AI director context
 * @param {object} player - Moved real player
 */
function onRealPlayerMoved(ctx, player) {
  if (!player || player.isBot) return;
  const hasPew = player.pewSeat !== null && player.pewSeat !== undefined;
  const hasKneel = player.kneelSlot !== null && player.kneelSlot !== undefined;
  if (!hasPew && !hasKneel) return;

  for (const [pid, ctrl] of ctx.botControllers.entries()) {
    const bot = ctx.state.players.get(pid);
    if (!bot) continue;
    const samePew = hasPew && (bot.pewSeat === player.pewSeat || ctrl.reservedPewSeat === player.pewSeat);
    const sameKneel = hasKneel && (bot.kneelSlot === player.kneelSlot || ctrl.reservedKneelSlot === player.kneelSlot);
    if (samePew || sameKneel) {
      ctrl.waypoints = [];
      ctrl.pendingArrivalAction = null;
      decideNextBotTask(ctx, bot, ctrl);
    }
  }
}

module.exports = { buildExitToCenterAisleWaypoints, assignBotTask, decideNextBotTask, onRealPlayerMoved };
