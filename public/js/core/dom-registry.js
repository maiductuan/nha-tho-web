/**
 * DOM element lookup cache, safe HTML/DOM manipulation helpers, modal state
 * queries, viewport layout checks, and sacred toast notifications.
 *
 * @module public/js/core/dom-registry
 */

import { state } from './app-state.js';
import { UI_CONFIG, VIEWPORT_CONFIG } from '../config/web-config.js';

/**
 * Looks up a DOM element by ID safely.
 *
 * @param {string} id - Element ID attribute
 * @returns {HTMLElement|null} Matching DOM element or null
 */
function byId(id) {
  return typeof document !== 'undefined' && typeof document.getElementById === 'function'
    ? document.getElementById(id)
    : null;
}

/**
 * Map of logical property names to HTML element IDs in `index.html`.
 */
const DOM_ID_MAP = {
  canvas: 'cathedral-canvas', overlayLayer: 'world-overlay-layer', toastLayer: 'center-toast-layer',
  churchTitleDisplay: 'church-title-display', btnOnlineToggle: 'btn-online-toggle',
  onlineCountText: 'online-count-text', candlesCountText: 'candles-count-text',
  btnDaynightToggle: 'btn-daynight-toggle', daynightIconEl: 'daynight-icon',
  daynightClockTextEl: 'daynight-clock-text', daynightPhaseTextEl: 'daynight-phase-text',
  onlinePopover: 'online-popover', btnCloseOnline: 'btn-close-online',
  onlinePlayersListEl: 'online-players-list', playerHudRight: 'player-hud-right',
  btnTopHonorPill: 'btn-top-honor-pill', btnToggleSideBoards: 'btn-toggle-side-boards',
  btnTopFullscreen: 'btn-top-fullscreen', btnCleanHud: 'btn-clean-hud',
  btnRestoreHud: 'btn-restore-hud', myProfileBadge: 'my-profile-badge',
  myAvatarInitialEl: 'my-avatar-initial', myGenderIconEl: 'my-gender-icon',
  myNicknameLabelEl: 'my-nickname-label', btnEditProfile: 'btn-edit-profile',
  btnCameraMode: 'btn-camera-mode', cameraModeLabel: 'camera-mode-label',
  btnAudioToggle: 'btn-audio-toggle', btnLeaveChurch: 'btn-leave-church',
  rightActionDock: 'right-action-dock', btnDockCollapse: 'btn-dock-collapse',
  btnDockHonor: 'btn-dock-honor', confessDockBadge: 'confess-dock-badge',
  bottomLeftControls: 'bottom-left-controls', btnBlFullscreen: 'btn-bl-fullscreen',
  btnBlSit: 'btn-bl-sit', btnBlCamera: 'btn-bl-camera', btnBlOnline: 'btn-bl-online',
  btnBlConfessRoom: 'btn-bl-confess-room', lblBlConfess: 'lbl-bl-confess',
  btnBlGrotto: 'btn-bl-grotto', lblBlGrotto: 'lbl-bl-grotto',
  bottomRightAudio: 'bottom-right-audio', btnMusicInfo: 'btn-music-info',
  svgSpeakerOn: 'svg-speaker-on', svgSpeakerOff: 'svg-speaker-off',
  btnVolPct: 'btn-vol-pct', lblLocalVol: 'lbl-local-vol',
  localVolPopover: 'local-vol-popover', inpLocalVol: 'inp-local-vol',
  massStatusBannerEl: 'mass-status-banner', massStatusTextEl: 'mass-status-text',
  massLiturgyCardEl: 'mass-liturgy-card', massCardHeaderEl: 'mass-card-header',
  btnMassCardToggle: 'btn-mass-card-toggle', massRiteHeadingEl: 'mass-rite-heading',
  massPostureBadgeEl: 'mass-posture-badge', massSubtitleTextEl: 'mass-subtitle-text',
  massResponseTextEl: 'mass-response-text', massProgressFillEl: 'mass-progress-fill',
  questTrackerWrapEl: 'quest-tracker-wrap', btnQuestHeaderToggle: 'btn-quest-header-toggle',
  questProgressBadgeEl: 'quest-progress-badge', questSubHintEl: 'quest-sub-hint',
  btnQuestReset: 'btn-quest-reset', btnQuestCollapse: 'btn-quest-collapse',
  questProgressFillEl: 'quest-progress-fill', questItemsListEl: 'quest-items-list',
  bottomDock: 'bottom-interaction-dock', proximityPromptBtn: 'proximity-prompt',
  btnActSit: 'btn-act-sit', lblActSit: 'lbl-act-sit',
  btnActKneel: 'btn-act-kneel', lblActKneel: 'lbl-act-kneel',
  btnActCandle: 'btn-act-candle', btnActGrotto: 'btn-act-grotto', lblActGrotto: 'lbl-act-grotto',
  btnActPray: 'btn-act-pray', btnActConfess: 'btn-act-confess', lblActConfess: 'lbl-act-confess',
  btnActDonate: 'btn-act-donate', controlsHintEl: 'controls-hint',
  confessQueuePillEl: 'confess-queue-pill', confessQueuePillTextEl: 'confess-queue-pill-text',
  confessionalModal: 'confessional-modal', btnConfessClose: 'btn-confess-close',
  confessQueueViewEl: 'confess-queue-view', confessQPosEl: 'confess-q-pos',
  confessQTotalEl: 'confess-q-total', confessQBoothStatusEl: 'confess-q-booth-status',
  btnConfessQMinimize: 'btn-confess-q-minimize', btnConfessQLeave: 'btn-confess-q-leave',
  confessChatViewEl: 'confess-chat-view', confessPriestLabelEl: 'confess-priest-label',
  btnConfessVoiceToggle: 'btn-confess-voice-toggle', confessTimerPillEl: 'confess-timer-pill',
  confessOutsideWaitersEl: 'confess-outside-waiters', confessMessagesEl: 'confess-messages',
  confessPenanceCardEl: 'confess-penance-card', confessPenanceTitleEl: 'confess-penance-title',
  confessPenanceTextEl: 'confess-penance-text', btnListenPenance: 'btn-listen-penance',
  btnRecitePenance: 'btn-recite-penance', confessAbsolvedBarEl: 'confess-absolved-bar',
  btnConfessFinishExit: 'btn-confess-finish-exit', confessStarterChipsEl: 'confess-starter-chips',
  confessFeedbackEl: 'confess-feedback', confessForm: 'confess-form',
  inpConfessMsg: 'inp-confess-msg', btnConfessSend: 'btn-confess-send',
  btnConfessLeaveActive: 'btn-confess-leave-active',
  honorSideLeftWrap: 'honor-side-left-wrap', honorSideLeft: 'honor-side-left',
  btnExpandHonorLeft: 'btn-expand-honor-left', btnPopupHonorLeft: 'btn-popup-honor-left',
  btnCollapseHonorLeft: 'btn-collapse-honor-left', hbTitleLeft: 'hb-title-left',
  hbSubLeft: 'hb-sub-left', honorListLeft: 'honor-list-left', hbLeftPager: 'hb-left-pager',
  btnHbLeftUp: 'btn-hb-left-up', btnHbLeftExpand: 'btn-hb-left-expand',
  hbLeftRange: 'hb-left-range', btnHbLeftDown: 'btn-hb-left-down',
  btnOpenDonateLeft: 'btn-open-donate-left',
  honorSideRightWrap: 'honor-side-right-wrap', honorSideRight: 'honor-side-right',
  btnExpandHonorRight: 'btn-expand-honor-right', btnPopupHonorRight: 'btn-popup-honor-right',
  btnCollapseHonorRight: 'btn-collapse-honor-right', hbTitleRight: 'hb-title-right',
  hbSubRight: 'hb-sub-right', honorListRight: 'honor-list-right', hbRightPager: 'hb-right-pager',
  btnHbRightUp: 'btn-hb-right-up', btnHbRightExpand: 'btn-hb-right-expand',
  hbRightRange: 'hb-right-range', btnHbRightDown: 'btn-hb-right-down',
  btnOpenDonateRight: 'btn-open-donate-right',
  honorBoardModal: 'honor-board-modal', hbmSummarySub: 'hbm-summary-sub',
  btnHbmClose: 'btn-hbm-close', tabHbmTop: 'tab-hbm-top', tabHbmTopLabel: 'tab-hbm-top-label',
  tabHbmTopCount: 'tab-hbm-top-count', tabHbmRecent: 'tab-hbm-recent',
  tabHbmRecentLabel: 'tab-hbm-recent-label', tabHbmRecentCount: 'tab-hbm-recent-count',
  hbmList: 'hbm-list', btnHbmUp: 'btn-hbm-up', hbmPageInfo: 'hbm-page-info',
  btnHbmDown: 'btn-hbm-down', btnHbmCloseBottom: 'btn-hbm-close-bottom',
  btnHbmOpenDonate: 'btn-hbm-open-donate',
  donateModal: 'donate-modal', btnDonateViewBoard: 'btn-donate-view-board',
  btnDonateClose: 'btn-donate-close', btnDonateCancel: 'btn-donate-cancel',
  btnDonateSubmit: 'btn-donate-submit', donateQrImg: 'donate-qr-img',
  donateQrPlaceholder: 'donate-qr-placeholder', donateQrPlaceholderText: 'donate-qr-placeholder-text',
  donBankNameEl: 'don-bank-name', donAccNameEl: 'don-acc-name', donAccNoEl: 'don-acc-no',
  btnCopyAcc: 'btn-copy-acc', donTransferCodeEl: 'don-transfer-code', btnCopyCode: 'btn-copy-code',
  donateForm: 'donate-form', inpDonName: 'inp-don-name', inpDonAmount: 'inp-don-amount',
  inpDonMessage: 'inp-don-message', donMsgCounter: 'don-msg-counter',
  donateFeedbackEl: 'donate-feedback', donateApprovalNoteEl: 'donate-approval-note',
  joystickZone: 'joystick-zone', joystickBase: 'joystick-base', joystickStick: 'joystick-stick',
  chatPanel: 'chat-panel', btnChatMinimize: 'btn-chat-minimize', btnChatFab: 'btn-chat-fab',
  chatUnreadBadge: 'chat-unread-badge', chatMessagesEl: 'chat-messages', chatForm: 'chat-form',
  chatInput: 'chat-input', chatCharCountEl: 'chat-char-count',
  btnChatTabPeople: 'btn-chat-tab-people', btnChatTabAll: 'btn-chat-tab-all',
  btnQuickPrayerToggle: 'btn-quick-prayer-toggle', quickPrayersPopover: 'quick-prayers-popover',
  candleModal: 'candle-modal', inpCandlePrayer: 'inp-candle-prayer',
  btnCandleCancel: 'btn-candle-cancel', btnCandleConfirm: 'btn-candle-confirm',
  btnActCommunityHall: 'btn-act-community-hall', lblActCommunityHall: 'lbl-act-community-hall',
  communityHallDockBadge: 'community-hall-dock-badge', communityHallModal: 'community-hall-modal',
  btnCloseCommunityHall: 'btn-close-community-hall', chApprovedCountPill: 'ch-approved-count-pill',
  btnWalkToCommunityHall: 'btn-walk-to-community-hall', chSpotlightBox: 'ch-spotlight-box',
  chSpotlightImg: 'ch-spotlight-img', chSpotlightSlotBadge: 'ch-spotlight-slot-badge',
  chSpotlightAuthor: 'ch-spotlight-author', chSpotlightDate: 'ch-spotlight-date',
  chSpotlightStory: 'ch-spotlight-story', btnCloseChSpotlight: 'btn-close-ch-spotlight',
  chWallGrid: 'ch-wall-grid', chMySubmissionBox: 'ch-my-submission-box',
  chMySubStatusBadge: 'ch-my-sub-status-badge', chMySubImg: 'ch-my-sub-img',
  chMySubAuthor: 'ch-my-sub-author', chMySubStory: 'ch-my-sub-story',
  goodDeedUploadForm: 'good-deed-upload-form', inpGoodDeedPhoto: 'inp-good-deed-photo',
  goodDeedDropzone: 'good-deed-dropzone', goodDeedDropzoneEmpty: 'good-deed-dropzone-empty',
  goodDeedPreviewWrap: 'good-deed-preview-wrap', goodDeedPreviewImg: 'good-deed-preview-img',
  inpGoodDeedAuthor: 'inp-good-deed-author', inpGoodDeedStory: 'inp-good-deed-story',
  goodDeedCharCounter: 'good-deed-char-counter', goodDeedFeedbackEl: 'good-deed-feedback',
  btnSubmitGoodDeed: 'btn-submit-good-deed',
  btnActRosary: 'btn-act-rosary', lblActRosary: 'lbl-act-rosary',
  rosaryHudPanel: 'rosary-hud-panel', rosaryHudMysteryLabel: 'rosary-hud-mystery-label',
  rosaryHudBeadDots: 'rosary-hud-bead-dots', rosaryHudBeadCounter: 'rosary-hud-bead-counter',
  rosaryHudPrayerText: 'rosary-hud-prayer-text', rosaryHudTtsStatus: 'rosary-hud-tts-status',
  btnRosaryHudAdvance: 'btn-rosary-hud-advance', btnRosaryHudStop: 'btn-rosary-hud-stop',
  rosaryHudDailyStat: 'rosary-hud-daily-stat', rosaryHudLeaderboard: 'rosary-hud-leaderboard',
  rosaryPrayerModal: 'rosary-prayer-modal', btnCloseRosaryPrayer: 'btn-close-rosary-prayer',
  tabRosaryBeads: 'tab-rosary-beads', tabPrayerBook: 'tab-prayer-book',
  rosaryDailyBadgeEl: 'rosary-daily-badge', rosaryViewEl: 'rosary-view',
  prayerBookViewEl: 'prayer-book-view', rosaryTodayHintEl: 'rosary-today-hint',
  rosaryMysteryTabsEl: 'rosary-mystery-tabs', rosaryDecadeTabsEl: 'rosary-decade-tabs',
  rosaryBeadsRingEl: 'rosary-beads-ring', rosaryStepBadgeEl: 'rosary-step-badge',
  rosaryStepCounterEl: 'rosary-step-counter', rosaryCurrentTitleEl: 'rosary-current-title',
  rosaryMysterySubtitleEl: 'rosary-mystery-subtitle', rosaryFruitPillEl: 'rosary-fruit-pill',
  rosaryMeditationBoxEl: 'rosary-meditation-box', rosaryPrayerTextEl: 'rosary-prayer-text',
  btnRosaryPrev: 'btn-rosary-prev', btnRosaryNext: 'btn-rosary-next',
  btnRosarySpeak: 'btn-rosary-speak', btnRosaryAuto: 'btn-rosary-auto',
  btnRosaryReset: 'btn-rosary-reset', btnRosaryWalkMary: 'btn-rosary-walk-mary',
  btnRosaryWalkJoseph: 'btn-rosary-walk-joseph', btnRosaryWalkGrotto: 'btn-rosary-walk-grotto',
  btnRosaryWalkAltar: 'btn-rosary-walk-altar', prayerCategoryTabsEl: 'prayer-category-tabs',
  prayerListGridEl: 'prayer-list-grid', prayerReaderBadgeEl: 'prayer-reader-badge',
  prayerReaderTitleEl: 'prayer-reader-title', prayerReaderSubEl: 'prayer-reader-sub',
  prayerReaderBodyEl: 'prayer-reader-body', btnPrayerFontDec: 'btn-prayer-font-dec',
  btnPrayerFontInc: 'btn-prayer-font-inc', btnPrayerSpeak: 'btn-prayer-speak',
  btnPrayerKneel3d: 'btn-prayer-kneel-3d', btnPrayerShareChat: 'btn-prayer-share-chat',
  btnActWordWish: 'btn-act-word-wish', lblActWordWish: 'lbl-act-word-wish',
  wordWishModal: 'word-wish-modal', btnCloseWordWish: 'btn-close-word-wish',
  tabWordDraw: 'tab-word-draw', tabWishTree: 'tab-wish-tree', tabBaptismRite: 'tab-baptism-rite',
  wishStarsCountBadgeEl: 'wish-stars-count-badge',
  wordDrawViewEl: 'word-draw-view', wishTreeViewEl: 'wish-tree-view', baptismRiteViewEl: 'baptism-rite-view',
  wordThemeChipsEl: 'word-theme-chips', btnDrawSacredWord: 'btn-draw-sacred-word',
  wordCardStageEl: 'word-card-stage', wordCardBadgeEl: 'word-card-badge',
  wordCardTitleEl: 'word-card-title', wordCardRefEl: 'word-card-ref',
  wordCardVerseEl: 'word-card-verse', wordCardReflectEl: 'word-card-reflect',
  wordCardBlessingEl: 'word-card-blessing', btnWordSpeakTts: 'btn-word-speak-tts',
  btnWordDownloadCard: 'btn-word-download-card', btnWordShareChat: 'btn-word-share-chat',
  wishOrnamentPickerEl: 'wish-ornament-picker', wishQuickChipsEl: 'wish-quick-chips',
  wishHangForm: 'wish-hang-form', inpWishMessage: 'inp-wish-message',
  wishCharCounterEl: 'wish-char-counter', wishFeedbackEl: 'wish-feedback',
  btnHangWishSubmit: 'btn-hang-wish-submit', btnWalkToWishTree: 'btn-walk-to-wish-tree',
  wishStarsGridEl: 'wish-stars-grid',
  btnHolyWaterBlessNow: 'btn-holy-water-bless-now', btnHolyWaterSpeak: 'btn-holy-water-speak',
  btnWalkHolyWater: 'btn-walk-holy-water',
  baptismStepBadgeEl: 'baptism-step-badge', baptismPromptTextEl: 'baptism-prompt-text',
  baptismResponsePillEl: 'baptism-response-pill',
  btnBaptismRespond: 'btn-baptism-respond', btnBaptismSpeak: 'btn-baptism-speak',
  btnBaptismLightPaschal: 'btn-baptism-light-paschal', btnWalkBaptistery: 'btn-walk-baptistery',
  hudLevelPill: 'hud-level-pill', hudLevelEmblemImg: 'hud-level-emblem',
  hudLevelNumText: 'hud-level-num', hudLevelTitleText: 'hud-level-title',
  hudExpBarFill: 'hud-exp-bar-fill', hudExpNumbersText: 'hud-exp-numbers',
  entryModal: 'entry-modal', entryModalHeading: 'entry-modal-heading',
  entryModalDesc: 'entry-modal-desc', entryCapacityPillEl: 'entry-capacity-pill',
  entryGuestAuthBarEl: 'entry-guest-auth-bar', btnSwitchToLogin: 'btn-switch-to-login',
  entryUserAuthBarEl: 'entry-user-auth-bar', entryUserNameEl: 'entry-user-name',
  btnEntryLogout: 'btn-entry-logout', entryLoginBoxEl: 'entry-login-box',
  entryLoginForm: 'entry-login-form', inpLoginUsername: 'inp-login-username',
  inpLoginPassword: 'inp-login-password', loginErrorEl: 'login-error',
  btnBackToEntry: 'btn-back-to-entry', btnSubmitLogin: 'btn-submit-login',
  accountPromptModal: 'account-prompt-modal', btnCloseAccountPrompt: 'btn-close-account-prompt',
  accountPromptTitleEl: 'account-prompt-title', accountPromptDescEl: 'account-prompt-desc',
  accountPromptNickPreviewEl: 'account-prompt-nick-preview', accountRegisterForm: 'account-register-form',
  inpRegUsername: 'inp-reg-username', inpRegPassword: 'inp-reg-password',
  registerFeedbackEl: 'register-feedback', btnSubmitRegister: 'btn-submit-register',
  btnSkipRegister: 'btn-skip-register', btnPromptSwitchMode: 'btn-prompt-switch-mode',
  entryForm: 'entry-form', inpNickname: 'inp-nickname',
  entryStepNameEl: 'entry-step-name', btnNextToAvatar: 'btn-next-to-avatar',
  entryStepAvatarEl: 'entry-step-avatar', entryStep2NameLabelEl: 'entry-step2-name-label',
  btnBackToName: 'btn-back-to-name', characterPresetGridEl: 'character-preset-grid',
  btnToggleCustomLook: 'btn-toggle-custom-look', entryCustomDrawerEl: 'entry-custom-drawer',
  btnGenderMale: 'btn-gender-male', btnGenderFemale: 'btn-gender-female',
  selectedBodyNameEl: 'selected-body-name', bodyTypeGridEl: 'body-type-grid',
  selectedHairNameEl: 'selected-hair-name', hairStyleGridEl: 'hair-style-grid',
  selectedAccessoryNameEl: 'selected-accessory-name', accessoryGridEl: 'accessory-grid',
  selectedOutfitNameEl: 'selected-outfit-name', outfitSwatchesEl: 'outfit-swatches',
  entryErrorEl: 'entry-error', entryPastoralDisclaimerEl: 'entry-pastoral-disclaimer',
  btnCancelEdit: 'btn-cancel-edit', btnEnterChurch: 'btn-enter-church',
  queueWaitingBoxEl: 'queue-waiting-box', queuePosValueEl: 'queue-pos-value',
  queueTotalValueEl: 'queue-total-value', queueRoomValueEl: 'queue-room-value',
  btnLeaveQueue: 'btn-leave-queue',
  tabSyncOverlay: 'tab-sync-overlay', tabSyncTitleEl: 'tab-sync-title',
  tabSyncSubtextEl: 'tab-sync-subtext', tabSyncProgressWrapEl: 'tab-sync-progress-wrap',
  tabSyncProgressFillEl: 'tab-sync-progress-fill', tabSyncPctEl: 'tab-sync-pct'
};

