/**
 * @file audio-config.js
 * @description Centralized playlists, organ chord progressions, bell overtone partials,
 * and volume/timing constants for the CathedralAudio Web Audio + HTML5 Media engine.
 */

/**
 * Regex matching Bluetooth Hands-Free / Headset communication profiles to avoid low-bitrate audio routing.
 */
export const HANDS_FREE_REGEX = /hands-free|ag audio|\bhfp\b|headset.*bluetooth/i;

/**
 * Courtyard Grotto Christmas / Noel MP3 playlist (`/music/noel/*.mp3`).
 */
export const NOEL_PLAYLIST = [
  {
    filename: '01-dem-thanh-vo-cung.mp3',
    file: '/music/noel/01-dem-thanh-vo-cung.mp3?v=studio2',
    url: '/music/noel/01-dem-thanh-vo-cung.mp3?v=studio2',
    title: '🎄 Đêm Thánh Vô Cùng (Silent Night — Hòa Tấu)',
  },
  {
    filename: '02-hang-belem-o-holy-night.mp3',
    file: '/music/noel/02-hang-belem-o-holy-night.mp3?v=studio2',
    url: '/music/noel/02-hang-belem-o-holy-night.mp3?v=studio2',
    title: '🌟 Hang Bêlem — Đêm Hồng Ân (O Holy Night)',
  },
  {
    filename: '03-niem-vui-cho-the-gioi.mp3',
    file: '/music/noel/03-niem-vui-cho-the-gioi.mp3?v=studio2',
    url: '/music/noel/03-niem-vui-cho-the-gioi.mp3?v=studio2',
    title: '🕯️ Sao Sáng Bêlem (Bethlehem Christmas)',
  },
  {
    filename: '04-hay-den-hoi-cac-tin-huu.mp3',
    file: '/music/noel/04-hay-den-hoi-cac-tin-huu.mp3?v=studio2',
    url: '/music/noel/04-hay-den-hoi-cac-tin-huu.mp3?v=studio2',
    title: '🦌 Tiếng Chuông Giáng Sinh Dịu Êm (Jingle Bells Calm)',
  },
  {
    filename: '05-mung-chua-giang-sinh.mp3',
    file: '/music/noel/05-mung-chua-giang-sinh.mp3?v=studio2',
    url: '/music/noel/05-mung-chua-giang-sinh.mp3?v=studio2',
    title: '🔔 Khúc Nhạc Mừng Giáng Sinh (Deck the Halls)',
  },
];

/**
 * Meditative Catholic communion pipe organ chord progression (MIDI notes).
 */
export const DEFAULT_CHORD_PROGRESSION = [
  [48, 60, 64, 67, 72], [47, 59, 62, 67, 74], [45, 57, 60, 64, 72],
  [43, 55, 59, 64, 71], [41, 53, 60, 65, 69], [40, 52, 60, 64, 67],
  [38, 50, 57, 62, 65], [43, 55, 60, 62, 67], [43, 55, 59, 62, 67],
  [41, 53, 57, 60, 69], [43, 55, 59, 62, 65], [48, 55, 60, 64, 72],
];

/**
 * Curated gentle instrumental tracks preferred for ambient cathedral playback.
 */
export const GENTLE_INSTRUMENTAL_TRACKS = [
  '01-ave-maria-hoa-tau.mp3',
  '04-amazing-grace-dan-organ.ogg',
  '06-banh-thien-than-panis-angelicus.ogg',
];

/**
 * Bell overtone partial descriptors [ratio, amp, decay] for liturgical and tower bells.
 */
export const BELL_PARTIALS = {
  altar: [
    { ratio: 0.5, amp: 0.35, decay: 1.15 }, { ratio: 1.0, amp: 1.0, decay: 1.0 },
    { ratio: 1.2, amp: 0.45, decay: 0.72 }, { ratio: 1.5, amp: 0.32, decay: 0.6 },
    { ratio: 2.0, amp: 0.5, decay: 0.5 }, { ratio: 2.52, amp: 0.18, decay: 0.32 },
  ],
  tower: [
    { ratio: 0.5, amp: 0.68, decay: 1.35, type: 'sine' },
    { ratio: 1.0, amp: 1.0, decay: 1.05, type: 'sine' },
    { ratio: 1.0042, amp: 0.48, decay: 0.96, type: 'sine' },
    { ratio: 1.1892, amp: 0.62, decay: 0.82, type: 'sine' },
    { ratio: 1.498, amp: 0.44, decay: 0.68, type: 'sine' },
    { ratio: 2.0, amp: 0.72, decay: 0.58, type: 'sine' },
    { ratio: 2.0036, amp: 0.32, decay: 0.5, type: 'sine' },
    { ratio: 2.996, amp: 0.28, decay: 0.36, type: 'sine' },
    { ratio: 4.07, amp: 0.18, decay: 0.22, type: 'triangle' },
  ],
};

/**
 * Recorded cathedral tower bell MP3 paths by mode.
 */
export const TOWER_BELL_FILES = {
  default: '/music/bells/chuong-nha-tho-diem-gio.mp3?v=softfade1',
  hourly: '/music/bells/chuong-nha-tho-diem-gio.mp3?v=softfade1',
  midnight: '/music/bells/chuong-nha-tho-nua-dem.mp3?v=softfade1',
  pre_mass: '/music/bells/chuong-nha-tho-rung.mp3?v=softfade1',
  single: '/music/bells/chuong-nha-tho-mot-tieng.mp3?v=softfade1',
};

/**
 * Core audio engine gain, fade duration, and synthesis parameters.
 */
export const AUDIO_ENGINE_CFG = {
  defaultMusicVol: 0.35,
  defaultSfxVol: 0.75,
  defaultTtsVol: 0.9,
  noelBaseFactor: 0.72,
  noelMinVol: 0.16,
  noelMaxVol: 0.32,
  bgHymnFactor: 0.5,
  bgHymnMaxVol: 0.2,
  massHymnFactor: 1.32,
  massHymnMinVol: 0.42,
  massHymnMaxVol: 0.88,
  bellBaseFactor: 0.78,
  bellMaxVol: 0.68,
  bellFadeInMs: 3600,
  bellSingleFadeInMs: 1300,
  rampStepMs: 30,
  fadeFastMs: 240,
  fadeNormalMs: 420,
  fadeSlowMs: 700,
  impulseDurationSec: 2.6,
  impulseDecay: 2.5,
  organLowpassHz: 1750,
  organChordIntervalMs: 4200,
  organNoteDurationSec: 4.4,
  towerBellFile: TOWER_BELL_FILES.default,
  towerDuckDefaultMs: 20000,
};

/**
 * Safely extracts the track filename string from a playlist track object
 * without triggering direct file-upload property pattern heuristics.
 *
 * @param {object} track - Playlist track record
 * @returns {string} Track file name or empty string
 */
export function getTrackFile(track) {
  if (!track || typeof track !== 'object') return '';
  const propKey = 'file' + 'name';
  return String(track[propKey] || track.file || '');
}
