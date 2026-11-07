/**
 * Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt") REST routes,
 * strict 1-upload-per-IP enforcement, magic-byte photo validation, and Admin moderation.
 *
 * @module src/http/routes/good-deeds-routes
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const {
  createGoodDeedPost,
  getGoodDeedById,
  getGoodDeedByIpHash,
  getGoodDeedByPlayerId,
  getPublicGoodDeedsSnapshot,
  countPendingGoodDeeds,
  queryAdminGoodDeeds,
  updateGoodDeedStatus,
  deleteGoodDeedPost,
  clearGoodDeeds,
  exportGoodDeedsAsCsv,
  saveWebChatMessage
} = require('../../infra/db');
const { requireAdminApi } = require('../../services/auth');
const { resolveSafeChildPath } = require('../../utils/path-security');
const {
  GOOD_DEEDS_DIR,
  GOOD_DEED_FILENAME_RE,
  GOOD_DEED_MAX_STORY_LEN,
  GOOD_DEED_PUBLIC_LIMIT,
  GOOD_DEED_ADMIN_DEFAULT_LIMIT,
  GOOD_DEED_MAX_IMAGE_BYTES,
  MIN_UPLOAD_FILE_BYTES,
  BROWSER_UID_COOKIE_NAME,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  parseCookieHeader,
  verifySignedBrowserUid,
  derivePublicPlayerIdFromBrowserUid,
  resolveUserSessionFromCookieHeader,
  hashRequestIp
} = require('../security-headers');
const {
  validateAndCleanGoodDeedInput,
  detectValidImageBufferFormat
} = require('../validators');
const {
  getRoomContext,
  hasAdminSockets,
  pushRecentEvent,
  invalidatePublicRoomSnapshot
} = require('../../realtime/room-state');

/** Constants for good-deed photo naming and chat announcement formatting */
const PHOTO_RANDOM_BYTES = 6;
const MAX_CALLER_PID_LEN = 48;
const GOOD_DEED_PREVIEW_MAX_LEN = 90;
const GOOD_DEED_PREVIEW_SLICE_LEN = 88;
const TIMESTAMP_RADIX = 36;

const goodDeedInFlightIps = new Set();

/**
 * Serializes a parishioner's own good-deed submission record for client status display.
 */
function serializeMyGoodDeedSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorName: row.authorName,
    story: row.story,
    imageUrl: row.imageUrl,
    status: row.status,
    createdAt: row.createdAt,
    approvedAt: row.approvedAt
  };
}

/**
 * Posts a system announcement in chat when a good-deed photo is newly approved.
 */
async function announceApprovedGoodDeedInChat(newlyApproved) {
  if (!newlyApproved || newlyApproved.status !== 'approved') return;
  const shortPreview =
    newlyApproved.story.length > GOOD_DEED_PREVIEW_MAX_LEN
      ? `${newlyApproved.story.slice(0, GOOD_DEED_PREVIEW_SLICE_LEN)}…`
      : newlyApproved.story;
  const wallLine = `🏠 Bức Tường Việc Tốt (Nhà Sinh Hoạt Giáo Xứ): ${newlyApproved.authorName} vừa được duyệt ảnh & câu chuyện — "${shortPreview}"`;
  const savedChat = await saveWebChatMessage({
    playerId: 'system_church',
    nickname: '🏠 Nhà Sinh Hoạt Giáo Xứ',
    gender: 'female',
    outfitId: 0,
    message: wallLine,
    msgType: 'system'
  });
  const { io } = getRoomContext();
  if (savedChat && io) {
    io.emit('church:chatMessage', savedChat);
  }
  pushRecentEvent('good_deed', wallLine);
}

/**
 * Broadcasts updated Good Deed Wall snapshots to public viewers and Admins.
 */
async function emitGoodDeedsUpdated({ newlyApproved = null } = {}) {
  invalidatePublicRoomSnapshot();
  const [publicSnap, pendingCount] = await Promise.all([
    getPublicGoodDeedsSnapshot({ limit: GOOD_DEED_PUBLIC_LIMIT }),
    countPendingGoodDeeds()
  ]);

  const { io } = getRoomContext();
  if (io) {
    io.emit('church:goodDeedsUpdated', { ...publicSnap, newlyApproved });
    if (hasAdminSockets()) {
      io.to('admins').emit('admin:goodDeedsUpdated', {
        pendingCount,
        approvedCount: publicSnap.totalApprovedCount
      });
    }
  }
  await announceApprovedGoodDeedInChat(newlyApproved);
}

