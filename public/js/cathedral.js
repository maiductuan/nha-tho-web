/**
 * Monumental 3D Grand Gothic Basilica & Sanctuary Orchestrator (~37.2m × 51.5m × 26.8m).
 *
 * Coordinates procedural textures, 14 modular 3D architectural sub-systems,
 * static geometry batching, 24-hour day/night sky cycles, bell tower acoustics,
 * Santa Claus sky flyovers, and free-roam collision & proximity queries.
 *
 * Architectural Sub-Modules:
 * - materials-registry: Shared PBR materials, mesh primitives, and static geometry batching
 * - lighting-rig: Hemisphere/directional sun & moon lighting, god rays, dust, sky dome, fairy LEDs
 * - floor-foundation: Marble floor, velvet carpets, compass medallions, and Santa sleigh assembly
 * - nave-arcade: Clustered Gothic piers, ribbed quadripartite vaults, and stained-glass lancets
 * - transept-crossing: Octagonal lantern dome, Rose Windows, Marian Shrine, and St. Joseph Shrine
 * - sanctuary-altar: Sanctuary steps, Communion rail, Baldachin, High Altar, Ambo, and Vessels
 * - narthex-organ: Rear Triple Portals, Holy Water fonts, Choir Loft, Pipe Organ, and Bell Tolling
 * - facade-towers: Pitched roof, Galerie des Rois, and twin 40.4m Gothic Bell Towers
 * - furniture-pews: Oak pews, prayer kneelers, chandeliers, and courtyard stone benches
 * - sacred-stations: Votive candle racks, Honor Donation boards, Confessional, and Baptistery Font
 * - courtyard-exterior: Forecourt, wrought-iron perimeter, and Bethlehem Nativity Grotto
 * - community-hall: Parish Community Hall ("Nhà Sinh Hoạt") and Good Deed Photo Wall
 * - collision-builder: 2D AABB/circle colliders, bounds clamping, and station proximity checks
 * - environment-animator: Per-frame solar/lunar orbit, candle flicker, and Eucharistic elevation
 *
 * @module public/js/cathedral
 */

import * as THREE from 'three';
import {
  createRedCarpetTexture, createMarbleFloorTexture, createWoodTexture, createAltarClothTexture,
  createStainedGlassTexture, createSoftGlowTexture, createHaloRingTexture, createLightBeamTexture,
  createConfessionalGrilleTexture, createRoseWindowTexture, createCrossingMedallionTexture,
  createNativityGloriaBannerTexture, createGrottoPlaqueTexture, createGrottoDonationBoxTexture,
  createGrottoDonationSignTexture, createCathedralBrickWallTexture, createStoneAshlarTexture,
  createBellTowerClockTexture, createCommunityHallSignTexture, createCommunityWallBannerTexture,
  createCommunityWallShareCtaTexture
} from './textures.js';
import { CATHEDRAL_ORCHESTRATOR_CONFIG as CFG } from './config/cathedral-config.js';
import * as MaterialsRegistry from './cathedral/materials-registry.js';
import * as LightingRig from './cathedral/lighting-rig.js';
import * as FloorFoundation from './cathedral/floor-foundation.js';
import * as NaveArcade from './cathedral/nave-arcade.js';
import * as TranseptCrossing from './cathedral/transept-crossing.js';
import * as SanctuaryAltar from './cathedral/sanctuary-altar.js';
import * as NarthexOrgan from './cathedral/narthex-organ.js';
import * as FacadeTowers from './cathedral/facade-towers.js';
import * as FurniturePews from './cathedral/furniture-pews.js';
import * as SacredStations from './cathedral/sacred-stations.js';
import * as CourtyardExterior from './cathedral/courtyard-exterior.js';
import * as CommunityHall from './cathedral/community-hall.js';
import * as CollisionBuilder from './cathedral/collision-builder.js';
import * as EnvironmentAnimator from './cathedral/environment-animator.js';

/**
 * Initializes spatial arrays, interactive station refs, and geometry batch maps.
 */
