/**
 * Grand Basilica lighting rig, volumetric divine god-rays, floating golden dust motes,
 * continuous Sky Dome & Celestial System, and 6-Channel Christmas Fairy String Lights.
 *
 * @module public/js/cathedral/lighting-rig
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { randomFloat } from '../core/math-utils.js';
import {
  LIGHTING_CONFIG,
  SKY_CELESTIAL_CONFIG,
  COURTYARD_GROTTO_CONFIG
} from '../config/cathedral-config.js';
import { addSphere, addGlowSprite } from './materials-registry.js';

const BUFFER_COMPONENTS_XYZ = 3;
const HALF_CENTER_OFFSET = 0.5;
const HALF_PI = Math.PI / 2;
const QUARTER_PI = Math.PI / 4;
const TWO_PI = Math.PI * 2;
const CHANNEL_COUNT = 6;

/**
 * Configures the primary directional sun/moon shadow-casting light.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} shadowMapSize - Shadow map resolution (1024 or 2048)
 */
function setupDirectionalLight(ctx, shadowMapSize) {
  const dCfg = LIGHTING_CONFIG.dir;
  const dirLight = new THREE.DirectionalLight(dCfg.color, dCfg.intensity);
  dirLight.position.set(dCfg.pos[0], dCfg.pos[1], dCfg.pos[2]);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = shadowMapSize;
  dirLight.shadow.mapSize.height = shadowMapSize;
  dirLight.shadow.camera.near = dCfg.near;
  dirLight.shadow.camera.far = dCfg.far;
  dirLight.shadow.camera.left = dCfg.left;
  dirLight.shadow.camera.right = dCfg.right;
  dirLight.shadow.camera.top = dCfg.top;
  dirLight.shadow.camera.bottom = dCfg.bottom;
  dirLight.shadow.bias = dCfg.bias;
  ctx.root.add(dirLight);
  ctx.dirLight = dirLight;
}

/**
 * Builds the hemisphere light, directional shadow light, sanctuary/crossing point lights,
 * transept chapel lights, and central nave point lights.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildLighting(ctx) {
  const hCfg = LIGHTING_CONFIG.hemi;
  const hemi = new THREE.HemisphereLight(hCfg.skyColor, hCfg.groundColor, hCfg.intensity);
  ctx.root.add(hemi);
  ctx.hemiLight = hemi;

  const isMobileViewport =
    typeof window !== 'undefined' && window.innerWidth <= LIGHTING_CONFIG.mobileMaxWidth;
  const shadowMapSize = isMobileViewport
    ? LIGHTING_CONFIG.shadowMapMobile
    : LIGHTING_CONFIG.shadowMapDesktop;
  setupDirectionalLight(ctx, shadowMapSize);

  for (const sCfg of LIGHTING_CONFIG.sanctuaryPointLights) {
    const pLight = new THREE.PointLight(sCfg.color, sCfg.intensity, sCfg.distance, sCfg.decay);
    pLight.position.set(sCfg.pos[0], sCfg.pos[1], sCfg.pos[2]);
    ctx.root.add(pLight);
    ctx.sanctuaryPointLights.push({ light: pLight, base: sCfg.intensity, phase: sCfg.phase });
  }

  for (const cCfg of LIGHTING_CONFIG.chapelPointLights) {
    const cLight = new THREE.PointLight(cCfg.color, cCfg.intensity, cCfg.distance, cCfg.decay);
    cLight.position.set(cCfg.pos[0], cCfg.pos[1], cCfg.pos[2]);
    ctx.root.add(cLight);
  }

  const nCfg = LIGHTING_CONFIG.navePointLight;
  for (const zPos of nCfg.zPositions) {
    const naveLight = new THREE.PointLight(nCfg.color, nCfg.intensity, nCfg.distance, nCfg.decay);
    naveLight.position.set(0, nCfg.y, zPos);
    ctx.root.add(naveLight);
    ctx.naveLights.push(naveLight);
  }
}

/**
 * Builds 420 floating golden dust motes drifting upward through the sunlit nave.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildDustMotes(ctx) {
  const dCfg = LIGHTING_CONFIG.dust;
  const count = dCfg.count;
  const positions = new Float32Array(count * BUFFER_COMPONENTS_XYZ);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const baseIdx = i * BUFFER_COMPONENTS_XYZ;
    positions[baseIdx] = (randomFloat() - HALF_CENTER_OFFSET) * dCfg.spanX;
    positions[baseIdx + 1] = dCfg.minY + randomFloat() * dCfg.spanY;
    positions[baseIdx + 2] = dCfg.minZ + randomFloat() * dCfg.spanZ;
    speeds[i] = dCfg.minSpeed + randomFloat() * dCfg.spanSpeed;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, BUFFER_COMPONENTS_XYZ));
  pGeo.userData.speeds = speeds;

  const pMat = new THREE.PointsMaterial({
    map: ctx.textures.softGlow,
    color: dCfg.color,
    size: dCfg.size,
    transparent: true,
    opacity: dCfg.opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  ctx.dustParticles = new THREE.Points(pGeo, pMat);
  ctx.root.add(ctx.dustParticles);
}

/**
 * Builds volumetric translucent god-ray planes and floating golden dust motes
 * drifting upward through the sunlit nave and sanctuary.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildGodRaysAndParticles(ctx) {
  LIGHTING_CONFIG.godRays.forEach((rc, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: ctx.textures.lightBeam,
      color: LIGHTING_CONFIG.godRayColor,
      transparent: true,
      opacity: rc.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rc.w, rc.h), mat);
    mesh.position.set(rc.x, rc.y, rc.z);
    mesh.rotation.z = rc.rotZ;
    ctx.root.add(mesh);
    ctx.godRays.push({
      mesh,
      baseOpacity: rc.opacity,
      phase: idx * LIGHTING_CONFIG.godRayPhaseStep
    });
  });

  buildDustMotes(ctx);
}

/**
 * Builds the 360 twinkling night stars and Sun/Moon celestial body groups.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {object} sc - Sky celestial configuration
 */
