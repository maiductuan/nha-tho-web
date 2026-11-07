/**
 * Core configuration constants, storage keys, viewport thresholds, renderer
 * parameters, camera limits, physics speeds, and UI messages for the 3D
 * Cathedral Multiplayer Web Client.
 *
 * Centralizes all numeric tunables and storage identifiers so core and UI
 * modules remain free of magic numbers and coupled literals.
 *
 * @module public/js/config/web-config
 */

/**
 * LocalStorage, SessionStorage & BroadcastChannel keys for profile, audio,
 * quests, honor boards, and multi-tab ownership synchronization.
 */
export const STORAGE_KEYS = {
  // Saved parishioner profile JSON object
  PROFILE: 'nhaThoWeb_profile_v1',
  // Persistent browser session token
  BROWSER_TOKEN: 'nhaThoWeb_browserToken_v1',
  // Legacy sessionStorage fallback token key
  LEGACY_TAB_TOKEN: 'nhaThoWeb_tabToken_v1',
  // Active tab ownership timestamp lock
  ACTIVE_TAB: 'nhaThoWeb_activeTabId_v1',
  // Cross-tab BroadcastChannel identifier
  BROADCAST_CHANNEL: 'nha_tho_browser_session_v1',
  // Holy Mass liturgy card collapse preference
  MASS_CARD_COLLAPSED: 'nhaThoWeb_massCardCollapsed_v1',
  // Local speaker mute flag ('1' or '0')
  LOCAL_MUTE: 'nhaThoWeb_localMuted_v1',
  // Local master volume percentage (0..100)
  LOCAL_VOL: 'nhaThoWeb_localVol_v1',
  // Left 2D honor board collapse flag
  HONOR_LEFT_COLLAPSED: 'nhaThoWeb_honorLeftCollapsed_v1',
  // Right 2D honor board collapse flag
  HONOR_RIGHT_COLLAPSED: 'nhaThoWeb_honorRightCollapsed_v1',
  // Completed starter quests JSON array
  STARTER_QUESTS: 'nhaThoWeb_starterQuests_v1',
  // Starter quest tracker card collapse flag
  STARTER_QUESTS_COLLAPSED: 'nhaThoWeb_starterQuestsCollapsed_v1',
  // Confessional private priest voice toggle flag
  CONFESS_VOICE: 'nhaThoWeb_confessVoice_v1',
  // Rosary daily bead & decade progress JSON object
  ROSARY_STATS: 'nhaThoWeb_rosaryStats_v1',
  // Catholic Prayer Book reader font scale preference
  PRAYER_FONT_SIZE: 'nhaThoWeb_prayerFontSize_v1',
  // Parishioner cumulative EXP & Gunny-style Level progression JSON object
  PLAYER_EXP: 'nhaThoWeb_playerExp_v1',
  // Persisted 1-time plucked Sacred Word card JSON object ({ cardId, drawnAt })
  PLUCKED_SACRED_WORD: 'nhaThoWeb_pluckedWordCard_v1'
};

/**
 * Character profile validation bounds and color formatting constants.
 */
export const PROFILE_LIMITS = {
  MAX_NICKNAME_LEN: 28,
  MIN_DONOR_NAME_LEN: 2,
  OUTFIT_COUNT: 12,
  MAX_HAIR_ID: 5,
  MAX_ACCESSORY_ID: 4,
  DEFAULT_BODY_TYPE: 'balanced',
  DEFAULT_GENDER: 'male',
  FALLBACK_HEX_COLOR: '#f5ecd8',
  HEX_RADIX: 16,
  HEX_PAD_LEN: 6
};

/**
 * Responsive viewport breakpoints and device pixel ratio caps.
 */
export const VIEWPORT_CONFIG = {
  // Maximum width treated as mobile layout
  MOBILE_MAX_WIDTH: 820,
  // Maximum height treated as landscape mobile layout
  MOBILE_MAX_HEIGHT: 520,
  // Compact bottom dock breakpoint
  COMPACT_ACTION_MAX_WIDTH: 640,
  // Touch virtual joystick display breakpoint
  TOUCH_JOYSTICK_MAX_WIDTH: 860,
  // Auto-collapse threshold for 2D floating side boards
  SIDE_BOARD_COLLAPSE_WIDTH: 920,
  // Device pixel ratio caps for mobile vs desktop GPUs
  DPR_MOBILE_MAX: 1.35,
  DPR_DESKTOP_MAX: 2.0,
  MSAA_SAMPLES_DESKTOP: 4,
  MSAA_SAMPLES_MOBILE: 0
};

