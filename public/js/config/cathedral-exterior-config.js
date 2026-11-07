/**
 * Architectural configuration for the Sky Dome & Celestial System,
 * Exterior Courtyard Plaza & Hang Đá Bêlem Nativity Grotto, and
 * Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt").
 *
 * Centralizes all shader uniforms, courtyard dimensions, Nativity grotto boulder/cutout
 * geometry, 6-channel fairy light garlands, and Community Hall structural metrics.
 *
 * @module public/js/config/cathedral-exterior-config
 */

/**
 * Sky Dome GLSL shaders, default uniforms, twinkling stars, and Sun/Moon specs.
 */
export const SKY_CELESTIAL_CONFIG = {
  // Default sky gradient and sun direction uniforms
  zenithHex: 0x2a6fc9, horizonHex: 0x9cd2ff, groundHex: 0x231b14,
  sunDir: [0.35, 0.75, 0.55], sunGlowHex: 0xffe4a0, sunGlowStrength: 0.55,
  // Vertex and fragment shaders for procedural sky dome
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uZenithColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uGroundColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunGlowColor;
    uniform float uSunGlowStrength;
    varying vec3 vWorldDir;
    void main() {
      vec3 d = normalize(vWorldDir);
      float h = clamp(d.y, 0.0, 1.0);
      vec3 skyCol = mix(uHorizonColor, uZenithColor, pow(h, 0.55));
      if (d.y < 0.0) {
        skyCol = mix(uHorizonColor, uGroundColor, clamp(-d.y * 3.5, 0.0, 1.0));
      }
      float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
      float halo = pow(sunDot, 10.0) * 0.42 + pow(sunDot, 64.0) * 0.65;
      skyCol += uSunGlowColor * halo * uSunGlowStrength;
      gl_FragColor = vec4(skyCol, 1.0);
    }
  `,
  // Dome sphere, star field particles, and celestial bodies (Sun & Moon)
  domeGeo: [220, 32, 20], domePos: [0, 0, 24], domeRenderOrder: -10,
  starCount: 360, starMinU: 0.14, starSpanU: 0.86, starRadius: 195, starCenterZ: 24, starColor: 0xfff5d6, starSize: 1.45,
  sunCoreGeo: [3.2, 16, 12], sunCoreColor: 0xfff6cf, sunHaloColor: 0xffdf8e, sunHaloOpacity: 0.88, sunHaloScale: 22,
  moonCoreGeo: [2.4, 16, 12], moonCoreColor: 0xf4f8ff, moonHaloColor: 0xaed4ff, moonHaloOpacity: 0.72, moonHaloScale: 16
};

/**
 * Exterior Courtyard Plaza, Perimeter Fence, Lamps, Granite Benches,
 * Hang Đá Bêlem Nativity Grotto, Christmas Trees, and 780+ Fairy Lights config.
 */
export const COURTYARD_GROTTO_CONFIG = {
  // Lawn ground plane, travertine plaza, red carpet paths, and compass medallions
  lawn: {
    color: 0x1e3d24, emissive: 0x09170c, emissiveInt: 0.22, roughness: 0.88, size: [240, 240], pos: [0, -0.05, 28.0],
    plazaRepeat: [22, 15], plazaColor: 0xdfc9a6, plazaRoughness: 0.42, plazaMetalness: 0.06,
    plazaSize: [56.0, 38.0], plazaPos: [0, -0.004, 51.8],
    carpetRoughness: 0.76, carpetMetalness: 0.05, extCarpetSize: [3.16, 36.0], extCarpetPos: [0, 0.014, 49.8],
    extTrimSides: [-1.59, 1.59], extTrimGeo: [0.06, 0.022, 36.0], extTrimY: 0.016, extTrimZ: 49.8,
    branchSize: [16.2, 2.86], grottoBranchPos: [8.1, 0.015, 46.5], hallBranchPos: [-8.1, 0.015, 46.5],
    branchTrimSides: [-1.44, 1.44], branchTrimGeo: [14.6, 0.022, 0.05], branchTrimX: 8.8, branchTrimY: 0.017, branchZ: 46.5,
    medallionRoughness: 0.28, medallionMetalness: 0.2,
    medallion1Size: [5.6, 5.6], medallion1Pos: [0, 0.018, 46.5],
    medallion2Size: [4.6, 4.6], medallion2Pos: [0, 0.018, 60.5]
  },
  // Wrought-iron perimeter fence, stone posts, and grand entrance gate pillars
  fence: {
    ironColor: 0x22262e, ironRoughness: 0.42, ironMetalness: 0.76, sideX: 27.2, sideZ: 51.4,
    railGeo: [0.14, 0.12, 36.4], railY: 1.45, lowWallGeo: [0.46, 0.52, 36.4], lowWallY: 0.26,
    postStartZ: 34.0, postEndZ: 69.6, postStepZ: 4.45, postGeo: [0.62, 1.78, 0.62], postY: 0.89,
    capGeo: [0.25, 10, 8], capY: 1.90, backWingW: 23.6, backGateHalfW: 3.6, backZ: 69.6,
    backWallGeo: [23.6, 0.52, 0.46], backRailGeo: [23.6, 0.12, 0.14],
    backPostStartX: 8.0, backPostEndX: 24.0, backPostStepX: 5.2,
    gatePillarX: 3.8, gatePillarGeo: [1.24, 5.85, 1.24], gatePillarY: 2.925,
    quoinOffs: [-0.54, 0.54], quoinGeo: [0.24, 5.15, 0.24], quoinY: 3.25,
    bandYs: [2.15, 3.85, 5.45], stoneBandGeo: [1.42, 0.24, 1.42], goldBandGeo: [1.46, 0.10, 1.46], goldBandAddY: 0.14,
    plinthGeo: [1.50, 0.72, 1.50], plinthY: 0.36, baseGoldGeo: [1.54, 0.12, 1.54], baseGoldY: 0.75,
    gateCapGeo: [1.52, 0.40, 1.52], gateCapY: 5.95, gateSpireGeo: [0.72, 1.52, 4], gateSpireY: 6.90,
    archBeamGeo: [8.9, 0.46, 0.72], archBeamY: 6.12, archFriezeGeo: [6.35, 0.24, 0.56], archFriezeY: 5.78,
    crossVGeo: [0.22, 1.75, 0.22], crossVY: 7.16, crossHGeo: [1.12, 0.22, 0.22], crossHY: 7.42
  },
  // Vintage Victorian courtyard streetlamps and warm lantern halos
  lamps: {
    glassColor: 0xfff2c2, glassEmissive: 0xffb84d, glassEmissiveInt: 1.45, glassRoughness: 0.18,
    positions: [
      { x: -5.4, z: 36.8 }, { x: 5.4, z: 36.8 }, { x: -5.4, z: 42.5 }, { x: 5.4, z: 42.5 },
      { x: -5.4, z: 50.5 }, { x: 5.4, z: 50.5 }, { x: -5.4, z: 57.8 }, { x: 5.4, z: 57.8 },
      { x: -5.4, z: 65.0 }, { x: 5.4, z: 65.0 }, { x: -12.6, z: 42.8 }, { x: 12.6, z: 42.8 }
    ],
    poleGeo: [0.08, 0.14, 3.8, 10], poleY: 1.9, baseGeo: [0.24, 0.30, 0.42, 10], baseY: 0.21,
    lanternGeo: [0.24, 0.16, 0.52, 8], lanternY: 3.98, capGeo: [0.32, 0.28, 8], capY: 4.36,
    haloColor: 0xffd27d, haloOpacity: 0.78, haloScale: 2.2, haloY: 4.0
  },
  // 10 carved stone courtyard benches with 3 sitting slots each
  benches: {
    w: 2.32,
    configs: [
      { x: -5.4, z: 39.65, rotY: Math.PI / 2 }, { x: 5.4, z: 39.65, rotY: -Math.PI / 2 },
      { x: -5.4, z: 54.15, rotY: Math.PI / 2 }, { x: 5.4, z: 54.15, rotY: -Math.PI / 2 },
      { x: -5.4, z: 61.40, rotY: Math.PI / 2 }, { x: 5.4, z: 61.40, rotY: -Math.PI / 2 },
      { x: 10.8, z: 40.20, rotY: 0 }, { x: 10.8, z: 52.80, rotY: Math.PI },
      { x: -10.8, z: 40.20, rotY: 0 }, { x: -10.8, z: 52.80, rotY: Math.PI }
    ],
    legXs: [-0.94, 0, 0.94], footPlinthGeo: [0.28, 0.08, 0.62], footPlinthY: 0.04, legZ: -0.02,
    legPedGeo: [0.20, 0.34, 0.50], legPedY: 0.24, legTrimGeo: [0.24, 0.035, 0.54], legTrimY: 0.39,
    seatSlabGeo: [2.32, 0.085, 0.54], seatSlabPos: [0, 0.435, 0.01],
    seatInlayGeo: [2.14, 0.02, 0.40], seatInlayPos: [0, 0.48, 0.02],
    bullnoseGeo: [0.042, 0.042, 2.34, 10], bullnosePos: [0, 0.435, 0.28],
    armInX: 0.08, armPostGeo: [0.14, 0.22, 0.14], armPostY: 0.56, armPostZ: 0.19,
    armBarGeo: [0.15, 0.07, 0.54], armBarY: 0.66, armBarZ: 0.01,
    armFinialGeo: [0.068, 10, 8], armFinialY: 0.72, armFinialZ: 0.22,
    backrestGeo: [2.28, 0.52, 0.09], backrestPos: [0, 0.72, -0.22], backRotX: -0.09,
    backInlayGeo: [2.02, 0.36, 0.025], backInlayPos: [0, 0.72, -0.172],
    backTopGoldGeo: [2.36, 0.045, 0.11], backTopGoldPos: [0, 0.99, -0.245],
    crossVGeo: [0.04, 0.22, 0.025], crossVPos: [0, 0.74, -0.155],
    crossHGeo: [0.14, 0.04, 0.025], crossHPos: [0, 0.77, -0.158],
    hitBoxGeo: [2.56, 1.25, 0.92], hitBoxY: 0.62, seatLxs: [-0.68, 0, 0.68], seatLz: 0.05, aisleLz: 0.68
  },
  // Hang Đá Bêlem Nativity Grotto: cave boulders, stable, cutouts, star, trees, and donation box
  grotto: {
    cx: 19.8, cz: 46.5, rotY: -Math.PI / 2,
    rockDark: { color: 0x433d38, emissive: 0x17120e, emissiveInt: 0.22, roughness: 0.88, metalness: 0.08 },
    rockWarm: { color: 0x6e5c49, emissive: 0x21170d, emissiveInt: 0.24, roughness: 0.84, metalness: 0.06 },
    snowFrost: { color: 0xeaf2ff, emissive: 0x3b4f6b, emissiveInt: 0.32, roughness: 0.38, metalness: 0.22 },
    straw: { color: 0xe6b84c, emissive: 0x5c3d09, emissiveInt: 0.35, roughness: 0.82 },
    baseGeo: [5.2, 0.28, 10.8], baseY: 0.14,
    strawGeo: [3.5, 3.9, 0.14, 18], strawScale: [0.68, 1, 1.18], strawLocalPos: [0, 0.31, 0.25],
    boulderR: 1.0, boulderDetail: 1, archSteps: 26, archSpanX: 4.85, archMinY: 0.6, archCurveFactor: 0.88,
    archMaxY: 5.85, archBaseZ: 1.55, archZDrop: 0.55, archBaseS: 0.82, archStepS: 0.11,
    archScale1: [1.15, 0.95, 1.05], archRot1: [0.7, 1.1, 0.5],
    archInX: 0.92, archInY: 0.94, archInZOff: 1.25, archScale2: [1.25, 1.05, 1.15], archRot2: [1.3, 0.6, 0.9],
    snowMinY: 2.8, snowInX: 0.98, snowAddY: 0.56, snowAddZ: 0.08, snowScale: [0.88, 0.42, 0.82], snowRot: [0.4, 0.8, 0.2],
    backRows: 5, backBaseY: 0.75, backStepY: 1.12, backBaseSpan: 4.4, backSpanDrop: 0.68, backStepX: 1.15,
    backBaseZ: -1.72, backStepZ: 0.12, backScale: [0.95, 0.86, 0.92], backRot: [0.5, 0.9, 0.3],
    stalGeo: [0.18, 0.72, 6], stalMaxIdx: 6, stalDiv: 6.5, stalSpanX: 3.8, stalCurve: 0.82,
    stalMaxY: 5.25, stalSubY: 0.15, stalMinY: 2.4, stalBaseZ: 1.65, stalZDrop: 0.4,
    postGeo: [0.11, 0.13, 3.55, 8], postLocalPos: [2.85, 1.95, 1.05],
    rafterGeo: [1.85, 0.14, 3.35], rafterLocalPos: [1.48, 3.92, 0.55], rafterRotX: 0.28,
    crossBeamGeo: [0.18, 0.16, 6.1], crossBeamLocalPos: [0, 3.62, 1.05],
    // 2.5D Nativity figure cutouts and Gloria banners
    cutouts: {
      emissive: 0xfff5e4, roughness: 0.45, metalness: 0.04,
      holyFamilyUrl: '/img/grotto/holy_family.webp?v=20261105opt',
      holyFamilyBoost: 0.46, holyFamilySize: [3.95, 2.57], holyFamilyPos: [0, 1.50, 0.45],
      babyHaloColor: 0xffe494, babyHaloOpacity: 0.92, babyHaloScale: 2.35, babyHaloLocalPos: [0, 0.96, 0.56],
      threeKingsUrl: '/img/grotto/three_kings.webp?v=20261105opt',
      threeKingsBoost: 0.42, threeKingsSize: [2.76, 2.04], threeKingsPos: [-2.45, 1.25, 0.86], threeKingsRotY: 0.26,
      shepherdsUrl: '/img/grotto/shepherds_sheep.webp?v=20261105opt',
      shepherdsBoost: 0.42, shepherdsSize: [2.74, 2.05], shepherdsPos: [2.45, 1.25, 0.86], shepherdsRotY: -0.26,
      sheepUrl: '/img/grotto/sheep_flock.webp?v=20261105opt', sheepBoost: 0.40,
      sheepLeftSize: [1.56, 1.20], sheepLeftPos: [-1.42, 0.80, 1.52], sheepLeftRotY: 0.16,
      sheepRightSize: [1.48, 1.14], sheepRightPos: [1.52, 0.77, 1.56], sheepRightRotY: -0.16,
      sheepLawnSize: [1.50, 1.15], sheepLawnPos: [-3.55, 0.56, 2.15], sheepLawnRotY: 0.34,
      treeUrl: '/img/grotto/christmas_tree.webp?v=20261105opt', treeBoost: 0.48, treeAlpha: 0.25,
      gloriaSize: [4.8, 1.18], gloriaPos: [0, 4.25, 2.12],
      plaqueSize: [2.6, 0.78], plaquePos: [0, 5.85, 1.85]
    },
    // Star of Bethlehem 8-ray beacon and manger point lights
    star: {
      localPos: [0, 7.65, 1.55], rayCount: 8, majorLen: 1.45, minorLen: 0.92,
      majorR: 0.24, minorR: 0.16, raySeg: 6, rayPosScale: 0.45,
      tailGeo: [0.45, 2.8, 10], tailColor: 0xffe48f, tailOpacity: 0.76, tailPos: [1.45, 0.58, 0], tailRotZ: -1.18,
      haloColor: 0xffe899, haloOpacity: 0.95, haloScale: 5.4, haloLocalPos: [0, 7.65, 1.65],
      beamSize: [3.8, 7.2], beamColor: 0xffe596, beamOpacity: 0.34, beamLocalPos: [0, 4.15, 0.85], beamPhase: 0.5,
      mangerLight: { color: 0xffcf6e, intensity: 6.8, distance: 22, decay: 1.15, localPos: [0, 2.65, 1.10], phase: 0.4 },
      plazaLight: { color: 0xffdf96, intensity: 4.8, distance: 26, decay: 1.2, localPos: [0, 6.2, 3.6], phase: 1.9 }
    },
    // Illuminated pine trees and grotto prayer kneelers
    trees: [
      { x: 18.25, z: 40.85, h: 4.9, faceY: -Math.PI / 2 }, { x: 18.25, z: 52.15, h: 4.9, faceY: -Math.PI / 2 },
      { x: 19.45, z: 39.35, h: 5.5, faceY: -Math.PI / 2 }, { x: 19.45, z: 53.45, h: 5.5, faceY: -Math.PI / 2 },
      { x: -14.2, z: 36.4, h: 5.4, faceY: Math.PI / 2 }, { x: -14.2, z: 56.6, h: 5.4, faceY: Math.PI / 2 },
      { x: 23.8, z: 36.2, h: 5.6, faceY: -Math.PI / 4 }, { x: -23.8, z: 36.2, h: 5.6, faceY: Math.PI / 4 },
      { x: 23.8, z: 64.2, h: 5.6, faceY: -Math.PI / 4 }, { x: -23.8, z: 64.2, h: 5.6, faceY: Math.PI / 4 }
    ],
    treeAspect: 0.64, treeYFactor: 0.49, treePlaneAngles: [0, 0.84, -0.84],
    railLz: 2.95, fenceBarGeo: [0.10, 0.10, 4.2], fenceBarLx: 3.25, fenceBarLy: 0.72,
    fencePostStart: 1.2, fencePostEnd: 5.2, fencePostStep: 1.0, fencePostGeo: [0.05, 0.06, 0.76, 8], fencePostLy: 0.38,
    kneelLxs: [-2.25, -0.75, 0.75, 2.25], kneelLz: 3.65,
    kFrameGeo: [0.48, 0.07, 0.76], kFrameY: 0.035, kPadGeo: [0.40, 0.09, 0.68], kPadY: 0.09,
    // Grotto Merit Donation Box ("Hòm Công Đức Hang Đá Bêlem")
    donationBox: {
      localPos: [1.52, 0, 3.12], rotYOff: -0.16,
      plinthLowerGeo: [0.96, 0.11, 0.68], plinthLowerY: 0.055, plinthUpperGeo: [0.86, 0.10, 0.58], plinthUpperY: 0.16,
      bodyGeo: [0.76, 0.96, 0.48], bodyY: 0.69, insetGeo: [0.78, 0.90, 0.44],
      colXs: [-0.37, 0.37], colZs: [-0.23, 0.23], colGeo: [0.042, 0.048, 0.98, 10],
      lidBaseGeo: [0.84, 0.12, 0.56], lidBaseY: 1.22, lidCrownGeo: [0.72, 0.08, 0.44], lidCrownY: 1.31,
      slotRimGeo: [0.36, 0.025, 0.11], slotRimY: 1.355, slotHoleGeo: [0.28, 0.03, 0.038], slotHoleColor: 0x0b0503, slotHoleY: 1.362,
      plaqueEmissive: 0xffdf9a, plaqueEmissiveInt: 0.78, plaqueRoughness: 0.28, plaqueMetalness: 0.14,
      plaqueSize: [0.66, 0.84], plaquePos: [0, 0.69, 0.246],
      postXs: [-0.34, 0.34], postGeo: [0.024, 0.028, 0.42, 8], postY: 1.46,
      signBackingGeo: [1.16, 0.40, 0.06], signY: 1.66, signFrontSize: [1.12, 0.36], signFrontZ: 0.034,
      crossVGeo: [0.055, 0.28, 0.045], crossVY: 1.98, crossHGeo: [0.19, 0.055, 0.045], crossHY: 2.02,
      glowColor: 0xffe28a, glowOpacity: 0.78, glowScale: 1.35, glowPos: [0, 1.72, 0.08],
      hitBoxGeo: [1.26, 2.18, 0.92], hitBoxPos: [0, 1.09, 0.05]
    }
  },
  // 6-channel animated Christmas fairy lights across grotto, trees, garlands, and towers
  fairyLights: {
    channels: [
      { baseHex: 0xff3b4e, altHex: 0xff94a0 }, { baseHex: 0xffd447, altHex: 0xfff5b8 },
      { baseHex: 0x2ef28a, altHex: 0xa6ffd1 }, { baseHex: 0x38c8ff, altHex: 0xb8eeff },
      { baseHex: 0xff5ce6, altHex: 0xffbdf5 }, { baseHex: 0xfff3cc, altHex: 0xffffff }
    ],
    darkScalar: 0.18, bulbGeo: [0.068, 6, 5],
    archOuterSteps: 72, archOuterSpanX: 4.95, archOuterMinY: 0.55, archOuterCurve: 0.86, archOuterMaxY: 6.05,
    archOuterWaveFreq: 1.7, archOuterWaveAmp: 0.12, archOuterBaseZ: 1.92, archOuterZDrop: 0.52, archOuterScale: 1.15,
    archInnerSteps: 54, archInnerSpanX: 4.25, archInnerMinY: 0.75, archInnerCurve: 0.82, archInnerMaxY: 5.25,
    archInnerBaseZ: 1.35, archInnerZDrop: 0.42,
    eaveSteps: 32, eaveSpanX: 2.85, eaveBaseY: 3.65, eavePeakY: 0.55, eaveZ: 1.12, eaveScale: 0.95,
    bannerSpanX: 2.45, bannerTopY: 4.82, bannerBotY: 3.64, bannerZ: 2.16, bannerScale: 0.92,
    starSteps: 24, starR1: 1.18, starR2: 0.68, starY: 7.65, starZ: 1.62, starScale: 1.22,
    treeTurns: 4.5, treeBulbs: 42, treePhaseOff: 1.2, treeBaseR: 1.36, treeTaper: 0.82,
    treeRefH: 4.9, treeBaseY: 0.72, treeHFactor: 0.82, treeScale: 1.05,
    garlandSpans: [
      { x0: 2.2, y0: 6.6, z0: 33.2, x1: 17.8, y1: 5.4, z1: 43.2 },
      { x0: 6.8, y0: 6.2, z0: 33.2, x1: 17.8, y1: 5.4, z1: 49.8 },
      { x0: 10.4, y0: 5.8, z0: 33.2, x1: 18.25, y1: 4.8, z1: 40.85 },
      { x0: -2.2, y0: 6.6, z0: 33.2, x1: -13.6, y1: 5.3, z1: 42.5 },
      { x0: -6.8, y0: 6.2, z0: 33.2, x1: -13.6, y1: 5.3, z1: 50.5 },
      { x0: -10.4, y0: 5.8, z0: 33.2, x1: -14.2, y1: 5.0, z1: 36.4 }
    ],
    garlandSteps: 34, garlandSag: 1.05, garlandScale: 1.12,
    fenceSteps: 16, fenceStartLx: 1.15, fenceSpanLx: 4.2, fenceSagMod: 4, fenceSagAmp: 0.14,
    fenceBaseLy: 0.74, fenceAddLz: 0.06, fenceScale: 0.9,
    hallEaveSteps: 52, hallCenterZ: 46.5, hallSpanZ: 8.5, hallBaseY: 5.18,
    hallSlopeFactor: 2.15, hallPeakAddY: 2.25, hallEaveX: -13.55, hallEaveScale: 1.08,
    gableSteps: 28, gableSpanX: 7.2, gableBaseY: 20.55, gablePeakAddY: 5.25, gableZ: 33.32, gableScale: 1.18,
    towerX: 10.45, towerBandYs: [6.65, 13.85, 20.85, 24.45, 29.35],
    towerBandSteps: 12, towerBandHalfW: 3.1, towerBandW: 6.2, towerBandZ: 34.08, towerBandScale: 1.15,
    spireRibs: 4, spireSteps: 10, spireBaseR: 2.25, spireBaseY: 32.45, spireSpanY: 6.4, spireMidZ: 31.12
  }
};

/**
 * Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt") config.
 */
export const COMMUNITY_HALL_CONFIG = {
  cx: -19.8, cz: 46.5, rotY: Math.PI / 2,
  // Dedicated architectural materials for the Community Hall
  mats: {
    terracotta: { color: 0x9b3526, emissive: 0x2d0c06, emissiveInt: 0.24, roughness: 0.58, metalness: 0.08 },
    galleryPanel: { color: 0x4c2b17, roughness: 0.40, metalness: 0.08 },
    warmPlaster: { color: 0xf6ebd8, emissive: 0x2d2011, emissiveInt: 0.20, roughness: 0.62 },
    brickDado: { color: 0x8e4232, emissive: 0x220c07, emissiveInt: 0.16, roughness: 0.72 },
    shutterGreen: { color: 0x1e4d38, emissive: 0x091c13, emissiveInt: 0.20, roughness: 0.52, metalness: 0.08 },
    warmGlass: { color: 0xffe8b0, emissive: 0xffb84a, emissiveInt: 0.85, roughness: 0.22, metalness: 0.10 }
  },
  // Stepped marble foundation and central red carpet runner
  foundation: {
    baseGeo: [16.8, 0.22, 11.4], basePos: [0, 0.11, 0.50],
    floorGeo: [16.48, 0.04, 11.08], floorPos: [0, 0.23, 0.50],
    rimGeo: [16.88, 0.045, 11.48], rimPos: [0, 0.21, 0.50],
    runnerRoughness: 0.74, runnerMetalness: 0.05, runnerSize: [3.4, 10.2], runnerPos: [0, 0.254, 1.0],
    runnerTrimSides: [-1.72, 1.72], runnerTrimGeo: [0.05, 0.02, 10.2], runnerTrimY: 0.256, runnerTrimZ: 1.0,
    stepUpperGeo: [7.2, 0.16, 0.48], stepUpperPos: [0, 0.08, 6.44],
    stepLowerGeo: [7.6, 0.09, 0.48], stepLowerPos: [0, 0.045, 6.86],
    stepTrimGeo: [7.66, 0.03, 0.92], stepTrimPos: [0, 0.09, 6.65]
  },
  // Enclosed plaster walls, brick dado wainscot, shuttered windows, and double doors
  walls: {
    backCoreGeo: [16.4, 4.86, 0.42], backCorePos: [0, 2.67, -5.0],
    backDadoGeo: [16.48, 1.15, 0.46], backDadoPos: [0, 0.82, -5.0],
    sideX: 8.05, sideWallGeo: [0.36, 4.86, 9.2], sideWallY: 2.67, sideWallZ: -0.50,
    sideDadoGeo: [0.42, 1.15, 9.28], sideDadoY: 0.82, sideDadoCapGeo: [0.45, 0.09, 9.32], sideDadoCapY: 1.41,
    gableTiers: 7, gableTotalH: 3.25, gablePadH: 0.04, gableBaseY: 5.10,
    gableMinD: 0.8, gableBaseD: 11.2, gableTaper: 0.90, gableZStart: 0.35, gableZEnd: -0.50, gableBlockW: 0.34,
    sideWinZs: [-2.2, 1.2], sideWinFrameGeo: [0.44, 1.92, 1.36], sideWinY: 2.85,
    sideWinGlassGeo: [0.46, 1.72, 1.16], sideWinSillGeo: [0.54, 0.12, 1.54], sideWinSillY: 1.84,
    sideShutterOffs: [-0.78, 0.78], sideShutterGeo: [0.46, 1.84, 0.34],
    frontWingX: 5.40, frontZ: 4.0, frontWingGeo: [5.60, 4.86, 0.38], frontWingY: 2.67,
    frontDadoGeo: [5.64, 1.15, 0.42], frontDadoY: 0.82, frontRailGeo: [5.68, 0.09, 0.45], frontRailY: 1.41,
    frontWinX: 5.45, frontWinFrameGeo: [1.62, 2.02, 0.44], frontWinY: 2.88, frontWinGlassGeo: [1.40, 1.80, 0.46],
    frontWinArchGeo: [1.72, 0.14, 0.48], frontWinArchY: 3.94, frontWinSillGeo: [1.78, 0.14, 0.56], frontWinSillY: 1.80, frontWinSillZ: 4.08,
    frontShutterOffs: [-0.98, 0.98], frontShutterGeo: [0.38, 1.94, 0.44], frontShutterZ: 4.02,
    doorHeaderGeo: [5.28, 0.96, 0.38], doorHeaderPos: [0, 4.62, 4.0],
    doorLintelGeo: [5.56, 0.18, 0.48], doorLintelPos: [0, 4.12, 4.0],
    jambX: 2.58, jambGeo: [0.24, 3.92, 0.48], jambY: 2.18, jambGoldX: 2.48, jambGoldGeo: [0.10, 3.92, 0.52],
    doorLeafGeo: [1.45, 3.76, 0.10], doorLeafX: 2.72, doorLeafY: 2.12, doorLeafZ: 4.66, doorLeafRotY: 1.22,
    doorGlassGeo: [0.96, 1.65, 0.12], doorGlassY: 2.68
  },
  // Covered front porch colonnade, pitched terracotta roof, and rooftop gold cross
  porchAndRoof: {
    porchSideRailGeo: [0.28, 0.96, 1.95], porchSideRailPos: [8.05, 0.72, 4.98],
    porchSideCapGeo: [0.36, 0.08, 2.02], porchSideCapY: 1.24,
    porchFrontBalGeo: [4.40, 0.88, 0.26], porchFrontBalPos: [5.65, 0.68, 5.95],
    porchFrontCapGeo: [4.48, 0.09, 0.34], porchFrontCapY: 1.16,
    pillarXs: [-7.95, -3.35, 3.35, 7.95], pillarZ: 5.95,
    pBaseGeo: [0.52, 0.42, 0.52], pBaseY: 0.45, pShaftGeo: [0.20, 0.24, 4.28, 14], pShaftY: 2.76,
    pCapGeo: [0.56, 0.26, 0.56], pCapY: 4.96,
    roofEaveGeo: [17.2, 0.28, 11.8], roofEavePos: [0, 5.14, 0.50],
    roofCorniceGeo: [17.4, 0.12, 12.0], roofCornicePos: [0, 5.30, 0.50],
    slopeGeo: [17.5, 0.22, 6.85], slopeY: 6.82, slopeBaseZ: 0.50, slopeOffZ: 3.02, slopeRotX: 0.48,
    bargeEdges: [-8.72, 8.72], bargeGeo: [0.14, 0.26, 6.92], bargeY: 6.84,
    ridgeGeo: [17.6, 0.30, 0.36], ridgePos: [0, 8.38, 0.50],
    pedBackingGeo: [7.8, 2.25, 0.32], pedBackingPos: [0, 6.32, 5.95],
    pedSlopeGeo: [4.55, 0.22, 1.45], pedSlopePos: [2.05, 7.12, 5.98], pedRotZ: 0.38,
    pedTrimGeo: [4.62, 0.12, 0.18], pedTrimPos: [2.05, 7.18, 6.64],
    crossPedGeo: [0.56, 0.30, 0.56], crossPedPos: [0, 8.12, 6.18],
    crossVGeo: [0.14, 1.28, 0.14], crossVPos: [0, 8.86, 6.18],
    crossHGeo: [0.76, 0.14, 0.14], crossHPos: [0, 9.02, 6.18],
    haloColor: 0xffe494, haloOpacity: 0.90, haloScale: 3.1, haloPos: [0, 8.90, 6.22]
  },
  // Interior gallery furnishings and "Bức Tường Việc Tốt" 6-slot Good Deeds Wall
  interiorAndWall: {
    signBackingGeo: [6.96, 1.56, 0.14], signBackingPos: [0, 6.28, 6.18],
    signEmissive: 0xffe6a3, signEmissiveInt: 0.82, signRoughness: 0.24, signMetalness: 0.12,
    signPlaneSize: [6.80, 1.42], signPlanePos: [0, 6.28, 6.26],
    ctaEmissive: 0xd8ffe8, ctaEmissiveInt: 0.85, ctaRoughness: 0.76, ctaMetalness: 0.02,
    frontCtaBackingGeo: [6.88, 0.78, 0.10], frontCtaBackingPos: [0, 4.92, 6.16],
    frontCtaPlaneSize: [6.72, 0.70], frontCtaPlanePos: [0, 4.92, 6.22],
    benchSeatGeo: [0.68, 0.08, 4.4], benchSeatPos: [6.85, 0.68, -0.6],
    benchBackGeo: [0.10, 0.56, 4.4], benchBackPos: [7.14, 0.98, -0.6],
    benchLegZs: [-2.4, 0.0, 1.2], benchLegGeo: [0.62, 0.44, 0.12], benchLegY: 0.46,
    chandX: 3.8, chandZ: -0.5, chandRodGeo: [0.03, 0.03, 1.15, 8], chandRodY: 4.65,
    chandRingGeo: [0.62, 0.045, 8, 20], chandRingY: 4.10,
    wallZ: -4.68, boardGeo: [14.8, 4.96, 0.10], boardY: 2.60,
    railYs: [0.12, 5.06], railGeo: [15.0, 0.10, 0.16], railZOff: 0.02,
    pilasterXs: [-7.35, -2.35, 2.35, 7.35], pilasterGeo: [0.16, 4.96, 0.14], pilasterZOff: 0.03,
    bannerFrameGeo: [9.76, 0.80, 0.08], bannerY: 4.62, bannerFrameZOff: 0.06,
    bannerEmissive: 0xffe59e, bannerEmissiveInt: 0.86, bannerRoughness: 0.76, bannerMetalness: 0.02,
    bannerPlaneSize: [9.60, 0.70], bannerPlaneZOff: 0.105,
    wallCtaFrameGeo: [8.36, 0.64, 0.08], wallCtaY: 0.46, wallCtaPlaneSize: [8.20, 0.56],
    rowLy: [3.36, 1.62], colLx: [-4.58, 0.0, 4.58],
    outerFrameGeo: [3.64, 1.64, 0.08], outerFrameZOff: 0.06,
    innerBevelGeo: [3.48, 1.52, 0.09], innerBevelZOff: 0.07,
    lampArmGeo: [0.76, 0.05, 0.18], lampArmAddY: 0.85, lampArmZOff: 0.14,
    frameEmissive: 0xfff5e0, frameEmissiveInt: 0.88, frameRoughness: 0.78, frameMetalness: 0.02,
    framePlaneSize: [3.36, 1.44], framePlaneZOff: 0.12,
    wallHitBoxGeo: [15.0, 5.0, 0.36], wallHitBoxSubZ: 0.04,
    bouquets: [
      [6.25, 0, -3.95, 1.12], [6.25, 0, 3.95, 1.12],
      [-3.85, 0.24, -6.85, 0.98], [-3.85, 0.24, 6.85, 0.98]
    ],
    interiorLight: { color: 0xffe19c, intensity: 3.6, distance: 26, decay: 1.2, offX: 0.8, y: 4.45, phase: 1.1 },
    porchLight: { color: 0xffdf96, intensity: 4.8, distance: 22, decay: 1.15, offX: 5.2, y: 4.45, phase: 2.3 }
  }
};
