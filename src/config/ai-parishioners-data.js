/**
 * Static profiles, sacred coordinates, Vietnamese dialogue lines, and navigation
 * constants for the Autonomous 3D AI Parishioner Director (`ai_parishioners.js`).
 *
 * Includes:
 * - 28 diverse parishioner silhouettes (`AI_PROFILES`)
 * - 12 Altar Rail kneeling cushion coordinates (`ALTAR_KNEEL_SLOTS`)
 * - Vietnamese entrance, prayer, admiration, candle intention, and farewell lines
 * - Cathedral geometry, pew grid, terrace elevation, and timing constants
 *
 * @module src/config/ai-parishioners-data
 */
'use strict';

/**
 * Raw pipe-delimited parishioner profile specifications:
 * `id|nickname|gender|outfitId|bodyType|hairId|accessoryId|speed|trait`
 */
const AI_PROFILE_SPECS = [
  // Nhóm 1: Giáo dân sốt sắng hàng ghế đầu
  'bot_maria_lan|Maria Ngọc Lan|female|0|tall_slim|0|2|1.66|devout',
  'bot_giuse_minh|Giuse Văn Minh|male|2|balanced|0|0|1.80|warm', 'bot_teresa_ha|Têrêsa Thu Hà|female|2|balanced|5|2|1.58|contemplative',
  'bot_phaolo_hung|Phaolô Quốc Hùng|male|0|athletic|1|1|1.84|pilgrim', 'bot_anna_thao|Anna Phương Thảo|female|1|petite|1|3|1.64|warm', 'bot_phero_tuan|Phêrô Anh Tuấn|male|4|tall_slim|4|2|1.78|devout',
  // Nhóm 2: Gia đình trẻ, ca viên và các bậc cao niên đạo đức
  'bot_catarina_vy|Catarina Thảo Vy|female|5|tall_slim|2|0|1.62|pilgrim', 'bot_gioan_khoa|Gioan Đăng Khoa|male|8|balanced|3|3|1.88|warm', 'bot_maria_huong|Bà Maria Thanh Hương|female|4|elder|0|4|1.38|devout', 'bot_anton_nam|Ông Antôn Hoàng Nam|male|5|elder|0|1|1.42|contemplative',
  'bot_cecilia_linh|Cêcilia Mỹ Linh|female|8|balanced|4|2|1.70|warm',
  // Nhóm 3: Giáo dân cầu nguyện và thiếu nhi Thánh Thể
  'bot_daminh_duc|Đaminh Minh Đức|male|7|balanced|5|0|1.74|pilgrim', 'bot_monica_ngoc|Mônica Bích Ngọc|female|7|petite|1|3|1.60|devout',
  'bot_phanxico_kiet|Phanxicô Tuấn Kiệt|male|6|athletic|2|0|1.86|warm', 'bot_rosa_nhung|Bé Rosa Hồng Nhung|female|11|youth|3|0|1.72|warm', 'bot_leo_bao|Bé Lêô Gia Bảo|male|11|youth|2|0|1.75|pilgrim',
  // Nhóm 4: Giới trẻ giáo xứ năng động và khách hành hương
  'bot_elisabet_linh|Êlisabét Khánh Linh|female|6|balanced|2|1|1.63|warm', 'bot_augustino_quan|Augustinô Minh Quân|male|3|tall_slim|1|2|1.82|devout', 'bot_agnes_mai|Anê Tuyết Mai|female|3|petite|4|4|1.59|contemplative', 'bot_luca_khang|Luca Bảo Khang|male|1|balanced|0|1|1.79|warm',
  'bot_marta_yen|Mácta Hải Yến|female|9|athletic|0|3|1.64|devout', 'bot_mattheu_phuc|Mátthêu Hồng Phúc|male|9|balanced|3|2|1.77|pilgrim',
  // Nhóm 5: Giáo dân chầu Thánh Thể và viếng Hang Đá Bêlem
  'bot_clara_anh|Clara Minh Ánh|female|10|tall_slim|1|3|1.65|devout',
  'bot_vinhson_tai|Vinh Sơn Đức Tài|male|10|athletic|4|4|1.81|contemplative', 'bot_lucia_truc|Lucia Thanh Trúc|female|1|youth|3|2|1.69|warm', 'bot_toma_hieu|Tôma Trung Hiếu|male|2|tall_slim|1|1|1.83|pilgrim',
  'bot_madalena_thuy|Mađalêna Thu Thủy|female|2|elder|5|4|1.40|devout', 'bot_benedicto_hoa|Bênêđictô Thái Hòa|male|0|balanced|2|2|1.76|warm'
];

