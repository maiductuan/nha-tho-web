/**
 * 3D Sacred Scripture Blessing Tree ("Cây Mai / Cây Đào Hái Lộc Lời Chúa") & Counter Plaque.
 *
 * Sculpted Vietnamese Lunar New Year / Feast-Day Bonsai Blessing Trees:
 * - Indoor Rear-Nave (`x = -4.25, z = 24.85`): Ornate Golden Apricot Blossom Tree ("Cây Mai Vàng Đại Phúc")
 * - Outdoor Nativity Grotto (`x = 16.05, z = 41.75`): Crimson-Pink Peach Blossom Tree ("Cây Đào Hồng Bình An")
 *
 * Features gnarled bonsai root-flare trunks (`TubeGeometry` curved limbs + secondary twigs),
 * hundreds of 5-petal 3D blossom clusters with golden stamens, tender spring leaf buds,
 * 16 swaying red-velvet & gold-tassel Scripture Li Xi scrolls (`Thẻ Lộc Lời Chúa`),
 * and a sleek pedestal plaque (`Đã hái: X lộc`) at the planter base so the tree canopy
 * remains completely unobstructed.
 *
 * @module public/js/cathedral/sacred-word-tree
 */

import * as THREE from 'three';
import { addMesh, addBox, addCylinder, addTorus, addGlowSprite } from './materials-registry.js';

const HALF_PI = Math.PI / 2;
export const INDOOR_WORD_TREE_POS = { x: -4.25, z: 24.85, rotY: 0.28, standX: -3.65, standZ: 25.85, standRotY: -2.62 };
export const GROTTO_WORD_TREE_POS = { x: 16.05, z: 41.75, rotY: 1.89, standX: 13.95, standZ: 41.75, standRotY: 1.48 };

/**
 * Renders the 2D canvas for the pedestal plaque ("Cây Hái Lộc Lời Chúa • Đã hái: X lộc").
 */
function drawWordTreeCounterCanvas(canvas, count, hasPlucked = false) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const safeCount = Math.max(1, Number(count) || 38);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#3b0d14');
  grad.addColorStop(0.5, '#59141f');
  grad.addColorStop(1, '#26070c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#ffd86b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = 'rgba(255, 216, 107, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe89e';
  ctx.font = 'bold 28px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('🌸 CÂY HÁI LỘC LỜI CHÚA', w / 2, 58);

  ctx.fillStyle = 'rgba(255, 208, 82, 0.20)';
  ctx.fillRect(36, 76, w - 72, 78);
  ctx.strokeStyle = '#ffd24c';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 76, w - 72, 78);

  ctx.fillStyle = '#fff6c2';
  ctx.font = '900 36px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`📜 ĐÃ HÁI: ${safeCount} LỘC`, w / 2, 128);

  ctx.fillStyle = hasPlucked ? '#86efac' : '#f7dca4';
  ctx.font = '700 21px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    hasPlucked
      ? '✅ Đã nhận Lộc (1/1) • Nhấn [E] để xem lại'
      : 'Mỗi người 1 lộc • Nhấn [E] để giơ tay hái',
    w / 2,
    204
  );
}

/**
 * Updates the live 3D counter signboard texture on all Sacred Word Blessing Trees.
 */
export function updateWordTreeCounterSign(ctx, count, hasPlucked = false) {
  if (!ctx) return;
  if (Number.isFinite(Number(count))) {
    ctx.wordDrawsCount = Math.max(1, Number(count) || 38);
  }
  if (typeof hasPlucked === 'boolean') {
    ctx.hasPluckedSacredWord = hasPlucked;
  }
  if (!ctx.wordTreeSignCanvas || !ctx.wordTreeSignTexture) return;
  drawWordTreeCounterCanvas(
    ctx.wordTreeSignCanvas,
    ctx.wordDrawsCount || 38,
    Boolean(ctx.hasPluckedSacredWord)
  );
  ctx.wordTreeSignTexture.needsUpdate = true;
}

/**
 * Builds a single 5-petal blossom cluster + buds at a branch point.
 */
