/**
 * Architectural configuration for the Basilica Interior:
 * Double-Aisle Gothic Arcade & Vaults (`nave-arcade.js`),
 * Crossing Dome & Transept Chapels (`transept-crossing.js`),
 * and 5-Step Sanctuary, Baldachin Canopy, High Altar, Ambo & Vessels (`sanctuary-altar.js`).
 *
 * Organization:
 * 1. `PILLAR_LANCET_CONFIG`: Clustered Gothic shafts, octagonal plinths, capitals, and lancet frames.
 * 2. `NAVE_ARCADE_CONFIG`: Outer nave/choir walls, Stations of the Cross, triforium, clerestory, and ribbed vaults.
 * 3. `TRANSEPT_CROSSING_CONFIG`: Octagonal crossing lantern dome, Rose Windows, and Marian/Joseph shrines.
 * 4. `SANCTUARY_ALTAR_CONFIG`: 5 marble steps, Communion rail, Baldachin canopy, High Altar, Crucifix, and Ambo.
 *
 * @module public/js/config/cathedral-interior-config
 */

/**
 * Clustered Gothic Pillar & Stained-Glass Lancet Window dimensions.
 * Used by `buildClusteredGothicPillar` and `buildStainedLancetWindow` in `nave-arcade.js`.
 */
export const PILLAR_LANCET_CONFIG = {
  defaultHeight: 17.6,
  defaultRadius: 0.44,
  base1Scale: 3.1, base1H: 0.36, base1Y: 0.18,
  base2TopScale: 1.38, base2BotScale: 1.52, base2H: 0.42, base2Seg: 8, base2Y: 0.57,
  ringLowScale: 1.28, ringLowH: 0.09, ringLowSeg: 12, ringLowY: 0.82,
  shaftSubH: 1.5, shaftBaseY: 0.86, coreTopScale: 0.92, coreBotScale: 1.0, coreSeg: 14,
  subOffsetScale: 0.86, subTopScale: 0.28, subBotScale: 0.31, subSeg: 10,
  midBandScale: 1.24, midBandH: 0.12, midBandYFactor: 0.56,
  capTopScale: 1.58, capBotScale: 1.08, capH: 0.62, capSubY: 0.34,
  abacusH: 0.18, abacusAddY: 0.04,
  lancet: {
    framePad: 0.28, frameDepth: 0.22, emissive: 0xffd584, emissiveIntensity: 1.28, roughness: 0.18,
    paneZ: 0.13, crownRadiusScale: 0.48, crownSeg: 16, crownZ: 0.135,
    ringInnerScale: 0.46, ringOuterScale: 0.55, ringSeg: 18, ringZ: 0.145
  }
};

/**
 * Nave & Sanctuary Gothic Arcade Pillars, Stations of the Cross,
 * Side Aisles, Triforium, Clerestory, and Ribbed Vault Ceiling configuration.
 */
