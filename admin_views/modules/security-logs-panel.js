/**
 * @fileoverview Server security logs & anomaly detection monitor, CSV export,
 * admin password rotation modal, and logout handler.
 */

import {
  MIN_ADMIN_PASSWORD_LEN,
  PWD_MODAL_CLOSE_DELAY_MS,
  SEARCH_DEBOUNCE_MS,
  SECURITY_LEVEL_BADGES,
  SECURITY_LOGS_QUERY_LIMIT,
  SECURITY_RELOAD_DEBOUNCE_MS
} from './admin-config.js';
import { adminFetch, redirectToLogin } from './api-client.js';
import {
  escapeHtml,
  formatViDateTime,
  getInputValue,
  setInputValue,
  setSanitizedHtml,
  setTextById
} from './dom-utils.js';
import { adminState } from './state.js';

let secLogsReloadTimer = null;

/**
 * Maps a raw log level or anomaly severity string to a styled HTML badge.
 * @param {string | undefined} rawLevel - Log level (`CRITICAL`, `ERROR`, `WARN`, `INFO`).
 * @returns {string} HTML badge snippet.
 */
function renderSecurityLevelBadge(rawLevel) {
  const lvl = String(rawLevel || 'INFO').toUpperCase();
  return SECURITY_LEVEL_BADGES[lvl] || SECURITY_LEVEL_BADGES.INFO;
}

/**
 * Updates the 24-hour anomaly counters and Node.js runtime RAM/event-loop cards.
 * @param {Record<string, any> | undefined} summary - Security 24h summary counts.
 * @param {Record<string, any> | undefined} runtime - Runtime memory and lag metrics.
 * @returns {void}
 */
function updateSecuritySummaryCards(summary, runtime) {
  if (summary) {
    setTextById('sec-stat-anomalies', summary.anomalies24hCount || 0);
    setTextById('sec-stat-critical', summary.critical24hCount || 0);
    setTextById('sec-stat-auth', summary.authBlocks24hCount || 0);
    setTextById('sec-stat-ratelimit', summary.rateLimits24hCount || 0);
  }
  if (runtime) {
    setTextById('sec-stat-ram', `${runtime.rssMb || 0} MB`);
    setTextById('sec-stat-lag', `${runtime.eventLoopLagMs || 0} ms`);
  }
}

/**
 * Builds the HTML `<tr>` markup for a single security log or anomaly record.
 * @param {Record<string, any>} row - Security log entry.
 * @returns {string} Escaped table row HTML string.
 */
function renderSecurityLogRowHtml(row) {
  const timeStr = formatViDateTime(Number(row.ts) || Date.now());
  const badge = renderSecurityLevelBadge(row.severity || row.level);
  const code = row.ruleId || row.event || row.category || 'event';
  const cat = row.category || (row.ruleId ? 'anomaly' : 'system');
  const ipPart = row.ip ? `<span style="color:#ffd27d">IP: ${escapeHtml(row.ip)}</span>` : '';
  const actorPart = row.actor
    ? `<div style="font-size:11px;color:#b8c7dc">${escapeHtml(row.actor)}</div>`
    : '';
  const ipActor =
    [ipPart, actorPart].filter(Boolean).join('') || '<span style="color:#778899">—</span>';
  const detailText = row.title
    ? `<b style="color:#ffe5a3">${escapeHtml(row.title)}</b> — ${escapeHtml(row.message || '')}`
    : escapeHtml(row.message || '');

  return `
    <tr>
      <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(timeStr)}</td>
      <td style="white-space:nowrap">${badge}</td>
      <td style="white-space:nowrap">
        <b style="color:#f5deb3">${escapeHtml(code)}</b>
        <div style="font-size:11px;color:#9aabbf">${escapeHtml(cat)}</div>
      </td>
      <td style="white-space:nowrap">${ipActor}</td>
      <td class="don-msg-cell">${detailText}</td>
    </tr>
  `;
}

/**
 * Fetches and renders the security logs and anomaly detection table.
 * @returns {Promise<void>}
 */
export async function loadSecurityLogsTable() {
  const securityLogsTbody = document.getElementById('security-logs-tbody');
  if (!securityLogsTbody) return;

  const mode = getInputValue('sel-sec-mode', 'all');
  const level = getInputValue('sel-sec-level', 'all');
  const q = getInputValue('inp-sec-search').trim();
  const btnExport = document.getElementById('btn-sec-export');

  if (btnExport) {
    btnExport.href = `/api/admin/security-logs/export.csv?mode=${encodeURIComponent(mode)}`;
  }

  try {
    const apiPath = `/api/admin/security-logs?mode=${encodeURIComponent(mode)}&level=${encodeURIComponent(level)}&q=${encodeURIComponent(q)}&limit=${SECURITY_LOGS_QUERY_LIMIT}`;
    const res = await adminFetch(apiPath);
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.ok) return;

    updateSecuritySummaryCards(data.summary, data.runtime);
    const rows = Array.isArray(data.rows) ? data.rows : [];
    if (!rows.length) {
      setSanitizedHtml(
        securityLogsTbody,
        '<tr><td colspan="5" class="empty-cell">Không có cảnh báo hoặc nhật ký nào khớp bộ lọc</td></tr>'
      );
      return;
    }
    setSanitizedHtml(securityLogsTbody, rows.map(renderSecurityLogRowHtml).join(''));
  } catch (_err) {
    // Ignore transient network errors during background security log refresh.
  }
}