/**
 * Cached DOM element references for the 3D Cathedral Web Client.
 */
export const dom = {};
for (const [prop, id] of Object.entries(DOM_ID_MAP)) {
  dom[prop] = byId(id);
}

/**
 * Escapes HTML special characters in untrusted text.
 *
 * @param {unknown} raw - Input string
 * @returns {string} HTML-escaped string
 */
export function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Sanitizes HTML markup by stripping executable script blocks.
 *
 * @param {string} html - Pre-escaped HTML string
 * @returns {string} Sanitized HTML string
 */
export function sanitizeHtml(html) {
  return String(html ?? '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

/**
 * Removes all child nodes from a DOM container without using `.innerHTML`.
 *
 * @param {HTMLElement|null} el - Target container element
 */
export function clearChildren(el) {
  if (!el) return;
  el.textContent = '';
}

/**
 * Safely binds a click listener to an element if present.
 *
 * @param {HTMLElement|null} el - Target element
 * @param {(ev: MouseEvent) => void} handler - Click callback
 * @param {{ stopPropagation?: boolean }} [options] - Event options
 */
export function bindClick(el, handler, { stopPropagation = false } = {}) {
  if (!el || typeof handler !== 'function') return;
  el.addEventListener('click', (ev) => {
    if (stopPropagation) ev.stopPropagation();
    handler(ev);
  });
}

/**
 * Checks whether a modal element is currently visible (not `.is-hidden`).
 *
 * @param {HTMLElement|null} modalEl - Modal element
 * @returns {boolean} True when open
 */
export function isModalVisible(modalEl) {
  return Boolean(modalEl && !modalEl.classList.contains('is-hidden'));
}

/** @returns {boolean} True when VietQR Donation Modal is open */
export function isDonateModalOpen() {
  return isModalVisible(dom.donateModal);
}

/** @returns {boolean} True when Honor Board Modal is open */
export function isHonorBoardModalOpen() {
  return isModalVisible(dom.honorBoardModal);
}

/** @returns {boolean} True when Confessional Modal is open */
export function isConfessionalModalOpen() {
  return isModalVisible(dom.confessionalModal);
}

/** @returns {boolean} True when Community Hall Modal is open */
export function isCommunityHallModalOpen() {
  return isModalVisible(dom.communityHallModal);
}

/** @returns {boolean} True when Rosary & Prayer Book Modal is open */
export function isRosaryPrayerModalOpen() {
  return isModalVisible(dom.rosaryPrayerModal);
}

/** @returns {boolean} True when Sacred Word, Wish Tree & Baptistery Modal is open */
export function isWordWishModalOpen() {
  return isModalVisible(dom.wordWishModal);
}

/** @returns {boolean} True when Rosary floating HUD is active */
export function isRosaryHudActive() {
  return dom.rosaryHudPanel ? !dom.rosaryHudPanel.classList.contains('is-hidden') : false;
}

/** @returns {boolean} True when Votive Candle Modal is open */
export function isCandleModalOpen() {
  return isModalVisible(dom.candleModal);
}

/** @returns {boolean} True when Entry / Profile Modal is open */
export function isEntryModalOpen() {
  return isModalVisible(dom.entryModal);
}

/** @returns {boolean} True when Account Registration/Login Prompt Modal is open */
export function isAccountPromptModalOpen() {
  return isModalVisible(dom.accountPromptModal);
}

/**
 * Checks whether any modal overlay is currently blocking 3D world look/movement.
 *
 * @returns {boolean} True if world interaction should be paused
 */
export function isAnyModalBlockingWorldLook() {
  if (!state.hasJoined || isEntryModalOpen() || isAccountPromptModalOpen() || isCandleModalOpen()) return true;
  if (isDonateModalOpen() || isHonorBoardModalOpen() || isRosaryPrayerModalOpen() || isWordWishModalOpen()) return true;
  return isConfessionalModalOpen() || isCommunityHallModalOpen();
}

/** @returns {boolean} True when viewport matches mobile UI dimensions */
export function isMobileUiViewport() {
  return (
    window.innerWidth <= VIEWPORT_CONFIG.MOBILE_MAX_WIDTH ||
    window.innerHeight <= VIEWPORT_CONFIG.MOBILE_MAX_HEIGHT
  );
}

/** @returns {boolean} True when viewport is portrait mobile */
export function isPortraitMobileViewport() {
  return (
    window.innerWidth <= VIEWPORT_CONFIG.MOBILE_MAX_WIDTH &&
    window.innerHeight > VIEWPORT_CONFIG.MOBILE_MAX_HEIGHT
  );
}

/** @returns {boolean} True when device supports touch input */
export function isTouchCapable() {
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

/**
 * Returns the cached bounding rect of the 3D canvas to avoid layout thrashing.
 *
 * @returns {DOMRect} Canvas client bounding rect
 */
export function getCanvasRectFast() {
  if (!state.cachedCanvasRect && dom.canvas) {
    state.cachedCanvasRect = dom.canvas.getBoundingClientRect();
  }
  return state.cachedCanvasRect || { left: 0, top: 0, width: 1, height: 1 };
}

/**
 * Creates a fixed 2D overlay nameplate element for clergy (Priest / Lector).
 *
 * @param {string} label - Initial text label
 * @param {string} extraClass - Additional CSS modifier class
 * @returns {{ root: HTMLDivElement, pill: HTMLDivElement }}
 */
export function createFixedOverlayNameplate(label, extraClass) {
  const el = document.createElement('div');
  el.className = 'p-nameplate is-hidden';
  const pill = document.createElement('div');
  pill.className = `p-nameplate-pill ${extraClass}`;
  pill.textContent = label;
  el.appendChild(pill);
  if (dom.overlayLayer) dom.overlayLayer.appendChild(el);
  return { root: el, pill };
}

/**
 * Updates visibility class and CSS transform on a 2D projected overlay element
 * only when values actually change.
 *
 * @param {HTMLElement} el - Overlay DOM element
 * @param {Record<string, any>} holder - Cache holder object
 * @param {string} hiddenProp - Property key storing hidden boolean
 * @param {string} txProp - Property key storing transform string
 * @param {boolean} visible - Desired visibility
 * @param {string} tx - Desired CSS transform string
 */
export function setOverlayVisibleAndTransform(el, holder, hiddenProp, txProp, visible, tx) {
  const shouldHide = !visible;
  if (holder[hiddenProp] !== shouldHide) {
    holder[hiddenProp] = shouldHide;
    el.classList.toggle('is-hidden', shouldHide);
  }
  if (visible && holder[txProp] !== tx) {
    holder[txProp] = tx;
    el.style.transform = tx;
  }
}

/**
 * Checks whether an identical toast message is already displayed in the toast layer.
 *
 * @param {string} cleanText - Trimmed toast message
 * @returns {boolean} True if already visible
 */
function hasDuplicateToastElement(cleanText) {
  if (!dom.toastLayer) return false;
  const existing = dom.toastLayer.querySelectorAll('.sacred-toast');
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].textContent === cleanText) return true;
  }
  return false;
}

/**
 * Displays a centered floating toast notification with automatic deduplication.
 *
 * @param {string} text - Notification message
 * @param {number} [durationMs] - Display duration in milliseconds
 */
export function showCenterToast(text, durationMs = UI_CONFIG.TOAST_DEFAULT_MS) {
  if (!text || document.hidden || !dom.toastLayer) return;
  const clean = String(text).trim();
  const now = Date.now();
  if (clean === state.lastCenterToastText && now - state.lastCenterToastAt < UI_CONFIG.TOAST_DEDUPE_MS) {
    return;
  }
  if (hasDuplicateToastElement(clean)) return;

  state.lastCenterToastText = clean;
  state.lastCenterToastAt = now;
  const el = document.createElement('div');
  el.className = 'sacred-toast';
  el.textContent = clean;
  dom.toastLayer.appendChild(el);
  const ttl =
    Number.isFinite(durationMs) && durationMs >= UI_CONFIG.TOAST_MIN_MS
      ? durationMs
      : UI_CONFIG.TOAST_DEFAULT_MS;
  setTimeout(() => el.remove(), ttl);
}