/**
 * Three.js WebGLRenderer, Scene, Fog, UnrealBloomPass, and GPU pre-warm settings.
 */
export const RENDERER_CONFIG = {
  TONE_MAPPING_EXPOSURE: 1.12,
  SCENE_BG_HEX: 0x1b0e06,
  SCENE_FOG_HEX: 0x261408,
  FOG_DENSITY_INITIAL: 0.0042,
  FOG_DENSITY_COURTYARD: 0.0018,
  FOG_DENSITY_NAVE: 0.0068,
  // Half-resolution bloom target parameters
  BLOOM_RESOLUTION_SCALE: 0.5,
  BLOOM_MIN_PX: 4,
  BLOOM_STRENGTH: 0.48,
  BLOOM_RADIUS: 0.65,
  BLOOM_THRESHOLD: 0.76,
  // Crowd thresholds for dynamic post-processing and shadow scaling
  BLOOM_DISABLE_TOTAL_ENTITIES: 60,
  BLOOM_DISABLE_MOBILE_ENTITIES: 32,
  SHADOW_LIMIT_ENTITIES: 20,
  SHADOW_MAX_CASTERS: 18,
  SHADOW_MAX_DIST_SQ: 156,
  DISTANT_ENTITY_DIST_SQ: 169,
  DISTANT_POSE_TICK_MOD: 3,
  // Frame loop counters and delta time clamps
  FRAME_TICK_WRAP: 60000,
  ENV_CHECK_FRAME_INTERVAL: 15,
  MAX_FRAME_DT: 0.05,
  SNAP_FRAME_DT: 0.016,
  // GPU pre-warming progress milestones
  PREWARM_TEXTURE_BATCH: 5,
  PREWARM_PCT_START: 84,
  PREWARM_PCT_SPAN: 8,
  PREWARM_PCT_COMPILE: 94,
  PREWARM_PCT_COURTYARD: 97,
  PREWARM_PCT_DONE: 100,
  BOOT_PCT_START: 8,
  BOOT_INIT_WAIT_MS: 350
};

/**
 * PerspectiveCamera frustum, third-person follow spring-arm, and overview orbit parameters.
 */
