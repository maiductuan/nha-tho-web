/**
 * Core configuration, day/night keyframes, shared material definitions,
 * lighting rig parameters, and nave floor dimensions for the 3D Cathedral.
 *
 * @module public/js/config/cathedral-config
 */

/**
 * Solar keyframes for the continuous 24-hour day/night atmospheric cycle.
 * Interpolates sky dome zenith/horizon/ground colors, sun glow, hemisphere
 * light, directional sunlight, and night factor across canonical hours.
 */
export const DAY_NIGHT_KEYFRAMES = [
  { h: 0.0, zenith: 0x060d1f, horizon: 0x13254a, ground: 0x090b12, sunGlow: 0x6ea4ff, glowStr: 0.18, hemiSky: 0x9abfff, hemiGnd: 0x3d2717, hemiInt: 0.96, dirCol: 0xa6c8ff, dirInt: 0.88, night: 1.0 },
  { h: 5.0, zenith: 0x09142e, horizon: 0x1f3258, ground: 0x0d1018, sunGlow: 0x8cb4ff, glowStr: 0.22, hemiSky: 0xa3c4ff, hemiGnd: 0x422a18, hemiInt: 0.98, dirCol: 0xb2d0ff, dirInt: 0.92, night: 0.86 },
  { h: 6.2, zenith: 0x2c4e8a, horizon: 0xff9a6c, ground: 0x291912, sunGlow: 0xffb36b, glowStr: 0.78, hemiSky: 0xffd2b3, hemiGnd: 0x5c361c, hemiInt: 1.20, dirCol: 0xffb978, dirInt: 1.40, night: 0.16 },
  { h: 8.8, zenith: 0x266ec7, horizon: 0x9cd2ff, ground: 0x282118, sunGlow: 0xfff0b8, glowStr: 0.56, hemiSky: 0xfff0d4, hemiGnd: 0x633a1e, hemiInt: 1.35, dirCol: 0xffe2a8, dirInt: 1.68, night: 0.0 },
  { h: 12.5, zenith: 0x1d62c0, horizon: 0xb2e0ff, ground: 0x2d241a, sunGlow: 0xfff8db, glowStr: 0.64, hemiSky: 0xfff6e0, hemiGnd: 0x693f21, hemiInt: 1.44, dirCol: 0xffebb8, dirInt: 1.82, night: 0.0 },
  { h: 16.0, zenith: 0x2a5fa8, horizon: 0xffd194, ground: 0x2a1e14, sunGlow: 0xffcf7d, glowStr: 0.68, hemiSky: 0xffe5b8, hemiGnd: 0x61371b, hemiInt: 1.32, dirCol: 0xffd285, dirInt: 1.62, night: 0.05 },
  { h: 17.8, zenith: 0x2f295e, horizon: 0xff7042, ground: 0x21120e, sunGlow: 0xff8547, glowStr: 0.88, hemiSky: 0xffb88c, hemiGnd: 0x4f2915, hemiInt: 1.15, dirCol: 0xff9454, dirInt: 1.36, night: 0.36 },
  { h: 19.3, zenith: 0x0b1533, horizon: 0x35274f, ground: 0x100d14, sunGlow: 0x9675c9, glowStr: 0.30, hemiSky: 0x9cb8f5, hemiGnd: 0x3f2616, hemiInt: 0.98, dirCol: 0xa6c4ff, dirInt: 0.92, night: 0.90 },
  { h: 24.0, zenith: 0x060d1f, horizon: 0x13254a, ground: 0x090b12, sunGlow: 0x6ea4ff, glowStr: 0.18, hemiSky: 0x9abfff, hemiGnd: 0x3d2717, hemiInt: 0.96, dirCol: 0xa6c8ff, dirInt: 0.88, night: 1.0 }
];

/**
 * Default initial state factories for CathedralEnvironment constructor.
 */
export const INITIAL_ENV_DEFAULTS = {
  sanctuaryTopY: 1.05,
  vesselBaseY: 2.45,
  brickRepeat: [6, 5],
  ashlarRepeat: [4, 4],
  asyncFrameSliceMs: 8.5
};

/**
 * Creates a fresh bell ring state object for the cathedral bell towers.
 *
 * @returns {object} Initial bell ring state
 */
export function createInitialBellRingState() {
  return {
    active: false,
    mode: 'hourly',
    hour: 9,
    strikeCount: 9,
    isAngelus: false,
    startedAtElapsed: -999,
    lastStrikeRelTime: 0,
    totalDuration: 0,
    strikeEvents: [],
    lastTriggeredEventIdx: -1,
    lastTriggeredStrikeAt: -999
  };
}

/**
 * Creates a fresh day/night state object for UI and environment sync.
 *
 * @returns {object} Initial day/night state
 */
export function createInitialDayNightState() {
  return {
    solarHour: 9.5,
    clockSolarHour: 9.5,
    phaseKey: 'morning',
    phaseLabel: 'Ban sáng',
    icon: '☀️',
    clockText: '09:30',
    nightFactor: 0,
    mode: 'auto',
    bellRinging: false,
    bellMode: 'hourly',
    bellHour: 9,
    santaFlying: false
  };
}

