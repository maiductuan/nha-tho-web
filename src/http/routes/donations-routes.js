/**
 * Honor Board (Bảng Công Ích) REST routes and real-time donation update broadcaster,
 * including custom VietQR image upload/serving and Admin approval workflows.
 *
 * @module src/http/routes/donations-routes
 */
'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const {
  DATA_DIR,
  createWebDonation,
  getWebDonationById,
  getPublicDonationsSnapshot,
  countPendingDonations,
  queryAdminDonations,
  updateWebDonationStatus,
  deleteWebDonation,
  clearWebDonations,
  exportWebDonationsAsCsv,
  savePersistedSettings,
  saveWebChatMessage
} = require('../../infra/db');
const { requireAdminApi } = require('../../services/auth');
const { resolveSafeChildPath } = require('../../utils/path-security');
const {
  PUBLIC_ASSETS_DIR,
  ALLOWED_QR_IMAGE_EXTS,
  QR_IMAGE_EXT_LIST,
  CUSTOM_QR_FILENAME_RE,
  MIN_QR_IMAGE_BYTES,
  TOP_DONATIONS_SNAPSHOT_LIMIT,
  RECENT_DONATIONS_SNAPSHOT_LIMIT,
  DONATION_DEFAULT_MAX_MSG_LEN,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  sanitizeSettings,
  sanitizePublicDonationEntry,
  sanitizePublicDonationsSnapshot,
  validateAndCleanDonationInput,
  formatVndText
} = require('../validators');
const {
  state,
  getRoomContext,
  hasAdminSockets,
  pushRecentEvent,
  invalidatePublicRoomSnapshot,
  broadcastSettingsUpdated
} = require('../../realtime/room-state');

/** Default query pagination limit for Admin donations table */
const ADMIN_DONATIONS_DEFAULT_LIMIT = 100;

/**
 * Posts a system gratitude message in chat when a donation is newly approved.
 *
 * @param {object|null} newlyApproved - Newly approved donation record
 */
async function announceApprovedDonationInChat(newlyApproved) {
  if (!newlyApproved || newlyApproved.status !== 'approved' || state.settings.donationEnabled === false) {
    return;
  }
  const showAmt = state.settings.donationShowAmount !== false;
  const amtText = showAmt && newlyApproved.amount > 0 ? ` (${formatVndText(newlyApproved.amount)})` : '';
  const msgText = newlyApproved.message ? ` — "${newlyApproved.message}"` : '';
  const gratitudeLine = `💛 Tri ân Công Ích: ${newlyApproved.donorName}${amtText}${msgText}`;

  const savedChat = await saveWebChatMessage({
    playerId: 'system_church',
    nickname: '💛 Bảng Vàng Công Ích',
    gender: 'male',
    outfitId: 0,
    message: gratitudeLine,
    msgType: 'system'
  });
  const { io } = getRoomContext();
  if (savedChat && io) {
    io.emit('church:chatMessage', savedChat);
  }
  pushRecentEvent('donation', gratitudeLine);
}

/**
 * Broadcasts updated Honor Board donation snapshots to public viewers and Admins.
 *
 * @param {object} [options] - Broadcast options
 * @param {object|null} [options.newlyApproved=null] - Newly approved donation record
 */
async function emitDonationsUpdated({ newlyApproved = null } = {}) {
  invalidatePublicRoomSnapshot();
  const [publicSnap, pendingCount] = await Promise.all([
    getPublicDonationsSnapshot({
      topLimit: TOP_DONATIONS_SNAPSHOT_LIMIT,
      recentLimit: RECENT_DONATIONS_SNAPSHOT_LIMIT
    }),
    countPendingDonations()
  ]);

  const sanitizedPublicSnap = sanitizePublicDonationsSnapshot(publicSnap, state.settings);
  const sanitizedNewlyApproved =
    newlyApproved && state.settings.donationEnabled !== false
      ? sanitizePublicDonationEntry(newlyApproved, {
          showAmount: state.settings.donationShowAmount !== false
        })
      : null;

  const { io } = getRoomContext();
  if (io) {
    io.to('cathedral_viewers').emit('church:donationsUpdated', {
      ...sanitizedPublicSnap,
      newlyApproved: sanitizedNewlyApproved
    });
    if (hasAdminSockets()) {
      io.to('admins').emit('church:donationsUpdated', { ...publicSnap, newlyApproved });
    }
    io.to('admins').emit('admin:donationsUpdated', {
      pendingCount,
      approvedCount: publicSnap.totalApprovedCount,
      totalApprovedAmount: publicSnap.totalApprovedAmount
    });
  }
  await announceApprovedDonationInChat(newlyApproved);
}

