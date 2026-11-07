/**
 * Protected Admin settings snapshot, liturgical music catalog inspection,
 * hymn audio file upload (`/api/music/upload`), and `/api` 404 fallback handler.
 *
 * @module src/http/routes/admin-settings-routes
 */
'use strict';

const path = require('path');
const express = require('express');
const { requireAdminApi } = require('../../services/auth');
const {
  getMusicPlaylistCached,
  saveUploadedMusicTrack
} = require('../../config/music-catalog');
const {
  ALLOWED_AUDIO_EXTS,
  MIN_UPLOAD_FILE_BYTES,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  state,
  getRoomContext,
  pushRecentEvent,
  invalidatePublicRoomSnapshot,
  serializeRoomSnapshot
} = require('../../realtime/room-state');

/**
 * Handles `GET /api/settings` to return the full Admin room snapshot and configuration.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handleGetAdminSettings(_req, res) {
  try {
    const snap = await serializeRoomSnapshot({ includeAdminData: true });
    return res.json({
      ok: true,
      ...snap
    });
  } catch (err) {
    return res
      .status(HTTP_STATUS.INTERNAL_ERROR)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `GET /api/music` to return the liturgical hymn playlist and current playback state.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handleGetAdminMusic(_req, res) {
  try {
    const tracks = await getMusicPlaylistCached();
    return res.json({
      ok: true,
      tracks,
      currentTrackFile: state.settings.currentTrackFile,
      musicMode: state.settings.musicMode,
      musicShuffle: state.settings.musicShuffle
    });
  } catch (err) {
    return res
      .status(HTTP_STATUS.INTERNAL_ERROR)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles `POST /api/music/upload` to validate, persist, and broadcast a newly uploaded hymn MP3/OGG/WAV/M4A.
 *
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handlePostAdminMusicUpload(req, res) {
  try {
    const rawName = String(req.query.filename || 'thanh-ca.mp3').trim();
    const ext = path.extname(rawName).toLowerCase() || '.mp3';
    if (!ALLOWED_AUDIO_EXTS.has(ext)) {
      return res
        .status(HTTP_STATUS.BAD_REQUEST)
        .json({ ok: false, error: 'Chỉ hỗ trợ file âm thanh (.mp3, .ogg, .wav, .m4a)' });
    }
    if (!Buffer.isBuffer(req.body) || req.body.length < MIN_UPLOAD_FILE_BYTES) {
      return res
        .status(HTTP_STATUS.BAD_REQUEST)
        .json({ ok: false, error: 'Dữ liệu file nhạc trống hoặc không hợp lệ' });
    }

    const { trackEntry, currentTracks, cleanTitle } = await saveUploadedMusicTrack({
      rawName,
      rawTitle: req.query.title,
      buffer: req.body
    });

    invalidatePublicRoomSnapshot();
    const { io } = getRoomContext();
    if (io) {
      io.emit('church:playlistUpdated', currentTracks);
    }
    pushRecentEvent('music', `🎵 Đã tải lên bài Thánh Ca mới: "${cleanTitle}"`);
    return res.json({ ok: true, track: trackEntry, tracks: currentTracks });
  } catch (err) {
    return res
      .status(HTTP_STATUS.INTERNAL_ERROR)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Handles unmatched `/api/*` requests with a structured 404 JSON response.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
function handleApiNotFound(_req, res) {
  res.status(HTTP_STATUS.NOT_FOUND).json({ ok: false, error: 'API endpoint không tồn tại' });
}

/**
 * Registers Admin settings, music upload, and the final `/api` 404 fallback route.
 *
 * @param {import('express').Application} app - Express application
 */
function registerAdminSettingsRoutes(app) {
  app.get('/api/settings', requireAdminApi, handleGetAdminSettings);
  app.get('/api/music', requireAdminApi, handleGetAdminMusic);
  app.post(
    '/api/music/upload',
    requireAdminApi,
    express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '45mb' }),
    handlePostAdminMusicUpload
  );
  app.use('/api', handleApiNotFound);
}

module.exports = {
  handleGetAdminSettings,
  handleGetAdminMusic,
  handlePostAdminMusicUpload,
  registerAdminSettingsRoutes
};