/**
 * 28 diverse AI parishioner profiles (6 body shapes, 12 outfits, 6 hairstyles, 5 accessories).
 */
const AI_BOT_LEVELS = [
  16, 12, 24, 9, 14, 21, 8, 19, 42, 40, 15, 11, 27, 7,
  4, 3, 13, 31, 22, 6, 18, 10, 35, 28, 5, 17, 45, 20
];

const AI_PROFILES = AI_PROFILE_SPECS.map((spec, idx) => {
  const [id, nickname, gender, outfitId, bodyType, hairId, accessoryId, speed, trait] = spec.split('|');
  return {
    id,
    nickname,
    gender,
    outfitId: Number(outfitId),
    bodyType,
    hairId: Number(hairId),
    accessoryId: Number(accessoryId),
    speed: Number(speed),
    trait,
    level: AI_BOT_LEVELS[idx % AI_BOT_LEVELS.length] || 5
  };
});

/** Altar rail cushion X coordinates, starting slot index, and elevation/depth */
const ALTAR_KNEEL_X_COORDS = [-0.95, 0.95, -2.05, 2.05, -3.15, 3.15, -4.25, 4.25, -5.35, 5.35, -6.45, 6.45];
const ALTAR_KNEEL_FIRST_SLOT = 3;
const ALTAR_KNEEL_Y = 0.33;
const ALTAR_KNEEL_Z = -7.31;

/**
 * 12 Altar rail velvet cushions (slots 3..14) matching `public/js/cathedral.js`.
 */
const ALTAR_KNEEL_SLOTS = ALTAR_KNEEL_X_COORDS.map((x, idx) => ({
  slotIndex: idx + ALTAR_KNEEL_FIRST_SLOT,
  x,
  y: ALTAR_KNEEL_Y,
  z: ALTAR_KNEEL_Z
}));

/**
 * Entrance greetings spoken by AI parishioners when stepping through the Narthex portals.
 */
const CHAT_ENTRANCE_LINES = [
  'Xin chào cộng đoàn, chúc mọi người giờ cầu nguyện thật bình an 🙏',
  'Bước vào Đại Thánh Đường nghe tiếng Thánh Ca vang dưới mái vòm thấy tâm hồn nhẹ nhàng hẳn ✨',
  'Chào cả nhà nhé, chúc mọi người và gia đình luôn mạnh khỏe, bình an ⛪',
  'Lạy Chúa, con xin dâng ngày hôm nay trong tay Chúa yêu thương 🙏',
  'Mừng được cùng mọi người quy tụ nơi ngôi thánh đường rộng lớn và bình yên này ✨',
  'Xin Chúa chúc lành cho tất cả anh chị em đang hiện diện nơi đây 🙏'
];

/**
 * Devotional prayers shared by AI parishioners while seated or kneeling.
 */
const CHAT_PRAYER_LINES = [
  'Lạy Chúa, xin ban bình an và sức khỏe cho ông bà cha mẹ chúng con 🙏',
  'Tạ ơn Chúa vì muôn hồng ân Ngài vẫn thương ban cho gia đình con mỗi ngày.',
  'Xin Chúa nâng đỡ những ai đang mỏi mệt, lo âu tìm lại được niềm vui và hy vọng.',
  'Cầu mong mọi gia đình luôn thuận hòa, yêu thương và bình an trong Chúa ✨',
  'Lạy Chúa Giêsu, con tín thác vào Chúa 🙏',
  'Xin phó thác công việc và học tập của tuần này trong bàn tay quan phòng của Chúa.',
  'Nguyện xin Đức Mẹ Maria và Thánh Cả Giuse luôn che chở, dẫn dắt gia đình chúng con 🙏',
  'Ngồi tĩnh lặng dưới mái vòm Cung Thánh một lát thấy lòng thanh thản biết bao.',
  'Xin cầu nguyện cho những người bệnh tật sớm được ơn chữa lành và bình phục 🙏',
  'Tạ ơn Chúa cho con một ngày bình an đi về ⛪'
];

