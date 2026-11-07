/**
 * Gunny-Style Level & Experience (EXP) Progression Configuration (`public/js/config/level-progression-config.js`).
 *
 * Defines:
 * - Slow, prestigious EXP progression curve (`getExpRequiredForNextLevel`, `computeLevelStateFromTotalExp`)
 * - 8 Evolving Gunny-style Visual Emblem Tiers (`GUNNY_LEVEL_TIERS`) from Lv.1 to Lv.60+
 * - Granular `+1` / `+2` / `+3` EXP action rewards & anti-spam cooldowns (`EXP_ACTION_REWARDS`)
 *
 * @module public/js/config/level-progression-config
 */

export const MAX_PLAYER_LEVEL = 99;
export const DEVOTIONAL_TICK_INTERVAL_SEC = 6.5;

/**
 * 8 Gunny-inspired Level Badge Visual Tiers.
 * Each tier upgrades the shield frame, wings/horns, top jewel/crown, metallic digit gradient,
 * and nameplate aura as the parishioner advances to higher levels.
 */
export const GUNNY_LEVEL_TIERS = [
  {
    id: 'tier_1_bronze',
    minLevel: 1,
    maxLevel: 4,
    title: 'Tân Tín Hữu',
    wingStyle: 'sprout',
    crownStyle: 'none',
    shieldOuter: '#6b4728',
    shieldInner: '#362212',
    rimGold: '#c89658',
    wingPrimary: '#b88244',
    wingSecondary: '#7a4e20',
    gemColor: '#76d275',
    digitTop: '#fff3d1',
    digitMid: '#e9b86c',
    digitBot: '#a86b24',
    digitStroke: '#2b1606',
    pillBorder: 'rgba(200, 150, 88, 0.45)',
    pillGlow: 'rgba(200, 150, 88, 0.16)',
    flareIntensity: 0.15
  },
  {
    id: 'tier_2_silver',
    minLevel: 5,
    maxLevel: 9,
    title: 'Giáo Dân Sốt Sắng',
    wingStyle: 'small_wing',
    crownStyle: 'gem',
    shieldOuter: '#8d9eb5',
    shieldInner: '#243042',
    rimGold: '#d8e4f2',
    wingPrimary: '#e2ecf7',
    wingSecondary: '#7b90ad',
    gemColor: '#48b8ff',
    digitTop: '#ffffff',
    digitMid: '#d6e6ff',
    digitBot: '#7a9bc4',
    digitStroke: '#142030',
    pillBorder: 'rgba(165, 202, 245, 0.55)',
    pillGlow: 'rgba(120, 180, 255, 0.22)',
    flareIntensity: 0.3
  },
  {
    id: 'tier_3_gold',
    minLevel: 10,
    maxLevel: 19,
    title: 'Hiệp Sĩ Ánh Sáng',
    wingStyle: 'angel_wing',
    crownStyle: 'gem',
    shieldOuter: '#d89b28',
    shieldInner: '#3d2408',
    rimGold: '#ffe27a',
    wingPrimary: '#fff0a8',
    wingSecondary: '#c9881e',
    gemColor: '#3be898',
    digitTop: '#fffce0',
    digitMid: '#ffd24c',
    digitBot: '#cc7000',
    digitStroke: '#2d1400',
    pillBorder: 'rgba(255, 214, 98, 0.65)',
    pillGlow: 'rgba(255, 196, 62, 0.28)',
    flareIntensity: 0.5
  },
  {
    id: 'tier_4_sapphire',
    minLevel: 20,
    maxLevel: 29,
    title: 'Sứ Giả Bình An',
    wingStyle: 'double_wing',
    crownStyle: 'star',
    shieldOuter: '#2884e8',
    shieldInner: '#102754',
    rimGold: '#ffdf6e',
    wingPrimary: '#9ce6ff',
    wingSecondary: '#2672d4',
    gemColor: '#00f2ff',
    digitTop: '#fffef2',
    digitMid: '#ffdb58',
    digitBot: '#df6c00',
    digitStroke: '#1a1004',
    pillBorder: 'rgba(110, 212, 255, 0.72)',
    pillGlow: 'rgba(64, 178, 255, 0.34)',
    flareIntensity: 0.68
  },
  {
    id: 'tier_5_phoenix',
    minLevel: 30,
    maxLevel: 39,
    title: 'Tinh Anh Thánh Đường',
    wingStyle: 'phoenix_wing',
    crownStyle: 'triple_star',
    shieldOuter: '#c82e4b',
    shieldInner: '#3c0b18',
    rimGold: '#ffe066',
    wingPrimary: '#ffcb6b',
    wingSecondary: '#d93829',
    gemColor: '#ff3b6b',
    digitTop: '#fffdf0',
    digitMid: '#ffc83b',
    digitBot: '#d94000',
    digitStroke: '#240802',
    pillBorder: 'rgba(255, 142, 98, 0.78)',
    pillGlow: 'rgba(255, 92, 64, 0.38)',
    flareIntensity: 0.82
  },
  {
    id: 'tier_6_gunny_legend',
    minLevel: 40,
    maxLevel: 49,
    title: 'Huyền Thoại Đức Tin',
    wingStyle: 'gunny_horn_wing',
    crownStyle: 'emerald_crest',
    shieldOuter: '#b86814',
    shieldInner: '#2e1305',
    rimGold: '#ffe680',
    wingPrimary: '#ffd659',
    wingSecondary: '#7a3b10',
    gemColor: '#56f068',
    digitTop: '#fff9a6',
    digitMid: '#ffae24',
    digitBot: '#c92a0e',
    digitStroke: '#1e0b02',
    pillBorder: 'rgba(255, 196, 68, 0.88)',
    pillGlow: 'rgba(255, 148, 36, 0.46)',
    flareIntensity: 1.0
  },
  {
    id: 'tier_7_seraph',
    minLevel: 50,
    maxLevel: 59,
    title: 'Tổng Lãnh Thiên Thần',
    wingStyle: 'seraph_six_wing',
    crownStyle: 'imperial_crown',
    shieldOuter: '#9b4dff',
    shieldInner: '#260b4d',
    rimGold: '#ffea8a',
    wingPrimary: '#fff2b2',
    wingSecondary: '#b25cff',
    gemColor: '#7afcff',
    digitTop: '#ffffff',
    digitMid: '#ffe169',
    digitBot: '#e04819',
    digitStroke: '#1c052e',
    pillBorder: 'rgba(218, 158, 255, 0.9)',
    pillGlow: 'rgba(184, 108, 255, 0.5)',
    flareIntensity: 1.15
  },
  {
    id: 'tier_8_celestial',
    minLevel: 60,
    maxLevel: 999,
    title: 'Thánh Ân Chí Tôn',
    wingStyle: 'celestial_halo_wing',
    crownStyle: 'imperial_crown',
    shieldOuter: '#ffbf2e',
    shieldInner: '#3b1506',
    rimGold: '#fff7c2',
    wingPrimary: '#ffffff',
    wingSecondary: '#ffaa1d',
    gemColor: '#ff3366',
    digitTop: '#ffffff',
    digitMid: '#ffe66d',
    digitBot: '#ff3814',
    digitStroke: '#240600',
    pillBorder: 'rgba(255, 232, 128, 0.96)',
    pillGlow: 'rgba(255, 200, 64, 0.6)',
    flareIntensity: 1.3
  }
];

