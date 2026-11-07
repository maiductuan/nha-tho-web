/**
 * @fileoverview Parish Community Hall Good Deeds photo + story moderation table,
 * pending/approved badge counters, and single/bulk deletion actions.
 */

import {
  GOOD_DEEDS_QUERY_LIMIT,
  IP_HASH_SHORT_LEN,
  SEARCH_DEBOUNCE_MS,
  TABLE_RELOAD_DEBOUNCE_MS
} from './admin-config.js';
import { adminFetch } from './api-client.js';
import { escapeHtml, formatViDateTime, setSanitizedHtml } from './dom-utils.js';
import { adminState } from './state.js';

let goodDeedsReloadTimer = null;

/**
 * Updates the topbar and inline Good Deeds statistics badges.
 * @param {{ pendingCount?: number, approvedCount?: number }} [stats={}] - Good deeds counts.
 * @returns {void}
 */
export function updateGoodDeedsStatsBadges({ pendingCount, approvedCount } = {}) {
  const statPendingDeeds = document.getElementById('stat-pending-deeds');
  const gdStatPendingInline = document.getElementById('gd-stat-pending-inline');
  const statPendingDeedsChip = document.getElementById('stat-pending-deeds-chip');
  const gdStatApproved = document.getElementById('gd-stat-approved');

  if (pendingCount !== undefined) {
    const p = Math.max(0, Number(pendingCount) || 0);
    if (statPendingDeeds) statPendingDeeds.textContent = String(p);
    if (gdStatPendingInline) gdStatPendingInline.textContent = String(p);
    if (statPendingDeedsChip) statPendingDeedsChip.classList.toggle('has-pending', p > 0);
  }
  if (approvedCount !== undefined && gdStatApproved) {
    gdStatApproved.textContent = String(Math.max(0, Number(approvedCount) || 0));
  }
}

/**
 * Builds the HTML `<tr>` markup for a single Good Deed photo & story row.
 * @param {Record<string, any>} row - Good deed record.
 * @returns {string} Escaped table row HTML string.
 */
function renderGoodDeedRowHtml(row) {
  const timeStr = formatViDateTime(row.createdAt);
  const isPending = row.status !== 'approved';
  const statusBadge = isPending
    ? '<span class="status-pill is-pending">⏳ Chờ duyệt</span>'
    : '<span class="status-pill is-approved">✅ Đã treo tường</span>';
  const approveBtn = isPending
    ? `<button type="button" class="btn-success" data-approve-gd-id="${Number(row.id)}">✓ Duyệt lên tường</button>`
    : '';
  const imgUrl = row.imageUrl || `/api/good-deeds/image/${encodeURIComponent(row.imageFile || '')}`;
  const ipShort = row.ipHash ? String(row.ipHash).slice(0, IP_HASH_SHORT_LEN) : '—';

  return `
    <tr>
      <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(timeStr)}</td>
      <td>
        <a href="${escapeHtml(imgUrl)}" target="_blank" rel="noopener noreferrer" class="gd-thumb-link" title="Bấm để xem ảnh gốc kích thước lớn">
          <img src="${escapeHtml(imgUrl)}" alt="Ảnh Việc Tốt" class="gd-thumb-img" loading="lazy" />
        </a>
      </td>
      <td>
        <b>${escapeHtml(row.authorName)}</b>
        <div><span class="gd-ip-badge" title="Mã băm IP (giới hạn 1 bài/IP)">IP#${escapeHtml(ipShort)}</span></div>
      </td>
      <td class="gd-story-cell">“${escapeHtml(row.story)}”</td>
      <td>${statusBadge}</td>
      <td style="white-space:nowrap">
        <div style="display:flex;gap:6px;align-items:center">
          ${approveBtn}
          <button type="button" class="btn-danger btn-sm" data-delete-gd-id="${Number(row.id)}" title="Xóa bài & giải phóng lượt IP này">✕</button>
        </div>
      </td>
    </tr>
  `;
}

/**
 * Fetches and renders the Good Deeds moderation table from `/api/good-deeds`.
 * @returns {Promise<void>}
 */
