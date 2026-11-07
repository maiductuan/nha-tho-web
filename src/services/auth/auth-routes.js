/**
 * Express route handlers for Admin authentication (`/api/admin/login`,
 * `/api/admin/me`, `/api/admin/logout`, `/api/admin/change-password`).
 *
 * @module src/services/auth/auth-routes
 */
'use strict';

const crypto = require('crypto');
const {
  getAdminByUsername,
  getAdminById,
  updateAdminCredentials,
  createAdminSession,
  deleteAdminSessionByHash,
  deleteOtherAdminSessions
} = require('../../infra/db');
const { logServerEvent, recordSecuritySignal } = require('../../infra/logger');
const {
  DEFAULT_SESSION_TTL_MS,
  DEFAULT_SESSION_TTL_SEC,
  REMEMBER_SESSION_TTL_MS,
  MAX_LOGIN_ATTEMPTS,
  MIN_NEW_PASSWORD_LEN,
  MAX_NEW_PASSWORD_LEN,
  SALT_BYTES,
  SESSION_TOKEN_BYTES,
  CSRF_TOKEN_BYTES,
  HTTP_BAD_REQUEST,
  HTTP_UNAUTHORIZED,
  HTTP_NOT_FOUND,
  HTTP_CONFLICT,
  HTTP_TOO_MANY_REQUESTS,
  HTTP_INTERNAL_ERROR,
  USERNAME_FORMAT_RE
} = require('../../config/auth-config');
const {
  hashPassword,
  verifyPassword,
  runDummyPasswordVerify,
  hashSessionToken
} = require('./crypto-tokens');
const {
  getClientIp,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginAttempts
} = require('./login-limiter');
const {
  enforceHttpsAdmin,
  buildSessionCookie,
  buildClearSessionCookie,
  requireAdminApi
} = require('./session-middleware');
const { setRegisteredIo, revokeSocketsByPredicate } = require('./socket-auth');
const { removeInitialCredentialsFileIfExists } = require('./admin-bootstrap');

/** Milliseconds per second divisor */
const MS_PER_SECOND = 1000;

/**
 * Sends a 401 JSON response after recording a failed login or password attempt.
 *
 * @param {object} res - Express response
 * @param {object} meta - Failure context
 * @returns {Promise<object>} Express response
 */
async function respondFailedPasswordAttempt(res, { ip, actor, reasonTag, prefixMsg, lockMsg }) {
  const attempt = await recordFailedLoginAttempt(ip);
  const remaining = Math.max(0, MAX_LOGIN_ATTEMPTS - attempt.count);
  const signalName = remaining === 0 ? 'admin_login_lockout' : 'admin_login_fail';
  recordSecuritySignal(signalName, {
    ip,
    actor,
    detail: `${reasonTag} (attempt ${attempt.count}/${MAX_LOGIN_ATTEMPTS})`
  });
  const errorText = remaining > 0 ? `${prefixMsg} (còn ${remaining} lần thử).` : lockMsg;
  return res.status(HTTP_UNAUTHORIZED).json({
    ok: false,
    code: 'INVALID_CREDENTIALS',
    error: errorText
  });
}

/**
 * Issues a new Admin session in the database and attaches the Set-Cookie header.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {object} user - Admin user record (`{ id, username, role }`)
 * @param {string} ip - Client IP address
 * @param {number} ttlMs - Session lifetime in milliseconds
 * @returns {Promise<{ csrfToken: string, expiresAt: number }>} Issued session tokens
 */
async function issueAdminSessionCookie(req, res, user, ip, ttlMs) {
  const rawSessionToken = crypto.randomBytes(SESSION_TOKEN_BYTES).toString('hex');
  const sessionHash = hashSessionToken(rawSessionToken);
  const csrfToken = crypto.randomBytes(CSRF_TOKEN_BYTES).toString('hex');
  const expiresAt = Date.now() + ttlMs;
  const userAgent = String((req.headers && req.headers['user-agent']) || '');

  await createAdminSession({
    sessionHash,
    userId: user.id,
    username: user.username,
    role: user.role,
    csrfToken,
    ip,
    userAgent,
    expiresAt
  });

  const maxAgeSec = Math.floor(ttlMs / MS_PER_SECOND);
  res.setHeader('Set-Cookie', buildSessionCookie(rawSessionToken, maxAgeSec, req));
  return { csrfToken, expiresAt };
}

