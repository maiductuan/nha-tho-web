import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { CathedralEnvironment } from './cathedral.js?v=20261103bellaudio5';
import {
  ParishionerCharacter,
  FEMALE_OUTFITS,
  MALE_OUTFITS,
  BODY_TYPES,
  FEMALE_HAIR_STYLES,
  MALE_HAIR_STYLES,
  CHARACTER_ACCESSORIES
} from './characters.js?v=20261103benches';
import { PriestCharacter, LectorCharacter } from './priest.js?v=20261102ambofix';
import { CathedralAudio } from './audio.js?v=20261103bellaudio4';

// ============================================================================
// NHÀ THỜ ONLINE 3D — MULTIPLAYER WEB CLIENT (FREE-ROAM + LIVE CHAT)
// ============================================================================

const PROFILE_STORAGE_KEY = 'nhaThoWeb_profile_v1';
const BROWSER_TOKEN_STORAGE_KEY = 'nhaThoWeb_browserToken_v1';
const ACTIVE_TAB_STORAGE_KEY = 'nhaThoWeb_activeTabId_v1';
const MY_TAB_INSTANCE_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
const browserSessionChannel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('nha_tho_browser_session_v1')
    : null;

function getOrCreateBrowserToken() {
  try {
    let tk = localStorage.getItem(BROWSER_TOKEN_STORAGE_KEY);
    if (!tk) {
      const legacyTabTk = sessionStorage.getItem('nhaThoWeb_tabToken_v1');
      tk =
        legacyTabTk ||
        `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem(BROWSER_TOKEN_STORAGE_KEY, tk);
    }
    return tk;
  } catch (_e) {
    return `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }
}

function loadSavedProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const rawOutfit = Number(p.outfitId);
      const rawHair = Number(p.hairId);
      const rawAcc = Number(p.accessoryId);
      return {
        nickname: String(p.nickname || '').slice(0, 28),
        gender: p.gender === 'female' ? 'female' : 'male',
        outfitId: Number.isFinite(rawOutfit) && rawOutfit >= 0 ? Math.floor(rawOutfit) % 12 : 0,
        bodyType: BODY_TYPES.some((b) => b.id === p.bodyType) ? p.bodyType : 'balanced',
        hairId: Number.isFinite(rawHair) && rawHair >= 0 && rawHair <= 5 ? Math.floor(rawHair) : 0,
        accessoryId: Number.isFinite(rawAcc) && rawAcc >= 0 && rawAcc <= 4 ? Math.floor(rawAcc) : 0
      };
    }
  } catch (_e) {}
  return {
    nickname: '',
    gender: 'male',
    outfitId: 0,
    bodyType: 'balanced',
    hairId: 0,
    accessoryId: 0
  };
}

function saveProfileLocal(profile) {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch (_e) {}
}

// ============================================================================
// DOM REFERENCES
// ============================================================================
const canvas = document.getElementById('cathedral-canvas');
const overlayLayer = document.getElementById('world-overlay-layer');
const toastLayer = document.getElementById('center-toast-layer');

const churchTitleDisplay = document.getElementById('church-title-display');
const btnOnlineToggle = document.getElementById('btn-online-toggle');
const onlineCountText = document.getElementById('online-count-text');
const candlesCountText = document.getElementById('candles-count-text');
const btnDaynightToggle = document.getElementById('btn-daynight-toggle');
const daynightIconEl = document.getElementById('daynight-icon');
const daynightClockTextEl = document.getElementById('daynight-clock-text');
const daynightPhaseTextEl = document.getElementById('daynight-phase-text');
const onlinePopover = document.getElementById('online-popover');
const btnCloseOnline = document.getElementById('btn-close-online');
const onlinePlayersListEl = document.getElementById('online-players-list');

const playerHudRight = document.getElementById('player-hud-right');
const btnTopHonorPill = document.getElementById('btn-top-honor-pill');
const btnToggleSideBoards = document.getElementById('btn-toggle-side-boards');
const btnTopFullscreen = document.getElementById('btn-top-fullscreen');
const btnCleanHud = document.getElementById('btn-clean-hud');
const btnRestoreHud = document.getElementById('btn-restore-hud');
const myProfileBadge = document.getElementById('my-profile-badge');
const myAvatarInitialEl = document.getElementById('my-avatar-initial');
const myGenderIconEl = document.getElementById('my-gender-icon');
const myNicknameLabelEl = document.getElementById('my-nickname-label');
const btnEditProfile = document.getElementById('btn-edit-profile');
const btnCameraMode = document.getElementById('btn-camera-mode');
const cameraModeLabel = document.getElementById('camera-mode-label');
const btnAudioToggle = document.getElementById('btn-audio-toggle');
const btnLeaveChurch = document.getElementById('btn-leave-church');

const rightActionDock = document.getElementById('right-action-dock');
const btnDockCollapse = document.getElementById('btn-dock-collapse');
const btnDockHonor = document.getElementById('btn-dock-honor');
const confessDockBadge = document.getElementById('confess-dock-badge');

const bottomLeftControls = document.getElementById('bottom-left-controls');
const btnBlFullscreen = document.getElementById('btn-bl-fullscreen');
const btnBlSit = document.getElementById('btn-bl-sit');
const btnBlCamera = document.getElementById('btn-bl-camera');
const btnBlOnline = document.getElementById('btn-bl-online');
const btnBlConfessRoom = document.getElementById('btn-bl-confess-room');
const lblBlConfess = document.getElementById('lbl-bl-confess');
const btnBlGrotto = document.getElementById('btn-bl-grotto');
const lblBlGrotto = document.getElementById('lbl-bl-grotto');

const bottomRightAudio = document.getElementById('bottom-right-audio');
const btnMusicInfo = document.getElementById('btn-music-info');
const svgSpeakerOn = document.getElementById('svg-speaker-on');
const svgSpeakerOff = document.getElementById('svg-speaker-off');
const btnVolPct = document.getElementById('btn-vol-pct');
const lblLocalVol = document.getElementById('lbl-local-vol');
const localVolPopover = document.getElementById('local-vol-popover');
const inpLocalVol = document.getElementById('inp-local-vol');

const massStatusBannerEl = document.getElementById('mass-status-banner');
const massStatusTextEl = document.getElementById('mass-status-text');
const massLiturgyCardEl = document.getElementById('mass-liturgy-card');
const massCardHeaderEl = document.getElementById('mass-card-header');
const btnMassCardToggle = document.getElementById('btn-mass-card-toggle');
const massRiteHeadingEl = document.getElementById('mass-rite-heading');
const massPostureBadgeEl = document.getElementById('mass-posture-badge');
const massSubtitleTextEl = document.getElementById('mass-subtitle-text');
const massResponseTextEl = document.getElementById('mass-response-text');
const massProgressFillEl = document.getElementById('mass-progress-fill');

const MASS_CARD_COLLAPSED_KEY = 'nhaThoWeb_massCardCollapsed_v1';
let massCardCollapsed = localStorage.getItem(MASS_CARD_COLLAPSED_KEY) === '1';

function syncMassCardCollapseUi() {
  document.body.classList.toggle('is-mass-card-collapsed', Boolean(massCardCollapsed));
  if (!massLiturgyCardEl) return;
  massLiturgyCardEl.classList.toggle('is-collapsed', massCardCollapsed);
  if (btnMassCardToggle) {
    btnMassCardToggle.textContent = massCardCollapsed ? '▾' : '▴';
    btnMassCardToggle.title = massCardCollapsed ? 'Mở phụ đề Thánh Lễ' : 'Thu gọn phụ đề Thánh Lễ';
  }
}

syncMassCardCollapseUi();

if (massCardHeaderEl) {
  massCardHeaderEl.addEventListener('click', () => {
    massCardCollapsed = !massCardCollapsed;
    try {
      localStorage.setItem(MASS_CARD_COLLAPSED_KEY, massCardCollapsed ? '1' : '0');
    } catch (_e) {}
    syncMassCardCollapseUi();
  });
}

// Starter Onboarding Quests ("Nhiệm vụ khi mới vào") DOM Elements
const questTrackerWrapEl = document.getElementById('quest-tracker-wrap');
const btnQuestHeaderToggle = document.getElementById('btn-quest-header-toggle');
const questProgressBadgeEl = document.getElementById('quest-progress-badge');
const questSubHintEl = document.getElementById('quest-sub-hint');
const btnQuestReset = document.getElementById('btn-quest-reset');
const btnQuestCollapse = document.getElementById('btn-quest-collapse');
const questProgressFillEl = document.getElementById('quest-progress-fill');
const questItemsListEl = document.getElementById('quest-items-list');

const bottomDock = document.getElementById('bottom-interaction-dock');
const proximityPromptBtn = document.getElementById('proximity-prompt');
const btnActSit = document.getElementById('btn-act-sit');
const lblActSit = document.getElementById('lbl-act-sit');
const btnActKneel = document.getElementById('btn-act-kneel');
const lblActKneel = document.getElementById('lbl-act-kneel');
const btnActCandle = document.getElementById('btn-act-candle');
const btnActGrotto = document.getElementById('btn-act-grotto');
const lblActGrotto = document.getElementById('lbl-act-grotto');
const btnActPray = document.getElementById('btn-act-pray');
const btnActConfess = document.getElementById('btn-act-confess');
const lblActConfess = document.getElementById('lbl-act-confess');
const btnActDonate = document.getElementById('btn-act-donate');
const controlsHintEl = document.getElementById('controls-hint');

// 100% Anonymous Confessional Booth & 1-by-1 Queue Modal Elements
const confessQueuePillEl = document.getElementById('confess-queue-pill');
const confessQueuePillTextEl = document.getElementById('confess-queue-pill-text');
const confessionalModal = document.getElementById('confessional-modal');
const btnConfessClose = document.getElementById('btn-confess-close');
const confessQueueViewEl = document.getElementById('confess-queue-view');
const confessQPosEl = document.getElementById('confess-q-pos');
const confessQTotalEl = document.getElementById('confess-q-total');
const confessQBoothStatusEl = document.getElementById('confess-q-booth-status');
const btnConfessQMinimize = document.getElementById('btn-confess-q-minimize');
const btnConfessQLeave = document.getElementById('btn-confess-q-leave');
const confessChatViewEl = document.getElementById('confess-chat-view');
const confessPriestLabelEl = document.getElementById('confess-priest-label');
const btnConfessVoiceToggle = document.getElementById('btn-confess-voice-toggle');
const confessTimerPillEl = document.getElementById('confess-timer-pill');
const confessOutsideWaitersEl = document.getElementById('confess-outside-waiters');
const confessMessagesEl = document.getElementById('confess-messages');
const confessPenanceCardEl = document.getElementById('confess-penance-card');
const confessPenanceTitleEl = document.getElementById('confess-penance-title');
const confessPenanceTextEl = document.getElementById('confess-penance-text');
const btnListenPenance = document.getElementById('btn-listen-penance');
const btnRecitePenance = document.getElementById('btn-recite-penance');
const confessAbsolvedBarEl = document.getElementById('confess-absolved-bar');
const btnConfessFinishExit = document.getElementById('btn-confess-finish-exit');
const confessStarterChipsEl = document.getElementById('confess-starter-chips');
const confessFeedbackEl = document.getElementById('confess-feedback');
const confessForm = document.getElementById('confess-form');
const inpConfessMsg = document.getElementById('inp-confess-msg');
const btnConfessSend = document.getElementById('btn-confess-send');
const btnConfessLeaveActive = document.getElementById('btn-confess-leave-active');

// Two-sided 2D Honor / Charity Boards (Left = Top Contributors, Right = Recent & Messages)
const honorSideLeftWrap = document.getElementById('honor-side-left-wrap');
const honorSideLeft = document.getElementById('honor-side-left');
const btnExpandHonorLeft = document.getElementById('btn-expand-honor-left');
const btnPopupHonorLeft = document.getElementById('btn-popup-honor-left');
const btnCollapseHonorLeft = document.getElementById('btn-collapse-honor-left');
const hbTitleLeft = document.getElementById('hb-title-left');
const hbSubLeft = document.getElementById('hb-sub-left');
const honorListLeft = document.getElementById('honor-list-left');
const hbLeftPager = document.getElementById('hb-left-pager');
const btnHbLeftUp = document.getElementById('btn-hb-left-up');
const btnHbLeftExpand = document.getElementById('btn-hb-left-expand');
const hbLeftRange = document.getElementById('hb-left-range');
const btnHbLeftDown = document.getElementById('btn-hb-left-down');
const btnOpenDonateLeft = document.getElementById('btn-open-donate-left');

const honorSideRightWrap = document.getElementById('honor-side-right-wrap');
const honorSideRight = document.getElementById('honor-side-right');
const btnExpandHonorRight = document.getElementById('btn-expand-honor-right');
const btnPopupHonorRight = document.getElementById('btn-popup-honor-right');
const btnCollapseHonorRight = document.getElementById('btn-collapse-honor-right');
const hbTitleRight = document.getElementById('hb-title-right');
const hbSubRight = document.getElementById('hb-sub-right');
const honorListRight = document.getElementById('honor-list-right');
const hbRightPager = document.getElementById('hb-right-pager');
const btnHbRightUp = document.getElementById('btn-hb-right-up');
const btnHbRightExpand = document.getElementById('btn-hb-right-expand');
const hbRightRange = document.getElementById('hb-right-range');
const btnHbRightDown = document.getElementById('btn-hb-right-down');
const btnOpenDonateRight = document.getElementById('btn-open-donate-right');

// Full On-Screen Honor Board Popup Modal
const honorBoardModal = document.getElementById('honor-board-modal');
const hbmSummarySub = document.getElementById('hbm-summary-sub');
const btnHbmClose = document.getElementById('btn-hbm-close');
const tabHbmTop = document.getElementById('tab-hbm-top');
const tabHbmTopLabel = document.getElementById('tab-hbm-top-label');
const tabHbmTopCount = document.getElementById('tab-hbm-top-count');
const tabHbmRecent = document.getElementById('tab-hbm-recent');
const tabHbmRecentLabel = document.getElementById('tab-hbm-recent-label');
const tabHbmRecentCount = document.getElementById('tab-hbm-recent-count');
const hbmList = document.getElementById('hbm-list');
const btnHbmUp = document.getElementById('btn-hbm-up');
const hbmPageInfo = document.getElementById('hbm-page-info');
const btnHbmDown = document.getElementById('btn-hbm-down');
const btnHbmCloseBottom = document.getElementById('btn-hbm-close-bottom');
const btnHbmOpenDonate = document.getElementById('btn-hbm-open-donate');

// Bank Transfer & QR Donation Modal
const donateModal = document.getElementById('donate-modal');
const btnDonateViewBoard = document.getElementById('btn-donate-view-board');
const btnDonateClose = document.getElementById('btn-donate-close');
const btnDonateCancel = document.getElementById('btn-donate-cancel');
const btnDonateSubmit = document.getElementById('btn-donate-submit');
const donateQrImg = document.getElementById('donate-qr-img');
const donateQrPlaceholder = document.getElementById('donate-qr-placeholder');
const donateQrPlaceholderText = document.getElementById('donate-qr-placeholder-text');
const donBankNameEl = document.getElementById('don-bank-name');
const donAccNameEl = document.getElementById('don-acc-name');
const donAccNoEl = document.getElementById('don-acc-no');
const btnCopyAcc = document.getElementById('btn-copy-acc');
const donTransferCodeEl = document.getElementById('don-transfer-code');
const btnCopyCode = document.getElementById('btn-copy-code');
const donateForm = document.getElementById('donate-form');
const inpDonName = document.getElementById('inp-don-name');
const inpDonAmount = document.getElementById('inp-don-amount');
const inpDonMessage = document.getElementById('inp-don-message');
const donMsgCounter = document.getElementById('don-msg-counter');
const donateFeedbackEl = document.getElementById('donate-feedback');
const donateApprovalNoteEl = document.getElementById('donate-approval-note');

const joystickZone = document.getElementById('joystick-zone');
const joystickBase = document.getElementById('joystick-base');
const joystickStick = document.getElementById('joystick-stick');

const chatPanel = document.getElementById('chat-panel');
const btnChatMinimize = document.getElementById('btn-chat-minimize');
const btnChatFab = document.getElementById('btn-chat-fab');
const chatUnreadBadge = document.getElementById('chat-unread-badge');
const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatCharCountEl = document.getElementById('chat-char-count');
const btnQuickPrayerToggle = document.getElementById('btn-quick-prayer-toggle');
const quickPrayersPopover = document.getElementById('quick-prayers-popover');

const candleModal = document.getElementById('candle-modal');
const inpCandlePrayer = document.getElementById('inp-candle-prayer');
const btnCandleCancel = document.getElementById('btn-candle-cancel');
const btnCandleConfirm = document.getElementById('btn-candle-confirm');

// Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt") DOM Elements
const btnActCommunityHall = document.getElementById('btn-act-community-hall');
const lblActCommunityHall = document.getElementById('lbl-act-community-hall');
const communityHallDockBadge = document.getElementById('community-hall-dock-badge');
const communityHallModal = document.getElementById('community-hall-modal');
const btnCloseCommunityHall = document.getElementById('btn-close-community-hall');
const chApprovedCountPill = document.getElementById('ch-approved-count-pill');
const btnWalkToCommunityHall = document.getElementById('btn-walk-to-community-hall');
const chSpotlightBox = document.getElementById('ch-spotlight-box');
const chSpotlightImg = document.getElementById('ch-spotlight-img');
const chSpotlightSlotBadge = document.getElementById('ch-spotlight-slot-badge');
const chSpotlightAuthor = document.getElementById('ch-spotlight-author');
const chSpotlightDate = document.getElementById('ch-spotlight-date');
const chSpotlightStory = document.getElementById('ch-spotlight-story');
const btnCloseChSpotlight = document.getElementById('btn-close-ch-spotlight');
const chWallGrid = document.getElementById('ch-wall-grid');
const chMySubmissionBox = document.getElementById('ch-my-submission-box');
const chMySubStatusBadge = document.getElementById('ch-my-sub-status-badge');
const chMySubImg = document.getElementById('ch-my-sub-img');
const chMySubAuthor = document.getElementById('ch-my-sub-author');
const chMySubStory = document.getElementById('ch-my-sub-story');
const goodDeedUploadForm = document.getElementById('good-deed-upload-form');
const inpGoodDeedPhoto = document.getElementById('inp-good-deed-photo');
const goodDeedDropzone = document.getElementById('good-deed-dropzone');
const goodDeedDropzoneEmpty = document.getElementById('good-deed-dropzone-empty');
const goodDeedPreviewWrap = document.getElementById('good-deed-preview-wrap');
const goodDeedPreviewImg = document.getElementById('good-deed-preview-img');
const inpGoodDeedAuthor = document.getElementById('inp-good-deed-author');
const inpGoodDeedStory = document.getElementById('inp-good-deed-story');
const goodDeedCharCounter = document.getElementById('good-deed-char-counter');
const goodDeedFeedbackEl = document.getElementById('good-deed-feedback');
const btnSubmitGoodDeed = document.getElementById('btn-submit-good-deed');

const entryModal = document.getElementById('entry-modal');
const entryModalHeading = document.getElementById('entry-modal-heading');
const entryModalDesc = document.getElementById('entry-modal-desc');
const entryCapacityPillEl = document.getElementById('entry-capacity-pill');
const entryForm = document.getElementById('entry-form');
const inpNickname = document.getElementById('inp-nickname');
const btnGenderMale = document.getElementById('btn-gender-male');
const btnGenderFemale = document.getElementById('btn-gender-female');
const selectedBodyNameEl = document.getElementById('selected-body-name');
const bodyTypeGridEl = document.getElementById('body-type-grid');
const selectedHairNameEl = document.getElementById('selected-hair-name');
const hairStyleGridEl = document.getElementById('hair-style-grid');
const selectedAccessoryNameEl = document.getElementById('selected-accessory-name');
const accessoryGridEl = document.getElementById('accessory-grid');
const selectedOutfitNameEl = document.getElementById('selected-outfit-name');
const outfitSwatchesEl = document.getElementById('outfit-swatches');
const entryErrorEl = document.getElementById('entry-error');
const entryPastoralDisclaimerEl = document.getElementById('entry-pastoral-disclaimer');
const btnCancelEdit = document.getElementById('btn-cancel-edit');
const btnEnterChurch = document.getElementById('btn-enter-church');

const queueWaitingBoxEl = document.getElementById('queue-waiting-box');
const queuePosValueEl = document.getElementById('queue-pos-value');
const queueTotalValueEl = document.getElementById('queue-total-value');
const queueRoomValueEl = document.getElementById('queue-room-value');
const btnLeaveQueue = document.getElementById('btn-leave-queue');

const tabSyncOverlay = document.getElementById('tab-sync-overlay');
const tabSyncTitleEl = document.getElementById('tab-sync-title');
const tabSyncSubtextEl = document.getElementById('tab-sync-subtext');
const tabSyncProgressWrapEl = document.getElementById('tab-sync-progress-wrap');
const tabSyncProgressFillEl = document.getElementById('tab-sync-progress-fill');
const tabSyncPctEl = document.getElementById('tab-sync-pct');

// ============================================================================
// THREE.JS SCENE, RENDERER & SACRED GOLDEN BLOOM
// ============================================================================
const initialViewW = Math.max(1, window.innerWidth);
const initialViewH = Math.max(1, window.innerHeight);
const initialIsMobile = initialViewW <= 820 || initialViewH <= 520;
const initialDpr = Math.min(window.devicePixelRatio || 1, initialIsMobile ? 1.35 : 2);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(initialDpr);
renderer.setSize(initialViewW, initialViewH, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b0e06);
scene.fog = new THREE.FogExp2(0x261408, 0.0042);

const camera = new THREE.PerspectiveCamera(
  52,
  initialViewW / initialViewH,
  0.2,
  260
);
camera.position.set(0, 5.2, 25.5);
camera.lookAt(0, 3.8, -9.0);

const composerTarget = new THREE.WebGLRenderTarget(
  Math.max(1, Math.floor(initialViewW * initialDpr)),
  Math.max(1, Math.floor(initialViewH * initialDpr)),
  {
    type: THREE.HalfFloatType,
    samples: initialIsMobile ? 0 : 4
  }
);
composerTarget.texture.name = 'EffectComposer.msaaRt1';

const composer = new EffectComposer(renderer, composerTarget);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(
    Math.max(4, Math.floor(initialViewW * initialDpr * 0.5)),
    Math.max(4, Math.floor(initialViewH * initialDpr * 0.5))
  ),
  0.48,
  0.65,
  0.76
);
composer.addPass(bloomPass);

const cathedral = new CathedralEnvironment(scene, { deferBuild: true });
const audio = new CathedralAudio();

// Celebrant Priest & Lay Lector for Holy Mass
const priest = new PriestCharacter(cathedral, cathedral.textures.softGlow);
scene.add(priest.group);

const lector = new LectorCharacter(cathedral, cathedral.textures.softGlow);
scene.add(lector.group);

const priestNameplate = createFixedOverlayNameplate('✟ Cha Chủ Tế', 'is-priest');
const lectorNameplate = createFixedOverlayNameplate('📖 Người Phục Vụ', 'is-lector');

function createFixedOverlayNameplate(label, extraClass) {
  const el = document.createElement('div');
  el.className = 'p-nameplate is-hidden';
  const pill = document.createElement('div');
  pill.className = `p-nameplate-pill ${extraClass}`;
  pill.textContent = label;
  el.appendChild(pill);
  overlayLayer.appendChild(el);
  return { root: el, pill };
}

const MOBILE_UI_MAX_WIDTH = 820;
const COMPACT_ACTION_MAX_WIDTH = 640;

function isMobileUiViewport() {
  return window.innerWidth <= MOBILE_UI_MAX_WIDTH || window.innerHeight <= 520;
}

function isPortraitMobileViewport() {
  return window.innerWidth <= MOBILE_UI_MAX_WIDTH && window.innerHeight > 520;
}

let wasMobileUiViewport = isMobileUiViewport();

function loadStoredHonorCollapsed(storageKey) {
  if (isMobileUiViewport()) return true;
  const saved = localStorage.getItem(storageKey);
  if (saved !== null) return saved === '1';
  return window.innerWidth <= 920;
}

let cachedViewW = initialViewW;
let cachedViewH = initialViewH;
let cachedCanvasRect = null;

function getCanvasRectFast() {
  if (!cachedCanvasRect) {
    cachedCanvasRect = canvas.getBoundingClientRect();
  }
  return cachedCanvasRect;
}

window.addEventListener(
  'scroll',
  () => {
    cachedCanvasRect = null;
  },
  { passive: true }
);

function handleResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  cachedViewW = w;
  cachedViewH = h;
  cachedCanvasRect = null;

  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = aspect < 0.72 ? 62 : w < 860 ? 56 : 50;
  camera.updateProjectionMatrix();

  const nowMobile = isMobileUiViewport();
  const targetDpr = Math.min(window.devicePixelRatio || 1, nowMobile ? 1.35 : 2);
  renderer.setPixelRatio(targetDpr);
  renderer.setSize(w, h, false);
  composer._pixelRatio = targetDpr;
  composer.setSize(w, h);
  bloomPass.setSize(
    Math.max(4, Math.floor(w * targetDpr * 0.5)),
    Math.max(4, Math.floor(h * targetDpr * 0.5))
  );

  if (nowMobile && !wasMobileUiViewport) {
    // Switching from desktop to mobile viewport: collapse side boards & chat drawer so panels never overlap
    honorLeftCollapsed = true;
    honorRightCollapsed = true;
    if (hasJoined && !isChatMinimized) {
      isChatMinimized = true;
      chatPanel.classList.add('is-hidden');
      if (btnChatFab) btnChatFab.classList.remove('is-active');
    }
  } else if (!nowMobile && wasMobileUiViewport) {
    // Returning to desktop viewport: restore saved desktop preferences
    honorLeftCollapsed =
      localStorage.getItem(HONOR_LEFT_COLLAPSED_KEY) !== null
        ? localStorage.getItem(HONOR_LEFT_COLLAPSED_KEY) === '1'
        : w <= 920;
    honorRightCollapsed =
      localStorage.getItem(HONOR_RIGHT_COLLAPSED_KEY) !== null
        ? localStorage.getItem(HONOR_RIGHT_COLLAPSED_KEY) === '1'
        : w <= 920;
  } else if (nowMobile && !honorLeftCollapsed && !honorRightCollapsed) {
    honorRightCollapsed = true;
  }
  wasMobileUiViewport = nowMobile;

  syncHonorBoardsVisibility();
  updateActionBarButtons();
  updateProximityPrompt();
  updateTouchJoystickVisibility();
}
window.addEventListener('resize', handleResize);

// ============================================================================
// CLIENT STATE & MULTIPLAYER ENTITY REGISTRY
// ============================================================================
const clientToken = getOrCreateBrowserToken();
let myProfile = loadSavedProfile();
let formGender = myProfile.gender;
let formOutfitId = myProfile.outfitId;
let formBodyType = myProfile.bodyType || 'balanced';
let formHairId = Number.isFinite(myProfile.hairId) ? myProfile.hairId : 0;
let formAccessoryId = Number.isFinite(myProfile.accessoryId) ? myProfile.accessoryId : 0;

const LOCAL_MUTE_STORAGE_KEY = 'nhaThoWeb_localMuted_v1';
const LOCAL_VOL_STORAGE_KEY = 'nhaThoWeb_localVol_v1';
let myPlayerId = null;
let hasJoined = false;
let isEditingProfile = false;
let isCleanHudHidden = false;
let localMuted = localStorage.getItem(LOCAL_MUTE_STORAGE_KEY) === '1';
const savedLocalVolRaw = Number(localStorage.getItem(LOCAL_VOL_STORAGE_KEY));
let localVolPct =
  Number.isFinite(savedLocalVolRaw) && savedLocalVolRaw >= 0 && savedLocalVolRaw <= 100
    ? Math.round(savedLocalVolRaw)
    : 100;
audio.applySettings({ localMuted, localMasterVolume: localVolPct / 100 });

// Map<playerId, { char: ParishionerCharacter, nameplateEl, pillEl, bubbleEl, lastBubbleText }>
const playersMap = new Map();
let onlineDirectory = [];
let totalCandlesLitCount = 8;
let realOnlinePlayersCount = 0;
let maxRealPlayersLimit = 100;
let waitingQueueTotalCount = 0;
let isWaitingInQueue = false;
let myQueuePosition = 0;

let lastServerSettings = {};
let currentMassState = { active: false };
let serverClockSkewMs = 0;
let liveDialogueSubtitle = '';
let liveDialogueFooter = '';
let localStepSpeechDoneAt = 0;

// Camera orbit state
let cameraMode = 'follow'; // 'follow' | 'overview'
let camYaw = 0;            // 0 = looking -Z straight toward High Altar
let camPitch = 0.24;       // vertical elevation angle (rad)
let camDist = 4.65;        // follow distance (m)
const smoothCamPos = new THREE.Vector3(0, 5.2, 25.5);
const smoothCamLook = new THREE.Vector3(0, 3.8, -9.0);

// Movement input state
const keysDown = new Set();
const joyVector = { x: 0, y: 0 }; // x: right (-1..1), y: forward (-1..1)
let hasMovedOnce = false;
let controlsHintTimer = null;
let lastNetMoveSentAt = 0;
let currentProximityAction = null; // { type: 'sit' | 'kneel' | 'candle', seatIndex?, slotIndex?, label }

// Chat UI state (Defaults to closed drawer for uncluttered 3D Cathedral view; inline bottom chat bar is always ready)
let isChatMinimized = true;
let unreadChatCount = 0;

// Two-sided Honor / Charity Boards & QR Donation state
// 2D floating side boards default to unpinned (hidden) so the 3D Cathedral stays wide open;
// users can open the centered Honor Board Modal anytime via "Bảng vàng", or pin the 2D side boards via Top-Right icon.
const HONOR_LEFT_COLLAPSED_KEY = 'nhaThoWeb_honorLeftCollapsed_v1';
const HONOR_RIGHT_COLLAPSED_KEY = 'nhaThoWeb_honorRightCollapsed_v1';
let sideBoardsPinned = false;
let honorLeftCollapsed = loadStoredHonorCollapsed(HONOR_LEFT_COLLAPSED_KEY);
let honorRightCollapsed = loadStoredHonorCollapsed(HONOR_RIGHT_COLLAPSED_KEY);

let currentDonations = {
  topDonations: [],
  recentDonations: [],
  totalApprovedCount: 0,
  totalApprovedAmount: 0
};
let qrDebounceTimer = null;
let honorTopOffset2d = 0;
let honorRecentOffset2d = 0;
let honorModalTab = 'recent'; // 'top' | 'recent'
let honorModalTopOffset = 0;
let honorModalRecentOffset = 0;

function isDonateModalOpen() {
  return Boolean(donateModal && !donateModal.classList.contains('is-hidden'));
}

function isHonorBoardModalOpen() {
  return Boolean(honorBoardModal && !honorBoardModal.classList.contains('is-hidden'));
}

// 100% Anonymous Confessional Booth & 1-by-1 Queue State (Max 5 minutes / turn)
const MASS_NO_CONFESS_TOAST =
  '⛪ Hiện đang cử hành Thánh Lễ — Cha đang dâng Lễ trên Cung Thánh, xin mời bạn hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé!';
let publicConfessionalState = {
  busy: false,
  massActive: false,
  queueCount: 0,
  maxDurationMs: 300000
};
let publicBoothDeadlinePerf = 0;
let myConfessionalStatus = 'idle'; // 'idle' | 'queued' | 'active'
let myConfessQueuePos = 0;
let myConfessQueueTotal = 0;
let activeConfessionSession = null;
let confessionLocalDeadlinePerf = 0;

function isMassCurrentlyActive() {
  return Boolean((currentMassState && currentMassState.active) || publicConfessionalState.massActive);
}

function sync3dConfessionalBoothState() {
  cathedral.updateConfessionalBooth({
    busy: publicConfessionalState.busy,
    queueCount: publicConfessionalState.queueCount,
    massActive: isMassCurrentlyActive()
  });
}

function formatConfessMmSs(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function setActiveConfessionSession(session) {
  activeConfessionSession = session || null;
  if (!session) {
    confessionLocalDeadlinePerf = 0;
    return;
  }
  const remMs = Number.isFinite(Number(session.remainingMs))
    ? Math.max(0, Number(session.remainingMs))
    : Math.max(0, Number(session.maxDurationMs) || 300000);
  confessionLocalDeadlinePerf = performance.now() + remMs;
}

function isConfessionalModalOpen() {
  return Boolean(confessionalModal && !confessionalModal.classList.contains('is-hidden'));
}

// ============================================================================
// ENTRY / PROFILE MODAL LOGIC (6 Body Shapes • 24 Outfits • 12 Hairstyles • 5 Accessories)
// ============================================================================
function numToHexCss(val, fallback = '#f5ecd8') {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return `#${val.toString(16).padStart(6, '0')}`;
}

function renderBodyTypeChips() {
  if (!bodyTypeGridEl) return;
  if (!BODY_TYPES.some((b) => b.id === formBodyType)) {
    formBodyType = 'balanced';
  }
  bodyTypeGridEl.innerHTML = '';
  BODY_TYPES.forEach((bt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${bt.id === formBodyType ? ' is-selected' : ''}`;
    btn.textContent = `${bt.icon} ${bt.label}`;
    btn.title = `Vóc dáng: ${bt.label}`;
    btn.addEventListener('click', () => {
      formBodyType = bt.id;
      renderBodyTypeChips();
    });
    bodyTypeGridEl.appendChild(btn);
  });
  const active = BODY_TYPES.find((b) => b.id === formBodyType) || BODY_TYPES[0];
  if (selectedBodyNameEl && active) selectedBodyNameEl.textContent = active.label;
}

function renderHairStyleChips() {
  if (!hairStyleGridEl) return;
  const list = formGender === 'female' ? FEMALE_HAIR_STYLES : MALE_HAIR_STYLES;
  if (!list.some((h) => h.id === formHairId)) {
    formHairId = 0;
  }
  hairStyleGridEl.innerHTML = '';
  list.forEach((hs) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${hs.id === formHairId ? ' is-selected' : ''}`;
    btn.textContent = hs.label;
    btn.title = `Kiểu tóc: ${hs.label}`;
    btn.addEventListener('click', () => {
      formHairId = hs.id;
      renderHairStyleChips();
    });
    hairStyleGridEl.appendChild(btn);
  });
  const active = list.find((h) => h.id === formHairId) || list[0];
  if (selectedHairNameEl && active) selectedHairNameEl.textContent = active.label;
}

function renderAccessoryChips() {
  if (!accessoryGridEl) return;
  if (!CHARACTER_ACCESSORIES.some((a) => a.id === formAccessoryId)) {
    formAccessoryId = 0;
  }
  accessoryGridEl.innerHTML = '';
  CHARACTER_ACCESSORIES.forEach((acc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${acc.id === formAccessoryId ? ' is-selected' : ''}`;
    btn.textContent = acc.label;
    btn.title = `Phụ kiện: ${acc.label}`;
    btn.addEventListener('click', () => {
      formAccessoryId = acc.id;
      renderAccessoryChips();
    });
    accessoryGridEl.appendChild(btn);
  });
  const active = CHARACTER_ACCESSORIES.find((a) => a.id === formAccessoryId) || CHARACTER_ACCESSORIES[0];
  if (selectedAccessoryNameEl && active) selectedAccessoryNameEl.textContent = active.label;
}

function renderOutfitSwatches() {
  const list = formGender === 'female' ? FEMALE_OUTFITS : MALE_OUTFITS;
  if (formOutfitId >= list.length || formOutfitId < 0) formOutfitId = 0;

  outfitSwatchesEl.innerHTML = '';
  list.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${item.id === formOutfitId ? ' is-selected' : ''}`;
    const secondaryHex = numToHexCss(item.accent ?? item.skirt ?? item.pants, item.swatch);
    btn.style.background = `linear-gradient(135deg, ${item.swatch} 0%, ${item.swatch} 64%, ${secondaryHex} 65%, ${secondaryHex} 100%)`;
    btn.title = item.label;
    btn.addEventListener('click', () => {
      formOutfitId = item.id;
      renderOutfitSwatches();
    });
    outfitSwatchesEl.appendChild(btn);
  });

  const active = list[formOutfitId] || list[0];
  selectedOutfitNameEl.textContent = active.label;
}

function setFormGender(gender) {
  formGender = gender === 'female' ? 'female' : 'male';
  btnGenderMale.classList.toggle('is-selected', formGender === 'male');
  btnGenderFemale.classList.toggle('is-selected', formGender === 'female');
  renderHairStyleChips();
  renderOutfitSwatches();
}

btnGenderMale.addEventListener('click', () => setFormGender('male'));
btnGenderFemale.addEventListener('click', () => setFormGender('female'));

// Initialize modal fields from localStorage
inpNickname.value = myProfile.nickname || '';
renderBodyTypeChips();
renderAccessoryChips();
setFormGender(myProfile.gender);

function showEntryError(msg, { isNotice = false } = {}) {
  if (!msg) {
    entryErrorEl.classList.add('is-hidden');
    entryErrorEl.classList.remove('is-notice');
    entryErrorEl.textContent = '';
    return;
  }
  entryErrorEl.classList.toggle('is-notice', Boolean(isNotice));
  entryErrorEl.textContent = msg;
  entryErrorEl.classList.remove('is-hidden');
}

function claimBrowserTabOwnership() {
  try {
    localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, `${MY_TAB_INSTANCE_ID}:${Date.now()}`);
  } catch (_e) {}
  if (browserSessionChannel) {
    try {
      browserSessionChannel.postMessage({
        type: 'SESSION_CLAIMED',
        tabId: MY_TAB_INSTANCE_ID,
        profile: myProfile,
        at: Date.now()
      });
    } catch (_e) {}
  }
}

