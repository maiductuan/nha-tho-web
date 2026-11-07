/**
 * Central configuration constants, directory paths, regular expressions,
 * capacity limits, rate-limit windows, HTTP status codes, and default church settings.
 *
 * Organization:
 * 1. Workspace and filesystem directory paths
 * 2. Audio, QR, and image validation regular expressions
 * 3. Room capacity, pew seats, candle stands, and movement batching
 * 4. Browser identity cookies and cache TTLs
 * 5. Rate-limiting windows, cooldowns, and Holy Mass step timing
 * 6. Default church settings and 3D world coordinates
 *
 * @module src/config/server-constants
 */
'use strict';

const path = require('path');
const { DATA_DIR } = require('../infra/db');

/**
 * Root directory of the application workspace and default HTTP port.
 * Allows overriding the TCP port via the PORT environment variable.
 */
const ROOT_DIR = path.resolve(__dirname, '../..');
const DEFAULT_PORT = 3889;
const HOST = process.env.HOST || '0.0.0.0';
const UPLOADED_DONATION_QR_PREFIX = 'custom_donation_qr';
const PORT =
  process.env.PORT !== undefined && String(process.env.PORT).trim() !== ''
    ? Number(process.env.PORT)
    : DEFAULT_PORT;

/**
 * Filesystem directories for static assets, admin views, uploads, and music.
 * User-uploaded assets are stored inside `DATA_DIR/public_assets`.
 */
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const VENDOR_THREE_DIR = path.join(ROOT_DIR, 'node_modules', 'three');
const ADMIN_VIEWS_DIR = path.join(ROOT_DIR, 'admin_views');
const PUBLIC_ASSETS_DIR = path.join(DATA_DIR, 'public_assets');
const GOOD_DEEDS_DIR = path.join(PUBLIC_ASSETS_DIR, 'good_deeds');
const MUSIC_DIR = path.join(PUBLIC_DIR, 'music');
const TRACKS_JSON_PATH = path.join(MUSIC_DIR, 'tracks.json');

/** Allowed file extensions and filename validation regular expressions */
const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.ogg', '.wav', '.m4a']);
const ALLOWED_QR_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const QR_IMAGE_EXT_LIST = ['.png', '.jpg', '.jpeg', '.webp'];
const GOOD_DEED_FILENAME_RE = /^deed_[a-z0-9_]+\.(png|jpg|jpeg|webp)$/i;
const CUSTOM_QR_FILENAME_RE = /^custom_donation_qr\.(png|jpg|jpeg|webp)$/;
const SAFE_TRACK_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(mp3|ogg|wav|m4a)$/i;

/** Instrumental background tracks allowed as continuous ambient church music */
const DEFAULT_AMBIENT_TRACK = '01-ave-maria-hoa-tau.mp3';
const INSTRUMENTAL_BG_TRACKS = new Set([
  DEFAULT_AMBIENT_TRACK,
  '04-amazing-grace-dan-organ.ogg',
  '06-banh-thien-than-panis-angelicus.ogg'
]);

/** Content-Type regex eligible for streaming Brotli/Gzip HTTP compression */
const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(text\/|application\/(javascript|ecmascript|x-javascript|json|manifest\+json|xml|xhtml\+xml)|image\/svg\+xml)/i;

/** Anti-spam URL/domain detector for public chat, donations, and good deeds */
const SPAM_LINK_REGEX =
  /(https?:\/\/|www\.|[a-z0-9-]{2,}\.(com|net|org|vn|io|me|xyz|info|biz|bet|club|vip|top|online|site|shop|app)\b)/i;

/** Allowed 3D parishioner body types and animation poses */
const ALLOWED_BODY_TYPES = new Set([
  'balanced',
  'tall_slim',
  'petite',
  'athletic',
  'youth',
  'elder'
]);
const ALLOWED_PLAYER_POSES = new Set([
  'standing',
  'walking',
  'seated',
  'kneeling_altar',
  'kneeling_vip',
  'praying'
]);

