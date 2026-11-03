const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');

const scryptAsync = promisify(crypto.scrypt);

const {
  DATA_DIR,
  countAdminUsers,
  getAdminByUsername,
  getAdminById,
  createAdminUser,
  updateAdminCredentials,
  createAdminSession,
  getAdminSessionByHash,
  deleteAdminSessionByHash,
  deleteOtherAdminSessions,
  deleteAllAdminSessions,
  pruneExpiredAdminSessions
} = require('./db');

const {
  cacheGetJson,
  cacheSetJson,
  cacheDel,
  incrementRateWindow
} = require('./redis_cache');
const {
  logServerEvent,
  recordSecuritySignal,
  getSocketClientIp
} = require('./logger');

const SESSION_COOKIE_NAME = 'nha_tho_admin_sid';
const DEFAULT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const REMEMBER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const SECRETS_DIR = path.join(DATA_DIR, '.secrets');
const INITIAL_CREDENTIALS_FILE = path.join(SECRETS_DIR, 'initial_admin_password.txt');
const LEGACY_INITIAL_CREDENTIALS_FILE = path.join(DATA_DIR, 'admin_credentials.txt');
const MAX_TIMEOUT_MS = 0x7fffffff;

let registeredIo = null;

// Rate limiter config for /api/admin/login (Redis distributed + in-memory fallback)
const LOGIN_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 minutes
const MAX_LOGIN_ATTEMPTS = 5;
const MAX_LOGIN_ATTEMPTS_MAP_SIZE = 5000;
const loginAttemptsByIp = new Map();

// Precomputed dummy scrypt parameters to prevent username enumeration via timing side-channels
const DUMMY_SALT_HEX = crypto.randomBytes(16).toString('hex');
const DUMMY_SALT_BUF = Buffer.from(DUMMY_SALT_HEX, 'hex');
const DUMMY_HASH_BUF = crypto.scryptSync('dummy_password_guard', DUMMY_SALT_BUF, 64);

async function hashPassword(password, saltHex) {
  const derived = await scryptAsync(String(password), Buffer.from(saltHex, 'hex'), 64);
  return derived.toString('hex');
}

async function verifyPassword(password, saltHex, expectedHashHex) {
  try {
    const derived = await scryptAsync(String(password), Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(String(expectedHashHex), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch (_e) {
    return false;
  }
}

async function runDummyPasswordVerify(password) {
  try {
    const derived = await scryptAsync(String(password || ''), DUMMY_SALT_BUF, 64);
    crypto.timingSafeEqual(derived, DUMMY_HASH_BUF);
  } catch (_e) {}
}

function safeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function hashIpForRedis(ip) {
  return crypto.createHash('sha256').update(`login_ip_${ip || 'unknown'}`).digest('hex').slice(0, 24);
}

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
    } catch (_e) {
      out[key] = rawVal;
    }
  }
  return out;
}

function isSecureRequest(req) {
  if (req && req.secure) return true;
  if (process.env.TRUST_PROXY === '1' && req && req.headers) {
    const proto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (proto === 'https') return true;
  }
  return false;
}

function shouldRequireHttpsAdmin() {
  if (process.env.ALLOW_HTTP_ADMIN === '1') return false;
  if (process.env.REQUIRE_HTTPS_ADMIN === '1') return true;
  const configuredDomain = String(process.env.DOMAIN_NAME || '').trim();
  return process.env.NODE_ENV === 'production' && Boolean(configuredDomain);
}

function enforceHttpsAdmin(req, res, { isApi = false } = {}) {
  if (!shouldRequireHttpsAdmin() || isSecureRequest(req)) {
    return true;
  }
  const configuredDomain = String(process.env.DOMAIN_NAME || '').trim();
  const method = String((req && req.method) || 'GET').toUpperCase();
  if (!isApi && (method === 'GET' || method === 'HEAD') && /^[a-z0-9.-]+$/i.test(configuredDomain)) {
    const safePath = String((req && req.originalUrl) || '/admin');
    res.redirect(308, `https://${configuredDomain}${safePath.startsWith('/') ? safePath : '/admin'}`);
    return false;
  }
  res.status(403).json({
    ok: false,
    code: 'HTTPS_REQUIRED',
    error: 'Trang Quản trị yêu cầu kết nối HTTPS bảo mật.'
  });
  return false;
}

