/**
 * PostgreSQL + Redis Cache Data Layer Barrel Module (`src/infra/db/index.js`).
 *
 * Aggregates and re-exports the modular data layer under `src/infra/db/`:
 * - `db-config.js`: Paths (`DATA_DIR`, `DB_PATH`, `DATABASE_URL`) and CSV/date utilities.
 * - `pool.js`: PostgreSQL connection pool, SQLite dev fallback, and health checks.
 * - `chat-repo.js`: Cathedral real-user chat and candle message persistence.
 * - `settings-repo.js`: Church web settings (`app_settings` JSONB + Redis cache).
 * - `admin-auth-repo.js`: Administrator users and session management.
 * - `donations-repo.js` & `donations-admin-repo.js`: Honor Board (Bảng Vàng Công Ích).
 * - `confessions-repo.js`: Confidential confessional booth logs (Admin-only).
 * - `traffic-repo.js`: Bucketed 1-minute CCU and queue timeline metrics.
 * - `good-deeds-repo.js`: Parish Community Hall (Bức Tường Việc Tốt) photo stories.
 *
 * @module src/infra/db
 */
'use strict';

const dbConfig = require('./db-config');
const dbPool = require('./pool');
const chatRepo = require('./chat-repo');
const settingsRepo = require('./settings-repo');
const adminAuthRepo = require('./admin-auth-repo');
const donationsRepo = require('./donations-repo');
const donationsAdminRepo = require('./donations-admin-repo');
const confessionsRepo = require('./confessions-repo');
const trafficRepo = require('./traffic-repo');
const goodDeedsRepo = require('./good-deeds-repo');
const userAuthRepo = require('./user-auth-repo');
const ipBanRepo = require('./ip-ban-repo');