/** Good-deed wall validation and storage limits */
const GOOD_DEED_MAX_STORY_LEN = 200;
const GOOD_DEED_MIN_STORY_LEN = 8;
const GOOD_DEED_MAX_WORD_LEN = 30;
const GOOD_DEED_PUBLIC_LIMIT = 24;
const GOOD_DEED_ADMIN_DEFAULT_LIMIT = 120;
const GOOD_DEED_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MIN_UPLOAD_FILE_BYTES = 256;
const MIN_QR_IMAGE_BYTES = 128;

/** Cathedral room capacity, candle stands, pew seats, and movement batching */
const TOTAL_CANDLES = 72;
const TOTAL_PEW_SEATS = 336;
const TOTAL_KNEEL_SLOTS = 15;
const MAX_WAITING_QUEUE_SIZE = 300;
const MOVE_BATCH_INTERVAL_MS = 80;
const MIN_MOVE_BROADCAST_GAP_MS = 45;
const MIN_MOVE_RETRY_WAIT_MS = 8;
const INITIAL_LIT_CANDLE_INDICES = [2, 3, 20, 21, 38, 39, 56, 57];

/** Browser identity cookie, user session cookie, and music playlist cache keys/TTLs */
const BROWSER_UID_COOKIE_NAME = 'nha_tho_browser_uid';
const BROWSER_UID_COOKIE_MAX_AGE_SEC = 31536000;
const USER_SESSION_COOKIE_NAME = 'nha_tho_user_sid';
const USER_SESSION_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60;
const MUSIC_PLAYLIST_CACHE_KEY = 'music:playlist';
const MUSIC_MEM_CACHE_TTL_MS = 60000;
const MUSIC_REDIS_CACHE_TTL_SEC = 120;

/** HTTP compression, Socket.IO buffer, and snapshot coalescing parameters */
const SOCKET_MAX_HTTP_BUFFER_SIZE = 32 * 1024;
const HTTP_COMPRESSION_MIN_BYTES = 1024;
const BROTLI_QUALITY_LEVEL = 4;
const GZIP_COMPRESSION_LEVEL = 6;
const HEALTH_PROBE_CACHE_TTL_MS = 1500;
const PUBLIC_SNAPSHOT_CACHE_TTL_MS = 180;
const RECENT_CHATS_SNAPSHOT_LIMIT = 45;
const TOP_DONATIONS_SNAPSHOT_LIMIT = 25;
const RECENT_DONATIONS_SNAPSHOT_LIMIT = 40;
const RECENT_EVENTS_MAX_LEN = 60;
const ADMIN_SNAPSHOT_EVENTS_LIMIT = 30;

/** Honor board donation validation bounds and cooldowns */
const DONATION_MIN_AMOUNT_VND = 1000;
const DONATION_MAX_AMOUNT_VND = 500000000;
const DONATION_MIN_MSG_LEN = 30;
const DONATION_MAX_MSG_LEN = 120;
const DONATION_DEFAULT_MAX_MSG_LEN = 80;
const DONATION_MAX_WORD_LEN = 28;
const DONATION_CLIENT_MAX_PENDING = 4;
const DONATION_ACTOR_COOLDOWN_MS = 18000;
const DONATION_IP_COOLDOWN_MS = 15000;

