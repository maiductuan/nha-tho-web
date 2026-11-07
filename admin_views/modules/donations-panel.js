/**
 * @fileoverview Honor Boards & VietQR/Custom QR donation settings, manual donor
 * entry, donation moderation table, and debounced reload scheduler.
 */

import {
  DEFAULT_VIETQR_PREVIEW_AMOUNT,
  DONATIONS_QUERY_LIMIT,
  QR_PREVIEW_DEBOUNCE_MS,
  SEARCH_DEBOUNCE_MS,
  TABLE_RELOAD_DEBOUNCE_MS
} from './admin-config.js';
import { adminFetch } from './api-client.js';
import {
  escapeHtml,
  formatViDateTime,
  formatVnd,
  getInputValue,
  setInputValue,
  setSanitizedHtml,
  setTextById
} from './dom-utils.js';
import { adminState } from './state.js';

let donationsReloadTimer = null;

/**
 * Updates the topbar and inline donation statistics badges.
 */
export function updateDonationStatsBadges({
  pendingCount,
  approvedCount,
  totalApprovedAmount
} = {}) {
  const statPendingChip = document.getElementById('stat-pending-chip');
  if (pendingCount !== undefined) {
    const p = Math.max(0, Number(pendingCount) || 0);
    setTextById('stat-pending-donations', p);
    setTextById('don-stat-pending-inline', p);
    if (statPendingChip) statPendingChip.classList.toggle('has-pending', p > 0);
  }
  if (approvedCount !== undefined) {
    setTextById('don-stat-approved', Math.max(0, Number(approvedCount) || 0));
  }
  if (totalApprovedAmount !== undefined) {
    setTextById('don-stat-amount', formatVnd(totalApprovedAmount));
  }
}

/**
 * Resolves the QR preview image URL and descriptive mode note based on current form inputs.
 */
function resolveAdminQrPreviewState() {
  const settings = adminState.currentSettingsCache;
  const customQr = String(settings.donationCustomQrFile || '').trim();
  const bankId = getInputValue('cfg-don-bank-id', 'MB');
  const accNo = getInputValue('cfg-don-acc-no').replace(/\s+/g, '').trim();
  const accName = getInputValue('cfg-don-acc-name').trim();
  const prefix = getInputValue('cfg-don-prefix', 'CONGICH').trim() || 'CONGICH';

  if (customQr) {
    const cacheBust = encodeURIComponent(settings.donationCustomQrUpdatedAt || Date.now());
    return {
      previewUrl: `/api/donations/custom-qr?v=${cacheBust}`,
      modeNote: 'Đang hiển thị Ảnh Mã QR riêng bạn đã tải lên (ưu tiên hơn VietQR tự động).',
      hasCustomQr: true
    };
  }
  if (accNo) {
    const qrParams = new URLSearchParams();
    qrParams.set('amount', DEFAULT_VIETQR_PREVIEW_AMOUNT);
    qrParams.set('addInfo', prefix);
    if (accName) qrParams.set('accountName', accName);
    const encodedPair = `${encodeURIComponent(bankId)}-${encodeURIComponent(accNo)}`;
    return {
      previewUrl: `https://img.vietqr.io/image/${encodedPair}-compact2.png?${qrParams.toString()}`,
      modeNote:
        'Đang dùng VietQR tự động theo Ngân hàng & Số tài khoản ở trên (tự nhúng số tiền & mã nội dung).',
      hasCustomQr: false
    };
  }
  return {
    previewUrl: '',
    modeNote:
      'Nhập Số tài khoản ở trên để tự sinh mã VietQR động, hoặc tải ảnh Mã QR cố định từ app ngân hàng lên bên dưới:',
    hasCustomQr: false
  };
}

/**
 * Updates the QR image preview box and mode note in the Donations settings card.
 */