export const CAMERA_CONFIG = {
  // Field-of-view presets by aspect ratio
  FOV_DEFAULT: 52,
  FOV_PORTRAIT: 62,
  FOV_NARROW: 56,
  FOV_WIDE: 50,
  ASPECT_PORTRAIT_THRESHOLD: 0.72,
  WIDTH_NARROW_THRESHOLD: 860,
  NEAR: 0.2,
  FAR: 260,
  // Initial sanctuary preview camera coordinates
  INIT_POS_X: 0,
  INIT_POS_Y: 5.2,
  INIT_POS_Z: 25.5,
  INIT_LOOK_X: 0,
  INIT_LOOK_Y: 3.8,
  INIT_LOOK_Z: -9.0,
  // Orbit angles and zoom distance bounds
  DEFAULT_YAW: 0,
  DEFAULT_PITCH: 0.24,
  JOIN_PITCH: 0.28,
  DEFAULT_DIST: 4.65,
  MIN_DIST: 2.1,
  MAX_DIST: 68.0,
  MIN_PITCH: -0.46,
  MAX_PITCH: 0.88,
  // Pointer drag, pinch zoom, and mouse wheel sensitivities
  DRAG_YAW_FACTOR: 0.0065,
  DRAG_PITCH_FACTOR: 0.0052,
  PINCH_DIST_THRESHOLD: 18.0,
  PINCH_SCALE_FAR: 0.036,
  PINCH_SCALE_NEAR: 0.02,
  WHEEL_DIST_FAR: 18.0,
  WHEEL_DIST_MID: 10.0,
  WHEEL_SCALE_FAR: 0.011,
  WHEEL_SCALE_MID: 0.0075,
  WHEEL_SCALE_NEAR: 0.0048,
  // Welcome modal cinematic sway parameters
  WELCOME_SWAY_FREQ: 0.16,
  WELCOME_SWAY_AMP: 2.4,
  WELCOME_POS_Y: 5.4,
  WELCOME_POS_Z: 24.8,
  WELCOME_LOOK_Y: 4.1,
  WELCOME_LOOK_Z: -9.5,
  WELCOME_LERP_SPEED: 3.5,
  // Overview camera mode parameters (interior nave vs exterior courtyard)
  OVERVIEW_SWAY_FREQ: 0.12,
  OVERVIEW_SWAY_AMP: 2.4,
  OVERVIEW_COURTYARD_SWAY_MULT: 1.8,
  OVERVIEW_COURTYARD_POS_Y: 15.5,
  OVERVIEW_COURTYARD_POS_Z: 75.5,
  OVERVIEW_COURTYARD_LOOK_Y: 14.0,
  OVERVIEW_COURTYARD_LOOK_Z: 34.5,
  OVERVIEW_NAVE_POS_Y: 8.2,
  OVERVIEW_NAVE_POS_Z: 24.8,
  OVERVIEW_NAVE_LOOK_Y: 3.6,
  OVERVIEW_NAVE_LOOK_Z: -9.2,
  OVERVIEW_LERP_SPEED: 4.5,
  // Follow camera interpolation and upward gaze boost
  FOLLOW_LERP_SPEED: 10.5,
  PANORAMIC_DIST_THRESHOLD: 15.0,
  PANORAMIC_BASE_DIST: 12.0,
  PANORAMIC_LOOK_LIFT_FACTOR: 0.16,
  PANORAMIC_HEIGHT_BOOST_FACTOR: 0.42,
  UP_LOOK_BOOST_COURTYARD: 4.4,
  UP_LOOK_BOOST_NAVE: 2.6,
  EYE_HEIGHT_SEATED: 1.08,
  EYE_HEIGHT_STANDING: 1.28,
  // Basilica interior wall spring-arm clamp bounds
  SPRING_MIN_CAM_Z: -15.5,
  SPRING_PORTAL_Z: 30.2,
  SPRING_CENTER_AISLE_X: 1.65,
  SPRING_SIDE_AISLE_MIN_X: 4.75,
  SPRING_SIDE_AISLE_MAX_X: 6.85,
  SPRING_MAX_CAM_Z_EXTERIOR: 105.0,
  SPRING_MAX_CAM_Z_INTERIOR: 32.15,
  SPRING_TRANSEPT_MIN_Z: -6.8,
  SPRING_TRANSEPT_MAX_Z: 1.3,
  SPRING_MAX_CAM_X_COURTYARD: 62.0,
  SPRING_MAX_CAM_X_TRANSEPT: 17.8,
  SPRING_MAX_CAM_X_NAVE: 13.04,
  SPRING_MIN_ARM_DIST: 0.36,
  SPRING_MIN_Y_FLOOR: 0.62,
  SPRING_MIN_Y_REL: 0.42,
  SPRING_MAX_Y: 56.0,
  SPRING_MIN_ARM_RATIO: 0.45,
  // Courtyard pre-warm camera pose
  PREWARM_CAM_POS: { x: 0, y: 6.2, z: 62 },
  PREWARM_CAM_LOOK: { x: -6, y: 3.4, z: 42 }
};

/**
 * Local movement speeds, input thresholds, raycast cadence, and 2D overlay projection rules.
 */