/** Chat, candle lighting, traffic metrics, and disconnect grace intervals */
const CANDLE_ACTOR_COOLDOWN_MS = 1800;
const CANDLE_COOKIE_IP_COOLDOWN_MS = 900;
const CANDLE_HOLD_DURATION_MS = 8000;
const CHAT_COOKIE_IP_MAX_COOLDOWN_MS = 450;
const CHAT_MAX_MSG_LEN = 240;
const CANDLE_PRAYER_MAX_LEN = 140;
const TRAFFIC_FLUSH_DEBOUNCE_MS = 2000;
const TRAFFIC_PERIODIC_FLUSH_MS = 30000;
const TRAFFIC_PRUNE_INTERVAL_MS = 3600000;
const TRAFFIC_RETENTION_DAYS = 35;
const ADMIN_STATS_DEBOUNCE_MS = 220;
const PUBLIC_STATS_DEBOUNCE_MS = 100;
const QUEUE_DISCONNECT_GRACE_MS = 5000;
const PLAYER_DISCONNECT_GRACE_MS = 2500;
const SYNC_REQUEST_THROTTLE_MS = 900;
const SHUTDOWN_FORCE_EXIT_MS = 6000;

/** Neural TTS rate-limiting and liturgical corpus bounds */
const TTS_RATE_WINDOW_MS = 10000;
const TTS_RATE_MAX_REQUESTS = 65;
const BOUNDED_MAP_MAX_ENTRIES = 4000;
const DONATION_COOLDOWN_MAP_MAX = 2000;
const TTS_MAX_TEXT_LEN = 2600;
const DYNAMIC_TTS_CORPUS_MAX_SIZE = 300;

/** Holy Mass step timing and pre-Mass announcement windows */
const MASS_TAIL_PAUSE_MS = 1550;
const MASS_MIN_EXACT_DURATION_MS = 5500;
const MASS_MIN_STEP_DURATION_MS = 6500;
const MASS_DEFAULT_STEP_DURATION_MS = 28000;
const MASS_POST_HYMN_MIN_DELAY_MS = 1800;
const MASS_DEFAULT_POST_HYMN_DELAY_MS = 450;
const MASS_REFINED_REMAINING_MIN_MS = 900;
const MASS_REFINED_DIFF_THRESHOLD_MS = 350;
const MASS_COUNTDOWN_5M_UPPER_MS = 300000;
const MASS_COUNTDOWN_5M_LOWER_MS = 285000;
const MASS_COUNTDOWN_1M_UPPER_MS = 60000;
const MASS_COUNTDOWN_1M_LOWER_MS = 45000;
const MASS_AUTO_TRIGGER_UPPER_MS = 600;
const MASS_AUTO_TRIGGER_LOWER_MS = -3500;
const MASS_SCHEDULE_5M_SKIP_SEC = 315;
const MASS_SCHEDULE_1M_SKIP_SEC = 75;

/**
 * Standard HTTP status codes used across public and admin REST routes.
 * Avoids magic numbers in Express route handlers.
 */
const HTTP_STATUS = {
  OK: 200,
  PARTIAL_CONTENT: 206,
  NOT_MODIFIED: 304,
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RANGE_NOT_SATISFIABLE: 416,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503
};

/**
 * Default church configuration settings applied on initial boot
 * and used as fallback values when sanitizing partial updates.
 */
const DEFAULT_SETTINGS = {
  churchTitle: 'NHÀ THỜ BÌNH AN',
  welcomeNotice: 'Chào mừng bạn bước vào Nhà Thờ Online 3D — Chúc bạn cùng gia đình luôn bình an!',
  timeOverrideMode: 'auto',
  audioEnabled: true,
  musicMode: 'mp3',
  currentTrackFile: DEFAULT_AMBIENT_TRACK,
  musicShuffle: false,
  musicVolume: 0.28,
  bellVolume: 0.65,
  ttsEnabled: true,
  ttsVolume: 0.88,
  chatCooldownMs: 650,
  maxRealPlayers: 100,
  ambientBotsEnabled: true,
  ambientBotsCount: 14,
  massScheduleEnabled: true,
  massScheduleMode: 'fixed',
  massTimes: '05:30, 17:30, 20:00',
  massIntervalMinutes: 30,
  massIntervalAllDay: true,
  massIntervalStart: '05:00',
  massIntervalEnd: '22:30',
  massTitle: 'THÁNH LỄ CẦU BÌNH AN',
  massPriestName: 'Cha Giuse',
  massPace: 'standard',
  massShowCountdownBanner: true,
  massVoiceEnabled: true,
  massPriestVoiceStyle: 'warm_baritone',
  massLiturgySetMode: 'random',
  donationEnabled: true,
  donationAutoApprove: false,
  donationShowAmount: true,
  donationMaxMsgLen: 80,
  donationBankId: 'MB',
  donationBankName: 'MB Bank',
  donationAccountNo: '',
  donationAccountName: 'NHA THO BINH AN',
  donationTransferPrefix: 'CONGICH',
  donationCustomQrFile: '',
  donationCustomQrUpdatedAt: 0,
  donationTitleLeft: 'BẢNG VÀNG TOP CÔNG ÍCH',
  donationTitleRight: 'CÔNG ÍCH GẦN ĐÂY'
};