export function renderAdminQrPreview() {
  const previewImg = document.getElementById('admin-qr-preview-img');
  const previewEmpty = document.getElementById('admin-qr-preview-empty');
  const btnRemoveQr = document.getElementById('btn-remove-qr');
  if (!previewImg || !previewEmpty) return;

  const { previewUrl, modeNote, hasCustomQr } = resolveAdminQrPreviewState();
  if (btnRemoveQr) btnRemoveQr.classList.toggle('is-hidden', !hasCustomQr);
  setTextById('admin-qr-mode-note', modeNote);

  if (!previewUrl) {
    previewImg.removeAttribute('src');
    previewImg.classList.add('is-hidden');
    previewEmpty.classList.remove('is-hidden');
    previewEmpty.textContent = 'Chưa có STK / QR';
    return;
  }

  previewImg.onload = () => {
    previewImg.classList.remove('is-hidden');
    previewEmpty.classList.add('is-hidden');
  };
  previewImg.onerror = () => {
    previewImg.classList.add('is-hidden');
    previewEmpty.classList.remove('is-hidden');
    previewEmpty.textContent = 'Lỗi ảnh QR';
  };
  previewImg.src = previewUrl;
}

/**
 * Builds the HTML `<tr>` markup for a single donation record.
 */
function renderDonationRowHtml(row) {
  const timeStr = formatViDateTime(row.createdAt);
  const isPending = row.status !== 'approved';
  const statusBadge = isPending
    ? '<span class="status-pill is-pending">⏳ Chờ duyệt</span>'
    : '<span class="status-pill is-approved">✅ Đã lên bảng</span>';
  const approveBtn = isPending
    ? `<button type="button" class="btn-success" data-approve-don-id="${Number(row.id)}">✓ Duyệt</button>`
    : '';
  const codeHtml = row.transferCode
    ? `<span class="don-code-sub">${escapeHtml(row.transferCode)}</span>`
    : '';
  const conflictBadgeHtml = row.nameConflictWarning
    ? '<div style="margin-top:3px;font-size:11px;color:#ffbe6b" title="Tên trùng với nhà hảo tâm đã duyệt trước đó nhưng gửi từ phiên trình duyệt khác">⚠️ Trùng tên nhà hảo tâm khác phiên</div>'
    : '';
  const msgHtml = row.message
    ? `“${escapeHtml(row.message)}”`
    : '<span style="color:#8d785b">—</span>';

  return `
    <tr>
      <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(timeStr)}</td>
      <td><b>${escapeHtml(row.donorName)}</b>${conflictBadgeHtml}</td>
      <td style="white-space:nowrap"><b style="color:#ffe094">${escapeHtml(formatVnd(row.amount))}</b>${codeHtml}</td>
      <td class="don-msg-cell">${msgHtml}</td>
      <td>${statusBadge}</td>
      <td style="white-space:nowrap">
        <div style="display:flex;gap:6px;align-items:center">
          ${approveBtn}
          <button type="button" class="btn-danger btn-sm" data-delete-don-id="${Number(row.id)}" title="Xóa bản ghi">✕</button>
        </div>
      </td>
    </tr>
  `;
}

/**
 * Fetches and renders the donations moderation table from `/api/donations`.
 */
export async function loadDonationsTable() {
  const donationsTbody = document.getElementById('donations-tbody');
  if (!donationsTbody) return;

  const status = getInputValue('sel-don-filter', 'all');
  const q = getInputValue('inp-don-search').trim();

  try {
    const apiPath = `/api/donations?limit=${DONATIONS_QUERY_LIMIT}&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`;
    const res = await adminFetch(apiPath);
    const data = await res.json();
    if (!data || !data.ok) return;

    updateDonationStatsBadges({
      pendingCount: data.pendingCount,
      approvedCount: data.approvedCount,
      totalApprovedAmount: data.totalApprovedAmount
    });

    const rows = Array.isArray(data.rows) ? data.rows : [];
    if (!rows.length) {
      setSanitizedHtml(
        donationsTbody,
        '<tr><td colspan="6" class="empty-cell">Không có bản ghi Bảng Công Ích nào khớp bộ lọc</td></tr>'
      );
      return;
    }
    setSanitizedHtml(donationsTbody, rows.map(renderDonationRowHtml).join(''));
  } catch (_err) {
    // Ignore transient network errors during background table refresh.
  }
}

/**
 * Schedules a debounced reload of the donations table when the tab is visible.
 */
