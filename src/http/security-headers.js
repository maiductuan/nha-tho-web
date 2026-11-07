/**
 * HTTP security headers, Content-Security-Policy importmap hash computation,
 * Socket.IO CORS origin validator, HMAC browser session cookie management,
 * and client IP hashing utilities.
 *
 * @module src/http/security-headers
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  SECRETS_DIR,
  isSecureRequest,
  authenticateSocketHandshake
} = require('../services/auth');
const { hashSessionToken } = require('../services/auth/crypto-tokens');
const { getUserSessionByHash, deriveAccountPlayerId } = require('../infra/db');
const { resolveSafeChildPath } = require('../utils/path-security');
const {
  PUBLIC_DIR,
  BROWSER_UID_COOKIE_NAME,
  BROWSER_UID_COOKIE_MAX_AGE_SEC,
  USER_SESSION_COOKIE_NAME,
  USER_SESSION_COOKIE_MAX_AGE_SEC
} = require('../config/server-constants');

/** Minimum length for a persisted or environment-provided browser HMAC secret */
const MIN_SECRET_LENGTH = 32;

/** Number of random bytes generated when creating a new HMAC secret */
const SECRET_RANDOM_BYTES = 32;

/** Number of random bytes used in a new `brw_` browser identity token */
const BROWSER_UID_RANDOM_BYTES = 10;

/** Length of truncated hex digest for derived public player IDs */
const PUBLIC_PLAYER_HASH_LEN = 20;

/** Length of truncated hex signature for signed browser cookies */
const BROWSER_COOKIE_SIG_LEN = 24;

/** Length of truncated hex digest for anonymized IP hashes */
const IP_HASH_HEX_LEN = 24;

/** HTML entry paths that receive an automatic HttpOnly browser identity cookie */
const HTML_ENTRY_PATHS = new Set([
  '/',
  '/vao-nha-tho',
  '/play',
  '/index.html',
  '/landing.html'
]);

/**
 * Extracts SHA-256 CSP hashes (both LF and CRLF normalized) for inline scripts
 * inside a single HTML file.
 *
 * @param {string} fullPath - Absolute path to the HTML file
 * @param {Set<string>} hashes - Set collecting `'sha256-...'` tokens
 */
function collectFileInlineScriptHashes(fullPath, hashes) {
  if (!fullPath || !fs.existsSync(fullPath)) return;
  const html = fs.readFileSync(fullPath, 'utf8');
  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    const isExecutableInline =
      Boolean(body.trim()) &&
      !/\bsrc\s*=/i.test(attrs) &&
      !/\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs);
    if (isExecutableInline) {
      const lfBody = body.replace(/\r\n/g, '\n');
      const crlfBody = lfBody.replace(/\n/g, '\r\n');
      const lfDigest = crypto.createHash('sha256').update(lfBody, 'utf8').digest('base64');
      const crlfDigest = crypto.createHash('sha256').update(crlfBody, 'utf8').digest('base64');
      hashes.add(`'sha256-${lfDigest}'`);
      hashes.add(`'sha256-${crlfDigest}'`);
    }
  }
}

/**
 * Computes SHA-256 CSP hashes for inline `<script type="importmap">` blocks
 * in `index.html` and `landing.html`.
 *
 * @returns {string} Space-separated CSP hash tokens
 */
function computeIndexImportMapCspHash() {
  try {
    const hashes = new Set();
    for (const pageFile of ['index.html', 'landing.html']) {
      const fullPath = resolveSafeChildPath(PUBLIC_DIR, pageFile);
      collectFileInlineScriptHashes(fullPath, hashes);
    }
    return Array.from(hashes).join(' ');
  } catch (_err) {
    /* Fallback to empty hash string if HTML files cannot be read */
    return '';
  }
}

const IMPORTMAP_CSP_HASH = computeIndexImportMapCspHash();

