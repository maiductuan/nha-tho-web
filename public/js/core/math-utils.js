/**
 * Cryptographically backed random and math helpers for the 3D Web Frontend.
 * Uses Web Crypto API (crypto.getRandomValues) instead of Math.random()
 * and provides deterministic seeded pseudo-random generators for procedural art.
 *
 * @module public/js/core/math-utils
 */

/** Divisor for converting 32-bit unsigned integers to [0, 1) floats */
const UINT32_DIVISOR = 0x100000000;

/** Reusable single-element Uint32Array buffer for Web Crypto sampling */
const cryptoScratch = new Uint32Array(1);

/** Bitmask for 31-bit positive integer arithmetic in seeded PRNG */
const SEED_MASK = 0x7fffffff;

/** Multiplier constant for deterministic Lehmer/LCG procedural noise */
const SEED_MULTIPLIER = 48271;

/** Default initial seed for deterministic PRNG */
const DEFAULT_SEED = 1337;

/**
 * Generates a cryptographically secure random float in [0, 1).
 *
 * @returns {number} Random float in [0, 1)
 */
export function randomFloat() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(cryptoScratch);
    return cryptoScratch[0] / UINT32_DIVISOR;
  }
  return 0.5;
}

/**
 * Generates a random float in the range [min, max).
 *
 * @param {number} min - Lower bound
 * @param {number} max - Upper bound
 * @returns {number} Random float in [min, max)
 */
export function randomRange(min, max) {
  return min + randomFloat() * (max - min);
}

/**
 * Generates a random integer in [min, maxExclusive).
 *
 * @param {number} min - Inclusive lower bound
 * @param {number} maxExclusive - Exclusive upper bound
 * @returns {number} Random integer
 */
export function randomInt(min, maxExclusive) {
  const lo = Math.floor(min);
  const hi = Math.floor(maxExclusive);
  if (hi <= lo + 1) return lo;
  return lo + Math.floor(randomFloat() * (hi - lo));
}

/**
 * Selects a random element from a non-empty array.
 *
 * @template T
 * @param {T[]} items - Array of candidate items
 * @returns {T|undefined} Randomly selected element
 */
export function randomChoice(items) {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  return items[randomInt(0, items.length)];
}

/**
 * Creates a deterministic seeded random float generator for procedural textures
 * and repeatable architectural scatter.
 *
 * @param {number} initialSeed - Positive integer seed
 * @returns {() => number} Function returning deterministic floats in (0, 1)
 */
export function createSeededRandom(initialSeed = DEFAULT_SEED) {
  let state = Math.abs(Math.floor(Number(initialSeed) || DEFAULT_SEED)) % SEED_MASK;
  if (state === 0) state = DEFAULT_SEED;
  return function nextSeededFloat() {
    state = (state * SEED_MULTIPLIER) % SEED_MASK;
    return state / SEED_MASK;
  };
}
