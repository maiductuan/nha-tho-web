/**
 * Central mutable application state and cross-module action registry for the
 * 3D Cathedral Multiplayer Web Client.
 *
 * Eliminates giant single-file closures by exposing a shared `state` singleton
 * and an `actions` dispatch table that core and UI modules read and update.
 *
 * @module public/js/core/app-state
 */

import * as THREE from 'three';
import { CAMERA_CONFIG, UI_CONFIG } from '../config/web-config.js';

const initialViewW = Math.max(1, typeof window !== 'undefined' ? window.innerWidth : 1280);
const initialViewH = Math.max(1, typeof window !== 'undefined' ? window.innerHeight : 720);

/**
 * Shared mutable state singleton across all core and UI modules.
 */
export const state = {
  // Multi-tab & browser session identity
  myTabInstanceId: '',
  browserSessionChannel: null,
  clientToken: '',

  // Local parishioner profile & appearance editor state
  myProfile: {
    nickname: '',
    gender: 'male',
    outfitId: 0,
    bodyType: 'balanced',
    hairId: 0,
    accessoryId: 0
  },
  formGender: 'male',
  formOutfitId: 0,
  formBodyType: 'balanced',
  formHairId: 0,
  formAccessoryId: 0,

  // Local player session flags
  myPlayerId: null,
  currentUser: null,
  hasShownAccountPrompt: false,
  accountPromptMode: 'register',
  accountRosaryStats: {},
  hasJoined: false,
  isEditingProfile: false,
  isCleanHudHidden: false,
  localMuted: false,
  localVolPct: UI_CONFIG.DEFAULT_VOL_PCT,
  massCardCollapsed: false,

  // Multiplayer entity map and room capacity counters
  playersMap: new Map(),
  onlineDirectory: [],
  totalCandlesLitCount: UI_CONFIG.DEFAULT_CANDLES_LIT,
  realOnlinePlayersCount: 0,
  maxRealPlayersLimit: UI_CONFIG.DEFAULT_MAX_PLAYERS,
  waitingQueueTotalCount: 0,
  isWaitingInQueue: false,
  myQueuePosition: 0,

  // Server settings & Holy Mass liturgical state
  lastServerSettings: {},
  currentMassState: { active: false },
  serverClockSkewMs: 0,
  liveDialogueSubtitle: '',
  liveDialogueFooter: '',
  localStepSpeechDoneAt: 0,

  // Camera orbit & interpolation state
  cameraMode: 'follow',
  camYaw: CAMERA_CONFIG.DEFAULT_YAW,
  camPitch: CAMERA_CONFIG.DEFAULT_PITCH,
  camDist: CAMERA_CONFIG.DEFAULT_DIST,
  smoothCamPos: new THREE.Vector3(
    CAMERA_CONFIG.INIT_POS_X,
    CAMERA_CONFIG.INIT_POS_Y,
    CAMERA_CONFIG.INIT_POS_Z
  ),
  smoothCamLook: new THREE.Vector3(
    CAMERA_CONFIG.INIT_LOOK_X,
    CAMERA_CONFIG.INIT_LOOK_Y,
    CAMERA_CONFIG.INIT_LOOK_Z
  ),

  // Free-roam movement & touch virtual joystick state
  keysDown: new Set(),
  joyVector: { x: 0, y: 0 },
  activeJoyPointerId: null,
  hasMovedOnce: false,
  controlsHintTimer: null,
  lastNetMoveSentAt: 0,
  hasUnflushedTurnRot: false,
  currentProximityAction: null,

  // 3D canvas pointer, drag, pinch, and hover raycast state
  activeCamPointerId: null,
  lastCamDragX: 0,
  lastCamDragY: 0,
  camPointerMovedDist: 0,
  canvasPointers: new Map(),
  lastPinchDist: 0,
  lastFreeMouseX: null,
  lastFreeMouseY: null,
  lastFreeMouseMoveAt: 0,
  isMouseOverCanvas: false,
  lastHoverRaycastAt: 0,

  // Cached viewport dimensions & layout flags
  wasMobileUiViewport: false,
  cachedViewW: initialViewW,
  cachedViewH: initialViewH,
  cachedCanvasRect: null,

  // Community chat drawer state
  isChatMinimized: true,
  unreadChatCount: 0,

  // Two-sided Honor / Charity Boards & VietQR Donation modal state
  sideBoardsPinned: false,
  honorLeftCollapsed: true,
  honorRightCollapsed: true,
  currentDonations: {
    topDonations: [],
    recentDonations: [],
    totalApprovedCount: 0,
    totalApprovedAmount: 0
  },
  qrDebounceTimer: null,
  honorTopOffset2d: 0,
  honorRecentOffset2d: 0,
  honorModalTab: 'recent',
  honorModalTopOffset: 0,
  honorModalRecentOffset: 0,
  lastModalWheelAt: 0,

  // 100% Anonymous Confessional Booth & 1-by-1 Queue state
  publicConfessionalState: {
    busy: false,
    massActive: false,
    queueCount: 0,
    maxDurationMs: UI_CONFIG.CONFESS_MAX_DURATION_MS
  },
  publicBoothDeadlinePerf: 0,
  myConfessionalStatus: 'idle',
  myConfessQueuePos: 0,
  myConfessQueueTotal: 0,
  activeConfessionSession: null,
  confessionLocalDeadlinePerf: 0,
  lastConfessionalLockToastAt: 0,
  confessPrivateVoiceOn: true,
  lastSpokenGreetingSessionKey: '',
  lastSpokenConfessTurnId: '',

  // Starter pilgrimage quests state
  completedQuestsSet: new Set(),
  questCardCollapsed: false,

  // Gunny-style Level & Experience (EXP) progression state
  myLevel: 1,
  myTotalExp: 0,

  // Rosary ("Lần Hạt Mân Côi") & Catholic Prayer Book ("Đọc Kinh") state
  rosaryModalTab: 'rosary',
  rosaryGroupKey: '',
  rosaryDecadeIdx: 0,
  rosaryStepIdx: 0,
  rosaryAutoPlaying: false,
  rosarySpeaking: false,
  rosarySpeechToken: 0,
  rosaryActive: false,
  rosaryBeadLocked: false,
  rosaryLeaderboard: [],
  prayerCategory: 'all',
  selectedPrayerId: 'kinh_thanh_than',
  prayerFontScale: 1.0,
  prayerSpeakingId: '',

  // Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt") state
  currentGoodDeeds: {
    items: [],
    totalApprovedCount: 0,
    maxStoryLength: UI_CONFIG.GOOD_DEED_MAX_STORY_LEN
  },
  myGoodDeedIpState: {
    canUpload: true,
    mySubmission: null,
    loaded: false
  },
  selectedGoodDeedDataUrl: '',
  isUploadingGoodDeed: false,

  // Sacred Word Draw ("Hái Lộc Lời Chúa"), Grotto Wish Tree ("Nguyện Ước") & Baptistery state
  wordWishModalTab: 'word',
  selectedWordTheme: 'all',
  currentDrawnWordCard: null,
  hasPluckedSacredWord: false,
  pluckedSacredWordCardId: '',
  selectedWishOrnament: 'star_gold',
  wishStars: [],
  wordDrawsCount: 38,
  amenedWishIds: new Set(),
  baptismStepIdx: 0,

  // Day/Night & Santa sky event state
  lastDayNightHudKey: '',
  lastSantaAnnouncedAt: 0,

  // Proximity prompt memoization state
  lastProxCheckAt: 0,
  lastProxX: Number.NaN,
  lastProxZ: Number.NaN,
  lastProxStateKey: '',
  lastPromptHidden: true,
  lastPromptText: '',

  // Toast deduplication & player join cooldowns
  lastCenterToastText: '',
  lastCenterToastAt: 0,
  recentJoinToastByPlayer: new Map(),

  // Background tab lifecycle & GPU boot state
  tabHiddenSinceMs: typeof document !== 'undefined' && document.hidden ? Date.now() : 0,
  tabPreArmOverlayTimer: null,
  tabAutoLeaveTimer: null,
  tabOverlayFadeTimer: null,
  tabAutoLeftWhileHidden: false,
  tabWakeSyncSeq: 0,
  isInitialBooting: true,
  frameTickCounter: 0,

  // Initial room snapshot synchronization promise state
  initialInitResolver: null,
  initialInitReceived: false,
  pendingInitialSnapshot: null,
  initialInitPromise: null,

  // Core Three.js, Audio, Cathedral, Clergy, and Socket.IO singletons
  renderer: null,
  scene: null,
  camera: null,
  composerTarget: null,
  composer: null,
  renderPass: null,
  bloomPass: null,
  cathedral: null,
  audio: null,
  priest: null,
  lector: null,
  priestNameplate: null,
  lectorNameplate: null,
  clock: null,
  socket: null
};

state.initialInitPromise = new Promise((resolve) => {
  state.initialInitResolver = resolve;
});

/**
 * Cross-module action registry populated during module initialization.
 * Allows core and UI modules to invoke each other without circular imports.
 */
export const actions = {};

/**
 * Returns the local player's entity entry from `state.playersMap`, or null.
 *
 * @returns {{ char: any, nameplateEl: HTMLElement, pillEl: HTMLElement, bubbleEl: HTMLElement }|null}
 */
export function getLocalEntry() {
  return state.myPlayerId ? state.playersMap.get(state.myPlayerId) || null : null;
}

/**
 * Checks whether Holy Mass is currently active in the Cathedral.
 *
 * @returns {boolean} True when Mass is being celebrated
 */
export function isMassCurrentlyActive() {
  const massActive = Boolean(state.currentMassState && state.currentMassState.active);
  return massActive || Boolean(state.publicConfessionalState.massActive);
}

/**
 * Checks whether the user is currently typing inside an input, textarea, or editable element.
 *
 * @returns {boolean} True when keyboard shortcuts should be suppressed
 */
export function isTypingInInput() {
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || Boolean(el.isContentEditable);
}