function buildSessionCookie(rawToken, maxAgeSec, req) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSec))}`
  ];
  if (isSecureRequest(req) || shouldRequireHttpsAdmin()) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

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

function getClientIp(req) {
  if (process.env.TRUST_PROXY === '1' && req && req.headers) {
    if (req.headers['cf-connecting-ip']) {
      return String(req.headers['cf-connecting-ip']).split(',')[0].trim();
    }
    if (req.headers['x-forwarded-for']) {
      return String(req.headers['x-forwarded-for']).split(',')[0].trim();
    }
  }
  return String((req && req.socket && req.socket.remoteAddress) || 'unknown');
}

async function checkLoginRateLimit(ip) {
  const now = Date.now();
  const ipHash = hashIpForRedis(ip);
  const redisLock = await cacheGetJson(`ratelimit:admin_login_lock:${ipHash}`);
  if (redisLock && Number(redisLock.lockedUntil) > now) {
    return {
      blocked: true,
      retryAfterSec: Math.max(1, Math.ceil((Number(redisLock.lockedUntil) - now) / 1000))
    };
  }

  const rec = loginAttemptsByIp.get(ip);
  if (!rec) return { blocked: false, retryAfterSec: 0 };

  if (rec.lockedUntil && rec.lockedUntil > now) {
    return {
      blocked: true,
      retryAfterSec: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000))
    };
  }

  if (now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
    loginAttemptsByIp.delete(ip);
    return { blocked: false, retryAfterSec: 0 };
  }

  return { blocked: false, retryAfterSec: 0 };
}

async function recordFailedLoginAttempt(ip) {
  const now = Date.now();
  const ipHash = hashIpForRedis(ip);
  const redisRate = await incrementRateWindow(
    `ratelimit:admin_login_win:${ipHash}`,
    Math.floor(LOGIN_WINDOW_MS / 1000)
  );

  if (redisRate && Number.isFinite(redisRate.count)) {
    let lockedUntil = 0;
    if (redisRate.count >= MAX_LOGIN_ATTEMPTS) {
      lockedUntil = now + LOGIN_LOCKOUT_MS;
      await cacheSetJson(
        `ratelimit:admin_login_lock:${ipHash}`,
        { lockedUntil },
        Math.ceil(LOGIN_LOCKOUT_MS / 1000)
      );
    }
    return { count: redisRate.count, lockedUntil };
  }

  let rec = loginAttemptsByIp.get(ip);
  if (!rec || now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
    rec = { count: 0, firstAttemptAt: now, lockedUntil: 0 };
  }
  rec.count += 1;
  if (rec.count >= MAX_LOGIN_ATTEMPTS) {
    rec.lockedUntil = now + LOGIN_LOCKOUT_MS;
  }
  if (!loginAttemptsByIp.has(ip) && loginAttemptsByIp.size >= MAX_LOGIN_ATTEMPTS_MAP_SIZE) {
    const oldestKey = loginAttemptsByIp.keys().next().value;
    if (oldestKey !== undefined) loginAttemptsByIp.delete(oldestKey);
  }
  loginAttemptsByIp.set(ip, rec);
  return rec;
}

async function clearLoginAttempts(ip) {
  loginAttemptsByIp.delete(ip);
  const ipHash = hashIpForRedis(ip);
  await cacheDel(`ratelimit:admin_login_win:${ipHash}`, `ratelimit:admin_login_lock:${ipHash}`);
}

function evictAdminSocket(sock, code = 'SESSION_EXPIRED', errorMsg = 'Phiên đăng nhập Admin đã hết hạn. Vui lòng đăng nhập lại.') {
  if (!sock) return;
  if (sock.data && sock.data._adminExpiryTimer) {
    clearTimeout(sock.data._adminExpiryTimer);
    sock.data._adminExpiryTimer = null;
  }
  sock.leave('admins');
  if (sock.data) sock.data.adminPrincipal = null;
  sock.emit('admin:unauthorized', {
    code,
    error: errorMsg
  });
  if (sock.handshake && sock.handshake.auth && sock.handshake.auth.adminClient) {
    sock.disconnect(true);
  }
}

function attachAdminSocketLifecycle(_io, socket) {
  if (!socket || !socket.data) return;
  if (socket.data._adminExpiryTimer) {
    clearTimeout(socket.data._adminExpiryTimer);
    socket.data._adminExpiryTimer = null;
  }
  const p = socket.data.adminPrincipal;
  if (!p || p.role !== 'admin') return;

  if (Number.isFinite(p.expiresAt) && p.expiresAt > 0) {
    const scheduleExpiryCheck = () => {
      const cur = socket.data && socket.data.adminPrincipal;
      if (!cur || !Number.isFinite(cur.expiresAt)) return;
      const remaining = cur.expiresAt - Date.now();
      if (remaining <= 0) {
        evictAdminSocket(socket);
        return;
      }
      const waitMs = Math.min(MAX_TIMEOUT_MS, Math.max(50, remaining + 25));
      const timer = setTimeout(scheduleExpiryCheck, waitMs);
      if (typeof timer.unref === 'function') timer.unref();
      socket.data._adminExpiryTimer = timer;
    };
    scheduleExpiryCheck();

    if (!socket.data._adminDisconnectHooked) {
      socket.data._adminDisconnectHooked = true;
      socket.on('disconnect', () => {
        if (socket.data && socket.data._adminExpiryTimer) {
          clearTimeout(socket.data._adminExpiryTimer);
          socket.data._adminExpiryTimer = null;
        }
      });
    }
  }
}

function sweepExpiredAdminSockets(ioInstance) {
  if (!ioInstance || !ioInstance.sockets || !ioInstance.sockets.sockets) return;
  const now = Date.now();
  for (const sock of ioInstance.sockets.sockets.values()) {
    const p = sock.data && sock.data.adminPrincipal;
    if (p && Number.isFinite(p.expiresAt) && p.expiresAt > 0 && p.expiresAt <= now) {
      evictAdminSocket(sock);
    }
  }
}

// Periodic cleanup of expired PostgreSQL sessions, live Admin sockets & fallback rate-limit entries
setInterval(() => {
  pruneExpiredAdminSessions().catch(() => {});
  sweepExpiredAdminSockets(registeredIo);
  const now = Date.now();
  for (const [ip, rec] of loginAttemptsByIp.entries()) {
    if ((!rec.lockedUntil || rec.lockedUntil <= now) && now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
      loginAttemptsByIp.delete(ip);
    }
  }
}, 60 * 1000).unref();

const DEFAULT_ADMIN_USERNAME = 'admin';

function isStrongConfiguredAdminPassword(pw) {
  if (typeof pw !== 'string') return false;
  const trimmed = pw.trim();
  if (trimmed.length < 10) return false;
  if (trimmed === 'change_me_strong_password' || /^<CHANGE_ME/i.test(trimmed)) return false;
  return true;
}

function persistGeneratedInitialCredentials(username, generatedPassword) {
  try {
    if (!fs.existsSync(SECRETS_DIR)) {
      fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
    }
    try {
      fs.chmodSync(SECRETS_DIR, 0o700);
    } catch (_e) {}
    const content = [
      '# TÀI KHOẢN QUẢN TRỊ VIÊN KHỞI TẠO TỰ ĐỘNG (CSPRNG)',
      '# Vui lòng đăng nhập /admin và đổi mật khẩu ngay (tệp này sẽ tự động bị xóa sau khi đổi mật khẩu).',
      `USERNAME=${username}`,
      `PASSWORD=${generatedPassword}`,
      `GENERATED_AT=${new Date().toISOString()}`,
      ''
    ].join('\n');
    fs.writeFileSync(INITIAL_CREDENTIALS_FILE, content, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(INITIAL_CREDENTIALS_FILE, 0o600);
    } catch (_e) {}
    return INITIAL_CREDENTIALS_FILE;
  } catch (_err) {
    return null;
  }
}

async function ensureInitialAdminAccount() {
  await pruneExpiredAdminSessions();

  const envUser =
    String(process.env.ADMIN_USERNAME || DEFAULT_ADMIN_USERNAME).trim() || DEFAULT_ADMIN_USERNAME;
  const envPass = String(process.env.ADMIN_PASSWORD || '');
  const totalAdmins = await countAdminUsers();

  if (totalAdmins === 0) {
    const useEnvPass = isStrongConfiguredAdminPassword(envPass);
    const initialPassword = useEnvPass
      ? envPass
      : crypto.randomBytes(18).toString('base64url');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(initialPassword, salt);
    await createAdminUser({
      username: envUser,
      passwordSalt: salt,
      passwordHash: hash,
      role: 'admin'
    });

    const credentialsFile = useEnvPass
      ? null
      : persistGeneratedInitialCredentials(envUser, initialPassword);

    return {
      created: true,
      username: envUser,
      generatedPassword: useEnvPass ? null : initialPassword,
      credentialsFile
    };
  }

  if (process.env.ADMIN_FORCE_RESET === '1') {
    if (!isStrongConfiguredAdminPassword(envPass)) {
      console.warn(
        ' ⚠️ [Admin Security] Bỏ qua ADMIN_FORCE_RESET=1 vì ADMIN_PASSWORD chưa đủ độ mạnh (yêu cầu >= 10 ký tự).'
      );
      return { created: false, reset: false, username: envUser };
    }
    const existing = await getAdminByUsername(envUser);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(envPass, salt);
    if (existing) {
      await updateAdminCredentials({
        id: existing.id,
        username: envUser,
        passwordSalt: salt,
        passwordHash: hash
      });
    } else {
      await createAdminUser({
        username: envUser,
        passwordSalt: salt,
        passwordHash: hash,
        role: 'admin'
      });
    }
    await deleteAllAdminSessions();
    if (registeredIo) {
      revokeSocketsByPredicate(registeredIo, () => true);
    }
    removeInitialCredentialsFileIfExists();
    return {
      created: false,
      reset: true,
      username: envUser
    };
  }

  return { created: false, username: envUser };
}

function removeInitialCredentialsFileIfExists() {
  fs.promises.unlink(INITIAL_CREDENTIALS_FILE).catch(() => {});
  fs.promises.unlink(LEGACY_INITIAL_CREDENTIALS_FILE).catch(() => {});
}

function verifyApiKeyToken(token) {
  const configuredKey = String(process.env.ADMIN_API_KEY || '').trim();
  if (configuredKey.length >= 16 && safeEqualStrings(token, configuredKey)) {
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

async function authenticateRequest(req) {
  const headers = (req && req.headers) || {};

  // 1. Check explicit Authorization: Bearer <token> or X-Admin-Token
  const explicit = extractExplicitToken(headers);
  if (explicit.present) {
    if (!explicit.token) return null;
    const apiKeyPrincipal = verifyApiKeyToken(explicit.token);
    if (apiKeyPrincipal) return apiKeyPrincipal;

    const session = await getAdminSessionByHash(hashSessionToken(explicit.token));
    if (!session) return null;
    return {
      authMethod: 'bearer',
      ...session
    };
  }

  // 2. Check HttpOnly Session Cookie
  const cookies = parseCookies(headers.cookie);
  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) return null;

  const session = await getAdminSessionByHash(hashSessionToken(rawSid));
  if (!session) return null;
  return {
    authMethod: 'cookie',
    ...session
  };
}

function isSameOriginHeader(headers = {}) {
  if (!headers.origin) return true;
  try {
    const originUrl = new URL(String(headers.origin));
    const expectedHost = String(headers.host || '').trim().toLowerCase();
    if (!expectedHost) return true;
    return originUrl.host.toLowerCase() === expectedHost;
  } catch (_e) {
    return false;
  }
}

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
          .status(401)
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

async function requireAdminApi(req, res, next) {
  try {
    if (!enforceHttpsAdmin(req, res, { isApi: true })) return;

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const principal = await authenticateRequest(req);
    const reqPath = String(req.originalUrl || req.url || '').split('?')[0];
    if (!principal) {
      if (reqPath !== '/api/admin/me' || req.headers.authorization || req.headers['x-admin-key']) {
        recordSecuritySignal('admin_unauth_probe', {
          ip: getClientIp(req),
          pathUrl: `${req.method} ${reqPath}`,
          statusCode: 401
        });
      }
      return res.status(401).json({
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
        statusCode: 403
      });
      return res.status(403).json({
        ok: false,
        code: 'FORBIDDEN',
        error: 'Tài khoản của bạn không có quyền thực hiện thao tác Quản trị này.'
      });
    }

    const isMutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
      String(req.method || '').toUpperCase()
    );
    if (isMutating && principal.authMethod === 'cookie') {
      if (!isSameOriginHeader(req.headers)) {
        recordSecuritySignal('csrf_or_origin_blocked', {
          ip: getClientIp(req),
          actor: principal.username || '',
          pathUrl: `${req.method} ${reqPath}`,
          detail: 'ORIGIN_MISMATCH'
        });
        return res.status(403).json({
          ok: false,
          code: 'ORIGIN_MISMATCH',
          error: 'Yêu cầu bị từ chối do khác nguồn (Cross-Origin).'
        });
      }
      const clientCsrf = String(req.headers['x-admin-csrf'] || '');
      if (!safeEqualStrings(clientCsrf, String(principal.csrfToken || ''))) {
        recordSecuritySignal('csrf_or_origin_blocked', {
          ip: getClientIp(req),
          actor: principal.username || '',
          pathUrl: `${req.method} ${reqPath}`,
          detail: 'CSRF_INVALID'
        });
        return res.status(403).json({
          ok: false,
          code: 'CSRF_INVALID',
          error: 'Mã bảo vệ phiên (CSRF) không hợp lệ hoặc đã hết hạn. Vui lòng tải lại trang Admin.'
        });
      }
    }

    req.admin = principal;
    return next();
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: 'Lỗi máy chủ khi kiểm tra phiên Admin: ' + (err.message || String(err))
    });
  }
}

async function authenticateSocketHandshake(socket) {
  const handshake = (socket && socket.handshake) || {};
  const headers = handshake.headers || {};
  const auth = handshake.auth || {};

  // 1. Explicit token in socket.handshake.auth.token or Authorization header
  const explicitToken =
    typeof auth.token === 'string' && auth.token.trim()
      ? auth.token.trim()
      : extractExplicitToken(headers).token;

  if (explicitToken) {
    const apiKeyPrincipal = verifyApiKeyToken(explicitToken);
    if (apiKeyPrincipal && apiKeyPrincipal.role === 'admin') return apiKeyPrincipal;

    const session = await getAdminSessionByHash(hashSessionToken(explicitToken));
    if (session && session.role === 'admin') {
      return { authMethod: 'bearer', ...session };
    }
    return null;
  }

  // 2. Cookie-based authentication (enforce same-origin to prevent Cross-Site WebSocket Hijacking)
  if (!isSameOriginHeader(headers)) {
    return null;
  }
  const cookies = parseCookies(headers.cookie);
  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) return null;

  const session = await getAdminSessionByHash(hashSessionToken(rawSid));
  if (!session || session.role !== 'admin') return null;

  return {
    authMethod: 'cookie',
    ...session
  };
}

async function requireSocketAdmin(socket, ack) {
  const principal = socket && socket.data && socket.data.adminPrincipal;
  let validPrincipal = null;

  try {
    if (principal && principal.role === 'admin') {
      if (principal.authMethod === 'api_key') {
        validPrincipal = principal;
      } else if (principal.sessionHash) {
        const liveSession = await getAdminSessionByHash(principal.sessionHash);
        if (liveSession && liveSession.role === 'admin') {
          validPrincipal = { authMethod: principal.authMethod, ...liveSession };
          socket.data.adminPrincipal = validPrincipal;
        }
      }
    }
  } catch (_e) {
    validPrincipal = null;
  }

  if (!validPrincipal) {
    recordSecuritySignal('admin_unauth_probe', {
      ip: getSocketClientIp(socket),
      detail: 'socket_admin_event_rejected'
    });
    if (socket) {
      socket.leave('admins');
      if (socket.data) socket.data.adminPrincipal = null;
      socket.emit('admin:unauthorized', {
        code: 'UNAUTHORIZED',
        error: 'Phiên đăng nhập Admin không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.'
      });
    }
    if (typeof ack === 'function') {
      ack({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Bạn không có quyền Admin hoặc phiên đăng nhập đã hết hạn.'
      });
    }
    return null;
  }

  return validPrincipal;
}

function revokeSocketsByPredicate(io, predicate) {
  if (!io || !io.sockets || !io.sockets.sockets) return;
  for (const sock of io.sockets.sockets.values()) {
    const p = sock.data && sock.data.adminPrincipal;
    if (p && predicate(p)) {
      evictAdminSocket(sock, 'SESSION_REVOKED', 'Phiên đăng nhập Admin đã kết thúc.');
    }
  }
}

function registerAdminAuthRoutes(app, { io, onAuditLog } = {}) {
  if (io) registeredIo = io;
  const logAudit = (text) => {
    if (typeof onAuditLog === 'function') onAuditLog('admin_auth', text);
  };

  app.post('/api/admin/login', async (req, res) => {
    try {
      if (!enforceHttpsAdmin(req, res, { isApi: true })) return;
      res.setHeader('Cache-Control', 'no-store');
      const ip = getClientIp(req);
      const rate = await checkLoginRateLimit(ip);
      if (rate.blocked) {
        recordSecuritySignal('admin_login_lockout', {
          ip,
          detail: `retryAfter=${rate.retryAfterSec}s`
        });
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        return res.status(429).json({
          ok: false,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: `Nhập sai quá nhiều lần. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`
        });
      }

      const username = String((req.body && req.body.username) || '').trim();
      const password = String((req.body && req.body.password) || '');
      const rememberMe = Boolean(req.body && req.body.rememberMe);

      if (!username || !password) {
        return res.status(400).json({
          ok: false,
          code: 'INVALID_INPUT',
          error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.'
        });
      }

      const user = await getAdminByUsername(username);
      if (!user) {
        await runDummyPasswordVerify(password);
        const attempt = await recordFailedLoginAttempt(ip);
        const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempt.count);
        recordSecuritySignal(remaining === 0 ? 'admin_login_lockout' : 'admin_login_fail', {
          ip,
          actor: username,
          detail: `unknown_username (attempt ${attempt.count}/${MAX_LOGIN_ATTEMPTS})`
        });
        return res.status(401).json({
          ok: false,
          code: 'INVALID_CREDENTIALS',
          error:
            remaining > 0
              ? `Tên đăng nhập hoặc mật khẩu không đúng (còn ${remaining} lần thử).`
              : 'Nhập sai quá số lần cho phép. Tạm khóa đăng nhập 5 phút.'
        });
      }

      const validPass = await verifyPassword(password, user.password_salt, user.password_hash);
      if (!validPass || user.role !== 'admin') {
        const attempt = await recordFailedLoginAttempt(ip);
        const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempt.count);
        recordSecuritySignal(remaining === 0 ? 'admin_login_lockout' : 'admin_login_fail', {
          ip,
          actor: username,
          detail: `wrong_password (attempt ${attempt.count}/${MAX_LOGIN_ATTEMPTS})`
        });
        return res.status(401).json({
          ok: false,
          code: 'INVALID_CREDENTIALS',
          error:
            remaining > 0
              ? `Tên đăng nhập hoặc mật khẩu không đúng (còn ${remaining} lần thử).`
              : 'Nhập sai quá số lần cho phép. Tạm khóa đăng nhập 5 phút.'
        });
      }

      await clearLoginAttempts(ip);

      const rawSessionToken = crypto.randomBytes(32).toString('hex');
      const sessionHash = hashSessionToken(rawSessionToken);
      const csrfToken = crypto.randomBytes(24).toString('hex');
      const ttlMs = rememberMe ? REMEMBER_SESSION_TTL_MS : DEFAULT_SESSION_TTL_MS;
      const expiresAt = Date.now() + ttlMs;

      await createAdminSession({
        sessionHash,
        userId: user.id,
        username: user.username,
        role: user.role,
        csrfToken,
        ip,
        userAgent: String((req.headers && req.headers['user-agent']) || ''),
        expiresAt
      });

      res.setHeader('Set-Cookie', buildSessionCookie(rawSessionToken, Math.floor(ttlMs / 1000), req));
      logAudit(`🔐 Quản trị viên "${user.username}" đã đăng nhập`);
      logServerEvent({
        level: 'INFO',
        category: 'admin_auth',
        event: 'login_success',
        message: `Quản trị viên "${user.username}" đăng nhập thành công`,
        ip,
        actor: user.username
      });

      return res.json({
        ok: true,
        user: {
          id: user.id,
          username: user.username,
          role: user.role
        },
        csrfToken,
        expiresAt
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: 'Lỗi máy chủ khi đăng nhập: ' + (err.message || String(err))
      });
    }
  });

  app.get('/api/admin/me', requireAdminApi, (req, res) => {
    return res.json({
      ok: true,
      user: {
        id: req.admin.userId,
        username: req.admin.username,
        role: req.admin.role,
        authMethod: req.admin.authMethod
      },
      csrfToken: req.admin.csrfToken,
      expiresAt: req.admin.expiresAt
    });
  });

  app.post('/api/admin/logout', requireAdminApi, async (req, res) => {
    try {
      if (req.admin && req.admin.sessionHash) {
        await deleteAdminSessionByHash(req.admin.sessionHash);
        revokeSocketsByPredicate(io, (p) => p.sessionHash === req.admin.sessionHash);
      }
      res.setHeader('Set-Cookie', buildClearSessionCookie(req));
      logAudit(`🚪 Quản trị viên "${req.admin.username}" đã đăng xuất`);
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || String(err) });
    }
  });

  app.post('/api/admin/change-password', requireAdminApi, async (req, res) => {
    try {
      if (!req.admin || !req.admin.userId) {
        return res.status(400).json({
          ok: false,
          error: 'Phiên API Key tĩnh không thể đổi mật khẩu trực tiếp.'
        });
      }

      const ip = getClientIp(req);
      const rate = await checkLoginRateLimit(ip);
      if (rate.blocked) {
        res.setHeader('Retry-After', String(rate.retryAfterSec));
        return res.status(429).json({
          ok: false,
          code: 'RATE_LIMITED',
          retryAfterSec: rate.retryAfterSec,
          error: `Nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`
        });
      }

      const currentPassword = String((req.body && req.body.currentPassword) || '');
      const newPassword = String((req.body && req.body.newPassword) || '');
      const rawNewUsername = String((req.body && req.body.newUsername) || '').trim();

      if (!currentPassword || !newPassword) {
        return res.status(400).json({
          ok: false,
          error: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.'
        });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({
          ok: false,
          error: 'Mật khẩu mới phải có ít nhất 8 ký tự.'
        });
      }

      if (newPassword.length > 128) {
        return res.status(400).json({
          ok: false,
          error: 'Mật khẩu mới tối đa 128 ký tự.'
        });
      }

      const user = await getAdminById(req.admin.userId);
      if (!user) {
        return res.status(404).json({ ok: false, error: 'Không tìm thấy tài khoản Admin.' });
      }

      if (!(await verifyPassword(currentPassword, user.password_salt, user.password_hash))) {
        const attempt = await recordFailedLoginAttempt(ip);
        const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempt.count);
        recordSecuritySignal(remaining === 0 ? 'admin_login_lockout' : 'admin_login_fail', {
          ip,
          actor: user.username,
          detail: `change_password_wrong_current (attempt ${attempt.count}/${MAX_LOGIN_ATTEMPTS})`
        });
        return res.status(401).json({
          ok: false,
          error:
            remaining > 0
              ? `Mật khẩu hiện tại không chính xác (còn ${remaining} lần thử).`
              : 'Nhập sai quá số lần cho phép. Tạm khóa thao tác 5 phút.'
        });
      }

      await clearLoginAttempts(ip);

      let targetUsername = user.username;
      if (rawNewUsername && rawNewUsername !== user.username) {
        if (!/^[a-zA-Z0-9_.@+-]{3,80}$/.test(rawNewUsername)) {
          return res.status(400).json({
            ok: false,
            error: 'Tên đăng nhập / Email mới phải từ 3–80 ký tự hợp lệ.'
          });
        }
        const conflict = await getAdminByUsername(rawNewUsername);
        if (conflict && conflict.id !== user.id) {
          return res.status(409).json({
            ok: false,
            error: 'Tên đăng nhập này đã tồn tại.'
          });
        }
        targetUsername = rawNewUsername;
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = await hashPassword(newPassword, newSalt);
      await updateAdminCredentials({
        id: user.id,
        username: targetUsername,
        passwordSalt: newSalt,
        passwordHash: newHash
      });

      // Revoke ALL existing sessions & ALL open Admin sockets for this account,
      // then issue a rotated HttpOnly cookie solely on this HTTP response.
      await deleteOtherAdminSessions({ userId: user.id, exceptSessionHash: '' });
      revokeSocketsByPredicate(io, (p) => p.userId === user.id);

      const rotatedToken = crypto.randomBytes(32).toString('hex');
      const rotatedHash = hashSessionToken(rotatedToken);
      const rotatedCsrf = crypto.randomBytes(24).toString('hex');
      const expiresAt = Date.now() + DEFAULT_SESSION_TTL_MS;

      await createAdminSession({
        sessionHash: rotatedHash,
        userId: user.id,
        username: targetUsername,
        role: user.role,
        csrfToken: rotatedCsrf,
        ip,
        userAgent: String((req.headers && req.headers['user-agent']) || ''),
        expiresAt
      });

      removeInitialCredentialsFileIfExists();
      res.setHeader(
        'Set-Cookie',
        buildSessionCookie(rotatedToken, Math.floor(DEFAULT_SESSION_TTL_MS / 1000), req)
      );
      logAudit(`🔑 Quản trị viên "${targetUsername}" đã cập nhật thông tin mật khẩu bảo mật`);
      logServerEvent({
        level: 'INFO',
        category: 'admin_auth',
        event: 'password_changed',
        message: `Quản trị viên "${targetUsername}" đã đổi mật khẩu và thu hồi các phiên cũ`,
        ip,
        actor: targetUsername
      });

      return res.json({
        ok: true,
        user: {
          id: user.id,
          username: targetUsername,
          role: user.role
        },
        csrfToken: rotatedCsrf,
        expiresAt
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: 'Lỗi máy chủ khi đổi mật khẩu: ' + (err.message || String(err))
      });
    }
  });
}

module.exports = {
  SESSION_COOKIE_NAME,
  SECRETS_DIR,
  INITIAL_CREDENTIALS_FILE,
  parseCookies,
  isSecureRequest,
  shouldRequireHttpsAdmin,
  enforceHttpsAdmin,
  ensureInitialAdminAccount,
  authenticateRequest,
  requireAdminPage,
  requireAdminApi,
  authenticateSocketHandshake,
  attachAdminSocketLifecycle,
  sweepExpiredAdminSockets,
  requireSocketAdmin,
  registerAdminAuthRoutes
};
