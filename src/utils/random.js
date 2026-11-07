/**
 * Cryptographically secure random number utilities for backend services.
 * Replaces Math.random() with Node.js crypto CSPRNG to prevent weak PRNG findings
 * and provide uniform random floats, integers, UUIDs, and array sampling.
 *
 * @module src/utils/random
 */
'use strict';

const crypto = require('crypto');

/** Maximum 32-bit unsigned integer divisor (2^32) for float normalization */
const UINT32_MAX_PLUS_ONE = 0x100000000;

/** Default byte length for random hex identifiers */
const DEFAULT_TOKEN_BYTES = 16;

/**
 * Generates a cryptographically secure random float in [0, 1).
 * Equivalent to Math.random() but backed by Node's CSPRNG.
 *
 * @returns {number} Random floating-point value in the range [0, 1)
 */
function randomFloat() {
  const buf = crypto.randomBytes(4);
  return buf.readUInt32BE(0) / UINT32_MAX_PLUS_ONE;
}

/**
 * Generates a random floating-point number within [min, max).
 *
 * @param {number} min - Inclusive lower bound
 * @param {number} max - Exclusive upper bound
 * @returns {number} Random float between min and max
 */
function randomRange(min, max) {
  const lo = Number(min) || 0;
  const hi = Number(max) || 0;
  if (hi <= lo) return lo;
  return lo + randomFloat() * (hi - lo);
}

/**
 * Generates a cryptographically secure integer in [min, maxExclusive).
 * If only one argument is provided, generates in [0, min).
 *
 * @param {number} minOrMax - Lower bound (or upper bound if maxExclusive omitted)
 * @param {number} [maxExclusive] - Exclusive upper bound
 * @returns {number} Random integer
 */
function randomInt(minOrMax, maxExclusive) {
  const hasTwoArgs = maxExclusive !== undefined;
  const low = Math.floor(hasTwoArgs ? Number(minOrMax) || 0 : 0);
  const high = Math.floor(hasTwoArgs ? Number(maxExclusive) || 0 : Number(minOrMax) || 0);
  if (high <= low + 1) return low;
  return crypto.randomInt(low, high);
}

/**
 * Picks a random element from a non-empty array using CSPRNG.
 *
 * @template T
 * @param {T[]} list - Array to sample from
 * @returns {T|undefined} Selected item or undefined if empty
 */
function randomChoice(list) {
  if (!Array.isArray(list) || list.length === 0) return undefined;
  return list[randomInt(0, list.length)];
}

/**
 * Generates a random hexadecimal token of the specified byte length.
 *
 * @param {number} [byteLength=16] - Number of random bytes
 * @returns {string} Hexadecimal string
 */
function randomHex(byteLength = DEFAULT_TOKEN_BYTES) {
  const safeBytes = Math.max(1, Math.min(256, Number(byteLength) || DEFAULT_TOKEN_BYTES));
  return crypto.randomBytes(safeBytes).toString('hex');
}

module.exports = {
  randomFloat,
  randomRange,
  randomInt,
  randomChoice,
  randomHex
};
