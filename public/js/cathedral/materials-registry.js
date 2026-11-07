/**
 * Shared 3D materials registry, static geometry batching, mesh/primitive builders,
 * flower bouquet generator, and candle flame sprite factory for the Cathedral.
 *
 * Centralizes Three.js primitive creation and BufferGeometry batching so all
 * architectural modules remain DRY, concise, and free of duplicate code.
 *
 * @module public/js/cathedral/materials-registry
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  SHARED_MATERIAL_DEFS,
  BOUQUET_FLAME_CONFIG
} from '../config/cathedral-config.js';

const DEFAULT_FLAME_SIZE = 0.4;
const HALF_DIVISOR = 2;

/**
 * Applies position, rotation, and scale transforms to a Three.js Object3D.
 *
 * @param {THREE.Object3D} obj - Target 3D object
 * @param {number[]|null} [pos] - Optional [x, y, z] position
 * @param {number[]|null} [rot] - Optional [rx, ry, rz] Euler rotation
 * @param {number|number[]|null} [scale] - Optional uniform scalar or [sx, sy, sz]
 * @returns {THREE.Object3D} Transformed 3D object
 */
export function applyTransform(obj, pos = null, rot = null, scale = null) {
  if (Array.isArray(pos)) {
    obj.position.set(pos[0], pos[1], pos[2]);
  }
  if (Array.isArray(rot)) {
    obj.rotation.set(rot[0], rot[1], rot[2]);
  }
  if (typeof scale === 'number') {
    obj.scale.setScalar(scale);
  } else if (Array.isArray(scale)) {
    obj.scale.set(scale[0], scale[1], scale[2]);
  }
  return obj;
}

/**
 * Applies shadow flags and optional userData metadata to a Three.js Mesh.
 *
 * @param {THREE.Mesh} mesh - Target mesh instance
 * @param {object|null} [opts] - Optional { castShadow, receiveShadow, userData, renderOrder, visible }
 * @returns {THREE.Mesh} Configured mesh
 */
export function applyFlags(mesh, opts = null) {
  if (!opts) return mesh;
  if (opts.castShadow !== undefined) mesh.castShadow = Boolean(opts.castShadow);
  if (opts.receiveShadow !== undefined) mesh.receiveShadow = Boolean(opts.receiveShadow);
  if (opts.renderOrder !== undefined) mesh.renderOrder = opts.renderOrder;
  if (opts.visible !== undefined) mesh.visible = Boolean(opts.visible);
  if (opts.userData) Object.assign(mesh.userData, opts.userData);
  return mesh;
}

/**
 * Creates a Three.js Mesh, applies transforms and flags, and attaches to parent.
 *
 * @param {THREE.Object3D|null} parent - Parent container group or root
 * @param {THREE.BufferGeometry} geo - Geometry instance
 * @param {THREE.Material} mat - Material instance
 * @param {number[]|null} [pos] - Optional [x, y, z] position
 * @param {number[]|null} [rot] - Optional [rx, ry, rz] rotation
 * @param {number|number[]|null} [scale] - Optional scalar or [sx, sy, sz] scale
 * @param {object|null} [opts] - Optional shadow and userData flags
 * @returns {THREE.Mesh} Constructed mesh
 */
export function addMesh(parent, geo, mat, pos = null, rot = null, scale = null, opts = null) {
  const mesh = new THREE.Mesh(geo, mat);
  applyTransform(mesh, pos, rot, scale);
  applyFlags(mesh, opts);
  if (parent) parent.add(mesh);
  return mesh;
}

/**
 * Creates and attaches a BoxGeometry mesh.
 */
