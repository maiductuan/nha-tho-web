/**
 * Static 2D AABB/circle collision obstacle builder, basilica boundary clamping,
 * floor step elevation resolver, and interactive station proximity detectors.
 *
 * @module public/js/cathedral/collision-builder
 */

import { COLLISION_CONFIG } from '../config/cathedral-config.js';

const HALF_PI = Math.PI / 2;

/**
 * Updates the opacity and divine light beam visibility of a Sanctuary or Altar kneeler slot.
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} slotIndex - Kneel slot index (0..14)
 * @param {boolean} occupied - Whether a parishioner is currently kneeling in the slot
 */
export function setKneelerHighlight(ctx, slotIndex, occupied) {
  const slot = ctx.kneelSlotPositions[slotIndex];
  if (!slot) return;
  const kh = COLLISION_CONFIG.kneelerHighlight;
  if (slot.tier === 'vip') {
    slot.haloMesh.material.opacity = occupied ? kh.vipOccupiedOp : kh.vipIdleOp;
    if (slot.beamMesh) {
      slot.beamMesh.material.opacity = occupied ? kh.vipBeamOccupiedOp : 0;
      slot.beamMesh.visible = Boolean(occupied);
    }
  } else {
    slot.haloMesh.material.opacity = occupied ? kh.altarOccupiedOp : kh.altarIdleOp;
  }
}

/**
 * Returns the world seat descriptor for a given pew seat index.
 */
export function getPewSeatPosition(ctx, seatIndex) {
  return ctx.pewSeatPositions[seatIndex % ctx.pewSeatPositions.length] || ctx.pewSeatPositions[0];
}

/**
 * Returns the world kneeling slot descriptor for a given slot index.
 */
export function getKneelSlotPosition(ctx, slotIndex) {
  return ctx.kneelSlotPositions[slotIndex] || ctx.kneelSlotPositions[COLLISION_CONFIG.defaultKneelSlotIdx];
}

/**
 * Computes a deterministic prayer standing position in front of the Sanctuary candle rail.
 */
export function getFrontCandlePrayerPosition(_ctx, uniqueId = '') {
  const cc = COLLISION_CONFIG;
  let h = 0;
  for (let i = 0; i < uniqueId.length; i++) h = (h * cc.candlePrayerHashMult + uniqueId.charCodeAt(i)) | 0;
  const offset = ((Math.abs(h) % cc.candlePrayerMod) - cc.candlePrayerCenterIdx) * cc.candlePrayerStepX;
  return { x: offset, y: 0, z: cc.candlePrayerZ };
}

/**
 * Computes the exact floor elevation Y at world coordinates (x, z), accounting for
 * the 5-step Sanctuary ramp and the raised Community Hall porch and indoor floor.
 */
export function getFloorElevationAt(_ctx, x, z) {
  const el = COLLISION_CONFIG.elevation;
  if (z >= el.hallMinZ && z <= el.hallMaxZ && x <= el.hallFrontMaxX && x >= el.hallBackMinX) {
    if (x >= el.hallStepTopX) return ((el.hallFrontMaxX - x) / el.hallStepSpanX) * el.hallFloorY;
    return el.hallFloorY;
  }
  if (z >= el.sanctStepStartZ) return 0;
  for (const step of el.sanctSteps) {
    if (z >= step.minZ) return step.baseY + ((step.baseZ - z) / el.sanctStepSpanZ) * el.sanctStepRiseY;
  }
  return el.sanctTopY;
}

/**
 * Builds the static 2D AABB collision obstacle tables (`staticObstacles` and `staticObstaclesWithBoards`).
 */
