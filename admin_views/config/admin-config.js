/**
 * @fileoverview Centralized configuration constants, polling intervals, UI thresholds,
 * and chart rendering parameters for the Admin Dashboard (`admin_views/`).
 *
 * Groups all numeric limits, debounce durations, query batch sizes, pose labels,
 * security badge templates, and high-DPI canvas styling into a single source of truth.
 */

// Authentication and password validation constants
export const HTTP_STATUS_UNAUTHORIZED = 401;
export const MIN_ADMIN_PASSWORD_LEN = 8;

// Room capacity bounds for concurrent human parishioners
export const DEFAULT_MAX_REAL_PLAYERS = 100;
export const MIN_MAX_REAL_PLAYERS = 1;
export const MAX_MAX_REAL_PLAYERS = 500;

// Audio volume defaults and percentage conversion factor
export const DEFAULT_MUSIC_VOL = 0.42;
export const DEFAULT_TTS_VOL = 0.88;
export const PERCENT_MULTIPLIER = 100;
export const DEFAULT_AMBIENT_COUNT = 14;

// Holy Mass schedule interval bounds and time conversion constants
export const MIN_MASS_INTERVAL_MIN = 15;
export const MAX_MASS_INTERVAL_MIN = 720;
export const DEFAULT_MASS_INTERVAL_MIN = 30;
export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = 1440;
export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 3600;
export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60000;

// Confessional booth session duration and fallback daily schedule bounds
export const DEFAULT_CONFESSION_MAX_MS = 300000;
export const DEFAULT_FIXED_FALLBACK_SLOT = {
  hh: 17,
  mm: 30,
  totalMinutes: 1050,
  label: '17:30'
};
export const DEFAULT_INTERVAL_START_TOTAL_MIN = 300;
export const DEFAULT_INTERVAL_END_TOTAL_MIN = 1350;
export const MAX_HOUR_OF_DAY = 23;
export const MAX_MINUTE_OF_HOUR = 59;

// Schedule preview slot truncation thresholds
export const PREVIEW_SLOTS_MAX_INLINE = 14;
export const PREVIEW_SLOTS_HEAD_COUNT = 8;
export const PREVIEW_SLOTS_TAIL_OFFSET = -4;

// Honor board & VietQR donation message length limits
export const MIN_DONATION_MSG_LEN = 30;
export const MAX_DONATION_MSG_LEN = 120;
export const DEFAULT_DONATION_MSG_LEN = 80;
export const DEFAULT_VIETQR_PREVIEW_AMOUNT = '50000';

// UI feedback, search input debounce, and table reload timers (ms)
export const SAVE_FLASH_DURATION_MS = 1500;
export const QR_PREVIEW_DEBOUNCE_MS = 300;
export const SEARCH_DEBOUNCE_MS = 250;
export const CONFESSION_SEARCH_DEBOUNCE_MS = 260;
export const TABLE_RELOAD_DEBOUNCE_MS = 800;
export const SECURITY_RELOAD_DEBOUNCE_MS = 600;
export const ANOMALY_RELOAD_DEBOUNCE_MS = 350;
export const TAB_SWITCH_DRAW_DELAY_MS = 30;
export const PWD_MODAL_CLOSE_DELAY_MS = 1200;

// Periodic background polling intervals and liturgy step counts
export const HEALTH_POLL_INTERVAL_MS = 25000;
export const TRAFFIC_POLL_INTERVAL_MS = 45000;
export const MASS_COUNTDOWN_SECONDS = 60;
export const DEFAULT_MASS_TOTAL_STEPS = 15;

// Pagination and query limit constants for admin tables
export const CHATS_QUERY_LIMIT = 80;
export const CONFESSIONS_QUERY_LIMIT = 80;
export const DONATIONS_QUERY_LIMIT = 150;
export const GOOD_DEEDS_QUERY_LIMIT = 150;
export const SECURITY_LOGS_QUERY_LIMIT = 100;
export const IP_HASH_SHORT_LEN = 10;

/**
 * Pose label dictionary mapping 3D avatar pose keys to Vietnamese descriptions.
 */
export const POSE_LABELS = {
  confessing: '🔒 Đang xưng tội (Trong bục)',
  queuing_confession: '⏳ Xếp hàng xưng tội',
  seated: '🪑 Ngồi ghế',
  kneeling_altar: '🧎 Quỳ cầu nguyện',
  kneeling_vip: '🧎 Quỳ cầu nguyện',
  praying: '🙏 Chắp tay',
  walking: '🚶 Đang đi bộ',
  standing: '🧍 Đang đứng'
};

/**
 * Security log severity badge HTML snippets.
 */
export const SECURITY_LEVEL_BADGES = {
  CRITICAL:
    '<span class="badge-rejected" style="background:rgba(220,53,69,0.28);color:#ff9b9b;border:1px solid rgba(255,107,107,0.55)">🚨 CRITICAL</span>',
  ERROR: '<span class="badge-rejected">❌ ERROR</span>',
  WARN: '<span class="badge-pending">⚠️ WARN</span>',
  INFO: '<span class="badge-approved">📝 INFO</span>'
};

/**
 * Traffic chart canvas geometry, scale candidates, and series color definitions.
 */
export const TRAFFIC_CHART_CONFIG = {
  minCanvasDim: 40,
  maxDpr: 2,
  padLeftLarge: 52,
  padLeftNormal: 42,
  padRight: 18,
  padTop: 20,
  padBottom: 32,
  minPlotDim: 10,
  yMaxLargeThreshold: 1000,
  smallScaleMax: 4,
  smallScaleTicks: [0, 1, 2, 3, 4],
  scaleHeadroomFactor: 1.1,
  scaleMinIntervals: 4,
  scaleMaxTicks: 5,
  stepCandidates: [1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000],
  xTickMinLabels: 4,
  xTickMaxLabels: 9,
  xTickPxSpacing: 102,
  xTickMergeRatio: 0.55,
  barDefaultStepPx: 16,
  barMinWidth: 3,
  barMaxWidth: 14,
  barWidthRatio: 0.56,
  barMinHeight: 2,
  barCapHeight: 2.5,
  tooltipDefaultW: 226,
  tooltipDefaultH: 118,
  tooltipOffsetX: 14,
  tooltipMargin: 10,
  tooltipTopDefault: 14,
  seriesStyles: {
    totalPeak: {
      key: 'totalPeak',
      stroke: '#a78bfa',
      gradTop: 'rgba(167, 139, 250, 0.16)',
      gradBot: 'rgba(167, 139, 250, 0.01)',
      lineWidth: 1.8,
      dashed: true
    },
    queuePeak: {
      key: 'queuePeak',
      stroke: '#fb923c',
      gradTop: 'rgba(251, 146, 60, 0.18)',
      gradBot: 'rgba(251, 146, 60, 0.01)',
      lineWidth: 2.0,
      dashed: false
    },
    realPeak: {
      key: 'realPeak',
      stroke: '#4ade80',
      gradTop: 'rgba(74, 222, 128, 0.30)',
      gradBot: 'rgba(74, 222, 128, 0.01)',
      lineWidth: 2.4,
      dashed: false
    }
  }
};