function renderCapacityAndQueueUi() {
  const maxCap = Math.max(1, Number(maxRealPlayersLimit) || 100);
  const curReal = Math.max(0, Number(realOnlinePlayersCount) || 0);
  const qCount = Math.max(0, Number(waitingQueueTotalCount) || 0);
  const isFull = curReal >= maxCap;
  const rawTotalPresent = Math.max(curReal, onlineDirectory.length, playersMap.size);
  const displayPresent =
    isFull || qCount > 0
      ? Math.max(maxCap, rawTotalPresent)
      : maxCap > 1 && rawTotalPresent >= maxCap
        ? maxCap - 1
        : rawTotalPresent;

  if (entryCapacityPillEl) {
    entryCapacityPillEl.classList.toggle('is-full', isFull || qCount > 0);
    entryCapacityPillEl.classList.toggle('is-hidden', isEditingProfile || isWaitingInQueue);
    entryCapacityPillEl.textContent =
      qCount > 0
        ? `⏳ Hiện diện: ${displayPresent}/${maxCap} người • Hàng chờ: ${qCount}`
        : `👥 Hiện diện: ${displayPresent} / ${maxCap} người`;
  }

  if (queuePosValueEl) queuePosValueEl.textContent = `#${Math.max(1, myQueuePosition || 1)}`;
  if (queueTotalValueEl) queueTotalValueEl.textContent = `${Math.max(1, qCount || 1)} người`;
  if (queueRoomValueEl) queueRoomValueEl.textContent = `${displayPresent}/${maxCap}`;
}

function setQueueViewActive(active) {
  isWaitingInQueue = Boolean(active);
  if (!isWaitingInQueue) {
    myQueuePosition = 0;
  }
  if (entryForm) entryForm.classList.toggle('is-hidden', isWaitingInQueue);
  if (queueWaitingBoxEl) queueWaitingBoxEl.classList.toggle('is-hidden', !isWaitingInQueue);
  if (entryModalDesc) entryModalDesc.classList.toggle('is-hidden', isWaitingInQueue);
  renderCapacityAndQueueUi();
}

function setCleanHudHidden(hidden) {
  isCleanHudHidden = Boolean(hidden) && hasJoined;
  document.body.classList.toggle('is-hud-hidden', isCleanHudHidden);
  if (btnRestoreHud) {
    btnRestoreHud.classList.toggle('is-hidden', !isCleanHudHidden);
  }
}

function setJoinedHudVisible(visible) {
  const show = Boolean(visible);
  if (!show) {
    setCleanHudHidden(false);
    if (localVolPopover) localVolPopover.classList.add('is-hidden');
    if (quickPrayersPopover) quickPrayersPopover.classList.add('is-hidden');
  }
  if (playerHudRight) playerHudRight.classList.toggle('is-hidden', !show);
  if (rightActionDock) rightActionDock.classList.toggle('is-hidden', !show);
  if (bottomLeftControls) bottomLeftControls.classList.toggle('is-hidden', !show);
  if (bottomDock) bottomDock.classList.toggle('is-hidden', !show);
  if (bottomRightAudio) bottomRightAudio.classList.toggle('is-hidden', !show);
  if (questTrackerWrapEl) questTrackerWrapEl.classList.toggle('is-hidden', !show);
}

function scheduleControlsHintAutoFade() {
  if (!controlsHintEl) return;
  controlsHintEl.style.opacity = '';
  controlsHintEl.classList.remove('is-faded');
  if (controlsHintTimer) clearTimeout(controlsHintTimer);
  controlsHintTimer = setTimeout(() => {
    if (controlsHintEl) controlsHintEl.classList.add('is-faded');
  }, 7500);
}

function completeEnterCathedral(player, { fromQueue = false, tookOverTab = false } = {}) {
  if (!player || !player.playerId) return;
  claimBrowserTabOwnership();
  setQueueViewActive(false);
  myPlayerId = player.playerId;
  hasJoined = true;
  entryModal.classList.add('is-hidden');
  setJoinedHudVisible(true);
  updateMyProfileBadge();

  // Start with Chat History Drawer closed & 2D side boards unpinned so 90% of the 3D Cathedral view is unobstructed!
  setChatMinimized(true);
  syncHonorBoardsVisibility();
  updateTouchJoystickVisibility();
  scheduleControlsHintAutoFade();

  const localEntry = createOrUpdatePlayerEntity(player);
  if (localEntry) {
    const inCourtyardInit = localEntry.char.group.position.z > 31.8;
    localEntry._wasInCourtyard = inCourtyardInit;
    audio.setInCourtyard(inCourtyardInit);
    camYaw = 0;
    camPitch = 0.28;
    cameraMode = 'follow';
    updateCameraModeLabel();
    // Snap follow camera immediately behind local player so entering the church has zero camera swoop or frame hitch
    updateCamera(clock.elapsedTime, 1.0);
    clock.getDelta();
  }
  updateActionBarButtons();
  updateProximityPrompt(true);

  if (tookOverTab) {
    audio.playCandleChime();
    showCenterToast('🔄 Đã chuyển phiên điều khiển nhân vật sang tab này');
  } else if (fromQueue) {
    audio.playCandleChime();
    showCenterToast(`⛪ Đã tới lượt của bạn! Chào mừng bước vào ${lastServerSettings.churchTitle || 'Nhà Thờ'}`);
  } else if (lastServerSettings.welcomeNotice) {
    showCenterToast(`⛪ ${lastServerSettings.welcomeNotice}`);
  }

  // Announce Santa Claus if currently flying on the server-synchronized sky schedule
  if (cathedral && cathedral.santaFlyState && cathedral.santaFlyState.active) {
    setTimeout(() => {
      if (hasJoined && cathedral.santaFlyState && cathedral.santaFlyState.active) {
        announceSantaSkyAppearance();
      }
    }, 2800);
  }
}

function openEntryModal({ editMode = false } = {}) {
  isEditingProfile = editMode;
  setQueueViewActive(false);
  showEntryError('');
  inpNickname.value = myProfile.nickname || '';
  formBodyType = myProfile.bodyType || 'balanced';
  formHairId = Number.isFinite(myProfile.hairId) ? myProfile.hairId : 0;
  formAccessoryId = Number.isFinite(myProfile.accessoryId) ? myProfile.accessoryId : 0;
  formOutfitId = myProfile.outfitId || 0;
  renderBodyTypeChips();
  renderAccessoryChips();
  setFormGender(myProfile.gender);

  if (editMode) {
    entryModalHeading.textContent = 'TÙY CHỈNH NHÂN VẬT 3D';
    entryModalDesc.textContent = 'Đổi tên hiển thị, hình dáng cơ thể, kiểu tóc, phụ kiện và trang phục ngay trong Thánh Đường.';
    btnEnterChurch.textContent = '💾 Lưu Thay Đổi';
    btnCancelEdit.classList.remove('is-hidden');
    if (entryPastoralDisclaimerEl) entryPastoralDisclaimerEl.classList.add('is-hidden');
  } else {
    entryModalHeading.textContent = lastServerSettings.churchTitle || 'ĐẠI THÁNH ĐƯỜNG 3D';
    entryModalDesc.textContent =
      'Tạo hình dáng, kiểu tóc và trang phục nhân vật 3D để bước vào Đại Thánh Đường, tự do đi lại và cầu nguyện cùng cộng đoàn.';
    btnEnterChurch.textContent = '⛪ Bước Vào Nhà Thờ';
    btnCancelEdit.classList.add('is-hidden');
    if (entryPastoralDisclaimerEl) entryPastoralDisclaimerEl.classList.remove('is-hidden');
  }
  renderCapacityAndQueueUi();

  entryModal.classList.remove('is-hidden');
  if (!isMobileUiViewport() || !inpNickname.value.trim()) {
    setTimeout(() => inpNickname.focus(), 60);
  }
}

if (btnLeaveQueue) {
  btnLeaveQueue.addEventListener('click', () => {
    setQueueViewActive(false);
    socket.emit('player:leaveQueue');
  });
}

btnCancelEdit.addEventListener('click', () => {
  entryModal.classList.add('is-hidden');
  isEditingProfile = false;
});

entryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cleanName = inpNickname.value.replace(/\s+/g, ' ').trim();
  if (!cleanName) {
    showEntryError('Vui lòng nhập Tên Thánh hoặc Tên hiển thị của bạn.');
    inpNickname.focus();
    return;
  }

  showEntryError('');
  myProfile = {
    nickname: cleanName,
    gender: formGender,
    outfitId: formOutfitId,
    bodyType: formBodyType,
    hairId: formHairId,
    accessoryId: formAccessoryId
  };
  saveProfileLocal(myProfile);

  // Unlock Cathedral Audio on user gesture
  audio.unlock().catch(() => {});

  if (isEditingProfile && hasJoined) {
    socket.emit('player:updateProfile', myProfile, (res) => {
      if (res && res.ok) {
        entryModal.classList.add('is-hidden');
        isEditingProfile = false;
        updateMyProfileBadge();
        showCenterToast('✨ Đã cập nhật diện mạo nhân vật');
      } else {
        showEntryError((res && res.error) || 'Không thể cập nhật hồ sơ');
      }
    });
    return;
  }

  btnEnterChurch.disabled = true;
  socket.emit(
    'player:join',
    {
      token: clientToken,
      nickname: myProfile.nickname,
      gender: myProfile.gender,
      outfitId: myProfile.outfitId,
      bodyType: myProfile.bodyType,
      hairId: myProfile.hairId,
      accessoryId: myProfile.accessoryId
    },
    (res) => {
      btnEnterChurch.disabled = false;
      if (!res || !res.ok) {
        showEntryError((res && res.error) || 'Không thể kết nối vào Nhà Thờ, vui lòng thử lại.');
        return;
      }

      if (res.queued) {
        claimBrowserTabOwnership();
        myQueuePosition = res.position || 1;
        waitingQueueTotalCount = res.queueLength || 1;
        if (Number.isFinite(res.realOnlineCount)) realOnlinePlayersCount = res.realOnlineCount;
        if (Number.isFinite(res.maxRealPlayers)) maxRealPlayersLimit = res.maxRealPlayers;
        setQueueViewActive(true);
        if (res.tookOverTab) {
          showCenterToast('🔄 Đã chuyển lượt xếp hàng sang tab này');
        }
        return;
      }

      completeEnterCathedral(res.player, {
        fromQueue: false,
        tookOverTab: Boolean(res.tookOverTab)
      });
    }
  );
});

function updateMyProfileBadge() {
  const nick = String(myProfile.nickname || '').trim();
  if (myGenderIconEl) myGenderIconEl.textContent = myProfile.gender === 'female' ? '👩' : '👨';
  if (myNicknameLabelEl) myNicknameLabelEl.textContent = nick || 'Bạn';
  if (myAvatarInitialEl) {
    const firstMatch = nick.match(/\p{L}|\p{N}/u);
    myAvatarInitialEl.textContent = firstMatch ? firstMatch[0].toLocaleUpperCase('vi-VN') : 'B';
  }
  if (myProfileBadge) {
    myProfileBadge.title = `${nick || 'Bạn'} — Chạm để đổi tên hiển thị, giới tính hoặc trang phục`;
  }
}

// ============================================================================
// TOP HUD, RIGHT VERTICAL DOCK & BOTTOM QUICK CONTROLS
// ============================================================================
function toggleOnlinePopover(e) {
  if (e) e.stopPropagation();
  if (onlinePopover) onlinePopover.classList.toggle('is-hidden');
}

btnOnlineToggle.addEventListener('click', toggleOnlinePopover);
if (btnBlOnline) btnBlOnline.addEventListener('click', toggleOnlinePopover);
btnCloseOnline.addEventListener('click', () => {
  onlinePopover.classList.add('is-hidden');
});

document.addEventListener('pointerdown', (e) => {
  if (
    onlinePopover &&
    !onlinePopover.classList.contains('is-hidden') &&
    !onlinePopover.contains(e.target) &&
    !btnOnlineToggle.contains(e.target) &&
    !(btnBlOnline && btnBlOnline.contains(e.target))
  ) {
    onlinePopover.classList.add('is-hidden');
  }
  if (
    quickPrayersPopover &&
    !quickPrayersPopover.classList.contains('is-hidden') &&
    !quickPrayersPopover.contains(e.target) &&
    !(btnQuickPrayerToggle && btnQuickPrayerToggle.contains(e.target))
  ) {
    quickPrayersPopover.classList.add('is-hidden');
    if (btnQuickPrayerToggle) btnQuickPrayerToggle.classList.remove('is-active');
  }
  if (
    localVolPopover &&
    !localVolPopover.classList.contains('is-hidden') &&
    !localVolPopover.contains(e.target) &&
    !(btnVolPct && btnVolPct.contains(e.target))
  ) {
    localVolPopover.classList.add('is-hidden');
  }
});

if (btnEditProfile) {
  btnEditProfile.addEventListener('click', () => {
    openEntryModal({ editMode: true });
  });
}
if (myProfileBadge) {
  myProfileBadge.addEventListener('click', () => {
    openEntryModal({ editMode: true });
  });
}

if (btnDockCollapse && rightActionDock) {
  btnDockCollapse.addEventListener('click', () => {
    rightActionDock.classList.toggle('is-collapsed');
  });
}

if (btnTopHonorPill) {
  btnTopHonorPill.addEventListener('click', () => openHonorBoardModal('recent'));
}
if (btnDockHonor) {
  btnDockHonor.addEventListener('click', () => openHonorBoardModal('recent'));
}
if (btnToggleSideBoards) {
  btnToggleSideBoards.addEventListener('click', () => {
    if (lastServerSettings.donationEnabled === false) {
      showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
      return;
    }
    sideBoardsPinned = !sideBoardsPinned;
    if (sideBoardsPinned) {
      honorLeftCollapsed = false;
      honorRightCollapsed = isMobileUiViewport();
    }
    syncHonorBoardsVisibility();
    showCenterToast(
      sideBoardsPinned
        ? '📌 Đã bật 2 Bảng Công Ích nổi 2 bên màn hình'
        : '✨ Đã ẩn 2 Bảng Công Ích nổi cho thoáng màn hình (bấm "Bảng vàng" để xem)'
    );
  });
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function syncFullscreenButtonsUi() {
  const isFs = Boolean(document.fullscreenElement);
  if (btnTopFullscreen) btnTopFullscreen.classList.toggle('is-active', isFs);
  if (btnBlFullscreen) btnBlFullscreen.classList.toggle('is-active', isFs);
}

if (btnTopFullscreen) btnTopFullscreen.addEventListener('click', toggleFullscreen);
if (btnBlFullscreen) btnBlFullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenButtonsUi);

if (btnCleanHud) {
  btnCleanHud.addEventListener('click', () => {
    setCleanHudHidden(true);
    showCenterToast('👁️ Đã ẩn giao diện để ngắm Nhà Thờ 3D (nhấn phím H hoặc nút góc phải để hiện lại)');
  });
}
if (btnRestoreHud) {
  btnRestoreHud.addEventListener('click', () => setCleanHudHidden(false));
}

function updateCameraModeLabel() {
  const isOverview = cameraMode === 'overview';
  if (cameraModeLabel) {
    cameraModeLabel.textContent = isOverview ? 'Toàn cảnh' : 'Theo nhân vật';
  }
  if (btnCameraMode) btnCameraMode.classList.toggle('is-active', isOverview);
  if (btnBlCamera) btnBlCamera.classList.toggle('is-active', isOverview);
}

function toggleCameraMode() {
  cameraMode = cameraMode === 'follow' ? 'overview' : 'follow';
  updateCameraModeLabel();
  showCenterToast(
    cameraMode === 'overview'
      ? '🎥 Góc nhìn: Toàn cảnh Thánh Đường'
      : '🎥 Góc nhìn: Theo chân nhân vật'
  );
}

if (btnCameraMode) btnCameraMode.addEventListener('click', toggleCameraMode);
if (btnBlCamera) btnBlCamera.addEventListener('click', toggleCameraMode);
if (btnBlSit) btnBlSit.addEventListener('click', handleToggleSit);
if (btnBlConfessRoom) btnBlConfessRoom.addEventListener('click', openOrJoinConfessional);

function renderLocalAudioButton() {
  const effectiveMuted = localMuted || localVolPct <= 0;
  if (svgSpeakerOn) svgSpeakerOn.classList.toggle('is-hidden', effectiveMuted);
  if (svgSpeakerOff) svgSpeakerOff.classList.toggle('is-hidden', !effectiveMuted);
  if (btnAudioToggle) btnAudioToggle.classList.toggle('is-muted', effectiveMuted);
  if (lblLocalVol) {
    lblLocalVol.textContent = localMuted ? '0%' : `${localVolPct}%`;
  }
  if (inpLocalVol) {
    inpLocalVol.value = String(localMuted ? 0 : localVolPct);
  }
}
renderLocalAudioButton();

btnAudioToggle.addEventListener('click', async () => {
  const wasMuted = localMuted;
  localMuted = !localMuted;
  if (!localMuted && localVolPct <= 0) {
    localVolPct = 100;
    try {
      localStorage.setItem(LOCAL_VOL_STORAGE_KEY, String(localVolPct));
    } catch (_e) {}
  }
  try {
    localStorage.setItem(LOCAL_MUTE_STORAGE_KEY, localMuted ? '1' : '0');
  } catch (_e) {}
  renderLocalAudioButton();
  // Apply unmute synchronously inside the direct user-gesture stack BEFORE awaiting unlock()!
  audio.applySettings({ localMuted, localMasterVolume: localVolPct / 100 });
  if (!localMuted) {
    await audio.unlock().catch(() => {});
    if (wasMuted) {
      resumeConfessionalVoiceAfterUnmuteIfNeeded();
    }
  }
});

if (btnVolPct && localVolPopover) {
  btnVolPct.addEventListener('click', (e) => {
    e.stopPropagation();
    localVolPopover.classList.toggle('is-hidden');
  });
}

if (inpLocalVol) {
  inpLocalVol.addEventListener('input', async () => {
    const wasMuted = localMuted;
    const val = Math.max(0, Math.min(100, Math.round(Number(inpLocalVol.value) || 0)));
    localVolPct = val;
    localMuted = val <= 0;
    try {
      localStorage.setItem(LOCAL_VOL_STORAGE_KEY, String(localVolPct));
      localStorage.setItem(LOCAL_MUTE_STORAGE_KEY, localMuted ? '1' : '0');
    } catch (_e) {}
    renderLocalAudioButton();
    audio.applySettings({ localMuted, localMasterVolume: localVolPct / 100 });
    if (!localMuted) {
      await audio.unlock().catch(() => {});
      if (wasMuted) {
        resumeConfessionalVoiceAfterUnmuteIfNeeded();
      }
    }
  });
}

if (btnMusicInfo) {
  btnMusicInfo.addEventListener('click', async () => {
    await audio.unlock().catch(() => {});
    if (audio.inCourtyard) {
      if (lastServerSettings.audioEnabled === false) {
        showCenterToast('🔇 Nhạc nền hiện đang tạm tắt');
        return;
      }
      audio.nextNoelTrack();
      const noelTrack = audio.getCurrentNoelTrack();
      if (noelTrack) {
        showCenterToast(
          `🎄 Nhạc Noel Sân Nhà Thờ (${audio.noelTrackIndex + 1}/${audio.noelPlaylist.length}): ${noelTrack.title}`
        );
      }
      return;
    }
    if (currentMassState && currentMassState.active) {
      showCenterToast(
        `🎵 Đang cử hành Thánh Lễ: ${currentMassState.riteTitle || currentMassState.sectionTitle || 'Phụng vụ Thánh Lễ'}`
      );
      return;
    }
    const mode = lastServerSettings.musicMode;
    if (lastServerSettings.audioEnabled === false || mode === 'off') {
      showCenterToast('🔇 Nhạc nền Nhà Thờ hiện đang tạm tắt');
      return;
    }
    if (mode === 'synth') {
      showCenterToast('🎹 Đang phát: Đàn Đại Quản Cầm Nhà Thờ (Synth Organ)');
      return;
    }
    const curFile = audio.currentTrackFile || '01-ave-maria-hoa-tau.mp3';
    const cleanName =
      curFile === '01-ave-maria-hoa-tau.mp3'
        ? 'Ave Maria Hòa Tấu (Nhạc nền không lời nhẹ nhàng)'
        : curFile.replace(/\.(mp3|ogg)$/i, '').replace(/[-_]+/g, ' ');
    showCenterToast(`🎹 Nhạc nền Thánh Đường: ${cleanName}`);
  });
}

btnLeaveChurch.addEventListener('click', () => {
  if (!hasJoined) return;
  socket.emit('player:leave', () => {
    if (myPlayerId) {
      removePlayerEntity(myPlayerId, { walkOut: false });
    }
    hasJoined = false;
    myPlayerId = null;
    setJoinedHudVisible(false);
    joystickZone.classList.add('is-hidden');
    chatPanel.classList.add('is-hidden');
    if (btnChatFab) btnChatFab.classList.remove('is-active');
    closeDonateModal();
    closeHonorBoardModal();
    resetConfessionalClientState();
    syncHonorBoardsVisibility();
    cameraMode = 'overview';
    updateCameraModeLabel();
    openEntryModal({ editMode: false });
  });
});

// ============================================================================
// MULTIPLAYER 3D PLAYER ENTITIES & OVERLAY PROJECTION
// ============================================================================
function createOrUpdatePlayerEntity(pData) {
  if (!pData || !pData.playerId) return null;
  const isLocal = pData.playerId === myPlayerId;
  let entry = playersMap.get(pData.playerId);

  if (entry && entry.char.isExiting) {
    scene.remove(entry.char.group);
    entry.char.dispose();
    entry.nameplateEl.remove();
    entry.bubbleEl.remove();
    playersMap.delete(pData.playerId);
    entry = null;
  }

  if (!entry) {
    const char = new ParishionerCharacter(pData, cathedral, cathedral.textures.softGlow, { isLocal });
    char.massPosture = currentMassState.active ? (currentMassState.posture || 'sit') : 'sit';
    scene.add(char.group);

    const nameplateEl = document.createElement('div');
    nameplateEl.className = 'p-nameplate';
    const pillEl = document.createElement('div');
    pillEl.className = `p-nameplate-pill${isLocal ? ' is-self' : ''}`;
    nameplateEl.appendChild(pillEl);
    overlayLayer.appendChild(nameplateEl);

    const bubbleEl = document.createElement('div');
    bubbleEl.className = 'p-bubble is-hidden';
    overlayLayer.appendChild(bubbleEl);

    entry = { char, nameplateEl, pillEl, bubbleEl, lastBubbleText: '' };
    playersMap.set(pData.playerId, entry);
  } else {
    const roleChanged = entry.char.isLocal !== isLocal;
    if (roleChanged) {
      entry.char.isLocal = isLocal;
      entry.char.buildBodyMesh(entry.char.seed);
      entry.pillEl.classList.toggle('is-self', isLocal);
    }
    entry.char.updateAppearance({
      nickname: pData.nickname,
      gender: pData.gender,
      outfitId: pData.outfitId,
      bodyType: pData.bodyType,
      hairId: pData.hairId,
      accessoryId: pData.accessoryId
    });
    if (roleChanged && isLocal) {
      entry.char.group.visible = true;
      if (Number.isFinite(pData.x) && Number.isFinite(pData.z)) {
        entry.char.group.position.set(pData.x, Number.isFinite(pData.y) ? pData.y : 0, pData.z);
        entry.char.netTargetPos.copy(entry.char.group.position);
      }
      if (Number.isFinite(pData.rotY)) {
        entry.char.group.rotation.y = pData.rotY;
        entry.char.targetRotationY = pData.rotY;
      }
      if (pData.pose) {
        entry.char.poseState = pData.pose;
        entry.char.netPose = pData.pose;
      }
      entry.char.pewSeat = pData.pewSeat ?? null;
      entry.char.kneelSlot = pData.kneelSlot ?? null;
      entry.char.applyPoseImmediate(entry.char.poseState, 0);
    } else if (!isLocal) {
      entry.char.syncRemoteState(pData);
      if (roleChanged) {
        entry.char.applyPoseImmediate(entry.char.poseState, 0);
      }
    }
  }

  const genderBadge = pData.gender === 'female' ? '👩' : '👨';
  entry.pillEl.textContent = isLocal
    ? `⭐ ${pData.nickname} (Bạn)`
    : `${genderBadge} ${pData.nickname}`;

  return entry;
}

function removePlayerEntity(playerId, { walkOut = true } = {}) {
  const entry = playersMap.get(playerId);
  if (!entry) return;

  const cleanup = () => {
    scene.remove(entry.char.group);
    entry.char.dispose();
    entry.nameplateEl.remove();
    entry.bubbleEl.remove();
    playersMap.delete(playerId);
  };

  if (walkOut && !document.hidden && playerId !== myPlayerId) {
    entry.bubbleEl.classList.add('is-hidden');
    entry.char.walkOutAndExit(cleanup);
  } else {
    cleanup();
  }
}

function clearAllPlayerEntities() {
  for (const pid of Array.from(playersMap.keys())) {
    removePlayerEntity(pid, { walkOut: false });
  }
}

function getLocalEntry() {
  return myPlayerId ? playersMap.get(myPlayerId) : null;
}

function getOccupiedPewSeatsSet(excludePlayerId = null) {
  const set = new Set();
  for (const [pid, entry] of playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    if (entry.char.pewSeat !== null && entry.char.pewSeat !== undefined) {
      set.add(entry.char.pewSeat);
    }
  }
  return set;
}

function getOccupiedKneelSlotsSet(excludePlayerId = null) {
  const set = new Set();
  for (const [pid, entry] of playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    if (entry.char.kneelSlot !== null && entry.char.kneelSlot !== undefined) {
      set.add(entry.char.kneelSlot);
    }
  }
  return set;
}

function getOccupiedCourtyardSeatsCoords(excludePlayerId = null) {
  const coords = [];
  for (const [pid, entry] of playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    if (entry.char.poseState === 'seated' && entry.char.group.position.z > 32.8) {
      coords.push({ x: entry.char.group.position.x, z: entry.char.group.position.z });
    }
  }
  return coords;
}

function refreshKneelerFloorHalos() {
  const occ = getOccupiedKneelSlotsSet(null);
  const totalSlots = cathedral.kneelSlotPositions ? cathedral.kneelSlotPositions.length : 15;
  for (let i = 0; i < totalSlots; i++) {
    cathedral.setKneelerHighlight(i, occ.has(i));
  }
}

// ============================================================================
// FREE-ROAM CONTROLS: KEYBOARD (WASD / ARROWS), TOUCH JOYSTICK & CAMERA ORBIT
// ============================================================================
function isTypingInInput() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
}

  window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isConfessionalModalOpen()) {
      e.preventDefault();
      if (
        myConfessionalStatus === 'active' &&
        activeConfessionSession &&
        activeConfessionSession.penanceCompleted
      ) {
        leaveConfessionalOrQueue();
      } else {
        minimizeConfessionalModal();
      }
      return;
    }
    if (isCommunityHallModalOpen()) {
      e.preventDefault();
      closeCommunityHallModal();
      return;
    }
    if (isDonateModalOpen()) {
      e.preventDefault();
      closeDonateModal();
      return;
    }
    if (isHonorBoardModalOpen()) {
      e.preventDefault();
      closeHonorBoardModal();
      return;
    }
    if (!candleModal.classList.contains('is-hidden')) {
      e.preventDefault();
      closeCandleModal();
      return;
    }
    if (isTypingInInput()) {
      document.activeElement.blur();
      return;
    }
    if (isCleanHudHidden) {
      e.preventDefault();
      setCleanHudHidden(false);
      return;
    }
  }

  if (isHonorBoardModalOpen() && !isTypingInInput()) {
    if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      stepHonorModalPage(-1);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      stepHonorModalPage(1);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setHonorModalTab('top');
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setHonorModalTab('recent');
      return;
    }
  }

  // Press Enter while roaming to jump straight into the bottom inline chat input
  if (
    e.key === 'Enter' &&
    hasJoined &&
    entryModal.classList.contains('is-hidden') &&
    candleModal.classList.contains('is-hidden') &&
    !isDonateModalOpen() &&
    !isHonorBoardModalOpen() &&
    !isConfessionalModalOpen() &&
    !isCommunityHallModalOpen()
  ) {
    if (!isTypingInInput()) {
      e.preventDefault();
      if (isCleanHudHidden) setCleanHudHidden(false);
      chatInput.focus();
      return;
    }
  }

  if (
    isTypingInInput() ||
    !hasJoined ||
    !entryModal.classList.contains('is-hidden') ||
    !candleModal.classList.contains('is-hidden') ||
    isDonateModalOpen() ||
    isHonorBoardModalOpen() ||
    isConfessionalModalOpen() ||
    isCommunityHallModalOpen()
  ) {
    return;
  }

  if (e.code === 'KeyH') {
    e.preventDefault();
    setCleanHudHidden(!isCleanHudHidden);
    return;
  }

  // While actively inside the Confessional Booth (with modal minimized), NEVER let [E] teleport onto a pew seat!
  if (myConfessionalStatus === 'active') {
    if (!activeConfessionSession) {
      resetConfessionalClientState();
    } else {
      if (e.code === 'KeyE' || e.code === 'KeyC') {
        e.preventDefault();
        openConfessionalModalUi();
        return;
      }
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyF' ||
        e.code === 'KeyG'
      ) {
        e.preventDefault();
        notifyLockedInsideConfessional();
        return;
      }
    }
  }

  if (
    e.code === 'KeyW' ||
    e.code === 'KeyA' ||
    e.code === 'KeyS' ||
    e.code === 'KeyD' ||
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown' ||
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight'
  ) {
    keysDown.add(e.code);
  } else if (e.code === 'KeyE') {
    e.preventDefault();
    triggerProximityOrSitAction();
  } else if (e.code === 'KeyF') {
    e.preventDefault();
    openCandleModal();
  } else if (e.code === 'KeyC') {
    e.preventDefault();
    openOrJoinConfessional();
  } else if (e.code === 'KeyG') {
    e.preventDefault();
    if (lastServerSettings.donationEnabled !== false) {
      openDonateModal();
    }
  } else if (e.code === 'KeyB') {
    e.preventDefault();
    handleVisitOrLeaveGrotto();
  } else if (e.code === 'KeyV') {
    e.preventDefault();
    openCommunityHallModal();
  } else if (e.code === 'KeyQ') {
    e.preventDefault();
    toggleQuestTrackerCard();
  }
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  keysDown.clear();
  lastFreeMouseX = null;
  lastFreeMouseY = null;
  isMouseOverCanvas = false;
});

chatInput.addEventListener('focus', () => {
  keysDown.clear();
});

// Touch Joystick (Multi-touch safe)
function isTouchCapable() {
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

function updateTouchJoystickVisibility() {
  const blockedByMobileChat = isPortraitMobileViewport() && !isChatMinimized;
  const shouldShow =
    hasJoined &&
    !blockedByMobileChat &&
    (isTouchCapable() || window.innerWidth <= 860);
  joystickZone.classList.toggle('is-hidden', !shouldShow);
}

let activeJoyPointerId = null;

function updateJoystickFromPointer(clientX, clientY) {
  const rect = joystickBase.getBoundingClientRect();
  const maxRadius = Math.max(22, (rect.width || 96) * 0.34);
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }

  joystickStick.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  joyVector.x = dx / maxRadius;
  joyVector.y = -dy / maxRadius; // Up on screen = +forward
}

function resetJoystick() {
  activeJoyPointerId = null;
  joyVector.x = 0;
  joyVector.y = 0;
  joystickStick.style.transform = 'translate(0px, 0px)';
}

joystickBase.addEventListener('pointerdown', (e) => {
  if (activeJoyPointerId !== null) return;
  activeJoyPointerId = e.pointerId;
  joystickBase.setPointerCapture(e.pointerId);
  updateJoystickFromPointer(e.clientX, e.clientY);
});

joystickBase.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activeJoyPointerId) return;
  updateJoystickFromPointer(e.clientX, e.clientY);
});

joystickBase.addEventListener('pointerup', (e) => {
  if (e.pointerId === activeJoyPointerId) resetJoystick();
});
joystickBase.addEventListener('pointercancel', (e) => {
  if (e.pointerId === activeJoyPointerId) resetJoystick();
});

// 3D Canvas Drag to Orbit Camera + 2-Finger Pinch Zoom + Tap on 3D Golden Honor Boards
let activeCamPointerId = null;
let lastCamDragX = 0;
let lastCamDragY = 0;
let camPointerMovedDist = 0;
const canvasPointers = new Map(); // pointerId -> { x, y }
let lastPinchDist = 0;
const boardRaycaster = new THREE.Raycaster();
const boardPointerNdc = new THREE.Vector2();

function getHit3dDonationBoardSide(clientX, clientY) {
  if (!hasJoined || lastServerSettings.donationEnabled === false) return null;
  if (!cathedral.donationBoardHitMeshes || cathedral.donationBoardHitMeshes.length === 0) return null;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return null;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.donationBoardHitMeshes, false);
  if (!hits.length) return null;
  const hitSide = hits[0].object && hits[0].object.userData && hits[0].object.userData.boardSide;
  return hitSide === 'right' ? 'right' : 'left';
}

function hitTest3dDonationBoard(clientX, clientY) {
  return getHit3dDonationBoardSide(clientX, clientY) !== null;
}

function hitTest3dGrottoDonationBox(clientX, clientY) {
  if (!hasJoined || lastServerSettings.donationEnabled === false) return false;
  if (!cathedral.grottoDonationBoxHitMeshes || cathedral.grottoDonationBoxHitMeshes.length === 0) return false;
  if (cathedral.grottoDonationBox && !cathedral.grottoDonationBox.group.visible) return false;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return false;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.grottoDonationBoxHitMeshes, false);
  return hits.length > 0;
}

function hitTest3dConfessionalBooth(clientX, clientY) {
  if (!hasJoined) return false;
  if (!cathedral.confessionalHitMeshes || cathedral.confessionalHitMeshes.length === 0) return false;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return false;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.confessionalHitMeshes, false);
  return hits.length > 0;
}

function getHit3dShrineType(clientX, clientY) {
  if (!hasJoined) return null;
  if (!cathedral.shrineHitMeshes || cathedral.shrineHitMeshes.length === 0) return null;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return null;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.shrineHitMeshes, false);
  if (!hits.length) return null;
  const shrineType = hits[0].object && hits[0].object.userData && hits[0].object.userData.shrineType;
  return shrineType === 'mary' || shrineType === 'joseph' ? shrineType : null;
}

function getHit3dCommunityHall(clientX, clientY) {
  if (!hasJoined) return null;
  if (!cathedral.communityHallHitMeshes || cathedral.communityHallHitMeshes.length === 0) return null;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return null;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.communityHallHitMeshes, false);
  if (!hits.length) return null;
  for (const h of hits) {
    if (h.object && h.object.userData && Number.isFinite(h.object.userData.goodDeedSlotIndex)) {
      return { hit: true, slotIndex: h.object.userData.goodDeedSlotIndex };
    }
  }
  return { hit: true, slotIndex: null };
}

function hitTest3dCommunityHall(clientX, clientY) {
  return getHit3dCommunityHall(clientX, clientY) !== null;
}

function getHit3dCourtyardBench(clientX, clientY) {
  if (!hasJoined) return null;
  if (!cathedral.courtyardBenchHitMeshes || cathedral.courtyardBenchHitMeshes.length === 0) return null;
  const rect = getCanvasRectFast();
  if (!rect.width || !rect.height) return null;
  boardPointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  boardPointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  boardRaycaster.setFromCamera(boardPointerNdc, camera);
  const hits = boardRaycaster.intersectObjects(cathedral.courtyardBenchHitMeshes, false);
  if (!hits.length) return null;
  const bIdx = hits[0].object && hits[0].object.userData && hits[0].object.userData.benchIndex;
  return Number.isFinite(bIdx) ? bIdx : null;
}

function hitTest3dCourtyardBench(clientX, clientY) {
  return getHit3dCourtyardBench(clientX, clientY) !== null;
}

function getTwoPointerDistance() {
  const pts = Array.from(canvasPointers.values());
  if (pts.length < 2) return 0;
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

let lastFreeMouseX = null;
let lastFreeMouseY = null;
let lastFreeMouseMoveAt = 0;
let isMouseOverCanvas = false;

function isAnyModalBlockingWorldLook() {
  return (
    !hasJoined ||
    !entryModal.classList.contains('is-hidden') ||
    !candleModal.classList.contains('is-hidden') ||
    isDonateModalOpen() ||
    isHonorBoardModalOpen() ||
    isConfessionalModalOpen() ||
    isCommunityHallModalOpen()
  );
}

canvas.addEventListener('pointerenter', (e) => {
  if (e.pointerType === 'mouse') {
    isMouseOverCanvas = true;
    lastFreeMouseX = e.clientX;
    lastFreeMouseY = e.clientY;
    lastFreeMouseMoveAt = performance.now();
  }
});

canvas.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') {
    isMouseOverCanvas = false;
    lastFreeMouseX = null;
    lastFreeMouseY = null;
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerId === activeJoyPointerId) return;
  if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;

  // On mobile portrait, touching the open 3D world dismisses open chat / keyboard so user can roam freely
  if (hasJoined && isPortraitMobileViewport() && !isChatMinimized) {
    if (document.activeElement === chatInput) {
      chatInput.blur();
    }
    setChatMinimized(true);
  }

  // Clear any stale pointer state if a previous pointerup was swallowed outside the canvas
  if (e.pointerType === 'mouse') {
    canvasPointers.clear();
    activeCamPointerId = null;
    lastPinchDist = 0;
    lastFreeMouseX = e.clientX;
    lastFreeMouseY = e.clientY;
    lastFreeMouseMoveAt = performance.now();
    isMouseOverCanvas = true;
  } else if (activeCamPointerId !== null && !canvasPointers.has(activeCamPointerId)) {
    activeCamPointerId = null;
  }

  canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch (_e) {}

  if (canvasPointers.size === 2) {
    lastPinchDist = getTwoPointerDistance();
    camPointerMovedDist = 999; // Disable single-tap trigger during pinch
    return;
  }

  if (activeCamPointerId === null) {
    activeCamPointerId = e.pointerId;
    lastCamDragX = e.clientX;
    lastCamDragY = e.clientY;
    camPointerMovedDist = 0;
  }
});