module.exports = {
  // Configuration & utilities
  DATA_DIR: dbConfig.DATA_DIR,
  DB_PATH: dbConfig.DB_PATH,
  DATABASE_URL: dbConfig.DATABASE_URL,
  LEGACY_SQLITE_PATH: dbConfig.LEGACY_SQLITE_PATH,
  RETIRED_SQLITE_PATH: dbConfig.RETIRED_SQLITE_PATH,
  PG_MIGRATED_SENTINEL_PATH: dbConfig.PG_MIGRATED_SENTINEL_PATH,
  SETTINGS_JSON_PATH: dbConfig.SETTINGS_JSON_PATH,
  escapeCsvCell: dbConfig.escapeCsvCell,
  serializeBoundedTranscriptJson: confessionsRepo.serializeBoundedTranscriptJson,

  // Database pool & lifecycle
  pool: dbPool.pool,
  initDatabase: dbPool.initDatabase,
  closeDatabase: dbPool.closeDatabase,
  getPostgresHealth: dbPool.getPostgresHealth,

  // Cathedral web chat & candle messages
  saveWebChatMessage: chatRepo.saveWebChatMessage,
  getRecentWebChats: chatRepo.getRecentWebChats,
  queryWebChatHistory: chatRepo.queryWebChatHistory,
  deleteWebChatMessage: chatRepo.deleteWebChatMessage,
  clearWebChatHistory: chatRepo.clearWebChatHistory,
  exportWebChatsAsCsv: chatRepo.exportWebChatsAsCsv,

  // Persisted application settings & state
  loadPersistedSettings: settingsRepo.loadPersistedSettings,
  savePersistedSettings: settingsRepo.savePersistedSettings,
  loadAppStateJson: settingsRepo.loadAppStateJson,
  saveAppStateJson: settingsRepo.saveAppStateJson,

  // Admin users & sessions
  countAdminUsers: adminAuthRepo.countAdminUsers,
  getAdminByUsername: adminAuthRepo.getAdminByUsername,
  getAdminById: adminAuthRepo.getAdminById,
  createAdminUser: adminAuthRepo.createAdminUser,
  updateAdminCredentials: adminAuthRepo.updateAdminCredentials,
  createAdminSession: adminAuthRepo.createAdminSession,
  getAdminSessionByHash: adminAuthRepo.getAdminSessionByHash,
  deleteAdminSessionByHash: adminAuthRepo.deleteAdminSessionByHash,
  deleteOtherAdminSessions: adminAuthRepo.deleteOtherAdminSessions,
  deleteAllAdminSessions: adminAuthRepo.deleteAllAdminSessions,
  pruneExpiredAdminSessions: adminAuthRepo.pruneExpiredAdminSessions,

  // Honor Board donations
  createWebDonation: donationsRepo.createWebDonation,
  getWebDonationById: donationsRepo.getWebDonationById,
  getPublicDonationsSnapshot: donationsRepo.getPublicDonationsSnapshot,
  countPendingDonations: donationsRepo.countPendingDonations,
  countClientPendingDonations: donationsRepo.countClientPendingDonations,
  queryAdminDonations: donationsAdminRepo.queryAdminDonations,
  updateWebDonationStatus: donationsAdminRepo.updateWebDonationStatus,
  deleteWebDonation: donationsAdminRepo.deleteWebDonation,
  clearWebDonations: donationsAdminRepo.clearWebDonations,
  exportWebDonationsAsCsv: donationsAdminRepo.exportWebDonationsAsCsv,

  // Confessional booth logs (Admin-only)
  createOrUpdateConfessionRecord: confessionsRepo.createOrUpdateConfessionRecord,
  queryAdminConfessions: confessionsRepo.queryAdminConfessions,
  deleteWebConfession: confessionsRepo.deleteWebConfession,
  clearWebConfessions: confessionsRepo.clearWebConfessions,
  exportWebConfessionsAsCsv: confessionsRepo.exportWebConfessionsAsCsv,

  // Traffic & CCU timeline metrics
  recordTrafficMetricPoint: trafficRepo.recordTrafficMetricPoint,
  pruneOldTrafficMetrics: trafficRepo.pruneOldTrafficMetrics,
  queryTrafficTimeline: trafficRepo.queryTrafficTimeline,
  exportTrafficTimelineAsCsv: trafficRepo.exportTrafficTimelineAsCsv,

  // Parish Community Hall — Good Deeds Wall
  createGoodDeedPost: goodDeedsRepo.createGoodDeedPost,
  getGoodDeedById: goodDeedsRepo.getGoodDeedById,
  getGoodDeedByIpHash: goodDeedsRepo.getGoodDeedByIpHash,
  getGoodDeedByPlayerId: goodDeedsRepo.getGoodDeedByPlayerId,
  getPublicGoodDeedsSnapshot: goodDeedsRepo.getPublicGoodDeedsSnapshot,
  countPendingGoodDeeds: goodDeedsRepo.countPendingGoodDeeds,
  queryAdminGoodDeeds: goodDeedsRepo.queryAdminGoodDeeds,
  updateGoodDeedStatus: goodDeedsRepo.updateGoodDeedStatus,
  deleteGoodDeedPost: goodDeedsRepo.deleteGoodDeedPost,
  clearGoodDeeds: goodDeedsRepo.clearGoodDeeds,
  exportGoodDeedsAsCsv: goodDeedsRepo.exportGoodDeedsAsCsv,

  // Parishioner User Accounts & Sessions
  deriveAccountPlayerId: userAuthRepo.deriveAccountPlayerId,
  parseAccountUserIdFromPlayerId: userAuthRepo.parseAccountUserIdFromPlayerId,
  serializePublicUserAccount: userAuthRepo.serializePublicUserAccount,
  getUserByUsername: userAuthRepo.getUserByUsername,
  getUserById: userAuthRepo.getUserById,
  createWebUser: userAuthRepo.createWebUser,
  updateUserProfileAndState: userAuthRepo.updateUserProfileAndState,
  incrementUserActivityCounters: userAuthRepo.incrementUserActivityCounters,
  migrateGuestDataToAccount: userAuthRepo.migrateGuestDataToAccount,
  createUserSession: userAuthRepo.createUserSession,
  getUserSessionByHash: userAuthRepo.getUserSessionByHash,
  deleteUserSessionByHash: userAuthRepo.deleteUserSessionByHash,
  pruneExpiredUserSessions: userAuthRepo.pruneExpiredUserSessions,

  // IP Ban List
  createIpBan: ipBanRepo.createIpBan,
  removeIpBan: ipBanRepo.removeIpBan,
  isIpBanned: ipBanRepo.isIpBanned,
  getAllIpBans: ipBanRepo.getAllIpBans,
  getIpBanByHash: ipBanRepo.getIpBanByHash
};