export const NAVE_ARCADE_CONFIG = {
  outerWallX: 13.6,
  naveOuterWallGeo: [0.55, 14.4, 31.4], naveOuterWallPos: [13.6, 7.2, 17.1],
  choirOuterWallGeo: [0.55, 14.4, 8.7], choirOuterWallPos: [13.6, 7.2, -11.15],
  bayZ: [3.6, 7.8, 12.0, 16.2, 20.4, 24.6, 28.8],
  pilasterZOff: 2.1, pilasterGeo: [0.45, 14.0, 0.55], pilasterXOff: 0.32, pilasterY: 7.0,
  extButtressGeo: [0.85, 14.6, 0.72], extButtressXOff: 0.52, extButtressY: 7.3,
  extButtressCapGeo: [0.56, 1.85, 4], extButtressCapY: 15.5,
  outerWinOffX: 0.28, outerWinY: 7.6, outerWinW: 1.72, outerWinH: 5.2,
  rightStationBase: 8, rightStationMaxIdx: 6, stationAnisotropy: 4,
  station: {
    roughness: 0.36, metalness: 0.06, emissive: 0xfff3dc, emissiveIntensity: 0.38,
    inOffX: 0.30, y: 2.82,
    frameGeo: [1.38, 1.80, 0.10], panelGeo: [1.26, 1.68, 0.12],
    crossVGeo: [0.06, 0.32, 0.11], crossVY: 1.04,
    crossHGeo: [0.20, 0.06, 0.11], crossHY: 1.09,
    canvasGeo: [1.20, 1.60], canvasZ: 0.068
  },
  sideAisleCeil: {
    extCorniceGeo: [0.46, 0.42, 31.8], extCorniceOffX: 0.36, extCorniceY: 14.42, naveZ: 17.1,
    roofSlopeGeo: [7.1, 0.22, 31.8], roofSlopeX: 10.45, roofSlopeY: 15.25, roofSlopeRotZ: 0.24,
    ceilGeo: [6.8, 0.35, 31.8], ceilX: 10.35, ceilY: 14.25,
    choirCeilGeo: [6.8, 0.35, 9.2], choirRoofGeo: [7.1, 0.22, 9.2], choirZ: -11.2,
    choirEndWallGeo: [7.0, 15.8, 0.58], choirEndWallY: 7.9, choirEndWallZ: -15.5,
    choirWinY: 7.8, choirWinZ: -15.18, choirWinW: 1.55, choirWinH: 5.0,
    ribZs: [-15.3, -11.4, -6.9, 1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9, 32.7],
    ribGeo: [6.5, 0.22, 0.24], ribY: 14.08
  },
  arcade: {
    pillarX: 7.05,
    navePillarZ: [1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9, 32.8],
    crossingPierR: 0.56, navePierR: 0.43,
    sanctPillars: [
      { z: -6.9, r: 0.58 },
      { z: -11.4, r: 0.46 },
      { z: -15.4, r: 0.46 }
    ],
    sanctBays: [
      { z1: -11.4, z2: -6.9, tex: 'glassAmber' },
      { z1: -15.5, z2: -11.4, tex: 'glassRoyal' }
    ],
    spanPad: 0.08, archBeamW: 0.56, archBeamH: 0.90, archBeamY: 10.2,
    archLegW: 0.42, archLegH: 0.22, archLegSpanScale: 0.52, archLegY: 9.35, archLegZScale: 0.22, archLegRotX: 0.44,
    triforiumWallW: 0.36, triforiumWallH: 2.0, triforiumWallOffX: 0.12, triforiumWallY: 11.5,
    triforiumTopW: 0.62, triforiumTopH: 0.22, triforiumTopY: 12.25,
    balDivisor: 0.8, balMargin: 0.7, balGeo: [0.08, 0.09, 1.35, 8], balOffX: 0.08, balY: 11.45,
    clerestoryWallW: 0.54, clerestoryWallH: 5.45, clerestoryWallY: 15.02,
    minWinSpan: 2.8, winOffX: 0.29, winY: 14.8, winW: 1.45, winH: 2.95
  },
  vault: {
    naveLen: 31.6, naveMidZ: 17.2, slopeWidth: 7.65, pitchAngle: 0.31,
    slopeThick: 0.28, slopeX: 3.52, slopeY: 18.75,
    extRoofAddW: 0.5, extRoofThick: 0.24, extRoofAddL: 0.4, extRoofX: 3.60, extRoofY: 19.05,
    ridgeRibSize: [0.34, 0.34], ridgeRibY: 19.86,
    ribGeo: [7.55, 0.30, 0.28], ribY: 18.72,
    bossGeo: [0.34, 12, 10], bossY: 19.82,
    centerBossGeo: [0.28, 10, 8], centerBossY: 19.84,
    sanctVaultLen: 8.9, sanctVaultMidZ: -11.25,
    sanctRibZs: [-6.9, -11.4, -15.5]
  }
};

/**
 * 26.8m Octagonal Crossing Dome, Rose Windows, and Left/Right Transept Shrines
 * (Đền Đức Mẹ Maria & Đền Thánh Cả Giuse) configuration.
 */
