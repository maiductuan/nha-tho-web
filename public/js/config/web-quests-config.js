/**
 * Starter pilgrimage quest definitions, 3D shrine/grotto/altar coordinates,
 * auto-walk waypoint routing bounds, and proximity interaction thresholds.
 *
 * Used by player-physics, quests-autowalk-ui, and sacred-actions-ui to route
 * local characters smoothly through the Basilica aisles and courtyard.
 *
 * @module public/js/config/web-quests-config
 */

/**
 * Starter onboarding quests ("Nhiệm vụ khi mới vào") displayed in the
 * collapsible pilgrimage tracker panel.
 */
export const STARTER_QUESTS = [
  // Quest 1: Reverent kneeling posture inside the church
  {
    id: 'kneel',
    icon: '🧎',
    title: 'Quỳ lễ trang nghiêm',
    sub: 'Bấm nút Quỳ lễ hoặc phím [E] trong Nhà Thờ',
    cta: 'Quỳ ngay'
  },
  // Quest 2: Praying at the High Altar sanctuary kneelers
  {
    id: 'pray_church',
    icon: '⛪',
    title: 'Cầu nguyện ở chỗ Nhà Thờ',
    sub: 'Quỳ tại bục Cung Thánh trước Bàn Thờ Chúa',
    cta: 'Tới Bàn Thờ'
  },
  // Quest 3: Praying at the Left Transept Marian Shrine
  {
    id: 'pray_mary',
    icon: '🌹',
    title: 'Lạy Đức Mẹ Maria',
    sub: 'Đến Đền Đức Mẹ (cánh trái) quỳ cầu nguyện',
    cta: 'Tới Đền Mẹ'
  },
  // Quest 4: Praying at the Right Transept Saint Joseph Shrine
  {
    id: 'pray_joseph',
    icon: '⚜️',
    title: 'Lạy Ông Thánh Giuse',
    sub: 'Đến Đền Thánh Giuse (cánh phải) quỳ cầu nguyện',
    cta: 'Tới Đền Giuse'
  },
  // Quest 5: Praying at the Exterior Bethlehem Nativity Grotto
  {
    id: 'pray_grotto',
    icon: '🌟',
    title: 'Lạy ở Hang Đá Bêlem',
    sub: 'Ra sân Hang Đá Bêlem quỳ trước Chúa Hài Đồng',
    cta: 'Ra Hang Đá'
  },
  // Quest 6: Lighting a votive prayer candle
  {
    id: 'light_candle',
    icon: '🕯️',
    title: 'Thắp nến cầu nguyện',
    sub: 'Thắp sáng 1 ngọn nến dâng ý nguyện (Phím F)',
    cta: 'Thắp nến'
  },
  // Quest 7: Sitting in a wooden pew for Holy Mass
  {
    id: 'join_mass',
    icon: '🪑',
    title: 'Tham gia Lễ & ngồi ghế',
    sub: 'Ngồi vào hàng ghế gỗ hiệp thông Thánh Lễ',
    cta: 'Ngồi ghế'
  },
  // Quest 8: Entering the 100% anonymous Confessional Booth
  {
    id: 'confess',
    icon: '🔒',
    title: 'Xưng tội tại Tòa Giải Tội',
    sub: 'Vào Bục Xưng Tội 100% ẩn danh (Phím C)',
    cta: 'Xưng tội'
  },
  // Quest 9: Sending a greeting or prayer in community chat
  {
    id: 'chat',
    icon: '💬',
    title: 'Trò chuyện cùng cộng đoàn',
    sub: 'Gửi lời chào hoặc lời cầu nguyện vào khung Chat',
    cta: 'Mở Chat'
  },
  // Quest 10: Blessing with Holy Water or Baptistery Renewal
  {
    id: 'holy_water',
    icon: '💧',
    title: 'Chấm Nước Thánh & Giếng Rửa Tội',
    sub: 'Đến Bình Nước Thánh hoặc Giếng Rửa Tội làm dấu',
    cta: 'Làm dấu'
  },
  // Quest 11: Drawing Sacred Scripture or Hanging a Wish Star at Grotto
  {
    id: 'word_wish',
    icon: '📜',
    title: 'Hái Lộc Lời Chúa & Nguyện Ước',
    sub: 'Rút thẻ Lộc Lời Chúa hoặc treo Sao Nguyện Ước (Phím L)',
    cta: 'Hái Lộc'
  }
];

/**
 * Votive candle stand destinations for auto-walk navigation.
 */
export const CANDLE_STAND_SPOTS = [
  // Left & Right Sanctuary candle stands
  { x: -5.65, z: -7.05, rotY: Math.PI, camYaw: 0 },
  { x: 5.65, z: -7.05, rotY: Math.PI, camYaw: 0 },
  // Marian & Joseph Transept candle stands
  { x: -15.15, z: -4.2, rotY: -Math.PI / 2, camYaw: Math.PI / 2 },
  { x: 15.15, z: -4.2, rotY: Math.PI / 2, camYaw: -Math.PI / 2 }
];

