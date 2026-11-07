/**
 * @fileoverview Main ES Module orchestrator for the Admin Dashboard (`admin_views/admin.js`).
 * Coordinates workspace tabs, authenticated Socket.IO lifecycle, visibility-aware table
 * refreshes, and initialization of all specialized admin dashboard panels.
 */

import {
  ANOMALY_RELOAD_DEBOUNCE_MS,
  DEFAULT_MAX_REAL_PLAYERS,
  HEALTH_POLL_INTERVAL_MS,
  TAB_SWITCH_DRAW_DELAY_MS,
  TRAFFIC_POLL_INTERVAL_MS
} from './modules/admin-config.js';
import { redirectToLogin, refreshInfraHealth } from './modules/api-client.js';
import { initChatsPanel, loadChatsTable, scheduleLoadChatsTable } from './modules/chats-panel.js';
import {
  initConfessionsPanel,
  loadConfessionsTable,
  renderConfessionalLiveState,
  scheduleLoadConfessionsTable
} from './modules/confessions-panel.js';
import { getInputValue, getTrackFileName, isBotPlayerId, setInputValue, setTextById } from './modules/dom-utils.js';
import {
  initDonationsPanel,
  loadDonationsTable,
  scheduleLoadDonationsTable,
  updateDonationStatsBadges
} from './modules/donations-panel.js';
import {
  initGoodDeedsPanel,
  loadGoodDeedsTable,
  scheduleLoadGoodDeedsTable,
  updateGoodDeedsStatsBadges
} from './modules/good-deeds-panel.js';
import { initIpBansPanel, loadIpBansTable } from './modules/ip-bans-panel.js';
import { initDashboardPanel, loadDashboardStats } from './modules/dashboard-panel.js';
import { initMassSchedulePanel, renderLiturgySetOptions, renderMassStatus } from './modules/mass-schedule-panel.js';
import { initPlayersPanel, renderOnlinePlayers } from './modules/players-panel.js';
import { initSecurityLogsPanel, loadSecurityLogsTable, scheduleLoadSecurityLogsTable } from './modules/security-logs-panel.js';
import { initSettingsMusicPanel, populateSettingsForm, renderTrackOptions, saveAllSettings } from './modules/settings-music-panel.js';
import { adminState } from './modules/state.js';
import { drawTrafficChart, handleLiveTrafficJoin, initTrafficChartPanel, loadTrafficChart } from './modules/traffic-chart.js';

const ADMIN_ME_ENDPOINT = '/api/admin/me';

/**
 * Updates the unread anomaly count badge on the Security sidebar item.
 */
function updateAnomalyTabBadge() {
  const badgeEl = document.getElementById('sidebar-anomaly-badge');
  if (!badgeEl) return;
  const shouldShow = adminState.unreadAnomaliesCount > 0 && adminState.activeAdminTab !== 'security';
  badgeEl.textContent = String(adminState.unreadAnomaliesCount);
  badgeEl.classList.toggle('is-hidden', !shouldShow);
}

/**
 * Switches between sidebar panels and lazy-loads panel-specific data.
 */
function switchAdminPanel(targetPanel) {
  const panels = document.querySelectorAll('[data-panel-id]');
  const sidebarItems = document.querySelectorAll('.sidebar-item[data-panel]');

  sidebarItems.forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-panel') === targetPanel);
  });
  panels.forEach((pane) => {
    pane.classList.toggle('is-panel-hidden', pane.getAttribute('data-panel-id') !== targetPanel);
  });

  adminState.activeAdminTab = targetPanel;

  // Lazy-load specific panels
  if (targetPanel === 'traffic') {
    if (!adminState.hasLoadedMonitoringOnce) {
      adminState.hasLoadedMonitoringOnce = true;
      loadTrafficChart();
    } else {
      setTimeout(() => drawTrafficChart(), TAB_SWITCH_DRAW_DELAY_MS);
    }
  }
  if (targetPanel === 'security') {
    loadSecurityLogsTable();
    adminState.unreadAnomaliesCount = 0;
    updateAnomalyTabBadge();
  }
  if (targetPanel === 'ip-bans') {
    loadIpBansTable();
  }
  if (targetPanel === 'dashboard') {
    loadDashboardStats();
  }
}

/**
 * Flushes any deferred table or chart reloads when the browser tab becomes visible again.
 */
