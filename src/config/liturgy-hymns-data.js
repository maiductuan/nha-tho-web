/**
 * Liturgical hymn track profiles, congregational hymn pools, Responsorial Psalm
 * refrains, and timing constants for the 15-step Holy Mass celebration engine.
 *
 * @module src/config/liturgy-hymns-data
 */
'use strict';

/**
 * Pre-measured vocal entry timestamps (`seekSec`) and musical phrase-end durations (`singDur`)
 * so every liturgical song starts on the vocals and finishes cleanly at the end of a stanza.
 */
const HYMN_TRACK_PROFILES = {
  // 1. Ca Nhập Lễ (Mở Lễ Tập Thể)
  '11-ca-nhap-le-di-ve-nha-chua.mp3': {
    seekSec: 32.0,
    singDur: { fast: 22.5, standard: 49.5, solemn: 63.5 }
  },
  '15-ca-nhap-le-dep-thay.mp3': {
    seekSec: 16.6,
    singDur: { fast: 28.0, standard: 50.0, solemn: 61.0 }
  },
  '16-ca-nhap-le-chung-nhan-tinh-yeu.mp3': {
    seekSec: 15.5,
    singDur: { fast: 25.5, standard: 51.0, solemn: 59.0 }
  },

  // 2. Thánh Vịnh Đáp Ca Tập Thể
  '04-thanh-vinh-32.mp3': {
    seekSec: 18.0,
    singDur: { fast: 30.0, standard: 52.0, solemn: 58.0 }
  },
  '12-dap-ca-lang-nghe-loi-chua.mp3': {
    seekSec: 21.5,
    singDur: { fast: 31.5, standard: 52.5, solemn: 64.0 }
  },
  '17-dap-ca-chua-la-gia-nghiep.mp3': {
    seekSec: 32.0,
    singDur: { fast: 29.5, standard: 49.0, solemn: 57.0 }
  },

  // 3. Ca Dâng Lễ Tập Thể
  '13-ca-dang-le-xin-dang.mp3': {
    seekSec: 24.2,
    singDur: { fast: 25.0, standard: 50.0, solemn: 57.5 }
  },
  '18-ca-dang-le-hien-le-moi-top-ca.mp3': {
    seekSec: 15.5,
    singDur: { fast: 26.0, standard: 38.5, solemn: 66.5 }
  },
  '19-ca-dang-le-tam-tinh-dang-hien.mp3': {
    seekSec: 42.4,
    singDur: { fast: 31.6, standard: 46.6, solemn: 58.0 }
  },

  // 4. Ca Kết Lễ Tập Thể
  '14-ca-ket-le-tan-tung-hong-an.mp3': {
    seekSec: 25.5,
    singDur: { fast: 32.5, standard: 51.5, solemn: 58.5 }
  },
  '20-ca-ket-le-kinh-hoa-binh.mp3': {
    seekSec: 17.2,
    singDur: { fast: 24.5, standard: 43.5, solemn: 67.5 }
  },
  '21-ca-ket-le-khuc-cam-ta.mp3': {
    seekSec: 33.0,
    singDur: { fast: 24.0, standard: 41.5, solemn: 59.5 }
  },

  // Additional parish hymns when manually selected by Admin
  '02-ave-maria-thanh-ca.mp3': {
    seekSec: 10.5,
    singDur: { fast: 26.0, standard: 44.0, solemn: 58.0 }
  },
  '03-khi-con-quy-truoc-nhan-thanh.mp3': {
    seekSec: 12.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '05-bien-doi-doi-con.mp3': {
    seekSec: 8.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '06-tinh-chua-bien-doi-doi-con.mp3': {
    seekSec: 17.0,
    singDur: { fast: 26.0, standard: 46.0, solemn: 58.0 }
  },
  '07-tren-dinh-tabor.mp3': {
    seekSec: 14.0,
    singDur: { fast: 26.0, standard: 45.0, solemn: 58.0 }
  },
  '08-nhu-nai-khat-suoi.mp3': {
    seekSec: 12.0,
    singDur: { fast: 28.0, standard: 48.0, solemn: 58.0 }
  },
  '09-linh-hon-tinh-lang-cau-nguyen.mp3': {
    seekSec: 12.0,
    singDur: { fast: 28.0, standard: 48.0, solemn: 58.0 }
  },
  '10-lay-chua-con-day.mp3': {
    seekSec: 10.8,
    singDur: { fast: 26.0, standard: 46.0, solemn: 58.0 }
  }
};

/**
 * Curated hymn pools and auto-detection regexes for the 4 sung liturgical slots:
 * Entrance (`entrance`), Responsorial Psalm (`psalm`), Offertory (`offertory`), and Recessional (`recessional`).
 */
const CONGREGATIONAL_HYMN_POOLS = {
  entrance: {
    settingKey: 'massHymnEntrance',
    label: 'Ca Nhập Lễ Tập Thể',
    autoTagRegex: /nhap[-_\s]?le|\[ca\s*nhap\s*le/i,
    files: [
      '11-ca-nhap-le-di-ve-nha-chua.mp3',
      '15-ca-nhap-le-dep-thay.mp3',
      '16-ca-nhap-le-chung-nhan-tinh-yeu.mp3',
      '07-tren-dinh-tabor.mp3'
    ]
  },
  psalm: {
    settingKey: 'massHymnPsalm',
    label: 'Thánh Vịnh Đáp Ca Tập Thể',
    autoTagRegex: /dap[-_\s]?ca|thanh[-_\s]?vinh|\[dap\s*ca/i,
    files: [
      '04-thanh-vinh-32.mp3',
      '12-dap-ca-lang-nghe-loi-chua.mp3',
      '17-dap-ca-chua-la-gia-nghiep.mp3',
      '08-nhu-nai-khat-suoi.mp3',
      '09-linh-hon-tinh-lang-cau-nguyen.mp3'
    ]
  },
  offertory: {
    settingKey: 'massHymnOffertory',
    label: 'Ca Dâng Lễ Tập Thể',
    autoTagRegex: /dang[-_\s]?le|\[ca\s*dang\s*le/i,
    files: [
      '13-ca-dang-le-xin-dang.mp3',
      '18-ca-dang-le-hien-le-moi-top-ca.mp3',
      '19-ca-dang-le-tam-tinh-dang-hien.mp3',
      '03-khi-con-quy-truoc-nhan-thanh.mp3',
      '05-bien-doi-doi-con.mp3',
      '10-lay-chua-con-day.mp3'
    ]
  },
  recessional: {
    settingKey: 'massHymnRecessional',
    label: 'Ca Kết Lễ Tập Thể',
    autoTagRegex: /ket[-_\s]?le|\[ca\s*ket\s*le/i,
    files: [
      '14-ca-ket-le-tan-tung-hong-an.mp3',
      '20-ca-ket-le-kinh-hoa-binh.mp3',
      '21-ca-ket-le-khuc-cam-ta.mp3',
      '02-ave-maria-thanh-ca.mp3',
      '06-tinh-chua-bien-doi-doi-con.mp3'
    ]
  }
};

/**
 * Authentic Responsorial Psalm titles and refrains paired to each sung Đáp Ca track.
 */
const PSALM_REFRAINS_BY_TRACK = {
  '04-thanh-vinh-32.mp3': {
    psalmTitle: 'Thánh Vịnh 32 — Phúc Thay Dân Được Chúa Chọn',
    refrain: 'Lạy Chúa, xin tỏ lòng từ bi Chúa cho chúng con, như chúng con hằng đặt niềm cậy trông nơi Chúa.'
  },
  '12-dap-ca-lang-nghe-loi-chua.mp3': {
    psalmTitle: 'Thánh Vịnh 94 — Lắng Nghe Lời Chúa',
    refrain: 'Ngày hôm nay, ước gì anh em lắng nghe tiếng Chúa, và đừng cứng lòng như tổ phụ xưa.'
  },
  '17-dap-ca-chua-la-gia-nghiep.mp3': {
    psalmTitle: 'Thánh Vịnh 15 — Chúa Là Gia Nghiệp Đời Con',
    refrain: 'Lạy Chúa, Chúa là phần sản nghiệp con được hưởng, là chén phúc lộc dành cho con.'
  },
  '08-nhu-nai-khat-suoi.mp3': {
    psalmTitle: 'Thánh Vịnh 41 — Như Nai Khát Nguồn Suối',
    refrain: 'Như nai rừng khát mong tìm về nguồn suối trong, linh hồn con khao khát Chúa, lạy Thiên Chúa hằng sống.'
  },
  '09-linh-hon-tinh-lang-cau-nguyen.mp3': {
    psalmTitle: 'Thánh Vịnh 61 — Tâm Hồn Tĩnh Lặng Nơi Chúa',
    refrain: 'Chỉ trong Thiên Chúa mà thôi, hồn con mới được nghỉ ngơi yên hàn; ơn cứu độ của con bởi Người mà đến.'
  }
};

/**
 * Fallback Responsorial Psalm refrains when a custom uploaded track is used for Đáp Ca.
 */
const EXTRA_PSALM_REFRAINS = [
  {
    id: 'ps_22',
    psalmTitle: 'Thánh Vịnh 22 — Chúa Chăn Nuôi Tôi',
    refrain: 'Chúa là Mục Tử chăn dắt tôi, tôi chẳng thiếu thốn chi; trên đồng cỏ xanh tươi Người cho tôi nằm nghỉ.'
  },
  {
    id: 'ps_102',
    psalmTitle: 'Thánh Vịnh 102 — Chúa Giàu Lòng Từ Bi Thương Xót',
    refrain: 'Chúa là Đấng từ bi và nhân hậu, Người chậm giận và giàu tình thương.'
  },
  {
    id: 'ps_26',
    psalmTitle: 'Thánh Vịnh 26 — Chúa Là Nguồn Ánh Sáng Và Ơn Cứu Độ',
    refrain: 'Chúa là nguồn ánh sáng và ơn cứu độ của tôi, tôi còn sợ người nào?'
  }
];

/** Bucket identifiers tracked by the anti-repeat liturgical randomizer */
const RANDOM_BUCKETS = [
  'liturgySet',
  'firstReading',
  'psalmRefrain',
  'entrance',
  'psalm',
  'offertory',
  'recessional'
];

/** Randomizer & timing calibration constants */
const MAX_RANDOM_HISTORY = 24;
const AVOID_POOL_RATIO = 0.55;
const DEFAULT_SING_SEC = 46;
const HYMN_FADE_AND_SILENCE_SEC = 4.0;
const HYMN_FADEOUT_SEC = 2.2;
const DEFAULT_SEEK_SEC = 4.0;
const DEFAULT_FAST_SING_SEC = 26.0;
const DEFAULT_STD_SING_SEC = 45.0;
const DEFAULT_SOLEMN_SING_SEC = 58.0;

module.exports = {
  HYMN_TRACK_PROFILES,
  CONGREGATIONAL_HYMN_POOLS,
  PSALM_REFRAINS_BY_TRACK,
  EXTRA_PSALM_REFRAINS,
  RANDOM_BUCKETS,
  MAX_RANDOM_HISTORY,
  AVOID_POOL_RATIO,
  DEFAULT_SING_SEC,
  HYMN_FADE_AND_SILENCE_SEC,
  HYMN_FADEOUT_SEC,
  DEFAULT_SEEK_SEC,
  DEFAULT_FAST_SING_SEC,
  DEFAULT_STD_SING_SEC,
  DEFAULT_SOLEMN_SING_SEC
};