function initArchitectureState(env) {
  Object.assign(env, {
    pewSeatPositions: [], kneelSlotPositions: [], grottoKneelPositions: [],
    marianKneelPositions: [], josephKneelPositions: [], shrineHitMeshes: [],
    votiveCandles: [], altarFlames: [], godRays: [], dustParticles: null,
    crossHaloSprite: null, sanctuaryPointLights: [], liturgicalEffectMode: 'none',
    altarChaliceGroup: null, altarHostGroup: null, eucharistHaloSprite: null,
    sanctuaryDivineBeam: null, sanctuaryTopY: CFG.sanctuaryTopY, vesselBaseY: CFG.vesselBaseY,
    donationBoards: { left: null, right: null }, donationBoardHitMeshes: [],
    grottoDonationBox: null, grottoDonationBoxHitMeshes: [],
    communityHall: null, communityHallFrames: [], communityHallHitMeshes: [],
    _goodDeedImageCache: new Map(), courtyardBenchSeats: [], courtyardBenchHitMeshes: [],
    confessionalBooth: null, confessionalHitMeshes: [],
    holyWaterHitMeshes: [], holyWaterRipples: [], holyWaterMotes: [],
    baptisteryHitMeshes: [], baptisteryWaterRipples: [], baptisteryDoveGroup: null,
    grottoWishOrnaments: [], wishTreeHitMeshes: [], grottoWordWishStand: null,
    sacredWaterBursts: [],
    staticObstacles: [], staticObstaclesWithBoards: [],
    sharedFlameSpriteMat: null, _flowerLeafMat: null, _flowerBlossomMats: null,
    _flowerGeos: null, _staticBatches: new Map()
  });
}

/**
 * Initializes day/night cycle state, bell tower state, scratch colors, and Santa flyover state.
 */
function initDayNightAndSantaState(env) {
  Object.assign(env, {
    hemiLight: null, dirLight: null, naveLights: [], skyDome: null, skyUniforms: null,
    starField: null, sunGroup: null, moonGroup: null, fairyLightChannels: [],
    grottoPointLights: [], courtyardLanternHalos: [], bethlehemStarGroup: null,
    bethlehemStarHalo: null, babyJesusHalo: null, towerBells: [], belfryGlows: [],
    clockHandSets: [], _lastBellGameHour: null, onHourlyBellTrigger: null, onBellStrike: null,
    bellRingState: {
      active: false, mode: 'hourly', hour: CFG.defaultBellHour, strikeCount: CFG.defaultBellHour,
      isAngelus: false, startedAtElapsed: CFG.inactiveTime, lastStrikeRelTime: 0,
      totalDuration: 0, strikeEvents: [], lastTriggeredEventIdx: -1, lastTriggeredStrikeAt: CFG.inactiveTime
    },
    timeOverrideMode: 'auto', clockSkewMs: 0,
    dayNightState: {
      solarHour: CFG.defaultSolarHour, clockSolarHour: CFG.defaultSolarHour,
      phaseKey: 'morning', phaseLabel: 'Ban sáng', icon: '☀️', clockText: '09:30',
      nightFactor: 0, mode: 'auto', bellRinging: false, bellMode: 'hourly',
      bellHour: CFG.defaultBellHour, santaFlying: false
    },
    _tmpZenithCol: new THREE.Color(), _tmpHorizonCol: new THREE.Color(),
    _tmpGroundCol: new THREE.Color(), _tmpSunCol: new THREE.Color(),
    _tmpHemiSkyCol: new THREE.Color(), _tmpHemiGndCol: new THREE.Color(), _tmpFogCol: new THREE.Color(),
    santaSleighGroup: null, santaReindeers: [], santaArmPivot: null,
    santaRudolphHalo: null, santaSparkles: [], onSantaAppear: null, onSantaDepart: null,
    santaFlyState: {
      active: false, cycleSec: CFG.santaCycleSec, visitDurationSec: CFG.santaVisitDurSec,
      manualStartElapsed: CFG.inactiveTime, manualDurationSec: CFG.santaVisitDurSec
    },
    _lastClockMinuteKey: -1
  });
}