/**
 * Architectural and spiritual admiration lines for the Basilica, Shrines, and Bethlehem Grotto.
 */
const CHAT_ADMIRE_LINES = [
  'Mái vòm trung tâm và cửa kính hoa hồng chiếu nắng xuống Cung Thánh uy nghi đẹp quá ✨',
  'Tiếng Đại Phong Cầm và Thánh Ca vang lên trong thánh đường trang nghiêm thật 🎵',
  'Ghé qua Đền Đức Mẹ và Đền Thánh Giuse thắp nén hương lòng thấy ấm áp lạ thường 🕯️',
  'Không gian Đại Thánh Đường rộng rãi, thoáng đãng và bình yên quá 🙏',
  'Mỗi lần ghé Nhà Thờ Bình An nghe tiếng chuông ngân là thấy vơi hết mệt mỏi.',
  'Hang Đá Bêlem bên ngoài sân nhà thờ trang trí đèn nháy lung linh và ấm áp quá 🌟✨',
  'Đứng trước Hang Đá Bêlem ngắm Chúa Hài Đồng, Đức Mẹ và Thánh Giuse thấy bình an lạ thường 🙏🌟'
];

/**
 * Votive candle prayer intentions lit by AI parishioners at the 4 candle stands.
 */
const CANDLE_PRAYER_NOTES = [
  'Cầu bình an và sức khỏe cho ba mẹ cùng cả gia đình',
  'Xin ơn bình an trong tâm hồn và vững tin giữa mọi thử thách',
  'Cầu cho công việc thuận lợi, gia đạo luôn êm ấm yêu thương',
  'Tạ ơn Chúa, Đức Mẹ Maria và Thánh Giuse vì muôn ơn lành trong thời gian qua',
  'Xin cầu cho ông bà nội ngoại luôn mạnh khỏe, sống lâu bên con cháu',
  'Cầu nguyện cho những người đang đau yếu sớm được bình phục',
  'Xin Chúa soi sáng và đồng hành cùng con trên chặng đường sắp tới',
  'Cầu cho thế giới và mọi người xung quanh luôn sống trong hòa bình, nhân ái',
  'Xin dâng lời cầu cho các bạn trẻ luôn giữ vững niềm vui và đức tin',
  'Nguyện xin bình an đến với tất cả những ai ghé thăm ngôi nhà thờ này'
];

/**
 * Farewell messages spoken when an AI parishioner rotates out through the Narthex doors.
 */
const CHAT_FAREWELL_LINES = [
  'Tạ ơn Chúa, mình xin phép ra về trước nhé. Chúc mọi người ở lại cầu nguyện bình an 🙏',
  'Mình về nghỉ ngơi đây, chúc cả nhà một ngày tràn đầy hồng ân Chúa nhé ✨',
  'Xin chào tạm biệt cộng đoàn, hẹn gặp lại mọi người ở giờ lễ tới ⛪🙏'
];

/** Sanctuary 5-step terrace elevation constants matching `public/js/cathedral.js` */
const SANCTUARY_STEP_Z = [-7.20, -7.60, -8.00, -8.40, -8.80, -9.20];
const SANCTUARY_STEP_RUN = 0.40;
const SANCTUARY_STEP_RISE = 0.21;
const SANCTUARY_TOP_ELEVATION = 1.05;

/** Pew seating grid constants (14 rows × 24 seats = 336 seats across 4 blocks) */
const PEW_NUM_ROWS = 14;
const PEW_SEATS_PER_ROW = 24;
const PEW_TOTAL_SEATS = 336;
const PEW_FIRST_ROW_Z = 2.20;
const PEW_ROW_SPACING = 1.55;
const PEW_LEFT_INNER_END = 7;
const PEW_RIGHT_INNER_END = 14;
const PEW_LEFT_OUTER_END = 19;
const PEW_INNER_BASE_X = 2.00;
const PEW_INNER_COL_STEP = 0.50;
const PEW_INNER_AISLE_X = 0.68;
const PEW_OUTER_BASE_X = 7.95;
const PEW_OUTER_COL_STEP = 0.60;
const PEW_OUTER_AISLE_X = 11.68;
const PEW_SEAT_Z_OFFSET = 0.05;
const PEW_WALKWAY_Z_OFFSET = 0.75;
const PEW_FRONT_MAX_ROW = 7;
const PEW_STD_MAX_ROW = 12;
const PEW_INNER_MAX_COL = 5;
const PEW_WEIGHT_OUTER_FRONT = 1.2;
const PEW_WEIGHT_OUTER_STD = 2.0;
const PEW_WEIGHT_INNER = 3.2;
const PEW_NEIGHBOR_PENALTY = 0.45;
const PEW_FALLBACK_SEAT = 25;