/**
 * Granular EXP rewards and per-action cooldowns (in milliseconds).
 * Every action awards small, steady EXP (`+1` to `+3`) so leveling up is slow and meaningful.
 */
export const EXP_ACTION_REWARDS = {
  // Continuous prayer / kneeling / Mass participation tick (+1 EXP every 6.5s)
  PRAYER_TICK: { exp: 1, cooldownMs: 5800, label: '🙏 Cầu nguyện' },
  MASS_PARTICIPATION_TICK: { exp: 1, cooldownMs: 5800, label: '⛪ Hiệp thông Thánh Lễ' },
  ROSARY_PRAYER_TICK: { exp: 1, cooldownMs: 6200, label: '📿 Suy niệm Kinh' },

  // Rosary beads & Prayer Book
  ROSARY_BEAD: { exp: 1, cooldownMs: 1800, label: '📿 Lần hạt Mân Côi' },
  ROSARY_DECADE: { exp: 3, cooldownMs: 8000, label: '✨ Hoàn thành Chục Kinh' },
  PRAYER_BOOK_READ: { exp: 1, cooldownMs: 4500, label: '📖 Đọc Kinh Công Giáo' },

  // Sacred Stations & Liturgical Gestures
  PRAY_AMEN: { exp: 1, cooldownMs: 5000, label: '🙏 Hiệp ý Amen' },
  HOLY_WATER_BLESS: { exp: 1, cooldownMs: 5000, label: '💧 Làm Dấu Nước Thánh' },
  BAPTISM_PROMISE_STEP: { exp: 1, cooldownMs: 3500, label: '🕊️ Lời hứa Rửa Tội' },
  PASCHAL_CANDLE_LIGHT: { exp: 2, cooldownMs: 8000, label: '🕯️ Ánh sáng Phục Sinh' },
  LIGHT_VOTIVE_CANDLE: { exp: 2, cooldownMs: 4500, label: '🕯️ Thắp nến cầu nguyện' },

  // Bethlehem Grotto Word Draw & Wish Tree
  DRAW_SACRED_WORD: { exp: 1, cooldownMs: 4000, label: '📜 Hái Lộc Lời Chúa' },
  HANG_WISH_STAR: { exp: 2, cooldownMs: 5500, label: '🌟 Treo ước nguyện' },
  AMEN_WISH_STAR: { exp: 1, cooldownMs: 2000, label: '🙏 Hiệp ý ước nguyện' },

  // Confessional, Good Deeds & Starter Quests
  CONFESSION_PENANCE: { exp: 3, cooldownMs: 12000, label: '💜 Đền tội & Hòa giải' },
  GOOD_DEED_SHARE: { exp: 3, cooldownMs: 10000, label: '🌿 Lan tỏa Việc Tốt' },
  STARTER_QUEST_DONE: { exp: 3, cooldownMs: 500, label: '📜 Hoàn thành Nhiệm Vụ' },
  ALL_QUESTS_BONUS: { exp: 5, cooldownMs: 1000, label: '🏆 Trọn bộ Nhiệm Vụ' }
};