function buildStarFieldAndCelestialBodies(ctx, sc) {
  const starPos = new Float32Array(sc.starCount * BUFFER_COMPONENTS_XYZ);
  for (let i = 0; i < sc.starCount; i++) {
    const theta = randomFloat() * TWO_PI;
    const u = sc.starMinU + randomFloat() * sc.starSpanU;
    const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
    const idx = i * BUFFER_COMPONENTS_XYZ;
    starPos[idx] = Math.cos(theta) * rHoriz * sc.starRadius;
    starPos[idx + 1] = u * sc.starRadius;
    starPos[idx + 2] = sc.starCenterZ + Math.sin(theta) * rHoriz * sc.starRadius;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, BUFFER_COMPONENTS_XYZ));
  const starMat = new THREE.PointsMaterial({
    map: ctx.textures.softGlow, color: sc.starColor, size: sc.starSize,
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  });
  ctx.starField = new THREE.Points(starGeo, starMat);
  ctx.root.add(ctx.starField);

  ctx.sunGroup = new THREE.Group();
  addSphere(ctx.sunGroup, sc.sunCoreGeo, new THREE.MeshBasicMaterial({ color: sc.sunCoreColor, fog: false }));
  const sunHalo = addGlowSprite(ctx.sunGroup, ctx.textures.softGlow, sc.sunHaloColor, sc.sunHaloOpacity, sc.sunHaloScale);
  sunHalo.material.fog = false;
  ctx.root.add(ctx.sunGroup);

  ctx.moonGroup = new THREE.Group();
  addSphere(ctx.moonGroup, sc.moonCoreGeo, new THREE.MeshBasicMaterial({ color: sc.moonCoreColor, fog: false }));
  const moonHalo = addGlowSprite(ctx.moonGroup, ctx.textures.softGlow, sc.moonHaloColor, sc.moonHaloOpacity, sc.moonHaloScale);
  moonHalo.material.fog = false;
  ctx.root.add(ctx.moonGroup);
}

/**
 * Builds the continuous shader sky dome, 360 twinkling night stars, and Sun/Moon groups.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildSkyDomeAndCelestialBodies(ctx) {
  const sc = SKY_CELESTIAL_CONFIG;
  ctx.skyUniforms = {
    uZenithColor: { value: new THREE.Color(sc.zenithHex) },
    uHorizonColor: { value: new THREE.Color(sc.horizonHex) },
    uGroundColor: { value: new THREE.Color(sc.groundHex) },
    uSunDir: { value: new THREE.Vector3(...sc.sunDir).normalize() },
    uSunGlowColor: { value: new THREE.Color(sc.sunGlowHex) },
    uSunGlowStrength: { value: sc.sunGlowStrength }
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: ctx.skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: sc.vertexShader,
    fragmentShader: sc.fragmentShader
  });
  ctx.skyDome = addSphere(ctx.root, sc.domeGeo, skyMat, sc.domePos, null, null, {
    renderOrder: sc.domeRenderOrder
  });

  buildStarFieldAndCelestialBodies(ctx, sc);
}

/**
 * Populates fairy light bulbs across the Grotto arch, Bethlehem Star, and 10 Christmas trees.
 *
 * @param {object} fl - Fairy lights config
 * @param {Array<object>} trees - Christmas tree placement list
 * @param {Function} addFairyBulb - World-space bulb emitter
 * @param {Function} addFairyBulbLocal - Grotto-local bulb emitter
 */
