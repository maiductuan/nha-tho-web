/**
 * @file shared-assets.js
 * @description Shared Three.js geometry/material caches, procedural lathe meshes,
 * and disposal helpers for 3D cathedral characters.
 */

import * as THREE from 'three';
import { BODY_TYPES, LATHE_PROFILES } from '../config/entities-config.js';

const FNV_OFFSET_BASIS = 2166136261;
const FNV_PRIME = 16777619;
const LATHE_SEGMENTS = 18;
const SKIRT_SEGMENTS = 20;
const TUNIC_RADIAL_SEGMENTS = 14;
const TUNIC_HEIGHT_SEGMENTS = 4;
const TUNIC_THETA_LEN = 1.18;
const TUNIC_TOP_RADIUS = 0.134;
const TUNIC_BOTTOM_RADIUS = 0.172;
const DEFAULT_TUNIC_LENGTH = 0.5;
const HALF = 0.5;

const LATHE_CACHE = new Map();
const CHAR_GEO_CACHE = new Map();
const CHAR_MAT_CACHE = new Map();
const FLAME_SPRITE_MAT_CACHE = new WeakMap();

/**
 * Computes a deterministic FNV-1a 32-bit non-negative integer hash for a string seed.
 *
 * @param {string} [str=''] - Seed string
 * @returns {number} Non-negative integer hash
 */
export function hashString(str = '') {
  const text = String(str || '');
  let h = FNV_OFFSET_BASIS;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME);
  }
  return Math.abs(h);
}

/**
 * Resolves the body type configuration preset for a given preset ID or numeric index.
 * Also supports `(gender, bodyTypeId)` signature for backward compatibility.
 *
 * @param {string|number} bodyTypeOrGender - Body type ID/index, or gender when second arg is provided
 * @param {string|number} [maybeBodyType] - Optional body type ID when called with 2 arguments
 * @returns {object} Body type scaling configuration
 */
export function getBodyTypeConfig(bodyTypeOrGender, maybeBodyType) {
  const target = maybeBodyType !== undefined ? maybeBodyType : bodyTypeOrGender;
  if (typeof target === 'number') {
    return BODY_TYPES[Math.abs(Math.round(target)) % BODY_TYPES.length] || BODY_TYPES[0];
  }
  const found = BODY_TYPES.find((b) => b.id === target);
  return found || BODY_TYPES[0];
}

/**
 * Retrieves or creates a cached shared BufferGeometry instance by key.
 *
 * @param {string} key - Unique geometry cache key
 * @param {() => THREE.BufferGeometry} factory - Factory function when cache misses
 * @returns {THREE.BufferGeometry} Cached geometry marked with `shared = true`
 */
export function getCachedGeo(key, factory) {
  let geo = CHAR_GEO_CACHE.get(key);
  if (!geo) {
    geo = factory();
    geo.userData.shared = true;
    CHAR_GEO_CACHE.set(key, geo);
  }
  return geo;
}

export const getSphereGeo = (...args) =>
  getCachedGeo(`sp:${args.join(',')}`, () => new THREE.SphereGeometry(...args));
export const getCylGeo = (...args) =>
  getCachedGeo(`cy:${args.join(',')}`, () => new THREE.CylinderGeometry(...args));
export const getTorusGeo = (...args) =>
  getCachedGeo(`to:${args.join(',')}`, () => new THREE.TorusGeometry(...args));
export const getBoxGeo = (...args) =>
  getCachedGeo(`bx:${args.join(',')}`, () => new THREE.BoxGeometry(...args));
export const getCircleGeo = (...args) =>
  getCachedGeo(`ci:${args.join(',')}`, () => new THREE.CircleGeometry(...args));
export const getConeGeo = (...args) =>
  getCachedGeo(`co:${args.join(',')}`, () => new THREE.ConeGeometry(...args));
export const getPlaneGeo = (...args) =>
  getCachedGeo(`pl:${args.join(',')}`, () => new THREE.PlaneGeometry(...args));
export const getRingGeo = (...args) =>
  getCachedGeo(`rg:${args.join(',')}`, () => new THREE.RingGeometry(...args));

/**
 * Retrieves or creates a shared MeshStandardMaterial from an options object.
 *
 * @param {object} opts - MeshStandardMaterial options
 * @returns {THREE.MeshStandardMaterial} Shared material
 */
const STD_MAT_DEFAULTS = {
  color: 0,
  roughness: 1,
  metalness: 0,
  emissive: 0,
  emissiveIntensity: 0,
  side: THREE.FrontSide,
  transparent: false,
  opacity: 1
};

