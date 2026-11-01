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
  createCrossingMedallionTexture
} from './textures.js?v=20261102massconfess';

// ============================================================================
// MONUMENTAL 3D GRAND GOTHIC BASILICA & SANCTUARY BUILDER
// (~37.2m Transept Width × 51.5m Length × 26.8m Crossing Dome Height)
// ============================================================================

export class CathedralEnvironment {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.textures = {
      redCarpet: createRedCarpetTexture(),
      marble: createMarbleFloorTexture(),
      wood: createWoodTexture(),
      altarCloth: createAltarClothTexture(),
      glassAmber: createStainedGlassTexture('amber'),
      glassRose: createStainedGlassTexture('rose'),
      glassRoyal: createStainedGlassTexture('royal'),
      glassMarian: createStainedGlassTexture('marian'),
      glassEmerald: createStainedGlassTexture('emerald'),
      roseRoyal: createRoseWindowTexture('royal'),
      roseMarian: createRoseWindowTexture('marian'),
      roseJoseph: createRoseWindowTexture('joseph'),
      crossingMedallion: createCrossingMedallionTexture(),
      softGlow: createSoftGlowTexture(),
      haloRing: createHaloRingTexture(),
      lightBeam: createLightBeamTexture(),
      confessionalGrille: createConfessionalGrilleTexture()
    };

    this.pewSeatPositions = [];     // 336 entries: { x, y, z, aisleZ, side }
    this.kneelSlotPositions = [];   // 15 entries:  { x, y, z, tier, haloMesh, beamMesh }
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
    this.confessionalBooth = null;
    this.confessionalHitMeshes = [];
    this.staticObstacles = [];
    this.staticObstaclesWithBoards = [];
    this.sharedFlameSpriteMat = null;
    this._flowerLeafMat = null;
    this._flowerBlossomMats = null;
    this._flowerGeos = null;
    this._staticBatches = new Map();