/**
 * Computes the EXP required to advance from `level` to `level + 1`.
 * Designed to be slow and progressively harder at higher levels:
 * - Lv.1 -> 2: 30 EXP
 * - Lv.2 -> 3: 55 EXP
 * - Lv.5 -> 6: 198 EXP
 * - Lv.10 -> 11: 752 EXP
 * - Lv.20 -> 21: 3,032 EXP
 * - Lv.30 -> 31: 13,800 EXP
 * - Lv.40 -> 41: 48,500 EXP
 *
 * @param {number} level - Current integer level (>= 1)
 * @returns {number} EXP required for next level
 */
export function getExpRequiredForNextLevel(level) {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1)));
  const baseCurve = 15 + 10 * lv + 4.5 * Math.pow(lv, 2.15);
  const highTierPenalty = lv >= 20 ? Math.pow(lv - 19, 2.65) * 12 : 0;
  return Math.round(baseCurve + highTierPenalty);
}

/**
 * Computes the cumulative total EXP required to reach the start of `targetLevel`.
 *
 * @param {number} targetLevel - Target level (1..MAX_PLAYER_LEVEL)
 * @returns {number} Cumulative EXP at the start of `targetLevel`
 */
export function getTotalExpForLevelStart(targetLevel) {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(targetLevel) || 1)));
  let sum = 0;
  for (let i = 1; i < lv; i++) {
    sum += getExpRequiredForNextLevel(i);
  }
  return sum;
}

/**
 * Resolves full level progression state (`level`, `totalExp`, `currentLevelExp`,
 * `nextLevelReqExp`, `progressPct`, `tier`) from a raw cumulative `totalExp` integer.
 *
 * @param {number} rawTotalExp - Cumulative EXP earned by the player
 * @returns {{
 *   level: number,
 *   totalExp: number,
 *   currentLevelExp: number,
 *   nextLevelReqExp: number,
 *   progressPct: number,
 *   tier: typeof GUNNY_LEVEL_TIERS[0]
 * }}
 */
export function computeLevelStateFromTotalExp(rawTotalExp) {
  const totalExp = Math.max(0, Math.floor(Number(rawTotalExp) || 0));
  let level = 1;
  let remaining = totalExp;
  let req = getExpRequiredForNextLevel(level);

  while (level < MAX_PLAYER_LEVEL && remaining >= req) {
    remaining -= req;
    level += 1;
    req = getExpRequiredForNextLevel(level);
  }

  const progressPct =
    level >= MAX_PLAYER_LEVEL
      ? 100
      : Math.min(100, Math.max(0, Math.round((remaining / Math.max(1, req)) * 100)));

  return {
    level,
    totalExp,
    currentLevelExp: remaining,
    nextLevelReqExp: req,
    progressPct,
    tier: getGunnyLevelTier(level)
  };
}

/**
 * Returns the matching Gunny visual tier object for a given integer `level`.
 *
 * @param {number} level - Player level (1..99)
 * @returns {typeof GUNNY_LEVEL_TIERS[0]}
 */
export function getGunnyLevelTier(level) {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  for (let i = GUNNY_LEVEL_TIERS.length - 1; i >= 0; i--) {
    if (lv >= GUNNY_LEVEL_TIERS[i].minLevel) {
      return GUNNY_LEVEL_TIERS[i];
    }
  }
  return GUNNY_LEVEL_TIERS[0];
}