export function buildStaticCollisionObstacles(ctx) {
  const ob = COLLISION_CONFIG.obstacles;
  const obs = [];

  for (let row = 0; row < ob.pewRows; row++) {
    const rz = ob.pewFirstZ + row * ob.pewRowSpacing;
    for (const [minX, maxX] of ob.pewXSpans) obs.push([minX, maxX, rz + ob.pewZMinOff, rz + ob.pewZMaxOff]);
  }
  for (const pz of ob.pillarZs) {
    const r = ob.crossingPierZs.includes(pz) ? ob.crossingPierR : ob.navePierR;
    obs.push([-ob.pillarX - r, -ob.pillarX + r, pz - r, pz + r]);
    obs.push([ob.pillarX - r, ob.pillarX + r, pz - r, pz + r]);
  }
  for (const cx of ob.choirColXs) obs.push([cx - ob.choirColR, cx + ob.choirColR, ob.choirColZMin, ob.choirColZMax]);
  for (const box of ob.fixedBoxes) obs.push([...box]);

  if (ctx.courtyardBenchConfigs) {
    for (const bc of ctx.courtyardBenchConfigs) {
      const isRotatedX = Math.abs(Math.sin(bc.rotY)) > ob.benchRotThreshold;
      const halfX = isRotatedX ? ob.benchHalfShort : ob.benchHalfLong;
      const halfZ = isRotatedX ? ob.benchHalfLong : ob.benchHalfShort;
      obs.push([bc.x - halfX, bc.x + halfX, bc.z - halfZ, bc.z + halfZ]);
    }
  }

  ctx.staticObstacles = obs;
  ctx.staticObstaclesWithBoards = [...obs, ...ob.boardBoxes.map((b) => [...b])];
}

/**
 * Clamps world coordinates (x, z) to the walkable footprint of the Basilica,
 * Transept Chapels, and Exterior Courtyard Plaza.
 */
export function clampBasilicaBounds(_ctx, x, z) {
  const bd = COLLISION_CONFIG.bounds;
  const clampedZ = Math.max(bd.minZ, Math.min(bd.maxZ, z));
  let maxAbsX = bd.naveMaxAbsX;
  if (clampedZ > bd.courtyardMinZ) maxAbsX = bd.courtyardMaxAbsX;
  else if (clampedZ >= bd.transeptMinZ && clampedZ <= bd.transeptMaxZ) maxAbsX = bd.transeptMaxAbsX;
  return { x: Math.max(-maxAbsX, Math.min(maxAbsX, x)), z: clampedZ };
}

/**
 * Pushes a circular player collider out of a single AABB obstacle `[minX, maxX, minZ, maxZ]`.
 */
function resolveSingleObstacleBox(x, z, radius, box, minDistSq) {
  const [minX, maxX, minZ, maxZ] = box;
  const closestX = Math.max(minX, Math.min(x, maxX));
  const closestZ = Math.max(minZ, Math.min(z, maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x, z };
  if (distSq > minDistSq) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: x + (dx / dist) * push, z: z + (dz / dist) * push };
  }
  const penLeft = Math.abs(x - minX);
  const penRight = Math.abs(maxX - x);
  const penFront = Math.abs(z - minZ);
  const penBack = Math.abs(z - maxZ);
  const minPen = Math.min(penLeft, penRight, penFront, penBack);
  if (minPen === penLeft) return { x: minX - radius, z };
  if (minPen === penRight) return { x: maxX + radius, z };
  if (minPen === penFront) return { x, z: minZ - radius };
  return { x, z: maxZ + radius };
}

/**
 * Resolves free-roam character movement against outer Basilica/Courtyard bounds,
 * all static AABB obstacles, and floor elevation steps.
 */
export function resolveFreeRoamMovement(ctx, _prevX, _prevZ, rawX, rawZ, radius = COLLISION_CONFIG.bounds.defaultPlayerRadius) {
  const bd = COLLISION_CONFIG.bounds;
  let { x, z } = clampBasilicaBounds(ctx, rawX, rawZ);
  const obstacles = !ctx.donationBoards.left || ctx.donationBoards.left.group.visible
    ? ctx.staticObstaclesWithBoards
    : ctx.staticObstacles;

  for (let pass = 0; pass < bd.collisionPasses; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const res = resolveSingleObstacleBox(x, z, radius, obstacles[i], bd.minDistSq);
      x = res.x;
      z = res.z;
    }
    const clamped = clampBasilicaBounds(ctx, x, z);
    x = clamped.x;
    z = clamped.z;
  }
  return { x, y: getFloorElevationAt(ctx, x, z), z };
}

/**
 * Finds the nearest unoccupied pew seat within `maxDist` meters of `(x, z)`.
 */
