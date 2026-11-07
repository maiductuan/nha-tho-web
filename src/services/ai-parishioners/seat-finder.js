/**
 * Sanctuary floor elevation, 336-seat pew coordinate geometry, and occupancy-aware
 * seat/kneeler selection for AI parishioners.
 *
 * @module src/services/ai-parishioners/seat-finder
 */
'use strict';

const { randomFloat, randomChoice } = require('../../utils/random');
const {
  ALTAR_KNEEL_SLOTS,
  SANCTUARY_STEP_Z,
  SANCTUARY_STEP_RUN,
  SANCTUARY_STEP_RISE,
  SANCTUARY_TOP_ELEVATION,
  PEW_SEATS_PER_ROW,
  PEW_TOTAL_SEATS,
  PEW_FIRST_ROW_Z,
  PEW_ROW_SPACING,
  PEW_LEFT_INNER_END,
  PEW_RIGHT_INNER_END,
  PEW_LEFT_OUTER_END,
  PEW_INNER_BASE_X,
  PEW_INNER_COL_STEP,
  PEW_INNER_AISLE_X,
  PEW_OUTER_BASE_X,
  PEW_OUTER_COL_STEP,
  PEW_OUTER_AISLE_X,
  PEW_SEAT_Z_OFFSET,
  PEW_WALKWAY_Z_OFFSET,
  PEW_FRONT_MAX_ROW,
  PEW_STD_MAX_ROW,
  PEW_INNER_MAX_COL,
  PEW_WEIGHT_OUTER_FRONT,
  PEW_WEIGHT_OUTER_STD,
  PEW_WEIGHT_INNER,
  PEW_NEIGHBOR_PENALTY,
  PEW_FALLBACK_SEAT
} = require('../../config/ai-parishioners-data');

/**
 * Computes the Sanctuary 5-step terrace elevation at `(x, z)` matching `public/js/cathedral.js`.
 *
 * @param {number} _x - World X coordinate
 * @param {number} z - World Z coordinate
 * @returns {number} Floor Y elevation
 */
function getFloorElevationAt(_x, z) {
  if (z >= SANCTUARY_STEP_Z[0]) return 0;
  for (let i = 0; i < SANCTUARY_STEP_Z.length - 1; i++) {
    const upperZ = SANCTUARY_STEP_Z[i];
    const lowerZ = SANCTUARY_STEP_Z[i + 1];
    if (z >= lowerZ) {
      const baseHeight = i * SANCTUARY_STEP_RISE;
      return baseHeight + ((upperZ - z) / SANCTUARY_STEP_RUN) * SANCTUARY_STEP_RISE;
    }
  }
  return SANCTUARY_TOP_ELEVATION;
}

/**
 * Resolves the block, side, column, X coordinate, and aisle X for a seat remainder `rem` (0..23).
 *
 * @param {number} rem - Remainder within a 24-seat row
 * @returns {{ side: number, block: string, col: number, sx: number, aisleX: number }}
 */
function resolvePewBlockGeometry(rem) {
  if (rem < PEW_LEFT_INNER_END) {
    const col = rem;
    return {
      side: -1,
      block: 'inner',
      col,
      sx: -(PEW_INNER_BASE_X + col * PEW_INNER_COL_STEP),
      aisleX: -PEW_INNER_AISLE_X
    };
  }
  if (rem < PEW_RIGHT_INNER_END) {
    const col = rem - PEW_LEFT_INNER_END;
    return {
      side: 1,
      block: 'inner',
      col,
      sx: PEW_INNER_BASE_X + col * PEW_INNER_COL_STEP,
      aisleX: PEW_INNER_AISLE_X
    };
  }
  if (rem < PEW_LEFT_OUTER_END) {
    const col = rem - PEW_RIGHT_INNER_END;
    return {
      side: -1,
      block: 'outer',
      col,
      sx: -(PEW_OUTER_BASE_X + col * PEW_OUTER_COL_STEP),
      aisleX: -PEW_OUTER_AISLE_X
    };
  }
  const col = rem - PEW_LEFT_OUTER_END;
  return {
    side: 1,
    block: 'outer',
    col,
    sx: PEW_OUTER_BASE_X + col * PEW_OUTER_COL_STEP,
    aisleX: PEW_OUTER_AISLE_X
  };
}

/**
 * Computes the 3D world coordinates and walkway entry point for `seatIdx` (0..335).
 *
 * @param {number} seatIdx - Pew seat index
 * @returns {object} Pew seat world descriptor
 */
function computePewSeatWorldCoords(seatIdx) {
  const clamped = Math.abs(Number(seatIdx) || 0) % PEW_TOTAL_SEATS;
  const row = Math.floor(clamped / PEW_SEATS_PER_ROW);
  const rem = clamped % PEW_SEATS_PER_ROW;
  const rz = PEW_FIRST_ROW_Z + row * PEW_ROW_SPACING;
  const geom = resolvePewBlockGeometry(rem);

  return {
    seatIndex: clamped,
    row,
    col: geom.col,
    side: geom.side,
    block: geom.block,
    aisleX: geom.aisleX,
    x: geom.sx,
    y: 0,
    z: rz - PEW_SEAT_Z_OFFSET,
    walkwayZ: rz - PEW_WALKWAY_Z_OFFSET
  };
}