/**
 * Creates a fresh Santa Claus flying sleigh state object.
 *
 * @returns {object} Initial Santa fly state
 */
export function createInitialSantaFlyState() {
  return {
    active: false,
    cycleSec: 180,
    visitDurationSec: 65,
    manualStartElapsed: -999,
    manualDurationSec: 65
  };
}

/**
 * Progress step metadata for incremental asynchronous cathedral construction.
 */
export const ASYNC_BUILD_STEPS_META = [
  { pct: 12, sub: 'Đang dệt thảm đỏ, lát đá cẩm thạch & tường gạch Gothic...' },
  { pct: 20, sub: 'Đang chế tác kính màu Hoa Hồng & đồng hồ tháp chuông...' },
  { pct: 28, sub: 'Đang chạm khắc phù điêu Cung Thánh & biển hiệu Giáo Xứ...' },
  { pct: 36, sub: 'Đang thắp ánh sáng vòm trời & trải thảm Gian Chính...' },
  { pct: 45, sub: 'Đang dựng hàng cột đá & mái vòm đại giáo đường...' },
  { pct: 53, sub: 'Đang dựng vòm Giao Tâm, Đền Đức Mẹ, Đền Thánh Giuse & Đàn Đại Quản Cầm...' },
  { pct: 62, sub: 'Đang dựng Hang Đá Bêlem, Nhà Sinh Hoạt & Ông Già Noel cưỡi tuần lộc...' },
  { pct: 70, sub: 'Đang trang hoàng Bàn Thờ Đại Lễ, Giảng Đài & giá nến khấn...' },
  { pct: 76, sub: 'Đang dựng Tòa Giải Tội, Bảng Vàng Công Đức & hàng ghế giáo dân...' },
  { pct: 82, sub: 'Đang hợp nhất hình học 3D & tia nắng Cung Thánh...' }
];

/**
 * Shared architectural material parameter definitions.
 */
export const SHARED_MATERIAL_DEFS = {
  goldDefault: { color: 0xe8b954, emissive: 0x8c5811, emissiveIntensity: 0.24, roughness: 0.25, metalness: 0.82 },
  goldSharedIntensity: 0.28,
  stoneLight: { tex: 'stoneAshlar', color: 0xf5e5cc, emissive: 0x2c1809, emissiveIntensity: 0.22, roughness: 0.52, metalness: 0.08 },
  stoneWarm: { tex: 'stoneAshlar', color: 0xe2c399, emissive: 0x2d1708, emissiveIntensity: 0.24, roughness: 0.58, metalness: 0.1 },
  wallRich: { tex: 'brickWall', color: 0xedd7c4, emissive: 0x2a1206, emissiveIntensity: 0.24, roughness: 0.68, metalness: 0.06 },
  roofSlate: { color: 0x24344d, emissive: 0x0d1626, emissiveIntensity: 0.32, roughness: 0.42, metalness: 0.36, doubleSide: true },
  vaultAzure: { color: 0x293b63, emissive: 0x16213d, emissiveIntensity: 0.48, roughness: 0.6, metalness: 0.14, doubleSide: true },
  vaultCream: { color: 0x6b472a, emissive: 0x271508, emissiveIntensity: 0.34, roughness: 0.68, doubleSide: true },
  marbleCream: { color: 0xf3e4c8, emissive: 0x2b1b0c, emissiveIntensity: 0.16, roughness: 0.28, metalness: 0.08 },
  marbleRose: { color: 0x8a332e, emissive: 0x240908, emissiveIntensity: 0.18, roughness: 0.3, metalness: 0.12 },
  brightGold: { color: 0xffe599, emissive: 0xffb338, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.86 },
  bronzeGold: { color: 0xc89236, emissive: 0x5c3608, emissiveIntensity: 0.32, roughness: 0.28, metalness: 0.84 },
  wood: { tex: 'wood', roughness: 0.44, metalness: 0.06 },
  darkWalnut: { tex: 'wood', color: 0x5b3018, roughness: 0.42, metalness: 0.08 },
  crimsonVelvet: { color: 0x8e1422, emissive: 0x290408, emissiveIntensity: 0.25, roughness: 0.62 },
  marianBlue: { color: 0x2b6fd6, emissive: 0x0e2a66, emissiveIntensity: 0.28, roughness: 0.38 },
  ivoryStatue: { color: 0xfff8eb, emissive: 0x3b2a16, emissiveIntensity: 0.2, roughness: 0.32 }
};

/**
 * Flower bouquet and candle flame helper parameters.
 */
