/**
 * @fileoverview 3D Outfit Garment Details, Neckerchiefs & Sacred/Fashion Accessories.
 * Provides modular builders for Vietnamese Áo Dài, Áo Bà Ba, Midi Dresses, Choir Robes,
 * Suits/Blazers, TNTT Neckerchiefs, Eyeglasses, Cross Necklaces, Chapel Veils, and Rosaries.
 */
import * as THREE from 'three';
import { CHARACTER_ACCESSORIES } from '../config/entities-config.js';
import {
  getSphereGeo,
  getCylGeo,
  getTorusGeo,
  getBoxGeo,
  getCircleGeo,
  getConeGeo,
  getSharedStdMat,
  getFlaredSkirtGeometry,
  getCurvedTunicPanelGeometry
} from './shared-assets.js';

/**
 * Adds a Eucharistic Youth Movement (Thiếu Nhi Thánh Thể) neckerchief scarf to the torso.
 */
export function addNeckerchiefScarf(char, scarfMat, goldMat) {
  const scarfRing = new THREE.Mesh(getTorusGeo(0.078, 0.019, 8, 18), scarfMat);
  scarfRing.rotation.x = Math.PI / 2 + 0.22;
  scarfRing.position.set(0, 0.415, 0.015);
  char.torso.add(scarfRing);

  const knot = new THREE.Mesh(getSphereGeo(0.021, 10, 8), goldMat);
  knot.position.set(0, 0.355, 0.108);
  char.torso.add(knot);

  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(getConeGeo(0.022, 0.14, 8), scarfMat);
    tail.rotation.x = Math.PI;
    tail.rotation.z = side * 0.18;
    tail.position.set(side * 0.022, 0.28, 0.115);
    char.torso.add(tail);
  }
}

/**
 * Builds standing Mandarin collar and front/back silk tunic panels for Áo Dài styles.
 */
function buildAoDaiGarment(char, style, { topMat, skirtMat, accentMat, goldMat }) {
  const collar = new THREE.Mesh(getCylGeo(0.056, 0.064, 0.048, 16), topMat);
  collar.position.y = 0.445;
  char.torso.add(collar);

  const collarTrim = new THREE.Mesh(getTorusGeo(0.058, 0.006, 6, 16), accentMat);
  collarTrim.rotation.x = Math.PI / 2;
  collarTrim.position.y = 0.462;
  char.torso.add(collarTrim);

  const panelLen = style === 'aodai_male' ? 0.46 : 0.52;
  char.frontTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(true, panelLen), skirtMat);
  char.frontTunic.position.set(0, 0.04, 0.008);
  char.hips.add(char.frontTunic);

  char.backTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(false, panelLen), skirtMat);
  char.backTunic.position.set(0, 0.04, -0.008);
  char.hips.add(char.backTunic);

  if (style === 'aodai_brocade' || style === 'aodai_male') {
    const medallion = new THREE.Mesh(getCircleGeo(0.052, 16), goldMat);
    medallion.position.set(0, 0.30, 0.114);
    char.torso.add(medallion);
  }
}

/**
 * Builds Southern Vietnamese Áo Bà Ba split tunic and pearl buttons.
 */
function buildBaBaGarment(char, { skirtMat, accentMat }) {
  char.frontTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(true, 0.24), skirtMat);
  char.frontTunic.position.set(0, 0.05, 0.008);
  char.hips.add(char.frontTunic);

  char.backTunic = new THREE.Mesh(getCurvedTunicPanelGeometry(false, 0.24), skirtMat);
  char.backTunic.position.set(0, 0.05, -0.008);
  char.hips.add(char.backTunic);

  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(getSphereGeo(0.009, 8, 8), accentMat);
    btn.position.set(0, 0.14 + b * 0.075, 0.114);
    char.torso.add(btn);
  }
}

/**
 * Builds flared midi skirt, waist belt, and optional women's blazer jacket.
 */
