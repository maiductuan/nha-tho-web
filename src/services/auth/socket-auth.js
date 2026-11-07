/**
 * Socket.IO handshake authentication, session expiry timers, and privilege
 * revocation for live Admin WebSocket connections.
 *
 * @module src/services/auth/socket-auth
 */
'use strict';

const { getAdminSessionByHash } = require('../../infra/db');
const { recordSecuritySignal, getSocketClientIp } = require('../../infra/logger');
const {
  SESSION_COOKIE_NAME,
  MAX_TIMEOUT_MS,
  SOCKET_EXPIRY_MIN_WAIT_MS,
  SOCKET_EXPIRY_BUFFER_MS
} = require('../../config/auth-config');
const {
  hashSessionToken,
  verifyApiKeyToken,
  extractExplicitToken
} = require('./crypto-tokens');
const { parseCookies, isSameOriginHeader } = require('./session-middleware');

/** Singleton reference to the active Socket.IO server instance */
let registeredIo = null;

/**
 * Registers the active Socket.IO server instance for session sweep and revocation.
 *
 * @param {object} io - Socket.IO server instance
 */
function setRegisteredIo(io) {
  if (io) registeredIo = io;
}

/**
 * Returns the currently registered Socket.IO server instance.
 *
 * @returns {object|null} Socket.IO instance or null
 */
function getRegisteredIo() {
  return registeredIo;
}

/**
 * Clears any pending session expiry timer attached to a socket.
 *
 * @param {object} sock - Socket.IO client socket
 */
function clearSocketExpiryTimer(sock) {
  if (sock && sock.data && sock.data._adminExpiryTimer) {
    clearTimeout(sock.data._adminExpiryTimer);
    sock.data._adminExpiryTimer = null;
  }
}

/**
 * Evicts a Socket.IO client from the `admins` room and clears its principal state.
 *
 * @param {object} sock - Socket.IO client socket
 * @param {string} [code='SESSION_EXPIRED'] - Unauthorized error code
 * @param {string} [errorMsg] - Human-readable Vietnamese reason
 */
function evictAdminSocket(
  sock,
  code = 'SESSION_EXPIRED',
  errorMsg = 'Phiên đăng nhập Admin đã hết hạn. Vui lòng đăng nhập lại.'
) {
  if (!sock) return;
  clearSocketExpiryTimer(sock);
  sock.leave('admins');
  if (sock.data) sock.data.adminPrincipal = null;
  sock.emit('admin:unauthorized', {
    code,
    error: errorMsg
  });
  const authObj = sock.handshake && sock.handshake.auth;
  if (authObj && authObj.adminClient) {
    sock.disconnect(true);
  }
}

/**
 * Schedules a recurring timer on an Admin socket to automatically evict it
 * as soon as its underlying session expires.
 *
 * @param {object} socket - Socket.IO client socket
 */
function scheduleSocketExpiryTimer(socket) {
  const cur = socket.data && socket.data.adminPrincipal;
  if (!cur || !Number.isFinite(cur.expiresAt)) return;
  const remaining = cur.expiresAt - Date.now();
  if (remaining <= 0) {
    evictAdminSocket(socket);
    return;
  }
  const waitMs = Math.min(
    MAX_TIMEOUT_MS,
    Math.max(SOCKET_EXPIRY_MIN_WAIT_MS, remaining + SOCKET_EXPIRY_BUFFER_MS)
  );
  const timer = setTimeout(() => scheduleSocketExpiryTimer(socket), waitMs);
  if (typeof timer.unref === 'function') timer.unref();
  socket.data._adminExpiryTimer = timer;
}

/**
 * Attaches automatic session expiration timers and disconnect cleanup hooks
 * to an authenticated Admin socket.
 *
 * @param {object} _io - Socket.IO server instance
 * @param {object} socket - Connected Socket.IO client
 */
function attachAdminSocketLifecycle(_io, socket) {
  if (!socket || !socket.data) return;
  clearSocketExpiryTimer(socket);
  const p = socket.data.adminPrincipal;
  if (!p || p.role !== 'admin') return;
  if (!Number.isFinite(p.expiresAt) || p.expiresAt <= 0) return;

  scheduleSocketExpiryTimer(socket);
  if (socket.data._adminDisconnectHooked) return;
  socket.data._adminDisconnectHooked = true;
  socket.on('disconnect', () => clearSocketExpiryTimer(socket));
}

/**
 * Sweeps all connected sockets and evicts any Admin principals whose sessions have expired.
 *
 * @param {object} [ioInstance=registeredIo] - Socket.IO server instance
 */
