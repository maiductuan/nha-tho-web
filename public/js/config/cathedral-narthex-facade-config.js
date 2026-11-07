/**
 * Architectural configuration for the Rear Narthex & Pipe Organ (`narthex-organ.js`),
 * Twin Gothic Bell Towers & Exterior Facade (`facade-towers.js`),
 * and Oak Pews, Chandeliers & Sacred Stations (`furniture-pews.js`, `sacred-stations.js`).
 *
 * Organization:
 * 1. `NARTHEX_ORGAN_CONFIG`: Rear Triple Portals, tympanums, Holy Water fonts, Choir Loft, and 38-pipe Organ.
 * 2. `FACADE_TOWERS_CONFIG`: Main pitched roof, flèche spire, Galerie des Rois, and twin 40.4m Bell Towers.
 * 3. `FURNITURE_PEWS_CONFIG`: Sanctuary kneelers, 28 carved oak pews, 2-tier chandeliers, and stone benches.
 * 4. `SACRED_STATIONS_CONFIG`: 72-candle votive racks, Honor Donation boards, Confessional, and Baptistery Font.
 *
 * @module public/js/config/cathedral-narthex-facade-config
 */

/**
 * Rear Narthex, Open Triple Portals, Holy Water Fonts, Choir Loft & Pipe Organ config.
 * Used by `buildRearNarthexChoirLoftAndOrgan` in `public/js/cathedral/narthex-organ.js`.
 */
export const NARTHEX_ORGAN_CONFIG = {
  rearZ: 32.8,
  upperWallGeo: [27.8, 14.9, 0.64], upperWallY: 12.95,
  lintelXs: [-5.8, 5.8], lintelGeo: [2.08, 1.10, 0.64], lintelY: 4.95,
  piers: [
    { x: -10.43, w: 6.94 }, { x: -3.20, w: 2.88 },
    { x: 3.20, w: 2.88 }, { x: 10.43, w: 6.94 }
  ],
  pierH: 5.50, pierD: 0.64, pierY: 2.75,
  extRoseY: 14.5, extRoseZOff: 0.42, extRoseR: 2.8,
  doors: [
    { x: 0, w: 3.4, h: 5.4, isCentral: true },
    { x: -5.8, w: 2.2, h: 4.3, isCentral: false },
    { x: 5.8, w: 2.2, h: 4.3, isCentral: false }
  ],
  portal: {
    topBarAddW: 0.64, topBarH: 0.30, topBarD: 0.78, topBarAddY: 0.15, casingZOff: 0.01,
    jambW: 0.28, jambAddH: 0.02, jambD: 0.74, jambXOff: 0.14,
    col1TopR: 0.11, col1BotR: 0.13, col1AddH: 0.22, colSeg: 10, col1XOff: 0.32, col1AddY: 0.22, col1ZOff: 0.44,
    col2TopR: 0.09, col2BotR: 0.11, col2AddH: 0.18, col2XOff: 0.52, col2AddY: 0.18, col2ZOff: 0.52,
    archRScale: 0.52, archAddY: 0.28,
    tympanumEmissive: 0xffd584, tympanumEmissiveInt: 1.15, tympanumRoughness: 0.22,
    tympanumSeg: 20, tympanumZOff: 0.38,
    innerArchAddR: 0.06, innerArchTube: 0.11, innerArchRadSeg: 10, innerArchTubSeg: 22, innerArchZOff: 0.42,
    outerArchAddR: 0.24, outerArchTube: 0.14, outerArchTubSeg: 24, outerArchZOff: 0.48,
    gableSpanAdd: 0.62, centralGableAddY: 1.35, sideGableAddY: 0.95, gableBaseAddY: 0.15,
    slopeBeamH: 0.20, slopeBeamD: 0.34,
    finialVGeo: [0.11, 0.65, 0.11], finialVAddY: 0.28,
    finialHGeo: [0.42, 0.10, 0.11], finialHAddY: 0.38, finialZOff: 0.54,
    leafWScale: 0.48, pivotInX: 0.04, pivotZOff: 0.28, openRotY: 1.24,
    leafD: 0.16, trimW: 0.05, trimD: 0.20, trimInX: 0.03,
    ringGeo: [0.12, 0.025, 8, 14], ringXFactor: 0.76, ringY: 1.42, ringZOff: 0.11
  },
  font: {
    x: 3.45, z: 31.2,
    baseGeo: [0.32, 0.42, 0.22, 12], baseY: 0.11,
    pedGeo: [0.16, 0.24, 0.82, 12], pedY: 0.62,
    bowlGeo: [0.46, 0.20, 0.24, 16], bowlY: 1.12,
    waterGeo: [0.40, 16], waterColor: 0x72c8ff, waterEmissive: 0x2068a8,
    waterEmissiveInt: 0.55, waterRoughness: 0.12, waterMetalness: 0.2, waterY: 1.245
  },
  loft: {
    slabGeo: [14.6, 0.46, 4.0], slabPos: [0, 7.1, 30.65],
    frontTrimGeo: [14.8, 0.24, 0.24], frontTrimPos: [0, 7.36, 28.62],
    colXs: [-6.2, -2.55, 2.55, 6.2], colGeo: [0.26, 0.30, 6.9, 12], colY: 3.45, colZ: 28.95,
    railTopGeo: [14.6, 0.14, 0.18], railTopPos: [0, 8.35, 28.72],
    balSpanX: 6.8, balStepX: 0.68, balGeo: [0.055, 0.065, 1.0, 8], balY: 7.82, balZ: 28.72,
    intRoseZOff: 0.36
  },
  organ: {
    towerX: 4.75, towerY: 7.35, towerZ: 31.55,
    caseGeo: [3.2, 3.2, 1.4], caseY: 1.6,
    crownGeo: [3.45, 0.32, 1.55], crownY: 8.95,
    pipeCount: 11, pipeCenterIdx: 5, pipeDivisor: 6,
    pipeBaseH: 3.8, pipeSpanH: 2.6, pipeBaseR: 0.075, pipeSpanR: 0.045, pipeSeg: 10,
    pipeStartX: -1.35, pipeStepX: 0.27, pipeBaseY: 2.8, pipeZ: 0.65,
    positivGeo: [5.6, 1.8, 1.1], positivPos: [0, 8.25, 31.65],
    posPipeCount: 13, posPipeCenterIdx: 6, posPipeDivisor: 7,
    posPipeBaseH: 1.2, posPipeSpanH: 1.15, posPipeR: 0.055, posPipeSeg: 8,
    posPipeStartX: -2.16, posPipeStepX: 0.36, posPipeBaseY: 9.15, posPipeZ: 31.08
  }
};