export async function loadGoodDeedsTable() {
  const goodDeedsTbody = document.getElementById('good-deeds-tbody');
  if (!goodDeedsTbody) return;

  const selFilter = document.getElementById('sel-gd-filter');
  const inpSearch = document.getElementById('inp-gd-search');
  const status = (selFilter && selFilter.value) || 'all';
  const q = (inpSearch && inpSearch.value.trim()) || '';

  try {
    const apiPath = `/api/good-deeds?limit=${GOOD_DEEDS_QUERY_LIMIT}&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`;
    const res = await adminFetch(apiPath);
    const data = await res.json();
    if (!data || !data.ok) return;

    updateGoodDeedsStatsBadges({
      pendingCount: data.pendingCount,
      approvedCount: data.approvedCount
    });

    const rows = Array.isArray(data.rows) ? data.rows : [];
    if (!rows.length) {
      setSanitizedHtml(
        goodDeedsTbody,
        '<tr><td colspan="6" class="empty-cell">Chưa có bài chia sẻ Ảnh Việc Tốt nào khớp bộ lọc</td></tr>'
      );
      return;
    }
    setSanitizedHtml(goodDeedsTbody, rows.map(renderGoodDeedRowHtml).join(''));
  } catch (_err) {
    // Ignore transient network errors during background good deeds refresh.
  }
}

/**
 * Schedules a debounced reload of the Good Deeds table when the tab is visible.
 * @param {number} [delayMs=800] - Debounce delay in milliseconds.
 * @returns {void}
 */
export function scheduleLoadGoodDeedsTable(delayMs = TABLE_RELOAD_DEBOUNCE_MS) {
  if (document.hidden) {
    adminState.pendingHiddenReloads.goodDeeds = true;
    return;
  }
  if (goodDeedsReloadTimer) return;
  goodDeedsReloadTimer = setTimeout(() => {
    goodDeedsReloadTimer = null;
    if (document.hidden) {
      adminState.pendingHiddenReloads.goodDeeds = true;
      return;
    }
    loadGoodDeedsTable();
  }, delayMs);
}

/**
 * Handles click events on Approve and Delete buttons inside `#good-deeds-tbody`.
 * @param {MouseEvent} event - Table click event.
 * @returns {Promise<void>}
 */
async function handleGoodDeedsTableClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const approveBtn = target.closest('[data-approve-gd-id]');
  if (approveBtn) {
    const id = Number(approveBtn.getAttribute('data-approve-gd-id'));
    if (!id) return;
    approveBtn.disabled = true;
    approveBtn.textContent = '...';
    try {
      await adminFetch(`/api/good-deeds/${id}/approve`, { method: 'POST' });
      await loadGoodDeedsTable();
    } catch (_err) {
      approveBtn.disabled = false;
      approveBtn.textContent = '✓ Duyệt lên tường';
    }
    return;
  }

  const delBtn = target.closest('[data-delete-gd-id]');
  if (delBtn) {
    const id = Number(delBtn.getAttribute('data-delete-gd-id'));
    if (
      !id ||
      !confirm('Xóa bài Ảnh Việc Tốt này (đồng thời xóa file ảnh và mở lại lượt gửi cho IP đó)?')
    ) {
      return;
    }
    await adminFetch(`/api/good-deeds/${id}`, { method: 'DELETE' });
    await loadGoodDeedsTable();
  }
}

/**
 * Initializes event listeners for the Good Deeds moderation panel.
 * @returns {void}
 */
export function initGoodDeedsPanel() {
  const goodDeedsTbody = document.getElementById('good-deeds-tbody');
  const btnRefresh = document.getElementById('btn-gd-refresh');
  const selFilter = document.getElementById('sel-gd-filter');
  const inpSearch = document.getElementById('inp-gd-search');
  const btnClearPending = document.getElementById('btn-clear-pending-gd');
  const btnClearAll = document.getElementById('btn-clear-all-gd');

  if (goodDeedsTbody) goodDeedsTbody.addEventListener('click', handleGoodDeedsTableClick);
  if (btnRefresh) btnRefresh.addEventListener('click', loadGoodDeedsTable);
  if (selFilter) selFilter.addEventListener('change', loadGoodDeedsTable);
  if (inpSearch) {
    inpSearch.addEventListener('input', () => {
      clearTimeout(window.__gdSearchTimer);
      window.__gdSearchTimer = setTimeout(loadGoodDeedsTable, SEARCH_DEBOUNCE_MS);
    });
  }
  if (btnClearPending) {
    btnClearPending.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ các bài Ảnh Việc Tốt đang ở trạng thái "Chờ duyệt"?')) return;
      await adminFetch('/api/good-deeds/clear?mode=pending', { method: 'POST' });
      loadGoodDeedsTable();
    });
  }
  if (btnClearAll) {
    btnClearAll.addEventListener('click', async () => {
      if (
        !confirm(
          'CẢNH BÁO: Xóa TOÀN BỘ Ảnh & Câu Chuyện Việc Tốt trên tường Nhà Sinh Hoạt? Thao tác này không thể hoàn tác.'
        )
      ) {
        return;
      }
      await adminFetch('/api/good-deeds/clear?mode=all', { method: 'POST' });
      loadGoodDeedsTable();
    });
  }
}