    this.buildSharedMaterials();
    this.buildLighting();
    this.buildNaveFloorAndCarpets();
    this.buildDoubleAisleGothicArcadeAndVaults();
    this.buildCrossingDomeAndTranseptChapels();
    this.buildRearNarthexChoirLoftAndOrgan();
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
      const merged = mergeGeometries(bucket.geos, false);
      for (const g of bucket.geos) g.dispose();
      if (merged) {
        const mesh = new THREE.Mesh(merged, bucket.material);
        mesh.castShadow = bucket.castShadow;
        mesh.receiveShadow = bucket.receiveShadow;
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        this.root.add(mesh);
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
        color: 0xd9be96,
        emissive: 0x2c1809,
        emissiveIntensity: 0.24,
        roughness: 0.56,
        metalness: 0.08
      }),
      stoneWarm: new THREE.MeshStandardMaterial({
        color: 0xb98d5c,
        emissive: 0x2d1708,
        emissiveIntensity: 0.28,
        roughness: 0.62,
        metalness: 0.1
      }),
      wallRich: new THREE.MeshStandardMaterial({
        color: 0x8c5c36,
        emissive: 0x281306,
        emissiveIntensity: 0.3,
        roughness: 0.72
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

    const isMobileViewport = typeof window !== 'undefined' && window.innerWidth <= 820;
    const shadowMapSize = isMobileViewport ? 1024 : 2048;

    const dirLight = new THREE.DirectionalLight(0xffd894, 1.64);
    dirLight.position.set(5.5, 24, 9);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = shadowMapSize;
    dirLight.shadow.mapSize.height = shadowMapSize;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 68;
    dirLight.shadow.camera.left = -19;
    dirLight.shadow.camera.right = 19;
    dirLight.shadow.camera.top = 28;
    dirLight.shadow.camera.bottom = -28;
    dirLight.shadow.bias = -0.0012;
    this.root.add(dirLight);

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

      // Engaged outer wall pilasters, 7 Stained-Glass Lancet Windows & 7 Stations of the Cross per side!
      const bayZ = [3.6, 7.8, 12.0, 16.2, 20.4, 24.6, 28.8];
      bayZ.forEach((bz, idx) => {
        // Engaged pilaster between bays
        const pilZ = bz - 2.1;
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 14.0, 0.55), this.mats.stoneWarm);
        pil.position.set(wallX - side * 0.32, 7.0, pilZ);
        this.root.add(pil);

        // Tall Glowing Lancet Stained-Glass Window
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

        // Sculpted Station of the Cross Plaque (14 Chặng Đàng Thánh Giá) below window
        const stGroup = new THREE.Group();
        stGroup.position.set(wallX - side * 0.30, 2.75, bz);
        stGroup.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;

        const stFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.18, 0.10), this.mats.gold);
        stGroup.add(stFrame);
        const stPanel = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.12), this.mats.darkWalnut);
        stGroup.add(stPanel);
        const stCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.14), this.mats.brightGold);
        stCrossV.position.y = 0.08;
        stGroup.add(stCrossV);
        const stCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.14), this.mats.brightGold);
        stCrossH.position.y = 0.16;
        stGroup.add(stCrossH);
        this.batchStaticGroup(stGroup);
      });

      // Side Aisle Flat-Vaulted Ceiling over outer aisles (|x| = 7.05..13.6, y = 14.2m)
      const sideCeiling = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.35, 31.6), this.mats.vaultCream);
      sideCeiling.position.set(side * 10.35, 14.25, 17.1);
      this.root.add(sideCeiling);

      // Golden transverse ribs across Side Aisle ceiling
      for (const rz of [1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9]) {
        const sRib = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.22, 0.24), this.mats.gold);
        sRib.position.set(side * 10.35, 14.08, rz);
        this.root.add(sRib);
      }
    }

    // 2. Main Nave Gothic Arcade Pillars (x = ±7.05m), Upper Triforium, Clerestory & 19.8m Ribbed Vault
    const navePillarZ = [1.5, 5.7, 9.9, 14.1, 18.3, 22.5, 26.7, 30.9];
    for (const side of [-1, 1]) {
      const px = side * 7.05;
      navePillarZ.forEach((pz, idx) => {
        const isCrossingPier = idx === 0;
        this.buildClusteredGothicPillar(px, pz, 17.6, isCrossingPier ? 0.56 : 0.43);

        // Pointed Gothic Arcade Arch & Triforium + Clerestory bay between consecutive pillars
        if (idx < navePillarZ.length - 1) {
          const midZ = (pz + navePillarZ[idx + 1]) * 0.5;
          const span = navePillarZ[idx + 1] - pz;

          // Arcade arch spandrel beam at y = 10.2m
          const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.85, span), this.mats.stoneWarm);
          archBeam.position.set(px, 10.2, midZ);
          this.root.add(archBeam);

          // Pointed arch diagonal moldings beneath beam
          for (const dir of [-1, 1]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, span * 0.52), this.mats.gold);
            leg.position.set(px, 9.35, midZ + dir * span * 0.22);
            leg.rotation.x = dir * 0.44;
            this.root.add(leg);
          }

          // Triforium Gallery Balustrade (y = 10.8..12.2m)
          const triforiumTop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, span), this.mats.gold);
          triforiumTop.position.set(px, 12.25, midZ);
          this.root.add(triforiumTop);

          for (let k = -2; k <= 2; k++) {
            const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 8), this.mats.marbleCream);
            bal.position.set(px, 11.45, midZ + k * 0.72);
            this.root.add(bal);
          }

          // Upper Clerestory Wall & High Stained-Glass Clerestory Window (y = 12.4..17.6m)
          const clerestoryWall = new THREE.Mesh(new THREE.BoxGeometry(0.48, 5.2, span), this.mats.stoneWarm);
          clerestoryWall.position.set(px, 15.0, midZ);
          this.root.add(clerestoryWall);

          const cTex = glassList[(idx + 1) % glassList.length];
          this.buildStainedLancetWindow(
            px - side * 0.26,
            14.8,
            midZ,
            side === -1 ? Math.PI / 2 : -Math.PI / 2,
            1.45,
            2.95,
            cTex
          );
        }
      });

      // Sanctuary Arcade Pillars (z = -6.9 and z = -11.4)
      this.buildClusteredGothicPillar(px, -6.9, 17.6, 0.58);
      this.buildClusteredGothicPillar(px, -11.4, 17.6, 0.46);

      const choirUpper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 7.6, 8.8), this.mats.stoneWarm);
      choirUpper.position.set(px, 13.8, -11.2);
      this.root.add(choirUpper);
    }

    // 3. Soaring Pointed Gothic Ribbed Vault Ceiling over Main Nave (z = +1.4 to +32.8, apex y = 19.9m)
    const naveLen = 31.6;
    const naveMidZ = 17.1;
    const slopeWidth = 7.45;
    const pitchAngle = 0.31; // rises from y=17.6 at x=±7.05 to y=19.9 at x=0

    for (const side of [-1, 1]) {
      const vaultSlope = new THREE.Mesh(new THREE.PlaneGeometry(slopeWidth, naveLen), this.mats.vaultAzure);
      vaultSlope.rotation.x = Math.PI / 2;
      vaultSlope.rotation.y = side * pitchAngle;
      vaultSlope.position.set(side * 3.52, 18.75, naveMidZ);
      this.root.add(vaultSlope);
    }

    // Golden Central Ridge Rib along entire Nave apex (y = 19.88m)
    const ridgeRib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, naveLen), this.mats.gold);
    ridgeRib.position.set(0, 19.86, naveMidZ);
    this.root.add(ridgeRib);

    // Pointed Transverse & Diagonal Vault Ribs + Gilded Keystone Bosses per Nave bay
    navePillarZ.forEach((pz, idx) => {
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(7.45, 0.28, 0.28), this.mats.gold);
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

    // Sanctuary Vault Ceiling (z = -15.6 to -6.9)
    for (const side of [-1, 1]) {
      const sVault = new THREE.Mesh(new THREE.PlaneGeometry(slopeWidth, 9.2), this.mats.vaultAzure);
      sVault.rotation.x = Math.PI / 2;
      sVault.rotation.y = side * pitchAngle;
      sVault.position.set(side * 3.52, 18.75, -11.4);
      this.root.add(sVault);
    }
    const sRidge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 9.2), this.mats.gold);
    sRidge.position.set(0, 19.86, -11.4);
    this.root.add(sRidge);
  }

  // ==========================================================================
  // 4. 26.8m OCTAGONAL CROSSING DOME & GRAND TRANSEPT CHAPELS (ĐỨC MẸ & THÁNH GIUSE)
  // ==========================================================================
  buildCrossingDomeAndTranseptChapels() {
    const domeZ = -2.8;

    // 1. Soaring 26.8m Octagonal Crossing Dome overhead at (0, domeZ)
    const domeGroup = new THREE.Group();
    domeGroup.position.set(0, 17.5, domeZ);

    // Lower golden pendentive cornice ring
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(7.1, 0.34, 12, 24), this.mats.gold);
    baseRing.rotation.x = Math.PI / 2;
    domeGroup.add(baseRing);

    // Octagonal Clerestory Drum (y = 0..3.8 -> world y = 17.5..21.3)
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(6.8, 7.1, 3.8, 8, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x9c7144,
        emissive: 0x2e1808,
        emissiveIntensity: 0.38,
        roughness: 0.58,
        side: THREE.BackSide
      })
    );
    drum.position.y = 1.9;
    domeGroup.add(drum);

    // 8 Glowing Stained-Glass Drum Windows + Golden Corner Ribs around the Octagon
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const wx = Math.sin(ang) * 6.55;
      const wz = Math.cos(ang) * 6.55;

      const wTex = i % 2 === 0 ? this.textures.glassRoyal : this.textures.glassAmber;
      const wMat = new THREE.MeshStandardMaterial({
        map: wTex,
        emissiveMap: wTex,
        emissive: 0xffe09c,
        emissiveIntensity: 1.35,
        roughness: 0.2
      });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.55), wMat);
      win.position.set(wx, 1.95, wz);
      win.rotation.y = ang + Math.PI;
      domeGroup.add(win);

      // Golden vertical rib rising up the drum into the cupola
      const ribAng = ang + Math.PI / 8;
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.9, 8), this.mats.gold);
      rib.position.set(Math.sin(ribAng) * 6.75, 1.95, Math.cos(ribAng) * 6.75);
      domeGroup.add(rib);
    }

    // Upper drum golden gallery ring
    const upperRing = new THREE.Mesh(new THREE.TorusGeometry(6.75, 0.28, 10, 24), this.mats.brightGold);
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = 3.8;
    domeGroup.add(upperRing);

    // Hemispherical Starry Azure & Gold Cupola Vault (world y = 21.3..26.0)
    const cupola = new THREE.Mesh(
      new THREE.SphereGeometry(6.75, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      this.mats.vaultAzure
    );
    cupola.position.y = 3.75;
    domeGroup.add(cupola);

    // 8 Curved Golden Dome Meridians
    for (let i = 0; i < 4; i++) {
      const archRib = new THREE.Mesh(
        new THREE.TorusGeometry(6.62, 0.12, 8, 24, Math.PI),
        this.mats.brightGold
      );
      archRib.position.y = 3.75;
      archRib.rotation.y = (i * Math.PI) / 4;
      domeGroup.add(archRib);
    }

    // Zenith Golden Oculus Ring & Radiant Lantern Cross (world y = 26.8m)
    const oculusRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.22, 10, 20), this.mats.brightGold);
    oculusRing.rotation.x = Math.PI / 2;
    oculusRing.position.y = 8.95;
    domeGroup.add(oculusRing);

    const oculusGlow = new THREE.Mesh(
      new THREE.CircleGeometry(1.42, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
    );
    oculusGlow.rotation.x = Math.PI / 2;
    oculusGlow.position.y = 9.05;
    domeGroup.add(oculusGlow);

    this.root.add(domeGroup);

    // 2. Left & Right Transept Arms (x = ±13.6 to ±18.6, z ∈ [-6.8, +1.4])
    for (const side of [-1, 1]) {
      const endX = side * 18.6;

      // Transept end gable wall
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 17.5, 8.6), this.mats.wallRich);
      endWall.position.set(endX, 8.75, domeZ);
      this.root.add(endWall);

      // Transept north & south side walls (x = ±13.6..±18.6 at z = -6.85 and z = +1.35)
      for (const wz of [-6.85, 1.35]) {
        const wingWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 16.5, 0.55), this.mats.wallRich);
        wingWall.position.set(side * 16.1, 8.25, wz);
        this.root.add(wingWall);
      }

      // Transept barrel ceiling at y = 16.6m
      const wingCeil = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.4, 8.6), this.mats.vaultAzure);
      wingCeil.position.set(side * 12.8, 16.6, domeZ);
      this.root.add(wingCeil);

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
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.8, 12), this.mats.gold);
      col.position.set(cx, 2.14, -0.25);
      sg.add(col);
    }
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.28, 0.75), this.mats.gold);
    archTop.position.set(0, 4.12, -0.2);
    sg.add(archTop);

    // Statue Pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.85, 12), this.mats.marbleRose);
    ped.position.set(0, 1.78, -0.18);
    sg.add(ped);

    // Sculpted 3D Sacred Statue (height ~1.85m standing on pedestal)
    const statue = new THREE.Group();
    statue.position.set(0, 2.22, -0.18);

    if (side === -1) {
      // TƯỢNG ĐỨC MẸ MARIA (Ivory gown, Sky-Blue Marian Mantle, Golden Crown & 12-Star Halo)
      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.38, 16), this.mats.ivoryStatue);
      robe.position.y = 0.69;
      statue.add(robe);

      const mantle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.41, 1.32, 16, 1, false, Math.PI * 0.25, Math.PI * 1.5),
        this.mats.marianBlue
      );
      mantle.position.y = 0.72;
      statue.add(mantle);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), this.mats.ivoryStatue);
      head.position.y = 1.50;
      statue.add(head);

      const veil = new THREE.Mesh(
        new THREE.SphereGeometry(0.175, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
        this.mats.marianBlue
      );
      veil.position.set(0, 1.52, -0.02);
      statue.add(veil);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.10, 0.12, 10), this.mats.brightGold);
      crown.position.y = 1.69;
      statue.add(crown);

      // Prayer hands
      const hands = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), this.mats.ivoryStatue);
      hands.scale.set(0.8, 1.3, 1.1);
      hands.position.set(0, 1.12, 0.24);
      statue.add(hands);
    } else {
      // TƯỢNG THÁNH GIUSE (Warm Tunic, Saffron-Gold Cloak, White Lily Staff)
      const tunicMat = new THREE.MeshStandardMaterial({ color: 0x6e4427, roughness: 0.48 });
      const cloakMat = new THREE.MeshStandardMaterial({ color: 0xd99b38, roughness: 0.42 });

      const robe = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.40, 16), tunicMat);
      robe.position.y = 0.70;
      statue.add(robe);

      const cloak = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.40, 1.28, 16, 1, false, Math.PI * 0.2, Math.PI * 1.55),
        cloakMat
      );
      cloak.position.y = 0.72;
      statue.add(cloak);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), this.mats.ivoryStatue);
      head.position.y = 1.52;
      statue.add(head);

      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.18, 10), tunicMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 1.41, 0.08);
      statue.add(beard);

      // Golden Lily Staff (Nhành Huệ Trắng Thánh Giuse)
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.85, 8), this.mats.brightGold);
      staff.position.set(0.28, 0.95, 0.14);
      statue.add(staff);

      for (const ly of [1.78, 1.88, 1.96]) {
        const lily = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), this.mats.ivoryStatue);
        lily.position.set(0.28 + (ly - 1.87) * 0.4, ly, 0.16);
        statue.add(lily);
      }
    }

    // Radiant Golden Halo Ring behind statue head
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.028, 8, 24), this.mats.brightGold);
    halo.position.set(0, 1.54, -0.10);
    statue.add(halo);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.softGlow,
        color: side === -1 ? 0xaad6ff : 0xffe194,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.68,
        depthWrite: false
      })
    );
    glow.scale.set(2.2, 2.2, 1);
    glow.position.set(0, 1.45, -0.12);
    statue.add(glow);

    sg.add(statue);
    this.root.add(sg);

    // Floral bouquets flanking each Transept Shrine
    this.buildFlowerBouquet(side * 16.9, 0.24, centerZ - 1.35, 0.92);
    this.buildFlowerBouquet(side * 16.9, 0.24, centerZ + 1.35, 0.92);
  }

  // ==========================================================================
  // 5. REAR NARTHEX, CHOIR LOFT BALCONY, GIANT PIPE ORGAN & TRIPLE DOORS
  // ==========================================================================
  buildRearNarthexChoirLoftAndOrgan() {
    const rearZ = 32.8;

    // Rear Basilica Facade Interior Wall
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(27.8, 20.4, 0.65), this.mats.wallRich);
    rearWall.position.set(0, 10.2, rearZ);
    this.root.add(rearWall);

    // Grand Central Cathedral Portal + Twin Side Doors
    const doorConfigs = [
      { x: 0, w: 3.4, h: 5.4 },
      { x: -5.8, w: 2.2, h: 4.3 },
      { x: 5.8, w: 2.2, h: 4.3 }
    ];
    for (const dc of doorConfigs) {
      const archFrame = new THREE.Mesh(new THREE.BoxGeometry(dc.w + 0.48, dc.h + 0.36, 0.28), this.mats.gold);
      archFrame.position.set(dc.x, (dc.h + 0.36) / 2, rearZ - 0.30);
      this.root.add(archFrame);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(dc.w, dc.h, 0.34), this.mats.darkWalnut);
      doorPanel.position.set(dc.x, dc.h / 2, rearZ - 0.30);
      this.root.add(doorPanel);

      const centerSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, dc.h, 0.38), this.mats.gold);
      centerSeam.position.set(dc.x, dc.h / 2, rearZ - 0.30);
      this.root.add(centerSeam);

      for (const rx of [-0.28, 0.28]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 16), this.mats.brightGold);
        ring.position.set(dc.x + rx, 1.45, rearZ - 0.50);
        this.root.add(ring);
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
    const apseCenterZ = -13.2;
    const apseRadius = 8.4;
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
      const t = (i / (apseSegments - 1) - 0.5) * Math.PI * 0.78;
      const wx = Math.sin(t) * apseRadius;
      const wz = apseCenterZ - Math.cos(t) * 5.6;

      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.85, 18.6, 0.55), this.mats.wallRich);
      panel.position.set(wx, 9.3, wz);
      panel.rotation.y = -t;
      this.root.add(panel);

      if (i >= 1 && i <= 5) {
        this.buildStainedLancetWindow(wx * 0.96, 10.6, wz + 0.32, -t, 1.85, 7.6, apseGlasses[i]);
      }
    }

    // Ribbed Golden & Azure Apse Semi-Dome overhead
    const apseDome = new THREE.Mesh(
      new THREE.SphereGeometry(8.4, 16, 10, Math.PI, Math.PI, 0, Math.PI * 0.48),
      this.mats.vaultAzure
    );
    apseDome.position.set(0, 15.2, -13.6);
    this.root.add(apseDome);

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

    // 6. Towering Radiant High Cross & Corpus suspended in the Apse Arch behind the Baldachin (z = -15.3)
    const crossZ = -15.35;
    const crossCenterY = 9.6;

    const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.46, 5.6, 0.30), this.mats.brightGold);
    vBeam.position.set(0, crossCenterY, crossZ);
    this.root.add(vBeam);

    const hBeam = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.44, 0.30), this.mats.brightGold);
    hBeam.position.set(0, crossCenterY + 0.95, crossZ);
    this.root.add(hBeam);

    // Sculpted Ivory-Gold Corpus
    const corpusTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 1.25, 10), this.mats.ivoryStatue);
    corpusTorso.position.set(0, crossCenterY + 0.42, crossZ + 0.20);
    this.root.add(corpusTorso);

    const corpusHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), this.mats.ivoryStatue);
    corpusHead.position.set(0, crossCenterY + 1.18, crossZ + 0.22);
    this.root.add(corpusHead);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 1.05, 8), this.mats.ivoryStatue);
      arm.position.set(side * 0.56, crossCenterY + 0.88, crossZ + 0.20);
      arm.rotation.z = side * 1.25;
      this.root.add(arm);
    }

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
        lastRenderSig: ''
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
        opacity: idx === 0 ? 0.82 : 0.46,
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
      _initialized: false,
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

    // 6. Transept Outer Corner Walls (keeps Cross-shaped Basilica footprint airtight!)
    // Outside z ∈ [-6.55, +1.10], players cannot enter |x| > 12.68
    obs.push([-19.0, -12.68, -12.0, -6.55]);
    obs.push([12.68, 19.0, -12.0, -6.55]);
    obs.push([-19.0, -12.68, 1.10, 33.5]);
    obs.push([12.68, 19.0, 1.10, 33.5]);

    // 7. Rear Holy Water Fonts (x = ±3.45, z = 31.2)
    obs.push([-3.95, -2.95, 30.70, 31.70]);
    obs.push([2.95, 3.95, 30.70, 31.70]);

    // 8. 3D Confessional Booth (Left Narthex: -9.65, 26.85) & Baptistery Font (Right Narthex: +9.65, 26.85)
    obs.push([-10.62, -8.68, 26.18, 27.52]);
    obs.push([8.25, 11.05, 25.45, 28.25]);

    this.staticObstacles = obs;
    this.staticObstaclesWithBoards = [
      ...obs,
      [-10.15, -8.15, -6.45, -5.25],
      [8.15, 10.15, -6.45, -5.25]
    ];
  }

  clampBasilicaBounds(x, z) {
    const clampedZ = Math.max(-9.05, Math.min(31.45, z));
    const maxAbsX = clampedZ >= -6.55 && clampedZ <= 1.10 ? 16.35 : 12.68;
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

  update(elapsedSec, dt) {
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
  }
}
