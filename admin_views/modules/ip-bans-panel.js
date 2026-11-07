/**
 * @fileoverview IP ban list management panel for the Admin dashboard.
 */

import { adminFetch, fetchJson } from './api-client.js';
import { escapeHtml, formatViDateTime, setSanitizedHtml } from './dom-utils.js';

/**
 * Loads and renders the IP bans table.
 */
export async function loadIpBansTable() {
  const tbody = document.getElementById('ip-bans-tbody');
  const countEl = document.getElementById('ip-ban-count');
  if (!tbody) return;

  try {
    const data = await fetchJson('/api/admin/ip-bans');
    const bans = Array.isArray(data.bans) ? data.bans : [];
    if (countEl) countEl.textContent = String(bans.length);

    if (!bans.length) {
      setSanitizedHtml(tbody, '<tr><td colspan="5" class="empty-cell">Chưa có IP nào bị chặn</td></tr>');
      return;
    }

    const rows = bans.map((ban) => `
      <tr>
        <td><code title="${escapeHtml(ban.ip_hash)}">${escapeHtml(ban.ip_hash)}</code></td>
        <td>${escapeHtml(ban.reason || '—')}</td>
        <td>${escapeHtml(ban.banned_by || 'admin')}</td>
        <td>${formatViDateTime(ban.created_at)}</td>
        <td><button type="button" class="btn-outline btn-sm" data-unban-ip="${escapeHtml(ban.ip_hash)}">✅ Bỏ chặn</button></td>
      </tr>
    `).join('');
    setSanitizedHtml(tbody, rows);
  } catch (_err) {
    setSanitizedHtml(tbody, '<tr><td colspan="5" class="empty-cell">Lỗi tải danh sách IP bị chặn</td></tr>');
  }
}

/**
 * Initializes event listeners for the IP bans panel.
 */
export function initIpBansPanel() {
  const btnRefresh = document.getElementById('btn-refresh-ip-bans');
  if (btnRefresh) {
    btnRefresh.addEventListener('click', () => loadIpBansTable());
  }

  const tbody = document.getElementById('ip-bans-tbody');
  if (tbody) {
    tbody.addEventListener('click', async (e) => {
      const unbanBtn = e.target.closest('[data-unban-ip]');
      if (!unbanBtn) return;
      const ipHash = unbanBtn.getAttribute('data-unban-ip');
      if (!ipHash) return;
      if (!confirm(`Bỏ chặn IP: ${ipHash.slice(0, 8)}…?`)) return;
      try {
        const res = await adminFetch(`/api/admin/ip-bans/${encodeURIComponent(ipHash)}`, { method: 'DELETE' });
        const data = await res.json();
        if (data && data.ok) loadIpBansTable();
      } catch (_err) {
        alert('Lỗi khi bỏ chặn IP');
      }
    });
  }
}