/**
 * Default sacred destination coordinates and camera angles.
 */
export const SACRED_SPOTS = {
  // Fallback kneeling spots when shrine kneelers are occupied
  MARIAN_FALLBACK: { x: -15.35, z: -2.8, rotY: -Math.PI / 2, camYaw: Math.PI / 2 },
  JOSEPH_FALLBACK: { x: 15.35, z: -2.8, rotY: Math.PI / 2, camYaw: -Math.PI / 2 },
  GROTTO_FALLBACK: { x: 16.15, z: 46.5, rotY: Math.PI / 2, camYaw: -Math.PI / 2 },
  // Courtyard Grotto and Nave return points
  GROTTO_VISIT_X: 15.25,
  GROTTO_VISIT_Z: 46.5,
  GROTTO_VISIT_JITTER: 2.8,
  NAVE_RETURN_Z: 24.5,
  NAVE_RETURN_JITTER: 1.4,
  NAVE_KNEEL_DEST: { x: 0, z: 22.5 },
  NAVE_KNEEL_ENTRY: { x: 0, z: 22.5 },
  ALTAR_KNEEL_FALLBACK: { x: 0, z: -7.35 },
  // Confessional booth approach, exit, and camera yaw angles
  CONFESSIONAL_APPROACH: { x: -8.25, z: 27.45, rotY: -Math.PI / 2, camYaw: Math.PI / 2 },
  CONFESSIONAL_EXIT: { x: -7.85, y: 0, z: 27.95, rotY: Math.PI },
  CONFESSIONAL_KNEEL_CAM_YAW: -0.32,
  CONFESSIONAL_QUEUE_CAM_YAW: -0.35,
  // Parish Community Hall entrance coordinates
  COMMUNITY_HALL_VISIT: {
    x: -17.6,
    z: 46.5,
    jitter: 1.6,
    rotY: -Math.PI / 2,
    camYaw: Math.PI / 2,
    camPitch: 0.08
  }
};

/**
 * Spatial zone boundaries and auto-walk waypoint routing parameters.
 */
export const WAYPOINT_BOUNDS = {
  // Courtyard vs Interior Z boundaries
  COURTYARD_PORTAL_Z: 31.8,
  COURTYARD_BENCH_Z: 32.8,
  COURTYARD_GROTTO_Z: 33.2,
  COURTYARD_GROTTO_MIN_X: 3.2,
  COMMUNITY_HALL_MAX_X: -5.5,
  BELL_COURTYARD_Z: 31.0,
  NAVE_PRAY_MAX_Z: 31.5,
  COURTYARD_THRESHOLD_Z: 32.5,
  COURTYARD_CROSS_Z: 35.2,
  COURTYARD_DEEP_Z: 35.8,
  COURTYARD_PORTAL_APPROACH_Z: 35.6,
  COURTYARD_WIDE_DX: 2.4,
  COURTYARD_CENTER_X: 1.5,
  COURTYARD_CLAMP_X: 15.2,
  COURTYARD_DEST_APPROACH_X: 15.25,
  COURTYARD_DEST_WIDE_X: 1.8,
  COURTYARD_DEST_Z_TOL: 1.2,
  PORTAL_INSIDE_Z: 29.8,
  // Wooden pew row geometry for stepping out into aisles
  PEW_MIN_Z: 1.75,
  PEW_MAX_Z: 22.9,
  PEW_BASE_Z: 1.7,
  PEW_ROW_STEP_Z: 1.55,
  PEW_MAX_ROW_IDX: 13,
  PEW_MIN_ABS_X: 1.35,
  PEW_MAX_ABS_X: 11.1,
  // Center and side aisle X coordinates
  SIDE_AISLE_X: 5.95,
  SIDE_AISLE_TOL_X: 0.55,
  SIDE_AISLE_WIDER_TOL_X: 0.65,
  CENTER_AISLE_SPLIT_X: 3.6,
  SANCTUARY_SPLIT_X: 3.2,
  // Transept, Narthex, and Sanctuary cross-aisle Z coordinates
  TRANSEPT_MIN_Z: -6.6,
  TRANSEPT_MAX_Z: 1.1,
  TRANSEPT_CROSS_Z: -2.8,
  TRANSEPT_MIN_ABS_X: 6.4,
  TRANSEPT_DEST_MIN_ABS_X: 11.2,
  NARTHEX_MIN_Z: 24.0,
  NARTHEX_CROSS_Z: 24.4,
  SANCTUARY_MAX_Z: -5.8,
  SANCTUARY_CROSS_Z: -6.55,
  MID_NAVE_SPLIT_Z: 14.0,
  // Confessional corner routing coordinates
  CONFESS_DEST_MAX_X: -7.2,
  CONFESS_DEST_MIN_Z: 24.8,
  CONFESS_APPROACH_X: -7.85,
  CONFESS_APPROACH_Z: 25.4,
  // Waypoint deduplication and arrival tolerances
  AISLE_MATCH_TOL_X: 0.8,
  CENTER_MATCH_TOL_X: 1.2,
  CENTER_WIDER_TOL_X: 1.25,
  WAYPOINT_DEDUPE_DIST: 0.18,
  DEDUPE_MIN_DIST: 0.18,
  WAYPOINT_DEST_EPSILON: 0.05,
  DIRECT_ARRIVE_DIST: 1.25,
  // Waypoint router alias keys used by quests-autowalk-ui
  CENTER_TO_SIDE_SPLIT_X: 3.6,
  PEW_ROW_MAX_INDEX: 13,
  PEW_ROW_BASE_Z: 1.7,
  PEW_BAND_MIN_Z: 1.75,
  PEW_BAND_MAX_Z: 22.9,
  PEW_BAND_MIN_X: 1.35,
  PEW_AISLE_TOL: 0.55,
  PEW_BAND_MAX_X: 11.1,
  TRANSEPT_OUTER_X: 6.4,
  AISLE_MID_X: 1.25,
  AISLE_OUTER_TOL: 0.65,
  SANCTUARY_Z: -5.8,
  PORTAL_CLEAR_X: 1.2,
  CROSS_SPLIT_Z: 1.1,
  PORTAL_INNER_Z: 29.8,
  COURTYARD_LANE_Z: 35.2,
  COURTYARD_APPROACH_MIN_X: 1.8,
  COURTYARD_APPROACH_X: 15.25,
  COURTYARD_Z: 32.5,
  SHRINE_MIN_X: 11.2,
  AISLE_MATCH_TOL: 0.8,
  NAVE_MID_Z: 14.0,
  COURTYARD_CROSS_X_DIFF: 2.4,
  COURTYARD_PORTAL_X: 1.5,
  COURTYARD_MAX_CLAMP_X: 15.2
};