/**
 * Generates the 3 procedural texture synthesis steps for progressive construction.
 */
function createTextureBuildSteps(env) {
  const p = CFG.pctSteps;
  return [
    {
      pct: p[0], sub: 'Đang dệt thảm đỏ, lát đá cẩm thạch & tường gạch Gothic...',
      fn: () => Object.assign(env.textures, {
        redCarpet: createRedCarpetTexture(), marble: createMarbleFloorTexture(),
        wood: createWoodTexture(), altarCloth: createAltarClothTexture(),
        brickWall: createCathedralBrickWallTexture(CFG.brickRepX, CFG.brickRepY),
        stoneAshlar: createStoneAshlarTexture(CFG.ashlarRep, CFG.ashlarRep)
      })
    },
    {
      pct: p[1], sub: 'Đang chế tác kính màu Hoa Hồng & đồng hồ tháp chuông...',
      fn: () => Object.assign(env.textures, {
        bellClock: createBellTowerClockTexture(), glassAmber: createStainedGlassTexture('amber'),
        glassRose: createStainedGlassTexture('rose'), glassRoyal: createStainedGlassTexture('royal'),
        glassMarian: createStainedGlassTexture('marian'), glassEmerald: createStainedGlassTexture('emerald'),
        roseRoyal: createRoseWindowTexture('royal'), roseMarian: createRoseWindowTexture('marian'),
        roseJoseph: createRoseWindowTexture('joseph')
      })
    },
    {
      pct: p[2], sub: 'Đang chạm khắc phù điêu Cung Thánh & biển hiệu Giáo Xứ...',
      fn: () => Object.assign(env.textures, {
        crossingMedallion: createCrossingMedallionTexture(), haloRing: createHaloRingTexture(),
        lightBeam: createLightBeamTexture(), confessionalGrille: createConfessionalGrilleTexture(),
        gloriaBanner: createNativityGloriaBannerTexture(), grottoPlaque: createGrottoPlaqueTexture(),
        grottoDonationBox: createGrottoDonationBoxTexture(), grottoDonationSign: createGrottoDonationSignTexture(),
        communityHallSign: createCommunityHallSignTexture(), communityWallBanner: createCommunityWallBannerTexture(),
        communityWallShareCta: createCommunityWallShareCtaTexture()
      })
    }
  ];
}

/**
 * Generates the 7 3D architectural geometry and batching steps for progressive construction.
 */
function createGeometryBuildSteps(env) {
  const [, , , p3, p4, p5, p6, p7, p8, p9] = CFG.pctSteps;
  return [
    { pct: p3, sub: 'Đang thắp ánh sáng vòm trời & trải thảm Gian Chính...', fn: () => { env.buildSharedMaterials(); env.buildLighting(); env.buildSkyDomeAndCelestialBodies(); env.buildNaveFloorAndCarpets(); } },
    { pct: p4, sub: 'Đang dựng hàng cột đá & mái vòm đại giáo đường...', fn: () => env.buildDoubleAisleGothicArcadeAndVaults() },
    { pct: p5, sub: 'Đang dựng vòm Giao Tâm, Đền Đức Mẹ, Đền Thánh Giuse & Đàn Đại Quản Cầm...', fn: () => { env.buildCrossingDomeAndTranseptChapels(); env.buildRearNarthexChoirLoftAndOrgan(); } },
    { pct: p6, sub: 'Đang dựng Hang Đá Bêlem, Nhà Sinh Hoạt & Ông Già Noel cưỡi tuần lộc...', fn: () => { env.buildExteriorCourtyardAndNativityGrotto(); env.buildFlyingSantaSleigh(); } },
    { pct: p7, sub: 'Đang trang hoàng Bàn Thờ Đại Lễ, Giảng Đài & giá nến khấn...', fn: () => { env.buildSanctuaryBaldachinAndHighAltar(); env.buildLiturgicalAmboAndAltarVessels(); env.buildKneelers(); env.buildVotiveCandleRacks(); } },
    { pct: p8, sub: 'Đang dựng Tòa Giải Tội, Bảng Vàng Công Đức & hàng ghế giáo dân...', fn: () => { env.buildHonorDonationBoards(); env.buildConfessionalBooth(); env.buildBaptisteryFont(); env.buildPews(); env.buildChandeliers(); } },
    { pct: p9, sub: 'Đang hợp nhất hình học 3D & tia nắng Cung Thánh...', fn: () => { env.flushStaticBatches(); env.buildGodRaysAndParticles(); env.buildStaticCollisionObstacles(); } }
  ];
}