/**
 * Checks rate limit for login or password change and responds with 429 if blocked.
 *
 * @param {object} res - Express response
 * @param {string} ip - Client IP address
 * @param {string} [prefixText='Nhập sai quá nhiều lần.'] - Rate limit prefix message
 * @param {boolean} [emitSignal=true] - Whether to record security signal
 * @returns {Promise<boolean>} True if blocked and response sent
 */
async function rejectIfLoginRateLimited(
  res,
  ip,
  prefixText = 'Nhập sai quá nhiều lần.',
  emitSignal = true
) {
  const rate = await checkLoginRateLimit(ip);
  if (!rate.blocked) return false;
  if (emitSignal) {
    recordSecuritySignal('admin_login_lockout', { ip, detail: `retryAfter=${rate.retryAfterSec}s` });
  }
  res.setHeader('Retry-After', String(rate.retryAfterSec));
  res.status(HTTP_TOO_MANY_REQUESTS).json({
    ok: false,
    code: 'RATE_LIMITED',
    retryAfterSec: rate.retryAfterSec,
    error: `${prefixText} Vui lòng thử lại sau ${rate.retryAfterSec} giây.`
  });
  return true;
}

/**
 * Verifies login username and password against database records.
 *
 * @param {object} res - Express response
 * @param {string} username - Submitted username
 * @param {string} password - Submitted password
 * @param {string} ip - Client IP address
 * @returns {Promise<object|null>} Validated user record or null if rejected
 */
async function verifyLoginUser(res, username, password, ip) {
  const lockMsg = 'Nhập sai quá số lần cho phép. Tạm khóa đăng nhập 5 phút.';
  const prefixMsg = 'Tên đăng nhập hoặc mật khẩu không đúng';
  const user = await getAdminByUsername(username);
  if (!user) {
    await runDummyPasswordVerify(password);
    await respondFailedPasswordAttempt(res, {
      ip,
      actor: username,
      reasonTag: 'unknown_username',
      prefixMsg,
      lockMsg
    });
    return null;
  }

  const validPass = await verifyPassword(password, user.password_salt, user.password_hash);
  if (!validPass || user.role !== 'admin') {
    await respondFailedPasswordAttempt(res, {
      ip,
      actor: username,
      reasonTag: 'wrong_password',
      prefixMsg,
      lockMsg
    });
    return null;
  }
  return user;
}

/**
 * Handles `POST /api/admin/login`.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {Function} logAudit - Audit log callback
 */
async function handleAdminLogin(req, res, logAudit) {
  if (!enforceHttpsAdmin(req, res, { isApi: true })) return;
  res.setHeader('Cache-Control', 'no-store');
  const ip = getClientIp(req);
  if (await rejectIfLoginRateLimited(res, ip)) return;

  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!username || !password) {
    return res.status(HTTP_BAD_REQUEST).json({
      ok: false,
      code: 'INVALID_INPUT',
      error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.'
    });
  }

  const user = await verifyLoginUser(res, username, password, ip);
  if (!user) return;

  await clearLoginAttempts(ip);
  const ttlMs = body.rememberMe ? REMEMBER_SESSION_TTL_MS : DEFAULT_SESSION_TTL_MS;
  const { csrfToken, expiresAt } = await issueAdminSessionCookie(req, res, user, ip, ttlMs);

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
    user: { id: user.id, username: user.username, role: user.role },
    csrfToken,
    expiresAt
  });
}