/**
 * Proximity detection radii and movement throttle thresholds.
 */
export const PROXIMITY_RADII = {
  // Movement delta thresholds before recomputing proximity prompts
  IDLE_MOVE_SQ_SMALL: 0.0025,
  IDLE_ELAPSED_MS_SMALL: 220,
  IDLE_MOVE_SQ_MEDIUM: 0.048,
  IDLE_ELAPSED_MS_MEDIUM: 95,
  // Interactive 3D station proximity radii in meters
  CONFESSIONAL_PROMPT: 2.55,
  CONFESSIONAL_QUEST: 2.8,
  KNEEL_SLOT_PROMPT: 1.55,
  KNEEL_SLOT_TOGGLE: 2.8,
  KNEEL_SLOT_ARRIVE: 4.0,
  KNEEL_SLOT_SEARCH_NEAR: 35.0,
  KNEEL_SLOT_SEARCH_FAR: 50.0,
  SHRINE_KNEELING_STANDUP: 2.8,
  SHRINE_PROMPT: 2.85,
  SHRINE_TOGGLE: 3.8,
  SHRINE_KNEEL: 3.8,
  SHRINE_AMEN: 4.2,
  DONATION_BOARD_PROMPT: 2.05,
  CANDLE_STAND_PROMPT: 2.15,
  CANDLE_STAND_QUEST: 2.6,
  GROTTO_BOX_PROMPT: 1.55,
  GROTTO_PROMPT: 2.95,
  GROTTO_TOGGLE: 3.8,
  GROTTO_AMEN: 4.5,
  COMMUNITY_HALL_PROMPT: 3.45,
  COMMUNITY_HALL_BUTTON: 5.0,
  PEW_PROMPT: 1.18,
  PEW_DIRECT_SIT: 2.0,
  PEW_NEAR_SEARCH: 3.8,
  PEW_ARRIVE_SEARCH: 8.0,
  PEW_FAR_SEARCH: 45.0,
  COURTYARD_BENCH_PROMPT: 1.65,
  COURTYARD_BENCH_DIRECT: 2.15,
  COURTYARD_BENCH_ARRIVE: 8.0,
  COURTYARD_BENCH_FAR: 45.0
};

/**
 * Shrine and Grotto prayer presets used by sacred-actions-ui.
 */
