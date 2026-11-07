/**
 * @fileoverview Dashboard overview panel — stat cards + mini traffic chart.
 */

import { fetchJson } from './api-client.js';
import { setTextById } from './dom-utils.js';

let _hasLoadedOnce = false;

/**
 * Fetches dashboard stats from the backend and updates the stat card elements.
 */
export async function loadDashboardStats() {
  try {
    const data = await fetchJson('/api/admin/dashboard-stats');
    if (!data || !data.ok) return;

    setTextById('dash-online', `${data.onlineCount ?? 0} / ${data.maxPlayers ?? 100}`);
    setTextById('dash-accounts', String(data.totalAccounts ?? 0));
    setTextById('dash-word-draws', String(data.wordDraws ?? 0));
    setTextById('dash-bans', String(data.totalBans ?? 0));
    setTextById('dash-chats', String(data.totalChats ?? 0));
  } catch (_err) {
    /* silently ignore — cards keep previous values */
  }
}

/**
 * Initializes the dashboard panel (auto-loads on first view).
 */
export function initDashboardPanel() {
  if (_hasLoadedOnce) return;
  _hasLoadedOnce = true;

  const btnRefresh = document.getElementById('btn-refresh-dashboard');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', () => loadDashboardStats());
  }

  loadDashboardStats();
}
