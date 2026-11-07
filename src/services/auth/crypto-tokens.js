/**
 * Cryptographic password hashing, constant-time comparison, and token helpers
 * for Admin authentication.
 *
 * @module src/services/auth/crypto-tokens
 */
'use strict';

const crypto = require('crypto');
const { promisify } = require('util');
const {
  SCRYPT_KEYLEN,
  SALT_BYTES,
  REDIS_IP_HASH_LEN,
  MIN_API_KEY_LEN
} = require('../../config/auth-config');

const scryptAsync = promisify(crypto.scrypt);

/**
 * Precomputed dummy scrypt parameters to prevent username enumeration
 * via timing side-channels when an unknown username is submitted.
 */
const DUMMY_SALT_HEX = crypto.randomBytes(SALT_BYTES).toString('hex');
const DUMMY_SALT_BUF = Buffer.from(DUMMY_SALT_HEX, 'hex');
const DUMMY_HASH_BUF = crypto.scryptSync('dummy_password_guard', DUMMY_SALT_BUF, SCRYPT_KEYLEN);

/**
 * Derives a hex-encoded scrypt password hash using the given salt.
 *
 * @param {string} password - Plaintext password
 * @param {string} saltHex - Hexadecimal salt string
 * @returns {Promise<string>} Hexadecimal derived key
 */
async function hashPassword(password, saltHex) {
  const derived = await scryptAsync(
    String(password),
    Buffer.from(saltHex, 'hex'),
    SCRYPT_KEYLEN
  );
  return derived.toString('hex');
}

/**
 * Verifies a plaintext password against a stored salt and hash in constant time.
 *
 * @param {string} password - Candidate plaintext password
 * @param {string} saltHex - Stored hexadecimal salt
 * @param {string} expectedHashHex - Stored hexadecimal password hash
 * @returns {Promise<boolean>} True if password matches
 */
async function verifyPassword(password, saltHex, expectedHashHex) {
  try {
    const derived = await scryptAsync(
      String(password),
      Buffer.from(saltHex, 'hex'),
      SCRYPT_KEYLEN
    );
    const expected = Buffer.from(String(expectedHashHex), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch (_err) {
    // Return false on malformed hex or scrypt error
    return false;
  }
}

/**
 * Executes a dummy scrypt derivation and constant-time check to equalize
 * response timing when a login attempt targets a non-existent username.
 *
 * @param {string} password - Candidate password string
 * @returns {Promise<void>}
 */
async function runDummyPasswordVerify(password) {
  try {
    const derived = await scryptAsync(
      String(password || ''),
      DUMMY_SALT_BUF,
      SCRYPT_KEYLEN
    );
    crypto.timingSafeEqual(derived, DUMMY_HASH_BUF);
  } catch (_err) {
    // Ignore errors during dummy timing guard
  }
}

/**
 * Compares two non-empty strings in constant time using SHA-256 digests.
 *
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} True if strings are non-empty and identical
 */
function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Computes a SHA-256 hex digest for a raw session token.
 *
 * @param {string} rawToken - Raw session token from cookie or header
 * @returns {string} SHA-256 hex digest
 */
function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

/**
 * Hashes a client IP address for privacy-preserving Redis rate-limit keys.
 *
 * @param {string} ip - Client IP address
 * @returns {string} Truncated SHA-256 hex identifier
 */
function hashIpForRedis(ip) {
  const safeIp = ip || 'unknown';
  return crypto
    .createHash('sha256')
    .update(`login_ip_${safeIp}`)
    .digest('hex')
    .slice(0, REDIS_IP_HASH_LEN);
}

/**
 * Checks whether an explicit token matches the configured static ADMIN_API_KEY.
 *
 * @param {string} token - Candidate bearer or header token
 * @returns {object|null} Admin principal object if valid, otherwise null
 */
function verifyApiKeyToken(token) {
  const configuredKey = String(process.env.ADMIN_API_KEY || '').trim();
  if (configuredKey.length >= MIN_API_KEY_LEN && safeEqualStrings(token, configuredKey)) {
    return {
      authMethod: 'api_key',
      userId: 0,
      username: 'api_key_admin',
      role: 'admin',
      sessionHash: null,
      csrfToken: null,
      expiresAt: null
    };
  }
  return null;
}

/**
 * Extracts an explicit Bearer token or X-Admin-Token from request headers.
 *
 * @param {object} [headers={}] - HTTP or WebSocket handshake headers
 * @returns {{ present: boolean, token: string }} Extracted token descriptor
 */
function extractExplicitToken(headers = {}) {
  const authHeader = String(headers.authorization || '').trim();
  if (/^Bearer\s+/i.test(authHeader)) {
    return { present: true, token: authHeader.replace(/^Bearer\s+/i, '').trim() };
  }
  if (headers['x-admin-token'] !== undefined) {
    return { present: true, token: String(headers['x-admin-token'] || '').trim() };
  }
  return { present: false, token: '' };
}

module.exports = {
  hashPassword,
  verifyPassword,
  runDummyPasswordVerify,
  safeEqualStrings,
  hashSessionToken,
  hashIpForRedis,
  verifyApiKeyToken,
  extractExplicitToken
};
