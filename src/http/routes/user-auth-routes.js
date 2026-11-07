/**
 * @fileoverview Parishioner User Account Authentication & Sync REST Routes (`/api/user/*`).
 *
 * Supports:
 * - `GET /api/user/me` — Fetch current logged-in parishioner account & synced state
 * - `POST /api/user/register` — Register a new account (from entry or post-entry prompt)
 * - `POST /api/user/login` — Log into an existing parishioner account
 * - `POST /api/user/logout` — Log out and clear session cookie
 * - `POST /api/user/sync` — Sync profile, quests, rosary stats, and preferences to account
 */
'use strict';

const crypto = require('crypto');
const {
  deriveAccountPlayerId,
  serializePublicUserAccount,
  getUserByUsername,
  getUserById,
  createWebUser,
  updateUserProfileAndState,
  incrementUserActivityCounters,
  migrateGuestDataToAccount,
  createUserSession,
  deleteUserSessionByHash
} = require('../../infra/db');
const {
  hashSessionToken,
  hashPassword,
  verifyPassword,
  runDummyPasswordVerify
} = require('../../services/auth/crypto-tokens');
const { SALT_BYTES } = require('../../config/auth-config');
const {
  BROWSER_UID_COOKIE_NAME,
  USER_SESSION_COOKIE_NAME,
  USER_SESSION_COOKIE_MAX_AGE_SEC,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  parseCookieHeader,
  verifySignedBrowserUid,
  derivePublicPlayerIdFromBrowserUid,
  buildUserSessionCookieHeader,
  resolveUserSessionFromCookieHeader,
  hashRequestIp
} = require('../security-headers');
const {
  state,
  getRoomContext,
  serializePublicPlayer,
  broadcastOnlineStats
} = require('../../realtime/room-state');

const USERNAME_REGEX = /^[a-zA-Z0-9_.@-]{3,64}$/;
const MIN_PASSWORD_LEN = 6;
const MAX_PASSWORD_LEN = 128;
const USER_SESSION_TOKEN_BYTES = 32;
const MS_PER_SECOND = 1000;
const AUTH_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_AUTH_ATTEMPTS_PER_WINDOW = 15;

/** In-memory rate-limit tracker for user login/register attempts by IP hash */
const userAuthAttemptsByIp = new Map();

/**
 * Checks whether the client IP hash is currently rate-limited for auth attempts.
 */
function checkUserAuthRateLimit(ipHash) {
  const now = Date.now();
  const entry = userAuthAttemptsByIp.get(ipHash);
  if (!entry || now - entry.firstAt > AUTH_RATE_WINDOW_MS) {
    return { blocked: false };
  }
  if (entry.count >= MAX_AUTH_ATTEMPTS_PER_WINDOW) {
    const retryAfterSec = Math.max(1, Math.ceil((AUTH_RATE_WINDOW_MS - (now - entry.firstAt)) / MS_PER_SECOND));
    return { blocked: true, retryAfterSec };
  }
  return { blocked: false };
}

/**
 * Records a failed user login or registration attempt for rate-limiting.
 */
function recordUserAuthAttempt(ipHash) {
  const now = Date.now();
  const entry = userAuthAttemptsByIp.get(ipHash);
  if (!entry || now - entry.firstAt > AUTH_RATE_WINDOW_MS) {
    userAuthAttemptsByIp.set(ipHash, { count: 1, firstAt: now });
    return;
  }
  entry.count += 1;
}

/**
 * Validates username and password strings for registration or login.
 */
function validateCredentialsInput(username, password) {
  const cleanUsername = String(username || '').trim();
  const rawPassword = String(password || '');
  if (!USERNAME_REGEX.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Tên đăng nhập cần từ 3–64 ký tự (chữ cái không dấu, số, @, dấu chấm, gạch dưới hoặc gạch ngang).'
    };
  }
  if (rawPassword.length < MIN_PASSWORD_LEN || rawPassword.length > MAX_PASSWORD_LEN) {
    return {
      ok: false,
      error: 'Mật khẩu cần có độ dài từ 6 đến 128 ký tự.'
    };
  }
  return { ok: true, cleanUsername, rawPassword };
}

/**
 * Resolves the caller's browser UID and guest player ID from cookies/body.
 */