/** Social, chat, and votive candle constants */
const COORD_PRECISION = 3;
const MAX_BOT_CHAT_LEN = 220;
const GLOBAL_CHAT_COOLDOWN_MS = 7500;
const BOT_ID_HEX_BYTES = 2;
const DEFAULT_TOTAL_CANDLES = 72;
const CANDLES_PER_STAND = 18;
const MAX_STAND_INDEX = 3;
const HOLD_CANDLE_DURATION_MS = 8000;
const RECENT_CANDLE_MAX = 6;
const RECENT_PHRASE_MAX = 7;
const RECENT_ADMIRE_MAX = 6;
const RECENT_ENTRANCE_MAX = 5;
const RECENT_FAREWELL_MAX = 3;
const DEFAULT_ANTI_REPEAT_MAX = 5;
const NEARBY_RESPONDER_POOL_SIZE = 3;
const WELCOME_COOLDOWN_MS = 18000;
const WELCOME_DELAY_MIN_MS = 2400;
const WELCOME_DELAY_MAX_MS = 4400;
const SOCIAL_CHAT_COOLDOWN_MS = 11000;
const SOCIAL_GENERIC_REPLY_CHANCE = 0.35;
const SOCIAL_REPLY_DELAY_MIN_MS = 1900;
const SOCIAL_REPLY_DELAY_MAX_MS = 3900;
const SOCIAL_CANDLE_COOLDOWN_MS = 14000;
const SOCIAL_CANDLE_DELAY_MIN_MS = 2200;
const SOCIAL_CANDLE_DELAY_MAX_MS = 4200;

/** Waypoint corridor and task spatial constants */
const CROSSING_Z = -2.8;
const REAR_NARTHEX_Z = 24.4;
const MID_NAVE_SPLIT_Z = 12.5;
const CENTER_LANE_BASE_X = 0.64;
const CORRIDOR_LANE_BASE_X = 0.66;
const PORTAL_LANE_BASE_X = 0.58;
const KNEEL_APPROACH_Z = -6.0;
const SANCTUARY_CANDLE_APPROACH_Z = -6.1;
const EXTERIOR_BOUNDARY_Z = 32.2;
const COURTYARD_FAR_Z = 41.2;
const COURTYARD_MID_Z = 34.2;
const COURTYARD_GROTTO_PASS_Z = 34.5;
const NARTHEX_DOOR_Z = 30.8;
const TRANSEPT_BOUNDARY_X = 12.6;
const OUTER_AISLE_BOUNDARY_X = 6.5;
const FRONT_NAVE_Z = 1.2;
const FRONT_NAVE_BOUNDARY_X = 1.35;
const DEEP_SANCTUARY_Z = -5.2;