/**
 * 3D Grand Gothic Basilica, Exterior Courtyard, Nativity Grotto, and Parish Community Hall environment.
 */
export class CathedralEnvironment {
  constructor(scene, { deferBuild = false } = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.isBuilt = false;
    this.textures = { softGlow: createSoftGlowTexture() };
    initArchitectureState(this);
    initDayNightAndSantaState(this);
    if (!deferBuild) this.buildImmediate();
  }

  buildImmediate() {
    if (this.isBuilt) return;
    for (const step of [...createTextureBuildSteps(this), ...createGeometryBuildSteps(this)]) step.fn();
    this.isBuilt = true;
  }

  async buildAsync(onProgress = null) {
    if (this.isBuilt) return;
    let sliceStart = performance.now();
    for (const step of [...createTextureBuildSteps(this), ...createGeometryBuildSteps(this)]) {
      if (typeof onProgress === 'function') onProgress(step.pct, step.sub);
      if (performance.now() - sliceStart >= CFG.frameSliceMs) {
        await new Promise((r) => requestAnimationFrame(r));
        sliceStart = performance.now();
      }
      step.fn();
      if (performance.now() - sliceStart >= CFG.frameSliceMs) {
        await new Promise((r) => requestAnimationFrame(r));
        sliceStart = performance.now();
      }
    }
    this.isBuilt = true;
  }

  // Materials, geometry batching, and reusable floral/flame helpers
  batchStaticGroup(...a) { return MaterialsRegistry.batchStaticGroup(this, ...a); }
  flushStaticBatches() { return MaterialsRegistry.flushStaticBatches(this); }
  createGoldMaterial() { return MaterialsRegistry.createGoldMaterial(); }
  buildSharedMaterials() { return MaterialsRegistry.buildSharedMaterials(this); }
  buildFlowerBouquet(...a) { return MaterialsRegistry.buildFlowerBouquet(this, ...a); }
  createFlameSprite(...a) { return MaterialsRegistry.createFlameSprite(this, ...a); }

