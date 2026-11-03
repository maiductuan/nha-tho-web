import * as THREE from 'three';

// ============================================================================
// SCULPTED 3D PARISHIONER CHARACTER SYSTEM
// (6 Body Shapes • 24 Outfits • 12 Hairstyles • 5 Accessories • Expressive Face)
// ============================================================================

export const BODY_TYPES = [
  {
    id: 'balanced',
    label: 'Cân đối',
    icon: '🧍',
    scaleY: 1.0,
    widthScale: 1.0,
    depthScale: 1.0,
    headScale: 1.0,
    postureTilt: 0.0
  },
  {
    id: 'tall_slim',
    label: 'Cao thanh mảnh',
    icon: '🌿',
    scaleY: 1.075,
    widthScale: 0.92,
    depthScale: 0.93,
    headScale: 0.96,
    postureTilt: 0.0
  },
  {
    id: 'petite',
    label: 'Nhỏ nhắn',
    icon: '🌸',
    scaleY: 0.915,
    widthScale: 0.95,
    depthScale: 0.96,
    headScale: 1.04,
    postureTilt: 0.0
  },
  {
    id: 'athletic',
    label: 'Đầy đặn / Vạm vỡ',
    icon: '💪',
    scaleY: 1.03,
    widthScale: 1.12,
    depthScale: 1.1,
    headScale: 0.99,
    postureTilt: 0.0
  },
  {
    id: 'youth',
    label: 'Thiếu nhi',
    icon: '🌱',
    scaleY: 0.81,
    widthScale: 0.93,
    depthScale: 0.94,
    headScale: 1.13,
    postureTilt: 0.0
  },
  {
    id: 'elder',
    label: 'Cao niên',
    icon: '🕊️',
    scaleY: 0.95,
    widthScale: 1.03,
    depthScale: 1.04,
    headScale: 1.02,
    postureTilt: 0.045,
    silverHair: true
  }
];

export const FEMALE_HAIR_STYLES = [
  { id: 0, label: 'Búi Trâm Vàng' },
  { id: 1, label: 'Tóc Dài Uốn Lượn' },
  { id: 2, label: 'Tóc Ngang Vai' },
  { id: 3, label: 'Tóc Tết Bím Đôi' },
  { id: 4, label: 'Búi Cao Thanh Lịch' },
  { id: 5, label: 'Mấn Lụa Truyền Thống' }
];

export const MALE_HAIR_STYLES = [
  { id: 0, label: 'Rẽ Ngôi Lịch Lãm' },
  { id: 1, label: 'Undercut Hiện Đại' },
  { id: 2, label: 'Tóc Ngắn Gọn Gàng' },
  { id: 3, label: 'Tóc Bồng Lãng Tử' },
  { id: 4, label: 'Vuốt Ngược Sang Trọng' },
  { id: 5, label: 'Khăn Đóng Truyền Thống' }
];

export const CHARACTER_ACCESSORIES = [
  { id: 0, key: 'auto',     label: 'Mặc định theo đồ' },
  { id: 1, key: 'glasses',  label: 'Kính gọng vàng' },
  { id: 2, key: 'cross',    label: 'Dây Thánh Giá' },
  { id: 3, key: 'veil',     label: 'Khăn Voan / Quàng' },
  { id: 4, key: 'rosary',   label: 'Chuỗi Mân Côi' }
];

export const FEMALE_OUTFITS = [
  {
    id: 0,
    label: 'Áo Dài Trắng Tinh Khôi',
    swatch: '#f6eedc',
    style: 'aodai',
    top: 0xf6eedc,
    skirt: 0xf2e6ce,
    pants: 0xdec89f,
    accent: 0xd4a243,
    shoe: 0x452b1f
  },
  {
    id: 1,
    label: 'Áo Dài Xanh Đức Mẹ',
    swatch: '#86b9e6',
    style: 'aodai',
    top: 0x86b9e6,
    skirt: 0x74aae0,
    pants: 0xf9f6ef,
    accent: 0xe6effa,
    shoe: 0x362822
  },
  {
    id: 2,
    label: 'Áo Dài Gấm Đỏ Vàng',
    swatch: '#a82332',
    style: 'aodai_brocade',
    top: 0xa82332,
    skirt: 0x991d2b,
    pants: 0xf7dfb0,
    accent: 0xf0c156,
    shoe: 0x4a161b
  },
  {
    id: 3,
    label: 'Áo Dài Hồng Sen',
    swatch: '#e8a8b8',
    style: 'aodai',
    top: 0xe8a8b8,
    skirt: 0xdf97a9,
    pants: 0xfbf6f0,
    accent: 0xf7dce3,
    shoe: 0x4a2c2a
  },
  {
    id: 4,
    label: 'Áo Dài Tím Huế',
    swatch: '#9b7fc4',
    style: 'aodai',
    top: 0x9b7fc4,
    skirt: 0x8d6eb9,
    pants: 0xf8f4fc,
    accent: 0xe8d5ff,
    shoe: 0x32233b
  },
  {
    id: 5,
    label: 'Đầm Xòe Dự Lễ Kem Vàng',
    swatch: '#f0d7a3',
    style: 'midi_dress',
    top: 0xf5e5c2,
    skirt: 0xebd09a,
    pants: 0xf3cfb2,
    accent: 0xc99236,
    shoe: 0x5c3a21
  },
  {
    id: 6,
    label: 'Đầm Xanh Navy Thanh Lịch',
    swatch: '#2c4770',
    style: 'midi_dress',
    top: 0x2c4770,
    skirt: 0x253d61,
    pants: 0xf3cfb2,
    accent: 0xf4ead2,
    shoe: 0x1e2533
  },
  {
    id: 7,
    label: 'Áo Blouse & Váy Đỏ Đô',
    swatch: '#872638',
    style: 'blouse_skirt',
    top: 0xf8f2e8,
    skirt: 0x822335,
    pants: 0xf3cfb2,
    accent: 0xd4a248,
    shoe: 0x381a1f
  },
  {
    id: 8,
    label: 'Thiếu Nhi Thánh Thể (Nữ)',
    swatch: '#d9383a',
    style: 'tntt_female',
    top: 0xf9f9fb,
    skirt: 0x23365c,
    pants: 0xf3cfb2,
    accent: 0xd92b2b,
    shoe: 0x232730
  },
  {
    id: 9,
    label: 'Áo Choàng Ca Đoàn Thánh Ca',
    swatch: '#e8c468',
    style: 'choir_robe',
    top: 0xf7f1e1,
    skirt: 0xf4ecd8,
    pants: 0x3b2d23,
    accent: 0xe3b146,
    shoe: 0x2e2118
  },
  {
    id: 10,
    label: 'Áo Bà Ba Lụa Ngọc Bích',
    swatch: '#7ec4ae',
    style: 'baba_silk',
    top: 0x82c7b1,
    skirt: 0x74b8a2,
    pants: 0xf6f3eb,
    accent: 0xf5e6b8,
    shoe: 0x3d2a1d
  },
  {
    id: 11,
    label: 'Vest Nữ Công Sở Kem',
    swatch: '#cbb394',
    style: 'blazer_skirt',
    top: 0xd1b999,
    skirt: 0x544234,
    pants: 0xf3cfb2,
    accent: 0xfaf4ea,
    shoe: 0x302218
  }
];

export const MALE_OUTFITS = [
  {
    id: 0,
    label: 'Sơ Mi Trắng & Quần Tây',
    swatch: '#f4f0e8',
    style: 'dress_shirt',
    top: 0xf4f0e8,
    skirt: null,
    pants: 0x262e3b,
    accent: 0x4a321f,
    shoe: 0x1d1612
  },
  {
    id: 1,
    label: 'Vest Đen & Cà Vạt Đỏ',
    swatch: '#262b34',
    style: 'suit_tie',
    top: 0x252a34,
    skirt: null,
    pants: 0x1e222b,
    accent: 0xa8202c,
    shoe: 0x141110
  },
  {
    id: 2,
    label: 'Vest Xanh Navy Hoàng Gia',
    swatch: '#233c63',
    style: 'suit_tie',
    top: 0x233c63,
    skirt: null,
    pants: 0x1b2f4f,
    accent: 0xdba642,
    shoe: 0x2b1b12
  },
  {
    id: 3,
    label: 'Áo Dài Nam Gấm Xanh Lam',
    swatch: '#25528f',
    style: 'aodai_male',
    top: 0x25528f,
    skirt: 0x1f477d,
    pants: 0xf5f1e6,
    accent: 0xe6ba56,
    shoe: 0x241914
  },
  {
    id: 4,
    label: 'Áo Dài Nam Gấm Vàng Đồng',
    swatch: '#c48f36',
    style: 'aodai_male',
    top: 0xc48f36,
    skirt: 0xb37f29,
    pants: 0xf7f2e4,
    accent: 0xfff0b8,
    shoe: 0x2e1d12
  },
  {
    id: 5,
    label: 'Thiếu Nhi Thánh Thể (Nam)',
    swatch: '#d9383a',
    style: 'tntt_male',
    top: 0xf8f9fc,
    skirt: null,
    pants: 0x213357,
    accent: 0xd92b2b,
    shoe: 0x1f232b
  },
  {
    id: 6,
    label: 'Lễ Sinh / Giúp Lễ Cung Thánh',
    swatch: '#9e1c28',
    style: 'altar_server',
    top: 0xfaf7f0,
    skirt: 0x9c1926,
    pants: 0x26171a,
    accent: 0xe8be58,
    shoe: 0x1c1412
  },
  {
    id: 7,
    label: 'Áo Choàng Ca Đoàn Nam',
    swatch: '#2d4b82',
    style: 'choir_robe',
    top: 0x284375,
    skirt: 0x233b69,
    pants: 0x1e2430,
    accent: 0xe8bd56,
    shoe: 0x1a1512
  },
  {
    id: 8,
    label: 'Sơ Mi Xanh Thiên Thanh',
    swatch: '#5e88b5',
    style: 'dress_shirt',
    top: 0x6792bf,
    skirt: null,
    pants: 0x263242,
    accent: 0x3b2819,
    shoe: 0x291b13
  },
  {
    id: 9,
    label: 'Áo Gile & Sơ Mi Cổ Điển',
    swatch: '#5e422f',
    style: 'vest_shirt',
    top: 0x5c3f2c,
    skirt: null,
    pants: 0x2e231c,
    accent: 0xf6f0e4,
    shoe: 0x241710
  },
  {
    id: 10,
    label: 'Áo Polo Kem Lịch Sự',
    swatch: '#dfd4bc',
    style: 'polo_casual',
    top: 0xe3d8c1,
    skirt: null,
    pants: 0x383e36,
    accent: 0x4f634e,
    shoe: 0x2b2017
  },
  {
    id: 11,
    label: 'Áo Nâu Đoàn Trưởng',
    swatch: '#75492b',
    style: 'dress_shirt',
    top: 0x734729,
    skirt: null,
    pants: 0x332114,
    accent: 0xd9a84e,
    shoe: 0x21140d
  }
];