function handleVisibilityChange() {
  if (document.hidden || !adminState.currentAdminUser) return;
  const pending = adminState.pendingHiddenReloads;

  if (pending.chats) {
    pending.chats = false;
    if (!getInputValue('inp-chat-search').trim()) loadChatsTable();
  }
  if (pending.donations) {
    pending.donations = false;
    loadDonationsTable();
  }
  if (pending.goodDeeds) {
    pending.goodDeeds = false;
    loadGoodDeedsTable();
  }
  if (pending.confessions) {
    pending.confessions = false;
    loadConfessionsTable();
  }
  if (pending.health) {
    pending.health = false;
    refreshInfraHealth();
  }
  if (pending.traffic) {
    pending.traffic = false;
    loadTrafficChart({ silent: true });
  }
}

/**
 * Triggers initial HTTP table fetches after Socket.IO `church:init` completes.
 */
function loadInitialAdminTables() {
  loadDashboardStats();
  loadChatsTable();
  loadDonationsTable();
  loadGoodDeedsTable();
  loadConfessionsTable();
  if (adminState.activeAdminTab === 'traffic') {
    loadTrafficChart();
    loadSecurityLogsTable();
  }
}

/**
 * Hydrates all dashboard panels when the initial `church:init` Socket.IO snapshot arrives.
 */
function handleChurchInitSnapshot(snap = {}) {
  const settings = snap.settings || {};
  renderTrackOptions(snap.musicPlaylist || [], settings.currentTrackFile);
  renderLiturgySetOptions(snap.liturgySets || [], settings.massLiturgySetMode || 'random');
  populateSettingsForm(settings);

  const maxCap = snap.maxRealPlayers || settings.maxRealPlayers || DEFAULT_MAX_REAL_PLAYERS;
  renderOnlinePlayers(snap.players, snap.realOnlineCount, snap.totalCandlesLit, maxCap, snap.waitingQueueCount);
  renderMassStatus(snap.mass);
  updateDonationStatsBadges({ pendingCount: snap.pendingDonationsCount });
  updateGoodDeedsStatsBadges({ pendingCount: snap.pendingGoodDeedsCount });
  if (snap.confessionalAdminLive) {
    renderConfessionalLiveState(snap.confessionalAdminLive);
  }
  loadInitialAdminTables();
}

/**
 * Registers public church broadcast events (`church:*`) on the Admin Socket.IO instance.
 */
function registerSocketChurchEvents(sock) {
  sock.on('church:init', (snap) => handleChurchInitSnapshot(snap));
  sock.on('church:settingsUpdated', (s) => {
    if (s && typeof s === 'object') populateSettingsForm(s);
  });
  sock.on('church:trackChanged', (pkt = {}) => {
    const nextFile = getTrackFileName(pkt);
    if (nextFile) setInputValue('cfg-current-track', nextFile);
  });
  sock.on('church:onlineStats', (pkt = {}) => {
    const maxCap = pkt.maxRealPlayers || adminState.currentSettingsCache.maxRealPlayers || DEFAULT_MAX_REAL_PLAYERS;
    renderOnlinePlayers(pkt.players, pkt.realOnlineCount, pkt.totalCandlesLit, maxCap, pkt.waitingQueueCount);
    setTextById('dash-online', `${pkt.realOnlineCount ?? 0} / ${maxCap}`);
  });
  sock.on('church:wordDrawn', (pkt = {}) => {
    if (pkt && pkt.wordDrawsCount !== undefined) {
      setTextById('dash-word-draws', String(pkt.wordDrawsCount));
    }
  });
  sock.on('church:massState', (m) => renderMassStatus(m));

  const onChatOrCandleActivity = (pkt) => {
    const isBotEvent = pkt && (pkt.isBot || isBotPlayerId(pkt.playerId));
    if (!isBotEvent && !getInputValue('inp-chat-search').trim()) {
      scheduleLoadChatsTable();
    }
  };
  sock.on('church:chatMessage', onChatOrCandleActivity);
  sock.on('church:candleLit', onChatOrCandleActivity);
}

/**
 * Registers admin-only real-time notification events (`admin:*`) on the Socket.IO instance.
 */