function addBlossomCluster(parent, pos, petalGeo, centerGeo, budGeo, mats, scale = 1, hitOpts = null) {
  const cluster = new THREE.Group();
  cluster.position.set(pos[0], pos[1], pos[2]);
  cluster.rotation.set(
    (pos[0] * 1.7) % 0.8 - 0.4,
    (pos[2] * 2.3) % Math.PI,
    (pos[1] * 1.3) % 0.8 - 0.4
  );
  cluster.scale.setScalar(scale);

  // 5 petals arranged radially like Hoa Mai / Hoa Đào
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const px = Math.cos(a) * 0.044;
    const pz = Math.sin(a) * 0.044;
    const petal = new THREE.Mesh(petalGeo, mats.petal);
    petal.position.set(px, 0, pz);
    petal.rotation.y = -a;
    petal.rotation.z = 0.25;
    if (hitOpts?.userData) petal.userData = { ...hitOpts.userData };
    cluster.add(petal);
  }

  // Golden stamen heart
  const stamen = new THREE.Mesh(centerGeo, mats.stamen);
  stamen.position.set(0, 0.012, 0);
  cluster.add(stamen);

  // Secondary companion blossom slightly offset
  const subFlower = new THREE.Group();
  subFlower.position.set(0.065, 0.035, -0.04);
  subFlower.rotation.set(0.5, 0.8, -0.3);
  subFlower.scale.setScalar(0.76);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, mats.petalAlt);
    petal.position.set(Math.cos(a) * 0.042, 0, Math.sin(a) * 0.042);
    petal.rotation.y = -a;
    petal.rotation.z = 0.28;
    subFlower.add(petal);
  }
  const subStamen = new THREE.Mesh(centerGeo, mats.stamen);
  subStamen.position.set(0, 0.01, 0);
  subFlower.add(subStamen);
  cluster.add(subFlower);

  // Unopened flower bud + young green leaf shoot
  const bud = new THREE.Mesh(budGeo, mats.petalAlt);
  bud.position.set(-0.055, 0.042, 0.045);
  bud.rotation.set(0.3, 0, 0.4);
  cluster.add(bud);

  const leaf = new THREE.Mesh(budGeo, mats.leaf);
  leaf.position.set(0.03, -0.025, 0.06);
  leaf.rotation.set(-0.5, 0.4, -0.6);
  leaf.scale.set(0.75, 1.3, 0.45);
  cluster.add(leaf);

  parent.add(cluster);
}

/**
 * Builds an ornate Vietnamese Bonsai Mai / Đào Blessing Tree with curved limbs,
 * dense multi-petal blossoms, hanging Li Xi Scripture scrolls, and a low pedestal plaque.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} worldX - World X coordinate
 * @param {number} worldZ - World Z coordinate
 * @param {number} rotY - Y rotation
 * @param {THREE.Material} signMat - Counter plaque material
 * @param {object} hitOpts - Raycast hit userData options
 * @param {'mai'|'dao'} blossomStyle - 'mai' (Golden Apricot) or 'dao' (Pink-Crimson Peach Blossom)
 * @param {number} [treeScale=1] - Uniform scale factor for the tree & planter (e.g., 5 for giant outdoor tree)
 */
