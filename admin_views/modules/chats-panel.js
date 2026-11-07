/**
 * @fileoverview PostgreSQL chat history table, real-user message filtering,
 * search bar debouncing, and single/bulk chat deletion controls.
 */

import {
  CHATS_QUERY_LIMIT,
  SEARCH_DEBOUNCE_MS,
  TABLE_RELOAD_DEBOUNCE_MS
} from './admin-config.js';
import { adminFetch } from './api-client.js';
import {
  escapeHtml,
  formatViDateTime,
  isBotPlayerId,
  setSanitizedHtml
} from './dom-utils.js';
import { adminState } from './state.js';

let chatsReloadTimer = null;

/** Local pagination / filter state for the chat admin table */
const chatAdminState = { page: 0, msgType: 'chat', dateFilter: 'today' };

/**
 * Computes a VN-timezone epoch ms for the start of a date relative to now.
 * @param {string} filter - 'today' | 'yesterday' | 'week' | 'all'
 * @returns {number} Epoch ms, or 0 for 'all'
 */
function computeSinceMs(filter) {
  if (filter === 'all') return 0;
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const nowUtc = Date.now();
  const vnDayStart = new Date(nowUtc + vnOffsetMs);
  vnDayStart.setUTCHours(0, 0, 0, 0);
  const todayVnEpoch = vnDayStart.getTime() - vnOffsetMs;
  if (filter === 'today') return todayVnEpoch;
  if (filter === 'yesterday') return todayVnEpoch - 86400000;
  if (filter === 'week') return todayVnEpoch - 7 * 86400000;
  return 0;
}

/**
 * Builds the HTML `<tr>` markup for a single chat message row.
 * @param {Record<string, any>} row - Database chat record.
 * @returns {string} Escaped table row HTML string.
 */
function renderChatRowHtml(row) {
  const timeStr = formatViDateTime(row.created_at);
  const icon = row.msg_type === 'system' ? '⛪' : row.gender === 'female' ? '👩' : '👨';
  const rowId = Number(row.id) || 0;
  return `
    <tr>
      <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(timeStr)}</td>
      <td><b>${icon} ${escapeHtml(row.nickname)}</b></td>
      <td>${escapeHtml(row.message)}</td>
      <td><button type="button" class="btn-danger btn-sm" data-delete-chat-id="${rowId}">✕</button></td>
    </tr>
  `;
}

/**
 * Updates the pagination buttons and page info text for the chat panel.
 * @param {number} rowCount - Number of rows returned by the current query.
 */
function updateChatPagination(rowCount) {
  const prevBtn = document.getElementById('btn-chat-prev');
  const nextBtn = document.getElementById('btn-chat-next');
  const pageInfo = document.getElementById('chat-page-info');
  if (prevBtn) prevBtn.disabled = chatAdminState.page <= 0;
  if (nextBtn) nextBtn.disabled = rowCount < CHATS_QUERY_LIMIT;
  if (pageInfo) pageInfo.textContent = `Trang ${chatAdminState.page + 1}`;
}

/**
 * Fetches and renders real human chat messages and official system notices from `/api/chats`.
 * @returns {Promise<void>}
 */
export async function loadChatsTable() {
  const chatsTbody = document.getElementById('chats-tbody');
  if (!chatsTbody) return;

  const inpSearch = document.getElementById('inp-chat-search');
  const shownEl = document.getElementById('chat-shown-count');
  const totalEl = document.getElementById('chat-total-count');
  const q = inpSearch ? inpSearch.value.trim() : '';
  const since = computeSinceMs(chatAdminState.dateFilter);
  const offsetVal = chatAdminState.page * CHATS_QUERY_LIMIT;

  try {
    const apiPath = `/api/chats?limit=${CHATS_QUERY_LIMIT}&offset=${offsetVal}` +
      `&q=${encodeURIComponent(q)}&msgType=${encodeURIComponent(chatAdminState.msgType)}` +
      `&since=${since}`;
    const res = await adminFetch(apiPath);
    const data = await res.json();
    const rawRows = data && data.ok && Array.isArray(data.rows) ? data.rows : [];
    const realRows = rawRows.filter((r) => r && !isBotPlayerId(r.player_id || r.playerId));

    if (shownEl) shownEl.textContent = String(realRows.length);
    if (totalEl) {
      const totalVal = Math.max(realRows.length, Number(data && data.total) || 0);
      totalEl.textContent = String(totalVal);
    }

    updateChatPagination(realRows.length);

    if (!realRows.length) {
      setSanitizedHtml(
        chatsTbody,
        '<tr><td colspan="4" class="empty-cell">Chưa có tin nhắn hay lời cầu nguyện nào từ người dùng thật</td></tr>'
      );
      return;
    }

    setSanitizedHtml(chatsTbody, realRows.map(renderChatRowHtml).join(''));
  } catch (_err) {
    // Ignore transient network errors during background chat table refresh.
  }
}

