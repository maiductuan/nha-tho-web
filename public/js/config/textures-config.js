/**
 * Configuration constants, color palettes, and layout metrics for procedural
 * 3D cathedral canvas textures.
 *
 * @module public/js/config/textures-config
 */

/** Full-circle radian constant */
export const TWO_PI = Math.PI * 2;

/** Half-PI radian constant */
export const HALF_PI = Math.PI / 2;

/** Standard texture anisotropy levels */
export const ANISOTROPY_HIGH = 8;
export const ANISOTROPY_MED = 4;

/** Stained glass color palettes by liturgical window theme */
export const STAINED_GLASS_PALETTES = {
  amber: ['#ffcf6b', '#f59e2d', '#d94e1f', '#ffeaa8', '#4f8fc9', '#e3642b'],
  rose: ['#ffbe5c', '#e63e4a', '#5386d6', '#ffd984', '#3ca374', '#c92e58'],
  royal: ['#ffd875', '#3e7ad9', '#d6453a', '#64b5f6', '#f2a23a', '#48a878'],
  marian: ['#82c8ff', '#2e74d4', '#fff1b8', '#5fa9f2', '#e8c455', '#1d4ea6'],
  emerald: ['#ffd972', '#2f9e66', '#d48c2a', '#6ad49b', '#e85d35', '#276fbf']
};

/** Stained glass window layout metrics */
export const STAINED_GLASS_CFG = {
  w: 256, h: 512, cellW: 28, cellH: 32, startPad: 16, endX: 240, endY: 496,
  outerPad: 2, outerShrink: 4, innerPad: 6, innerShrink: 12, hashX: 7, hashY: 13,
  glowX: 128, glowY: 170, glowR0: 12, glowR1: 140, glowStopMid: 0.45,
  crossLineW: 4, vX: 114, vY: 92, vW: 28, vH: 185, hX: 74, hY: 142, hW: 108, hH: 28,
  borderW: 10, borderPad: 8, borderWRect: 240, borderHRect: 496, archY: 156, archR: 86
};

/** Rose window 12-petal color palettes */
export const ROSE_WINDOW_PALETTES = {
  royal: ['#2a65d4', '#e03e4b', '#ffcf63', '#52a7f7', '#35a170', '#f08729'],
  marian: ['#2c73de', '#7cc7ff', '#fff0b3', '#1e4da8', '#e6bc4c', '#a8dcff'],
  joseph: ['#e59d2c', '#2e8f5e', '#ffe294', '#c74b2b', '#4982cf', '#ffd066']
};

/** Rose window geometry & tracery constants */
export const ROSE_WINDOW_CFG = {
  size: 512, center: 256, rimR: 248, auraR0: 14, auraR1: 238, auraFillR: 236,
  stop1: 0.35, stop2: 0.72, primaryIdx: 2, petalCount: 12,
  startY: -56, ctrlX: 34, ctrlY: -142, tipY: -222, petalStrokeW: 5,
  roundelY: -184, roundelOuterR: 21, roundelStrokeW: 4, roundelInnerR: 9, colShift: 2,
  traceryRadii: [236, 152, 94, 48], outerStrokeW: 12, innerStrokeW: 7, goldInset: 3, goldStrokeW: 1.8,
  spokeStart: -48, spokeEnd: -152, spokeW: 5, coreR: 42,
  crossShort: 6, crossLong: 30, crossSpanShort: 12, crossSpanLong: 60, crossHPos: 26, crossHSpan: 52
};

/** Crossing floor medallion layout constants */
export const CROSSING_MEDALLION_CFG = {
  size: 512, center: 256,
  baseDiscs: [
    [246, '#6b2220'],
    [232, '#ead5b0'],
    [206, '#3a2216'],
    [192, '#cfa974']
  ],
  ringRadii: [244, 232, 206, 192, 118, 56], ringLineW: 3.5,
  points: 8, angleStep: Math.PI / 4, tipY: -186, sideX: 34, sideY: -64, baseY: -24,
  centerDiscR: 48, centerStrokeW: 4, cShort: 5, cLong: 28, cSpanShort: 10, cSpanLong: 56
};

/** Bell tower clock layout constants */
export const BELL_CLOCK_CFG = {
  size: 512, cx: 256, cy: 256, outerR: 244, outerStrokeW: 14,
  dialR0: 18, dialR1: 224, dialStop: 0.7, dialFillR: 226,
  filigreeR: 152, filigreeW: 4, coreR: 88, coreW: 5,
  starPoints: 8, starStep: Math.PI / 4, starTipY: -72, starBaseX: 12, starBaseY: -18,
  totalTicks: 60, halfTurnTicks: 30, hourMod: 5, rHourIn: 204, rMinIn: 212, rTickOut: 220,
  wHour: 5, wMin: 2, totalHours: 12, halfTurnHours: 6, numeralR: 180, bossR: 16, bossStrokeW: 3,
  numerals: ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
};

/** Cathedral terracotta & sandstone brick shades */
export const BRICK_WALL_PALETTE = [
  '#a8583b', '#b56343', '#9c4e33', '#be6e4b', '#ad5c3e', '#c47852', '#94482e', '#b86847'
];