function buildSingleSacredWordTreeInstance(
  ctx,
  worldX,
  worldZ,
  rotY,
  signMat,
  hitOpts,
  blossomStyle = 'mai',
  treeScale = 1
) {
  const treeGroup = new THREE.Group();
  treeGroup.position.set(worldX, 0, worldZ);
  treeGroup.rotation.y = rotY;
  if (treeScale !== 1) {
    treeGroup.scale.setScalar(treeScale);
  }

  // 1. Imperial Porcelain & Gilded Bronze Bonsai Planter Pot ("Chậu Bonsai Mai/Đào Chạm Vàng")
  const potPorcelainMat = new THREE.MeshStandardMaterial({
    color: 0x7a161e,
    roughness: 0.24,
    metalness: 0.18
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2e1d12,
    roughness: 0.92,
    metalness: 0.02
  });
  addCylinder(treeGroup, [0.68, 0.74, 0.12, 8], ctx.mats.marbleCream, [0, 0.06, 0], null, null, hitOpts);
  addCylinder(treeGroup, [0.58, 0.46, 0.36, 8], potPorcelainMat, [0, 0.30, 0], null, null, hitOpts);
  addTorus(treeGroup, [0.58, 0.036, 10, 24], ctx.mats.brightGold, [0, 0.48, 0], [HALF_PI, 0, 0]);
  addTorus(treeGroup, [0.49, 0.024, 8, 24], ctx.mats.brightGold, [0, 0.14, 0], [HALF_PI, 0, 0]);
  addCylinder(treeGroup, [0.54, 0.54, 0.06, 12], soilMat, [0, 0.46, 0], null, null, hitOpts);

  // 2. Sculpted Gnarled Bonsai Trunk & Sinuous Spreading Branches ("Thân Gỗ Bonsai Uốn Lượn")
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x3d2314,
    roughness: 0.86,
    metalness: 0.06
  });

  // Gnarled exposed roots gripping the soil
  for (let r = 0; r < 5; r++) {
    const ra = (r / 5) * Math.PI * 2 + 0.3;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.68, 0),
      new THREE.Vector3(Math.cos(ra) * 0.16, 0.54, Math.sin(ra) * 0.16),
      new THREE.Vector3(Math.cos(ra + 0.2) * 0.34, 0.46, Math.sin(ra + 0.2) * 0.34)
    ]);
    addMesh(treeGroup, new THREE.TubeGeometry(rootCurve, 8, 0.055, 7, false), barkMat, null, null, null, hitOpts);
  }

  // S-curved main bonsai trunk rising from y=0.45 to y=2.15
  const mainTrunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.44, 0),
    new THREE.Vector3(-0.09, 0.92, 0.06),
    new THREE.Vector3(0.08, 1.42, -0.05),
    new THREE.Vector3(-0.04, 1.88, 0.04),
    new THREE.Vector3(0.0, 2.25, 0.0)
  ]);
  addMesh(treeGroup, new THREE.TubeGeometry(mainTrunkCurve, 20, 0.115, 10, false), barkMat, null, null, null, hitOpts);

  // 8 Primary sweeping bonsai boughs + secondary forks
  const branchSpecs = [
    // Lower tier wide sweeping limbs
    { pts: [[0, 1.15, 0], [0.35, 1.32, 0.18], [0.72, 1.48, 0.36], [0.96, 1.58, 0.44]], r: 0.052 },
    { pts: [[0, 1.22, 0], [-0.36, 1.38, 0.22], [-0.74, 1.54, 0.42], [-0.95, 1.64, 0.52]], r: 0.050 },
    { pts: [[0, 1.28, 0], [0.22, 1.44, -0.38], [0.48, 1.60, -0.74], [0.64, 1.70, -0.94]], r: 0.048 },
    { pts: [[0, 1.34, 0], [-0.28, 1.50, -0.34], [-0.62, 1.66, -0.68], [-0.82, 1.76, -0.86]], r: 0.048 },
    // Middle tier ascending boughs
    { pts: [[0.04, 1.62, -0.03], [0.38, 1.82, -0.14], [0.68, 2.04, -0.22], [0.86, 2.16, -0.26]], r: 0.042 },
    { pts: [[-0.03, 1.68, 0.03], [-0.34, 1.88, -0.12], [-0.64, 2.08, -0.20], [-0.82, 2.20, -0.24]], r: 0.040 },
    { pts: [[0, 1.74, 0.02], [0.14, 1.94, 0.36], [0.28, 2.14, 0.68], [0.36, 2.26, 0.84]], r: 0.038 },
    // Crown apex boughs
    { pts: [[0, 1.98, 0], [-0.18, 2.24, 0.22], [-0.36, 2.46, 0.38]], r: 0.034 },
    { pts: [[0, 2.05, 0], [0.20, 2.32, -0.18], [0.34, 2.52, -0.30]], r: 0.032 },
    { pts: [[0, 2.12, 0], [0.02, 2.44, 0.04], [0.0, 2.66, 0.0]], r: 0.030 }
  ];

  const blossomNodes = [];
  branchSpecs.forEach((spec, bIdx) => {
    const vectors = spec.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vectors);
    addMesh(treeGroup, new THREE.TubeGeometry(curve, 12, spec.r, 7, false), barkMat, null, null, null, hitOpts);

    // Sample points along each branch and create forked sub-twigs + blossom positions
    for (let t = 0.35; t <= 1.0; t += 0.20) {
      const pt = curve.getPoint(t);
      blossomNodes.push([pt.x, pt.y + 0.04, pt.z]);

      // Add delicate upward sub-twigs
      const sideAngle = bIdx * 1.9 + t * 6.2;
      const twigEnd = new THREE.Vector3(
        pt.x + Math.cos(sideAngle) * 0.22,
        pt.y + 0.16,
        pt.z + Math.sin(sideAngle) * 0.22
      );
      const twigCurve = new THREE.CatmullRomCurve3([pt, twigEnd]);
      addMesh(treeGroup, new THREE.TubeGeometry(twigCurve, 5, spec.r * 0.48, 5, false), barkMat, null, null, null, hitOpts);
      blossomNodes.push([twigEnd.x, twigEnd.y + 0.02, twigEnd.z]);
      blossomNodes.push([
        (pt.x + twigEnd.x) * 0.5 - Math.sin(sideAngle) * 0.10,
        (pt.y + twigEnd.y) * 0.5 + 0.08,
        (pt.z + twigEnd.z) * 0.5 + Math.cos(sideAngle) * 0.10
      ]);
    }
  });

  // 3. Vibrant 5-Petal Hoa Mai (Golden Apricot) & Hoa Đào (Crimson-Pink Peach) Blossoms
  const isDao = blossomStyle === 'dao';
  const blossomMats = {
    petal: new THREE.MeshStandardMaterial({
      color: isDao ? 0xff6b8b : 0xffd000,
      emissive: isDao ? 0x8f1d38 : 0x8a5a00,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.12
    }),
    petalAlt: new THREE.MeshStandardMaterial({
      color: isDao ? 0xff9ebb : 0xffe566,
      emissive: isDao ? 0x70152b : 0x754c00,
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.10
    }),
    stamen: new THREE.MeshStandardMaterial({
      color: isDao ? 0xffe066 : 0xff6a00,
      emissive: isDao ? 0x997a00 : 0x802b00,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.2
    }),
    leaf: new THREE.MeshStandardMaterial({
      color: 0x4ea832,
      emissive: 0x16380b,
      emissiveIntensity: 0.3,
      roughness: 0.45,
      metalness: 0.08
    })
  };

  const petalGeo = new THREE.SphereGeometry(0.036, 7, 6);
  petalGeo.scale(1.15, 0.28, 0.82);
  const centerGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const budGeo = new THREE.ConeGeometry(0.022, 0.055, 6);

  blossomNodes.forEach((pos, idx) => {
    const scale = 0.92 + (idx % 4) * 0.14;
    addBlossomCluster(treeGroup, pos, petalGeo, centerGeo, budGeo, blossomMats, scale, hitOpts);
  });

  // 4. 16 Hanging Crimson & Gold Li Xi Scripture Blessing Scrolls ("Bao Lì Xì / Thẻ Lộc Lời Chúa")
  const scrollPacketMat = new THREE.MeshStandardMaterial({
    color: 0xd91424,
    emissive: 0x7a0812,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.22
  });

  const hangPositions = [
    // Outer lower ring hanging gracefully from branch tips
    [0.88, 1.42, 0.40],
    [-0.86, 1.48, 0.46],
    [0.58, 1.54, -0.84],
    [-0.74, 1.58, -0.78],
    [0.64, 1.38, -0.18],
    [-0.62, 1.40, -0.14],
    [0.24, 1.44, 0.68],
    [-0.26, 1.46, 0.64],
    // Upper canopy ring
    [0.78, 1.98, -0.22],
    [-0.74, 2.02, -0.20],
    [0.32, 2.08, 0.74],
    [-0.32, 2.12, 0.42],
    [0.46, 1.88, 0.36],
    [-0.48, 1.90, -0.44],
    [0.28, 2.28, -0.26],
    [-0.28, 2.24, 0.30]
  ];

  hangPositions.forEach(([sx, hangY, sz], i) => {
    const angle = Math.atan2(sz, sx);
    const scrollGroup = new THREE.Group();
    scrollGroup.position.set(sx, hangY, sz);
    scrollGroup.rotation.y = -angle + HALF_PI;

    // Golden silk cord
    addCylinder(scrollGroup, [0.004, 0.004, 0.18, 6], ctx.mats.brightGold, [0, 0.13, 0]);
    // Red velvet Li Xi card with gold end-rollers & bottom tassel
    const cardMesh = addBox(
      scrollGroup,
      [0.09, 0.155, 0.014],
      scrollPacketMat,
      [0, 0, 0],
      [0.04, (i % 3 - 1) * 0.15, 0.03],
      null,
      hitOpts
    );
    addCylinder(scrollGroup, [0.012, 0.012, 0.106, 8], ctx.mats.brightGold, [0, 0.078, 0], [0, 0, HALF_PI], null, hitOpts);
    addCylinder(scrollGroup, [0.012, 0.012, 0.106, 8], ctx.mats.brightGold, [0, -0.078, 0], [0, 0, HALF_PI], null, hitOpts);
    // Diamond gold medallion in the center of the red envelope
    addBox(scrollGroup, [0.038, 0.038, 0.018], ctx.mats.brightGold, [0, 0.005, 0], [0, 0, Math.PI / 4], null, hitOpts);
    // Golden tassel hanging below
    addCylinder(scrollGroup, [0.004, 0.014, 0.055, 6], ctx.mats.brightGold, [0, -0.108, 0]);

    treeGroup.add(scrollGroup);
    ctx.wishTreeHitMeshes.push(cardMesh);
  });

  // 5. Compact Low Pedestal Plaque in front of the planter pot (never blocks the tree trunk/foliage!)
  const signGroup = new THREE.Group();
  signGroup.position.set(0, 0.34, 0.68);
  signGroup.rotation.x = -0.38;
  addBox(signGroup, [0.76, 0.38, 0.028], ctx.mats.brightGold, [0, 0, -0.01], null, null, hitOpts);
  const plaqueFace = addMesh(
    signGroup,
    new THREE.PlaneGeometry(0.70, 0.33),
    signMat,
    [0, 0, 0.008],
    null,
    null,
    hitOpts
  );
  treeGroup.add(signGroup);

  // 6. Top Star of Bethlehem & warm golden blossom aura
  const topStar = addMesh(
    treeGroup,
    new THREE.OctahedronGeometry(0.13, 0),
    ctx.mats.brightGold,
    [0, 2.86, 0],
    null,
    [1.1, 1.35, 0.6],
    hitOpts
  );
  if (ctx.textures?.softGlow) {
    addGlowSprite(
      treeGroup,
      ctx.textures.softGlow,
      isDao ? 0xff9eb5 : 0xffdf72,
      1.35,
      1.65,
      [0, 2.05, 0]
    );
  }

  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const standHitBox = addCylinder(treeGroup, [0.92, 0.92, 2.85, 10], hitMat, [0, 1.42, 0], null, null, hitOpts);
  ctx.wishTreeHitMeshes.push(topStar, plaqueFace, standHitBox);
  ctx.root.add(treeGroup);

  return { group: treeGroup, topStar, worldX, worldZ };
}