const HAIR_COLORS = [0x1a1310, 0x261a12, 0x332217, 0x1f1816, 0x3d2a1d];
const SKIN_TONES_FEMALE = [0xf7d5b9, 0xf4ceb0, 0xf0c7a6, 0xf9dcc3];
const SKIN_TONES_MALE = [0xf0c7a5, 0xebc09c, 0xe5b791, 0xf3ceb0];

function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// Cached smooth Lathe & primitive geometries + shared palette materials across 100+ parishioners
const LATHE_CACHE = new Map();
const CHAR_GEO_CACHE = new Map();
const CHAR_MAT_CACHE = new Map();
const FLAME_SPRITE_MAT_CACHE = new WeakMap();

function getCachedGeo(key, factory) {
  let geo = CHAR_GEO_CACHE.get(key);
  if (!geo) {
    geo = factory();
    geo.userData.shared = true;
    CHAR_GEO_CACHE.set(key, geo);
  }
  return geo;
}

const getSphereGeo = (...args) => getCachedGeo(`sp:${args.join(',')}`, () => new THREE.SphereGeometry(...args));
const getCylGeo = (...args) => getCachedGeo(`cy:${args.join(',')}`, () => new THREE.CylinderGeometry(...args));
const getTorusGeo = (...args) => getCachedGeo(`to:${args.join(',')}`, () => new THREE.TorusGeometry(...args));
const getBoxGeo = (...args) => getCachedGeo(`bx:${args.join(',')}`, () => new THREE.BoxGeometry(...args));
const getCircleGeo = (...args) => getCachedGeo(`ci:${args.join(',')}`, () => new THREE.CircleGeometry(...args));
const getConeGeo = (...args) => getCachedGeo(`co:${args.join(',')}`, () => new THREE.ConeGeometry(...args));
const getPlaneGeo = (...args) => getCachedGeo(`pl:${args.join(',')}`, () => new THREE.PlaneGeometry(...args));
const getRingGeo = (...args) => getCachedGeo(`rg:${args.join(',')}`, () => new THREE.RingGeometry(...args));

function getSharedStdMat(opts) {
  const key = `std:${opts.color ?? 0}:${opts.roughness ?? 1}:${opts.metalness ?? 0}:${opts.emissive ?? 0}:${opts.emissiveIntensity ?? 0}:${opts.side ?? THREE.FrontSide}:${opts.transparent ? 1 : 0}:${opts.opacity ?? 1}`;
  let mat = CHAR_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial(opts);
    mat.userData.shared = true;
    CHAR_MAT_CACHE.set(key, mat);
  }
  return mat;
}

function getSharedBasicMat(opts) {
  const key = `bas:${opts.color ?? 0}:${opts.side ?? THREE.FrontSide}:${opts.transparent ? 1 : 0}:${opts.opacity ?? 1}`;
  let mat = CHAR_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial(opts);
    mat.userData.shared = true;
    CHAR_MAT_CACHE.set(key, mat);
  }
  return mat;
}

function getSharedFlameSpriteMat(glowTex) {
  let mat = FLAME_SPRITE_MAT_CACHE.get(glowTex);
  if (!mat) {
    mat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd778,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    mat.userData.shared = true;
    FLAME_SPRITE_MAT_CACHE.set(glowTex, mat);
  }
  return mat;
}

function disposeCharacterSubtree(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && !obj.geometry.userData?.shared) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !m.userData?.shared) m.dispose();
      }
    }
  });
}

function getSculptedTorsoGeometry(isFemale) {
  const key = isFemale ? 'torso_f' : 'torso_m';
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  const pts = isFemale
    ? [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.132, 0.02),
        new THREE.Vector2(0.124, 0.10),
        new THREE.Vector2(0.114, 0.17), // sculpted waist
        new THREE.Vector2(0.142, 0.27), // natural bust contour
        new THREE.Vector2(0.146, 0.34),
        new THREE.Vector2(0.134, 0.40), // smooth shoulder slope
        new THREE.Vector2(0.068, 0.435),
        new THREE.Vector2(0.01, 0.44)
      ]
    : [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.138, 0.02),
        new THREE.Vector2(0.134, 0.12),
        new THREE.Vector2(0.142, 0.22),
        new THREE.Vector2(0.158, 0.33), // broad sculpted chest
        new THREE.Vector2(0.154, 0.39),
        new THREE.Vector2(0.132, 0.425),
        new THREE.Vector2(0.072, 0.445),
        new THREE.Vector2(0.01, 0.45)
      ];

  const geo = new THREE.LatheGeometry(pts, 18);
  geo.scale(1.04, 1.0, 0.77);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}

function getFlaredSkirtGeometry(style = 'midi') {
  const key = `skirt_${style}`;
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  const pts =
    style === 'long'
      ? [
          new THREE.Vector2(0.125, 0.04),
          new THREE.Vector2(0.155, -0.08),
          new THREE.Vector2(0.205, -0.26),
          new THREE.Vector2(0.255, -0.46),
          new THREE.Vector2(0.275, -0.58)
        ]
      : [
          new THREE.Vector2(0.122, 0.04),
          new THREE.Vector2(0.162, -0.08),
          new THREE.Vector2(0.215, -0.24),
          new THREE.Vector2(0.248, -0.39)
        ];

  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.04, 1.0, 0.86);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}

function getCurvedTunicPanelGeometry(isFront = true, length = 0.50) {
  const key = `tunic_${isFront ? 'f' : 'b'}_${length.toFixed(2)}`;
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  // Curved cylindrical shell section so Áo Dài panels drape organically instead of flat boxes!
  const thetaLen = 1.18;
  const thetaStart = isFront ? -thetaLen / 2 : Math.PI - thetaLen / 2;
  const geo = new THREE.CylinderGeometry(0.134, 0.172, length, 14, 4, true, thetaStart, thetaLen);
  geo.scale(1.06, 1.0, 0.82);
  // Shift pivot to top waist edge so seated/walking rotation swings from the waist!
  geo.translate(0, -length * 0.5, 0);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}

export function getBodyTypeConfig(bodyType) {
  if (typeof bodyType === 'number') {
    return BODY_TYPES[Math.abs(Math.round(bodyType)) % BODY_TYPES.length] || BODY_TYPES[0];
  }
  const found = BODY_TYPES.find((b) => b.id === bodyType);
  return found || BODY_TYPES[0];
}

export class ParishionerCharacter {
  constructor(player, cathedral, sharedGlowTex, { isLocal = false } = {}) {
    this.playerId = player.playerId;
    this.nickname = player.nickname || 'Giáo dân';
    this.gender = player.gender === 'female' ? 'female' : 'male';
    this.outfitId = Number.isFinite(Number(player.outfitId)) ? Number(player.outfitId) : 0;
    this.bodyType = player.bodyType || 'balanced';
    this.hairId = Number.isFinite(Number(player.hairId)) ? Number(player.hairId) : -1;
    this.accessoryId = Number.isFinite(Number(player.accessoryId)) ? Number(player.accessoryId) : 0;

    this.isLocal = Boolean(isLocal);
    this.isBot = Boolean(player.isBot);
    this.cathedral = cathedral;
    this.glowTex = sharedGlowTex;

    const seed = hashString(`${this.playerId}_${this.nickname}`);
    this.seed = seed;
    this.animPhase = (seed % 1000) * 0.013;

    this.group = new THREE.Group();
    this.bodyScaleGroup = new THREE.Group();
    this.group.add(this.bodyScaleGroup);

    this.hips = new THREE.Group();
    this.bodyScaleGroup.add(this.hips);

    this.leftEyeMesh = null;
    this.rightEyeMesh = null;
    this.flairSkirtMesh = null;

    this.buildBodyMesh(seed);

    // Pose state: 'standing' | 'walking' | 'seated' | 'kneeling_altar' | 'kneeling_vip' | 'praying'
    this.poseState = player.pose || 'standing';
    this.massPosture = 'sit'; // 'sit' | 'stand' | 'kneel' during active Holy Mass
    this.pewSeat = player.pewSeat ?? null;
    this.kneelSlot = player.kneelSlot ?? null;

    const startX = Number.isFinite(player.x) ? player.x : 0;
    const startY = Number.isFinite(player.y) ? player.y : 0;
    const startZ = Number.isFinite(player.z) ? player.z : 26.4;
    const startRotY = Number.isFinite(player.rotY) ? player.rotY : Math.PI;

    this.group.position.set(startX, startY, startZ);
    this.group.rotation.y = startRotY;
    this.targetRotationY = startRotY;

    this.netTargetPos = new THREE.Vector3(startX, startY, startZ);
    this.targetPosition = this.netTargetPos;
    this.netPose = this.poseState;
    this.isExiting = false;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.35;

    this.chatHighlightTimer = 0;
    this.candleHoldTimer = player.holdingCandle ? 8.0 : 0;
    if (this.handCandleGroup) {
      this.handCandleGroup.visible = this.candleHoldTimer > 0;
    }

    this.activeComment = null;
    this.commentExpiresAt = 0;

    this.applyPoseImmediate(this.poseState, 0);
  }

  getOutfitPalette() {
    const list = this.gender === 'female' ? FEMALE_OUTFITS : MALE_OUTFITS;
    const idx = Math.abs(Math.round(this.outfitId)) % list.length;
    return list[idx] || list[0];
  }