/** Global Content-Security-Policy header value */
const GLOBAL_CSP_HEADER = [
  "default-src 'self'",
  `script-src 'self' https://www.googletagmanager.com https://www.google-analytics.com${IMPORTMAP_CSP_HASH ? ` ${IMPORTMAP_CSP_HASH}` : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://img.vietqr.io https://www.google-analytics.com https://www.googletagmanager.com",
  "media-src 'self' blob: data:",
  "connect-src 'self' ws: wss: https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'"
].join('; ');

/**
 * Express middleware that attaches strict security headers and CSP to every response.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 * @param {import('express').NextFunction} next - Express next callback
 */
function securityHeadersMiddleware(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', GLOBAL_CSP_HEADER);
  res.setHeader('Content-Language', 'vi');
  next();
}

/**
 * Validates Socket.IO handshake origins without using a wildcard `origin: '*'` configuration.
 * Checks `CORS_ALLOWED_ORIGINS` when configured, or allows same-site / browser origins.
 *
 * @param {string|undefined} requestOrigin - Origin header from client handshake
 * @param {Function} callback - Socket.IO CORS decision callback `(err, allow)`
 */
function validateSocketOrigin(requestOrigin, callback) {
  if (!requestOrigin) {
    callback(null, true);
    return;
  }
  const configuredList = String(process.env.CORS_ALLOWED_ORIGINS || '').trim();
  if (!configuredList) {
    callback(null, true);
    return;
  }
  const allowedOrigins = configuredList
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const isAllowed = allowedOrigins.length === 0 || allowedOrigins.includes(requestOrigin);
  callback(null, isAllowed);
}

/**
 * Loads or generates the persistent 256-bit HMAC secret used to sign browser identity cookies.
 *
 * @returns {string} Hexadecimal or environment HMAC secret
 */
function loadOrGenerateBrowserHmacSecret() {
  const envSecret = String(process.env.BROWSER_TOKEN_SECRET || '').trim();
  if (envSecret.length >= MIN_SECRET_LENGTH) {
    return envSecret;
  }
  try {
    fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
    const secretFile = path.join(SECRETS_DIR, 'browser_token_secret');
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= MIN_SECRET_LENGTH) return existing;
    }
    const generated = crypto.randomBytes(SECRET_RANDOM_BYTES).toString('hex');
    fs.writeFileSync(secretFile, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(secretFile, 0o600);
    } catch (_chmodErr) {
      /* Ignore chmod unsupported on Windows filesystem */
    }
    return generated;
  } catch (_err) {
    /* Fallback to ephemeral in-memory secret if filesystem is read-only */
    return crypto.randomBytes(SECRET_RANDOM_BYTES).toString('hex');
  }
}

const BROWSER_UID_HMAC_SECRET = loadOrGenerateBrowserHmacSecret();

/**
 * Derives a deterministic public `pub_<hex>` player ID from a verified browser UID.
 *
 * @param {string} browserId - Verified `brw_<hex>` browser identifier
 * @returns {string} Derived public player ID or empty string
 */
function derivePublicPlayerIdFromBrowserUid(browserId) {
  if (!browserId || typeof browserId !== 'string') return '';
  const digest = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`public_entity:${browserId}`)
    .digest('hex')
    .slice(0, PUBLIC_PLAYER_HASH_LEN);
  return `pub_${digest}`;
}

/**
 * Parses a raw HTTP `Cookie` header string into a null-prototype key-value map.
 *
 * @param {string|undefined} cookieHeader - Raw Cookie header
 * @returns {Record<string, string>} Parsed cookies object
 */
function parseCookieHeader(cookieHeader) {
  const out = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch (_err) {
      /* Preserve un-decoded cookie value when percent encoding is malformed */
      out[key] = rawVal;
    }
  }
  return out;
}

/**
 * Signs a `brw_<hex>` browser ID using HMAC-SHA256.
 *
 * @param {string} browserId - Browser identifier
 * @returns {string} Signed `<browserId>.<signature>` cookie value
 */
function signBrowserUid(browserId) {
  const sig = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(String(browserId))
    .digest('hex')
    .slice(0, BROWSER_COOKIE_SIG_LEN);
  return `${browserId}.${sig}`;
}

/**
 * Verifies a signed browser UID cookie using constant-time comparison.
 *
 * @param {string|undefined} rawCookie - Signed cookie value
 * @returns {string|null} Verified `brw_<hex>` identifier or null if invalid
 */
function verifySignedBrowserUid(rawCookie) {
  if (!rawCookie || typeof rawCookie !== 'string') return null;
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;
  const browserId = rawCookie.slice(0, dotIdx).trim();
  const providedSig = rawCookie.slice(dotIdx + 1).trim();
  if (!/^brw_[a-f0-9]{20}$/.test(browserId) || !/^[a-f0-9]{24}$/.test(providedSig)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(browserId)
    .digest('hex')
    .slice(0, BROWSER_COOKIE_SIG_LEN);
  try {
    const bufA = Buffer.from(providedSig, 'hex');
    const bufB = Buffer.from(expectedSig, 'hex');
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB) ? browserId : null;
  } catch (_err) {
    /* Reject malformed hex buffers */
    return null;
  }
}

/**
 * Builds the `Set-Cookie` header string for the browser identity cookie.
 *
 * @param {string} signedVal - Signed cookie token
 * @param {import('express').Request} req - Incoming HTTP request
 * @returns {string} Formatted `Set-Cookie` header string
 */
function buildBrowserUidCookieHeader(signedVal, req) {
  const attrs = [
    `${BROWSER_UID_COOKIE_NAME}=${encodeURIComponent(signedVal)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${BROWSER_UID_COOKIE_MAX_AGE_SEC}`
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

/**
 * Express middleware that ensures every browser navigating to an HTML entry route
 * receives a tamper-proof HttpOnly identity cookie.
 *
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 * @param {import('express').NextFunction} next - Express next callback
 */
function browserIdentityCookieMiddleware(req, res, next) {
  if (req.method === 'GET' && HTML_ENTRY_PATHS.has(req.path)) {
    const cookies = parseCookieHeader(req.headers.cookie);
    let browserId = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
    if (!browserId) {
      browserId = `brw_${crypto.randomBytes(BROWSER_UID_RANDOM_BYTES).toString('hex')}`;
      res.append('Set-Cookie', buildBrowserUidCookieHeader(signBrowserUid(browserId), req));
    }
    req.browserUid = browserId;
    req.browserPlayerId = derivePublicPlayerIdFromBrowserUid(browserId);
  }
  next();
}

/**
 * Attaches an Engine.IO `initial_headers` listener so polling handshakes without a
 * prior cookie still receive a persistent browser identity cookie.
 *
 * @param {import('socket.io').Server} io - Socket.IO server instance
 */
function attachEngineInitialHeadersCookie(io) {
  io.engine.on('initial_headers', (headers, req) => {
    const cookies = parseCookieHeader(req && req.headers && req.headers.cookie);
    let browserId = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
    if (!browserId && req && req.url && req.url.includes('transport=polling')) {
      browserId = `brw_${crypto.randomBytes(BROWSER_UID_RANDOM_BYTES).toString('hex')}`;
      const cookieStr = buildBrowserUidCookieHeader(signBrowserUid(browserId), req);
      const prev = headers['Set-Cookie'];
      headers['Set-Cookie'] = Array.isArray(prev)
        ? [...prev, cookieStr]
        : prev
          ? [prev, cookieStr]
          : [cookieStr];
      req._assignedBrowserUid = browserId;
    }
  });
}

/**
 * Builds the `Set-Cookie` header string for the parishioner user session cookie.
 */
function buildUserSessionCookieHeader(rawToken, maxAgeSec, req) {
  const safeMaxAge = Math.max(0, Number(maxAgeSec ?? USER_SESSION_COOKIE_MAX_AGE_SEC));
  const attrs = [
    `${USER_SESSION_COOKIE_NAME}=${encodeURIComponent(String(rawToken || ''))}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${safeMaxAge}`
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

/**
 * Resolves an active parishioner session from a raw `Cookie` header string.
 */
async function resolveUserSessionFromCookieHeader(cookieHeader) {
  const cookies = parseCookieHeader(cookieHeader);
  const rawToken = cookies[USER_SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 24) return null;
  const sessionHash = hashSessionToken(rawToken);
  const session = await getUserSessionByHash(sessionHash);
  if (!session || Number(session.expires_at) <= Date.now()) return null;
  const userId = Number(session.user_id);
  if (!Number.isInteger(userId) || userId <= 0) return null;
  return {
    userId,
    username: String(session.username || ''),
    sessionHash,
    playerId: deriveAccountPlayerId(userId)
  };
}

/**
 * Socket.IO middleware that populates `socket.data.canonicalPlayerId`,
 * `socket.data.guestPlayerId`, `socket.data.userAccount`, and `socket.data.adminPrincipal`.
 */
async function socketIdentityMiddleware(socket, next) {
  const rawCookieHdr =
    socket.handshake && socket.handshake.headers && socket.handshake.headers.cookie;
  try {
    const cookies = parseCookieHeader(rawCookieHdr);
    const assignedUid = socket.request && socket.request._assignedBrowserUid;
    if (socket.request && '_assignedBrowserUid' in socket.request) {
      delete socket.request._assignedBrowserUid;
    }
    const verifiedUid =
      verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]) || assignedUid || null;
    socket.data.browserUid = verifiedUid;
    socket.data.isEphemeralNoCookie = !verifiedUid;
    socket.data.guestPlayerId = verifiedUid
      ? derivePublicPlayerIdFromBrowserUid(verifiedUid)
      : `ephem_${crypto.randomBytes(BROWSER_UID_RANDOM_BYTES).toString('hex')}`;
  } catch (_err) {
    socket.data.browserUid = null;
    socket.data.isEphemeralNoCookie = true;
    socket.data.guestPlayerId = `ephem_${crypto.randomBytes(BROWSER_UID_RANDOM_BYTES).toString('hex')}`;
  }
  try {
    const userSession = await resolveUserSessionFromCookieHeader(rawCookieHdr);
    socket.data.userAccount = userSession || null;
    socket.data.canonicalPlayerId = userSession
      ? userSession.playerId
      : socket.data.guestPlayerId;
  } catch (_err) {
    socket.data.userAccount = null;
    socket.data.canonicalPlayerId = socket.data.guestPlayerId;
  }
  try {
    const adminPrincipal = await authenticateSocketHandshake(socket);
    socket.data.adminPrincipal = adminPrincipal || null;
  } catch (_err) {
    socket.data.adminPrincipal = null;
  }
  next();
}

/**
 * Computes an HMAC-SHA256 anonymized hash of an Express request's client IP.
 *
 * @param {import('express').Request} req - Express request
 * @returns {string} 24-character hex IP hash
 */
function hashRequestIp(req) {
  const xff =
    process.env.TRUST_PROXY === '1' && req && req.headers && req.headers['x-forwarded-for']
      ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
      : '';
  const rawIp =
    xff || (req && req.socket && req.socket.remoteAddress) || (req && req.ip) || 'unknown';
  return crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`nhatho_ip:${rawIp}`)
    .digest('hex')
    .slice(0, IP_HASH_HEX_LEN);
}

/**
 * Computes an HMAC-SHA256 anonymized hash of a Socket.IO client's IP.
 *
 * @param {import('socket.io').Socket} socket - Socket.IO client socket
 * @returns {string} 24-character hex IP hash
 */
function hashSocketIp(socket) {
  const hdrs = socket && socket.handshake && socket.handshake.headers;
  const xff =
    process.env.TRUST_PROXY === '1' && hdrs && hdrs['x-forwarded-for']
      ? String(hdrs['x-forwarded-for']).split(',')[0].trim()
      : '';
  const rawIp = xff || (socket && socket.handshake && socket.handshake.address) || 'unknown';
  return crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`nhatho_ip:${rawIp}`)
    .digest('hex')
    .slice(0, IP_HASH_HEX_LEN);
}

module.exports = {
  GLOBAL_CSP_HEADER,
  securityHeadersMiddleware,
  validateSocketOrigin,
  derivePublicPlayerIdFromBrowserUid,
  parseCookieHeader,
  signBrowserUid,
  verifySignedBrowserUid,
  buildBrowserUidCookieHeader,
  buildUserSessionCookieHeader,
  resolveUserSessionFromCookieHeader,
  browserIdentityCookieMiddleware,
  attachEngineInitialHeadersCookie,
  socketIdentityMiddleware,
  hashRequestIp,
  hashSocketIp
};