/**
 * Builds both the Indoor Rear-Nave Mai Vàng Tree and the Outdoor Grotto Đào Hồng Tree.
 */
export function buildSacredWordBlessingTrees(ctx) {
  if (!ctx.wishTreeHitMeshes) ctx.wishTreeHitMeshes = [];
  if (typeof document !== 'undefined' && !ctx.wordTreeSignCanvas) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    ctx.wordTreeSignCanvas = canvas;
    drawWordTreeCounterCanvas(canvas, ctx.wordDrawsCount || 38);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    ctx.wordTreeSignTexture = tex;
  }

  const signMat = ctx.wordTreeSignTexture
    ? new THREE.MeshBasicMaterial({ map: ctx.wordTreeSignTexture })
    : ctx.mats.crimsonVelvet;

  const hitOpts = { userData: { isWishTreeOrnament: true, isWordWishStand: true } };

  // 1. Outdoor Grotto Blessing Tree — 2.2x Crimson-Pink Peach Blossom ("Cây Đào Hồng Đại Phúc")
  const grottoTree = buildSingleSacredWordTreeInstance(
    ctx,
    GROTTO_WORD_TREE_POS.x,
    GROTTO_WORD_TREE_POS.z,
    GROTTO_WORD_TREE_POS.rotY,
    signMat,
    hitOpts,
    'dao',
    2.2
  );

  // 2. Indoor Rear-Nave Blessing Tree — Golden Apricot Blossom ("Cây Mai Vàng")
  const indoorTree = buildSingleSacredWordTreeInstance(
    ctx,
    INDOOR_WORD_TREE_POS.x,
    INDOOR_WORD_TREE_POS.z,
    INDOOR_WORD_TREE_POS.rotY,
    signMat,
    hitOpts,
    'mai',
    1
  );

  ctx.grottoWordWishStand = grottoTree;
  ctx.indoorWordWishTree = indoorTree;
}