  resolveHairStyleIndex(seed) {
    const list = this.gender === 'female' ? FEMALE_HAIR_STYLES : MALE_HAIR_STYLES;
    if (this.hairId >= 0) {
      return Math.abs(Math.round(this.hairId)) % list.length;
    }
    return seed % (list.length - 1);
  }

  buildBodyMesh(seed) {
    while (this.hips.children.length > 0) {
      const child = this.hips.children[0];
      disposeCharacterSubtree(child);
      this.hips.remove(child);
    }
    if (this.groundGlow) {
      disposeCharacterSubtree(this.groundGlow);
      this.group.remove(this.groundGlow);
      this.groundGlow = null;
    }
    if (this.selfRing) {
      disposeCharacterSubtree(this.selfRing);
      this.group.remove(this.selfRing);
      this.selfRing = null;
    }

    const outfit = this.getOutfitPalette();
    const isFemale = this.gender === 'female';
    const bodyCfg = getBodyTypeConfig(this.bodyType);
    this.activeBodyConfig = bodyCfg;

    // Apply body shape proportions cleanly to bodyScaleGroup
    this.bodyScaleGroup.scale.set(bodyCfg.widthScale, bodyCfg.scaleY, bodyCfg.depthScale);

    const hairColor = bodyCfg.silverHair
      ? 0xcfd3da
      : HAIR_COLORS[seed % HAIR_COLORS.length];
    const skinToneList = isFemale ? SKIN_TONES_FEMALE : SKIN_TONES_MALE;
    const skinColor = skinToneList[seed % skinToneList.length];

    const skinMat = getSharedStdMat({ color: skinColor, roughness: 0.52 });
    const topMat = getSharedStdMat({ color: outfit.top, roughness: 0.54 });
    const skirtMat = getSharedStdMat({
      color: outfit.skirt ?? outfit.top,
      roughness: 0.54,
      side: THREE.DoubleSide
    });
    const pantsMat = getSharedStdMat({ color: outfit.pants, roughness: 0.62 });
    const accentMat = getSharedStdMat({
      color: outfit.accent || 0xe2b24a,
      roughness: 0.36,
      metalness: 0.32
    });
    const goldMat = getSharedStdMat({
      color: 0xf2c65e,
      emissive: 0x6b4308,
      emissiveIntensity: 0.25,
      roughness: 0.22,
      metalness: 0.85
    });
    const hairMat = getSharedStdMat({ color: hairColor, roughness: 0.46 });
    const shoeMat = getSharedStdMat({ color: outfit.shoe || 0x241812, roughness: 0.40 });

    this.standingHipY = 0.74;
    // Compensate seated & kneeling hip height for body scaleY so feet/hips align perfectly with benches!
    this.seatedHipY = 0.495 / bodyCfg.scaleY;
    this.kneelHipY = 0.415 / bodyCfg.scaleY;
    this.hips.position.y = this.standingHipY;

    // 1. Smooth Rounded Pelvis Capsule (zero sharp cylinder edge)
    const pelvisColorMat =
      outfit.style === 'midi_dress' ||
      outfit.style === 'blouse_skirt' ||
      outfit.style === 'tntt_female' ||
      outfit.style === 'blazer_skirt' ||
      outfit.style === 'choir_robe'
        ? skirtMat
        : pantsMat;

    const pelvis = new THREE.Mesh(getSphereGeo(isFemale ? 0.136 : 0.140, 16, 12), pelvisColorMat);
    pelvis.scale.set(1.02, 0.78, 0.78);
    pelvis.position.y = 0.01;
    this.hips.add(pelvis);

    // 2. Organic Sculpted Lathe Torso
    this.torso = new THREE.Group();
    this.torso.position.y = 0.045;
    this.hips.add(this.torso);

    const torsoBaseMat =
      outfit.style === 'suit_tie' || outfit.style === 'vest_shirt' || outfit.style === 'blazer_skirt'
        ? getSharedStdMat({ color: outfit.accent || 0xf7f2e8, roughness: 0.5 })
        : topMat;

    const torsoMesh = new THREE.Mesh(getSculptedTorsoGeometry(isFemale), torsoBaseMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torso.add(torsoMesh);

    // 3. Outfit-Specific 3D Garment Layers & Silhouettes
    this.frontTunic = null;
    this.backTunic = null;
    this.flairSkirtMesh = null;

    this.buildGarmentDetails(outfit, isFemale, {
      topMat,
      skirtMat,
      pantsMat,
      accentMat,
      goldMat
    });

    // 4. Sculpted Neck, Expressive 3D Face & Diverse Curved Hairstyle
    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.455;
    const invW = 1 / bodyCfg.widthScale;
    const invY = 1 / bodyCfg.scaleY;
    const invD = 1 / bodyCfg.depthScale;
    const hs = bodyCfg.headScale;
    // Keep head spherical & well-proportioned even on stretched/slim body shapes
    this.headGroup.scale.set(hs * ((1 + invW) * 0.5), hs * ((1 + invY) * 0.5), hs * ((1 + invD) * 0.5));
    this.torso.add(this.headGroup);

    const neck = new THREE.Mesh(getCylGeo(0.046, 0.055, 0.10, 14), skinMat);
    neck.position.y = 0.035;
    this.headGroup.add(neck);

    const head = new THREE.Mesh(getSphereGeo(0.126, 20, 18), skinMat);
    head.position.y = 0.16;
    head.scale.set(0.95, 1.05, 0.96);
    head.castShadow = true;
    this.headGroup.add(head);

    this.buildExpressiveFace(isFemale, skinMat, hairMat);

    const resolvedHairIdx = this.resolveHairStyleIndex(seed);
    this.buildHairGeometry(isFemale, resolvedHairIdx, outfit, hairMat, accentMat, goldMat);

    // 5. Sacred & Fashion Accessories (Glasses, Cross Necklace, Mantilla Veil / Scarf, Rosary)
    this.buildCharacterAccessories(isFemale, outfit, goldMat, accentMat);

    // 6. Smooth Articulated Arms with Shoulder & Elbow Joint Spheres
    const shoulderX = isFemale ? 0.174 : 0.194;
    const sleeveStyle =
      outfit.style === 'midi_dress' || outfit.style === 'blouse_skirt'
        ? 'puff_three_quarter'
        : outfit.style === 'tntt_female' || outfit.style === 'tntt_male' || outfit.style === 'polo_casual'
          ? 'short_sleeve'
          : outfit.style === 'choir_robe' || outfit.style === 'altar_server'
            ? 'bell_robe'
            : 'long_sleeve';

    const armSleeveMat =
      outfit.style === 'vest_shirt'
        ? getSharedStdMat({ color: outfit.accent || 0xf6f0e4, roughness: 0.5 })
        : topMat;

    this.leftArm = this.createSculptedArm(armSleeveMat, skinMat, accentMat, sleeveStyle, isFemale);
    this.leftArm.root.position.set(shoulderX, 0.385, 0);
    this.torso.add(this.leftArm.root);

    this.rightArm = this.createSculptedArm(armSleeveMat, skinMat, accentMat, sleeveStyle, isFemale);
    this.rightArm.root.position.set(-shoulderX, 0.385, 0);
    this.torso.add(this.rightArm.root);

    // 7. Smooth Articulated Legs with Hip/Knee Joint Spheres & Rounded Dress Shoes
    const showLowerSkin =
      outfit.style === 'midi_dress' ||
      outfit.style === 'blouse_skirt' ||
      outfit.style === 'tntt_female' ||
      outfit.style === 'blazer_skirt';
    const upperLegMat = showLowerSkin ? skirtMat : pantsMat;
    const lowerLegMat = showLowerSkin ? skinMat : pantsMat;

    this.leftLeg = this.createSculptedLeg(upperLegMat, lowerLegMat, shoeMat, isFemale);
    this.leftLeg.root.position.set(0.074, -0.025, 0);
    this.hips.add(this.leftLeg.root);

    this.rightLeg = this.createSculptedLeg(upperLegMat, lowerLegMat, shoeMat, isFemale);
    this.rightLeg.root.position.set(-0.074, -0.025, 0);
    this.hips.add(this.rightLeg.root);

    // 8. Held Lit Prayer Candle
    this.handCandleGroup = new THREE.Group();
    this.handCandleGroup.position.set(0, 0.26, 0.24);
    this.handCandleGroup.visible = false;

    const miniCup = new THREE.Mesh(getCylGeo(0.032, 0.02, 0.035, 10), goldMat);
    miniCup.position.y = -0.03;
    this.handCandleGroup.add(miniCup);

    const miniWax = new THREE.Mesh(
      getCylGeo(0.017, 0.017, 0.115, 10),
      getSharedStdMat({ color: 0xfff8e7, emissive: 0xffb84d, emissiveIntensity: 0.78 })
    );
    this.handCandleGroup.add(miniWax);

    if (this.glowTex) {
      const miniFlame = new THREE.Sprite(getSharedFlameSpriteMat(this.glowTex));
      miniFlame.scale.set(0.22, 0.32, 1);
      miniFlame.position.y = 0.10;
      this.handCandleGroup.add(miniFlame);
    }
    this.torso.add(this.handCandleGroup);

    // 9. Speaking / Prayer Ground Glow & Local Player Ring
    if (this.glowTex) {
      this.groundGlow = new THREE.Mesh(
        getPlaneGeo(1.10, 1.10),
        new THREE.MeshBasicMaterial({
          map: this.glowTex,
          color: 0xffe094,
          transparent: true,
          opacity: 0.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.groundGlow.rotation.x = -Math.PI / 2;
      this.groundGlow.position.y = 0.025;
      this.groundGlow.visible = false;
      this.group.add(this.groundGlow);
    }

    if (this.isLocal) {
      const ringGeo = getRingGeo(0.34, 0.41, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffd875,
        transparent: true,
        opacity: 0.74,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      this.selfRing = new THREE.Mesh(ringGeo, ringMat);
      this.selfRing.rotation.x = -Math.PI / 2;
      this.selfRing.position.y = 0.028;
      this.group.add(this.selfRing);
    }

    this.shadowMeshes = [];
    this.hips.traverse((child) => {
      if (child.isMesh && child.castShadow) {
        this.shadowMeshes.push(child);
      }
    });
    this.shadowsEnabled = true;
  }

  setShadowsEnabled(enabled) {
    const flag = Boolean(enabled);
    if (this.shadowsEnabled === flag) return;
    this.shadowsEnabled = flag;
    if (this.shadowMeshes) {
      for (let i = 0; i < this.shadowMeshes.length; i++) {
        this.shadowMeshes[i].castShadow = flag;
      }
    }
  }

  buildGarmentDetails(outfit, isFemale, { topMat, skirtMat, accentMat, goldMat }) {
    const st = outfit.style;

    // Standing Mandarin Collar for Áo Dài
    if (st === 'aodai' || st === 'aodai_brocade' || st === 'aodai_male') {
      const collar = new THREE.Mesh(getCylGeo(0.056, 0.064, 0.048, 16), topMat);
      collar.position.y = 0.445;
      this.torso.add(collar);

      const collarTrim = new THREE.Mesh(getTorusGeo(0.058, 0.006, 6, 16), accentMat);
      collarTrim.rotation.x = Math.PI / 2;
      collarTrim.position.y = 0.462;
      this.torso.add(collarTrim);

      // Curved Flowing Front & Back Silk Tunic Panels (zero flat boxes!)
      const panelLen = st === 'aodai_male' ? 0.46 : 0.52;
      this.frontTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(true, panelLen), skirtMat);
      this.frontTunic.position.set(0, 0.04, 0.008);
      this.hips.add(this.frontTunic);

      this.backTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(false, panelLen), skirtMat);
      this.backTunic.position.set(0, 0.04, -0.008);
      this.hips.add(this.backTunic);

      if (st === 'aodai_brocade' || st === 'aodai_male') {
        const medallion = new THREE.Mesh(getCircleGeo(0.052, 16), goldMat);
        medallion.position.set(0, 0.30, 0.114);
        this.torso.add(medallion);
      }
    } else if (st === 'baba_silk') {
      // Southern Vietnamese Áo Bà Ba split tunic + pearl buttons
      this.frontTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(true, 0.24), skirtMat);
      this.frontTunic.position.set(0, 0.05, 0.008);
      this.hips.add(this.frontTunic);

      this.backTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(false, 0.24), skirtMat);
      this.backTunic.position.set(0, 0.05, -0.008);
      this.hips.add(this.backTunic);

      for (let b = 0; b < 4; b++) {
        const btn = new THREE.Mesh(getSphereGeo(0.009, 8, 8), accentMat);
        btn.position.set(0, 0.14 + b * 0.075, 0.114);
        this.torso.add(btn);
      }
    } else if (st === 'midi_dress' || st === 'blouse_skirt' || st === 'tntt_female' || st === 'blazer_skirt') {
      // Sculpted Lathe Flared Skirt
      this.flairSkirtMesh = new THREE.Mesh(getFlaredSkirtGeometry('midi'), skirtMat);
      this.flairSkirtMesh.position.y = 0.04;
      this.flairSkirtMesh.castShadow = true;
      this.hips.add(this.flairSkirtMesh);

      // Waist Sash / Belt
      const belt = new THREE.Mesh(getTorusGeo(0.122, 0.015, 8, 20), accentMat);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.04, 0.80, 1.0);
      belt.position.y = 0.07;
      this.torso.add(belt);

      if (st === 'blazer_skirt') {
        // Open sculpted women's blazer jacket over silk inner blouse
        const jacketShell = new THREE.Mesh(
          getCylGeo(0.150, 0.142, 0.37, 16, 1, true, Math.PI * 0.18, Math.PI * 1.64),
          topMat
        );
        jacketShell.scale.set(1.05, 1.0, 0.80);
        jacketShell.position.y = 0.22;
        this.torso.add(jacketShell);
      }
    } else if (st === 'choir_robe' || st === 'altar_server') {
      // Flowing Full-Length Liturgical / Choir Gown
      this.flairSkirtMesh = new THREE.Mesh(getFlaredSkirtGeometry('long'), skirtMat);
      this.flairSkirtMesh.position.y = 0.06;
      this.flairSkirtMesh.castShadow = true;
      this.hips.add(this.flairSkirtMesh);

      if (st === 'choir_robe') {
        // Golden V-Shaped Choir Stole Collar
        const stoleRing = new THREE.Mesh(getTorusGeo(0.105, 0.022, 8, 18), accentMat);
        stoleRing.rotation.x = Math.PI / 2 + 0.32;
        stoleRing.position.set(0, 0.38, 0.02);
        this.torso.add(stoleRing);
      } else {
        // Altar server crisp white Surplice Cotta over crimson cassock
        const cottaHem = new THREE.Mesh(getCylGeo(0.148, 0.182, 0.26, 18), topMat);
        cottaHem.scale.set(1.05, 1.0, 0.84);
        cottaHem.position.y = 0.04;
        this.torso.add(cottaHem);
      }
    } else if (st === 'suit_tie' || st === 'vest_shirt') {
      // Tailored Blazer / Waistcoat Shell leaving crisp white shirt V-zone visible in front
      const openAngle = st === 'suit_tie' ? 0.56 : 0.64;
      const jacket = new THREE.Mesh(
        getCylGeo(0.162, 0.148, 0.40, 18, 1, true, openAngle * 0.5, Math.PI * 2 - openAngle),
        topMat
      );
      jacket.scale.set(1.06, 1.0, 0.80);
      jacket.position.y = 0.21;
      this.torso.add(jacket);

      // Sculpted Lapels
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(getCylGeo(0.012, 0.022, 0.20, 8), topMat);
        lapel.position.set(side * 0.046, 0.31, 0.114);
        lapel.rotation.z = side * 0.22;
        this.torso.add(lapel);
      }

      if (st === 'suit_tie') {
        // Silk Necktie
        const knot = new THREE.Mesh(getSphereGeo(0.018, 8, 8), accentMat);
        knot.position.set(0, 0.40, 0.105);
        this.torso.add(knot);

        const tieBlade = new THREE.Mesh(getCylGeo(0.013, 0.021, 0.22, 8), accentMat);
        tieBlade.scale.set(1.0, 1.0, 0.35);
        tieBlade.position.set(0, 0.28, 0.116);
        this.torso.add(tieBlade);
      }
    } else if (st === 'dress_shirt' || st === 'polo_casual' || st === 'tntt_male') {
      // Leather Belt + Buckle & Shirt Collar
      const belt = new THREE.Mesh(getTorusGeo(0.132, 0.016, 8, 20), accentMat);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.04, 0.79, 1.0);
      belt.position.y = 0.03;
      this.torso.add(belt);