/**
 * Collects all currently occupied or reserved pew seat indices, excluding `excludePlayerId`.
 *
 * @param {object} ctx - AI director context
 * @param {string|null} [excludePlayerId=null] - Optional player ID to ignore
 * @returns {Set<number>} Occupied pew seat indices
 */
function getOccupiedPewSeats(ctx, excludePlayerId = null) {
  const occupied = new Set();
  for (const [pid, p] of ctx.state.players.entries()) {
    if (pid !== excludePlayerId && p.pewSeat !== null && p.pewSeat !== undefined) {
      occupied.add(Number(p.pewSeat));
    }
  }
  for (const [pid, ctrl] of ctx.botControllers.entries()) {
    if (pid !== excludePlayerId && ctrl.reservedPewSeat !== null && ctrl.reservedPewSeat !== undefined) {
      occupied.add(Number(ctrl.reservedPewSeat));
    }
  }
  return occupied;
}

/**
 * Collects all currently occupied or reserved altar kneel slot indices, excluding `excludePlayerId`.
 *
 * @param {object} ctx - AI director context
 * @param {string|null} [excludePlayerId=null] - Optional player ID to ignore
 * @returns {Set<number>} Occupied kneel slot indices
 */
function getOccupiedKneelSlots(ctx, excludePlayerId = null) {
  const occupied = new Set();
  for (const [pid, p] of ctx.state.players.entries()) {
    if (pid !== excludePlayerId && p.kneelSlot !== null && p.kneelSlot !== undefined) {
      occupied.add(Number(p.kneelSlot));
    }
  }
  for (const [pid, ctrl] of ctx.botControllers.entries()) {
    if (pid !== excludePlayerId && ctrl.reservedKneelSlot !== null && ctrl.reservedKneelSlot !== undefined) {
      occupied.add(Number(ctrl.reservedKneelSlot));
    }
  }
  return occupied;
}

/**
 * Evaluates the selection weight for a single candidate pew seat `(row, rem)`.
 *
 * @param {number} idx - Seat index
 * @param {number} rem - Seat remainder in row
 * @param {Set<number>} occupied - Occupied seat indices
 * @param {boolean} preferFront - Whether front pews are preferred
 * @returns {number} Candidate weight or 0 if ineligible
 */
function evaluatePewCandidateWeight(idx, rem, occupied, preferFront) {
  if (occupied.has(idx)) return 0;
  const geom = resolvePewBlockGeometry(rem);
  const isOuter = geom.block === 'outer';
  if (!isOuter && geom.col > PEW_INNER_MAX_COL) return 0;

  const neighborLeft = geom.col > 0 && occupied.has(idx - 1);
  const neighborRight = occupied.has(idx + 1);
  const outerBase = preferFront ? PEW_WEIGHT_OUTER_FRONT : PEW_WEIGHT_OUTER_STD;
  const baseW = isOuter ? outerBase : PEW_WEIGHT_INNER;
  return neighborLeft || neighborRight ? baseW * PEW_NEIGHBOR_PENALTY : baseW;
}

/**
 * Selects a free pew seat using CSPRNG weighted sampling, avoiding immediate neighbors when possible.
 *
 * @param {object} ctx - AI director context
 * @param {string|null} [excludePlayerId=null] - Player ID to exclude
 * @param {boolean} [preferFront=false] - Prefer front rows during Mass
 * @returns {number} Selected pew seat index
 */
function pickFreePewSeat(ctx, excludePlayerId = null, preferFront = false) {
  const occupied = getOccupiedPewSeats(ctx, excludePlayerId);
  const maxRow = preferFront ? PEW_FRONT_MAX_ROW : PEW_STD_MAX_ROW;
  const candidates = [];

  for (let row = 0; row <= maxRow; row++) {
    for (let rem = 0; rem < PEW_SEATS_PER_ROW; rem++) {
      const idx = row * PEW_SEATS_PER_ROW + rem;
      const weight = evaluatePewCandidateWeight(idx, rem, occupied, preferFront);
      if (weight > 0) {
        candidates.push({ idx, weight });
      }
    }
  }

  if (candidates.length === 0) {
    for (let i = 0; i < PEW_TOTAL_SEATS; i++) {
      if (!occupied.has(i)) return i;
    }
    return PEW_FALLBACK_SEAT;
  }

  const totalW = candidates.reduce((acc, c) => acc + c.weight, 0);
  let r = randomFloat() * totalW;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return c.idx;
  }
  return candidates[0].idx;
}

/**
 * Selects a free Altar Rail kneeling cushion using CSPRNG.
 *
 * @param {object} ctx - AI director context
 * @param {string|null} [excludePlayerId=null] - Player ID to exclude
 * @returns {object|null} Selected slot descriptor or null if all 12 cushions are occupied
 */
function pickFreeAltarKneelSlot(ctx, excludePlayerId = null) {
  const occupied = getOccupiedKneelSlots(ctx, excludePlayerId);
  const available = ALTAR_KNEEL_SLOTS.filter((s) => !occupied.has(s.slotIndex));
  if (available.length === 0) return null;
  return randomChoice(available);
}

module.exports = {
  getFloorElevationAt,
  computePewSeatWorldCoords,
  getOccupiedPewSeats,
  getOccupiedKneelSlots,
  pickFreePewSeat,
  pickFreeAltarKneelSlot
};