/**
 * Twin Monumental 40.4m Gothic Bell Towers, Clock Faces, Swinging Bells & Roof config.
 */
export const FACADE_TOWERS_CONFIG = {
  defaultRearZ: 32.8,
  clockMat: { emissive: 0xffe4a3, emissiveIntensity: 0.92, roughness: 0.24, metalness: 0.25 },
  belfryCoreMat: { color: 0x150d08, emissive: 0x090503, emissiveIntensity: 0.2, roughness: 0.85 },
  bronzeBellMat: { color: 0xf2c14e, emissive: 0x9e6310, emissiveIntensity: 0.42, roughness: 0.18, metalness: 0.88 },
  /**
   * Steep Slate Nave Roof, Rear Gable Wall, Oculus Window, and Apex Cross geometry.
   * Defines raking cornices, slate gable pitch, and golden summit cross dimensions.
   */
  roofAndGable: {
    gableHalfW: 7.35, gableBaseY: 20.42, gableApexY: 25.82,
    roofLen: 31.25, roofMidZ: 17.02, roofSlopeThick: 0.26, roofSlopeYSub: 0.08,
    roofRidgeSize: [0.42, 0.44], roofRidgeYSub: 0.04,
    gableDepth: 0.52, gableUvScaleX: 0.18, gableUvScaleY: 0.22, gableZOff: -0.16,
    rakingStoneAddL: 0.35, rakingStoneH: 0.44, rakingStoneD: 0.68, rakingStoneZOff: 0.28,
    rakingGoldAddL: 0.42, rakingGoldH: 0.16, rakingGoldD: 0.74, rakingGoldAddY: 0.24, rakingGoldZOff: 0.32,
    oculusRimGeo: [1.05, 0.12, 10, 20], oculusY: 22.45, oculusRimZOff: 0.42,
    oculusPaneGeo: [0.98, 20], oculusEmissive: 0xffd984, oculusEmissiveInt: 0.9,
    oculusRoughness: 0.25, oculusPaneZOff: 0.40,
    crossPedGeo: [0.86, 0.72, 0.86], crossPedY: 26.05, crossZOff: 0.28,
    crossVGeo: [0.30, 2.8, 0.30], crossVY: 27.6,
    crossHGeo: [1.65, 0.28, 0.30], crossHY: 28.02
  },
  /**
   * Galerie des Rois (Gallery of Kings) arcade niches, columns, and statues above the portals.
   */
  galerie: {
    botCorniceGeo: [14.4, 0.34, 0.66], botCorniceY: 8.42, botCorniceZOff: 0.36,
    topCorniceGeo: [14.6, 0.38, 0.72], topCorniceY: 10.68, topCorniceZOff: 0.38,
    goldFriezeGeo: [14.65, 0.14, 0.76], goldFriezeY: 10.92, goldFriezeZOff: 0.40,
    colSpanX: 6.0, colStepX: 1.5, colGeo: [0.11, 0.13, 1.92, 10], colY: 9.55, colZOff: 0.52,
    capGeo: [0.32, 0.16, 0.32], capY: 10.45,
    nicheOffX: 0.75, statueGeo: [0.14, 0.20, 1.18, 8], statueY: 9.22,
    headGeo: [0.13, 8, 8], headY: 9.92,
    buttressXs: [-3.25, 3.25], buttressGeo: [0.92, 20.4, 0.78], buttressY: 10.2, buttressZOff: 0.42,
    ringYs: [6.4, 13.6, 20.15], ringGeo: [1.06, 0.24, 0.90], ringZOff: 0.44,
    centralTopCorniceGeo: [15.2, 0.48, 0.86], centralTopCorniceY: 20.42,
    centralTopGoldGeo: [15.3, 0.16, 0.92], centralTopGoldY: 20.72
  },
  /**
   * Twin 40.4m Bell Towers, 3-tier Gothic lancets, illuminated clock dials,
   * swinging bronze bells with clappers, and octagonal lantern spires.
   */
  towers: {
    tx: 10.45, towerFrontZOff: 0.92, towerMidZ: 31.12, tw: 5.9, td: 5.2,
    lowerShaftH: 14.4, lowerShaftD: 0.86, lowerShaftY: 7.2, lowerShaftZOff: 0.49,
    midShaftH: 9.8, midShaftY: 19.3,
    cornerFactor: 0.46,
    fButtressGeo: [0.88, 28.8, 0.92], fButtressY: 14.4, fButtressZSub: 0.12,
    rButtressGeo: [0.88, 14.4, 0.92], rButtressY: 21.6,
    tierYs: [6.4, 13.6, 20.6, 24.2], fullSquareMinY: 13.6,
    courseAddD: 0.56, frontCourseD: 1.48, frontCourseZOff: 0.38,
    stoneCourseAddW: 0.58, stoneCourseH: 0.42,
    goldCourseAddW: 0.68, goldCourseH: 0.16, goldCourseAddD: 0.10, goldCourseAddY: 0.24,
    winZOff: 0.04, tier1WinY: 3.3, tier1WinW: 1.55, tier1WinH: 3.6,
    twinLancetOffs: [-1.08, 1.08], tier2WinY: 9.9, tier2WinW: 1.12, tier2WinH: 4.1,
    tier3WinY: 17.0, tier3WinH: 4.2, tier3SideWinW: 1.08,
    clockY: 22.45, clockZOff: 0.06,
    bezelStoneGeo: [1.38, 0.14, 10, 24], bezelGoldGeo: [1.26, 0.09, 10, 24], bezelGoldZ: 0.05,
    dialGeo: [1.24, 24], dialZ: 0.06,
    hourPivotZ: 0.09, hourShaftGeo: [0.09, 0.62, 0.025], hourShaftY: 0.24,
    hourTipGeo: [0.085, 0.22, 4], hourTipY: 0.58,
    minPivotZ: 0.115, minShaftGeo: [0.065, 0.88, 0.025], minShaftY: 0.36,
    minTipGeo: [0.068, 0.22, 4], minTipY: 0.84,
    centerPinGeo: [0.09, 0.09, 0.06, 12], centerPinZ: 0.125,
    belfryCoreSubW: 1.35, belfryCoreH: 4.3, belfryCoreSubD: 1.95, belfryCoreY: 26.5, belfryCoreZSub: 0.18,
    belfryTopWallH: 0.95, belfryTopWallY: 28.32,
    midPierGeo: [0.68, 3.8, 0.68], midPierY: 26.2,
    bArchOffs: [-1.15, 1.15], bArchGeo: [0.92, 0.11, 8, 18, Math.PI], bArchY: 27.15, bArchZOff: 0.22,
    bellZSub: 0.42, bellY: 26.55, bellPivotAddY: 0.92,
    brkSides: [-0.74, 0.74], axleBrkGeo: [0.14, 0.34, 0.36], axleBrkAddY: 0.04,
    yokeGeo: [1.45, 0.24, 0.32], strapXs: [-0.36, 0.36], strapGeo: [0.10, 0.28, 0.36],
    wheelX: 0.58, wheelRimGeo: [0.46, 0.04, 8, 18], wheelY: -0.10,
    spokeCount: 3, spokeGeo: [0.035, 0.88, 0.035],
    bellCrownGeo: [0.24, 0.36, 0.34, 14], bellCrownY: -0.30,
    bellBodyGeo: [0.34, 0.74, 1.08, 18], bellBodyY: -0.92,
    upperReliefGeo: [0.44, 0.038, 8, 18], upperReliefY: -0.62,
    lowerReliefGeo: [0.61, 0.045, 8, 18], lowerReliefY: -1.14,
    bellLipGeo: [0.74, 0.095, 10, 20], bellLipY: -1.44,
    clapperPivotY: -0.40, clapperRodGeo: [0.035, 0.045, 1.08, 8], clapperRodY: -0.56,
    clapperBallGeo: [0.18, 12, 10], clapperBallY: -1.16,
    belfryGlowColor: 0xffd678, belfryGlowOpacity: 0.72, belfryGlowScale: 4.6,
    belfryGlowY: 26.4, belfryGlowZSub: 0.35,
    topCorniceAdd: 0.82, topCorniceH: 0.52, topCorniceY: 28.95,
    topGoldAdd: 0.92, topGoldH: 0.22, topGoldY: 29.32,
    pinBaseGeo: [0.92, 1.65, 0.92], pinBaseY: 30.05,
    pinSpireGeo: [0.64, 2.35, 4], pinSpireY: 32.05,
    lanternDrumGeo: [2.18, 2.38, 3.1, 8], lanternDrumY: 30.75,
    lanternRingGeo: [2.38, 2.38, 0.34, 8], lanternRingY: 32.35,
    ribColCount: 8, ribColGeo: [0.11, 0.13, 3.2, 8], ribColR: 2.28,
    spireConeGeo: [2.28, 6.5, 8], spireConeY: 35.65,
    spireMidBandGeo: [1.18, 0.09, 8, 16], spireMidBandY: 35.5,
    spireRibR: 1.12, spireRibGeo: [0.035, 0.08, 6.75, 6], spireRibY: 35.6, spireRibTilt: 0.32,
    spireOrbGeo: [0.32, 12, 10], spireOrbY: 38.95,
    spireCrossVGeo: [0.22, 1.85, 0.22], spireCrossVY: 39.95,
    spireCrossHGeo: [1.18, 0.22, 0.22], spireCrossHY: 40.22,
    spireHaloColor: 0xffe494, spireHaloOpacity: 0.85, spireHaloScale: 4.2, spireHaloY: 40.05
  }
};