/**
 * Validates and resolves an optional new username during password change.
 *
 * @param {string} rawNewUsername - Candidate new username
 * @param {object} user - Current admin user record
 * @returns {Promise<{ errorStatus?: number, errorMsg?: string, targetUsername?: string }>}
 */
async function resolveTargetUsername(rawNewUsername, user) {
  if (!rawNewUsername || rawNewUsername === user.username) {
    return { targetUsername: user.username };
  }
  if (!USERNAME_FORMAT_RE.test(rawNewUsername)) {
    return {
      errorStatus: HTTP_BAD_REQUEST,
      errorMsg: 'Tên đăng nhập / Email mới phải từ 3–80 ký tự hợp lệ.'
    };
  }
  const conflict = await getAdminByUsername(rawNewUsername);
  if (conflict && conflict.id !== user.id) {
    return { errorStatus: HTTP_CONFLICT, errorMsg: 'Tên đăng nhập này đã tồn tại.' };
  }
  return { targetUsername: rawNewUsername };
}

/**
 * Validates new password and optional new username fields for `/api/admin/change-password`.
 *
 * @param {object} body - Request body
 * @param {object} user - Current admin user record
 * @returns {Promise<{ errorStatus?: number, errorMsg?: string, targetUsername?: string }>}
 */
async function validatePasswordChangeFields(body, user) {
  const safeBody = body || {};
  const currentPassword = String(safeBody.currentPassword || '');
  const newPassword = String(safeBody.newPassword || '');
  const rawNewUsername = String(safeBody.newUsername || '').trim();

  if (!currentPassword || !newPassword) {
    return { errorStatus: HTTP_BAD_REQUEST, errorMsg: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.' };
  }
  if (newPassword.length < MIN_NEW_PASSWORD_LEN) {
    return { errorStatus: HTTP_BAD_REQUEST, errorMsg: 'Mật khẩu mới phải có ít nhất 8 ký tự.' };
  }
  if (newPassword.length > MAX_NEW_PASSWORD_LEN) {
    return { errorStatus: HTTP_BAD_REQUEST, errorMsg: 'Mật khẩu mới tối đa 128 ký tự.' };
  }

  const userCheck = await resolveTargetUsername(rawNewUsername, user);
  if (userCheck.errorStatus) return userCheck;

  return { currentPassword, newPassword, targetUsername: userCheck.targetUsername };
}

/**
 * Rotates credentials, revokes prior sessions/sockets, and issues a new cookie.
 *
 * @param {object} ctx - Rotation context
 * @returns {Promise<object>} Express JSON response
 */
async function applyCredentialRotation({ req, res, io, logAudit, user, targetUsername, newPassword, ip }) {
  const newSalt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const newHash = await hashPassword(newPassword, newSalt);
  await updateAdminCredentials({
    id: user.id,
    username: targetUsername,
    passwordSalt: newSalt,
    passwordHash: newHash
  });

  await deleteOtherAdminSessions({ userId: user.id, exceptSessionHash: '' });
  revokeSocketsByPredicate(io, (p) => p.userId === user.id);

  const updatedUser = { id: user.id, username: targetUsername, role: user.role };
  const { csrfToken: rotatedCsrf, expiresAt } = await issueAdminSessionCookie(
    req,
    res,
    updatedUser,
    ip,
    DEFAULT_SESSION_TTL_MS
  );
  removeInitialCredentialsFileIfExists();
  res.setHeader(
    'Set-Cookie',
    res.getHeader('Set-Cookie') || buildSessionCookie('', DEFAULT_SESSION_TTL_SEC, req)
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

  return res.json({ ok: true, user: updatedUser, csrfToken: rotatedCsrf, expiresAt });
}

/**
 * Handles `POST /api/admin/change-password` credential updates.
 *
 * @param {object} req - Express HTTP request
 * @param {object} res - Express HTTP response
 * @param {object} io - Socket.IO server instance
 * @param {Function} logAudit - Audit logger callback
 */
async function handleAdminChangePassword(req, res, io, logAudit) {
  if (!req.admin || !req.admin.userId) {
    return res.status(HTTP_BAD_REQUEST).json({
      ok: false,
      error: 'Phiên API Key tĩnh không thể đổi mật khẩu trực tiếp.'
    });
  }
  const ip = getClientIp(req);
  if (await rejectIfLoginRateLimited(res, ip, 'Nhập sai mật khẩu quá nhiều lần.', false)) return;

  const user = await getAdminById(req.admin.userId);
  if (!user) {
    return res.status(HTTP_NOT_FOUND).json({ ok: false, error: 'Không tìm thấy tài khoản Admin.' });
  }
  const check = await validatePasswordChangeFields(req.body, user);
  if (check.errorStatus) {
    return res.status(check.errorStatus).json({ ok: false, error: check.errorMsg });
  }
  const isCurrentValid = await verifyPassword(
    check.currentPassword,
    user.password_salt,
    user.password_hash
  );
  if (!isCurrentValid) {
    return respondFailedPasswordAttempt(res, {
      ip,
      actor: user.username,
      reasonTag: 'change_password_wrong_current',
      prefixMsg: 'Mật khẩu hiện tại không chính xác',
      lockMsg: 'Nhập sai quá số lần cho phép. Tạm khóa thao tác 5 phút.'
    });
  }
  await clearLoginAttempts(ip);
  return applyCredentialRotation({
    req,
    res,
    io,
    logAudit,
    user,
    targetUsername: check.targetUsername,
    newPassword: check.newPassword,
    ip
  });
}

/**
 * Handles `GET /api/admin/me` session inspection.
 *
 * @param {object} req - Authenticated Express request
 * @param {object} res - Express response
 */
function handleAdminMe(req, res) {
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
}

/**
 * Handles `POST /api/admin/logout` session termination.
 *
 * @param {object} req - Authenticated Express request
 * @param {object} res - Express response
 * @param {object} io - Active Socket.IO server
 * @param {Function} logAudit - Audit event sink
 */
async function handleAdminLogout(req, res, io, logAudit) {
  if (req.admin && req.admin.sessionHash) {
    await deleteAdminSessionByHash(req.admin.sessionHash);
    revokeSocketsByPredicate(io, (p) => p.sessionHash === req.admin.sessionHash);
  }
  res.setHeader('Set-Cookie', buildClearSessionCookie(req));
  logAudit(`🚪 Quản trị viên "${req.admin.username}" đã đăng xuất`);
  return res.json({ ok: true });
}

/**
 * Registers Admin authentication HTTP endpoints on the Express application.
 *
 * @param {object} app - Express application
 * @param {{ io?: object, onAuditLog?: Function }} [options] - Route dependencies
 */
function registerAdminAuthRoutes(app, { io, onAuditLog } = {}) {
  if (io) setRegisteredIo(io);
  const logAudit = (text) => {
    if (typeof onAuditLog === 'function') onAuditLog('admin_auth', text);
  };

  app.post('/api/admin/login', async (req, res) => {
    try {
      return await handleAdminLogin(req, res, logAudit);
    } catch (err) {
      return res.status(HTTP_INTERNAL_ERROR).json({
        ok: false,
        error: 'Lỗi máy chủ khi đăng nhập: ' + (err.message || String(err))
      });
    }
  });

  app.get('/api/admin/me', requireAdminApi, handleAdminMe);

  app.post('/api/admin/logout', requireAdminApi, async (req, res) => {
    try {
      return await handleAdminLogout(req, res, io, logAudit);
    } catch (err) {
      return res.status(HTTP_INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
    }
  });

  app.post('/api/admin/change-password', requireAdminApi, async (req, res) => {
    try {
      return await handleAdminChangePassword(req, res, io, logAudit);
    } catch (err) {
      return res.status(HTTP_INTERNAL_ERROR).json({
        ok: false,
        error: 'Lỗi máy chủ khi đổi mật khẩu: ' + (err.message || String(err))
      });
    }
  });
}

module.exports = {
  registerAdminAuthRoutes
};