function sweepExpiredAdminSockets(ioInstance = registeredIo) {
  const socketsMap = ioInstance && ioInstance.sockets && ioInstance.sockets.sockets;
  if (!socketsMap) return;
  const now = Date.now();
  for (const sock of socketsMap.values()) {
    const p = sock.data && sock.data.adminPrincipal;
    if (p && Number.isFinite(p.expiresAt) && p.expiresAt > 0 && p.expiresAt <= now) {
      evictAdminSocket(sock);
    }
  }
}

/**
 * Authenticates an explicit handshake token via static API key or bearer session.
 *
 * @param {string} explicitToken - Trimmed explicit token
 * @returns {Promise<object|null>} Admin principal or null
 */
async function authenticateExplicitSocketToken(explicitToken) {
  const apiKeyPrincipal = verifyApiKeyToken(explicitToken);
  if (apiKeyPrincipal && apiKeyPrincipal.role === 'admin') return apiKeyPrincipal;

  const session = await getAdminSessionByHash(hashSessionToken(explicitToken));
  if (session && session.role === 'admin') {
    return { authMethod: 'bearer', ...session };
  }
  return null;
}

/**
 * Authenticates a Socket.IO connection handshake using explicit tokens or
 * same-origin HttpOnly session cookies.
 *
 * @param {object} socket - Socket.IO client socket
 * @returns {Promise<object|null>} Admin principal or null
 */
async function authenticateSocketHandshake(socket) {
  const handshake = (socket && socket.handshake) || {};
  const headers = handshake.headers || {};
  const auth = handshake.auth || {};

  const authToken = typeof auth.token === 'string' ? auth.token.trim() : '';
  const explicitToken = authToken || extractExplicitToken(headers).token;
  if (explicitToken) {
    return authenticateExplicitSocketToken(explicitToken);
  }

  if (!isSameOriginHeader(headers)) return null;
  const cookies = parseCookies(headers.cookie);
  const rawSid = cookies[SESSION_COOKIE_NAME];
  if (!rawSid) return null;

  const session = await getAdminSessionByHash(hashSessionToken(rawSid));
  if (!session || session.role !== 'admin') return null;

  return { authMethod: 'cookie', ...session };
}

/**
 * Resolves the live database session for a socket's attached Admin principal.
 *
 * @param {object} socket - Socket.IO client socket
 * @returns {Promise<object|null>} Validated principal or null
 */
async function resolveLiveSocketPrincipal(socket) {
  const principal = socket && socket.data && socket.data.adminPrincipal;
  if (!principal || principal.role !== 'admin') return null;
  if (principal.authMethod === 'api_key') return principal;
  if (!principal.sessionHash) return null;

  try {
    const liveSession = await getAdminSessionByHash(principal.sessionHash);
    if (liveSession && liveSession.role === 'admin') {
      const updated = { authMethod: principal.authMethod, ...liveSession };
      socket.data.adminPrincipal = updated;
      return updated;
    }
  } catch (_err) {
    // Treat database lookup failure as unauthorized
  }
  return null;
}

/**
 * Verifies that a Socket.IO event sender holds an active Admin session,
 * emitting `admin:unauthorized` and invoking `ack` on failure.
 *
 * @param {object} socket - Socket.IO client socket
 * @param {Function} [ack] - Optional Socket.IO acknowledgement callback
 * @returns {Promise<object|null>} Valid Admin principal or null
 */
async function requireSocketAdmin(socket, ack) {
  const validPrincipal = await resolveLiveSocketPrincipal(socket);
  if (validPrincipal) return validPrincipal;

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

/**
 * Evicts all connected Admin sockets matching the given predicate.
 *
 * @param {object} io - Socket.IO server instance
 * @param {(principal: object) => boolean} predicate - Filter function
 */
function revokeSocketsByPredicate(io, predicate) {
  const socketsMap = io && io.sockets && io.sockets.sockets;
  if (!socketsMap) return;
  for (const sock of socketsMap.values()) {
    const p = sock.data && sock.data.adminPrincipal;
    if (p && predicate(p)) {
      evictAdminSocket(sock, 'SESSION_REVOKED', 'Phiên đăng nhập Admin đã kết thúc.');
    }
  }
}

module.exports = {
  setRegisteredIo,
  getRegisteredIo,
  evictAdminSocket,
  attachAdminSocketLifecycle,
  sweepExpiredAdminSockets,
  authenticateSocketHandshake,
  requireSocketAdmin,
  revokeSocketsByPredicate
};
