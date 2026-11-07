/**
 * Cookie parsing, HTTPS enforcement, request authentication, and Express
 * middlewares for protecting Admin pages and API routes.
 *
 * @module src/services/auth/session-middleware
 */
'use strict';

const { getAdminSessionByHash } = require('../../infra/db');
const { recordSecuritySignal } = require('../../infra/logger');
const {
  SESSION_COOKIE_NAME,
  HTTP_REDIRECT_PERMANENT,
  HTTP_UNAUTHORIZED,
  HTTP_FORBIDDEN,
  HTTP_INTERNAL_ERROR,
  MUTATING_METHODS,
  SAFE_DOMAIN_RE
} = require('../../config/auth-config');
const {
  safeEqualStrings,
  hashSessionToken,
  verifyApiKeyToken,
  extractExplicitToken
} = require('./crypto-tokens');
const { getClientIp } = require('./login-limiter');

/**
 * Parses a raw HTTP Cookie header string into a null-prototype key-value map.
 *
 * @param {string} cookieHeader - Raw Cookie header string
 * @returns {Record<string, string>} Parsed cookies
 */
function parseCookies(cookieHeader) {
  const out = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch (_err) {
      // Fall back to raw cookie value if URI decoding fails
      out[key] = rawVal;
    }
  }
  return out;
}

/**
 * Determines whether an incoming HTTP request arrived over a secure TLS connection.
 *
 * @param {object} req - Express HTTP request
 * @returns {boolean} True if HTTPS is active
 */