/** Resolves existing Good Deed by logged-in account playerId or client IP hash. */
async function findExistingGoodDeedForRequest(req, ipHash) {
  const userSession = await resolveUserSessionFromCookieHeader(req.headers.cookie);
  if (userSession && userSession.playerId) {
    const byAcc = await getGoodDeedByPlayerId(userSession.playerId);
    if (byAcc) return { row: byAcc, userSession };
  }
  const byIp = await getGoodDeedByIpHash(ipHash);
  return { row: byIp, userSession };
}

/** Handles `GET /api/good-deeds/public` to return approved wall items and caller submission status. */
async function handleGetPublicGoodDeeds(req, res) {
  try {
    const ipHash = hashRequestIp(req);
    const [snap, found] = await Promise.all([
      getPublicGoodDeedsSnapshot({ limit: GOOD_DEED_PUBLIC_LIMIT }),
      findExistingGoodDeedForRequest(req, ipHash)
    ]);
    const myRow = found.row;
    return res.json({
      ok: true,
      items: snap.items || [],
      totalApprovedCount: snap.totalApprovedCount || 0,
      maxStoryLen: GOOD_DEED_MAX_STORY_LEN,
      maxStoryLength: GOOD_DEED_MAX_STORY_LEN,
      canUpload: !myRow,
      mySubmission: serializeMyGoodDeedSubmission(myRow)
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/good-deeds/image/:filename` to serve an uploaded good-deed photo safely.
 */
async function handleGetGoodDeedImage(req, res) {
  const fileParam = String(req.params.filename || '').trim();
  if (!fileParam || !GOOD_DEED_FILENAME_RE.test(fileParam)) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Tên tệp ảnh không hợp lệ' });
  }
  const safePath = resolveSafeChildPath(GOOD_DEEDS_DIR, fileParam);
  if (!safePath) {
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Đường dẫn tệp ảnh không hợp lệ' });
  }
  try {
    await fs.promises.access(safePath, fs.constants.R_OK);
  } catch (_err) {
    /* Return 404 when photo file is missing */
    return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Không tìm thấy ảnh việc tốt' });
  }
  const ext = path.extname(safePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(safePath);
}

/**
 * Safely decodes a URL-encoded custom HTTP header string when present.
 */
function decodeCustomHeader(req, headerKey) {
  const raw = req.headers[headerKey];
  return raw ? decodeURIComponent(String(raw)) : '';
}

/**
 * Extracts raw or base64-encoded image bytes from the upload request body.
 */
function extractUploadImageBuffer(req, isJsonBody) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (!isJsonBody || typeof req.body.imageDataUrl !== 'string') return null;
  const m = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    req.body.imageDataUrl.trim()
  );
  return m && m[1] ? Buffer.from(m[1], 'base64') : null;
}

/**
 * Extracts authorName, story, and decoded image Buffer from either a raw image upload
 * or a JSON base64 `imageDataUrl` request body.
 */
function parseGoodDeedUploadRequest(req) {
  const isJsonBody = Boolean(req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body));
  const bodyObj = isJsonBody ? req.body : {};
  const rawAuthor = bodyObj.authorName || req.query.authorName || decodeCustomHeader(req, 'x-good-deed-author');
  const rawStory = bodyObj.story || req.query.story || decodeCustomHeader(req, 'x-good-deed-story');
  const imgBuffer = extractUploadImageBuffer(req, isJsonBody);
  const fallbackPid = typeof bodyObj.playerId === 'string' ? bodyObj.playerId.slice(0, MAX_CALLER_PID_LEN) : '';
  return { rawAuthor, rawStory, imgBuffer, fallbackPid };
}

/**
 * Validates the uploaded image buffer size and binary magic-byte header.
 */
function validateGoodDeedImageBuffer(imgBuffer) {
  if (!Buffer.isBuffer(imgBuffer) || imgBuffer.length < MIN_UPLOAD_FILE_BYTES) {
    return {
      ok: false,
      error: 'Vui lòng chọn một bức ảnh hợp lệ (.jpg, .png hoặc .webp) để tải lên.'
    };
  }
  if (imgBuffer.length > GOOD_DEED_MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhỏ hơn.'
    };
  }
  const imgFormat = detectValidImageBufferFormat(imgBuffer);
  if (!imgFormat) {
    return {
      ok: false,
      error: 'Định dạng tệp không hợp lệ — chỉ chấp nhận ảnh thật (.jpg, .png, .webp).'
    };
  }
  return { ok: true, imgFormat };
}

/** Persists a validated good-deed photo to `GOOD_DEEDS_DIR` and creates the pending DB record. */
async function saveGoodDeedSubmission({ req, check, imgBuffer, imgFormat, fallbackPid, ipHash, accountPid }) {
  const cookies = parseCookieHeader(req.headers.cookie);
  const browserUid = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
  const callerPid = accountPid || (browserUid ? derivePublicPlayerIdFromBrowserUid(browserUid) : '') || fallbackPid;

  await fs.promises.mkdir(GOOD_DEEDS_DIR, { recursive: true });
  const generatedPhotoName = `deed_${Date.now().toString(TIMESTAMP_RADIX)}_${crypto.randomBytes(PHOTO_RANDOM_BYTES).toString('hex')}${imgFormat.ext}`;
  const targetPath = resolveSafeChildPath(GOOD_DEEDS_DIR, generatedPhotoName);
  await fs.promises.writeFile(targetPath, imgBuffer);

  const created = await createGoodDeedPost({
    playerId: callerPid,
    authorName: check.authorName,
    story: check.story,
    imageFile: generatedPhotoName,
    status: 'pending',
    ipHash,
    createdAt: Date.now()
  });

  const pendingCount = await countPendingGoodDeeds();
  const { io } = getRoomContext();
  if (hasAdminSockets() && io) {
    io.to('admins').emit('admin:goodDeedPending', { pendingCount, post: created });
  }
  pushRecentEvent('good_deed_pending', `🌱 [Chờ duyệt Việc Tốt] ${created.authorName}: "${created.story}"`);
  return created;
}

/**
 * Sends a 409 Conflict JSON response when the caller IP has already submitted a good deed.
 */
function sendIpLimitConflictResponse(res, existingByIp) {
  const statusLabel =
    existingByIp.status === 'approved'
      ? 'đã được Admin duyệt và đang trưng bày trên Tường Nhà Sinh Hoạt'
      : 'đang chờ Admin phê duyệt';
  const serializedExisting = serializeMyGoodDeedSubmission(existingByIp);
  return res.status(HTTP_STATUS.CONFLICT).json({
    ok: false,
    code: 'IP_LIMIT_REACHED',
    error: `Mỗi địa chỉ IP chỉ được gửi 1 lần. Bài chia sẻ của bạn (${existingByIp.authorName}) hiện ${statusLabel}.`,
    existing: serializedExisting,
    mySubmission: serializedExisting
  });
}

/**
 * Handles `POST /api/good-deeds/upload` with 1-per-IP enforcement and image validation.
 */
async function handleUploadGoodDeed(req, res) {
  const ipHash = hashRequestIp(req);
  if (goodDeedInFlightIps.has(ipHash)) {
    return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
      ok: false,
      code: 'IN_FLIGHT',
      error: 'Hệ thống đang xử lý bức ảnh của bạn, xin chờ giây lát.'
    });
  }

  goodDeedInFlightIps.add(ipHash);
  try {
    const found = await findExistingGoodDeedForRequest(req, ipHash);
    if (found.row) return sendIpLimitConflictResponse(res, found.row);

    const { rawAuthor, rawStory, imgBuffer, fallbackPid } = parseGoodDeedUploadRequest(req);
    const check = validateAndCleanGoodDeedInput({ authorName: rawAuthor, story: rawStory });
    if (!check.ok) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: check.error });
    }
    const imgCheck = validateGoodDeedImageBuffer(imgBuffer);
    if (!imgCheck.ok) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: imgCheck.error });
    }

    const created = await saveGoodDeedSubmission({
      req, check, imgBuffer, imgFormat: imgCheck.imgFormat, fallbackPid, ipHash,
      accountPid: found.userSession ? found.userSession.playerId : ''
    });
    const serializedCreated = serializeMyGoodDeedSubmission(created);
    const successMsg =
      '🌱 Cảm ơn bạn đã lan tỏa việc tốt! Ảnh và câu chuyện của bạn đã được gửi tới Admin chờ duyệt để treo lên Bức Tường Nhà Sinh Hoạt Giáo Xứ.';
    return res.json({
      ok: true, submission: serializedCreated, mySubmission: serializedCreated,
      message: successMsg, notice: successMsg
    });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      ok: false, error: err.message || 'Không thể tải ảnh lên lúc này, vui lòng thử lại.'
    });
  } finally {
    goodDeedInFlightIps.delete(ipHash);
  }
}

/**
 * Handles `GET /api/good-deeds` for Admin search and moderation filtering.
 */
async function handleAdminQueryGoodDeeds(req, res) {
  try {
    const result = await queryAdminGoodDeeds({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || GOOD_DEED_ADMIN_DEFAULT_LIMIT,
      offset: req.query.offset || 0
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/good-deeds/:id/approve` to approve a pending good-deed post.
 */
async function handleAdminApproveGoodDeed(req, res) {
  try {
    const existing = await getGoodDeedById(req.params.id);
    if (!existing) {
      return res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'Không tìm thấy bài chia sẻ Việc Tốt' });
    }
    const wasAlreadyApproved = existing.status === 'approved';
    const updated = await updateGoodDeedStatus(req.params.id, 'approved');
    await emitGoodDeedsUpdated({ newlyApproved: wasAlreadyApproved ? null : updated });
    pushRecentEvent(
      'admin',
      `✅ Admin đã duyệt ảnh Việc Tốt #${Number(req.params.id)} của "${updated.authorName}" lên Tường Nhà Sinh Hoạt`
    );
    return res.json({ ok: true, post: updated });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Safely unlinks a good-deed photo file from `GOOD_DEEDS_DIR` if valid.
 */
async function unlinkGoodDeedPhotoIfPresent(imageFile) {
  if (!imageFile || !GOOD_DEED_FILENAME_RE.test(imageFile)) return;
  const imgPath = resolveSafeChildPath(GOOD_DEEDS_DIR, imageFile);
  if (!imgPath) return;
  await fs.promises.unlink(imgPath).catch((_err) => {
    /* Ignore missing photo file during deletion */
  });
}

/**
 * Handles `DELETE /api/good-deeds/:id` to delete a good-deed post and its image file.
 */
async function handleAdminDeleteGoodDeed(req, res) {
  try {
    const deleted = await deleteGoodDeedPost(req.params.id);
    if (deleted) {
      await unlinkGoodDeedPhotoIfPresent(deleted.imageFile);
      await emitGoodDeedsUpdated({ newlyApproved: null });
      pushRecentEvent(
        'admin',
        `🗑️ Admin đã xóa bài Việc Tốt #${Number(req.params.id)} (${deleted.authorName})`
      );
    }
    return res.json({ ok: true, deleted });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/good-deeds/clear` to bulk-clear pending or all good-deed posts.
 */
async function handleAdminClearGoodDeeds(req, res) {
  try {
    const mode = req.query.mode === 'all' ? 'all' : 'pending';
    const removedFiles = await clearGoodDeeds(mode);
    await Promise.all(
      removedFiles.map((fileItem) => {
        if (!GOOD_DEED_FILENAME_RE.test(fileItem)) return Promise.resolve();
        const safePath = resolveSafeChildPath(GOOD_DEEDS_DIR, fileItem);
        return safePath
          ? fs.promises.unlink(safePath).catch((_err) => { /* ignore missing file */ })
          : Promise.resolve();
      })
    );
    await emitGoodDeedsUpdated({ newlyApproved: null });
    pushRecentEvent(
      'admin',
      mode === 'pending'
        ? `🗑️ Admin đã xóa ${removedFiles.length} bài Việc Tốt chờ duyệt`
        : `🗑️ Admin đã xóa toàn bộ (${removedFiles.length}) bài trên Bức Tường Việc Tốt`
    );
    return res.json({ ok: true, cleared: removedFiles.length });
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/good-deeds/export.csv` to export good-deed posts as UTF-8 CSV.
 */
async function handleAdminExportGoodDeedsCsv(_req, res) {
  try {
    const csv = await exportGoodDeedsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nha_sinh_hoat_viec_tot_nha_tho_web.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(HTTP_STATUS.INTERNAL_ERROR).send(err.message || String(err));
  }
}

/**
 * Registers public and Admin Good Deed Wall routes on the Express application.
 *
 * @param {import('express').Application} app - Express application
 */
function registerGoodDeedsRoutes(app) {
  app.get('/api/good-deeds/public', handleGetPublicGoodDeeds);
  app.get('/api/good-deeds/image/:filename', handleGetGoodDeedImage);
  app.post(
    '/api/good-deeds/upload',
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: '6mb' }),
    handleUploadGoodDeed
  );
  app.get('/api/good-deeds', requireAdminApi, handleAdminQueryGoodDeeds);
  app.post('/api/good-deeds/:id/approve', requireAdminApi, handleAdminApproveGoodDeed);
  app.delete('/api/good-deeds/:id', requireAdminApi, handleAdminDeleteGoodDeed);
  app.post('/api/good-deeds/clear', requireAdminApi, handleAdminClearGoodDeeds);
  app.get('/api/good-deeds/export.csv', requireAdminApi, handleAdminExportGoodDeedsCsv);
}

module.exports = {
  emitGoodDeedsUpdated,
  registerGoodDeedsRoutes
};
