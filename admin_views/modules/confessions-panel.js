/**
 * @fileoverview Confessional Booth live occupancy/queue monitor, manual booth
 * release action, and pastoral confession logs viewer.
 */

import {
  CONFESSIONS_QUERY_LIMIT,
  CONFESSION_SEARCH_DEBOUNCE_MS,
  DEFAULT_CONFESSION_MAX_MS,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  SECONDS_PER_MINUTE,
  TABLE_RELOAD_DEBOUNCE_MS
} from './admin-config.js';
import { adminFetch, emitAdmin } from './api-client.js';
import {
  escapeHtml,
  formatViDateTime,
  getInputValue,
  setSanitizedHtml,
  setTextById
} from './dom-utils.js';
import { adminState } from './state.js';

let confessionsReloadTimer = null;

/** Local pagination state for the confessions admin table */
const cfAdminState = { page: 0 };

/**
 * Formats the live active penitent banner markup when the confessional booth is occupied.
 * @param {Record<string, any>} active - Active penitent session object.
 * @param {number | undefined} fallbackMaxMs - Booth maximum duration in milliseconds.
 * @returns {string} Sanitized HTML string for `#cf-live-active`.
 */
function formatActiveConfessorBannerHtml(active, fallbackMaxMs) {
  const gIcon = active.gender === 'female' ? '👩' : '👨';
  const remSec = Math.max(0, Math.ceil((Number(active.remainingMs) || 0) / MS_PER_SECOND));
  const remMm = String(Math.floor(remSec / SECONDS_PER_MINUTE)).padStart(2, '0');
  const remSs = String(remSec % SECONDS_PER_MINUTE).padStart(2, '0');
  const rawMaxMs = Number(active.maxDurationMs || fallbackMaxMs) || DEFAULT_CONFESSION_MAX_MS;
  const maxMin = Math.max(1, Math.round(rawMaxMs / MS_PER_MINUTE));
  const timePill = `<span style="margin-left:6px;padding:2px 8px;border-radius:999px;background:rgba(240,194,94,0.16);border:1px solid rgba(240,194,94,0.4);color:#ffe29c;font-variant-numeric:tabular-nums">⏱️ Còn ${remMm}:${remSs} / 0${maxMin}:00</span>`;
  const penanceState = active.penanceCompleted ? '✅ Đã đọc' : '⏳ Chưa đọc';
  const penanceNote = active.penanceTitle
    ? ` • Kinh giao: <b>${escapeHtml(active.penanceTitle)}</b> (${penanceState})`
    : '';
  const turns = Number(active.turnsCount) || 0;

  return (
    `🔴 <b>${gIcon} ${escapeHtml(active.nickname)}</b> <small style="color:#c8b08c">[${escapeHtml(active.playerId)}]</small>${timePill}` +
    ` — Đã thưa: <b>${turns}</b> lượt${penanceNote}`
  );
}

/**
 * Renders the live confessional booth status and waiting queue pills.
 * @param {Record<string, any>} [live={}] - Confessional live state from server.
 * @returns {void}
 */
export function renderConfessionalLiveState(live = {}) {
  const queueList = Array.isArray(live.queue) ? live.queue : [];
  setTextById('cf-stat-queue', queueList.length);

  const cfLiveActive = document.getElementById('cf-live-active');
  if (cfLiveActive) {
    if (live.busy && live.active) {
      setSanitizedHtml(
        cfLiveActive,
        formatActiveConfessorBannerHtml(live.active, live.maxDurationMs)
      );
    } else if (live.massActive) {
      setSanitizedHtml(
        cfLiveActive,
        '⛪ <b style="color:#ffd884">Đang cử hành Thánh Lễ</b> — Tạm ngưng nhận xưng tội đến khi tan Lễ'
      );
    } else {
      setSanitizedHtml(cfLiveActive, '🟢 Đang trống — Sẵn sàng đón hối nhân tiếp theo');
    }
  }

  const cfLiveQueue = document.getElementById('cf-live-queue');
  if (!cfLiveQueue) return;
  if (!queueList.length) {
    setSanitizedHtml(cfLiveQueue, '<span style="color:#a89272">Chưa có người xếp hàng bên ngoài</span>');
    return;
  }

  const queueHtml = queueList
    .map((q) => {
      const gIcon = q.gender === 'female' ? '👩' : '👨';
      const pos = Number(q.position) || 1;
      const waitSec = Number(q.waitingSec) || 0;
      return `<span style="display:inline-block;margin-right:10px;margin-bottom:4px;padding:3px 9px;border-radius:999px;background:rgba(240,194,94,0.14);border:1px solid rgba(240,194,94,0.35)"><b>#${pos}</b> ${gIcon} ${escapeHtml(q.nickname)} <small style="color:#c8b08c">(${waitSec}s)</small></span>`;
    })
    .join('');
  setSanitizedHtml(cfLiveQueue, queueHtml);
}

