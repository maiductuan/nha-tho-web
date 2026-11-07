/**
 * Runtime animation, Santa Claus sleigh, bell ringing, day/night cycle,
 * and free-roam collision & proximity configuration for the 3D Cathedral.
 *
 * Centralizes all parameters for the flying Santa sleigh, articulated bell
 * kinematics, solar/lunar orbital arcs, liturgical vessel lerping, and AABB/circle colliders.
 *
 * @module public/js/config/cathedral-runtime-config
 */

/**
 * Flying Santa Claus & Reindeer Sleigh 3D model and flight trajectory config.
 */
export const SANTA_SLEIGH_CONFIG = {
  rootScale: 1.75, rootPos: [0, 20.5, 53.0],
  // Materials palette for sleigh, Santa suit, reindeer fur, antlers, and Rudolph's nose
  mats: {
    crimsonVelvet: { color: 0xc81422, roughness: 0.35, metalness: 0.15, emissive: 0x5c070e, emissiveInt: 0.75 },
    santaSuit: { color: 0xe01b28, roughness: 0.45, metalness: 0.08, emissive: 0x680a12, emissiveInt: 0.75 },
    goldTrim: { color: 0xffd966, roughness: 0.22, metalness: 0.85, emissive: 0x996b15, emissiveInt: 0.82 },
    whiteFur: { color: 0xffffff, roughness: 0.65, metalness: 0.04, emissive: 0x565c68, emissiveInt: 0.65 },
    darkLeather: { color: 0x221a16, roughness: 0.45, metalness: 0.25, emissive: 0x0c0907, emissiveInt: 0.5 },
    skin: { color: 0xf7c29c, roughness: 0.55, metalness: 0.05, emissive: 0x583622, emissiveInt: 0.55 },
    deerFur: { color: 0x8a5229, roughness: 0.55, metalness: 0.08, emissive: 0x3b1f0c, emissiveInt: 0.65 },
    deerBelly: { color: 0xdcc09e, roughness: 0.6, metalness: 0.05, emissive: 0x4e3c26, emissiveInt: 0.55 },
    antler: { color: 0xf4dfb8, roughness: 0.4, metalness: 0.2, emissive: 0x6b552c, emissiveInt: 0.65 },
    sack: { color: 0xc69453, roughness: 0.72, metalness: 0.05, emissive: 0x4a3114, emissiveInt: 0.58 },
    rudolphNoseColor: 0xff222b, lanternCoreColor: 0xfff0b8, reinColor: 0xffe28a
  },
  // Golden runners, velvet sleigh coach body, lanterns, and overflowing toy sack
  sleigh: {
    runnerGeo: [0.10, 0.09, 3.65], curlGeo: [0.32, 0.05, 8, 16, Math.PI * 1.15], strutGeo: [0.045, 0.045, 0.48, 8],
    runnerX: 0.78, runnerY: -0.58, runnerZ: -0.78,
    curlRotY: Math.PI * 0.5, curlRotZ: -Math.PI * 0.15, curlY: -0.26, curlZ: 1.02,
    strutZs: [-2.05, -0.85, 0.35], strutY: -0.34,
    crossBarGeo: [0.04, 0.04, 1.56, 8], crossBarZs: [-2.05, 0.35], crossBarY: -0.45,
    floorGeo: [1.52, 0.16, 2.95], floorPos: [0, -0.10, -0.82],
    sideWallGeo: [0.12, 0.76, 2.85], sideTrimGeo: [0.055, 0.055, 2.92, 10],
    sideWallX: 0.74, sideWallY: 0.32, sideWallZ: -0.82, sideTrimY: 0.72,
    backrestGeo: [1.58, 1.05, 0.16], backrestPos: [0, 0.46, -2.22], backrestRotX: -0.18,
    backCrestGeo: [0.79, 0.79, 0.16, 16, 1, false, 0, Math.PI],
    backCrestRotX: Math.PI * 0.5 - 0.18, backCrestPos: [0, 0.98, -2.31],
    frontHoodGeo: [1.56, 0.68, 0.18], frontHoodPos: [0, 0.25, 0.58], frontHoodRotX: 0.36,
    frontTrimGeo: [0.06, 0.06, 1.62, 10], frontTrimPos: [0, 0.58, 0.69],
    benchGeo: [1.36, 0.24, 0.68], benchPos: [0, 0.12, -0.42],
    lanternGeo: [0.13, 10, 10], lanternX: 0.82, lanternY: 0.62, lanternZ: 0.64,
    lanternSpriteColor: 0xffdf80, lanternSpriteOpacity: 0.85, lanternSpriteScale: 1.45,
    toySackGeo: [0.68, 14, 12], toySackScale: [1.12, 1.18, 0.95], toySackPos: [-0.12, 0.68, -1.52],
    gifts: [
      { pos: [0.38, 0.56, -1.35], size: [0.46, 0.44, 0.44], col: 0x168d46 },
      { pos: [-0.36, 0.52, -1.02], size: [0.40, 0.38, 0.40], col: 0x1e5ec9 },
      { pos: [0.18, 0.95, -1.48], size: [0.38, 0.36, 0.38], col: 0xd92662 },
      { pos: [-0.15, 1.28, -1.55], size: [0.34, 0.34, 0.34], col: 0x8b2fc9 }
    ],
    giftRoughness: 0.35, giftMetalness: 0.15, giftEmissiveInt: 0.35, giftRibScale: [1.04, 1.04, 0.22]
  },
  // Santa Claus figure with waving right arm pivot
  santa: {
    pos: [0, 0.25, -0.32],
    torsoGeo: [0.36, 0.46, 0.92, 14], torsoPos: [0, 0.54, 0],
    bellyGeo: [0.42, 14, 12], bellyScale: [1.04, 0.95, 0.92], bellyPos: [0, 0.48, 0.10],
    coatHemGeo: [0.44, 0.08, 10, 20], coatHemPos: [0, 0.12, 0.02],
    frontStripGeo: [0.14, 0.88, 0.12], frontStripPos: [0, 0.55, 0.44],
    beltGeo: [0.43, 0.055, 8, 20], beltPos: [0, 0.42, 0.06],
    buckleGeo: [0.18, 0.16, 0.08], bucklePos: [0, 0.42, 0.50],
    headGeo: [0.28, 14, 12], headPos: [0, 1.18, 0.04],
    noseGeo: [0.065, 10, 10], nosePos: [0, 1.18, 0.31],
    beardGeo: [0.27, 12, 12], beardScale: [1.05, 1.22, 0.85], beardPos: [0, 0.98, 0.22],
    mustacheGeo: [0.09, 8, 8], mustacheScale: [1.35, 0.65, 0.75], mustacheX: 0.09, mustacheY: 1.11, mustacheZ: 0.29,
    hatBrimGeo: [0.27, 0.075, 10, 18], hatBrimRotX: Math.PI * 0.5 - 0.15, hatBrimPos: [0, 1.36, 0.02],
    hatConeGeo: [0.26, 0.58, 14], hatConePos: [0, 1.62, -0.06], hatConeRotX: -0.35,
    hatPomGeo: [0.11, 10, 10], hatPomPos: [0, 1.88, -0.18],
    leftArmGeo: [0.10, 0.11, 0.56, 10], leftArmPos: [0.42, 0.78, 0.22], leftArmRotX: Math.PI * 0.36, leftArmRotZ: -0.22,
    leftCuffGeo: [0.11, 0.04, 8, 12], leftCuffPos: [0.48, 0.66, 0.46],
    rightPivotPos: [-0.42, 0.88, 0.04], rightArmGeo: [0.10, 0.11, 0.62, 10], rightArmPos: [-0.18, 0.26, 0.05], rightArmRotZ: 0.58,
    rightCuffGeo: [0.11, 0.045, 8, 12], rightCuffPos: [-0.34, 0.50, 0.08],
    rightMittenGeo: [0.11, 10, 10], rightMittenPos: [-0.40, 0.58, 0.08]
  },
  // Reindeer team (2 pairs + Rudolph leader), reins, and stardust trail
  deer: {
    configs: [
      { x: -0.78, z: 2.35, isRudolph: false, phase: 0.0 },
      { x: 0.78, z: 2.35, isRudolph: false, phase: 1.4 },
      { x: -0.78, z: 4.35, isRudolph: false, phase: 2.8 },
      { x: 0.78, z: 4.35, isRudolph: false, phase: 4.2 },
      { x: 0.0, z: 6.35, isRudolph: true, phase: 5.5 }
    ],
    baseY: 0.02, bodyGeo: [0.23, 0.25, 1.18, 10], chestGeo: [0.25, 10, 10],
    neckGeo: [0.13, 0.18, 0.58, 10], headGeo: [0.24, 0.24, 0.44], snoutGeo: [0.16, 0.15, 0.24],
    earGeo: [0.06, 0.20, 6], tailGeo: [0.08, 0.24, 8],
    legUpperGeo: [0.065, 0.05, 0.52, 8], legLowerGeo: [0.048, 0.04, 0.44, 8],
    antStemGeo: [0.026, 0.035, 0.52, 6], antTineGeo: [0.018, 0.025, 0.28, 6],
    torsoPos: [0, 0.34, 0], chestPos: [0, 0.32, 0.52], rumpPos: [0, 0.35, -0.52],
    tailPos: [0, 0.52, -0.74], tailRotX: -0.55, neckPos: [0, 0.66, 0.66], neckRotX: 0.42,
    collarGeo: [0.19, 0.045, 8, 14], collarRotX: Math.PI * 0.5 + 0.42, collarPos: [0, 0.56, 0.62],
    bellGeo: [0.065, 8, 8], bellPos: [0, 0.42, 0.78],
    headPos: [0, 0.94, 0.86], snoutPos: [0, 0.90, 1.12],
    rudolphNoseR: 0.085, normalNoseR: 0.055, noseSeg: 10, nosePos: [0, 0.93, 1.26],
    rudolphHaloColor: 0xff2b36, rudolphHaloOpacity: 0.95, rudolphHaloScale: 1.35, rudolphHaloPos: [0, 0.93, 1.30],
    earX: 0.16, earY: 1.08, earZ: 0.78, earRotZ: 0.65,
    antX: 0.09, antY: 1.06, antZ: 0.80, antRotZ: 0.38, antRotX: -0.25, stemPos: [0, 0.25, 0],
    tine1X: 0.08, tine1Y: 0.24, tine1Z: 0.08, tine1RotZ: 0.55, tine1RotX: 0.45,
    tine2X: 0.05, tine2Y: 0.38, tine2Z: -0.06, tine2RotZ: 0.48, tine2RotX: -0.35,
    legPivotY: 0.24, legUpperPos: [0, -0.22, 0], legLowerPos: [0, -0.56, -0.04], legLowerRotX: -0.22,
    hoofGeo: [0.09, 0.08, 0.12], hoofPos: [0, -0.78, -0.06], legX: 0.15, legZ: 0.46,
    reinGeo: [0.022, 0.022, 6.4, 6], reinX: 0.52, reinY: 0.62, reinZ: 3.05,
    leadReinGeo: [0.02, 0.02, 1.95, 6], leadReinRotZ: 0.26, leadReinX: 0.26, leadReinY: 0.62, leadReinZ: 5.75,
    auraColor: 0xffd27a, auraOpacity: 0.42, auraScale: [9.5, 4.8, 1], auraPos: [0, 0.5, 1.6],
    sparkleCount: 16, sparkleColors: [0xffefaa, 0xffb84d, 0xffffff], sparkleOpacity: 0.8,
    sparkleBaseZ: -2.6, sparkleStepZ: 0.48, sparkleBaseX: 0.65, sparkleFreqX: 1.7, sparkleAmpX: 0.35,
    sparkleBaseY: -0.35, sparkleFreqY: 1.3, sparkleAmpY: 0.35,
    sparkleMinScale: 0.32, sparkleStartScale: 1.15, sparkleStepScale: 0.05, sparklePhaseStep: 0.65
  },
  // Figure-8 flight path, banking/pitching, and galloping leg kinematics
  flight: {
    defaultCycleSec: 240, defaultVisitDur: 65, fadeWindow: 6.0,
    entryAltOffset: 28.0, exitAltOffset: 30.0, speed: 0.16, dtStep: 0.02,
    ampX: 34.0, baseY: 19.6, ampY1: 2.2, ampY2: 0.7, baseZ: 53.0, ampZ: 12.5,
    pitchScale: 0.85, maxRoll: 0.32, rollScale: 9.5,
    armFreqZ: 4.6, armAmpZ: 0.34, armFreqX: 2.3, armAmpX: 0.14,
    haloBase: 1.25, haloFreq: 6.5, haloAmp: 0.25,
    gallopFreq: 9.2, gallopSwing: 0.62, gallopCounterOff: 0.55, gallopBackScale: 0.92,
    deerBobAmp: 0.14, deerPitchAmp: 0.11,
    spBasePulse: 0.65, spAmpPulse: 0.35, spFreq: 7.5, spScaleBase: 0.78, spScaleAmp: 0.36,
    spOpBase: 0.42, spOpAmp: 0.48, spWaveFreqY: 5.2, spWaveAmpY: 0.16, spWaveFreqX: 4.4, spWaveAmpX: 0.12
  }
};

