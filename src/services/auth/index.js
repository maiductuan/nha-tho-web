/**
 * Admin Authentication & Session Management service barrel.
 * Assembles the authentication subsystem and schedules periodic session/socket sweeps.
 *
 * @module src/services/auth
 */
'use strict';

const { pruneExpiredAdminSessions } = require('../../infra/db');
const {
  SESSION_COOKIE_NAME,
  SECRETS_DIR,
  INITIAL_CREDENTIALS_FILE,
  CLEANUP_INTERVAL_MS
} = require('../../config/auth-config');
const { pruneExpiredLoginAttempts } = require('./login-limiter');
const {
  parseCookies,
  isSecureRequest,
  shouldRequireHttpsAdmin,
  enforceHttpsAdmin,
  authenticateRequest,
  requireAdminPage,
  requireAdminApi
} = require('./session-middleware');
const {
  getRegisteredIo,
  attachAdminSocketLifecycle,
  sweepExpiredAdminSockets,
  authenticateSocketHandshake,
  requireSocketAdmin
} = require('./socket-auth');
const { ensureInitialAdminAccount } = require('./admin-bootstrap');
const { registerAdminAuthRoutes } = require('./auth-routes');

/**
 * Starts the periodic background maintenance timer that prunes expired
 * PostgreSQL/SQLite admin sessions, live sockets, and fallback rate-limit records.
 */
function startAuthMaintenanceLoop() {
  const timer = setInterval(() => {
    pruneExpiredAdminSessions().catch(() => {
      // Ignore transient prune error during background maintenance
    });
    sweepExpiredAdminSockets(getRegisteredIo());
    pruneExpiredLoginAttempts(Date.now());
  }, CLEANUP_INTERVAL_MS);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
}

startAuthMaintenanceLoop();

/**
 * Factory returning the complete Admin Authentication system interface.
 *
 * @returns {object} Admin Authentication API
 */
function createAuthSystem() {
  return {
    SESSION_COOKIE_NAME,
    SECRETS_DIR,
    INITIAL_CREDENTIALS_FILE,
    parseCookies,
    isSecureRequest,
    shouldRequireHttpsAdmin,
    enforceHttpsAdmin,
    ensureInitialAdminAccount,
    initAdminAuth: ensureInitialAdminAccount,
    authenticateRequest,
    requireAdminPage,
    requireAdminApi,
    authenticateSocketHandshake,
    attachAdminSocketLifecycle,
    sweepExpiredAdminSockets,
    requireSocketAdmin,
    registerAdminAuthRoutes
  };
}

module.exports = {
  createAuthSystem,
  SESSION_COOKIE_NAME,
  SECRETS_DIR,
  INITIAL_CREDENTIALS_FILE,
  parseCookies,
  isSecureRequest,
  shouldRequireHttpsAdmin,
  enforceHttpsAdmin,
  ensureInitialAdminAccount,
  initAdminAuth: ensureInitialAdminAccount,
  authenticateRequest,
  requireAdminPage,
  requireAdminApi,
  authenticateSocketHandshake,
  attachAdminSocketLifecycle,
  sweepExpiredAdminSockets,
  requireSocketAdmin,
  registerAdminAuthRoutes
};