/** Task timing, coordinate ranges, and probabilities */
const RETRY_DECISION_DELAY_MS = 800;
const SIT_DURATION_MIN_MS = 16000;
const SIT_DURATION_MAX_MS = 34000;
const SIT_CHAT_CHANCE = 0.26;
const SIT_CHAT_DELAY_MIN_MS = 2500;
const SIT_CHAT_DELAY_MAX_MS = 6500;
const KNEEL_DURATION_MIN_MS = 14000;
const KNEEL_DURATION_MAX_MS = 27000;
const KNEEL_CHAT_CHANCE = 0.40;
const KNEEL_CHAT_DELAY_MIN_MS = 2200;
const KNEEL_CHAT_DELAY_MAX_MS = 5200;
const SANC_CANDLE_X_MIN = 5.15;
const SANC_CANDLE_X_MAX = 6.05;
const SANC_CANDLE_Z = -7.02;
const SANC_CANDLE_ROT_OFFSET = 0.16;
const CHAPEL_CANDLE_X_MIN = 14.55;
const CHAPEL_CANDLE_X_MAX = 15.05;
const CHAPEL_CANDLE_Z_MIN = -4.65;
const CHAPEL_CANDLE_Z_MAX = -4.15;
const CANDLE_STAY_MIN_MS = 7500;
const CANDLE_STAY_MAX_MS = 11500;
const CANDLE_LIGHT_DELAY_MS = 1400;
const SHRINE_X_MIN = 14.35;
const SHRINE_X_MAX = 15.15;
const SHRINE_Z_MIN = -3.45;
const SHRINE_Z_MAX = -2.15;
const SHRINE_STAY_MIN_MS = 8500;
const SHRINE_STAY_MAX_MS = 15000;
const SHRINE_CHAT_CHANCE = 0.36;
const SHRINE_CHAT_DELAY_MIN_MS = 1900;
const SHRINE_CHAT_DELAY_MAX_MS = 4200;
const BOARD_X_MIN = 7.85;
const BOARD_X_MAX = 8.55;
const BOARD_Z_MIN = -4.65;
const BOARD_Z_MAX = -4.15;
const BOARD_LOOK_X = 9.15;
const BOARD_LOOK_Z = -5.85;
const BOARD_STAY_MIN_MS = 7000;
const BOARD_STAY_MAX_MS = 12500;
const BOARD_CHAT_CHANCE = 0.35;
const BOARD_CHAT_DELAY_MIN_MS = 1800;
const BOARD_CHAT_DELAY_MAX_MS = 3800;
const STROLL_Z_MIN = 2.5;
const STROLL_Z_MAX = 22.0;
const STROLL_ROT_OFFSET = 0.45;
const STROLL_PRAY_CHANCE = 0.45;
const STROLL_STAY_MIN_MS = 6500;
const STROLL_STAY_MAX_MS = 12000;
const STROLL_CHAT_CHANCE = 0.32;
const STROLL_CHAT_DELAY_MIN_MS = 1600;
const STROLL_CHAT_DELAY_MAX_MS = 3600;
const PRAY_STAND_X_RANGE = 1.25;
const PRAY_STAND_FRONT_CHANCE = 0.72;
const PRAY_STAND_FRONT_Z_MIN = -4.2;
const PRAY_STAND_FRONT_Z_MAX = -1.8;
const PRAY_STAND_REAR_Z_MIN = 24.2;
const PRAY_STAND_REAR_Z_MAX = 26.2;
const PRAY_STAND_STAY_MIN_MS = 7000;
const PRAY_STAND_STAY_MAX_MS = 13000;
const GROTTO_X_MIN = 7.45;
const GROTTO_X_MAX = 8.45;
const GROTTO_Z_MIN = 38.9;
const GROTTO_Z_MAX = 43.5;
const GROTTO_LOOK_X = 11.75;
const GROTTO_LOOK_Z = 41.2;
const GROTTO_PRAY_CHANCE = 0.75;
const GROTTO_STAY_MIN_MS = 11000;
const GROTTO_STAY_MAX_MS = 19000;
const GROTTO_CHAT_CHANCE = 0.42;
const GROTTO_CHAT_DELAY_MIN_MS = 1800;
const GROTTO_CHAT_DELAY_MAX_MS = 4200;
const LEAVE_DOOR_X = 0.65;
const LEAVE_CHAT_CHANCE = 0.55;
const COIN_FLIP_CHANCE = 0.5;

/** Task decision weights and cooldowns */
const MASS_STAY_MIN_MS = 12000;
const MASS_STAY_MAX_MS = 22000;
const MASS_KNEEL_CHANCE = 0.25;
const PEW_STAND_PRAY_CHANCE = 0.22;
const PEW_STAND_PRAY_MIN_MS = 4500;
const PEW_STAND_PRAY_MAX_MS = 7500;
const DEFAULT_AMBIENT_BOTS = 14;
const MIN_AMBIENT_BOTS = 2;
const ROTATION_GLOBAL_COOLDOWN_MS = 58000;
const ROTATION_MIN_TENURE_MS = 45000;
const ROTATION_CHANCE = 0.25;
const CANDLE_GLOBAL_COOLDOWN_MS = 18000;
const WEIGHT_CANDLE_DEVOUT = 28;
const WEIGHT_CANDLE_STD = 20;
const WEIGHT_KNEEL_DEVOUT = 25;
const WEIGHT_KNEEL_STD = 17;
const WEIGHT_SIT_REPEAT = 12;
const WEIGHT_SIT_FRESH = 28;
const WEIGHT_SHRINE_DEVOUT = 20;
const WEIGHT_SHRINE_STD = 14;
const WEIGHT_STROLL_PILGRIM = 22;
const WEIGHT_STROLL_STD = 14;
const WEIGHT_PRAY_STAND = 13;
const WEIGHT_GROTTO_HIGH = 22;
const WEIGHT_GROTTO_STD = 16;