export function findNearestPewSeat(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.pewMaxDist, occupiedSet = null) {
  let bestIdx = -1;
  let bestDist = maxDist;
  for (let i = 0; i < ctx.pewSeatPositions.length; i++) {
    if (occupiedSet && occupiedSet.has(i)) continue;
    const s = ctx.pewSeatPositions[i];
    if (!s) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx !== -1 ? { seatIndex: bestIdx, seat: ctx.pewSeatPositions[bestIdx], dist: bestDist } : null;
}

/**
 * Checks whether a courtyard bench seat is already occupied by another character.
 */
function isCourtyardSeatOccupied(seat, occupiedCoords) {
  if (!Array.isArray(occupiedCoords)) return false;
  const r = COLLISION_CONFIG.proximity.benchOccupiedRadius;
  return occupiedCoords.some((oc) => Math.hypot(oc.x - seat.x, oc.z - seat.z) < r);
}

/**
 * Finds the nearest unoccupied outdoor courtyard stone bench seat within `maxDist` meters.
 */
export function findNearestCourtyardBenchSeat(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.benchMaxDist, occupiedCoords = []) {
  if (!ctx.courtyardBenchSeats || !ctx.courtyardBenchSeats.length) return null;
  let bestSeat = null;
  let bestDist = maxDist;
  for (const s of ctx.courtyardBenchSeats) {
    if (!s || isCourtyardSeatOccupied(s, occupiedCoords)) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestDist) {
      bestDist = d;
      bestSeat = s;
    }
  }
  return bestSeat ? { seatIndex: bestSeat.seatIndex, seat: bestSeat, dist: bestDist } : null;
}

/**
 * Finds the nearest available seat on a specific courtyard bench clicked by the user.
 */
export function findCourtyardBenchSeatByBenchIndex(ctx, benchIndex, x, z, occupiedCoords = []) {
  if (!ctx.courtyardBenchSeats || !ctx.courtyardBenchSeats.length) return null;
  let bestSeat = null;
  let bestDist = Infinity;
  for (const s of ctx.courtyardBenchSeats) {
    if (!s || s.benchIndex !== benchIndex || isCourtyardSeatOccupied(s, occupiedCoords)) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestDist) {
      bestDist = d;
      bestSeat = s;
    }
  }
  if (!bestSeat) return findNearestCourtyardBenchSeat(ctx, x, z, COLLISION_CONFIG.proximity.benchFallbackDist, occupiedCoords);
  return { seatIndex: bestSeat.seatIndex, seat: bestSeat, dist: bestDist };
}

/**
 * Finds the nearest unoccupied Altar or VIP kneeling slot within `maxDist` meters.
 */