export function getSharedStdMat(opts) {
  const m = { ...STD_MAT_DEFAULTS, ...opts };
  const key = `std:${m.color}:${m.roughness}:${m.metalness}:${m.emissive}:${m.emissiveIntensity}:${m.side}:${m.transparent}:${m.opacity}`;
  let mat = CHAR_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial(opts);
    mat.userData.shared = true;
    CHAR_MAT_CACHE.set(key, mat);
  }
  return mat;
}

/**
 * Retrieves or creates a shared MeshBasicMaterial from an options object.
 *
 * @param {object} opts - MeshBasicMaterial options
 * @returns {THREE.MeshBasicMaterial} Shared material
 */
export function getSharedBasicMat(opts) {
  const key = `bas:${opts.color ?? 0}:${opts.side ?? THREE.FrontSide}:${opts.transparent ? 1 : 0}:${opts.opacity ?? 1}`;
  let mat = CHAR_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial(opts);
    mat.userData.shared = true;
    CHAR_MAT_CACHE.set(key, mat);
  }
  return mat;
}

/**
 * Retrieves or creates a shared additive SpriteMaterial for handheld candle flames.
 *
 * @param {THREE.Texture} glowTex - Soft glow radial texture
 * @returns {THREE.SpriteMaterial} Shared sprite material
 */
export function getSharedFlameSpriteMat(glowTex) {
  let mat = glowTex ? FLAME_SPRITE_MAT_CACHE.get(glowTex) : null;
  if (!mat) {
    mat = new THREE.SpriteMaterial({
      map: glowTex || null,
      color: 0xffd778,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.95,
      depthWrite: false
    });
    mat.userData.shared = true;
    if (glowTex) FLAME_SPRITE_MAT_CACHE.set(glowTex, mat);
  }
  return mat;
}

/**
 * Disposes non-shared geometries and materials in a character subtree.
 *
 * @param {THREE.Object3D} root - Root 3D object
 */
export function disposeCharacterSubtree(root) {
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

/**
 * Builds or retrieves a sculpted LatheGeometry torso for female or male characters.
 *
 * @param {boolean} isFemale - True for female torso contour
 * @returns {THREE.LatheGeometry} Shared torso lathe geometry
 */
export function getSculptedTorsoGeometry(isFemale) {
  const key = isFemale ? 'torso_f' : 'torso_m';
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  const rawPts = isFemale ? LATHE_PROFILES.femaleTorso : LATHE_PROFILES.maleTorso;
  const pts = rawPts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, LATHE_SEGMENTS);
  geo.scale(1.04, 1.0, 0.77);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}

/**
 * Builds or retrieves a sculpted flared skirt LatheGeometry ('midi' or 'long').
 *
 * @param {string} [style='midi'] - 'midi' or 'long'
 * @returns {THREE.LatheGeometry} Shared skirt lathe geometry
 */
export function getFlaredSkirtGeometry(style = 'midi') {
  const key = `skirt_${style}`;
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  const rawPts = style === 'long' ? LATHE_PROFILES.longSkirt : LATHE_PROFILES.midiSkirt;
  const pts = rawPts.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, SKIRT_SEGMENTS);
  geo.scale(1.04, 1.0, 0.86);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}

/**
 * Builds or retrieves a curved cylindrical shell tunic panel for Áo Dài and Áo Bà Ba.
 *
 * @param {boolean} [isFront=true] - True for front panel, false for back panel
 * @param {number} [length=0.5] - Panel vertical length
 * @returns {THREE.CylinderGeometry} Shared tunic panel geometry
 */
export function getCurvedTunicPanelGeometry(isFront = true, length = DEFAULT_TUNIC_LENGTH) {
  const key = `tunic_${isFront ? 'f' : 'b'}_${length.toFixed(2)}`;
  if (LATHE_CACHE.has(key)) return LATHE_CACHE.get(key);

  const thetaStart = isFront ? -TUNIC_THETA_LEN * HALF : Math.PI - TUNIC_THETA_LEN * HALF;
  const geo = new THREE.CylinderGeometry(
    TUNIC_TOP_RADIUS,
    TUNIC_BOTTOM_RADIUS,
    length,
    TUNIC_RADIAL_SEGMENTS,
    TUNIC_HEIGHT_SEGMENTS,
    true,
    thetaStart,
    TUNIC_THETA_LEN
  );
  geo.scale(1.06, 1.0, 0.82);
  geo.translate(0, -length * HALF, 0);
  geo.computeVertexNormals();
  geo.userData.shared = true;
  LATHE_CACHE.set(key, geo);
  return geo;
}