function isSecureRequest(req) {
  if (req && req.secure) return true;
  const headers = req && req.headers;
  if (process.env.TRUST_PROXY === '1' && headers) {
    const proto = String(headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return proto === 'https';
  }
  return false;
}

/**
 * Determines whether Admin endpoints must require HTTPS connections.
 *
 * @returns {boolean} True when HTTPS is mandatory for Admin routes
 */
function shouldRequireHttpsAdmin() {
  if (process.env.ALLOW_HTTP_ADMIN === '1') return false;
  if (process.env.REQUIRE_HTTPS_ADMIN === '1') return true;
  const configuredDomain = String(process.env.DOMAIN_NAME || '').trim();
  return process.env.NODE_ENV === 'production' && Boolean(configuredDomain);
}

/**
 * Enforces HTTPS on Admin pages and API routes, redirecting GET/HEAD requests
 * or returning 403 JSON when an insecure connection is rejected.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {{ isApi?: boolean }} [options] - Enforcement options
 * @returns {boolean} True if request is allowed to proceed
 */
function enforceHttpsAdmin(req, res, { isApi = false } = {}) {
  if (!shouldRequireHttpsAdmin() || isSecureRequest(req)) {
    return true;
  }
  const configuredDomain = String(process.env.DOMAIN_NAME || '').trim();
  const method = String((req && req.method) || 'GET').toUpperCase();
  const isReadMethod = method === 'GET' || method === 'HEAD';
  if (!isApi && isReadMethod && SAFE_DOMAIN_RE.test(configuredDomain)) {
    const rawPath = String((req && req.originalUrl) || '/admin');
    const safePath = rawPath.startsWith('/') ? rawPath : '/admin';
    res.redirect(HTTP_REDIRECT_PERMANENT, `https://${configuredDomain}${safePath}`);
    return false;
  }
  res.status(HTTP_FORBIDDEN).json({
    ok: false,
    code: 'HTTPS_REQUIRED',
    error: 'Trang Quản trị yêu cầu kết nối HTTPS bảo mật.'
  });
  return false;
}

/**
 * Formats a Set-Cookie header value for an Admin session token.
 *
 * @param {string} rawToken - Raw session token
 * @param {number} maxAgeSec - Cookie lifetime in seconds
 * @param {object} req - Express request
 * @returns {string} Serialized Set-Cookie header string
 */
function buildSessionCookie(rawToken, maxAgeSec, req) {
  const safeMaxAge = Math.max(0, Math.floor(maxAgeSec));
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${safeMaxAge}`
  ];
  if (isSecureRequest(req) || shouldRequireHttpsAdmin()) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

/**
 * Formats a Set-Cookie header value that immediately clears the Admin session cookie.
 *
 * @param {object} req - Express request
 * @returns {string} Serialized Set-Cookie clear string
 */
function buildClearSessionCookie(req) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecureRequest(req) || shouldRequireHttpsAdmin()) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

/**
 * Authenticates an incoming HTTP request via Bearer/X-Admin-Token or HttpOnly cookie.
 *
 * @param {object} req - Express request
 * @returns {Promise<object|null>} Resolved Admin principal or null
 */
async function authenticateRequest(req) {
  const headers = (req && req.headers) || {};
  const explicit = extractExplicitToken(headers);
  if (explicit.present) {
    if (!explicit.token) return null;
    const apiKeyPrincipal = verifyApiKeyToken(explicit.token);
    if (apiKeyPrincipal) return apiKeyPrincipal;

    const session = await getAdminSessionByHash(hashSessionToken(explicit.token));
    return session ? { authMethod: 'bearer', ...session } : null;
  }

  const cookies = parseCookies(headers.cookie);
  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) return null;

  const session = await getAdminSessionByHash(hashSessionToken(rawSid));
  return session ? { authMethod: 'cookie', ...session } : null;
}

/**
 * Verifies that an HTTP request's Origin header (when present) matches the Host header.
 *
 * @param {object} [headers={}] - HTTP request headers
 * @returns {boolean} True if same-origin or Origin header is absent
 */
function isSameOriginHeader(headers = {}) {
  if (!headers.origin) return true;
  try {
    const originUrl = new URL(String(headers.origin));
    const expectedHost = String(headers.host || '').trim().toLowerCase();
    if (!expectedHost) return true;
    return originUrl.host.toLowerCase() === expectedHost;
  } catch (_err) {
    // Reject malformed Origin URLs
    return false;
  }
}

/**
 * Express middleware protecting HTML/JS Admin dashboard assets.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {Function} next - Express next callback
 */
async function requireAdminPage(req, res, next) {
  try {
    if (!enforceHttpsAdmin(req, res, { isApi: false })) return;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const principal = await authenticateRequest(req);
    if (!principal || principal.role !== 'admin') {
      if (req.path && req.path.endsWith('.js')) {
        return res
          .status(HTTP_UNAUTHORIZED)
          .type('application/javascript')
          .send('window.location.replace("/admin/login");');
      }
      return res.redirect('/admin/login');
    }

    req.admin = principal;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Validates CSRF token and Same-Origin headers for cookie-authenticated mutating API calls.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {object} principal - Authenticated admin principal
 * @param {string} reqPath - Request URL path
 * @returns {boolean} True if valid, false if response was already sent
 */
function verifyCookieMutationCsrf(req, res, principal, reqPath) {
  const method = String(req.method || '').toUpperCase();
  if (!MUTATING_METHODS.includes(method) || principal.authMethod !== 'cookie') {
    return true;
  }
  if (!isSameOriginHeader(req.headers)) {
    recordSecuritySignal('csrf_or_origin_blocked', {
      ip: getClientIp(req),
      actor: principal.username || '',
      pathUrl: `${req.method} ${reqPath}`,
      detail: 'ORIGIN_MISMATCH'
    });
    res.status(HTTP_FORBIDDEN).json({
      ok: false,
      code: 'ORIGIN_MISMATCH',
      error: 'Yêu cầu bị từ chối do khác nguồn (Cross-Origin).'
    });
    return false;
  }
  const clientCsrf = String(req.headers['x-admin-csrf'] || '');
  if (!safeEqualStrings(clientCsrf, String(principal.csrfToken || ''))) {
    recordSecuritySignal('csrf_or_origin_blocked', {
      ip: getClientIp(req),
      actor: principal.username || '',
      pathUrl: `${req.method} ${reqPath}`,
      detail: 'CSRF_INVALID'
    });
    res.status(HTTP_FORBIDDEN).json({
      ok: false,
      code: 'CSRF_INVALID',
      error: 'Mã bảo vệ phiên (CSRF) không hợp lệ hoặc đã hết hạn. Vui lòng tải lại trang Admin.'
    });
    return false;
  }
  return true;
}

/**
 * Express middleware protecting `/api/admin/*` endpoints with session/API-key
 * verification and CSRF protection.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {Function} next - Express next callback
 */
async function requireAdminApi(req, res, next) {
  try {
    if (!enforceHttpsAdmin(req, res, { isApi: true })) return;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const principal = await authenticateRequest(req);
    const reqPath = String(req.originalUrl || req.url || '').split('?')[0];
    if (!principal) {
      const hasAuthProbe = Boolean(req.headers.authorization || req.headers['x-admin-key']);
      if (reqPath !== '/api/admin/me' || hasAuthProbe) {
        recordSecuritySignal('admin_unauth_probe', {
          ip: getClientIp(req),
          pathUrl: `${req.method} ${reqPath}`,
          statusCode: HTTP_UNAUTHORIZED
        });
      }
      return res.status(HTTP_UNAUTHORIZED).json({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Yêu cầu xác thực quyền Quản trị viên (Admin) trước khi gọi API này.'
      });
    }

    if (principal.role !== 'admin') {
      recordSecuritySignal('admin_unauth_probe', {
        ip: getClientIp(req),
        actor: principal.username || '',
        pathUrl: `${req.method} ${reqPath}`,
        statusCode: HTTP_FORBIDDEN
      });
      return res.status(HTTP_FORBIDDEN).json({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Tài khoản của bạn không có quyền thực hiện thao tác Quản trị này.'
      });
    }

    if (!verifyCookieMutationCsrf(req, res, principal, reqPath)) return;

    req.admin = principal;
    return next();
  } catch (err) {
    return res.status(HTTP_INTERNAL_ERROR).json({
      ok: false,
      error: 'Lỗi máy chủ khi kiểm tra phiên Admin: ' + (err.message || String(err))
    });
  }
}

module.exports = {
  parseCookies,
  isSecureRequest,
  shouldRequireHttpsAdmin,
  enforceHttpsAdmin,
  buildSessionCookie,
  buildClearSessionCookie,
  authenticateRequest,
  isSameOriginHeader,
  requireAdminPage,
  requireAdminApi
};