let lastHoverRaycastAt = 0;

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && e.buttons === 0 && activeCamPointerId === e.pointerId) {
    releaseCanvasPointer(e, false);
  }

  if (canvasPointers.has(e.pointerId)) {
    canvasPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  if (canvasPointers.size >= 2 && hasJoined) {
    const newDist = getTwoPointerDistance();
    if (lastPinchDist > 0 && newDist > 0) {
      const delta = lastPinchDist - newDist;
      if (cameraMode !== 'follow') {
        cameraMode = 'follow';
        updateCameraModeLabel();
      }
      const pinchScale = camDist > 18.0 ? 0.036 : 0.020;
      camDist = Math.max(2.1, Math.min(68.0, camDist + delta * pinchScale));
    }
    lastPinchDist = newDist;
    return;
  }

  // PC HOVER RAYCAST ONLY (no free mouse-follow camera rotation when e.buttons === 0 so clicking 3D walls/objects is effortless!):
  if (e.pointerType === 'mouse' && e.buttons === 0 && e.pointerId !== activeCamPointerId) {
    isMouseOverCanvas = true;
    const nowPerf = performance.now();

    if (hasJoined && !isAnyModalBlockingWorldLook()) {
      if (nowPerf - lastHoverRaycastAt >= 55) {
        lastHoverRaycastAt = nowPerf;
        const hoverInteractive =
          hitTest3dConfessionalBooth(e.clientX, e.clientY) ||
          hitTest3dGrottoDonationBox(e.clientX, e.clientY) ||
          hitTest3dCommunityHall(e.clientX, e.clientY) ||
          hitTest3dCourtyardBench(e.clientX, e.clientY) ||
          hitTest3dDonationBoard(e.clientX, e.clientY) ||
          getHit3dShrineType(e.clientX, e.clientY) !== null;
        const nextCursor = hoverInteractive ? 'pointer' : '';
        if (canvas.style.cursor !== nextCursor) {
          canvas.style.cursor = nextCursor;
        }
      }
      lastFreeMouseX = e.clientX;
      lastFreeMouseY = e.clientY;
      lastFreeMouseMoveAt = nowPerf;
    }
    return;
  }

  if (e.pointerId !== activeCamPointerId) {
    return;
  }
  const dx = e.clientX - lastCamDragX;
  const dy = e.clientY - lastCamDragY;
  camPointerMovedDist += Math.hypot(dx, dy);
  lastCamDragX = e.clientX;
  lastCamDragY = e.clientY;
  if (e.pointerType === 'mouse') {
    lastFreeMouseX = e.clientX;
    lastFreeMouseY = e.clientY;
    lastFreeMouseMoveAt = performance.now();
  }

  if (cameraMode !== 'follow' && hasJoined) {
    cameraMode = 'follow';
    updateCameraModeLabel();
  }

  camYaw -= dx * 0.0065;
  camPitch = Math.max(-0.46, Math.min(0.88, camPitch + dy * 0.0052));
});

function releaseCanvasPointer(e, allowTap) {
  canvasPointers.delete(e.pointerId);
  if (canvasPointers.size < 2) {
    lastPinchDist = 0;
  }

  if (e.pointerId === activeCamPointerId) {
    const wasTap = allowTap && camPointerMovedDist < 18 && canvasPointers.size === 0;
    activeCamPointerId = null;

    if (canvasPointers.size === 1) {
      const [remId, remPt] = canvasPointers.entries().next().value;
      activeCamPointerId = remId;
      lastCamDragX = remPt.x;
      lastCamDragY = remPt.y;
      camPointerMovedDist = 999;
    }

    if (
      wasTap &&
      hasJoined &&
      entryModal.classList.contains('is-hidden') &&
      candleModal.classList.contains('is-hidden') &&
      !isDonateModalOpen() &&
      !isHonorBoardModalOpen() &&
      !isConfessionalModalOpen() &&
      !isCommunityHallModalOpen()
    ) {
      if (hitTest3dConfessionalBooth(e.clientX, e.clientY)) {
        openOrJoinConfessional();
      } else if (hitTest3dGrottoDonationBox(e.clientX, e.clientY)) {
        openDonateModal();
      } else {
        const chHit = getHit3dCommunityHall(e.clientX, e.clientY);
        if (chHit) {
          openCommunityHallModal({ slotIndex: chHit.slotIndex });
        } else {
          const shrineType = getHit3dShrineType(e.clientX, e.clientY);
          if (shrineType === 'mary') {
            handlePrayAtMarianShrine();
          } else if (shrineType === 'joseph') {
            handlePrayAtJosephShrine();
          } else {
            const benchIdx = getHit3dCourtyardBench(e.clientX, e.clientY);
            if (benchIdx !== null) {
              handleSitAtCourtyardBench(benchIdx);
            } else {
              const boardSide = getHit3dDonationBoardSide(e.clientX, e.clientY);
              if (boardSide) {
                openHonorBoardModal(boardSide === 'right' ? 'recent' : 'top');
              }
            }
          }
        }
      }
    }
  }
}

canvas.addEventListener('pointerup', (e) => releaseCanvasPointer(e, true));
canvas.addEventListener('pointercancel', (e) => releaseCanvasPointer(e, false));
canvas.addEventListener('lostpointercapture', (e) => releaseCanvasPointer(e, false));
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === activeCamPointerId || canvasPointers.has(e.pointerId)) {
    releaseCanvasPointer(e, false);
  }
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === activeCamPointerId || canvasPointers.has(e.pointerId)) {
    releaseCanvasPointer(e, false);
  }
});

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!hasJoined) return;
    e.preventDefault();
    if (cameraMode !== 'follow') {
      cameraMode = 'follow';
      updateCameraModeLabel();
    }
    const zoomStepScale = camDist > 18.0 ? 0.011 : camDist > 10.0 ? 0.0075 : 0.0048;
    camDist = Math.max(2.1, Math.min(68.0, camDist + e.deltaY * zoomStepScale));
  },
  { passive: false }
);

// ============================================================================
// SACRED ACTIONS: SIT ON PEW, KNEEL PRAY, LIGHT VOTIVE CANDLE, CLASP HANDS
// ============================================================================
let hasUnflushedTurnRot = false;

function emitLocalMoveImmediate() {
  const local = getLocalEntry();
  if (!local || !socket) return;
  const c = local.char;
  if (
    myConfessionalStatus === 'active' ||
    (myConfessionalStatus === 'queued' && c.poseState === 'queuing_confession')
  ) {
    refreshKneelerFloorHalos();
    return;
  }
  lastNetMoveSentAt = performance.now();
  hasUnflushedTurnRot = false;
  socket.emit('player:move', {
    x: c.group.position.x,
    y: c.group.position.y,
    z: c.group.position.z,
    rotY: c.targetRotationY,
    pose: c.poseState,
    pewSeat: c.pewSeat,
    kneelSlot: c.kneelSlot
  });
  refreshKneelerFloorHalos();
}

function updateActionBarButtons() {
  const local = getLocalEntry();
  if (!local) {
    if (lblActSit) lblActSit.textContent = 'Ngồi ghế';
    if (lblActKneel) lblActKneel.textContent = 'Quỳ lễ';
    return;
  }
  const pose = local.char.poseState;

  const isSeated = pose === 'seated';
  const isKneeling = pose === 'kneeling_altar' || pose === 'kneeling_vip';
  const isPraying = pose === 'praying';
  const lockedInBooth = myConfessionalStatus === 'active';

  btnActSit.classList.toggle('is-active', isSeated);
  if (btnBlSit) btnBlSit.classList.toggle('is-active', isSeated);
  lblActSit.textContent = isSeated ? 'Đứng dậy' : 'Ngồi ghế';

  btnActKneel.classList.toggle('is-active', isKneeling);
  lblActKneel.textContent = isKneeling ? 'Đứng dậy' : 'Quỳ lễ';

  if (btnActPray) btnActPray.classList.toggle('is-active', isPraying);

  [btnActSit, btnActKneel, btnActCandle, btnActGrotto, btnActCommunityHall, btnActPray, btnActDonate, btnDockHonor, btnBlSit, btnBlGrotto].forEach((btn) => {
    if (!btn) return;
    btn.classList.toggle('is-disabled', lockedInBooth);
    btn.disabled = lockedInBooth;
  });

  const inGrottoCourtyard = local.char.group.position.z > 33.2;
  const nearCommunityHallNow =
    local.char.group.position.z > 33.2 && local.char.group.position.x < -5.5;
  if (btnActGrotto) btnActGrotto.classList.toggle('is-active', inGrottoCourtyard && !nearCommunityHallNow);
  if (lblActGrotto) lblActGrotto.textContent = inGrottoCourtyard ? 'Vào Nhà Thờ' : 'Hang Đá';
  if (btnBlGrotto) btnBlGrotto.classList.toggle('is-active', inGrottoCourtyard);
  if (lblBlGrotto) lblBlGrotto.textContent = inGrottoCourtyard ? '⛪ Vào Nhà Thờ' : 'Hang Đá Bêlem';
  if (btnActCommunityHall) btnActCommunityHall.classList.toggle('is-active', nearCommunityHallNow);

  const massLocked = isMassCurrentlyActive();
  const isConfessEngaged =
    !massLocked && (myConfessionalStatus === 'active' || myConfessionalStatus === 'queued');
  const qCnt = massLocked ? 0 : Math.max(0, Number(publicConfessionalState.queueCount) || 0);

  if (btnActConfess && lblActConfess) {
    btnActConfess.classList.toggle('is-active', isConfessEngaged);
    btnActConfess.classList.toggle('is-mass-locked', massLocked);
    btnActConfess.setAttribute('aria-disabled', massLocked ? 'true' : 'false');
    btnActConfess.title = massLocked
      ? MASS_NO_CONFESS_TOAST
      : 'Vào Bục Xưng Tội 100% Ẩn danh (Phím C)';
    if (massLocked) {
      lblActConfess.textContent = 'Đang Lễ';
    } else if (myConfessionalStatus === 'active') {
      lblActConfess.textContent = 'Trong bục';
    } else if (myConfessionalStatus === 'queued') {
      lblActConfess.textContent = `Chờ #${myConfessQueuePos || 1}`;
    } else if (publicConfessionalState.busy) {
      lblActConfess.textContent = 'Xếp hàng';
    } else {
      lblActConfess.textContent = 'Xưng tội';
    }
  }

  if (confessDockBadge) {
    if (massLocked) {
      confessDockBadge.classList.add('is-hidden');
    } else if (qCnt > 0) {
      confessDockBadge.textContent = String(qCnt);
      confessDockBadge.classList.remove('is-hidden');
    } else if (publicConfessionalState.busy) {
      confessDockBadge.textContent = '1';
      confessDockBadge.classList.remove('is-hidden');
    } else {
      confessDockBadge.classList.add('is-hidden');
    }
  }

  if (btnBlConfessRoom && lblBlConfess) {
    btnBlConfessRoom.classList.toggle('is-active', isConfessEngaged);
    btnBlConfessRoom.classList.toggle('is-mass-locked', massLocked);
    btnBlConfessRoom.setAttribute('aria-disabled', massLocked ? 'true' : 'false');
    btnBlConfessRoom.title = massLocked
      ? MASS_NO_CONFESS_TOAST
      : 'Vào Bục Xưng Tội 100% Ẩn danh (Phím C)';
    if (massLocked) {
      lblBlConfess.textContent = '⛪ Tòa giải tội (Đang Lễ)';
    } else if (myConfessionalStatus === 'active') {
      lblBlConfess.textContent = 'Trong tòa giải tội';
    } else if (myConfessionalStatus === 'queued') {
      lblBlConfess.textContent = `Tòa giải tội (#${myConfessQueuePos || 1})`;
    } else if (publicConfessionalState.busy) {
      lblBlConfess.textContent = qCnt > 0 ? `Tòa giải tội (${qCnt} chờ)` : 'Tòa giải tội (Đang bận)';
    } else {
      lblBlConfess.textContent = 'Tòa giải tội';
    }
  }
}

let lastConfessionalLockToastAt = 0;

function notifyLockedInsideConfessional() {
  const now = performance.now();
  if (now - lastConfessionalLockToastAt < 1800) return;
  lastConfessionalLockToastAt = now;
  showCenterToast(
    '🔒 Bạn đang ở trong Bục Xưng Tội — nhấn [E] để mở lại khung xưng tội hoặc bấm "🚪 Bước ra"'
  );
}

function guardBlockedWhileInConfessional() {
  if (myConfessionalStatus !== 'active') return false;
  if (!activeConfessionSession) {
    resetConfessionalClientState();
    return false;
  }
  keysDown.clear();
  openConfessionalModalUi();
  notifyLockedInsideConfessional();
  return true;
}

// ============================================================================
// STARTER ONBOARDING QUESTS ("NHIỆM VỤ KHI MỚI VÀO")
// ============================================================================
const STARTER_QUESTS_STORAGE_KEY = 'nhaThoWeb_starterQuests_v1';
const STARTER_QUESTS_COLLAPSED_KEY = 'nhaThoWeb_starterQuestsCollapsed_v1';

const STARTER_QUESTS = [
  {
    id: 'kneel',
    icon: '🧎',
    title: 'Quỳ lễ trang nghiêm',
    sub: 'Bấm nút Quỳ lễ hoặc phím [E] trong Nhà Thờ',
    cta: 'Quỳ ngay'
  },
  {
    id: 'pray_church',
    icon: '⛪',
    title: 'Cầu nguyện ở chỗ Nhà Thờ',
    sub: 'Quỳ tại bục Cung Thánh trước Bàn Thờ Chúa',
    cta: 'Tới Bàn Thờ'
  },
  {
    id: 'pray_mary',
    icon: '🌹',
    title: 'Lạy Đức Mẹ Maria',
    sub: 'Đến Đền Đức Mẹ (cánh trái) quỳ cầu nguyện',
    cta: 'Tới Đền Mẹ'
  },
  {
    id: 'pray_joseph',
    icon: '⚜️',
    title: 'Lạy Ông Thánh Giuse',
    sub: 'Đến Đền Thánh Giuse (cánh phải) quỳ cầu nguyện',
    cta: 'Tới Đền Giuse'
  },
  {
    id: 'pray_grotto',
    icon: '🌟',
    title: 'Lạy ở Hang Đá Bêlem',
    sub: 'Ra sân Hang Đá Bêlem quỳ trước Chúa Hài Đồng',
    cta: 'Ra Hang Đá'
  },
  {
    id: 'light_candle',
    icon: '🕯️',
    title: 'Thắp nến cầu nguyện',
    sub: 'Thắp sáng 1 ngọn nến dâng ý nguyện (Phím F)',
    cta: 'Thắp nến'
  },
  {
    id: 'join_mass',
    icon: '🪑',
    title: 'Tham gia Lễ & ngồi ghế',
    sub: 'Ngồi vào hàng ghế gỗ hiệp thông Thánh Lễ',
    cta: 'Ngồi ghế'
  },
  {
    id: 'confess',
    icon: '🔒',
    title: 'Xưng tội tại Tòa Giải Tội',
    sub: 'Vào Bục Xưng Tội 100% ẩn danh (Phím C)',
    cta: 'Xưng tội'
  },
  {
    id: 'chat',
    icon: '💬',
    title: 'Trò chuyện cùng cộng đoàn',
    sub: 'Gửi lời chào hoặc lời cầu nguyện vào khung Chat',
    cta: 'Mở Chat'
  }
];

let completedQuestsSet = new Set();
try {
  const savedQ = JSON.parse(localStorage.getItem(STARTER_QUESTS_STORAGE_KEY) || '[]');
  if (Array.isArray(savedQ)) {
    savedQ.forEach((id) => {
      if (STARTER_QUESTS.some((q) => q.id === id)) completedQuestsSet.add(id);
    });
  }
} catch (_e) {}

let questCardCollapsed = false;
try {
  questCardCollapsed = localStorage.getItem(STARTER_QUESTS_COLLAPSED_KEY) === '1';
} catch (_e) {}

function saveStarterQuestsLocal() {
  try {
    localStorage.setItem(
      STARTER_QUESTS_STORAGE_KEY,
      JSON.stringify(Array.from(completedQuestsSet))
    );
  } catch (_e) {}
}

function renderStarterQuestsUi() {
  if (!questTrackerWrapEl) return;
  const total = STARTER_QUESTS.length;
  const doneCount = completedQuestsSet.size;
  const allDone = doneCount >= total;

  questTrackerWrapEl.classList.toggle('is-collapsed', questCardCollapsed);
  questTrackerWrapEl.classList.toggle('is-all-done', allDone);

  if (questProgressBadgeEl) {
    questProgressBadgeEl.textContent = `${doneCount}/${total}`;
  }
  if (questProgressFillEl) {
    questProgressFillEl.style.width = `${Math.round((doneCount / total) * 100)}%`;
  }
  if (questSubHintEl) {
    questSubHintEl.textContent = allDone
      ? '✨ Bạn đã hoàn thành trọn vẹn 9 nhiệm vụ hành hương!'
      : 'Bấm vào nhiệm vụ để dẫn đường / thực hiện ngay';
  }
  if (btnQuestCollapse) {
    btnQuestCollapse.textContent = questCardCollapsed ? '▾' : '▴';
  }
  if (btnQuestReset) {
    btnQuestReset.classList.toggle('is-hidden', doneCount === 0);
  }

  if (!questItemsListEl) return;
  questItemsListEl.innerHTML = '';

  STARTER_QUESTS.forEach((q) => {
    const isDone = completedQuestsSet.has(q.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `qt-item${isDone ? ' is-done' : ''}`;
    btn.title = `${q.title} — ${q.sub}`;

    const checkEl = document.createElement('span');
    checkEl.className = 'qt-check';
    checkEl.textContent = isDone ? '✓' : '';

    const iconEl = document.createElement('span');
    iconEl.className = 'qt-item-icon';
    iconEl.textContent = q.icon;

    const textWrap = document.createElement('div');
    textWrap.className = 'qt-item-text';

    const labelEl = document.createElement('div');
    labelEl.className = 'qt-item-label';
    labelEl.textContent = q.title;

    const subEl = document.createElement('div');
    subEl.className = 'qt-item-sub';
    subEl.textContent = q.sub;

    textWrap.appendChild(labelEl);
    textWrap.appendChild(subEl);

    const ctaEl = document.createElement('span');
    ctaEl.className = 'qt-item-cta';
    ctaEl.textContent = isDone ? 'Xong' : q.cta;

    btn.appendChild(checkEl);
    btn.appendChild(iconEl);
    btn.appendChild(textWrap);
    btn.appendChild(ctaEl);

    btn.addEventListener('click', () => handleStarterQuestClick(q.id));
    questItemsListEl.appendChild(btn);
  });
}

function toggleQuestTrackerCard() {
  questCardCollapsed = !questCardCollapsed;
  try {
    localStorage.setItem(STARTER_QUESTS_COLLAPSED_KEY, questCardCollapsed ? '1' : '0');
  } catch (_e) {}
  renderStarterQuestsUi();
}

function completeStarterQuest(questId) {
  if (!questId || completedQuestsSet.has(questId)) return false;
  const questDef = STARTER_QUESTS.find((q) => q.id === questId);
  if (!questDef) return false;

  completedQuestsSet.add(questId);
  saveStarterQuestsLocal();
  renderStarterQuestsUi();

  const doneCount = completedQuestsSet.size;
  const total = STARTER_QUESTS.length;
  if (!document.hidden) {
    audio.playCandleChime();
  }
  if (doneCount >= total) {
    showCenterToast(
      `🎉 Chúc mừng! Bạn đã hoàn thành trọn bộ ${total}/${total} Nhiệm Vụ Hành Hương Thánh Đường!`
    );
  } else {
    showCenterToast(`✅ Hoàn thành nhiệm vụ (${doneCount}/${total}): ${questDef.title}`);
  }
  return true;
}

if (btnQuestHeaderToggle) {
  btnQuestHeaderToggle.addEventListener('click', toggleQuestTrackerCard);
}
if (btnQuestCollapse) {
  btnQuestCollapse.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleQuestTrackerCard();
  });
}
if (btnQuestReset) {
  btnQuestReset.addEventListener('click', (e) => {
    e.stopPropagation();
    completedQuestsSet.clear();
    questCardCollapsed = false;
    saveStarterQuestsLocal();
    try {
      localStorage.setItem(STARTER_QUESTS_COLLAPSED_KEY, '0');
    } catch (_e) {}
    renderStarterQuestsUi();
    showCenterToast('📜 Đã làm mới danh sách 9 Nhiệm Vụ Khi Mới Vào');
  });
}

renderStarterQuestsUi();

function normalizeAngleRad(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function cancelLocalAutoWalk() {
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (char.waypoints && char.waypoints.length > 0) {
    char.waypoints = [];
    char.onArriveCallback = null;
    char.walkSpeed = 3.15;
  }
}

function buildCathedralWalkWaypoints(
  startX,
  startZ,
  destX,
  destZ,
  { startPewAisleZ = null, destPewAisleZ = null } = {}
) {
  const rawPts = [];
  const pushPt = (x, z) => {
    rawPts.push({ x, z });
  };

  let curX = startX;
  let curZ = startZ;

  // 1. If starting in the Exterior Courtyard (z > 32.5)
  if (curZ > 32.5) {
    if (destZ > 32.5) {
      // Both start & destination are in the Exterior Courtyard
      if (Math.abs(curX - destX) > 2.4 && (curZ > 35.8 || destZ > 35.8)) {
        pushPt(curX, 35.2);
        pushPt(destX, 35.2);
      }
      pushPt(destX, destZ);
    } else {
      // Walk from Courtyard through Central Portal into Cathedral Nave
      if (curZ > 35.6 && Math.abs(curX) > 1.5) {
        pushPt(curX < 0 ? Math.max(-15.2, curX) : Math.min(15.2, curX), 35.2);
      }
      pushPt(0, 35.2);
      pushPt(0, 29.8);
      curX = 0;
      curZ = 29.8;
    }
  } else {
    // Starting inside the Cathedral (z <= 32.5): step out of any pew row or corner into an open aisle
    const inPewRowBand =
      curZ >= 1.75 &&
      curZ <= 22.9 &&
      Math.abs(curX) > 1.35 &&
      Math.abs(Math.abs(curX) - 5.95) > 0.55 &&
      Math.abs(curX) < 11.1;

    if (inPewRowBand) {
      const rowIdx = Math.max(0, Math.min(13, Math.round((curZ - 1.70) / 1.55)));
      const rowAisleZ = Number.isFinite(startPewAisleZ)
        ? startPewAisleZ
        : 1.70 + rowIdx * 1.55;
      pushPt(curX, rowAisleZ);
      const aisleX = Math.abs(curX) < 3.6 ? 0 : curX < 0 ? -5.95 : 5.95;
      pushPt(aisleX, rowAisleZ);
      curX = aisleX;
      curZ = rowAisleZ;
    } else if (curZ >= -6.6 && curZ <= 1.1 && Math.abs(curX) > 6.4) {
      // Currently in Left/Right Transept (Đền Đức Mẹ / Đền Thánh Giuse)
      const sameTranseptDest =
        destZ >= -6.6 &&
        destZ <= 1.1 &&
        Math.abs(destX) > 6.4 &&
        Math.sign(destX) === Math.sign(curX);
      if (!sameTranseptDest) {
        pushPt(curX, -2.8);
        const aisleX = curX < 0 ? -5.95 : 5.95;
        pushPt(aisleX, -2.8);
        curX = aisleX;
        curZ = -2.8;
      }
    } else if (curZ >= 24.0 && Math.abs(curX) > 6.4) {
      // Currently in Rear Narthex side (e.g. Confessional Booth or Baptistery)
      const aisleX = curX < 0 ? -5.95 : 5.95;
      pushPt(aisleX, 24.4);
      curX = aisleX;
      curZ = 24.4;
    } else if (Math.abs(curX) > 1.25 && Math.abs(Math.abs(curX) - 5.95) > 0.65) {
      const safeZ = curZ <= -5.8 ? -6.55 : curZ <= 1.1 ? -2.8 : 24.4;
      const aisleX = Math.abs(curX) < 3.6 ? 0 : curX < 0 ? -5.95 : 5.95;
      pushPt(aisleX, safeZ);
      curX = aisleX;
      curZ = safeZ;
    }
  }

  // 2. Route from current interior aisle position (curX, curZ) to Destination
  if (rawPts.length === 0 || Math.hypot(rawPts[rawPts.length - 1].x - destX, rawPts[rawPts.length - 1].z - destZ) > 0.05) {
    if (destZ > 32.5) {
      // Going out to the Exterior Courtyard (e.g. Hang Đá Bêlem)
      if (Math.abs(curX) > 1.2) {
        const crossZ = curZ <= 1.2 ? -2.8 : 24.4;
        pushPt(curX, crossZ);
        pushPt(0, crossZ);
        curX = 0;
        curZ = crossZ;
      }
      pushPt(0, 29.8);
      pushPt(0, 35.2);
      if (Math.abs(destX) > 1.8) {
        const approachX = destX > 0 ? Math.min(15.25, destX) : Math.max(-15.25, destX);
        pushPt(approachX, 35.2);
        if (Math.abs(destZ - 35.2) > 1.2) {
          pushPt(approachX, destZ);
        }
      }
      pushPt(destX, destZ);
    } else if (destZ >= -6.6 && destZ <= 1.1 && Math.abs(destX) > 11.2) {
      // Going to Đền Đức Mẹ Maria (left transept) or Đền Ông Thánh Giuse (right transept)
      const sameTranseptNow =
        curZ >= -6.6 &&
        curZ <= 1.1 &&
        Math.abs(curX) > 6.4 &&
        Math.sign(curX) === Math.sign(destX);
      if (!sameTranseptNow) {
        pushPt(curX, -2.8);
      }
      pushPt(destX, -2.8);
      pushPt(destX, destZ);
    } else if (destX <= -7.2 && destZ >= 24.8) {
      // Going to Tòa Giải Tội (Rear-left Narthex)
      if (Math.abs(curX - (-5.95)) > 0.8) {
        const crossZ = curZ <= 1.2 ? -2.8 : 24.4;
        pushPt(curX, crossZ);
        pushPt(-5.95, crossZ);
        curX = -5.95;
        curZ = crossZ;
      }
      pushPt(-5.95, 24.4);
      pushPt(-7.85, 25.4);
      pushPt(destX, destZ);
    } else if (destZ <= -5.8) {
      // Going to Sanctuary / Altar Kneelers / Sanctuary Votive Candle Stands
      const targetAisleX = Math.abs(destX) < 3.2 ? 0 : destX < 0 ? -5.95 : 5.95;
      if (Math.abs(curX - targetAisleX) > 0.8) {
        const crossZ = curZ > 14.0 ? 24.4 : -2.8;
        pushPt(curX, crossZ);
        pushPt(targetAisleX, crossZ);
        curX = targetAisleX;
        curZ = crossZ;
      }
      pushPt(targetAisleX, -6.55);
      pushPt(destX, destZ);
    } else if (Number.isFinite(destPewAisleZ)) {
      // Going to a Pew Seat
      const targetAisleX = Math.abs(destX) < 3.6 ? 0 : destX < 0 ? -5.95 : 5.95;
      if (Math.abs(curX - targetAisleX) > 0.8) {
        const crossZ = curZ > 14.0 ? 24.4 : -2.8;
        pushPt(curX, crossZ);
        pushPt(targetAisleX, crossZ);
        curX = targetAisleX;
        curZ = crossZ;
      }
      pushPt(targetAisleX, destPewAisleZ);
      pushPt(destX, destPewAisleZ);
    } else {
      // General interior destination
      const targetAisleX = Math.abs(destX) < 3.6 ? 0 : destX < 0 ? -5.95 : 5.95;
      if (Math.abs(curX - targetAisleX) > 0.8) {
        const crossZ = curZ > 14.0 ? 24.4 : -2.8;
        pushPt(curX, crossZ);
        pushPt(targetAisleX, crossZ);
      }
      pushPt(targetAisleX, destZ);
      pushPt(destX, destZ);
    }
  }

  // Deduplicate consecutive points that are very close to start or to each other
  const filtered = [];
  let prevX = startX;
  let prevZ = startZ;
  for (const pt of rawPts) {
    if (Math.hypot(pt.x - prevX, pt.z - prevZ) >= 0.18) {
      const y = cathedral.getFloorElevationAt(pt.x, pt.z);
      filtered.push(new THREE.Vector3(pt.x, y, pt.z));
      prevX = pt.x;
      prevZ = pt.z;
    }
  }
  return filtered;
}

function walkLocalCharacterTo(
  destX,
  destZ,
  onArrive,
  { destPewAisleZ = null, walkSpeed = 4.35, walkToast = '' } = {}
) {
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  let startPewAisleZ = null;
  if (char.poseState === 'seated' && char.pewSeat !== null) {
    const curSeat = cathedral.getPewSeatPosition(char.pewSeat);
    if (curSeat) startPewAisleZ = curSeat.aisleZ;
  }

  if (
    char.poseState === 'seated' ||
    char.poseState === 'kneeling_altar' ||
    char.poseState === 'kneeling_vip' ||
    char.poseState === 'praying' ||
    char.poseState === 'queuing_confession'
  ) {
    char.standUpForFreeRoam();
    updateActionBarButtons();
  }

  const startX = char.group.position.x;
  const startZ = char.group.position.z;
  const effectiveDestZ = Number.isFinite(destPewAisleZ) ? destPewAisleZ : destZ;
  const directDist = Math.hypot(startX - destX, startZ - effectiveDestZ);

  if (directDist <= 1.25) {
    char.waypoints = [];
    char.onArriveCallback = null;
    char.walkSpeed = 3.15;
    if (typeof onArrive === 'function') onArrive();
    return;
  }

  const waypoints = buildCathedralWalkWaypoints(startX, startZ, destX, destZ, {
    startPewAisleZ,
    destPewAisleZ
  });

  if (waypoints.length === 0) {
    if (typeof onArrive === 'function') onArrive();
    return;
  }

  cameraMode = 'follow';
  updateCameraModeLabel();
  char.walkSpeed = walkSpeed;
  char.poseState = 'walking';
  char.waypoints = waypoints;
  char.onArriveCallback = () => {
    char.walkSpeed = 3.15;
    if (typeof onArrive === 'function') onArrive();
  };

  if (walkToast) {
    showCenterToast(walkToast);
  }
  emitLocalMoveImmediate();
  updateActionBarButtons();
  updateProximityPrompt(true);
}

function handlePrayAtMarianShrine() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const spot = cathedral.findNearestMarianKneelSpot(
    char.group.position.x,
    char.group.position.z
  ) || { x: -15.35, z: -2.8, rotY: -Math.PI / 2 };

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      char.group.position.set(spot.x, 0, spot.z);
      char.netTargetPos.set(spot.x, 0, spot.z);
      char.kneelInPlace(-Math.PI / 2);
      camYaw = Math.PI / 2;
      cameraMode = 'follow';
      updateCameraModeLabel();
      audio.playAltarBell();
      char.triggerCommentBubble('🌹 Lạy Đức Mẹ Maria đầy ơn phúc, xin cầu bầu cho chúng con!', 7500);
      emitLocalMoveImmediate();
      updateActionBarButtons();
      updateProximityPrompt(true);
      completeStarterQuest('kneel');
      completeStarterQuest('pray_mary');
      showCenterToast('🌹 Bạn đang quỳ lạy trước Đền Đức Mẹ Maria — Nhấn [E] để đứng dậy');
    },
    { walkToast: '🚶 Đang đi bộ tới Đền Đức Mẹ Maria (cánh trái)...' }
  );
}

function handlePrayAtJosephShrine() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const spot = cathedral.findNearestJosephKneelSpot(
    char.group.position.x,
    char.group.position.z
  ) || { x: 15.35, z: -2.8, rotY: Math.PI / 2 };

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      char.group.position.set(spot.x, 0, spot.z);
      char.netTargetPos.set(spot.x, 0, spot.z);
      char.kneelInPlace(Math.PI / 2);
      camYaw = -Math.PI / 2;
      cameraMode = 'follow';
      updateCameraModeLabel();
      audio.playAltarBell();
      char.triggerCommentBubble('⚜️ Lạy Ông Thánh Giuse, xin gìn giữ gia đình và công việc của con!', 7500);
      emitLocalMoveImmediate();
      updateActionBarButtons();
      updateProximityPrompt(true);
      completeStarterQuest('kneel');
      completeStarterQuest('pray_joseph');
      showCenterToast('⚜️ Bạn đang quỳ lạy trước Đền Ông Thánh Giuse — Nhấn [E] để đứng dậy');
    },
    { walkToast: '🚶 Đang đi bộ tới Đền Ông Thánh Giuse (cánh phải)...' }
  );
}

function handlePrayAtGrotto() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const spot =
    cathedral.findNearestGrottoKneelSpot(char.group.position.x, char.group.position.z) ||
    { x: 16.15, z: 46.5 };

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      char.group.position.set(spot.x, 0, spot.z);
      char.netTargetPos.set(spot.x, 0, spot.z);
      char.kneelInPlace(Math.PI / 2);
      camYaw = -Math.PI / 2;
      cameraMode = 'follow';
      updateCameraModeLabel();
      audio.playAltarBell();
      char.triggerCommentBubble('🌟 Lạy Chúa Hài Đồng Bêlem, xin ban bình an cho gia đình con!', 7500);
      emitLocalMoveImmediate();
      updateActionBarButtons();
      updateProximityPrompt(true);
      completeStarterQuest('kneel');
      completeStarterQuest('pray_grotto');
      showCenterToast('🌟 Bạn đang quỳ lạy trước Hang Đá Bêlem — Nhấn [E] để đứng dậy');
    },
    { walkToast: '🚶 Đang đi bộ ra sân Hang Đá Bêlem...' }
  );
}

function handleStarterQuestClick(questId) {
  if (!hasJoined) return;
  if (guardBlockedWhileInConfessional() && questId !== 'confess') return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  if (questId === 'kneel') {
    if (char.poseState === 'kneeling_altar' || char.poseState === 'kneeling_vip') {
      completeStarterQuest('kneel');
      showCenterToast('🧎 Bạn đang quỳ lễ trang nghiêm');
    } else if (char.group.position.z > 32.5 && !cathedral.isNearNativityGrotto(char.group.position.x, char.group.position.z, 3.8)) {
      walkLocalCharacterTo(
        0,
        22.5,
        () => {
          handleToggleKneel();
        },
        { walkToast: '🚶 Đang đi bộ vào trong Nhà Thờ để quỳ lễ...' }
      );
    } else {
      handleToggleKneel();
    }
    return;
  }

  if (questId === 'pray_church') {
    const occupiedSlots = getOccupiedKneelSlotsSet(myPlayerId);
    const chosen =
      cathedral.findNearestKneelSlot(char.group.position.x, char.group.position.z, 35.0, occupiedSlots) ||
      cathedral.findNearestKneelSlot(0, -7.35, 50.0, occupiedSlots);
    const targetX = chosen && chosen.slot ? chosen.slot.x : 0;
    const targetZ = chosen && chosen.slot ? chosen.slot.z : -7.35;

    walkLocalCharacterTo(
      targetX,
      targetZ,
      () => {
        const occNow = getOccupiedKneelSlotsSet(myPlayerId);
        const finalSlot =
          cathedral.findNearestKneelSlot(char.group.position.x, char.group.position.z, 4.0, occNow) ||
          chosen;
        if (finalSlot) {
          char.kneelAtAltarSlot(finalSlot.slotIndex);
        } else {
          char.kneelInPlace(Math.PI);
        }
        camYaw = 0;
        cameraMode = 'follow';
        updateCameraModeLabel();
        audio.playAltarBell();
        char.triggerCommentBubble('🙏 Lạy Chúa Giêsu Thánh Thể, con thờ lạy và cảm tạ Chúa!', 7500);
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        completeStarterQuest('kneel');
        completeStarterQuest('pray_church');
        showCenterToast('⛪ Bạn đang quỳ cầu nguyện trước Bàn Thờ Chúa tại Cung Thánh');
      },
      { walkToast: '🚶 Đang đi bộ tới bục Cung Thánh trước Bàn Thờ Chúa...' }
    );
    return;
  }

  if (questId === 'pray_mary') {
    handlePrayAtMarianShrine();
    return;
  }

  if (questId === 'pray_joseph') {
    handlePrayAtJosephShrine();
    return;
  }

  if (questId === 'pray_grotto') {
    handlePrayAtGrotto();
    return;
  }

  if (questId === 'light_candle') {
    if (cathedral.isNearCandleStand(char.group.position.x, char.group.position.z, 2.6)) {
      openCandleModal();
      return;
    }
    const candleSpots = [
      { x: -5.65, z: -7.05, rotY: Math.PI, camYaw: 0 },
      { x: 5.65, z: -7.05, rotY: Math.PI, camYaw: 0 },
      { x: -15.15, z: -4.20, rotY: -Math.PI / 2, camYaw: Math.PI / 2 },
      { x: 15.15, z: -4.20, rotY: Math.PI / 2, camYaw: -Math.PI / 2 }
    ];
    let bestSpot = candleSpots[0];
    let bestDist = Infinity;
    for (const sp of candleSpots) {
      const d = Math.hypot(char.group.position.x - sp.x, char.group.position.z - sp.z);
      if (d < bestDist) {
        bestDist = d;
        bestSpot = sp;
      }
    }
    walkLocalCharacterTo(
      bestSpot.x,
      bestSpot.z,
      () => {
        char.targetRotationY = bestSpot.rotY;
        char.group.rotation.y = bestSpot.rotY;
        camYaw = bestSpot.camYaw;
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        openCandleModal();
      },
      { walkToast: '🚶 Đang đi bộ tới giá nến cầu nguyện...' }
    );
    return;
  }

  if (questId === 'join_mass') {
    if (char.poseState === 'seated') {
      completeStarterQuest('join_mass');
      showCenterToast('🪑 Bạn đang ngồi ghế hiệp thông Thánh Lễ');
    } else {
      handleToggleSit();
    }
    return;
  }

  if (questId === 'confess') {
    if (isMassCurrentlyActive()) {
      showCenterToast(MASS_NO_CONFESS_TOAST);
      return;
    }
    if (
      myConfessionalStatus !== 'idle' ||
      cathedral.isNearConfessionalBooth(char.group.position.x, char.group.position.z, 2.8)
    ) {
      openOrJoinConfessional();
      return;
    }
    walkLocalCharacterTo(
      -8.25,
      27.45,
      () => {
        char.targetRotationY = -Math.PI / 2;
        char.group.rotation.y = -Math.PI / 2;
        camYaw = Math.PI / 2;
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        openOrJoinConfessional();
      },
      { walkToast: '🚶 Đang đi bộ tới Tòa Giải Tội (cuối cánh trái Nhà Thờ)...' }
    );
    return;
  }

  if (questId === 'chat') {
    if (isCleanHudHidden) setCleanHudHidden(false);
    if (quickPrayersPopover) {
      quickPrayersPopover.classList.remove('is-hidden');
      if (btnQuickPrayerToggle) btnQuickPrayerToggle.classList.add('is-active');
    }
    if (chatInput) {
      chatInput.focus();
    }
    showCenterToast('💬 Chọn nhanh 1 câu nguyện tắt hoặc nhập lời nhắn rồi nhấn Enter để gửi!');
  }
}