function resolveCallerGuestIdentity(req) {
  const cookies = parseCookieHeader(req.headers.cookie);
  const browserUid = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
  const cookieGuestPid = browserUid ? derivePublicPlayerIdFromBrowserUid(browserUid) : '';
  const bodyGuestPid =
    req.body && typeof req.body.guestPlayerId === 'string'
      ? req.body.guestPlayerId.trim().slice(0, 64)
      : '';
  return {
    browserUid,
    guestPid: cookieGuestPid || bodyGuestPid
  };
}

/**
 * Updates any active in-room player and sockets belonging to the user when they register or log in.
 */
function transitionLiveRoomPlayerToAccount({ browserUid, guestPid, userAccount }) {
  const accountPid = userAccount.playerId;
  if (!accountPid) return;
  const { io } = getRoomContext();
  const guestPlayer = guestPid && guestPid !== accountPid ? state.players.get(guestPid) : null;
  const existingAccPlayer = state.players.get(accountPid);
  const activePlayer = existingAccPlayer || guestPlayer;

  if (guestPlayer && guestPid !== accountPid) {
    state.players.delete(guestPid);
    const oldTimer = state.disconnectTimers && state.disconnectTimers.get(guestPid);
    if (oldTimer) {
      clearTimeout(oldTimer);
      state.disconnectTimers.delete(guestPid);
    }
    if (io) io.emit('player:left', { playerId: guestPid });
  }

  if (activePlayer) {
    activePlayer.playerId = accountPid;
    activePlayer.nickname = userAccount.profile.nickname || activePlayer.nickname;
    activePlayer.gender = userAccount.profile.gender || activePlayer.gender;
    activePlayer.outfitId = userAccount.profile.outfitId ?? activePlayer.outfitId;
    activePlayer.bodyType = userAccount.profile.bodyType || activePlayer.bodyType;
    activePlayer.hairId = userAccount.profile.hairId ?? activePlayer.hairId;
    activePlayer.accessoryId = userAccount.profile.accessoryId ?? activePlayer.accessoryId;
    activePlayer.candlesLitCount = Math.max(
      Number(activePlayer.candlesLitCount) || 0,
      Number(userAccount.stats.candlesLitCount) || 0
    );
    activePlayer.messagesCount = Math.max(
      Number(activePlayer.messagesCount) || 0,
      Number(userAccount.stats.messagesCount) || 0
    );
    activePlayer.rosaryBeadsCount = Math.max(
      Number(activePlayer.rosaryBeadsCount) || 0,
      Number(userAccount.stats.rosaryBeadsCount) || 0
    );
    state.players.set(accountPid, activePlayer);
  }

  if (io && io.sockets && io.sockets.sockets) {
    for (const sock of io.sockets.sockets.values()) {
      const matchesGuest =
        (guestPid && (sock.data.boundPlayerId === guestPid || sock.data.canonicalPlayerId === guestPid)) ||
        (browserUid && sock.data.browserUid === browserUid);
      if (matchesGuest) {
        sock.data.userAccount = {
          userId: userAccount.id,
          username: userAccount.username,
          playerId: accountPid
        };
        sock.data.canonicalPlayerId = accountPid;
        if (sock.data.boundPlayerId) {
          sock.data.boundPlayerId = accountPid;
          sock.data.playerId = accountPid;
        }
      }
    }
    if (activePlayer) {
      io.emit('player:joined', serializePublicPlayer(activePlayer));
      broadcastOnlineStats();
    }
  }
}

/**
 * Issues a new parishioner session token, stores it in `user_sessions`, and attaches the `Set-Cookie` header.
 */
async function issueUserSessionAndCookie(req, res, userRow) {
  const rawToken = crypto.randomBytes(USER_SESSION_TOKEN_BYTES).toString('hex');
  const sessionHash = hashSessionToken(rawToken);
  const expiresAt = Date.now() + USER_SESSION_COOKIE_MAX_AGE_SEC * MS_PER_SECOND;
  await createUserSession({
    sessionHash,
    userId: userRow.id,
    username: userRow.username,
    ip: String((req.socket && req.socket.remoteAddress) || req.ip || ''),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 250),
    expiresAt
  });
  res.append('Set-Cookie', buildUserSessionCookieHeader(rawToken, USER_SESSION_COOKIE_MAX_AGE_SEC, req));
}