function registerSocketAdminEvents(sock) {
  sock.on('admin:unauthorized', () => {
    if (!adminState.isRotatingOwnPassword) redirectToLogin(true);
  });
  sock.on('admin:donationPending', ({ pendingCount } = {}) => {
    updateDonationStatsBadges({ pendingCount });
    scheduleLoadDonationsTable();
  });
  sock.on('admin:donationsUpdated', (stats = {}) => {
    updateDonationStatsBadges(stats);
    scheduleLoadDonationsTable();
  });
  sock.on('admin:goodDeedPending', ({ pendingCount } = {}) => {
    updateGoodDeedsStatsBadges({ pendingCount });
    scheduleLoadGoodDeedsTable();
  });
  sock.on('admin:goodDeedsUpdated', (stats = {}) => {
    updateGoodDeedsStatsBadges(stats);
    scheduleLoadGoodDeedsTable();
  });
  sock.on('admin:confessionalLive', (liveState) => renderConfessionalLiveState(liveState));
  sock.on('admin:confessionRecordUpdated', () => scheduleLoadConfessionsTable());
  sock.on('admin:confessionDeleted', () => scheduleLoadConfessionsTable());
  sock.on('admin:confessionsCleared', () => scheduleLoadConfessionsTable());
  sock.on('admin:trafficJoin', () => {
    if (adminState.activeAdminTab === 'traffic') handleLiveTrafficJoin();
  });
  sock.on('admin:anomalyAlert', () => {
    if (adminState.activeAdminTab === 'security') {
      scheduleLoadSecurityLogsTable(ANOMALY_RELOAD_DEBOUNCE_MS);
    } else {
      adminState.unreadAnomaliesCount += 1;
      updateAnomalyTabBadge();
    }
  });
}

/**
 * Establishes the authenticated Admin Socket.IO connection and binds all event listeners.
 */
export function connectAdminSocket() {
  const sock = window.io({ auth: { adminClient: true } });
  adminState.socket = sock;
  registerSocketChurchEvents(sock);
  registerSocketAdminEvents(sock);
}

/**
 * Starts periodic background timers for PostgreSQL/Redis health and traffic chart polling.
 */
function startPeriodicBackgroundTimers() {
  setInterval(() => {
    if (document.hidden) {
      adminState.pendingHiddenReloads.health = true;
      return;
    }
    refreshInfraHealth();
  }, HEALTH_POLL_INTERVAL_MS);

  setInterval(() => {
    if (adminState.activeAdminTab !== 'traffic') return;
    if (document.hidden) {
      adminState.pendingHiddenReloads.traffic = true;
      return;
    }
    loadTrafficChart({ silent: true });
  }, TRAFFIC_POLL_INTERVAL_MS);
}

/**
 * Initializes all UI panel modules and binds sidebar panel & visibility listeners.
 */
function initAllDashboardPanels() {
  document.querySelectorAll('.sidebar-item[data-panel]').forEach((btn) => {
    btn.addEventListener('click', () => switchAdminPanel(btn.getAttribute('data-panel')));
  });
  document.addEventListener('visibilitychange', handleVisibilityChange);

  initPlayersPanel();
  initMassSchedulePanel(saveAllSettings);
  initSettingsMusicPanel();
  initChatsPanel();
  initDonationsPanel(populateSettingsForm);
  initGoodDeedsPanel();
  initConfessionsPanel();
  initIpBansPanel();
  initDashboardPanel();
  initTrafficChartPanel();
  initSecurityLogsPanel(connectAdminSocket);
}

/**
 * Verifies the active admin session via `/api/admin/me` and bootstraps the dashboard.
 */
async function bootstrapAdmin() {
  initAllDashboardPanels();
  try {
    const res = await fetch(ADMIN_ME_ENDPOINT, { credentials: 'same-origin' });
    if (!res.ok) {
      redirectToLogin(true);
      return;
    }
    const data = await res.json();
    const userObj = data && data.user;
    if (!data || !data.ok || !userObj || userObj.role !== 'admin') {
      redirectToLogin(true);
      return;
    }

    adminState.currentAdminUser = userObj;
    adminState.csrfToken = data.csrfToken || '';
    setTextById('admin-username', userObj.username);

    connectAdminSocket();
    refreshInfraHealth();
    startPeriodicBackgroundTimers();
  } catch (_err) {
    // Redirect to login page when session verification fails.
    redirectToLogin(true);
  }
}

bootstrapAdmin();