function populateGrottoAndTreeBulbs(fl, trees, addFairyBulb, addFairyBulbLocal) {
  for (let i = 0; i <= fl.archOuterSteps; i++) {
    const u = (i / fl.archOuterSteps) * 2 - 1;
    const ay = Math.max(fl.archOuterMinY, (1 - u * u * fl.archOuterCurve) * fl.archOuterMaxY)
      + Math.sin(i * fl.archOuterWaveFreq) * fl.archOuterWaveAmp;
    addFairyBulbLocal(u * fl.archOuterSpanX, ay, fl.archOuterBaseZ - Math.abs(u) * fl.archOuterZDrop, fl.archOuterScale);
  }
  for (let i = 0; i <= fl.archInnerSteps; i++) {
    const u = (i / fl.archInnerSteps) * 2 - 1;
    const ay = Math.max(fl.archInnerMinY, (1 - u * u * fl.archInnerCurve) * fl.archInnerMaxY);
    addFairyBulbLocal(u * fl.archInnerSpanX, ay, fl.archInnerBaseZ - Math.abs(u) * fl.archInnerZDrop, 1);
  }
  for (let i = 0; i <= fl.eaveSteps; i++) {
    const u = (i / fl.eaveSteps) * 2 - 1;
    addFairyBulbLocal(u * fl.eaveSpanX, fl.eaveBaseY + (1 - Math.abs(u)) * fl.eavePeakY, fl.eaveZ, fl.eaveScale);
    addFairyBulbLocal(u * fl.bannerSpanX, fl.bannerTopY, fl.bannerZ, fl.bannerScale);
    addFairyBulbLocal(u * fl.bannerSpanX, fl.bannerBotY, fl.bannerZ, fl.bannerScale);
  }
  for (let i = 0; i < fl.starSteps; i++) {
    const a = (i / fl.starSteps) * TWO_PI;
    const r = i % 2 === 0 ? fl.starR1 : fl.starR2;
    addFairyBulbLocal(Math.cos(a) * r, fl.starY + Math.sin(a) * r, fl.starZ, fl.starScale);
  }
  for (const tc of trees) {
    for (let b = 0; b < fl.treeBulbs; b++) {
      const t = b / (fl.treeBulbs - 1);
      const angle = t * TWO_PI * fl.treeTurns + (tc.x > 0 ? fl.treePhaseOff : 0);
      const r = fl.treeBaseR * (1 - t * fl.treeTaper) * (tc.h / fl.treeRefH);
      const y = fl.treeBaseY + t * (tc.h * fl.treeHFactor);
      addFairyBulb(tc.x + Math.cos(angle) * r, y, tc.z + Math.sin(angle) * r, fl.treeScale);
    }
  }
}

/**
 * Populates fairy light bulbs across courtyard garlands, Community Hall eaves, and bell towers.
 *
 * @param {object} fl - Fairy lights config
 * @param {number} railLz - Grotto front fence local Z
 * @param {Function} addFairyBulb - World-space bulb emitter
 * @param {Function} addFairyBulbLocal - Grotto-local bulb emitter
 */