/**
 * Handles `GET /api/user/me` to return the active parishioner account or `{ authenticated: false }`.
 */
async function handleGetUserMe(req, res) {
  try {
    const session = await resolveUserSessionFromCookieHeader(req.headers.cookie);
    if (!session) {
      return res.json({ ok: true, authenticated: false, user: null });
    }
    const userRow = await getUserById(session.userId);
    if (!userRow) {
      return res.json({ ok: true, authenticated: false, user: null });
    }
    return res.json({
      ok: true,
      authenticated: true,
      user: serializePublicUserAccount(userRow)
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Builds the creation payload for `createWebUser` from the request body and any live guest player.
 */
function buildRegisterUserCreationPayload(body, cleanUsername, salt, hash, liveGuest) {
  const prof = body.profile && typeof body.profile === 'object' ? body.profile : body;
  return {
    username: cleanUsername,
    passwordSalt: salt,
    passwordHash: hash,
    nickname: prof.nickname || (liveGuest && liveGuest.nickname) || cleanUsername,
    gender: prof.gender || (liveGuest && liveGuest.gender) || 'male',
    outfitId: prof.outfitId ?? (liveGuest && liveGuest.outfitId) ?? 0,
    bodyType: prof.bodyType || (liveGuest && liveGuest.bodyType) || 'balanced',
    hairId: prof.hairId ?? (liveGuest && liveGuest.hairId) ?? 0,
    accessoryId: prof.accessoryId ?? (liveGuest && liveGuest.accessoryId) ?? 0,
    completedQuests: Array.isArray(body.completedQuests) ? body.completedQuests : [],
    rosaryStats: body.rosaryStats && typeof body.rosaryStats === 'object' ? body.rosaryStats : {},
    prefs: body.prefs && typeof body.prefs === 'object' ? body.prefs : {},
    candlesLitCount: liveGuest ? Number(liveGuest.candlesLitCount) || 0 : 0,
    messagesCount: liveGuest ? Number(liveGuest.messagesCount) || 0 : 0,
    rosaryBeadsCount: liveGuest ? Number(liveGuest.rosaryBeadsCount) || 0 : 0
  };
}

/**
 * Handles `POST /api/user/register` to create a parishioner account and migrate guest progress.
 */
async function handlePostUserRegister(req, res) {
  const ipHash = hashRequestIp(req);
  const rate = checkUserAuthRateLimit(ipHash);
  if (rate.blocked) {
    return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      ok: false,
      error: `Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`
    });
  }

  try {
    const body = req.body || {};
    const check = validateCredentialsInput(body.username, body.password);
    if (!check.ok) {
      recordUserAuthAttempt(ipHash);
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: check.error });
    }

    const existing = await getUserByUsername(check.cleanUsername);
    if (existing) {
      recordUserAuthAttempt(ipHash);
      return res.status(HTTP_STATUS.CONFLICT).json({
        ok: false,
        error: 'Tên đăng nhập này đã có người sử dụng. Vui lòng chọn tên khác hoặc chuyển sang Đăng nhập.'
      });
    }

    const { browserUid, guestPid } = resolveCallerGuestIdentity(req);
    const liveGuest = guestPid ? state.players.get(guestPid) : null;
    const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
    const hash = await hashPassword(check.rawPassword, salt);
    const createdRow = await createWebUser(
      buildRegisterUserCreationPayload(body, check.cleanUsername, salt, hash, liveGuest)
    );
    const userAccount = serializePublicUserAccount(createdRow);

    if (guestPid) {
      await migrateGuestDataToAccount(guestPid, userAccount.playerId);
    }
    transitionLiveRoomPlayerToAccount({ browserUid, guestPid, userAccount });
    await issueUserSessionAndCookie(req, res, createdRow);

    return res.json({
      ok: true,
      user: userAccount,
      playerId: userAccount.playerId
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      ok: false,
      error: err.message || 'Không thể đăng ký tài khoản lúc này.'
    });
  }
}

/**
 * Merges guest progress (`completedQuests` and live counters) into an existing account upon login.
 */