/** Carved limestone ashlar block shades */
export const STONE_ASHLAR_SHADES = ['#ead5b7', '#dfc6a2', '#e7d0b0', '#d8be98', '#efe0c6'];

/** Red carpet border strip definitions [x, width, color] */
export const CARPET_BORDER_STRIPS = [
  [18, 12, '#e2b155'], [482, 12, '#e2b155'],
  [42, 5, '#f6d588'], [465, 5, '#f6d588'],
  [62, 3, '#c89238'], [447, 3, '#c89238']
];

/** Surface texture geometry & color parameters */
export const SURFACE_TEX_CFG = {
  carpet: {
    scrollStartY: 16, scrollStepY: 32, scrollRadius: 6, scrollLeftX: 54, scrollRightX: 458, scrollLineW: 2.2,
    diamondY: 82, diamondX: 96, outerLineW: 3, innerLineW: 2.5, ringRadius: 44,
    petalCount: 4, petalStart: -12, petalCtrlX: 16, petalCtrlY: -34, petalTipY: -58, centerDotRadius: 9,
    stopOuter: 0.14, stopMid: 0.5, stopInner: 0.86
  },
  marble: {
    veinW: 1.6, groutW: 2, startOffX: 10, startBaseY: 25, startHashMult: 17, startHashMod: 50,
    cp1x: 50, cp1y: 10, cp2x: 80, cp2y: 95, endX: 120, endY: 80, gridCount: 4, diamondHalf: 9
  },
  wood: {
    rowStep: 2, freqY: 0.14, waveAmp: 12, noiseRange: 10, noiseOffset: 5,
    maxByte: 255, minR: 30, baseR: 78, minG: 15, baseG: 40, scaleG: 0.55, minB: 8, baseB: 21, scaleB: 0.3
  },
  altar: {
    stopMid: 0.82, topTrimH: 14, botTrimY: 224, botTrimH: 18, laceStartX: 8, laceStepX: 16, laceY: 242, laceRadius: 7,
    medY: 118, outerR: 56, outerW: 5, innerR: 47, innerW: 2,
    vX: -7, vY: -36, vW: 14, vH: 72, hX: -28, hY: -14, hW: 56, hH: 13,
    flankXs: [102, 410], flankVX: 4, flankVY: 96, flankVW: 8, flankVH: 44, flankHX: 16, flankHY: 109, flankHW: 32, flankHH: 8
  },
  brick: {
    rows: 16, cols: 8, mortar: 3.2, half: 0.5,
    hashRowMult: 31, hashColOffset: 8, hashColMult: 17, hashCrossMult: 7,
    bevelLight: 2.2, bevelDark: 2.4, grainPadX: 5, grainPadY: 4, grainPadW: 10, grainScaleH: 0.45,
    beltBandH: 8, beltShadowOffset: 7, beltShadowH: 2
  },
  ashlar: {
    rows: 8, cols: 4, rowMult: 13, colOffset: 4, colMult: 7,
    padOuter: 2, padTotalOuter: 4, padInner: 4, padTotalInner: 8
  }
};

/** Relative time thresholds in seconds */
export const TIME_THRESHOLDS = {
  msPerSec: 1000, secPerMin: 60, minPerHr: 60, hrPerDay: 24, maxRelativeDays: 30
};

/** Honor board layout constants */
export const HONOR_BOARD_CFG = {
  width: 768, height: 1024, maxRows: 5,
  stop1: 0.18, stop2: 0.85, glowY: 115, glowR0: 10, glowR1: 290, glowStop: 0.55, glowH: 420,
  outerPad: 18, outerShrink: 36, outerRad: 22, outerLineW: 10,
  innerPad: 32, innerShrink: 64, innerRad: 16, innerLineW: 3,
  cornerInset: 42, cornerRadius: 8,
  crossY: 66, titleMargin: 120, titleY: 113, subY: 147, noteMargin: 104, noteY: 176,
  divX: 76, divY: 198, divLineW: 2, diamondTopY: 191, diamondBotY: 205, diamondHalfW: 8,
  cardX: 52, cardMarginW: 104, cardStartY: 220, cardH: 114, cardGapY: 14, cardRadius: 14,
  badgeOffsetX: 34, badgeOffsetY: 33, badgeRadius: 18,
  topThreeColors: ['#f6c445', '#d9e0e8', '#df9b5c'],
  topCutoff: 3, topLineW: 2.4, regLineW: 1.5, rightPad: 18,
  minNameW: 120, namePadW: 84, nameOffsetX: 64,
  msgPadW: 44, msgOffsetX: 22, line1OffsetY: 70, line2OffsetY: 93
};

