/**
 * Nhà Thờ Công Giáo 3D — Root HTTP & Socket.IO Server Entrypoint.
 *
 * Wires together Express security/compression/monitoring middlewares, modular REST route
 * controllers (`src/http/routes/*`), the real-time 3D Cathedral room state and Socket.IO
 * event handlers (`src/realtime/*`), AI Parishioner Director (`ai_parishioners.js`),
 * 100% Anonymous Confessional Booth (`confessional.js`), and 15-rite Holy Mass engine.
 *
 * Architecture Overview:
 * - `src/config/server-constants.js`: Shared runtime constants, rate limits, and directory paths
 * - `src/config/music-catalog.js`: Sacred hymn catalog metadata, playlist caching, and Mass schedule math
 * - `src/http/compression-middleware.js`: Thresholded Brotli/Gzip response compression
 * - `src/http/security-headers.js`: HTTP security headers, signed browser identity cookies, Socket CORS
 * - `src/http/validators.js`: Input sanitization for settings, donations, and avatar customization
 * - `src/http/routes/*`: Modular Express route controllers (Health, Public, TTS, Donations, Good Deeds, Admin)
 * - `src/realtime/*`: Room state, FIFO waiting queue, 12.5 Hz movement batcher, and Socket.IO handlers
 *
 * @module server
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { loadDotEnv } = require('./src/config/env-config');
loadDotEnv();

const {
  initDatabase, closeDatabase, loadPersistedSettings, savePersistedSettings,
  loadAppStateJson, saveWebChatMessage, createOrUpdateConfessionRecord, DB_PATH, DATA_DIR
} = require('./src/infra/db');
const {
  createRequestMonitoringMiddleware, startRuntimeAnomalyMonitor, stopRuntimeAnomalyMonitor, logServerEvent
} = require('./src/infra/logger');
const { initRedisClient, closeRedisClient } = require('./src/infra/redis');
const { initAdminAuth } = require('./src/services/auth');
const { hydrateMassRandomHistory } = require('./src/services/liturgy');
const { createConfessionalManager } = require('./src/services/confessional');
const { createAiParishionerDirector } = require('./src/services/ai-parishioners');
const { resolveSafeChildPath, getTrackFileName } = require('./src/utils/path-security');
const {
  PORT, HOST, PUBLIC_DIR, PUBLIC_ASSETS_DIR, GOOD_DEEDS_DIR, MUSIC_DIR, UPLOADED_DONATION_QR_PREFIX
} = require('./src/config/server-constants');
const { scanMusicPlaylistAsync } = require('./src/config/music-catalog');
const { createHttpCompressionMiddleware } = require('./src/http/compression-middleware');
const {
  validateSocketOrigin, securityHeadersMiddleware, derivePublicPlayerIdFromBrowserUid,
  signBrowserUid, verifySignedBrowserUid, browserIdentityCookieMiddleware,
  attachEngineInitialHeadersCookie, socketIdentityMiddleware
} = require('./src/http/security-headers');
const {
  sanitizeSettings, sanitizePublicSettings, sanitizePublicDonationsSnapshot, validateAndCleanDonationInput
} = require('./src/http/validators');
const { registerHealthRoutes } = require('./src/http/routes/health-routes');
const { registerPublicRoutes } = require('./src/http/routes/public-routes');
const {
  registerTtsRoutes, registerAllowedPublicTtsText, isAllowedPublicTtsSpokenText
} = require('./src/http/routes/tts-routes');
const { registerDonationsRoutes } = require('./src/http/routes/donations-routes');
const { registerGoodDeedsRoutes } = require('./src/http/routes/good-deeds-routes');
const { registerUserAuthRoutes } = require('./src/http/routes/user-auth-routes');
const { registerAdminViewRoutes, registerAdminApiRoutes } = require('./src/http/routes/admin-routes');
const { registerAdminSettingsRoutes } = require('./src/http/routes/admin-settings-routes');
const {
  state, bindRoomContext, setServerReady, setServerShuttingDown, pushRecentEvent,
  recordTrafficMetricTick, startTrafficTimers, stopTrafficTimers, serializePublicPlayer,
  broadcastOnlineStats
} = require('./src/realtime/room-state');
const { queuePublicMoveBroadcast, deletePendingPublicMove } = require('./src/realtime/movement-batcher');
const {
  refreshMassScheduleState, startMassScheduleTicker, stopMassScheduleTicker
} = require('./src/realtime/socket-admin-handlers');
const { handleSocketConnection } = require('./src/realtime/socket-player-handlers');

/** Maximum Socket.IO packet payload size (1 MiB) and graceful shutdown timeout (10 s) */
const SOCKET_MAX_HTTP_BUFFER_BYTES = 1048576;
const SHUTDOWN_FORCE_EXIT_MS = 10000;