  // Architectural builders (lighting, floor, nave, transept, sanctuary, narthex, towers, pews, stations, courtyard, hall)
  buildLighting() { return LightingRig.buildLighting(this); }
  buildGodRaysAndParticles() { return LightingRig.buildGodRaysAndParticles(this); }
  buildNaveFloorAndCarpets() { return FloorFoundation.buildNaveFloorAndCarpets(this); }
  buildClusteredGothicPillar(...a) { return NaveArcade.buildClusteredGothicPillar(this, ...a); }
  buildStainedLancetWindow(...a) { return NaveArcade.buildStainedLancetWindow(this, ...a); }
  buildDoubleAisleGothicArcadeAndVaults() { return NaveArcade.buildDoubleAisleGothicArcadeAndVaults(this); }
  buildCrossingDomeAndTranseptChapels() { return TranseptCrossing.buildCrossingDomeAndTranseptChapels(this); }
  buildRoseWindow(...a) { return TranseptCrossing.buildRoseWindow(this, ...a); }
  buildTranseptShrine(...a) { return TranseptCrossing.buildTranseptShrine(this, ...a); }
  buildSanctuaryBaldachinAndHighAltar() { return SanctuaryAltar.buildSanctuaryBaldachinAndHighAltar(this); }
  buildLiturgicalAmboAndAltarVessels() { return SanctuaryAltar.buildLiturgicalAmboAndAltarVessels(this); }
  setLiturgicalAltarEffect(...a) { return SanctuaryAltar.setLiturgicalAltarEffect(this, ...a); }
  buildRearNarthexChoirLoftAndOrgan() { return NarthexOrgan.buildRearNarthexChoirLoftAndOrgan(this); }
  buildTwinGothicBellTowersAndExteriorFacade(...a) { return FacadeTowers.buildTwinGothicBellTowersAndExteriorFacade(this, ...a); }
  buildKneelers() { return FurniturePews.buildKneelers(this); }
  buildPewBenchGroup(...a) { return FurniturePews.buildPewBenchGroup(this, ...a); }
  buildPews() { return FurniturePews.buildPews(this); }
  buildChandeliers() { return FurniturePews.buildChandeliers(this); }
  buildCourtyardStoneBenches(...a) { return FurniturePews.buildCourtyardStoneBenches(this, ...a); }
  buildVotiveCandleRacks() { return SacredStations.buildVotiveCandleRacks(this); }
  igniteVotiveCandle(...a) { return SacredStations.igniteVotiveCandle(this, ...a); }
  resetVotiveCandles() { return SacredStations.resetVotiveCandles(this); }
  buildHonorDonationBoards() { return SacredStations.buildHonorDonationBoards(this); }
  updateDonationBoards(...a) { return SacredStations.updateDonationBoards(this, ...a); }
  buildConfessionalBooth() { return SacredStations.buildConfessionalBooth(this); }
  updateConfessionalBooth(...a) { return SacredStations.updateConfessionalBooth(this, ...a); }
  buildBaptisteryFont() { return SacredStations.buildBaptisteryFont(this); }
  triggerSacredWaterBlessingBurst(...a) { return SacredStations.triggerSacredWaterBlessingBurst(this, ...a); }
  buildSkyDomeAndCelestialBodies() { return CourtyardExterior.buildSkyDomeAndCelestialBodies(this); }
  buildExteriorCourtyardAndNativityGrotto() { return CourtyardExterior.buildExteriorCourtyardAndNativityGrotto(this); }
  updateGrottoWishOrnaments(...a) { return CourtyardExterior.updateGrottoWishOrnaments(this, ...a); }
  updateWordTreeCounterSign(...a) { return CourtyardExterior.updateWordTreeCounterSign(this, ...a); }
  buildParishCommunityHall() { return CommunityHall.buildParishCommunityHall(this); }
  updateCommunityHallWall(...a) { return CommunityHall.updateCommunityHallWall(this, ...a); }

