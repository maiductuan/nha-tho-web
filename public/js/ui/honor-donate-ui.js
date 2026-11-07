/**
 * Two-Sided Honor / Charity Boards (2D Side Panels + 3D Golden Sanctuary Boards),
 * Full-Screen Paginated Honor Board Modal, and VietQR / Bank Transfer Donation Modal.
 *
 * Key responsibilities:
 * - Synchronizes visibility and collapse states of the Left ("Bảng Vàng Top Công Ích")
 *   and Right ("Công Ích Gần Đây") 2D HUD side panels, enforcing mobile mutual exclusion
 *   with Fellowship Chat.
 * - Renders paginated donor cards for both the 2D side panels and the full-screen
 *   Honor Board Modal, and updates the 3D golden boards inside the Cathedral via
 *   `state.cathedral.updateDonationBoards`.
 * - Refreshes dynamic VietQR / custom QR images and bank transfer labels inside the
 *   Donation Modal.
 * - Validates and submits parish charity donations via `player:submitDonation`.
 *
 * Architectural notes:
 * - Uses `HB_CARD_STYLES` and `HBM_CARD_STYLES` descriptor objects in `createHonorDonorCard`
 *   to share DOM construction between the 2D side panels and the full-screen Honor Board Modal.
 * - Delegates pure formatting, ASCII bank memo normalization, and VietQR URL construction to
 *   `../core/profile-storage.js`.
 *
 * @module public/js/ui/honor-donate-ui
 */