function handleSitAtCourtyardBench(benchIndex = null) {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  const occCoords = getOccupiedCourtyardSeatsCoords(myPlayerId);
  const found =
    benchIndex !== null && Number.isFinite(benchIndex)
      ? cathedral.findCourtyardBenchSeatByBenchIndex(
          benchIndex,
          char.group.position.x,
          char.group.position.z,
          occCoords
        )
      : cathedral.findNearestCourtyardBenchSeat(
          char.group.position.x,
          char.group.position.z,
          45.0,
          occCoords
        );

  if (!found || !found.seat) {
    showCenterToast('Hiện các ghế đá ngoài sân đều đã có người ngồi');
    return;
  }

  const targetSeat = found.seat;
  if (found.dist <= 2.15) {
    char.sitAtCourtyardBench(targetSeat);
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt(true);
    showCenterToast('🪑 Bạn đang ngồi nghỉ mát trên ghế đá sân Nhà Thờ');
    return;
  }

  walkLocalCharacterTo(
    targetSeat.aisleX,
    targetSeat.aisleZ,
    () => {
      const occNow = getOccupiedCourtyardSeatsCoords(myPlayerId);
      const finalFound =
        benchIndex !== null && Number.isFinite(benchIndex)
          ? cathedral.findCourtyardBenchSeatByBenchIndex(
              benchIndex,
              char.group.position.x,
              char.group.position.z,
              occNow
            )
          : cathedral.findNearestCourtyardBenchSeat(
              char.group.position.x,
              char.group.position.z,
              8.0,
              occNow
            );
      const finalSeat = (finalFound && finalFound.seat) || targetSeat;
      char.sitAtCourtyardBench(finalSeat);
      emitLocalMoveImmediate();
      updateActionBarButtons();
      updateProximityPrompt(true);
      showCenterToast('🪑 Bạn đang ngồi nghỉ mát trên ghế đá sân Nhà Thờ');
    },
    { walkToast: '🚶 Đang đi bộ tới ghế đá sân Nhà Thờ...' }
  );
}

function handleToggleSit() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  if (char.poseState === 'seated') {
    char.standUpForFreeRoam();
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt();
    return;
  }

  // If the player is outside in the courtyard plaza, sit on the nearest courtyard stone bench!
  if (char.group.position.z > 32.8) {
    handleSitAtCourtyardBench(null);
    return;
  }

  const occupied = getOccupiedPewSeatsSet(myPlayerId);
  const nearest =
    cathedral.findNearestPewSeat(char.group.position.x, char.group.position.z, 3.8, occupied) ||
    cathedral.findNearestPewSeat(char.group.position.x, char.group.position.z, 45.0, occupied);

  if (!nearest) {
    showCenterToast('Hiện các hàng ghế đều đã kín chỗ');
    return;
  }

  if (nearest.dist <= 2.0) {
    char.sitAtPewSeat(nearest.seatIndex);
    camYaw = 0; // Face camera smoothly toward High Altar
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt();
    completeStarterQuest('join_mass');
    return;
  }

  walkLocalCharacterTo(
    nearest.seat.x,
    nearest.seat.z,
    () => {
      const occNow = getOccupiedPewSeatsSet(myPlayerId);
      const finalSeat =
        !occNow.has(nearest.seatIndex)
          ? nearest
          : cathedral.findNearestPewSeat(char.group.position.x, char.group.position.z, 8.0, occNow);
      if (finalSeat) {
        char.sitAtPewSeat(finalSeat.seatIndex);
        camYaw = 0;
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt();
        completeStarterQuest('join_mass');
      }
    },
    {
      destPewAisleZ: nearest.seat.aisleZ,
      walkToast: '🚶 Đang đi bộ tới hàng ghế gỗ...'
    }
  );
}

function handleToggleKneel() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  if (char.poseState === 'kneeling_altar' || char.poseState === 'kneeling_vip') {
    char.standUpForFreeRoam();
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt();
    return;
  }

  if (cathedral.isNearMarianShrine(char.group.position.x, char.group.position.z, 3.8)) {
    handlePrayAtMarianShrine();
    return;
  }

  if (cathedral.isNearJosephShrine(char.group.position.x, char.group.position.z, 3.8)) {
    handlePrayAtJosephShrine();
    return;
  }

  // If player is in the courtyard near Hang Đá Bêlem, snap to nearest Grotto kneeling cushion & face Baby Jesus (+X)
  if (
    cathedral.isNearNativityGrotto(char.group.position.x, char.group.position.z, 3.8) ||
    (char.group.position.z > 33.2 && char.group.position.x > 3.2)
  ) {
    const spot = cathedral.findNearestGrottoKneelSpot(
      char.group.position.x,
      char.group.position.z
    );
    if (spot && Math.hypot(char.group.position.x - spot.x, char.group.position.z - spot.z) <= 3.8) {
      char.group.position.set(spot.x, 0, spot.z);
      char.netTargetPos.set(spot.x, 0, spot.z);
    }
    char.kneelInPlace(Math.PI / 2);
    camYaw = -Math.PI / 2;
    audio.playAltarBell();
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt(true);
    completeStarterQuest('kneel');
    completeStarterQuest('pray_grotto');
    showCenterToast('🌟 Bạn đang quỳ cầu nguyện trước Hang Đá Bêlem — Nhấn [E] hoặc nút Đứng dậy để đứng lên');
    return;
  }

  const occupiedSlots = getOccupiedKneelSlotsSet(myPlayerId);
  const nearAltarSlot = cathedral.findNearestKneelSlot(
    char.group.position.x,
    char.group.position.z,
    2.8,
    occupiedSlots
  );

  if (nearAltarSlot) {
    char.kneelAtAltarSlot(nearAltarSlot.slotIndex);
    camYaw = 0;
    completeStarterQuest('kneel');
    completeStarterQuest('pray_church');
  } else {
    char.kneelInPlace();
    completeStarterQuest('kneel');
    if (char.group.position.z < 31.5) {
      completeStarterQuest('pray_church');
    }
  }
  emitLocalMoveImmediate();
  updateActionBarButtons();
  updateProximityPrompt();
}

function handlePrayAmen() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  char.prayStandingAmen();
  emitLocalMoveImmediate();
  updateActionBarButtons();

  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (cathedral.isNearMarianShrine(px, pz, 4.2)) {
    completeStarterQuest('pray_mary');
  } else if (cathedral.isNearJosephShrine(px, pz, 4.2)) {
    completeStarterQuest('pray_joseph');
  } else if (cathedral.isNearNativityGrotto(px, pz, 4.5) || pz > 33.2) {
    completeStarterQuest('pray_grotto');
  } else {
    completeStarterQuest('pray_church');
  }
}

function handleVisitOrLeaveGrotto() {
  if (guardBlockedWhileInConfessional()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  if (char.group.position.z > 33.2) {
    // Walk back inside the Cathedral Nave facing the High Altar (-z)
    const offset = (Math.random() - 0.5) * 1.4;
    walkLocalCharacterTo(
      offset,
      24.5,
      () => {
        char.targetRotationY = Math.PI;
        char.group.rotation.y = Math.PI;
        camYaw = 0;
        cameraMode = 'follow';
        updateCameraModeLabel();
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        showCenterToast('⛪ Bạn đã bước vào trong Đại Thánh Đường');
      },
      { walkToast: '🚶 Đang đi bộ vào trong Đại Thánh Đường...' }
    );
  } else {
    // Walk out into the Courtyard in front of the right-side Hang Đá Bêlem facing Baby Jesus (+x)
    const spot = cathedral.findNearestGrottoKneelSpot(15.25, 46.5 + (Math.random() - 0.5) * 2.8);
    const gx = 15.25;
    const gz = spot ? spot.z : 46.5;
    walkLocalCharacterTo(
      gx,
      gz,
      () => {
        char.targetRotationY = Math.PI / 2;
        char.group.rotation.y = Math.PI / 2;
        camYaw = -Math.PI / 2;
        cameraMode = 'follow';
        updateCameraModeLabel();
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        showCenterToast('🌟 Bạn đang đứng trước Hang Đá Bêlem — Nhấn [E] để Quỳ cầu nguyện hoặc bấm Hòm Công Đức để Dâng lễ');
      },
      { walkToast: '🚶 Đang đi bộ ra sân Hang Đá Bêlem...' }
    );
  }
}

let lastDayNightHudKey = '';

function computeBellTowerVolumeScale() {
  const local = getLocalEntry();
  if (!local || !local.char || !local.char.group) return 1.0;
  const pz = local.char.group.position.z;
  // Full majestic resonance in the exterior courtyard (z > 31) near the Twin Bell Towers;
  // warm cathedral roof resonance when inside the nave.
  return pz > 31.0 ? 1.15 : 0.90;
}

cathedral.onHourlyBellTrigger = (hour, ringState) => {
  syncDayNightHudBadge(true);
  const mode = ringState && ringState.mode ? ringState.mode : 'hourly';
  const durationSec = ringState && ringState.totalDuration ? ringState.totalDuration : 20;
  audio.playCathedralBellAudioFile(mode, {
    durationSec,
    offsetSec: 0,
    volumeScale: computeBellTowerVolumeScale()
  });
};

cathedral.onBellStrike = (ev) => {
  audio.playSingleTowerBellStrike(ev, {
    volumeScale: computeBellTowerVolumeScale()
  });
};

let lastSantaAnnouncedAt = 0;

function announceSantaSkyAppearance() {
  if (!hasJoined) return;
  const now = Date.now();
  if (now - lastSantaAnnouncedAt < 15000) return;
  lastSantaAnnouncedAt = now;

  syncDayNightHudBadge(true);
  audio.playCandleChime();

  const local = getLocalEntry();
  const inCourtyardNow = Boolean(
    local && local.char && local.char.group && local.char.group.position.z > 31.8
  );

  if (inCourtyardNow) {
    showCenterToast(
      '🎅 Ho Ho Ho! Ông Già Noel cưỡi đàn tuần lộc vừa xuất hiện trên bầu trời Quảng Trường — hãy ngước lên xem!',
      7500
    );
  } else {
    showCenterToast(
      '🎅 Chuông tuần lộc ngân vang! Ông Già Noel vừa xuất hiện trên bầu trời Quảng Trường — mau đi ra sân hoặc bấm [Ra Hang Đá] để ngắm!',
      8000
    );
  }

  appendChatMessageUI(
    {
      id: `santa_sky_${now}`,
      playerId: '__system_santa__',
      nickname: 'Sự Kiện Giáng Sinh',
      msgType: 'system',
      message:
        '🎅 Ông Già Noel cưỡi đàn tuần lộc vừa xuất hiện trên bầu trời Quảng Trường! Mọi người hãy bước ra sân Hang Đá Bêlem để chiêm ngưỡng nhé.',
      createdAt: new Date(now).toISOString()
    },
    { playSound: false, countUnread: true }
  );
}

cathedral.onSantaAppear = () => {
  announceSantaSkyAppearance();
};

cathedral.onSantaDepart = () => {
  syncDayNightHudBadge(true);
};

// Unlock WebAudio & pending HTML5 Bell audio on the very first user gesture anywhere in the 3D scene or UI
function handleGlobalAudioGestureUnlock() {
  if (!audio.unlocked || audio.pendingBellTrack || (audio.ctx && audio.ctx.state === 'suspended')) {
    audio.unlock().catch(() => {});
  }
}
window.addEventListener('pointerdown', handleGlobalAudioGestureUnlock, { passive: true });
window.addEventListener('keydown', handleGlobalAudioGestureUnlock, { passive: true });
window.addEventListener('touchstart', handleGlobalAudioGestureUnlock, { passive: true });

function syncDayNightHudBadge(force = false) {
  const st = cathedral.dayNightState;
  if (!st) return;
  const key = `${st.icon}|${st.clockText}|${st.phaseLabel}|${st.mode}|${st.bellRinging ? `${st.bellMode}_${st.bellHour}` : 'idle'}|${st.santaFlying ? 'santa' : 'nosanta'}`;
  if (!force && key === lastDayNightHudKey) return;
  lastDayNightHudKey = key;

  if (daynightIconEl) {
    daynightIconEl.textContent = st.bellRinging ? '🔔' : st.santaFlying ? '🎅' : st.icon;
  }
  if (daynightClockTextEl) daynightClockTextEl.textContent = st.clockText;
  if (daynightPhaseTextEl) {
    if (st.bellRinging) {
      if (st.bellMode === 'pre_mass') {
        daynightPhaseTextEl.textContent = 'Chuông Báo Lễ';
      } else if (st.bellMode === 'midnight') {
        daynightPhaseTextEl.textContent = 'Chuông Nửa Đêm (12 tiếng)';
      } else {
        const strikeNum = st.bellHour % 12 === 0 ? 12 : st.bellHour % 12;
        daynightPhaseTextEl.textContent = `Chuông điểm ${strikeNum} tiếng`;
      }
    } else if (st.santaFlying) {
      daynightPhaseTextEl.textContent = 'Ông Già Noel đang bay!';
    } else {
      daynightPhaseTextEl.textContent =
        st.mode === 'auto' ? st.phaseLabel : `${st.phaseLabel} (Cố định)`;
    }
  }
  if (btnDaynightToggle) {
    btnDaynightToggle.classList.toggle('is-manual', st.mode !== 'auto');
    btnDaynightToggle.classList.toggle('is-bell-ringing', Boolean(st.bellRinging));
  }
}

if (btnActGrotto) {
  btnActGrotto.addEventListener('click', handleVisitOrLeaveGrotto);
}
if (btnBlGrotto) {
  btnBlGrotto.addEventListener('click', handleVisitOrLeaveGrotto);
}

function openCandleModal() {
  if (!hasJoined) return;
  if (guardBlockedWhileInConfessional()) return;
  inpCandlePrayer.value = '';
  candleModal.classList.remove('is-hidden');
  setTimeout(() => inpCandlePrayer.focus(), 50);
}

function closeCandleModal() {
  candleModal.classList.add('is-hidden');
}

function submitLightCandle() {
  const prayer = inpCandlePrayer.value.trim();
  closeCandleModal();
  audio.unlock().catch(() => {});
  socket.emit('player:lightCandle', { prayer }, (res) => {
    if (res && !res.ok && res.error) {
      showCenterToast(res.error);
      return;
    }
    completeStarterQuest('light_candle');
  });
}

if (btnActSit) btnActSit.addEventListener('click', handleToggleSit);
if (btnActKneel) btnActKneel.addEventListener('click', handleToggleKneel);
if (btnActCandle) btnActCandle.addEventListener('click', openCandleModal);
if (btnActPray) btnActPray.addEventListener('click', handlePrayAmen);

btnCandleCancel.addEventListener('click', closeCandleModal);
btnCandleConfirm.addEventListener('click', submitLightCandle);
inpCandlePrayer.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitLightCandle();
  } else if (e.key === 'Escape') {
    closeCandleModal();
  }
});

function triggerProximityOrSitAction() {
  if (guardBlockedWhileInConfessional()) return;
  updateProximityPrompt();

  if (currentProximityAction) {
    if (currentProximityAction.type === 'kneel') {
      const local = getLocalEntry();
      if (local) {
        local.char.kneelAtAltarSlot(currentProximityAction.slotIndex);
        camYaw = 0;
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt();
        completeStarterQuest('kneel');
        completeStarterQuest('pray_church');
        return;
      }
    } else if (currentProximityAction.type === 'sit') {
      const local = getLocalEntry();
      if (local) {
        local.char.sitAtPewSeat(currentProximityAction.seatIndex);
        camYaw = 0;
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt();
        completeStarterQuest('join_mass');
        return;
      }
    } else if (currentProximityAction.type === 'courtyard_sit') {
      const local = getLocalEntry();
      if (local && currentProximityAction.seat) {
        local.char.sitAtCourtyardBench(currentProximityAction.seat);
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        showCenterToast('🪑 Bạn đang ngồi nghỉ mát trên ghế đá sân Nhà Thờ');
        return;
      }
    } else if (currentProximityAction.type === 'candle') {
      openCandleModal();
      return;
    } else if (currentProximityAction.type === 'honor_board') {
      openHonorBoardModal(currentProximityAction.tab || 'recent');
      return;
    } else if (currentProximityAction.type === 'donate') {
      openDonateModal();
      return;
    } else if (currentProximityAction.type === 'confess') {
      openOrJoinConfessional();
      return;
    } else if (currentProximityAction.type === 'confess_blocked_mass') {
      showCenterToast(MASS_NO_CONFESS_TOAST);
      return;
    } else if (currentProximityAction.type === 'mary_pray') {
      handlePrayAtMarianShrine();
      return;
    } else if (currentProximityAction.type === 'joseph_pray') {
      handlePrayAtJosephShrine();
      return;
    } else if (currentProximityAction.type === 'grotto_pray') {
      handlePrayAtGrotto();
      return;
    } else if (currentProximityAction.type === 'community_hall') {
      openCommunityHallModal();
      return;
    } else if (currentProximityAction.type === 'stand_up') {
      const local = getLocalEntry();
      if (local) {
        local.char.standUpForFreeRoam();
        emitLocalMoveImmediate();
        updateActionBarButtons();
        updateProximityPrompt(true);
        return;
      }
    }
  }

  // Fallback for [E] when no interactive prompt is active:
  // - Stand up if currently seated / kneeling / praying
  // - Only sit on a pew if actually standing close to a pew (≤ 2.0m), NEVER teleporting across the room!
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (
    char.poseState === 'seated' ||
    char.poseState === 'kneeling_altar' ||
    char.poseState === 'kneeling_vip' ||
    char.poseState === 'praying'
  ) {
    char.standUpForFreeRoam();
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt();
    return;
  }

  if (char.group.position.z > 32.8) {
    const occBenchCoords = getOccupiedCourtyardSeatsCoords(myPlayerId);
    const nearBench = cathedral.findNearestCourtyardBenchSeat(
      char.group.position.x,
      char.group.position.z,
      2.15,
      occBenchCoords
    );
    if (nearBench && nearBench.seat) {
      char.sitAtCourtyardBench(nearBench.seat);
      emitLocalMoveImmediate();
      updateActionBarButtons();
      updateProximityPrompt(true);
      showCenterToast('🪑 Bạn đang ngồi nghỉ mát trên ghế đá sân Nhà Thờ');
      return;
    }
  }

  const occupied = getOccupiedPewSeatsSet(myPlayerId);
  const nearPew = cathedral.findNearestPewSeat(
    char.group.position.x,
    char.group.position.z,
    2.0,
    occupied
  );
  if (nearPew) {
    char.sitAtPewSeat(nearPew.seatIndex);
    camYaw = 0;
    emitLocalMoveImmediate();
    updateActionBarButtons();
    updateProximityPrompt();
    completeStarterQuest('join_mass');
  }
}

proximityPromptBtn.addEventListener('click', triggerProximityOrSitAction);

let lastProxCheckAt = 0;
let lastProxX = Number.NaN;
let lastProxZ = Number.NaN;
let lastProxStateKey = '';
let lastPromptHidden = true;
let lastPromptText = '';

function syncProximityPromptDom(action) {
  currentProximityAction = action;
  if (!action) {
    if (!lastPromptHidden) {
      proximityPromptBtn.classList.add('is-hidden');
      lastPromptHidden = true;
    }
    return;
  }
  if (lastPromptText !== action.label) {
    proximityPromptBtn.textContent = action.label;
    lastPromptText = action.label;
  }
  if (lastPromptHidden) {
    proximityPromptBtn.classList.remove('is-hidden');
    lastPromptHidden = false;
  }
}

function updateProximityPrompt(force = true) {
  const local = getLocalEntry();
  if (!local || !hasJoined) {
    syncProximityPromptDom(null);
    return;
  }

  const char = local.char;
  const touchUi = isTouchCapable() || cachedViewW <= MOBILE_UI_MAX_WIDTH;
  if (
    char.poseState === 'confessing' ||
    myConfessionalStatus === 'active'
  ) {
    syncProximityPromptDom(null);
    return;
  }

  if (
    char.poseState === 'kneeling_altar' ||
    char.poseState === 'kneeling_vip'
  ) {
    if (char.group.position.z > 33.2) {
      syncProximityPromptDom({
        type: 'stand_up',
        label: touchUi
          ? '🧎 Đang quỳ trước Hang Đá • Chạm để Đứng dậy (hoặc bấm Hòm Công Đức để Dâng lễ)'
          : '🧎 Đang quỳ trước Hang Đá • Nhấn [E] để Đứng dậy (hoặc bấm Hòm Công Đức để Dâng lễ)'
      });
    } else if (cathedral.isNearMarianShrine(char.group.position.x, char.group.position.z, 2.8)) {
      syncProximityPromptDom({
        type: 'stand_up',
        label: touchUi
          ? '🌹 Đang quỳ trước Đền Đức Mẹ Maria • Chạm để Đứng dậy'
          : '🌹 Đang quỳ trước Đền Đức Mẹ Maria • Nhấn [E] để Đứng dậy'
      });
    } else if (cathedral.isNearJosephShrine(char.group.position.x, char.group.position.z, 2.8)) {
      syncProximityPromptDom({
        type: 'stand_up',
        label: touchUi
          ? '⚜️ Đang quỳ trước Đền Ông Thánh Giuse • Chạm để Đứng dậy'
          : '⚜️ Đang quỳ trước Đền Ông Thánh Giuse • Nhấn [E] để Đứng dậy'
      });
    } else {
      syncProximityPromptDom(null);
    }
    return;
  }

  if (char.poseState === 'seated') {
    if (char.courtyardSeat || char.group.position.z > 32.8) {
      syncProximityPromptDom({
        type: 'stand_up',
        label: touchUi
          ? '🪑 Đang ngồi ghế đá sân Nhà Thờ • Chạm để Đứng dậy'
          : '🪑 Đang ngồi ghế đá sân Nhà Thờ • Nhấn [E] để Đứng dậy'
      });
    } else {
      syncProximityPromptDom(null);
    }
    return;
  }

  const px = char.group.position.x;
  const pz = char.group.position.z;
  const massActiveNow = isMassCurrentlyActive();
  const stateKey = `${char.poseState}|${myConfessionalStatus}|${myConfessQueuePos}|${massActiveNow ? 1 : 0}|${publicConfessionalState.busy ? 1 : 0}|${publicConfessionalState.queueCount || 0}|${lastServerSettings.donationEnabled !== false ? 1 : 0}|${touchUi ? 1 : 0}`;
  const nowPerf = performance.now();

  if (!force && stateKey === lastProxStateKey) {
    const movedSq = (px - lastProxX) * (px - lastProxX) + (pz - lastProxZ) * (pz - lastProxZ);
    const elapsed = nowPerf - lastProxCheckAt;
    if ((movedSq < 0.0025 && elapsed < 220) || (movedSq < 0.048 && elapsed < 95)) {
      return;
    }
  }

  lastProxCheckAt = nowPerf;
  lastProxX = px;
  lastProxZ = pz;
  lastProxStateKey = stateKey;

  if (cathedral.isNearConfessionalBooth(px, pz, 2.55)) {
    if (massActiveNow) {
      syncProximityPromptDom({
        type: 'confess_blocked_mass',
        label: '⛪ Đang cử hành Thánh Lễ — Tạm ngưng Xưng Tội đến khi tan Lễ'
      });
      return;
    }
    const busyNow = Boolean(publicConfessionalState.busy) && myConfessionalStatus !== 'active';
    const qCnt = Number(publicConfessionalState.queueCount) || 0;
    syncProximityPromptDom({
      type: 'confess',
      label:
        myConfessionalStatus === 'queued'
          ? `⏳ Bạn đang xếp hàng #${myConfessQueuePos || 1} — Chạm để mở Bục Xưng Tội`
          : busyNow
            ? touchUi
              ? `🔒 Bục đang có người • Chạm để Xếp hàng (${qCnt} người chờ) — 100% Ẩn danh`
              : `🔒 Bục đang có người • Nhấn [E]/[C] để Xếp hàng (${qCnt} chờ) — 100% Ẩn danh`
            : touchUi
              ? '🔒 Chạm để Vào Bục Xưng Tội (100% Ẩn danh • Từng người 1)'
              : '🔒 Nhấn [E] hoặc chạm để Vào Bục Xưng Tội (100% Ẩn danh)'
    });
    return;
  }

  const occKneel = getOccupiedKneelSlotsSet(myPlayerId);
  const nearKneel = cathedral.findNearestKneelSlot(px, pz, 1.55, occKneel);
  if (nearKneel) {
    syncProximityPromptDom({
      type: 'kneel',
      slotIndex: nearKneel.slotIndex,
      label: touchUi
        ? '🧎 Chạm để Quỳ tại bục cầu nguyện'
        : '🧎 Nhấn [E] hoặc chạm để Quỳ tại bục cầu nguyện'
    });
    return;
  }

  if (cathedral.isNearMarianShrine(px, pz, 2.85)) {
    syncProximityPromptDom({
      type: 'mary_pray',
      label: touchUi
        ? '🌹 Chạm để Quỳ lạy trước Đền Đức Mẹ Maria'
        : '🌹 Nhấn [E] hoặc chạm để Quỳ lạy trước Đền Đức Mẹ Maria'
    });
    return;
  }

  if (cathedral.isNearJosephShrine(px, pz, 2.85)) {
    syncProximityPromptDom({
      type: 'joseph_pray',
      label: touchUi
        ? '⚜️ Chạm để Quỳ lạy trước Đền Ông Thánh Giuse'
        : '⚜️ Nhấn [E] hoặc chạm để Quỳ lạy trước Đền Ông Thánh Giuse'
    });
    return;
  }

  const nearBoardSide =
    lastServerSettings.donationEnabled !== false
      ? cathedral.getNearestDonationBoardSide(px, pz, 2.05)
      : null;
  if (nearBoardSide) {
    const isRecentBoard = nearBoardSide === 'right';
    syncProximityPromptDom({
      type: 'honor_board',
      tab: isRecentBoard ? 'recent' : 'top',
      label: isRecentBoard
        ? touchUi
          ? '💛 Chạm để hiển thị Bảng Công Ích Gần Đây lên màn hình'
          : '💛 Nhấn [E] hoặc chạm để mở Bảng Công Ích Gần Đây lên màn hình'
        : touchUi
          ? '🏆 Chạm để hiển thị Bảng Vàng Top Công Ích lên màn hình'
          : '🏆 Nhấn [E] hoặc chạm để mở Bảng Vàng Top Công Ích lên màn hình'
    });
    return;
  }

  if (cathedral.isNearCandleStand(px, pz, 2.15)) {
    syncProximityPromptDom({
      type: 'candle',
      label: touchUi
        ? '🕯️ Chạm để Thắp nến cầu nguyện'
        : '🕯️ Nhấn [F] hoặc chạm để Thắp nến cầu nguyện'
    });
    return;
  }

  if (
    lastServerSettings.donationEnabled !== false &&
    cathedral.isNearGrottoDonationBox(px, pz, 1.55)
  ) {
    syncProximityPromptDom({
      type: 'donate',
      label: touchUi
        ? '💛 Chạm để Bỏ Hòm Công Đức Hang Đá • Quét Mã QR'
        : '💛 Nhấn [E] hoặc chạm để Bỏ Hòm Công Đức Hang Đá • Quét Mã QR'
    });
    return;
  }

  if (cathedral.isNearNativityGrotto(px, pz, 2.95)) {
    syncProximityPromptDom({
      type: 'grotto_pray',
      label: touchUi
        ? '🌟 Chạm để Quỳ cầu nguyện trước Hang Đá Bêlem (Bấm Hòm Công Đức để Dâng lễ)'
        : '🌟 Nhấn [E] hoặc chạm để Quỳ cầu nguyện trước Hang Đá Bêlem'
    });
    return;
  }

  if (cathedral.isNearCommunityHall(px, pz, 3.45)) {
    syncProximityPromptDom({
      type: 'community_hall',
      label: touchUi
        ? '🏠 Chạm để Xem & Đăng Ảnh Việc Tốt lên Tường Nhà Sinh Hoạt Giáo Xứ'
        : '🏠 Nhấn [E] hoặc chạm vào Tường Nhà Sinh Hoạt để Xem & Đăng Ảnh Việc Tốt'
    });
    return;
  }

  const occPew = getOccupiedPewSeatsSet(myPlayerId);
  const nearPew = cathedral.findNearestPewSeat(px, pz, 1.18, occPew);
  if (nearPew) {
    syncProximityPromptDom({
      type: 'sit',
      seatIndex: nearPew.seatIndex,
      label: touchUi
        ? '🪑 Chạm để Ngồi vào hàng ghế này'
        : '🪑 Nhấn [E] hoặc chạm để Ngồi vào hàng ghế này'
    });
    return;
  }

  if (pz > 32.8) {
    const occBenchCoords = getOccupiedCourtyardSeatsCoords(myPlayerId);
    const nearBench = cathedral.findNearestCourtyardBenchSeat(px, pz, 1.65, occBenchCoords);
    if (nearBench && nearBench.seat) {
      syncProximityPromptDom({
        type: 'courtyard_sit',
        seat: nearBench.seat,
        label: touchUi
          ? '🪑 Chạm để Ngồi ghế đá sân Nhà Thờ'
          : '🪑 Nhấn [E] hoặc chạm để Ngồi ghế đá sân Nhà Thờ'
      });
      return;
    }
  }

  syncProximityPromptDom(null);
}

// ============================================================================
// PARISH COMMUNITY HALL ("NHÀ SINH HOẠT GIÁO XỨ — BỨC TƯỜNG VIỆC TỐT")
// ============================================================================
let currentGoodDeeds = {
  items: [],
  totalApprovedCount: 0,
  maxStoryLength: 200
};
let myGoodDeedIpState = {
  canUpload: true,
  mySubmission: null,
  loaded: false
};
let selectedGoodDeedDataUrl = '';
let isUploadingGoodDeed = false;

function isCommunityHallModalOpen() {
  return Boolean(communityHallModal && !communityHallModal.classList.contains('is-hidden'));
}

function formatShortViDate(isoOrDate) {
  if (!isoOrDate) return 'Mới đây';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return 'Mới đây';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function setGoodDeedFeedback(msg, isError = false) {
  if (!goodDeedFeedbackEl) return;
  if (!msg) {
    goodDeedFeedbackEl.textContent = '';
    goodDeedFeedbackEl.classList.add('is-hidden');
    goodDeedFeedbackEl.classList.remove('is-error', 'is-ok');
    return;
  }
  goodDeedFeedbackEl.textContent = msg;
  goodDeedFeedbackEl.classList.remove('is-hidden');
  goodDeedFeedbackEl.classList.toggle('is-error', Boolean(isError));
  goodDeedFeedbackEl.classList.toggle('is-ok', !isError);
}

function showGoodDeedSpotlight(item, slotIdx = null) {
  if (!chSpotlightBox || !item) return;
  chSpotlightBox.classList.remove('is-hidden');
  if (chSpotlightImg) chSpotlightImg.src = item.imageUrl || '';
  if (chSpotlightSlotBadge) {
    const resolvedIdx =
      Number.isFinite(slotIdx) && slotIdx >= 0
        ? slotIdx
        : currentGoodDeeds.items.findIndex((x) => Number(x.id) === Number(item.id));
    chSpotlightSlotBadge.textContent =
      resolvedIdx >= 0 && resolvedIdx < 6
        ? `🖼️ Đang treo ở Khung #${resolvedIdx + 1} trên Tường 3D`
        : '🌱 Câu chuyện Việc Tốt đã duyệt';
  }
  if (chSpotlightAuthor) chSpotlightAuthor.textContent = `👤 ${item.authorName || 'Giáo dân'}`;
  if (chSpotlightDate) chSpotlightDate.textContent = formatShortViDate(item.approvedAt || item.createdAt);
  if (chSpotlightStory) chSpotlightStory.textContent = item.story || '';
}

function hideGoodDeedSpotlight() {
  if (chSpotlightBox) chSpotlightBox.classList.add('is-hidden');
}

function renderCommunityHallModalContent() {
  const items = Array.isArray(currentGoodDeeds.items) ? currentGoodDeeds.items : [];
  const totalCount = Math.max(items.length, Number(currentGoodDeeds.totalApprovedCount) || 0);

  if (chApprovedCountPill) {
    chApprovedCountPill.textContent = `🖼️ ${totalCount} câu chuyện trên tường`;
  }
  if (communityHallDockBadge) {
    if (totalCount > 0) {
      communityHallDockBadge.textContent = String(totalCount > 99 ? '99+' : totalCount);
      communityHallDockBadge.classList.remove('is-hidden');
    } else {
      communityHallDockBadge.classList.add('is-hidden');
    }
  }

  // Render Approved Wall Grid
  if (chWallGrid) {
    chWallGrid.innerHTML = '';
    if (items.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'ch-wall-empty';
      emptyEl.textContent =
        '🌱 Bức Tường Việc Tốt đang chờ những tấm ảnh và câu chuyện đầu tiên của giáo dân! Hãy chia sẻ một việc tốt ở khung bên phải nhé.';
      chWallGrid.appendChild(emptyEl);
    } else {
      items.forEach((item, idx) => {
        const card = document.createElement('article');
        card.className = 'ch-wall-card';
        card.title = 'Bấm để phóng to ảnh và đọc trọn câu chuyện';

        const imgWrap = document.createElement('div');
        imgWrap.className = 'ch-wall-card-img-wrap';

        const img = document.createElement('img');
        img.className = 'ch-wall-card-img';
        img.loading = 'lazy';
        img.src = item.imageUrl || '';
        img.alt = `Ảnh việc tốt của ${item.authorName || 'Giáo dân'}`;
        imgWrap.appendChild(img);

        if (idx < 6) {
          const slotTag = document.createElement('span');
          slotTag.className = 'ch-wall-slot-tag';
          slotTag.textContent = `Khung 3D #${idx + 1}`;
          imgWrap.appendChild(slotTag);
        }

        const body = document.createElement('div');
        body.className = 'ch-wall-card-body';

        const meta = document.createElement('div');
        meta.className = 'ch-wall-card-meta';

        const authorEl = document.createElement('span');
        authorEl.className = 'ch-wall-card-author';
        authorEl.textContent = `👤 ${item.authorName || 'Giáo dân'}`;

        const dateEl = document.createElement('span');
        dateEl.className = 'ch-wall-card-date';
        dateEl.textContent = formatShortViDate(item.approvedAt || item.createdAt);

        meta.appendChild(authorEl);
        meta.appendChild(dateEl);

        const storyEl = document.createElement('p');
        storyEl.className = 'ch-wall-card-story';
        storyEl.textContent = item.story || '';

        body.appendChild(meta);
        body.appendChild(storyEl);

        card.appendChild(imgWrap);
        card.appendChild(body);
        card.addEventListener('click', () => {
          showGoodDeedSpotlight(item, idx);
        });
        chWallGrid.appendChild(card);
      });
    }
  }

  // Render Caller IP's Submission Status vs Upload Form (strictly 1 upload per IP)
  const mySub = myGoodDeedIpState.mySubmission;
  const alreadyUsedIpQuota = !myGoodDeedIpState.canUpload || Boolean(mySub);

  if (chMySubmissionBox) {
    chMySubmissionBox.classList.toggle('is-hidden', !alreadyUsedIpQuota);
    if (alreadyUsedIpQuota && mySub) {
      const isApproved = mySub.status === 'approved';
      if (chMySubStatusBadge) {
        chMySubStatusBadge.className = `ch-sub-status-pill ${isApproved ? 'is-approved' : 'is-pending'}`;
        chMySubStatusBadge.textContent = isApproved
          ? '✅ Đã được Admin duyệt & hiển thị trên tường'
          : '⏳ Đang chờ Admin duyệt lên tường';
      }
      if (chMySubImg) chMySubImg.src = mySub.imageUrl || '';
      if (chMySubAuthor) chMySubAuthor.textContent = `👤 ${mySub.authorName || 'Bạn'}`;
      if (chMySubStory) chMySubStory.textContent = mySub.story || '';
    }
  }

  if (goodDeedUploadForm) {
    goodDeedUploadForm.classList.toggle('is-hidden', alreadyUsedIpQuota);
  }
}

function syncCommunityHallWallAndUi() {
  cathedral.updateCommunityHallWall(currentGoodDeeds.items || []);
  renderCommunityHallModalContent();
}

async function fetchGoodDeedsPublicState() {
  try {
    const res = await fetch('/api/good-deeds/public', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.ok) return;

    currentGoodDeeds = {
      items: Array.isArray(data.items) ? data.items : [],
      totalApprovedCount: Number(data.totalApprovedCount) || 0,
      maxStoryLength: Number(data.maxStoryLength) || 200
    };
    myGoodDeedIpState = {
      canUpload: Boolean(data.canUpload),
      mySubmission: data.mySubmission || null,
      loaded: true
    };
    syncCommunityHallWallAndUi();
  } catch (_e) {}
}

function openCommunityHallModal({ slotIndex = null } = {}) {
  if (!hasJoined) return;
  if (guardBlockedWhileInConfessional()) return;
  if (!communityHallModal) return;

  setGoodDeedFeedback('');
  if (inpGoodDeedAuthor && !inpGoodDeedAuthor.value.trim() && myProfile && myProfile.nickname) {
    inpGoodDeedAuthor.value = myProfile.nickname;
  }

  syncCommunityHallWallAndUi();
  if (
    Number.isFinite(slotIndex) &&
    slotIndex >= 0 &&
    Array.isArray(currentGoodDeeds.items) &&
    currentGoodDeeds.items[slotIndex]
  ) {
    showGoodDeedSpotlight(currentGoodDeeds.items[slotIndex], slotIndex);
  } else {
    hideGoodDeedSpotlight();
  }

  communityHallModal.classList.remove('is-hidden');
  fetchGoodDeedsPublicState();
}

function closeCommunityHallModal() {
  if (!communityHallModal) return;
  communityHallModal.classList.add('is-hidden');
}

function handleVisitCommunityHall() {
  if (guardBlockedWhileInConfessional()) return;
  closeCommunityHallModal();
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  char.standUpForFreeRoam();

  // Teleport inside the open front entrance of the Parish Community House facing -X toward the 14.8m Good Deeds Wall!
  const hx = -17.6;
  const hz = 46.5 + (Math.random() - 0.5) * 1.6;
  const hy = cathedral.getFloorElevationAt(hx, hz);
  char.group.position.set(hx, hy, hz);
  char.netTargetPos.set(hx, hy, hz);
  char.targetRotationY = -Math.PI / 2;
  char.group.rotation.y = -Math.PI / 2;
  camYaw = Math.PI / 2; // Camera stands at +X behind player, looking toward -X at the 3D Good Deeds Wall!
  camPitch = 0.08;
  cameraMode = 'follow';
  updateCameraModeLabel();

  emitLocalMoveImmediate();
  updateActionBarButtons();
  updateProximityPrompt(true);
  showCenterToast(
    '🏠 Bạn đang đứng trước Nhà Sinh Hoạt Giáo Xứ — Chạm vào Bức Tường Việc Tốt hoặc nhấn [E] để xem & đăng ảnh!'
  );
}

function compressGoodDeedPhotoToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG hoặc WebP)'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Ảnh gốc quá lớn (tối đa 12MB)'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không đúng định dạng'));
      img.onload = () => {
        const maxDim = 1280;
        let w = img.naturalWidth || img.width || 800;
        let h = img.naturalHeight || img.height || 600;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        ctx.fillStyle = '#140f0a';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = off.toDataURL('image/jpeg', 0.86);
        resolve(compressed);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

if (btnActCommunityHall) {
  btnActCommunityHall.addEventListener('click', () => {
    const local = getLocalEntry();
    if (
      local &&
      !cathedral.isNearCommunityHall(local.char.group.position.x, local.char.group.position.z, 5.0)
    ) {
      handleVisitCommunityHall();
    }
    openCommunityHallModal();
  });
}

if (btnCloseCommunityHall) {
  btnCloseCommunityHall.addEventListener('click', closeCommunityHallModal);
}
if (communityHallModal) {
  communityHallModal.addEventListener('click', (e) => {
    if (e.target === communityHallModal) closeCommunityHallModal();
  });
}
if (btnWalkToCommunityHall) {
  btnWalkToCommunityHall.addEventListener('click', handleVisitCommunityHall);
}
if (btnCloseChSpotlight) {
  btnCloseChSpotlight.addEventListener('click', hideGoodDeedSpotlight);
}

if (goodDeedDropzone && inpGoodDeedPhoto) {
  goodDeedDropzone.addEventListener('click', () => inpGoodDeedPhoto.click());
  goodDeedDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inpGoodDeedPhoto.click();
    }
  });

  inpGoodDeedPhoto.addEventListener('change', async () => {
    const file = inpGoodDeedPhoto.files && inpGoodDeedPhoto.files[0];
    if (!file) return;
    setGoodDeedFeedback('');
    try {
      const dataUrl = await compressGoodDeedPhotoToDataUrl(file);
      selectedGoodDeedDataUrl = dataUrl;
      if (goodDeedPreviewImg) goodDeedPreviewImg.src = dataUrl;
      if (goodDeedDropzoneEmpty) goodDeedDropzoneEmpty.classList.add('is-hidden');
      if (goodDeedPreviewWrap) goodDeedPreviewWrap.classList.remove('is-hidden');
    } catch (err) {
      selectedGoodDeedDataUrl = '';
      setGoodDeedFeedback(err.message || 'Không thể xử lý ảnh này', true);
    }
  });
}