/**
 * Schedules a debounced reload of the chat history table when the tab is visible.
 * @param {number} [delayMs=800] - Debounce delay in milliseconds.
 * @returns {void}
 */
export function scheduleLoadChatsTable(delayMs = TABLE_RELOAD_DEBOUNCE_MS) {
  if (document.hidden) {
    adminState.pendingHiddenReloads.chats = true;
    return;
  }
  if (chatsReloadTimer) return;
  chatsReloadTimer = setTimeout(() => {
    chatsReloadTimer = null;
    if (document.hidden) {
      adminState.pendingHiddenReloads.chats = true;
      return;
    }
    const inpSearch = document.getElementById('inp-chat-search');
    if (!inpSearch || !inpSearch.value.trim()) {
      loadChatsTable();
    }
  }, delayMs);
}

/**
 * Sets the active class on the selected chat tab button.
 * @param {string} activeId - ID of the button to activate.
 */
function setChatTabActive(activeId) {
  const ids = ['btn-admin-chat-tab-people', 'btn-admin-chat-tab-all'];
  ids.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('is-active', id === activeId);
  });
}

/**
 * Initializes event listeners for the chat history table, search filter, and clear button.
 * @returns {void}
 */
export function initChatsPanel() {
  const chatsTbody = document.getElementById('chats-tbody');
  const btnRefresh = document.getElementById('btn-chat-refresh');
  const inpSearch = document.getElementById('inp-chat-search');
  const btnClear = document.getElementById('btn-clear-chats');

  if (chatsTbody) {
    chatsTbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete-chat-id]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-delete-chat-id'));
      if (!id) return;
      await adminFetch(`/api/chats/${id}`, { method: 'DELETE' });
      loadChatsTable();
    });
  }

  if (btnRefresh) btnRefresh.addEventListener('click', loadChatsTable);
  if (inpSearch) {
    inpSearch.addEventListener('input', () => {
      chatAdminState.page = 0;
      clearTimeout(window.__chatSearchTimer);
      window.__chatSearchTimer = setTimeout(loadChatsTable, SEARCH_DEBOUNCE_MS);
    });
  }
  if (btnClear) {
    btnClear.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ lịch sử chat PostgreSQL của bản Web?')) return;
      await adminFetch('/api/chats/clear', { method: 'POST' });
      chatAdminState.page = 0;
      loadChatsTable();
    });
  }

  initChatToolbarHandlers();
}

/**
 * Initializes tab, date-filter, and pagination button event handlers for the chat toolbar.
 */
function initChatToolbarHandlers() {
  const btnTabPeople = document.getElementById('btn-admin-chat-tab-people');
  const btnTabAll = document.getElementById('btn-admin-chat-tab-all');
  const selDate = document.getElementById('sel-chat-date-filter');
  const btnPrev = document.getElementById('btn-chat-prev');
  const btnNext = document.getElementById('btn-chat-next');

  if (btnTabPeople) {
    btnTabPeople.addEventListener('click', () => {
      chatAdminState.msgType = 'chat';
      chatAdminState.page = 0;
      setChatTabActive('btn-admin-chat-tab-people');
      loadChatsTable();
    });
  }
  if (btnTabAll) {
    btnTabAll.addEventListener('click', () => {
      chatAdminState.msgType = 'all';
      chatAdminState.page = 0;
      setChatTabActive('btn-admin-chat-tab-all');
      loadChatsTable();
    });
  }
  if (selDate) {
    selDate.addEventListener('change', () => {
      chatAdminState.dateFilter = selDate.value;
      chatAdminState.page = 0;
      loadChatsTable();
    });
  }
  if (btnPrev) {
    btnPrev.addEventListener('click', () => {
      if (chatAdminState.page > 0) {
        chatAdminState.page -= 1;
        loadChatsTable();
      }
    });
  }
  if (btnNext) {
    btnNext.addEventListener('click', () => {
      chatAdminState.page += 1;
      loadChatsTable();
    });
  }
}