import { STORAGE_KEYS, PROFILE_LIMITS, UI_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { state, actions } from '../core/app-state.js';
import {
  dom, isDonateModalOpen, isHonorBoardModalOpen, isMobileUiViewport, showCenterToast
} from '../core/dom-registry.js';
import {
  writeStorageItem, formatVndDisplay, clampPageOffset, normalizeLeftBoardTitle,
  normalizeRightBoardTitle, computeDonateTransferCode, buildDonateVietQrUrl,
  copyTextWithButtonFeedback, renderHonorListItems
} from '../core/profile-storage.js';

const MAX_TOP_DONATIONS_2D = UI_CONFIG.DONATION_TOP_PAGE_2D || 5;
const MAX_RECENT_DONATIONS_2D = UI_CONFIG.DONATION_RECENT_PAGE_2D || 4;
const MAX_MODAL_DONATIONS_PAGE = UI_CONFIG.DONATION_MODAL_PAGE || 5;
const MAX_3D_BOARD_ITEMS = UI_CONFIG.DONATION_3D_BOARD_LIMIT || 5;
const MIN_DONOR_NAME_LEN = 2;
const MAX_DONOR_NAME_LEN = PROFILE_LIMITS.MAX_DONOR_NAME_LEN || 28;
const URL_SPAM_REGEX = /https?:\/\/|www\.|\.(com|net|org|vn|io|me|xyz|club|shop|bet|vip)\b/i;

/** Toggles visibility and collapsed classes on a single 2D side honor board wrapper. */
function syncSideBoardWrap(wrapEl, boardEl, expandBtn, showBoards, collapsed) {
  wrapEl?.classList.toggle('is-hidden', !showBoards);
  wrapEl?.classList.toggle('is-expanded', showBoards && !collapsed);
  boardEl?.classList.toggle('is-hidden', collapsed);
  expandBtn?.classList.toggle('is-hidden', !collapsed);
}

/** Synchronizes visibility of 2D side honor boards and top/dock honor buttons. */
export function syncHonorBoardsVisibility() {
  document.body.classList.toggle('is-chat-minimized', Boolean(state.isChatMinimized));
  const enabled = state.lastServerSettings.donationEnabled !== false;
  dom.btnActDonate?.classList.toggle('is-hidden', !enabled);
  dom.btnDockHonor?.classList.toggle('is-hidden', !enabled);
  dom.btnTopHonorPill?.classList.toggle('is-hidden', !enabled);
  dom.btnToggleSideBoards?.classList.toggle('is-hidden', !enabled);
  dom.btnToggleSideBoards?.classList.toggle('is-active', Boolean(state.sideBoardsPinned && enabled));

  const showBoards = state.hasJoined && enabled && state.sideBoardsPinned;
  syncSideBoardWrap(dom.honorSideLeftWrap, dom.honorSideLeft, dom.btnExpandHonorLeft, showBoards, state.honorLeftCollapsed);
  syncSideBoardWrap(dom.honorSideRightWrap, dom.honorSideRight, dom.btnExpandHonorRight, showBoards, state.honorRightCollapsed);
}

/** Collapses or expands one of the 2D side honor boards ('left' or 'right'). */
export function setHonorBoardCollapsed(side, collapsed) {
  const nextCollapsed = Boolean(collapsed);
  const isLeft = side === 'left';
  if (isLeft) state.honorLeftCollapsed = nextCollapsed;
  else state.honorRightCollapsed = nextCollapsed;

  if (!isMobileUiViewport()) {
    writeStorageItem(isLeft ? STORAGE_KEYS.HONOR_LEFT_COLLAPSED : STORAGE_KEYS.HONOR_RIGHT_COLLAPSED, nextCollapsed ? '1' : '0');
  } else if (!nextCollapsed) {
    // Mutual exclusion on mobile: opening one Honor Board collapses the other & minimizes Chat
    if (isLeft) state.honorRightCollapsed = true;
    else state.honorLeftCollapsed = true;
    if (state.hasJoined && !state.isChatMinimized) {
      state.isChatMinimized = true;
      dom.chatPanel?.classList.add('is-hidden');
      dom.btnChatFab?.classList.remove('is-active');
    }
  }
  syncHonorBoardsVisibility();
  actions.updateTouchJoystickVisibility?.();
}

/**
 * Updates the Honor Board Modal header summary subtitle, item counts,
 * and active tab aria attributes.
 */
function syncHonorModalHeaderAndTabs(topList, recentList, showAmount, isTopTab) {
  if (dom.tabHbmTopLabel) dom.tabHbmTopLabel.textContent = normalizeLeftBoardTitle(state.lastServerSettings.donationTitleLeft);
  if (dom.tabHbmRecentLabel) dom.tabHbmRecentLabel.textContent = normalizeRightBoardTitle(state.lastServerSettings.donationTitleRight);
  if (dom.tabHbmTopCount) dom.tabHbmTopCount.textContent = String(topList.length);
  if (dom.tabHbmRecentCount) dom.tabHbmRecentCount.textContent = String(recentList.length);

  const totalCount = Number(state.currentDonations.totalApprovedCount) || 0;
  const totalAmount = Number(state.currentDonations.totalApprovedAmount) || 0;
  if (dom.hbmSummarySub) {
    dom.hbmSummarySub.textContent = totalCount > 0
      ? showAmount && totalAmount > 0
        ? `Đã vinh danh ${totalCount} lượt đóng góp (Tổng cộng ${formatVndDisplay(totalAmount)})`
        : `Đã vinh danh ${totalCount} lượt đóng góp Công Ích Nhà Thờ`
      : 'Vinh danh những tấm lòng đóng góp để duy trì server cho Nhà Thờ và ủng hộ tác giả.';
  }
  dom.tabHbmTop?.classList.toggle('is-active', isTopTab);
  dom.tabHbmTop?.setAttribute('aria-selected', isTopTab ? 'true' : 'false');
  dom.tabHbmRecent?.classList.toggle('is-active', !isTopTab);
  dom.tabHbmRecent?.setAttribute('aria-selected', !isTopTab ? 'true' : 'false');
}

/** Renders the full-screen Honor Board Modal tabs, summary header, list, and pagination footer. */
export function renderHonorBoardModal() {
  if (!dom.honorBoardModal) return;
  const showAmount = state.lastServerSettings.donationShowAmount !== false;
  const topList = state.currentDonations.topDonations || [];
  const recentList = state.currentDonations.recentDonations || [];
  const isTopTab = state.honorModalTab === 'top';

  syncHonorModalHeaderAndTabs(topList, recentList, showAmount, isTopTab);

  const activeItems = isTopTab ? topList : recentList;
  if (isTopTab) state.honorModalTopOffset = clampPageOffset(state.honorModalTopOffset, activeItems.length, MAX_MODAL_DONATIONS_PAGE);
  else state.honorModalRecentOffset = clampPageOffset(state.honorModalRecentOffset, activeItems.length, MAX_MODAL_DONATIONS_PAGE);
  const offset = isTopTab ? state.honorModalTopOffset : state.honorModalRecentOffset;

  renderHonorListItems(dom.hbmList, activeItems, {
    isTopMode: isTopTab, showAmount, offset, maxItems: MAX_MODAL_DONATIONS_PAGE, isModal: true
  });

  const totalPages = Math.max(1, Math.ceil(activeItems.length / MAX_MODAL_DONATIONS_PAGE));
  const curPage = Math.floor(offset / MAX_MODAL_DONATIONS_PAGE) + 1;
  if (dom.hbmPageInfo) {
    dom.hbmPageInfo.textContent = activeItems.length === 0
      ? 'Chưa có mục nào'
      : `Hiển thị ${offset + 1}–${Math.min(activeItems.length, offset + MAX_MODAL_DONATIONS_PAGE)} / ${activeItems.length} • Trang ${curPage}/${totalPages}`;
  }
  if (dom.btnHbmUp) dom.btnHbmUp.disabled = offset <= 0;
  if (dom.btnHbmDown) dom.btnHbmDown.disabled = offset + MAX_MODAL_DONATIONS_PAGE >= activeItems.length;
}

/** Switches the active tab ('top' or 'recent') inside the Honor Board Modal. */
export function setHonorModalTab(tab) {
  state.honorModalTab = tab === 'top' ? 'top' : 'recent';
  renderHonorBoardModal();
}

/** Steps the Honor Board Modal pagination forward (`+1`) or backward (`-1`). */
export function stepHonorModalPage(dir) {
  const isTopTab = state.honorModalTab === 'top';
  const list = (isTopTab ? state.currentDonations.topDonations : state.currentDonations.recentDonations) || [];
  if (list.length <= MAX_MODAL_DONATIONS_PAGE) return;
  const key = isTopTab ? 'honorModalTopOffset' : 'honorModalRecentOffset';
  state[key] = clampPageOffset(state[key] + dir * MAX_MODAL_DONATIONS_PAGE, list.length, MAX_MODAL_DONATIONS_PAGE);
  renderHonorBoardModal();
}

/** Opens the full-screen Honor Board Modal on the specified tab ('recent' or 'top'). */
export function openHonorBoardModal(initialTab = 'recent') {
  if (!state.hasJoined || !dom.honorBoardModal || actions.guardBlockedWhileInConfessional?.()) return;
  if (state.lastServerSettings.donationEnabled === false) return void showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
  if (isDonateModalOpen()) closeDonateModal();
  state.keysDown.clear();
  state.honorModalTab = initialTab === 'top' ? 'top' : 'recent';
  renderHonorBoardModal();
  dom.honorBoardModal.classList.remove('is-hidden');
}

/** Closes the full-screen Honor Board Modal. */
export function closeHonorBoardModal() {
  dom.honorBoardModal?.classList.add('is-hidden');
}

/** Steps the 2D side honor board pagination offset ('left' or 'right'). */
function stepHonorSideOffset(side, dir) {
  const isLeft = side === 'left';
  const list = (isLeft ? state.currentDonations.topDonations : state.currentDonations.recentDonations) || [];
  const pageSize = isLeft ? MAX_TOP_DONATIONS_2D : MAX_RECENT_DONATIONS_2D;
  if (list.length <= pageSize) return;
  const key = isLeft ? 'honorTopOffset2d' : 'honorRecentOffset2d';
  state[key] = clampPageOffset(state[key] + dir * pageSize, list.length, pageSize);
  renderHonorBoards();
}

/** Updates a 2D side board pager range label and up/down button disabled states. */
function syncSidePagerDom(rangeEl, upBtn, downBtn, offset, pageSize, total) {
  if (rangeEl) rangeEl.textContent = total === 0 ? 'Chưa có' : `${offset + 1}–${Math.min(total, offset + pageSize)} / ${total}`;
  if (upBtn) upBtn.disabled = offset <= 0;
  if (downBtn) downBtn.disabled = offset + pageSize >= total;
}

/** Renders both 2D side honor boards, the 3D golden boards, and refreshes the modal if open. */
export function renderHonorBoards() {
  const titleLeft = normalizeLeftBoardTitle(state.lastServerSettings.donationTitleLeft);
  const titleRight = normalizeRightBoardTitle(state.lastServerSettings.donationTitleRight);
  const showAmount = state.lastServerSettings.donationShowAmount !== false;
  const topList = state.currentDonations.topDonations || [];
  const recentList = state.currentDonations.recentDonations || [];

  if (dom.hbTitleLeft) dom.hbTitleLeft.textContent = titleLeft;
  if (dom.hbTitleRight) dom.hbTitleRight.textContent = titleRight;

  state.honorTopOffset2d = clampPageOffset(state.honorTopOffset2d, topList.length, MAX_TOP_DONATIONS_2D);
  state.honorRecentOffset2d = clampPageOffset(state.honorRecentOffset2d, recentList.length, MAX_RECENT_DONATIONS_2D);

  renderHonorListItems(dom.honorListLeft, topList, { isTopMode: true, showAmount, offset: state.honorTopOffset2d, maxItems: MAX_TOP_DONATIONS_2D });
  renderHonorListItems(dom.honorListRight, recentList, { isTopMode: false, showAmount, offset: state.honorRecentOffset2d, maxItems: MAX_RECENT_DONATIONS_2D });

  if (dom.hbLeftPager) {
    dom.hbLeftPager.classList.toggle('is-hidden', topList.length <= MAX_TOP_DONATIONS_2D);
    syncSidePagerDom(dom.hbLeftRange, dom.btnHbLeftUp, dom.btnHbLeftDown, state.honorTopOffset2d, MAX_TOP_DONATIONS_2D, topList.length);
  }
  if (dom.hbRightPager) {
    syncSidePagerDom(dom.hbRightRange, dom.btnHbRightUp, dom.btnHbRightDown, state.honorRecentOffset2d, MAX_RECENT_DONATIONS_2D, recentList.length);
  }
  if (isHonorBoardModalOpen()) renderHonorBoardModal();

  state.cathedral?.updateDonationBoards({
    topDonations: topList.slice(0, MAX_3D_BOARD_ITEMS),
    recentDonations: recentList.slice(0, MAX_3D_BOARD_ITEMS),
    totalApprovedCount: state.currentDonations.totalApprovedCount || 0,
    settings: { ...state.lastServerSettings, donationTitleLeft: titleLeft, donationTitleRight: titleRight }
  });
  syncHonorBoardsVisibility();
}

/** Returns the configured maximum donation message character length (`30..120`). */
function getMaxDonationMsgLen() {
  const configured = Number(state.lastServerSettings.donationMaxMsgLen) || UI_CONFIG.DONATION_MSG_DEFAULT_MAX_LEN;
  return Math.max(UI_CONFIG.DONATION_MSG_MIN_MAX_LEN, Math.min(UI_CONFIG.DONATION_MSG_CAP_MAX_LEN, configured));
}

/** Updates the character counter for the donation message input field. */
export function updateDonMsgCounter() {
  if (!dom.inpDonMessage || !dom.donMsgCounter) return;
  const maxLen = getMaxDonationMsgLen();
  dom.inpDonMessage.maxLength = maxLen;
  const cleaned = String(dom.inpDonMessage.value || '').replace(/[\r\n\t]+/g, ' ');
  const chars = Array.from(cleaned);
  const sliced = chars.length > maxLen ? chars.slice(0, maxLen).join('') : cleaned;
  if (dom.inpDonMessage.value !== sliced) dom.inpDonMessage.value = sliced;

  const len = Math.min(chars.length, maxLen);
  dom.donMsgCounter.textContent = `${len}/${maxLen} ký tự`;
  dom.donMsgCounter.classList.toggle('is-at-limit', len >= maxLen);
  dom.donMsgCounter.classList.toggle('is-near-limit', len >= Math.max(1, maxLen - UI_CONFIG.DONATION_MSG_NEAR_LIMIT_DELTA) && len < maxLen);
}

/** Updates the inline feedback banner inside the VietQR donation modal. */
export function setDonateFeedback(msg, type = 'error') {
  if (!dom.donateFeedbackEl) return;
  dom.donateFeedbackEl.textContent = msg || '';
  dom.donateFeedbackEl.classList.toggle('is-hidden', !msg);
  dom.donateFeedbackEl.classList.toggle('is-error', Boolean(msg) && type === 'error');
  dom.donateFeedbackEl.classList.toggle('is-success', Boolean(msg) && type === 'success');
}

/** Highlights the quick-amount chip matching the current donation amount input. */
function syncAmountChipSelection() {
  if (!dom.inpDonAmount) return;
  const val = Math.round(Number(dom.inpDonAmount.value) || 0);
  document.querySelectorAll('.amt-chip').forEach((chip) => {
    chip.classList.toggle('is-selected', Number(chip.getAttribute('data-amt')) === val);
  });
}

/** Updates the bank name, account holder, account number, and transfer code labels. */
export function updateDonateBankTextLabels() {
  const bankName = String(state.lastServerSettings.donationBankName || state.lastServerSettings.donationBankId || 'MB Bank').trim();
  const accName = String(state.lastServerSettings.donationAccountName || 'NHA THO BINH AN').trim();
  const accNo = String(state.lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();

  if (dom.donBankNameEl) dom.donBankNameEl.textContent = bankName || 'Chưa cấu hình';
  if (dom.donAccNameEl) dom.donAccNameEl.textContent = accName || 'Chưa cấu hình';
  if (dom.donAccNoEl) dom.donAccNoEl.textContent = accNo || 'Chưa cập nhật';
  dom.btnCopyAcc?.classList.toggle('is-hidden', !accNo);
  if (dom.donTransferCodeEl) dom.donTransferCodeEl.textContent = computeDonateTransferCode();
  if (dom.donateApprovalNoteEl) {
    dom.donateApprovalNoteEl.textContent = state.lastServerSettings.donationAutoApprove
      ? UI_MESSAGES.DONATE_AUTO_NOTE
      : UI_MESSAGES.DONATE_MANUAL_NOTE;
  }
}

/** Immediately refreshes the VietQR image or custom QR image inside the Donation Modal. */
export function refreshDonateQrImageImmediate() {
  updateDonateBankTextLabels();
  if (!dom.donateQrImg || !dom.donateQrPlaceholder) return;
  const qrUrl = buildDonateVietQrUrl();
  if (!qrUrl) {
    dom.donateQrImg.dataset.currentSrc = '';
    dom.donateQrImg.removeAttribute('src');
    dom.donateQrImg.classList.add('is-hidden');
    dom.donateQrPlaceholder.classList.remove('is-hidden');
    if (dom.donateQrPlaceholderText) {
      dom.donateQrPlaceholderText.textContent = 'Đang chờ Admin cập nhật Số tài khoản hoặc tải ảnh Mã QR trong trang Quản trị (/admin)';
    }
    return;
  }
  if (dom.donateQrImg.dataset.currentSrc !== qrUrl) {
    dom.donateQrImg.dataset.currentSrc = qrUrl;
    dom.donateQrImg.src = qrUrl;
  }
}

/** Debounces VietQR image regeneration while the user types their name or amount. */
function scheduleDonateQrRefresh() {
  updateDonateBankTextLabels();
  if (state.qrDebounceTimer) clearTimeout(state.qrDebounceTimer);
  state.qrDebounceTimer = setTimeout(() => {
    if (isDonateModalOpen()) refreshDonateQrImageImmediate();
  }, UI_CONFIG.DONATION_QR_DEBOUNCE_MS);
}

/** Opens the VietQR / Bank Transfer Donation Modal. */
export function openDonateModal() {
  if (!state.hasJoined || !dom.donateModal || actions.guardBlockedWhileInConfessional?.()) return;
  if (state.lastServerSettings.donationEnabled === false) return void showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
  state.keysDown.clear();
  setDonateFeedback('');
  if (dom.inpDonName && !dom.inpDonName.value.trim() && state.myProfile?.nickname) {
    dom.inpDonName.value = state.myProfile.nickname.slice(0, MAX_DONOR_NAME_LEN);
  }
  updateDonMsgCounter();
  syncAmountChipSelection();
  refreshDonateQrImageImmediate();
  dom.donateModal.classList.remove('is-hidden');
}

/** Closes the VietQR / Bank Transfer Donation Modal. */
export function closeDonateModal() {
  if (!dom.donateModal) return;
  if (state.qrDebounceTimer) {
    clearTimeout(state.qrDebounceTimer);
    state.qrDebounceTimer = null;
  }
  dom.donateModal.classList.add('is-hidden');
}

/** Validates donor name, amount, and message fields before submitting a donation. */
function validateDonateFormInputs() {
  const donorName = String(dom.inpDonName?.value || '').replace(/\s+/g, ' ').trim();
  const amount = Math.round(Number(dom.inpDonAmount?.value) || 0);
  const maxLen = getMaxDonationMsgLen();
  const message = String(dom.inpDonMessage?.value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  const fail = (el, msg) => (setDonateFeedback(msg, 'error'), el?.focus(), null);

  if (donorName.length < MIN_DONOR_NAME_LEN || donorName.length > MAX_DONOR_NAME_LEN) return fail(dom.inpDonName, UI_MESSAGES.DONATE_NAME_LEN_ERR);
  if (!Number.isFinite(amount) || amount < UI_CONFIG.DONATION_MIN_VND || amount > UI_CONFIG.DONATION_MAX_VND) return fail(dom.inpDonAmount, UI_MESSAGES.DONATE_AMT_RANGE_ERR);
  if (Array.from(message).length > maxLen) return fail(dom.inpDonMessage, `Lời nhắn tối đa ${maxLen} ký tự để tránh spam dài.`);
  if (URL_SPAM_REGEX.test(message)) return fail(dom.inpDonMessage, UI_MESSAGES.DONATE_URL_ERR);
  return { donorName, amount, message };
}

/** Validates and submits the charity donation form via `player:submitDonation`. */
function handleDonateFormSubmit(e) {
  e.preventDefault();
  if (!state.hasJoined) return;
  const validated = validateDonateFormInputs();
  if (!validated) return;

  state.audio?.unlock().catch(() => {
    // Ignore audio unlock error on donation submit
  });
  if (dom.btnDonateSubmit) dom.btnDonateSubmit.disabled = true;
  setDonateFeedback('');

  state.socket?.emit('player:submitDonation', {
    token: state.clientToken, ...validated, transferCode: computeDonateTransferCode()
  }, (res) => {
    if (dom.btnDonateSubmit) dom.btnDonateSubmit.disabled = false;
    if (!res || !res.ok) return void setDonateFeedback(res?.error || 'Không thể gửi thông tin công ích, vui lòng thử lại.', 'error');
    if (dom.inpDonMessage) {
      dom.inpDonMessage.value = '';
      updateDonMsgCounter();
    }
    const okMsg = res.notice || (res.autoApproved ? UI_MESSAGES.DONATE_AUTO_SUCCESS : UI_MESSAGES.DONATE_MANUAL_SUCCESS);
    setDonateFeedback(okMsg, 'success');
    showCenterToast(okMsg);
    if (res.autoApproved) setTimeout(() => isDonateModalOpen() && closeDonateModal(), UI_CONFIG.DONATION_AUTO_CLOSE_MS);
    else state.audio?.playSoftCommentTick();
  });
}

/** Binds pagination, collapse, and click-to-expand events for one 2D Side Honor Board. */
function bindSingleSideHonorBoard(side, tab, maxPage, els) {
  const stopAnd = (fn) => (e) => (e.stopPropagation(), fn());
  els.collapseBtn?.addEventListener('click', stopAnd(() => setHonorBoardCollapsed(side, true)));
  els.expandTabBtn?.addEventListener('click', () => setHonorBoardCollapsed(side, false));
  els.upBtn?.addEventListener('click', stopAnd(() => stepHonorSideOffset(side, -1)));
  els.downBtn?.addEventListener('click', stopAnd(() => stepHonorSideOffset(side, 1)));
  els.expandBtn?.addEventListener('click', stopAnd(() => openHonorBoardModal(tab)));
  els.popupBtn?.addEventListener('click', stopAnd(() => openHonorBoardModal(tab)));
  els.donateBtn?.addEventListener('click', stopAnd(openDonateModal));
  if (!els.boardEl) return;
  els.boardEl.addEventListener('click', (e) => !e.target.closest('button') && openHonorBoardModal(tab));
  els.boardEl.addEventListener('wheel', (e) => {
    const list = (side === 'left' ? state.currentDonations.topDonations : state.currentDonations.recentDonations) || [];
    if (list.length <= maxPage) return;
    e.preventDefault();
    stepHonorSideOffset(side, e.deltaY > 0 ? 1 : -1);
  }, { passive: false });
}

/** Binds QR image load/error events, modal close/copy buttons, and form inputs for the Donation Modal. */
function bindDonateModalControls() {
  dom.donateQrImg?.addEventListener('load', () => (dom.donateQrImg.classList.remove('is-hidden'), dom.donateQrPlaceholder?.classList.add('is-hidden')));
  dom.donateQrImg?.addEventListener('error', () => {
    dom.donateQrImg.classList.add('is-hidden');
    dom.donateQrPlaceholder?.classList.remove('is-hidden');
    if (dom.donateQrPlaceholderText) dom.donateQrPlaceholderText.textContent = 'Không tải được ảnh QR tự động — vui lòng chuyển khoản theo Số tài khoản bên dưới.';
  });
  dom.btnActDonate?.addEventListener('click', openDonateModal);
  dom.btnDonateViewBoard?.addEventListener('click', () => (closeDonateModal(), openHonorBoardModal(state.honorModalTab || 'recent')));
  dom.btnDonateClose?.addEventListener('click', closeDonateModal);
  dom.btnDonateCancel?.addEventListener('click', closeDonateModal);
  dom.donateModal?.addEventListener('click', (e) => e.target === dom.donateModal && closeDonateModal());
  dom.btnCopyAcc?.addEventListener('click', () => {
    const accNo = String(state.lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();
    if (accNo) copyTextWithButtonFeedback(accNo, dom.btnCopyAcc);
  });
  dom.btnCopyCode?.addEventListener('click', () => copyTextWithButtonFeedback(computeDonateTransferCode(), dom.btnCopyCode));

  document.querySelectorAll('.amt-chip').forEach((chip) => chip.addEventListener('click', () => {
    const amt = Number(chip.getAttribute('data-amt'));
    if (dom.inpDonAmount && Number.isFinite(amt) && amt >= UI_CONFIG.DONATION_MIN_VND) {
      dom.inpDonAmount.value = String(amt);
      syncAmountChipSelection();
      scheduleDonateQrRefresh();
    }
  }));
  document.querySelectorAll('.don-msg-chip').forEach((chip) => chip.addEventListener('click', () => {
    if (!dom.inpDonMessage) return;
    dom.inpDonMessage.value = chip.getAttribute('data-msg') || '';
    updateDonMsgCounter();
    setDonateFeedback('');
  }));
  dom.inpDonName?.addEventListener('input', () => (scheduleDonateQrRefresh(), setDonateFeedback('')));
  dom.inpDonAmount?.addEventListener('input', () => (syncAmountChipSelection(), scheduleDonateQrRefresh(), setDonateFeedback('')));
  dom.inpDonMessage?.addEventListener('input', () => (updateDonMsgCounter(), setDonateFeedback('')));
  dom.donateForm?.addEventListener('submit', handleDonateFormSubmit);
}

/** Initializes 2D/3D Honor Boards, Honor Board Modal, and VietQR Donation Modal listeners. */
export function initHonorDonateUi() {
  Object.assign(actions, {
    syncHonorBoardsVisibility, setHonorBoardCollapsed, renderHonorBoards,
    openHonorBoardModal, closeHonorBoardModal, setHonorModalTab, stepHonorModalPage,
    openDonateModal, closeDonateModal, updateDonateBankTextLabels, refreshDonateQrImageImmediate
  });

  bindSingleSideHonorBoard('left', 'top', MAX_TOP_DONATIONS_2D, {
    boardEl: dom.honorSideLeft, collapseBtn: dom.btnCollapseHonorLeft, expandTabBtn: dom.btnExpandHonorLeft,
    upBtn: dom.btnHbLeftUp, downBtn: dom.btnHbLeftDown, expandBtn: dom.btnHbLeftExpand,
    popupBtn: dom.btnPopupHonorLeft, donateBtn: dom.btnOpenDonateLeft
  });
  bindSingleSideHonorBoard('right', 'recent', MAX_RECENT_DONATIONS_2D, {
    boardEl: dom.honorSideRight, collapseBtn: dom.btnCollapseHonorRight, expandTabBtn: dom.btnExpandHonorRight,
    upBtn: dom.btnHbRightUp, downBtn: dom.btnHbRightDown, expandBtn: dom.btnHbRightExpand,
    popupBtn: dom.btnPopupHonorRight, donateBtn: dom.btnOpenDonateRight
  });

  dom.tabHbmTop?.addEventListener('click', () => setHonorModalTab('top'));
  dom.tabHbmRecent?.addEventListener('click', () => setHonorModalTab('recent'));
  dom.btnHbmUp?.addEventListener('click', () => stepHonorModalPage(-1));
  dom.btnHbmDown?.addEventListener('click', () => stepHonorModalPage(1));
  dom.btnHbmClose?.addEventListener('click', closeHonorBoardModal);
  dom.btnHbmCloseBottom?.addEventListener('click', closeHonorBoardModal);
  dom.btnHbmOpenDonate?.addEventListener('click', () => (closeHonorBoardModal(), openDonateModal()));
  dom.honorBoardModal?.addEventListener('click', (e) => e.target === dom.honorBoardModal && closeHonorBoardModal());
  if (dom.hbmList) {
    let lastModalWheelAt = 0;
    dom.hbmList.addEventListener('wheel', (e) => {
      const activeList = (state.honorModalTab === 'top' ? state.currentDonations.topDonations : state.currentDonations.recentDonations) || [];
      if (activeList.length <= MAX_MODAL_DONATIONS_PAGE) return;
      const now = performance.now();
      e.preventDefault();
      if (now - lastModalWheelAt < UI_CONFIG.MODAL_WHEEL_COOLDOWN_MS) return;
      lastModalWheelAt = now;
      stepHonorModalPage(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }
  bindDonateModalControls();
}