/**
 * Removes any existing custom QR image files from both `PUBLIC_ASSETS_DIR` and `DATA_DIR`.
 */
async function removeExistingCustomQrFiles() {
  await Promise.all(
    QR_IMAGE_EXT_LIST.map((oldExt) => {
      const targetName = `custom_donation_qr${oldExt}`;
      const isolatedPath = resolveSafeChildPath(PUBLIC_ASSETS_DIR, targetName);
      const legacyPath = resolveSafeChildPath(DATA_DIR, targetName);
      return Promise.all([
        isolatedPath ? fs.promises.unlink(isolatedPath).catch((_e) => { /* ignore missing */ }) : Promise.resolve(),
        legacyPath ? fs.promises.unlink(legacyPath).catch((_e) => { /* ignore missing */ }) : Promise.resolve()
      ]);
    })
  );
}

/**
 * Handles `GET /api/donations/public` to return top and recent approved donations.
 */
async function handleGetPublicDonations(_req, res) {
  try {
    const snap = await getPublicDonationsSnapshot({
      topLimit: TOP_DONATIONS_SNAPSHOT_LIMIT,
      recentLimit: RECENT_DONATIONS_SNAPSHOT_LIMIT
    });
    return res.json({
      ok: true,
      ...sanitizePublicDonationsSnapshot(snap, state.settings)
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/donations/custom-qr` to serve the uploaded custom donation QR image.
 */
async function handleGetCustomQrImage(_req, res) {
  if (state.settings.donationEnabled === false) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Bảng Công Ích hiện đang tạm đóng' });
  }
  const qrFile = String(state.settings.donationCustomQrFile || '').trim();
  if (!qrFile || !CUSTOM_QR_FILENAME_RE.test(qrFile)) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Chưa có ảnh QR riêng' });
  }
  const safePath = resolveSafeChildPath(PUBLIC_ASSETS_DIR, qrFile);
  const ext = safePath ? path.extname(safePath).toLowerCase() : '';
  if (!safePath || !ALLOWED_QR_IMAGE_EXTS.has(ext)) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Đường dẫn ảnh QR không hợp lệ' });
  }
  try {
    await fs.promises.access(safePath, fs.constants.R_OK);
  } catch (_err) {
    /* Return 404 when custom QR file does not exist on disk */
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Không tìm thấy file ảnh QR' });
  }
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  return res.sendFile(safePath);
}

/**
 * Handles `GET /api/donations` for Admin search and status filtering.
 */
async function handleAdminQueryDonations(req, res) {
  try {
    const result = await queryAdminDonations({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || ADMIN_DONATIONS_DEFAULT_LIMIT,
      offset: req.query.offset || 0
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/donations/manual` for Admin manual honor board entry creation.
 */
async function handleAdminCreateManualDonation(req, res) {
  try {
    const check = validateAndCleanDonationInput(
      req.body || {},
      state.settings.donationMaxMsgLen || DONATION_DEFAULT_MAX_MSG_LEN
    );
    if (!check.ok) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: check.error });
    }
    const prefix = state.settings.donationTransferPrefix || 'CONGICH';
    const created = await createWebDonation({
      playerId: 'admin_manual',
      donorName: check.donorName,
      amount: check.amount,
      message: check.message,
      transferCode: check.transferCode || `${prefix} ADMIN`,
      status: 'approved'
    });
    await emitDonationsUpdated({ newlyApproved: created });
    return res.json({ ok: true, donation: created });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/donations/:id/approve` to approve a pending donation.
 */
async function handleAdminApproveDonation(req, res) {
  try {
    const existing = await getWebDonationById(req.params.id);
    if (!existing) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Không tìm thấy bản ghi công ích' });
    }
    const wasAlreadyApproved = existing.status === 'approved';
    const updated = await updateWebDonationStatus(req.params.id, 'approved');
    await emitDonationsUpdated({ newlyApproved: wasAlreadyApproved ? null : updated });
    return res.json({ ok: true, donation: updated });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `DELETE /api/donations/:id` to delete a single donation record.
 */
async function handleAdminDeleteDonation(req, res) {
  try {
    const recordId = Number(req.params.id);
    const deleted = await deleteWebDonation(req.params.id);
    if (deleted) {
      await emitDonationsUpdated({ newlyApproved: null });
      pushRecentEvent('admin', `🗑️ Admin đã xóa bản ghi Công Ích #${recordId}`);
    }
    return res.json({ ok: true, deleted });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/donations/clear` to clear pending or all donations.
 */
async function handleAdminClearDonations(req, res) {
  try {
    const mode = req.query.mode === 'pending' ? 'pending' : 'all';
    const cleared = await clearWebDonations(mode);
    await emitDonationsUpdated({ newlyApproved: null });
    pushRecentEvent(
      'admin',
      mode === 'pending'
        ? `🗑️ Admin đã xóa ${cleared} yêu cầu Công Ích chờ duyệt`
        : `🗑️ Admin đã xóa toàn bộ (${cleared}) danh sách Bảng Công Ích`
    );
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/donations/export.csv` to export all donations as UTF-8 CSV.
 */
async function handleAdminExportDonationsCsv(_req, res) {
  try {
    const csv = await exportWebDonationsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bang_cong_ich_nha_tho_web.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Handles `POST /api/donations/qr-upload` to store a custom VietQR image.
 */
async function handleAdminUploadCustomQr(req, res) {
  try {
    const rawName = String(req.query.filename || 'qr-cong-ich.png').trim();
    const ext = path.extname(rawName).toLowerCase() || '.png';
    if (!ALLOWED_QR_IMAGE_EXTS.has(ext)) {
      return res
        .status(HTTP_STATUS.BAD_REQUEST)
        .json({ ok: false, error: 'Chỉ hỗ trợ file ảnh QR (.png, .jpg, .jpeg, .webp)' });
    }
    if (!Buffer.isBuffer(req.body) || req.body.length < MIN_QR_IMAGE_BYTES) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: 'Dữ liệu file ảnh QR không hợp lệ' });
    }

    await fs.promises.mkdir(PUBLIC_ASSETS_DIR, { recursive: true });
    await removeExistingCustomQrFiles();

    const targetFile = `custom_donation_qr${ext}`;
    const safeTarget = resolveSafeChildPath(PUBLIC_ASSETS_DIR, targetFile);
    await fs.promises.writeFile(safeTarget, req.body);

    state.settings = sanitizeSettings(
      { donationCustomQrFile: targetFile, donationCustomQrUpdatedAt: Date.now() },
      state.settings
    );
    await savePersistedSettings(state.settings);
    invalidatePublicRoomSnapshot();
    broadcastSettingsUpdated();
    pushRecentEvent('admin', '📲 Admin đã tải lên ảnh Mã QR Công Ích riêng');
    return res.json({ ok: true, settings: state.settings });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `DELETE /api/donations/qr-upload` to remove custom QR and revert to automatic VietQR.
 */
async function handleAdminDeleteCustomQr(_req, res) {
  try {
    await removeExistingCustomQrFiles();
    state.settings = sanitizeSettings(
      { donationCustomQrFile: '', donationCustomQrUpdatedAt: 0 },
      state.settings
    );
    await savePersistedSettings(state.settings);
    invalidatePublicRoomSnapshot();
    broadcastSettingsUpdated();
    pushRecentEvent('admin', '🗑️ Admin đã gỡ ảnh QR riêng, chuyển về VietQR tự động');
    return res.json({ ok: true, settings: state.settings });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Registers public and Admin donation routes on the Express application.
 *
 * @param {import('express').Application} app - Express application
 */
function registerDonationsRoutes(app) {
  app.get('/api/donations/public', handleGetPublicDonations);
  app.get('/api/donations/custom-qr', handleGetCustomQrImage);
  app.get('/api/donations', requireAdminApi, handleAdminQueryDonations);
  app.post('/api/donations/manual', requireAdminApi, handleAdminCreateManualDonation);
  app.post('/api/donations/:id/approve', requireAdminApi, handleAdminApproveDonation);
  app.delete('/api/donations/:id', requireAdminApi, handleAdminDeleteDonation);
  app.post('/api/donations/clear', requireAdminApi, handleAdminClearDonations);
  app.get('/api/donations/export.csv', requireAdminApi, handleAdminExportDonationsCsv);
  app.post(
    '/api/donations/qr-upload',
    requireAdminApi,
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '6mb' }),
    handleAdminUploadCustomQr
  );
  app.delete('/api/donations/qr-upload', requireAdminApi, handleAdminDeleteCustomQr);
}

module.exports = {
  emitDonationsUpdated,
  registerDonationsRoutes
};