/** Raw [x, y, z, tier] definitions for the 15 sanctuary & altar kneeling slots */
const RAW_KNEEL_SLOT_TUPLES = [
  [0.0, 0.98, -8.7, 'vip'],
  [-2.1, 0.98, -8.7, 'vip'],
  [2.1, 0.98, -8.7, 'vip'],
  [-0.95, 0.33, -7.31, 'altar'],
  [0.95, 0.33, -7.31, 'altar'],
  [-2.05, 0.33, -7.31, 'altar'],
  [2.05, 0.33, -7.31, 'altar'],
  [-3.15, 0.33, -7.31, 'altar'],
  [3.15, 0.33, -7.31, 'altar'],
  [-4.25, 0.33, -7.31, 'altar'],
  [4.25, 0.33, -7.31, 'altar'],
  [-5.35, 0.33, -7.31, 'altar'],
  [5.35, 0.33, -7.31, 'altar'],
  [-6.45, 0.33, -7.31, 'altar'],
  [6.45, 0.33, -7.31, 'altar']
];

/** World coordinates for the 15 sanctuary & altar kneeling slots */
const KNEEL_SLOT_WORLD_COORDS = RAW_KNEEL_SLOT_TUPLES.map(([x, y, z, tier], slotIndex) => ({
  slotIndex,
  x,
  y,
  z,
  tier
}));