export function findNearestKneelSlot(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.kneelMaxDist, occupiedSet = null) {
  let bestIdx = -1;
  let bestDist = maxDist;
  for (let i = 0; i < ctx.kneelSlotPositions.length; i++) {
    if (occupiedSet && occupiedSet.has(i)) continue;
    const s = ctx.kneelSlotPositions[i];
    if (!s) continue;
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx !== -1 ? { slotIndex: bestIdx, slot: ctx.kneelSlotPositions[bestIdx], dist: bestDist } : null;
}

/**
 * Checks whether `(x, z)` is within interaction range of any votive candle stand.
 */
export function isNearCandleStand(_ctx, x, z, maxDist = COLLISION_CONFIG.proximity.candleMaxDist) {
  const px = COLLISION_CONFIG.proximity;
  let minDist = z < px.candleFrontMaxZ && Math.abs(x) < px.candleFrontMaxAbsX ? px.candleFrontDist : px.candleFarDist;
  for (const [sx, sz] of px.candleStands) {
    const d = Math.hypot(x - sx, z - sz);
    if (d < minDist) minDist = d;
  }
  return minDist <= maxDist;
}

export const isNearVotiveCandleRack = isNearCandleStand;

/**
 * Returns `'left'`, `'right'`, or `null` depending on which Honor Donation Board is nearest.
 */
export function getNearestDonationBoardSide(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.boardMaxDist) {
  if (ctx.donationBoards.left && !ctx.donationBoards.left.group.visible) return null;
  const px = COLLISION_CONFIG.proximity;
  const dLeft = Math.hypot(x - px.boardLeftPos[0], z - px.boardLeftPos[1]);
  const dRight = Math.hypot(x - px.boardRightPos[0], z - px.boardRightPos[1]);
  if (Math.min(dLeft, dRight) > maxDist) return null;
  return dRight < dLeft ? 'right' : 'left';
}

export const findNearestDonationBoard = getNearestDonationBoardSide;

/**
 * Checks whether `(x, z)` is within interaction range of either Honor Donation Board.
 */
export function isNearDonationBoard(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.boardMaxDist) {
  return getNearestDonationBoardSide(ctx, x, z, maxDist) !== null;
}

/**
 * Checks whether `(x, z)` is within interaction range of the Narthex Confessional Booth.
 */
export function isNearConfessionalBooth(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.confessionalMaxDist) {
  if (!ctx.confessionalBooth) return false;
  const fp = COLLISION_CONFIG.proximity.confessionalFrontPos;
  const dFront = Math.hypot(x - fp[0], z - fp[1]);
  const dCenter = Math.hypot(x - ctx.confessionalBooth.worldX, z - ctx.confessionalBooth.worldZ);
  return Math.min(dFront, dCenter) <= maxDist;
}

/**
 * Checks whether `(x, z)` is within interaction range of the Grotto Merit Donation Box.
 */
export function isNearGrottoDonationBox(ctx, x, z, maxDist = COLLISION_CONFIG.proximity.grottoBoxMaxDist) {
  if (!ctx.grottoDonationBox || !ctx.grottoDonationBox.group.visible) return false;
  return Math.hypot(x - ctx.grottoDonationBox.worldX, z - ctx.grottoDonationBox.worldZ) <= maxDist;
}

/**
 * Helper to find the closest spot in a list of `{ x, y, z, rotY }` descriptors.
 */
function findNearestSpotInList(list, x, z, fallback) {
  if (!list || !list.length) return fallback;
  let best = list[0];
  let bestDist = Infinity;
  for (const sp of list) {
    const d = Math.hypot(x - sp.x, z - sp.z);
    if (d < bestDist) {
      bestDist = d;
      best = sp;
    }
  }
  return best;
}

/**
 * Checks whether `(x, z)` is within interaction range of the Marian Transept Shrine.
 */
export function isNearMarianShrine(_ctx, x, z, maxDist = COLLISION_CONFIG.proximity.shrineMaxDist) {
  const px = COLLISION_CONFIG.proximity;
  if (x > px.marianMaxX || z < px.shrineMinZ || z > px.shrineMaxZ) return false;
  return Math.hypot(x - px.marianPos[0], z - px.marianPos[1]) <= maxDist;
}

/**
 * Returns the nearest kneeling cushion spot in front of the Marian Shrine.
 */
export function findNearestMarianKneelSpot(ctx, x, z) {
  const mp = COLLISION_CONFIG.proximity.marianPos;
  return findNearestSpotInList(ctx.marianKneelPositions, x, z, { x: mp[0], y: 0, z: mp[1], rotY: -HALF_PI });
}

/**
 * Checks whether `(x, z)` is within interaction range of the St. Joseph Transept Shrine.
 */
export function isNearJosephShrine(_ctx, x, z, maxDist = COLLISION_CONFIG.proximity.shrineMaxDist) {
  const px = COLLISION_CONFIG.proximity;
  if (x < px.josephMinX || z < px.shrineMinZ || z > px.shrineMaxZ) return false;
  return Math.hypot(x - px.josephPos[0], z - px.josephPos[1]) <= maxDist;
}

/**
 * Returns the nearest kneeling cushion spot in front of the St. Joseph Shrine.
 */
export function findNearestJosephKneelSpot(ctx, x, z) {
  const jp = COLLISION_CONFIG.proximity.josephPos;
  return findNearestSpotInList(ctx.josephKneelPositions, x, z, { x: jp[0], y: 0, z: jp[1], rotY: HALF_PI });
}

/**
 * Checks whether `(x, z)` is within interaction range of the outdoor Hang Đá Bêlem Grotto.
 */
export function isNearNativityGrotto(_ctx, x, z, maxDist = COLLISION_CONFIG.proximity.grottoMaxDist) {
  const px = COLLISION_CONFIG.proximity;
  if (x < px.grottoMinX || x > px.grottoMaxX || z < px.grottoMinZ || z > px.grottoMaxZ) return false;
  const dx = Math.abs(x - px.grottoCenterX);
  const dz = Math.max(0, Math.abs(z - px.grottoCenterZ) - px.grottoHalfSpanZ);
  return Math.hypot(dx, dz) <= maxDist;
}

/**
 * Returns the nearest outdoor kneeling cushion spot in front of Hang Đá Bêlem.
 */
export function findNearestGrottoKneelSpot(ctx, x, z) {
  const px = COLLISION_CONFIG.proximity;
  return findNearestSpotInList(ctx.grottoKneelPositions, x, z, { x: px.grottoCenterX, y: 0, z: px.grottoCenterZ });
}

/**
 * Checks whether `(x, z)` is inside or within interaction range of the Parish Community Hall.
 */
export function isNearCommunityHall(_ctx, x, z, maxDist = COLLISION_CONFIG.proximity.hallMaxDist) {
  const px = COLLISION_CONFIG.proximity;
  if (x > px.hallMaxX || x < px.hallMinX || z < px.hallMinZ || z > px.hallMaxZ) return false;
  if (x <= px.hallInsideMaxX && x >= px.hallInsideMinX && z >= px.hallInsideMinZ && z <= px.hallInsideMaxZ) return true;
  const dx = Math.max(0, x - px.hallFrontEdgeX);
  const dz = Math.max(0, Math.abs(z - px.hallCenterZ) - px.hallHalfSpanZ);
  return Math.hypot(dx, dz) <= maxDist;
}

/**
 * Checks whether `(x, z)` is within interaction range of either Narthex Holy Water Font (`±3.45, 31.2`).
 */
export function isNearHolyWaterFont(_ctx, x, z, maxDist = 2.05) {
  if (z < 28.8 || z > 33.4) return false;
  const dLeft = Math.hypot(x - -3.45, z - 31.2);
  const dRight = Math.hypot(x - 3.45, z - 31.2);
  return Math.min(dLeft, dRight) <= maxDist;
}

/**
 * Returns the nearest standing spot in front of a Narthex Holy Water Font.
 */
export function findNearestHolyWaterFontSpot(_ctx, x, z) {
  const side = x < 0 ? -1 : 1;
  return {
    x: side * 2.55,
    y: 0,
    z: 30.85,
    rotY: side < 0 ? -1.25 : 1.25,
    fontX: side * 3.45,
    fontZ: 31.2
  };
}

/**
 * Checks whether `(x, z)` is within interaction range of the Right Narthex Baptistery Font (`9.65, 26.85`).
 */
export function isNearBaptisteryFont(_ctx, x, z, maxDist = 2.65) {
  if (x < 6.4 || z < 23.8 || z > 29.8) return false;
  return Math.hypot(x - 9.65, z - 26.85) <= maxDist;
}

/**
 * Returns the standing prayer spot facing the Baptistery Font & Paschal Candle.
 */
export function findBaptisteryFontSpot() {
  return {
    x: 7.75,
    y: 0,
    z: 26.85,
    rotY: HALF_PI,
    fontX: 9.65,
    fontZ: 26.85
  };
}

/**
 * Checks whether `(x, z)` is within interaction range of the Indoor or Grotto Sacred Word Blessing Tree.
 */
export function isNearGrottoWishTree(_ctx, x, z, maxDist = 2.45) {
  const dIndoor = Math.hypot(x - -4.25, z - 24.85);
  if (dIndoor <= maxDist) return true;
  if (x < 11.5 || x > 22.0 || z < 37.0 || z > 55.0) return false;
  const dStand = Math.hypot(x - 16.05, z - 41.75);
  if (dStand <= Math.max(maxDist, 3.4)) return true;
  const dTreeLeft = Math.hypot(x - 18.25, z - 40.85);
  const dTreeRight = Math.hypot(x - 18.25, z - 52.15);
  return Math.min(dTreeLeft, dTreeRight) <= maxDist;
}

/**
 * Returns the standing spot in front of the nearest Sacred Word Blessing Tree (Indoor or Grotto).
 */
export function findNearestGrottoWishTreeSpot(_ctx, x = 0, z = 26.4) {
  const dIndoor = Math.hypot(x - -4.25, z - 24.85);
  const dGrotto = Math.hypot(x - 16.05, z - 41.75);
  if (dIndoor <= dGrotto || z < 33.0) {
    return {
      x: -3.55,
      y: 0,
      z: 25.65,
      rotY: -2.42,
      standX: -4.25,
      standZ: 24.85
    };
  }
  return {
    x: 13.95,
    y: 0,
    z: 41.75,
    rotY: 1.48,
    standX: 16.05,
    standZ: 41.75
  };
}