export const SHRINE_PRAYER_CONFIGS = {
  // Left Transept Marian Shrine prayer config
  MARIAN: {
    finderMethod: 'findNearestMarianKneelSpot',
    fallback: SACRED_SPOTS.MARIAN_FALLBACK,
    kneelYaw: -Math.PI / 2,
    camYaw: Math.PI / 2,
    bubble: '🌹 Lạy Đức Mẹ Maria đầy ơn phúc, xin cầu bầu cho chúng con!',
    questId: 'pray_mary',
    toast: '🌹 Bạn đang quỳ lạy trước Đền Đức Mẹ Maria — Nhấn [E] để đứng dậy',
    walkToast: '🚶 Đang đi bộ tới Đền Đức Mẹ Maria (cánh trái)...'
  },
  // Right Transept Saint Joseph Shrine prayer config
  JOSEPH: {
    finderMethod: 'findNearestJosephKneelSpot',
    fallback: SACRED_SPOTS.JOSEPH_FALLBACK,
    kneelYaw: Math.PI / 2,
    camYaw: -Math.PI / 2,
    bubble: '⚜️ Lạy Ông Thánh Giuse, xin gìn giữ gia đình và công việc của con!',
    questId: 'pray_joseph',
    toast: '⚜️ Bạn đang quỳ lạy trước Đền Ông Thánh Giuse — Nhấn [E] để đứng dậy',
    walkToast: '🚶 Đang đi bộ tới Đền Ông Thánh Giuse (cánh phải)...'
  },
  // Exterior Bethlehem Nativity Grotto prayer config
  GROTTO: {
    finderMethod: 'findNearestGrottoKneelSpot',
    fallback: SACRED_SPOTS.GROTTO_FALLBACK,
    kneelYaw: Math.PI / 2,
    camYaw: -Math.PI / 2,
    bubble: '🌟 Lạy Chúa Hài Đồng Bêlem, xin ban bình an cho gia đình con!',
    questId: 'pray_grotto',
    toast: '🌟 Bạn đang quỳ lạy trước Hang Đá Bêlem — Nhấn [E] để đứng dậy',
    walkToast: '🚶 Đang đi bộ ra sân Hang Đá Bêlem...'
  }
};

/**
 * Localized Vietnamese prompt labels and toast strings for sacred actions.
 */
export const SACRED_PROMPT_TEXTS = {
  ALTAR_BUBBLE: '🙏 Lạy Chúa Giêsu Thánh Thể, con thờ lạy và cảm tạ Chúa!',
  ALTAR_ARRIVE_TOAST: '⛪ Bạn đang quỳ cầu nguyện trước Bàn Thờ Chúa tại Cung Thánh',
  ALTAR_WALK_TOAST: '🚶 Đang đi bộ tới bục Cung Thánh trước Bàn Thờ Chúa...',
  CANDLE_WALK_TOAST: '🚶 Đang đi bộ tới giá nến cầu nguyện...',
  BENCH_FULL_TOAST: 'Hiện các ghế đá ngoài sân đều đã có người ngồi',
  BENCH_SIT_TOAST: '🪑 Bạn đang ngồi nghỉ mát trên ghế đá sân Nhà Thờ',
  BENCH_WALK_TOAST: '🚶 Đang đi bộ tới ghế đá sân Nhà Thờ...',
  PEW_FULL_TOAST: 'Hiện các hàng ghế đều đã kín chỗ',
  PEW_WALK_TOAST: '🚶 Đang đi bộ tới hàng ghế gỗ...',
  GROTTO_KNEEL_TOAST: '🌟 Bạn đang quỳ cầu nguyện trước Hang Đá Bêlem — Nhấn [E] hoặc nút Đứng dậy để đứng lên',
  NAVE_ENTER_TOAST: '⛪ Bạn đã bước vào trong Đại Thánh Đường',
  NAVE_WALK_TOAST: '🚶 Đang đi bộ vào trong Đại Thánh Đường...',
  GROTTO_STAND_TOAST: '🌟 Bạn đang đứng trước Hang Đá Bêlem — Nhấn [E] để Quỳ cầu nguyện hoặc bấm Hòm Công Đức để Dâng lễ',
  GROTTO_WALK_TOAST: '🚶 Đang đi bộ ra sân Hang Đá Bêlem...',
  CONFESS_MASS_BLOCKED: '⛪ Đang cử hành Thánh Lễ — Tạm ngưng Xưng Tội đến khi tan Lễ',
  CONFESS_ENTER_TOUCH: '🔒 Chạm để Vào Bục Xưng Tội (100% Ẩn danh • Từng người 1)',
  CONFESS_ENTER_KEY: '🔒 Nhấn [E] hoặc chạm để Vào Bục Xưng Tội (100% Ẩn danh)',
  CANDLE_TOUCH: '🕯️ Chạm để Thắp nến cầu nguyện',
  CANDLE_KEY: '🕯️ Nhấn [F] hoặc chạm để Thắp nến cầu nguyện'
};
