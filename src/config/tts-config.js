/**
 * Configuration constants, Vietnamese Catholic phonetic rules, voice presets,
 * MPEG frame lookup tables, and cache quotas for the Neural TTS & Choir Mixer engine.
 *
 * @module src/config/tts-config
 */
'use strict';

const path = require('path');
const { resolveSafeChildPath } = require('../utils/path-security');

const BASE_DATA_DIR = path.resolve(
  process.env.NHA_THO_DATA_DIR || path.join(__dirname, '..', '..', 'data')
);

/** Persistent disk cache directory for synthesized MP3 files */
const TTS_CACHE_DIR = resolveSafeChildPath(BASE_DATA_DIR, 'tts_cache');

/** Cache version markers for single-voice and 6-voice choir syntheses */
const ENGINE_CACHE_VER = 'v4_natural_human_vi';
const CONGREGATION_CHOIR_VER = 'v5_choir6_stereo_vi';

/** SHA-256 hex prefix length used for deterministic cache file keys */
const CACHE_HASH_HEX_LEN = 40;

/** Maximum character length for a single TTS synthesis request */
const MAX_SPOKEN_TEXT_LEN = 2600;

/** Memory and disk cache quota constants */
const MAX_DURATION_CACHE_ENTRIES = 2000;
const MAX_TTS_DISK_CACHE_BYTES = 350 * 1024 * 1024;
const MAX_TTS_DISK_FILES = 1500;
const PRUNE_WRITE_INTERVAL = 20;
const MAX_TTS_LRU_BYTES = 32 * 1024 * 1024;
const MAX_TTS_LRU_ITEMS = 96;
const MIN_LRU_BUF_BYTES = 256;
const MAX_LRU_BUF_BYTES = 2 * 1024 * 1024;
const MIN_VALID_MP3_BYTES = 512;

/** Redis L1 cache TTLs in seconds */
const REDIS_TTS_TTL_SEC = 86400;
const REDIS_FALLBACK_TTL_SEC = 7200;

/** Concurrency limits and external process timeouts */
const SINGLE_VOICE_CONCURRENCY = 3;
const CHOIR_VOICE_CONCURRENCY = 1;
const FFMPEG_CONCURRENCY = 2;
const EDGE_TTS_TIMEOUT_MS = 16000;
const FFMPEG_TIMEOUT_MS = 15000;
const FFMPEG_MAX_BUFFER_BYTES = 20 * 1024 * 1024;
const GOOGLE_TTS_TIMEOUT_MS = 12000;
const GOOGLE_CHUNK_MAX_LEN = 165;

/** Pre-warmer queue configuration */
const MAX_PREWARM_QUEUE_SIZE = 250;
const BOOT_PREWARM_DELAY_MS = 2000;

/** Dialogue timeline playback constants (in milliseconds) */
const DEFAULT_POST_HYMN_DELAY_MS = 450;
const DEFAULT_TAIL_PAUSE_MS = 1550;
const PER_TURN_OVERHEAD_MS = 55;
const MIN_INITIAL_WAIT_MS = 250;
const MIN_TAIL_PAUSE_MS = 600;
const MIN_DIALOGUE_TOTAL_MS = 5500;
const DIFFERENT_ROLE_PAUSE_MS = 360;
const SAME_ROLE_PAUSE_MS = 480;

/** Celebrant Priest voice style presets */
const PRIEST_VOICE_STYLES = {
  warm_baritone: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-8%',
    pitch: '-4Hz',
    label: 'Cha Nam Minh — Trầm ấm, trang nghiêm (Khuyên dùng)'
  },
  elder_pastor: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-12%',
    pitch: '-8Hz',
    label: 'Cha Chánh Xứ — Trầm sâu, hiền từ, chậm rãi'
  },
  bright_clear: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-5%',
    pitch: '+0Hz',
    label: 'Cha Trẻ — Vang sáng, dõng dạc, rõ chữ'
  }
};

/** 6 distinct Vietnamese parishioner voices for stereo congregation choir mixing */
const CONGREGATION_CHOIR_VOICES = [
  { id: 'f_lead', voice: 'vi-VN-HoaiMyNeural', rate: '-5%', pitch: '+0Hz', delayMs: 0, gainL: 0.58, gainR: 0.30 },
  { id: 'm_adult', voice: 'vi-VN-NamMinhNeural', rate: '-4%', pitch: '-1Hz', delayMs: 18, gainL: 0.30, gainR: 0.58 },
  { id: 'f_young', voice: 'vi-VN-HoaiMyNeural', rate: '-4%', pitch: '+7Hz', delayMs: 34, gainL: 0.42, gainR: 0.14 },
  { id: 'm_elder', voice: 'vi-VN-NamMinhNeural', rate: '-5%', pitch: '-8Hz', delayMs: 46, gainL: 0.14, gainR: 0.42 },
  { id: 'f_alto', voice: 'vi-VN-HoaiMyNeural', rate: '-6%', pitch: '-5Hz', delayMs: 25, gainL: 0.32, gainR: 0.32 },
  { id: 'm_young', voice: 'vi-VN-NamMinhNeural', rate: '-3%', pitch: '+4Hz', delayMs: 39, gainL: 0.24, gainR: 0.34 }
];

