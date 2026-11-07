/**
 * @fileoverview Centralized mutable state store for the Admin Dashboard (`admin_views/`).
 * Holds active Socket.IO reference, CSRF token, settings cache, and panel view states.
 */

import { DEFAULT_MAX_REAL_PLAYERS } from './admin-config.js';

/**
 * Shared state store for all Admin Dashboard ES modules.
 */
export const adminState = {
  socket: null,
  csrfToken: '',
  currentAdminUser: null,
  currentTracks: [],
  currentSettingsCache: {},
  playersFilterMode: 'real',
  lastOnlinePlayersSnapshot: null,
  currentMassScheduleMode: 'fixed',
  latestMassState: {},
  adminServerSkewMs: 0,
  activeAdminTab: 'dashboard',
  unreadAnomaliesCount: 0,
  hasLoadedMonitoringOnce: false,
  isRotatingOwnPassword: false,
  pendingHiddenReloads: {
    chats: false,
    donations: false,
    confessions: false,
    goodDeeds: false,
    health: false,
    traffic: false
  },
  traffic: {
    currentRange: '24h',
    timelineData: null,
    reqSeq: 0,
    hoverIndex: -1,
    plotMetrics: null,
    visibleSeries: {
      realPeak: true,
      queuePeak: true,
      joins: true,
      totalPeak: false
    },
    liveSnapshot: {
      realOnline: 0,
      waitingQueue: 0,
      totalEntities: 0,
      maxRealPlayers: DEFAULT_MAX_REAL_PLAYERS
    }
  }
};

/**
 * Merges incoming church settings into the shared settings cache.
 * @param {Record<string, any>} partialSettings - Partial or complete settings object.
 * @returns {Record<string, any>} Updated settings cache reference.
 */
export function mergeSettingsCache(partialSettings = {}) {
  if (partialSettings && typeof partialSettings === 'object') {
    adminState.currentSettingsCache = {
      ...adminState.currentSettingsCache,
      ...partialSettings
    };
  }
  return adminState.currentSettingsCache;
}