if (inpGoodDeedStory && goodDeedCharCounter) {
  inpGoodDeedStory.addEventListener('input', () => {
    const len = Array.from(inpGoodDeedStory.value).length;
    goodDeedCharCounter.textContent = `${len} / 200 ký tự`;
  });
}

if (goodDeedUploadForm) {
  goodDeedUploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isUploadingGoodDeed) return;
    if (!myGoodDeedIpState.canUpload) {
      setGoodDeedFeedback('Mỗi địa chỉ IP chỉ được gửi 1 lần duy nhất.', true);
      return;
    }
    if (!selectedGoodDeedDataUrl) {
      setGoodDeedFeedback('Vui lòng chọn 1 tấm ảnh làm việc tốt trước khi gửi.', true);
      return;
    }

    const authorName = (inpGoodDeedAuthor ? inpGoodDeedAuthor.value : '').trim();
    const story = (inpGoodDeedStory ? inpGoodDeedStory.value : '').trim();
    if (Array.from(authorName).length < 2) {
      setGoodDeedFeedback('Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).', true);
      return;
    }
    const storyLen = Array.from(story).length;
    if (storyLen < 8 || storyLen > 200) {
      setGoodDeedFeedback('Câu chuyện ngắn cần từ 8 đến tối đa 200 ký tự.', true);
      return;
    }

    isUploadingGoodDeed = true;
    if (btnSubmitGoodDeed) {
      btnSubmitGoodDeed.disabled = true;
      btnSubmitGoodDeed.textContent = '⏳ Đang tải ảnh lên...';
    }
    setGoodDeedFeedback('');

    try {
      const resp = await fetch('/api/good-deeds/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: myPlayerId || '',
          authorName,
          story,
          imageDataUrl: selectedGoodDeedDataUrl
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        if (data && data.existing) {
          myGoodDeedIpState.canUpload = false;
          myGoodDeedIpState.mySubmission = data.existing;
          renderCommunityHallModalContent();
        }
        setGoodDeedFeedback(data.error || 'Không thể gửi bài viết lúc này.', true);
        return;
      }

      myGoodDeedIpState.canUpload = false;
      myGoodDeedIpState.mySubmission = data.submission || null;
      renderCommunityHallModalContent();
      setGoodDeedFeedback(
        data.message ||
          '🌱 Đã gửi ảnh & câu chuyện việc tốt! Bài viết sẽ hiển thị trên tường Nhà Sinh Hoạt sau khi được Admin duyệt.',
        false
      );
      showCenterToast('🌱 Đã gửi ảnh Việc Tốt! Đang chờ Admin duyệt lên Tường Nhà Sinh Hoạt.');
    } catch (_err) {
      setGoodDeedFeedback('Lỗi kết nối mạng khi tải ảnh lên. Vui lòng thử lại.', true);
    } finally {
      isUploadingGoodDeed = false;
      if (btnSubmitGoodDeed) {
        btnSubmitGoodDeed.disabled = false;
        btnSubmitGoodDeed.textContent = '🌱 Gửi Ảnh & Câu Chuyện (Chờ Admin Duyệt)';
      }
    }
  });
}

// ============================================================================
// TWO-SIDED HONOR / CHARITY BOARDS (2D + 3D) & BANK TRANSFER / QR MODAL
// ============================================================================
function syncHonorBoardsVisibility() {
  document.body.classList.toggle('is-chat-minimized', Boolean(isChatMinimized));
  const enabled = lastServerSettings.donationEnabled !== false;
  if (btnActDonate) btnActDonate.classList.toggle('is-hidden', !enabled);
  if (btnDockHonor) btnDockHonor.classList.toggle('is-hidden', !enabled);
  if (btnTopHonorPill) btnTopHonorPill.classList.toggle('is-hidden', !enabled);
  if (btnToggleSideBoards) {
    btnToggleSideBoards.classList.toggle('is-hidden', !enabled);
    btnToggleSideBoards.classList.toggle('is-active', Boolean(sideBoardsPinned && enabled));
  }

  const showBoards = hasJoined && enabled && sideBoardsPinned;
  if (honorSideLeftWrap) {
    honorSideLeftWrap.classList.toggle('is-hidden', !showBoards);
    honorSideLeftWrap.classList.toggle('is-expanded', showBoards && !honorLeftCollapsed);
    if (honorSideLeft) honorSideLeft.classList.toggle('is-hidden', honorLeftCollapsed);
    if (btnExpandHonorLeft) btnExpandHonorLeft.classList.toggle('is-hidden', !honorLeftCollapsed);
  }
  if (honorSideRightWrap) {
    honorSideRightWrap.classList.toggle('is-hidden', !showBoards);
    honorSideRightWrap.classList.toggle('is-expanded', showBoards && !honorRightCollapsed);
    if (honorSideRight) honorSideRight.classList.toggle('is-hidden', honorRightCollapsed);
    if (btnExpandHonorRight) btnExpandHonorRight.classList.toggle('is-hidden', !honorRightCollapsed);
  }
}

function setHonorBoardCollapsed(side, collapsed) {
  const nextCollapsed = Boolean(collapsed);
  const onMobile = isMobileUiViewport();

  if (side === 'left') {
    honorLeftCollapsed = nextCollapsed;
    if (!onMobile) {
      try {
        localStorage.setItem(HONOR_LEFT_COLLAPSED_KEY, honorLeftCollapsed ? '1' : '0');
      } catch (_e) {}
    } else if (!nextCollapsed) {
      // Mutual exclusion on mobile: opening Left Honor Board collapses Right Honor Board & Chat
      honorRightCollapsed = true;
      if (hasJoined && !isChatMinimized) {
        isChatMinimized = true;
        chatPanel.classList.add('is-hidden');
        if (btnChatFab) btnChatFab.classList.remove('is-active');
      }
    }
  } else {
    honorRightCollapsed = nextCollapsed;
    if (!onMobile) {
      try {
        localStorage.setItem(HONOR_RIGHT_COLLAPSED_KEY, honorRightCollapsed ? '1' : '0');
      } catch (_e) {}
    } else if (!nextCollapsed) {
      // Mutual exclusion on mobile: opening Right Honor Board collapses Left Honor Board & Chat
      honorLeftCollapsed = true;
      if (hasJoined && !isChatMinimized) {
        isChatMinimized = true;
        chatPanel.classList.add('is-hidden');
        if (btnChatFab) btnChatFab.classList.remove('is-active');
      }
    }
  }
  syncHonorBoardsVisibility();
  updateTouchJoystickVisibility();
}

if (btnCollapseHonorLeft) {
  btnCollapseHonorLeft.addEventListener('click', (e) => {
    e.stopPropagation();
    setHonorBoardCollapsed('left', true);
  });
}
if (btnExpandHonorLeft) {
  btnExpandHonorLeft.addEventListener('click', () => setHonorBoardCollapsed('left', false));
}
if (btnCollapseHonorRight) {
  btnCollapseHonorRight.addEventListener('click', (e) => {
    e.stopPropagation();
    setHonorBoardCollapsed('right', true);
  });
}
if (btnExpandHonorRight) {
  btnExpandHonorRight.addEventListener('click', () => setHonorBoardCollapsed('right', false));
}

function formatVndDisplay(amount) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  return `${num.toLocaleString('vi-VN')}đ`;
}

const MAX_TOP_DONATIONS_2D = 5;
const MAX_RECENT_DONATIONS_2D = 4;
const MAX_MODAL_DONATIONS_PAGE = 5;

function clampPageOffset(offset, totalCount, pageSize) {
  if (totalCount <= 0) return 0;
  const maxPageStart = Math.max(0, Math.floor((totalCount - 1) / pageSize) * pageSize);
  const aligned = Math.max(0, Math.floor(offset / pageSize) * pageSize);
  return Math.min(aligned, maxPageStart);
}

function formatRelativeDonationTime(item) {
  const ts = Number(item && (item.approvedAt || item.createdAt)) || 0;
  if (!ts) return 'Mới';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}p trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} ngày`;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatDetailedDonationTime(item) {
  const rel = formatRelativeDonationTime(item);
  const ts = Number(item && (item.approvedAt || item.createdAt)) || 0;
  if (!ts) return rel;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${rel} • ${hh}:${mm} ${dd}/${mo}`;
}

function renderHonorListItems(
  listEl,
  items,
  { isTopMode = false, showAmount = true, offset = 0, maxItems = 5 } = {}
) {
  if (!listEl) return;
  listEl.innerHTML = '';

  if (!Array.isArray(items) || items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'hb-empty';
    empty.textContent = isTopMode
      ? 'Chưa có Bảng Vàng Top đóng góp. Hãy nhấn nút bên dưới để ủng hộ qua mã QR!'
      : 'Chưa có đóng góp gần đây. Hãy nhấn nút bên dưới để ủng hộ qua mã QR!';
    listEl.appendChild(empty);
    return;
  }

  items.slice(offset, offset + maxItems).forEach((item, idx) => {
    const rankIdx = offset + idx;
    const card = document.createElement('div');
    card.className = `hb-item${isTopMode && rankIdx < 3 ? ' is-top-rank' : ''}`;

    const topRow = document.createElement('div');
    topRow.className = 'hb-item-top';

    const whoWrap = document.createElement('div');
    whoWrap.className = 'hb-item-who';

    const badge = document.createElement('span');
    badge.className = 'hb-rank-badge';
    if (isTopMode) {
      badge.textContent =
        rankIdx === 0 ? '🥇' : rankIdx === 1 ? '🥈' : rankIdx === 2 ? '🥉' : `#${rankIdx + 1}`;
    } else {
      badge.textContent = rankIdx === 0 ? '✨' : '💛';
    }

    const nameEl = document.createElement('span');
    nameEl.className = 'hb-item-name';
    nameEl.textContent = item.donorName || 'Ẩn danh';
    nameEl.title = item.donorName || 'Ẩn danh';

    whoWrap.appendChild(badge);
    whoWrap.appendChild(nameEl);
    topRow.appendChild(whoWrap);

    const rightWrap = document.createElement('div');
    rightWrap.className = 'hb-item-right';

    if (!isTopMode) {
      const timeEl = document.createElement('span');
      timeEl.className = 'hb-item-time';
      timeEl.textContent = formatRelativeDonationTime(item);
      rightWrap.appendChild(timeEl);
    }

    if (showAmount && Number(item.amount) > 0) {
      const amtEl = document.createElement('span');
      amtEl.className = 'hb-item-amt';
      amtEl.textContent = formatVndDisplay(item.amount);
      rightWrap.appendChild(amtEl);
    }

    if (rightWrap.childNodes.length > 0) {
      topRow.appendChild(rightWrap);
    }

    card.appendChild(topRow);

    const msgText = String(item.message || '').trim();
    if (msgText) {
      const msgEl = document.createElement('div');
      msgEl.className = 'hb-item-msg';
      msgEl.textContent = `“${msgText}”`;
      msgEl.title = msgText;
      card.appendChild(msgEl);
    }

    listEl.appendChild(card);
  });
}

function normalizeLeftBoardTitle(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'BẢNG VÀNG CÔNG ÍCH') return 'BẢNG VÀNG TOP CÔNG ÍCH';
  return s;
}

function normalizeRightBoardTitle(raw) {
  const s = String(raw || '').trim();
  if (!s || s === 'CÔNG ÍCH MỚI NHẤT') return 'CÔNG ÍCH GẦN ĐÂY';
  return s;
}

function renderHonorBoardModal() {
  if (!honorBoardModal) return;

  const titleLeft = normalizeLeftBoardTitle(lastServerSettings.donationTitleLeft);
  const titleRight = normalizeRightBoardTitle(lastServerSettings.donationTitleRight);
  const showAmount = lastServerSettings.donationShowAmount !== false;
  const topList = currentDonations.topDonations || [];
  const recentList = currentDonations.recentDonations || [];
  const totalCount = Number(currentDonations.totalApprovedCount) || 0;
  const totalAmount = Number(currentDonations.totalApprovedAmount) || 0;

  if (tabHbmTopLabel) tabHbmTopLabel.textContent = titleLeft;
  if (tabHbmRecentLabel) tabHbmRecentLabel.textContent = titleRight;
  if (tabHbmTopCount) tabHbmTopCount.textContent = String(topList.length);
  if (tabHbmRecentCount) tabHbmRecentCount.textContent = String(recentList.length);

  if (hbmSummarySub) {
    if (totalCount > 0) {
      hbmSummarySub.textContent =
        showAmount && totalAmount > 0
          ? `Đã vinh danh ${totalCount} lượt đóng góp (Tổng cộng ${formatVndDisplay(totalAmount)})`
          : `Đã vinh danh ${totalCount} lượt đóng góp Công Ích Nhà Thờ`;
    } else {
      hbmSummarySub.textContent =
        'Vinh danh những tấm lòng đóng góp để duy trì server cho Nhà Thờ và ủng hộ tác giả.';
    }
  }

  const isTopTab = honorModalTab === 'top';
  if (tabHbmTop) {
    tabHbmTop.classList.toggle('is-active', isTopTab);
    tabHbmTop.setAttribute('aria-selected', isTopTab ? 'true' : 'false');
  }
  if (tabHbmRecent) {
    tabHbmRecent.classList.toggle('is-active', !isTopTab);
    tabHbmRecent.setAttribute('aria-selected', !isTopTab ? 'true' : 'false');
  }

  const activeItems = isTopTab ? topList : recentList;
  if (isTopTab) {
    honorModalTopOffset = clampPageOffset(honorModalTopOffset, activeItems.length, MAX_MODAL_DONATIONS_PAGE);
  } else {
    honorModalRecentOffset = clampPageOffset(honorModalRecentOffset, activeItems.length, MAX_MODAL_DONATIONS_PAGE);
  }
  const offset = isTopTab ? honorModalTopOffset : honorModalRecentOffset;

  if (hbmList) {
    hbmList.innerHTML = '';
    if (activeItems.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'hbm-empty';
      emptyEl.textContent = isTopTab
        ? 'Chưa có danh sách Top Công Ích. Hãy nhấn nút Đóng Góp bên dưới để ủng hộ qua mã QR!'
        : 'Chưa có đóng góp gần đây. Hãy nhấn nút Đóng Góp bên dưới để ủng hộ qua mã QR!';
      hbmList.appendChild(emptyEl);
    } else {
      activeItems.slice(offset, offset + MAX_MODAL_DONATIONS_PAGE).forEach((item, idx) => {
        const rankIdx = offset + idx;
        const card = document.createElement('div');
        card.className = `hbm-card${isTopTab && rankIdx < 3 ? ' is-top-rank' : ''}`;

        const topRow = document.createElement('div');
        topRow.className = 'hbm-card-top';

        const whoWrap = document.createElement('div');
        whoWrap.className = 'hbm-who';

        const medal = document.createElement('span');
        medal.className = 'hbm-rank-medal';
        if (isTopTab) {
          medal.textContent =
            rankIdx === 0 ? '🥇' : rankIdx === 1 ? '🥈' : rankIdx === 2 ? '🥉' : `#${rankIdx + 1}`;
        } else {
          medal.textContent = rankIdx === 0 ? '✨' : `#${rankIdx + 1}`;
        }

        const nameEl = document.createElement('span');
        nameEl.className = 'hbm-donor-name';
        nameEl.textContent = item.donorName || 'Ẩn danh';
        nameEl.title = item.donorName || 'Ẩn danh';

        whoWrap.appendChild(medal);
        whoWrap.appendChild(nameEl);
        topRow.appendChild(whoWrap);

        const metaRight = document.createElement('div');
        metaRight.className = 'hbm-meta-right';

        if (!isTopTab) {
          const timeEl = document.createElement('span');
          timeEl.className = 'hbm-time-pill';
          timeEl.textContent = formatDetailedDonationTime(item);
          metaRight.appendChild(timeEl);
        }

        if (showAmount && Number(item.amount) > 0) {
          const amtEl = document.createElement('span');
          amtEl.className = 'hbm-amt-pill';
          amtEl.textContent = formatVndDisplay(item.amount);
          metaRight.appendChild(amtEl);
        }

        if (metaRight.childNodes.length > 0) {
          topRow.appendChild(metaRight);
        }

        card.appendChild(topRow);

        const msgText = String(item.message || '').trim();
        if (msgText) {
          const msgEl = document.createElement('div');
          msgEl.className = 'hbm-msg';
          msgEl.textContent = `“${msgText}”`;
          card.appendChild(msgEl);
        }

        hbmList.appendChild(card);
      });
    }
  }

  const totalPages = Math.max(1, Math.ceil(activeItems.length / MAX_MODAL_DONATIONS_PAGE));
  const curPage = Math.floor(offset / MAX_MODAL_DONATIONS_PAGE) + 1;
  if (hbmPageInfo) {
    if (activeItems.length === 0) {
      hbmPageInfo.textContent = 'Chưa có mục nào';
    } else {
      const startNum = offset + 1;
      const endNum = Math.min(activeItems.length, offset + MAX_MODAL_DONATIONS_PAGE);
      hbmPageInfo.textContent = `Hiển thị ${startNum}–${endNum} / ${activeItems.length} • Trang ${curPage}/${totalPages}`;
    }
  }
  if (btnHbmUp) btnHbmUp.disabled = offset <= 0;
  if (btnHbmDown) btnHbmDown.disabled = offset + MAX_MODAL_DONATIONS_PAGE >= activeItems.length;
}

function setHonorModalTab(tab) {
  honorModalTab = tab === 'top' ? 'top' : 'recent';
  renderHonorBoardModal();
}

function stepHonorModalPage(dir) {
  const isTopTab = honorModalTab === 'top';
  const list = isTopTab
    ? currentDonations.topDonations || []
    : currentDonations.recentDonations || [];
  if (list.length <= MAX_MODAL_DONATIONS_PAGE) return;

  if (isTopTab) {
    honorModalTopOffset = clampPageOffset(
      honorModalTopOffset + dir * MAX_MODAL_DONATIONS_PAGE,
      list.length,
      MAX_MODAL_DONATIONS_PAGE
    );
  } else {
    honorModalRecentOffset = clampPageOffset(
      honorModalRecentOffset + dir * MAX_MODAL_DONATIONS_PAGE,
      list.length,
      MAX_MODAL_DONATIONS_PAGE
    );
  }
  renderHonorBoardModal();
}

function openHonorBoardModal(initialTab = 'recent') {
  if (!hasJoined || !honorBoardModal) return;
  if (guardBlockedWhileInConfessional()) return;
  if (lastServerSettings.donationEnabled === false) {
    showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
    return;
  }
  if (isDonateModalOpen()) {
    closeDonateModal();
  }
  keysDown.clear();
  honorModalTab = initialTab === 'top' ? 'top' : 'recent';
  renderHonorBoardModal();
  honorBoardModal.classList.remove('is-hidden');
}

function closeHonorBoardModal() {
  if (!honorBoardModal) return;
  honorBoardModal.classList.add('is-hidden');
}

function stepHonorSideOffset(side, dir) {
  if (side === 'left') {
    const list = currentDonations.topDonations || [];
    if (list.length <= MAX_TOP_DONATIONS_2D) return;
    honorTopOffset2d = clampPageOffset(
      honorTopOffset2d + dir * MAX_TOP_DONATIONS_2D,
      list.length,
      MAX_TOP_DONATIONS_2D
    );
  } else {
    const list = currentDonations.recentDonations || [];
    if (list.length <= MAX_RECENT_DONATIONS_2D) return;
    honorRecentOffset2d = clampPageOffset(
      honorRecentOffset2d + dir * MAX_RECENT_DONATIONS_2D,
      list.length,
      MAX_RECENT_DONATIONS_2D
    );
  }
  renderHonorBoards();
}

if (btnHbRightUp) {
  btnHbRightUp.addEventListener('click', (e) => {
    e.stopPropagation();
    stepHonorSideOffset('right', -1);
  });
}
if (btnHbRightDown) {
  btnHbRightDown.addEventListener('click', (e) => {
    e.stopPropagation();
    stepHonorSideOffset('right', 1);
  });
}
if (btnHbRightExpand) {
  btnHbRightExpand.addEventListener('click', (e) => {
    e.stopPropagation();
    openHonorBoardModal('recent');
  });
}
if (btnPopupHonorRight) {
  btnPopupHonorRight.addEventListener('click', (e) => {
    e.stopPropagation();
    openHonorBoardModal('recent');
  });
}

if (btnHbLeftUp) {
  btnHbLeftUp.addEventListener('click', (e) => {
    e.stopPropagation();
    stepHonorSideOffset('left', -1);
  });
}
if (btnHbLeftDown) {
  btnHbLeftDown.addEventListener('click', (e) => {
    e.stopPropagation();
    stepHonorSideOffset('left', 1);
  });
}
if (btnHbLeftExpand) {
  btnHbLeftExpand.addEventListener('click', (e) => {
    e.stopPropagation();
    openHonorBoardModal('top');
  });
}
if (btnPopupHonorLeft) {
  btnPopupHonorLeft.addEventListener('click', (e) => {
    e.stopPropagation();
    openHonorBoardModal('top');
  });
}