/**
 * Ensures persistent asset directories exist and migrates legacy uploaded QR images.
 */
function initializePersistentAssetDirs() {
  for (const dir of [PUBLIC_ASSETS_DIR, GOOD_DEEDS_DIR, MUSIC_DIR]) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
  const bundledAssetsDir = path.join(PUBLIC_DIR, 'assets');
  if (PUBLIC_ASSETS_DIR === bundledAssetsDir || !fs.existsSync(bundledAssetsDir)) return;
  try {
    for (const name of fs.readdirSync(bundledAssetsDir)) {
      if (!name.startsWith(UPLOADED_DONATION_QR_PREFIX)) continue;
      const srcPath = resolveSafeChildPath(bundledAssetsDir, name);
      const dstPath = resolveSafeChildPath(PUBLIC_ASSETS_DIR, name);
      if (srcPath && dstPath && !fs.existsSync(dstPath)) fs.copyFileSync(srcPath, dstPath);
    }
  } catch (err) {
    logServerEvent({ level: 'WARN', category: 'storage', event: 'qr_migrate_warn', message: err.message });
  }
}

initializePersistentAssetDirs();

const app = express();
app.set('x-powered-by', false);
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: validateSocketOrigin, methods: ['GET', 'POST'] },
  maxHttpBufferSize: SOCKET_MAX_HTTP_BUFFER_BYTES
});

const aiDirector = createAiParishionerDirector({
  io,
  state,
  serializePlayer: (p) => serializePublicPlayer(p),
  broadcastOnlineStats,
  pushRecentEvent,
  saveWebChatMessage,
  queuePublicMoveBroadcast,
  onBotRemoved: (botId) => deletePendingPublicMove(botId)
});
const confessionalManager = createConfessionalManager({
  io,
  state,
  pushRecentEvent,
  createOrUpdateConfessionRecord,
  onAdminStatsChanged: () => broadcastOnlineStats({ adminOnly: true }),
  registerAllowedPublicTtsText
});
bindRoomContext({ io, aiDirector, confessionalManager });

startRuntimeAnomalyMonitor({ getActivePlayersCount: () => state.players.size });
app.use(securityHeadersMiddleware);
app.use(createHttpCompressionMiddleware());
app.use(createRequestMonitoringMiddleware());
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));

registerAdminViewRoutes(app);
app.use(browserIdentityCookieMiddleware);
registerPublicRoutes(app);
registerHealthRoutes(app);
registerAdminApiRoutes(app);
registerTtsRoutes(app);
registerDonationsRoutes(app);
registerGoodDeedsRoutes(app);
registerUserAuthRoutes(app);
registerAdminSettingsRoutes(app);

attachEngineInitialHeadersCookie(io);
io.use(socketIdentityMiddleware);
io.on('connection', handleSocketConnection);

startTrafficTimers();
startMassScheduleTicker();

/**
 * Initializes PostgreSQL, Redis, persisted settings, random liturgy history, and starts listening.
 */
