/**
 * Protected Admin dashboard views (`/admin*`), Admin authentication endpoints,
 * chat history moderation, Confessional log auditing, traffic timeline charts,
 * and security anomaly log endpoints.
 *
 * @module src/http/routes/admin-routes
 */
'use strict';

const path = require('path');
const express = require('express');
const {
  DB_PATH,
  pool,
  queryWebChatHistory,
  deleteWebChatMessage,
  clearWebChatHistory,
  exportWebChatsAsCsv,
  queryAdminConfessions,
  deleteWebConfession,
  clearWebConfessions,
  exportWebConfessionsAsCsv,
  queryTrafficTimeline,
  exportTrafficTimelineAsCsv,
  createIpBan,
  removeIpBan,
  getAllIpBans
} = require('../../infra/db');
const {
  authenticateRequest,
  requireAdminPage,
  requireAdminApi,
  enforceHttpsAdmin,
  registerAdminAuthRoutes
} = require('../../services/auth');
const {
  getRequestClientIp,
  triggerAnomaly,
  getSecurityMonitoringSnapshot,
  clearSecurityLogs,
  exportSecurityLogsAsCsv
} = require('../../infra/logger');
const {
  ADMIN_VIEWS_DIR,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  state,
  getRoomContext,
  pushRecentEvent,
  getRealPlayersCount,
  getMaxRealPlayers,
  invalidatePublicRoomSnapshot
} = require('../../realtime/room-state');

/** Default query limits for Admin moderation tables */
const DEFAULT_ADMIN_CHATS_LIMIT = 50;
const DEFAULT_ADMIN_CONFESSIONS_LIMIT = 80;
const DEFAULT_SECURITY_LOGS_LIMIT = 100;
const MAX_TRAFFIC_RANGE_LEN = 8;

/**
 * Redirects legacy `/admin.html` requests to the protected `/admin` route.
 */
function handleRedirectLegacyAdminHtml(req, res) {
  if (!enforceHttpsAdmin(req, res, { isApi: false })) return;
  res.redirect('/admin');
}

/**
 * Serves `/admin/admin.css` with no-cache headers.
 */
function handleGetAdminCss(_req, res) {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.css'));
}

/**
 * Serves `/admin/admin-login.js` with no-store headers.
 */
function handleGetAdminLoginJs(_req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin-login.js'));
}

/**
 * Serves `/admin/login` or redirects already-authenticated Admins to `/admin`.
 */
async function handleGetAdminLoginPage(req, res) {
  if (!enforceHttpsAdmin(req, res, { isApi: false })) return;
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const principal = await authenticateRequest(req);
    if (principal && principal.role === 'admin') {
      return res.redirect('/admin');
    }
  } catch (_err) {
    /* Render login page when unauthenticated */
  }
  return res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin-login.html'));
}

/**
 * Serves the protected `/admin` HTML dashboard.
 */
function handleGetAdminDashboardPage(_req, res) {
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.html'));
}

/**
 * Serves the protected `/admin/admin.js` bundle.
 */
function handleGetAdminDashboardJs(_req, res) {
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.js'));
}

/**
 * Handles `GET /api/chats` for Admin chat history search and pagination.
 */