/** Confessional grille & sign layout constants */
export const CONFESSIONAL_TEX_CFG = {
  grilleSize: 256, center: 128, r0: 18, r1: 155, stopMid: 0.55,
  crossVX: 118, crossVY: 42, crossVW: 20, crossVH: 172, crossHX: 74, crossHY: 86, crossHW: 108,
  slatW: 10, step: 32, bevelW: 2, bevelEnd: 258, frameW: 14, framePad: 7, frameSize: 242,
  signW: 860, signH: 416, outerPad: 12, outerShrink: 24, outerRad: 18, outerLineW: 6,
  innerPad: 24, innerShrink: 48, innerRad: 12, innerLineW: 2, headerY: 66,
  anonX: 58, anonY: 104, anonMarginW: 116, anonH: 82, anonRad: 16, anonBotY: 186, anonLineW: 3,
  anonTextY: 146, subTextY: 224,
  pillX: 48, pillY: 264, pillMarginW: 96, pillH: 72, pillRad: 36, pillLineW: 3,
  pillTextMargin: 128, pillTextY: 300, hintY: 372
};

/** Good deed frame layout constants */
export const GOOD_DEED_CFG = {
  canvasW: 1050, canvasH: 450, designW: 1400, designH: 600,
  photoX: 30, photoY: 32, photoW: 868, photoH: 536,
  storyX: 920, storyY: 32, storyMarginRight: 30, storyH: 536,
  maxStoryLines: 7, storyLineStep: 35,
  emptyGlowR0: 24, emptyGlowR1: 520, emptyGlowPad: 24, emptyGlowShrink: 48,
  lx: 36, ly: 36, lw: 470, lh: 528, lRad: 16, lLineW: 2.5,
  iconY: 175, titleY: 295, sub1Y: 355, sub2Y: 390,
  rightStartX: 530, rightMarginW: 566, rHeadY: 165, rLine1Y: 235, rLine2Y: 275, rLine3Y: 315,
  btnW: 700, btnH: 74, btnY: 398, btnRad: 37, btnLineW: 3,
  innerPad: 24, innerShrink: 48, badgeOffY: 36, authorOffY: 78, timeOffY: 114,
  divOffY: 138, divLineW: 1.8, storyStartOffY: 158, ctaH: 50, ctaBottomPad: 18, ctaRad: 25
};

/** Plaque & Banner layout specifications */
export const PLAQUE_BANNER_CFG = {
  gloria: {
    w: 1024, h: 256, cx: 512, cy: 128, gradTop: 16, gradBot: 240, stop1: 0.18, stop2: 0.82,
    rectX: 18, rectY: 20, rectW: 988, rectH: 216, rectRad: 36, glowR0: 20, glowR1: 480,
    b1X: 22, b1Y: 24, b1W: 980, b1H: 208, b1Rad: 32, b1LineW: 7,
    b2X: 34, b2Y: 36, b2W: 956, b2H: 184, b2Rad: 24, b2LineW: 2.5,
    starLeftX: 86, starRightX: 938, starOuterR: 28, starInnerR: 10,
    shadowBlur: 10, shadowY: 3, line1Y: 102, line2Y: 166
  },
  donationBox: {
    w: 512, h: 640, cx: 256, outerPad: 8, outerW: 496, outerH: 624, outerRad: 28,
    glowY: 300, glowR0: 24, glowR1: 260,
    b1Pad: 14, b1W: 484, b1H: 612, b1Rad: 24, b1LineW: 8,
    b2Pad: 26, b2W: 460, b2H: 588, b2Rad: 18, b2LineW: 2.5,
    crossY: 74, titleY: 138, subY: 184, medY: 312, medR1: 82, medW1: 5, medR2: 68, medW2: 2,
    heartY: 316, note1Y: 434, note2Y: 468,
    btnX: 44, btnY: 514, btnW: 424, btnH: 72, btnRad: 36, btnStrokeW: 3, btnTextY: 550
  },
  hallSign: {
    w: 1024, h: 256, cx: 512, cy: 128, gradTop: 12, gradBot: 244, stop1: 0.22, stop2: 0.78,
    outerPad: 16, outerW: 992, outerH: 224, outerRad: 34, glowR0: 24, glowR1: 460,
    b1Pad: 22, b1W: 980, b1H: 212, b1Rad: 28, b1LineW: 7,
    b2Pad: 34, b2W: 956, b2H: 188, b2Rad: 22, b2LineW: 2.5,
    shadowBlur: 10, shadowY: 3, line1Y: 98, line2Y: 166
  },
  wallBanner: {
    w: 1536, h: 150, designW: 2048, designH: 200, cx: 1024,
    outerX: 12, outerY: 10, outerW: 2024, outerH: 180, outerRad: 26,
    innerX: 20, innerY: 18, innerW: 2008, innerH: 164, innerRad: 20, strokeW: 6,
    line1Y: 70, line2Y: 136, maxTextW: 1940
  },
  wallCta: {
    w: 1440, h: 150, designW: 1920, designH: 200, cx: 960,
    outerX: 12, outerY: 10, outerW: 1896, outerH: 180, outerRad: 28,
    b1X: 20, b1Y: 18, b1W: 1880, b1H: 164, b1Rad: 22, b1StrokeW: 6,
    b2X: 30, b2Y: 28, b2W: 1860, b2H: 144, b2Rad: 16, b2StrokeW: 2.5,
    line1Y: 70, line2Y: 136, maxTextW: 1800
  }
};