export function addBox(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.BoxGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a CylinderGeometry mesh.
 */
export function addCylinder(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.CylinderGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a SphereGeometry mesh.
 */
export function addSphere(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.SphereGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a ConeGeometry mesh.
 */
export function addCone(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.ConeGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a TorusGeometry mesh.
 */
export function addTorus(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.TorusGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a PlaneGeometry mesh.
 */
export function addPlane(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.PlaneGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a CircleGeometry mesh.
 */
export function addCircle(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.CircleGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches a RingGeometry mesh.
 */
export function addRing(parent, dims, mat, pos = null, rot = null, scale = null, opts = null) {
  return addMesh(parent, new THREE.RingGeometry(...dims), mat, pos, rot, scale, opts);
}

/**
 * Creates and attaches an additive glowing THREE.Sprite halo.
 *
 * @param {THREE.Object3D|null} parent - Parent object
 * @param {THREE.Texture} map - Sprite texture
 * @param {number} color - Hex color
 * @param {number} opacity - Initial opacity
 * @param {number|number[]} scale - Uniform scale or [sx, sy, sz]
 * @param {number[]|null} [pos] - Optional [x, y, z] position
 * @returns {THREE.Sprite} Created glow sprite
 */
export function addGlowSprite(parent, map, color, opacity, scale, pos = null) {
  const mat = new THREE.SpriteMaterial({
    map,
    color,
    blending: THREE.AdditiveBlending,
    transparent: true,
    opacity,
    depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  if (typeof scale === 'number') {
    sprite.scale.set(scale, scale, 1);
  } else if (Array.isArray(scale)) {
    sprite.scale.set(scale[0], scale[1], scale[2] ?? 1);
  }
  if (Array.isArray(pos)) {
    sprite.position.set(pos[0], pos[1], pos[2]);
  }
  if (parent) parent.add(sprite);
  return sprite;
}

/**
 * Queues a single mesh child into the static geometry batch map by material & shadow flags.
 *
 * @param {Map} batches - Static batch bucket map
 * @param {THREE.Mesh} child - Mesh to clone and transform into world space
 */
function collectStaticMeshChild(batches, child) {
  const mat = child.material;
  const key = `${mat.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
  let bucket = batches.get(key);
  if (!bucket) {
    bucket = {
      geos: [],
      material: mat,
      castShadow: Boolean(child.castShadow),
      receiveShadow: Boolean(child.receiveShadow)
    };
    batches.set(key, bucket);
  }
  const cloned = child.geometry.clone();
  cloned.applyMatrix4(child.matrixWorld);
  bucket.geos.push(cloned);
  if (!child.geometry.userData?.shared) {
    child.geometry.dispose();
  }
}

/**
 * Collects all static meshes from a group into material buckets for single-draw-call merging,
 * while re-parenting any child sprites directly to the root scene group in world coordinates.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {THREE.Group} group - Group of static architectural meshes
 */
export function batchStaticGroup(ctx, group) {
  if (!ctx._staticBatches) {
    ctx.root.add(group);
    return;
  }
  group.updateMatrixWorld(true);
  const nonMeshChildren = [];
  group.traverse((child) => {
    if (child === group) return;
    if (child.isMesh && child.geometry && child.material) {
      collectStaticMeshChild(ctx._staticBatches, child);
    } else if (child.isSprite) {
      nonMeshChildren.push(child);
    }
  });

  for (const sp of nonMeshChildren) {
    const worldPos = new THREE.Vector3();
    sp.getWorldPosition(worldPos);
    ctx.root.add(sp);
    sp.position.copy(worldPos);
  }
}

/**
 * Normalizes a bucket's geometry list so mixed indexed/non-indexed buffers can merge cleanly.
 *
 * @param {THREE.BufferGeometry[]} geos - Raw geometry list
 * @returns {THREE.BufferGeometry[]} Normalized geometry list
 */
function normalizeBucketGeometries(geos) {
  const hasIndexed = geos.some((g) => g.index !== null);
  const hasNonIndexed = geos.some((g) => g.index === null);
  if (!hasIndexed || !hasNonIndexed) return geos;
  return geos.map((g) => {
    if (g.index !== null) {
      const nonIdx = g.toNonIndexed();
      g.dispose();
      return nonIdx;
    }
    return g;
  });
}

/**
 * Attaches a static merged or fallback mesh to the cathedral root with frozen matrix.
 *
 * @param {THREE.Group} root - Cathedral root group
 * @param {THREE.BufferGeometry} geo - BufferGeometry
 * @param {object} bucket - Batch bucket metadata
 */
function attachFrozenStaticMesh(root, geo, bucket) {
  const mesh = new THREE.Mesh(geo, bucket.material);
  mesh.castShadow = bucket.castShadow;
  mesh.receiveShadow = bucket.receiveShadow;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  root.add(mesh);
}

/**
 * Merges all accumulated static geometry buckets into consolidated Three.js meshes
 * to minimize WebGL draw calls across the cathedral interior and courtyard.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function flushStaticBatches(ctx) {
  if (!ctx._staticBatches) return;
  for (const [, bucket] of ctx._staticBatches) {
    if (!bucket.geos.length) continue;
    const geosToMerge = normalizeBucketGeometries(bucket.geos);
    const merged = mergeGeometries(geosToMerge, false);
    if (merged) {
      for (const g of geosToMerge) g.dispose();
      attachFrozenStaticMesh(ctx.root, merged, bucket);
    } else {
      for (const g of geosToMerge) attachFrozenStaticMesh(ctx.root, g, bucket);
    }
  }
  ctx._staticBatches.clear();
  ctx._staticBatches = null;
  if (ctx._flowerGeos) {
    ctx._flowerGeos.urn.dispose();
    ctx._flowerGeos.foliage.dispose();
    ctx._flowerGeos.blossom.dispose();
    ctx._flowerGeos = null;
  }
}

/**
 * Creates a metallic liturgical gold MeshStandardMaterial with configurable emissive intensity.
 *
 * @param {number} [emissiveIntensity] - Emissive glow intensity
 * @returns {THREE.MeshStandardMaterial} Gold material
 */
export function createGoldMaterial(emissiveIntensity = SHARED_MATERIAL_DEFS.goldDefault.emissiveIntensity) {
  const def = SHARED_MATERIAL_DEFS.goldDefault;
  return new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.emissive,
    emissiveIntensity,
    roughness: def.roughness,
    metalness: def.metalness
  });
}

/**
 * Builds a single MeshStandardMaterial from a declarative material definition and texture map.
 *
 * @param {object} def - Material definition from SHARED_MATERIAL_DEFS
 * @param {object} textures - Loaded procedural texture dictionary
 * @returns {THREE.MeshStandardMaterial} Configured material
 */
function buildStandardMatFromDef(def, textures) {
  const params = {};
  if (def.tex && textures[def.tex]) params.map = textures[def.tex];
  if (def.color !== undefined) params.color = def.color;
  if (def.emissive !== undefined) params.emissive = def.emissive;
  if (def.emissiveIntensity !== undefined) params.emissiveIntensity = def.emissiveIntensity;
  if (def.roughness !== undefined) params.roughness = def.roughness;
  if (def.metalness !== undefined) params.metalness = def.metalness;
  if (def.doubleSide) params.side = THREE.DoubleSide;
  return new THREE.MeshStandardMaterial(params);
}

/**
 * Initializes the shared architectural material palette (`ctx.mats`) used across all zones.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
export function buildSharedMaterials(ctx) {
  const d = SHARED_MATERIAL_DEFS;
  const t = ctx.textures;
  ctx.mats = {
    stoneLight: buildStandardMatFromDef(d.stoneLight, t),
    stoneWarm: buildStandardMatFromDef(d.stoneWarm, t),
    wallRich: buildStandardMatFromDef(d.wallRich, t),
    roofSlate: buildStandardMatFromDef(d.roofSlate, t),
    vaultAzure: buildStandardMatFromDef(d.vaultAzure, t),
    vaultCream: buildStandardMatFromDef(d.vaultCream, t),
    marbleCream: buildStandardMatFromDef(d.marbleCream, t),
    marbleRose: buildStandardMatFromDef(d.marbleRose, t),
    gold: createGoldMaterial(d.goldSharedIntensity),
    brightGold: buildStandardMatFromDef(d.brightGold, t),
    bronzeGold: buildStandardMatFromDef(d.bronzeGold, t),
    wood: buildStandardMatFromDef(d.wood, t),
    darkWalnut: buildStandardMatFromDef(d.darkWalnut, t),
    crimsonVelvet: buildStandardMatFromDef(d.crimsonVelvet, t),
    marianBlue: buildStandardMatFromDef(d.marianBlue, t),
    ivoryStatue: buildStandardMatFromDef(d.ivoryStatue, t)
  };
}

/**
 * Lazily initializes shared geometries and materials for ornamental flower bouquets.
 *
 * @param {object} ctx - CathedralEnvironment instance
 */
function ensureFlowerResources(ctx) {
  if (ctx._flowerLeafMat) return;
  const cfg = BOUQUET_FLAME_CONFIG;
  ctx._flowerLeafMat = new THREE.MeshStandardMaterial({
    color: cfg.leafColor,
    roughness: cfg.leafRoughness
  });
  ctx._flowerBlossomMats = cfg.flowerColors.map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: cfg.flowerEmissive,
        emissiveIntensity: cfg.flowerEmissiveIntensity,
        roughness: cfg.flowerRoughness
      })
  );
  ctx._flowerGeos = {
    urn: new THREE.CylinderGeometry(...cfg.urnGeo),
    foliage: new THREE.SphereGeometry(...cfg.foliageGeo),
    blossom: new THREE.SphereGeometry(...cfg.blossomGeo)
  };
  ctx._flowerGeos.urn.userData.shared = true;
  ctx._flowerGeos.foliage.userData.shared = true;
  ctx._flowerGeos.blossom.userData.shared = true;
}

/**
 * Builds a gilded urn with lush green foliage and 16 pastel blossoms at (x, y, z).
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} x - World X coordinate
 * @param {number} y - World Y coordinate
 * @param {number} z - World Z coordinate
 * @param {number} [scale=1] - Uniform bouquet scale
 */
export function buildFlowerBouquet(ctx, x, y, z, scale = 1) {
  ensureFlowerResources(ctx);
  const cfg = BOUQUET_FLAME_CONFIG;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);

  addMesh(group, ctx._flowerGeos.urn, ctx.mats.gold, [0, cfg.urnY, 0]);
  addMesh(group, ctx._flowerGeos.foliage, ctx._flowerLeafMat, [0, cfg.foliageY, 0], null, cfg.foliageScale);

  const halfOffset = 1 / HALF_DIVISOR;
  for (let i = 0; i < cfg.blossomCount; i++) {
    const phi = Math.acos(1 - (i + halfOffset) / cfg.blossomCount) * cfg.blossomPhiFactor;
    const theta = i * cfg.blossomThetaStep;
    const r = cfg.blossomRadius;
    const mat = ctx._flowerBlossomMats[i % ctx._flowerBlossomMats.length];
    const pos = [
      Math.sin(phi) * Math.cos(theta) * r * cfg.blossomScaleX,
      cfg.foliageY + Math.cos(phi) * r * cfg.blossomScaleY,
      Math.sin(phi) * Math.sin(theta) * r
    ];
    addMesh(group, ctx._flowerGeos.blossom, mat, pos);
  }

  batchStaticGroup(ctx, group);
}

/**
 * Creates a warm additive-blended candle flame sprite sharing a single SpriteMaterial.
 *
 * @param {object} ctx - CathedralEnvironment instance
 * @param {number} [size=0.4] - Flame sprite scale factor
 * @returns {THREE.Sprite} Candle flame sprite
 */
export function createFlameSprite(ctx, size = DEFAULT_FLAME_SIZE) {
  const cfg = BOUQUET_FLAME_CONFIG;
  if (!ctx.sharedFlameSpriteMat) {
    ctx.sharedFlameSpriteMat = new THREE.SpriteMaterial({
      map: ctx.textures.softGlow,
      color: cfg.flameColor,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: cfg.flameOpacity,
      depthWrite: false
    });
  }
  const sprite = new THREE.Sprite(ctx.sharedFlameSpriteMat);
  sprite.scale.set(size * cfg.flameScaleX, size * cfg.flameScaleY, 1);
  return sprite;
}