module.exports = {
  ROOT_DIR, DEFAULT_PORT, HOST, UPLOADED_DONATION_QR_PREFIX, PORT, PUBLIC_DIR, VENDOR_THREE_DIR, ADMIN_VIEWS_DIR,
  PUBLIC_ASSETS_DIR, GOOD_DEEDS_DIR, MUSIC_DIR, TRACKS_JSON_PATH,
  ALLOWED_AUDIO_EXTS, ALLOWED_QR_IMAGE_EXTS, QR_IMAGE_EXT_LIST,
  GOOD_DEED_FILENAME_RE, CUSTOM_QR_FILENAME_RE, SAFE_TRACK_FILENAME_RE,
  INSTRUMENTAL_BG_TRACKS, DEFAULT_AMBIENT_TRACK, COMPRESSIBLE_CONTENT_TYPE_RE,
  SPAM_LINK_REGEX, ALLOWED_BODY_TYPES, ALLOWED_PLAYER_POSES,
  GOOD_DEED_MAX_STORY_LEN, GOOD_DEED_MIN_STORY_LEN, GOOD_DEED_MAX_WORD_LEN,
  GOOD_DEED_PUBLIC_LIMIT, GOOD_DEED_ADMIN_DEFAULT_LIMIT, GOOD_DEED_MAX_IMAGE_BYTES,
  MIN_UPLOAD_FILE_BYTES, MIN_QR_IMAGE_BYTES, TOTAL_CANDLES, TOTAL_PEW_SEATS,
  TOTAL_KNEEL_SLOTS, MAX_WAITING_QUEUE_SIZE, MOVE_BATCH_INTERVAL_MS,
  MIN_MOVE_BROADCAST_GAP_MS, MIN_MOVE_RETRY_WAIT_MS, BROWSER_UID_COOKIE_NAME,
  BROWSER_UID_COOKIE_MAX_AGE_SEC, USER_SESSION_COOKIE_NAME, USER_SESSION_COOKIE_MAX_AGE_SEC,
  MUSIC_PLAYLIST_CACHE_KEY, MUSIC_MEM_CACHE_TTL_MS,
  MUSIC_REDIS_CACHE_TTL_SEC, INITIAL_LIT_CANDLE_INDICES, SOCKET_MAX_HTTP_BUFFER_SIZE,
  HTTP_COMPRESSION_MIN_BYTES, BROTLI_QUALITY_LEVEL, GZIP_COMPRESSION_LEVEL,
  HEALTH_PROBE_CACHE_TTL_MS, PUBLIC_SNAPSHOT_CACHE_TTL_MS, RECENT_CHATS_SNAPSHOT_LIMIT,
  TOP_DONATIONS_SNAPSHOT_LIMIT, RECENT_DONATIONS_SNAPSHOT_LIMIT, RECENT_EVENTS_MAX_LEN,
  ADMIN_SNAPSHOT_EVENTS_LIMIT, DONATION_MIN_AMOUNT_VND, DONATION_MAX_AMOUNT_VND,
  DONATION_MIN_MSG_LEN, DONATION_MAX_MSG_LEN, DONATION_DEFAULT_MAX_MSG_LEN,
  DONATION_MAX_WORD_LEN, DONATION_CLIENT_MAX_PENDING, DONATION_ACTOR_COOLDOWN_MS,
  DONATION_IP_COOLDOWN_MS, CANDLE_ACTOR_COOLDOWN_MS, CANDLE_COOKIE_IP_COOLDOWN_MS,
  CANDLE_HOLD_DURATION_MS, CHAT_COOKIE_IP_MAX_COOLDOWN_MS, CHAT_MAX_MSG_LEN,
  CANDLE_PRAYER_MAX_LEN, TRAFFIC_FLUSH_DEBOUNCE_MS, TRAFFIC_PERIODIC_FLUSH_MS,
  TRAFFIC_PRUNE_INTERVAL_MS, TRAFFIC_RETENTION_DAYS, ADMIN_STATS_DEBOUNCE_MS,
  PUBLIC_STATS_DEBOUNCE_MS, QUEUE_DISCONNECT_GRACE_MS, PLAYER_DISCONNECT_GRACE_MS,
  SYNC_REQUEST_THROTTLE_MS, SHUTDOWN_FORCE_EXIT_MS, TTS_RATE_WINDOW_MS,
  TTS_RATE_MAX_REQUESTS, BOUNDED_MAP_MAX_ENTRIES, DONATION_COOLDOWN_MAP_MAX,
  TTS_MAX_TEXT_LEN, DYNAMIC_TTS_CORPUS_MAX_SIZE, MASS_TAIL_PAUSE_MS,
  MASS_MIN_EXACT_DURATION_MS, MASS_MIN_STEP_DURATION_MS, MASS_DEFAULT_STEP_DURATION_MS,
  MASS_POST_HYMN_MIN_DELAY_MS, MASS_DEFAULT_POST_HYMN_DELAY_MS,
  MASS_REFINED_REMAINING_MIN_MS, MASS_REFINED_DIFF_THRESHOLD_MS,
  MASS_COUNTDOWN_5M_UPPER_MS, MASS_COUNTDOWN_5M_LOWER_MS,
  MASS_COUNTDOWN_1M_UPPER_MS, MASS_COUNTDOWN_1M_LOWER_MS,
  MASS_AUTO_TRIGGER_UPPER_MS, MASS_AUTO_TRIGGER_LOWER_MS,
  MASS_SCHEDULE_5M_SKIP_SEC, MASS_SCHEDULE_1M_SKIP_SEC,
  HTTP_STATUS, DEFAULT_SETTINGS, KNEEL_SLOT_WORLD_COORDS
};