/**
 * 15 VIP & Altar Kneelers, 56 Velvet-Cushioned Wooden Pews (336 seats),
 * and 8 Suspended Golden Basilica Chandeliers configuration.
 */
export const FURNITURE_PEWS_CONFIG = {
  kneelers: {
    vipVelvet: { color: 0xb01828, emissive: 0x3b060c, emissiveInt: 0.35, roughness: 0.55 },
    vipPositions: [
      { x: 0.0, y: 0.84, z: -8.75 }, { x: -2.10, y: 0.84, z: -8.75 }, { x: 2.10, y: 0.84, z: -8.75 }
    ],
    vipBaseGeo: [0.88, 0.08, 0.64], vipBaseY: 0.04,
    vipCushionGeo: [0.80, 0.10, 0.56], vipCushionY: 0.11,
    vipDeskGeo: [0.80, 0.68, 0.11], vipDeskPos: [0, 0.36, -0.35],
    vipArmGeo: [0.86, 0.08, 0.25], vipArmPos: [0, 0.72, -0.33], vipArmRotX: 0.2,
    vipHaloSize: [1.85, 1.85], vipHaloOpacity: 0.2, vipHaloY: 0.025,
    vipBeamSize: [1.5, 7.5], vipBeamPos: [0, 3.7, 0],
    vipSlotAddY: 0.14, vipSlotAddZ: 0.05,
    altarXOrder: [-0.95, 0.95, -2.05, 2.05, -3.15, 3.15, -4.25, 4.25, -5.35, 5.35, -6.45, 6.45],
    altarStartSlot: 3, altarY: 0.21, altarZ: -7.35,
    altarTrimGeo: [0.78, 0.07, 0.56], altarTrimY: 0.035,
    altarPadGeo: [0.70, 0.09, 0.48], altarPadY: 0.095,
    altarHaloSize: [1.28, 1.28], altarHaloColor: 0xffd27a, altarHaloOpacity: 0.08, altarHaloY: 0.02,
    altarSlotAddY: 0.12, altarSlotAddZ: 0.04
  },
  pews: {
    benchH: 0.075, benchD: 0.48, benchY: 0.425,
    cushionSubW: 0.06, cushionH: 0.04, cushionD: 0.42, cushionY: 0.475, cushionZ: -0.01,
    backH: 0.52, backD: 0.07, backY: 0.71, backZ: 0.215, backRotX: 0.10,
    trimAddW: 0.02, trimH: 0.036, trimD: 0.08, trimY: 0.98, trimZ: 0.24,
    endXOff: 0.04, endPanelGeo: [0.08, 1.0, 0.58], endPanelY: 0.50, endPanelZ: 0.03,
    finialGeo: [0.062, 8, 6], finialY: 1.03,
    midLegGeo: [0.11, 0.41, 0.40], midLegY: 0.205,
    numRows: 14, firstRowZ: 2.20, rowSpacing: 1.55, seatsPerRow: 24,
    innerW: 3.50, innerX: 3.50, innerCols: 7, innerStartX: 2.00, innerStepX: 0.50,
    outerW: 3.00, outerX: 9.15, outerCols: 5, outerStartX: 7.95, outerStepX: 0.60,
    outerLeftBase: 14, outerRightBase: 19,
    seatZOff: -0.05, aisleZOff: -0.75
  },
  chandeliers: {
    zList: [3.6, 9.8, 16.0, 22.2], x: 4.55, y: 9.2,
    chainGeo: [0.025, 0.025, 9.2, 6], chainY: 4.6,
    wheel1Geo: [0.88, 0.045, 8, 20], wheel2Geo: [0.50, 0.038, 8, 16], wheel2Y: 0.42,
    finialGeo: [0.14, 10, 8], finialY: -0.18,
    candleCount: 8, candleR: 0.88, flameSize: 0.26, candleY: 0.16
  }
};