  // Collision obstacles, bounds clamping, and interactive station proximity queries
  setKneelerHighlight(...a) { return CollisionBuilder.setKneelerHighlight(this, ...a); }
  getPewSeatPosition(...a) { return CollisionBuilder.getPewSeatPosition(this, ...a); }
  getKneelSlotPosition(...a) { return CollisionBuilder.getKneelSlotPosition(this, ...a); }
  getFrontCandlePrayerPosition(...a) { return CollisionBuilder.getFrontCandlePrayerPosition(this, ...a); }
  getFloorElevationAt(...a) { return CollisionBuilder.getFloorElevationAt(this, ...a); }
  buildStaticCollisionObstacles() { return CollisionBuilder.buildStaticCollisionObstacles(this); }
  clampBasilicaBounds(...a) { return CollisionBuilder.clampBasilicaBounds(this, ...a); }
  resolveFreeRoamMovement(...a) { return CollisionBuilder.resolveFreeRoamMovement(this, ...a); }
  findNearestPewSeat(...a) { return CollisionBuilder.findNearestPewSeat(this, ...a); }
  findNearestCourtyardBenchSeat(...a) { return CollisionBuilder.findNearestCourtyardBenchSeat(this, ...a); }
  findCourtyardBenchSeatByBenchIndex(...a) { return CollisionBuilder.findCourtyardBenchSeatByBenchIndex(this, ...a); }
  findNearestKneelSlot(...a) { return CollisionBuilder.findNearestKneelSlot(this, ...a); }
  isNearCandleStand(...a) { return CollisionBuilder.isNearCandleStand(this, ...a); }
  isNearVotiveCandleRack(...a) { return CollisionBuilder.isNearVotiveCandleRack(this, ...a); }
  getNearestDonationBoardSide(...a) { return CollisionBuilder.getNearestDonationBoardSide(this, ...a); }
  findNearestDonationBoard(...a) { return CollisionBuilder.findNearestDonationBoard(this, ...a); }
  isNearDonationBoard(...a) { return CollisionBuilder.isNearDonationBoard(this, ...a); }
  isNearConfessionalBooth(...a) { return CollisionBuilder.isNearConfessionalBooth(this, ...a); }
  isNearGrottoDonationBox(...a) { return CollisionBuilder.isNearGrottoDonationBox(this, ...a); }
  isNearMarianShrine(...a) { return CollisionBuilder.isNearMarianShrine(this, ...a); }
  findNearestMarianKneelSpot(...a) { return CollisionBuilder.findNearestMarianKneelSpot(this, ...a); }
  isNearJosephShrine(...a) { return CollisionBuilder.isNearJosephShrine(this, ...a); }
  findNearestJosephKneelSpot(...a) { return CollisionBuilder.findNearestJosephKneelSpot(this, ...a); }
  isNearNativityGrotto(...a) { return CollisionBuilder.isNearNativityGrotto(this, ...a); }
  findNearestGrottoKneelSpot(...a) { return CollisionBuilder.findNearestGrottoKneelSpot(this, ...a); }
  isNearCommunityHall(...a) { return CollisionBuilder.isNearCommunityHall(this, ...a); }
  isNearHolyWaterFont(...a) { return CollisionBuilder.isNearHolyWaterFont(this, ...a); }
  findNearestHolyWaterFontSpot(...a) { return CollisionBuilder.findNearestHolyWaterFontSpot(this, ...a); }
  isNearBaptisteryFont(...a) { return CollisionBuilder.isNearBaptisteryFont(this, ...a); }
  findBaptisteryFontSpot(...a) { return CollisionBuilder.findBaptisteryFontSpot(this, ...a); }
  isNearGrottoWishTree(...a) { return CollisionBuilder.isNearGrottoWishTree(this, ...a); }
  findNearestGrottoWishTreeSpot(...a) { return CollisionBuilder.findNearestGrottoWishTreeSpot(this, ...a); }

  // Per-frame environment animation, bell tower ringing, day/night cycle, and Santa flyover
  setTimeOverrideMode(...a) { return EnvironmentAnimator.setTimeOverrideMode(this, ...a); }
  cycleTimeOverrideMode() { return EnvironmentAnimator.cycleTimeOverrideMode(this); }
  triggerHourlyBellRing(...a) { return EnvironmentAnimator.triggerHourlyBellRing(this, ...a); }
  triggerPreMassBellRing(...a) { return EnvironmentAnimator.triggerPreMassBellRing(this, ...a); }
  stopBellRing() { return EnvironmentAnimator.stopBellRing(this); }
  updateTowerBellsAnimation(...a) { return EnvironmentAnimator.updateTowerBellsAnimation(this, ...a); }
  updateDayNightAndGrottoLights(...a) { return EnvironmentAnimator.updateDayNightAndGrottoLights(this, ...a); }
  update(...a) { return EnvironmentAnimator.updateEnvironment(this, ...a); }
  buildFlyingSantaSleigh() { return EnvironmentAnimator.buildFlyingSantaSleigh(this); }
  triggerSantaVisitNow(...a) { return EnvironmentAnimator.triggerSantaVisitNow(this, ...a); }
  updateFlyingSantaSleigh(...a) { return EnvironmentAnimator.updateFlyingSantaSleigh(this, ...a); }
}

/**
 * Factory helper that constructs and returns a CathedralEnvironment instance.
 *
 * @param {THREE.Scene} scene - Target Three.js scene
 * @param {object} [opts={}] - Construction options ({ deferBuild })
 * @returns {CathedralEnvironment}
 */
export function buildCathedral(scene, opts = {}) {
  return new CathedralEnvironment(scene, opts);
}