/**
 * Phonetic normalizer rules so Vietnamese Neural TTS pronounces Catholic terms,
 * Biblical book names, Saints, and Latin liturgical responses naturally
 * without switching to an English phonemic model.
 */
const CATHOLIC_VI_PHONETIC_RULES = [
  // Core Christological & Marian titles
  [/(?<![\p{L}])(?:Giê-?su|Jê-?sus|Jesus)(?![\p{L}])/giu, 'Giê su'],
  [/(?<![\p{L}])(?:Ki-?tô|Christus|Christ)(?![\p{L}])/giu, 'Ki tô'],
  [/(?<![\p{L}])(?:Ma-?ri-?a|Mary)(?![\p{L}])/giu, 'Ma ri a'],
  [/(?<![\p{L}])(?:Giu-?se|Joseph)(?![\p{L}])/giu, 'Giu se'],
  // Apostles, Evangelists & Prophets
  [/(?<![\p{L}])(?:Phao-?lô|Paul)(?![\p{L}])/giu, 'Phao lô'],
  [/(?<![\p{L}])(?:Phê-?rô|Peter)(?![\p{L}])/giu, 'Phê rô'],
  [/(?<![\p{L}])(?:Gio-?an|John)(?![\p{L}])/giu, 'Gio an'],
  [/(?<![\p{L}])(?:Mát-?thêu|Mat-?thêu|Mattheu|Matthew)(?![\p{L}])/giu, 'Mát thêu'],
  [/(?<![\p{L}])(?:Mác-?cô|Máccô|Marco)(?![\p{L}])/giu, 'Mác cô'],
  [/(?<![\p{L}])(?:Lu-?ca|Luke)(?![\p{L}])/giu, 'Lu ca'],
  [/(?<![\p{L}])(?:Phi-?líp-?phê|Philipphê|Philípphê)(?![\p{L}])/giu, 'Phi líp phê'],
  [/(?<![\p{L}])(?:Ê-?đê-?ki-?en|Ê-?dê-?ki-?en|Êdêkien)(?![\p{L}])/giu, 'Ê đê ki en'],
  [/(?<![\p{L}])(?:I-?sai-?a|Isaia)(?![\p{L}])/giu, 'I sai a'],
  [/(?<![\p{L}])(?:Cô-?lô-?xê|Côlôxê)(?![\p{L}])/giu, 'Cô lô xê'],
  [/(?<![\p{L}])(?:Ê-?phê-?xô|Êphêxô)(?![\p{L}])/giu, 'Ê phê xô'],
  [/(?<![\p{L}])(?:Sa-?lô-?môn|Salômôn)(?![\p{L}])/giu, 'Sa lô môn'],
  // Patron Saints & Archangels
  [/(?<![\p{L}])(?:Tê-?rê-?sa|Teresa)(?![\p{L}])/giu, 'Tê rê sa'],
  [/(?<![\p{L}])(?:Ca-?ta-?ri-?na|Catarina)(?![\p{L}])/giu, 'Ca ta ri na'],
  [/(?<![\p{L}])(?:Phan-?xi-?cô|Phanxicô)(?![\p{L}])/giu, 'Phan xi cô'],
  [/(?<![\p{L}])(?:An-?tôn|Antôn)(?![\p{L}])/giu, 'An tôn'],
  [/(?<![\p{L}])(?:Đa-?minh|Đaminh)(?![\p{L}])/giu, 'Đa minh'],
  [/(?<![\p{L}])(?:Vinh-?sơn|Vinhsơn)(?![\p{L}])/giu, 'Vinh sơn'],
  [/(?<![\p{L}])(?:Mi-?ca-?en|Micaen)(?![\p{L}])/giu, 'Mi ca en'],
  [/(?<![\p{L}])(?:Ga-?bri-?en|Gabrien)(?![\p{L}])/giu, 'Ga bri en'],
  // Liturgical acclamations
  [/(?<![\p{L}])(?:Al-?lê-?lu-?i-?a|Alleluia|Alêluia|Hallelujah)(?![\p{L}])/giu, 'A lê lui a'],
  [/(?<![\p{L}])(?:A-?men|Amen)(?![\p{L}])/giu, 'A men'],
  [/(?<![\p{L}])(?:Hô-?sa-?na|Hosanna)(?![\p{L}])/giu, 'Hô sa na']
];

/** MPEG Layer III bitrate and sample-rate lookup tables */
const MPEG_V1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MPEG_V2_L3_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const MPEG_SAMPLE_RATES = {
  3: [44100, 48000, 32000, 0],
  2: [22050, 24000, 16000, 0],
  0: [11025, 12000, 8000, 0]
};