/**
 * Votive Candle Racks, Honor Donation Boards, Confessional Booth & Baptistery Font config.
 */
export const SACRED_STATIONS_CONFIG = {
  votive: {
    unlitWax: { color: 0xe6dcc8, roughness: 0.6 },
    litWax: { color: 0xfff7e0, emissive: 0xffae38, emissiveInt: 0.72, roughness: 0.34 },
    stands: [
      { x: -5.85, y: 0.42, z: -8.25, rotY: 0 }, { x: 5.85, y: 0.42, z: -8.25, rotY: 0 },
      { x: -16.15, y: 0.0, z: -4.55, rotY: Math.PI / 2 }, { x: 16.15, y: 0.0, z: -4.55, rotY: -Math.PI / 2 }
    ],
    cupGeo: [0.046, 0.04, 0.115, 8], trayGeo: [1.26, 0.055, 0.17],
    stemGeo: [0.09, 0.28, 0.84, 10], stemY: 0.42,
    tiers: 3, tierBaseY: 0.80, tierStepY: 0.21, tierStepZ: 0.19,
    cols: 6, colStartX: -0.48, colStepX: 0.192, cupAddY: 0.08,
    flameSize: 0.29, flameAddY: 0.20, preLitCols: [2, 3], candlesPerStand: 18, phaseStep: 0.65
  },
  boards: {
    configs: [
      { key: 'left', mode: 'top', x: -9.15, z: -5.85, rotY: 0.46, title: 'BẢNG VÀNG TOP CÔNG ÍCH', subtitle: 'VINH DANH TOP 5 ĐÓNG GÓP' },
      { key: 'right', mode: 'recent', x: 9.15, z: -5.85, rotY: -0.46, title: 'CÔNG ÍCH GẦN ĐÂY', subtitle: '5 KHOẢN ĐÓNG GÓP MỚI NHẤT' }
    ],
    scale: 1.22,
    plinthLowerGeo: [1.74, 0.14, 0.52], plinthLowerY: 0.07,
    plinthUpperGeo: [1.62, 0.16, 0.42], plinthUpperY: 0.22,
    backBodyGeo: [1.56, 2.08, 0.13], backBodyY: 1.34,
    outerTrimGeo: [1.62, 2.14, 0.09], outerTrimPos: [0, 1.34, -0.01],
    colXs: [-0.82, 0.82], colGeo: [0.065, 0.075, 2.16, 12], colY: 1.36, colZ: 0.03,
    capGeo: [0.19, 0.11, 0.19], capY: 2.46,
    corniceGeo: [1.86, 0.14, 0.24], cornicePos: [0, 2.48, 0.02],
    crestPedGeo: [0.56, 0.14, 0.16], crestPedPos: [0, 2.60, 0.02],
    crossVGeo: [0.07, 0.40, 0.06], crossVPos: [0, 2.84, 0.02],
    crossHGeo: [0.26, 0.07, 0.06], crossHPos: [0, 2.89, 0.02],
    glowColor: 0xffdf8e, glowOpacity: 0.65, glowScale: 1.25, glowPos: [0, 2.82, 0.02],
    plaqueEmissive: 0xffdfa0, plaqueEmissiveInt: 0.68, plaqueRoughness: 0.30, plaqueMetalness: 0.12,
    plaqueSize: [1.46, 1.95], plaquePos: [0, 1.34, 0.072],
    maxItems: 5
  },
  confessional: {
    x: -9.65, z: 26.85, rotY: 0.42,
    mahogany: { color: 0x763b1c, roughness: 0.38, metalness: 0.1 },
    curtain: { color: 0x5b1224, emissive: 0x1e040a, emissiveInt: 0.35, roughness: 0.68, metalness: 0.05 },
    kneelerPad: { color: 0x7a162c, roughness: 0.62, metalness: 0.04 },
    grille: { emissive: 0xffc66d, emissiveInt: 0.72, roughness: 0.35, metalness: 0.16 },
    lanternGem: { color: 0x34eb83, emissive: 0x22d66f, emissiveInt: 1.4, roughness: 0.2, metalness: 0.1 },
    gemBusyColor: 0xff4f5e, gemBusyEmissive: 0xe62236,
    gemMassColor: 0xf7b940, gemMassEmissive: 0xd98a12,
    basePlinthGeo: [1.76, 0.08, 0.98], basePlinthY: 0.04,
    baseTrimGeo: [1.80, 0.03, 1.02], baseTrimY: 0.085,
    wallBaseY: 0.08, wallH: 2.04,
    backWallW: 1.68, backWallD: 0.07, backWallZ: -0.44,
    sideWallXs: [-0.805, 0.805], sideWallW: 0.07, sideWallD: 0.92,
    divLowerGeo: [0.06, 0.82, 0.86], divLowerY: 0.49,
    divUpperGeo: [0.06, 0.56, 0.86], divUpperY: 1.84,
    intGrilleSize: [0.56, 0.62], intGrillePos: [0.035, 1.22, 0.02],
    priestDoorGeo: [0.74, 1.96, 0.06], priestDoorPos: [-0.405, 1.06, 0.43],
    priestFrameGeo: [0.64, 1.84, 0.072], priestInnerGeo: [0.58, 1.78, 0.078],
    frontGrilleSize: [0.44, 0.54], frontGrillePos: [-0.405, 1.38, 0.472],
    knobGeo: [0.032, 10, 8], knobPos: [-0.16, 1.02, 0.485],
    kneelerStepGeo: [0.54, 0.14, 0.34], kneelerStepPos: [0.43, 0.15, 0.04],
    kneelerCushionGeo: [0.50, 0.055, 0.30], kneelerCushionPos: [0.43, 0.245, 0.04],
    shelfGeo: [0.18, 0.045, 0.62], shelfPos: [0.11, 0.88, 0.02], shelfRotZ: -0.14,
    rodGeo: [0.018, 0.018, 0.76, 10], rodPos: [0.41, 1.98, 0.455],
    curtainGeo: [0.72, 1.84, 0.035], curtainInitScaleX: 0.26, curtainPos: [0.66, 1.04, 0.45],
    pilasterXs: [-0.81, 0.0, 0.81], pilasterGeo: [0.048, 0.056, 2.08, 12], pilasterY: 1.12, pilasterZ: 0.46,
    lanternHouseGeo: [0.16, 0.16, 0.12], lanternHousePos: [0.41, 2.07, 0.48],
    lanternGemGeo: [0.052, 12, 10], lanternGemPos: [0.41, 2.07, 0.54],
    lowerCorniceGeo: [1.90, 0.11, 1.08], lowerCornicePos: [0, 2.16, 0.02],
    signBackingGeo: [1.82, 0.90, 0.14], signBackingPos: [0, 2.66, 0.40],
    signFrameGeo: [1.88, 0.96, 0.10], signFramePos: [0, 2.66, 0.39],
    signEmissive: 0xffe4a8, signEmissiveInt: 0.82, signRoughness: 0.28, signMetalness: 0.1,
    signPlaneSize: [1.76, 0.85], signPlanePos: [0, 2.66, 0.476],
    topCapGeo: [1.96, 0.11, 1.06], topCapPos: [0, 3.17, 0.04],
    spireBaseGeo: [0.48, 0.14, 0.24], spireBasePos: [0, 3.29, 0.38],
    crossVGeo: [0.075, 0.42, 0.065], crossVPos: [0, 3.55, 0.38],
    crossHGeo: [0.27, 0.075, 0.065], crossHPos: [0, 3.60, 0.38],
    auraColor: 0xffdf8e, auraOpacity: 0.72, auraScale: 1.35,
    hitBoxGeo: [1.94, 3.45, 1.15], hitBoxPos: [0, 1.72, 0.06],
    queueCoords: [
      { x: -8.35, z: 27.62 }, { x: -7.75, z: 28.25 },
      { x: -7.15, z: 28.88 }, { x: -6.55, z: 29.52 }
    ],
    badgeSize: [0.68, 0.68], badgeY: 0.013,
    badgeFirstOp: 0.72, badgeOtherOp: 0.36, badgeMassOp: 0.16, badgeOccupiedOp: 0.96, badgeBusyOp: 0.68
  },
  baptistery: {
    pos: [9.65, 0, 26.85],
    step1Geo: [1.45, 1.55, 0.16, 8], step1Y: 0.08,
    step2Geo: [1.12, 1.22, 0.16, 8], step2Y: 0.24,
    stemGeo: [0.46, 0.56, 0.62, 8], stemY: 0.62,
    basinGeo: [0.92, 0.58, 0.38, 8], basinY: 1.10,
    waterGeo: [0.80, 8], waterColor: 0x67cbff, waterEmissive: 0x1a68a8,
    waterEmissiveInt: 0.62, waterRoughness: 0.1, waterMetalness: 0.22, waterY: 1.295,
    paschalStandGeo: [0.08, 0.24, 1.12, 10], paschalStandPos: [1.15, 0.64, -0.35],
    paschalWaxGeo: [0.068, 0.068, 1.05, 10], paschalWaxColor: 0xfffaf0,
    paschalWaxEmissive: 0xffc86b, paschalWaxEmissiveInt: 0.4, paschalWaxPos: [1.15, 1.72, -0.35],
    flameSize: 0.45, flamePos: [1.15, 2.34, -0.35], flamePhase: 4.2
  }
};