function buildMidiSkirtGarment(char, style, { topMat, skirtMat, accentMat }) {
  char.flairSkirtMesh = new THREE.Mesh(getFlaredSkirtGeometry('midi'), skirtMat);
  char.flairSkirtMesh.position.y = 0.04;
  char.flairSkirtMesh.castShadow = true;
  char.hips.add(char.flairSkirtMesh);

  const belt = new THREE.Mesh(getTorusGeo(0.122, 0.015, 8, 20), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.80, 1.0);
  belt.position.y = 0.07;
  char.torso.add(belt);

  if (style === 'blazer_skirt') {
    const jacketShell = new THREE.Mesh(
      getCylGeo(0.150, 0.142, 0.37, 16, 1, true, Math.PI * 0.18, Math.PI * 1.64),
      topMat
    );
    jacketShell.scale.set(1.05, 1.0, 0.80);
    jacketShell.position.y = 0.22;
    char.torso.add(jacketShell);
  }
}

/**
 * Builds full-length choir robe or altar server cassock + cotta surplice.
 */
function buildChoirOrServerGarment(char, style, { topMat, skirtMat, accentMat }) {
  char.flairSkirtMesh = new THREE.Mesh(getFlaredSkirtGeometry('long'), skirtMat);
  char.flairSkirtMesh.position.y = 0.06;
  char.flairSkirtMesh.castShadow = true;
  char.hips.add(char.flairSkirtMesh);

  if (style === 'choir_robe') {
    const stoleRing = new THREE.Mesh(getTorusGeo(0.105, 0.022, 8, 18), accentMat);
    stoleRing.rotation.x = Math.PI / 2 + 0.32;
    stoleRing.position.set(0, 0.38, 0.02);
    char.torso.add(stoleRing);
  } else {
    const cottaHem = new THREE.Mesh(getCylGeo(0.148, 0.182, 0.26, 18), topMat);
    cottaHem.scale.set(1.05, 1.0, 0.84);
    cottaHem.position.y = 0.04;
    char.torso.add(cottaHem);
  }
}

/**
 * Builds tailored men's suit blazer or waistcoat shell with lapels and necktie.
 */
function buildSuitOrVestGarment(char, style, { topMat, accentMat }) {
  const openAngle = style === 'suit_tie' ? 0.56 : 0.64;
  const jacket = new THREE.Mesh(
    getCylGeo(0.162, 0.148, 0.40, 18, 1, true, openAngle * 0.5, Math.PI * 2 - openAngle),
    topMat
  );
  jacket.scale.set(1.06, 1.0, 0.80);
  jacket.position.y = 0.21;
  char.torso.add(jacket);

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(getCylGeo(0.012, 0.022, 0.20, 8), topMat);
    lapel.position.set(side * 0.046, 0.31, 0.114);
    lapel.rotation.z = side * 0.22;
    char.torso.add(lapel);
  }

  if (style === 'suit_tie') {
    const knot = new THREE.Mesh(getSphereGeo(0.018, 8, 8), accentMat);
    knot.position.set(0, 0.40, 0.105);
    char.torso.add(knot);

    const tieBlade = new THREE.Mesh(getCylGeo(0.013, 0.021, 0.22, 8), accentMat);
    tieBlade.scale.set(1.0, 1.0, 0.35);
    tieBlade.position.set(0, 0.28, 0.116);
    char.torso.add(tieBlade);
  }
}

/**
 * Builds leather belt, gold buckle, and shirt collar for dress shirts and polos.
 */
function buildCasualShirtGarment(char, style, { topMat, accentMat, goldMat }) {
  const belt = new THREE.Mesh(getTorusGeo(0.132, 0.016, 8, 20), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.04, 0.79, 1.0);
  belt.position.y = 0.03;
  char.torso.add(belt);

  const buckle = new THREE.Mesh(getBoxGeo(0.036, 0.028, 0.015), goldMat);
  buckle.position.set(0, 0.03, 0.112);
  char.torso.add(buckle);

  const collarMat = style === 'polo_casual' ? accentMat : topMat;
  const collarRing = new THREE.Mesh(getTorusGeo(0.064, 0.014, 8, 16), collarMat);
  collarRing.rotation.x = Math.PI / 2 + 0.14;
  collarRing.position.set(0, 0.43, 0.01);
  char.torso.add(collarRing);
}

const GARMENT_STYLE_HANDLERS = {
  aodai: buildAoDaiGarment,
  aodai_brocade: buildAoDaiGarment,
  aodai_male: buildAoDaiGarment,
  baba_silk: (char, _st, mats) => buildBaBaGarment(char, mats),
  midi_dress: buildMidiSkirtGarment,
  blouse_skirt: buildMidiSkirtGarment,
  tntt_female: buildMidiSkirtGarment,
  blazer_skirt: buildMidiSkirtGarment,
  choir_robe: buildChoirOrServerGarment,
  altar_server: buildChoirOrServerGarment,
  suit_tie: buildSuitOrVestGarment,
  vest_shirt: buildSuitOrVestGarment,
  dress_shirt: buildCasualShirtGarment,
  polo_casual: buildCasualShirtGarment,
  tntt_male: buildCasualShirtGarment
};