/**
 * Bell ringing, day/night cycle, and liturgical/candle/dust animation constants.
 */
export const ANIMATOR_CONFIG = {
  allowedTimeModes: ['auto', 'day', 'sunset', 'night'],
  // Articulated tower bell pendulum swing, clapper strike, and acoustic schedule
  bell: {
    hoursInDay: 24, hoursInHalfDay: 12, angelusHours: [6, 12, 18],
    midnightChimeTimes: [0.08, 0.88, 1.68], chimeFreq: 523.25, chimeSubFreq: 261.63, chimeAmp: 0.54, chimeDecay: 4.0,
    bellModulo: 4, midnightTollCount: 10, midnightFirstToll: 2.90, midnightTollInterval: 2.10,
    tollFreq: 392.0, tollSubFreq: 196.0, midnightTollAmp: 0.62, midnightTollDecay: 5.2,
    hourlyTollCount: 4, hourlyFirstToll: 0.08, hourlyTollInterval: 2.40, hourlyTollAmp: 0.58, hourlyTollDecay: 4.8,
    midnightDuration: 24.5, hourlyDuration: 10.5,
    preMassStrikeCount: 5, preMassFirstToll: 0.08, preMassInterval: 2.10, preMassAmp: 0.62, preMassDecay: 5.0, preMassDuration: 11.5,
    defaultSolarHour: 9, restDampRate: 6.0, rampUpSec: 1.1, ringDownLeadSec: 0.35, minRingDownSpan: 0.5, ringDownExp: 1.85,
    strikeVibWindow: 1.15, strikeVibDecay: 4.8, strikeVibAmp: 0.68, vibFreqSin: 135.0, vibFreqCos: 165.0,
    pendulumPeriod: 2.20, towerPhaseOff: 0.45, yokeSwingZ: 0.36, yokeSwingX: 0.22,
    clapPhaseLag: 0.34, clapPow: 0.68, clapSwingZ: 0.44, clapVibZ: 0.12, clapSwingX: 0.28, clapVibX: 0.10,
    shellRotZ: 0.048, shellRotX: 0.038, shellPosX: 0.024, shellPosZ: 0.018, shellPulseR: 0.020, shellPulseY: 0.012,
    glowVibScale: 2.8, glowSwingScale: 0.75, glowVibOp: 0.28
  },
  // 24-hour solar/lunar cycle, sky gradient interpolation, and fairy light chase modes
  dayNight: {
    cycleMs: 3600000, dayFraction: 0.75, nightFraction: 0.25,
    dawnStartHour: 5.5, daySpanHours: 13.75, duskStartHour: 19.25, nightSpanHours: 10.25,
    overrideHours: { day: 10.25, sunset: 17.65, night: 22.0 },
    canonicalHours: [0, 6, 12, 18], midnightCooldownSec: 120, canonicalCooldownSec: 360,
    phases: [
      { min: 5.2, max: 7.2, key: 'dawn', label: 'Bình minh', icon: '🌅' },
      { min: 7.2, max: 11.2, key: 'morning', label: 'Ban sáng', icon: '☀️' },
      { min: 11.2, max: 14.5, key: 'noon', label: 'Ban trưa', icon: '☀️' },
      { min: 14.5, max: 17.0, key: 'afternoon', label: 'Buổi chiều', icon: '🌤️' },
      { min: 17.0, max: 19.15, key: 'sunset', label: 'Hoàng hôn', icon: '🌇' }
    ],
    defaultNightPhase: { key: 'night', label: 'Đêm Bêlem', icon: '🌙' },
    sunArcR: 78, sunArcH: 72, sunBaseZ: 22, sunArcZ: 14, sunMinVisibleY: -6,
    moonNightWrapAdd: 4.75, moonArcR: 72, moonMinY: 12, moonArcH: 66, moonZ: 28, moonMinNightFactor: 0.22,
    sunDirNightThreshold: 0.65, sunDirMinY: 4, sunDirSubZ: 14,
    starNightThreshold: 0.18, starNightSpan: 0.82, starOpBase: 0.86, starOpFreq: 2.4, starOpAmp: 0.14, starRotSpeed: 0.004,
    dirMaxX: 16, dirScaleX: 0.22, dirMinY: 14, dirScaleY: 0.36, dirDayZ: 14, dirNightPos: [5.5, 24, 16],
    fogBaseHex: 0x261408, fogLerp: 0.35,
    fairyNightBase: 0.72, fairyNightAmp: 0.28, fairyPatternSec: 6.5, fairyPatternCount: 3,
    fairyMode0Freq: 6.8, fairyMode0PhaseScale: 1.5, fairyMode1Freq: 5.2, fairyMode1High: 0.95, fairyMode1Low: 0.18,
    fairyMode2Base: 0.55, fairyMode2Amp1: 0.30, fairyMode2Freq1: 9.5, fairyMode2PhaseScale: 2.0,
    fairyMode2Amp2: 0.15, fairyMode2Freq2: 14.2, fairyMinBright: 0.12, fairyAltThreshold: 0.72,
    bethlehemStarBase: 5.2, bethlehemStarNightAdd: 1.4, bethlehemStarFreq: 3.4, bethlehemStarAmp: 0.45,
    babyHaloBase: 2.25, babyHaloFreq: 2.8, babyHaloAmp: 0.22,
    grottoLightNightAdd: 0.38, grottoLightFreq: 2.6, grottoLightAmp: 0.35,
    lanternBase: 1.85, lanternNightAdd: 0.85, lanternFreq: 3.1, lanternAmp: 0.14
  },
  // Frame-by-frame candle flicker, liturgical vessel elevation, god rays, and dust drift
  update: {
    altarFlameBase: 0.92, altarFlameFreq1: 7.5, altarFlameAmp1: 0.08, altarFlameFreq2: 13.1, altarFlameAmp2: 0.04,
    altarFlameScaleX: 0.30, altarFlameScaleY: 0.54, altarFlameWaveFreq: 6.0, altarFlameWaveAmp: 0.012,
    votiveBase: 0.9, votiveFreq: 8.2, votiveAmp: 0.1, votiveScaleX: 0.18, votiveScaleY: 0.32,
    sancLightFreq: 2.1, sancLightAmp: 0.25,
    crossHaloBoost: 2.1, crossHaloBase: 8.4, crossHaloFreq: 1.6, crossHaloAmp: 0.42,
    defaultVesselBaseY: 2.45, vesselLerpRate: 3.8, hostRestX: -0.17, hostRestAddY: 0.03, chaliceRestX: 0.18,
    offertoryHostAddY: 0.30, offertoryChaliceAddY: 0.27, offertoryHaloOp: 0.45, offertoryBeamOp: 0.24,
    elevateHostAddY: 0.84, elevateWaveFreq: 2.2, elevateWaveAmp: 0.03, elevateHostHaloOp: 0.96, elevateHostBeamOp: 0.62,
    elevateChaliceAddY: 0.78, elevateChaliceHaloOp: 0.88, elevateChaliceBeamOp: 0.58,
    communionHaloOp: 0.55, communionBeamOp: 0.32, blessingHaloOp: 0.42, blessingBeamOp: 0.55,
    chaliceHaloOffY: 0.16, minVisibleOp: 0.004,
    eucharistHaloBase: 1.72, eucharistHaloFreq: 3.0, eucharistHaloAmp: 0.18,
    godRayBase: 0.88, godRayFreq: 1.1, godRayAmp: 0.15,
    dustSwayFreq: 0.8, dustSwaySpeed: 0.08, dustMaxY: 18.2, dustMinY: 0.35, dustSpanX: 23.0,
    vipSlotCount: 3, vipHaloRotSpeed: 0.45,
    confessionalBusyScaleX: 1.0, confessionalIdleScaleX: 0.26, confessionalBusyPosX: 0.41, confessionalIdlePosX: 0.66,
    confessionalLerpRate: 7.5, grilleEmissiveBase: 0.78, grilleEmissiveFreq: 5.2, grilleEmissiveAmp: 0.10
  }
};