export const PHYSICS_CONFIG = {
  WALK_SPEED_FREE: 3.25,
  WALK_SPEED_DEFAULT: 3.15,
  WALK_SPEED_AUTO: 4.35,
  TURN_YAW_SPEED: 2.05,
  PLAYER_COLLIDER_RADIUS: 0.27,
  // Network packet emission intervals in milliseconds
  NET_MOVE_INTERVAL_MS: 62,
  NET_TURN_INTERVAL_MS: 75,
  NET_AUTOWALK_INTERVAL_MS: 68,
  AUTOWALK_MOUSE_IDLE_MS: 750,
  AUTOWALK_YAW_LERP_SPEED: 3.4,
  // Touch virtual joystick geometry and deadzones
  JOYSTICK_MIN_RADIUS: 22,
  JOYSTICK_FALLBACK_WIDTH: 96,
  JOYSTICK_RADIUS_RATIO: 0.34,
  JOYSTICK_DEADZONE: 0.12,
  JOYSTICK_CONFESS_WARN_DEADZONE: 0.35,
  INPUT_MIN_LEN: 0.05,
  MOVE_ROT_MIN_LEN: 0.01,
  // 3D pointer interaction thresholds
  HOVER_RAYCAST_INTERVAL_MS: 55,
  TAP_MAX_MOVE_PX: 18,
  PINCH_DISABLE_TAP_DIST: 999,
  CONTROLS_HINT_FADE_MS: 7500,
  CONTROLS_HINT_MOVED_FADE_MS: 3500,
  // 3D-to-2D nameplate & chat bubble projection culling
  PROJECT_MARGIN_PX: 140,
  CROWD_THRESHOLD_HIGH: 55,
  CROWD_THRESHOLD_MEDIUM: 24,
  NAMEPLATE_DIST_SQ_HIGH: 132,
  NAMEPLATE_DIST_SQ_MEDIUM: 240,
  NAMEPLATE_DIST_SQ_LOW: 950,
  NAMEPLATE_QUANT_DIST_SQ: 64,
  NAMEPLATE_OFFSET_Y: 4,
  BUBBLE_OFFSET_Y: -8
};

/**
 * UI timers, pagination sizes, form validation limits, and modal durations.
 */
export const UI_CONFIG = {
  DEFAULT_MAX_PLAYERS: 100,
  DEFAULT_CANDLES_LIT: 8,
  MAX_CANDLE_SLOTS: 72,
  DEFAULT_VOL_PCT: 100,
  // Toast notification timings
  TOAST_DEFAULT_MS: 4300,
  TOAST_MIN_MS: 1500,
  TOAST_DEDUPE_MS: 2800,
  JOIN_TOAST_COOLDOWN_MS: 6000,
  // Santa sky event timings
  SANTA_ANNOUNCE_COOLDOWN_MS: 15000,
  SANTA_JOIN_DELAY_MS: 2800,
  SANTA_TOAST_COURTYARD_MS: 7500,
  SANTA_TOAST_NAVE_MS: 8000,
  // 3D overhead speech bubble durations
  PRAYER_BUBBLE_MS: 7500,
  CANDLE_BUBBLE_MS: 9000,
  CANDLE_HOLD_SEC: 8.0,
  CHAT_BUBBLE_MS: 9500,
  CHAT_MAX_MESSAGES: 120,
  CHAT_MAX_CHARS: 180,
  // Confessional booth session timings
  CONFESS_MAX_DURATION_MS: 300000,
  CONFESS_LOCK_TOAST_COOLDOWN_MS: 1800,
  CONFESS_WARN_SEC: 60,
  CONFESS_URGENT_SEC: 20,
  CONFESS_LEAVE_TIMEOUT_MS: 2000,
  CONFESS_COUNTDOWN_INTERVAL_MS: 500,
  // Holy Mass liturgical HUD timings
  MASS_HUD_INTERVAL_MS: 400,
  MASS_DEFAULT_STEP_MS: 28000,
  MASS_DEFAULT_TOTAL_STEPS: 15,
  MASS_TAIL_START_PCT: 96.5,
  MASS_TAIL_SPAN_PCT: 3.5,
  MASS_TAIL_DURATION_MS: 1350,
  MASS_SUBTITLE_MAX_LEN: 250,
  MASS_SUBTITLE_SLICE_LEN: 247,
  MASS_POST_HYMN_DELAY_MS: 450,
  // Honor boards & VietQR donation modal limits
  DONATION_TOP_PAGE_2D: 5,
  DONATION_RECENT_PAGE_2D: 4,
  DONATION_MODAL_PAGE: 5,
  DONATION_3D_BOARD_LIMIT: 5,
  DONATION_QR_DEBOUNCE_MS: 240,
  DONATION_COPY_FEEDBACK_MS: 1500,
  DONATION_AUTO_CLOSE_MS: 1300,
  DONATION_MIN_VND: 1000,
  DONATION_MAX_VND: 500000000,
  DONATION_MSG_MIN_MAX_LEN: 30,
  DONATION_MSG_CAP_MAX_LEN: 120,
  DONATION_MSG_DEFAULT_MAX_LEN: 80,
  DONATION_MSG_NEAR_LIMIT_DELTA: 12,
  DONATION_PREFIX_MAX_LEN: 12,
  DONATION_NAME_ASCII_MAX_LEN: 14,
  MODAL_WHEEL_COOLDOWN_MS: 180,
  // Community Hall Good Deeds photo wall limits
  GOOD_DEED_MAX_STORY_LEN: 200,
  GOOD_DEED_MIN_STORY_LEN: 8,
  GOOD_DEED_MIN_AUTHOR_LEN: 2,
  GOOD_DEED_3D_SLOTS: 6,
  GOOD_DEED_MAX_FILE_BYTES: 12 * 1024 * 1024,
  GOOD_DEED_MAX_IMG_DIM: 1280,
  GOOD_DEED_JPEG_QUALITY: 0.86,
  GOOD_DEED_BADGE_CAP: 99,
  // Background tab lifecycle thresholds
  TAB_SYNC_OVERLAY_THRESHOLD_MS: 3000,
  TAB_AUTO_LEAVE_MS: 5 * 60 * 1000,
  TAB_SYNC_TIMEOUT_MS: 1350,
  TAB_MIN_WAKE_CURTAIN_MS: 300,
  TAB_FADE_OUT_MS: 480,
  // Bell tower audio resonance scales
  BELL_VOL_COURTYARD: 1.0,
  BELL_VOL_NAVE: 0.72,
  BELL_DEFAULT_DURATION_SEC: 20,
  FOCUS_DELAY_MS: 60
};