export function scheduleLoadDonationsTable(delayMs = TABLE_RELOAD_DEBOUNCE_MS) {
  if (document.hidden) {
    adminState.pendingHiddenReloads.donations = true;
    return;
  }
  if (donationsReloadTimer) return;
  donationsReloadTimer = setTimeout(() => {
    donationsReloadTimer = null;
    if (document.hidden) {
      adminState.pendingHiddenReloads.donations = true;
      return;
    }
    loadDonationsTable();
  }, delayMs);
}

/**
 * Uploads a custom static QR image via `/api/donations/qr-upload`.
 */
async function handleQrFileUpload(inpUploadQr, onSettingsUpdated) {
  const file = inpUploadQr.files && inpUploadQr.files[0];
  if (!file) return;
  setTextById('qr-upload-status', `⏳ Đang tải ảnh QR "${file.name}"...`);

  try {
    const buf = await file.arrayBuffer();
    const apiPath = `/api/donations/qr-upload?filename=${encodeURIComponent(file.name)}`;
    const res = await adminFetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'image/png' },
      body: buf
    });
    const data = await res.json();
    if (data && data.ok && data.settings) {
      onSettingsUpdated(data.settings);
      setTextById('qr-upload-status', '✅ Đã cập nhật ảnh Mã QR riêng thành công!');
    } else {
      const errMsg = (data && data.error) || 'Không thể tải ảnh QR';
      setTextById('qr-upload-status', `❌ Lỗi: ${errMsg}`);
    }
  } catch (err) {
    setTextById('qr-upload-status', `❌ Lỗi tải ảnh QR: ${err.message}`);
  }
  inpUploadQr.value = '';
}

/**
 * Removes the custom static QR image via `DELETE /api/donations/qr-upload`.
 */
async function handleRemoveCustomQr(onSettingsUpdated) {
  if (!confirm('Gỡ ảnh Mã QR riêng và quay lại dùng mã VietQR tự động theo Số tài khoản?')) return;
  try {
    const res = await adminFetch('/api/donations/qr-upload', { method: 'DELETE' });
    const data = await res.json();
    if (data && data.ok && data.settings) {
      onSettingsUpdated(data.settings);
      setTextById('qr-upload-status', '✅ Đã gỡ ảnh QR riêng, chuyển sang VietQR tự động.');
    }
  } catch (err) {
    setTextById('qr-upload-status', `❌ Lỗi: ${err.message}`);
  }
}

/**
 * Submits a manual donor entry from the Admin Dashboard to `/api/donations/manual`.
 */
async function handleAddManualDonation() {
  const donorName = getInputValue('inp-manual-don-name').trim();
  const amount = Math.round(Number(getInputValue('inp-manual-don-amount')) || 0);
  const message = getInputValue('inp-manual-don-msg').trim();
  const btnAdd = document.getElementById('btn-add-manual-don');

  if (!donorName) {
    setTextById('manual-don-feedback', '⚠️ Vui lòng nhập Tên ghi danh trước khi thêm.');
    const inpName = document.getElementById('inp-manual-don-name');
    if (inpName) inpName.focus();
    return;
  }

  if (btnAdd) btnAdd.disabled = true;
  setTextById('manual-don-feedback', '⏳ Đang ghi danh lên Bảng Công Ích 2 bên...');
  try {
    const res = await adminFetch('/api/donations/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ donorName, amount, message })
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setTextById('manual-don-feedback', `❌ ${(data && data.error) || 'Không thể thêm vinh danh'}`);
    } else {
      setInputValue('inp-manual-don-name', '');
      setInputValue('inp-manual-don-msg', '');
      setTextById(
        'manual-don-feedback',
        `✅ Đã ghi danh "${data.donation.donorName}" lên Bảng Công Ích 2 bên!`
      );
      await loadDonationsTable();
    }
  } catch (err) {
    setTextById('manual-don-feedback', `❌ Lỗi: ${err.message}`);
  } finally {
    if (btnAdd) btnAdd.disabled = false;
  }
}

/**
 * Handles click events on Approve and Delete buttons inside `#donations-tbody`.
 */