/**
 * Static collision obstacles, bounds, floor elevations, and proximity thresholds.
 */
export const COLLISION_CONFIG = {
  // Kneeler occupancy highlight opacities and deterministic prayer slot offsets
  kneelerHighlight: {
    vipOccupiedOp: 0.92, vipIdleOp: 0.20, vipBeamOccupiedOp: 0.48,
    altarOccupiedOp: 0.56, altarIdleOp: 0.08
  },
  defaultKneelSlotIdx: 3, candlePrayerHashMult: 31, candlePrayerMod: 9,
  candlePrayerCenterIdx: 4, candlePrayerStepX: 0.34, candlePrayerZ: -6.35,
  // Floor step elevation ramps for the Sanctuary platform and Community Hall porch
  elevation: {
    hallMinZ: 38.1, hallMaxZ: 54.9, hallFrontMaxX: -12.75, hallBackMinX: -25.2,
    hallStepTopX: -13.60, hallStepSpanX: 0.85, hallFloorY: 0.25,
    sanctStepStartZ: -7.20, sanctStepSpanZ: 0.40, sanctStepRiseY: 0.21,
    sanctSteps: [
      { minZ: -7.60, baseZ: -7.20, baseY: 0.0 },
      { minZ: -8.00, baseZ: -7.60, baseY: 0.21 },
      { minZ: -8.40, baseZ: -8.00, baseY: 0.42 },
      { minZ: -8.80, baseZ: -8.40, baseY: 0.63 },
      { minZ: -9.20, baseZ: -8.80, baseY: 0.84 }
    ],
    sanctTopY: 1.05
  },
  // Static 2D AABB and circle colliders for pews, pillars, shrines, walls, grotto, and hall
  obstacles: {
    pewRows: 14, pewFirstZ: 2.20, pewRowSpacing: 1.55, pewZMinOff: -0.25, pewZMaxOff: 0.29,
    pewXSpans: [[-5.30, -1.70], [1.70, 5.30], [-10.70, -7.60], [7.60, 10.70]],
    pillarZs: [-6.9, 1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9],
    crossingPierZs: [-6.9, 1.5], crossingPierR: 0.66, navePierR: 0.54, pillarX: 7.05,
    choirColXs: [-6.2, -2.55, 2.55, 6.2], choirColR: 0.34, choirColZMin: 28.61, choirColZMax: 29.29,
    fixedBoxes: [
      [-12.80, -2.50, -8.55, -7.65], [2.50, 12.80, -8.55, -7.65],
      [-18.6, -16.45, -4.45, -1.15], [16.45, 18.6, -4.45, -1.15],
      [-16.65, -15.65, -5.25, -3.90], [15.65, 16.65, -5.25, -3.90],
      [-19.0, -12.68, -12.0, -6.55], [12.68, 19.0, -12.0, -6.55],
      [-19.0, -12.68, 1.10, 32.75], [12.68, 19.0, 1.10, 32.75],
      [-28.0, -6.92, 32.42, 33.18], [-4.68, -1.72, 32.42, 33.18],
      [1.72, 4.68, 32.42, 33.18], [6.92, 28.0, 32.42, 33.18],
      [-3.95, -2.95, 30.70, 31.70], [2.95, 3.95, 30.70, 31.70],
      [-10.62, -8.68, 26.18, 27.52], [8.25, 11.05, 25.45, 28.25],
      [16.80, 23.6, 41.05, 51.95], [-25.4, -24.15, 38.0, 55.0],
      [-25.4, -13.5, 37.9, 38.75], [-25.4, -13.5, 54.25, 55.1],
      [-16.15, -15.45, 38.1, 43.85], [-16.15, -15.45, 49.15, 54.9],
      [-14.15, -13.55, 38.1, 43.25], [-14.15, -13.55, 49.75, 54.9],
      [17.6, 18.9, 40.2, 41.5], [17.6, 18.9, 51.5, 52.8],
      [18.8, 20.1, 38.8, 40.0], [-14.8, -13.6, 35.8, 37.0],
      [-14.8, -13.6, 56.0, 57.2], [-4.55, -3.05, 68.85, 70.35],
      [3.05, 4.55, 68.85, 70.35]
    ],
    benchRotThreshold: 0.7, benchHalfShort: 0.28, benchHalfLong: 1.18,
    boardBoxes: [[-10.15, -8.15, -6.45, -5.25], [8.15, 10.15, -6.45, -5.25]]
  },
  // Outer walkability boundary limits and player collision circle parameters
  bounds: {
    minZ: -9.05, maxZ: 68.8, naveMaxAbsX: 12.68, courtyardMinZ: 33.15, courtyardMaxAbsX: 26.2,
    transeptMinZ: -6.55, transeptMaxZ: 1.10, transeptMaxAbsX: 16.35,
    defaultPlayerRadius: 0.27, collisionPasses: 2, minDistSq: 1e-6
  },
  // Proximity detection radii and anchor coordinates for interactive stations
  proximity: {
    pewMaxDist: 1.55, benchMaxDist: 2.0, benchOccupiedRadius: 0.38, benchFallbackDist: 30.0,
    kneelMaxDist: 1.95, candleMaxDist: 2.65,
    candleStands: [[-5.85, -8.25], [5.85, -8.25], [-16.15, -4.55], [16.15, -4.55]],
    candleFrontMaxZ: -6.1, candleFrontMaxAbsX: 2.8, candleFrontDist: 1.5, candleFarDist: 99,
    boardMaxDist: 2.45, boardLeftPos: [-8.85, -5.35], boardRightPos: [8.85, -5.35],
    confessionalMaxDist: 2.75, confessionalFrontPos: [-9.05, 27.35],
    grottoBoxMaxDist: 1.75, shrineMaxDist: 2.85,
    marianMaxX: -12.2, shrineMinZ: -6.2, shrineMaxZ: 0.8, marianPos: [-15.35, -2.8],
    josephMinX: 12.2, josephPos: [15.35, -2.8],
    grottoMaxDist: 3.25, grottoMinX: 11.8, grottoMaxX: 18.2, grottoMinZ: 41.5, grottoMaxZ: 51.5,
    grottoCenterX: 16.15, grottoCenterZ: 46.5, grottoHalfSpanZ: 2.6,
    hallMaxDist: 4.25, hallMaxX: -10.5, hallMinX: -25.2, hallMinZ: 37.8, hallMaxZ: 55.2,
    hallInsideMaxX: -13.2, hallInsideMinX: -24.6, hallInsideMinZ: 38.2, hallInsideMaxZ: 54.8,
    hallFrontEdgeX: -13.6, hallCenterZ: 46.5, hallHalfSpanZ: 4.5
  }
};

/**
 * Orchestrator initialization defaults and progressive build step percentages.
 */
export const CATHEDRAL_ORCHESTRATOR_CONFIG = {
  brickRepX: 6, brickRepY: 5, ashlarRep: 4,
  sanctuaryTopY: 1.05, vesselBaseY: 2.45,
  defaultBellHour: 9, inactiveTime: -999, defaultSolarHour: 9.5,
  santaCycleSec: 180, santaVisitDurSec: 65, frameSliceMs: 8.5,
  pctSteps: [12, 20, 28, 36, 45, 53, 62, 70, 76, 82]
};