/**
 * Shared pastoral and system toast/notice messages.
 */
export const UI_MESSAGES = {
  MASS_NO_CONFESS_TOAST:
    '⛪ Hiện đang cử hành Thánh Lễ — Cha đang dâng Lễ trên Cung Thánh, xin mời bạn hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé!',
  TAB_AUTO_LEAVE_NOTICE:
    '💤 Bạn đã chuyển sang tab khác quá 5 phút nên hệ thống tự động tạm rời phòng để tránh lỗi đồng bộ. Bấm "Bước Vào Nhà Thờ" để vào lại ngay nhé!',
  TAB_DEMOTED_NOTICE:
    '🔄 Phiên nhân vật đã được chuyển sang tab mới trên trình duyệt này. Bấm "Bước Vào Nhà Thờ" nếu muốn chuyển lại về tab này.',
  CONFESS_LOCKED_TOAST:
    '🔒 Bạn đang ở trong Bục Xưng Tội — nhấn [E] để mở lại khung xưng tội hoặc bấm "🚪 Bước ra"',
  ANON_QUEUE_NAMEPLATE: '🔒 Xếp hàng xưng tội (Ẩn danh)',
  DONATE_NAME_LEN_ERR: 'Tên ghi danh cần từ 2 đến 28 ký tự.',
  DONATE_AMT_RANGE_ERR: 'Số tiền công ích hợp lệ từ 1.000đ đến 500.000.000đ.',
  DONATE_URL_ERR: 'Lời nhắn trên Bảng Công Ích không được chứa đường dẫn website.',
  DONATE_AUTO_NOTE:
    '✨ Chế độ duyệt tự động: Tên và lời nhắn ngắn của bạn sẽ hiển thị ngay lên Bảng Công Ích 2 bên!',
  DONATE_MANUAL_NOTE:
    '⏳ Sau khi gửi xác nhận, Ban Quản Trị sẽ kiểm tra và duyệt tên bạn lên Bảng Công Ích 2 bên.',
  DONATE_AUTO_SUCCESS:
    '💛 Cảm ơn tấm lòng vàng! Tên và lời nhắn của bạn đã hiển thị trên Bảng Công Ích 2 bên.',
  DONATE_MANUAL_SUCCESS:
    '💛 Đã ghi nhận! Ban Quản Trị sẽ kiểm tra giao dịch và duyệt tên bạn lên Bảng Công Ích 2 bên.',
  VIETQR_TEMPLATE_SUFFIX: '-compact2.png?'
};