/**
 * Builds the HTML `<tr>` markup for a single confession log record.
 * @param {Record<string, any>} row - Confession record object.
 * @returns {string} Escaped table row HTML string.
 */
function renderConfessionRowHtml(row) {
  const tIn = formatViDateTime(Number(row.createdAt) || Date.now());
  const gIcon = row.gender === 'female' ? '👩 Nữ' : '👨 Nam';
  const penanceDoneLabel = row.penanceCompleted ? '✅ Đã đọc kinh' : '⏳ Chưa đọc';
  const penanceTag = row.penancePrayer
    ? `<div class="cf-penance-tag">📿 ${escapeHtml(row.penancePrayer)} — ${penanceDoneLabel}</div>`
    : '';

  let statusPill = '<span class="status-pill is-pending">🚪 Đã rời bục</span>';
  if (row.penanceCompleted || row.status === 'absolved') {
    statusPill = '<span class="status-pill is-approved">✨ Đã đọc kinh &amp; Xá giải</span>';
  } else if (row.status === 'active') {
    statusPill = '<span class="status-pill is-active-booth">🔴 Đang trong bục</span>';
  }

  return `
    <tr>
      <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(tIn)}</td>
      <td>
        <b>${escapeHtml(row.nickname)}</b>
        <div style="font-size:11.5px;color:#c8b08c">${gIcon} • <code>${escapeHtml(row.playerId)}</code></div>
      </td>
      <td class="cf-text-cell">${escapeHtml(row.confessionText)}</td>
      <td class="cf-advice-cell">${penanceTag}<div>${escapeHtml(row.priestAdvice)}</div></td>
      <td>${statusPill}</td>
      <td>
        <button type="button" class="btn-danger btn-sm" data-delete-cf-id="${Number(row.id)}">✕</button>
      </td>
    </tr>
  `;
}

/**
 * Updates the confession pagination buttons and page info text.
 * @param {number} rowCount - Number of rows returned by the current query.
 */
function updateCfPagination(rowCount) {
  const prevBtn = document.getElementById('btn-cf-prev');
  const nextBtn = document.getElementById('btn-cf-next');
  const pageInfo = document.getElementById('cf-page-info');
  if (prevBtn) prevBtn.disabled = cfAdminState.page <= 0;
  if (nextBtn) nextBtn.disabled = rowCount < CONFESSIONS_QUERY_LIMIT;
  if (pageInfo) pageInfo.textContent = `Trang ${cfAdminState.page + 1}`;
}

/**
 * Fetches and renders the pastoral confession logs table from `/api/confessions`.
 * @returns {Promise<void>}
 */