      const buckle = new THREE.Mesh(getBoxGeo(0.036, 0.028, 0.015), goldMat);
      buckle.position.set(0, 0.03, 0.112);
      this.torso.add(buckle);

      const collarMat = st === 'polo_casual' ? accentMat : topMat;
      const collarRing = new THREE.Mesh(getTorusGeo(0.064, 0.014, 8, 16), collarMat);
      collarRing.rotation.x = Math.PI / 2 + 0.14;
      collarRing.position.set(0, 0.43, 0.01);
      this.torso.add(collarRing);
    }

    // Eucharistic Youth Movement Neckerchief (Khăn Quàng Thiếu Nhi Thánh Thể)
    if (st === 'tntt_female' || st === 'tntt_male') {
      this.addNeckerchiefScarf(accentMat, goldMat);
    }
  }

  addNeckerchiefScarf(scarfMat, goldMat) {
    const scarfRing = new THREE.Mesh(getTorusGeo(0.078, 0.019, 8, 18), scarfMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.22;
    scarfRing.position.set(0, 0.415, 0.015);
    this.torso.add(scarfRing);

    const knot = new THREE.Mesh(getSphereGeo(0.021, 10, 8), goldMat);
    knot.position.set(0, 0.355, 0.108);
    this.torso.add(knot);

    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(getConeGeo(0.022, 0.14, 8), scarfMat);
      tail.rotation.x = Math.PI;
      tail.rotation.z = side * 0.18;
      tail.position.set(side * 0.022, 0.28, 0.115);
      this.torso.add(tail);
    }
  }

  buildExpressiveFace(isFemale, skinMat, hairMat) {
    const eyeWhiteMat = getSharedBasicMat({ color: 0xffffff });
    const irisMat = getSharedStdMat({ color: 0x261710, roughness: 0.2 });
    const sparkleMat = eyeWhiteMat;
    const lipMat = getSharedStdMat({
      color: isFemale ? 0xd97378 : 0xc47e72,
      roughness: 0.42
    });
    const blushMat = getSharedBasicMat({
      color: 0xf28d8d,
      transparent: true,
      opacity: isFemale ? 0.28 : 0.14
    });

    // Left & Right Expressive Eyes (stored for subtle natural blinking!)
    const eyeGroups = [];
    for (const side of [-1, 1]) {
      const eg = new THREE.Group();
      eg.position.set(side * 0.042, 0.168, 0.111);

      const sclera = new THREE.Mesh(getSphereGeo(0.016, 10, 8), eyeWhiteMat);
      sclera.scale.set(1.15, 0.92, 0.55);
      eg.add(sclera);

      const iris = new THREE.Mesh(getSphereGeo(0.0115, 10, 8), irisMat);
      iris.scale.set(1.0, 1.0, 0.55);
      iris.position.z = 0.005;
      eg.add(iris);

      const catchlight = new THREE.Mesh(getSphereGeo(0.004, 6, 6), sparkleMat);
      catchlight.position.set(side * 0.003, 0.004, 0.011);
      eg.add(catchlight);

      this.headGroup.add(eg);
      eyeGroups.push(eg);

      // Sculpted Eyebrow
      const brow = new THREE.Mesh(getCylGeo(0.0035, 0.0035, 0.030, 6), hairMat);
      brow.rotation.z = Math.PI / 2 - side * (isFemale ? 0.10 : 0.06);
      brow.position.set(side * 0.043, 0.194, 0.112);
      this.headGroup.add(brow);

      // Rosy Cheek Blush
      const blush = new THREE.Mesh(getCircleGeo(0.017, 10), blushMat);
      blush.position.set(side * 0.062, 0.142, 0.107);
      blush.rotation.y = side * 0.35;
      this.headGroup.add(blush);

      // Rounded 3D Ear
      const ear = new THREE.Mesh(getSphereGeo(0.022, 8, 8), skinMat);
      ear.scale.set(0.55, 1.05, 0.72);
      ear.position.set(side * 0.118, 0.156, -0.005);
      this.headGroup.add(ear);
    }

    this.leftEyeMesh = eyeGroups[0];
    this.rightEyeMesh = eyeGroups[1];

    // Gentle Sculpted Nose
    const nose = new THREE.Mesh(getSphereGeo(0.013, 8, 8), skinMat);
    nose.scale.set(0.82, 1.15, 1.15);
    nose.position.set(0, 0.148, 0.123);
    this.headGroup.add(nose);

    // Warm Gentle Smile Arc
    const smile = new THREE.Mesh(
      getTorusGeo(0.019, 0.0038, 6, 12, Math.PI * 0.78),
      lipMat
    );
    smile.rotation.z = Math.PI + Math.PI * 0.11;
    smile.position.set(0, 0.126, 0.114);
    this.headGroup.add(smile);
  }

  buildHairGeometry(isFemale, styleIdx, outfit, hairMat, accentMat, goldMat) {
    // Base organic cranial hair dome (smooth 18-segment spheres)
    const dome = new THREE.Mesh(
      getSphereGeo(0.132, 18, 14, 0, Math.PI * 2, 0, isFemale ? Math.PI * 0.62 : Math.PI * 0.54),
      hairMat
    );
    dome.position.set(0, 0.168, -0.008);
    dome.rotation.x = -0.22;
    this.headGroup.add(dome);

    const nape = new THREE.Mesh(getSphereGeo(0.125, 16, 12), hairMat);
    nape.position.set(0, 0.150, -0.026);
    nape.scale.set(0.95, isFemale ? 0.96 : 0.85, 0.90);
    this.headGroup.add(nape);

    // Traditional Mấn / Khăn Đóng headdress override for brocade/male Áo Dài or style 5
    const wearTraditionalHaloHat =
      styleIdx === 5 || outfit.style === 'aodai_brocade' || outfit.style === 'aodai_male';

    if (isFemale) {
      // Soft side-swept bangs framing the forehead
      for (const side of [-1, 1]) {
        const bang = new THREE.Mesh(getSphereGeo(0.056, 12, 10), hairMat);
        bang.scale.set(1.15, 0.56, 0.65);
        bang.position.set(side * 0.044, 0.236, 0.082);
        bang.rotation.z = -side * 0.34;
        this.headGroup.add(bang);
      }

      if (wearTraditionalHaloHat) {
        // Sculpted Vietnamese Mấn Lụa / Khăn Đóng + Low Chignon Bun
        const manMat = outfit.style === 'aodai_brocade' ? accentMat : goldMat;
        const manRing = new THREE.Mesh(getTorusGeo(0.126, 0.036, 12, 24), manMat);
        manRing.rotation.x = Math.PI / 2 - 0.24;
        manRing.position.set(0, 0.245, -0.015);
        this.headGroup.add(manRing);

        const lowBun = new THREE.Mesh(getSphereGeo(0.062, 14, 12), hairMat);
        lowBun.position.set(0, 0.12, -0.142);
        this.headGroup.add(lowBun);
      } else if (styleIdx === 0) {
        // 0: Classic Low Chignon Bun with Golden Pearl Hairpin
        const bun = new THREE.Mesh(getSphereGeo(0.068, 14, 12), hairMat);
        bun.scale.set(1.08, 0.95, 0.95);
        bun.position.set(0, 0.122, -0.145);
        this.headGroup.add(bun);

        const pin = new THREE.Mesh(getCylGeo(0.006, 0.006, 0.17, 8), goldMat);
        pin.rotation.z = Math.PI / 2 + 0.16;
        pin.position.set(0, 0.128, -0.158);
        this.headGroup.add(pin);

        const pearl = new THREE.Mesh(getSphereGeo(0.015, 10, 8), goldMat);
        pearl.position.set(0.086, 0.142, -0.158);
        this.headGroup.add(pearl);
      } else if (styleIdx === 1) {
        // 1: Flowing Layered Wavy Long Hair (curved cylindrical arc + tapered wave tips — ZERO boxes!)
        const waveShell = new THREE.Mesh(
          getCylGeo(0.118, 0.138, 0.30, 16, 3, true, Math.PI * 0.62, Math.PI * 0.76),
          hairMat
        );
        waveShell.position.set(0, 0.01, -0.015);
        this.headGroup.add(waveShell);

        for (const sx of [-0.075, -0.025, 0.025, 0.075]) {
          const lock = new THREE.Mesh(getSphereGeo(0.044, 10, 10), hairMat);
          lock.scale.set(0.85, 2.2, 0.68);
          lock.position.set(sx, -0.05, -0.115 + Math.abs(sx) * 0.18);
          this.headGroup.add(lock);
        }
      } else if (styleIdx === 2) {
        // 2: Curved Shoulder-Length Bob
        const bobShell = new THREE.Mesh(
          getCylGeo(0.128, 0.122, 0.18, 16, 1, true, Math.PI * 0.32, Math.PI * 1.36),
          hairMat
        );
        bobShell.position.set(0, 0.095, -0.008);
        this.headGroup.add(bobShell);
      } else if (styleIdx === 3) {
        // 3: Twin Sculpted Braids resting over shoulders
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            const bead = new THREE.Mesh(getSphereGeo(0.032 - k * 0.003, 10, 8), hairMat);
            bead.position.set(side * (0.095 + k * 0.006), 0.10 - k * 0.048, -0.05 + k * 0.028);
            this.headGroup.add(bead);
          }
          const bow = new THREE.Mesh(getSphereGeo(0.018, 8, 8), accentMat);
          bow.scale.set(1.4, 0.8, 0.8);
          bow.position.set(side * 0.112, -0.05, 0.035);
          this.headGroup.add(bow);
        }
      } else {
        // 4: Graceful High Crown Bun
        const highBun = new THREE.Mesh(getSphereGeo(0.064, 14, 12), hairMat);
        highBun.position.set(0, 0.295, -0.045);
        this.headGroup.add(highBun);

        const wrap = new THREE.Mesh(getTorusGeo(0.055, 0.012, 8, 16), goldMat);
        wrap.rotation.x = Math.PI / 2 - 0.25;
        wrap.position.set(0, 0.265, -0.04);
        this.headGroup.add(wrap);
      }
    } else {
      // Male Sculpted Hairstyles
      if (wearTraditionalHaloHat) {
        // Traditional Vietnamese Men's Khăn Đóng
        const khanMat = getSharedStdMat({
          color: outfit.top === 0xc48f36 ? 0x3b2314 : 0x192842,
          roughness: 0.48
        });
        for (let tier = 0; tier < 3; tier++) {
          const ring = new THREE.Mesh(
            getTorusGeo(0.118 - tier * 0.005, 0.022, 10, 22),
            khanMat
          );
          ring.rotation.x = Math.PI / 2 - 0.14;
          ring.position.set(0, 0.22 + tier * 0.022, -0.006);
          this.headGroup.add(ring);
        }
      } else if (styleIdx === 0) {
        // 0: Classic Side-Part Waves
        const wave = new THREE.Mesh(getSphereGeo(0.078, 12, 10), hairMat);
        wave.scale.set(1.38, 0.52, 0.88);
        wave.position.set(0.022, 0.258, 0.046);
        wave.rotation.z = -0.18;
        this.headGroup.add(wave);
      } else if (styleIdx === 1) {
        // 1: Modern Swept-Back Undercut
        const crown = new THREE.Mesh(getSphereGeo(0.086, 12, 10), hairMat);
        crown.scale.set(1.05, 0.58, 1.32);
        crown.position.set(0, 0.268, 0.015);
        crown.rotation.x = -0.18;
        this.headGroup.add(crown);
      } else if (styleIdx === 2) {
        // 2: Clean Soft Crew Cut
        const front = new THREE.Mesh(getSphereGeo(0.072, 12, 10), hairMat);
        front.scale.set(1.3, 0.42, 0.72);
        front.position.set(0, 0.252, 0.056);
        this.headGroup.add(front);
      } else if (styleIdx === 3) {
        // 3: Soft Layered Wavy Fringe
        for (const side of [-1, 1]) {
          const tuft = new THREE.Mesh(getSphereGeo(0.062, 12, 10), hairMat);
          tuft.scale.set(1.15, 0.58, 0.82);
          tuft.position.set(side * 0.042, 0.246, 0.068);
          tuft.rotation.z = -side * 0.26;
          this.headGroup.add(tuft);
        }
      } else {
        // 4: Dignified Pompadour Sweep
        const pomp = new THREE.Mesh(getSphereGeo(0.082, 12, 10), hairMat);
        pomp.scale.set(1.16, 0.64, 1.05);
        pomp.position.set(0, 0.272, 0.042);
        pomp.rotation.x = 0.22;
        this.headGroup.add(pomp);
      }
    }
  }

  buildCharacterAccessories(isFemale, outfit, goldMat, accentMat) {
    const accKey =
      (CHARACTER_ACCESSORIES[Math.abs(Math.round(this.accessoryId)) % CHARACTER_ACCESSORIES.length] ||
        CHARACTER_ACCESSORIES[0]).key;

    if (accKey === 'glasses') {
      // Delicate 3D Golden Eyeglasses
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(getTorusGeo(0.023, 0.0028, 8, 16), goldMat);
        rim.position.set(side * 0.043, 0.168, 0.123);
        this.headGroup.add(rim);
      }
      const bridge = new THREE.Mesh(getCylGeo(0.0025, 0.0025, 0.024, 6), goldMat);
      bridge.rotation.z = Math.PI / 2;
      bridge.position.set(0, 0.170, 0.124);
      this.headGroup.add(bridge);
    } else if (accKey === 'cross') {
      // Golden Chain & Miniature Pectoral Cross on Chest
      const chain = new THREE.Mesh(getTorusGeo(0.066, 0.004, 6, 18), goldMat);
      chain.rotation.x = Math.PI / 2 + 0.35;
      chain.position.set(0, 0.405, 0.032);
      this.torso.add(chain);

      const cv = new THREE.Mesh(getBoxGeo(0.012, 0.052, 0.008), goldMat);
      cv.position.set(0, 0.325, 0.118);
      this.torso.add(cv);
      const ch = new THREE.Mesh(getBoxGeo(0.034, 0.011, 0.008), goldMat);
      ch.position.set(0, 0.335, 0.118);
      this.torso.add(ch);
    } else if (accKey === 'veil') {
      if (isFemale) {
        // Translucent Ivory Lace Chapel Veil (Khăn Voan Ren Nhà Thờ)
        const veilMat = getSharedStdMat({
          color: 0xfffcf5,
          transparent: true,
          opacity: 0.80,
          roughness: 0.45,
          side: THREE.DoubleSide
        });
        const veilCap = new THREE.Mesh(
          getSphereGeo(0.144, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
          veilMat
        );
        veilCap.position.set(0, 0.175, -0.015);
        veilCap.rotation.x = -0.18;
        this.headGroup.add(veilCap);

        const veilDrape = new THREE.Mesh(
          getCylGeo(0.138, 0.178, 0.24, 16, 1, true, Math.PI * 0.35, Math.PI * 1.30),
          veilMat
        );
        veilDrape.position.set(0, 0.06, -0.02);
        this.headGroup.add(veilDrape);
      } else if (outfit.style !== 'tntt_male') {
        this.addNeckerchiefScarf(accentMat, goldMat);
      }
    } else if (accKey === 'rosary') {
      // Sculpted Rosary Bead Loop + Golden Cross
      const beadMat = getSharedStdMat({ color: 0xf7ebd2, roughness: 0.3 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const bead = new THREE.Mesh(getSphereGeo(0.0075, 6, 6), beadMat);
        bead.position.set(Math.sin(a) * 0.058, 0.375 - Math.cos(a) * 0.055, 0.105 + Math.cos(a) * 0.014);
        this.torso.add(bead);
      }
      const rCross = new THREE.Mesh(getBoxGeo(0.012, 0.042, 0.008), goldMat);
      rCross.position.set(0, 0.295, 0.120);
      this.torso.add(rCross);
    }
  }

  createSculptedArm(sleeveMat, skinMat, accentMat, sleeveStyle, isFemale) {
    const root = new THREE.Group();
    const rTop = isFemale ? 0.042 : 0.047;
    const rMid = isFemale ? 0.036 : 0.040;
    const rWrist = isFemale ? 0.028 : 0.032;

    // Smooth Shoulder Joint Sphere (prevents blocky gap when raising or clasping arms)
    const shoulderCapMat = sleeveStyle === 'puff_three_quarter' ? sleeveMat : sleeveMat;
    const shoulderJoint = new THREE.Mesh(
      getSphereGeo(sleeveStyle === 'puff_three_quarter' ? rTop * 1.24 : rTop * 1.05, 14, 12),
      shoulderCapMat
    );
    root.add(shoulderJoint);

    const upperArmMat = sleeveMat;
    const upper = new THREE.Mesh(getCylGeo(rTop, rMid, 0.22, 14), upperArmMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    root.add(upper);

    if (sleeveStyle === 'short_sleeve') {
      const cuff = new THREE.Mesh(getTorusGeo(rMid * 1.02, 0.007, 6, 14), accentMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.17;
      root.add(cuff);
    }

    // Elbow Pivot + Smooth Joint Sphere
    const elbow = new THREE.Group();
    elbow.position.y = -0.22;
    root.add(elbow);

    const lowerMat = sleeveStyle === 'short_sleeve' ? skinMat : sleeveMat;
    const elbowJoint = new THREE.Mesh(getSphereGeo(rMid * 0.98, 12, 10), lowerMat);
    elbow.add(elbowJoint);

    if (sleeveStyle === 'bell_robe') {
      // Flared Liturgical / Choir Bell Sleeve
      const bell = new THREE.Mesh(getCylGeo(rMid, rTop * 1.48, 0.21, 14), sleeveMat);
      bell.position.y = -0.105;
      elbow.add(bell);
    } else if (sleeveStyle === 'puff_three_quarter') {
      const threeQ = new THREE.Mesh(getCylGeo(rMid * 0.98, rWrist * 1.1, 0.11, 14), sleeveMat);
      threeQ.position.y = -0.055;
      elbow.add(threeQ);
      const bareWrist = new THREE.Mesh(getCylGeo(rWrist * 1.04, rWrist * 0.92, 0.11, 14), skinMat);
      bareWrist.position.y = -0.155;
      elbow.add(bareWrist);
    } else {
      const forearm = new THREE.Mesh(getCylGeo(rMid * 0.96, rWrist, 0.21, 14), lowerMat);
      forearm.position.y = -0.105;
      elbow.add(forearm);
    }

    // Sculpted Palm + Thumb (instead of plain sphere)
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.225;
    const palm = new THREE.Mesh(getSphereGeo(0.031, 12, 10), skinMat);
    palm.scale.set(0.84, 1.18, 0.68);
    handGroup.add(palm);

    const thumb = new THREE.Mesh(getSphereGeo(0.013, 8, 8), skinMat);
    thumb.position.set(0, 0.01, 0.022);
    handGroup.add(thumb);
    elbow.add(handGroup);

    return { root, elbow };
  }

  createSculptedLeg(upperMat, lowerMat, shoeMat, isFemale) {
    const root = new THREE.Group();
    const rHip = isFemale ? 0.058 : 0.062;
    const rKnee = isFemale ? 0.045 : 0.049;
    const rAnkle = isFemale ? 0.034 : 0.039;

    const hipJoint = new THREE.Mesh(getSphereGeo(rHip * 0.98, 12, 10), upperMat);
    root.add(hipJoint);

    const thigh = new THREE.Mesh(getCylGeo(rHip, rKnee, 0.35, 14), upperMat);
    thigh.position.y = -0.175;
    thigh.castShadow = true;
    root.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.35;
    root.add(knee);

    const kneeJoint = new THREE.Mesh(getSphereGeo(rKnee * 0.98, 12, 10), lowerMat);
    knee.add(kneeJoint);

    const shin = new THREE.Mesh(getCylGeo(rKnee * 0.96, rAnkle, 0.33, 14), lowerMat);
    shin.position.y = -0.165;
    knee.add(shin);

    // Sculpted Rounded Dress Shoe / Mary-Jane (zero blocky BoxGeometry!)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.34, 0.028);

    const shoeBody = new THREE.Mesh(getSphereGeo(0.046, 14, 10), shoeMat);
    shoeBody.scale.set(0.88, 0.62, 1.65);
    shoeBody.position.y = 0.008;
    shoeGroup.add(shoeBody);

    const heel = new THREE.Mesh(getCylGeo(0.030, 0.028, 0.028, 10), shoeMat);
    heel.position.set(0, -0.008, -0.040);
    shoeGroup.add(heel);

    knee.add(shoeGroup);
    return { root, knee };
  }

  updateAppearance({ nickname, gender, outfitId, bodyType, hairId, accessoryId }) {
    let rebuild = false;
    if (nickname) this.nickname = nickname;

    const normGender = gender === 'female' ? 'female' : 'male';
    const normOutfit = Number.isFinite(Number(outfitId)) ? Number(outfitId) : 0;
    const normBody = bodyType || this.bodyType || 'balanced';
    const normHair = Number.isFinite(Number(hairId)) ? Number(hairId) : this.hairId;
    const normAcc = Number.isFinite(Number(accessoryId)) ? Number(accessoryId) : this.accessoryId;

    if (
      normGender !== this.gender ||
      normOutfit !== this.outfitId ||
      normBody !== this.bodyType ||
      normHair !== this.hairId ||
      normAcc !== this.accessoryId
    ) {
      this.gender = normGender;
      this.outfitId = normOutfit;
      this.bodyType = normBody;
      this.hairId = normHair;
      this.accessoryId = normAcc;
      rebuild = true;
    }

    if (rebuild) {
      const wasHolding = this.handCandleGroup ? this.handCandleGroup.visible : false;
      this.buildBodyMesh(this.seed);
      if (this.handCandleGroup) this.handCandleGroup.visible = wasHolding;
      this.applyPoseImmediate(this.poseState, 0);
    }
  }

  // ==========================================================================
  // INTERACTIVE POSES & REMOTE MULTIPLAYER INTERPOLATION
  // ==========================================================================
  sitAtPewSeat(seatIndex) {
    const seat = this.cathedral.getPewSeatPosition(seatIndex);
    if (!seat) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = seatIndex;
    this.kneelSlot = null;
    this.courtyardSeat = null;
    this.group.position.set(seat.x, seat.y, seat.z);
    this.netTargetPos.set(seat.x, seat.y, seat.z);
    this.targetRotationY = Math.PI;
    this.poseState = 'seated';
    this.netPose = 'seated';
  }

  sitAtCourtyardBench(seat) {
    if (!seat) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.courtyardSeat = seat;
    this.group.position.set(seat.x, seat.y || 0, seat.z);
    this.netTargetPos.set(seat.x, seat.y || 0, seat.z);
    this.targetRotationY = Number.isFinite(seat.rotY) ? seat.rotY : Math.PI;
    this.group.rotation.y = this.targetRotationY;
    this.poseState = 'seated';
    this.netPose = 'seated';
    this.applyPoseImmediate('seated', 0);
  }

  kneelAtAltarSlot(slotIndex) {
    const slot = this.cathedral.getKneelSlotPosition(slotIndex);
    if (!slot) return;
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.kneelSlot = slotIndex;
    this.pewSeat = null;
    this.group.position.set(slot.x, slot.y, slot.z);
    this.netTargetPos.set(slot.x, slot.y, slot.z);
    this.targetRotationY = Math.PI;
    this.poseState = slot.tier === 'vip' ? 'kneeling_vip' : 'kneeling_altar';
    this.netPose = this.poseState;
  }

  kneelInPlace(facingRotY = null) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.netTargetPos.copy(this.group.position);
    if (Number.isFinite(facingRotY)) {
      this.targetRotationY = facingRotY;
      this.group.rotation.y = facingRotY;
    } else if (this.group.position.z > 33.2 && this.group.position.x > 3.2) {
      this.targetRotationY = Math.PI / 2;
      this.group.rotation.y = Math.PI / 2;
    } else if (this.group.position.x < -12.0 && Math.abs(this.group.position.z - (-2.8)) < 4.5) {
      this.targetRotationY = -Math.PI / 2;
      this.group.rotation.y = -Math.PI / 2;
    } else if (this.group.position.x > 12.0 && Math.abs(this.group.position.z - (-2.8)) < 4.5) {
      this.targetRotationY = Math.PI / 2;
      this.group.rotation.y = Math.PI / 2;
    } else {
      this.targetRotationY = Math.PI;
    }
    this.poseState = 'kneeling_altar';
    this.netPose = 'kneeling_altar';
    this.applyPoseImmediate('kneeling_altar', 0);
  }

  prayStandingAmen() {
    this.waypoints = [];
    if (
      this.poseState !== 'seated' &&
      this.poseState !== 'kneeling_altar' &&
      this.poseState !== 'kneeling_vip'
    ) {
      this.poseState = 'praying';
      this.netPose = 'praying';
      this.targetRotationY = Math.PI;
    }
    this.chatHighlightTimer = 4.5;
  }

  holdLitCandle(durationSec = 8.0) {
    this.candleHoldTimer = durationSec;
    if (this.handCandleGroup) {
      this.handCandleGroup.visible = true;
    }
    this.chatHighlightTimer = 4.5;
  }

  standUpForFreeRoam() {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    let targetX = this.group.position.x;
    let targetZ = this.group.position.z;
    if (this.poseState === 'seated') {
      if (this.courtyardSeat) {
        if (Number.isFinite(this.courtyardSeat.aisleX)) targetX = this.courtyardSeat.aisleX;
        if (Number.isFinite(this.courtyardSeat.aisleZ)) targetZ = this.courtyardSeat.aisleZ;
      } else if (this.pewSeat !== null) {
        const seat = this.cathedral.getPewSeatPosition(this.pewSeat);
        if (seat) {
          targetZ = seat.aisleZ;
        }
      }
    }
    this.courtyardSeat = null;
    const safePos = this.cathedral.resolveFreeRoamMovement(targetX, targetZ, targetX, targetZ, 0.27);
    this.group.position.set(safePos.x, safePos.y, safePos.z);
    this.netTargetPos.set(safePos.x, safePos.y, safePos.z);
    this.pewSeat = null;
    this.kneelSlot = null;
    this.poseState = 'standing';
    this.netPose = 'standing';
    this.applyPoseImmediate('standing', 0);
  }

  enterConfessionalKneel(spot = { x: -9.24, y: 0.06, z: 26.71, rotY: -1.15 }) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.group.position.set(spot.x, spot.y ?? 0.06, spot.z);
    this.netTargetPos.set(spot.x, spot.y ?? 0.06, spot.z);
    this.targetRotationY = Number.isFinite(spot.rotY) ? spot.rotY : -1.15;
    this.group.rotation.y = this.targetRotationY;
    this.poseState = 'confessing';
    this.netPose = 'confessing';
  }

  standInConfessionalQueue(spot = { x: -8.35, y: 0, z: 27.62, rotY: -2.52 }) {
    this.waypoints = [];
    this.onArriveCallback = null;
    this.walkSpeed = 3.15;
    this.pewSeat = null;
    this.kneelSlot = null;
    this.group.position.set(spot.x, spot.y ?? 0, spot.z);
    this.netTargetPos.set(spot.x, spot.y ?? 0, spot.z);
    this.targetRotationY = Number.isFinite(spot.rotY) ? spot.rotY : -2.52;
    this.poseState = 'queuing_confession';
    this.netPose = 'queuing_confession';
  }

  syncRemoteState(packet) {
    if (this.isLocal || this.isExiting) return;
    if (Number.isFinite(packet.x) && Number.isFinite(packet.z)) {
      const py = Number.isFinite(packet.y)
        ? packet.y
        : this.cathedral.getFloorElevationAt(packet.x, packet.z);
      this.netTargetPos.set(packet.x, py, packet.z);
    }
    if (Number.isFinite(packet.rotY)) {
      this.targetRotationY = packet.rotY;
    }
    if (packet.pose) {
      this.netPose = packet.pose;
    }
    this.pewSeat = packet.pewSeat ?? null;
    this.kneelSlot = packet.kneelSlot ?? null;
    if (typeof packet.holdingCandle === 'boolean' && packet.holdingCandle) {
      if (this.candleHoldTimer <= 0) this.candleHoldTimer = 6.0;
      if (this.handCandleGroup) this.handCandleGroup.visible = true;
    }

    if (typeof document !== 'undefined' && document.hidden) {
      this.group.position.copy(this.netTargetPos);
      this.group.rotation.y = this.targetRotationY;
      this.poseState = this.netPose;
    }
  }

  snapToTargetImmediate() {
    if (this.isExiting) return;
    this.waypoints = [];
    if (!this.isLocal) {
      this.group.position.copy(this.netTargetPos);
      this.poseState = this.netPose;
    }
    this.group.rotation.y = this.targetRotationY;
    this.applyPoseImmediate(this.poseState, 0);
  }

  walkOutAndExit(onComplete) {
    this.isExiting = true;
    const curPos = this.group.position.clone();
    const laneSign = curPos.x >= 0 ? 1 : -1;
    const aisleLaneX = Math.abs(curPos.x) > 5.4 ? laneSign * 5.95 : laneSign * 0.65;

    this.poseState = 'walking';
    this.walkSpeed = 3.15;
    this.activeComment = null;
    if (this.handCandleGroup) this.handCandleGroup.visible = false;

    this.waypoints = [];
    if (Math.abs(curPos.x) > 1.45 && curPos.z < 23.2) {
      const clearZ =
        this.pewSeat !== null
          ? this.cathedral.getPewSeatPosition(this.pewSeat).aisleZ
          : curPos.z - 0.45;
      this.waypoints.push(new THREE.Vector3(curPos.x, 0, clearZ));
      this.waypoints.push(new THREE.Vector3(aisleLaneX, 0, clearZ));
    }
    this.waypoints.push(new THREE.Vector3(aisleLaneX, 0, 26.8));
    this.waypoints.push(new THREE.Vector3(laneSign * 0.65, 0, 31.2));

    this.onArriveCallback = () => {
      if (typeof onComplete === 'function') onComplete();
    };
  }

  triggerCommentBubble(commentText, durationMs = 9500) {
    this.activeComment = commentText;
    this.commentExpiresAt = performance.now() + durationMs;
    this.chatHighlightTimer = 4.5;
  }

  // ==========================================================================
  // 60 FPS SKELETAL POSE, BLINKING & MOVEMENT UPDATE (WITH CROWD LOD SUPPORT)
  // ==========================================================================
  update(elapsedSec, dt, { isDistant = false, skipPoseTick = false } = {}) {
    if (this.chatHighlightTimer > 0) {
      this.chatHighlightTimer = Math.max(0, this.chatHighlightTimer - dt);
    }
    if (this.candleHoldTimer > 0) {
      this.candleHoldTimer = Math.max(0, this.candleHoldTimer - dt);
      if (this.candleHoldTimer === 0 && this.handCandleGroup && this.poseState !== 'kneeling_vip') {
        this.handCandleGroup.visible = false;
      }
    }

    // Periodic natural eye blink every ~4.6s (skip on distant characters to save matrix updates)
    if (!isDistant && this.leftEyeMesh && this.rightEyeMesh) {
      const blinkCycle = (elapsedSec + this.animPhase * 1.7) % 4.6;
      const blinkScaleY = blinkCycle < 0.13 ? Math.max(0.12, Math.abs(blinkCycle - 0.065) * 14) : 1.0;
      this.leftEyeMesh.scale.y = blinkScaleY;
      this.rightEyeMesh.scale.y = blinkScaleY;
    }

    let isActivelyMoving = false;
    if (this.waypoints.length > 0) {
      isActivelyMoving = true;
      const target = this.waypoints[0];
      const pos = this.group.position;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const planarDist = Math.hypot(dx, dz);

      if (planarDist < 0.11) {
        const elevY = this.cathedral
          ? this.cathedral.getFloorElevationAt(target.x, target.z)
          : target.y;
        pos.set(target.x, elevY, target.z);
        this.netTargetPos.copy(pos);
        this.waypoints.shift();
        if (this.waypoints.length === 0) {
          this.walkSpeed = 3.15;
          this.poseState = 'standing';
          if (this.onArriveCallback) {
            const cb = this.onArriveCallback;
            this.onArriveCallback = null;
            cb();
          }
        }
      } else {
        const step = Math.min(planarDist, this.walkSpeed * dt);
        const nextX = pos.x + (dx / planarDist) * step;
        const nextZ = pos.z + (dz / planarDist) * step;
        const elevY = this.cathedral
          ? this.cathedral.getFloorElevationAt(nextX, nextZ)
          : target.y;
        pos.set(nextX, elevY, nextZ);
        this.netTargetPos.copy(pos);
        if (planarDist > 0.02) {
          this.targetRotationY = Math.atan2(dx, dz);
        }
        this.poseState = 'walking';
      }
    } else if (!this.isLocal) {
      const pos = this.group.position;
      const dx = this.netTargetPos.x - pos.x;
      const dy = this.netTargetPos.y - pos.y;
      const dz = this.netTargetPos.z - pos.z;
      const planarDist = Math.hypot(dx, dz);

      if (planarDist > 6.5) {
        pos.copy(this.netTargetPos);
        this.poseState = this.netPose;
      } else if (
        planarDist > 0.035 &&
        this.netPose !== 'seated' &&
        this.netPose !== 'kneeling_altar' &&
        this.netPose !== 'kneeling_vip' &&
        this.netPose !== 'confessing'
      ) {
        isActivelyMoving = true;
        const lerpAmt = Math.min(1, dt * 11.5);
        pos.x += dx * lerpAmt;
        pos.y += dy * lerpAmt;
        pos.z += dz * lerpAmt;
        this.poseState = 'walking';
      } else {
        if (planarDist > 0.001 || Math.abs(dy) > 0.001) {
          pos.lerp(this.netTargetPos, Math.min(1, dt * 14));
        }
        this.poseState = this.netPose;
      }
    }

    let angleDiff = this.targetRotationY - this.group.rotation.y;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > 0.001) {
      this.group.rotation.y += angleDiff * Math.min(1, dt * 12);
    }

    if (isActivelyMoving || !skipPoseTick) {
      this.applyPoseSmooth(this.poseState, elapsedSec, skipPoseTick ? dt * 3 : dt);
    }

    if (this.groundGlow) {
      const targetOpacity = (this.chatHighlightTimer > 0 || this.poseState === 'praying') ? 0.62 : 0;
      if (targetOpacity > 0 || this.groundGlow.material.opacity > 0.004) {
        this.groundGlow.material.opacity +=
          (targetOpacity - this.groundGlow.material.opacity) * Math.min(1, dt * 6);
        if (targetOpacity === 0 && this.groundGlow.material.opacity <= 0.005) {
          this.groundGlow.material.opacity = 0;
          this.groundGlow.visible = false;
        } else {
          this.groundGlow.visible = true;
        }
      } else if (this.groundGlow.visible) {
        this.groundGlow.visible = false;
      }
    }

    if (this.selfRing) {
      this.selfRing.material.opacity = 0.58 + Math.sin(elapsedSec * 3.0) * 0.16;
    }
  }

  applyPoseImmediate(stateName, t) {
    this.applyPoseSmooth(stateName, t, 1.0);
  }

  applyPoseSmooth(stateName, t, dt) {
    const lerpFactor = Math.min(1, dt * 12);
    const phase = t + this.animPhase;
    const isSpeaking = this.chatHighlightTimer > 0;
    const holdingCandle = Boolean(this.handCandleGroup && this.handCandleGroup.visible);
    const baseTilt = this.activeBodyConfig ? this.activeBodyConfig.postureTilt || 0 : 0;

    let hipY = this.standingHipY;
    let torsoRotX = baseTilt;
    let headRotX = 0;
    let lThighX = 0, rThighX = 0;
    let lKneeX = 0, rKneeX = 0;
    let lArmX = 0, rArmX = 0;
    let lArmZ = 0.08, rArmZ = -0.08;
    let lElbowX = -0.10, rElbowX = -0.10;
    let frontTunicX = 0.04, backTunicX = -0.04;
    let skirtScaleZ = 0.86;

    if (stateName === 'walking') {
      const cycle = t * 9.0 + this.animPhase;
      const swing = Math.sin(cycle);
      hipY = this.standingHipY + Math.abs(Math.cos(cycle)) * 0.026;
      torsoRotX = 0.04 + baseTilt;
      lThighX = -swing * 0.50;
      rThighX = swing * 0.50;
      lKneeX = Math.max(0, swing * 0.46);
      rKneeX = Math.max(0, -swing * 0.46);

      if (holdingCandle) {
        lArmX = -0.68;
        rArmX = -0.68;
        lArmZ = -0.22;
        rArmZ = 0.22;
        lElbowX = -0.95;
        rElbowX = -0.95;
      } else {
        lArmX = swing * 0.36;
        rArmX = -swing * 0.36;
        lElbowX = -0.18;
        rElbowX = -0.18;
      }
      frontTunicX = 0.16 + Math.abs(swing) * 0.14;
      backTunicX = -0.16 - Math.abs(swing) * 0.14;
      skirtScaleZ = 0.94 + Math.abs(swing) * 0.08;
    } else if (stateName === 'standing') {
      hipY = this.standingHipY;
      const breath = Math.sin(phase * 1.6) * 0.02;
      torsoRotX = 0.02 + baseTilt + breath;
      headRotX = 0.02 + (isSpeaking ? Math.sin(t * 5.8) * 0.06 : Math.sin(phase * 0.8) * 0.02);

      if (holdingCandle || isSpeaking || this.massPosture === 'stand') {
        lArmX = -0.68;
        rArmX = -0.68;
        lArmZ = -0.25;
        rArmZ = 0.25;
        lElbowX = -1.04;
        rElbowX = -1.04;
      } else {
        lArmX = Math.sin(phase * 1.2) * 0.03;
        rArmX = -Math.sin(phase * 1.2) * 0.03;
        lArmZ = 0.09;
        rArmZ = -0.09;
        lElbowX = -0.12;
        rElbowX = -0.12;
      }
    } else if (stateName === 'praying' || stateName === 'queuing_confession') {
      hipY = this.standingHipY;
      const bow = (Math.sin(phase * 1.8) + 1) * 0.5;
      torsoRotX = 0.12 + baseTilt + bow * 0.14;
      headRotX = 0.14 + bow * 0.12;
      lArmX = -0.74;
      rArmX = -0.74;
      lArmZ = -0.26;
      rArmZ = 0.26;
      lElbowX = -1.08;
      rElbowX = -1.08;
    } else if (stateName === 'seated') {
      const inCourtyard = this.group.position.z > 32.8;
      if (!inCourtyard && this.massPosture === 'stand') {
        hipY = this.standingHipY;
        const breath = Math.sin(phase * 1.5) * 0.02;
        torsoRotX = 0.04 + baseTilt + breath;
        headRotX = 0.05 + (isSpeaking ? Math.sin(t * 6.0) * 0.06 : 0);
        lArmX = -0.68;
        rArmX = -0.68;
        lArmZ = -0.26;
        rArmZ = 0.26;
        lElbowX = -1.05;
        rElbowX = -1.05;
      } else if (!inCourtyard && this.massPosture === 'kneel') {
        hipY = this.kneelHipY;
        const bowWave = (Math.sin(phase * 1.35) + 1) * 0.5;
        torsoRotX = 0.12 + baseTilt + bowWave * 0.12;
        headRotX = 0.14 + bowWave * 0.12;
        lThighX = -0.06;
        rThighX = -0.06;
        lKneeX = Math.PI / 2 + 0.06;
        rKneeX = Math.PI / 2 + 0.06;
        lArmX = -0.74;
        rArmX = -0.74;
        lArmZ = -0.28;
        rArmZ = 0.28;
        lElbowX = -1.12;
        rElbowX = -1.12;
        frontTunicX = 0.08;
        backTunicX = -0.32;
      } else {
        hipY = this.seatedHipY;
        const breath = Math.sin(phase * 1.6) * 0.025;
        torsoRotX = 0.03 + baseTilt + breath + (isSpeaking ? Math.sin(t * 5.0) * 0.06 : 0);
        headRotX = 0.04 + (isSpeaking ? Math.sin(t * 6.0) * 0.07 : Math.sin(phase * 0.9) * 0.03);
        lThighX = -Math.PI / 2 + 0.06;
        rThighX = -Math.PI / 2 + 0.06;
        lKneeX = Math.PI / 2 - 0.06;
        rKneeX = Math.PI / 2 - 0.06;

        if (isSpeaking || holdingCandle) {
          lArmX = -0.68;
          rArmX = -0.68;
          lArmZ = -0.26;
          rArmZ = 0.26;
          lElbowX = -1.05;
          rElbowX = -1.05;
        } else {
          lArmX = -0.45;
          rArmX = -0.45;
          lArmZ = -0.12;
          rArmZ = 0.12;
          lElbowX = -0.78;
          rElbowX = -0.78;
        }
        frontTunicX = -1.15;
        backTunicX = -0.04;
        skirtScaleZ = 1.15;
      }
    } else if (
      stateName === 'kneeling_altar' ||
      stateName === 'kneeling_vip' ||
      stateName === 'confessing'
    ) {
      hipY = this.kneelHipY;
      const bowWave = (Math.sin(phase * 1.45) + 1) * 0.5;
      torsoRotX = 0.10 + baseTilt + bowWave * 0.16;
      headRotX = 0.14 + bowWave * 0.15;
      lThighX = -0.06;
      rThighX = -0.06;
      lKneeX = Math.PI / 2 + 0.06;
      rKneeX = Math.PI / 2 + 0.06;
      lArmX = -0.74 - bowWave * 0.08;
      rArmX = -0.74 - bowWave * 0.08;
      lArmZ = -0.28;
      rArmZ = 0.28;
      lElbowX = -1.12;
      rElbowX = -1.12;
      frontTunicX = 0.08;
      backTunicX = -0.35;
    }

    this.hips.position.y += (hipY - this.hips.position.y) * lerpFactor;
    this.torso.rotation.x += (torsoRotX - this.torso.rotation.x) * lerpFactor;
    this.headGroup.rotation.x += (headRotX - this.headGroup.rotation.x) * lerpFactor;

    this.leftLeg.root.rotation.x += (lThighX - this.leftLeg.root.rotation.x) * lerpFactor;
    this.rightLeg.root.rotation.x += (rThighX - this.rightLeg.root.rotation.x) * lerpFactor;
    this.leftLeg.knee.rotation.x += (lKneeX - this.leftLeg.knee.rotation.x) * lerpFactor;
    this.rightLeg.knee.rotation.x += (rKneeX - this.rightLeg.knee.rotation.x) * lerpFactor;

    this.leftArm.root.rotation.x += (lArmX - this.leftArm.root.rotation.x) * lerpFactor;
    this.rightArm.root.rotation.x += (rArmX - this.rightArm.root.rotation.x) * lerpFactor;
    this.leftArm.root.rotation.z += (lArmZ - this.leftArm.root.rotation.z) * lerpFactor;
    this.rightArm.root.rotation.z += (rArmZ - this.rightArm.root.rotation.z) * lerpFactor;
    this.leftArm.elbow.rotation.x += (lElbowX - this.leftArm.elbow.rotation.x) * lerpFactor;
    this.rightArm.elbow.rotation.x += (rElbowX - this.rightArm.elbow.rotation.x) * lerpFactor;

    if (this.frontTunic && this.backTunic) {
      this.frontTunic.rotation.x += (frontTunicX - this.frontTunic.rotation.x) * lerpFactor;
      this.backTunic.rotation.x += (backTunicX - this.backTunic.rotation.x) * lerpFactor;
    }

    if (this.flairSkirtMesh) {
      this.flairSkirtMesh.scale.z += (skirtScaleZ - this.flairSkirtMesh.scale.z) * lerpFactor;
    }
  }

  getHeadWorldPosition(outVec) {
    this.headGroup.getWorldPosition(outVec);
    outVec.y += 0.30;
    return outVec;
  }

  getNameplateWorldPosition(outVec) {
    outVec.copy(this.group.position);
    if (this.poseState === 'seated') {
      outVec.y += 0.28;
    } else {
      outVec.y += 0.08;
    }
    return outVec;
  }

  dispose() {
    disposeCharacterSubtree(this.group);
  }
}