/**
 * Schedules a debounced reload of the security logs table when the tab is visible.
 * @param {number} [delayMs=600] - Debounce delay in milliseconds.
 * @returns {void}
 */
export function scheduleLoadSecurityLogsTable(delayMs = SECURITY_RELOAD_DEBOUNCE_MS) {
  if (document.hidden) return;
  if (secLogsReloadTimer) return;
  secLogsReloadTimer = setTimeout(() => {
    secLogsReloadTimer = null;
    loadSecurityLogsTable();
  }, delayMs);
}

/**
 * Displays a status message inside the Change Password modal alert box.
 * @param {string} msg - Alert message text.
 * @param {boolean} [isSuccess=false] - Whether to style as success or error.
 * @returns {void}
 */
function showPwdAlert(msg, isSuccess = false) {
  const pwdAlert = document.getElementById('pwd-alert');
  if (!pwdAlert) return;
  pwdAlert.textContent = msg;
  pwdAlert.className = `alert-box is-visible ${isSuccess ? 'alert-success' : 'alert-error'}`;
}

/**
 * Closes the Change Password modal and clears sensitive password inputs.
 * @returns {void}
 */
function closePwdModal() {
  const pwdModal = document.getElementById('pwd-modal');
  const pwdAlert = document.getElementById('pwd-alert');
  if (pwdModal) {
    pwdModal.classList.remove('is-open');
    pwdModal.setAttribute('aria-hidden', 'true');
  }
  if (pwdAlert) pwdAlert.className = 'alert-box';
  setInputValue('inp-cur-pwd', '');
  setInputValue('inp-new-pwd', '');
  setInputValue('inp-confirm-pwd', '');
}

/**
 * Applies updated CSRF token, username display, and reconnects Socket.IO after password rotation.
 * @param {Record<string, any>} data - Response payload from `/api/admin/change-password`.
 * @param {() => void} onReconnectSocket - Callback to reconnect the Admin Socket.IO client.
 * @returns {void}
 */
function applyRotatedAdminCredentials(data, onReconnectSocket) {
  adminState.csrfToken = data.csrfToken || adminState.csrfToken;
  if (data.user) {
    adminState.currentAdminUser = data.user;
    setTextById('admin-username', data.user.username);
  }
  if (adminState.socket) {
    try {
      adminState.socket.removeAllListeners('admin:unauthorized');
      adminState.socket.disconnect();
    } catch (_err) {
      // Ignore socket cleanup errors during credential rotation.
    }
  }
  adminState.isRotatingOwnPassword = false;
  if (typeof onReconnectSocket === 'function') {
    onReconnectSocket();
  }
}

/**
 * Updates the submit button state in the Change Password modal.
 * @param {boolean} isLoading - Whether a password change request is in progress.
 * @returns {void}
 */
function setPwdSubmitLoading(isLoading) {
  const btnSubmitPwd = document.getElementById('btn-submit-pwd');
  if (!btnSubmitPwd) return;
  btnSubmitPwd.disabled = isLoading;
  btnSubmitPwd.textContent = isLoading ? '⏳ Đang lưu...' : '💾 Cập Nhật Bảo Mật';
}

/**
 * Handles submission of the Change Admin Password form.
 * @param {SubmitEvent} event - Form submit event.
 * @param {() => void} onReconnectSocket - Callback to reconnect the Admin Socket.IO client.
 * @returns {Promise<void>}
 */
async function handlePwdFormSubmit(event, onReconnectSocket) {
  event.preventDefault();
  const pwdAlert = document.getElementById('pwd-alert');
  if (pwdAlert) pwdAlert.className = 'alert-box';

  const newUsername = getInputValue('inp-new-username').trim();
  const currentPassword = getInputValue('inp-cur-pwd');
  const newPassword = getInputValue('inp-new-pwd');
  const confirmPassword = getInputValue('inp-confirm-pwd');

  if (newPassword.length < MIN_ADMIN_PASSWORD_LEN) {
    showPwdAlert('Mật khẩu mới phải có ít nhất 8 ký tự.');
    return;
  }
  if (newPassword !== confirmPassword) {
    showPwdAlert('Xác nhận mật khẩu mới không trùng khớp.');
    return;
  }

  setPwdSubmitLoading(true);
  adminState.isRotatingOwnPassword = true;
  try {
    const res = await adminFetch('/api/admin/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newUsername, currentPassword, newPassword })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      adminState.isRotatingOwnPassword = false;
      showPwdAlert(data.error || 'Không thể đổi mật khẩu.');
      return;
    }

    applyRotatedAdminCredentials(data, onReconnectSocket);
    showPwdAlert('✅ Đã cập nhật thông tin mật khẩu Admin thành công!', true);
    setTimeout(closePwdModal, PWD_MODAL_CLOSE_DELAY_MS);
  } catch (err) {
    adminState.isRotatingOwnPassword = false;
    showPwdAlert(`Lỗi kết nối: ${err.message || err}`);
  } finally {
    setPwdSubmitLoading(false);
  }
}