export const TRANSEPT_CROSSING_CONFIG = {
  domeZ: -2.7, drumRadius: 4.05,
  pendentiveInnerSub: 0.12, pendentiveOuterR: 9.2, pendentiveSeg: 32, pendentiveY: 17.55,
  sideDeckGeo: [3.2, 0.32, 9.0], sideDeckX: 5.9, sideDeckY: 17.65,
  gableZs: [1.45, -6.85], gableSlopeGeo: [7.65, 1.45, 0.42],
  gableSlopeX: 3.52, gableSlopeY: 18.25, gableSlopeRotZ: 0.31,
  gableApexGeo: [4.8, 1.9, 0.44], gableApexY: 18.65,
  domeBaseY: 17.5, baseRingAddR: 0.15, baseRingTube: 0.34, baseRingRadSeg: 12, baseRingTubSeg: 28,
  drumBotAddR: 0.2, drumH: 3.9, drumSeg: 8, drumY: 1.92,
  drumColor: 0xd9b38c, drumEmissive: 0x2e1808, drumEmissiveInt: 0.36, drumRoughness: 0.58,
  drumWinInset: 0.22, drumWinEmissive: 0xffe09c, drumWinEmissiveInt: 1.35,
  drumWinRoughness: 0.2, drumWinSize: [2.05, 2.45], drumWinY: 1.95,
  drumRibGeo: [0.11, 0.14, 3.95, 8], drumRibInset: 0.05,
  upperRingTube: 0.28, upperRingRadSeg: 10, upperRingY: 3.8,
  cupolaAddR: 0.08, cupolaWSeg: 24, cupolaHSeg: 16, cupolaThetaFactor: 0.52, cupolaY: 3.72,
  meridianCount: 4, meridianSubR: 0.04, meridianTube: 0.12, meridianRadSeg: 8, meridianTubSeg: 24,
  oculusRingGeo: [1.35, 0.22, 10, 20], oculusYScale: 0.96,
  oculusGlowGeo: [1.32, 20], oculusGlowColor: 0xfff3c4, oculusGlowBaseY: 3.78,
  endX: 18.6, endWallGeo: [0.6, 17.8, 8.8], endWallY: 8.9,
  wingWallGeo: [5.4, 17.6, 0.58], wingWallX: 16.1, wingWallY: 8.8,
  aisleSpandrelGeo: [6.8, 3.6, 0.58], aisleSpandrelX: 10.35, aisleSpandrelY: 15.85,
  aisleBeamGeo: [6.8, 0.36, 0.66], aisleBeamY: 14.12,
  sideSpandrelGeo: [0.58, 1.65, 8.6], sideSpandrelX: 7.05, sideSpandrelY: 16.95,
  sideGoldGeo: [0.64, 0.24, 8.6], sideGoldY: 16.18,
  wingCeilGeo: [12.0, 0.45, 8.8], wingCeilX: 12.8, wingCeilY: 16.8,
  wingExtRoofGeo: [12.2, 0.28, 9.0], wingExtRoofX: 12.85, wingExtRoofY: 17.55,
  roseInX: 0.34, roseY: 11.4, roseRadius: 2.25,
  roseWindow: {
    rimAddR: 0.14, rimTube: 0.18, rimRadSeg: 12, rimTubSeg: 32,
    emissive: 0xffe4a3, emissiveInt: 1.35, roughness: 0.18,
    discSeg: 32, discZ: 0.05, auraColor: 0xffe6a6, auraOpacity: 0.42, auraScale: 2.9, auraZ: 0.2
  },
  shrine: {
    x: 17.35, daisGeo: [3.6, 0.24, 1.8], daisPos: [0, 0.12, 0.2],
    altarBoxGeo: [2.5, 1.02, 0.92], altarBoxPos: [0, 0.75, 0.28],
    mensaGeo: [2.74, 0.11, 1.08], mensaPos: [0, 1.30, 0.28],
    frontalGeo: [2.1, 0.72, 0.05], frontalPos: [0, 0.75, 0.75],
    colXs: [-1.25, 1.25], colGeo: [0.12, 0.14, 4.25, 12], colY: 2.36, colZ: -0.25,
    archTopGeo: [2.9, 0.28, 0.75], archTopPos: [0, 4.56, -0.2],
    pedGeo: [0.44, 0.54, 0.56, 12], pedPos: [0, 1.64, -0.18],
    statuePos: [0, 1.88, -0.16],
    maryUrl: '/img/statues/virgin_mary.png?v=20261103statues',
    josephUrl: '/img/statues/st_joseph.png?v=20261103statues',
    statueAnisotropy: 4,
    statueEmissive: 0xfff5e4, statueEmissiveInt: 0.44, statueAlphaTest: 0.28,
    statueRoughness: 0.42, statueMetalness: 0.05,
    statueH: 2.52, maryAspect: 0.342, josephAspect: 0.368, layerZOffsets: [0, -0.024],
    maryGlowColor: 0xaad6ff, josephGlowColor: 0xffe194,
    glowOpacity: 0.72, glowScale: 2.35, glowPos: [0, 2.05, -0.10],
    hitBoxGeo: [2.6, 4.2, 1.4], hitBoxPos: [0, 2.2, 0.1],
    kneelX: 15.35, kneelZOffsets: [-0.58, 0.58],
    kFrameGeo: [0.48, 0.07, 0.72], kFrameY: 0.035,
    kPadGeo: [0.40, 0.09, 0.64], kPadY: 0.09,
    kHaloSize: [1.15, 1.15], maryHaloColor: 0x8ecaff, josephHaloColor: 0xffd27a,
    kHaloOpacity: 0.22, kHaloY: 0.018,
    bouquetX: 16.9, bouquetY: 0.24, bouquetZOff: 1.35, bouquetScale: 0.92
  }
};

