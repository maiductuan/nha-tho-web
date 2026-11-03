import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  createRedCarpetTexture,
  createMarbleFloorTexture,
  createWoodTexture,
  createAltarClothTexture,
  createStainedGlassTexture,
  createSoftGlowTexture,
  createHaloRingTexture,
  createLightBeamTexture,
  createHonorBoardTexture,
  renderHonorBoardCanvas,
  createConfessionalGrilleTexture,
  createConfessionalSignTexture,
  renderConfessionalSignCanvas,
  createQueueFloorBadgeTexture,
  createRoseWindowTexture,
  createCrossingMedallionTexture,
  createNativityGloriaBannerTexture,
  createGrottoPlaqueTexture,
  createGrottoDonationBoxTexture,
  createGrottoDonationSignTexture,
  createCathedralBrickWallTexture,
  createStoneAshlarTexture,
  createBellTowerClockTexture,
  createCommunityHallSignTexture,
  createCommunityWallBannerTexture,
  createCommunityWallShareCtaTexture,
  createGoodDeedWallFrameTexture,
  renderGoodDeedWallFrameCanvas
} from './textures.js?v=20261103bellaudio1';

// ============================================================================
// MONUMENTAL 3D GRAND GOTHIC BASILICA & SANCTUARY BUILDER
// (~37.2m Transept Width × 51.5m Length × 26.8m Crossing Dome Height)
// ============================================================================

const DAY_NIGHT_KEYFRAMES = [
  {
    h: 0.0,
    zenith: 0x060d1f,
    horizon: 0x13254a,
    ground: 0x090b12,
    sunGlow: 0x6ea4ff,
    glowStr: 0.18,
    hemiSky: 0x9abfff,
    hemiGnd: 0x3d2717,
    hemiInt: 0.96,
    dirCol: 0xa6c8ff,
    dirInt: 0.88,
    night: 1.0
  },
  {
    h: 5.0,
    zenith: 0x09142e,
    horizon: 0x1f3258,
    ground: 0x0d1018,
    sunGlow: 0x8cb4ff,
    glowStr: 0.22,
    hemiSky: 0xa3c4ff,
    hemiGnd: 0x422a18,
    hemiInt: 0.98,
    dirCol: 0xb2d0ff,
    dirInt: 0.92,
    night: 0.86
  },
  {
    h: 6.2,
    zenith: 0x2c4e8a,
    horizon: 0xff9a6c,
    ground: 0x291912,
    sunGlow: 0xffb36b,
    glowStr: 0.78,
    hemiSky: 0xffd2b3,
    hemiGnd: 0x5c361c,
    hemiInt: 1.20,
    dirCol: 0xffb978,
    dirInt: 1.40,
    night: 0.16
  },
  {
    h: 8.8,
    zenith: 0x266ec7,
    horizon: 0x9cd2ff,
    ground: 0x282118,
    sunGlow: 0xfff0b8,
    glowStr: 0.56,
    hemiSky: 0xfff0d4,
    hemiGnd: 0x633a1e,
    hemiInt: 1.35,
    dirCol: 0xffe2a8,
    dirInt: 1.68,
    night: 0.0
  },
  {
    h: 12.5,
    zenith: 0x1d62c0,
    horizon: 0xb2e0ff,
    ground: 0x2d241a,
    sunGlow: 0xfff8db,
    glowStr: 0.64,
    hemiSky: 0xfff6e0,
    hemiGnd: 0x693f21,
    hemiInt: 1.44,
    dirCol: 0xffebb8,
    dirInt: 1.82,
    night: 0.0
  },
  {
    h: 16.0,
    zenith: 0x2a5fa8,
    horizon: 0xffd194,
    ground: 0x2a1e14,
    sunGlow: 0xffcf7d,
    glowStr: 0.68,
    hemiSky: 0xffe5b8,
    hemiGnd: 0x61371b,
    hemiInt: 1.32,
    dirCol: 0xffd285,
    dirInt: 1.62,
    night: 0.05
  },
  {
    h: 17.8,
    zenith: 0x2f295e,
    horizon: 0xff7042,
    ground: 0x21120e,
    sunGlow: 0xff8547,
    glowStr: 0.88,
    hemiSky: 0xffb88c,
    hemiGnd: 0x4f2915,
    hemiInt: 1.15,
    dirCol: 0xff9454,
    dirInt: 1.36,
    night: 0.36
  },
  {
    h: 19.3,
    zenith: 0x0b1533,
    horizon: 0x35274f,
    ground: 0x100d14,
    sunGlow: 0x9675c9,
    glowStr: 0.30,
    hemiSky: 0x9cb8f5,
    hemiGnd: 0x3f2616,
    hemiInt: 0.98,
    dirCol: 0xa6c4ff,
    dirInt: 0.92,
    night: 0.90
  },
  {
    h: 24.0,
    zenith: 0x060d1f,
    horizon: 0x13254a,
    ground: 0x090b12,
    sunGlow: 0x6ea4ff,
    glowStr: 0.18,
    hemiSky: 0x9abfff,
    hemiGnd: 0x3d2717,
    hemiInt: 0.96,
    dirCol: 0xa6c8ff,
    dirInt: 0.88,
    night: 1.0
  }
];