export async function loadConfessionsTable() {
  const confessionsTbody = document.getElementById('confessions-tbody');
  if (!confessionsTbody) return;

  const status = getInputValue('sel-cf-filter', 'all');
  const q = getInputValue('inp-cf-search').trim();
  const offsetVal = cfAdminState.page * CONFESSIONS_QUERY_LIMIT;

  try {
    const apiPath = `/api/confessions?limit=${CONFESSIONS_QUERY_LIMIT}&offset=${offsetVal}` +
      `&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`;
    const res = await adminFetch(apiPath);
    const data = await res.json();
    if (!data || !data.ok) return;

    if (data.live) renderConfessionalLiveState(data.live);
    setTextById('cf-stat-total', data.totalAll ?? data.total ?? 0);
    setTextById('cf-stat-absolved', data.absolvedCount ?? 0);

    const rows = Array.isArray(data.rows) ? data.rows : [];
    updateCfPagination(rows.length);

    if (!rows.length) {
      setSanitizedHtml(
        confessionsTbody,
        '<tr><td colspan="6" class="empty-cell">Chưa có nhật ký xưng tội nào phù hợp</td></tr>'
      );
      return;
    }
    setSanitizedHtml(confessionsTbody, rows.map(renderConfessionRowHtml).join(''));
  } catch (_err) {
    // Ignore transient network errors during background confession logs refresh.
  }
}

/**
 * Schedules a debounced reload of the confession logs table when the tab is visible.
 * @param {number} [delayMs=800] - Debounce delay in milliseconds.
 * @returns {void}
 */
export function scheduleLoadConfessionsTable(delayMs = TABLE_RELOAD_DEBOUNCE_MS) {
  if (document.hidden) {
    adminState.pendingHiddenReloads.confessions = true;
    return;
  }
  if (confessionsReloadTimer) return;
  confessionsReloadTimer = setTimeout(() => {
    confessionsReloadTimer = null;
    if (document.hidden) {
      adminState.pendingHiddenReloads.confessions = true;
      return;
    }
    loadConfessionsTable();
  }, delayMs);
}

/**
 * Initializes event listeners for the Confessional Booth monitor and logs table.
 * @returns {void}
 */
export function initConfessionsPanel() {
  const confessionsTbody = document.getElementById('confessions-tbody');
  const btnRefresh = document.getElementById('btn-cf-refresh');
  const selFilter = document.getElementById('sel-cf-filter');
  const inpSearch = document.getElementById('inp-cf-search');
  const btnClearAll = document.getElementById('btn-cf-clear-all');
  const btnReleaseBooth = document.getElementById('btn-admin-release-booth');

  if (confessionsTbody) {
    confessionsTbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete-cf-id]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-delete-cf-id'));
      if (!id || !confirm('Xóa bản ghi nhật ký xưng tội này?')) return;
      await adminFetch(`/api/confessions/${id}`, { method: 'DELETE' });
      loadConfessionsTable();
    });
  }
  if (btnRefresh) btnRefresh.addEventListener('click', loadConfessionsTable);
  if (selFilter) {
    selFilter.addEventListener('change', () => {
      cfAdminState.page = 0;
      loadConfessionsTable();
    });
  }
  if (inpSearch) {
    inpSearch.addEventListener('input', () => {
      cfAdminState.page = 0;
      clearTimeout(window.__cfSearchTimer);
      window.__cfSearchTimer = setTimeout(loadConfessionsTable, CONFESSION_SEARCH_DEBOUNCE_MS);
    });
  }
  if (btnClearAll) {
    btnClearAll.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ nhật ký xưng tội trong cơ sở dữ liệu?')) return;
      await adminFetch('/api/confessions/clear', { method: 'POST' });
      cfAdminState.page = 0;
      loadConfessionsTable();
    });
  }
  if (btnReleaseBooth) {
    btnReleaseBooth.addEventListener('click', () => {
      if (!confirm('Giải phóng Bục Xưng Tội hiện tại và mời người kế tiếp trong hàng chờ vào?')) {
        return;
      }
      emitAdmin('admin:forceReleaseConfessional', {}, () => loadConfessionsTable());
    });
  }

  const btnCfPrev = document.getElementById('btn-cf-prev');
  const btnCfNext = document.getElementById('btn-cf-next');
  if (btnCfPrev) {
    btnCfPrev.addEventListener('click', () => {
      if (cfAdminState.page > 0) {
        cfAdminState.page -= 1;
        loadConfessionsTable();
      }
    });
  }
  if (btnCfNext) {
    btnCfNext.addEventListener('click', () => {
      cfAdminState.page += 1;
      loadConfessionsTable();
    });
  }
}