/** Recurring Catholic congregation responses pre-warmed on server startup */
const CORE_CONGREGATION_TEXTS = [
  'Amen.',
  'Và ở cùng Cha.',
  'Tạ ơn Chúa.',
  'Lạy Chúa, vinh danh Chúa.',
  'Lạy Chúa Kitô, ngợi khen Chúa.',
  'Xin Chúa nhậm lời chúng con.',
  'Chúng con đang hướng về Chúa.',
  'Amen. Xin Chúa thương xót chúng con. Xin Chúa Kitô thương xót chúng con.',
  'Tôi thú nhận cùng Thiên Chúa toàn năng, và cùng anh chị em: tôi đã phạm tội nhiều trong tư tưởng, lời nói, việc làm, và những điều thiếu sót; lỗi tại tôi, lỗi tại tôi, lỗi tại tôi mọi đàng. Vì vậy tôi xin Đức Bà Maria trọn đời đồng trinh, các thiên thần, các thánh, và anh chị em, khẩn cầu cho tôi trước tòa Thiên Chúa, Chúa chúng ta.',
  'Và bình an dưới thế cho người thiện tâm. Chúng con ca ngợi Chúa, chúng con chúc tụng Chúa, chúng con thờ lạy Chúa, chúng con tôn vinh Chúa, chúng con cảm tạ Chúa vì vinh quang cao cả Chúa. Lạy Chúa là Thiên Chúa, là Vua trên trời, là Chúa Cha toàn năng. Chỉ có Chúa là Đấng Thánh, chỉ có Chúa là Chúa, cùng Đức Chúa Thánh Thần trong vinh quang Đức Chúa Cha. Amen.',
  'Thật là chính đáng. Thánh! Thánh! Thánh! Chúa là Thiên Chúa các đạo binh. Trời đất đầy vinh quang Chúa. Hoan hô Chúa trên các tầng trời! Chúc tụng Đấng ngự đến nhân danh Chúa. Hoan hô Chúa trên các tầng trời!',
  'Lạy Chúa, chúng con loan truyền Chúa chịu chết, và tuyên xưng Chúa sống lại, cho tới khi Chúa đến.',
  'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con, như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ.',
  'Và ở cùng Cha. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin thương xót chúng con. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin ban bình an cho chúng con.',
  'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh. Lạy Đức Chúa Giê su, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, xin chớ để con lìa bỏ Chúa bao giờ. Amen.',
  'Chúng con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ chúng con, mà lại sinh ra chúng con, cho chúng con được làm người, cùng hằng gìn giữ chúng con, và ban ơn cho chúng con được sốt sắng hiệp dâng Thánh Lễ hôm nay. Chúng con trông cậy rất thánh Đức Mẹ Chúa Trời, xin chớ chê chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen.',
  'Lạy Rất Thánh Trái Tim Đức Chúa Giê su, thương xót chúng con. Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria, cầu cho chúng con. Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh, cầu cho chúng con. Nhân danh Cha, và Con, và Thánh Thần. Amen.'
];

module.exports = {
  TTS_CACHE_DIR,
  ENGINE_CACHE_VER,
  CONGREGATION_CHOIR_VER,
  CACHE_HASH_HEX_LEN,
  MAX_SPOKEN_TEXT_LEN,
  MAX_DURATION_CACHE_ENTRIES,
  MAX_TTS_DISK_CACHE_BYTES,
  MAX_TTS_DISK_FILES,
  PRUNE_WRITE_INTERVAL,
  MAX_TTS_LRU_BYTES,
  MAX_TTS_LRU_ITEMS,
  MIN_LRU_BUF_BYTES,
  MAX_LRU_BUF_BYTES,
  MIN_VALID_MP3_BYTES,
  REDIS_TTS_TTL_SEC,
  REDIS_FALLBACK_TTL_SEC,
  SINGLE_VOICE_CONCURRENCY,
  CHOIR_VOICE_CONCURRENCY,
  FFMPEG_CONCURRENCY,
  EDGE_TTS_TIMEOUT_MS,
  FFMPEG_TIMEOUT_MS,
  FFMPEG_MAX_BUFFER_BYTES,
  GOOGLE_TTS_TIMEOUT_MS,
  GOOGLE_CHUNK_MAX_LEN,
  MAX_PREWARM_QUEUE_SIZE,
  BOOT_PREWARM_DELAY_MS,
  DEFAULT_POST_HYMN_DELAY_MS,
  DEFAULT_TAIL_PAUSE_MS,
  PER_TURN_OVERHEAD_MS,
  MIN_INITIAL_WAIT_MS,
  MIN_TAIL_PAUSE_MS,
  MIN_DIALOGUE_TOTAL_MS,
  DIFFERENT_ROLE_PAUSE_MS,
  SAME_ROLE_PAUSE_MS,
  PRIEST_VOICE_STYLES,
  CONGREGATION_CHOIR_VOICES,
  CATHOLIC_VI_PHONETIC_RULES,
  MPEG_V1_L3_BITRATES,
  MPEG_V2_L3_BITRATES,
  MPEG_SAMPLE_RATES,
  CORE_CONGREGATION_TEXTS
};