async function handleAdminQueryChats(req, res) {
  try {
    const result = await queryWebChatHistory({
      q: req.query.q || '',
      limit: req.query.limit || DEFAULT_ADMIN_CHATS_LIMIT,
      offset: req.query.offset || 0,
      msgType: req.query.msgType || '',
      since: req.query.since || 0
    });
    return res.json({
      ok: true,
      dbEngine: 'postgresql',
      dbFile: DB_PATH,
      total: result.total,
      rows: result.rows
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `DELETE /api/chats/:id` to delete a single chat message and notify clients.
 */
async function handleAdminDeleteChat(req, res) {
  try {
    const deletedRow = await deleteWebChatMessage(req.params.id);
    if (deletedRow) {
      if (deletedRow.message) {
        state.recentEvents = state.recentEvents.filter(
          (ev) => !(ev.type === 'chat' && String(ev.text || '').includes(`"${deletedRow.message}"`))
        );
      }
      invalidatePublicRoomSnapshot();
      const { io } = getRoomContext();
      if (io) {
        io.emit('church:chatDeleted', {
          id: deletedRow.id || Number(req.params.id),
          playerId: deletedRow.playerId || '',
          message: deletedRow.message || ''
        });
      }
    }
    return res.json({ ok: true, deleted: Boolean(deletedRow) });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/chats/clear` to wipe all persisted chat messages.
 */
async function handleAdminClearChats(_req, res) {
  try {
    const count = await clearWebChatHistory();
    state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'chat');
    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) io.emit('church:chatCleared');
    pushRecentEvent('admin', `🗑️ Admin đã xóa ${count} tin nhắn lịch sử chat`);
    return res.json({ ok: true, cleared: count });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/chats/export.csv` to export chat history as UTF-8 CSV.
 */
async function handleAdminExportChatsCsv(_req, res) {
  try {
    const csv = await exportWebChatsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="lich_su_chat_nha_tho_web.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Handles `GET /api/confessions` to query Confessional logs and live booth state.
 */
async function handleAdminQueryConfessions(req, res) {
  try {
    const result = await queryAdminConfessions({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || DEFAULT_ADMIN_CONFESSIONS_LIMIT,
      offset: req.query.offset || 0
    });
    const { confessionalManager } = getRoomContext();
    return res.json({
      ok: true,
      live: confessionalManager ? confessionalManager.getAdminLiveState() : {},
      ...result
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `DELETE /api/confessions/:id` to delete a single Confession log record.
 */
async function handleAdminDeleteConfession(req, res) {
  try {
    const id = Number(req.params.id);
    const deletedRow = await deleteWebConfession(id);
    if (deletedRow) {
      const { io, confessionalManager } = getRoomContext();
      if (confessionalManager) {
        confessionalManager.purgeSessionMemory({ sessionKey: deletedRow.sessionKey });
      }
      state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'confession');
      if (io) io.to('admins').emit('admin:confessionDeleted', { id: deletedRow.id || id });
      pushRecentEvent('admin', `🗑️ Admin đã xóa nhật ký Xưng Tội #${id}`);
    }
    return res.json({ ok: true, deleted: Boolean(deletedRow) });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/confessions/clear` to purge all Confession records.
 */
async function handleAdminClearConfessions(_req, res) {
  try {
    const cleared = await clearWebConfessions();
    const { io, confessionalManager } = getRoomContext();
    if (confessionalManager) confessionalManager.purgeSessionMemory({ all: true });
    state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'confession');
    if (io) io.to('admins').emit('admin:confessionsCleared', { cleared });
    pushRecentEvent('admin', `🗑️ Admin đã xóa toàn bộ (${cleared}) nhật ký Tòa Giải Tội`);
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/confessions/export.csv` to export Confessional records as CSV.
 */
async function handleAdminExportConfessionsCsv(_req, res) {
  try {
    const csv = await exportWebConfessionsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nhat_ky_xung_toi_admin_only.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Handles `GET /api/admin/traffic` to return concurrent user timeline metrics.
 */
async function handleAdminGetTraffic(req, res) {
  try {
    const range = String(req.query.range || '24h').trim();
    const curReal = getRealPlayersCount();
    const curQueue = state.waitingQueue.length;
    const curTotal = state.players.size;
    const timeline = await queryTrafficTimeline({
      range,
      liveNow: { realOnline: curReal, waitingQueue: curQueue, totalEntities: curTotal }
    });
    return res.json({
      ok: true,
      currentRealOnline: curReal,
      currentQueue: curQueue,
      currentTotalEntities: curTotal,
      maxRealPlayers: getMaxRealPlayers(),
      ...timeline
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/admin/traffic/export.csv` to export traffic timeline metrics as CSV.
 */
async function handleAdminExportTrafficCsv(req, res) {
  try {
    const range =
      String(req.query.range || '24h').replace(/[^a-z0-9]/gi, '').slice(0, MAX_TRAFFIC_RANGE_LEN) ||
      '24h';
    const csv = await exportTrafficTimelineAsCsv({
      range,
      liveNow: {
        realOnline: getRealPlayersCount(),
        waitingQueue: state.waitingQueue.length,
        totalEntities: state.players.size
      }
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="luong_nguoi_online_${range}_nha_tho_web.csv"`);
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Handles `GET /api/admin/security-logs` to return security monitoring events and anomalies.
 */
function handleAdminGetSecurityLogs(req, res) {
  try {
    const snap = getSecurityMonitoringSnapshot({
      mode: req.query.mode || 'all',
      level: req.query.level || 'all',
      q: req.query.q || '',
      limit: req.query.limit || DEFAULT_SECURITY_LOGS_LIMIT
    });
    return res.json({ ok: true, ...snap });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/admin/security-logs/clear` to clear security or anomaly logs.
 */
function handleAdminClearSecurityLogs(req, res) {
  try {
    const mode = req.query.mode === 'anomalies' ? 'anomalies' : 'all';
    const cleared = clearSecurityLogs({ mode });
    pushRecentEvent(
      'admin',
      mode === 'anomalies'
        ? `🧹 Admin đã làm trống danh sách Cảnh báo Bất thường (${cleared} bản ghi)`
        : `🧹 Admin đã làm trống toàn bộ Nhật ký Bảo mật & Hệ thống (${cleared} bản ghi)`
    );
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/admin/security-logs/export.csv` to export security logs as CSV.
 */
function handleAdminExportSecurityLogsCsv(req, res) {
  try {
    const mode = req.query.mode === 'anomalies' ? 'anomalies' : 'all';
    const csv = exportSecurityLogsAsCsv({ mode });
    const suffix = mode === 'anomalies' ? 'bat_thuong' : 'he_thong';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="nhat_ky_${suffix}_nha_tho_web.csv"`);
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Handles `POST /api/admin/security-logs/test-alert` to trigger a manual test anomaly alert.
 */
function handleAdminTestSecurityAlert(req, res) {
  try {
    const actor = (req.admin && req.admin.username) || 'admin';
    const anomaly = triggerAnomaly({
      severity: 'WARN',
      ruleId: 'ADMIN_TEST_ALERT',
      title: 'Kiểm tra hệ thống Giám sát & Cảnh báo Bất thường',
      message: `Quản trị viên "${actor}" đã kích hoạt kiểm tra cảnh báo thủ công.`,
      ip: getRequestClientIp(req),
      actor,
      count: 1,
      forceExternalAlert: true
    });
    return res.json({ ok: true, anomaly });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/** Returns all currently banned IP hashes */
async function handleAdminGetIpBans(_req, res) {
  try {
    const bans = await getAllIpBans();
    return res.json({ ok: true, bans });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/** Bans an IP hash submitted by an administrator */
async function handleAdminCreateIpBan(req, res) {
  try {
    const { ipHash, reason } = req.body || {};
    if (!ipHash) return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: 'Thiếu IP hash' });
    const bannedBy = (req.admin && req.admin.username) || 'admin';
    const ban = await createIpBan(ipHash, reason || '', bannedBy);
    pushRecentEvent('admin', `🚫 Admin đã chặn IP: ${String(ipHash).slice(0, 8)}...`);
    return res.json({ ok: true, ban });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/** Removes an IP ban by hash */
async function handleAdminDeleteIpBan(req, res) {
  try {
    const { ipHash } = req.params;
    if (!ipHash) return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: 'Thiếu IP hash' });
    const removed = await removeIpBan(ipHash);
    if (removed) pushRecentEvent('admin', `✅ Admin đã bỏ chặn IP: ${String(ipHash).slice(0, 8)}...`);
    return res.json({ ok: true, removed: Boolean(removed) });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Returns aggregate dashboard statistics for the admin overview panel.
 */
async function handleAdminGetDashboardStats(_req, res) {
  try {
    const db = pool();
    const onlineCount = getRealPlayersCount();
    const maxPlayers = getMaxRealPlayers();
    const wordDraws = Number(state.wordDrawsCount) || 0;

    const userRow = await db.query(
      'SELECT COUNT(*) AS cnt FROM web_users'
    );
    const totalAccounts = Number(
      userRow.rows?.[0]?.cnt ?? userRow[0]?.cnt ?? 0
    );

    const banRow = await db.query(
      'SELECT COUNT(*) AS cnt FROM ip_bans'
    );
    const totalBans = Number(
      banRow.rows?.[0]?.cnt ?? banRow[0]?.cnt ?? 0
    );

    const chatRow = await db.query(
      'SELECT COUNT(*) AS cnt FROM web_chat_messages'
    );
    const totalChats = Number(
      chatRow.rows?.[0]?.cnt ?? chatRow[0]?.cnt ?? 0
    );

    return res.json({
      ok: true,
      onlineCount,
      maxPlayers,
      totalAccounts,
      totalBans,
      totalChats,
      wordDraws
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Registers protected `/admin*` HTML/CSS/JS view routes prior to static middleware.
 */
function registerAdminViewRoutes(app) {
  app.get('/admin.html', handleRedirectLegacyAdminHtml);
  app.get('/admin/admin.css', handleGetAdminCss);
  app.get('/admin/admin-login.js', handleGetAdminLoginJs);
  app.get('/admin/login', handleGetAdminLoginPage);
  app.get('/admin', requireAdminPage, handleGetAdminDashboardPage);
  app.get('/admin/admin.js', requireAdminPage, handleGetAdminDashboardJs);
  app.use('/admin/modules', requireAdminPage, express.static(path.join(ADMIN_VIEWS_DIR, 'modules')));
  app.use('/admin/config', requireAdminPage, express.static(path.join(ADMIN_VIEWS_DIR, 'config')));
}

/**
 * Registers Admin authentication, chat moderation, confession auditing, traffic,
 * and security log REST routes.
 */
function registerAdminApiRoutes(app) {
  const { io } = getRoomContext();
  registerAdminAuthRoutes(app, { io, onAuditLog: pushRecentEvent });
  app.get('/api/chats', requireAdminApi, handleAdminQueryChats);
  app.delete('/api/chats/:id', requireAdminApi, handleAdminDeleteChat);
  app.post('/api/chats/clear', requireAdminApi, handleAdminClearChats);
  app.get('/api/chats/export.csv', requireAdminApi, handleAdminExportChatsCsv);
  app.get('/api/confessions', requireAdminApi, handleAdminQueryConfessions);
  app.delete('/api/confessions/:id', requireAdminApi, handleAdminDeleteConfession);
  app.post('/api/confessions/clear', requireAdminApi, handleAdminClearConfessions);
  app.get('/api/confessions/export.csv', requireAdminApi, handleAdminExportConfessionsCsv);
  app.get('/api/admin/traffic', requireAdminApi, handleAdminGetTraffic);
  app.get('/api/admin/traffic/export.csv', requireAdminApi, handleAdminExportTrafficCsv);
  app.get('/api/admin/security-logs', requireAdminApi, handleAdminGetSecurityLogs);
  app.post('/api/admin/security-logs/clear', requireAdminApi, handleAdminClearSecurityLogs);
  app.get('/api/admin/security-logs/export.csv', requireAdminApi, handleAdminExportSecurityLogsCsv);
  app.post('/api/admin/security-logs/test-alert', requireAdminApi, handleAdminTestSecurityAlert);
  app.get('/api/admin/ip-bans', requireAdminApi, handleAdminGetIpBans);
  app.post('/api/admin/ip-bans', requireAdminApi, handleAdminCreateIpBan);
  app.delete('/api/admin/ip-bans/:ipHash', requireAdminApi, handleAdminDeleteIpBan);
  app.get('/api/admin/dashboard-stats', requireAdminApi, handleAdminGetDashboardStats);
}

module.exports = {
  registerAdminViewRoutes,
  registerAdminApiRoutes
};