async function mergeGuestStateIntoAccountOnLogin(userRow, body, guestPid) {
  const currentUser = serializePublicUserAccount(userRow);
  const incomingQuests = Array.isArray(body.completedQuests) ? body.completedQuests : [];
  const mergedQuests = Array.from(new Set([...currentUser.completedQuests, ...incomingQuests]));
  const liveGuest = guestPid ? state.players.get(guestPid) : null;

  if (liveGuest) {
    await incrementUserActivityCounters(userRow.id, {
      candles: Number(liveGuest.candlesLitCount) || 0,
      messages: Number(liveGuest.messagesCount) || 0,
      rosaryBeads: Number(liveGuest.rosaryBeadsCount) || 0
    });
  }
  if (mergedQuests.length !== currentUser.completedQuests.length) {
    return updateUserProfileAndState(userRow.id, { completedQuests: mergedQuests });
  }
  return getUserById(userRow.id);
}

/**
 * Handles `POST /api/user/login` to authenticate a parishioner account and restore all account data.
 */
async function handlePostUserLogin(req, res) {
  const ipHash = hashRequestIp(req);
  const rate = checkUserAuthRateLimit(ipHash);
  if (rate.blocked) {
    return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      ok: false,
      error: `Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`
    });
  }

  try {
    const body = req.body || {};
    const cleanUsername = String(body.username || '').trim();
    const rawPassword = String(body.password || '');
    if (!cleanUsername || !rawPassword) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({
        ok: false,
        error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.'
      });
    }

    const userRow = await getUserByUsername(cleanUsername);
    if (!userRow) {
      await runDummyPasswordVerify(rawPassword);
      recordUserAuthAttempt(ipHash);
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        ok: false,
        error: 'Tên đăng nhập hoặc mật khẩu không đúng.'
      });
    }

    const valid = await verifyPassword(rawPassword, userRow.password_salt, userRow.password_hash);
    if (!valid) {
      recordUserAuthAttempt(ipHash);
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        ok: false,
        error: 'Tên đăng nhập hoặc mật khẩu không đúng.'
      });
    }

    userAuthAttemptsByIp.delete(ipHash);
    const { browserUid, guestPid } = resolveCallerGuestIdentity(req);
    const updatedRow = await mergeGuestStateIntoAccountOnLogin(userRow, body, guestPid);
    const userAccount = serializePublicUserAccount(updatedRow || userRow);

    if (guestPid) {
      await migrateGuestDataToAccount(guestPid, userAccount.playerId);
    }
    transitionLiveRoomPlayerToAccount({ browserUid, guestPid, userAccount });
    await issueUserSessionAndCookie(req, res, updatedRow || userRow);

    return res.json({
      ok: true,
      user: userAccount,
      playerId: userAccount.playerId
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      ok: false,
      error: err.message || 'Không thể đăng nhập lúc này.'
    });
  }
}

/**
 * Handles `POST /api/user/logout` to terminate the parishioner session.
 */
async function handlePostUserLogout(req, res) {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    const rawToken = cookies[USER_SESSION_COOKIE_NAME];
    if (rawToken) {
      const sessionHash = hashSessionToken(rawToken);
      await deleteUserSessionByHash(sessionHash);
    }
    res.append('Set-Cookie', buildUserSessionCookieHeader('', 0, req));
    return res.json({ ok: true });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/user/sync` to persist profile, quests, rosary stats, and preferences.
 */
async function handlePostUserSync(req, res) {
  try {
    const session = await resolveUserSessionFromCookieHeader(req.headers.cookie);
    if (!session) {
      return res.status(HTTP_STATUS.FORBIDDEN).json({ ok: false, error: 'Chưa đăng nhập tài khoản.' });
    }
    const updatedRow = await updateUserProfileAndState(session.userId, req.body || {});
    if (!updatedRow) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Không tìm thấy tài khoản.' });
    }
    return res.json({
      ok: true,
      user: serializePublicUserAccount(updatedRow)
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Registers Parishioner User Auth REST routes on the Express app.
 *
 * @param {import('express').Application} app - Express application
 */
function registerUserAuthRoutes(app) {
  app.get('/api/user/me', handleGetUserMe);
  app.post('/api/user/register', handlePostUserRegister);
  app.post('/api/user/login', handlePostUserLogin);
  app.post('/api/user/logout', handlePostUserLogout);
  app.post('/api/user/sync', handlePostUserSync);
}

module.exports = {
  registerUserAuthRoutes,
  deriveAccountPlayerId
};