function populateGarlandAndTowerBulbs(fl, railLz, addFairyBulb, addFairyBulbLocal) {
  for (const gs of fl.garlandSpans) {
    for (let s = 1; s < fl.garlandSteps; s++) {
      const t = s / fl.garlandSteps;
      const gx = gs.x0 + (gs.x1 - gs.x0) * t;
      const gz = gs.z0 + (gs.z1 - gs.z0) * t;
      const gy = gs.y0 + (gs.y1 - gs.y0) * t - Math.sin(t * Math.PI) * fl.garlandSag;
      addFairyBulb(gx, gy, gz, fl.garlandScale);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i <= fl.fenceSteps; i++) {
      const flx = side * (fl.fenceStartLx + (i / fl.fenceSteps) * fl.fenceSpanLx);
      const sag = Math.sin(((i % fl.fenceSagMod) / fl.fenceSagMod) * Math.PI) * fl.fenceSagAmp;
      addFairyBulbLocal(flx, fl.fenceBaseLy - sag, railLz + fl.fenceAddLz, fl.fenceScale);
    }
  }
  for (let i = 0; i <= fl.hallEaveSteps; i++) {
    const u = (i / fl.hallEaveSteps) * 2 - 1;
    const hy = fl.hallBaseY + Math.max(0, 1 - Math.abs(u) * fl.hallSlopeFactor) * fl.hallPeakAddY;
    addFairyBulb(fl.hallEaveX, hy, fl.hallCenterZ + u * fl.hallSpanZ, fl.hallEaveScale);
  }
  for (let i = 0; i <= fl.gableSteps; i++) {
    const u = (i / fl.gableSteps) * 2 - 1;
    addFairyBulb(u * fl.gableSpanX, fl.gableBaseY + (1 - Math.abs(u)) * fl.gablePeakAddY, fl.gableZ, fl.gableScale);
  }
  for (const side of [-1, 1]) {
    const tx = side * fl.towerX;
    for (const ty of fl.towerBandYs) {
      for (let i = 0; i <= fl.towerBandSteps; i++) {
        addFairyBulb(tx - fl.towerBandHalfW + (i / fl.towerBandSteps) * fl.towerBandW, ty, fl.towerBandZ, fl.towerBandScale);
      }
    }
    for (let r = 0; r < fl.spireRibs; r++) {
      const ang = r * HALF_PI + QUARTER_PI;
      for (let s = 0; s <= fl.spireSteps; s++) {
        const t = s / fl.spireSteps;
        const rad = (1 - t) * fl.spireBaseR;
        addFairyBulb(tx + Math.sin(ang) * rad, fl.spireBaseY + t * fl.spireSpanY, fl.spireMidZ + Math.cos(ang) * rad, fl.towerBandScale);
      }
    }
  }
}

/**
 * Builds the 6-channel merged fairy light meshes (780+ LED bulbs in 6 draw calls).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {Function} toWorldGrotto - Local-to-world grotto coordinate mapper
 */
export function buildFairyStringLights(ctx, toWorldGrotto) {
  const fl = COURTYARD_GROTTO_CONFIG.fairyLights;
  const gc = COURTYARD_GROTTO_CONFIG.grotto;
  ctx.fairyLightChannels = fl.channels.map((cd, idx) => ({
    mat: new THREE.MeshBasicMaterial({ color: cd.baseHex }),
    baseColor: new THREE.Color(cd.baseHex),
    altColor: new THREE.Color(cd.altHex),
    darkColor: new THREE.Color(cd.baseHex).multiplyScalar(fl.darkScalar),
    phase: idx * (TWO_PI / CHANNEL_COUNT)
  }));

  const bulbGeoTemplate = new THREE.SphereGeometry(...fl.bulbGeo);
  const channelGeoBuckets = Array.from({ length: CHANNEL_COUNT }, () => []);
  let bulbCounter = 0;

  const addFairyBulb = (bx, by, bz, scale = 1) => {
    const ch = bulbCounter % CHANNEL_COUNT;
    bulbCounter++;
    const g = bulbGeoTemplate.clone();
    if (scale !== 1) g.scale(scale, scale, scale);
    g.translate(bx, by, bz);
    channelGeoBuckets[ch].push(g);
  };
  const addFairyBulbLocal = (lx, ly, lz, scale = 1) => {
    const wp = toWorldGrotto(lx, ly, lz);
    addFairyBulb(wp.x, wp.y, wp.z, scale);
  };

  populateGrottoAndTreeBulbs(fl, gc.trees, addFairyBulb, addFairyBulbLocal);
  populateGarlandAndTowerBulbs(fl, gc.railLz, addFairyBulb, addFairyBulbLocal);
  bulbGeoTemplate.dispose();

  for (let ch = 0; ch < CHANNEL_COUNT; ch++) {
    const list = channelGeoBuckets[ch];
    if (!list.length) continue;
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (merged) {
      const mesh = new THREE.Mesh(merged, ctx.fairyLightChannels[ch].mat);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      ctx.root.add(mesh);
    }
  }
}