/**
 * Opens the Change Password modal and pre-fills the current admin username.
 * @returns {void}
 */
function openPwdModal() {
  const pwdModal = document.getElementById('pwd-modal');
  const pwdAlert = document.getElementById('pwd-alert');
  const inpCurPwd = document.getElementById('inp-cur-pwd');
  if (!pwdModal) return;

  const userObj = adminState.currentAdminUser;
  setInputValue('inp-new-username', (userObj && userObj.username) || 'admin');
  if (pwdAlert) pwdAlert.className = 'alert-box';
  pwdModal.classList.add('is-open');
  pwdModal.setAttribute('aria-hidden', 'false');
  if (inpCurPwd) inpCurPwd.focus();
}

/**
 * Binds topbar Logout and Change Password modal listeners.
 * @param {() => void} onReconnectSocket - Callback to reconnect the Admin Socket.IO client.
 * @returns {void}
 */
function initPasswordAndLogoutControls(onReconnectSocket) {
  const btnLogout = document.getElementById('btn-logout');
  const pwdModal = document.getElementById('pwd-modal');
  const btnOpenPwdModal = document.getElementById('btn-open-pwd-modal');
  const btnClosePwdModal = document.getElementById('btn-close-pwd-modal');
  const btnCancelPwd = document.getElementById('btn-cancel-pwd');
  const pwdForm = document.getElementById('pwd-form');

  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      if (!confirm('Bạn có chắc muốn đăng xuất khỏi Bảng Điều Khiển Admin?')) return;
      try {
        await adminFetch('/api/admin/logout', { method: 'POST' });
      } catch (_err) {
        // Proceed with local redirect even if logout request fails.
      }
      redirectToLogin(false);
    });
  }

  if (btnOpenPwdModal) btnOpenPwdModal.addEventListener('click', openPwdModal);
  if (btnClosePwdModal) btnClosePwdModal.addEventListener('click', closePwdModal);
  if (btnCancelPwd) btnCancelPwd.addEventListener('click', closePwdModal);
  if (pwdModal) {
    pwdModal.addEventListener('click', (e) => {
      if (e.target === pwdModal) closePwdModal();
    });
  }
  if (pwdForm) {
    pwdForm.addEventListener('submit', (e) => handlePwdFormSubmit(e, onReconnectSocket));
  }
}

/**
 * Binds bulk log clear buttons and the simulated anomaly test alert button.
 * @returns {void}
 */
function bindSecurityActionButtons() {
  const btnClearAnomalies = document.getElementById('btn-sec-clear-anomalies');
  const btnClearAll = document.getElementById('btn-sec-clear-all');
  const btnTestAlert = document.getElementById('btn-sec-test-alert');

  if (btnClearAnomalies) {
    btnClearAnomalies.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ danh sách Cảnh báo Bất thường hiện tại?')) return;
      await adminFetch('/api/admin/security-logs/clear?mode=anomalies', { method: 'POST' });
      loadSecurityLogsTable();
    });
  }
  if (btnClearAll) {
    btnClearAll.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ Nhật ký Bảo mật & Hệ thống (server.jsonl + anomalies.jsonl)?')) {
        return;
      }
      await adminFetch('/api/admin/security-logs/clear?mode=all', { method: 'POST' });
      loadSecurityLogsTable();
    });
  }
  if (btnTestAlert) {
    btnTestAlert.addEventListener('click', async () => {
      btnTestAlert.disabled = true;
      try {
        await adminFetch('/api/admin/security-logs/test-alert', { method: 'POST' });
        await loadSecurityLogsTable();
      } catch (_err) {
        // Ignore test alert trigger errors.
      } finally {
        btnTestAlert.disabled = false;
      }
    });
  }
}

/**
 * Initializes security log filters, clear buttons, test alert button, and password modal.
 * @param {() => void} onReconnectSocket - Callback to reconnect the Admin Socket.IO client.
 * @returns {void}
 */
export function initSecurityLogsPanel(onReconnectSocket) {
  initPasswordAndLogoutControls(onReconnectSocket);
  bindSecurityActionButtons();

  const btnRefresh = document.getElementById('btn-sec-refresh');
  const selMode = document.getElementById('sel-sec-mode');
  const selLevel = document.getElementById('sel-sec-level');
  const inpSearch = document.getElementById('inp-sec-search');

  if (btnRefresh) btnRefresh.addEventListener('click', loadSecurityLogsTable);
  if (selMode) selMode.addEventListener('change', loadSecurityLogsTable);
  if (selLevel) selLevel.addEventListener('change', loadSecurityLogsTable);
  if (inpSearch) {
    inpSearch.addEventListener('input', () => {
      clearTimeout(window.__secSearchTimer);
      window.__secSearchTimer = setTimeout(loadSecurityLogsTable, SEARCH_DEBOUNCE_MS);
    });
  }
}