async function handleDonationsTableClick(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const approveBtn = target.closest('[data-approve-don-id]');
  if (approveBtn) {
    const id = Number(approveBtn.getAttribute('data-approve-don-id'));
    if (!id) return;
    approveBtn.disabled = true;
    approveBtn.textContent = '...';
    try {
      await adminFetch(`/api/donations/${id}/approve`, { method: 'POST' });
      await loadDonationsTable();
    } catch (_err) {
      approveBtn.disabled = false;
      approveBtn.textContent = '✓ Duyệt';
    }
    return;
  }

  const delBtn = target.closest('[data-delete-don-id]');
  if (delBtn) {
    const id = Number(delBtn.getAttribute('data-delete-don-id'));
    if (!id || !confirm('Xóa bản ghi Công Ích này khỏi danh sách?')) return;
    await adminFetch(`/api/donations/${id}`, { method: 'DELETE' });
    await loadDonationsTable();
  }
}

/**
 * Initializes all event listeners for the Honor Boards & QR Donations panel.
 */
export function initDonationsPanel(onSettingsUpdated) {
  bindQrConfigListeners(onSettingsUpdated);
  bindDonationsModerationListeners();
}

/**
 * Binds bank selector, QR live preview inputs, and custom QR upload/remove controls.
 */
function bindQrConfigListeners(onSettingsUpdated) {
  const cfgBankId = document.getElementById('cfg-don-bank-id');
  const inpUploadQr = document.getElementById('inp-upload-qr');
  const btnRemoveQr = document.getElementById('btn-remove-qr');

  if (cfgBankId) {
    cfgBankId.addEventListener('change', () => {
      const opt = cfgBankId.options[cfgBankId.selectedIndex];
      const suggestedName = opt && opt.getAttribute('data-name');
      if (suggestedName) setInputValue('cfg-don-bank-name', suggestedName);
      renderAdminQrPreview();
    });
  }
  ['cfg-don-acc-no', 'cfg-don-acc-name', 'cfg-don-prefix'].forEach((id) => {
    const inp = document.getElementById(id);
    if (!inp) return;
    inp.addEventListener('input', () => {
      clearTimeout(window.__adminQrPrevTimer);
      window.__adminQrPrevTimer = setTimeout(renderAdminQrPreview, QR_PREVIEW_DEBOUNCE_MS);
    });
  });

  if (inpUploadQr) {
    inpUploadQr.addEventListener('change', () =>
      handleQrFileUpload(inpUploadQr, onSettingsUpdated)
    );
  }
  if (btnRemoveQr) {
    btnRemoveQr.addEventListener('click', () => handleRemoveCustomQr(onSettingsUpdated));
  }
}

/**
 * Binds table moderation actions, manual entry button, filters, and bulk clear buttons.
 */
function bindDonationsModerationListeners() {
  const donationsTbody = document.getElementById('donations-tbody');
  const btnAddManual = document.getElementById('btn-add-manual-don');
  const btnRefresh = document.getElementById('btn-don-refresh');
  const selFilter = document.getElementById('sel-don-filter');
  const inpSearch = document.getElementById('inp-don-search');
  const btnClearPending = document.getElementById('btn-clear-pending-don');
  const btnClearAll = document.getElementById('btn-clear-all-don');

  if (donationsTbody) donationsTbody.addEventListener('click', handleDonationsTableClick);
  if (btnAddManual) btnAddManual.addEventListener('click', handleAddManualDonation);
  if (btnRefresh) btnRefresh.addEventListener('click', loadDonationsTable);
  if (selFilter) selFilter.addEventListener('change', loadDonationsTable);
  if (inpSearch) {
    inpSearch.addEventListener('input', () => {
      clearTimeout(window.__donSearchTimer);
      window.__donSearchTimer = setTimeout(loadDonationsTable, SEARCH_DEBOUNCE_MS);
    });
  }
  if (btnClearPending) {
    btnClearPending.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ các yêu cầu Công Ích đang ở trạng thái "Chờ duyệt"?')) return;
      await adminFetch('/api/donations/clear?mode=pending', { method: 'POST' });
      loadDonationsTable();
    });
  }
  if (btnClearAll) {
    btnClearAll.addEventListener('click', async () => {
      if (!confirm('CẢNH BÁO: Xóa TOÀN BỘ danh sách trên Bảng Công Ích 2 bên?')) return;
      await adminFetch('/api/donations/clear?mode=all', { method: 'POST' });
      loadDonationsTable();
    });
  }
}