// Clicking anywhere on the 2D Side Boards pops up that board centered on screen
if (honorSideLeft) {
  honorSideLeft.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openHonorBoardModal('top');
  });
  honorSideLeft.addEventListener(
    'wheel',
    (e) => {
      const list = currentDonations.topDonations || [];
      if (list.length <= MAX_TOP_DONATIONS_2D) return;
      e.preventDefault();
      stepHonorSideOffset('left', e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );
}
if (honorSideRight) {
  honorSideRight.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openHonorBoardModal('recent');
  });
  honorSideRight.addEventListener(
    'wheel',
    (e) => {
      const list = currentDonations.recentDonations || [];
      if (list.length <= MAX_RECENT_DONATIONS_2D) return;
      e.preventDefault();
      stepHonorSideOffset('right', e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );
}

// Full On-Screen Honor Board Modal Events
if (tabHbmTop) tabHbmTop.addEventListener('click', () => setHonorModalTab('top'));
if (tabHbmRecent) tabHbmRecent.addEventListener('click', () => setHonorModalTab('recent'));
if (btnHbmUp) btnHbmUp.addEventListener('click', () => stepHonorModalPage(-1));
if (btnHbmDown) btnHbmDown.addEventListener('click', () => stepHonorModalPage(1));
if (btnHbmClose) btnHbmClose.addEventListener('click', closeHonorBoardModal);
if (btnHbmCloseBottom) btnHbmCloseBottom.addEventListener('click', closeHonorBoardModal);
if (btnHbmOpenDonate) {
  btnHbmOpenDonate.addEventListener('click', () => {
    closeHonorBoardModal();
    openDonateModal();
  });
}
if (honorBoardModal) {
  honorBoardModal.addEventListener('click', (e) => {
    if (e.target === honorBoardModal) closeHonorBoardModal();
  });
}
if (hbmList) {
  let lastModalWheelAt = 0;
  hbmList.addEventListener(
    'wheel',
    (e) => {
      const activeList =
        honorModalTab === 'top'
          ? currentDonations.topDonations || []
          : currentDonations.recentDonations || [];
      if (activeList.length <= MAX_MODAL_DONATIONS_PAGE) return;
      const now = performance.now();
      if (now - lastModalWheelAt < 180) {
        e.preventDefault();
        return;
      }
      lastModalWheelAt = now;
      e.preventDefault();
      stepHonorModalPage(e.deltaY > 0 ? 1 : -1);
    },
    { passive: false }
  );
}

function renderHonorBoards() {
  const titleLeft = normalizeLeftBoardTitle(lastServerSettings.donationTitleLeft);
  const titleRight = normalizeRightBoardTitle(lastServerSettings.donationTitleRight);
  const showAmount = lastServerSettings.donationShowAmount !== false;
  const topList = currentDonations.topDonations || [];
  const recentList = currentDonations.recentDonations || [];

  if (hbTitleLeft) hbTitleLeft.textContent = titleLeft;
  if (hbTitleRight) hbTitleRight.textContent = titleRight;

  honorTopOffset2d = clampPageOffset(honorTopOffset2d, topList.length, MAX_TOP_DONATIONS_2D);
  honorRecentOffset2d = clampPageOffset(honorRecentOffset2d, recentList.length, MAX_RECENT_DONATIONS_2D);

  renderHonorListItems(honorListLeft, topList, {
    isTopMode: true,
    showAmount,
    offset: honorTopOffset2d,
    maxItems: MAX_TOP_DONATIONS_2D
  });
  renderHonorListItems(honorListRight, recentList, {
    isTopMode: false,
    showAmount,
    offset: honorRecentOffset2d,
    maxItems: MAX_RECENT_DONATIONS_2D
  });

  // Update Left 2D Board Up/Down Pager (shown automatically if > 5 top contributors)
  if (hbLeftPager) {
    const showLeftPager = topList.length > MAX_TOP_DONATIONS_2D;
    hbLeftPager.classList.toggle('is-hidden', !showLeftPager);
    if (hbLeftRange) {
      hbLeftRange.textContent =
        topList.length === 0
          ? 'Chưa có'
          : `${honorTopOffset2d + 1}–${Math.min(topList.length, honorTopOffset2d + MAX_TOP_DONATIONS_2D)} / ${topList.length}`;
    }
    if (btnHbLeftUp) btnHbLeftUp.disabled = honorTopOffset2d <= 0;
    if (btnHbLeftDown) btnHbLeftDown.disabled = honorTopOffset2d + MAX_TOP_DONATIONS_2D >= topList.length;
  }

  // Update Right 2D Board (Công Ích Gần Đây) Up/Down Pager (always visible so users can browse or expand)
  if (hbRightPager) {
    if (hbRightRange) {
      hbRightRange.textContent =
        recentList.length === 0
          ? 'Chưa có'
          : `${honorRecentOffset2d + 1}–${Math.min(recentList.length, honorRecentOffset2d + MAX_RECENT_DONATIONS_2D)} / ${recentList.length}`;
    }
    if (btnHbRightUp) btnHbRightUp.disabled = honorRecentOffset2d <= 0;
    if (btnHbRightDown) {
      btnHbRightDown.disabled = honorRecentOffset2d + MAX_RECENT_DONATIONS_2D >= recentList.length;
    }
  }

  if (isHonorBoardModalOpen()) {
    renderHonorBoardModal();
  }

  cathedral.updateDonationBoards({
    topDonations: topList.slice(0, 5),
    recentDonations: recentList.slice(0, 5),
    totalApprovedCount: currentDonations.totalApprovedCount || 0,
    settings: {
      ...lastServerSettings,
      donationTitleLeft: titleLeft,
      donationTitleRight: titleRight
    }
  });

  syncHonorBoardsVisibility();
}

function toBankAsciiCode(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeDonateTransferCode() {
  const prefix =
    toBankAsciiCode(lastServerSettings.donationTransferPrefix || 'CONGICH')
      .replace(/\s+/g, '')
      .slice(0, 12) || 'CONGICH';
  const rawName = (inpDonName && inpDonName.value) || myProfile.nickname || '';
  const nameAscii = toBankAsciiCode(rawName).slice(0, 14);
  return nameAscii ? `${prefix} ${nameAscii}` : prefix;
}

function getMaxDonationMsgLen() {
  return Math.max(30, Math.min(120, Number(lastServerSettings.donationMaxMsgLen) || 80));
}

function updateDonMsgCounter() {
  if (!inpDonMessage || !donMsgCounter) return;
  const maxLen = getMaxDonationMsgLen();
  inpDonMessage.maxLength = maxLen;

  const cleaned = String(inpDonMessage.value || '').replace(/[\r\n\t]+/g, ' ');
  const chars = Array.from(cleaned);
  const sliced = chars.length > maxLen ? chars.slice(0, maxLen).join('') : cleaned;
  if (inpDonMessage.value !== sliced) {
    inpDonMessage.value = sliced;
  }

  const len = Math.min(chars.length, maxLen);
  donMsgCounter.textContent = `${len}/${maxLen} ký tự`;
  donMsgCounter.classList.toggle('is-at-limit', len >= maxLen);
  donMsgCounter.classList.toggle('is-near-limit', len >= Math.max(1, maxLen - 12) && len < maxLen);
}

function setDonateFeedback(msg, type = 'error') {
  if (!donateFeedbackEl) return;
  if (!msg) {
    donateFeedbackEl.textContent = '';
    donateFeedbackEl.classList.remove('is-error', 'is-success');
    donateFeedbackEl.classList.add('is-hidden');
    return;
  }
  donateFeedbackEl.textContent = msg;
  donateFeedbackEl.classList.toggle('is-error', type === 'error');
  donateFeedbackEl.classList.toggle('is-success', type === 'success');
  donateFeedbackEl.classList.remove('is-hidden');
}

function syncAmountChipSelection() {
  if (!inpDonAmount) return;
  const val = Math.round(Number(inpDonAmount.value) || 0);
  document.querySelectorAll('.amt-chip').forEach((chip) => {
    const chipAmt = Number(chip.getAttribute('data-amt'));
    chip.classList.toggle('is-selected', chipAmt === val);
  });
}

function updateDonateBankTextLabels() {
  const bankName = String(lastServerSettings.donationBankName || lastServerSettings.donationBankId || 'MB Bank').trim();
  const accName = String(lastServerSettings.donationAccountName || 'NHA THO BINH AN').trim();
  const accNo = String(lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();
  const transferCode = computeDonateTransferCode();

  if (donBankNameEl) donBankNameEl.textContent = bankName || 'Chưa cấu hình';
  if (donAccNameEl) donAccNameEl.textContent = accName || 'Chưa cấu hình';
  if (donAccNoEl) donAccNoEl.textContent = accNo || 'Chưa cập nhật';
  if (btnCopyAcc) btnCopyAcc.classList.toggle('is-hidden', !accNo);
  if (donTransferCodeEl) donTransferCodeEl.textContent = transferCode;

  if (donateApprovalNoteEl) {
    donateApprovalNoteEl.textContent = lastServerSettings.donationAutoApprove
      ? '✨ Chế độ duyệt tự động: Tên và lời nhắn ngắn của bạn sẽ hiển thị ngay lên Bảng Công Ích 2 bên!'
      : '⏳ Sau khi gửi xác nhận, Ban Quản Trị sẽ kiểm tra và duyệt tên bạn lên Bảng Công Ích 2 bên.';
  }
}

function refreshDonateQrImageImmediate() {
  updateDonateBankTextLabels();
  if (!donateQrImg || !donateQrPlaceholder) return;

  const customQrFile = String(lastServerSettings.donationCustomQrFile || '').trim();
  const bankId = String(lastServerSettings.donationBankId || 'MB').trim() || 'MB';
  const accNo = String(lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();
  const accName = String(lastServerSettings.donationAccountName || 'NHA THO BINH AN').trim();
  const transferCode = computeDonateTransferCode();
  const rawAmt = Number(inpDonAmount && inpDonAmount.value);
  const amt = Number.isFinite(rawAmt) && rawAmt >= 1000 ? Math.min(500000000, Math.round(rawAmt)) : 0;

  let qrUrl = '';
  if (customQrFile) {
    qrUrl = `/api/donations/custom-qr?v=${encodeURIComponent(lastServerSettings.donationCustomQrUpdatedAt || 1)}`;
  } else if (accNo) {
    const params = new URLSearchParams();
    if (amt >= 1000) params.set('amount', String(amt));
    if (transferCode) params.set('addInfo', transferCode);
    if (accName) params.set('accountName', accName);
    qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accNo)}-compact2.png?${params.toString()}`;
  }

  if (!qrUrl) {
    donateQrImg.dataset.currentSrc = '';
    donateQrImg.removeAttribute('src');
    donateQrImg.classList.add('is-hidden');
    donateQrPlaceholder.classList.remove('is-hidden');
    if (donateQrPlaceholderText) {
      donateQrPlaceholderText.textContent =
        'Đang chờ Admin cập nhật Số tài khoản hoặc tải ảnh Mã QR trong trang Quản trị (/admin)';
    }
    return;
  }

  if (donateQrImg.dataset.currentSrc !== qrUrl) {
    donateQrImg.dataset.currentSrc = qrUrl;
    donateQrImg.src = qrUrl;
  }
}

function scheduleDonateQrRefresh() {
  updateDonateBankTextLabels();
  if (qrDebounceTimer) clearTimeout(qrDebounceTimer);
  qrDebounceTimer = setTimeout(() => {
    if (isDonateModalOpen()) {
      refreshDonateQrImageImmediate();
    }
  }, 240);
}

if (donateQrImg) {
  donateQrImg.addEventListener('load', () => {
    donateQrImg.classList.remove('is-hidden');
    if (donateQrPlaceholder) donateQrPlaceholder.classList.add('is-hidden');
  });
  donateQrImg.addEventListener('error', () => {
    donateQrImg.classList.add('is-hidden');
    if (donateQrPlaceholder) donateQrPlaceholder.classList.remove('is-hidden');
    if (donateQrPlaceholderText) {
      donateQrPlaceholderText.textContent =
        'Không tải được ảnh QR tự động — vui lòng chuyển khoản theo Số tài khoản bên dưới.';
    }
  });
}

function openDonateModal() {
  if (!hasJoined || !donateModal) return;
  if (guardBlockedWhileInConfessional()) return;
  if (lastServerSettings.donationEnabled === false) {
    showCenterToast('Bảng Công Ích hiện đang tạm đóng.');
    return;
  }

  keysDown.clear();
  setDonateFeedback('');

  if (inpDonName && !inpDonName.value.trim() && myProfile.nickname) {
    inpDonName.value = myProfile.nickname.slice(0, 28);
  }
  updateDonMsgCounter();
  syncAmountChipSelection();
  refreshDonateQrImageImmediate();

  donateModal.classList.remove('is-hidden');
}

function closeDonateModal() {
  if (!donateModal) return;
  if (qrDebounceTimer) {
    clearTimeout(qrDebounceTimer);
    qrDebounceTimer = null;
  }
  donateModal.classList.add('is-hidden');
}

if (btnActDonate) btnActDonate.addEventListener('click', openDonateModal);
if (btnOpenDonateLeft) {
  btnOpenDonateLeft.addEventListener('click', (e) => {
    e.stopPropagation();
    openDonateModal();
  });
}
if (btnOpenDonateRight) {
  btnOpenDonateRight.addEventListener('click', (e) => {
    e.stopPropagation();
    openDonateModal();
  });
}
if (btnDonateViewBoard) {
  btnDonateViewBoard.addEventListener('click', () => {
    closeDonateModal();
    openHonorBoardModal(honorModalTab || 'recent');
  });
}
if (btnDonateClose) btnDonateClose.addEventListener('click', closeDonateModal);
if (btnDonateCancel) btnDonateCancel.addEventListener('click', closeDonateModal);
if (donateModal) {
  donateModal.addEventListener('click', (e) => {
    if (e.target === donateModal) closeDonateModal();
  });
}

function copyTextWithButtonFeedback(text, btnEl) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const prev = btnEl ? btnEl.textContent : '';
  const showCopied = () => {
    if (!btnEl) return;
    btnEl.textContent = 'Đã chép ✓';
    setTimeout(() => {
      btnEl.textContent = prev || 'Sao chép';
    }, 1500);
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(clean).then(showCopied).catch(() => {});
  } else {
    const ta = document.createElement('textarea');
    ta.value = clean;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showCopied();
    } catch (_e) {}
    ta.remove();
  }
}

if (btnCopyAcc) {
  btnCopyAcc.addEventListener('click', () => {
    const accNo = String(lastServerSettings.donationAccountNo || '').replace(/\s+/g, '').trim();
    if (accNo) copyTextWithButtonFeedback(accNo, btnCopyAcc);
  });
}

if (btnCopyCode) {
  btnCopyCode.addEventListener('click', () => {
    copyTextWithButtonFeedback(computeDonateTransferCode(), btnCopyCode);
  });
}

document.querySelectorAll('.amt-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const amt = Number(chip.getAttribute('data-amt'));
    if (inpDonAmount && Number.isFinite(amt) && amt >= 1000) {
      inpDonAmount.value = String(amt);
      syncAmountChipSelection();
      scheduleDonateQrRefresh();
    }
  });
});

document.querySelectorAll('.don-msg-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const msg = chip.getAttribute('data-msg') || '';
    if (inpDonMessage) {
      inpDonMessage.value = msg;
      updateDonMsgCounter();
      setDonateFeedback('');
    }
  });
});

if (inpDonName) {
  inpDonName.addEventListener('input', () => {
    scheduleDonateQrRefresh();
    setDonateFeedback('');
  });
}

if (inpDonAmount) {
  inpDonAmount.addEventListener('input', () => {
    syncAmountChipSelection();
    scheduleDonateQrRefresh();
    setDonateFeedback('');
  });
}

if (inpDonMessage) {
  inpDonMessage.addEventListener('input', () => {
    updateDonMsgCounter();
    setDonateFeedback('');
  });
}

if (donateForm) {
  donateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!hasJoined) return;

    const donorName = String((inpDonName && inpDonName.value) || '').replace(/\s+/g, ' ').trim();
    const amount = Math.round(Number(inpDonAmount && inpDonAmount.value) || 0);
    const maxLen = getMaxDonationMsgLen();
    const message = String((inpDonMessage && inpDonMessage.value) || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (donorName.length < 2 || donorName.length > 28) {
      setDonateFeedback('Tên ghi danh cần từ 2 đến 28 ký tự.', 'error');
      if (inpDonName) inpDonName.focus();
      return;
    }
    if (!Number.isFinite(amount) || amount < 1000 || amount > 500000000) {
      setDonateFeedback('Số tiền công ích hợp lệ từ 1.000đ đến 500.000.000đ.', 'error');
      if (inpDonAmount) inpDonAmount.focus();
      return;
    }
    if (Array.from(message).length > maxLen) {
      setDonateFeedback(`Lời nhắn tối đa ${maxLen} ký tự để tránh spam dài.`, 'error');
      if (inpDonMessage) inpDonMessage.focus();
      return;
    }
    if (/https?:\/\/|www\.|\.(com|net|org|vn|io|me|xyz|club|shop|bet|vip)\b/i.test(message)) {
      setDonateFeedback('Lời nhắn trên Bảng Công Ích không được chứa đường dẫn website.', 'error');
      if (inpDonMessage) inpDonMessage.focus();
      return;
    }

    audio.unlock().catch(() => {});
    if (btnDonateSubmit) btnDonateSubmit.disabled = true;
    setDonateFeedback('');

    socket.emit(
      'player:submitDonation',
      {
        token: clientToken,
        donorName,
        amount,
        message,
        transferCode: computeDonateTransferCode()
      },
      (res) => {
        if (btnDonateSubmit) btnDonateSubmit.disabled = false;
        if (!res || !res.ok) {
          setDonateFeedback((res && res.error) || 'Không thể gửi thông tin công ích, vui lòng thử lại.', 'error');
          return;
        }

        if (inpDonMessage) {
          inpDonMessage.value = '';
          updateDonMsgCounter();
        }

        const okMsg =
          res.notice ||
          (res.autoApproved
            ? '💛 Cảm ơn tấm lòng vàng! Tên và lời nhắn của bạn đã hiển thị trên Bảng Công Ích 2 bên.'
            : '💛 Đã ghi nhận! Ban Quản Trị sẽ kiểm tra giao dịch và duyệt tên bạn lên Bảng Công Ích 2 bên.');
        setDonateFeedback(okMsg, 'success');
        showCenterToast(okMsg);

        if (res.autoApproved) {
          setTimeout(() => {
            if (isDonateModalOpen()) closeDonateModal();
          }, 1300);
        } else {
          audio.playSoftCommentTick();
        }
      }
    );
  });
}

// ============================================================================
// REAL-TIME MULTIPLAYER CHAT UI
// ============================================================================
function setChatMinimized(minimized) {
  isChatMinimized = Boolean(minimized);
  document.body.classList.toggle('is-chat-minimized', isChatMinimized);
  if (btnChatFab) {
    btnChatFab.classList.toggle('is-active', hasJoined && !isChatMinimized);
  }
  if (!hasJoined) return;

  if (!isChatMinimized && isMobileUiViewport()) {
    // Mutual exclusion on mobile: opening Chat collapses any open 2D Honor Board
    honorLeftCollapsed = true;
    honorRightCollapsed = true;
    syncHonorBoardsVisibility();
  }

  chatPanel.classList.toggle('is-hidden', isChatMinimized);
  updateTouchJoystickVisibility();

  if (!isChatMinimized) {
    unreadChatCount = 0;
    chatUnreadBadge.classList.add('is-hidden');
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }
}

btnChatMinimize.addEventListener('click', () => setChatMinimized(true));
btnChatFab.addEventListener('click', () => setChatMinimized(!isChatMinimized));

function updateChatCharCounter() {
  if (!chatCharCountEl || !chatInput) return;
  const len = Array.from(String(chatInput.value || '')).length;
  chatCharCountEl.textContent = `${Math.min(180, len)}/180`;
}

if (chatInput) {
  chatInput.addEventListener('input', updateChatCharCounter);
}

if (btnQuickPrayerToggle && quickPrayersPopover) {
  btnQuickPrayerToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const nowHidden = quickPrayersPopover.classList.toggle('is-hidden');
    btnQuickPrayerToggle.classList.toggle('is-active', !nowHidden);
  });
}

function appendChatMessageUI(chatObj, { playSound = false, countUnread = true } = {}) {
  if (!chatObj || !chatObj.message) return;

  const row = document.createElement('div');
  row.dataset.chatId = String(chatObj.id || '');
  const isMine = myPlayerId && chatObj.playerId === myPlayerId;
  const msgType = chatObj.msgType || 'chat';

  row.className = `chat-msg${isMine ? ' is-mine' : ''}${msgType === 'candle' ? ' is-candle' : ''}${msgType === 'system' ? ' is-system' : ''}`;

  const meta = document.createElement('div');
  meta.className = 'chat-msg-meta';

  const sender = document.createElement('span');
  sender.className = 'chat-sender';
  const icon =
    msgType === 'system'
      ? '⛪'
      : chatObj.gender === 'female'
        ? '👩'
        : '👨';
  sender.textContent = `${icon} ${chatObj.nickname}${isMine ? ' (Bạn)' : ''}`;

  const timeEl = document.createElement('span');
  timeEl.className = 'chat-time';
  const d = new Date(chatObj.createdAt || Date.now());
  timeEl.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  meta.appendChild(sender);
  meta.appendChild(timeEl);

  const textEl = document.createElement('div');
  textEl.className = 'chat-text';
  textEl.textContent = chatObj.message;

  row.appendChild(meta);
  row.appendChild(textEl);
  chatMessagesEl.appendChild(row);

  while (chatMessagesEl.children.length > 120) {
    chatMessagesEl.removeChild(chatMessagesEl.firstChild);
  }
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;

  if (countUnread && hasJoined && isChatMinimized && !isMine) {
    unreadChatCount++;
    chatUnreadBadge.textContent = String(unreadChatCount);
    chatUnreadBadge.classList.remove('is-hidden');
  }

  if (playSound && !document.hidden) {
    audio.playSoftCommentTick();
  }
}

function sendChatMessage(text) {
  const clean = String(text || '').trim();
  if (!clean || !hasJoined) return;
  audio.unlock().catch(() => {});

  socket.emit('player:chat', { message: clean }, (res) => {
    if (res && !res.ok && res.error) {
      showCenterToast(res.error);
      return;
    }
    completeStarterQuest('chat');
  });
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = chatInput.value.trim();
  if (!val) return;
  sendChatMessage(val);
  chatInput.value = '';
  updateChatCharCounter();
});

document.querySelectorAll('.qp-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const msg = chip.getAttribute('data-msg');
    if (msg) sendChatMessage(msg);
    if (quickPrayersPopover) quickPrayersPopover.classList.add('is-hidden');
    if (btnQuickPrayerToggle) btnQuickPrayerToggle.classList.remove('is-active');
  });
});

// ============================================================================
// 100% ANONYMOUS 3D CONFESSIONAL BOOTH, PASTORAL ADVICE, PENANCE & 1-BY-1 QUEUE
// ============================================================================
function setConfessFeedback(msg = '', type = 'error') {
  if (!confessFeedbackEl) return;
  if (!msg) {
    confessFeedbackEl.classList.add('is-hidden');
    confessFeedbackEl.textContent = '';
    confessFeedbackEl.classList.remove('is-error', 'is-success');
    return;
  }
  confessFeedbackEl.textContent = msg;
  confessFeedbackEl.classList.remove('is-hidden', 'is-error', 'is-success');
  confessFeedbackEl.classList.add(type === 'success' ? 'is-success' : 'is-error');
}

function syncConfessQueueFloatingPill() {
  if (!confessQueuePillEl) return;
  const showActiveMinimized =
    hasJoined && myConfessionalStatus === 'active' && !isConfessionalModalOpen();
  const showQueuedMinimized =
    hasJoined && myConfessionalStatus === 'queued' && !isConfessionalModalOpen();
  const shouldShow = showActiveMinimized || showQueuedMinimized;
  confessQueuePillEl.classList.toggle('is-hidden', !shouldShow);
  if (showActiveMinimized && confessQueuePillTextEl) {
    const remSec =
      confessionLocalDeadlinePerf > 0
        ? Math.max(0, Math.ceil((confessionLocalDeadlinePerf - performance.now()) / 1000))
        : 0;
    const remLabel = remSec > 0 ? ` (${formatConfessMmSs(remSec)})` : '';
    confessQueuePillTextEl.textContent = `🕯️ Đang trong Bục Xưng Tội${remLabel} — Nhấn [E] hoặc chạm để mở lại / Bước ra`;
  } else if (showQueuedMinimized && confessQueuePillTextEl) {
    confessQueuePillTextEl.textContent = `⏳ Xếp hàng Xưng Tội: #${myConfessQueuePos || 1} (${myConfessQueueTotal || 1} người chờ) — Nhấn để xem`;
  }
}

const CONFESS_VOICE_STORAGE_KEY = 'nhaThoWeb_confessVoice_v1';
let confessPrivateVoiceOn = true;
try {
  confessPrivateVoiceOn = localStorage.getItem(CONFESS_VOICE_STORAGE_KEY) !== '0';
} catch (_e) {}
let lastSpokenGreetingSessionKey = '';

audio.setConfessionalVoiceEnabled(confessPrivateVoiceOn);

function syncConfessionalSpeechHighlights() {
  const speaking = Boolean(audio.isConfessSpeaking);
  const activeId = speaking && audio.activeConfessTurnId ? String(audio.activeConfessTurnId) : '';

  if (btnConfessVoiceToggle) {
    btnConfessVoiceToggle.classList.toggle('is-muted', !confessPrivateVoiceOn);
    btnConfessVoiceToggle.classList.toggle('is-speaking', confessPrivateVoiceOn && speaking);
    if (!confessPrivateVoiceOn) {
      btnConfessVoiceToggle.textContent = '🔇 Giọng Cha: Tắt';
    } else if (speaking) {
      btnConfessVoiceToggle.textContent = '🔊 Đang đọc (Chỉ bạn nghe)';
    } else {
      btnConfessVoiceToggle.textContent = '🔊 Giọng Cha: Bật';
    }
  }

  if (btnListenPenance) {
    const isPenancePreviewSpeaking = speaking && activeId === 'penance_preview';
    btnListenPenance.textContent = isPenancePreviewSpeaking ? '⏹ Dừng đọc Kinh' : '🔊 Nghe đọc Kinh';
  }

  if (!confessMessagesEl) return;
  confessMessagesEl.querySelectorAll('.confess-turn').forEach((row) => {
    const rowId = row.dataset.turnId || '';
    const isRowSpeaking = Boolean(speaking && activeId && rowId === activeId);
    row.classList.toggle('is-speaking', isRowSpeaking);
    const btn = row.querySelector('.confess-turn-speak-btn');
    if (btn) {
      btn.classList.toggle('is-speaking', isRowSpeaking);
      btn.textContent = isRowSpeaking ? '⏹ Đang đọc...' : '🔊 Nghe';
    }
  });
}

audio.onConfessSpeechStateChange = () => {
  syncConfessionalSpeechHighlights();
};

let lastSpokenConfessTurnId = '';

function ensureGlobalAudioUnmutedForExplicitVoiceClick() {
  if (!localMuted && localVolPct > 0) return;
  localMuted = false;
  if (localVolPct <= 0) {
    localVolPct = 100;
  }
  try {
    localStorage.setItem(LOCAL_MUTE_STORAGE_KEY, '0');
    localStorage.setItem(LOCAL_VOL_STORAGE_KEY, String(localVolPct));
  } catch (_e) {}
  renderLocalAudioButton();
  audio.applySettings({ localMuted: false, localMasterVolume: localVolPct / 100 });
}

function speakPrivateConfessionalTurns(turns = [], { forceUnmute = false } = {}) {
  if (!Array.isArray(turns) || turns.length === 0) return;
  if (myConfessionalStatus !== 'active') return;
  if (forceUnmute) {
    ensureGlobalAudioUnmutedForExplicitVoiceClick();
    if (!confessPrivateVoiceOn) {
      confessPrivateVoiceOn = true;
      try {
        localStorage.setItem(CONFESS_VOICE_STORAGE_KEY, '1');
      } catch (_e) {}
      audio.setConfessionalVoiceEnabled(true);
    }
  }
  if (!confessPrivateVoiceOn || localMuted) return;
  const lastTurn = turns[turns.length - 1];
  if (lastTurn && lastTurn.id) {
    lastSpokenConfessTurnId = String(lastTurn.id);
  }
  audio.setInConfessionalBooth(true);
  audio.speakConfessionalSequence(turns).catch(() => {});
}

function resumeConfessionalVoiceAfterUnmuteIfNeeded() {
  if (
    myConfessionalStatus !== 'active' ||
    !confessPrivateVoiceOn ||
    localMuted ||
    audio.isConfessSpeaking ||
    !activeConfessionSession ||
    !Array.isArray(activeConfessionSession.transcript)
  ) {
    return;
  }
  const latestSpoken = [...activeConfessionSession.transcript]
    .reverse()
    .find((t) => t && (t.sender === 'priest' || t.isPrayer));
  if (latestSpoken && String(latestSpoken.id || '') !== lastSpokenConfessTurnId) {
    speakPrivateConfessionalTurns([latestSpoken]);
  }
}

function maybeSpeakInitialPriestGreeting(session) {
  if (!session || session.hasConfessed || !session.sessionKey) return;
  if (lastSpokenGreetingSessionKey === session.sessionKey) return;
  if (localMuted || !confessPrivateVoiceOn) return;
  const firstPriestTurn = Array.isArray(session.transcript)
    ? session.transcript.find((t) => t && t.sender === 'priest')
    : null;
  if (!firstPriestTurn) return;
  lastSpokenGreetingSessionKey = session.sessionKey;
  speakPrivateConfessionalTurns([firstPriestTurn]);
}

function appendConfessionalTurnUI(turn) {
  if (!confessMessagesEl || !turn || !turn.text) return;
  const div = document.createElement('div');
  const isPriest = turn.sender === 'priest';
  const canSpeakTurn = Boolean(isPriest || turn.isPrayer);
  const turnId = String(turn.id || `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  div.dataset.turnId = turnId;
  div.className =
    `confess-turn ${isPriest ? 'is-priest' : 'is-penitent'}` +
    `${turn.isAbsolution ? ' is-absolution' : ''}` +
    `${turn.isPrayer ? ' is-prayer' : ''}`;

  const headerEl = document.createElement('div');
  headerEl.className = 'confess-turn-header';

  const senderEl = document.createElement('div');
  senderEl.className = 'confess-turn-sender';
  senderEl.textContent =
    turn.senderLabel || (isPriest ? '✟ Cha Giải Tội' : '🙏 Con (100% Ẩn danh)');
  headerEl.appendChild(senderEl);

  if (canSpeakTurn) {
    const speakBtn = document.createElement('button');
    speakBtn.type = 'button';
    speakBtn.className = 'confess-turn-speak-btn';
    speakBtn.title = 'Nghe đọc thành tiếng (100% riêng tư chỉ mình bạn nghe)';
    speakBtn.textContent = '🔊 Nghe';
    speakBtn.addEventListener('click', () => {
      if (audio.isConfessSpeaking && audio.activeConfessTurnId === turnId) {
        audio.stopConfessionalSpeech();
      } else {
        const fallbackRole = isPriest
          ? 'priest'
          : myProfile.gender === 'female'
            ? 'penitent_female'
            : 'penitent_male';
        speakPrivateConfessionalTurns(
          [
            {
              ...turn,
              id: turnId,
              voiceRole: turn.voiceRole || fallbackRole
            }
          ],
          { forceUnmute: true }
        );
      }
    });
    headerEl.appendChild(speakBtn);
  }

  const bodyEl = document.createElement('div');
  bodyEl.textContent = turn.text;

  div.appendChild(headerEl);
  div.appendChild(bodyEl);
  confessMessagesEl.appendChild(div);
  confessMessagesEl.scrollTop = confessMessagesEl.scrollHeight;
  syncConfessionalSpeechHighlights();
}

function updateConfessionalCountdownUi() {
  const nowPerf = performance.now();

  if (myConfessionalStatus === 'active' && activeConfessionSession && confessionLocalDeadlinePerf > 0) {
    const remSec = Math.max(0, Math.ceil((confessionLocalDeadlinePerf - nowPerf) / 1000));
    const mmSs = formatConfessMmSs(remSec);
    if (confessTimerPillEl) {
      confessTimerPillEl.textContent = `⏱️ Còn lại: ${mmSs}`;
      confessTimerPillEl.classList.toggle('is-warn', remSec <= 60 && remSec > 20);
      confessTimerPillEl.classList.toggle('is-urgent', remSec <= 20);
    }
    if (lblActConfess) {
      lblActConfess.textContent = `Trong bục ${mmSs}`;
    }
    if (
      confessQueuePillEl &&
      !confessQueuePillEl.classList.contains('is-hidden') &&
      confessQueuePillTextEl &&
      !isConfessionalModalOpen()
    ) {
      confessQueuePillTextEl.textContent = `🕯️ Đang trong Bục Xưng Tội (${mmSs}) — Nhấn [E] hoặc chạm để mở lại / Bước ra`;
    }
    return;
  }

  if (myConfessionalStatus === 'queued') {
    const remBoothSec =
      publicConfessionalState.busy && publicBoothDeadlinePerf > 0
        ? Math.max(0, Math.ceil((publicBoothDeadlinePerf - nowPerf) / 1000))
        : 0;
    const remSuffix = remBoothSec > 0 ? ` (tối đa ${formatConfessMmSs(remBoothSec)})` : '';
    if (confessQBoothStatusEl) {
      confessQBoothStatusEl.textContent = `🔴 Đang giải tội${remSuffix}`;
    }
    if (confessQueuePillEl && !confessQueuePillEl.classList.contains('is-hidden') && confessQueuePillTextEl) {
      confessQueuePillTextEl.textContent =
        `⏳ Xếp hàng Xưng Tội: #${myConfessQueuePos || 1} (${myConfessQueueTotal || 1} người chờ)` +
        (remBoothSec > 0 ? ` • Lượt trước còn ≤ ${formatConfessMmSs(remBoothSec)}` : '') +
        ` — Nhấn để xem`;
    }
  }
}

setInterval(() => {
  if (!document.hidden) updateConfessionalCountdownUi();
}, 500);

function renderConfessionalModalView() {
  if (!confessionalModal) return;
  setConfessFeedback('');

  if (myConfessionalStatus === 'queued') {
    if (confessQueueViewEl) confessQueueViewEl.classList.remove('is-hidden');
    if (confessChatViewEl) confessChatViewEl.classList.add('is-hidden');
    if (confessQPosEl) confessQPosEl.textContent = `#${myConfessQueuePos || 1}`;
    if (confessQTotalEl) confessQTotalEl.textContent = `${myConfessQueueTotal || 1} người`;
    syncConfessQueueFloatingPill();
    updateActionBarButtons();
    updateConfessionalCountdownUi();
    return;
  }

  if (myConfessionalStatus === 'active' && activeConfessionSession) {
    if (confessQueueViewEl) confessQueueViewEl.classList.add('is-hidden');
    if (confessChatViewEl) confessChatViewEl.classList.remove('is-hidden');

    const s = activeConfessionSession;
    const priestName = s.priestName || lastServerSettings.massPriestName || 'Cha Giuse';
    if (confessPriestLabelEl) {
      confessPriestLabelEl.textContent = `✟ ${priestName} đang lắng nghe con qua vách lưới (100% Ẩn danh)`;
    }
    if (confessOutsideWaitersEl) {
      const waitCnt = Math.max(0, Number(publicConfessionalState.queueCount ?? s.queueWaitingOutside) || 0);
      confessOutsideWaitersEl.textContent =
        waitCnt > 0 ? `⏳ Bên ngoài chờ: ${waitCnt} người` : '🟢 Bên ngoài chưa có người chờ';
    }

    if (confessMessagesEl) {
      confessMessagesEl.innerHTML = '';
      if (Array.isArray(s.transcript)) {
        s.transcript.forEach((turn) => appendConfessionalTurnUI(turn));
      }
    }

    // Starter chips only shown before the player sends their first confession message
    if (confessStarterChipsEl) {
      confessStarterChipsEl.classList.toggle('is-hidden', Boolean(s.hasConfessed));
    }

    // Assigned Penance Prayer Card (Kinh Sám Hối)
    const showPenance = Boolean(s.penance && !s.penanceCompleted);
    if (confessPenanceCardEl) {
      confessPenanceCardEl.classList.toggle('is-hidden', !showPenance);
      if (showPenance) {
        if (confessPenanceTitleEl) confessPenanceTitleEl.textContent = s.penance.title || 'Kinh Ăn Năn Tội';
        if (confessPenanceTextEl) confessPenanceTextEl.textContent = `"${s.penance.prayerText || ''}"`;
      }
    }

    // Post-Absolution Exit Bar
    if (confessAbsolvedBarEl) {
      confessAbsolvedBarEl.classList.toggle('is-hidden', !s.penanceCompleted);
    }

    syncConfessQueueFloatingPill();
    updateActionBarButtons();
    updateConfessionalCountdownUi();
    syncConfessionalSpeechHighlights();
  }
}

function openConfessionalModalUi() {
  if (!confessionalModal) return;
  renderConfessionalModalView();
  confessionalModal.classList.remove('is-hidden');
  syncConfessQueueFloatingPill();
  if (myConfessionalStatus === 'active' && inpConfessMsg && (!activeConfessionSession || !activeConfessionSession.penanceCompleted)) {
    setTimeout(() => inpConfessMsg.focus(), 60);
  }
}

function minimizeConfessionalModal() {
  if (!confessionalModal) return;
  confessionalModal.classList.add('is-hidden');
  syncConfessQueueFloatingPill();
}

function resetConfessionalClientState() {
  myConfessionalStatus = 'idle';
  myConfessQueuePos = 0;
  myConfessQueueTotal = 0;
  setActiveConfessionSession(null);
  audio.setInConfessionalBooth(false);
  if (confessionalModal) confessionalModal.classList.add('is-hidden');
  syncConfessQueueFloatingPill();
  updateActionBarButtons();
}

function openOrJoinConfessional() {
  if (!hasJoined || !socket) return;
  audio.unlock().catch(() => {});

  if (isMassCurrentlyActive()) {
    showCenterToast(MASS_NO_CONFESS_TOAST);
    return;
  }

  // If already active or queued, re-open modal and re-sync with server
  socket.emit('confessional:enterOrQueue', (res) => {
    if (!res || !res.ok) {
      showCenterToast((res && res.error) || 'Không thể kết nối Tòa Giải Tội.');
      return;
    }
    completeStarterQuest('confess');

    if (res.status === 'active' && res.session) {
      myConfessionalStatus = 'active';
      setActiveConfessionSession(res.session);
      audio.setInConfessionalBooth(true);
      const local = getLocalEntry();
      if (local && res.session.boothSpot) {
        local.char.enterConfessionalKneel(res.session.boothSpot);
        camYaw = -0.32;
        emitLocalMoveImmediate();
      }
      openConfessionalModalUi();
      maybeSpeakInitialPriestGreeting(res.session);
      return;
    }

    if (res.status === 'queued') {
      myConfessionalStatus = 'queued';
      myConfessQueuePos = res.position || 1;
      myConfessQueueTotal = res.queueCount || 1;
      const local = getLocalEntry();
      if (local && res.queueSpot) {
        local.char.standInConfessionalQueue(res.queueSpot);
        camYaw = -0.35;
        emitLocalMoveImmediate();
      }
      openConfessionalModalUi();
    }
  });
}

function finalizeClientExitFromBooth(exitSpot = null) {
  const wasActive = myConfessionalStatus === 'active';
  resetConfessionalClientState();
  const local = getLocalEntry();
  if (local) {
    const fallbackSpot =
      exitSpot || (wasActive || local.char.poseState === 'confessing' ? { x: -7.85, y: 0, z: 27.95, rotY: Math.PI } : null);
    if (fallbackSpot) {
      const safe = cathedral.resolveFreeRoamMovement(
        fallbackSpot.x,
        fallbackSpot.z,
        fallbackSpot.x,
        fallbackSpot.z,
        0.27
      );
      local.char.group.position.set(safe.x, safe.y, safe.z);
      local.char.netTargetPos.set(safe.x, safe.y, safe.z);
      local.char.targetRotationY = Number.isFinite(fallbackSpot.rotY) ? fallbackSpot.rotY : Math.PI;
    }
    local.char.standUpForFreeRoam();
    refreshKneelerFloorHalos();
  }
  updateActionBarButtons();
  updateProximityPrompt();
}

function leaveConfessionalOrQueue() {
  if (!socket) {
    finalizeClientExitFromBooth();
    return;
  }
  const prevStatus = myConfessionalStatus;
  let cleanedUp = false;
  const ensureCleanExit = (toastMsg = '') => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (myConfessionalStatus !== 'idle') {
      finalizeClientExitFromBooth();
      if (toastMsg) showCenterToast(toastMsg);
    }
  };

  const fallbackTimer = setTimeout(() => {
    ensureCleanExit(
      prevStatus === 'queued'
        ? 'Đã rời hàng chờ Bục Xưng Tội.'
        : '🙏 Bạn đã bước ra khỏi Bục Xưng Tội.'
    );
  }, 2000);

  socket.emit('confessional:leave', () => {
    clearTimeout(fallbackTimer);
    if (prevStatus === 'queued') {
      ensureCleanExit('Đã rời hàng chờ Bục Xưng Tội.');
    } else if (myConfessionalStatus !== 'idle') {
      // Safety net if server session had already expired and confessional:ended wasn't received
      ensureCleanExit('🙏 Bạn đã bước ra khỏi Bục Xưng Tội.');
    }
  });
}

function submitConfessionMessage(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean || myConfessionalStatus !== 'active') return;
  audio.unlock().catch(() => {});

  if (btnConfessSend) btnConfessSend.disabled = true;
  setConfessFeedback('');

  socket.emit('confessional:message', { message: clean }, (res) => {
    if (btnConfessSend) btnConfessSend.disabled = false;
    if (!res || !res.ok) {
      setConfessFeedback((res && res.error) || 'Không thể gửi lời xưng tội, xin thử lại.', 'error');
      return;
    }
    if (inpConfessMsg) inpConfessMsg.value = '';
    if (res.session) {
      setActiveConfessionSession(res.session);
    }
    audio.playSoftCommentTick();
    renderConfessionalModalView();
    if (res.priestTurn) {
      speakPrivateConfessionalTurns([res.priestTurn]);
    }
  });
}

function submitRecitePenance() {
  if (myConfessionalStatus !== 'active' || !socket) return;
  audio.unlock().catch(() => {});

  if (btnRecitePenance) btnRecitePenance.disabled = true;
  setConfessFeedback('');

  socket.emit('confessional:completePenance', (res) => {
    if (btnRecitePenance) btnRecitePenance.disabled = false;
    if (!res || !res.ok) {
      setConfessFeedback((res && res.error) || 'Chưa thể xác nhận đọc kinh sám hối.', 'error');
      return;
    }
    if (res.session) {
      setActiveConfessionSession(res.session);
    }
    audio.playCandleChime();
    renderConfessionalModalView();
    const sequence = [res.prayerTurn, res.absolutionTurn].filter(Boolean);
    if (sequence.length > 0) {
      speakPrivateConfessionalTurns(sequence);
    }
  });
}

if (btnConfessVoiceToggle) {
  btnConfessVoiceToggle.addEventListener('click', () => {
    confessPrivateVoiceOn = !confessPrivateVoiceOn;
    try {
      localStorage.setItem(CONFESS_VOICE_STORAGE_KEY, confessPrivateVoiceOn ? '1' : '0');
    } catch (_e) {}
    if (confessPrivateVoiceOn) {
      ensureGlobalAudioUnmutedForExplicitVoiceClick();
    }
    audio.setConfessionalVoiceEnabled(confessPrivateVoiceOn);
    syncConfessionalSpeechHighlights();
    if (confessPrivateVoiceOn && activeConfessionSession && Array.isArray(activeConfessionSession.transcript)) {
      const latestSpoken = [...activeConfessionSession.transcript]
        .reverse()
        .find((t) => t && (t.sender === 'priest' || t.isPrayer));
      if (latestSpoken) {
        speakPrivateConfessionalTurns([latestSpoken], { forceUnmute: true });
      }
    }
  });
}

if (btnListenPenance) {
  btnListenPenance.addEventListener('click', () => {
    if (myConfessionalStatus !== 'active' || !activeConfessionSession || !activeConfessionSession.penance) {
      return;
    }
    if (audio.isConfessSpeaking && audio.activeConfessTurnId === 'penance_preview') {
      audio.stopConfessionalSpeech();
      return;
    }
    const role = myProfile.gender === 'female' ? 'penitent_female' : 'penitent_male';
    speakPrivateConfessionalTurns(
      [
        {
          id: 'penance_preview',
          sender: 'penitent',
          isPrayer: true,
          voiceRole: role,
          text: activeConfessionSession.penance.prayerText,
          spokenText: activeConfessionSession.penance.prayerText
        }
      ],
      { forceUnmute: true }
    );
  });
}

if (btnActConfess) btnActConfess.addEventListener('click', openOrJoinConfessional);
if (confessQueuePillEl) confessQueuePillEl.addEventListener('click', openConfessionalModalUi);
if (btnConfessClose) {
  btnConfessClose.addEventListener('click', () => {
    if (myConfessionalStatus === 'active') {
      // If Absolution has already been granted, closing the modal automatically steps out of the booth!
      if (activeConfessionSession && activeConfessionSession.penanceCompleted) {
        leaveConfessionalOrQueue();
        return;
      }
      minimizeConfessionalModal();
      showCenterToast(
        '🔒 Bạn vẫn đang ở trong Bục Xưng Tội (Nhấn [E] hoặc thanh trên cùng để mở lại, hoặc bấm "🚪 Bước ra" khi xong)'
      );
    } else {
      minimizeConfessionalModal();
    }
  });
}
if (btnConfessQMinimize) btnConfessQMinimize.addEventListener('click', minimizeConfessionalModal);
if (btnConfessQLeave) btnConfessQLeave.addEventListener('click', leaveConfessionalOrQueue);
if (btnConfessLeaveActive) btnConfessLeaveActive.addEventListener('click', leaveConfessionalOrQueue);
if (btnConfessFinishExit) btnConfessFinishExit.addEventListener('click', leaveConfessionalOrQueue);
if (btnRecitePenance) btnRecitePenance.addEventListener('click', submitRecitePenance);

if (confessForm) {
  confessForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!inpConfessMsg) return;
    submitConfessionMessage(inpConfessMsg.value);
  });
}

if (inpConfessMsg) {
  inpConfessMsg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitConfessionMessage(inpConfessMsg.value);
    }
  });
}

document.querySelectorAll('.cfs-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const sample = chip.getAttribute('data-text') || '';
    if (inpConfessMsg && sample) {
      inpConfessMsg.value = sample;
      inpConfessMsg.focus();
    }
  });
});

// ============================================================================
// ONLINE DIRECTORY & TOASTS
// ============================================================================
let lastCenterToastText = '';
let lastCenterToastAt = 0;

function showCenterToast(text, durationMs = 4300) {
  if (!text || document.hidden) return;
  const clean = String(text).trim();
  const now = Date.now();
  if (clean === lastCenterToastText && now - lastCenterToastAt < 2800) {
    return;
  }
  if (toastLayer) {
    const existing = toastLayer.querySelectorAll('.sacred-toast');
    for (let i = 0; i < existing.length; i++) {
      if (existing[i].textContent === clean) {
        return;
      }
    }
  }
  lastCenterToastText = clean;
  lastCenterToastAt = now;
  const el = document.createElement('div');
  el.className = 'sacred-toast';
  el.textContent = clean;
  toastLayer.appendChild(el);
  const ttl = Number.isFinite(durationMs) && durationMs >= 1500 ? durationMs : 4300;
  setTimeout(() => el.remove(), ttl);
}

function poseToVietnameseLabel(pose) {
  if (pose === 'seated') return '🪑 Đang ngồi ghế';
  if (pose === 'kneeling_altar' || pose === 'kneeling_vip') return '🧎 Đang quỳ cầu nguyện';
  // Keep confessing/queuing players 100% indistinguishable from praying parishioners in public list!
  if (pose === 'praying' || pose === 'confessing' || pose === 'queuing_confession') {
    return '🙏 Đang cầu nguyện';
  }
  if (pose === 'walking') return '🚶 Đang đi dạo';
  return '🧍 Đang đứng';
}

function renderOnlineHeaderAndPopover() {
  const count = onlineDirectory.length;
  onlineCountText.textContent =
    waitingQueueTotalCount > 0
      ? `${count} đang online (+${waitingQueueTotalCount})`
      : `${count} đang online`;
  candlesCountText.textContent =
    totalCandlesLitCount <= 72
      ? `${totalCandlesLitCount} / 72 nến sáng`
      : `${totalCandlesLitCount} nến đã thắp`;
  renderCapacityAndQueueUi();

  onlinePlayersListEl.innerHTML = '';
  if (count === 0) {
    const empty = document.createElement('div');
    empty.className = 'online-item';
    empty.textContent = 'Chưa có ai trong nhà thờ';
    onlinePlayersListEl.appendChild(empty);
    return;
  }

  onlineDirectory.forEach((p) => {
    const item = document.createElement('div');
    const isMe = p.playerId === myPlayerId;
    item.className = `online-item${isMe ? ' is-me' : ''}`;

    const left = document.createElement('span');
    left.textContent = `${p.gender === 'female' ? '👩' : '👨'} ${p.nickname}${isMe ? ' (Bạn)' : ''}`;

    const right = document.createElement('span');
    right.className = 'online-item-pose';
    right.textContent = poseToVietnameseLabel(p.pose);

    item.appendChild(left);
    item.appendChild(right);
    onlinePlayersListEl.appendChild(item);
  });
}

// ============================================================================
// SETTINGS & HOLY MASS LITURGICAL HUD + AUDIO SYNC
// ============================================================================
function applySettingsToClient(settings = {}) {
  if (!settings || typeof settings !== 'object') return;
  const prevTimeMode = lastServerSettings.timeOverrideMode || 'auto';
  lastServerSettings = { ...lastServerSettings, ...settings };
  const nextTimeMode = ['auto', 'day', 'sunset', 'night'].includes(lastServerSettings.timeOverrideMode)
    ? lastServerSettings.timeOverrideMode
    : 'auto';

  if (cathedral.timeOverrideMode !== nextTimeMode || prevTimeMode !== nextTimeMode) {
    cathedral.setTimeOverrideMode(nextTimeMode);
    if (cathedral.isBuilt) {
      cathedral.updateDayNightAndGrottoLights(clock.elapsedTime);
      syncDayNightHudBadge(true);
    }
    if (hasJoined && prevTimeMode !== nextTimeMode) {
      const modeLabels = {
        auto: '🔄 Admin đã đặt thời gian Nhà Thờ: Chu kỳ Ngày & Đêm Tự Động',
        day: '☀️ Admin đã chuyển không gian Nhà Thờ sang: Ban Ngày',
        sunset: '🌇 Admin đã chuyển không gian Nhà Thờ sang: Hoàng Hôn',
        night: '🌙 Admin đã chuyển không gian Nhà Thờ sang: Đêm Bêlem (Đèn nháy rực rỡ)'
      };
      showCenterToast(modeLabels[nextTimeMode] || modeLabels.auto);
    }
  }

  if (Number.isFinite(Number(settings.maxRealPlayers)) && Number(settings.maxRealPlayers) >= 1) {
    maxRealPlayersLimit = Math.round(Number(settings.maxRealPlayers));
  }
  renderCapacityAndQueueUi();

  if (settings.churchTitle) {
    churchTitleDisplay.textContent = settings.churchTitle;
    if (!isEditingProfile) {
      entryModalHeading.textContent = settings.churchTitle;
    }
  }

  const mappedMode = settings.musicMode === 'synth' ? 'organ_synth' : 'playlist';
  const musicOn = settings.audioEnabled !== false && settings.musicMode !== 'off';
  audio.applySettings({
    localMuted,
    localMasterVolume: localVolPct / 100,
    musicEnabled: musicOn,
    sfxEnabled: settings.audioEnabled !== false,
    ttsEnabled: settings.ttsEnabled !== false,
    musicVolume: settings.musicVolume ?? 0.42,
    sfxVolume: settings.bellVolume ?? 0.65,
    ttsVolume: settings.ttsVolume ?? 0.88,
    musicMode: mappedMode,
    currentTrackFile: settings.currentTrackFile || 'ave-maria-piano.mp3',
    musicShuffle: Boolean(settings.musicShuffle),
    massPriestVoiceStyle: settings.massPriestVoiceStyle || 'warm_baritone'
  });
}

