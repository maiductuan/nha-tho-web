/**
 * 5-Step Sanctuary Platform, Communion Rail, Semicircular Apse, High Altar,
 * 4-Column Bernini Baldachin Canopy, Reredos Jesus Statue, High Cross,
 * Liturgical Ambo, Presidential Throne, and Eucharistic Vessels.
 *
 * @module public/js/cathedral/sanctuary-altar
 */

import * as THREE from 'three';
import { SANCTUARY_ALTAR_CONFIG } from '../config/cathedral-config.js';
import {
  buildFlowerBouquet,
  createFlameSprite,
  addBox,
  addCylinder,
  addSphere,
  addCone,
  addTorus,
  addPlane,
  addGlowSprite
} from './materials-registry.js';
import { buildStainedLancetWindow } from './nave-arcade.js';

const HALF_PI = Math.PI / 2;
const HALF_FACTOR = 0.5;
const SIDES = [-1, 1];

/**
 * Builds the 5 stepped marble sanctuary terraces and the ornate communion rail balustrade.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildSanctuaryStepsAndCommunionRail(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const carpetMat = new THREE.MeshStandardMaterial({
    map: ctx.textures.redCarpet,
    roughness: cfg.carpetRoughness
  });

  for (const st of cfg.steps) {
    addBox(ctx.root, [st.w, st.h, st.d], ctx.mats.marbleCream, [0, st.y, st.z], null, null, { receiveShadow: true });
    const frontEdgeZ = st.z + st.d * HALF_FACTOR;
    addBox(
      ctx.root,
      [st.w + cfg.stepTrimAddW, cfg.stepTrimH, cfg.stepTrimD],
      ctx.mats.gold,
      [0, st.y + st.h * HALF_FACTOR - cfg.stepTrimYOff, frontEdgeZ + cfg.stepTrimZOff]
    );
    addBox(
      ctx.root,
      [cfg.stepCarpetW, cfg.stepCarpetH, st.d],
      carpetMat,
      [0, st.y + st.h * HALF_FACTOR + cfg.stepCarpetYOff, st.z]
    );
  }

  const rCfg = cfg.rail;
  for (const side of SIDES) {
    const railCenterX = side * rCfg.centerX;
    addBox(ctx.root, [rCfg.w, rCfg.topBarH, rCfg.topBarD], ctx.mats.marbleCream, [railCenterX, rCfg.y + rCfg.topBarAddY, rCfg.z]);
    addBox(ctx.root, [rCfg.w + rCfg.goldBarAddW, rCfg.goldBarH, rCfg.goldBarD], ctx.mats.gold, [railCenterX, rCfg.y + rCfg.goldBarAddY, rCfg.z]);

    for (let i = 0; i <= rCfg.balCount; i++) {
      const bx = side * (rCfg.balStartX + i * rCfg.balStepX);
      addCylinder(ctx.root, rCfg.balGeo, ctx.mats.gold, [bx, rCfg.y + rCfg.balAddY, rCfg.z]);
    }
  }
}

/**
 * Builds the polygonal apse back wall, 5 tall stained-glass apse windows, and ribbed semi-dome.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildPolygonalApseAndDome(ctx) {
  const aCfg = SANCTUARY_ALTAR_CONFIG.apse;
  const apseGlasses = aCfg.glasses.map((key) => ctx.textures[key]);

  for (let i = 0; i < aCfg.segments; i++) {
    const t = (i / (aCfg.segments - 1) - HALF_FACTOR) * Math.PI * aCfg.arcFactor;
    const wx = Math.sin(t) * aCfg.radius;
    const wz = aCfg.centerZ - Math.cos(t) * aCfg.zDepth;

    addBox(ctx.root, aCfg.panelGeo, ctx.mats.wallRich, [wx, aCfg.panelY, wz], [0, -t, 0]);
    addCylinder(ctx.root, aCfg.ribGeo, ctx.mats.stoneWarm, [wx * aCfg.ribXScale, aCfg.panelY, wz + aCfg.ribZOff]);

    if (i >= aCfg.winMinIdx && i <= aCfg.winMaxIdx) {
      buildStainedLancetWindow(ctx, wx * aCfg.winXScale, aCfg.winY, wz + aCfg.winZOff, -t, aCfg.winW, aCfg.winH, apseGlasses[i]);
    }
  }

  for (const side of SIDES) {
    addBox(
      ctx.root,
      aCfg.gableSlopeGeo,
      ctx.mats.stoneWarm,
      [side * aCfg.gableSlopeX, aCfg.gableSlopeY, aCfg.gableSlopeZ],
      [0, 0, -side * aCfg.gableSlopeRotZ]
    );
  }
  addBox(ctx.root, aCfg.gableCenterGeo, ctx.mats.stoneWarm, [0, aCfg.gableCenterY, aCfg.gableSlopeZ]);

  const [r, wSeg, hSeg] = aCfg.domeGeo;
  addSphere(
    ctx.root,
    [r, wSeg, hSeg, Math.PI, Math.PI, 0, Math.PI * aCfg.domeThetaFactor],
    ctx.mats.vaultAzure,
    aCfg.domePos,
    null,
    aCfg.domeScale
  );

  const [ar, at, arSeg, atSeg] = aCfg.archRingGeo;
  addTorus(ctx.root, [ar, at, arSeg, atSeg, Math.PI], ctx.mats.gold, aCfg.archRingPos, null, aCfg.archRingScale);
}

/**
 * Builds the 5.4m High Altar, embroidered frontal cloth, golden tabernacle, and 6 flickering candlesticks.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildHighAltarAndCandlesticks(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const topY = cfg.topY;
  const hCfg = cfg.highAltar;
  const z = hCfg.z;

  addBox(ctx.root, hCfg.baseGeo, ctx.mats.marbleCream, [0, topY + hCfg.baseAddY, z], null, null, { castShadow: true, receiveShadow: true });
  addBox(ctx.root, hCfg.mensaGeo, ctx.mats.gold, [0, topY + hCfg.mensaAddY, z]);

  const clothMat = new THREE.MeshStandardMaterial({ map: ctx.textures.altarCloth, roughness: hCfg.clothRoughness });
  addPlane(ctx.root, hCfg.clothSize, clothMat, [0, topY + hCfg.clothAddY, z + hCfg.clothZOff]);

  for (const cx of hCfg.colXs) {
    addCylinder(ctx.root, hCfg.colGeo, ctx.mats.brightGold, [cx, topY + hCfg.baseAddY, z + hCfg.colZOff]);
  }

  addBox(ctx.root, hCfg.tabGeo, ctx.mats.brightGold, [0, topY + hCfg.tabAddY, z + hCfg.tabZOff]);
  addCone(ctx.root, hCfg.tabDomeGeo, ctx.mats.gold, [0, topY + hCfg.tabDomeAddY, z + hCfg.tabZOff]);

  const waxMat = new THREE.MeshStandardMaterial({
    color: hCfg.waxColor,
    emissive: hCfg.waxEmissive,
    emissiveIntensity: hCfg.waxEmissiveInt,
    roughness: hCfg.waxRoughness
  });

  hCfg.candleOffsets.forEach((cx, idx) => {
    const cz = z + hCfg.candleZOff;
    addCylinder(ctx.root, hCfg.standGeo, ctx.mats.brightGold, [cx, topY + hCfg.standAddY, cz]);
    addCylinder(ctx.root, hCfg.waxGeo, waxMat, [cx, topY + hCfg.waxAddY, cz]);

    const flameY = topY + hCfg.flameAddY;
    const flame = createFlameSprite(ctx, hCfg.flameSize);
    flame.position.set(cx, flameY, cz);
    ctx.root.add(flame);
    ctx.altarFlames.push({ sprite: flame, baseY: flameY, phase: idx * hCfg.flamePhaseStep });
  });
}

/**
 * Builds the 4-column Bernini-style Golden Baldachin canopy over the High Altar.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildBaldachinCanopy(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const bCfg = cfg.baldachin;
  const baldachinGroup = new THREE.Group();
  baldachinGroup.position.set(0, cfg.topY, cfg.highAltar.z);

  const colMidY = bCfg.colBaseY + bCfg.colH * HALF_FACTOR;
  for (const [bx, bz] of bCfg.colCoords) {
    addBox(baldachinGroup, bCfg.pedGeo, ctx.mats.marbleCream, [bx, bCfg.pedY, bz], null, null, { castShadow: true });
    addBox(baldachinGroup, bCfg.pedCapGeo, ctx.mats.gold, [bx, bCfg.pedCapY, bz]);
    addCylinder(baldachinGroup, [bCfg.colTopR, bCfg.colBotR, bCfg.colH, bCfg.colSeg], ctx.mats.bronzeGold, [bx, colMidY, bz], null, null, { castShadow: true });

    for (let r = 0; r < bCfg.ringCount; r++) {
      addTorus(baldachinGroup, bCfg.ringGeo, ctx.mats.brightGold, [bx, bCfg.ringBaseY + r * bCfg.ringStepY, bz], [HALF_PI + bCfg.ringRotXAdd, 0, 0]);
    }
    addCylinder(baldachinGroup, bCfg.capGeo, ctx.mats.brightGold, [bx, bCfg.capY, bz]);
    addCone(baldachinGroup, bCfg.finialGeo, ctx.mats.brightGold, [bx, bCfg.finialY, bz]);
  }

  addBox(baldachinGroup, bCfg.canopyRoofGeo, ctx.mats.gold, [0, bCfg.canopyRoofY, 0]);
  addBox(baldachinGroup, bCfg.valanceGeo, ctx.mats.crimsonVelvet, [0, bCfg.valanceY, 0]);
  addCylinder(baldachinGroup, bCfg.crownDrumGeo, ctx.mats.gold, [0, bCfg.crownDrumY, 0]);
  addSphere(baldachinGroup, bCfg.orbGeo, ctx.mats.brightGold, [0, bCfg.orbY, 0]);
  addBox(baldachinGroup, bCfg.crossVGeo, ctx.mats.brightGold, [0, bCfg.crossVY, 0]);
  addBox(baldachinGroup, bCfg.crossHGeo, ctx.mats.brightGold, [0, bCfg.crossHY, 0]);

  ctx.root.add(baldachinGroup);
}

/**
 * Builds the reredos pedestal and 2.5D Sacred Heart of Jesus statue behind the High Altar.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildReredosJesusStatue(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const topY = cfg.topY;
  const rCfg = cfg.reredosAndCross;

  addCylinder(ctx.root, rCfg.pillarGeo, ctx.mats.marbleCream, [0, topY + rCfg.pillarAddY, rCfg.z], null, null, { castShadow: true });
  addCylinder(ctx.root, rCfg.capGeo, ctx.mats.brightGold, [0, topY + rCfg.capAddY, rCfg.z]);

  const jesusTex = new THREE.TextureLoader().load(rCfg.jesusUrl);
  jesusTex.colorSpace = THREE.SRGBColorSpace;
  jesusTex.anisotropy = rCfg.jesusAnisotropy;

  const jesusStatueMat = new THREE.MeshStandardMaterial({
    map: jesusTex,
    emissive: rCfg.jesusEmissive,
    emissiveMap: jesusTex,
    emissiveIntensity: rCfg.jesusEmissiveInt,
    transparent: true,
    alphaTest: rCfg.jesusAlphaTest,
    side: THREE.DoubleSide,
    roughness: rCfg.jesusRoughness,
    metalness: rCfg.jesusMetalness
  });

  const jH = rCfg.jesusH;
  const jW = jH * rCfg.jesusAspect;
  const jesusBaseY = topY + rCfg.jesusBaseAddY;
  for (const dz of rCfg.jesusLayerZOffsets) {
    addPlane(ctx.root, [jW, jH], jesusStatueMat, [0, jesusBaseY + jH * HALF_FACTOR, rCfg.z + dz]);
  }

  addGlowSprite(
    ctx.root,
    ctx.textures.softGlow,
    rCfg.jesusGlowColor,
    rCfg.jesusGlowOpacity,
    rCfg.jesusGlowScale,
    [0, jesusBaseY + jH * rCfg.jesusGlowYFactor, rCfg.z + rCfg.jesusGlowZOff]
  );
}

/**
 * Builds the suspended High Cross in the Apse Arch and 6 Sanctuary flower bouquets.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildHighCrossAndBouquets(ctx) {
  const rCfg = SANCTUARY_ALTAR_CONFIG.reredosAndCross;

  addBox(ctx.root, rCfg.vBeamGeo, ctx.mats.brightGold, [0, rCfg.crossCenterY, rCfg.crossZ]);
  addBox(ctx.root, rCfg.hBeamGeo, ctx.mats.brightGold, [0, rCfg.crossCenterY + rCfg.hBeamAddY, rCfg.crossZ]);
  addTorus(ctx.root, rCfg.crossRingGeo, ctx.mats.brightGold, [0, rCfg.crossCenterY + rCfg.hBeamAddY, rCfg.crossZ + rCfg.crossRingZOff]);

  ctx.crossHaloSprite = addGlowSprite(
    ctx.root,
    ctx.textures.softGlow,
    rCfg.haloColor,
    rCfg.haloOpacity,
    rCfg.haloScale,
    [0, rCfg.crossCenterY + rCfg.haloAddY, rCfg.crossZ + rCfg.haloZOff]
  );

  for (const [bx, by, bz, bScale] of rCfg.bouquets) {
    buildFlowerBouquet(ctx, bx, by, bz, bScale);
  }
}

/**
 * Builds the 5-step Sanctuary, Communion Rail, Apse, High Altar, Baldachin, Reredos Statue, and High Cross.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildSanctuaryBaldachinAndHighAltar(ctx) {
  buildSanctuaryStepsAndCommunionRail(ctx);
  buildPolygonalApseAndDome(ctx);
  buildHighAltarAndCandlesticks(ctx);
  buildBaldachinCanopy(ctx);
  buildReredosJesusStatue(ctx);
  buildHighCrossAndBouquets(ctx);
}

/**
 * Builds the marble & gold Ambo / Lectern ("Giảng Đài Lời Chúa") on the left side of the Sanctuary.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildLiturgicalAmbo(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const aCfg = cfg.ambo;
  const amboGroup = new THREE.Group();
  amboGroup.position.set(aCfg.pos[0], cfg.topY, aCfg.pos[1]);
  amboGroup.rotation.y = aCfg.rotY;

  addBox(amboGroup, aCfg.baseGeo, ctx.mats.gold, [0, aCfg.baseY, 0]);
  addBox(amboGroup, aCfg.pillarGeo, ctx.mats.marbleCream, [0, aCfg.pillarY, 0], null, null, { castShadow: true });
  addBox(amboGroup, aCfg.clothGeo, ctx.mats.crimsonVelvet, aCfg.clothPos);
  addBox(amboGroup, aCfg.crossVGeo, ctx.mats.brightGold, aCfg.crossVPos);
  addBox(amboGroup, aCfg.crossHGeo, ctx.mats.brightGold, aCfg.crossHPos);
  addBox(amboGroup, aCfg.deskGeo, ctx.mats.gold, aCfg.deskPos, [aCfg.deskRotX, 0, 0]);
  addBox(amboGroup, aCfg.bookGeo, ctx.mats.crimsonVelvet, aCfg.bookPos, [aCfg.deskRotX, 0, 0]);

  const pageMat = new THREE.MeshStandardMaterial({
    color: aCfg.pageColor,
    emissive: aCfg.pageEmissive,
    emissiveIntensity: aCfg.pageEmissiveInt,
    roughness: aCfg.pageRoughness
  });
  for (const side of SIDES) {
    addBox(amboGroup, aCfg.pageGeo, pageMat, [side * aCfg.pageX, aCfg.pageY, aCfg.pageZ], [aCfg.deskRotX, 0, -side * aCfg.pageRotZ]);
  }

  ctx.root.add(amboGroup);
}

/**
 * Builds the Presidential Throne ("Ghế Chủ Tế") on the right side of the Sanctuary.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildPresidentialThrone(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const tCfg = cfg.throne;
  const chairGroup = new THREE.Group();
  chairGroup.position.set(tCfg.pos[0], cfg.topY, tCfg.pos[1]);
  chairGroup.rotation.y = tCfg.rotY;

  addBox(chairGroup, tCfg.seatBaseGeo, ctx.mats.wood, [0, tCfg.seatBaseY, 0], null, null, { castShadow: true });
  addBox(chairGroup, tCfg.cushionGeo, ctx.mats.crimsonVelvet, [0, tCfg.cushionY, 0]);
  addBox(chairGroup, tCfg.backGeo, ctx.mats.wood, tCfg.backPos, null, null, { castShadow: true });
  addBox(chairGroup, tCfg.backVelvetGeo, ctx.mats.crimsonVelvet, tCfg.backVelvetPos);
  addBox(chairGroup, tCfg.crossVGeo, ctx.mats.brightGold, tCfg.crossVPos);
  addBox(chairGroup, tCfg.crossHGeo, ctx.mats.brightGold, tCfg.crossHPos);

  for (const side of SIDES) {
    addBox(chairGroup, tCfg.armGeo, ctx.mats.gold, [side * tCfg.armX, tCfg.armY, tCfg.armZ]);
  }
  ctx.root.add(chairGroup);
}

/**
 * Builds the Sacred Eucharistic Vessels (corporal, chalice, paten, host, halo, and divine beam).
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function buildEucharisticVesselsAndBeam(ctx) {
  const cfg = SANCTUARY_ALTAR_CONFIG;
  const topY = cfg.topY;
  const vCfg = cfg.vessels;
  const mensaY = topY + vCfg.mensaAddY;
  const z = vCfg.altarFrontZ;

  const corporalMat = new THREE.MeshStandardMaterial({ color: vCfg.corporalColor, roughness: vCfg.corporalRoughness });
  addBox(ctx.root, vCfg.corporalGeo, corporalMat, [0, mensaY + vCfg.corporalAddY, z]);

  ctx.altarChaliceGroup = new THREE.Group();
  ctx.altarChaliceGroup.position.set(vCfg.chaliceX, mensaY + vCfg.chaliceAddY, z);
  addCylinder(ctx.altarChaliceGroup, vCfg.chaliceFootGeo, ctx.mats.brightGold, [0, vCfg.chaliceFootY, 0]);
  addCylinder(ctx.altarChaliceGroup, vCfg.chaliceStemGeo, ctx.mats.brightGold, [0, vCfg.chaliceStemY, 0]);
  addCylinder(ctx.altarChaliceGroup, vCfg.chaliceCupGeo, ctx.mats.brightGold, [0, vCfg.chaliceCupY, 0]);
  ctx.root.add(ctx.altarChaliceGroup);

  addCylinder(ctx.root, vCfg.patenGeo, ctx.mats.brightGold, [vCfg.patenX, mensaY + vCfg.patenAddY, z]);

  ctx.altarHostGroup = new THREE.Group();
  ctx.altarHostGroup.position.set(vCfg.patenX, mensaY + vCfg.hostAddY, z);
  const hostMat = new THREE.MeshStandardMaterial({
    color: vCfg.corporalColor,
    emissive: vCfg.hostEmissive,
    emissiveIntensity: vCfg.hostEmissiveInt,
    roughness: vCfg.hostRoughness
  });
  addCylinder(ctx.altarHostGroup, vCfg.hostGeo, hostMat, null, [HALF_PI, 0, 0]);

  ctx.eucharistHaloSprite = addGlowSprite(ctx.altarHostGroup, ctx.textures.softGlow, vCfg.haloColor, 0, vCfg.haloScale);
  ctx.eucharistHaloSprite.visible = false;
  ctx.root.add(ctx.altarHostGroup);

  const beamMat = new THREE.MeshBasicMaterial({
    map: ctx.textures.lightBeam,
    color: vCfg.beamColor,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  ctx.sanctuaryDivineBeam = addPlane(ctx.root, vCfg.beamSize, beamMat, [0, topY + vCfg.beamAddY, vCfg.beamZ], null, null, { visible: false });
  ctx.vesselBaseY = mensaY + vCfg.chaliceAddY;
}

/**
 * Builds the Liturgical Ambo, Presidential Throne, and Eucharistic Vessels on the High Altar.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildLiturgicalAmboAndAltarVessels(ctx) {
  buildLiturgicalAmbo(ctx);
  buildPresidentialThrone(ctx);
  buildEucharisticVesselsAndBeam(ctx);
}

/**
 * Sets the active liturgical Eucharistic effect mode ('none' | 'offertory' | 'elevate-host' | 'elevate-chalice' | 'communion' | 'blessing').
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {string} [mode='none'] - Liturgical effect mode
 */
export function setLiturgicalAltarEffect(ctx, mode = 'none') {
  ctx.liturgicalEffectMode = mode || 'none';
}
