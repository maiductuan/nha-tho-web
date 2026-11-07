/**
 * Configuration constants for the Admin Authentication & Session service.
 * Centralizes cookie settings, rate-limit thresholds, cryptographic key sizes,
 * and filesystem secret locations.
 *
 * @module src/config/auth-config
 */
'use strict';

const { DATA_DIR } = require('../infra/db');
const { resolveSafeChildPath } = require('../utils/path-security');

/** Admin session HttpOnly cookie identifier */
const SESSION_COOKIE_NAME = 'nha_tho_admin_sid';

/** Standard session lifetime (24 hours in milliseconds and seconds) */
const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_SESSION_TTL_SEC = 24 * 60 * 60;

/** Extended "Remember Me" session lifetime (7 days in milliseconds) */
const REMEMBER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Private secrets directory and initial credentials paths */
const SECRETS_DIR = resolveSafeChildPath(DATA_DIR, '.secrets');
const INITIAL_CREDENTIALS_FILE = resolveSafeChildPath(
  SECRETS_DIR,
  'initial_admin_password.txt'
);
const LEGACY_INITIAL_CREDENTIALS_FILE = resolveSafeChildPath(
  DATA_DIR,
  'admin_credentials.txt'
);

/** Maximum 32-bit signed integer timeout for Node.js timers */
const MAX_TIMEOUT_MS = 0x7fffffff;

/** Rate limiter thresholds for /api/admin/login and password changes */
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const LOGIN_WINDOW_SEC = 10 * 60;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000;
const LOGIN_LOCKOUT_SEC = 5 * 60;
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_LOGIN_ATTEMPTS_MAP_SIZE = 5000;

/** Interval for periodic pruning of expired sessions and sockets */
const CLEANUP_INTERVAL_MS = 60 * 1000;

/** Default bootstrap administrator username */
const DEFAULT_ADMIN_USERNAME = 'admin';

/** Password and API key validation lengths */
const MIN_CONFIGURED_PASSWORD_LEN = 10;
const MIN_NEW_PASSWORD_LEN = 8;
const MAX_NEW_PASSWORD_LEN = 128;
const MIN_API_KEY_LEN = 16;

/** Cryptographic byte lengths */
const SCRYPT_KEYLEN = 64;
const SALT_BYTES = 16;
const SESSION_TOKEN_BYTES = 32;
const CSRF_TOKEN_BYTES = 24;
const GENERATED_PW_BYTES = 18;
const REDIS_IP_HASH_LEN = 24;

/** Socket expiry timer buffer thresholds */
const SOCKET_EXPIRY_MIN_WAIT_MS = 50;
const SOCKET_EXPIRY_BUFFER_MS = 25;

/** Filesystem permissions for private secret storage */
const DIR_MODE_PRIVATE = 0o700;
const FILE_MODE_PRIVATE = 0o600;

/** Standard HTTP status codes used by auth responses */
const HTTP_REDIRECT_PERMANENT = 308;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_INTERNAL_ERROR = 500;

/** HTTP methods requiring CSRF and Same-Origin verification */
const MUTATING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/** Validation patterns for admin usernames and redirect domains */
const USERNAME_FORMAT_RE = /^[a-zA-Z0-9_.@+-]{3,80}$/;
const SAFE_DOMAIN_RE = /^[a-z0-9.-]+$/i;

module.exports = {
  SESSION_COOKIE_NAME,
  DEFAULT_SESSION_TTL_MS,
  DEFAULT_SESSION_TTL_SEC,
  REMEMBER_SESSION_TTL_MS,
  SECRETS_DIR,
  INITIAL_CREDENTIALS_FILE,
  LEGACY_INITIAL_CREDENTIALS_FILE,
  MAX_TIMEOUT_MS,
  LOGIN_WINDOW_MS,
  LOGIN_WINDOW_SEC,
  LOGIN_LOCKOUT_MS,
  LOGIN_LOCKOUT_SEC,
  MAX_LOGIN_ATTEMPTS,
  MAX_LOGIN_ATTEMPTS_MAP_SIZE,
  CLEANUP_INTERVAL_MS,
  DEFAULT_ADMIN_USERNAME,
  MIN_CONFIGURED_PASSWORD_LEN,
  MIN_NEW_PASSWORD_LEN,
  MAX_NEW_PASSWORD_LEN,
  MIN_API_KEY_LEN,
  SCRYPT_KEYLEN,
  SALT_BYTES,
  SESSION_TOKEN_BYTES,
  CSRF_TOKEN_BYTES,
  GENERATED_PW_BYTES,
  REDIS_IP_HASH_LEN,
  SOCKET_EXPIRY_MIN_WAIT_MS,
  SOCKET_EXPIRY_BUFFER_MS,
  DIR_MODE_PRIVATE,
  FILE_MODE_PRIVATE,
  HTTP_REDIRECT_PERMANENT,
  HTTP_BAD_REQUEST,
  HTTP_UNAUTHORIZED,
  HTTP_FORBIDDEN,
  HTTP_NOT_FOUND,
  HTTP_CONFLICT,
  HTTP_TOO_MANY_REQUESTS,
  HTTP_INTERNAL_ERROR,
  MUTATING_METHODS,
  USERNAME_FORMAT_RE,
  SAFE_DOMAIN_RE
};