function playMassBellByType(bellType) {
  if (!bellType || bellType === 'none') return;
  if (bellType === 'tower_pre_mass' || bellType === 'tower') {
    cathedral.triggerPreMassBellRing(clock.elapsedTime);
    syncDayNightHudBadge(true);
  } else if (bellType === 'procession') {
    audio.playVipCathedralBells();
  } else if (bellType === 'sanctus' || bellType === 'consecration') {
    audio.playSanctusConsecrationBells();
  } else if (bellType === 'altar') {
    audio.playAltarBell();
  }
}

function formatCountdownDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}g ${String(m).padStart(2, '0')}p`;
  if (m > 0) return `${m}p ${String(s).padStart(2, '0')}s`;
  return `${s} giây`;
}

function renderMassHudTick() {
  const estServerNow = Date.now() + serverClockSkewMs;
  const postureNames = { sit: 'Ngồi', stand: 'Đứng', kneel: 'Quỳ' };
  const isMassActive = Boolean(currentMassState && currentMassState.active);
  document.body.classList.toggle('is-mass-active', isMassActive);

  if (isMassActive) {
    document.body.classList.remove('has-mass-banner');
    const stepNum = (currentMassState.stepIndex || 0) + 1;
    const totalSteps = currentMassState.totalSteps || 15;
    if (massStatusBannerEl) {
      massStatusBannerEl.classList.remove('is-hidden');
      massStatusBannerEl.classList.add('is-active');
    }
    if (massStatusTextEl) {
      massStatusTextEl.textContent = `Đang cử hành Lễ (${stepNum}/${totalSteps})`;
    }

    massLiturgyCardEl.classList.remove('is-hidden');
    massRiteHeadingEl.textContent = `${currentMassState.riteTitle || currentMassState.sectionTitle || 'THÁNH LỄ'} (${stepNum}/${totalSteps})`;
    massPostureBadgeEl.textContent = postureNames[currentMassState.posture] || 'Trang nghiêm';
    massSubtitleTextEl.textContent = liveDialogueSubtitle || currentMassState.subtitle || '';
    massResponseTextEl.textContent = liveDialogueFooter || currentMassState.congregationResponse || '';

    const dur = Math.max(1000, currentMassState.stepDurationMs || 28000);
    const elapsed = Math.max(0, estServerNow - (currentMassState.stepStartedAt || estServerNow));
    let pct = Math.max(0, Math.min(100, (elapsed / dur) * 100));
    if (localStepSpeechDoneAt > 0) {
      // Final dialogue turn (N/N) finished playing: glide smoothly to 100% across the reverent pause
      const tailPct = Math.min(100, 96.5 + ((Date.now() - localStepSpeechDoneAt) / 1350) * 3.5);
      pct = Math.max(pct, tailPct);
    }
    massProgressFillEl.style.width = `${pct.toFixed(1)}%`;
    return;
  }

  massLiturgyCardEl.classList.add('is-hidden');
  const targetAt = currentMassState.nextScheduledAtMs;
  const showBanner =
    lastServerSettings.massShowCountdownBanner !== false &&
    currentMassState.scheduleEnabled !== false &&
    Boolean(targetAt);

  document.body.classList.toggle('has-mass-banner', showBanner);
  if (massStatusBannerEl) {
    massStatusBannerEl.classList.remove('is-hidden', 'is-active');
  }
  if (!showBanner) {
    if (massStatusTextEl) massStatusTextEl.textContent = 'Thánh đường mở cửa';
    return;
  }

  const diffMs = Math.max(0, targetAt - estServerNow);
  if (massStatusTextEl) {
    massStatusTextEl.textContent = `Lễ ${currentMassState.nextScheduledTimeStr || '17:30'} • Còn ${formatCountdownDuration(diffMs)}`;
  }
}

function applyMassStateUpdate(
  massPayload = {},
  { instant = false, preserveActiveStepAudio = false } = {}
) {
  if (!massPayload || typeof massPayload !== 'object') return;
  if (massPayload.serverNowMs) {
    serverClockSkewMs = massPayload.serverNowMs - Date.now();
  }

  // Lightweight server MP3 duration refinement: update timeline target in-place without restarting audio/poses
  if (massPayload.durationRefined && !massPayload.stepChanged && !instant) {
    if (Number.isFinite(massPayload.stepDurationMs)) {
      currentMassState.stepDurationMs = massPayload.stepDurationMs;
    }
    if (Number.isFinite(massPayload.stepStartedAt)) {
      currentMassState.stepStartedAt = massPayload.stepStartedAt;
    }
    renderMassHudTick();
    return;
  }

  const keepRunningStepAudio =
    Boolean(preserveActiveStepAudio) &&
    Boolean(currentMassState && currentMassState.active) &&
    Boolean(massPayload.active) &&
    currentMassState.stepIndex === massPayload.stepIndex &&
    Boolean(
      audio.isSpeaking ||
        (audio.massHymnAudioEl && !audio.massHymnAudioEl.paused)
    );

  const prevMassActive = Boolean(currentMassState && currentMassState.active);
  currentMassState = { ...currentMassState, ...massPayload };
  const nextMassActive = Boolean(currentMassState.active);
  if (nextMassActive && hasJoined) {
    completeStarterQuest('join_mass');
  }
  if (prevMassActive !== nextMassActive || publicConfessionalState.massActive !== nextMassActive) {
    publicConfessionalState.massActive = nextMassActive;
    sync3dConfessionalBoothState();
    updateActionBarButtons();
    updateProximityPrompt(true);
  }

  if (massPayload.stepChanged && massProgressFillEl) {
    localStepSpeechDoneAt = 0;
    massProgressFillEl.style.transition = 'none';
    massProgressFillEl.style.width = '0%';
    void massProgressFillEl.offsetWidth;
    massProgressFillEl.style.transition = '';
  }

  priestNameplate.pill.textContent = `✟ ${currentMassState.priestName || lastServerSettings.massPriestName || 'Cha Chủ Tế'}`;
  lectorNameplate.pill.textContent = currentMassState.lectorRoleLabel || '📖 Người Phục Vụ';
  priest.syncMassState(currentMassState, { instant });
  lector.syncMassState(currentMassState, { instant });
  cathedral.setLiturgicalAltarEffect(currentMassState.active ? (currentMassState.altarEffect || 'none') : 'none');

  const targetPosture = currentMassState.active ? (currentMassState.posture || 'sit') : 'sit';
  for (const entry of playersMap.values()) {
    entry.char.massPosture = targetPosture;
  }

  if (!keepRunningStepAudio) {
    const estServerNow = Date.now() + serverClockSkewMs;
    const elapsedStepSec =
      instant && currentMassState.active && currentMassState.stepStartedAt
        ? Math.max(0, (estServerNow - currentMassState.stepStartedAt) / 1000)
        : 0;
    audio.syncHolyMassAudio(currentMassState, { elapsedStepSec });

    const shouldStartDialogue = currentMassState.active && (massPayload.stepChanged || instant);
    if (shouldStartDialogue) {
      liveDialogueSubtitle = '';
      liveDialogueFooter = '';
      localStepSpeechDoneAt = 0;
      if (massPayload.stepChanged && !document.hidden) {
        playMassBellByType(massPayload.bell);
      }

      const turns = Array.isArray(massPayload.dialogue)
        ? massPayload.dialogue
        : Array.isArray(currentMassState.dialogue)
          ? currentMassState.dialogue
          : [];
      const voiceAllowed =
        lastServerSettings.ttsEnabled !== false && lastServerSettings.massVoiceEnabled !== false;

      if (voiceAllowed && turns.length > 0) {
        const capturedStep = currentMassState.stepIndex;
        audio.enqueueLiturgicalDialogue(turns, {
          stepIndex: capturedStep,
          priestStyle:
            currentMassState.priestVoiceStyle ||
            lastServerSettings.massPriestVoiceStyle ||
            'warm_baritone',
          postHymnDelayMs: instant
            ? 450
            : (massPayload.postHymnDelayMs ?? currentMassState.postHymnDelayMs ?? 450),
          onTurnStart: (turn, idx, total) => {
            if (!currentMassState.active || currentMassState.stepIndex !== capturedStep) return;
            const icon = turn.role === 'congregation' ? '👥' : turn.role === 'lector' ? '📖' : '✟';
            const label =
              turn.label ||
              (turn.role === 'congregation'
                ? 'Cộng đoàn đồng thanh'
                : turn.role === 'lector'
                  ? 'Người Phục Vụ Phụng Vụ'
                  : currentMassState.priestName || 'Cha Chủ Tế');
            const raw = String(turn.text || '').trim();
            liveDialogueSubtitle = raw.length > 250 ? `${raw.slice(0, 247)}...` : raw;
            liveDialogueFooter = `${icon} ${label} (${idx + 1}/${total})`;
            renderMassHudTick();
          },
          onAllDone: ({ stepIndex }) => {
            if (!currentMassState.active || currentMassState.stepIndex !== stepIndex) return;
            localStepSpeechDoneAt = Date.now();
            renderMassHudTick();
          }
        });
      } else {
        audio.clearLiturgicalSpeech();
      }
    }
  }

  if (massPayload.ended || !currentMassState.active) {
    liveDialogueSubtitle = '';
    liveDialogueFooter = '';
    localStepSpeechDoneAt = 0;
    audio.clearLiturgicalSpeech();
    cathedral.setLiturgicalAltarEffect('none');
  }

  renderMassHudTick();
}

setInterval(() => {
  if (!document.hidden) renderMassHudTick();
}, 400);

// ============================================================================
// SOCKET.IO MULTIPLAYER EVENT BINDINGS
// ============================================================================
const socket = window.io();

socket.on('connect', () => {
  // Automatically restore character if tab reconnects after a brief network drop
  if (hasJoined && myProfile.nickname) {
    const prevLocal = getLocalEntry();
    const savedPos = prevLocal
      ? {
          x: prevLocal.char.group.position.x,
          y: prevLocal.char.group.position.y,
          z: prevLocal.char.group.position.z,
          rotY: prevLocal.char.targetRotationY,
          pose: prevLocal.char.poseState,
          pewSeat: prevLocal.char.pewSeat,
          kneelSlot: prevLocal.char.kneelSlot
        }
      : null;

    socket.emit(
      'player:join',
      {
        token: clientToken,
        nickname: myProfile.nickname,
        gender: myProfile.gender,
        outfitId: myProfile.outfitId,
        bodyType: myProfile.bodyType,
        hairId: myProfile.hairId,
        accessoryId: myProfile.accessoryId
      },
      (res) => {
        if (!res || !res.ok) return;
        if (res.queued) {
          // Room filled while offline > 2.5s: transition cleanly into FIFO waiting queue
          if (myPlayerId) removePlayerEntity(myPlayerId, { walkOut: false });
          hasJoined = false;
          myPlayerId = null;
          setJoinedHudVisible(false);
          joystickZone.classList.add('is-hidden');
          chatPanel.classList.add('is-hidden');
          if (btnChatFab) btnChatFab.classList.remove('is-active');
          closeDonateModal();
          closeHonorBoardModal();
          syncHonorBoardsVisibility();
          myQueuePosition = res.position || 1;
          waitingQueueTotalCount = res.queueLength || 1;
          if (Number.isFinite(res.realOnlineCount)) realOnlinePlayersCount = res.realOnlineCount;
          if (Number.isFinite(res.maxRealPlayers)) maxRealPlayersLimit = res.maxRealPlayers;
          entryModal.classList.remove('is-hidden');
          setQueueViewActive(true);
          return;
        }
        if (res.player) {
          myPlayerId = res.player.playerId;
          const ent = createOrUpdatePlayerEntity(res.player);
          if (savedPos && ent && myConfessionalStatus !== 'active') {
            ent.char.group.position.set(savedPos.x, savedPos.y, savedPos.z);
            ent.char.netTargetPos.set(savedPos.x, savedPos.y, savedPos.z);
            ent.char.targetRotationY = savedPos.rotY;
            ent.char.group.rotation.y = savedPos.rotY;
            ent.char.poseState = savedPos.pose;
            ent.char.netPose = savedPos.pose;
            ent.char.pewSeat = savedPos.pewSeat;
            ent.char.kneelSlot = savedPos.kneelSlot;
            ent.char.applyPoseImmediate(savedPos.pose, 0);
            socket.emit('player:move', savedPos);
            refreshKneelerFloorHalos();
            updateActionBarButtons();
          }
        }
      }
    );
  } else if (isWaitingInQueue && myProfile.nickname) {
    // Reclaim FIFO queue spot seamlessly after brief mobile/Wi-Fi drop
    socket.emit(
      'player:join',
      {
        token: clientToken,
        nickname: myProfile.nickname,
        gender: myProfile.gender,
        outfitId: myProfile.outfitId,
        bodyType: myProfile.bodyType,
        hairId: myProfile.hairId,
        accessoryId: myProfile.accessoryId
      },
      (res) => {
        if (!res || !res.ok) return;
        if (res.queued) {
          myQueuePosition = res.position || 1;
          waitingQueueTotalCount = res.queueLength || 1;
          if (Number.isFinite(res.realOnlineCount)) realOnlinePlayersCount = res.realOnlineCount;
          if (Number.isFinite(res.maxRealPlayers)) maxRealPlayersLimit = res.maxRealPlayers;
          setQueueViewActive(true);
        } else if (res.player) {
          completeEnterCathedral(res.player, { fromQueue: true });
        }
      }
    );
  }
});

function applyRoomSnapshot(snapshot = {}, { isTabResync = false } = {}) {
  if (!snapshot || typeof snapshot !== 'object') return;
  if (Number.isFinite(snapshot.realOnlineCount)) {
    realOnlinePlayersCount = snapshot.realOnlineCount;
  }
  if (Number.isFinite(snapshot.maxRealPlayers) && snapshot.maxRealPlayers >= 1) {
    maxRealPlayersLimit = snapshot.maxRealPlayers;
  }
  if (Number.isFinite(snapshot.waitingQueueCount)) {
    waitingQueueTotalCount = snapshot.waitingQueueCount;
  }
  if (Array.isArray(snapshot.musicPlaylist)) {
    audio.setPlaylist(snapshot.musicPlaylist);
  }
  applySettingsToClient(snapshot.settings);

  cathedral.resetVotiveCandles();
  if (Array.isArray(snapshot.candles)) {
    let litCount = 0;
    snapshot.candles.forEach((c) => {
      if (c) {
        cathedral.igniteVotiveCandle(c.index);
        litCount++;
      }
    });
    totalCandlesLitCount = Math.max(litCount, snapshot.totalCandlesLit || litCount);
  }

  // Sync online players and snap remote entities immediately on tab resync
  const incomingIds = new Set();
  if (Array.isArray(snapshot.players)) {
    onlineDirectory = snapshot.players;
    snapshot.players.forEach((p) => {
      incomingIds.add(p.playerId);
      const entry = createOrUpdatePlayerEntity(p);
      if (isTabResync && entry && !entry.char.isLocal) {
        entry.char.snapToTargetImmediate();
      }
    });
  }
  for (const [pid, entry] of Array.from(playersMap.entries())) {
    if (pid !== myPlayerId && (!incomingIds.has(pid) || entry.char.isExiting)) {
      removePlayerEntity(pid, { walkOut: false });
    }
  }
  refreshKneelerFloorHalos();
  renderOnlineHeaderAndPopover();

  // Populate recent chat history cleanly without inflating unread badge for old messages
  if (Array.isArray(snapshot.recentChats)) {
    const knownIds = new Set();
    if (isTabResync && chatMessagesEl) {
      chatMessagesEl.querySelectorAll('[data-chat-id]').forEach((el) => {
        if (el.dataset.chatId) knownIds.add(el.dataset.chatId);
      });
    }
    chatMessagesEl.innerHTML = '';
    snapshot.recentChats.forEach((c) => {
      const cid = String(c.id || '');
      const isNewDuringTabHide = isTabResync && knownIds.size > 0 && cid && !knownIds.has(cid);
      appendChatMessageUI(c, { playSound: false, countUnread: isNewDuringTabHide });
    });
  }

  // Sync Two-Sided Honor / Charity Boards (3D + 2D)
  if (snapshot.donations && typeof snapshot.donations === 'object') {
    currentDonations = {
      topDonations: Array.isArray(snapshot.donations.topDonations) ? snapshot.donations.topDonations : [],
      recentDonations: Array.isArray(snapshot.donations.recentDonations) ? snapshot.donations.recentDonations : [],
      totalApprovedCount: Number(snapshot.donations.totalApprovedCount) || 0,
      totalApprovedAmount: Number(snapshot.donations.totalApprovedAmount) || 0
    };
  }
  renderHonorBoards();

  // Sync Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt")
  if (snapshot.goodDeeds && typeof snapshot.goodDeeds === 'object') {
    currentGoodDeeds = {
      items: Array.isArray(snapshot.goodDeeds.items) ? snapshot.goodDeeds.items : [],
      totalApprovedCount: Number(snapshot.goodDeeds.totalApprovedCount) || 0,
      maxStoryLength: Number(snapshot.goodDeeds.maxStoryLength) || 200
    };
  }
  syncCommunityHallWallAndUi();

  if (snapshot.mass) {
    applyMassStateUpdate(snapshot.mass, {
      instant: true,
      preserveActiveStepAudio: isTabResync
    });
  }

  if (snapshot.confessional && typeof snapshot.confessional === 'object') {
    publicConfessionalState = {
      busy: Boolean(snapshot.confessional.busy),
      massActive: Boolean(
        snapshot.confessional.massActive || (currentMassState && currentMassState.active)
      ),
      queueCount: Math.max(0, Number(snapshot.confessional.queueCount) || 0),
      maxDurationMs: Number(snapshot.confessional.maxDurationMs) || 300000
    };
    publicBoothDeadlinePerf =
      publicConfessionalState.busy && Number.isFinite(Number(snapshot.confessional.activeRemainingMs))
        ? performance.now() + Math.max(0, Number(snapshot.confessional.activeRemainingMs))
        : 0;
    sync3dConfessionalBoothState();
    updateActionBarButtons();
    updateConfessionalCountdownUi();
  }
}

let initialInitResolver = null;
let initialInitReceived = false;
let pendingInitialSnapshot = null;
const initialInitPromise = new Promise((resolve) => {
  initialInitResolver = resolve;
});

socket.on('church:init', (snapshot) => {
  if (!cathedral.isBuilt) {
    pendingInitialSnapshot = snapshot;
  } else {
    applyRoomSnapshot(snapshot, { isTabResync: false });
  }
  if (!initialInitReceived) {
    initialInitReceived = true;
    if (initialInitResolver) initialInitResolver(snapshot);
  }
});

socket.on('church:settingsUpdated', (settings) => {
  applySettingsToClient(settings);
  renderMassHudTick();
  renderHonorBoards();
  updateDonMsgCounter();
  if (isDonateModalOpen()) {
    refreshDonateQrImageImmediate();
  }
});

socket.on('church:donationsUpdated', (payload = {}) => {
  currentDonations = {
    topDonations: Array.isArray(payload.topDonations) ? payload.topDonations : [],
    recentDonations: Array.isArray(payload.recentDonations) ? payload.recentDonations : [],
    totalApprovedCount: Number(payload.totalApprovedCount) || 0,
    totalApprovedAmount: Number(payload.totalApprovedAmount) || 0
  };
  if (payload.newlyApproved) {
    honorRecentOffset2d = 0;
    honorModalRecentOffset = 0;
  }
  renderHonorBoards();

  if (payload.newlyApproved && payload.newlyApproved.donorName) {
    if (!document.hidden) audio.playCandleChime();
    if (hasJoined) {
      const showAmt = lastServerSettings.donationShowAmount !== false;
      const amtLabel =
        showAmt && Number(payload.newlyApproved.amount) > 0
          ? ` (${formatVndDisplay(payload.newlyApproved.amount)})`
          : '';
      showCenterToast(`💛 Bảng Vàng Công Ích: Vinh danh ${payload.newlyApproved.donorName}${amtLabel}`);
    }
  }
});

socket.on('church:goodDeedsUpdated', (payload = {}) => {
  currentGoodDeeds = {
    items: Array.isArray(payload.items) ? payload.items : [],
    totalApprovedCount: Number(payload.totalApprovedCount) || 0,
    maxStoryLength: Number(payload.maxStoryLength) || 200
  };
  syncCommunityHallWallAndUi();
  if (myGoodDeedIpState.mySubmission && myGoodDeedIpState.mySubmission.status === 'pending') {
    fetchGoodDeedsPublicState();
  }
  if (payload.newlyApproved && payload.newlyApproved.authorName) {
    if (!document.hidden) audio.playCandleChime();
    if (hasJoined) {
      showCenterToast(
        `🌱 Nhà Sinh Hoạt Giáo Xứ: Ảnh & câu chuyện việc tốt của ${payload.newlyApproved.authorName} vừa được treo lên tường!`
      );
    }
  }
});

socket.on('church:playlistUpdated', (tracks) => {
  audio.setPlaylist(tracks);
});

socket.on('church:trackChanged', ({ filename, title } = {}) => {
  if (!filename) return;
  lastServerSettings.currentTrackFile = filename;
  audio.applySettings({
    localMuted,
    localMasterVolume: localVolPct / 100,
    currentTrackFile: filename
  });
  if (!audio.inCourtyard && !localMuted && localVolPct > 0 && title && hasJoined) {
    showCenterToast(`🎵 Thánh Ca: ${title}`);
  }
});

const recentJoinToastByPlayer = new Map();

socket.on('church:playerJoined', (player) => {
  if (!player) return;
  createOrUpdatePlayerEntity(player);
  refreshKneelerFloorHalos();
  const isSelf =
    (myPlayerId && player.playerId === myPlayerId) ||
    (!myPlayerId && myProfile && myProfile.nickname && player.nickname === myProfile.nickname);
  if (hasJoined && !isSelf && !player.isBot) {
    const now = Date.now();
    const prevAt = recentJoinToastByPlayer.get(player.playerId) || 0;
    if (now - prevAt > 6000) {
      recentJoinToastByPlayer.set(player.playerId, now);
      showCenterToast(`⛪ ${player.nickname} vừa bước vào Nhà Thờ`);
    }
  }
});

socket.on('church:playerUpdated', (player) => {
  createOrUpdatePlayerEntity(player);
});

function applyRemoteMovePacket(pkt) {
  if (!pkt || pkt.playerId === myPlayerId) return false;
  const entry = playersMap.get(pkt.playerId);
  if (!entry) return false;
  const prevKneelSlot = entry.char.kneelSlot;
  entry.char.syncRemoteState(pkt);
  return prevKneelSlot !== entry.char.kneelSlot;
}

socket.on('church:playerMoved', (pkt) => {
  if (applyRemoteMovePacket(pkt)) {
    refreshKneelerFloorHalos();
  }
});

socket.on('church:playersMovedBatch', (batch) => {
  if (!Array.isArray(batch)) return;
  let kneelChanged = false;
  for (let i = 0; i < batch.length; i++) {
    if (applyRemoteMovePacket(batch[i])) {
      kneelChanged = true;
    }
  }
  if (kneelChanged) {
    refreshKneelerFloorHalos();
  }
});

socket.on('church:localSeatResolved', (pkt = {}) => {
  const local = getLocalEntry();
  if (!local || myConfessionalStatus === 'active') return;
  if (pkt.pewSeat !== null && pkt.pewSeat !== undefined) {
    local.char.sitAtPewSeat(pkt.pewSeat);
  } else if (pkt.kneelSlot !== null && pkt.kneelSlot !== undefined) {
    local.char.kneelAtAltarSlot(pkt.kneelSlot);
  } else {
    if (Number.isFinite(pkt.x) && Number.isFinite(pkt.z)) {
      local.char.group.position.set(pkt.x, Number.isFinite(pkt.y) ? pkt.y : 0, pkt.z);
      local.char.netTargetPos.copy(local.char.group.position);
    }
    if (Number.isFinite(pkt.rotY)) {
      local.char.targetRotationY = pkt.rotY;
      local.char.group.rotation.y = pkt.rotY;
    }
    if (pkt.pose) {
      local.char.poseState = pkt.pose;
      local.char.netPose = pkt.pose;
    }
    local.char.pewSeat = null;
    local.char.kneelSlot = null;
  }
  refreshKneelerFloorHalos();
  updateActionBarButtons();
  updateProximityPrompt();
});

socket.on('church:playerLeft', ({ playerId, nickname, walkOut = true } = {}) => {
  if (playerId === myPlayerId) return;
  removePlayerEntity(playerId, { walkOut });
  refreshKneelerFloorHalos();
  if (nickname && walkOut) {
    showCenterToast(`🚶 ${nickname} đã rời Nhà Thờ`);
  }
});

socket.on(
  'church:onlineStats',
  ({ players, realOnlineCount, maxRealPlayers, waitingQueueCount, totalCandlesLit } = {}) => {
    if (Array.isArray(players)) {
      onlineDirectory = players;
    }
    if (Number.isFinite(realOnlineCount)) {
      realOnlinePlayersCount = realOnlineCount;
    }
    if (Number.isFinite(maxRealPlayers) && maxRealPlayers >= 1) {
      maxRealPlayersLimit = maxRealPlayers;
    }
    if (Number.isFinite(waitingQueueCount)) {
      waitingQueueTotalCount = waitingQueueCount;
    }
    if (Number.isFinite(totalCandlesLit) && totalCandlesLit > 0) {
      totalCandlesLitCount = Math.max(totalCandlesLitCount, totalCandlesLit);
    }
    renderOnlineHeaderAndPopover();
  }
);

socket.on(
  'church:queueUpdated',
  ({ position, queueLength, realOnlineCount, maxRealPlayers } = {}) => {
    if (Number.isFinite(position) && position >= 1) {
      myQueuePosition = position;
    }
    if (Number.isFinite(queueLength)) {
      waitingQueueTotalCount = queueLength;
    }
    if (Number.isFinite(realOnlineCount)) {
      realOnlinePlayersCount = realOnlineCount;
    }
    if (Number.isFinite(maxRealPlayers) && maxRealPlayers >= 1) {
      maxRealPlayersLimit = maxRealPlayers;
    }
    renderOnlineHeaderAndPopover();
  }
);

socket.on('church:queueAdmitted', ({ player } = {}) => {
  if (!player || hasJoined) return;
  completeEnterCathedral(player, { fromQueue: true });
});

socket.on('church:chatMessage', (chatObj) => {
  if (!chatObj) return;
  appendChatMessageUI(chatObj, { playSound: true });

  const entry = playersMap.get(chatObj.playerId);
  if (entry) {
    entry.char.triggerCommentBubble(chatObj.message, 9500);
  }
});

function clearEntrySpeechBubble(entry, targetMessage = '') {
  if (!entry || !entry.char) return;
  if (targetMessage && entry.char.activeComment && entry.char.activeComment !== targetMessage) {
    return;
  }
  entry.char.activeComment = null;
  entry.char.commentExpiresAt = 0;
  entry.lastBubbleText = '';
  if (entry.bubbleEl) {
    entry.bubbleEl.textContent = '';
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
  }
}

socket.on('church:chatDeleted', ({ id, playerId, message } = {}) => {
  if (!id) return;
  const el = chatMessagesEl.querySelector(`[data-chat-id="${id}"]`);
  if (el) el.remove();
  if (playerId && playersMap.has(playerId)) {
    clearEntrySpeechBubble(playersMap.get(playerId), message || '');
  } else if (message) {
    for (const entry of playersMap.values()) {
      clearEntrySpeechBubble(entry, message);
    }
  }
});

socket.on('church:chatCleared', () => {
  chatMessagesEl.innerHTML = '';
  for (const entry of playersMap.values()) {
    clearEntrySpeechBubble(entry);
  }
});

socket.on('church:candleLit', ({ candle, playerId, nickname, totalCandlesLit, chat } = {}) => {
  if (candle && Number.isFinite(candle.index)) {
    cathedral.igniteVotiveCandle(candle.index);
  }
  if (myPlayerId && playerId === myPlayerId) {
    completeStarterQuest('light_candle');
  }
  if (Number.isFinite(totalCandlesLit)) {
    totalCandlesLitCount = Math.max(totalCandlesLitCount, totalCandlesLit);
    renderOnlineHeaderAndPopover();
  }
  if (!document.hidden) audio.playCandleChime();

  const entry = playersMap.get(playerId);
  if (entry) {
    entry.char.holdLitCandle(8.0);
    if (chat && chat.message) {
      entry.char.triggerCommentBubble(chat.message, 9000);
    }
  }
  if (chat) {
    appendChatMessageUI(chat, { playSound: false });
  }
  if (nickname) {
    showCenterToast(`🕯️ ${nickname} vừa thắp sáng một ngọn nến cầu nguyện`);
  }
});

socket.on('church:massState', (massPayload) => {
  applyMassStateUpdate(massPayload, { instant: false });
});

socket.on('church:massAnnouncement', ({ type, message, bell } = {}) => {
  if (message) showCenterToast(message);
  const isPreMassTowerBell =
    bell === 'tower_pre_mass' ||
    bell === 'tower' ||
    type === 'pre_mass_notice' ||
    type === 'pre_mass_1m' ||
    type === 'pre_mass_5m';
  if (isPreMassTowerBell) {
    playMassBellByType('tower_pre_mass');
  } else if (bell && !document.hidden) {
    playMassBellByType(bell);
  }
});

socket.on('church:confessionalState', (st = {}) => {
  publicConfessionalState = {
    busy: Boolean(st.busy),
    massActive:
      typeof st.massActive === 'boolean'
        ? st.massActive
        : Boolean(currentMassState && currentMassState.active),
    queueCount: Math.max(0, Number(st.queueCount) || 0),
    maxDurationMs: Number(st.maxDurationMs) || 300000
  };
  publicBoothDeadlinePerf =
    publicConfessionalState.busy && Number.isFinite(Number(st.activeRemainingMs))
      ? performance.now() + Math.max(0, Number(st.activeRemainingMs))
      : 0;
  sync3dConfessionalBoothState();
  updateActionBarButtons();
  updateProximityPrompt();
  updateConfessionalCountdownUi();
  if (isConfessionalModalOpen() && myConfessionalStatus === 'active' && confessOutsideWaitersEl) {
    const waitCnt = publicConfessionalState.queueCount;
    confessOutsideWaitersEl.textContent =
      waitCnt > 0 ? `⏳ Bên ngoài chờ: ${waitCnt} người` : '🟢 Bên ngoài chưa có người chờ';
  }
});

socket.on('confessional:ticket', (tk = {}) => {
  if (tk.status === 'queued') {
    myConfessionalStatus = 'queued';
    myConfessQueuePos = tk.position || 1;
    myConfessQueueTotal = tk.queueCount || 1;
    const local = getLocalEntry();
    if (local && tk.queueSpot) {
      local.char.standInConfessionalQueue(tk.queueSpot);
      emitLocalMoveImmediate();
    }
    if (isConfessionalModalOpen()) {
      renderConfessionalModalView();
    } else {
      syncConfessQueueFloatingPill();
    }
    updateActionBarButtons();
  } else if (tk.status === 'active') {
    myConfessionalStatus = 'active';
    if (tk.session) {
      setActiveConfessionSession(tk.session);
    }
    syncConfessQueueFloatingPill();
    updateActionBarButtons();
    updateProximityPrompt();
  } else if (tk.status === 'idle') {
    const local = getLocalEntry();
    if (
      myConfessionalStatus !== 'idle' ||
      (local && local.char.poseState === 'queuing_confession')
    ) {
      finalizeClientExitFromBooth(tk.exitSpot || null);
    } else {
      resetConfessionalClientState();
      updateProximityPrompt();
    }
    if (tk.reason === 'mass_started') {
      showCenterToast(tk.notice || MASS_NO_CONFESS_TOAST);
    }
  }
});

socket.on('confessional:sessionStarted', ({ fromQueue = false, session = null } = {}) => {
  if (!session) return;
  myConfessionalStatus = 'active';
  setActiveConfessionSession(session);
  audio.setInConfessionalBooth(true);

  const local = getLocalEntry();
  if (local && session.boothSpot) {
    local.char.enterConfessionalKneel(session.boothSpot);
    camYaw = -0.32;
    emitLocalMoveImmediate();
  }
  updateProximityPrompt();

  if (fromQueue) {
    audio.playAltarBell();
    showCenterToast('🕯️ Đã đến lượt con! Mời con bước vào Bục Xưng Tội (Tối đa 5 phút • 100% Ẩn danh)');
  }
  openConfessionalModalUi();
  maybeSpeakInitialPriestGreeting(session);
});

socket.on('confessional:priestReminder', ({ turn } = {}) => {
  if (!turn || !activeConfessionSession) return;
  if (!Array.isArray(activeConfessionSession.transcript)) {
    activeConfessionSession.transcript = [];
  }
  activeConfessionSession.transcript.push(turn);
  appendConfessionalTurnUI(turn);
  audio.playSoftCommentTick();
  if (!audio.isConfessSpeaking) {
    speakPrivateConfessionalTurns([turn]);
  }
});

socket.on('confessional:ended', ({ reason = 'left', absolved = false, exitSpot = null, notice = '' } = {}) => {
  finalizeClientExitFromBooth(exitSpot);

  if (absolved) {
    showCenterToast('✨ Bình an của Chúa ở cùng con! Tội con đã được tha.');
  } else if (reason === 'mass_started') {
    if (!document.hidden) audio.playAltarBell();
    showCenterToast(notice || MASS_NO_CONFESS_TOAST);
  } else if (reason === 'max_time_expired') {
    audio.playAltarBell();
    showCenterToast(
      '⏱️ Đã hết 5 phút xưng tội! Hệ thống tự động đưa bạn rời Bục Xưng Tội để nhường lượt cho người tiếp theo.'
    );
  } else if (reason === 'idle_timeout') {
    showCenterToast('🕯️ Phiên xưng tội tạm khép lại để nhường lượt cho người đang xếp hàng.');
  } else if (reason === 'admin_released') {
    showCenterToast('🕯️ Bục Xưng Tội đã được làm mới.');
  } else {
    showCenterToast('🙏 Bạn đã bước ra khỏi Bục Xưng Tội.');
  }
});

function demoteSessionToAnotherTab(noticeMsg = '') {
  if (!hasJoined && !isWaitingInQueue) return;

  const prevPid = myPlayerId;
  hasJoined = false;
  isWaitingInQueue = false;
  isEditingProfile = false;
  myQueuePosition = 0;
  myPlayerId = null;

  // Keep the character visible in the 3D Cathedral background as a remote entity (controlled by the new tab)
  if (prevPid) {
    const prevEntry = playersMap.get(prevPid);
    if (prevEntry) {
      prevEntry.char.isLocal = false;
      prevEntry.char.buildBodyMesh(prevEntry.char.seed);
      prevEntry.char.applyPoseImmediate(prevEntry.char.poseState, 0);
      prevEntry.pillEl.classList.remove('is-self');
      const genderBadge = prevEntry.char.gender === 'female' ? '👩' : '👨';
      prevEntry.pillEl.textContent = `${genderBadge} ${prevEntry.char.nickname}`;
    }
  }

  keysDown.clear();
  setJoinedHudVisible(false);
  joystickZone.classList.add('is-hidden');
  chatPanel.classList.add('is-hidden');
  if (btnChatFab) btnChatFab.classList.remove('is-active');
  if (candleModal) candleModal.classList.add('is-hidden');
  if (onlinePopover) onlinePopover.classList.add('is-hidden');
  closeDonateModal();
  closeHonorBoardModal();
  resetConfessionalClientState();
  syncHonorBoardsVisibility();
  cameraMode = 'overview';
  updateCameraModeLabel();

  myProfile = loadSavedProfile();
  openEntryModal({ editMode: false });
  showEntryError(
    noticeMsg ||
      '🔄 Phiên nhân vật đã được chuyển sang tab mới trên trình duyệt này. Bấm "Bước Vào Nhà Thờ" nếu muốn chuyển lại về tab này.',
    { isNotice: true }
  );
}

socket.on('church:sessionReplaced', ({ message } = {}) => {
  demoteSessionToAnotherTab(
    message
      ? `🔄 ${message} Bấm "Bước Vào Nhà Thờ" nếu muốn chuyển lại về tab này.`
      : ''
  );
});

if (browserSessionChannel) {
  browserSessionChannel.addEventListener('message', (ev) => {
    const data = ev && ev.data;
    if (!data || data.type !== 'SESSION_CLAIMED' || data.tabId === MY_TAB_INSTANCE_ID) return;
    demoteSessionToAnotherTab();
  });
}

window.addEventListener('storage', (ev) => {
  if (ev.key === ACTIVE_TAB_STORAGE_KEY && ev.newValue) {
    const claimedTabId = String(ev.newValue).split(':')[0];
    if (claimedTabId && claimedTabId !== MY_TAB_INSTANCE_ID) {
      demoteSessionToAnotherTab();
    }
  }
});

socket.on('church:kicked', ({ message } = {}) => {
  hasJoined = false;
  if (myPlayerId) removePlayerEntity(myPlayerId, { walkOut: false });
  myPlayerId = null;
  setJoinedHudVisible(false);
  joystickZone.classList.add('is-hidden');
  chatPanel.classList.add('is-hidden');
  if (btnChatFab) btnChatFab.classList.remove('is-active');
  if (candleModal) candleModal.classList.add('is-hidden');
  closeDonateModal();
  closeHonorBoardModal();
  resetConfessionalClientState();
  syncHonorBoardsVisibility();
  cameraMode = 'overview';
  updateCameraModeLabel();
  openEntryModal({ editMode: false });
  showEntryError(message || 'Bạn đã rời khỏi phòng Nhà Thờ.');
});

// ============================================================================
// 60 FPS MAIN LOOP: LOCAL FREE-ROAM PHYSICS, CAMERA & 3D OVERLAY PROJECTION
// ============================================================================
const clock = new THREE.Clock();
const projVec = new THREE.Vector3();

function updateLocalFreeRoam(dt) {
  const local = getLocalEntry();
  if (!local || !hasJoined) return;
  const char = local.char;

  let forward = 0;
  let right = 0;
  let turnYaw = 0;

  if (
    !isTypingInInput() &&
    entryModal.classList.contains('is-hidden') &&
    candleModal.classList.contains('is-hidden') &&
    !isDonateModalOpen() &&
    !isHonorBoardModalOpen() &&
    !isConfessionalModalOpen() &&
    !isCommunityHallModalOpen() &&
    myConfessionalStatus !== 'active'
  ) {
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) forward += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) forward -= 1;
    if (keysDown.has('KeyD')) right += 1;
    if (keysDown.has('KeyA')) right -= 1;
    if (keysDown.has('ArrowLeft')) turnYaw += 1;
    if (keysDown.has('ArrowRight')) turnYaw -= 1;
  }

  const nowMs = performance.now();

  if (turnYaw !== 0) {
    if (cameraMode !== 'follow') {
      cameraMode = 'follow';
      updateCameraModeLabel();
    }
    camYaw += turnYaw * 2.05 * dt;
    if (char.poseState === 'standing') {
      char.targetRotationY = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
      if (nowMs - lastNetMoveSentAt >= 75) {
        emitLocalMoveImmediate();
      } else {
        hasUnflushedTurnRot = true;
      }
    }
  } else if (hasUnflushedTurnRot && char.poseState === 'standing') {
    emitLocalMoveImmediate();
  }

  if (myConfessionalStatus === 'active' && !activeConfessionSession) {
    resetConfessionalClientState();
  }

  if (
    myConfessionalStatus === 'active' &&
    !isConfessionalModalOpen() &&
    Math.hypot(joyVector.x, joyVector.y) > 0.35
  ) {
    notifyLockedInsideConfessional();
  }

  if (
    myConfessionalStatus !== 'active' &&
    !isConfessionalModalOpen() &&
    !isDonateModalOpen() &&
    !isHonorBoardModalOpen() &&
    !isCommunityHallModalOpen() &&
    Math.hypot(joyVector.x, joyVector.y) > 0.12
  ) {
    right += joyVector.x;
    forward += joyVector.y;
  }

  const inputLen = Math.hypot(right, forward);

  if (inputLen > 0.05) {
    if (char.waypoints && char.waypoints.length > 0) {
      cancelLocalAutoWalk();
    }
    const normF = forward / Math.max(1, inputLen);
    const normR = right / Math.max(1, inputLen);
    const speedMag = Math.min(1, inputLen);

    // Automatically stand up if player was seated, kneeling, or praying
    if (
      char.poseState === 'seated' ||
      char.poseState === 'kneeling_altar' ||
      char.poseState === 'kneeling_vip' ||
      char.poseState === 'praying' ||
      char.poseState === 'queuing_confession'
    ) {
      char.standUpForFreeRoam();
      updateActionBarButtons();
    }

    // Camera-relative planar movement vector
    const moveDirX = -Math.sin(camYaw) * normF + Math.cos(camYaw) * normR;
    const moveDirZ = -Math.cos(camYaw) * normF - Math.sin(camYaw) * normR;

    const walkSpeed = 3.25 * speedMag;
    const curX = char.group.position.x;
    const curZ = char.group.position.z;
    const rawX = curX + moveDirX * walkSpeed * dt;
    const rawZ = curZ + moveDirZ * walkSpeed * dt;

    const resolved = cathedral.resolveFreeRoamMovement(curX, curZ, rawX, rawZ, 0.27);
    char.group.position.set(resolved.x, resolved.y, resolved.z);

    if (Math.hypot(moveDirX, moveDirZ) > 0.01) {
      char.targetRotationY = Math.atan2(moveDirX, moveDirZ);
    }
    char.poseState = 'walking';

    if (!hasMovedOnce && controlsHintEl) {
      hasMovedOnce = true;
      setTimeout(() => {
        if (controlsHintEl) controlsHintEl.classList.add('is-faded');
      }, 3500);
    }

    if (nowMs - lastNetMoveSentAt >= 62) {
      emitLocalMoveImmediate();
    }
  } else if (char.waypoints && char.waypoints.length > 0) {
    if (
      cameraMode === 'follow' &&
      nowMs - lastFreeMouseMoveAt > 750 &&
      activeCamPointerId === null
    ) {
      const desiredCamYaw = normalizeAngleRad(char.targetRotationY + Math.PI);
      const diff = normalizeAngleRad(desiredCamYaw - camYaw);
      camYaw = normalizeAngleRad(camYaw + diff * Math.min(1, dt * 3.4));
    }
    if (nowMs - lastNetMoveSentAt >= 68) {
      emitLocalMoveImmediate();
    }
  } else if (char.poseState === 'walking') {
    char.poseState = 'standing';
    emitLocalMoveImmediate();
  }

  updateProximityPrompt(false);
}

const tmpDesiredCamPos = new THREE.Vector3();
const tmpDesiredCamLook = new THREE.Vector3();

function updateCamera(elapsedSec, dt) {
  const local = getLocalEntry();

  if (!hasJoined || !local) {
    // Grand Basilica cinematic preview while Welcome Modal is open
    const swayX = Math.sin(elapsedSec * 0.16) * 2.4;
    tmpDesiredCamPos.set(swayX, 5.4, 24.8);
    tmpDesiredCamLook.set(0, 4.1, -9.5);
    smoothCamPos.lerp(tmpDesiredCamPos, Math.min(1, dt * 3.5));
    smoothCamLook.lerp(tmpDesiredCamLook, Math.min(1, dt * 3.5));
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothCamLook);
    return;
  }

  if (cameraMode === 'overview') {
    const swayX = Math.sin(elapsedSec * 0.12) * 2.4;
    if (local.char.group.position.z > 32.8) {
      // Exterior Courtyard Panoramic Overview: frames Twin Bell Towers, Rose Window, Grand Plaza & Hang Đá Bêlem
      tmpDesiredCamPos.set(swayX * 1.8, 15.5, 75.5);
      tmpDesiredCamLook.set(0, 14.0, 34.5);
    } else {
      tmpDesiredCamPos.set(swayX, 8.2, 24.8);
      tmpDesiredCamLook.set(0, 3.6, -9.2);
    }
    smoothCamPos.lerp(tmpDesiredCamPos, Math.min(1, dt * 4.5));
    smoothCamLook.lerp(tmpDesiredCamLook, Math.min(1, dt * 4.5));
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothCamLook);
    return;
  }

  // Smooth Third-Person Follow Camera around Local Player (with upward gaze into the 26.8m Basilica Dome, 40.6m Twin Bell Towers & Mouse-Wheel Panoramic Zoom!)
  const p = local.char.group.position;
  const isPanoramicZoom = camDist > 15.0;
  const panoramicLookLift = Math.max(0, (camDist - 12.0) * 0.16);
  const panoramicHeightBoost = Math.max(0, (camDist - 12.0) * 0.42);
  const upLookBoost = camPitch < 0 ? -camPitch * (p.z > 32.8 ? 4.4 : 2.6) : 0;
  const baseEyeY = p.y + (local.char.poseState === 'seated' ? 1.08 : 1.28);
  const lookY = baseEyeY + upLookBoost + panoramicLookLift;
  tmpDesiredCamLook.set(p.x, lookY, p.z);

  const horizDist = Math.cos(camPitch) * camDist;
  const vertDist = Math.sin(camPitch) * camDist;

  // Spring-arm ray clamp inside Cross-shaped Grand Basilica walls when zoomed in (< 15m);
  // when scrolling the mouse wheel out (camDist > 15m), seamlessly expands into a full 3D panoramic view!
  const sinYaw = Math.sin(camYaw);
  const cosYaw = Math.cos(camYaw);
  let maxArmDist = horizDist;

  if (!isPanoramicZoom) {
    const minCamZ = -15.5;
    const inExteriorOrPortal =
      p.z > 30.2 ||
      Math.abs(p.x) < 1.65 ||
      (Math.abs(p.x) > 4.75 && Math.abs(p.x) < 6.85);
    const maxCamZ = inExteriorOrPortal ? 105.0 : 32.15;
    if (cosYaw > 0.0001 && p.z + cosYaw * maxArmDist > maxCamZ) {
      maxArmDist = Math.min(maxArmDist, Math.max(0, (maxCamZ - p.z) / cosYaw));
    } else if (cosYaw < -0.0001 && p.z + cosYaw * maxArmDist < minCamZ) {
      maxArmDist = Math.min(maxArmDist, Math.max(0, (minCamZ - p.z) / cosYaw));
    }

    const probeZ = p.z + cosYaw * maxArmDist;
    const inTranseptBand =
      p.z >= -6.8 && p.z <= 1.3 && probeZ >= -6.8 && probeZ <= 1.3;
    const inCourtyardBand = p.z > 32.8 && probeZ > 32.8;
    const maxCamX = inCourtyardBand ? 62.0 : inTranseptBand ? 17.8 : 13.04;
    if (sinYaw > 0.0001 && p.x + sinYaw * maxArmDist > maxCamX) {
      maxArmDist = Math.min(maxArmDist, Math.max(0, (maxCamX - p.x) / sinYaw));
    } else if (sinYaw < -0.0001 && p.x + sinYaw * maxArmDist < -maxCamX) {
      maxArmDist = Math.min(maxArmDist, Math.max(0, (-maxCamX - p.x) / sinYaw));
    }
  }

  const effectiveArmDist = Math.max(0.36, maxArmDist);
  const armRatio = horizDist > 0.001 ? effectiveArmDist / horizDist : 1;

  const desiredX = p.x + sinYaw * effectiveArmDist;
  const desiredZ = p.z + cosYaw * effectiveArmDist;
  const desiredY = Math.max(
    Math.max(0.62, p.y + 0.42),
    Math.min(56.0, baseEyeY + vertDist * Math.max(0.45, armRatio) + panoramicHeightBoost)
  );

  tmpDesiredCamPos.set(desiredX, desiredY, desiredZ);
  const followLerp = Math.min(1, dt * 10.5);
  smoothCamPos.lerp(tmpDesiredCamPos, followLerp);
  smoothCamLook.lerp(tmpDesiredCamLook, followLerp);

  camera.position.copy(smoothCamPos);
  camera.lookAt(smoothCamLook);
}

const tmpProjScreen = { x: 0, y: 0 };

function projectToScreen(worldVec, viewW, viewH) {
  projVec.copy(worldVec).project(camera);
  if (projVec.z > 1 || projVec.z < -1) return null;
  const sx = (projVec.x * 0.5 + 0.5) * viewW;
  const sy = (-projVec.y * 0.5 + 0.5) * viewH;
  if (sx < -140 || sx > viewW + 140 || sy < -140 || sy > viewH + 140) return null;
  tmpProjScreen.x = sx;
  tmpProjScreen.y = sy;
  return tmpProjScreen;
}

function setOverlayVisibleAndTransform(el, holder, hiddenProp, txProp, visible, tx) {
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

const tmpWorldPos = new THREE.Vector3();

function updateProjectedOverlays(nowPerf) {
  const w = cachedViewW;
  const h = cachedViewH;
  const totalEntities = playersMap.size;
  const camX = camera.position.x;
  const camZ = camera.position.z;
  // Adaptive distance culling for 2D DOM nameplates so 100 players never cause DOM layout thrashing
  const maxNameplateDistSq =
    totalEntities > 55 ? 132 : totalEntities > 24 ? 240 : 950;

  for (const entry of playersMap.values()) {
    const char = entry.char;
    const isRemoteConfessing =
      !char.isLocal && (char.poseState === 'confessing' || char.netPose === 'confessing');
    const isRemoteQueuingConfession =
      !char.isLocal &&
      (char.poseState === 'queuing_confession' || char.netPose === 'queuing_confession');

    // 100% ANONYMOUS IN 3D:
    // - Anyone inside the Confessional Booth is completely hidden behind the closed velvet curtain!
    // - Anyone waiting in the Confessional Queue has their real nickname masked to "🔒 Xếp hàng xưng tội (Ẩn danh)"!
    if (isRemoteConfessing) {
      char.group.visible = false;
      setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
      setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
      continue;
    }

    char.group.visible = true;
    const dxCam = char.group.position.x - camX;
    const dzCam = char.group.position.z - camZ;
    const camDistSq = dxCam * dxCam + dzCam * dzCam;
    const hasActiveBubble =
      !isRemoteQueuingConfession && Boolean(char.activeComment && nowPerf < char.commentExpiresAt);

    if (!char.isLocal && !hasActiveBubble && camDistSq > maxNameplateDistSq) {
      setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
      setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
      continue;
    }

    if (isRemoteQueuingConfession) {
      const anonLabel = '🔒 Xếp hàng xưng tội (Ẩn danh)';
      if (entry.pillEl.textContent !== anonLabel) {
        entry.pillEl.textContent = anonLabel;
        entry.pillEl.classList.add('is-anon-queue');
      }
    } else if (!char.isLocal && entry.pillEl.classList.contains('is-anon-queue')) {
      entry.pillEl.classList.remove('is-anon-queue');
      const genderBadge = char.gender === 'female' ? '👩' : '👨';
      entry.pillEl.textContent = `${genderBadge} ${char.nickname}`;
    }

    // 1. Nameplate below feet / seat
    char.getNameplateWorldPosition(tmpWorldPos);
    const npScreen = projectToScreen(tmpWorldPos, w, h);
    if (npScreen) {
      const qx =
        camDistSq > 64
          ? String(Math.round(npScreen.x))
          : (Math.round(npScreen.x * 2) * 0.5).toFixed(1);
      const qy =
        camDistSq > 64
          ? String(Math.round(npScreen.y + 4))
          : (Math.round((npScreen.y + 4) * 2) * 0.5).toFixed(1);
      const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, 0)`;
      setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', true, tx);
    } else {
      setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
    }

    // 2. Overhead 3D Chat Speech Bubble (suppressed while queuing for confession for privacy)
    if (hasActiveBubble) {
      char.getHeadWorldPosition(tmpWorldPos);
      const bScreen = projectToScreen(tmpWorldPos, w, h);
      if (bScreen) {
        if (entry.lastBubbleText !== char.activeComment) {
          entry.lastBubbleText = char.activeComment;
          entry.bubbleEl.textContent = char.activeComment;
        }
        const qx = (Math.round(bScreen.x * 2) * 0.5).toFixed(1);
        const qy = (Math.round((bScreen.y - 8) * 2) * 0.5).toFixed(1);
        const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, -100%)`;
        setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', true, tx);
      } else {
        setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
      }
    } else {
      if (char.activeComment) char.activeComment = null;
      setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
    }
  }

  // 3. Celebrant Priest & Lector Nameplates during active Holy Mass
  if (priest.group.visible) {
    priest.getNameplateWorldPosition(tmpWorldPos);
    const pScreen = projectToScreen(tmpWorldPos, w, h);
    if (pScreen) {
      const qx = (Math.round(pScreen.x * 2) * 0.5).toFixed(1);
      const qy = (Math.round((pScreen.y + 4) * 2) * 0.5).toFixed(1);
      const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, 0)`;
      setOverlayVisibleAndTransform(priestNameplate.root, priestNameplate, '_npHidden', '_npTx', true, tx);
    } else {
      setOverlayVisibleAndTransform(priestNameplate.root, priestNameplate, '_npHidden', '_npTx', false, '');
    }
  } else {
    setOverlayVisibleAndTransform(priestNameplate.root, priestNameplate, '_npHidden', '_npTx', false, '');
  }

  if (lector.group.visible) {
    lector.getNameplateWorldPosition(tmpWorldPos);
    const lScreen = projectToScreen(tmpWorldPos, w, h);
    if (lScreen) {
      const qx = (Math.round(lScreen.x * 2) * 0.5).toFixed(1);
      const qy = (Math.round((lScreen.y + 4) * 2) * 0.5).toFixed(1);
      const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, 0)`;
      setOverlayVisibleAndTransform(lectorNameplate.root, lectorNameplate, '_npHidden', '_npTx', true, tx);
    } else {
      setOverlayVisibleAndTransform(lectorNameplate.root, lectorNameplate, '_npHidden', '_npTx', false, '');
    }
  } else {
    setOverlayVisibleAndTransform(lectorNameplate.root, lectorNameplate, '_npHidden', '_npTx', false, '');
  }
}

// ============================================================================
// BACKGROUND-TAB ANTI-STUTTER LOADING CURTAIN & IDLE TAB AUTO-LEAVE
//   • Tab hidden >= 3s (< 5m): Pre-arms dark smoked-glass "Đang đồng bộ..."
//     curtain so frame 0 on return has zero UI jerk, fetches fresh server
//     snapshot (`church:requestSync`), snaps 3D models/camera/nameplates,
//     renders 1 clean frame behind the curtain, then fades out smoothly.
//   • Tab hidden >= 5m while joined/queued: Automatically leaves room
//     (`player:leave`) to prevent sync/audio drift & free capacity/seats,
//     returning cleanly to the Welcome Modal with a 1-click re-entry notice.
// ============================================================================
const TAB_SYNC_OVERLAY_THRESHOLD_MS = 3000;
const TAB_AUTO_LEAVE_MS = 5 * 60 * 1000;
const TAB_AUTO_LEAVE_NOTICE =
  '💤 Bạn đã chuyển sang tab khác quá 5 phút nên hệ thống tự động tạm rời phòng để tránh lỗi đồng bộ. Bấm "Bước Vào Nhà Thờ" để vào lại ngay nhé!';

let tabHiddenSinceMs = document.hidden ? Date.now() : 0;
let tabPreArmOverlayTimer = null;
let tabAutoLeaveTimer = null;
let tabOverlayFadeTimer = null;
let tabAutoLeftWhileHidden = false;
let tabWakeSyncSeq = 0;

function clearTabBackgroundTimers() {
  if (tabPreArmOverlayTimer) {
    clearTimeout(tabPreArmOverlayTimer);
    tabPreArmOverlayTimer = null;
  }
  if (tabAutoLeaveTimer) {
    clearTimeout(tabAutoLeaveTimer);
    tabAutoLeaveTimer = null;
  }
}

function setTabSyncProgress(progressPct = null) {
  if (!tabSyncProgressWrapEl || !tabSyncProgressFillEl) return;
  if (typeof progressPct === 'number' && Number.isFinite(progressPct)) {
    const pct = Math.max(5, Math.min(100, Math.round(progressPct)));
    tabSyncProgressWrapEl.classList.remove('is-hidden');
    tabSyncProgressFillEl.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
    if (tabSyncPctEl) tabSyncPctEl.textContent = `${pct}%`;
  } else {
    tabSyncProgressWrapEl.classList.add('is-hidden');
  }
}

function showTabSyncOverlay(
  title = 'Đang đồng bộ Thánh Đường...',
  subtext = 'Đang cập nhật vị trí và trạng thái trực tuyến',
  { progressPct = null } = {}
) {
  if (!tabSyncOverlay) return;
  if (tabOverlayFadeTimer) {
    clearTimeout(tabOverlayFadeTimer);
    tabOverlayFadeTimer = null;
  }
  if (tabSyncTitleEl) tabSyncTitleEl.textContent = title;
  if (tabSyncSubtextEl) tabSyncSubtextEl.textContent = subtext;
  setTabSyncProgress(progressPct);
  tabSyncOverlay.classList.remove('is-fading-out', 'is-hidden');
}

function hideTabSyncOverlayImmediate() {
  if (!tabSyncOverlay) return;
  if (tabOverlayFadeTimer) {
    clearTimeout(tabOverlayFadeTimer);
    tabOverlayFadeTimer = null;
  }
  tabSyncOverlay.classList.remove('is-fading-out');
  tabSyncOverlay.classList.add('is-hidden');
}

function hideTabSyncOverlaySmooth() {
  if (!tabSyncOverlay || tabSyncOverlay.classList.contains('is-hidden')) return;
  if (tabOverlayFadeTimer) {
    clearTimeout(tabOverlayFadeTimer);
  }
  tabSyncOverlay.classList.add('is-fading-out');
  tabOverlayFadeTimer = setTimeout(() => {
    tabOverlayFadeTimer = null;
    if (tabSyncOverlay) {
      tabSyncOverlay.classList.add('is-hidden');
      tabSyncOverlay.classList.remove('is-fading-out');
    }
  }, 480);
}

function clearTransientInputsOnBlur() {
  keysDown.clear();
  resetJoystick();
  canvasPointers.clear();
  activeCamPointerId = null;
  lastPinchDist = 0;

  const local = getLocalEntry();
  if (hasJoined && local && (local.char.poseState === 'walking' || hasUnflushedTurnRot)) {
    if (local.char.poseState === 'walking') {
      local.char.poseState = 'standing';
    }
    emitLocalMoveImmediate();
  }
}

function performAutoLeaveDueToLongBackgroundTab() {
  if (hasJoined || isWaitingInQueue) {
    if (socket && socket.connected) {
      socket.emit('player:leave', () => {});
    }
  }
  if (myPlayerId) {
    removePlayerEntity(myPlayerId, { walkOut: false });
  }
  hasJoined = false;
  isWaitingInQueue = false;
  isEditingProfile = false;
  myQueuePosition = 0;
  myPlayerId = null;

  keysDown.clear();
  setJoinedHudVisible(false);
  joystickZone.classList.add('is-hidden');
  chatPanel.classList.add('is-hidden');
  if (btnChatFab) btnChatFab.classList.remove('is-active');
  if (candleModal) candleModal.classList.add('is-hidden');
  if (onlinePopover) onlinePopover.classList.add('is-hidden');
  closeDonateModal();
  closeHonorBoardModal();
  resetConfessionalClientState();
  syncHonorBoardsVisibility();
  audio.clearLiturgicalSpeech();
  cameraMode = 'overview';
  updateCameraModeLabel();

  openEntryModal({ editMode: false });
  showEntryError(TAB_AUTO_LEAVE_NOTICE, { isNotice: true });
}

function snapSceneAndRenderCleanFrame() {
  clock.getDelta();
  const elapsed = clock.elapsedTime;

  for (const [pid, entry] of Array.from(playersMap.entries())) {
    if (entry.char.isExiting) {
      removePlayerEntity(pid, { walkOut: false });
    } else {
      entry.char.snapToTargetImmediate();
      entry.char.update(elapsed, 0.016);
    }
  }

  priest.syncMassState(currentMassState, { instant: true });
  lector.syncMassState(currentMassState, { instant: true });
  priest.update(elapsed, 0.016);
  lector.update(elapsed, 0.016);
  cathedral.update(elapsed, 0.016);

  // dt = 1.0 forces followLerp = 1.0 so camera snaps to target without swooping
  updateCamera(elapsed, 1.0);
  composer.render();
  updateProjectedOverlays(performance.now());
}

function requestAuthoritativeTabSync({ verifySession = false } = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const fallbackTimer = setTimeout(() => finish(null), 1350);

    if (!socket) {
      clearTimeout(fallbackTimer);
      finish(null);
      return;
    }

    if (!socket.connected) {
      try {
        socket.connect();
      } catch (_e) {}
    }

    const savedLocal = getLocalEntry();
    const savedPos =
      verifySession && hasJoined && savedLocal
        ? {
            x: savedLocal.char.group.position.x,
            y: savedLocal.char.group.position.y,
            z: savedLocal.char.group.position.z,
            rotY: savedLocal.char.targetRotationY,
            pose: savedLocal.char.poseState,
            pewSeat: savedLocal.char.pewSeat,
            kneelSlot: savedLocal.char.kneelSlot
          }
        : null;

    socket.emit('church:requestSync', (res) => {
      if (res && res.ok && res.snapshot) {
        applyRoomSnapshot(res.snapshot, { isTabResync: true });

        if (verifySession && isWaitingInQueue && res.queueInfo) {
          myQueuePosition = res.queueInfo.position || myQueuePosition || 1;
          waitingQueueTotalCount = res.queueInfo.queueLength || waitingQueueTotalCount;
          renderCapacityAndQueueUi();
        }

        // If mobile/OS suspended socket while hidden < 5m, seamlessly re-bind player before lifting curtain
        if (verifySession && hasJoined && !res.boundPlayer && myProfile.nickname) {
          socket.emit(
            'player:join',
            {
              token: clientToken,
              nickname: myProfile.nickname,
              gender: myProfile.gender,
              outfitId: myProfile.outfitId,
              bodyType: myProfile.bodyType,
              hairId: myProfile.hairId,
              accessoryId: myProfile.accessoryId
            },
            (joinRes) => {
              clearTimeout(fallbackTimer);
              if (joinRes && joinRes.ok) {
                if (joinRes.queued) {
                  if (myPlayerId) removePlayerEntity(myPlayerId, { walkOut: false });
                  hasJoined = false;
                  myPlayerId = null;
                  setJoinedHudVisible(false);
                  joystickZone.classList.add('is-hidden');
                  chatPanel.classList.add('is-hidden');
                  if (btnChatFab) btnChatFab.classList.remove('is-active');
                  closeDonateModal();
                  closeHonorBoardModal();
                  resetConfessionalClientState();
                  syncHonorBoardsVisibility();
                  myQueuePosition = joinRes.position || 1;
                  waitingQueueTotalCount = joinRes.queueLength || 1;
                  entryModal.classList.remove('is-hidden');
                  setQueueViewActive(true);
                } else if (joinRes.player) {
                  myPlayerId = joinRes.player.playerId;
                  const ent = createOrUpdatePlayerEntity(joinRes.player);
                  if (savedPos && ent) {
                    ent.char.group.position.set(savedPos.x, savedPos.y, savedPos.z);
                    ent.char.targetRotationY = savedPos.rotY;
                    ent.char.group.rotation.y = savedPos.rotY;
                    ent.char.poseState = savedPos.pose;
                    ent.char.pewSeat = savedPos.pewSeat;
                    ent.char.kneelSlot = savedPos.kneelSlot;
                    ent.char.applyPoseImmediate(savedPos.pose, 0);
                    socket.emit('player:move', savedPos);
                  }
                }
              }
              finish(res);
            }
          );
          return;
        }
      }
      clearTimeout(fallbackTimer);
      finish(res || null);
    });
  });
}

function handleTabHidden() {
  clearTransientInputsOnBlur();
  if (toastLayer) toastLayer.innerHTML = '';

  if (tabHiddenSinceMs <= 0) {
    tabHiddenSinceMs = Date.now();
    tabAutoLeftWhileHidden = false;
  }

  clearTabBackgroundTimers();

  if (hasJoined || isWaitingInQueue) {
    // Pre-arm loading curtain after 3s hidden so frame 0 upon returning has zero UI stutter
    tabPreArmOverlayTimer = setTimeout(() => {
      tabPreArmOverlayTimer = null;
      if (document.hidden && (hasJoined || isWaitingInQueue)) {
        showTabSyncOverlay(
          'Đang đồng bộ Thánh Đường...',
          'Đang cập nhật vị trí và trạng thái trực tuyến'
        );
      }
    }, TAB_SYNC_OVERLAY_THRESHOLD_MS);

    // Auto-leave after 5 minutes in another tab to prevent sync drift & free seats/booth/capacity
    tabAutoLeaveTimer = setTimeout(() => {
      tabAutoLeaveTimer = null;
      if (document.hidden && (hasJoined || isWaitingInQueue)) {
        tabAutoLeftWhileHidden = true;
        showTabSyncOverlay(
          'Đang làm mới Thánh Đường...',
          'Tự động tạm rời phòng do chuyển tab quá 5 phút'
        );
        performAutoLeaveDueToLongBackgroundTab();
      }
    }, TAB_AUTO_LEAVE_MS);
  }
}

let isInitialBooting = true;

async function handleTabVisible() {
  if (isInitialBooting) return;
  clearTabBackgroundTimers();
  const now = Date.now();
  const hiddenDurationMs = tabHiddenSinceMs > 0 ? Math.max(0, now - tabHiddenSinceMs) : 0;
  tabHiddenSinceMs = 0;
  clock.getDelta();

  const exceededAutoLeave =
    tabAutoLeftWhileHidden ||
    ((hasJoined || isWaitingInQueue) && hiddenDurationMs >= TAB_AUTO_LEAVE_MS);

  // Case 1: Tabbed away >= 5 minutes while joined/queued -> Auto-leave + smooth background refresh
  if (exceededAutoLeave) {
    const seq = ++tabWakeSyncSeq;
    const wakeStartedAt = performance.now();
    showTabSyncOverlay(
      'Đang làm mới Thánh Đường...',
      'Tự động tạm rời phòng do chuyển tab quá 5 phút'
    );
    if (!tabAutoLeftWhileHidden && (hasJoined || isWaitingInQueue)) {
      performAutoLeaveDueToLongBackgroundTab();
    }
    tabAutoLeftWhileHidden = false;

    await requestAuthoritativeTabSync({ verifySession: false });
    if (seq !== tabWakeSyncSeq) return;

    snapSceneAndRenderCleanFrame();
    const waitMore = Math.max(0, 300 - (performance.now() - wakeStartedAt));
    if (waitMore > 0) {
      await new Promise((r) => setTimeout(r, waitMore));
    }
    if (seq !== tabWakeSyncSeq) return;
    requestAnimationFrame(() => hideTabSyncOverlaySmooth());
    return;
  }

  // Case 2: Tabbed away 3s..5m while joined/queued -> Smooth "Đang đồng bộ..." loading curtain + full resync
  const overlayAlreadyShowing =
    tabSyncOverlay && !tabSyncOverlay.classList.contains('is-hidden');
  if (
    (hasJoined || isWaitingInQueue) &&
    (hiddenDurationMs >= TAB_SYNC_OVERLAY_THRESHOLD_MS || overlayAlreadyShowing)
  ) {
    const seq = ++tabWakeSyncSeq;
    const wakeStartedAt = performance.now();
    showTabSyncOverlay(
      'Đang đồng bộ Thánh Đường...',
      'Đang cập nhật vị trí và trạng thái trực tuyến'
    );

    await requestAuthoritativeTabSync({ verifySession: true });
    if (seq !== tabWakeSyncSeq) return;

    snapSceneAndRenderCleanFrame();
    const waitMore = Math.max(0, 300 - (performance.now() - wakeStartedAt));
    if (waitMore > 0) {
      await new Promise((r) => setTimeout(r, waitMore));
    }
    if (seq !== tabWakeSyncSeq) return;
    requestAnimationFrame(() => hideTabSyncOverlaySmooth());
    return;
  }

  // Case 3: Quick tab switch (< 3s) or idle on Welcome Screen -> Instant snap, no intrusive popup
  hideTabSyncOverlayImmediate();
  if (hiddenDurationMs >= TAB_SYNC_OVERLAY_THRESHOLD_MS) {
    requestAuthoritativeTabSync({ verifySession: false }).then(() => {
      if (!document.hidden) snapSceneAndRenderCleanFrame();
    });
  } else {
    snapSceneAndRenderCleanFrame();
  }
}

window.addEventListener('blur', clearTransientInputsOnBlur);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    handleTabHidden();
  } else {
    handleTabVisible();
  }
});

window.addEventListener('pageshow', (e) => {
  if (e.persisted && !document.hidden) {
    handleTabVisible();
  }
});

let frameTickCounter = 0;

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;
  frameTickCounter = (frameTickCounter + 1) % 60000;

  updateLocalFreeRoam(dt);
  cathedral.clockSkewMs = serverClockSkewMs;
  cathedral.update(elapsed, dt);
  if (frameTickCounter % 15 === 0) {
    syncDayNightHudBadge(false);
    const local = getLocalEntry();
    if (local) {
      const inCourtyardNow = local.char.group.position.z > 31.8;
      if (scene.fog) {
        scene.fog.density = inCourtyardNow || camDist > 15.0 ? 0.0018 : 0.0068;
      }
      if (local._wasInCourtyard !== inCourtyardNow) {
        const hadPrev = local._wasInCourtyard !== undefined;
        local._wasInCourtyard = inCourtyardNow;
        audio.setInCourtyard(inCourtyardNow);
        updateActionBarButtons();
        if (hadPrev && hasJoined) {
          if (inCourtyardNow) {
            const noelTrack = audio.getCurrentNoelTrack();
            showCenterToast(
              `🎄 Bạn đã ra khuôn viên sân Nhà Thờ — Đang phát: ${noelTrack ? noelTrack.title : 'Danh sách Nhạc Noel Giáng Sinh'}`
            );
          } else {
            showCenterToast('⛪ Bạn đã bước vào trong Đại Thánh Đường');
          }
        }
      }
    }
  }
  priest.update(elapsed, dt);
  lector.update(elapsed, dt);

  const totalEntities = playersMap.size;
  const camX = camera.position.x;
  const camZ = camera.position.z;
  const limitShadows = totalEntities > 20;
  let activeShadowCasters = 0;
  let idx = 0;

  // Automatically disable expensive Bloom post-processing on mobile or very large crowds (>= 60 players)
  const wantBloom = !(totalEntities >= 60 || (totalEntities >= 32 && isMobileLayout()));
  if (bloomPass.enabled !== wantBloom) {
    bloomPass.enabled = wantBloom;
  }

  for (const entry of playersMap.values()) {
    const char = entry.char;
    const dx = char.group.position.x - camX;
    const dz = char.group.position.z - camZ;
    const distSq = dx * dx + dz * dz;
    const isDistant = !char.isLocal && distSq > 169; // > 13m from camera

    if (limitShadows) {
      const canCast =
        char.isLocal || (distSq <= 156 && activeShadowCasters < 18);
      char.setShadowsEnabled(canCast);
      if (canCast) activeShadowCasters++;
    } else if (!char.shadowsEnabled) {
      char.setShadowsEnabled(true);
    }

    const skipPoseTick = isDistant && (frameTickCounter + idx) % 3 !== 0;
    char.update(elapsed, dt, { isDistant, skipPoseTick });
    idx++;
  }

  updateCamera(elapsed, dt);
  composer.render();
  updateProjectedOverlays(performance.now());
}

function collectAllSceneTextures() {
  const uniqueTextures = new Set();
  if (cathedral && cathedral.textures) {
    for (const tex of Object.values(cathedral.textures)) {
      if (tex && tex.isTexture) uniqueTextures.add(tex);
    }
  }
  if (cathedral && cathedral.donationBoards) {
    for (const board of Object.values(cathedral.donationBoards)) {
      if (board && board.texture && board.texture.isTexture) uniqueTextures.add(board.texture);
    }
  }
  if (cathedral && Array.isArray(cathedral.communityHallFrames)) {
    for (const frame of cathedral.communityHallFrames) {
      if (frame && frame.texture && frame.texture.isTexture) uniqueTextures.add(frame.texture);
    }
  }
  if (cathedral && cathedral.confessionalBooth && cathedral.confessionalBooth.signTexture) {
    uniqueTextures.add(cathedral.confessionalBooth.signTexture);
  }
  scene.traverse((obj) => {
    if (!obj || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      if (m.map && m.map.isTexture) uniqueTextures.add(m.map);
      if (m.emissiveMap && m.emissiveMap.isTexture) uniqueTextures.add(m.emissiveMap);
      if (m.alphaMap && m.alphaMap.isTexture) uniqueTextures.add(m.alphaMap);
    }
  });
  return Array.from(uniqueTextures);
}

async function prewarmGpuSceneAndTexturesAsync() {
  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
  try {
    // 1. Pre-upload textures in small batches of 5 per frame so WebGL texImage2D never stalls a frame
    if (typeof renderer.initTexture === 'function') {
      const allTextures = collectAllSceneTextures();
      const batchSize = 5;
      for (let i = 0; i < allTextures.length; i += batchSize) {
        const end = Math.min(allTextures.length, i + batchSize);
        for (let j = i; j < end; j++) {
          renderer.initTexture(allTextures[j]);
        }
        const pct = 84 + Math.round((end / Math.max(1, allTextures.length)) * 8);
        setTabSyncProgress(pct);
        await nextFrame();
      }
    }

    // 2. Compile all scene materials & shaders in an isolated frame (prefer compileAsync if available)
    setTabSyncProgress(94);
    await nextFrame();
    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(scene, camera);
    } else if (typeof renderer.compile === 'function') {
      renderer.compile(scene, camera);
    }
    await nextFrame();

    // 3. Render 1 warm-up frame looking across the Exterior Courtyard, Hang Đá Bêlem & Nhà Sinh Hoạt Giáo Xứ
    setTabSyncProgress(97);
    const savedPos = camera.position.clone();
    const savedQuat = camera.quaternion.clone();
    camera.position.set(0, 6.2, 62);
    camera.lookAt(-6, 3.4, 42);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    await nextFrame();

    // 4. Restore and render clean Interior Sanctuary overview frame
    camera.position.copy(savedPos);
    camera.quaternion.copy(savedQuat);
    camera.updateMatrixWorld();
    snapSceneAndRenderCleanFrame();
    setTabSyncProgress(100);
  } catch (_err) {
    snapSceneAndRenderCleanFrame();
    setTabSyncProgress(100);
  }
}

async function runSmoothInitialBoot() {
  const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

  showTabSyncOverlay(
    'Đang mở cửa Đại Thánh Đường...',
    'Đang thắp nến bàn thờ, nạp kính màu & khuôn viên Giáo Xứ...',
    { progressPct: 8 }
  );

  // Let the browser paint Frame 0 of the Sacred Cathedral Loading Curtain before building 3D geometry
  await nextFrame();
  await nextFrame();

  // Build 26 procedural textures + 20 3D cathedral architectural sections across 60fps time-sliced frames
  await cathedral.buildAsync((pct, subLabel) => {
    if (tabSyncSubtextEl && subLabel) tabSyncSubtextEl.textContent = subLabel;
    setTabSyncProgress(pct);
  });

  handleResize();
  await nextFrame();

  // Wait briefly (up to 350ms) if the initial `church:init` socket snapshot hasn't arrived yet
  if (!initialInitReceived) {
    await Promise.race([
      initialInitPromise,
      new Promise((r) => setTimeout(r, 350))
    ]);
  }

  if (pendingInitialSnapshot) {
    const snap = pendingInitialSnapshot;
    pendingInitialSnapshot = null;
    applyRoomSnapshot(snap, { isTabResync: false });
    await nextFrame();
  }

  showTabSyncOverlay(
    'Đang ngân chuông & chuẩn bị Cung Thánh...',
    'Đang đồng bộ giáo dân, Bảng Công Đức & Nhà Sinh Hoạt Giáo Xứ...',
    { progressPct: 84 }
  );
  await nextFrame();

  await prewarmGpuSceneAndTexturesAsync();

  // Wait 2 clean animation frames so the GPU command buffer is 100% idle before starting the fade-out
  await nextFrame();
  await nextFrame();

  isInitialBooting = false;
  clock.getDelta();
  animate();
  hideTabSyncOverlaySmooth();
}

runSmoothInitialBoot();