export const BOUQUET_FLAME_CONFIG = {
  leafColor: 0x2d6b38,
  leafRoughness: 0.7,
  flowerColors: [0xfffbf0, 0xfff5e4, 0xffd6dd, 0xffe9b8],
  flowerEmissive: 0x4d3420,
  flowerEmissiveIntensity: 0.2,
  flowerRoughness: 0.45,
  urnGeo: [0.26, 0.14, 0.48, 10],
  urnY: 0.24,
  foliageGeo: [0.36, 10, 8],
  foliageY: 0.56,
  foliageScale: [1.25, 0.85, 1.0],
  blossomGeo: [0.095, 7, 6],
  blossomCount: 16,
  blossomPhiFactor: 0.72,
  blossomThetaStep: 2.399,
  blossomRadius: 0.36,
  blossomScaleX: 1.25,
  blossomScaleY: 0.9,
  flameColor: 0xffce6b,
  flameOpacity: 0.95,
  flameScaleX: 0.65,
  flameScaleY: 1.15
};

/**
 * Basilica lighting rig, volumetric god-rays, and floating dust motes config.
 */
export const LIGHTING_CONFIG = {
  hemi: { skyColor: 0xffebc2, groundColor: 0x5e361b, intensity: 1.30 },
  mobileMaxWidth: 820,
  shadowMapMobile: 1024,
  shadowMapDesktop: 2048,
  dir: {
    color: 0xffd894,
    intensity: 1.64,
    pos: [5.5, 24, 9],
    near: 2,
    far: 88,
    left: -21,
    right: 21,
    top: 34,
    bottom: -46,
    bias: -0.0012
  },
  sanctuaryPointLights: [
    { color: 0xffc966, intensity: 7.6, distance: 32, decay: 1.2, pos: [0, 7.6, -11.6], phase: 0 },
    { color: 0xffe5a3, intensity: 5.2, distance: 36, decay: 1.15, pos: [0, 16.5, -2.8], phase: 2.3 }
  ],
  chapelPointLights: [
    { color: 0x9fd0ff, intensity: 2.9, distance: 19, decay: 1.25, pos: [-15.5, 5.2, -2.8] },
    { color: 0xffcf7d, intensity: 2.9, distance: 19, decay: 1.25, pos: [15.5, 5.2, -2.8] }
  ],
  navePointLight: {
    color: 0xffcd82,
    intensity: 3.65,
    distance: 30,
    decay: 1.2,
    y: 9.0,
    zPositions: [9.5, 23.5]
  },
  godRays: [
    { x: 0.0, y: 9.8, z: -13.5, w: 5.4, h: 14.5, rotZ: 0.0, opacity: 0.32 },
    { x: -2.4, y: 9.2, z: -12.6, w: 3.4, h: 13.6, rotZ: 0.22, opacity: 0.22 },
    { x: 2.4, y: 9.2, z: -12.6, w: 3.4, h: 13.6, rotZ: -0.22, opacity: 0.22 },
    { x: 0.0, y: 13.5, z: -2.8, w: 5.8, h: 18.0, rotZ: 0.06, opacity: 0.20 },
    { x: -13.5, y: 7.4, z: -2.8, w: 3.6, h: 11.2, rotZ: -0.36, opacity: 0.18 },
    { x: 13.5, y: 7.4, z: -2.8, w: 3.6, h: 11.2, rotZ: 0.36, opacity: 0.18 },
    { x: -5.2, y: 9.2, z: 7.8, w: 2.8, h: 12.8, rotZ: 0.32, opacity: 0.13 },
    { x: 5.2, y: 9.2, z: 16.2, w: 2.8, h: 12.8, rotZ: -0.32, opacity: 0.13 }
  ],
  godRayColor: 0xffdf9a,
  godRayPhaseStep: 1.1,
  dust: {
    count: 420,
    spanX: 24.0,
    minY: 0.4,
    spanY: 17.5,
    minZ: -14.5,
    spanZ: 44.0,
    minSpeed: 0.18,
    spanSpeed: 0.38,
    color: 0xffe29a,
    size: 0.28,
    opacity: 0.72
  }
};

/**
 * Basilica floor, inlaid compass medallions, and crimson carpet runner config.
 */
export const FLOOR_CONFIG = {
  marbleRoughness: 0.32,
  marbleMetalness: 0.09,
  mainFloorSize: [28.4, 52.8],
  mainFloorPos: [0, 0, 7.1],
  transeptFloorSize: [38.2, 9.4],
  transeptFloorPos: [0, 0.002, -2.75],
  medallionRoughness: 0.25,
  medallionMetalness: 0.22,
  crossingStarSize: [8.4, 8.4],
  crossingStarPos: [0, 0.009, -2.8],
  narthexStarSize: [5.0, 5.0],
  narthexStarPos: [0, 0.009, 27.2],
  carpetRoughness: 0.76,
  carpetMetalness: 0.05,
  mainCarpetSize: [2.86, 39.0],
  mainCarpetPos: [0, 0.015, 12.3],
  trimGeo: [0.05, 0.022, 39.0],
  trimSides: [-1.44, 1.44],
  trimY: 0.016,
  trimZ: 12.3,
  crossCarpetSize: [2.15, 32.6],
  crossCarpetPos: [0, 0.013, -2.8]
};

export * from './cathedral-interior-config.js';
export * from './cathedral-narthex-facade-config.js';
export * from './cathedral-exterior-config.js';
export * from './cathedral-runtime-config.js';