/**
 * Dispatches 3D garment construction according to `outfit.style`.
 */
export function buildGarmentDetails(char, outfit, _isFemale, mats) {
  const st = outfit.style;
  const handler = GARMENT_STYLE_HANDLERS[st];
  if (handler) {
    handler(char, st, mats);
  }
  if (st === 'tntt_female' || st === 'tntt_male') {
    addNeckerchiefScarf(char, mats.accentMat, mats.goldMat);
  }
}

/**
 * Adds delicate golden eyeglasses to the character's headGroup.
 */
function addGlassesAccessory(char, goldMat) {
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(getTorusGeo(0.023, 0.0028, 8, 16), goldMat);
    rim.position.set(side * 0.043, 0.168, 0.123);
    char.headGroup.add(rim);
  }
  const bridge = new THREE.Mesh(getCylGeo(0.0025, 0.0025, 0.024, 6), goldMat);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(0, 0.170, 0.124);
  char.headGroup.add(bridge);
}

/**
 * Adds a golden chain and pectoral cross necklace to the character's torso.
 */
function addCrossAccessory(char, goldMat) {
  const chain = new THREE.Mesh(getTorusGeo(0.066, 0.004, 6, 18), goldMat);
  chain.rotation.x = Math.PI / 2 + 0.35;
  chain.position.set(0, 0.405, 0.032);
  char.torso.add(chain);

  const cv = new THREE.Mesh(getBoxGeo(0.012, 0.052, 0.008), goldMat);
  cv.position.set(0, 0.325, 0.118);
  char.torso.add(cv);
  const ch = new THREE.Mesh(getBoxGeo(0.034, 0.011, 0.008), goldMat);
  ch.position.set(0, 0.335, 0.118);
  char.torso.add(ch);
}

/**
 * Adds a translucent lace chapel veil (female) or neckerchief scarf (male).
 */
function addVeilOrScarfAccessory(char, isFemale, outfit, goldMat, accentMat) {
  if (isFemale) {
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
    char.headGroup.add(veilCap);

    const veilDrape = new THREE.Mesh(
      getCylGeo(0.138, 0.178, 0.24, 16, 1, true, Math.PI * 0.35, Math.PI * 1.30),
      veilMat
    );
    veilDrape.position.set(0, 0.06, -0.02);
    char.headGroup.add(veilDrape);
  } else if (outfit.style !== 'tntt_male') {
    addNeckerchiefScarf(char, accentMat, goldMat);
  }
}

/**
 * Adds a sculpted 12-bead rosary loop and cross to the character's torso.
 */
function addRosaryAccessory(char, goldMat) {
  const beadMat = getSharedStdMat({ color: 0xf7ebd2, roughness: 0.3 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bead = new THREE.Mesh(getSphereGeo(0.0075, 6, 6), beadMat);
    bead.position.set(Math.sin(a) * 0.058, 0.375 - Math.cos(a) * 0.055, 0.105 + Math.cos(a) * 0.014);
    char.torso.add(bead);
  }
  const rCross = new THREE.Mesh(getBoxGeo(0.012, 0.042, 0.008), goldMat);
  rCross.position.set(0, 0.295, 0.120);
  char.torso.add(rCross);
}

/**
 * Attaches the selected sacred or fashion accessory to the character mesh.
 */
export function buildCharacterAccessories(char, isFemale, outfit, goldMat, accentMat) {
  const accEntry =
    CHARACTER_ACCESSORIES[Math.abs(Math.round(char.accessoryId)) % CHARACTER_ACCESSORIES.length] ||
    CHARACTER_ACCESSORIES[0];
  const accKey = accEntry.key;

  if (accKey === 'glasses') {
    addGlassesAccessory(char, goldMat);
  } else if (accKey === 'cross') {
    addCrossAccessory(char, goldMat);
  } else if (accKey === 'veil') {
    addVeilOrScarfAccessory(char, isFemale, outfit, goldMat, accentMat);
  } else if (accKey === 'rosary') {
    addRosaryAccessory(char, goldMat);
  }
}