async function startServer() {
  try {
    await initDatabase();
    await initRedisClient();
    await initAdminAuth();

    const persisted = await loadPersistedSettings();
    if (persisted) {
      if (typeof persisted.churchTitle === 'string' && persisted.churchTitle.includes('(E2E)')) {
        persisted.churchTitle = 'NHÀ THỜ BÌNH AN';
        await savePersistedSettings(persisted);
      }
      state.settings = sanitizeSettings(persisted, state.settings);
    } else {
      await savePersistedSettings(state.settings);
    }
    const savedMassRand = await loadAppStateJson('mass_random_history_v1');
    if (savedMassRand) hydrateMassRandomHistory(savedMassRand);
    const savedWishStars = await loadAppStateJson('grotto_wish_stars_v1');
    if (Array.isArray(savedWishStars) && savedWishStars.length > 0) {
      state.wishStars = savedWishStars.slice(0, 60);
    }
    const savedWordDraws = await loadAppStateJson('sacred_word_draws_count_v1');
    if (savedWordDraws && Number.isFinite(Number(savedWordDraws.count))) {
      state.wordDrawsCount = Math.max(state.wordDrawsCount, Number(savedWordDraws.count));
    }

    const playlist = await scanMusicPlaylistAsync();
    if (!state.settings.currentTrackFile && playlist.length > 0) {
      state.settings.currentTrackFile = getTrackFileName(playlist[0]);
      await savePersistedSettings(state.settings);
    }
    refreshMassScheduleState(false);
    aiDirector.syncAmbientBots();
    await recordTrafficMetricTick();

    server.listen(PORT, HOST, () => {
      setServerReady(true);
      logServerEvent({
        level: 'INFO',
        category: 'lifecycle',
        event: 'server_started',
        message: `Nhà Thờ Công Giáo 3D listening on http://${HOST}:${PORT}`,
        meta: { port: PORT, host: HOST, dbEngine: 'postgresql', dbPath: DB_PATH, dataDir: DATA_DIR }
      });
      process.stdout.write(
        `\n⛪ NHÀ THỜ CÔNG GIÁO 3D ONLINE: http://localhost:${PORT} (Admin: /admin)\n\n`
      );
    });
  } catch (err) {
    logServerEvent({
      level: 'CRITICAL',
      category: 'lifecycle',
      event: 'server_startup_failed',
      message: err.message || String(err)
    });
    process.stderr.write(`❌ Khởi động server thất bại: ${err.message || err}\n`);
    process.exit(1);
  }
}

let isShuttingDownProcess = false;

/**
 * Gracefully drains connections, stops background timers, and closes PostgreSQL & Redis.
 */
async function gracefulShutdown(signal) {
  if (isShuttingDownProcess) return;
  isShuttingDownProcess = true;
  setServerShuttingDown(true);
  setServerReady(false);
  logServerEvent({
    level: 'INFO',
    category: 'lifecycle',
    event: 'server_shutdown_initiated',
    message: `Graceful shutdown initiated by ${signal}`
  });

  const forceTimer = setTimeout(() => process.exit(1), SHUTDOWN_FORCE_EXIT_MS);
  if (typeof forceTimer.unref === 'function') forceTimer.unref();

  try {
    stopRuntimeAnomalyMonitor();
    stopTrafficTimers();
    stopMassScheduleTicker();
    if (aiDirector && typeof aiDirector.stop === 'function') aiDirector.stop();
    if (confessionalManager && typeof confessionalManager.stop === 'function') {
      confessionalManager.stop();
    }
    // Notify all connected clients to auto-reconnect after deploy
    io.emit('server:restarting', { reason: signal, reconnectMs: 5000 });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await new Promise((resolve) => io.close(() => resolve()));
    await closeRedisClient();
    await closeDatabase();
    process.exit(0);
  } catch (err) {
    process.stderr.write(`⚠️ Lỗi trong quá trình tắt server: ${err.message || err}\n`);
    process.exit(1);
  }
}

if (require.main === module) {
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  startServer();
}

module.exports = {
  app,
  server,
  io,
  state,
  confessionalManager,
  startServer,
  gracefulShutdown,
  sanitizeSettings,
  sanitizePublicSettings,
  sanitizePublicDonationsSnapshot,
  validateAndCleanDonationInput,
  derivePublicPlayerIdFromBrowserUid,
  signBrowserUid,
  verifySignedBrowserUid,
  registerAllowedPublicTtsText,
  isAllowedPublicTtsSpokenText
};