export class CathedralEnvironment {
  constructor(scene, { deferBuild = false } = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.isBuilt = false;

    // Only softGlow is needed immediately by PriestCharacter / LectorCharacter;
    // the remaining 26 procedural CanvasTextures can be built incrementally in buildAsync()
    this.textures = {
      softGlow: createSoftGlowTexture()
    };

    this.pewSeatPositions = [];     // 336 entries: { x, y, z, aisleZ, side }
    this.kneelSlotPositions = [];   // 15 entries:  { x, y, z, tier, haloMesh, beamMesh }
    this.grottoKneelPositions = []; // 4 outdoor kneeling spots in front of Hang Đá Bêlem
    this.marianKneelPositions = []; // 2 kneeling spots in front of Đền Đức Mẹ Maria
    this.josephKneelPositions = []; // 2 kneeling spots in front of Đền Thánh Cả Giuse
    this.shrineHitMeshes = [];      // Clickable hitboxes for Marian & St. Joseph shrines
    this.votiveCandles = [];        // 72 entries:  { waxMesh, flameSprite, baseY, lit, worldPos, phase }
    this.altarFlames = [];          // Permanent sanctuary & chandelier candle flames
    this.godRays = [];
    this.dustParticles = null;
    this.crossHaloSprite = null;
    this.sanctuaryPointLights = [];
    this.liturgicalEffectMode = 'none';
    this.altarChaliceGroup = null;
    this.altarHostGroup = null;
    this.eucharistHaloSprite = null;
    this.sanctuaryDivineBeam = null;
    this.sanctuaryTopY = 1.05;
    this.vesselBaseY = 2.45;
    this.donationBoards = { left: null, right: null };
    this.donationBoardHitMeshes = [];
    this.grottoDonationBox = null;
    this.grottoDonationBoxHitMeshes = [];
    this.communityHall = null;
    this.communityHallFrames = [];
    this.communityHallHitMeshes = [];
    this._goodDeedImageCache = new Map();
    this.courtyardBenchSeats = [];
    this.courtyardBenchHitMeshes = [];
    this.confessionalBooth = null;
    this.confessionalHitMeshes = [];
    this.staticObstacles = [];
    this.staticObstaclesWithBoards = [];
    this.sharedFlameSpriteMat = null;
    this._flowerLeafMat = null;
    this._flowerBlossomMats = null;
    this._flowerGeos = null;
    this._staticBatches = new Map();

    // Day / Night Cycle (1 real hour = 1 full day+night cycle; 75% day / 25% night) & Hang Đá Bêlem refs
    this.hemiLight = null;
    this.dirLight = null;
    this.naveLights = [];
    this.skyDome = null;
    this.skyUniforms = null;
    this.starField = null;
    this.sunGroup = null;
    this.moonGroup = null;
    this.fairyLightChannels = [];
    this.grottoPointLights = [];
    this.courtyardLanternHalos = [];
    this.bethlehemStarGroup = null;
    this.bethlehemStarHalo = null;
    this.babyJesusHalo = null;
    this.towerBells = [];
    this.belfryGlows = [];
    this.clockHandSets = [];
    this._lastBellGameHour = null;
    this.onHourlyBellTrigger = null;
    this.onBellStrike = null;
    this.bellRingState = {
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
    this.timeOverrideMode = 'auto'; // 'auto' | 'day' | 'sunset' | 'night'
    this.clockSkewMs = 0;
    this.dayNightState = {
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
    this._tmpZenithCol = new THREE.Color();
    this._tmpHorizonCol = new THREE.Color();
    this._tmpGroundCol = new THREE.Color();
    this._tmpSunCol = new THREE.Color();
    this._tmpHemiSkyCol = new THREE.Color();
    this._tmpHemiGndCol = new THREE.Color();
    this._tmpFogCol = new THREE.Color();
    this.santaSleighGroup = null;
    this.santaReindeers = [];
    this.santaArmPivot = null;
    this.santaRudolphHalo = null;
    this.santaSparkles = [];
    this.onSantaAppear = null;
    this.onSantaDepart = null;
    this.santaFlyState = {
      active: false,
      cycleSec: 180, // Appears once every 3 minutes (100% synchronized across all players via server clock)
      visitDurationSec: 65, // Flies across the courtyard sky for 65 seconds per visit
      manualStartElapsed: -999,
      manualDurationSec: 65
    };
    this._lastClockMinuteKey = -1;

    if (!deferBuild) {
      this.buildImmediate();
    }
  }

  buildImmediate() {
    if (this.isBuilt) return;
    Object.assign(this.textures, {
      redCarpet: createRedCarpetTexture(),
      marble: createMarbleFloorTexture(),
      wood: createWoodTexture(),
      altarCloth: createAltarClothTexture(),
      brickWall: createCathedralBrickWallTexture(6, 5),
      stoneAshlar: createStoneAshlarTexture(4, 4),
      bellClock: createBellTowerClockTexture(),
      glassAmber: createStainedGlassTexture('amber'),
      glassRose: createStainedGlassTexture('rose'),
      glassRoyal: createStainedGlassTexture('royal'),
      glassMarian: createStainedGlassTexture('marian'),
      glassEmerald: createStainedGlassTexture('emerald'),
      roseRoyal: createRoseWindowTexture('royal'),
      roseMarian: createRoseWindowTexture('marian'),
      roseJoseph: createRoseWindowTexture('joseph'),
      crossingMedallion: createCrossingMedallionTexture(),
      haloRing: createHaloRingTexture(),
      lightBeam: createLightBeamTexture(),
      confessionalGrille: createConfessionalGrilleTexture(),
      gloriaBanner: createNativityGloriaBannerTexture(),
      grottoPlaque: createGrottoPlaqueTexture(),
      grottoDonationBox: createGrottoDonationBoxTexture(),
      grottoDonationSign: createGrottoDonationSignTexture(),
      communityHallSign: createCommunityHallSignTexture(),
      communityWallBanner: createCommunityWallBannerTexture(),
      communityWallShareCta: createCommunityWallShareCtaTexture()
    });
    this.buildSharedMaterials();
    this.buildLighting();
    this.buildSkyDomeAndCelestialBodies();
    this.buildNaveFloorAndCarpets();
    this.buildDoubleAisleGothicArcadeAndVaults();
    this.buildCrossingDomeAndTranseptChapels();
    this.buildRearNarthexChoirLoftAndOrgan();
    this.buildExteriorCourtyardAndNativityGrotto();
    this.buildFlyingSantaSleigh();
    this.buildSanctuaryBaldachinAndHighAltar();
    this.buildLiturgicalAmboAndAltarVessels();
    this.buildKneelers();
    this.buildVotiveCandleRacks();
    this.buildHonorDonationBoards();
    this.buildConfessionalBooth();
    this.buildBaptisteryFont();
    this.buildPews();
    this.buildChandeliers();
    this.flushStaticBatches();
    this.buildGodRaysAndParticles();
    this.buildStaticCollisionObstacles();
    this.isBuilt = true;
  }

  async buildAsync(onProgress = null) {
    if (this.isBuilt) return;
    const yieldFrame = () => new Promise((r) => requestAnimationFrame(r));
    let sliceStart = performance.now();
    const maybeYield = async () => {
      if (performance.now() - sliceStart >= 8.5) {
        await yieldFrame();
        sliceStart = performance.now();
      }
    };

    const steps = [
      {
        pct: 12,
        sub: 'Đang dệt thảm đỏ, lát đá cẩm thạch & tường gạch Gothic...',
        fn: () => {
          this.textures.redCarpet = createRedCarpetTexture();
          this.textures.marble = createMarbleFloorTexture();
          this.textures.wood = createWoodTexture();
          this.textures.altarCloth = createAltarClothTexture();
          this.textures.brickWall = createCathedralBrickWallTexture(6, 5);
          this.textures.stoneAshlar = createStoneAshlarTexture(4, 4);
        }
      },
      {
        pct: 20,
        sub: 'Đang chế tác kính màu Hoa Hồng & đồng hồ tháp chuông...',
        fn: () => {
          this.textures.bellClock = createBellTowerClockTexture();
          this.textures.glassAmber = createStainedGlassTexture('amber');
          this.textures.glassRose = createStainedGlassTexture('rose');
          this.textures.glassRoyal = createStainedGlassTexture('royal');
          this.textures.glassMarian = createStainedGlassTexture('marian');
          this.textures.glassEmerald = createStainedGlassTexture('emerald');
          this.textures.roseRoyal = createRoseWindowTexture('royal');
          this.textures.roseMarian = createRoseWindowTexture('marian');
          this.textures.roseJoseph = createRoseWindowTexture('joseph');
        }
      },
      {
        pct: 28,
        sub: 'Đang chạm khắc phù điêu Cung Thánh & biển hiệu Giáo Xứ...',
        fn: () => {
          this.textures.crossingMedallion = createCrossingMedallionTexture();
          this.textures.haloRing = createHaloRingTexture();
          this.textures.lightBeam = createLightBeamTexture();
          this.textures.confessionalGrille = createConfessionalGrilleTexture();
          this.textures.gloriaBanner = createNativityGloriaBannerTexture();
          this.textures.grottoPlaque = createGrottoPlaqueTexture();
          this.textures.grottoDonationBox = createGrottoDonationBoxTexture();
          this.textures.grottoDonationSign = createGrottoDonationSignTexture();
          this.textures.communityHallSign = createCommunityHallSignTexture();
          this.textures.communityWallBanner = createCommunityWallBannerTexture();
          this.textures.communityWallShareCta = createCommunityWallShareCtaTexture();
        }
      },
      {
        pct: 36,
        sub: 'Đang thắp ánh sáng vòm trời & trải thảm Gian Chính...',
        fn: () => {
          this.buildSharedMaterials();
          this.buildLighting();
          this.buildSkyDomeAndCelestialBodies();
          this.buildNaveFloorAndCarpets();
        }
      },
      {
        pct: 45,
        sub: 'Đang dựng hàng cột đá & mái vòm đại giáo đường...',
        fn: () => {
          this.buildDoubleAisleGothicArcadeAndVaults();
        }
      },
      {
        pct: 53,
        sub: 'Đang dựng vòm Giao Tâm, Đền Đức Mẹ, Đền Thánh Giuse & Đàn Đại Quản Cầm...',
        fn: () => {
          this.buildCrossingDomeAndTranseptChapels();
          this.buildRearNarthexChoirLoftAndOrgan();
        }
      },
      {
        pct: 62,
        sub: 'Đang dựng Hang Đá Bêlem, Nhà Sinh Hoạt & Ông Già Noel cưỡi tuần lộc...',
        fn: () => {
          this.buildExteriorCourtyardAndNativityGrotto();
          this.buildFlyingSantaSleigh();
        }
      },
      {
        pct: 70,
        sub: 'Đang trang hoàng Bàn Thờ Đại Lễ, Giảng Đài & giá nến khấn...',
        fn: () => {
          this.buildSanctuaryBaldachinAndHighAltar();
          this.buildLiturgicalAmboAndAltarVessels();
          this.buildKneelers();
          this.buildVotiveCandleRacks();
        }
      },
      {
        pct: 76,
        sub: 'Đang dựng Tòa Giải Tội, Bảng Vàng Công Đức & hàng ghế giáo dân...',
        fn: () => {
          this.buildHonorDonationBoards();
          this.buildConfessionalBooth();
          this.buildBaptisteryFont();
          this.buildPews();
          this.buildChandeliers();
        }
      },
      {
        pct: 82,
        sub: 'Đang hợp nhất hình học 3D & tia nắng Cung Thánh...',
        fn: () => {
          this.flushStaticBatches();
          this.buildGodRaysAndParticles();
          this.buildStaticCollisionObstacles();
        }
      }
    ];

    for (const step of steps) {
      if (typeof onProgress === 'function') {
        onProgress(step.pct, step.sub);
      }
      await maybeYield();
      step.fn();
      await maybeYield();
    }
    this.isBuilt = true;
  }

  batchStaticGroup(group) {
    if (!this._staticBatches) {
      this.root.add(group);
      return;
    }
    group.updateMatrixWorld(true);
    const nonMeshChildren = [];
    group.traverse((child) => {
      if (child === group) return;
      if (child.isMesh && child.geometry && child.material) {
        const mat = child.material;
        const key = `${mat.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
        let bucket = this._staticBatches.get(key);
        if (!bucket) {
          bucket = {
            geos: [],
            material: mat,
            castShadow: Boolean(child.castShadow),
            receiveShadow: Boolean(child.receiveShadow)
          };
          this._staticBatches.set(key, bucket);
        }
        const cloned = child.geometry.clone();
        cloned.applyMatrix4(child.matrixWorld);
        bucket.geos.push(cloned);
        if (!child.geometry.userData?.shared) {
          child.geometry.dispose();
        }
      } else if (child.isSprite) {
        nonMeshChildren.push(child);
      }
    });

    for (const sp of nonMeshChildren) {
      const worldPos = new THREE.Vector3();
      sp.getWorldPosition(worldPos);
      this.root.add(sp);
      sp.position.copy(worldPos);
    }
  }

  flushStaticBatches() {
    if (!this._staticBatches) return;
    for (const [, bucket] of this._staticBatches) {
      if (!bucket.geos.length) continue;
      const hasIndexed = bucket.geos.some((g) => g.index !== null);
      const hasNonIndexed = bucket.geos.some((g) => g.index === null);
      const geosToMerge =
        hasIndexed && hasNonIndexed
          ? bucket.geos.map((g) => {
              if (g.index !== null) {
                const nonIdx = g.toNonIndexed();
                g.dispose();
                return nonIdx;
              }
              return g;
            })
          : bucket.geos;

      const merged = mergeGeometries(geosToMerge, false);
      if (merged) {
        for (const g of geosToMerge) g.dispose();
        const mesh = new THREE.Mesh(merged, bucket.material);
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        this.root.add(mesh);
      } else {
        for (const g of geosToMerge) {
          const fallbackMesh = new THREE.Mesh(g, bucket.material);
          fallbackMesh.castShadow = bucket.castShadow;
          fallbackMesh.receiveShadow = bucket.receiveShadow;
          fallbackMesh.matrixAutoUpdate = false;
          fallbackMesh.updateMatrix();
          this.root.add(fallbackMesh);
        }
      }
    }
    this._staticBatches.clear();
    this._staticBatches = null;
    if (this._flowerGeos) {
      this._flowerGeos.urn.dispose();
      this._flowerGeos.foliage.dispose();
      this._flowerGeos.blossom.dispose();
      this._flowerGeos = null;
    }
  }

  createGoldMaterial(emissiveIntensity = 0.24) {
    return new THREE.MeshStandardMaterial({
      color: 0xe8b954,
      emissive: 0x8c5811,
      emissiveIntensity,
      roughness: 0.25,
      metalness: 0.82
    });
  }

  buildSharedMaterials() {
    this.mats = {
      stoneLight: new THREE.MeshStandardMaterial({
        map: this.textures.stoneAshlar,
        color: 0xf5e5cc,
        emissive: 0x2c1809,
        emissiveIntensity: 0.22,
        roughness: 0.52,
        metalness: 0.08
      }),
      stoneWarm: new THREE.MeshStandardMaterial({
        map: this.textures.stoneAshlar,
        color: 0xe2c399,
        emissive: 0x2d1708,
        emissiveIntensity: 0.24,
        roughness: 0.58,
        metalness: 0.1
      }),
      wallRich: new THREE.MeshStandardMaterial({
        map: this.textures.brickWall,
        color: 0xedd7c4,
        emissive: 0x2a1206,
        emissiveIntensity: 0.24,
        roughness: 0.68,
        metalness: 0.06
      }),
      roofSlate: new THREE.MeshStandardMaterial({
        color: 0x24344d,
        emissive: 0x0d1626,
        emissiveIntensity: 0.32,
        roughness: 0.42,
        metalness: 0.36,
        side: THREE.DoubleSide
      }),
      vaultAzure: new THREE.MeshStandardMaterial({
        color: 0x293b63,
        emissive: 0x16213d,
        emissiveIntensity: 0.48,
        roughness: 0.6,
        metalness: 0.14,
        side: THREE.DoubleSide
      }),
      vaultCream: new THREE.MeshStandardMaterial({
        color: 0x6b472a,
        emissive: 0x271508,
        emissiveIntensity: 0.34,
        roughness: 0.68,
        side: THREE.DoubleSide
      }),
      marbleCream: new THREE.MeshStandardMaterial({
        color: 0xf3e4c8,
        emissive: 0x2b1b0c,
        emissiveIntensity: 0.16,
        roughness: 0.28,
        metalness: 0.08
      }),
      marbleRose: new THREE.MeshStandardMaterial({
        color: 0x8a332e,
        emissive: 0x240908,
        emissiveIntensity: 0.18,
        roughness: 0.3,
        metalness: 0.12
      }),
      gold: this.createGoldMaterial(0.28),
      brightGold: new THREE.MeshStandardMaterial({
        color: 0xffe599,
        emissive: 0xffb338,
        emissiveIntensity: 0.85,
        roughness: 0.18,
        metalness: 0.86
      }),
      bronzeGold: new THREE.MeshStandardMaterial({
        color: 0xc89236,
        emissive: 0x5c3608,
        emissiveIntensity: 0.32,
        roughness: 0.28,
        metalness: 0.84
      }),
      wood: new THREE.MeshStandardMaterial({
        map: this.textures.wood,
        roughness: 0.44,
        metalness: 0.06
      }),
      darkWalnut: new THREE.MeshStandardMaterial({
        map: this.textures.wood,
        color: 0x5b3018,
        roughness: 0.42,
        metalness: 0.08
      }),
      crimsonVelvet: new THREE.MeshStandardMaterial({
        color: 0x8e1422,
        emissive: 0x290408,
        emissiveIntensity: 0.25,
        roughness: 0.62
      }),
      marianBlue: new THREE.MeshStandardMaterial({
        color: 0x2b6fd6,
        emissive: 0x0e2a66,
        emissiveIntensity: 0.28,
        roughness: 0.38
      }),
      ivoryStatue: new THREE.MeshStandardMaterial({
        color: 0xfff8eb,
        emissive: 0x3b2a16,
        emissiveIntensity: 0.2,
        roughness: 0.32
      })
    };
  }

  // ==========================================================================
  // 1. GRAND BASILICA LIGHTING
  // ==========================================================================
  buildLighting() {
    const hemi = new THREE.HemisphereLight(0xffebc2, 0x5e361b, 1.30);
    this.root.add(hemi);
    this.hemiLight = hemi;

    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 820;
    const shadowMapSize = isMobileViewport ? 1024 : 2048;

    const dirLight = new THREE.DirectionalLight(0xffd894, 1.64);
    dirLight.position.set(5.5, 24, 9);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = shadowMapSize;
    dirLight.shadow.mapSize.height = shadowMapSize;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 88;
    dirLight.shadow.camera.left = -21;
    dirLight.shadow.camera.right = 21;
    dirLight.shadow.camera.top = 34;
    dirLight.shadow.camera.bottom = -46;
    dirLight.shadow.bias = -0.0012;
    this.root.add(dirLight);
    this.dirLight = dirLight;

    // High Sanctuary & Baldachin core radiance (consolidated to minimize fragment shader PointLight loop)
    const altarCoreLight = new THREE.PointLight(0xffc966, 7.6, 32, 1.2);
    altarCoreLight.position.set(0, 7.6, -11.6);
    this.root.add(altarCoreLight);
    this.sanctuaryPointLights.push({ light: altarCoreLight, base: 7.6, phase: 0 });

    // Crossing Dome zenith heavenly light
    const domeLight = new THREE.PointLight(0xffe5a3, 5.2, 36, 1.15);
    domeLight.position.set(0, 16.5, -2.8);
    this.root.add(domeLight);
    this.sanctuaryPointLights.push({ light: domeLight, base: 5.2, phase: 2.3 });

    // Marian Chapel (Left Transept) & St. Joseph Chapel (Right Transept) warm lights
    const marianLight = new THREE.PointLight(0x9fd0ff, 2.9, 19, 1.25);
    marianLight.position.set(-15.5, 5.2, -2.8);
    this.root.add(marianLight);

    const josephLight = new THREE.PointLight(0xffcf7d, 2.9, 19, 1.25);
    josephLight.position.set(15.5, 5.2, -2.8);
    this.root.add(josephLight);

    // Warm Nave & Narthex overhead illumination along central axis (2 wide-throw lights instead of 4)
    for (const zPos of [9.5, 23.5]) {
      const naveLight = new THREE.PointLight(0xffcd82, 3.65, 30, 1.2);
      naveLight.position.set(0, 9.0, zPos);
      this.root.add(naveLight);
      this.naveLights.push(naveLight);
    }
  }

  // ==========================================================================
  // 2. MARBLE FLOOR, INLAID MEDALLIONS & ROYAL VELVET CARPETS
  // ==========================================================================
  buildNaveFloorAndCarpets() {
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.marble,
      roughness: 0.32,
      metalness: 0.09
    });

    // Main Basilica Floor (Apse z=-19 to Rear Wall z=+33.2, width 28m)
    const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(28.4, 52.8), floorMat);
    mainFloor.rotation.x = -Math.PI / 2;
    mainFloor.position.set(0, 0, 7.1);
    mainFloor.receiveShadow = true;
    this.root.add(mainFloor);

    // Transept Wings Floor (x=-19 to +19, z=-7.2 to +1.8)
    const transeptFloor = new THREE.Mesh(new THREE.PlaneGeometry(38.2, 9.4), floorMat);
    transeptFloor.rotation.x = -Math.PI / 2;
    transeptFloor.position.set(0, 0.002, -2.75);
    transeptFloor.receiveShadow = true;
    this.root.add(transeptFloor);

    // Grand 8.4m Inlaid Marble & Gold Compass Star Medallion under the Crossing Dome
    const medallionMat = new THREE.MeshStandardMaterial({
      map: this.textures.crossingMedallion,
      transparent: true,
      roughness: 0.25,
      metalness: 0.22
    });
    const crossingStar = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.4), medallionMat);
    crossingStar.rotation.x = -Math.PI / 2;
    crossingStar.position.set(0, 0.009, -2.8);
    crossingStar.receiveShadow = true;
    this.root.add(crossingStar);

    // Secondary 5.0m Narthex Welcome Compass Medallion
    const narthexStar = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 5.0), medallionMat);
    narthexStar.rotation.x = -Math.PI / 2;
    narthexStar.position.set(0, 0.009, 27.2);
    narthexStar.receiveShadow = true;
    this.root.add(narthexStar);

    // Central Royal Crimson & Gold Carpet Runner (from Entrance z=+31.8 to Sanctuary Steps z=-7.2)
    const carpetLen = 39.0;
    const carpetCenterZ = 12.3;
    const carpetMat = new THREE.MeshStandardMaterial({
      map: this.textures.redCarpet,
      roughness: 0.76,
      metalness: 0.05
    });
    const mainCarpet = new THREE.Mesh(new THREE.PlaneGeometry(2.86, carpetLen), carpetMat);
    mainCarpet.rotation.x = -Math.PI / 2;
    mainCarpet.position.set(0, 0.015, carpetCenterZ);
    mainCarpet.receiveShadow = true;
    this.root.add(mainCarpet);

    const trimGeo = new THREE.BoxGeometry(0.05, 0.022, carpetLen);
    for (const side of [-1.44, 1.44]) {
      const trim = new THREE.Mesh(trimGeo, this.mats.gold);
      trim.position.set(side, 0.016, carpetCenterZ);
      this.root.add(trim);
    }

    // Transverse Transept Carpet Runner connecting Marian Chapel & St. Joseph Chapel across Crossing
    const crossCarpetLen = 32.6;
    const crossCarpet = new THREE.Mesh(new THREE.PlaneGeometry(2.15, crossCarpetLen), carpetMat);
    crossCarpet.rotation.x = -Math.PI / 2;
    crossCarpet.rotation.z = Math.PI / 2;
    crossCarpet.position.set(0, 0.013, -2.8);
    crossCarpet.receiveShadow = true;
    this.root.add(crossCarpet);
  }

  // ==========================================================================
  // 3. DOUBLE-AISLE GOTHIC ARCADE PILLARS, TRIFORIUM, CLERESTORY & VAULTS
  // ==========================================================================
  buildClusteredGothicPillar(x, z, height = 17.6, radius = 0.44) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Octagonal stepped marble & gold plinth
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.1, 0.36, radius * 3.1), this.mats.marbleCream);
    base1.position.y = 0.18;
    base1.receiveShadow = true;
    g.add(base1);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.38, radius * 1.52, 0.42, 8), this.mats.stoneLight);
    base2.position.y = 0.57;
    g.add(base2);

    const goldRingLow = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.28, radius * 1.28, 0.09, 12), this.mats.gold);
    goldRingLow.position.y = 0.82;
    g.add(goldRingLow);

    // Central core shaft
    const shaftH = height - 1.5;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.0, shaftH, 14), this.mats.stoneLight);
    core.position.y = 0.86 + shaftH / 2;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // 4 Engaged Gothic colonnettes around core
    const subOffsets = [
      [radius * 0.86, 0],
      [-radius * 0.86, 0],
      [0, radius * 0.86],
      [0, -radius * 0.86]
    ];
    for (const [ox, oz] of subOffsets) {
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.28, radius * 0.31, shaftH, 10),
        this.mats.marbleCream
      );
      col.position.set(ox, 0.86 + shaftH / 2, oz);
      g.add(col);
    }

    // Mid-height golden astragal band
    const midBand = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.24, radius * 1.24, 0.12, 12), this.mats.gold);
    midBand.position.y = height * 0.56;
    g.add(midBand);

    // Gilded Corinthian capital
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.58, radius * 1.08, 0.62, 8), this.mats.gold);
    cap.position.y = height - 0.34;
    g.add(cap);

    const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.1, 0.18, radius * 3.1), this.mats.stoneLight);
    abacus.position.y = height + 0.04;
    g.add(abacus);

    this.batchStaticGroup(g);
    return g;
  }

  buildStainedLancetWindow(x, y, z, rotY, width, height, glassTex) {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.22), this.mats.gold);
    wg.add(frame);

    const glassMat = new THREE.MeshStandardMaterial({
      map: glassTex,
      emissiveMap: glassTex,
      emissive: 0xffd584,
      emissiveIntensity: 1.28,
      roughness: 0.18
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), glassMat);
    pane.position.z = 0.13;
    wg.add(pane);

    // Pointed arch crown disc/rose at top of lancet
    const archCrown = new THREE.Mesh(new THREE.CircleGeometry(width * 0.48, 16), glassMat);
    archCrown.position.set(0, height * 0.5, 0.135);
    wg.add(archCrown);

    const archRing = new THREE.Mesh(new THREE.RingGeometry(width * 0.46, width * 0.55, 18), this.mats.gold);
    archRing.position.set(0, height * 0.5, 0.145);
    wg.add(archRing);

    this.root.add(wg);
  }

  buildDoubleAisleGothicArcadeAndVaults() {
    const glassList = [
      this.textures.glassAmber,
      this.textures.glassRose,
      this.textures.glassRoyal,
      this.textures.glassMarian,
      this.textures.glassEmerald
    ];
    const stationTexLoader = new THREE.TextureLoader();

    // 1. Outer Basilica Side Walls at x = ±13.6m (split around Transept opening z ∈ [-6.8, +1.4])
    for (const side of [-1, 1]) {
      const wallX = side * 13.6;

      // Nave outer wall (z = +1.4 to +32.8, length 31.4m)
      const naveWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 14.4, 31.4), this.mats.wallRich);
      naveWall.position.set(wallX, 7.2, 17.1);
      naveWall.receiveShadow = true;
      this.root.add(naveWall);

      // Choir/Sanctuary outer wall (z = -15.5 to -6.8, length 8.7m)
      const choirWall = new THREE.Mesh(new THREE.BoxGeometry(0.55, 14.4, 8.7), this.mats.wallRich);
      choirWall.position.set(wallX, 7.2, -11.15);
      this.root.add(choirWall);

      // Engaged outer wall pilasters, exterior buttresses, 7 Stained-Glass Lancet Windows & 7 Stations of the Cross per side!
      const bayZ = [3.6, 7.8, 12.0, 16.2, 20.4, 24.6, 28.8];
      bayZ.forEach((bz, idx) => {
        // Interior engaged pilaster between bays
        const pilZ = bz - 2.1;
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 14.0, 0.55), this.mats.stoneWarm);
        pil.position.set(wallX - side * 0.32, 7.0, pilZ);
        this.root.add(pil);

        // Exterior stepped stone Gothic Buttress + Pinnacle (visible from outside courtyard & park)
        const extButtress = new THREE.Mesh(new THREE.BoxGeometry(0.85, 14.6, 0.72), this.mats.stoneLight);
        extButtress.position.set(wallX + side * 0.52, 7.3, pilZ);
        this.root.add(extButtress);

        const extButtressCap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.85, 4), this.mats.gold);
        extButtressCap.rotation.y = Math.PI / 4;
        extButtressCap.position.set(wallX + side * 0.52, 15.5, pilZ);
        this.root.add(extButtressCap);

        // Tall Glowing Lancet Stained-Glass Window (Interior + Exterior faces)
        const tex = glassList[(idx + (side === 1 ? 2 : 0)) % glassList.length];
        this.buildStainedLancetWindow(
          wallX - side * 0.28,
          7.6,
          bz,
          side === -1 ? Math.PI / 2 : -Math.PI / 2,
          1.72,
          5.2,
          tex
        );
        this.buildStainedLancetWindow(
          wallX + side * 0.28,
          7.6,
          bz,
          side === -1 ? -Math.PI / 2 : Math.PI / 2,
          1.72,
          5.2,
          tex
        );

        // Framed Station of the Cross Painting (14 Chặng Đàng Thánh Giá) below window
        // Left aisle (side = -1, front to back): Chặng I -> VII
        // Right aisle (side = +1, back to front): Chặng VIII -> XIV
        const stationNum = side === -1 ? (idx + 1) : (8 + (6 - idx));
        const stationCode = String(stationNum).padStart(2, '0');
        const stTex = stationTexLoader.load(`/img/stations/station_${stationCode}.jpg?v=20261103stations`);
        stTex.colorSpace = THREE.SRGBColorSpace;
        stTex.anisotropy = 4;

        const stArtMat = new THREE.MeshStandardMaterial({
          map: stTex,
          roughness: 0.36,
          metalness: 0.06,
          emissive: 0xfff3dc,
          emissiveMap: stTex,
          emissiveIntensity: 0.38
        });

        const stGroup = new THREE.Group();
        stGroup.position.set(wallX - side * 0.30, 2.82, bz);
        stGroup.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

        const stFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.80, 0.10), this.mats.gold);
        stGroup.add(stFrame);
        const stPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.68, 0.12), this.mats.darkWalnut);
        stGroup.add(stPanel);

        // Top golden Latin cross finial crowning the frame
        const stCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.11), this.mats.brightGold);
        stCrossV.position.y = 1.04;
        stGroup.add(stCrossV);
        const stCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.06, 0.11), this.mats.brightGold);
        stCrossH.position.y = 1.09;
        stGroup.add(stCrossH);

        // Station of the Cross artwork canvas facing the aisle
        const stCanvas = new THREE.Mesh(new THREE.PlaneGeometry(1.20, 1.60), stArtMat);
        stCanvas.position.set(0, 0, 0.068);
        stGroup.add(stCanvas);

        this.batchStaticGroup(stGroup);
      });

      // Exterior Horizontal Stone Cornice & Pitched Slate Side-Aisle Roof (y = 14.3..16.2m)
      const extEaveCornice = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 31.8), this.mats.stoneLight);
      extEaveCornice.position.set(wallX + side * 0.36, 14.42, 17.1);
      this.root.add(extEaveCornice);

      const sideRoofSlope = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.22, 31.8), this.mats.roofSlate);
      sideRoofSlope.position.set(side * 10.45, 15.25, 17.1);
      sideRoofSlope.rotation.z = -side * 0.24;
      this.root.add(sideRoofSlope);

      // Side Aisle Flat-Vaulted Ceiling over outer aisles (|x| = 7.05..13.6, y = 14.25m, z = +1.3..+32.9)
      const sideCeiling = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 31.8), this.mats.vaultCream);
      sideCeiling.position.set(side * 10.35, 14.25, 17.1);
      this.root.add(sideCeiling);

      // Sanctuary / Choir Side-Aisle Ceiling & Roof (|x| = 7.05..13.6, z = -15.7..-6.7)
      const choirSideCeiling = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.35, 9.2), this.mats.vaultCream);
      choirSideCeiling.position.set(side * 10.35, 14.25, -11.2);
      this.root.add(choirSideCeiling);

      const choirSideRoof = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.22, 9.2), this.mats.roofSlate);
      choirSideRoof.position.set(side * 10.45, 15.25, -11.2);
      choirSideRoof.rotation.z = -side * 0.24;
      this.root.add(choirSideRoof);

      // Sanctuary Side-Aisle Rear End Wall at z = -15.5 (sealing |x| = 6.9..13.8, y = 0..15.8m so no sky leaks behind the side aisles!)
      const choirEndWall = new THREE.Mesh(new THREE.BoxGeometry(7.0, 15.8, 0.58), this.mats.wallRich);
      choirEndWall.position.set(side * 10.35, 7.9, -15.5);
      this.root.add(choirEndWall);

      this.buildStainedLancetWindow(
        side * 10.35,
        7.8,
        -15.18,
        0,
        1.55,
        5.0,
        side === -1 ? this.textures.glassMarian : this.textures.glassAmber
      );

      // Golden transverse ribs across Side Aisle ceiling
      for (const rz of [-15.3, -11.4, -6.9, 1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9, 32.7]) {
        const sRib = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 0.24), this.mats.gold);
        sRib.position.set(side * 10.35, 14.08, rz);
        this.root.add(sRib);
      }
    }

    // 2. Main Nave & Sanctuary Gothic Arcade Pillars (x = ±7.05m), Upper Triforium, Clerestory & 19.9m Ribbed Vault
    const navePillarZ = [1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9, 32.8];
    const buildArcadeBay = (px, side, z1, z2, cTex) => {
      const midZ = (z1 + z2) * 0.5;
      const span = Math.abs(z2 - z1) + 0.08;

      // Arcade arch spandrel beam at y = 10.2m
      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.90, span), this.mats.stoneWarm);
      archBeam.position.set(px, 10.2, midZ);
      this.root.add(archBeam);

      // Pointed arch diagonal moldings beneath beam
      for (const dir of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, span * 0.52), this.mats.gold);
        leg.position.set(px, 9.35, midZ + dir * span * 0.22);
        leg.rotation.x = dir * 0.44;
        this.root.add(leg);
      }

      // Solid Triforium Backing Wall behind balustrade (y = 10.6..12.5m) so no sky is ever visible through the gallery!
      const triforiumWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.0, span), this.mats.wallRich);
      triforiumWall.position.set(px + side * 0.12, 11.5, midZ);
      this.root.add(triforiumWall);

      // Triforium Gallery Balustrade (y = 10.8..12.2m)
      const triforiumTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, span), this.mats.gold);
      triforiumTop.position.set(px, 12.25, midZ);
      this.root.add(triforiumTop);

      const balCount = Math.max(2, Math.round(span / 0.8));
      for (let k = 0; k < balCount; k++) {
        const bz = midZ + ((k / (balCount - 1)) - 0.5) * (span - 0.7);
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 8), this.mats.marbleCream);
        bal.position.set(px - side * 0.08, 11.45, bz);
        this.root.add(bal);
      }

      // Upper Clerestory Wall & High Stained-Glass Clerestory Window (y = 12.3..17.75m)
      const clerestoryWall = new THREE.Mesh(new THREE.BoxGeometry(0.54, 5.45, span), this.mats.wallRich);
      clerestoryWall.position.set(px, 15.02, midZ);
      this.root.add(clerestoryWall);

      if (span >= 2.8) {
        this.buildStainedLancetWindow(
          px - side * 0.29,
          14.8,
          midZ,
          side === -1 ? Math.PI / 2 : -Math.PI / 2,
          1.45,
          2.95,
          cTex
        );
      }
    };

    for (const side of [-1, 1]) {
      const px = side * 7.05;
      navePillarZ.forEach((pz, idx) => {
        if (idx < navePillarZ.length - 1) {
          const isCrossingPier = idx === 0;
          this.buildClusteredGothicPillar(px, pz, 17.6, isCrossingPier ? 0.56 : 0.43);
          const cTex = glassList[(idx + 1) % glassList.length];
          buildArcadeBay(px, side, pz, navePillarZ[idx + 1], cTex);
        }
      });

      // Sanctuary Arcade Pillars & Full Enclosed Arcade/Triforium/Clerestory Bays (z = -15.5 .. -6.9)
      this.buildClusteredGothicPillar(px, -6.9, 17.6, 0.58);
      this.buildClusteredGothicPillar(px, -11.4, 17.6, 0.46);
      this.buildClusteredGothicPillar(px, -15.4, 17.6, 0.46);
      buildArcadeBay(px, side, -11.4, -6.9, this.textures.glassAmber);
      buildArcadeBay(px, side, -15.5, -11.4, this.textures.glassRoyal);
    }

    // 3. Soaring Pointed Gothic Ribbed Vault Ceiling over Main Nave (z = +1.45 to +33.0, apex y = 19.9m)
    //    Using solid 3D BoxGeometry slabs with rotation.z = -side * pitchAngle so outer edges sit flush on y=17.6m clerestory walls and meet at y=19.9m apex!
    const naveLen = 31.6;
    const naveMidZ = 17.2;
    const slopeWidth = 7.65;
    const pitchAngle = 0.31; // rises from y=17.6 at x=±7.05 to y=19.9 at x=0

    for (const side of [-1, 1]) {
      const vaultSlope = new THREE.Mesh(
        new THREE.BoxGeometry(slopeWidth, 0.28, naveLen),
        this.mats.vaultAzure
      );
      vaultSlope.position.set(side * 3.52, 18.75, naveMidZ);
      vaultSlope.rotation.z = -side * pitchAngle;
      this.root.add(vaultSlope);

      // Exterior Pitched Slate Main Roof above Nave Vault
      const extMainRoof = new THREE.Mesh(
        new THREE.BoxGeometry(slopeWidth + 0.5, 0.24, naveLen + 0.4),
        this.mats.roofSlate
      );
      extMainRoof.position.set(side * 3.60, 19.05, naveMidZ);
      extMainRoof.rotation.z = -side * pitchAngle;
      this.root.add(extMainRoof);
    }

    // Golden Central Ridge Rib along entire Nave apex (y = 19.88m)
    const ridgeRib = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, naveLen), this.mats.gold);
    ridgeRib.position.set(0, 19.86, naveMidZ);
    this.root.add(ridgeRib);

    // Pointed Transverse & Diagonal Vault Ribs + Gilded Keystone Bosses per Nave bay
    navePillarZ.forEach((pz, idx) => {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.30, 0.28), this.mats.gold);
        rib.position.set(side * 3.52, 18.72, pz);
        rib.rotation.z = -side * pitchAngle;
        this.root.add(rib);
      }
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), this.mats.brightGold);
      boss.position.set(0, 19.82, pz);
      this.root.add(boss);

      if (idx < navePillarZ.length - 1) {
        const midZ = (pz + navePillarZ[idx + 1]) * 0.5;
        const centerBoss = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), this.mats.brightGold);
        centerBoss.position.set(0, 19.84, midZ);
        this.root.add(centerBoss);
      }
    });

    // Sanctuary Vault Ceiling (z = -15.6 to -6.8, cleanly meeting the Crossing at z = -6.8 and Apse at z = -15.6)
    const sanctVaultLen = 8.9;
    const sanctVaultMidZ = -11.25;
    for (const side of [-1, 1]) {
      const sVault = new THREE.Mesh(
        new THREE.BoxGeometry(slopeWidth, 0.28, sanctVaultLen),
        this.mats.vaultAzure
      );
      sVault.position.set(side * 3.52, 18.75, sanctVaultMidZ);
      sVault.rotation.z = -side * pitchAngle;
      this.root.add(sVault);

      const extSanctRoof = new THREE.Mesh(
        new THREE.BoxGeometry(slopeWidth + 0.5, 0.24, sanctVaultLen + 0.4),
        this.mats.roofSlate
      );
      extSanctRoof.position.set(side * 3.60, 19.05, sanctVaultMidZ);
      extSanctRoof.rotation.z = -side * pitchAngle;
      this.root.add(extSanctRoof);
    }
    const sRidge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, sanctVaultLen), this.mats.gold);
    sRidge.position.set(0, 19.86, sanctVaultMidZ);
    this.root.add(sRidge);

    for (const sz of [-6.9, -11.4, -15.5]) {
      for (const side of [-1, 1]) {
        const sRib = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.30, 0.28), this.mats.gold);
        sRib.position.set(side * 3.52, 18.72, sz);
        sRib.rotation.z = -side * pitchAngle;
        this.root.add(sRib);
      }
    }
  }

  // ==========================================================================
  // 4. 26.8m OCTAGONAL CROSSING DOME & GRAND TRANSEPT CHAPELS (ĐỨC MẸ & THÁNH GIUSE)
  // ==========================================================================
  buildCrossingDomeAndTranseptChapels() {
    const domeZ = -2.7;
    const drumRadius = 4.05;

    // 1. Solid Crossing Pendentive Roof Deck & Gable Tympanum Walls at y = 17.5..20.0m
    //    Seals the 4 rectangular corners of the Crossing (x ∈ [-7.4, +7.4], z ∈ [-7.1, +1.7]) around the circular drum!
    const pendentiveRing = new THREE.Mesh(
      new THREE.RingGeometry(drumRadius - 0.12, 9.2, 32),
      this.mats.vaultAzure
    );
    pendentiveRing.rotation.x = Math.PI / 2;
    pendentiveRing.position.set(0, 17.55, domeZ);
    this.root.add(pendentiveRing);

    // Exterior flat roof deck over the Crossing square (hidden from inside by pendentiveRing, seals exterior)
    for (const side of [-1, 1]) {
      const crossingSideDeck = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.32, 9.0),
        this.mats.roofSlate
      );
      crossingSideDeck.position.set(side * 5.9, 17.65, domeZ);
      this.root.add(crossingSideDeck);
    }

    // Crossing North & South Gable Arch Walls at z = +1.45 and z = -6.85 (sealing the triangular vault profile y = 17.5..19.95m)
    for (const gz of [1.45, -6.85]) {
      for (const side of [-1, 1]) {
        const gableSlopeBeam = new THREE.Mesh(
          new THREE.BoxGeometry(7.65, 1.45, 0.42),
          this.mats.stoneWarm
        );
        gableSlopeBeam.position.set(side * 3.52, 18.25, gz);
        gableSlopeBeam.rotation.z = -side * 0.31;
        this.root.add(gableSlopeBeam);
      }
      const gableApexFill = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 1.9, 0.44),
        this.mats.stoneWarm
      );
      gableApexFill.position.set(0, 18.65, gz);
      this.root.add(gableApexFill);
    }

    // Soaring 26.8m Octagonal Crossing Dome overhead at (0, 17.5, domeZ)
    const domeGroup = new THREE.Group();
    domeGroup.position.set(0, 17.5, domeZ);

    // Lower golden pendentive cornice ring
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(drumRadius + 0.15, 0.34, 12, 28), this.mats.gold);
    baseRing.rotation.x = Math.PI / 2;
    domeGroup.add(baseRing);

    // Octagonal Clerestory Drum (y = 0..3.8 -> world y = 17.5..21.3, DoubleSide so enclosed from both inside & outside!)
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(drumRadius, drumRadius + 0.2, 3.9, 8, 1, true),
      new THREE.MeshStandardMaterial({
        map: this.textures.brickWall,
        color: 0xd9b38c,
        emissive: 0x2e1808,
        emissiveIntensity: 0.36,
        roughness: 0.58,
        side: THREE.DoubleSide
      })
    );
    drum.position.y = 1.92;
    domeGroup.add(drum);

    // 8 Glowing Stained-Glass Drum Windows + Golden Corner Ribs around the Octagon
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const wx = Math.sin(ang) * (drumRadius - 0.22);
      const wz = Math.cos(ang) * (drumRadius - 0.22);

      const wTex = i % 2 === 0 ? this.textures.glassRoyal : this.textures.glassAmber;
      const wMat = new THREE.MeshStandardMaterial({
        map: wTex,
        emissiveMap: wTex,
        emissive: 0xffe09c,
        emissiveIntensity: 1.35,
        roughness: 0.2
      });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.45), wMat);
      win.position.set(wx, 1.95, wz);
      win.rotation.y = ang + Math.PI;
      domeGroup.add(win);

      // Golden vertical rib rising up the drum into the cupola
      const ribAng = ang + Math.PI / 8;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.95, 8), this.mats.gold);
      rib.position.set(
        Math.sin(ribAng) * (drumRadius - 0.05),
        1.95,
        Math.cos(ribAng) * (drumRadius - 0.05)
      );
      domeGroup.add(rib);
    }

    // Upper drum golden gallery ring
    const upperRing = new THREE.Mesh(new THREE.TorusGeometry(drumRadius, 0.28, 10, 28), this.mats.brightGold);
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = 3.8;
    domeGroup.add(upperRing);

    // Hemispherical Starry Azure & Gold Cupola Vault (full 0..PI/2 hemisphere sitting flush on y = 3.72 so ZERO gap above drum!)
    const cupola = new THREE.Mesh(
      new THREE.SphereGeometry(drumRadius + 0.08, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      this.mats.vaultAzure
    );
    cupola.position.y = 3.72;
    domeGroup.add(cupola);

    // 8 Curved Golden Dome Meridians
    for (let i = 0; i < 4; i++) {
      const archRib = new THREE.Mesh(
        new THREE.TorusGeometry(drumRadius - 0.04, 0.12, 8, 24, Math.PI),
        this.mats.brightGold
      );
      archRib.position.y = 3.72;
      archRib.rotation.y = (i * Math.PI) / 4;
      domeGroup.add(archRib);
    }

    // Zenith Golden Oculus Ring & Radiant Lantern Cross (world y = 26.5m)
    const oculusRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.22, 10, 20), this.mats.brightGold);
    oculusRing.rotation.x = Math.PI / 2;
    oculusRing.position.y = 3.72 + drumRadius * 0.96;
    domeGroup.add(oculusRing);

    const oculusGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.32, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
    );
    oculusGlow.rotation.x = Math.PI / 2;
    oculusGlow.position.y = 3.78 + drumRadius * 0.96;
    domeGroup.add(oculusGlow);

    this.root.add(domeGroup);

    // 2. Left & Right Transept Arms (x = ±7.05 to ±18.6, z ∈ [-6.9, +1.5])
    for (const side of [-1, 1]) {
      const endX = side * 18.6;

      // Transept end gable wall (full height up to y = 17.8m)
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 17.8, 8.8), this.mats.wallRich);
      endWall.position.set(endX, 8.9, domeZ);
      this.root.add(endWall);

      // Transept north & south outer walls (x = ±13.5..±18.7 at z = -6.85 and z = +1.45, full height 17.6m)
      // PLUS upper spandrel wall across x = ±7.05..±13.6 (y = 14.1..17.6m above the side-aisle arches!)
      for (const wz of [-6.85, 1.45]) {
        const wingWall = new THREE.Mesh(new THREE.BoxGeometry(5.4, 17.6, 0.58), this.mats.wallRich);
        wingWall.position.set(side * 16.1, 8.8, wz);
        this.root.add(wingWall);

        const aisleArchSpandrel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.6, 0.58), this.mats.wallRich);
        aisleArchSpandrel.position.set(side * 10.35, 15.85, wz);
        this.root.add(aisleArchSpandrel);

        const aisleArchBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.66), this.mats.gold);
        aisleArchBeam.position.set(side * 10.35, 14.12, wz);
        this.root.add(aisleArchBeam);
      }

      // Crossing-to-Transept Arch Spandrel Beam along x = ±7.05 (y = 16.2..17.8m, z = -6.9..+1.5)
      const crossingSideSpandrel = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 1.65, 8.6),
        this.mats.stoneWarm
      );
      crossingSideSpandrel.position.set(side * 7.05, 16.95, domeZ);
      this.root.add(crossingSideSpandrel);

      const crossingSideGold = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.24, 8.6),
        this.mats.gold
      );
      crossingSideGold.position.set(side * 7.05, 16.18, domeZ);
      this.root.add(crossingSideGold);

      // Transept barrel ceiling at y = 16.8m (spanning x = ±6.9..±18.7, z = -7.0..+1.6)
      const wingCeil = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.45, 8.8), this.mats.vaultAzure);
      wingCeil.position.set(side * 12.8, 16.8, domeZ);
      this.root.add(wingCeil);

      const wingExtRoof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 9.0), this.mats.roofSlate);
      wingExtRoof.position.set(side * 12.85, 17.55, domeZ);
      this.root.add(wingExtRoof);

      // Grand 4.4m Transept Rose Window high on the gable wall (y = 11.4m)
      const roseTex = side === -1 ? this.textures.roseMarian : this.textures.roseJoseph;
      this.buildRoseWindow(
        endX - side * 0.34,
        11.4,
        domeZ,
        side === -1 ? Math.PI / 2 : -Math.PI / 2,
        2.25,
        roseTex
      );

      // Side Chapel Marble Altar, Baldachin Niche & Sacred Statue
      this.buildTranseptShrine(side, domeZ);
    }
  }

  buildRoseWindow(x, y, z, rotY, radius, roseTexture) {
    const rg = new THREE.Group();
    rg.position.set(x, y, z);
    rg.rotation.y = rotY;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.14, 0.18, 12, 32), this.mats.gold);
    rg.add(rim);

    const glassMat = new THREE.MeshStandardMaterial({
      map: roseTexture,
      emissiveMap: roseTexture,
      emissive: 0xffe4a3,
      emissiveIntensity: 1.35,
      transparent: true,
      roughness: 0.18
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), glassMat);
    disc.position.z = 0.05;
    rg.add(disc);

    const aura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe6a6,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );
    aura.scale.set(radius * 2.9, radius * 2.9, 1);
    aura.position.z = 0.2;
    rg.add(aura);

    this.root.add(rg);
  }

  buildTranseptShrine(side, centerZ) {
    // side === -1: Đền Đức Mẹ Maria | side === +1: Đền Thánh Giuse
    const sg = new THREE.Group();
    sg.position.set(side * 17.35, 0, centerZ);
    sg.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

    // Marble dais platform
    const dais = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 1.8), this.mats.marbleCream);
    dais.position.set(0, 0.12, 0.2);
    dais.receiveShadow = true;
    sg.add(dais);

    // Marble side altar table with gold cross medallion
    const altarBox = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.02, 0.92), this.mats.marbleCream);
    altarBox.position.set(0, 0.75, 0.28);
    altarBox.castShadow = true;
    sg.add(altarBox);

    const mensa = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.11, 1.08), this.mats.gold);
    mensa.position.set(0, 1.30, 0.28);
    sg.add(mensa);

    const frontal = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.72, 0.05),
      side === -1 ? this.mats.marianBlue : this.mats.crimsonVelvet
    );
    frontal.position.set(0, 0.75, 0.75);
    sg.add(frontal);

    // Gilded Gothic Shrine Canopy Columns & Arch behind statue
    for (const cx of [-1.25, 1.25]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.25, 12), this.mats.gold);
      col.position.set(cx, 2.36, -0.25);
      sg.add(col);
    }
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 0.75), this.mats.gold);
    archTop.position.set(0, 4.56, -0.2);
    sg.add(archTop);

    // Statue Pedestal (top at y = 1.92)
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.54, 0.56, 12), this.mats.marbleRose);
    ped.position.set(0, 1.64, -0.18);
    sg.add(ped);

    // High-Res 3D-Rendered Catholic Statue Cutout (Đức Mẹ Ban Ơn / Thánh Cả Giuse)
    const statue = new THREE.Group();
    statue.position.set(0, 1.88, -0.16);

    const texLoader = new THREE.TextureLoader();
    const statueUrl =
      side === -1
        ? '/img/statues/virgin_mary.png?v=20261103statues'
        : '/img/statues/st_joseph.png?v=20261103statues';
    const statueTex = texLoader.load(statueUrl);
    statueTex.colorSpace = THREE.SRGBColorSpace;
    statueTex.anisotropy = 4;

    const statueMat = new THREE.MeshStandardMaterial({
      map: statueTex,
      emissive: 0xfff5e4,
      emissiveMap: statueTex,
      emissiveIntensity: 0.44,
      transparent: true,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.42,
      metalness: 0.05
    });

    const statueH = 2.52;
    const statueW = side === -1 ? statueH * 0.342 : statueH * 0.368;
    for (const dz of [0, -0.024]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(statueW, statueH), statueMat);
      plane.position.set(0, statueH / 2, dz);
      statue.add(plane);
    }

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: side === -1 ? 0xaad6ff : 0xffe194,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    glow.scale.set(2.35, 2.35, 1);
    glow.position.set(0, 2.05, -0.10);
    statue.add(glow);

    sg.add(statue);

    // Clickable hitbox for Shrine veneration (Lạy Đức Mẹ / Lạy Ông Giuse)
    const shrineHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 4.2, 1.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    shrineHitBox.position.set(0, 2.2, 0.1);
    shrineHitBox.userData.shrineType = side === -1 ? 'mary' : 'joseph';
    sg.add(shrineHitBox);
    this.shrineHitMeshes.push(shrineHitBox);

    this.root.add(sg);

    // 2 Plush Velvet Kneeling Cushions & Soft Floor Halos in front of each Transept Shrine
    const kneelWX = side * 15.35;
    for (const dz of [-0.58, 0.58]) {
      const kz = centerZ + dz;
      const kFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.72), this.mats.gold);
      kFrame.position.set(kneelWX, 0.035, kz);
      this.root.add(kFrame);

      const kPad = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.09, 0.64),
        side === -1 ? this.mats.marianBlue : this.mats.crimsonVelvet
      );
      kPad.position.set(kneelWX, 0.09, kz);
      this.root.add(kPad);

      const kHalo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.15),
        new THREE.MeshBasicMaterial({
          map: this.textures.softGlow,
          color: side === -1 ? 0x8ecaff : 0xffd27a,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      kHalo.rotation.x = -Math.PI / 2;
      kHalo.position.set(kneelWX, 0.018, kz);
      this.root.add(kHalo);

      const spot = {
        x: kneelWX,
        y: 0,
        z: kz,
        rotY: side === -1 ? -Math.PI / 2 : Math.PI / 2
      };
      if (side === -1) {
        this.marianKneelPositions.push(spot);
      } else {
        this.josephKneelPositions.push(spot);
      }
    }

    // Floral bouquets flanking each Transept Shrine
    this.buildFlowerBouquet(side * 16.9, 0.24, centerZ - 1.35, 0.92);
    this.buildFlowerBouquet(side * 16.9, 0.24, centerZ + 1.35, 0.92);
  }

  // ==========================================================================
  // 5. REAR NARTHEX, CHOIR LOFT BALCONY, GIANT PIPE ORGAN & OPEN TRIPLE DOORS
  // ==========================================================================
  buildRearNarthexChoirLoftAndOrgan() {
    const rearZ = 32.8;

    // Split Rear Basilica Facade Wall into upper wall + 4 vertical piers so the 3 Portals are wide open to the Courtyard & Hang Đá Bêlem!
    // (Inset brick edges by 6cm inside the solid gold portal casings so brick & gold faces are never coplanar / never Z-fight)
    const upperWall = new THREE.Mesh(new THREE.BoxGeometry(27.8, 14.9, 0.64), this.mats.wallRich);
    upperWall.position.set(0, 12.95, rearZ);
    this.root.add(upperWall);

    // Side door lintel bands (y = 4.40..5.50 above side portals x = ±5.8)
    for (const sx of [-5.8, 5.8]) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.10, 0.64), this.mats.wallRich);
      lintel.position.set(sx, 4.95, rearZ);
      this.root.add(lintel);
    }

    // 4 Vertical Wall Piers (y = 0..5.50): inset 6cm from doorway openings so golden jambs wrap cleanly without Z-fighting
    const pierConfigs = [
      { x: -10.43, w: 6.94 },
      { x: -3.20, w: 2.88 },
      { x: 3.20, w: 2.88 },
      { x: 10.43, w: 6.94 }
    ];
    for (const pc of pierConfigs) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pc.w, 5.50, 0.64), this.mats.wallRich);
      pier.position.set(pc.x, 2.75, rearZ);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.root.add(pier);
    }

    // Exterior Royal Rose Window facing the Courtyard & Hang Đá (+z)
    this.buildRoseWindow(0, 14.5, rearZ + 0.42, 0, 2.8, this.textures.roseRoyal);

    // Monumental Twin Gothic Bell Towers, Pitched Slate Roof, Central Gable & Sculpted Portals
    this.buildTwinGothicBellTowersAndExteriorFacade(rearZ);

    // Grand Central Cathedral Portal + Twin Side Doors (Swung Open Double Walnut & Gold Doors!)
    const doorConfigs = [
      { x: 0, w: 3.4, h: 5.4, isCentral: true },
      { x: -5.8, w: 2.2, h: 4.3, isCentral: false },
      { x: 5.8, w: 2.2, h: 4.3, isCentral: false }
    ];
    for (const dc of doorConfigs) {
      // Single Full-Depth Solid Golden Portal Casing (wraps the 0.64m brick wall cleanly with zero Z-fighting!)
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(dc.w + 0.64, 0.30, 0.78),
        this.mats.gold
      );
      topBar.position.set(dc.x, dc.h + 0.15, rearZ + 0.01);
      this.root.add(topBar);

      for (const s of [-1, 1]) {
        const jamb = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, dc.h + 0.02, 0.74),
          this.mats.gold
        );
        jamb.position.set(dc.x + s * (dc.w / 2 + 0.14), (dc.h + 0.02) / 2, rearZ + 0.01);
        this.root.add(jamb);
      }

      // Exterior Sculpted Gothic Tympanum Arch & Pointed Gable (Wimperg / Vòm Cửa Tam Quan)
      const archR = dc.w * 0.52;
      const archY = dc.h + 0.28;
      const tympanumMat = new THREE.MeshStandardMaterial({
        map: dc.isCentral ? this.textures.glassRoyal : this.textures.glassAmber,
        emissiveMap: dc.isCentral ? this.textures.glassRoyal : this.textures.glassAmber,
        emissive: 0xffd584,
        emissiveIntensity: 1.15,
        roughness: 0.22
      });
      const tympanum = new THREE.Mesh(
        new THREE.CircleGeometry(archR, 20, 0, Math.PI),
        tympanumMat
      );
      tympanum.position.set(dc.x, archY, rearZ + 0.38);
      this.root.add(tympanum);

      // Nested Golden & Stone Archivolt Rings over the Portal Tympanum
      const innerArchivolt = new THREE.Mesh(
        new THREE.TorusGeometry(archR + 0.06, 0.11, 10, 22, Math.PI),
        this.mats.gold
      );
      innerArchivolt.position.set(dc.x, archY, rearZ + 0.42);
      this.root.add(innerArchivolt);

      const outerArchivolt = new THREE.Mesh(
        new THREE.TorusGeometry(archR + 0.24, 0.14, 10, 24, Math.PI),
        this.mats.stoneLight
      );
      outerArchivolt.position.set(dc.x, archY, rearZ + 0.48);
      this.root.add(outerArchivolt);

      // Stepped Stone & Gold Engaged Colonnettes framing the exterior portal
      for (const s of [-1, 1]) {
        const extCol1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, dc.h + 0.22, 10),
          this.mats.stoneLight
        );
        extCol1.position.set(dc.x + s * (dc.w / 2 + 0.32), (dc.h + 0.11) / 2, rearZ + 0.44);
        this.root.add(extCol1);

        const extCol2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.11, dc.h + 0.18, 10),
          this.mats.gold
        );
        extCol2.position.set(dc.x + s * (dc.w / 2 + 0.52), (dc.h + 0.09) / 2, rearZ + 0.52);
        this.root.add(extCol2);
      }

      // Steep Gothic Gable Molding (Wimperg) rising above the portal arch + Golden Cross Finial
      const gableSpan = archR + 0.62;
      const gableApexY = archY + archR + (dc.isCentral ? 1.35 : 0.95);
      for (const s of [-1, 1]) {
        const dx = gableSpan;
        const dy = gableApexY - (archY + 0.15);
        const slopeLen = Math.hypot(dx, dy);
        const slopeBeam = new THREE.Mesh(
          new THREE.BoxGeometry(slopeLen, 0.20, 0.34),
          this.mats.gold
        );
        slopeBeam.position.set(
          dc.x + s * (dx * 0.5),
          archY + 0.15 + dy * 0.5,
          rearZ + 0.52
        );
        slopeBeam.rotation.z = -s * Math.atan2(dy, dx);
        this.root.add(slopeBeam);
      }
      const pFinialV = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.65, 0.11), this.mats.brightGold);
      pFinialV.position.set(dc.x, gableApexY + 0.28, rearZ + 0.54);
      this.root.add(pFinialV);
      const pFinialH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.11), this.mats.brightGold);
      pFinialH.position.set(dc.x, gableApexY + 0.38, rearZ + 0.54);
      this.root.add(pFinialH);

      // Swung-open Double Walnut Door Leaves (pivoted outward into courtyard so entrance is wide open)
      const leafW = dc.w * 0.48;
      for (const s of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(dc.x + s * (dc.w / 2 - 0.04), 0, rearZ + 0.28);
        pivot.rotation.y = s * 1.24; // Swung open ~71 degrees outward

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, dc.h, 0.16), this.mats.darkWalnut);
        leaf.position.set(-s * (leafW / 2), dc.h / 2, 0);
        pivot.add(leaf);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.05, dc.h, 0.20), this.mats.gold);
        trim.position.set(-s * (leafW - 0.03), dc.h / 2, 0);
        pivot.add(trim);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 14), this.mats.brightGold);
        ring.position.set(-s * (leafW * 0.76), 1.42, -0.11);
        pivot.add(ring);

        const ringExt = ring.clone();
        ringExt.position.z = 0.11;
        pivot.add(ringExt);

        this.root.add(pivot);
      }
    }

    // Twin Ornate Marble & Gold Holy Water Fonts (Bình Nước Thánh) flanking Central Portal
    for (const side of [-1, 1]) {
      const fontGroup = new THREE.Group();
      fontGroup.position.set(side * 3.45, 0, 31.2);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 12), this.mats.marbleCream);
      base.position.y = 0.11;
      fontGroup.add(base);

      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.82, 12), this.mats.gold);
      ped.position.y = 0.62;
      fontGroup.add(ped);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.20, 0.24, 16), this.mats.marbleCream);
      bowl.position.y = 1.12;
      fontGroup.add(bowl);

      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.40, 16),
        new THREE.MeshStandardMaterial({
          color: 0x72c8ff,
          emissive: 0x2068a8,
          emissiveIntensity: 0.55,
          roughness: 0.12,
          metalness: 0.2
        })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 1.245;
      fontGroup.add(water);

      this.root.add(fontGroup);
    }

    // Elevated Choir Loft Balcony (Gác Đàn Ca Đoàn) at y = 7.2m, z = 28.8..32.6
    const loftSlab = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.46, 4.0), this.mats.stoneWarm);
    loftSlab.position.set(0, 7.1, 30.65);
    this.root.add(loftSlab);

    const loftFrontTrim = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 0.24), this.mats.gold);
    loftFrontTrim.position.set(0, 7.36, 28.62);
    this.root.add(loftFrontTrim);

    // 4 Marble Support Columns beneath Choir Loft (placed outside central red carpet!)
    for (const cx of [-6.2, -2.55, 2.55, 6.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 6.9, 12), this.mats.marbleCream);
      col.position.set(cx, 3.45, 28.95);
      this.root.add(col);
    }

    // Golden Gothic Choir Loft Balustrade
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.14, 0.18), this.mats.gold);
    railTop.position.set(0, 8.35, 28.72);
    this.root.add(railTop);
    for (let bx = -6.8; bx <= 6.8; bx += 0.68) {
      const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.0, 8), this.mats.marbleCream);
      bal.position.set(bx, 7.82, 28.72);
      this.root.add(bal);
    }

    // Grand 5.6m Glowing Royal Rose Window high on Rear Facade (y = 14.5m)
    this.buildRoseWindow(0, 14.5, rearZ - 0.36, Math.PI, 2.8, this.textures.roseRoyal);

    // Monumental Split-Tower Golden Pipe Organ (Đại Phong Cầm) framing the Rose Window!
    for (const side of [-1, 1]) {
      const organTower = new THREE.Group();
      organTower.position.set(side * 4.75, 7.35, 31.55);

      const caseBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 1.4), this.mats.darkWalnut);
      caseBox.position.y = 1.6;
      organTower.add(caseBox);

      const crown = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.32, 1.55), this.mats.gold);
      crown.position.y = 8.95;
      organTower.add(crown);

      // 11 gleaming golden organ pipes per side tower (22 tall pipes + 12 inner choir pipes = 34 pipes)
      for (let p = 0; p < 11; p++) {
        const norm = 1 - Math.abs(p - 5) / 6;
        const pipeH = 3.8 + norm * 2.6;
        const pipeR = 0.075 + norm * 0.045;
        const pipe = new THREE.Mesh(
          new THREE.CylinderGeometry(pipeR, pipeR, pipeH, 10),
          this.mats.brightGold
        );
        pipe.position.set(-1.35 + p * 0.27, 2.8 + pipeH / 2, 0.65);
        organTower.add(pipe);
      }

      this.root.add(organTower);
    }

    // Central Positiv Organ Console & Low Pipes beneath the Rose Window
    const positivCase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 1.1), this.mats.darkWalnut);
    positivCase.position.set(0, 8.25, 31.65);
    this.root.add(positivCase);

    for (let p = 0; p < 13; p++) {
      const norm = 1 - Math.abs(p - 6) / 7;
      const ph = 1.2 + norm * 1.15;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, ph, 8), this.mats.gold);
      pipe.position.set(-2.16 + p * 0.36, 9.15 + ph / 2, 31.08);
      this.root.add(pipe);
    }
  }

  // ==========================================================================
  // 5A. TWIN MONUMENTAL GOTHIC BELL TOWERS, CLOCK FACES, BELFRY BELLS & ROOF
  // ==========================================================================
  buildTwinGothicBellTowersAndExteriorFacade(rearZ = 32.8) {
    const extGroup = new THREE.Group();

    const clockMat = new THREE.MeshStandardMaterial({
      map: this.textures.bellClock,
      emissiveMap: this.textures.bellClock,
      emissive: 0xffe4a3,
      emissiveIntensity: 0.92,
      roughness: 0.24,
      metalness: 0.25
    });

    const belfryCoreMat = new THREE.MeshStandardMaterial({
      color: 0x150d08,
      emissive: 0x090503,
      emissiveIntensity: 0.2,
      roughness: 0.85
    });

    const bronzeBellMat = new THREE.MeshStandardMaterial({
      color: 0xf2c14e,
      emissive: 0x9e6310,
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.88
    });

    // 1. Pitched Exterior Slate Cathedral Roof over Main Nave (z = 1.4..32.65, y = 20.42..25.82m)
    const gableHalfW = 7.35;
    const gableBaseY = 20.42;
    const gableApexY = 25.82;
    const gableRise = gableApexY - gableBaseY; // 5.40m
    const gableSlopeLen = Math.hypot(gableHalfW, gableRise); // ~9.12m
    const gableSlopeAngle = Math.atan2(gableRise, gableHalfW); // ~0.6335 rad

    const roofLen = 31.25;
    const roofMidZ = 17.02;
    for (const side of [-1, 1]) {
      const roofSlope = new THREE.Mesh(
        new THREE.BoxGeometry(gableSlopeLen, 0.26, roofLen),
        this.mats.roofSlate
      );
      roofSlope.position.set(side * (gableHalfW * 0.5), gableBaseY + gableRise * 0.5 - 0.08, roofMidZ);
      roofSlope.rotation.z = -side * gableSlopeAngle;
      extGroup.add(roofSlope);
    }
    const roofRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, roofLen),
      this.mats.brightGold
    );
    roofRidge.position.set(0, gableApexY - 0.04, roofMidZ);
    extGroup.add(roofRidge);

    // 2. Central Facade Triangular Brick & Stone Gable Pediment (Exact 3D Triangular Prism at z = rearZ - 0.16..rearZ + 0.36)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-gableHalfW, gableBaseY);
    gableShape.lineTo(gableHalfW, gableBaseY);
    gableShape.lineTo(0, gableApexY);
    gableShape.closePath();

    const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 0.52,
      bevelEnabled: false
    });
    // Normalize UVs so brick texture maps cleanly in horizontal courses
    const gUv = gableGeo.attributes.uv;
    if (gUv) {
      for (let i = 0; i < gUv.count; i++) {
        gUv.setXY(i, gUv.getX(i) * 0.18, gUv.getY(i) * 0.22);
      }
      gUv.needsUpdate = true;
    }
    const extGable = new THREE.Mesh(gableGeo, this.mats.wallRich);
    extGable.position.set(0, 0, rearZ - 0.16);
    extGroup.add(extGable);

    // Sloped Limestone & Gold Raking Cornices framing the Central Gable cleanly
    for (const side of [-1, 1]) {
      const rakingStone = new THREE.Mesh(
        new THREE.BoxGeometry(gableSlopeLen + 0.35, 0.44, 0.68),
        this.mats.stoneLight
      );
      rakingStone.position.set(
        side * (gableHalfW * 0.5),
        gableBaseY + gableRise * 0.5,
        rearZ + 0.28
      );
      rakingStone.rotation.z = -side * gableSlopeAngle;
      extGroup.add(rakingStone);

      const rakingGold = new THREE.Mesh(
        new THREE.BoxGeometry(gableSlopeLen + 0.42, 0.16, 0.74),
        this.mats.gold
      );
      rakingGold.position.set(
        side * (gableHalfW * 0.5),
        gableBaseY + gableRise * 0.5 + 0.24,
        rearZ + 0.32
      );
      rakingGold.rotation.z = -side * gableSlopeAngle;
      extGroup.add(rakingGold);
    }

    // Golden Medallion Oculus on Central Gable + Rooftop Golden Cross & Halo
    const gableOculusRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.12, 10, 20),
      this.mats.gold
    );
    gableOculusRim.position.set(0, 22.45, rearZ + 0.42);
    extGroup.add(gableOculusRim);

    const gableOculusPane = new THREE.Mesh(
      new THREE.CircleGeometry(0.98, 20),
      new THREE.MeshStandardMaterial({
        map: this.textures.crossingMedallion,
        emissiveMap: this.textures.crossingMedallion,
        emissive: 0xffd984,
        emissiveIntensity: 0.9,
        roughness: 0.25
      })
    );
    gableOculusPane.position.set(0, 22.45, rearZ + 0.40);
    extGroup.add(gableOculusPane);

    const roofCrossPed = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.72, 0.86),
      this.mats.stoneLight
    );
    roofCrossPed.position.set(0, 26.05, rearZ + 0.28);
    extGroup.add(roofCrossPed);

    const roofCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.30, 2.8, 0.30), this.mats.brightGold);
    roofCrossV.position.set(0, 27.6, rearZ + 0.28);
    extGroup.add(roofCrossV);
    const roofCrossH = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.28, 0.30), this.mats.brightGold);
    roofCrossH.position.set(0, 28.02, rearZ + 0.28);
    extGroup.add(roofCrossH);

    // 3. Central Facade "Galerie des Rois" (Sculpted Gothic Arcade Gallery below Rose Window, y = 8.4..10.6m)
    const galBotCornice = new THREE.Mesh(
      new THREE.BoxGeometry(14.4, 0.34, 0.66),
      this.mats.stoneLight
    );
    galBotCornice.position.set(0, 8.42, rearZ + 0.36);
    extGroup.add(galBotCornice);

    const galTopCornice = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.38, 0.72),
      this.mats.stoneLight
    );
    galTopCornice.position.set(0, 10.68, rearZ + 0.38);
    extGroup.add(galTopCornice);

    const galGoldFrieze = new THREE.Mesh(
      new THREE.BoxGeometry(14.65, 0.14, 0.76),
      this.mats.gold
    );
    galGoldFrieze.position.set(0, 10.92, rearZ + 0.40);
    extGroup.add(galGoldFrieze);

    for (let gx = -6.0; gx <= 6.0; gx += 1.5) {
      const gCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 1.92, 10),
        this.mats.stoneLight
      );
      gCol.position.set(gx, 9.55, rearZ + 0.52);
      extGroup.add(gCol);

      const gCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.32), this.mats.gold);
      gCap.position.set(gx, 10.45, rearZ + 0.52);
      extGroup.add(gCap);

      if (gx < 6.0) {
        const nicheX = gx + 0.75;
        const saintStatue = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.20, 1.18, 8),
          this.mats.gold
        );
        saintStatue.position.set(nicheX, 9.22, rearZ + 0.40);
        extGroup.add(saintStatue);

        const saintHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), this.mats.brightGold);
        saintHead.position.set(nicheX, 9.92, rearZ + 0.40);
        extGroup.add(saintHead);
      }
    }

    // Central Buttress Pilasters flanking Central Portal & Rose Window (x = ±3.25, terminating cleanly at y = 20.4m)
    for (const bx of [-3.25, 3.25]) {
      const mainButtress = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 20.4, 0.78),
        this.mats.stoneLight
      );
      mainButtress.position.set(bx, 10.2, rearZ + 0.42);
      extGroup.add(mainButtress);

      for (const by of [6.4, 13.6, 20.15]) {
        const bRing = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 0.90), this.mats.gold);
        bRing.position.set(bx, by, rearZ + 0.44);
        extGroup.add(bRing);
      }
    }

    // Upper Central Facade Cornice & Gold Frieze at y = 20.4m (between the Twin Bell Towers)
    const centralTopCornice = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.48, 0.86),
      this.mats.stoneLight
    );
    centralTopCornice.position.set(0, 20.42, rearZ + 0.42);
    extGroup.add(centralTopCornice);

    const centralTopGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(15.3, 0.16, 0.92),
      this.mats.gold
    );
    centralTopGoldTrim.position.set(0, 20.72, rearZ + 0.44);
    extGroup.add(centralTopGoldTrim);

    // ========================================================================
    // 4. TWIN MONUMENTAL GOTHIC BELL TOWERS (HAI THÁP CHUÔNG ĐÔI UY NGHI, x = ±10.45, HEIGHT 40.4m!)
    // ========================================================================
    for (const side of [-1, 1]) {
      const tx = side * 10.45;
      const towerFrontZ = rearZ + 0.92; // 33.72m (steps forward boldly into courtyard)
      const towerMidZ = 31.12;          // 3D square center for upper tower stages (z = 28.52..33.72)
      const tw = 5.9;
      const td = 5.2;

      // 4A. Lower Brick-Clad Tower Façade Projection (y = 0..14.4m, z = 32.86..33.72 so interior wall & side aisle have zero overlap!)
      const lowerShaft = new THREE.Mesh(
        new THREE.BoxGeometry(tw, 14.4, 0.86),
        this.mats.wallRich
      );
      lowerShaft.position.set(tx, 7.2, rearZ + 0.49);
      lowerShaft.castShadow = true;
      lowerShaft.receiveShadow = true;
      extGroup.add(lowerShaft);

      // 4B. Mid Brick-Clad 3D Square Tower Shaft rising above Side-Aisle Roof (y = 14.4..24.2m)
      const midShaft = new THREE.Mesh(
        new THREE.BoxGeometry(tw, 9.8, td),
        this.mats.wallRich
      );
      midShaft.position.set(tx, 19.3, towerMidZ);
      midShaft.castShadow = true;
      midShaft.receiveShadow = true;
      extGroup.add(midShaft);

      // Dressed Limestone Ashlar Corner Buttresses / Quoins on all 4 corners of the Bell Tower (y = 0..28.8m)
      const frontCornerX = [-tw * 0.46, tw * 0.46];
      for (const cxOff of frontCornerX) {
        // Full-height front stepped stone buttresses (y = 0..28.8m)
        const fButtress = new THREE.Mesh(
          new THREE.BoxGeometry(0.88, 28.8, 0.92),
          this.mats.stoneLight
        );
        fButtress.position.set(tx + cxOff, 14.4, towerFrontZ - 0.12);
        extGroup.add(fButtress);

        // Rear corner stone buttresses above roof (y = 14.4..28.8m)
        const rButtress = new THREE.Mesh(
          new THREE.BoxGeometry(0.88, 14.4, 0.92),
          this.mats.stoneLight
        );
        rButtress.position.set(tx + cxOff, 21.6, towerMidZ - td * 0.46);
        extGroup.add(rButtress);
      }

      // Horizontal Stone & Gold Belt Courses around the Bell Tower at y = 6.4, 13.6, 20.6, 24.2m
      for (const tierY of [6.4, 13.6, 20.6, 24.2]) {
        const isFullSquare = tierY >= 13.6;
        const cDepth = isFullSquare ? td + 0.56 : 1.48;
        const cZ = isFullSquare ? towerMidZ : rearZ + 0.38;

        const stoneCourse = new THREE.Mesh(
          new THREE.BoxGeometry(tw + 0.58, 0.42, cDepth),
          this.mats.stoneLight
        );
        stoneCourse.position.set(tx, tierY, cZ);
        extGroup.add(stoneCourse);

        const goldCourse = new THREE.Mesh(
          new THREE.BoxGeometry(tw + 0.68, 0.16, cDepth + 0.10),
          this.mats.gold
        );
        goldCourse.position.set(tx, tierY + 0.24, cZ);
        extGroup.add(goldCourse);
      }

      // 4C. Stained-Glass Lancet Windows on Bell Tower Tiers 1, 2 & 3
      // Tier 1 (y = 3.3m): Grand arched stained-glass window on front face (+Z)
      this.buildStainedLancetWindow(
        tx,
        3.3,
        towerFrontZ + 0.04,
        0,
        1.55,
        3.6,
        side === -1 ? this.textures.glassMarian : this.textures.glassAmber
      );

      // Tier 2 (y = 9.9m): Twin Gothic stained-glass lancets on front face (+Z)
      for (const lxOff of [-1.08, 1.08]) {
        this.buildStainedLancetWindow(
          tx + lxOff,
          9.9,
          towerFrontZ + 0.04,
          0,
          1.12,
          4.1,
          side === -1 ? this.textures.glassRoyal : this.textures.glassRose
        );
      }

      // Tier 3 (y = 17.0m): Twin Gothic stained-glass lancets on front face (+Z) and outer side face (±X)
      for (const lxOff of [-1.08, 1.08]) {
        this.buildStainedLancetWindow(
          tx + lxOff,
          17.0,
          towerFrontZ + 0.04,
          0,
          1.12,
          4.2,
          this.textures.glassEmerald
        );
        this.buildStainedLancetWindow(
          tx + side * (tw * 0.5 + 0.04),
          17.0,
          towerMidZ + lxOff,
          side === -1 ? -Math.PI / 2 : Math.PI / 2,
          1.08,
          4.1,
          this.textures.glassAmber
        );
      }

      // 4D. Tier 4 — Illuminated Roman-Numeral Cathedral Clock Stage (y = 20.6..24.2m)
      const clockY = 22.45;
      const clockFaces = [
        { x: tx, y: clockY, z: towerFrontZ + 0.06, rotY: 0 },
        { x: tx + side * (tw * 0.5 + 0.06), y: clockY, z: towerMidZ, rotY: side * (Math.PI / 2) },
        { x: tx - side * (tw * 0.5 + 0.06), y: clockY, z: towerMidZ, rotY: -side * (Math.PI / 2) }
      ];
      for (const cf of clockFaces) {
        const cg = new THREE.Group();
        cg.position.set(cf.x, cf.y, cf.z);
        cg.rotation.y = cf.rotY;

        const bezelStone = new THREE.Mesh(
          new THREE.TorusGeometry(1.38, 0.14, 10, 24),
          this.mats.stoneLight
        );
        cg.add(bezelStone);

        const bezelGold = new THREE.Mesh(
          new THREE.TorusGeometry(1.26, 0.09, 10, 24),
          this.mats.brightGold
        );
        bezelGold.position.z = 0.05;
        cg.add(bezelGold);

        const dial = new THREE.Mesh(new THREE.CircleGeometry(1.24, 24), clockMat);
        dial.position.z = 0.06;
        cg.add(dial);

        extGroup.add(cg);

        // Dynamic 3D Hour & Minute Hands synced to in-game clock time
        const handsRoot = new THREE.Group();
        handsRoot.position.set(cf.x, cf.y, cf.z);
        handsRoot.rotation.y = cf.rotY;

        const hourHandPivot = new THREE.Group();
        hourHandPivot.position.z = 0.09;
        const hourShaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.62, 0.025),
          this.mats.darkWalnut
        );
        hourShaft.position.y = 0.24;
        hourHandPivot.add(hourShaft);
        const hourTip = new THREE.Mesh(
          new THREE.ConeGeometry(0.085, 0.22, 4),
          this.mats.brightGold
        );
        hourTip.rotation.y = Math.PI / 4;
        hourTip.position.y = 0.58;
        hourHandPivot.add(hourTip);
        handsRoot.add(hourHandPivot);

        const minuteHandPivot = new THREE.Group();
        minuteHandPivot.position.z = 0.115;
        const minuteShaft = new THREE.Mesh(
          new THREE.BoxGeometry(0.065, 0.88, 0.025),
          this.mats.darkWalnut
        );
        minuteShaft.position.y = 0.36;
        minuteHandPivot.add(minuteShaft);
        const minuteTip = new THREE.Mesh(
          new THREE.ConeGeometry(0.068, 0.22, 4),
          this.mats.brightGold
        );
        minuteTip.rotation.y = Math.PI / 4;
        minuteTip.position.y = 0.84;
        minuteHandPivot.add(minuteTip);
        handsRoot.add(minuteHandPivot);

        const centerPin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12),
          this.mats.brightGold
        );
        centerPin.rotation.x = Math.PI / 2;
        centerPin.position.z = 0.125;
        handsRoot.add(centerPin);

        this.root.add(handsRoot);
        this.clockHandSets.push({ hourHandPivot, minuteHandPivot });
      }

      // 4E. Tier 5 — Open Arched Gothic Belfry & Hanging Bronze-Gold Church Bells (Lầu Chuông, y = 24.2..28.8m)
      // Recessed dark resonant core so the golden bells stand out with high contrast inside the open arches
      const belfryCore = new THREE.Mesh(
        new THREE.BoxGeometry(tw - 1.35, 4.3, td - 1.95),
        belfryCoreMat
      );
      belfryCore.position.set(tx, 26.5, towerMidZ - 0.18);
      extGroup.add(belfryCore);

      // Central brick & stone mullion piers on all 4 faces + Top Belfry Arcade Lintel Wall
      const belfryTopWall = new THREE.Mesh(
        new THREE.BoxGeometry(tw, 0.95, td),
        this.mats.wallRich
      );
      belfryTopWall.position.set(tx, 28.32, towerMidZ);
      extGroup.add(belfryTopWall);

      for (const zSide of [-1, 1]) {
        const fz = towerMidZ + zSide * (td * 0.46);
        const midPier = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 3.8, 0.68),
          this.mats.stoneLight
        );
        midPier.position.set(tx, 26.2, fz);
        extGroup.add(midPier);

        // Twin Golden Belfry Arch Rings above the twin openings
        for (const archOff of [-1.15, 1.15]) {
          const bArch = new THREE.Mesh(
            new THREE.TorusGeometry(0.92, 0.11, 8, 18, Math.PI),
            this.mats.gold
          );
          bArch.position.set(tx + archOff, 27.15, fz + zSide * 0.22);
          if (zSide === -1) bArch.rotation.y = Math.PI;
          extGroup.add(bArch);
        }
      }

      for (const xSide of [-1, 1]) {
        const fx = tx + xSide * (tw * 0.46);
        const sideMidPier = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 3.8, 0.68),
          this.mats.stoneLight
        );
        sideMidPier.position.set(fx, 26.2, towerMidZ);
        extGroup.add(sideMidPier);
      }

      // Twin Gleaming Cast Bronze-Gold Church Bells (Đại Hồng Chung) hanging in the Front Belfry Arches!
      // Built as articulated dynamic groups so they swing & vibrate realistically every hour on the hour.
      for (const bellOffX of [-1.15, 1.15]) {
        const bx = tx + bellOffX;
        const bz = towerFrontZ - 0.42;
        const by = 26.55;
        const pivotY = by + 0.92;

        // Static iron/gold axle support brackets on the belfry arch jambs
        for (const brkSide of [-0.74, 0.74]) {
          const axleBracket = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.34, 0.36),
            this.mats.gold
          );
          axleBracket.position.set(bx + brkSide, pivotY + 0.04, bz);
          extGroup.add(axleBracket);
        }

        // Dynamic Pendulum Group pivoted at the top yoke axle (bx, pivotY, bz)
        const bellPivotGroup = new THREE.Group();
        bellPivotGroup.position.set(bx, pivotY, bz);

        // Heavy timber & gold bell headstock yoke beam
        const yoke = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 0.24, 0.32),
          this.mats.darkWalnut
        );
        bellPivotGroup.add(yoke);

        // Gold binding straps on yoke
        for (const strapX of [-0.36, 0.36]) {
          const yokeStrap = new THREE.Mesh(
            new THREE.BoxGeometry(0.10, 0.28, 0.36),
            this.mats.brightGold
          );
          yokeStrap.position.set(strapX, 0, 0);
          bellPivotGroup.add(yokeStrap);
        }

        // Traditional spoked bell-ringing wheel (Bánh đà kéo chuông) on the outer side of the yoke
        const wheelX = bellOffX < 0 ? -0.58 : 0.58;
        const bellWheelRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.46, 0.04, 8, 18),
          this.mats.gold
        );
        bellWheelRim.rotation.y = Math.PI / 2;
        bellWheelRim.position.set(wheelX, -0.10, 0);
        bellPivotGroup.add(bellWheelRim);

        for (let sp = 0; sp < 3; sp++) {
          const spoke = new THREE.Mesh(
            new THREE.BoxGeometry(0.035, 0.88, 0.035),
            this.mats.gold
          );
          spoke.position.set(wheelX, -0.10, 0);
          spoke.rotation.x = (sp * Math.PI) / 3;
          bellPivotGroup.add(spoke);
        }

        // Bell Shell Group (vibrates with high-frequency metallic resonance when struck by the clapper)
        const bellShellGroup = new THREE.Group();

        const bellCrown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.36, 0.34, 14),
          bronzeBellMat
        );
        bellCrown.position.set(0, -0.30, 0);
        bellShellGroup.add(bellCrown);

        const bellBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.74, 1.08, 18),
          bronzeBellMat
        );
        bellBody.position.set(0, -0.92, 0);
        bellShellGroup.add(bellBody);

        // Ornate raised golden relief bands on the bronze bell body so swinging & vibration shimmer vividly
        const upperReliefRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.44, 0.038, 8, 18),
          this.mats.brightGold
        );
        upperReliefRing.rotation.x = Math.PI / 2;
        upperReliefRing.position.set(0, -0.62, 0);
        bellShellGroup.add(upperReliefRing);

        const lowerReliefRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.61, 0.045, 8, 18),
          this.mats.brightGold
        );
        lowerReliefRing.rotation.x = Math.PI / 2;
        lowerReliefRing.position.set(0, -1.14, 0);
        bellShellGroup.add(lowerReliefRing);

        const bellLip = new THREE.Mesh(
          new THREE.TorusGeometry(0.74, 0.095, 10, 20),
          this.mats.brightGold
        );
        bellLip.rotation.x = Math.PI / 2;
        bellLip.position.set(0, -1.44, 0);
        bellShellGroup.add(bellLip);

        bellPivotGroup.add(bellShellGroup);

        // Articulated Clapper Group (Quả lắc chuông) pivoted inside the bell crown
        const clapperPivot = new THREE.Group();
        clapperPivot.position.set(0, -0.40, 0);

        const clapperRod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.045, 1.08, 8),
          this.mats.gold
        );
        clapperRod.position.set(0, -0.56, 0);
        clapperPivot.add(clapperRod);

        const clapper = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 12, 10),
          this.mats.brightGold
        );
        clapper.position.set(0, -1.16, 0);
        clapperPivot.add(clapper);

        bellPivotGroup.add(clapperPivot);
        this.root.add(bellPivotGroup);

        this.towerBells.push({
          pivotGroup: bellPivotGroup,
          shellGroup: bellShellGroup,
          clapperPivot,
          towerSide: side,
          archSide: bellOffX < 0 ? -1 : 1,
          bellIndex: this.towerBells.length
        });
      }

      // Warm golden belfry glow sprite so the hanging bells shine vividly from the courtyard day & night
      const belfryGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffd678,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.72,
          depthWrite: false
        })
      );
      belfryGlow.scale.set(4.6, 4.6, 1);
      belfryGlow.position.set(tx, 26.4, towerFrontZ - 0.35);
      this.root.add(belfryGlow);
      this.belfryGlows.push({
        sprite: belfryGlow,
        baseScale: 4.6,
        baseOpacity: 0.72,
        towerSide: side
      });

      // 4F. Tier 6 — Projecting Belfry Cornice, Golden Balustrade & 4 Corner Pinnacles (y = 28.8..33.4m)
      const topCornice = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 0.82, 0.52, td + 0.82),
        this.mats.stoneLight
      );
      topCornice.position.set(tx, 28.95, towerMidZ);
      extGroup.add(topCornice);

      const topGoldBand = new THREE.Mesh(
        new THREE.BoxGeometry(tw + 0.92, 0.22, td + 0.92),
        this.mats.gold
      );
      topGoldBand.position.set(tx, 29.32, towerMidZ);
      extGroup.add(topGoldBand);

      // 4 Corner Sculpted Gothic Pinnacles (Tháp Nhọn Góc Lầu Chuông)
      for (const pxOff of [-tw * 0.46, tw * 0.46]) {
        for (const pzOff of [-td * 0.46, td * 0.46]) {
          const pinBase = new THREE.Mesh(
            new THREE.BoxGeometry(0.92, 1.65, 0.92),
            this.mats.stoneLight
          );
          pinBase.position.set(tx + pxOff, 30.05, towerMidZ + pzOff);
          extGroup.add(pinBase);

          const pinSpire = new THREE.Mesh(
            new THREE.ConeGeometry(0.64, 2.35, 4),
            this.mats.gold
          );
          pinSpire.rotation.y = Math.PI / 4;
          pinSpire.position.set(tx + pxOff, 32.05, towerMidZ + pzOff);
          extGroup.add(pinSpire);
        }
      }

      // 4G. Tier 7 — Octagonal Lantern Drum, Soaring 8-Sided Gothic Spire & Blazing Golden Cross (y = 29.2..40.5m)
      const lanternDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(2.18, 2.38, 3.1, 8),
        this.mats.wallRich
      );
      lanternDrum.position.set(tx, 30.75, towerMidZ);
      extGroup.add(lanternDrum);

      const lanternRing = new THREE.Mesh(
        new THREE.CylinderGeometry(2.38, 2.38, 0.34, 8),
        this.mats.gold
      );
      lanternRing.position.set(tx, 32.35, towerMidZ);
      extGroup.add(lanternRing);

      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 + Math.PI / 8;
        const ribCol = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.13, 3.2, 8),
          this.mats.stoneLight
        );
        ribCol.position.set(
          tx + Math.sin(ang) * 2.28,
          30.75,
          towerMidZ + Math.cos(ang) * 2.28
        );
        extGroup.add(ribCol);
      }

      // Soaring 8-Sided Slate-Blue & Gold Ribbed Gothic Spire (y = 32.4..38.8m)
      const spireCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.28, 6.5, 8),
        this.mats.roofSlate
      );
      spireCone.position.set(tx, 35.65, towerMidZ);
      spireCone.castShadow = true;
      extGroup.add(spireCone);

      const spireMidBand = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.09, 8, 16),
        this.mats.gold
      );
      spireMidBand.rotation.x = Math.PI / 2;
      spireMidBand.position.set(tx, 35.5, towerMidZ);
      extGroup.add(spireMidBand);

      // 8 Golden Spire Corner Ribs converging to the apex
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const dx = Math.sin(ang) * 1.12;
        const dz = Math.cos(ang) * 1.12;
        const spireRib = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.08, 6.75, 6),
          this.mats.gold
        );
        spireRib.position.set(tx + dx, 35.6, towerMidZ + dz);
        spireRib.rotation.z = Math.sin(ang) * 0.32;
        spireRib.rotation.x = -Math.cos(ang) * 0.32;
        extGroup.add(spireRib);
      }

      // Golden Orb, Monumental Bell-Tower Cross & Celestial Halo at y = 38.9..40.6m
      const spireOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 12, 10),
        this.mats.brightGold
      );
      spireOrb.position.set(tx, 38.95, towerMidZ);
      extGroup.add(spireOrb);

      const spireCrossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 1.85, 0.22),
        this.mats.brightGold
      );
      spireCrossV.position.set(tx, 39.95, towerMidZ);
      extGroup.add(spireCrossV);

      const spireCrossH = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.22, 0.22),
        this.mats.brightGold
      );
      spireCrossH.position.set(tx, 40.22, towerMidZ);
      extGroup.add(spireCrossH);

      const spireHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffe494,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        })
      );
      spireHalo.scale.set(4.2, 4.2, 1);
      spireHalo.position.set(tx, 40.05, towerMidZ);
      this.root.add(spireHalo);
    }

    this.batchStaticGroup(extGroup);
  }

  // ==========================================================================
  // 5B. CONTINUOUS SKY DOME, TWINKLING STARS & SUN / MOON CELESTIAL SYSTEM
  // ==========================================================================
  buildSkyDomeAndCelestialBodies() {
    this.skyUniforms = {
      uZenithColor: { value: new THREE.Color(0x2a6fc9) },
      uHorizonColor: { value: new THREE.Color(0x9cd2ff) },
      uGroundColor: { value: new THREE.Color(0x231b14) },
      uSunDir: { value: new THREE.Vector3(0.35, 0.75, 0.55).normalize() },
      uSunGlowColor: { value: new THREE.Color(0xffe4a0) },
      uSunGlowStrength: { value: 0.55 }
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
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
      `
    });

    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), skyMat);
    this.skyDome.position.set(0, 0, 24);
    this.skyDome.renderOrder = -10;
    this.root.add(this.skyDome);

    // 360 Twinkling Night Stars across the upper sky dome
    const starCount = 360;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const u = 0.14 + Math.random() * 0.86; // Above horizon
      const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
      const rad = 195;
      starPos[i * 3] = Math.cos(theta) * rHoriz * rad;
      starPos[i * 3 + 1] = u * rad;
      starPos[i * 3 + 2] = 24 + Math.sin(theta) * rHoriz * rad;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      map: this.textures.softGlow,
      color: 0xfff5d6,
      size: 1.45,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    this.starField = new THREE.Points(starGeo, starMat);
    this.root.add(this.starField);

    // Sun Group
    this.sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff6cf, fog: false })
    );
    this.sunGroup.add(sunCore);
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffdf8e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        fog: false
      })
    );
    sunHalo.scale.set(22, 22, 1);
    this.sunGroup.add(sunHalo);
    this.root.add(this.sunGroup);

    // Moon Group
    this.moonGroup = new THREE.Group();
    const moonCore = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf4f8ff, fog: false })
    );
    this.moonGroup.add(moonCore);
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xaed4ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false
      })
    );
    moonHalo.scale.set(16, 16, 1);
    this.moonGroup.add(moonHalo);
    this.root.add(this.moonGroup);
  }

  // ==========================================================================
  // 5C. EXPANSIVE EXTERIOR COURTYARD PLAZA, HANG ĐÁ BÊLEM & TWINKLING STRING LIGHTS
  // ==========================================================================
  buildExteriorCourtyardAndNativityGrotto() {
    const courtyardGroup = new THREE.Group();

    // 1. Vast Green Park Lawn (240m × 240m) & Monumental Paved Stone Courtyard Plaza (56m wide × 38m deep, z = 32.8..70.8)
    const lawnMat = new THREE.MeshStandardMaterial({
      color: 0x1e3d24,
      emissive: 0x09170c,
      emissiveIntensity: 0.22,
      roughness: 0.88
    });
    const outerLawn = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), lawnMat);
    outerLawn.rotation.x = -Math.PI / 2;
    outerLawn.position.set(0, -0.05, 28.0);
    outerLawn.receiveShadow = true;
    this.root.add(outerLawn);

    const plazaMarbleTex = this.textures.marble.clone();
    plazaMarbleTex.wrapS = THREE.RepeatWrapping;
    plazaMarbleTex.wrapT = THREE.RepeatWrapping;
    plazaMarbleTex.repeat.set(22, 15);
    plazaMarbleTex.needsUpdate = true;

    const plazaMat = new THREE.MeshStandardMaterial({
      map: plazaMarbleTex,
      color: 0xdfc9a6,
      roughness: 0.42,
      metalness: 0.06
    });
    const plazaFloor = new THREE.Mesh(new THREE.PlaneGeometry(56.0, 38.0), plazaMat);
    plazaFloor.rotation.x = -Math.PI / 2;
    plazaFloor.position.set(0, -0.004, 51.8);
    plazaFloor.receiveShadow = true;
    this.root.add(plazaFloor);

    // Outdoor Processional Red Carpet Runner leading from Central Portal (z=31.8) to South Courtyard Gate (z=67.8)
    const extCarpetMat = new THREE.MeshStandardMaterial({
      map: this.textures.redCarpet,
      roughness: 0.76,
      metalness: 0.05
    });
    const extCarpet = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 36.0), extCarpetMat);
    extCarpet.rotation.x = -Math.PI / 2;
    extCarpet.position.set(0, 0.014, 49.8);
    extCarpet.receiveShadow = true;
    this.root.add(extCarpet);

    for (const side of [-1.59, 1.59]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 36.0), this.mats.gold);
      trim.position.set(side, 0.016, 49.8);
      courtyardGroup.add(trim);
    }

    // Transverse Red Carpet Branch turning right (+X) toward Hang Đá Bêlem (x = 0..16.2, z = 46.5)
    const grottoCarpetBranch = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 2.86), extCarpetMat);
    grottoCarpetBranch.rotation.x = -Math.PI / 2;
    grottoCarpetBranch.position.set(8.1, 0.015, 46.5);
    grottoCarpetBranch.receiveShadow = true;
    this.root.add(grottoCarpetBranch);

    for (const zSide of [-1.44, 1.44]) {
      const bTrim = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.022, 0.05), this.mats.gold);
      bTrim.position.set(8.8, 0.017, 46.5 + zSide);
      courtyardGroup.add(bTrim);
    }

    // Transverse Red Carpet Branch turning left (-X) toward Nhà Sinh Hoạt Giáo Xứ (x = -16.2..0, z = 46.5)
    const hallCarpetBranch = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 2.86), extCarpetMat);
    hallCarpetBranch.rotation.x = -Math.PI / 2;
    hallCarpetBranch.position.set(-8.1, 0.015, 46.5);
    hallCarpetBranch.receiveShadow = true;
    this.root.add(hallCarpetBranch);

    for (const zSide of [-1.44, 1.44]) {
      const hTrim = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.022, 0.05), this.mats.gold);
      hTrim.position.set(-8.8, 0.017, 46.5 + zSide);
      courtyardGroup.add(hTrim);
    }

    // Twin Inlaid Compass Medallions on the Grand Courtyard Plaza (x = 0, z = 46.5 & z = 60.5)
    const medallionMat = new THREE.MeshStandardMaterial({
      map: this.textures.crossingMedallion,
      transparent: true,
      roughness: 0.28,
      metalness: 0.2
    });
    const extMedallion = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), medallionMat);
    extMedallion.rotation.x = -Math.PI / 2;
    extMedallion.position.set(0, 0.018, 46.5);
    this.root.add(extMedallion);

    const extMedallionSouth = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), medallionMat);
    extMedallionSouth.rotation.x = -Math.PI / 2;
    extMedallionSouth.position.set(0, 0.018, 60.5);
    this.root.add(extMedallionSouth);

    // 2. Grand Courtyard Ornamental Stone & Gold Perimeter Fence (x = ±27.2, z = 33.2..69.6) & South Entrance Gate Arch
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x22262e,
      roughness: 0.42,
      metalness: 0.76
    });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 36.4), this.mats.gold);
      rail.position.set(side * 27.2, 1.45, 51.4);
      courtyardGroup.add(rail);

      const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 36.4), this.mats.stoneWarm);
      lowWall.position.set(side * 27.2, 0.26, 51.4);
      courtyardGroup.add(lowWall);

      for (let fz = 34.0; fz <= 69.6; fz += 4.45) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.78, 0.62), this.mats.stoneLight);
        post.position.set(side * 27.2, 0.89, fz);
        courtyardGroup.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), this.mats.gold);
        cap.position.set(side * 27.2, 1.90, fz);
        courtyardGroup.add(cap);
      }

      // South Perimeter Fence Wings (leaving a 7.2m wide Grand Entrance Gate at x ∈ [-3.6, +3.6])
      const backWingW = 23.6;
      const backWingX = side * (3.6 + backWingW * 0.5);
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(backWingW, 0.52, 0.46), this.mats.stoneWarm);
      backWall.position.set(backWingX, 0.26, 69.6);
      courtyardGroup.add(backWall);

      const backRail = new THREE.Mesh(new THREE.BoxGeometry(backWingW, 0.12, 0.14), this.mats.gold);
      backRail.position.set(backWingX, 1.45, 69.6);
      courtyardGroup.add(backRail);

      for (let bx = 8.0; bx <= 24.0; bx += 5.2) {
        const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.78, 0.62), this.mats.stoneLight);
        bPost.position.set(side * bx, 0.89, 69.6);
        courtyardGroup.add(bPost);
        const bCap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), this.mats.gold);
        bCap.position.set(side * bx, 1.90, 69.6);
        courtyardGroup.add(bCap);
      }

      // Monumental Brick & Stone Courtyard Entrance Gate Pillars at (side * 3.8, 69.6)
      const gatePillar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 5.85, 1.24), this.mats.wallRich);
      gatePillar.position.set(side * 3.8, 2.925, 69.6);
      gatePillar.castShadow = true;
      gatePillar.receiveShadow = true;
      courtyardGroup.add(gatePillar);

      // 4 Dressed Limestone Corner Quoins / Pilasters framing each Gate Pillar
      for (const qx of [-0.54, 0.54]) {
        for (const qz of [-0.54, 0.54]) {
          const quoin = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 5.15, 0.24),
            this.mats.stoneLight
          );
          quoin.position.set(side * 3.8 + qx, 3.25, 69.6 + qz);
          courtyardGroup.add(quoin);
        }
      }

      // 3 Horizontal Stone & Gold Belt Moldings around the Gate Pillar
      for (const bandY of [2.15, 3.85, 5.45]) {
        const stoneBand = new THREE.Mesh(
          new THREE.BoxGeometry(1.42, 0.24, 1.42),
          this.mats.stoneLight
        );
        stoneBand.position.set(side * 3.8, bandY, 69.6);
        courtyardGroup.add(stoneBand);

        const goldBand = new THREE.Mesh(
          new THREE.BoxGeometry(1.46, 0.10, 1.46),
          this.mats.gold
        );
        goldBand.position.set(side * 3.8, bandY + 0.14, 69.6);
        courtyardGroup.add(goldBand);
      }

      const gatePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.72, 1.50), this.mats.stoneLight);
      gatePlinth.position.set(side * 3.8, 0.36, 69.6);
      courtyardGroup.add(gatePlinth);

      const gateBaseGold = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.12, 1.54), this.mats.gold);
      gateBaseGold.position.set(side * 3.8, 0.75, 69.6);
      courtyardGroup.add(gateBaseGold);

      const gateCap = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.40, 1.52), this.mats.gold);
      gateCap.position.set(side * 3.8, 5.95, 69.6);
      courtyardGroup.add(gateCap);

      const gateSpire = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.52, 4), this.mats.gold);
      gateSpire.rotation.y = Math.PI / 4;
      gateSpire.position.set(side * 3.8, 6.90, 69.6);
      courtyardGroup.add(gateSpire);
    }

    // Golden Arch & Cross crowning the South Courtyard Entrance Gate (z = 69.6)
    const gateArchBeam = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.46, 0.72), this.mats.gold);
    gateArchBeam.position.set(0, 6.12, 69.6);
    courtyardGroup.add(gateArchBeam);

    const gateArchStoneFrieze = new THREE.Mesh(
      new THREE.BoxGeometry(6.35, 0.24, 0.56),
      this.mats.stoneLight
    );
    gateArchStoneFrieze.position.set(0, 5.78, 69.6);
    courtyardGroup.add(gateArchStoneFrieze);

    const gateCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.75, 0.22), this.mats.brightGold);
    gateCrossV.position.set(0, 7.16, 69.6);
    courtyardGroup.add(gateCrossV);
    const gateCrossH = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.22, 0.22), this.mats.brightGold);
    gateCrossH.position.set(0, 7.42, 69.6);
    courtyardGroup.add(gateCrossH);

    // 3. 10 Warm Vintage Courtyard Streetlamps lining the Grand Avenue & Cross-Walks
    const lampGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfff2c2,
      emissive: 0xffb84d,
      emissiveIntensity: 1.45,
      roughness: 0.18
    });
    const lampPositions = [
      { x: -5.4, z: 36.8 },
      { x: 5.4, z: 36.8 },
      { x: -5.4, z: 42.5 },
      { x: 5.4, z: 42.5 },
      { x: -5.4, z: 50.5 },
      { x: 5.4, z: 50.5 },
      { x: -5.4, z: 57.8 },
      { x: 5.4, z: 57.8 },
      { x: -5.4, z: 65.0 },
      { x: 5.4, z: 65.0 },
      { x: -12.6, z: 42.8 },
      { x: 12.6, z: 42.8 }
    ];
    for (const lp of lampPositions) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 3.8, 10), ironMat);
      pole.position.set(lp.x, 1.9, lp.z);
      courtyardGroup.add(pole);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.42, 10), this.mats.gold);
      base.position.set(lp.x, 0.21, lp.z);
      courtyardGroup.add(base);

      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.52, 8), lampGlassMat);
      lantern.position.set(lp.x, 3.98, lp.z);
      courtyardGroup.add(lantern);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 8), this.mats.gold);
      cap.position.set(lp.x, 4.36, lp.z);
      courtyardGroup.add(cap);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffd27d,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        })
      );
      halo.scale.set(2.2, 2.2, 1);
      halo.position.set(lp.x, 4.0, lp.z);
      this.root.add(halo);
      this.courtyardLanternHalos.push(halo);
    }

    // 3B. 10 Sculpted Granite & Marble Courtyard Stone Benches (Ghế Đá Hoa Cương Sân Nhà Thờ — 30 Chỗ Ngồi)
    this.buildCourtyardStoneBenches(courtyardGroup);

    // ========================================================================
    // 4. MONUMENTAL HANG ĐÁ BÊLEM ON THE RIGHT COURTYARD (x=19.8, z=46.5, FACING -X INTO GRAND PLAZA)
    // ========================================================================
    // Local Grotto space (lx, ly, lz) with rotation.y = -Math.PI / 2:
    //   lz > 0 = Open Front Arch facing -X (into the courtyard plaza)
    //   lz < 0 = Solid Back Cave Wall at +X (along the right side of the courtyard)
    //   lx < 0 = Left side when viewing the Grotto (world z < 46.5)
    //   lx > 0 = Right side when viewing the Grotto (world z > 46.5)
    //   World transform: wx = grottoCX - lz, wy = ly, wz = grottoCZ + lx
    const grottoCX = 19.8;
    const grottoCZ = 46.5;
    const grottoRotY = -Math.PI / 2;
    const toWorldGrotto = (lx, ly, lz) => ({
      x: grottoCX - lz,
      y: ly,
      z: grottoCZ + lx
    });

    const rockDarkMat = new THREE.MeshStandardMaterial({
      color: 0x433d38,
      emissive: 0x17120e,
      emissiveIntensity: 0.22,
      roughness: 0.88,
      metalness: 0.08,
      flatShading: true
    });
    const rockWarmMat = new THREE.MeshStandardMaterial({
      color: 0x6e5c49,
      emissive: 0x21170d,
      emissiveIntensity: 0.24,
      roughness: 0.84,
      metalness: 0.06,
      flatShading: true
    });
    const snowFrostMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2ff,
      emissive: 0x3b4f6b,
      emissiveIntensity: 0.32,
      roughness: 0.38,
      metalness: 0.22,
      flatShading: true
    });
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xe6b84c,
      emissive: 0x5c3d09,
      emissiveIntensity: 0.35,
      roughness: 0.82
    });

    // Raised stone platform & golden straw floor inside the Grotto (rotated -90 deg around Y)
    const grottoBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 10.8), rockDarkMat);
    grottoBase.position.set(grottoCX, 0.14, grottoCZ);
    courtyardGroup.add(grottoBase);

    const strawBed = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.9, 0.14, 18), strawMat);
    strawBed.scale.set(0.68, 1, 1.18);
    const strawPos = toWorldGrotto(0, 0.31, 0.25);
    strawBed.position.set(strawPos.x, strawPos.y, strawPos.z);
    courtyardGroup.add(strawBed);

    // Sculpted Multi-Layered Jagged Cave Arch & Back Wall (~82 boulders + snow-frosted peaks)
    const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
    boulderGeo.userData.shared = true;

    const addRockLocal = (lx, ly, lz, sx, sy, sz, rotX, rotY, rotZ, mat) => {
      const m = new THREE.Mesh(boulderGeo, mat);
      const wp = toWorldGrotto(lx, ly, lz);
      m.position.set(wp.x, wp.y, wp.z);
      m.scale.set(sz, sy, sx);
      m.rotation.set(rotX, rotY + grottoRotY, rotZ);
      m.castShadow = true;
      m.receiveShadow = true;
      courtyardGroup.add(m);
    };

    // Cave side walls & grand arch rib (u from -1 to +1 along lx)
    for (let i = 0; i <= 26; i++) {
      const u = (i / 26) * 2 - 1; // -1 .. +1
      const archLX = u * 4.85;
      const archLY = Math.max(0.6, (1 - u * u * 0.88) * 5.85);
      const archLZ = 1.55 - Math.abs(u) * 0.55;
      const s = 0.82 + ((i * 7) % 5) * 0.11;
      addRockLocal(
        archLX,
        archLY,
        archLZ,
        s * 1.15,
        s * 0.95,
        s * 1.05,
        i * 0.7,
        i * 1.1,
        i * 0.5,
        i % 3 === 0 ? rockWarmMat : rockDarkMat
      );
      // Deeper inner ring
      addRockLocal(
        archLX * 0.92,
        archLY * 0.94,
        archLZ - 1.25,
        s * 1.25,
        s * 1.05,
        s * 1.15,
        i * 1.3,
        i * 0.6,
        i * 0.9,
        i % 2 === 0 ? rockDarkMat : rockWarmMat
      );
      // Snow-frosted silver crag caps on the upper arch (giấy bạc / tuyết phủ đỉnh hang đá)
      if (archLY > 2.8 && i % 2 === 0) {
        addRockLocal(
          archLX * 0.98,
          archLY + 0.56,
          archLZ + 0.08,
          s * 0.88,
          s * 0.42,
          s * 0.82,
          i * 0.4,
          i * 0.8,
          0.2,
          snowFrostMat
        );
      }
    }

    // Solid cave back wall boulders (lz = -1.72 .. -1.24)
    for (let row = 0; row < 5; row++) {
      const ry = 0.75 + row * 1.12;
      const maxSpan = 4.4 - row * 0.68;
      for (let bx = -maxSpan; bx <= maxSpan; bx += 1.15) {
        const idx = Math.round((bx + 5) * 3 + row * 7);
        addRockLocal(
          bx,
          ry,
          -1.72 + row * 0.12,
          0.95,
          0.86,
          0.92,
          idx * 0.5,
          idx * 0.9,
          idx * 0.3,
          idx % 2 === 0 ? rockDarkMat : rockWarmMat
        );
      }
    }

    // Hanging Stalactites (Nhũ đá) along the front cave arch ceiling
    const stalGeo = new THREE.ConeGeometry(0.18, 0.72, 6);
    stalGeo.userData.shared = true;
    for (let i = -6; i <= 6; i++) {
      const u = i / 6.5;
      const sx = u * 3.8;
      const sy = (1 - u * u * 0.82) * 5.25 - 0.15;
      if (sy < 2.4) continue;
      const stal = new THREE.Mesh(stalGeo, i % 2 === 0 ? snowFrostMat : rockWarmMat);
      const wp = toWorldGrotto(sx, sy, 1.65 - Math.abs(u) * 0.4);
      stal.position.set(wp.x, wp.y, wp.z);
      stal.rotation.x = Math.PI;
      courtyardGroup.add(stal);
    }

    // Rustic Wooden Bethlehem Stable Posts & Roof Beams inside the cave
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.55, 8), this.mats.darkWalnut);
      const pPos = toWorldGrotto(side * 2.85, 1.95, 1.05);
      post.position.set(pPos.x, pPos.y, pPos.z);
      courtyardGroup.add(post);

      const rafter = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 3.35), this.mats.wood);
      const rPos = toWorldGrotto(side * 1.48, 3.92, 0.55);
      rafter.position.set(rPos.x, rPos.y, rPos.z);
      rafter.rotation.x = side * 0.28;
      courtyardGroup.add(rafter);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 6.1), this.mats.darkWalnut);
    const cbPos = toWorldGrotto(0, 3.62, 1.05);
    crossBeam.position.set(cbPos.x, cbPos.y, cbPos.z);
    courtyardGroup.add(crossBeam);

    // ========================================================================
    // 5. HIGH-RES 3D-STATUE CUTOUT NATIVITY SCENE INSIDE HANG ĐÁ BÊLEM
    //    (Chúa Hài Đồng, Đức Mẹ Maria, Thánh Giuse, Ba Vua, Mục Đồng & Đàn Cừu)
    // ========================================================================
    const texLoader = new THREE.TextureLoader();
    const loadGrottoCutoutMat = (url, { emissiveBoost = 0.42, alphaTest = 0.28 } = {}) => {
      const tex = texLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xfff5e4,
        emissiveMap: tex,
        emissiveIntensity: emissiveBoost,
        transparent: true,
        alphaTest,
        side: THREE.DoubleSide,
        roughness: 0.45,
        metalness: 0.04
      });
    };

    const grottoSceneGroup = new THREE.Group();
    grottoSceneGroup.position.set(grottoCX, 0, grottoCZ);
    grottoSceneGroup.rotation.y = grottoRotY; // Local +Z faces -X (into the courtyard!)
    this.root.add(grottoSceneGroup);

    const holyFamilyMat = loadGrottoCutoutMat('/img/grotto/holy_family.png?v=20261103grotto2', {
      emissiveBoost: 0.46
    });
    const threeKingsMat = loadGrottoCutoutMat('/img/grotto/three_kings.png?v=20261103grotto2', {
      emissiveBoost: 0.42
    });
    const shepherdsMat = loadGrottoCutoutMat('/img/grotto/shepherds_sheep.png?v=20261103grotto2', {
      emissiveBoost: 0.42
    });
    const sheepFlockMat = loadGrottoCutoutMat('/img/grotto/sheep_flock.png?v=20261103grotto2', {
      emissiveBoost: 0.40
    });
    const christmasTreeMat = loadGrottoCutoutMat('/img/grotto/christmas_tree.png?v=20261103grotto2', {
      emissiveBoost: 0.48,
      alphaTest: 0.25
    });

    // 5A. Center Layer: Holy Family (Chúa Hài Đồng trong máng cỏ, Đức Mẹ Maria, Thánh Giuse, Bò & Lừa)
    const holyFamilyMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.95, 2.57), holyFamilyMat);
    holyFamilyMesh.position.set(0, 1.50, 0.45);
    grottoSceneGroup.add(holyFamilyMesh);

    // Radiant Divine Halo Sprite around Baby Jesus in the Manger
    this.babyJesusHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe494,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.92,
        depthWrite: false
      })
    );
    this.babyJesusHalo.scale.set(2.35, 2.35, 1);
    const babyHaloWorld = toWorldGrotto(0, 0.96, 0.56);
    this.babyJesusHalo.position.set(babyHaloWorld.x, babyHaloWorld.y, babyHaloWorld.z);
    this.root.add(this.babyJesusHalo);

    // 5B. Left Wing Layer: Ba Vua (Three Wise Men offering gold, frankincense & myrrh)
    const threeKingsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.76, 2.04), threeKingsMat);
    threeKingsMesh.position.set(-2.45, 1.25, 0.86);
    threeKingsMesh.rotation.y = 0.26; // Angled inward toward Baby Jesus & viewer
    grottoSceneGroup.add(threeKingsMesh);

    // 5C. Right Wing Layer: Mục Đồng & Đàn Chiên (Shepherds & Sheep adoring the Savior)
    const shepherdsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.74, 2.05), shepherdsMat);
    shepherdsMesh.position.set(2.45, 1.25, 0.86);
    shepherdsMesh.rotation.y = -0.26; // Angled inward toward Baby Jesus & viewer
    grottoSceneGroup.add(shepherdsMesh);

    // 5D. Foreground 2.5D Depth Layers: Đàn Cừu Trắng (Flocks of White Woolly Sheep on Golden Straw)
    const sheepFrontLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.20), sheepFlockMat);
    sheepFrontLeft.position.set(-1.42, 0.80, 1.52);
    sheepFrontLeft.rotation.y = 0.16;
    grottoSceneGroup.add(sheepFrontLeft);

    const sheepFrontRight = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.14), sheepFlockMat);
    sheepFrontRight.position.set(1.52, 0.77, 1.56);
    sheepFrontRight.rotation.y = -0.16;
    sheepFrontRight.scale.x = -1; // Mirror horizontally so they face center
    grottoSceneGroup.add(sheepFrontRight);

    const sheepOuterLawn = new THREE.Mesh(new THREE.PlaneGeometry(1.50, 1.15), sheepFlockMat);
    sheepOuterLawn.position.set(-3.55, 0.56, 2.15);
    sheepOuterLawn.rotation.y = 0.34;
    grottoSceneGroup.add(sheepOuterLawn);

    // 5E. Arched Gloria Banner ("VINH DANH THIÊN CHÚA TRÊN TRỜI") + Plaque on Front Cave Arch
    const gloriaBannerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.18),
      new THREE.MeshBasicMaterial({
        map: this.textures.gloriaBanner,
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    gloriaBannerMesh.position.set(0, 4.25, 2.12);
    grottoSceneGroup.add(gloriaBannerMesh);

    const grottoPlaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.78),
      new THREE.MeshBasicMaterial({
        map: this.textures.grottoPlaque,
        transparent: true,
        side: THREE.DoubleSide
      })
    );
    grottoPlaqueMesh.position.set(0, 5.85, 1.85);
    grottoSceneGroup.add(grottoPlaqueMesh);

    // 5F. Blazing 8-Pointed Star of Bethlehem & Comet Tail at the Grotto Apex (y = 7.65m)
    this.bethlehemStarGroup = new THREE.Group();
    const starWorld = toWorldGrotto(0, 7.65, 1.55);
    this.bethlehemStarGroup.position.set(starWorld.x, starWorld.y, starWorld.z);
    this.bethlehemStarGroup.rotation.y = grottoRotY;

    for (let i = 0; i < 8; i++) {
      const isMajor = i % 2 === 0;
      const rayLen = isMajor ? 1.45 : 0.92;
      const ray = new THREE.Mesh(
        new THREE.ConeGeometry(isMajor ? 0.24 : 0.16, rayLen, 6),
        this.mats.brightGold
      );
      const angle = (i * Math.PI) / 4;
      ray.position.set(Math.cos(angle) * (rayLen * 0.45), Math.sin(angle) * (rayLen * 0.45), 0);
      ray.rotation.z = angle - Math.PI / 2;
      this.bethlehemStarGroup.add(ray);
    }
    const cometTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.45, 2.8, 10),
      new THREE.MeshBasicMaterial({
        color: 0xffe48f,
        transparent: true,
        opacity: 0.76
      })
    );
    cometTail.position.set(1.45, 0.58, 0);
    cometTail.rotation.z = -1.18;
    this.bethlehemStarGroup.add(cometTail);
    this.root.add(this.bethlehemStarGroup);

    this.bethlehemStarHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe899,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      })
    );
    this.bethlehemStarHalo.scale.set(5.4, 5.4, 1);
    const starHaloWorld = toWorldGrotto(0, 7.65, 1.65);
    this.bethlehemStarHalo.position.set(starHaloWorld.x, starHaloWorld.y, starHaloWorld.z);
    this.root.add(this.bethlehemStarHalo);

    // Heavenly Light Beam shining from Star of Bethlehem down into the Manger
    const starBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 7.2),
      new THREE.MeshBasicMaterial({
        map: this.textures.lightBeam,
        color: 0xffe596,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const beamWorld = toWorldGrotto(0, 4.15, 0.85);
    starBeam.position.set(beamWorld.x, beamWorld.y, beamWorld.z);
    starBeam.rotation.y = grottoRotY;
    this.root.add(starBeam);
    this.godRays.push({ mesh: starBeam, baseOpacity: 0.34, phase: 0.5 });

    // Dedicated Grotto Warm Illumination (2 PointLights: Manger Core + Courtyard Arch)
    const mangerLight = new THREE.PointLight(0xffcf6e, 6.8, 22, 1.15);
    const mlWorld = toWorldGrotto(0, 2.65, 1.10);
    mangerLight.position.set(mlWorld.x, mlWorld.y, mlWorld.z);
    this.root.add(mangerLight);
    this.grottoPointLights.push({ light: mangerLight, base: 6.8, phase: 0.4 });

    const grottoPlazaLight = new THREE.PointLight(0xffdf96, 4.8, 26, 1.2);
    const plWorld = toWorldGrotto(0, 6.2, 3.6);
    grottoPlazaLight.position.set(plWorld.x, plWorld.y, plWorld.z);
    this.root.add(grottoPlazaLight);
    this.grottoPointLights.push({ light: grottoPlazaLight, base: 4.8, phase: 1.9 });

    // ========================================================================
    // 6. 10 HIGH-RES 3D CROSSED-PLANE CHRISTMAS PINE TREES & GROTTO PRAYER RAIL
    // ========================================================================
    const treeConfigs = [
      // 4 Christmas Pine Trees flanking the right-side Hang Đá Bêlem (grottoCX = 19.8, grottoCZ = 46.5)
      { x: 18.25, z: 40.85, h: 4.9, faceY: -Math.PI / 2 },
      { x: 18.25, z: 52.15, h: 4.9, faceY: -Math.PI / 2 },
      { x: 19.45, z: 39.35, h: 5.5, faceY: -Math.PI / 2 },
      { x: 19.45, z: 53.45, h: 5.5, faceY: -Math.PI / 2 },
      // 2 Festive Christmas Pine Trees flanking the Left-side Parish Community House ("Nhà Sinh Hoạt Giáo Xứ")
      { x: -14.2, z: 36.4, h: 5.4, faceY: Math.PI / 2 },
      { x: -14.2, z: 56.6, h: 5.4, faceY: Math.PI / 2 },
      // 4 Grand Courtyard Plaza Corner Pine Trees framing the wide expanse
      { x: 23.8, z: 36.2, h: 5.6, faceY: -Math.PI / 4 },
      { x: -23.8, z: 36.2, h: 5.6, faceY: Math.PI / 4 },
      { x: 23.8, z: 64.2, h: 5.6, faceY: -Math.PI / 4 },
      { x: -23.8, z: 64.2, h: 5.6, faceY: Math.PI / 4 }
    ];
    for (const tc of treeConfigs) {
      const treeW = tc.h * 0.64;
      const treeGroup = new THREE.Group();
      treeGroup.position.set(tc.x, tc.h * 0.49, tc.z);
      treeGroup.rotation.y = tc.faceY;

      // 3 intersecting vertical planes (0°, +48°, -48°) for full 3D volume from any viewing angle
      for (const ang of [0, 0.84, -0.84]) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(treeW, tc.h), christmasTreeMat);
        p.rotation.y = ang;
        treeGroup.add(p);
      }
      this.root.add(treeGroup);
    }

    // Grotto Front Low Wooden Fence (wx = 9.25) & 4 Velvet Kneeling Cushions (wx = 8.55, facing +X into Grotto)
    const railLZ = 2.95;
    for (const side of [-1, 1]) {
      const fBar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 4.2), this.mats.gold);
      const fbPos = toWorldGrotto(side * 3.25, 0.72, railLZ);
      fBar.position.set(fbPos.x, fbPos.y, fbPos.z);
      courtyardGroup.add(fBar);
      for (let fx = 1.2; fx <= 5.2; fx += 1.0) {
        const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.76, 8), this.mats.darkWalnut);
        const fpPos = toWorldGrotto(side * fx, 0.38, railLZ);
        fp.position.set(fpPos.x, fpPos.y, fpPos.z);
        courtyardGroup.add(fp);
      }
    }

    const grottoKneelLX = [-2.25, -0.75, 0.75, 2.25];
    grottoKneelLX.forEach((klx) => {
      const kp = toWorldGrotto(klx, 0, 3.65); // wx = 8.55, wz = 41.2 + klx
      const kFrame = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.76), this.mats.gold);
      kFrame.position.set(kp.x, 0.035, kp.z);
      courtyardGroup.add(kFrame);

      const kPad = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 0.68), this.mats.crimsonVelvet);
      kPad.position.set(kp.x, 0.09, kp.z);
      courtyardGroup.add(kPad);

      this.grottoKneelPositions.push({ x: kp.x, y: 0, z: kp.z });
    });

    // 6B. Ornate 3D Grotto Offering & Charity Box (Hòm Công Đức Hang Đá Bêlem — Clickable to Donate)
    const gBoxWorld = toWorldGrotto(1.52, 0, 3.12); // wx = 9.08, wz = 42.72 (right-front of Grotto entrance)
    const gBoxGroup = new THREE.Group();
    gBoxGroup.position.set(gBoxWorld.x, 0, gBoxWorld.z);
    gBoxGroup.rotation.y = grottoRotY - 0.16; // Faces -X into courtyard, angled slightly toward viewer

    const gbPlinthLower = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.68), this.mats.marbleCream);
    gbPlinthLower.position.y = 0.055;
    gbPlinthLower.receiveShadow = true;
    gBoxGroup.add(gbPlinthLower);

    const gbPlinthUpper = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.10, 0.58), this.mats.gold);
    gbPlinthUpper.position.y = 0.16;
    gBoxGroup.add(gbPlinthUpper);

    const gbBody = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.48), this.mats.darkWalnut);
    gbBody.position.y = 0.69;
    gbBody.castShadow = true;
    gbBody.receiveShadow = true;
    gbBody.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbBody);
    this.grottoDonationBoxHitMeshes.push(gbBody);

    const gbCrimsonInset = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.90, 0.44), this.mats.crimsonVelvet);
    gbCrimsonInset.position.y = 0.69;
    gBoxGroup.add(gbCrimsonInset);

    for (const sx of [-0.37, 0.37]) {
      for (const sz of [-0.23, 0.23]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.98, 10), this.mats.gold);
        col.position.set(sx, 0.69, sz);
        gBoxGroup.add(col);
      }
    }

    // Treasure Chest Lid & Golden Coin Slot on Top
    const gbLidBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.12, 0.56), this.mats.gold);
    gbLidBase.position.y = 1.22;
    gbLidBase.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbLidBase);
    this.grottoDonationBoxHitMeshes.push(gbLidBase);

    const gbLidCrown = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.44), this.mats.crimsonVelvet);
    gbLidCrown.position.y = 1.31;
    gBoxGroup.add(gbLidCrown);

    const gbSlotRim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.11), this.mats.brightGold);
    gbSlotRim.position.y = 1.355;
    gBoxGroup.add(gbSlotRim);

    const gbSlotHole = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.03, 0.038),
      new THREE.MeshBasicMaterial({ color: 0x0b0503 })
    );
    gbSlotHole.position.y = 1.362;
    gBoxGroup.add(gbSlotHole);

    // Front Illuminated Plaque ("HÒM CÔNG ĐỨC • BẤM ĐỂ CÔNG ĐỨC")
    const gbPlaqueMat = new THREE.MeshStandardMaterial({
      map: this.textures.grottoDonationBox,
      emissiveMap: this.textures.grottoDonationBox,
      emissive: 0xffdf9a,
      emissiveIntensity: 0.78,
      roughness: 0.28,
      metalness: 0.14
    });
    const gbPlaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.84), gbPlaqueMat);
    gbPlaqueMesh.position.set(0, 0.69, 0.246);
    gbPlaqueMesh.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbPlaqueMesh);
    this.grottoDonationBoxHitMeshes.push(gbPlaqueMesh);

    // Overhead Sign Board & Sacred Cross Crest above the Donation Box
    for (const sx of [-0.34, 0.34]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.42, 8), this.mats.gold);
      post.position.set(sx, 1.46, 0);
      gBoxGroup.add(post);
    }

    const gbSignBacking = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.40, 0.06), this.mats.gold);
    gbSignBacking.position.set(0, 1.66, 0);
    gbSignBacking.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbSignBacking);
    this.grottoDonationBoxHitMeshes.push(gbSignBacking);

    const gbSignMat = new THREE.MeshBasicMaterial({
      map: this.textures.grottoDonationSign,
      side: THREE.DoubleSide
    });
    const gbSignFront = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.36), gbSignMat);
    gbSignFront.position.set(0, 1.66, 0.034);
    gbSignFront.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbSignFront);
    this.grottoDonationBoxHitMeshes.push(gbSignFront);

    const gbCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.045), this.mats.brightGold);
    gbCrossV.position.set(0, 1.98, 0);
    gBoxGroup.add(gbCrossV);

    const gbCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.045), this.mats.brightGold);
    gbCrossH.position.set(0, 2.02, 0);
    gBoxGroup.add(gbCrossH);

    const gbGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe28a,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      })
    );
    gbGlowSprite.scale.set(1.35, 1.35, 1);
    gbGlowSprite.position.set(0, 1.72, 0.08);
    gBoxGroup.add(gbGlowSprite);

    // Padded invisible Raycast Hit-Box for easy 1-tap clicking on mobile & desktop
    const gbHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 2.18, 0.92),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    gbHitBox.position.set(0, 1.09, 0.05);
    gbHitBox.userData.isGrottoDonationBox = true;
    gBoxGroup.add(gbHitBox);
    this.grottoDonationBoxHitMeshes.push(gbHitBox);

    this.root.add(gBoxGroup);
    this.grottoDonationBox = {
      group: gBoxGroup,
      worldX: gBoxWorld.x,
      worldZ: gBoxWorld.z
    };

    // 6C. Monumental Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt") on Left Courtyard
    this.buildParishCommunityHall();

    this.batchStaticGroup(courtyardGroup);

    // ========================================================================
    // 7. TWINKLING & CHASING FAIRY STRING LIGHTS (780+ LED BULBS IN 6 MERGED CHANNELS!)
    // ========================================================================
    const channelDefs = [
      { baseHex: 0xff3b4e, altHex: 0xff94a0 }, // 0: Ruby Red
      { baseHex: 0xffd447, altHex: 0xfff5b8 }, // 1: Warm Gold
      { baseHex: 0x2ef28a, altHex: 0xa6ffd1 }, // 2: Emerald Green
      { baseHex: 0x38c8ff, altHex: 0xb8eeff }, // 3: Bethlehem Sky Blue
      { baseHex: 0xff5ce6, altHex: 0xffbdf5 }, // 4: Festive Magenta
      { baseHex: 0xfff3cc, altHex: 0xffffff }  // 5: Warm Starlight White
    ];
    this.fairyLightChannels = channelDefs.map((cd, idx) => ({
      mat: new THREE.MeshBasicMaterial({ color: cd.baseHex }),
      baseColor: new THREE.Color(cd.baseHex),
      altColor: new THREE.Color(cd.altHex),
      darkColor: new THREE.Color(cd.baseHex).multiplyScalar(0.18),
      phase: idx * ((Math.PI * 2) / 6)
    }));

    const bulbGeoTemplate = new THREE.SphereGeometry(0.068, 6, 5);
    const channelGeoBuckets = [[], [], [], [], [], []];
    let bulbCounter = 0;

    const addFairyBulb = (bx, by, bz, scale = 1.0) => {
      const ch = bulbCounter % 6;
      bulbCounter++;
      const g = bulbGeoTemplate.clone();
      if (scale !== 1.0) g.scale(scale, scale, scale);
      g.translate(bx, by, bz);
      channelGeoBuckets[ch].push(g);
    };

    const addFairyBulbLocal = (lx, ly, lz, scale = 1.0) => {
      const wp = toWorldGrotto(lx, ly, lz);
      addFairyBulb(wp.x, wp.y, wp.z, scale);
    };

    // 7A. Cave Arch Rim, Inner Stable Roof & Crag Fairy Lights (220 bulbs on right-side Grotto)
    for (let i = 0; i <= 72; i++) {
      const u = (i / 72) * 2 - 1;
      const ax = u * 4.95;
      const ay = Math.max(0.55, (1 - u * u * 0.86) * 6.05) + Math.sin(i * 1.7) * 0.12;
      const az = 1.92 - Math.abs(u) * 0.52;
      addFairyBulbLocal(ax, ay, az, 1.15);
    }
    for (let i = 0; i <= 54; i++) {
      const u = (i / 54) * 2 - 1;
      const ax = u * 4.25;
      const ay = Math.max(0.75, (1 - u * u * 0.82) * 5.25);
      const az = 1.35 - Math.abs(u) * 0.42;
      addFairyBulbLocal(ax, ay, az, 1.0);
    }
    // Stable roof eaves & Gloria banner outline bulbs
    for (let i = 0; i <= 32; i++) {
      const u = (i / 32) * 2 - 1;
      addFairyBulbLocal(u * 2.85, 3.65 + (1 - Math.abs(u)) * 0.55, 1.12, 0.95);
      addFairyBulbLocal(u * 2.45, 4.82, 2.16, 0.92);
      addFairyBulbLocal(u * 2.45, 3.64, 2.16, 0.92);
    }
    // Star of Bethlehem chasing ring bulbs
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = i % 2 === 0 ? 1.18 : 0.68;
      addFairyBulbLocal(Math.cos(a) * r, 7.65 + Math.sin(a) * r, 1.62, 1.22);
    }

    // 7B. Spiral Fairy Light Strings wrapped around all 6 Christmas Pine Trees (6 × 42 = 252 bulbs)
    for (const tc of treeConfigs) {
      const turns = 4.5;
      const bulbsPerTree = 42;
      for (let b = 0; b < bulbsPerTree; b++) {
        const t = b / (bulbsPerTree - 1);
        const angle = t * Math.PI * 2 * turns + (tc.x > 0 ? 1.2 : 0);
        const r = (1.36 * (1 - t * 0.82)) * (tc.h / 4.9);
        const y = 0.72 + t * (tc.h * 0.82);
        addFairyBulb(tc.x + Math.cos(angle) * r, y, tc.z + Math.sin(angle) * r, 1.05);
      }
    }

    // 7C. 6 Overhead Courtyard Festoon Fairy Garlands stretching from Cathedral Facade to Grotto & Community House
    const garlandSpans = [
      { x0: 2.2,  y0: 6.6, z0: 33.2, x1: 17.8, y1: 5.4, z1: 43.2 },
      { x0: 6.8,  y0: 6.2, z0: 33.2, x1: 17.8, y1: 5.4, z1: 49.8 },
      { x0: 10.4, y0: 5.8, z0: 33.2, x1: 18.25, y1: 4.8, z1: 40.85 },
      { x0: -2.2, y0: 6.6, z0: 33.2, x1: -13.6, y1: 5.3, z1: 42.5 },
      { x0: -6.8, y0: 6.2, z0: 33.2, x1: -13.6, y1: 5.3, z1: 50.5 },
      { x0: -10.4, y0: 5.8, z0: 33.2, x1: -14.2, y1: 5.0, z1: 36.4 }
    ];
    for (const gs of garlandSpans) {
      const steps = 34;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const gx = gs.x0 + (gs.x1 - gs.x0) * t;
        const gz = gs.z0 + (gs.z1 - gs.z0) * t;
        const sag = Math.sin(t * Math.PI) * 1.05;
        const gy = gs.y0 + (gs.y1 - gs.y0) * t - sag;
        addFairyBulb(gx, gy, gz, 1.12);
      }
    }

    // 7D. Grotto Front Fence & Parish Community House Roof Eaves Fairy Lights
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 16; i++) {
        const flx = side * (1.15 + (i / 16) * 4.2);
        const sag = Math.sin(((i % 4) / 4) * Math.PI) * 0.14;
        addFairyBulbLocal(flx, 0.74 - sag, railLZ + 0.06, 0.9);
      }
    }
    for (let i = 0; i <= 52; i++) {
      const u = (i / 52) * 2 - 1; // -1 .. +1 along Community House roof span (z = 38.0 .. 55.0)
      const hz = 46.5 + u * 8.5;
      const hy = 5.18 + Math.max(0, 1 - Math.abs(u) * 2.15) * 2.25;
      addFairyBulb(-13.55, hy, hz, 1.08);
    }

    // 7E. Twin Gothic Bell Towers, Central Facade Gable & Triple Portal Arch Fairy Lights
    for (let i = 0; i <= 28; i++) {
      const u = (i / 28) * 2 - 1;
      const gx = u * 7.2;
      const gy = 20.55 + (1 - Math.abs(u)) * 5.25;
      addFairyBulb(gx, gy, 33.32, 1.18);
    }
    for (const side of [-1, 1]) {
      const tx = side * 10.45;
      // Bell tower horizontal cornice light bands
      for (const ty of [6.65, 13.85, 20.85, 24.45, 29.35]) {
        for (let i = 0; i <= 12; i++) {
          const bx = tx - 3.1 + (i / 12) * 6.2;
          addFairyBulb(bx, ty, 34.08, 1.15);
        }
      }
      // Bell tower spire light ribs rising to the 39m cross
      for (let r = 0; r < 4; r++) {
        const ang = (r * Math.PI) / 2 + Math.PI / 4;
        for (let s = 0; s <= 10; s++) {
          const t = s / 10;
          const rad = (1 - t) * 2.25;
          addFairyBulb(
            tx + Math.sin(ang) * rad,
            32.45 + t * 6.4,
            31.12 + Math.cos(ang) * rad,
            1.15
          );
        }
      }
    }

    bulbGeoTemplate.dispose();

    // Merge each of the 6 fairy bulb channels into a single draw call!
    for (let ch = 0; ch < 6; ch++) {
      const list = channelGeoBuckets[ch];
      if (!list.length) continue;
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (merged) {
        const mesh = new THREE.Mesh(merged, this.fairyLightChannels[ch].mat);
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        this.root.add(mesh);
      }
    }
  }

  buildCourtyardStoneBenches(courtyardGroup) {
    const benchW = 2.32;
    const benchConfigs = [
      // 6 Grand Avenue Stone Benches flanking the Central Processional Carpet (between the vintage streetlamps)
      { x: -5.4, z: 39.65, rotY: Math.PI / 2 },
      { x: 5.4, z: 39.65, rotY: -Math.PI / 2 },
      { x: -5.4, z: 54.15, rotY: Math.PI / 2 },
      { x: 5.4, z: 54.15, rotY: -Math.PI / 2 },
      { x: -5.4, z: 61.40, rotY: Math.PI / 2 },
      { x: 5.4, z: 61.40, rotY: -Math.PI / 2 },
      // 2 Stone Benches on the Right Courtyard near Hang Đá Bêlem
      { x: 10.8, z: 40.20, rotY: 0 },
      { x: 10.8, z: 52.80, rotY: Math.PI },
      // 2 Stone Benches on the Left Courtyard near Nhà Sinh Hoạt Giáo Xứ
      { x: -10.8, z: 40.20, rotY: 0 },
      { x: -10.8, z: 52.80, rotY: Math.PI }
    ];

    this.courtyardBenchConfigs = benchConfigs;
    const hitBoxMat = new THREE.MeshBasicMaterial({ visible: false });

    benchConfigs.forEach((bc, bIdx) => {
      const bg = new THREE.Group();
      bg.position.set(bc.x, 0, bc.z);
      bg.rotation.y = bc.rotY;

      // 1. Stepped Limestone Pedestal Base Plinths & Carved Scroll Legs (Left, Center, Right)
      for (const legX of [-0.94, 0, 0.94]) {
        const footPlinth = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.08, 0.62),
          this.mats.stoneWarm
        );
        footPlinth.position.set(legX, 0.04, -0.02);
        bg.add(footPlinth);

        const legPed = new THREE.Mesh(
          new THREE.BoxGeometry(0.20, 0.34, 0.50),
          this.mats.stoneLight
        );
        legPed.position.set(legX, 0.24, -0.02);
        legPed.castShadow = true;
        legPed.receiveShadow = true;
        bg.add(legPed);

        const legGoldTrim = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.035, 0.54),
          this.mats.gold
        );
        legGoldTrim.position.set(legX, 0.39, -0.02);
        bg.add(legGoldTrim);
      }

      // 2. Thick Polished Cream-Marble Seat Slab + Rose-Granite Inlay Panel & Bullnose Front Edge
      const seatSlab = new THREE.Mesh(
        new THREE.BoxGeometry(benchW, 0.085, 0.54),
        this.mats.marbleCream
      );
      seatSlab.position.set(0, 0.435, 0.01);
      seatSlab.castShadow = true;
      seatSlab.receiveShadow = true;
      bg.add(seatSlab);

      const seatInlay = new THREE.Mesh(
        new THREE.BoxGeometry(benchW - 0.18, 0.02, 0.40),
        this.mats.marbleRose
      );
      seatInlay.position.set(0, 0.48, 0.02);
      bg.add(seatInlay);

      const frontBullnose = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, benchW + 0.02, 10),
        this.mats.marbleCream
      );
      frontBullnose.rotation.z = Math.PI / 2;
      frontBullnose.position.set(0, 0.435, 0.28);
      bg.add(frontBullnose);

      // 3. Sculpted Stone Armrests with Golden Finial Spheres on Both Ends
      for (const armSide of [-1, 1]) {
        const ax = armSide * (benchW * 0.5 - 0.08);
        const armPost = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.22, 0.14),
          this.mats.stoneLight
        );
        armPost.position.set(ax, 0.56, 0.19);
        bg.add(armPost);

        const armBar = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.07, 0.54),
          this.mats.marbleCream
        );
        armBar.position.set(ax, 0.66, 0.01);
        armBar.castShadow = true;
        bg.add(armBar);

        const armFinial = new THREE.Mesh(
          new THREE.SphereGeometry(0.068, 10, 8),
          this.mats.gold
        );
        armFinial.position.set(ax, 0.72, 0.22);
        bg.add(armFinial);
      }

      // 4. Polished Marble Backrest (on local -Z so seated parishioners face local +Z)
      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(benchW - 0.04, 0.52, 0.09),
        this.mats.marbleCream
      );
      backrest.position.set(0, 0.72, -0.22);
      backrest.rotation.x = -0.09;
      backrest.castShadow = true;
      backrest.receiveShadow = true;
      bg.add(backrest);

      const backInlay = new THREE.Mesh(
        new THREE.BoxGeometry(benchW - 0.30, 0.36, 0.025),
        this.mats.marbleRose
      );
      backInlay.position.set(0, 0.72, -0.172);
      backInlay.rotation.x = -0.09;
      bg.add(backInlay);

      const backTopGold = new THREE.Mesh(
        new THREE.BoxGeometry(benchW + 0.04, 0.045, 0.11),
        this.mats.gold
      );
      backTopGold.position.set(0, 0.99, -0.245);
      bg.add(backTopGold);

      // Central Embossed Golden Cross Medallion on the Stone Bench Backrest
      const crossV = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.22, 0.025),
        this.mats.brightGold
      );
      crossV.position.set(0, 0.74, -0.155);
      crossV.rotation.x = -0.09;
      bg.add(crossV);

      const crossH = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.04, 0.025),
        this.mats.brightGold
      );
      crossH.position.set(0, 0.77, -0.158);
      crossH.rotation.x = -0.09;
      bg.add(crossH);

      courtyardGroup.add(bg);

      // Padded invisible Raycast Hit-Box for 1-click sitting on mobile & desktop
      const hitBox = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.25, 0.92), hitBoxMat);
      hitBox.position.set(bc.x, 0.62, bc.z);
      hitBox.rotation.y = bc.rotY;
      hitBox.userData.isCourtyardBench = true;
      hitBox.userData.benchIndex = bIdx;
      this.root.add(hitBox);
      this.courtyardBenchHitMeshes.push(hitBox);

      // 3 Seat Positions per Stone Bench (Left, Center, Right)
      const cosR = Math.cos(bc.rotY);
      const sinR = Math.sin(bc.rotY);
      for (const lx of [-0.68, 0, 0.68]) {
        const lz = 0.05;
        const aisleLZ = 0.68;
        const wx = bc.x + lx * cosR + lz * sinR;
        const wz = bc.z - lx * sinR + lz * cosR;
        const ax = bc.x + lx * cosR + aisleLZ * sinR;
        const az = bc.z - lx * sinR + aisleLZ * cosR;
        this.courtyardBenchSeats.push({
          seatIndex: this.courtyardBenchSeats.length,
          benchIndex: bIdx,
          x: wx,
          y: 0,
          z: wz,
          rotY: bc.rotY,
          aisleX: ax,
          aisleZ: az
        });
      }
    });
  }

  // ==========================================================================
  // 5B. MONUMENTAL 3D PARISH COMMUNITY HOUSE ("NHÀ SINH HOẠT GIÁO XỨ — BỨC TƯỜNG VIỆC TỐT")
  //     A full-fledged, walkable 16.8m × 11.4m 3D Parish House on the Left Courtyard
  //     (hallCX = -19.8, hallCZ = 46.5, facing +X into the Grand Courtyard Plaza)
  // ==========================================================================
  buildParishCommunityHall() {
    const hallCX = -19.8;
    const hallCZ = 46.5;
    const hallRotY = Math.PI / 2; // Local +Z faces World +X (wx = hallCX + lz, wz = hallCZ - lx)

    const hallGroup = new THREE.Group();
    hallGroup.position.set(hallCX, 0, hallCZ);
    hallGroup.rotation.y = hallRotY;
    this.root.add(hallGroup);

    const terracottaRoofMat = new THREE.MeshStandardMaterial({
      color: 0x9b3526,
      emissive: 0x2d0c06,
      emissiveIntensity: 0.24,
      roughness: 0.58,
      metalness: 0.08
    });
    const galleryPanelMat = new THREE.MeshStandardMaterial({
      map: this.textures.wood,
      color: 0x4c2b17,
      roughness: 0.40,
      metalness: 0.08
    });
    const warmPlasterMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneAshlar,
      color: 0xf6ebd8,
      emissive: 0x2d2011,
      emissiveIntensity: 0.20,
      roughness: 0.62
    });
    const brickDadoMat = new THREE.MeshStandardMaterial({
      map: this.textures.brickWall,
      color: 0x8e4232,
      emissive: 0x220c07,
      emissiveIntensity: 0.16,
      roughness: 0.72
    });
    const shutterGreenMat = new THREE.MeshStandardMaterial({
      color: 0x1e4d38,
      emissive: 0x091c13,
      emissiveIntensity: 0.20,
      roughness: 0.52,
      metalness: 0.08
    });
    const warmWindowGlassMat = new THREE.MeshStandardMaterial({
      map: this.textures.glassAmber,
      color: 0xffe8b0,
      emissive: 0xffb84a,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.10
    });

    // ------------------------------------------------------------------------
    // 1. RAISED STONE FOUNDATION, POLISHED INDOOR FLOOR & COVERED FRONT PORCH
    //    Width: 16.8m (lx ∈ [-8.4, +8.4], wz ∈ [38.1, 54.9])
    //    Depth: 11.4m (lz ∈ [-5.2, +6.2], wx ∈ [-25.0, -13.6])
    // ------------------------------------------------------------------------
    const foundationBase = new THREE.Mesh(
      new THREE.BoxGeometry(16.8, 0.22, 11.4),
      this.mats.stoneWarm
    );
    foundationBase.position.set(0, 0.11, 0.50);
    foundationBase.receiveShadow = true;
    hallGroup.add(foundationBase);

    const indoorMarbleFloor = new THREE.Mesh(
      new THREE.BoxGeometry(16.48, 0.04, 11.08),
      this.mats.marbleCream
    );
    indoorMarbleFloor.position.set(0, 0.23, 0.50);
    indoorMarbleFloor.receiveShadow = true;
    hallGroup.add(indoorMarbleFloor);

    const foundationGoldRim = new THREE.Mesh(
      new THREE.BoxGeometry(16.88, 0.045, 11.48),
      this.mats.gold
    );
    foundationGoldRim.position.set(0, 0.21, 0.50);
    hallGroup.add(foundationGoldRim);

    // Indoor & Porch Red Carpet Runner leading straight from steps to the Good Deeds Wall
    const hallRunnerMat = new THREE.MeshStandardMaterial({
      map: this.textures.redCarpet,
      roughness: 0.74,
      metalness: 0.05
    });
    const hallRunner = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 10.2), hallRunnerMat);
    hallRunner.rotation.x = -Math.PI / 2;
    hallRunner.position.set(0, 0.254, 1.0);
    hallRunner.receiveShadow = true;
    hallGroup.add(hallRunner);

    for (const rSide of [-1.72, 1.72]) {
      const rTrim = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 10.2), this.mats.gold);
      rTrim.position.set(rSide, 0.256, 1.0);
      hallGroup.add(rTrim);
    }

    // Two-tier Grand Front Stone Steps (lz = +6.2..+7.0, wx = -13.6..-12.8)
    const stepUpper = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.16, 0.48), this.mats.marbleCream);
    stepUpper.position.set(0, 0.08, 6.44);
    stepUpper.receiveShadow = true;
    hallGroup.add(stepUpper);

    const stepLower = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.09, 0.48), this.mats.marbleCream);
    stepLower.position.set(0, 0.045, 6.86);
    stepLower.receiveShadow = true;
    hallGroup.add(stepLower);

    const stepGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(7.66, 0.03, 0.92), this.mats.gold);
    stepGoldTrim.position.set(0, 0.09, 6.65);
    hallGroup.add(stepGoldTrim);

    // ------------------------------------------------------------------------
    // 2. FOUR FULL ENCLOSED EXTERIOR HOUSE WALLS (4.86m tall, y = 0.24..5.10m)
    //    Main House Room occupies lx ∈ [-8.2, +8.2], lz ∈ [-5.0, +4.0]
    // ------------------------------------------------------------------------
    // 2A. Solid Rear Exterior Wall (lz = -5.0, wx = -24.8)
    const backWallCore = new THREE.Mesh(new THREE.BoxGeometry(16.4, 4.86, 0.42), warmPlasterMat);
    backWallCore.position.set(0, 2.67, -5.0);
    backWallCore.castShadow = true;
    backWallCore.receiveShadow = true;
    hallGroup.add(backWallCore);

    const backWallDado = new THREE.Mesh(new THREE.BoxGeometry(16.48, 1.15, 0.46), brickDadoMat);
    backWallDado.position.set(0, 0.82, -5.0);
    hallGroup.add(backWallDado);

    // 2B. Left & Right Enclosed Side Walls (lx = ±8.05, lz ∈ [-5.0, +4.0]) + Windows + Triangular Gables
    for (const side of [-1, 1]) {
      const sideX = side * 8.05;
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 4.86, 9.2), warmPlasterMat);
      sideWall.position.set(sideX, 2.67, -0.50);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      hallGroup.add(sideWall);

      const sideDado = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 9.28), brickDadoMat);
      sideDado.position.set(sideX, 0.82, -0.50);
      hallGroup.add(sideDado);

      const sideDadoCap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 9.32), this.mats.gold);
      sideDadoCap.position.set(sideX, 1.41, -0.50);
      hallGroup.add(sideDadoCap);

      // Solid Stepped/Sloped Triangular Masonry Gable Wall ("Tường Thu Hồi") up to Roof Peak (y = 8.35m)
      const gableTiers = 7;
      for (let t = 0; t < gableTiers; t++) {
        const frac = t / gableTiers;
        const nextFrac = (t + 1) / gableTiers;
        const tierH = (3.25 / gableTiers) + 0.04;
        const tierY = 5.10 + (frac + nextFrac) * 0.5 * 3.25;
        const tierDepth = Math.max(0.8, 11.2 * (1 - frac * 0.90));
        const tierCenterZ = -0.50 * frac + 0.35 * (1 - frac);
        const gableBlock = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, tierH, tierDepth),
          warmPlasterMat
        );
        gableBlock.position.set(sideX, tierY, tierCenterZ);
        gableBlock.castShadow = true;
        hallGroup.add(gableBlock);
      }

      // 2 Arched Glowing Windows + Wooden Shutters on each Side Wall (lz = -2.2 and lz = +1.2)
      for (const wz of [-2.2, 1.2]) {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.92, 1.36), this.mats.darkWalnut);
        winFrame.position.set(sideX, 2.85, wz);
        hallGroup.add(winFrame);

        const winGlass = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.72, 1.16), warmWindowGlassMat);
        winGlass.position.set(sideX, 2.85, wz);
        hallGroup.add(winGlass);

        const winSill = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 1.54), this.mats.gold);
        winSill.position.set(sideX, 1.84, wz);
        hallGroup.add(winSill);

        for (const shSide of [-0.78, 0.78]) {
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.84, 0.34), shutterGreenMat);
          shutter.position.set(sideX, 2.85, wz + shSide);
          hallGroup.add(shutter);
        }
      }
    }

    // 2C. Front Facade Wall (lz = +4.0, wx = -15.8) with Wide 5.2m Open Central Entrance Doorway!
    for (const side of [-1, 1]) {
      // Left Wing (lx ∈ [-8.2, -2.6]) & Right Wing (lx ∈ [+2.6, +8.2]), each 5.6m wide
      const wingCenterX = side * 5.40;
      const frontWing = new THREE.Mesh(new THREE.BoxGeometry(5.60, 4.86, 0.38), warmPlasterMat);
      frontWing.position.set(wingCenterX, 2.67, 4.0);
      frontWing.castShadow = true;
      frontWing.receiveShadow = true;
      hallGroup.add(frontWing);

      const frontWingDado = new THREE.Mesh(new THREE.BoxGeometry(5.64, 1.15, 0.42), brickDadoMat);
      frontWingDado.position.set(wingCenterX, 0.82, 4.0);
      hallGroup.add(frontWingDado);

      const frontWingRail = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.09, 0.45), this.mats.gold);
      frontWingRail.position.set(wingCenterX, 1.41, 4.0);
      hallGroup.add(frontWingRail);

      // Front Facade Window on each wing (lx = ±5.45) with Open Wooden Shutters & Flower Box
      const fWinX = side * 5.45;
      const fWinFrame = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.02, 0.44), this.mats.darkWalnut);
      fWinFrame.position.set(fWinX, 2.88, 4.0);
      hallGroup.add(fWinFrame);

      const fWinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.40, 1.80, 0.46), warmWindowGlassMat);
      fWinGlass.position.set(fWinX, 2.88, 4.0);
      hallGroup.add(fWinGlass);

      const fWinArch = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 0.48), this.mats.gold);
      fWinArch.position.set(fWinX, 3.94, 4.0);
      hallGroup.add(fWinArch);

      const fWinSill = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 0.56), this.mats.stoneLight);
      fWinSill.position.set(fWinX, 1.80, 4.08);
      hallGroup.add(fWinSill);

      for (const shSide of [-0.98, 0.98]) {
        const fShutter = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.94, 0.44), shutterGreenMat);
        fShutter.position.set(fWinX + shSide, 2.88, 4.02);
        hallGroup.add(fShutter);
      }
    }

    // Over-door Lintel Wall & Transom Window above the 5.2m Wide Central Doorway (lx ∈ [-2.6, +2.6], y = 4.15..5.10)
    const doorHeaderWall = new THREE.Mesh(new THREE.BoxGeometry(5.28, 0.96, 0.38), warmPlasterMat);
    doorHeaderWall.position.set(0, 4.62, 4.0);
    hallGroup.add(doorHeaderWall);

    const doorLintelBeam = new THREE.Mesh(new THREE.BoxGeometry(5.56, 0.18, 0.48), this.mats.gold);
    doorLintelBeam.position.set(0, 4.12, 4.0);
    hallGroup.add(doorLintelBeam);

    // Ornate Door Jambs & 2 Tall Carved Double Doors Swung Wide Open (inviting players to walk right inside!)
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.92, 0.48), this.mats.darkWalnut);
      jamb.position.set(side * 2.58, 2.18, 4.0);
      hallGroup.add(jamb);

      const jambGold = new THREE.Mesh(new THREE.BoxGeometry(0.10, 3.92, 0.52), this.mats.gold);
      jambGold.position.set(side * 2.48, 2.18, 4.0);
      hallGroup.add(jambGold);

      // Open wooden door leaf pivoted at (side * 2.45, lz = 4.0) swung open toward the porch
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3.76, 0.10), this.mats.darkWalnut);
      doorLeaf.position.set(side * 2.72, 2.12, 4.66);
      doorLeaf.rotation.y = side * 1.22;
      doorLeaf.castShadow = true;
      doorLeaf.userData.isCommunityHall = true;
      hallGroup.add(doorLeaf);
      this.communityHallHitMeshes.push(doorLeaf);

      const doorGlassInset = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.65, 0.12), warmWindowGlassMat);
      doorGlassInset.position.set(side * 2.72, 2.68, 4.66);
      doorGlassInset.rotation.y = side * 1.22;
      hallGroup.add(doorGlassInset);
    }

    // ------------------------------------------------------------------------
    // 3. COVERED FRONT PORCH COLONNADE ("HIÊN NHÀ", lz = +5.95, wx = -13.85)
    // ------------------------------------------------------------------------
    for (const side of [-1, 1]) {
      // Side porch railings (lx = ±8.05, lz ∈ [4.0, 5.95])
      const porchSideRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.96, 1.95), warmPlasterMat);
      porchSideRail.position.set(side * 8.05, 0.72, 4.98);
      hallGroup.add(porchSideRail);

      const porchSideCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 2.02), this.mats.gold);
      porchSideCap.position.set(side * 8.05, 1.24, 4.98);
      hallGroup.add(porchSideCap);

      // Front porch side balustrade between outer column (±7.95) and portal column (±3.35)
      const porchFrontBalustrade = new THREE.Mesh(new THREE.BoxGeometry(4.40, 0.88, 0.26), warmPlasterMat);
      porchFrontBalustrade.position.set(side * 5.65, 0.68, 5.95);
      hallGroup.add(porchFrontBalustrade);

      const porchFrontCap = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.09, 0.34), this.mats.gold);
      porchFrontCap.position.set(side * 5.65, 1.16, 5.95);
      hallGroup.add(porchFrontCap);
    }

    const porchPillarXs = [-7.95, -3.35, 3.35, 7.95];
    for (const px of porchPillarXs) {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.52), this.mats.gold);
      pBase.position.set(px, 0.45, 5.95);
      hallGroup.add(pBase);

      const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 4.28, 14), this.mats.marbleCream);
      pShaft.position.set(px, 2.76, 5.95);
      pShaft.castShadow = true;
      hallGroup.add(pShaft);

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.56), this.mats.gold);
      pCap.position.set(px, 4.96, 5.95);
      hallGroup.add(pCap);
    }

    // ------------------------------------------------------------------------
    // 4. FULL PITCHED TERRACOTTA TILE ROOF & FRONT GABLE PEDIMENT + GOLDEN CROSS
    // ------------------------------------------------------------------------
    const roofEaveBeam = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.28, 11.8), this.mats.darkWalnut);
    roofEaveBeam.position.set(0, 5.14, 0.50);
    hallGroup.add(roofEaveBeam);

    const roofGoldCornice = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.12, 12.0), this.mats.gold);
    roofGoldCornice.position.set(0, 5.30, 0.50);
    hallGroup.add(roofGoldCornice);

    // Front & Back Pitched Terracotta Roof Slopes meeting at Ridge (lz = +0.50, y = 8.38m)
    for (const zSlopeSide of [-1, 1]) {
      const slopeMesh = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.22, 6.85), terracottaRoofMat);
      slopeMesh.position.set(0, 6.82, 0.50 + zSlopeSide * 3.02);
      slopeMesh.rotation.x = zSlopeSide * 0.48;
      slopeMesh.castShadow = true;
      slopeMesh.receiveShadow = true;
      hallGroup.add(slopeMesh);

      // Gold bargeboards on left & right gable edges
      for (const xEdge of [-8.72, 8.72]) {
        const barge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 6.92), this.mats.gold);
        barge.position.set(xEdge, 6.84, 0.50 + zSlopeSide * 3.02);
        barge.rotation.x = zSlopeSide * 0.48;
        hallGroup.add(barge);
      }
    }

    const mainRidgeBeam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.30, 0.36), this.mats.gold);
    mainRidgeBeam.position.set(0, 8.38, 0.50);
    hallGroup.add(mainRidgeBeam);

    // Front Porch Gable Pediment & Golden Cross above the Entrance (lz = +6.05)
    const frontPedimentBacking = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 2.25, 0.32),
      warmPlasterMat
    );
    frontPedimentBacking.position.set(0, 6.32, 5.95);
    hallGroup.add(frontPedimentBacking);

    for (const side of [-1, 1]) {
      const pedSlope = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.22, 1.45), terracottaRoofMat);
      pedSlope.position.set(side * 2.05, 7.12, 5.98);
      pedSlope.rotation.z = -side * 0.38;
      hallGroup.add(pedSlope);

      const pedGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.12, 0.18), this.mats.gold);
      pedGoldTrim.position.set(side * 2.05, 7.18, 6.64);
      pedGoldTrim.rotation.z = -side * 0.38;
      hallGroup.add(pedGoldTrim);
    }

    // Golden Cross at the Community House Front Roof Apex
    const hCrossPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.30, 0.56), this.mats.brightGold);
    hCrossPedestal.position.set(0, 8.12, 6.18);
    hallGroup.add(hCrossPedestal);

    const hCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.28, 0.14), this.mats.brightGold);
    hCrossV.position.set(0, 8.86, 6.18);
    hallGroup.add(hCrossV);

    const hCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.14), this.mats.brightGold);
    hCrossH.position.set(0, 9.02, 6.18);
    hallGroup.add(hCrossH);

    const hallCrossHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe494,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.90,
        depthWrite: false
      })
    );
    hallCrossHalo.scale.set(3.1, 3.1, 1);
    hallCrossHalo.position.set(0, 8.90, 6.22);
    hallGroup.add(hallCrossHalo);

    // ------------------------------------------------------------------------
    // 5. GRAND FRONT FACADE SIGNBOARD & FRONT ENTRANCE CLICK-TO-SHARE CTA PLAQUE
    // ------------------------------------------------------------------------
    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(6.96, 1.56, 0.14), this.mats.gold);
    signBacking.position.set(0, 6.28, 6.18);
    signBacking.userData.isCommunityHall = true;
    hallGroup.add(signBacking);
    this.communityHallHitMeshes.push(signBacking);

    const signMat = new THREE.MeshStandardMaterial({
      map: this.textures.communityHallSign,
      emissiveMap: this.textures.communityHallSign,
      emissive: 0xffe6a3,
      emissiveIntensity: 0.82,
      roughness: 0.24,
      metalness: 0.12
    });
    const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.80, 1.42), signMat);
    signPlane.position.set(0, 6.28, 6.26);
    signPlane.userData.isCommunityHall = true;
    hallGroup.add(signPlane);
    this.communityHallHitMeshes.push(signPlane);

    // Prominent Click-to-Share CTA Banner right above the Front Porch Entrance ("➕ BẤM VÀO TƯỜNG ĐỂ ĐĂNG ẢNH...")
    const shareCtaMat = new THREE.MeshStandardMaterial({
      map: this.textures.communityWallShareCta,
      emissiveMap: this.textures.communityWallShareCta,
      emissive: 0xd8ffe8,
      emissiveIntensity: 0.85,
      roughness: 0.76,
      metalness: 0.02
    });
    const frontCtaBacking = new THREE.Mesh(new THREE.BoxGeometry(6.88, 0.78, 0.10), this.mats.gold);
    frontCtaBacking.position.set(0, 4.92, 6.16);
    frontCtaBacking.userData.isCommunityHall = true;
    hallGroup.add(frontCtaBacking);
    this.communityHallHitMeshes.push(frontCtaBacking);

    const frontCtaPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.72, 0.70), shareCtaMat);
    frontCtaPlane.position.set(0, 4.92, 6.22);
    frontCtaPlane.userData.isCommunityHall = true;
    hallGroup.add(frontCtaPlane);
    this.communityHallHitMeshes.push(frontCtaPlane);

    // ------------------------------------------------------------------------
    // 6. COZY INTERIOR FURNISHINGS (WOODEN BENCHES, CEILING BEAMS & CHANDELIERS)
    // ------------------------------------------------------------------------
    for (const side of [-1, 1]) {
      // Interior wooden parish bench along the left/right side walls (lx = ±6.85, lz = -0.6)
      const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 4.4), this.mats.darkWalnut);
      benchSeat.position.set(side * 6.85, 0.68, -0.6);
      hallGroup.add(benchSeat);

      const benchBack = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.56, 4.4), this.mats.darkWalnut);
      benchBack.position.set(side * 7.14, 0.98, -0.6);
      hallGroup.add(benchBack);

      for (const bz of [-2.4, 0.0, 1.2]) {
        const bLeg = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.12), this.mats.gold);
        bLeg.position.set(side * 6.85, 0.46, bz);
        hallGroup.add(bLeg);
      }

      // Warm Interior Brass Chandelier hanging at (lx = ±3.8, ly = 4.35, lz = -0.5)
      const chandRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8), this.mats.gold);
      chandRod.position.set(side * 3.8, 4.65, -0.5);
      hallGroup.add(chandRod);

      const chandRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 20), this.mats.brightGold);
      chandRing.rotation.x = Math.PI / 2;
      chandRing.position.set(side * 3.8, 4.10, -0.5);
      hallGroup.add(chandRing);
    }

    // ------------------------------------------------------------------------
    // 7. MONUMENTAL 14.8m WIDE "BỨC TƯỜNG VIỆC TỐT" ON THE INTERIOR BACK WALL
    //    Located at lz = -4.68 (wx = -24.48), visible both through the 5.2m open
    //    front doorway and up close when walking inside the house!
    // ------------------------------------------------------------------------
    const wallZ = -4.68;
    const galleryWallBoard = new THREE.Mesh(
      new THREE.BoxGeometry(14.8, 4.96, 0.10),
      galleryPanelMat
    );
    galleryWallBoard.position.set(0, 2.60, wallZ);
    galleryWallBoard.receiveShadow = true;
    galleryWallBoard.userData.isCommunityHall = true;
    hallGroup.add(galleryWallBoard);
    this.communityHallHitMeshes.push(galleryWallBoard);

    for (const py of [0.12, 5.06]) {
      const wallRail = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.10, 0.16), this.mats.gold);
      wallRail.position.set(0, py, wallZ + 0.02);
      hallGroup.add(wallRail);
    }

    for (const px of [-7.35, -2.35, 2.35, 7.35]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.96, 0.14), this.mats.gold);
      pilaster.position.set(px, 2.60, wallZ + 0.03);
      hallGroup.add(pilaster);
    }

    // Top Header Banner ("🌱 BỨC TƯỜNG VIỆC TỐT — GƯƠNG SÁNG GIÁO XỨ 🌱")
    const bannerFrame = new THREE.Mesh(new THREE.BoxGeometry(9.76, 0.80, 0.08), this.mats.gold);
    bannerFrame.position.set(0, 4.62, wallZ + 0.06);
    bannerFrame.userData.isCommunityHall = true;
    hallGroup.add(bannerFrame);
    this.communityHallHitMeshes.push(bannerFrame);

    const bannerMat = new THREE.MeshStandardMaterial({
      map: this.textures.communityWallBanner,
      emissiveMap: this.textures.communityWallBanner,
      emissive: 0xffe59e,
      emissiveIntensity: 0.86,
      roughness: 0.76,
      metalness: 0.02
    });
    const bannerPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.60, 0.70), bannerMat);
    bannerPlane.position.set(0, 4.62, wallZ + 0.105);
    bannerPlane.userData.isCommunityHall = true;
    hallGroup.add(bannerPlane);
    this.communityHallHitMeshes.push(bannerPlane);

    // Bottom Wall Click-to-Share CTA Plaque ("➕ BẤM VÀO TƯỜNG ĐỂ ĐĂNG ẢNH & CÂU CHUYỆN VIỆC TỐT")
    const wallCtaFrame = new THREE.Mesh(new THREE.BoxGeometry(8.36, 0.64, 0.08), this.mats.gold);
    wallCtaFrame.position.set(0, 0.46, wallZ + 0.06);
    wallCtaFrame.userData.isCommunityHall = true;
    hallGroup.add(wallCtaFrame);
    this.communityHallHitMeshes.push(wallCtaFrame);

    const wallCtaPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.20, 0.56), shareCtaMat);
    wallCtaPlane.position.set(0, 0.46, wallZ + 0.105);
    wallCtaPlane.userData.isCommunityHall = true;
    hallGroup.add(wallCtaPlane);
    this.communityHallHitMeshes.push(wallCtaPlane);

    // 8. 6 Giant 3D Framed Photo + Story Display Panels on the Good Deeds Wall (2 rows × 3 columns, exact 1400x600 = 2.333:1 aspect ratio)
    const rowLY = [3.36, 1.62];
    const colLX = [-4.58, 0.0, 4.58]; // Left, Center (framed in doorway), Right
    this.communityHallFrames = [];

    for (let r = 0; r < rowLY.length; r++) {
      for (let c = 0; c < colLX.length; c++) {
        const slotIndex = r * 3 + c;
        const fx = colLX[c];
        const fy = rowLY[r];

        const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(3.64, 1.64, 0.08), this.mats.gold);
        outerFrame.position.set(fx, fy, wallZ + 0.06);
        outerFrame.castShadow = true;
        outerFrame.userData.isCommunityHall = true;
        outerFrame.userData.goodDeedSlotIndex = slotIndex;
        hallGroup.add(outerFrame);
        this.communityHallHitMeshes.push(outerFrame);

        const innerBevel = new THREE.Mesh(new THREE.BoxGeometry(3.48, 1.52, 0.09), this.mats.darkWalnut);
        innerBevel.position.set(fx, fy, wallZ + 0.07);
        innerBevel.userData.isCommunityHall = true;
        innerBevel.userData.goodDeedSlotIndex = slotIndex;
        hallGroup.add(innerBevel);
        this.communityHallHitMeshes.push(innerBevel);

        // Brass Gallery Picture Lamp above each frame
        const lampArm = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.05, 0.18), this.mats.brightGold);
        lampArm.position.set(fx, fy + 0.85, wallZ + 0.14);
        hallGroup.add(lampArm);

        const { canvas, texture } = createGoodDeedWallFrameTexture(slotIndex);
        const frameMat = new THREE.MeshStandardMaterial({
          map: texture,
          emissiveMap: texture,
          emissive: 0xfff5e0,
          emissiveIntensity: 0.88,
          roughness: 0.78,
          metalness: 0.02
        });
        const framePlane = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 1.44), frameMat);
        framePlane.position.set(fx, fy, wallZ + 0.12);
        framePlane.userData.isCommunityHall = true;
        framePlane.userData.goodDeedSlotIndex = slotIndex;
        hallGroup.add(framePlane);
        this.communityHallHitMeshes.push(framePlane);

        this.communityHallFrames.push({
          slotIndex,
          canvas,
          texture,
          mat: frameMat,
          mesh: framePlane,
          item: null,
          lastSig: `empty:${slotIndex}`
        });
      }
    }

    // 9. Padded Raycast Hit-Box right along the Good Deeds Wall so clicking anywhere on the wall opens the modal
    const hallWallHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(15.0, 5.0, 0.36),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hallWallHitBox.position.set(0, 2.60, wallZ - 0.04);
    hallWallHitBox.userData.isCommunityHall = true;
    hallGroup.add(hallWallHitBox);
    this.communityHallHitMeshes.push(hallWallHitBox);

    // Freeze local matrices on all static Community House meshes so per-frame scene traversal is near-zero cost
    hallGroup.updateMatrixWorld(true);
    hallGroup.traverse((child) => {
      if (child !== hallGroup && child.isMesh) {
        child.matrixAutoUpdate = false;
        child.updateMatrix();
      }
    });
    hallGroup.matrixAutoUpdate = false;
    hallGroup.updateMatrix();

    // 10. Decorative Porch & Interior Flower Urns + Warm Interior & Porch Illumination
    this.buildFlowerBouquet(hallCX + 6.25, 0, hallCZ - 3.95, 1.12);
    this.buildFlowerBouquet(hallCX + 6.25, 0, hallCZ + 3.95, 1.12);
    this.buildFlowerBouquet(hallCX - 3.85, 0.24, hallCZ - 6.85, 0.98);
    this.buildFlowerBouquet(hallCX - 3.85, 0.24, hallCZ + 6.85, 0.98);

    const hallInteriorLight = new THREE.PointLight(0xffe19c, 3.6, 26, 1.2);
    hallInteriorLight.position.set(hallCX + 0.8, 4.45, hallCZ);
    this.root.add(hallInteriorLight);
    this.grottoPointLights.push({ light: hallInteriorLight, base: 3.6, phase: 1.1 });

    const hallPorchLight = new THREE.PointLight(0xffdf96, 4.8, 22, 1.15);
    hallPorchLight.position.set(hallCX + 5.2, 4.45, hallCZ);
    this.root.add(hallPorchLight);
    this.grottoPointLights.push({ light: hallPorchLight, base: 4.8, phase: 2.3 });

    this.communityHall = {
      group: hallGroup,
      worldX: hallCX,
      worldZ: hallCZ
    };
  }

  updateCommunityHallWall(items = []) {
    if (!this.communityHallFrames || !this.communityHallFrames.length) return;
    const safeItems = Array.isArray(items) ? items : [];

    for (let i = 0; i < this.communityHallFrames.length; i++) {
      const slot = this.communityHallFrames[i];
      const item = safeItems[i] || null;
      slot.item = item;
      const sig = item
        ? `${item.id}:${item.authorName}:${item.story}:${item.imageUrl}:${item.approvedAt || ''}`
        : `empty:${i}`;

      if (slot.lastSig === sig) continue;
      slot.lastSig = sig;

      if (!item || !item.imageUrl) {
        renderGoodDeedWallFrameCanvas(slot.canvas, {
          item: null,
          slotIndex: i,
          loadedImg: null
        });
        slot.texture.needsUpdate = true;
        continue;
      }

      const cached = this._goodDeedImageCache.get(item.imageUrl);
      if (cached && cached.complete && cached.naturalWidth > 0) {
        renderGoodDeedWallFrameCanvas(slot.canvas, {
          item,
          slotIndex: i,
          loadedImg: cached
        });
        slot.texture.needsUpdate = true;
        continue;
      }

      // Render story + placeholder first while image loads asynchronously
      renderGoodDeedWallFrameCanvas(slot.canvas, {
        item,
        slotIndex: i,
        loadedImg: null
      });
      slot.texture.needsUpdate = true;

      if (typeof Image !== 'undefined') {
        const img = new Image();
        img.decoding = 'async';
        img.crossOrigin = 'anonymous';
        const expectedSig = sig;
        img.onload = () => {
          this._goodDeedImageCache.set(item.imageUrl, img);
          if (slot.lastSig === expectedSig) {
            renderGoodDeedWallFrameCanvas(slot.canvas, {
              item,
              slotIndex: i,
              loadedImg: img
            });
            slot.texture.needsUpdate = true;
          }
        };
        img.src = item.imageUrl;
      }
    }
  }

  // ==========================================================================
  // 6. 5-STEP SANCTUARY, 4-COLUMN GOLDEN BALDACHIN, HIGH ALTAR & APSE
  // ==========================================================================
  buildSanctuaryBaldachinAndHighAltar() {
    const carpetMat = new THREE.MeshStandardMaterial({
      map: this.textures.redCarpet,
      roughness: 0.75
    });

    // 1. 5 Stepped Marble & Gold Sanctuary Terraces rising from z = -7.20 (y=0) to y = 1.05m
    const stepConfigs = [
      { h: 0.21, y: 0.105, w: 25.8, d: 11.4, z: -12.9 },
      { h: 0.21, y: 0.315, w: 23.4, d: 11.0, z: -13.1 },
      { h: 0.21, y: 0.525, w: 21.0, d: 10.6, z: -13.3 },
      { h: 0.21, y: 0.735, w: 18.8, d: 10.2, z: -13.5 },
      { h: 0.21, y: 0.945, w: 16.8, d: 9.8,  z: -13.7 }
    ];
    stepConfigs.forEach((st) => {
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(st.w, st.h, st.d), this.mats.marbleCream);
      stepMesh.position.set(0, st.y, st.z);
      stepMesh.receiveShadow = true;
      this.root.add(stepMesh);

      const frontEdgeZ = st.z + st.d / 2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(st.w + 0.04, 0.045, 0.06), this.mats.gold);
      trim.position.set(0, st.y + st.h / 2 - 0.015, frontEdgeZ + 0.01);
      this.root.add(trim);

      // Crimson carpet runner climbing each step in the center
      const stepCarpet = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.025, st.d), carpetMat);
      stepCarpet.position.set(0, st.y + st.h / 2 + 0.008, st.z);
      this.root.add(stepCarpet);
    });

    const topY = 1.05;

    // 2. Ornate Marble & Gold Communion Rail Balustrade (leaving a grand 4.9m central stair opening!)
    for (const side of [-1, 1]) {
      const railW = 9.8;
      const railCenterX = side * 7.45; // spans |x| from 2.55 to 12.35
      const railY = 0.21;
      const railZ = -7.85;

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.12, 0.28), this.mats.marbleCream);
      topBar.position.set(railCenterX, railY + 0.82, railZ);
      this.root.add(topBar);

      const goldBar = new THREE.Mesh(new THREE.BoxGeometry(railW + 0.06, 0.05, 0.30), this.mats.gold);
      goldBar.position.set(railCenterX, railY + 0.89, railZ);
      this.root.add(goldBar);

      for (let i = 0; i <= 14; i++) {
        const bx = side * (2.65 + i * 0.68);
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.78, 10), this.mats.gold);
        bal.position.set(bx, railY + 0.40, railZ);
        this.root.add(bal);
      }
    }

    // 3. Semicircular/Polygonal Grand Apse Back Wall & 5 Towering Stained-Glass Apse Windows
    const apseCenterZ = -14.2;
    const apseRadius = 7.45;
    const apseSegments = 7;
    const apseGlasses = [
      this.textures.glassEmerald,
      this.textures.glassMarian,
      this.textures.glassRoyal,
      this.textures.glassAmber,
      this.textures.glassRose,
      this.textures.glassMarian,
      this.textures.glassEmerald
    ];

    for (let i = 0; i < apseSegments; i++) {
      const t = (i / (apseSegments - 1) - 0.5) * Math.PI * 0.88;
      const wx = Math.sin(t) * apseRadius;
      const wz = apseCenterZ - Math.cos(t) * 5.2;

      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.45, 18.4, 0.62), this.mats.wallRich);
      panel.position.set(wx, 9.2, wz);
      panel.rotation.y = -t;
      this.root.add(panel);

      // Engaged stone & gold pilaster along each apse facet joint
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 18.4, 8), this.mats.stoneWarm);
      rib.position.set(wx * 0.97, 9.2, wz + 0.25);
      this.root.add(rib);

      if (i >= 1 && i <= 5) {
        this.buildStainedLancetWindow(wx * 0.95, 10.6, wz + 0.34, -t, 1.85, 7.6, apseGlasses[i]);
      }
    }

    // Sanctuary-to-Apse Gable Tympanum Wall at z = -15.4 (seals the pitched Sanctuary vault y=17.6..19.9m against the Apse Semi-Dome!)
    for (const side of [-1, 1]) {
      const apseGableSlope = new THREE.Mesh(
        new THREE.BoxGeometry(7.65, 1.5, 0.46),
        this.mats.stoneWarm
      );
      apseGableSlope.position.set(side * 3.52, 18.25, -15.45);
      apseGableSlope.rotation.z = -side * 0.31;
      this.root.add(apseGableSlope);
    }
    const apseGableCenter = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 1.95, 0.48),
      this.mats.stoneWarm
    );
    apseGableCenter.position.set(0, 18.65, -15.45);
    this.root.add(apseGableCenter);

    // Ribbed Golden & Azure Apse Semi-Dome overhead (seated flush on the y = 17.6..18.4m Apse walls with zero sky gaps!)
    const apseDome = new THREE.Mesh(
      new THREE.SphereGeometry(7.85, 24, 14, Math.PI, Math.PI, 0, Math.PI * 0.52),
      this.mats.vaultAzure
    );
    apseDome.scale.set(1.0, 0.45, 0.82);
    apseDome.position.set(0, 17.6, -14.1);
    this.root.add(apseDome);

    const apseArchRing = new THREE.Mesh(
      new THREE.TorusGeometry(7.2, 0.26, 10, 28, Math.PI),
      this.mats.gold
    );
    apseArchRing.scale.set(1.0, 0.46, 1.0);
    apseArchRing.position.set(0, 17.55, -15.3);
    this.root.add(apseArchRing);

    // 4. Grand 5.4m Sculpted Marble & Gold High Altar at z = -12.45
    const altarZ = -12.45;
    const altarBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.24, 1.68), this.mats.marbleCream);
    altarBase.position.set(0, topY + 0.62, altarZ);
    altarBase.castShadow = true;
    altarBase.receiveShadow = true;
    this.root.add(altarBase);

    const mensaTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 1.92), this.mats.gold);
    mensaTop.position.set(0, topY + 1.31, altarZ);
    this.root.add(mensaTop);

    // Embroidered Liturgical Altar Frontal Cloth
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 1.18),
      new THREE.MeshStandardMaterial({ map: this.textures.altarCloth, roughness: 0.5 })
    );
    cloth.position.set(0, topY + 0.64, altarZ + 0.855);
    this.root.add(cloth);

    // 6 Golden Arcade Colonnettes across High Altar front
    for (const cx of [-2.42, -1.55, -0.78, 0.78, 1.55, 2.42]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.24, 10), this.mats.brightGold);
      col.position.set(cx, topY + 0.62, altarZ + 0.86);
      this.root.add(col);
    }

    // Ornate Golden Tabernacle (Nhà Tạm Vàng) at rear center of High Altar
    const tabernacle = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.05, 0.68), this.mats.brightGold);
    tabernacle.position.set(0, topY + 1.90, altarZ - 0.36);
    this.root.add(tabernacle);

    const tabDome = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.56, 8), this.mats.gold);
    tabDome.position.set(0, topY + 2.70, altarZ - 0.36);
    this.root.add(tabDome);

    // 6 Tall Flickering High Altar Candlesticks (3 left, 3 right)
    const candleOffsets = [-2.35, -1.85, -1.35, 1.35, 1.85, 2.35];
    const waxMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffc66d,
      emissiveIntensity: 0.48,
      roughness: 0.35
    });
    candleOffsets.forEach((cx, idx) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.44, 10), this.mats.brightGold);
      stand.position.set(cx, topY + 1.60, altarZ - 0.24);
      this.root.add(stand);

      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.56, 10), waxMat);
      wax.position.set(cx, topY + 2.08, altarZ - 0.24);
      this.root.add(wax);

      const flameY = topY + 2.46;
      const flame = this.createFlameSprite(0.48);
      flame.position.set(cx, flameY, altarZ - 0.24);
      this.root.add(flame);
      this.altarFlames.push({ sprite: flame, baseY: flameY, phase: idx * 1.3 });
    });

    // 5. MONUMENTAL 4-COLUMN GOLDEN BALDACHIN CANOPY (Tán Vòm Vàng Cung Thánh — Bernini style!)
    // Framed tightly around the High Altar so the Left Ambo & Right Presidential Throne stand completely unobstructed in front
    const baldachinGroup = new THREE.Group();
    baldachinGroup.position.set(0, topY, altarZ);

    const bColCoords = [
      [-3.05, 1.40],
      [3.05, 1.40],
      [-3.05, -1.40],
      [3.05, -1.40]
    ];
    for (const [bx, bz] of bColCoords) {
      // Marble pedestal
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.12, 0.74), this.mats.marbleCream);
      ped.position.set(bx, 0.56, bz);
      ped.castShadow = true;
      baldachinGroup.add(ped);

      const pedCap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.14, 0.82), this.mats.gold);
      pedCap.position.set(bx, 1.18, bz);
      baldachinGroup.add(pedCap);

      // Soaring Bronze-Gold Column with spiral golden torus rings
      const colH = 7.42;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, colH, 16), this.mats.bronzeGold);
      col.position.set(bx, 1.25 + colH / 2, bz);
      col.castShadow = true;
      baldachinGroup.add(col);

      for (let r = 0; r < 6; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.04, 8, 16), this.mats.brightGold);
        ring.rotation.x = Math.PI / 2 + 0.22;
        ring.position.set(bx, 2.1 + r * 1.12, bz);
        baldachinGroup.add(ring);
      }

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.55, 10), this.mats.brightGold);
      cap.position.set(bx, 8.92, bz);
      baldachinGroup.add(cap);
    }

    // Baldachin Entablature Canopy Roof & Crimson-Gold Valance (y = 9.25m above Sanctuary)
    const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(6.85, 0.48, 3.65), this.mats.gold);
    canopyRoof.position.y = 9.42;
    baldachinGroup.add(canopyRoof);

    const valance = new THREE.Mesh(new THREE.BoxGeometry(6.60, 0.52, 3.40), this.mats.crimsonVelvet);
    valance.position.y = 9.02;
    baldachinGroup.add(valance);

    // 4 Corner Finial Angels / Urns + Sweeping Volute Crown & Summit Cross (reaching y = 13.4m)
    for (const [bx, bz] of bColCoords) {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8), this.mats.brightGold);
      finial.position.set(bx, 10.08, bz);
      baldachinGroup.add(finial);
    }

    const crownDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.35, 1.65, 8), this.mats.gold);
    crownDrum.position.y = 10.45;
    baldachinGroup.add(crownDrum);

    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), this.mats.brightGold);
    orb.position.y = 11.65;
    baldachinGroup.add(orb);

    const bCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), this.mats.brightGold);
    bCrossV.position.y = 12.55;
    baldachinGroup.add(bCrossV);

    const bCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.14), this.mats.brightGold);
    bCrossH.position.y = 12.72;
    baldachinGroup.add(bCrossH);

    this.root.add(baldachinGroup);

    // 6. Monumental Sanctuary Reredos Pedestal & High-Res 3D Statue of Jesus Christ (Tượng Chúa Giêsu Thánh Tâm)
    //    positioned directly behind the High Altar & Tabernacle inside the Golden Baldachin, plus Towering Golden Cross
    const reredosZ = -13.62;
    const reredosPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.68, 2.25, 14),
      this.mats.marbleCream
    );
    reredosPillar.position.set(0, topY + 1.125, reredosZ);
    reredosPillar.castShadow = true;
    this.root.add(reredosPillar);

    const reredosCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.58, 0.18, 14),
      this.mats.brightGold
    );
    reredosCap.position.set(0, topY + 2.32, reredosZ);
    this.root.add(reredosCap);

    const jesusTex = new THREE.TextureLoader().load('/img/statues/jesus_altar.png?v=20261103statues');
    jesusTex.colorSpace = THREE.SRGBColorSpace;
    jesusTex.anisotropy = 4;

    const jesusStatueMat = new THREE.MeshStandardMaterial({
      map: jesusTex,
      emissive: 0xfff5e4,
      emissiveMap: jesusTex,
      emissiveIntensity: 0.48,
      transparent: true,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      roughness: 0.40,
      metalness: 0.06
    });

    const jesusStatueH = 3.85;
    const jesusStatueW = jesusStatueH * 0.35;
    const jesusBaseY = topY + 2.34;
    for (const dz of [0, -0.03]) {
      const jesusPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(jesusStatueW, jesusStatueH),
        jesusStatueMat
      );
      jesusPlane.position.set(0, jesusBaseY + jesusStatueH / 2, reredosZ + dz);
      this.root.add(jesusPlane);
    }

    const jesusGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe494,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      })
    );
    jesusGlow.scale.set(3.6, 3.6, 1);
    jesusGlow.position.set(0, jesusBaseY + jesusStatueH * 0.82, reredosZ - 0.14);
    this.root.add(jesusGlow);

    // Towering Radiant Golden High Cross suspended in the Apse Arch behind the Baldachin (z = -15.35)
    const crossZ = -15.35;
    const crossCenterY = 10.25;

    const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 5.6, 0.30), this.mats.brightGold);
    vBeam.position.set(0, crossCenterY, crossZ);
    this.root.add(vBeam);

    const hBeam = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.44, 0.30), this.mats.brightGold);
    hBeam.position.set(0, crossCenterY + 0.95, crossZ);
    this.root.add(hBeam);

    const crossRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.09, 10, 28),
      this.mats.brightGold
    );
    crossRing.position.set(0, crossCenterY + 0.95, crossZ + 0.05);
    this.root.add(crossRing);

    // Divine Sunburst Halo behind High Cross
    const haloMat = new THREE.SpriteMaterial({
      map: this.textures.softGlow,
      color: 0xffdf8e,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.9
    });
    this.crossHaloSprite = new THREE.Sprite(haloMat);
    this.crossHaloSprite.scale.set(8.6, 8.6, 1);
    this.crossHaloSprite.position.set(0, crossCenterY + 0.75, crossZ - 0.25);
    this.root.add(this.crossHaloSprite);

    // 6 Lush Sanctuary Flower Urn Bouquets (positioned clear of the forward Ambo & Presidential Throne)
    this.buildFlowerBouquet(-3.75, topY, -12.55, 1.12);
    this.buildFlowerBouquet(3.75, topY, -12.55, 1.12);
    this.buildFlowerBouquet(-5.85, topY, -10.35, 0.98);
    this.buildFlowerBouquet(5.85, topY, -10.35, 0.98);
    this.buildFlowerBouquet(-2.35, 0.42, -7.65, 0.88);
    this.buildFlowerBouquet(2.35, 0.42, -7.65, 0.88);
  }

  // ==========================================================================
  // 7. LITURGICAL AMBO (GIẢNG ĐÀI), PRESIDENTIAL THRONE & EUCHARISTIC VESSELS
  // ==========================================================================
  buildLiturgicalAmboAndAltarVessels() {
    const topY = 1.05;

    // 1. Marble & Gold Ambo / Lectern (Giảng Đài Lời Chúa) forward & outward on Left Sanctuary (-4.65, topY, -9.75)
    // Positioned well forward and outside of the Baldachin front-left column (-3.05, -11.05) for 100% clear sightlines
    const amboGroup = new THREE.Group();
    amboGroup.position.set(-4.65, topY, -9.75);
    amboGroup.rotation.y = 0.12;

    const amboBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.72), this.mats.gold);
    amboBase.position.y = 0.09;
    amboGroup.add(amboBase);

    const amboPillar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.96, 0.54), this.mats.marbleCream);
    amboPillar.position.y = 0.66;
    amboPillar.castShadow = true;
    amboGroup.add(amboPillar);

    const frontalCloth = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.66, 0.04), this.mats.crimsonVelvet);
    frontalCloth.position.set(0, 0.70, 0.28);
    amboGroup.add(frontalCloth);

    const aCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.34, 0.03), this.mats.brightGold);
    aCrossV.position.set(0, 0.72, 0.305);
    amboGroup.add(aCrossV);
    const aCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.03), this.mats.brightGold);
    aCrossH.position.set(0, 0.78, 0.305);
    amboGroup.add(aCrossH);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.66), this.mats.gold);
    deskTop.position.set(0, 1.16, 0.02);
    deskTop.rotation.x = 0.28;
    amboGroup.add(deskTop);

    // Open Illuminated Lectionary Book
    const bookCover = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.40), this.mats.crimsonVelvet);
    bookCover.position.set(0, 1.22, 0.02);
    bookCover.rotation.x = 0.28;
    amboGroup.add(bookCover);

    const pageMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf5,
      emissive: 0xffe4ad,
      emissiveIntensity: 0.38,
      roughness: 0.48
    });
    for (const side of [-1, 1]) {
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.36), pageMat);
      page.position.set(side * 0.13, 1.24, 0.02);
      page.rotation.x = 0.28;
      page.rotation.z = -side * 0.08;
      amboGroup.add(page);
    }

    this.root.add(amboGroup);

    // 2. Presidential Throne (Ghế Chủ Tế) forward & outward on Right Sanctuary (+4.65, topY, -10.15)
    // Symmetrically clear of the Baldachin front-right column (+3.05, -11.05)
    const chairGroup = new THREE.Group();
    chairGroup.position.set(4.65, topY, -10.15);
    chairGroup.rotation.y = -0.18;

    const chairSeatBase = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.46, 0.66), this.mats.wood);
    chairSeatBase.position.y = 0.23;
    chairSeatBase.castShadow = true;
    chairGroup.add(chairSeatBase);

    const chairCushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 0.60), this.mats.crimsonVelvet);
    chairCushion.position.y = 0.49;
    chairGroup.add(chairCushion);

    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.32, 0.12), this.mats.wood);
    chairBack.position.set(0, 1.02, -0.28);
    chairBack.castShadow = true;
    chairGroup.add(chairBack);

    const chairBackVelvet = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.04, 0.04), this.mats.crimsonVelvet);
    chairBackVelvet.position.set(0, 1.02, -0.21);
    chairGroup.add(chairBackVelvet);

    const cCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.03), this.mats.brightGold);
    cCrossV.position.set(0, 1.36, -0.19);
    chairGroup.add(cCrossV);
    const cCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.03), this.mats.brightGold);
    cCrossH.position.set(0, 1.41, -0.19);
    chairGroup.add(cCrossH);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.28, 0.62), this.mats.gold);
      arm.position.set(side * 0.40, 0.60, -0.02);
      chairGroup.add(arm);
    }
    this.root.add(chairGroup);

    // 3. Sacred Eucharistic Vessels on High Altar (Chén Thánh & Mình Thánh Chúa)
    const mensaY = topY + 1.38;
    const altarFrontZ = -12.02;

    const corporal = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.016, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 })
    );
    corporal.position.set(0, mensaY + 0.01, altarFrontZ);
    this.root.add(corporal);

    this.altarChaliceGroup = new THREE.Group();
    this.altarChaliceGroup.position.set(0.18, mensaY + 0.02, altarFrontZ);

    const chaliceFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.10, 0.065, 12), this.mats.brightGold);
    chaliceFoot.position.y = 0.032;
    this.altarChaliceGroup.add(chaliceFoot);

    const chaliceStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), this.mats.brightGold);
    chaliceStem.position.y = 0.115;
    this.altarChaliceGroup.add(chaliceStem);

    const chaliceCup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.045, 0.14, 14), this.mats.brightGold);
    chaliceCup.position.y = 0.22;
    this.altarChaliceGroup.add(chaliceCup);

    this.root.add(this.altarChaliceGroup);

    const paten = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.024, 16), this.mats.brightGold);
    paten.position.set(-0.17, mensaY + 0.025, altarFrontZ);
    this.root.add(paten);

    this.altarHostGroup = new THREE.Group();
    this.altarHostGroup.position.set(-0.17, mensaY + 0.055, altarFrontZ);

    const hostMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffe9a6,
      emissiveIntensity: 1.7,
      roughness: 0.2
    });
    const hostDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.024, 20), hostMat);
    hostDisk.rotation.x = Math.PI / 2;
    this.altarHostGroup.add(hostDisk);

    this.eucharistHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffe494,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.0,
        depthWrite: false
      })
    );
    this.eucharistHaloSprite.scale.set(1.75, 1.75, 1);
    this.eucharistHaloSprite.visible = false;
    this.altarHostGroup.add(this.eucharistHaloSprite);

    this.root.add(this.altarHostGroup);

    this.sanctuaryDivineBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 12.5),
      new THREE.MeshBasicMaterial({
        map: this.textures.lightBeam,
        color: 0xffe399,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    this.sanctuaryDivineBeam.position.set(0, topY + 5.8, -11.6);
    this.sanctuaryDivineBeam.visible = false;
    this.root.add(this.sanctuaryDivineBeam);

    this.vesselBaseY = mensaY + 0.02;
  }

  setLiturgicalAltarEffect(mode = 'none') {
    this.liturgicalEffectMode = mode || 'none';
  }

  buildFlowerBouquet(x, y, z, scale = 1) {
    if (!this._flowerLeafMat) {
      this._flowerLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6b38, roughness: 0.7 });
      const flowerColors = [0xfffbf0, 0xfff5e4, 0xffd6dd, 0xffe9b8];
      this._flowerBlossomMats = flowerColors.map(
        (color) =>
          new THREE.MeshStandardMaterial({
            color,
            emissive: 0x4d3420,
            emissiveIntensity: 0.2,
            roughness: 0.45
          })
      );
      this._flowerGeos = {
        urn: new THREE.CylinderGeometry(0.26, 0.14, 0.48, 10),
        foliage: new THREE.SphereGeometry(0.36, 10, 8),
        blossom: new THREE.SphereGeometry(0.095, 7, 6)
      };
      this._flowerGeos.urn.userData.shared = true;
      this._flowerGeos.foliage.userData.shared = true;
      this._flowerGeos.blossom.userData.shared = true;
    }

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);

    const urn = new THREE.Mesh(this._flowerGeos.urn, this.mats.gold);
    urn.position.y = 0.24;
    group.add(urn);

    const foliage = new THREE.Mesh(this._flowerGeos.foliage, this._flowerLeafMat);
    foliage.position.y = 0.56;
    foliage.scale.set(1.25, 0.85, 1.0);
    group.add(foliage);

    for (let i = 0; i < 16; i++) {
      const phi = Math.acos(1 - (i + 0.5) / 16) * 0.72;
      const theta = i * 2.399;
      const r = 0.36;
      const blossom = new THREE.Mesh(
        this._flowerGeos.blossom,
        this._flowerBlossomMats[i % this._flowerBlossomMats.length]
      );
      blossom.position.set(
        Math.sin(phi) * Math.cos(theta) * r * 1.25,
        0.56 + Math.cos(phi) * r * 0.9,
        Math.sin(phi) * Math.sin(theta) * r
      );
      group.add(blossom);
    }

    this.batchStaticGroup(group);
  }

  createFlameSprite(size = 0.4) {
    if (!this.sharedFlameSpriteMat) {
      this.sharedFlameSpriteMat = new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffce6b,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.95,
        depthWrite: false
      });
    }
    const sprite = new THREE.Sprite(this.sharedFlameSpriteMat);
    sprite.scale.set(size * 0.65, size * 1.15, 1);
    return sprite;
  }

  // ==========================================================================
  // 8. 15 ALTAR KNEELING CUSHIONS & VIP PRIE-DIEU KNEELERS (3 VIP + 12 ALTAR)
  // ==========================================================================
  buildKneelers() {
    const vipVelvetMat = new THREE.MeshStandardMaterial({
      color: 0xb01828,
      emissive: 0x3b060c,
      emissiveIntensity: 0.35,
      roughness: 0.55
    });

    // Slots 0, 1, 2: VIP Sanctuary Prie-Dieu Kneelers on upper Sanctuary terrace (y = 0.84, z = -8.75)
    const vipConfigs = [
      { x: 0.0,   y: 0.84, z: -8.75 },
      { x: -2.10, y: 0.84, z: -8.75 },
      { x: 2.10,  y: 0.84, z: -8.75 }
    ];

    vipConfigs.forEach((cfg, idx) => {
      const kGroup = new THREE.Group();
      kGroup.position.set(cfg.x, cfg.y, cfg.z);

      const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.08, 0.64), this.mats.gold);
      baseFrame.position.y = 0.04;
      kGroup.add(baseFrame);

      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.10, 0.56), vipVelvetMat);
      cushion.position.y = 0.11;
      kGroup.add(cushion);

      const deskFront = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.68, 0.11), this.mats.wood);
      deskFront.position.set(0, 0.36, -0.35);
      kGroup.add(deskFront);

      const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.25), vipVelvetMat);
      armrest.position.set(0, 0.72, -0.33);
      armrest.rotation.x = 0.2;
      kGroup.add(armrest);

      const haloMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.85, 1.85),
        new THREE.MeshBasicMaterial({
          map: this.textures.haloRing,
          transparent: true,
          opacity: 0.2,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.025;
      kGroup.add(haloMesh);

      const beamMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 7.5),
        new THREE.MeshBasicMaterial({
          map: this.textures.lightBeam,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      beamMesh.position.set(0, 3.7, 0);
      beamMesh.visible = false;
      kGroup.add(beamMesh);

      this.root.add(kGroup);
      this.kneelSlotPositions[idx] = {
        x: cfg.x,
        y: cfg.y + 0.14,
        z: cfg.z + 0.05,
        tier: 'vip',
        haloMesh,
        beamMesh
      };
    });

    // Slots 3..14: 12 Plush Velvet Altar Rail Kneelers spanning the Sanctuary steps (ordered center-outward)
    const altarXOrder = [-0.95, 0.95, -2.05, 2.05, -3.15, 3.15, -4.25, 4.25, -5.35, 5.35, -6.45, 6.45];
    altarXOrder.forEach((ax, i) => {
      const slotIndex = 3 + i;
      const ky = 0.21;
      const kz = -7.35;

      const kGroup = new THREE.Group();
      kGroup.position.set(ax, ky, kz);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 0.56), this.mats.gold);
      trim.position.y = 0.035;
      kGroup.add(trim);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.09, 0.48), this.mats.crimsonVelvet);
      pad.position.y = 0.095;
      kGroup.add(pad);

      const haloMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.28, 1.28),
        new THREE.MeshBasicMaterial({
          map: this.textures.softGlow,
          color: 0xffd27a,
          transparent: true,
          opacity: 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.02;
      kGroup.add(haloMesh);

      this.root.add(kGroup);
      this.kneelSlotPositions[slotIndex] = {
        x: ax,
        y: ky + 0.12,
        z: kz + 0.04,
        tier: 'altar',
        haloMesh,
        beamMesh: null
      };
    });
  }

  // ==========================================================================
  // 9. 4 VOTIVE CANDLE STANDS (72 NẾN CẦU NGUYỆN: CUNG THÁNH + ĐỀN ĐỨC MẸ + THÁNH GIUSE)
  // ==========================================================================
  buildVotiveCandleRacks() {
    const unlitWaxMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.6 });
    const litWaxMat = new THREE.MeshStandardMaterial({
      color: 0xfff7e0,
      emissive: 0xffae38,
      emissiveIntensity: 0.72,
      roughness: 0.34
    });
    this.unlitWaxMat = unlitWaxMat;
    this.litWaxMat = litWaxMat;

    // 4 stands × 18 candles = 72 candles total
    const standConfigs = [
      { x: -5.85, y: 0.42, z: -8.25, rotY: 0 },            // 0..17: Left Sanctuary
      { x: 5.85,  y: 0.42, z: -8.25, rotY: 0 },            // 18..35: Right Sanctuary
      { x: -16.15, y: 0.0, z: -4.55, rotY: Math.PI / 2 },  // 36..53: Left Marian Chapel
      { x: 16.15,  y: 0.0, z: -4.55, rotY: -Math.PI / 2 }  // 54..71: Right St. Joseph Chapel
    ];

    const sharedCupGeo = new THREE.CylinderGeometry(0.046, 0.04, 0.115, 8);
    const sharedTrayGeo = new THREE.BoxGeometry(1.26, 0.055, 0.17);
    const sharedStemGeo = new THREE.CylinderGeometry(0.09, 0.28, 0.84, 10);

    standConfigs.forEach((sc, standIdx) => {
      const rackGroup = new THREE.Group();
      rackGroup.position.set(sc.x, sc.y, sc.z);
      rackGroup.rotation.y = sc.rotY;

      const stem = new THREE.Mesh(sharedStemGeo, this.mats.gold);
      stem.position.y = 0.42;
      rackGroup.add(stem);

      for (let tier = 0; tier < 3; tier++) {
        const ty = 0.80 + tier * 0.21;
        const tz = -tier * 0.19;
        const tray = new THREE.Mesh(sharedTrayGeo, this.mats.gold);
        tray.position.set(0, ty, tz);
        rackGroup.add(tray);

        for (let c = 0; c < 6; c++) {
          const cx = -0.48 + c * 0.192;
          const cup = new THREE.Mesh(sharedCupGeo, unlitWaxMat);
          cup.position.set(cx, ty + 0.08, tz);
          rackGroup.add(cup);

          const flame = this.createFlameSprite(0.29);
          flame.position.set(cx, ty + 0.20, tz);
          const preLit = tier === 0 && (c === 2 || c === 3);
          flame.visible = preLit;
          if (preLit) cup.material = litWaxMat;
          rackGroup.add(flame);

          // World position accounting for stand rotation
          const cosR = Math.cos(sc.rotY);
          const sinR = Math.sin(sc.rotY);
          const wx = sc.x + cx * cosR + tz * sinR;
          const wz = sc.z - cx * sinR + tz * cosR;

          this.votiveCandles.push({
            waxMesh: cup,
            flameSprite: flame,
            baseY: ty + 0.20,
            lit: preLit,
            worldPos: new THREE.Vector3(wx, sc.y + ty + 0.20, wz),
            phase: (standIdx * 18 + tier * 6 + c) * 0.65
          });
        }
      }

      this.root.add(rackGroup);
    });
  }

  igniteVotiveCandle(index) {
    const c = this.votiveCandles[index % this.votiveCandles.length];
    if (!c) return null;
    c.lit = true;
    c.waxMesh.material = this.litWaxMat;
    c.flameSprite.visible = true;
    return c.worldPos.clone();
  }

  resetVotiveCandles() {
    this.votiveCandles.forEach((c, idx) => {
      const preLit = idx % 18 === 2 || idx % 18 === 3;
      c.lit = preLit;
      c.waxMesh.material = preLit ? this.litWaxMat : this.unlitWaxMat;
      c.flameSprite.visible = preLit;
    });
  }

  // ==========================================================================
  // 10. 2 GRAND 3D HONOR BOARDS AT THE CROSSING PLAZA
  // ==========================================================================
  buildHonorDonationBoards() {
    const boardConfigs = [
      {
        key: 'left',
        mode: 'top',
        x: -9.15,
        z: -5.85,
        rotY: 0.46,
        title: 'BẢNG VÀNG TOP CÔNG ÍCH',
        subtitle: 'VINH DANH TOP 5 ĐÓNG GÓP'
      },
      {
        key: 'right',
        mode: 'recent',
        x: 9.15,
        z: -5.85,
        rotY: -0.46,
        title: 'CÔNG ÍCH GẦN ĐÂY',
        subtitle: '5 KHOẢN ĐÓNG GÓP MỚI NHẤT'
      }
    ];

    boardConfigs.forEach((cfg) => {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.rotY;
      group.scale.setScalar(1.22);

      const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.14, 0.52), this.mats.marbleCream);
      plinthLower.position.y = 0.07;
      plinthLower.receiveShadow = true;
      group.add(plinthLower);

      const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 0.42), this.mats.gold);
      plinthUpper.position.y = 0.22;
      group.add(plinthUpper);

      const backBody = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.08, 0.13), this.mats.wood);
      backBody.position.y = 1.34;
      backBody.castShadow = true;
      backBody.receiveShadow = true;
      backBody.userData.isDonationBoard = true;
      backBody.userData.boardSide = cfg.key;
      group.add(backBody);
      this.donationBoardHitMeshes.push(backBody);

      const goldOuterTrim = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.14, 0.09), this.mats.gold);
      goldOuterTrim.position.set(0, 1.34, -0.01);
      goldOuterTrim.userData.isDonationBoard = true;
      goldOuterTrim.userData.boardSide = cfg.key;
      group.add(goldOuterTrim);
      this.donationBoardHitMeshes.push(goldOuterTrim);

      for (const sx of [-0.82, 0.82]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.16, 12), this.mats.gold);
        col.position.set(sx, 1.36, 0.03);
        group.add(col);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.19), this.mats.brightGold);
        cap.position.set(sx, 2.46, 0.03);
        group.add(cap);
      }

      const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.24), this.mats.gold);
      cornice.position.set(0, 2.48, 0.02);
      group.add(cornice);

      const crestPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.16), this.mats.brightGold);
      crestPedestal.position.set(0, 2.60, 0.02);
      group.add(crestPedestal);

      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.40, 0.06), this.mats.brightGold);
      crossV.position.set(0, 2.84, 0.02);
      group.add(crossV);

      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.06), this.mats.brightGold);
      crossH.position.set(0, 2.89, 0.02);
      group.add(crossH);

      const crestGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffdf8e,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.65,
          depthWrite: false
        })
      );
      crestGlow.scale.set(1.25, 1.25, 1);
      crestGlow.position.set(0, 2.82, 0.02);
      group.add(crestGlow);

      const { canvas, texture } = createHonorBoardTexture({
        mode: cfg.mode,
        title: cfg.title,
        subtitle: cfg.subtitle,
        items: [],
        showAmount: true,
        totalCount: 0
      });

      const plaqueMat = new THREE.MeshStandardMaterial({
        map: texture,
        emissiveMap: texture,
        emissive: 0xffdfa0,
        emissiveIntensity: 0.68,
        roughness: 0.30,
        metalness: 0.12
      });

      const plaqueMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.95), plaqueMat);
      plaqueMesh.position.set(0, 1.34, 0.072);
      plaqueMesh.userData.isDonationBoard = true;
      plaqueMesh.userData.boardSide = cfg.key;
      group.add(plaqueMesh);
      this.donationBoardHitMeshes.push(plaqueMesh);

      this.root.add(group);
      this.donationBoards[cfg.key] = {
        group,
        canvas,
        texture,
        plaqueMesh,
        mode: cfg.mode,
        worldX: cfg.x,
        worldZ: cfg.z,
        lastRenderSig: JSON.stringify([cfg.title, true, 0, []])
      };
    });
  }

  updateDonationBoards({
    topDonations = [],
    recentDonations = [],
    totalApprovedCount = 0,
    settings = {}
  } = {}) {
    const enabled = settings.donationEnabled !== false;
    const showAmount = settings.donationShowAmount !== false;
    const titleLeft =
      !settings.donationTitleLeft || settings.donationTitleLeft === 'BẢNG VÀNG CÔNG ÍCH'
        ? 'BẢNG VÀNG TOP CÔNG ÍCH'
        : settings.donationTitleLeft;
    const titleRight =
      !settings.donationTitleRight || settings.donationTitleRight === 'CÔNG ÍCH MỚI NHẤT'
        ? 'CÔNG ÍCH GẦN ĐÂY'
        : settings.donationTitleRight;

    if (this.donationBoards.left) {
      this.donationBoards.left.group.visible = enabled;
      if (enabled) {
        const topSlice = topDonations.slice(0, 5);
        const leftSig = JSON.stringify([titleLeft, showAmount, totalApprovedCount, topSlice]);
        if (this.donationBoards.left.lastRenderSig !== leftSig) {
          this.donationBoards.left.lastRenderSig = leftSig;
          renderHonorBoardCanvas(this.donationBoards.left.canvas, {
            mode: 'top',
            title: titleLeft,
            subtitle: 'VINH DANH TOP 5 ĐÓNG GÓP',
            items: topSlice,
            showAmount,
            totalCount: totalApprovedCount
          });
          this.donationBoards.left.texture.needsUpdate = true;
        }
      }
    }

    if (this.donationBoards.right) {
      this.donationBoards.right.group.visible = enabled;
      if (enabled) {
        const recentSlice = recentDonations.slice(0, 5);
        const rightSig = JSON.stringify([titleRight, showAmount, totalApprovedCount, recentSlice]);
        if (this.donationBoards.right.lastRenderSig !== rightSig) {
          this.donationBoards.right.lastRenderSig = rightSig;
          renderHonorBoardCanvas(this.donationBoards.right.canvas, {
            mode: 'recent',
            title: titleRight,
            subtitle: '5 KHOẢN ĐÓNG GÓP MỚI NHẤT',
            items: recentSlice,
            showAmount,
            totalCount: totalApprovedCount
          });
          this.donationBoards.right.texture.needsUpdate = true;
        }
      }
    }

    if (this.grottoDonationBox && this.grottoDonationBox.group) {
      this.grottoDonationBox.group.visible = enabled;
    }
  }

  // ==========================================================================
  // 11. 3D CONFESSIONAL BOOTH (LEFT NARTHEX) & MARBLE BAPTISTERY (RIGHT NARTHEX)
  // ==========================================================================
  buildConfessionalBooth() {
    const boothX = -9.65;
    const boothZ = 26.85;
    const boothRotY = 0.42;

    const group = new THREE.Group();
    group.position.set(boothX, 0, boothZ);
    group.rotation.y = boothRotY;

    const richMahoganyMat = new THREE.MeshStandardMaterial({
      map: this.textures.wood,
      color: 0x763b1c,
      roughness: 0.38,
      metalness: 0.1
    });
    const velvetCurtainMat = new THREE.MeshStandardMaterial({
      color: 0x5b1224,
      emissive: 0x1e040a,
      emissiveIntensity: 0.35,
      roughness: 0.68,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const kneelerPadMat = new THREE.MeshStandardMaterial({
      color: 0x7a162c,
      roughness: 0.62,
      metalness: 0.04
    });
    const grilleMat = new THREE.MeshStandardMaterial({
      map: this.textures.confessionalGrille,
      emissiveMap: this.textures.confessionalGrille,
      emissive: 0xffc66d,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.16,
      side: THREE.DoubleSide
    });

    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.98), this.mats.darkWalnut);
    basePlinth.position.set(0, 0.04, 0);
    basePlinth.receiveShadow = true;
    group.add(basePlinth);

    const baseGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.03, 1.02), this.mats.gold);
    baseGoldTrim.position.set(0, 0.085, 0);
    group.add(baseGoldTrim);

    const wallH = 2.04;
    const wallCenterY = 0.08 + wallH / 2;

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.68, wallH, 0.07), this.mats.darkWalnut);
    backWall.position.set(0, wallCenterY, -0.44);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    for (const sideX of [-0.805, 0.805]) {
      const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, wallH, 0.92), this.mats.darkWalnut);
      sideWall.position.set(sideX, wallCenterY, 0);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      group.add(sideWall);
    }

    const divLower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.86), richMahoganyMat);
    divLower.position.set(0, 0.49, 0);
    group.add(divLower);

    const divUpper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.86), richMahoganyMat);
    divUpper.position.set(0, 1.84, 0);
    group.add(divUpper);

    const internalGrille = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.62), grilleMat);
    internalGrille.rotation.y = Math.PI / 2;
    internalGrille.position.set(0.035, 1.22, 0.02);
    group.add(internalGrille);

    const priestDoor = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.96, 0.06), richMahoganyMat);
    priestDoor.position.set(-0.405, 1.06, 0.43);
    priestDoor.castShadow = true;
    group.add(priestDoor);

    const priestDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.84, 0.072), this.mats.gold);
    priestDoorFrame.position.set(-0.405, 1.06, 0.43);
    group.add(priestDoorFrame);

    const priestDoorInner = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.78, 0.078), this.mats.darkWalnut);
    priestDoorInner.position.set(-0.405, 1.06, 0.43);
    group.add(priestDoorInner);

    const frontPriestGrille = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.54), grilleMat);
    frontPriestGrille.position.set(-0.405, 1.38, 0.472);
    group.add(frontPriestGrille);

    const brassKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), this.mats.brightGold);
    brassKnob.position.set(-0.16, 1.02, 0.485);
    group.add(brassKnob);

    const kneelerStep = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.34), this.mats.darkWalnut);
    kneelerStep.position.set(0.43, 0.15, 0.04);
    group.add(kneelerStep);

    const kneelerCushion = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.055, 0.30), kneelerPadMat);
    kneelerCushion.position.set(0.43, 0.245, 0.04);
    group.add(kneelerCushion);

    const prayerShelf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.62), richMahoganyMat);
    prayerShelf.position.set(0.11, 0.88, 0.02);
    prayerShelf.rotation.z = -0.14;
    group.add(prayerShelf);

    const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 10), this.mats.brightGold);
    curtainRod.rotation.z = Math.PI / 2;
    curtainRod.position.set(0.41, 1.98, 0.455);
    group.add(curtainRod);

    const curtainMesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.84, 0.035), velvetCurtainMat);
    curtainMesh.scale.x = 0.26;
    curtainMesh.position.set(0.66, 1.04, 0.45);
    curtainMesh.castShadow = true;
    group.add(curtainMesh);

    for (const px of [-0.81, 0.0, 0.81]) {
      const pilaster = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 2.08, 12), this.mats.gold);
      pilaster.position.set(px, 1.12, 0.46);
      group.add(pilaster);
    }

    const lanternHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.12), this.mats.gold);
    lanternHousing.position.set(0.41, 2.07, 0.48);
    group.add(lanternHousing);

    const lanternGemMat = new THREE.MeshStandardMaterial({
      color: 0x34eb83,
      emissive: 0x22d66f,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1
    });
    const lanternGem = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), lanternGemMat);
    lanternGem.position.set(0.41, 2.07, 0.54);
    group.add(lanternGem);

    const lowerCornice = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.11, 1.08), this.mats.gold);
    lowerCornice.position.set(0, 2.16, 0.02);
    group.add(lowerCornice);

    const signBacking = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.90, 0.14), this.mats.darkWalnut);
    signBacking.position.set(0, 2.66, 0.40);
    signBacking.castShadow = true;
    group.add(signBacking);

    const signGoldFrame = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.96, 0.10), this.mats.gold);
    signGoldFrame.position.set(0, 2.66, 0.39);
    group.add(signGoldFrame);

    const { canvas: signCanvas, texture: signTexture } = createConfessionalSignTexture({
      busy: false,
      queueCount: 0
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: signTexture,
      emissiveMap: signTexture,
      emissive: 0xffe4a8,
      emissiveIntensity: 0.82,
      roughness: 0.28,
      metalness: 0.1
    });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.85), signMat);
    signMesh.position.set(0, 2.66, 0.476);
    signMesh.userData.isConfessionalBooth = true;
    group.add(signMesh);

    const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.11, 1.06), this.mats.gold);
    topCap.position.set(0, 3.17, 0.04);
    group.add(topCap);

    const spireBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.24), this.mats.brightGold);
    spireBase.position.set(0, 3.29, 0.38);
    group.add(spireBase);

    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.42, 0.065), this.mats.brightGold);
    crossV.position.set(0, 3.55, 0.38);
    group.add(crossV);

    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.075, 0.065), this.mats.brightGold);
    crossH.position.set(0, 3.60, 0.38);
    group.add(crossH);

    const crossAura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: 0xffdf8e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    crossAura.scale.set(1.35, 1.35, 1);
    crossAura.position.set(0, 3.55, 0.38);
    group.add(crossAura);

    const hitBoxMat = new THREE.MeshBasicMaterial({
      visible: false
    });
    const hitBox = new THREE.Mesh(new THREE.BoxGeometry(1.94, 3.45, 1.15), hitBoxMat);
    hitBox.position.set(0, 1.72, 0.06);
    hitBox.userData.isConfessionalBooth = true;
    group.add(hitBox);

    this.confessionalHitMeshes.push(hitBox, signMesh);
    this.root.add(group);

    // 4 Numbered 3D Golden Floor Queue Medallions (#1..#4) synchronized with confessional.js!
    const queueWorldCoords = [
      { x: -8.35, z: 27.62 },
      { x: -7.75, z: 28.25 },
      { x: -7.15, z: 28.88 },
      { x: -6.55, z: 29.52 }
    ];
    const queueFloorMeshes = [];
    queueWorldCoords.forEach((pt, idx) => {
      const badgeTex = createQueueFloorBadgeTexture(idx + 1);
      const badgeMat = new THREE.MeshBasicMaterial({
        map: badgeTex,
        transparent: true,
        opacity: idx === 0 ? 0.72 : 0.36,
        depthWrite: false
      });
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), badgeMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(pt.x, 0.013, pt.z);
      this.root.add(disc);
      queueFloorMeshes.push(disc);
    });

    this.confessionalBooth = {
      group,
      worldX: boothX,
      worldZ: boothZ,
      busy: false,
      queueCount: 0,
      massActive: false,
      _initialized: true,
      signCanvas,
      signTexture,
      curtainMesh,
      lanternGemMat,
      grilleMat,
      queueFloorMeshes
    };
  }

  updateConfessionalBooth({ busy = false, queueCount = 0, massActive = false } = {}) {
    if (!this.confessionalBooth) return;
    const b = this.confessionalBooth;
    const nextMassActive = Boolean(massActive);
    const nextBusy = !nextMassActive && Boolean(busy);
    const nextQueue = nextMassActive ? 0 : Math.max(0, Number(queueCount) || 0);
    if (
      b._initialized &&
      b.busy === nextBusy &&
      b.queueCount === nextQueue &&
      b.massActive === nextMassActive
    ) {
      return;
    }

    b._initialized = true;
    b.busy = nextBusy;
    b.queueCount = nextQueue;
    b.massActive = nextMassActive;

    renderConfessionalSignCanvas(b.signCanvas, {
      busy: nextBusy,
      queueCount: nextQueue,
      massActive: nextMassActive
    });
    b.signTexture.needsUpdate = true;

    if (nextMassActive) {
      b.lanternGemMat.color.setHex(0xf7b940);
      b.lanternGemMat.emissive.setHex(0xd98a12);
    } else if (nextBusy) {
      b.lanternGemMat.color.setHex(0xff4f5e);
      b.lanternGemMat.emissive.setHex(0xe62236);
    } else {
      b.lanternGemMat.color.setHex(0x34eb83);
      b.lanternGemMat.emissive.setHex(0x22d66f);
    }

    b.queueFloorMeshes.forEach((disc, idx) => {
      if (nextMassActive) {
        disc.material.opacity = 0.16;
        return;
      }
      const isOccupiedQueueSpot = idx < nextQueue;
      disc.material.opacity = isOccupiedQueueSpot ? 0.96 : nextBusy ? 0.68 : idx === 0 ? 0.72 : 0.36;
    });
  }

  buildBaptisteryFont() {
    // Symmetric Right Narthex Monument: Ornate Octagonal Marble & Gold Baptistery Font (Giếng Rửa Tội)
    const bg = new THREE.Group();
    bg.position.set(9.65, 0, 26.85);

    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.16, 8), this.mats.marbleCream);
    step1.position.y = 0.08;
    step1.receiveShadow = true;
    bg.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.22, 0.16, 8), this.mats.marbleRose);
    step2.position.y = 0.24;
    bg.add(step2);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.62, 8), this.mats.gold);
    stem.position.y = 0.62;
    bg.add(stem);

    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.58, 0.38, 8), this.mats.marbleCream);
    basin.position.y = 1.10;
    basin.castShadow = true;
    bg.add(basin);

    const water = new THREE.Mesh(
      new THREE.CircleGeometry(0.80, 8),
      new THREE.MeshStandardMaterial({
        color: 0x67cbff,
        emissive: 0x1a68a8,
        emissiveIntensity: 0.62,
        roughness: 0.1,
        metalness: 0.22
      })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = 1.295;
    bg.add(water);

    // Tall Paschal Candle (Nến Phục Sinh) beside Baptistery Font
    const paschalStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 1.12, 10), this.mats.brightGold);
    paschalStand.position.set(1.15, 0.64, -0.35);
    bg.add(paschalStand);

    const paschalWax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xffc86b, emissiveIntensity: 0.4 })
    );
    paschalWax.position.set(1.15, 1.72, -0.35);
    bg.add(paschalWax);

    const pFlame = this.createFlameSprite(0.45);
    pFlame.position.set(1.15, 2.34, -0.35);
    bg.add(pFlame);
    this.altarFlames.push({ sprite: pFlame, baseY: 2.34, phase: 4.2 });

    this.root.add(bg);
  }

  // ==========================================================================
  // 12. 56 VELVET-CUSHIONED WOODEN PEWS (14 ROWS × 4 BLOCKS = 336 CHỖ NGỒI)
  // ==========================================================================
  buildPewBenchGroup(pewWidth) {
    const pewGroup = new THREE.Group();

    const bench = new THREE.Mesh(new THREE.BoxGeometry(pewWidth, 0.075, 0.48), this.mats.wood);
    bench.position.set(0, 0.425, 0);
    bench.castShadow = true;
    bench.receiveShadow = true;
    pewGroup.add(bench);

    // Plush crimson velvet seat cushion
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(pewWidth - 0.06, 0.04, 0.42), this.mats.crimsonVelvet);
    cushion.position.set(0, 0.475, -0.01);
    pewGroup.add(cushion);

    // Slanted backrest (+z side so parishioners face -z toward High Altar)
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(pewWidth, 0.52, 0.07), this.mats.wood);
    backrest.position.set(0, 0.71, 0.215);
    backrest.rotation.x = 0.10;
    backrest.castShadow = true;
    pewGroup.add(backrest);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(pewWidth + 0.02, 0.036, 0.08), this.mats.gold);
    topTrim.position.set(0, 0.98, 0.24);
    pewGroup.add(topTrim);

    // Carved end-panels with golden finials
    for (const endX of [-pewWidth / 2 - 0.04, pewWidth / 2 + 0.04]) {
      const endPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.58), this.mats.darkWalnut);
      endPanel.position.set(endX, 0.50, 0.03);
      endPanel.castShadow = true;
      pewGroup.add(endPanel);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), this.mats.gold);
      finial.position.set(endX, 1.03, 0.03);
      pewGroup.add(finial);
    }

    const midLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.41, 0.40), this.mats.darkWalnut);
    midLeg.position.set(0, 0.205, 0);
    pewGroup.add(midLeg);

    return pewGroup;
  }

  buildPews() {
    const numRows = 14;
    const firstRowZ = 2.20;
    const rowSpacing = 1.55;

    // 24 seats per row across 4 blocks = 336 total seats:
    // rem 0..6:   Inner Left  (x = -2.00 .. -5.00, pew center -3.50, width 3.50)
    // rem 7..13:  Inner Right (x = +2.00 .. +5.00, pew center +3.50, width 3.50)
    // rem 14..18: Outer Left  (x = -7.95 .. -10.35, pew center -9.15, width 3.00)
    // rem 19..23: Outer Right (x = +7.95 .. +10.35, pew center +9.15, width 3.00)
    this.pewSeatPositions = new Array(numRows * 24);

    for (let row = 0; row < numRows; row++) {
      const rz = firstRowZ + row * rowSpacing;
      const baseIdx = row * 24;

      for (const side of [-1, 1]) {
        // Inner Nave Pew Block (7 seats)
        const innerPew = this.buildPewBenchGroup(3.50);
        innerPew.position.set(side * 3.50, 0, rz);
        this.batchStaticGroup(innerPew);

        for (let col = 0; col < 7; col++) {
          const sx = side * (2.00 + col * 0.50);
          const seatIdx = side === -1 ? baseIdx + col : baseIdx + 7 + col;
          this.pewSeatPositions[seatIdx] = {
            x: sx,
            y: 0,
            z: rz - 0.05,
            aisleZ: rz - 0.75,
            side
          };
        }

        // Outer Side-Aisle Pew Block (5 seats)
        const outerPew = this.buildPewBenchGroup(3.00);
        outerPew.position.set(side * 9.15, 0, rz);
        this.batchStaticGroup(outerPew);

        for (let col = 0; col < 5; col++) {
          const sx = side * (7.95 + col * 0.60);
          const seatIdx = side === -1 ? baseIdx + 14 + col : baseIdx + 19 + col;
          this.pewSeatPositions[seatIdx] = {
            x: sx,
            y: 0,
            z: rz - 0.05,
            aisleZ: rz - 0.75,
            side
          };
        }
      }
    }
  }

  // ==========================================================================
  // 13. 8 SUSPENDED GOLDEN BASILICA CHANDELIERS
  // ==========================================================================
  buildChandeliers() {
    const zList = [3.6, 9.8, 16.0, 22.2];
    for (const cz of zList) {
      for (const side of [-1, 1]) {
        const cg = new THREE.Group();
        cg.position.set(side * 4.55, 9.2, cz);

        // Suspension chain up to vault
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 9.2, 6), this.mats.gold);
        chain.position.y = 4.6;
        cg.add(chain);

        // Tiered golden crown wheel
        const wheel1 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.045, 8, 20), this.mats.brightGold);
        wheel1.rotation.x = Math.PI / 2;
        cg.add(wheel1);

        const wheel2 = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.038, 8, 16), this.mats.brightGold);
        wheel2.rotation.x = Math.PI / 2;
        wheel2.position.y = 0.42;
        cg.add(wheel2);

        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), this.mats.brightGold);
        finial.position.y = -0.18;
        cg.add(finial);

        // 8 glowing chandelier candles around outer wheel
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const kx = Math.cos(a) * 0.88;
          const kz = Math.sin(a) * 0.88;
          const fl = this.createFlameSprite(0.26);
          fl.position.set(kx, 0.16, kz);
          cg.add(fl);
        }

        this.batchStaticGroup(cg);
      }
    }
  }

  // ==========================================================================
  // 14. VOLUMETRIC DIVINE GOD-RAYS & 420 FLOATING GOLDEN MOTES
  // ==========================================================================
  buildGodRaysAndParticles() {
    const rayConfigs = [
      { x: 0.0,   y: 9.8, z: -13.5, w: 5.4, h: 14.5, rotZ: 0.0,   opacity: 0.32 },
      { x: -2.4,  y: 9.2, z: -12.6, w: 3.4, h: 13.6, rotZ: 0.22,  opacity: 0.22 },
      { x: 2.4,   y: 9.2, z: -12.6, w: 3.4, h: 13.6, rotZ: -0.22, opacity: 0.22 },
      { x: 0.0,   y: 13.5, z: -2.8, w: 5.8, h: 18.0, rotZ: 0.06,  opacity: 0.20 },
      { x: -13.5, y: 7.4, z: -2.8,  w: 3.6, h: 11.2, rotZ: -0.36, opacity: 0.18 },
      { x: 13.5,  y: 7.4, z: -2.8,  w: 3.6, h: 11.2, rotZ: 0.36,  opacity: 0.18 },
      { x: -5.2,  y: 9.2, z: 7.8,   w: 2.8, h: 12.8, rotZ: 0.32,  opacity: 0.13 },
      { x: 5.2,   y: 9.2, z: 16.2,  w: 2.8, h: 12.8, rotZ: -0.32, opacity: 0.13 }
    ];

    rayConfigs.forEach((rc, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.lightBeam,
        color: 0xffdf9a,
        transparent: true,
        opacity: rc.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), mat);
      mesh.position.set(rc.x, rc.y, rc.z);
      mesh.rotation.z = rc.rotZ;
      this.root.add(mesh);
      this.godRays.push({ mesh, baseOpacity: rc.opacity, phase: idx * 1.1 });
    });

    const count = 420;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 24.0;
      positions[i * 3 + 1] = 0.4 + Math.random() * 17.5;
      positions[i * 3 + 2] = -14.5 + Math.random() * 44.0;
      speeds[i] = 0.18 + Math.random() * 0.38;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.userData.speeds = speeds;

    const pMat = new THREE.PointsMaterial({
      map: this.textures.softGlow,
      color: 0xffe29a,
      size: 0.28,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.dustParticles = new THREE.Points(pGeo, pMat);
    this.root.add(this.dustParticles);
  }

  // ==========================================================================
  // 15. SYNCHRONIZED SEATS, KNEELERS, ELEVATION & BASILICA COLLISION
  // ==========================================================================
  setKneelerHighlight(slotIndex, occupied) {
    const slot = this.kneelSlotPositions[slotIndex];
    if (!slot) return;
    if (slot.tier === 'vip') {
      slot.haloMesh.material.opacity = occupied ? 0.92 : 0.20;
      if (slot.beamMesh) {
        slot.beamMesh.material.opacity = occupied ? 0.48 : 0.0;
        slot.beamMesh.visible = Boolean(occupied);
      }
    } else {
      slot.haloMesh.material.opacity = occupied ? 0.56 : 0.08;
    }
  }

  getPewSeatPosition(seatIndex) {
    return this.pewSeatPositions[seatIndex % this.pewSeatPositions.length] || this.pewSeatPositions[0];
  }

  getKneelSlotPosition(slotIndex) {
    return this.kneelSlotPositions[slotIndex] || this.kneelSlotPositions[3];
  }

  getFrontCandlePrayerPosition(uniqueId = '') {
    let h = 0;
    for (let i = 0; i < uniqueId.length; i++) h = (h * 31 + uniqueId.charCodeAt(i)) | 0;
    const offset = ((Math.abs(h) % 9) - 4) * 0.34;
    return { x: offset, y: 0, z: -6.35 };
  }

  getFloorElevationAt(x, z) {
    // Raised Foundation & Indoor Floor of the Left Courtyard Parish Community House (x <= -12.75, z ∈ [38.1, 54.9])
    if (z >= 38.1 && z <= 54.9 && x <= -12.75 && x >= -25.2) {
      if (x >= -13.60) {
        return ((-12.75 - x) / 0.85) * 0.25;
      }
      return 0.25;
    }
    // 5-step smooth ramp from z = -7.20 (y = 0) up to Sanctuary terrace (y = 1.05 at z < -9.20)
    if (z >= -7.20) return 0;
    if (z >= -7.60) return ((-7.20 - z) / 0.40) * 0.21;
    if (z >= -8.00) return 0.21 + ((-7.60 - z) / 0.40) * 0.21;
    if (z >= -8.40) return 0.42 + ((-8.00 - z) / 0.40) * 0.21;
    if (z >= -8.80) return 0.63 + ((-8.40 - z) / 0.40) * 0.21;
    if (z >= -9.20) return 0.84 + ((-8.80 - z) / 0.40) * 0.21;
    return 1.05;
  }

  buildStaticCollisionObstacles() {
    const obs = [];

    // 1. 56 Pew Benches (14 rows × 4 blocks; central aisle, middle aisles ±5.95, outer promenades ±11.68 & 1.0m row walkways are wide open!)
    const firstRowZ = 2.20;
    const rowSpacing = 1.55;
    for (let row = 0; row < 14; row++) {
      const rz = firstRowZ + row * rowSpacing;
      obs.push([-5.30, -1.70, rz - 0.25, rz + 0.29]);
      obs.push([1.70, 5.30, rz - 0.25, rz + 0.29]);
      obs.push([-10.70, -7.60, rz - 0.25, rz + 0.29]);
      obs.push([7.60, 10.70, rz - 0.25, rz + 0.29]);
    }

    // 2. Gothic Nave Arcade Pillars & Crossing Piers (x = ±7.05)
    const pillarZ = [-6.9, 1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9];
    for (const pz of pillarZ) {
      const r = pz === -6.9 || pz === 1.5 ? 0.66 : 0.54;
      obs.push([-7.05 - r, -7.05 + r, pz - r, pz + r]);
      obs.push([7.05 - r, 7.05 + r, pz - r, pz + r]);
    }

    // 3. Choir Loft Support Columns (z = 28.95)
    for (const cx of [-6.2, -2.55, 2.55, 6.2]) {
      obs.push([cx - 0.34, cx + 0.34, 28.61, 29.29]);
    }

    // 4. Communion Rail Balustrades & Sanctuary Votive Candle Stands (central stair [-2.45, +2.45] is open up to VIP terrace!)
    obs.push([-12.80, -2.50, -8.55, -7.65]);
    obs.push([2.50, 12.80, -8.55, -7.65]);

    // 5. Transept Side Chapel Altars & Votive Stands (Đền Đức Mẹ & Đền Thánh Giuse)
    obs.push([-18.6, -16.45, -4.45, -1.15]);
    obs.push([16.45, 18.6, -4.45, -1.15]);
    obs.push([-16.65, -15.65, -5.25, -3.90]);
    obs.push([15.65, 16.65, -5.25, -3.90]);

    // 6. Transept Outer Corner Walls (keeps Cross-shaped Basilica footprint airtight inside z <= 32.8!)
    obs.push([-19.0, -12.68, -12.0, -6.55]);
    obs.push([12.68, 19.0, -12.0, -6.55]);
    obs.push([-19.0, -12.68, 1.10, 32.75]);
    obs.push([12.68, 19.0, 1.10, 32.75]);

    // 6B. Rear Facade Wall Piers at z = 32.8 (leaves Central Portal [-1.70, +1.70] & Side Portals [±4.70, ±6.90] open!)
    obs.push([-28.0, -6.92, 32.42, 33.18]);
    obs.push([-4.68, -1.72, 32.42, 33.18]);
    obs.push([1.72, 4.68, 32.42, 33.18]);
    obs.push([6.92, 28.0, 32.42, 33.18]);

    // 7. Rear Holy Water Fonts (x = ±3.45, z = 31.2)
    obs.push([-3.95, -2.95, 30.70, 31.70]);
    obs.push([2.95, 3.95, 30.70, 31.70]);

    // 8. 3D Confessional Booth (Left Narthex: -9.65, 26.85) & Baptistery Font (Right Narthex: +9.65, 26.85)
    obs.push([-10.62, -8.68, 26.18, 27.52]);
    obs.push([8.25, 11.05, 25.45, 28.25]);

    // 9. Exterior Hang Đá Bêlem Cave & Prayer Fence on Right Courtyard (x ∈ [16.80, 23.6], z ∈ [41.05, 51.95])
    obs.push([16.80, 23.6, 41.05, 51.95]);

    // 9B. Exterior Parish Community House ("Nhà Sinh Hoạt Giáo Xứ") on Left Courtyard (hallCX = -19.8, hallCZ = 46.5):
    //     4 enclosed house walls & porch balustrades collide while keeping the 5.2m Central Front Double-Doorway (z ∈ [43.9, 49.1])
    //     and the entire 15.4m × 8.4m interior room (x ∈ [-24.1, -16.1], z ∈ [38.8, 54.2]) wide open to walk inside!
    obs.push([-25.4, -24.15, 38.0, 55.0]); // Back Exhibition Wall (wx = -24.5..-25.0)
    obs.push([-25.4, -13.5, 37.9, 38.75]); // Left Side Wall & Porch Rail (wz = 38.3)
    obs.push([-25.4, -13.5, 54.25, 55.1]); // Right Side Wall & Porch Rail (wz = 54.7)
    obs.push([-16.15, -15.45, 38.1, 43.85]); // Front Facade Wall Left Wing (leaves doorway z >= 43.9 open!)
    obs.push([-16.15, -15.45, 49.15, 54.9]); // Front Facade Wall Right Wing (leaves doorway z <= 49.1 open!)
    obs.push([-14.15, -13.55, 38.1, 43.25]); // Front Porch Left Balustrade
    obs.push([-14.15, -13.55, 49.75, 54.9]); // Front Porch Right Balustrade

    // 10. Exterior Christmas Pine Trees, South Gate Pillars & Courtyard Stone Benches
    obs.push([17.6, 18.9, 40.2, 41.5]);
    obs.push([17.6, 18.9, 51.5, 52.8]);
    obs.push([18.8, 20.1, 38.8, 40.0]);
    obs.push([-14.8, -13.6, 35.8, 37.0]);
    obs.push([-14.8, -13.6, 56.0, 57.2]);
    obs.push([-4.55, -3.05, 68.85, 70.35]); // Left South Courtyard Gate Pillar
    obs.push([3.05, 4.55, 68.85, 70.35]);   // Right South Courtyard Gate Pillar

    if (this.courtyardBenchConfigs) {
      for (const bc of this.courtyardBenchConfigs) {
        const isRotatedX = Math.abs(Math.sin(bc.rotY)) > 0.7;
        const halfX = isRotatedX ? 0.28 : 1.18;
        const halfZ = isRotatedX ? 1.18 : 0.28;
        obs.push([bc.x - halfX, bc.x + halfX, bc.z - halfZ, bc.z + halfZ]);
      }
    }

    this.staticObstacles = obs;
    this.staticObstaclesWithBoards = [
      ...obs,
      [-10.15, -8.15, -6.45, -5.25],
      [8.15, 10.15, -6.45, -5.25]
    ];
  }

  clampBasilicaBounds(x, z) {
    const clampedZ = Math.max(-9.05, Math.min(68.8, z));
    let maxAbsX = 12.68;
    if (clampedZ > 33.15) {
      maxAbsX = 26.2; // Grand Exterior Courtyard Plaza around Hang Đá Bêlem & Nhà Sinh Hoạt Giáo Xứ
    } else if (clampedZ >= -6.55 && clampedZ <= 1.10) {
      maxAbsX = 16.35; // Transept Shrines
    }
    const clampedX = Math.max(-maxAbsX, Math.min(maxAbsX, x));
    return { x: clampedX, z: clampedZ };
  }

  resolveFreeRoamMovement(prevX, prevZ, rawX, rawZ, radius = 0.27) {
    let { x, z } = this.clampBasilicaBounds(rawX, rawZ);

    const obstacles =
      !this.donationBoards.left || this.donationBoards.left.group.visible
        ? this.staticObstaclesWithBoards
        : this.staticObstacles;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obstacles.length; i++) {
        const [minX, maxX, minZ, maxZ] = obstacles[i];
        const closestX = Math.max(minX, Math.min(x, maxX));
        const closestZ = Math.max(minZ, Math.min(z, maxZ));
        const dx = x - closestX;
        const dz = z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            x += (dx / dist) * push;
            z += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(x - minX);
            const penRight = Math.abs(maxX - x);
            const penFront = Math.abs(z - minZ);
            const penBack = Math.abs(maxZ - z);
            const minPen = Math.min(penLeft, penRight, penFront, penBack);
            if (minPen === penLeft) x = minX - radius;
            else if (minPen === penRight) x = maxX + radius;
            else if (minPen === penFront) z = minZ - radius;
            else z = maxZ + radius;
          }
        }
      }
      const b = this.clampBasilicaBounds(x, z);
      x = b.x;
      z = b.z;
    }

    const y = this.getFloorElevationAt(x, z);
    return { x, y, z };
  }

  findNearestPewSeat(x, z, maxDist = 1.55, occupiedSet = null) {
    let bestIdx = -1;
    let bestDist = maxDist;
    for (let i = 0; i < this.pewSeatPositions.length; i++) {
      if (occupiedSet && occupiedSet.has(i)) continue;
      const s = this.pewSeatPositions[i];
      if (!s) continue;
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx !== -1 ? { seatIndex: bestIdx, seat: this.pewSeatPositions[bestIdx], dist: bestDist } : null;
  }

  findNearestCourtyardBenchSeat(x, z, maxDist = 2.0, occupiedCoords = []) {
    if (!this.courtyardBenchSeats || !this.courtyardBenchSeats.length) return null;
    let bestSeat = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.courtyardBenchSeats.length; i++) {
      const s = this.courtyardBenchSeats[i];
      if (!s) continue;
      if (
        Array.isArray(occupiedCoords) &&
        occupiedCoords.some((oc) => Math.hypot(oc.x - s.x, oc.z - s.z) < 0.38)
      ) {
        continue;
      }
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bestDist) {
        bestDist = d;
        bestSeat = s;
      }
    }
    return bestSeat ? { seatIndex: bestSeat.seatIndex, seat: bestSeat, dist: bestDist } : null;
  }

  findCourtyardBenchSeatByBenchIndex(benchIndex, x, z, occupiedCoords = []) {
    if (!this.courtyardBenchSeats || !this.courtyardBenchSeats.length) return null;
    let bestSeat = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.courtyardBenchSeats.length; i++) {
      const s = this.courtyardBenchSeats[i];
      if (!s || s.benchIndex !== benchIndex) continue;
      if (
        Array.isArray(occupiedCoords) &&
        occupiedCoords.some((oc) => Math.hypot(oc.x - s.x, oc.z - s.z) < 0.38)
      ) {
        continue;
      }
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bestDist) {
        bestDist = d;
        bestSeat = s;
      }
    }
    if (!bestSeat) {
      return this.findNearestCourtyardBenchSeat(x, z, 30.0, occupiedCoords);
    }
    return { seatIndex: bestSeat.seatIndex, seat: bestSeat, dist: bestDist };
  }

  findNearestKneelSlot(x, z, maxDist = 1.95, occupiedSet = null) {
    let bestIdx = -1;
    let bestDist = maxDist;
    for (let i = 0; i < this.kneelSlotPositions.length; i++) {
      if (occupiedSet && occupiedSet.has(i)) continue;
      const s = this.kneelSlotPositions[i];
      if (!s) continue;
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx !== -1 ? { slotIndex: bestIdx, slot: this.kneelSlotPositions[bestIdx], dist: bestDist } : null;
  }

  isNearCandleStand(x, z, maxDist = 2.65) {
    const dLeftSanc = Math.hypot(x - (-5.85), z - (-8.25));
    const dRightSanc = Math.hypot(x - 5.85, z - (-8.25));
    const dMarian = Math.hypot(x - (-16.15), z - (-4.55));
    const dJoseph = Math.hypot(x - 16.15, z - (-4.55));
    const dCenterFront = z < -6.1 && Math.abs(x) < 2.8 ? 1.5 : 99;
    return Math.min(dLeftSanc, dRightSanc, dMarian, dJoseph, dCenterFront) <= maxDist;
  }

  getNearestDonationBoardSide(x, z, maxDist = 2.45) {
    if (this.donationBoards.left && !this.donationBoards.left.group.visible) return null;
    const dLeft = Math.hypot(x - (-8.85), z - (-5.35));
    const dRight = Math.hypot(x - 8.85, z - (-5.35));
    if (Math.min(dLeft, dRight) > maxDist) return null;
    return dRight < dLeft ? 'right' : 'left';
  }

  isNearDonationBoard(x, z, maxDist = 2.45) {
    return this.getNearestDonationBoardSide(x, z, maxDist) !== null;
  }

  isNearConfessionalBooth(x, z, maxDist = 2.75) {
    if (!this.confessionalBooth) return false;
    const dFront = Math.hypot(x - (-9.05), z - 27.35);
    const dCenter = Math.hypot(x - this.confessionalBooth.worldX, z - this.confessionalBooth.worldZ);
    return Math.min(dFront, dCenter) <= maxDist;
  }

  isNearGrottoDonationBox(x, z, maxDist = 1.75) {
    if (!this.grottoDonationBox || !this.grottoDonationBox.group.visible) return false;
    return Math.hypot(x - this.grottoDonationBox.worldX, z - this.grottoDonationBox.worldZ) <= maxDist;
  }

  isNearMarianShrine(x, z, maxDist = 2.85) {
    if (x > -12.2 || z < -6.2 || z > 0.8) return false;
    return Math.hypot(x - (-15.35), z - (-2.8)) <= maxDist;
  }

  findNearestMarianKneelSpot(x, z) {
    if (!this.marianKneelPositions.length) {
      return { x: -15.35, y: 0, z: -2.8, rotY: -Math.PI / 2 };
    }
    let best = this.marianKneelPositions[0];
    let bestDist = Infinity;
    for (const sp of this.marianKneelPositions) {
      const d = Math.hypot(x - sp.x, z - sp.z);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }

  isNearJosephShrine(x, z, maxDist = 2.85) {
    if (x < 12.2 || z < -6.2 || z > 0.8) return false;
    return Math.hypot(x - 15.35, z - (-2.8)) <= maxDist;
  }

  findNearestJosephKneelSpot(x, z) {
    if (!this.josephKneelPositions.length) {
      return { x: 15.35, y: 0, z: -2.8, rotY: Math.PI / 2 };
    }
    let best = this.josephKneelPositions[0];
    let bestDist = Infinity;
    for (const sp of this.josephKneelPositions) {
      const d = Math.hypot(x - sp.x, z - sp.z);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }

  isNearNativityGrotto(x, z, maxDist = 3.25) {
    if (x < 11.8 || x > 18.2 || z < 41.5 || z > 51.5) return false;
    const dx = Math.abs(x - 16.15);
    const dz = Math.max(0, Math.abs(z - 46.5) - 2.6);
    return Math.hypot(dx, dz) <= maxDist;
  }

  findNearestGrottoKneelSpot(x, z) {
    if (!this.grottoKneelPositions.length) {
      return { x: 16.15, y: 0, z: 46.5 };
    }
    let best = this.grottoKneelPositions[0];
    let bestDist = Infinity;
    for (const sp of this.grottoKneelPositions) {
      const d = Math.hypot(x - sp.x, z - sp.z);
      if (d < bestDist) {
        bestDist = d;
        best = sp;
      }
    }
    return best;
  }

  isNearCommunityHall(x, z, maxDist = 4.25) {
    if (x > -10.5 || x < -25.2 || z < 37.8 || z > 55.2) return false;
    // Inside the house or on the front porch (x ∈ [-24.5, -13.2], z ∈ [38.2, 54.8]) is always within interaction range!
    if (x <= -13.2 && x >= -24.6 && z >= 38.2 && z <= 54.8) return true;
    const dx = Math.max(0, x - (-13.6));
    const dz = Math.max(0, Math.abs(z - 46.5) - 4.5);
    return Math.hypot(dx, dz) <= maxDist;
  }

  setTimeOverrideMode(mode = 'auto') {
    const allowed = ['auto', 'day', 'sunset', 'night'];
    this.timeOverrideMode = allowed.includes(mode) ? mode : 'auto';
    return this.timeOverrideMode;
  }

  cycleTimeOverrideMode() {
    const order = ['auto', 'day', 'sunset', 'night'];
    const curIdx = order.indexOf(this.timeOverrideMode);
    this.timeOverrideMode = order[(curIdx + 1) % order.length];
    return this.timeOverrideMode;
  }

  triggerHourlyBellRing(hour, elapsedSec = 0) {
    const normHour = ((Math.floor(hour) % 24) + 24) % 24;
    const strikeCount = normHour % 12 === 0 ? 12 : normHour % 12;
    const isMidnight = normHour === 0;
    const isAngelus = normHour === 6 || normHour === 12 || normHour === 18;
    const strikeEvents = [];

    if (isMidnight) {
      // 12h Đêm (00:00 — Đêm Thánh Bêlem): Extended solemn 24.5s Midnight Cathedral Peal
      const chimeTimes = [0.08, 0.88, 1.68];
      for (let i = 0; i < chimeTimes.length; i++) {
        strikeEvents.push({
          time: chimeTimes[i],
          kind: 'chime',
          freq: 523.25,
          subFreq: 261.63,
          amp: 0.54,
          decay: 4.0,
          bellIdx: i % 4
        });
      }
      const tollCount = 10;
      const firstTollTime = 2.90;
      const tollInterval = 2.10;
      for (let i = 0; i < tollCount; i++) {
        strikeEvents.push({
          time: firstTollTime + i * tollInterval,
          kind: 'toll',
          tollIndex: i + 1,
          totalTolls: tollCount,
          freq: 392.0,
          subFreq: 196.0,
          amp: 0.62,
          decay: 5.2,
          bellIdx: -1
        });
      }
    } else {
      // Regular canonical hours (06:00, 12:00, 18:00): 4 slow, solemn cast-bronze strikes (~10.5s total duration)
      const tollCount = 4;
      const firstTollTime = 0.08;
      const tollInterval = 2.40;
      for (let i = 0; i < tollCount; i++) {
        strikeEvents.push({
          time: firstTollTime + i * tollInterval,
          kind: 'toll',
          tollIndex: i + 1,
          totalTolls: tollCount,
          freq: 392.0,
          subFreq: 196.0,
          amp: 0.58,
          decay: 4.8,
          bellIdx: -1
        });
      }
    }

    const lastStrikeRelTime = strikeEvents[strikeEvents.length - 1].time;
    const totalDuration = isMidnight ? 24.5 : 10.5;
    const mode = isMidnight ? 'midnight' : 'hourly';

    this.bellRingState = {
      active: true,
      mode,
      hour: normHour,
      strikeCount,
      isAngelus,
      startedAtElapsed: elapsedSec,
      lastStrikeRelTime,
      totalDuration,
      strikeEvents,
      lastTriggeredEventIdx: -1,
      lastTriggeredStrikeAt: elapsedSec,
      lastTriggeredKind: 'toll'
    };

    this.dayNightState.bellRinging = true;
    this.dayNightState.bellMode = mode;
    this.dayNightState.bellHour = normHour;

    if (typeof this.onHourlyBellTrigger === 'function') {
      this.onHourlyBellTrigger(normHour, this.bellRingState);
    }

    return this.bellRingState;
  }

  triggerPreMassBellRing(elapsedSec = 0) {
    // 5 solemn, unhurried swinging church bell strikes spaced 2.10s apart (~11.5s total duration)
    const strikeEvents = [];
    const strikeCount = 5;
    const firstTollTime = 0.08;
    const tollInterval = 2.10;
    for (let i = 0; i < strikeCount; i++) {
      strikeEvents.push({
        time: firstTollTime + i * tollInterval,
        kind: 'toll',
        tollIndex: i + 1,
        totalTolls: strikeCount,
        freq: 392.0,
        subFreq: 196.0,
        amp: 0.62,
        decay: 5.0,
        bellIdx: -1
      });
    }

    const lastStrikeRelTime = firstTollTime + (strikeCount - 1) * tollInterval;
    const totalDuration = 11.5;
    const curHour = Math.floor(this.dayNightState.clockSolarHour || 9) % 24;

    this.bellRingState = {
      active: true,
      mode: 'pre_mass',
      hour: curHour,
      strikeCount,
      isAngelus: false,
      startedAtElapsed: elapsedSec,
      lastStrikeRelTime,
      totalDuration,
      strikeEvents,
      lastTriggeredEventIdx: -1,
      lastTriggeredStrikeAt: elapsedSec,
      lastTriggeredKind: 'toll'
    };

    this.dayNightState.bellRinging = true;
    this.dayNightState.bellMode = 'pre_mass';
    this.dayNightState.bellHour = curHour;

    if (typeof this.onHourlyBellTrigger === 'function') {
      this.onHourlyBellTrigger(curHour, this.bellRingState);
    }

    return this.bellRingState;
  }

  stopBellRing() {
    if (this.bellRingState) {
      this.bellRingState.active = false;
    }
    this.dayNightState.bellRinging = false;
  }

  updateTowerBellsAnimation(elapsedSec, dt) {
    // 1. Rotate 3D Hour & Minute Hands on all 6 Bell Tower Clock Faces continuously
    if (this.clockHandSets && this.clockHandSets.length > 0) {
      const cHour =
        typeof this.dayNightState.clockSolarHour === 'number'
          ? this.dayNightState.clockSolarHour
          : this.dayNightState.solarHour || 9.5;
      const minuteFrac = cHour - Math.floor(cHour);
      const hourFrac = (cHour % 12) / 12;
      const minRotZ = -minuteFrac * Math.PI * 2;
      const hourRotZ = -hourFrac * Math.PI * 2;
      for (let i = 0; i < this.clockHandSets.length; i++) {
        const ch = this.clockHandSets[i];
        ch.minuteHandPivot.rotation.z = minRotZ;
        ch.hourHandPivot.rotation.z = hourRotZ;
      }
    }

    // 2. Animate Swinging & Vibrating 3D Bronze Church Bells in the Twin Belfry Arches
    const st = this.bellRingState;
    if (!st || !st.active) {
      // Smoothly return any residual rotation to rest
      for (let i = 0; i < this.towerBells.length; i++) {
        const b = this.towerBells[i];
        const damp = Math.min(1, dt * 6.0);
        b.pivotGroup.rotation.z += (0 - b.pivotGroup.rotation.z) * damp;
        b.pivotGroup.rotation.x += (0 - b.pivotGroup.rotation.x) * damp;
        b.clapperPivot.rotation.z += (0 - b.clapperPivot.rotation.z) * damp;
        b.clapperPivot.rotation.x += (0 - b.clapperPivot.rotation.x) * damp;
        b.shellGroup.rotation.set(0, 0, 0);
        b.shellGroup.position.set(0, 0, 0);
        b.shellGroup.scale.set(1, 1, 1);
      }
      return;
    }

    const relT = elapsedSec - st.startedAtElapsed;
    if (relT > st.totalDuration) {
      st.active = false;
      this.dayNightState.bellRinging = false;
      return;
    }

    // Trigger each bell strike in real time as the 3D bell swings & clapper impacts
    for (let i = st.lastTriggeredEventIdx + 1; i < st.strikeEvents.length; i++) {
      const ev = st.strikeEvents[i];
      if (relT >= ev.time) {
        st.lastTriggeredEventIdx = i;
        st.lastTriggeredStrikeAt = elapsedSec;
        st.lastTriggeredKind = ev.kind;
        if (typeof this.onBellStrike === 'function') {
          this.onBellStrike(ev, st);
        }
      } else {
        break;
      }
    }

    // Pendulum swing envelope: smooth ramp-up -> full tolling swing -> natural pendulum ring-down
    let swingEnv = 1.0;
    if (relT < 1.1) {
      const u = Math.max(0, relT / 1.1);
      swingEnv = u * u * (3 - 2 * u);
    } else if (relT > st.lastStrikeRelTime + 0.35) {
      const ringDownSpan = Math.max(0.5, st.totalDuration - (st.lastStrikeRelTime + 0.35));
      const u = Math.min(1, (relT - (st.lastStrikeRelTime + 0.35)) / ringDownSpan);
      swingEnv = Math.pow(1 - u, 1.85);
    }

    // Gentle metallic resonance tremor ("rung chuông") right after each clapper strike
    const dtStrike = Math.max(0, elapsedSec - st.lastTriggeredStrikeAt);
    const vibEnv =
      dtStrike < 1.15
        ? Math.exp(-dtStrike * 4.8) * 0.68
        : 0;
    const vibSin = Math.sin(dtStrike * 135.0) * vibEnv;
    const vibCos = Math.cos(dtStrike * 165.0) * vibEnv;

    const omega = (Math.PI * 2) / 2.20; // Slow, heavy, majestic cathedral bell pendulum period (2.20s)

    for (let i = 0; i < this.towerBells.length; i++) {
      const b = this.towerBells[i];
      const phase = (b.archSide < 0 ? 0 : Math.PI) + (b.towerSide < 0 ? 0 : 0.45);
      const sinSwing = Math.sin(relT * omega + phase);
      const cosSwing = Math.cos(relT * omega + phase);

      // Smooth yoke & wheel pendulum swing
      b.pivotGroup.rotation.z = sinSwing * 0.36 * swingEnv;
      b.pivotGroup.rotation.x = cosSwing * 0.22 * swingEnv;

      // Articulated clapper swings cleanly inside the bronze bell
      const clapRaw = Math.sin(relT * omega + phase - 0.34);
      const clapSnap = Math.sign(clapRaw) * Math.pow(Math.abs(clapRaw), 0.68);
      b.clapperPivot.rotation.z = (clapSnap * 0.44 + vibSin * 0.12) * swingEnv;
      b.clapperPivot.rotation.x =
        (Math.cos(relT * omega + phase - 0.34) * 0.28 + vibCos * 0.10) * swingEnv;

      // Subtle cast-bronze shell vibration shudder when struck
      b.shellGroup.rotation.z = vibSin * 0.048;
      b.shellGroup.rotation.x = vibCos * 0.038;
      b.shellGroup.position.x = vibSin * 0.024;
      b.shellGroup.position.z = vibCos * 0.018;
      const radialPulse = 1 + vibSin * 0.020;
      b.shellGroup.scale.set(radialPulse, 1 - vibSin * 0.012, radialPulse);
    }

    // Pulse the golden belfry glow in both towers with each bell strike
    for (let i = 0; i < this.belfryGlows.length; i++) {
      const bg = this.belfryGlows[i];
      const glowScale = bg.baseScale + vibEnv * 2.8 + swingEnv * 0.75;
      bg.sprite.scale.set(glowScale, glowScale, 1);
      bg.sprite.material.opacity = Math.min(1.0, bg.baseOpacity + vibEnv * 0.28);
    }
  }

  updateDayNightAndGrottoLights(elapsedSec) {
    // 1 real hour (3,600,000 ms) = 1 full continuous day+night cycle:
    // - First 75% of the hour (~45 mins): Daylight & Golden Hours (05:30 -> 19:15)
    // - Remaining 25% of the hour (~15 mins): Starry Bethlehem Night (19:15 -> 05:30)
    const CYCLE_MS = 3600000;
    const nowMs = Date.now() + (this.clockSkewMs || 0);
    const u = (((nowMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS) / CYCLE_MS;
    const autoSolarHour =
      u < 0.75
        ? 5.5 + (u / 0.75) * 13.75 // 05:30 .. 19:15 (75% of real hour)
        : (19.25 + ((u - 0.75) / 0.25) * 10.25) % 24; // 19:15 .. 05:30 (25% of real hour)

    let solarHour = autoSolarHour;
    if (this.timeOverrideMode === 'day') {
      solarHour = 10.25;
    } else if (this.timeOverrideMode === 'sunset') {
      solarHour = 17.65;
    } else if (this.timeOverrideMode === 'night') {
      solarHour = 22.0;
    }

    // Game clock always advances so every 1 hour in game triggers the cathedral bell tower
    const clockSolarHour = this.timeOverrideMode === 'auto' ? solarHour : autoSolarHour;
    const hh = Math.floor(clockSolarHour) % 24;
    const mm = Math.floor((clockSolarHour - Math.floor(clockSolarHour)) * 60);
    const minuteKey = hh * 60 + mm;
    if (minuteKey !== this._lastClockMinuteKey) {
      this._lastClockMinuteKey = minuteKey;
      this.dayNightState.clockText = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
    this.dayNightState.clockSolarHour = clockSolarHour;

    const syncedSec = nowMs * 0.001;
    if (this._lastBellGameHour === null) {
      this._lastBellGameHour = hh;
    } else if (hh !== this._lastBellGameHour) {
      this._lastBellGameHour = hh;
      // Only auto-ring at canonical 6-hour marks (06:00 Sáng, 12:00 Trưa, 18:00 Chiều, 00:00 Đêm)
      // and enforce a minimum 6-minute real-time cooldown so the bell never rings too frequently!
      const isCanonicalBellHour = hh === 6 || hh === 12 || hh === 18 || hh === 0;
      const sinceLastAutoSec = syncedSec - (this._lastAutoBellSyncedSec || -999);
      const minCooldownSec = hh === 0 ? 120 : 360;
      if (isCanonicalBellHour && sinceLastAutoSec >= minCooldownSec) {
        this._lastAutoBellSyncedSec = syncedSec;
        this.triggerHourlyBellRing(hh, elapsedSec);
      }
    }

    let phaseKey = 'day';
    let phaseLabel = 'Ban ngày';
    let icon = '☀️';
    if (solarHour >= 5.2 && solarHour < 7.2) {
      phaseKey = 'dawn';
      phaseLabel = 'Bình minh';
      icon = '🌅';
    } else if (solarHour >= 7.2 && solarHour < 11.2) {
      phaseKey = 'morning';
      phaseLabel = 'Ban sáng';
      icon = '☀️';
    } else if (solarHour >= 11.2 && solarHour < 14.5) {
      phaseKey = 'noon';
      phaseLabel = 'Ban trưa';
      icon = '☀️';
    } else if (solarHour >= 14.5 && solarHour < 17.0) {
      phaseKey = 'afternoon';
      phaseLabel = 'Buổi chiều';
      icon = '🌤️';
    } else if (solarHour >= 17.0 && solarHour < 19.15) {
      phaseKey = 'sunset';
      phaseLabel = 'Hoàng hôn';
      icon = '🌇';
    } else {
      phaseKey = 'night';
      phaseLabel = 'Đêm Bêlem';
      icon = '🌙';
    }

    let k0 = DAY_NIGHT_KEYFRAMES[0];
    let k1 = DAY_NIGHT_KEYFRAMES[1];
    for (let i = 0; i < DAY_NIGHT_KEYFRAMES.length - 1; i++) {
      if (solarHour >= DAY_NIGHT_KEYFRAMES[i].h && solarHour <= DAY_NIGHT_KEYFRAMES[i + 1].h) {
        k0 = DAY_NIGHT_KEYFRAMES[i];
        k1 = DAY_NIGHT_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, k1.h - k0.h);
    const t = Math.max(0, Math.min(1, (solarHour - k0.h) / span));
    const smoothT = t * t * (3 - 2 * t);

    const nightFactor = k0.night + (k1.night - k0.night) * smoothT;
    this.dayNightState.solarHour = solarHour;
    this.dayNightState.phaseKey = phaseKey;
    this.dayNightState.phaseLabel = phaseLabel;
    this.dayNightState.icon = icon;
    this.dayNightState.nightFactor = nightFactor;
    this.dayNightState.mode = this.timeOverrideMode;

    // Sun & Moon positions along the celestial arc
    const dayArcAngle = ((solarHour - 5.5) / 13.75) * Math.PI; // 0 at 05:30, PI at 19:15
    const sunX = Math.cos(dayArcAngle) * 78;
    const sunY = Math.sin(dayArcAngle) * 72;
    const sunZ = 22 - Math.sin(dayArcAngle) * 14;

    if (this.sunGroup) {
      this.sunGroup.visible = sunY > -6;
      this.sunGroup.position.set(sunX, sunY, sunZ);
    }

    const nightHoursFrom19 = (solarHour >= 19.25 ? solarHour - 19.25 : solarHour + 4.75);
    const moonArcAngle = (nightHoursFrom19 / 10.25) * Math.PI;
    const moonX = -Math.cos(moonArcAngle) * 72;
    const moonY = Math.max(12, Math.sin(moonArcAngle) * 66);
    const moonZ = 28;
    if (this.moonGroup) {
      this.moonGroup.visible = nightFactor > 0.22;
      this.moonGroup.position.set(moonX, moonY, moonZ);
    }

    if (this.skyUniforms) {
      this._tmpZenithCol.setHex(k0.zenith).lerp(this._tmpHorizonCol.setHex(k1.zenith), smoothT);
      this.skyUniforms.uZenithColor.value.copy(this._tmpZenithCol);

      this._tmpHorizonCol.setHex(k0.horizon).lerp(this._tmpGroundCol.setHex(k1.horizon), smoothT);
      this.skyUniforms.uHorizonColor.value.copy(this._tmpHorizonCol);

      this._tmpGroundCol.setHex(k0.ground).lerp(this._tmpSunCol.setHex(k1.ground), smoothT);
      this.skyUniforms.uGroundColor.value.copy(this._tmpGroundCol);

      this._tmpSunCol.setHex(k0.sunGlow).lerp(this._tmpHemiSkyCol.setHex(k1.sunGlow), smoothT);
      this.skyUniforms.uSunGlowColor.value.copy(this._tmpSunCol);

      this.skyUniforms.uSunGlowStrength.value = k0.glowStr + (k1.glowStr - k0.glowStr) * smoothT;
      if (nightFactor < 0.65) {
        this.skyUniforms.uSunDir.value.set(sunX, Math.max(4, sunY), sunZ - 14).normalize();
      } else {
        this.skyUniforms.uSunDir.value.set(moonX, moonY, moonZ - 14).normalize();
      }
    }

    if (this.starField) {
      this.starField.material.opacity =
        Math.max(0, (nightFactor - 0.18) / 0.82) * (0.86 + Math.sin(elapsedSec * 2.4) * 0.14);
      this.starField.rotation.y = elapsedSec * 0.004;
    }

    if (this.hemiLight) {
      this._tmpHemiSkyCol.setHex(k0.hemiSky).lerp(this._tmpHemiGndCol.setHex(k1.hemiSky), smoothT);
      this.hemiLight.color.copy(this._tmpHemiSkyCol);
      this._tmpHemiGndCol.setHex(k0.hemiGnd).lerp(this._tmpFogCol.setHex(k1.hemiGnd), smoothT);
      this.hemiLight.groundColor.copy(this._tmpHemiGndCol);
      this.hemiLight.intensity = k0.hemiInt + (k1.hemiInt - k0.hemiInt) * smoothT;
    }

    if (this.dirLight) {
      this._tmpSunCol.setHex(k0.dirCol).lerp(this._tmpFogCol.setHex(k1.dirCol), smoothT);
      this.dirLight.color.copy(this._tmpSunCol);
      this.dirLight.intensity = k0.dirInt + (k1.dirInt - k0.dirInt) * smoothT;
      if (nightFactor < 0.65) {
        this.dirLight.position.set(
          Math.max(-16, Math.min(16, sunX * 0.22)),
          Math.max(14, sunY * 0.36),
          14
        );
      } else {
        this.dirLight.position.set(5.5, 24, 16);
      }
    }

    if (this.scene && this.scene.fog) {
      this._tmpFogCol.setHex(0x261408).lerp(this.skyUniforms.uHorizonColor.value, 0.35);
      this.scene.fog.color.copy(this._tmpFogCol);
    }

    // Animate 6 Fairy String Light Channels (Multi-pattern Vietnamese Christmas chasing & twinkling!)
    const nightBoost = 0.72 + nightFactor * 0.28;
    const patternMode = Math.floor(elapsedSec / 6.5) % 3;
    for (let ch = 0; ch < this.fairyLightChannels.length; ch++) {
      const fc = this.fairyLightChannels[ch];
      let wave = 0.5;
      if (patternMode === 0) {
        // Mode 0: Chasing wave (Đèn nháy đuổi vòng quanh hang đá & cây thông)
        wave = 0.5 + 0.5 * Math.sin(elapsedSec * 6.8 - fc.phase * 1.5);
      } else if (patternMode === 1) {
        // Mode 1: Alternating even/odd festival twinkle (Nhấp nháy đôi)
        const s = Math.sin(elapsedSec * 5.2 + (ch % 2) * Math.PI);
        wave = s > 0 ? 0.95 : 0.18;
      } else {
        // Mode 2: Sparkling diamond shimmer (Lấp lánh sao đêm)
        wave =
          0.55 +
          0.30 * Math.sin(elapsedSec * 9.5 + fc.phase * 2.0) +
          0.15 * Math.cos(elapsedSec * 14.2 - ch);
      }
      const bright = Math.max(0.12, Math.min(1.0, wave)) * nightBoost;
      fc.mat.color.copy(fc.darkColor).lerp(bright > 0.72 ? fc.altColor : fc.baseColor, bright);
    }

    // Animate Star of Bethlehem, Baby Jesus Halo & Grotto Lights
    if (this.bethlehemStarHalo) {
      const s = (5.2 + nightFactor * 1.4) + Math.sin(elapsedSec * 3.4) * 0.45;
      this.bethlehemStarHalo.scale.set(s, s, 1);
    }
    if (this.babyJesusHalo) {
      const bs = 2.25 + Math.sin(elapsedSec * 2.8) * 0.22;
      this.babyJesusHalo.scale.set(bs, bs, 1);
    }
    for (const gl of this.grottoPointLights) {
      gl.light.intensity =
        gl.base * (1.0 + nightFactor * 0.38) + Math.sin(elapsedSec * 2.6 + gl.phase) * 0.35;
    }
    for (let i = 0; i < this.courtyardLanternHalos.length; i++) {
      const lh = this.courtyardLanternHalos[i];
      const ls = (1.85 + nightFactor * 0.85) + Math.sin(elapsedSec * 3.1 + i) * 0.14;
      lh.scale.set(ls, ls, 1);
    }
  }

  update(elapsedSec, dt) {
    this.updateDayNightAndGrottoLights(elapsedSec);
    this.updateTowerBellsAnimation(elapsedSec, dt);

    for (const f of this.altarFlames) {
      const flicker =
        0.92 + Math.sin(elapsedSec * 7.5 + f.phase) * 0.08 + Math.cos(elapsedSec * 13.1 + f.phase) * 0.04;
      f.sprite.scale.set(0.30 * flicker, 0.54 * flicker, 1);
      f.sprite.position.y = f.baseY + Math.sin(elapsedSec * 6.0 + f.phase) * 0.012;
    }

    for (const vc of this.votiveCandles) {
      if (!vc.lit) continue;
      const fl = 0.9 + Math.sin(elapsedSec * 8.2 + vc.phase) * 0.1;
      vc.flameSprite.scale.set(0.18 * fl, 0.32 * fl, 1);
    }

    for (const pl of this.sanctuaryPointLights) {
      pl.light.intensity = pl.base + Math.sin(elapsedSec * 2.1 + pl.phase) * 0.25;
    }

    if (this.crossHaloSprite) {
      const consecrationBoost =
        this.liturgicalEffectMode === 'elevate_host' ||
        this.liturgicalEffectMode === 'elevate_chalice' ||
        this.liturgicalEffectMode === 'blessing'
          ? 2.1
          : 0;
      const s = 8.4 + consecrationBoost + Math.sin(elapsedSec * 1.6) * 0.42;
      this.crossHaloSprite.scale.set(s, s, 1);
    }

    if (this.altarHostGroup && this.altarChaliceGroup) {
      const baseY = this.vesselBaseY || 2.45;
      const lerp = Math.min(1, dt * 3.8);

      let targetHostX = -0.17;
      let targetHostY = baseY + 0.03;
      let targetChaliceX = 0.18;
      let targetChaliceY = baseY;
      let targetHaloOpacity = 0.0;
      let targetBeamOpacity = 0.0;

      if (this.liturgicalEffectMode === 'offertory') {
        targetHostY = baseY + 0.30;
        targetChaliceY = baseY + 0.27;
        targetHaloOpacity = 0.45;
        targetBeamOpacity = 0.24;
      } else if (this.liturgicalEffectMode === 'elevate_host') {
        targetHostX = 0.0;
        targetHostY = baseY + 0.84 + Math.sin(elapsedSec * 2.2) * 0.03;
        targetHaloOpacity = 0.96;
        targetBeamOpacity = 0.62;
      } else if (this.liturgicalEffectMode === 'elevate_chalice') {
        targetChaliceX = 0.0;
        targetChaliceY = baseY + 0.78 + Math.sin(elapsedSec * 2.2) * 0.03;
        targetHaloOpacity = 0.88;
        targetBeamOpacity = 0.58;
      } else if (this.liturgicalEffectMode === 'communion') {
        targetHaloOpacity = 0.55;
        targetBeamOpacity = 0.32;
      } else if (this.liturgicalEffectMode === 'blessing') {
        targetHaloOpacity = 0.42;
        targetBeamOpacity = 0.55;
      }

      this.altarHostGroup.position.x += (targetHostX - this.altarHostGroup.position.x) * lerp;
      this.altarHostGroup.position.y += (targetHostY - this.altarHostGroup.position.y) * lerp;
      this.altarChaliceGroup.position.x += (targetChaliceX - this.altarChaliceGroup.position.x) * lerp;
      this.altarChaliceGroup.position.y += (targetChaliceY - this.altarChaliceGroup.position.y) * lerp;

      if (this.eucharistHaloSprite) {
        if (this.liturgicalEffectMode === 'elevate_chalice') {
          this.eucharistHaloSprite.position.set(
            this.altarChaliceGroup.position.x - this.altarHostGroup.position.x,
            this.altarChaliceGroup.position.y + 0.16 - this.altarHostGroup.position.y,
            0
          );
        } else {
          this.eucharistHaloSprite.position.set(0, 0, 0);
        }
        this.eucharistHaloSprite.material.opacity +=
          (targetHaloOpacity - this.eucharistHaloSprite.material.opacity) * lerp;
        const haloVisible = this.eucharistHaloSprite.material.opacity > 0.004;
        this.eucharistHaloSprite.visible = haloVisible;
        if (haloVisible) {
          const hs = 1.72 + Math.sin(elapsedSec * 3.0) * 0.18;
          this.eucharistHaloSprite.scale.set(hs, hs, 1);
        }
      }

      if (this.sanctuaryDivineBeam) {
        this.sanctuaryDivineBeam.material.opacity +=
          (targetBeamOpacity - this.sanctuaryDivineBeam.material.opacity) * lerp;
        this.sanctuaryDivineBeam.visible = this.sanctuaryDivineBeam.material.opacity > 0.004;
      }
    }

    for (const gr of this.godRays) {
      gr.mesh.material.opacity = gr.baseOpacity * (0.88 + Math.sin(elapsedSec * 1.1 + gr.phase) * 0.15);
    }

    if (this.dustParticles) {
      const posAttr = this.dustParticles.geometry.getAttribute('position');
      const arr = posAttr.array;
      const speeds = this.dustParticles.geometry.userData.speeds;
      const count = posAttr.count;
      const swayBase = elapsedSec * 0.8;
      const swayDt = 0.08 * dt;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        let y = arr[i3 + 1] + speeds[i] * dt;
        let x = arr[i3] + Math.sin(swayBase + i) * swayDt;
        if (y > 18.2) {
          y = 0.35;
          x = (Math.random() - 0.5) * 23.0;
        }
        arr[i3] = x;
        arr[i3 + 1] = y;
      }
      posAttr.needsUpdate = true;
    }

    for (let i = 0; i < 3; i++) {
      const slot = this.kneelSlotPositions[i];
      if (slot && slot.haloMesh) {
        slot.haloMesh.rotation.z = elapsedSec * 0.45;
      }
    }

    if (this.confessionalBooth) {
      const cb = this.confessionalBooth;
      const targetScaleX = cb.busy ? 1.0 : 0.26;
      const targetPosX = cb.busy ? 0.41 : 0.66;
      const cLerp = Math.min(1, dt * 7.5);
      cb.curtainMesh.scale.x += (targetScaleX - cb.curtainMesh.scale.x) * cLerp;
      cb.curtainMesh.position.x += (targetPosX - cb.curtainMesh.position.x) * cLerp;
      if (cb.grilleMat) {
        cb.grilleMat.emissiveIntensity = 0.78 + Math.sin(elapsedSec * 5.2) * 0.10;
      }
    }

    this.updateFlyingSantaSleigh(elapsedSec, dt);
  }

  // ==========================================================================
  // FLYING SANTA CLAUS & REINDEER SLEIGH IN THE COURTYARD SKY
  // ==========================================================================
  buildFlyingSantaSleigh() {
    if (this.santaSleighGroup) return;

    const rootGroup = new THREE.Group();
    rootGroup.rotation.order = 'YXZ';
    rootGroup.scale.setScalar(1.75);
    rootGroup.position.set(0, 20.5, 53.0);

    // Vivid sky-visible materials (fog: false so sky fog never dulls Santa)
    const crimsonVelvetMat = new THREE.MeshStandardMaterial({
      color: 0xc81422,
      roughness: 0.35,
      metalness: 0.15,
      emissive: 0x5c070e,
      emissiveIntensity: 0.75,
      fog: false
    });
    const santaSuitMat = new THREE.MeshStandardMaterial({
      color: 0xe01b28,
      roughness: 0.45,
      metalness: 0.08,
      emissive: 0x680a12,
      emissiveIntensity: 0.75,
      fog: false
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xffd966,
      roughness: 0.22,
      metalness: 0.85,
      emissive: 0x996b15,
      emissiveIntensity: 0.82,
      fog: false
    });
    const whiteFurMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.04,
      emissive: 0x565c68,
      emissiveIntensity: 0.65,
      fog: false
    });
    const darkLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x221a16,
      roughness: 0.45,
      metalness: 0.25,
      emissive: 0x0c0907,
      emissiveIntensity: 0.5,
      fog: false
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf7c29c,
      roughness: 0.55,
      metalness: 0.05,
      emissive: 0x583622,
      emissiveIntensity: 0.55,
      fog: false
    });
    const deerFurMat = new THREE.MeshStandardMaterial({
      color: 0x8a5229,
      roughness: 0.55,
      metalness: 0.08,
      emissive: 0x3b1f0c,
      emissiveIntensity: 0.65,
      fog: false
    });
    const deerBellyMat = new THREE.MeshStandardMaterial({
      color: 0xdcc09e,
      roughness: 0.6,
      metalness: 0.05,
      emissive: 0x4e3c26,
      emissiveIntensity: 0.55,
      fog: false
    });
    const antlerMat = new THREE.MeshStandardMaterial({
      color: 0xf4dfb8,
      roughness: 0.4,
      metalness: 0.2,
      emissive: 0x6b552c,
      emissiveIntensity: 0.65,
      fog: false
    });
    const sackMat = new THREE.MeshStandardMaterial({
      color: 0xc69453,
      roughness: 0.72,
      metalness: 0.05,
      emissive: 0x4a3114,
      emissiveIntensity: 0.58,
      fog: false
    });
    const rudolphNoseMat = new THREE.MeshBasicMaterial({
      color: 0xff222b,
      fog: false
    });
    const lanternCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b8,
      fog: false
    });

    // ------------------------------------------------------------------------
    // 1. ROYAL CRIMSON & GOLD SLEIGH (z = -2.4 .. +0.85)
    // ------------------------------------------------------------------------
    const sleighGroup = new THREE.Group();
    rootGroup.add(sleighGroup);

    // Golden Runners / Skis underneath
    const runnerGeo = new THREE.BoxGeometry(0.10, 0.09, 3.65);
    const curlGeo = new THREE.TorusGeometry(0.32, 0.05, 8, 16, Math.PI * 1.15);
    const strutGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8);
    for (const side of [-1, 1]) {
      const rx = side * 0.78;
      const runner = new THREE.Mesh(runnerGeo, goldTrimMat);
      runner.position.set(rx, -0.58, -0.78);
      sleighGroup.add(runner);

      const curl = new THREE.Mesh(curlGeo, goldTrimMat);
      curl.rotation.y = Math.PI * 0.5;
      curl.rotation.z = -Math.PI * 0.15;
      curl.position.set(rx, -0.26, 1.02);
      sleighGroup.add(curl);

      for (const sz of [-2.05, -0.85, 0.35]) {
        const strut = new THREE.Mesh(strutGeo, goldTrimMat);
        strut.position.set(rx, -0.34, sz);
        sleighGroup.add(strut);
      }
    }

    // Crossbars between runners
    const crossBarGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.56, 8);
    for (const cz of [-2.05, 0.35]) {
      const bar = new THREE.Mesh(crossBarGeo, goldTrimMat);
      bar.rotation.z = Math.PI * 0.5;
      bar.position.set(0, -0.45, cz);
      sleighGroup.add(bar);
    }

    // Sleigh Hull Floor & Sculpted Side Walls
    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.16, 2.95), crimsonVelvetMat);
    floorMesh.position.set(0, -0.10, -0.82);
    sleighGroup.add(floorMesh);

    const sideWallGeo = new THREE.BoxGeometry(0.12, 0.76, 2.85);
    const sideTrimGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.92, 10);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(sideWallGeo, crimsonVelvetMat);
      wall.position.set(side * 0.74, 0.32, -0.82);
      sleighGroup.add(wall);

      const trim = new THREE.Mesh(sideTrimGeo, goldTrimMat);
      trim.rotation.x = Math.PI * 0.5;
      trim.position.set(side * 0.74, 0.72, -0.82);
      sleighGroup.add(trim);
    }

    // High Royal Backrest & Curved Front Cowl
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.05, 0.16), crimsonVelvetMat);
    backrest.position.set(0, 0.46, -2.22);
    backrest.rotation.x = -0.18;
    sleighGroup.add(backrest);

    const backCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.79, 0.16, 16, 1, false, 0, Math.PI), goldTrimMat);
    backCrest.rotation.x = Math.PI * 0.5 - 0.18;
    backCrest.rotation.z = Math.PI * 0.5;
    backCrest.position.set(0, 0.98, -2.31);
    sleighGroup.add(backCrest);

    const frontHood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 0.18), crimsonVelvetMat);
    frontHood.position.set(0, 0.25, 0.58);
    frontHood.rotation.x = 0.36;
    sleighGroup.add(frontHood);

    const frontTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.62, 10), goldTrimMat);
    frontTrim.rotation.z = Math.PI * 0.5;
    frontTrim.position.set(0, 0.58, 0.69);
    sleighGroup.add(frontTrim);

    // Plush Seat Bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.24, 0.68), goldTrimMat);
    bench.position.set(0, 0.12, -0.42);
    sleighGroup.add(bench);

    // Warm Golden Sleigh Lanterns & Soft Sky Glow
    for (const side of [-1, 1]) {
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lanternCoreMat);
      lantern.position.set(side * 0.82, 0.62, 0.64);
      sleighGroup.add(lantern);

      if (this.textures.softGlow) {
        const lSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.softGlow,
            color: 0xffdf80,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false
          })
        );
        lSprite.scale.set(1.45, 1.45, 1);
        lSprite.position.copy(lantern.position);
        sleighGroup.add(lSprite);
      }
    }

    // ------------------------------------------------------------------------
    // 2. OVERFLOWING TOY SACK & COLORFUL CHRISTMAS GIFT BOXES (z = -1.55)
    // ------------------------------------------------------------------------
    const toySack = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), sackMat);
    toySack.scale.set(1.12, 1.18, 0.95);
    toySack.position.set(-0.12, 0.68, -1.52);
    sleighGroup.add(toySack);

    const giftConfigs = [
      { pos: [0.38, 0.56, -1.35], size: [0.46, 0.44, 0.44], col: 0x168d46 },
      { pos: [-0.36, 0.52, -1.02], size: [0.40, 0.38, 0.40], col: 0x1e5ec9 },
      { pos: [0.18, 0.95, -1.48], size: [0.38, 0.36, 0.38], col: 0xd92662 },
      { pos: [-0.15, 1.28, -1.55], size: [0.34, 0.34, 0.34], col: 0x8b2fc9 }
    ];
    for (const gc of giftConfigs) {
      const gMat = new THREE.MeshStandardMaterial({
        color: gc.col,
        roughness: 0.35,
        metalness: 0.15,
        emissive: gc.col,
        emissiveIntensity: 0.35,
        fog: false
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(gc.size[0], gc.size[1], gc.size[2]), gMat);
      box.position.set(gc.pos[0], gc.pos[1], gc.pos[2]);
      sleighGroup.add(box);

      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(gc.size[0] * 1.04, gc.size[1] * 1.04, gc.size[2] * 0.22),
        goldTrimMat
      );
      rib.position.copy(box.position);
      sleighGroup.add(rib);
    }

    // ------------------------------------------------------------------------
    // 3. SANTA CLAUS ("ÔNG GIÀ NOEL" WAVING FROM THE SLEIGH)
    // ------------------------------------------------------------------------
    const santaGroup = new THREE.Group();
    santaGroup.position.set(0, 0.25, -0.32);
    sleighGroup.add(santaGroup);

    // Plump Red Coat & Belly
    const santaTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.92, 14), santaSuitMat);
    santaTorso.position.set(0, 0.54, 0);
    santaGroup.add(santaTorso);

    const santaBelly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), santaSuitMat);
    santaBelly.scale.set(1.04, 0.95, 0.92);
    santaBelly.position.set(0, 0.48, 0.10);
    santaGroup.add(santaBelly);

    // White Fur Coat Hem & Vertical Trim
    const coatHem = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.08, 10, 20), whiteFurMat);
    coatHem.rotation.x = Math.PI * 0.5;
    coatHem.position.set(0, 0.12, 0.02);
    santaGroup.add(coatHem);

    const frontTrimStrip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.12), whiteFurMat);
    frontTrimStrip.position.set(0, 0.55, 0.44);
    santaGroup.add(frontTrimStrip);

    // Black Belt & Golden Buckle
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.055, 8, 20), darkLeatherMat);
    belt.rotation.x = Math.PI * 0.5;
    belt.position.set(0, 0.42, 0.06);
    santaGroup.add(belt);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), goldTrimMat);
    buckle.position.set(0, 0.42, 0.50);
    santaGroup.add(buckle);

    // Head, Rosy Nose & Fluffy White Beard
    const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), skinMat);
    santaHead.position.set(0, 1.18, 0.04);
    santaGroup.add(santaHead);

    const santaNose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), santaSuitMat);
    santaNose.position.set(0, 1.18, 0.31);
    santaGroup.add(santaNose);

    // Full Flowing White Beard
    const beardMain = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 12), whiteFurMat);
    beardMain.scale.set(1.05, 1.22, 0.85);
    beardMain.position.set(0, 0.98, 0.22);
    santaGroup.add(beardMain);

    for (const side of [-1, 1]) {
      const mustache = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), whiteFurMat);
      mustache.scale.set(1.35, 0.65, 0.75);
      mustache.position.set(side * 0.09, 1.11, 0.29);
      santaGroup.add(mustache);
    }

    // Iconic Red Santa Hat & White Pom-Pom
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.075, 10, 18), whiteFurMat);
    hatBrim.rotation.x = Math.PI * 0.5 - 0.15;
    hatBrim.position.set(0, 1.36, 0.02);
    santaGroup.add(hatBrim);

    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.58, 14), santaSuitMat);
    hatCone.position.set(0, 1.62, -0.06);
    hatCone.rotation.x = -0.35;
    santaGroup.add(hatCone);

    const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), whiteFurMat);
    hatPom.position.set(0, 1.88, -0.18);
    santaGroup.add(hatPom);

    // Left Arm (holding the golden reins forward)
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.56, 10), santaSuitMat);
    leftArm.position.set(0.42, 0.78, 0.22);
    leftArm.rotation.x = Math.PI * 0.36;
    leftArm.rotation.z = -0.22;
    santaGroup.add(leftArm);

    const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 12), whiteFurMat);
    leftCuff.position.set(0.48, 0.66, 0.46);
    santaGroup.add(leftCuff);

    // Right Arm (Animated Waving Arm to greet players!)
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(-0.42, 0.88, 0.04);
    santaGroup.add(rightArmPivot);

    const rightArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.62, 10), santaSuitMat);
    rightArmMesh.position.set(-0.18, 0.26, 0.05);
    rightArmMesh.rotation.z = 0.58;
    rightArmPivot.add(rightArmMesh);

    const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.045, 8, 12), whiteFurMat);
    rightCuff.position.set(-0.34, 0.50, 0.08);
    rightArmPivot.add(rightCuff);

    const rightMitten = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), whiteFurMat);
    rightMitten.position.set(-0.40, 0.58, 0.08);
    rightArmPivot.add(rightMitten);
    this.santaArmPivot = rightArmPivot;

    // ------------------------------------------------------------------------
    // 4. REINDEER TEAM (4 TEAM REINDEER + RUDOLPH LEADING AT THE FRONT)
    // ------------------------------------------------------------------------
    this.santaReindeers = [];
    const deerConfigs = [
      { x: -0.78, z: 2.35, isRudolph: false, phase: 0.0 },
      { x: 0.78, z: 2.35, isRudolph: false, phase: 1.4 },
      { x: -0.78, z: 4.35, isRudolph: false, phase: 2.8 },
      { x: 0.78, z: 4.35, isRudolph: false, phase: 4.2 },
      { x: 0.0, z: 6.35, isRudolph: true, phase: 5.5 }
    ];

    const bodyGeo = new THREE.CylinderGeometry(0.23, 0.25, 1.18, 10);
    const chestGeo = new THREE.SphereGeometry(0.25, 10, 10);
    const neckGeo = new THREE.CylinderGeometry(0.13, 0.18, 0.58, 10);
    const headGeo = new THREE.BoxGeometry(0.24, 0.24, 0.44);
    const snoutGeo = new THREE.BoxGeometry(0.16, 0.15, 0.24);
    const earGeo = new THREE.ConeGeometry(0.06, 0.20, 6);
    const tailGeo = new THREE.ConeGeometry(0.08, 0.24, 8);
    const legUpperGeo = new THREE.CylinderGeometry(0.065, 0.05, 0.52, 8);
    const legLowerGeo = new THREE.CylinderGeometry(0.048, 0.04, 0.44, 8);
    const antStemGeo = new THREE.CylinderGeometry(0.026, 0.035, 0.52, 6);
    const antTineGeo = new THREE.CylinderGeometry(0.018, 0.025, 0.28, 6);

    for (const dc of deerConfigs) {
      const deerGroup = new THREE.Group();
      deerGroup.position.set(dc.x, 0.02, dc.z);
      rootGroup.add(deerGroup);

      // Torso & Rump/Chest spheres
      const torso = new THREE.Mesh(bodyGeo, deerFurMat);
      torso.rotation.x = Math.PI * 0.5;
      torso.position.set(0, 0.34, 0);
      deerGroup.add(torso);

      const chest = new THREE.Mesh(chestGeo, deerBellyMat);
      chest.position.set(0, 0.32, 0.52);
      deerGroup.add(chest);

      const rump = new THREE.Mesh(chestGeo, deerFurMat);
      rump.position.set(0, 0.35, -0.52);
      deerGroup.add(rump);

      // White Upturned Tail
      const tail = new THREE.Mesh(tailGeo, whiteFurMat);
      tail.position.set(0, 0.52, -0.74);
      tail.rotation.x = -0.55;
      deerGroup.add(tail);

      // Neck & Festive Red/Gold Jingle Harness
      const neck = new THREE.Mesh(neckGeo, deerFurMat);
      neck.position.set(0, 0.66, 0.66);
      neck.rotation.x = 0.42;
      deerGroup.add(neck);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 8, 14), santaSuitMat);
      collar.rotation.x = Math.PI * 0.5 + 0.42;
      collar.position.set(0, 0.56, 0.62);
      deerGroup.add(collar);

      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), goldTrimMat);
      bell.position.set(0, 0.42, 0.78);
      deerGroup.add(bell);

      // Head, Snout & Ears
      const head = new THREE.Mesh(headGeo, deerFurMat);
      head.position.set(0, 0.94, 0.86);
      deerGroup.add(head);

      const snout = new THREE.Mesh(snoutGeo, deerBellyMat);
      snout.position.set(0, 0.90, 1.12);
      deerGroup.add(snout);

      const nose = new THREE.Mesh(
        new THREE.SphereGeometry(dc.isRudolph ? 0.085 : 0.055, 10, 10),
        dc.isRudolph ? rudolphNoseMat : darkLeatherMat
      );
      nose.position.set(0, 0.93, 1.26);
      deerGroup.add(nose);

      if (dc.isRudolph && this.textures.softGlow) {
        const noseHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.softGlow,
            color: 0xff2b36,
            transparent: true,
            opacity: 0.95,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            fog: false
          })
        );
        noseHalo.scale.set(1.35, 1.35, 1);
        noseHalo.position.set(0, 0.93, 1.30);
        deerGroup.add(noseHalo);
        this.santaRudolphHalo = noseHalo;
      }

      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(earGeo, deerFurMat);
        ear.position.set(side * 0.16, 1.08, 0.78);
        ear.rotation.z = -side * 0.65;
        deerGroup.add(ear);

        // Branching Golden-Ivory Antlers
        const antGroup = new THREE.Group();
        antGroup.position.set(side * 0.09, 1.06, 0.80);
        antGroup.rotation.z = -side * 0.38;
        antGroup.rotation.x = -0.25;
        deerGroup.add(antGroup);

        const stem = new THREE.Mesh(antStemGeo, antlerMat);
        stem.position.set(0, 0.25, 0);
        antGroup.add(stem);

        const tine1 = new THREE.Mesh(antTineGeo, antlerMat);
        tine1.position.set(side * 0.08, 0.24, 0.08);
        tine1.rotation.z = -side * 0.55;
        tine1.rotation.x = 0.45;
        antGroup.add(tine1);

        const tine2 = new THREE.Mesh(antTineGeo, antlerMat);
        tine2.position.set(-side * 0.05, 0.38, -0.06);
        tine2.rotation.z = side * 0.48;
        tine2.rotation.x = -0.35;
        antGroup.add(tine2);
      }

      // 4 Articulated Legs for Galloping Animation
      const makeLeg = (lx, lz) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 0.24, lz);
        deerGroup.add(pivot);

        const upper = new THREE.Mesh(legUpperGeo, deerFurMat);
        upper.position.set(0, -0.22, 0);
        pivot.add(upper);

        const lower = new THREE.Mesh(legLowerGeo, deerFurMat);
        lower.position.set(0, -0.56, -0.04);
        lower.rotation.x = -0.22;
        pivot.add(lower);

        const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.12), darkLeatherMat);
        hoof.position.set(0, -0.78, -0.06);
        pivot.add(hoof);
        return pivot;
      };

      const fl = makeLeg(-0.15, 0.46);
      const fr = makeLeg(0.15, 0.46);
      const bl = makeLeg(-0.15, -0.46);
      const br = makeLeg(0.15, -0.46);

      this.santaReindeers.push({
        group: deerGroup,
        baseY: 0.02,
        phase: dc.phase,
        fl,
        fr,
        bl,
        br
      });
    }

    // ------------------------------------------------------------------------
    // 5. GOLDEN REINS CONNECTING SANTA TO ALL REINDEER
    // ------------------------------------------------------------------------
    const reinMat = new THREE.MeshBasicMaterial({
      color: 0xffe28a,
      fog: false
    });
    for (const side of [-1, 1]) {
      const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 6.4, 6), reinMat);
      rein.rotation.x = Math.PI * 0.5;
      rein.position.set(side * 0.52, 0.62, 3.05);
      rootGroup.add(rein);

      // Lead rein converging to Rudolph
      const leadRein = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.95, 6), reinMat);
      leadRein.rotation.x = Math.PI * 0.5;
      leadRein.rotation.z = side * 0.26;
      leadRein.position.set(side * 0.26, 0.62, 5.75);
      rootGroup.add(leadRein);
    }

    // ------------------------------------------------------------------------
    // 6. MAGICAL STARLIGHT TRAIL & SKY HALO BEHIND THE SLEIGH
    // ------------------------------------------------------------------------
    this.santaSparkles = [];
    if (this.textures.softGlow) {
      const sleighAura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: 0xffd27a,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false
        })
      );
      sleighAura.scale.set(9.5, 4.8, 1);
      sleighAura.position.set(0, 0.5, 1.6);
      rootGroup.add(sleighAura);

      for (let i = 0; i < 16; i++) {
        const spMat = new THREE.SpriteMaterial({
          map: this.textures.softGlow,
          color: i % 3 === 0 ? 0xffefaa : i % 3 === 1 ? 0xffb84d : 0xffffff,
          transparent: true,
          opacity: 0.8,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false
        });
        const sp = new THREE.Sprite(spMat);
        const baseZ = -2.6 - i * 0.48;
        const baseX = ((i % 2 === 0 ? -1 : 1) * 0.65) + Math.sin(i * 1.7) * 0.35;
        const baseY = -0.35 + Math.cos(i * 1.3) * 0.35;
        sp.position.set(baseX, baseY, baseZ);
        const baseScale = Math.max(0.32, 1.15 - i * 0.05);
        sp.scale.set(baseScale, baseScale, 1);
        rootGroup.add(sp);
        this.santaSparkles.push({
          sprite: sp,
          baseX,
          baseY,
          baseZ,
          baseScale,
          phase: i * 0.65
        });
      }
    }

    rootGroup.visible = false;
    this.santaSleighGroup = rootGroup;
    this.root.add(rootGroup);
  }

  triggerSantaVisitNow(elapsedSec = 0, durationSec = 65) {
    this.santaFlyState.manualStartElapsed = elapsedSec;
    this.santaFlyState.manualDurationSec = durationSec;
  }

  updateFlyingSantaSleigh(elapsedSec, dt) {
    if (!this.santaSleighGroup) return;

    const st = this.santaFlyState;
    const nowSec = (Date.now() + (this.clockSkewMs || 0)) * 0.001;
    const cycleSec = st.cycleSec || 240;
    const visitDur = st.visitDurationSec || 65;
    const slotSec = ((nowSec % cycleSec) + cycleSec) % cycleSec;

    let isFlyingNow = false;
    let visitElapsed = 0;
    let visitTotal = visitDur;

    if (slotSec < visitDur) {
      isFlyingNow = true;
      visitElapsed = slotSec;
      visitTotal = visitDur;
    } else if (
      st.manualStartElapsed >= 0 &&
      elapsedSec >= st.manualStartElapsed &&
      elapsedSec - st.manualStartElapsed < (st.manualDurationSec || visitDur)
    ) {
      isFlyingNow = true;
      visitElapsed = elapsedSec - st.manualStartElapsed;
      visitTotal = st.manualDurationSec || visitDur;
    }

    if (!isFlyingNow) {
      if (st.active) {
        st.active = false;
        this.dayNightState.santaFlying = false;
        this.santaSleighGroup.visible = false;
        if (typeof this.onSantaDepart === 'function') {
          this.onSantaDepart();
        }
      } else if (this.santaSleighGroup.visible) {
        this.santaSleighGroup.visible = false;
      }
      return;
    }

    if (!st.active) {
      st.active = true;
      this.dayNightState.santaFlying = true;
      this.santaSleighGroup.visible = true;
      if (typeof this.onSantaAppear === 'function') {
        this.onSantaAppear({
          durationSec: visitTotal,
          remainingSec: Math.max(1, visitTotal - visitElapsed)
        });
      }
    }

    // Smooth sky entry (first 6s swooping down from clouds) & exit (last 6s climbing back to the stars)
    const fadeWindow = 6.0;
    const calcAltitudeOffset = (vSec) => {
      if (vSec < fadeWindow) {
        const u = Math.max(0, Math.min(1, vSec / fadeWindow));
        const smooth = u * u * (3 - 2 * u);
        return (1 - smooth) * 28.0;
      }
      const rem = visitTotal - vSec;
      if (rem < fadeWindow) {
        const u = Math.max(0, Math.min(1, rem / fadeWindow));
        const smooth = u * u * (3 - 2 * u);
        return (1 - smooth) * 30.0;
      }
      return 0;
    };

    // Scenic figure-8 sky trajectory above the Courtyard, Christmas Tree & Nativity Grotto
    // Keeps z in [40.5, 65.5] so it never clips the 40m twin bell towers at z = 31.1
    const speed = 0.16;
    const t = visitElapsed * speed;
    const dtStep = 0.02;
    const tNext = t + dtStep;
    const tNext2 = tNext + dtStep;
    const vSec1 = visitElapsed + dtStep / speed;

    const p0x = Math.sin(t) * 34.0;
    const p0y = 19.6 + Math.cos(t * 2.0) * 2.2 + Math.sin(t * 3.0) * 0.7 + calcAltitudeOffset(visitElapsed);
    const p0z = 53.0 + Math.sin(t * 2.0) * 12.5;

    const p1x = Math.sin(tNext) * 34.0;
    const p1y = 19.6 + Math.cos(tNext * 2.0) * 2.2 + Math.sin(tNext * 3.0) * 0.7 + calcAltitudeOffset(vSec1);
    const p1z = 53.0 + Math.sin(tNext * 2.0) * 12.5;

    const dx = p1x - p0x;
    const dy = p1y - p0y;
    const dz = p1z - p0z;
    const horizDist = Math.hypot(dx, dz) || 0.0001;

    this.santaSleighGroup.position.set(p0x, p0y, p0z);

    // Yaw toward travel direction (+Z local forward)
    const yaw = Math.atan2(dx, dz);
    // Pitch up when climbing, down when descending
    const pitch = -Math.atan2(dy, horizDist) * 0.85;
    // Gentle banking roll on figure-8 curves
    const p2x = Math.sin(tNext2) * 34.0;
    const p2z = 53.0 + Math.sin(tNext2 * 2.0) * 12.5;
    const yawNext = Math.atan2(p2x - p1x, p2z - p1z);
    let dYaw = yawNext - yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const roll = Math.max(-0.32, Math.min(0.32, -dYaw * 9.5));

    this.santaSleighGroup.rotation.set(pitch, yaw, roll);

    // Animate Santa's waving right arm (synced to server clock nowSec across all players)
    if (this.santaArmPivot) {
      this.santaArmPivot.rotation.z = Math.sin(nowSec * 4.6) * 0.34;
      this.santaArmPivot.rotation.x = Math.cos(nowSec * 2.3) * 0.14;
    }

    // Pulse Rudolph's glowing red nose halo
    if (this.santaRudolphHalo) {
      const s = 1.25 + Math.sin(nowSec * 6.5) * 0.25;
      this.santaRudolphHalo.scale.set(s, s, 1);
    }

    // Animate all 5 reindeer galloping through the sky
    for (const deer of this.santaReindeers) {
      const gPhase = nowSec * 9.2 + deer.phase;
      const swing = Math.sin(gPhase) * 0.62;
      const counterSwing = Math.sin(gPhase + 0.55) * 0.62;

      deer.fl.rotation.x = swing;
      deer.fr.rotation.x = counterSwing;
      deer.bl.rotation.x = -swing * 0.92;
      deer.br.rotation.x = -counterSwing * 0.92;

      deer.group.position.y = deer.baseY + Math.sin(gPhase) * 0.14;
      deer.group.rotation.x = Math.cos(gPhase) * 0.11;
    }

    // Shimmer the golden starlight trail behind the sleigh
    for (const sp of this.santaSparkles) {
      const pulse = 0.65 + 0.35 * Math.sin(nowSec * 7.5 + sp.phase);
      const sc = sp.baseScale * (0.78 + 0.36 * pulse);
      sp.sprite.scale.set(sc, sc, 1);
      sp.sprite.material.opacity = 0.42 + 0.48 * pulse;
      sp.sprite.position.y = sp.baseY + Math.sin(nowSec * 5.2 + sp.phase) * 0.16;
      sp.sprite.position.x = sp.baseX + Math.cos(nowSec * 4.4 + sp.phase) * 0.12;
    }
  }
}