/**
 * 5-Step Sanctuary, Communion Rail, Apse, High Altar, Tabernacle, Baldachin Canopy,
 * Jesus Statue, High Cross, Ambo, Presidential Throne & Eucharistic Vessels config.
 */
export const SANCTUARY_ALTAR_CONFIG = {
  topY: 1.05, carpetRoughness: 0.75,
  steps: [
    { h: 0.21, y: 0.105, w: 25.8, d: 11.4, z: -12.9 },
    { h: 0.21, y: 0.315, w: 23.4, d: 11.0, z: -13.1 },
    { h: 0.21, y: 0.525, w: 21.0, d: 10.6, z: -13.3 },
    { h: 0.21, y: 0.735, w: 18.8, d: 10.2, z: -13.5 },
    { h: 0.21, y: 0.945, w: 16.8, d: 9.8, z: -13.7 }
  ],
  stepTrimAddW: 0.04, stepTrimH: 0.045, stepTrimD: 0.06, stepTrimYOff: 0.015, stepTrimZOff: 0.01,
  stepCarpetW: 2.86, stepCarpetH: 0.025, stepCarpetYOff: 0.008,
  rail: {
    w: 9.8, centerX: 7.45, y: 0.21, z: -7.85,
    topBarH: 0.12, topBarD: 0.28, topBarAddY: 0.82,
    goldBarAddW: 0.06, goldBarH: 0.05, goldBarD: 0.30, goldBarAddY: 0.89,
    balCount: 14, balStartX: 2.65, balStepX: 0.68,
    balGeo: [0.065, 0.085, 0.78, 10], balAddY: 0.40
  },
  apse: {
    centerZ: -14.2, radius: 7.45, zDepth: 5.2, segments: 7, arcFactor: 0.88,
    glasses: ['glassEmerald', 'glassMarian', 'glassRoyal', 'glassAmber', 'glassRose', 'glassMarian', 'glassEmerald'],
    panelGeo: [4.45, 18.4, 0.62], panelY: 9.2,
    ribGeo: [0.18, 0.20, 18.4, 8], ribXScale: 0.97, ribZOff: 0.25,
    winMinIdx: 1, winMaxIdx: 5, winXScale: 0.95, winY: 10.6, winZOff: 0.34, winW: 1.85, winH: 7.6,
    gableSlopeGeo: [7.65, 1.5, 0.46], gableSlopeX: 3.52, gableSlopeY: 18.25,
    gableSlopeZ: -15.45, gableSlopeRotZ: 0.31,
    gableCenterGeo: [4.8, 1.95, 0.48], gableCenterY: 18.65,
    domeGeo: [7.85, 24, 14], domeThetaFactor: 0.52,
    domeScale: [1.0, 0.45, 0.82], domePos: [0, 17.6, -14.1],
    archRingGeo: [7.2, 0.26, 10, 28], archRingScale: [1.0, 0.46, 1.0], archRingPos: [0, 17.55, -15.3]
  },
  highAltar: {
    z: -12.45, baseGeo: [5.2, 1.24, 1.68], baseAddY: 0.62,
    mensaGeo: [5.6, 0.14, 1.92], mensaAddY: 1.31,
    clothSize: [4.8, 1.18], clothRoughness: 0.5, clothAddY: 0.64, clothZOff: 0.855,
    colXs: [-2.42, -1.55, -0.78, 0.78, 1.55, 2.42],
    colGeo: [0.085, 0.095, 1.24, 10], colZOff: 0.86,
    tabGeo: [0.96, 1.05, 0.68], tabAddY: 1.90, tabZOff: -0.36,
    tabDomeGeo: [0.62, 0.56, 8], tabDomeAddY: 2.70,
    candleOffsets: [-2.35, -1.85, -1.35, 1.35, 1.85, 2.35],
    waxColor: 0xfff8e6, waxEmissive: 0xffc66d, waxEmissiveInt: 0.48, waxRoughness: 0.35,
    standGeo: [0.055, 0.14, 0.44, 10], standAddY: 1.60, candleZOff: -0.24,
    waxGeo: [0.048, 0.048, 0.56, 10], waxAddY: 2.08,
    flameAddY: 2.46, flameSize: 0.48, flamePhaseStep: 1.3
  },
  baldachin: {
    colCoords: [[-3.05, 1.40], [3.05, 1.40], [-3.05, -1.40], [3.05, -1.40]],
    pedGeo: [0.74, 1.12, 0.74], pedY: 0.56,
    pedCapGeo: [0.82, 0.14, 0.82], pedCapY: 1.18,
    colH: 7.42, colTopR: 0.21, colBotR: 0.25, colSeg: 16, colBaseY: 1.25,
    ringCount: 6, ringGeo: [0.255, 0.04, 8, 16], ringRotXAdd: 0.22, ringBaseY: 2.1, ringStepY: 1.12,
    capGeo: [0.42, 0.25, 0.55, 10], capY: 8.92,
    canopyRoofGeo: [6.85, 0.48, 3.65], canopyRoofY: 9.42,
    valanceGeo: [6.60, 0.52, 3.40], valanceY: 9.02,
    finialGeo: [0.24, 0.85, 8], finialY: 10.08,
    crownDrumGeo: [1.15, 2.35, 1.65, 8], crownDrumY: 10.45,
    orbGeo: [0.48, 14, 12], orbY: 11.65,
    crossVGeo: [0.14, 1.15, 0.14], crossVY: 12.55,
    crossHGeo: [0.68, 0.14, 0.14], crossHY: 12.72
  },
  reredosAndCross: {
    z: -13.62, pillarGeo: [0.56, 0.68, 2.25, 14], pillarAddY: 1.125,
    capGeo: [0.66, 0.58, 0.18, 14], capAddY: 2.32,
    jesusUrl: '/img/statues/jesus_altar.png?v=20261103statues', jesusAnisotropy: 4,
    jesusEmissive: 0xfff5e4, jesusEmissiveInt: 0.48, jesusAlphaTest: 0.28,
    jesusRoughness: 0.40, jesusMetalness: 0.06,
    jesusH: 3.85, jesusAspect: 0.35, jesusBaseAddY: 2.34, jesusLayerZOffsets: [0, -0.03],
    jesusGlowColor: 0xffe494, jesusGlowOpacity: 0.85, jesusGlowScale: 3.6,
    jesusGlowYFactor: 0.82, jesusGlowZOff: -0.14,
    crossZ: -15.35, crossCenterY: 10.25,
    vBeamGeo: [0.46, 5.6, 0.30], hBeamGeo: [3.35, 0.44, 0.30], hBeamAddY: 0.95,
    crossRingGeo: [0.78, 0.09, 10, 28], crossRingZOff: 0.05,
    haloColor: 0xffdf8e, haloOpacity: 0.9, haloScale: 8.6, haloAddY: 0.75, haloZOff: -0.25,
    bouquets: [
      [-3.75, 1.05, -12.55, 1.12], [3.75, 1.05, -12.55, 1.12],
      [-5.85, 1.05, -10.35, 0.98], [5.85, 1.05, -10.35, 0.98],
      [-2.35, 0.42, -7.65, 0.88], [2.35, 0.42, -7.65, 0.88]
    ]
  },
  ambo: {
    pos: [-4.65, -9.75], rotY: 0.12,
    baseGeo: [0.92, 0.18, 0.72], baseY: 0.09,
    pillarGeo: [0.74, 0.96, 0.54], pillarY: 0.66,
    clothGeo: [0.54, 0.66, 0.04], clothPos: [0, 0.70, 0.28],
    crossVGeo: [0.055, 0.34, 0.03], crossVPos: [0, 0.72, 0.305],
    crossHGeo: [0.22, 0.055, 0.03], crossHPos: [0, 0.78, 0.305],
    deskGeo: [0.96, 0.08, 0.66], deskPos: [0, 1.16, 0.02], deskRotX: 0.28,
    bookGeo: [0.56, 0.04, 0.40], bookPos: [0, 1.22, 0.02],
    pageColor: 0xfffdf5, pageEmissive: 0xffe4ad, pageEmissiveInt: 0.38, pageRoughness: 0.48,
    pageGeo: [0.25, 0.03, 0.36], pageX: 0.13, pageY: 1.24, pageZ: 0.02, pageRotZ: 0.08
  },
  throne: {
    pos: [4.65, -10.15], rotY: -0.18,
    seatBaseGeo: [0.84, 0.46, 0.66], seatBaseY: 0.23,
    cushionGeo: [0.76, 0.10, 0.60], cushionY: 0.49,
    backGeo: [0.82, 1.32, 0.12], backPos: [0, 1.02, -0.28],
    backVelvetGeo: [0.64, 1.04, 0.04], backVelvetPos: [0, 1.02, -0.21],
    crossVGeo: [0.05, 0.28, 0.03], crossVPos: [0, 1.36, -0.19],
    crossHGeo: [0.18, 0.05, 0.03], crossHPos: [0, 1.41, -0.19],
    armGeo: [0.10, 0.28, 0.62], armX: 0.40, armY: 0.60, armZ: -0.02
  },
  vessels: {
    mensaAddY: 1.38, altarFrontZ: -12.02,
    corporalGeo: [0.72, 0.016, 0.52], corporalColor: 0xffffff, corporalRoughness: 0.42, corporalAddY: 0.01,
    chaliceX: 0.18, chaliceAddY: 0.02,
    chaliceFootGeo: [0.032, 0.10, 0.065, 12], chaliceFootY: 0.032,
    chaliceStemGeo: [0.025, 0.025, 0.14, 10], chaliceStemY: 0.115,
    chaliceCupGeo: [0.09, 0.045, 0.14, 14], chaliceCupY: 0.22,
    patenGeo: [0.12, 0.095, 0.024, 16], patenX: -0.17, patenAddY: 0.025,
    hostAddY: 0.055,
    hostEmissive: 0xffe9a6, hostEmissiveInt: 1.7, hostRoughness: 0.2,
    hostGeo: [0.125, 0.125, 0.024, 20],
    haloColor: 0xffe494, haloScale: 1.75,
    beamSize: [4.8, 12.5], beamColor: 0xffe399, beamAddY: 5.8, beamZ: -11.6
  }
};