/** Spawning, rotation, and physics loop constants */
const STAGGER_MODULO = 5;
const STAGGER_CENTER_OFFSET = 2;
const LANE_OFFSET_STEP = 0.09;
const DEFAULT_START_Z = 29.6;
const DEFAULT_WALK_SPEED = 1.68;
const INITIAL_DECISION_MIN_MS = 2500;
const INITIAL_DECISION_MAX_MS = 14000;
const DOOR_START_X_MIN = 0.24;
const DOOR_START_X_MAX = 0.85;
const DOOR_START_Z_MIN = 29.4;
const DOOR_START_Z_MAX = 30.8;
const DOOR_TARGET_Z_MIN = 25.2;
const DOOR_TARGET_Z_MAX = 26.8;
const DOOR_REV_MIN_MS = 1800;
const DOOR_REV_MAX_MS = 3000;
const DOOR_CHAT_CHANCE = 0.55;
const DOOR_CHAT_DELAY_MS = 900;
const BOOT_PEW_MIN_MS = 3500;
const BOOT_PEW_MAX_MS = 16000;
const BOOT_KNEEL_MIN_MS = 4000;
const BOOT_KNEEL_MAX_MS = 15000;
const BOOT_AISLE_Z_MIN = 14.5;
const BOOT_AISLE_Z_MAX = 25.5;
const BOOT_AISLE_MIN_MS = 600;
const BOOT_AISLE_MAX_MS = 2400;
const BOOT_SHRINE_X = 14.6;
const BOOT_SHRINE_MIN_MS = 2400;
const BOOT_SHRINE_MAX_MS = 6800;
const ROTATION_RESPAWN_MIN_MS = 3200;
const ROTATION_RESPAWN_MAX_MS = 5800;
const ROTATION_STAGGER_MAX = 9;
const PHYSICS_TICK_MS = 100;
const DT_MAX_SEC = 0.25;
const DT_MIN_SEC = 0.02;
const MS_PER_SEC = 1000;
const MASS_GATHER_BASE_MS = 500;
const MASS_GATHER_STEP_MS = 650;
const MASS_RESP_DELAY_MIN_MS = 2400;
const MASS_RESP_DELAY_MAX_MS = 5200;
const WP_REACH_MIN_DIST = 0.07;
const WP_ROT_MIN_DIST = 0.01;
const AMBIENT_CHAT_INTERVAL_MS = 14000;
const AMBIENT_CHAT_IDLE_MIN_MS = 20000;
const AMBIENT_PRAYER_POOL_CHANCE = 0.68;

module.exports = {
  AI_PROFILES, ALTAR_KNEEL_SLOTS, CHAT_ENTRANCE_LINES, CHAT_PRAYER_LINES, CHAT_ADMIRE_LINES,
  CANDLE_PRAYER_NOTES, CHAT_FAREWELL_LINES, SANCTUARY_STEP_Z, SANCTUARY_STEP_RUN,
  SANCTUARY_STEP_RISE, SANCTUARY_TOP_ELEVATION, PEW_NUM_ROWS, PEW_SEATS_PER_ROW, PEW_TOTAL_SEATS,
  PEW_FIRST_ROW_Z, PEW_ROW_SPACING, PEW_LEFT_INNER_END, PEW_RIGHT_INNER_END, PEW_LEFT_OUTER_END,
  PEW_INNER_BASE_X, PEW_INNER_COL_STEP, PEW_INNER_AISLE_X, PEW_OUTER_BASE_X, PEW_OUTER_COL_STEP,
  PEW_OUTER_AISLE_X, PEW_SEAT_Z_OFFSET, PEW_WALKWAY_Z_OFFSET, PEW_FRONT_MAX_ROW, PEW_STD_MAX_ROW,
  PEW_INNER_MAX_COL, PEW_WEIGHT_OUTER_FRONT, PEW_WEIGHT_OUTER_STD, PEW_WEIGHT_INNER,
  PEW_NEIGHBOR_PENALTY, PEW_FALLBACK_SEAT, COORD_PRECISION, MAX_BOT_CHAT_LEN,
  GLOBAL_CHAT_COOLDOWN_MS, BOT_ID_HEX_BYTES, DEFAULT_TOTAL_CANDLES, CANDLES_PER_STAND,
  MAX_STAND_INDEX, HOLD_CANDLE_DURATION_MS, RECENT_CANDLE_MAX, RECENT_PHRASE_MAX,
  RECENT_ADMIRE_MAX, RECENT_ENTRANCE_MAX, RECENT_FAREWELL_MAX, DEFAULT_ANTI_REPEAT_MAX,
  NEARBY_RESPONDER_POOL_SIZE, WELCOME_COOLDOWN_MS, WELCOME_DELAY_MIN_MS, WELCOME_DELAY_MAX_MS,
  SOCIAL_CHAT_COOLDOWN_MS, SOCIAL_GENERIC_REPLY_CHANCE, SOCIAL_REPLY_DELAY_MIN_MS,
  SOCIAL_REPLY_DELAY_MAX_MS, SOCIAL_CANDLE_COOLDOWN_MS, SOCIAL_CANDLE_DELAY_MIN_MS,
  SOCIAL_CANDLE_DELAY_MAX_MS, CROSSING_Z, REAR_NARTHEX_Z, MID_NAVE_SPLIT_Z, CENTER_LANE_BASE_X,
  CORRIDOR_LANE_BASE_X, PORTAL_LANE_BASE_X, KNEEL_APPROACH_Z, SANCTUARY_CANDLE_APPROACH_Z,
  EXTERIOR_BOUNDARY_Z, COURTYARD_FAR_Z, COURTYARD_MID_Z, COURTYARD_GROTTO_PASS_Z, NARTHEX_DOOR_Z,
  TRANSEPT_BOUNDARY_X, OUTER_AISLE_BOUNDARY_X, FRONT_NAVE_Z, FRONT_NAVE_BOUNDARY_X,
  DEEP_SANCTUARY_Z, RETRY_DECISION_DELAY_MS, SIT_DURATION_MIN_MS, SIT_DURATION_MAX_MS,
  SIT_CHAT_CHANCE, SIT_CHAT_DELAY_MIN_MS, SIT_CHAT_DELAY_MAX_MS, KNEEL_DURATION_MIN_MS,
  KNEEL_DURATION_MAX_MS, KNEEL_CHAT_CHANCE, KNEEL_CHAT_DELAY_MIN_MS, KNEEL_CHAT_DELAY_MAX_MS,
  SANC_CANDLE_X_MIN, SANC_CANDLE_X_MAX, SANC_CANDLE_Z, SANC_CANDLE_ROT_OFFSET,
  CHAPEL_CANDLE_X_MIN, CHAPEL_CANDLE_X_MAX, CHAPEL_CANDLE_Z_MIN, CHAPEL_CANDLE_Z_MAX,
  CANDLE_STAY_MIN_MS, CANDLE_STAY_MAX_MS, CANDLE_LIGHT_DELAY_MS, SHRINE_X_MIN, SHRINE_X_MAX,
  SHRINE_Z_MIN, SHRINE_Z_MAX, SHRINE_STAY_MIN_MS, SHRINE_STAY_MAX_MS, SHRINE_CHAT_CHANCE,
  SHRINE_CHAT_DELAY_MIN_MS, SHRINE_CHAT_DELAY_MAX_MS, BOARD_X_MIN, BOARD_X_MAX, BOARD_Z_MIN,
  BOARD_Z_MAX, BOARD_LOOK_X, BOARD_LOOK_Z, BOARD_STAY_MIN_MS, BOARD_STAY_MAX_MS,
  BOARD_CHAT_CHANCE, BOARD_CHAT_DELAY_MIN_MS, BOARD_CHAT_DELAY_MAX_MS, STROLL_Z_MIN,
  STROLL_Z_MAX, STROLL_ROT_OFFSET, STROLL_PRAY_CHANCE, STROLL_STAY_MIN_MS, STROLL_STAY_MAX_MS,
  STROLL_CHAT_CHANCE, STROLL_CHAT_DELAY_MIN_MS, STROLL_CHAT_DELAY_MAX_MS, PRAY_STAND_X_RANGE,
  PRAY_STAND_FRONT_CHANCE, PRAY_STAND_FRONT_Z_MIN, PRAY_STAND_FRONT_Z_MAX,
  PRAY_STAND_REAR_Z_MIN, PRAY_STAND_REAR_Z_MAX, PRAY_STAND_STAY_MIN_MS, PRAY_STAND_STAY_MAX_MS,
  GROTTO_X_MIN, GROTTO_X_MAX, GROTTO_Z_MIN, GROTTO_Z_MAX, GROTTO_LOOK_X, GROTTO_LOOK_Z,
  GROTTO_PRAY_CHANCE, GROTTO_STAY_MIN_MS, GROTTO_STAY_MAX_MS, GROTTO_CHAT_CHANCE,
  GROTTO_CHAT_DELAY_MIN_MS, GROTTO_CHAT_DELAY_MAX_MS, LEAVE_DOOR_X, LEAVE_CHAT_CHANCE,
  COIN_FLIP_CHANCE, MASS_STAY_MIN_MS, MASS_STAY_MAX_MS, MASS_KNEEL_CHANCE,
  PEW_STAND_PRAY_CHANCE, PEW_STAND_PRAY_MIN_MS, PEW_STAND_PRAY_MAX_MS, DEFAULT_AMBIENT_BOTS,
  MIN_AMBIENT_BOTS, ROTATION_GLOBAL_COOLDOWN_MS, ROTATION_MIN_TENURE_MS, ROTATION_CHANCE,
  CANDLE_GLOBAL_COOLDOWN_MS, WEIGHT_CANDLE_DEVOUT, WEIGHT_CANDLE_STD, WEIGHT_KNEEL_DEVOUT,
  WEIGHT_KNEEL_STD, WEIGHT_SIT_REPEAT, WEIGHT_SIT_FRESH, WEIGHT_SHRINE_DEVOUT, WEIGHT_SHRINE_STD,
  WEIGHT_STROLL_PILGRIM, WEIGHT_STROLL_STD, WEIGHT_PRAY_STAND, WEIGHT_GROTTO_HIGH,
  WEIGHT_GROTTO_STD, STAGGER_MODULO, STAGGER_CENTER_OFFSET, LANE_OFFSET_STEP, DEFAULT_START_Z,
  DEFAULT_WALK_SPEED, INITIAL_DECISION_MIN_MS, INITIAL_DECISION_MAX_MS, DOOR_START_X_MIN,
  DOOR_START_X_MAX, DOOR_START_Z_MIN, DOOR_START_Z_MAX, DOOR_TARGET_Z_MIN, DOOR_TARGET_Z_MAX,
  DOOR_REV_MIN_MS, DOOR_REV_MAX_MS, DOOR_CHAT_CHANCE, DOOR_CHAT_DELAY_MS, BOOT_PEW_MIN_MS,
  BOOT_PEW_MAX_MS, BOOT_KNEEL_MIN_MS, BOOT_KNEEL_MAX_MS, BOOT_AISLE_Z_MIN, BOOT_AISLE_Z_MAX,
  BOOT_AISLE_MIN_MS, BOOT_AISLE_MAX_MS, BOOT_SHRINE_X, BOOT_SHRINE_MIN_MS, BOOT_SHRINE_MAX_MS,
  ROTATION_RESPAWN_MIN_MS, ROTATION_RESPAWN_MAX_MS, ROTATION_STAGGER_MAX, PHYSICS_TICK_MS,
  DT_MAX_SEC, DT_MIN_SEC, MS_PER_SEC, MASS_GATHER_BASE_MS, MASS_GATHER_STEP_MS,
  MASS_RESP_DELAY_MIN_MS, MASS_RESP_DELAY_MAX_MS, WP_REACH_MIN_DIST, WP_ROT_MIN_DIST,
  AMBIENT_CHAT_INTERVAL_MS, AMBIENT_CHAT_IDLE_MIN_MS, AMBIENT_PRAYER_POOL_CHANCE
};
