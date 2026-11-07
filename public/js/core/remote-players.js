/**
 * Multiplayer 3D avatar entity registry, seat/kneeler occupancy queries,
 * speech bubble management, and 3D-to-2D DOM overlay projection.
 *
 * @module public/js/core/remote-players
 */

import * as THREE from 'three';
import { ParishionerCharacter } from '../characters.js';
import { actions, state, getLocalEntry } from './app-state.js';

export { getLocalEntry };
import { dom, setOverlayVisibleAndTransform } from './dom-registry.js';
import { PHYSICS_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';
import { INDOOR_WORD_TREE_POS, GROTTO_WORD_TREE_POS } from '../cathedral/sacred-word-tree.js';

const projVec = new THREE.Vector3();
const tmpWorldPos = new THREE.Vector3();
const tmpProjScreen = { x: 0, y: 0 };
const HALF_PIXEL_STEP = 0.5;
const DEFAULT_KNEELER_SLOTS = 15;
const WORD_TREE_BADGE_HEIGHT_Y = 3.16;
const WORD_TREE_BADGE_MAX_DIST_SQ = 784; // 28m visibility radius

/**
 * Disposes and removes an exiting player entity if it is currently walking out.
 *
 * @param {string} playerId - Player identifier
 * @param {Record<string, any>|undefined} entry - Existing entity record
 * @returns {Record<string, any>|null} Active entry or null if disposed
 */
function disposeExitingEntryIfNeeded(playerId, entry) {
  if (!entry || !entry.char.isExiting) return entry || null;
  state.scene.remove(entry.char.group);
  entry.char.dispose();
  entry.nameplateEl.remove();
  entry.bubbleEl.remove();
  state.playersMap.delete(playerId);
  return null;
}

/**
 * Instantiates a new `ParishionerCharacter` and its 2D nameplate and bubble DOM nodes.
 *
 * @param {Record<string, any>} pData - Player state payload
 * @param {boolean} isLocal - Whether this entity is the local player
 * @returns {Record<string, any>} Created entity record
 */
function createNewPlayerEntry(pData, isLocal) {
  const char = new ParishionerCharacter(
    pData,
    state.cathedral,
    state.cathedral.textures.softGlow,
    { isLocal }
  );
  char.massPosture = state.currentMassState.active
    ? state.currentMassState.posture || 'sit'
    : 'sit';
  state.scene.add(char.group);

  const nameplateEl = document.createElement('div');
  nameplateEl.className = 'p-nameplate';
  const pillEl = document.createElement('div');
  pillEl.className = `p-nameplate-pill${isLocal ? ' is-self' : ''}`;
  nameplateEl.appendChild(pillEl);
  if (dom.overlayLayer) dom.overlayLayer.appendChild(nameplateEl);

  const bubbleEl = document.createElement('div');
  bubbleEl.className = 'p-bubble is-hidden';
  if (dom.overlayLayer) dom.overlayLayer.appendChild(bubbleEl);

  const entry = { char, nameplateEl, pillEl, bubbleEl, lastBubbleText: '' };
  state.playersMap.set(pData.playerId, entry);
  return entry;
}

/**
 * Applies immediate position, rotation, and posture when an existing remote
 * entity transitions into the local player's controlled character.
 *
 * @param {Record<string, any>} entry - Player entity record
 * @param {Record<string, any>} pData - Authoritative player state
 */
function syncLocalRoleTransition(entry, pData) {
  entry.char.group.visible = true;
  if (Number.isFinite(pData.x) && Number.isFinite(pData.z)) {
    const posY = Number.isFinite(pData.y) ? pData.y : 0;
    entry.char.group.position.set(pData.x, posY, pData.z);
    entry.char.netTargetPos.copy(entry.char.group.position);
  }
  if (Number.isFinite(pData.rotY)) {
    entry.char.group.rotation.y = pData.rotY;
    entry.char.targetRotationY = pData.rotY;
  }
  if (pData.pose) {
    entry.char.poseState = pData.pose;
    entry.char.netPose = pData.pose;
  }
  entry.char.pewSeat = pData.pewSeat ?? null;
  entry.char.kneelSlot = pData.kneelSlot ?? null;
  entry.char.applyPoseImmediate(entry.char.poseState, 0);
}

/**
 * Updates appearance and role state on an already-spawned player entity.
 *
 * @param {Record<string, any>} entry - Existing entity record
 * @param {Record<string, any>} pData - Player state payload
 * @param {boolean} isLocal - Whether this entity is the local player
 */
function updateExistingPlayerEntry(entry, pData, isLocal) {
  const roleChanged = entry.char.isLocal !== isLocal;
  if (roleChanged) {
    entry.char.isLocal = isLocal;
    entry.char.buildBodyMesh(entry.char.seed);
    entry.pillEl.classList.toggle('is-self', isLocal);
  }
  entry.char.updateAppearance({
    nickname: pData.nickname,
    gender: pData.gender,
    outfitId: pData.outfitId,
    bodyType: pData.bodyType,
    hairId: pData.hairId,
    accessoryId: pData.accessoryId
  });
  if (roleChanged && isLocal) {
    syncLocalRoleTransition(entry, pData);
  } else if (!isLocal) {
    entry.char.syncRemoteState(pData);
    if (roleChanged) {
      entry.char.applyPoseImmediate(entry.char.poseState, 0);
    }
  }
}

/**
 * Spawns or updates a 3D parishioner entity and its 2D nameplate pill.
 *
 * @param {Record<string, any>} pData - Player state payload
 * @returns {Record<string, any>|null} Entity record or null
 */
export function createOrUpdatePlayerEntity(pData) {
  if (!pData || !pData.playerId) return null;
  const isLocal = pData.playerId === state.myPlayerId;
  let entry = disposeExitingEntryIfNeeded(pData.playerId, state.playersMap.get(pData.playerId));

  if (!entry) {
    entry = createNewPlayerEntry(pData, isLocal);
  } else {
    updateExistingPlayerEntry(entry, pData, isLocal);
  }

  entry.char.level = isLocal
    ? Math.max(1, Number(state.myLevel) || Number(pData.level) || 1)
    : Math.max(1, Number(pData.level) || entry.char.level || 1);

  if (actions.populatePlayerNameplatePill) {
    actions.populatePlayerNameplatePill(entry.pillEl, { ...pData, level: entry.char.level }, isLocal);
  } else {
    const genderBadge = pData.gender === 'female' ? '👩' : '👨';
    entry.pillEl.textContent = isLocal
      ? `Lv.${entry.char.level} ⭐ ${pData.nickname} (Bạn)`
      : `Lv.${entry.char.level} ${genderBadge} ${pData.nickname}`;
  }
  return entry;
}

/**
 * Removes a player entity from the 3D scene and cleans up its DOM overlays.
 *
 * @param {string} playerId - Player identifier
 * @param {{ walkOut?: boolean }} [options] - Whether remote character walks out
 */
export function removePlayerEntity(playerId, { walkOut = true } = {}) {
  const entry = state.playersMap.get(playerId);
  if (!entry) return;

  const cleanup = () => {
    state.scene.remove(entry.char.group);
    entry.char.dispose();
    entry.nameplateEl.remove();
    entry.bubbleEl.remove();
    state.playersMap.delete(playerId);
  };

  if (walkOut && !document.hidden && playerId !== state.myPlayerId) {
    entry.bubbleEl.classList.add('is-hidden');
    entry.char.walkOutAndExit(cleanup);
  } else {
    cleanup();
  }
}

/**
 * Immediately removes all spawned player entities from the scene.
 */
export function clearAllPlayerEntities() {
  for (const pid of Array.from(state.playersMap.keys())) {
    removePlayerEntity(pid, { walkOut: false });
  }
}

/**
 * Returns the set of occupied wooden pew seat indices.
 *
 * @param {string|null} [excludePlayerId] - Optional player ID to ignore
 * @returns {Set<number>} Occupied pew seat indices
 */
export function getOccupiedPewSeatsSet(excludePlayerId = null) {
  const set = new Set();
  for (const [pid, entry] of state.playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    if (entry.char.pewSeat !== null && entry.char.pewSeat !== undefined) {
      set.add(entry.char.pewSeat);
    }
  }
  return set;
}

/**
 * Returns the set of occupied sanctuary kneeler slot indices.
 *
 * @param {string|null} [excludePlayerId] - Optional player ID to ignore
 * @returns {Set<number>} Occupied kneeler slot indices
 */
export function getOccupiedKneelSlotsSet(excludePlayerId = null) {
  const set = new Set();
  for (const [pid, entry] of state.playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    if (entry.char.kneelSlot !== null && entry.char.kneelSlot !== undefined) {
      set.add(entry.char.kneelSlot);
    }
  }
  return set;
}

/**
 * Returns world coordinates of parishioners seated on exterior courtyard benches.
 *
 * @param {string|null} [excludePlayerId] - Optional player ID to ignore
 * @returns {Array<{ x: number, z: number }>} Occupied courtyard seat positions
 */
export function getOccupiedCourtyardSeatsCoords(excludePlayerId = null) {
  const coords = [];
  for (const [pid, entry] of state.playersMap.entries()) {
    if (pid === excludePlayerId) continue;
    const pos = entry.char.group.position;
    if (entry.char.poseState === 'seated' && pos.z > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) {
      coords.push({ x: pos.x, z: pos.z });
    }
  }
  return coords;
}

/**
 * Synchronizes sanctuary kneeler floor halo highlights with current occupancy.
 */
export function refreshKneelerFloorHalos() {
  if (!state.cathedral) return;
  const occ = getOccupiedKneelSlotsSet(null);
  const slots = state.cathedral.kneelSlotPositions;
  const totalSlots = slots ? slots.length : DEFAULT_KNEELER_SLOTS;
  for (let i = 0; i < totalSlots; i++) {
    state.cathedral.setKneelerHighlight(i, occ.has(i));
  }
}

/**
 * Clears the overhead 3D speech bubble on a player entity.
 *
 * @param {Record<string, any>} entry - Player entity record
 * @param {string} [targetMessage] - Optional specific message text to match
 */
export function clearEntrySpeechBubble(entry, targetMessage = '') {
  if (!entry || !entry.char) return;
  if (targetMessage && entry.char.activeComment && entry.char.activeComment !== targetMessage) {
    return;
  }
  entry.char.activeComment = null;
  entry.char.commentExpiresAt = 0;
  entry.lastBubbleText = '';
  if (entry.bubbleEl) {
    entry.bubbleEl.textContent = '';
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
  }
}

/**
 * Projects a 3D world position into 2D screen coordinates if within camera frustum.
 *
 * @param {THREE.Vector3} worldVec - World-space vector
 * @param {number} viewW - Viewport width in pixels
 * @param {number} viewH - Viewport height in pixels
 * @returns {{ x: number, y: number }|null} Screen coordinates or null if clipped
 */
export function projectToScreen(worldVec, viewW, viewH) {
  projVec.copy(worldVec).project(state.camera);
  if (projVec.z > 1 || projVec.z < -1) return null;
  const sx = (projVec.x * HALF_PIXEL_STEP + HALF_PIXEL_STEP) * viewW;
  const sy = (-projVec.y * HALF_PIXEL_STEP + HALF_PIXEL_STEP) * viewH;
  const margin = PHYSICS_CONFIG.PROJECT_MARGIN_PX;
  if (sx < -margin || sx > viewW + margin || sy < -margin || sy > viewH + margin) {
    return null;
  }
  tmpProjScreen.x = sx;
  tmpProjScreen.y = sy;
  return tmpProjScreen;
}

/**
 * Computes the squared distance culling limit for 2D nameplates based on crowd size.
 *
 * @param {number} totalEntities - Active entity count
 * @returns {number} Squared distance threshold in meters^2
 */
function getMaxNameplateDistSq(totalEntities) {
  if (totalEntities > PHYSICS_CONFIG.CROWD_THRESHOLD_HIGH) {
    return PHYSICS_CONFIG.NAMEPLATE_DIST_SQ_HIGH;
  }
  if (totalEntities > PHYSICS_CONFIG.CROWD_THRESHOLD_MEDIUM) {
    return PHYSICS_CONFIG.NAMEPLATE_DIST_SQ_MEDIUM;
  }
  return PHYSICS_CONFIG.NAMEPLATE_DIST_SQ_LOW;
}

/**
 * Formats a projected screen coordinate with sub-pixel or integer quantization.
 *
 * @param {number} val - Raw coordinate in pixels
 * @param {number} offset - Pixel offset
 * @param {boolean} useIntQuant - True to quantize to whole pixels
 * @returns {string} Formatted pixel value
 */
function formatQuantizedCoord(val, offset, useIntQuant) {
  const shifted = val + offset;
  if (useIntQuant) return String(Math.round(shifted));
  return (Math.round(shifted * 2) * HALF_PIXEL_STEP).toFixed(1);
}

/**
 * Masks or restores the nameplate text for remote players queuing for confession.
 *
 * @param {Record<string, any>} entry - Player entity record
 * @param {any} char - ParishionerCharacter instance
 * @param {boolean} isRemoteQueuing - True when queuing for confession
 */
function syncAnonQueueNameplate(entry, char, isRemoteQueuing) {
  if (isRemoteQueuing) {
    const anonLabel = UI_MESSAGES.ANON_QUEUE_NAMEPLATE;
    if (entry.pillEl.textContent !== anonLabel) {
      entry.pillEl.textContent = anonLabel;
      entry.pillEl.classList.add('is-anon-queue');
    }
  } else if (!char.isLocal && entry.pillEl.classList.contains('is-anon-queue')) {
    entry.pillEl.classList.remove('is-anon-queue');
    if (actions.populatePlayerNameplatePill) {
      actions.populatePlayerNameplatePill(entry.pillEl, {
        nickname: char.nickname,
        gender: char.gender,
        level: char.level || 1
      }, false);
    } else {
      const genderBadge = char.gender === 'female' ? '👩' : '👨';
      entry.pillEl.textContent = `Lv.${char.level || 1} ${genderBadge} ${char.nickname}`;
    }
  }
}

/**
 * Projects and updates a single parishioner's nameplate and overhead speech bubble.
 *
 * @param {Record<string, any>} entry - Player entity record
 * @param {number} nowPerf - Current `performance.now()` timestamp
 * @param {number} camX - Camera world X
 * @param {number} camZ - Camera world Z
 * @param {number} maxDistSq - Nameplate culling squared distance
 * @param {number} w - Viewport width
 * @param {number} h - Viewport height
 */
function updateSinglePlayerOverlay(entry, nowPerf, camX, camZ, maxDistSq, w, h) {
  const char = entry.char;
  const isRemoteConfessing =
    !char.isLocal && (char.poseState === 'confessing' || char.netPose === 'confessing');
  if (isRemoteConfessing) {
    char.group.visible = false;
    setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
    return;
  }

  char.group.visible = true;
  const isRemoteQueuing =
    !char.isLocal &&
    (char.poseState === 'queuing_confession' || char.netPose === 'queuing_confession');
  const dxCam = char.group.position.x - camX;
  const dzCam = char.group.position.z - camZ;
  const camDistSq = dxCam * dxCam + dzCam * dzCam;
  const hasActiveBubble =
    !isRemoteQueuing && Boolean(char.activeComment && nowPerf < char.commentExpiresAt);

  if (!char.isLocal && !hasActiveBubble && camDistSq > maxDistSq) {
    setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
    return;
  }

  syncAnonQueueNameplate(entry, char, isRemoteQueuing);
  projectEntityNameplate(entry, char, camDistSq, w, h);
  projectEntityBubble(entry, char, hasActiveBubble, w, h);
}

/**
 * Projects and positions a parishioner's 2D nameplate below their feet/seat.
 */
function projectEntityNameplate(entry, char, camDistSq, w, h) {
  char.getNameplateWorldPosition(tmpWorldPos);
  const npScreen = projectToScreen(tmpWorldPos, w, h);
  if (!npScreen) {
    setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', false, '');
    return;
  }
  const useInt = camDistSq > PHYSICS_CONFIG.NAMEPLATE_QUANT_DIST_SQ;
  const qx = formatQuantizedCoord(npScreen.x, 0, useInt);
  const qy = formatQuantizedCoord(npScreen.y, PHYSICS_CONFIG.NAMEPLATE_OFFSET_Y, useInt);
  const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, 0)`;
  setOverlayVisibleAndTransform(entry.nameplateEl, entry, '_npHidden', '_npTx', true, tx);
}

/**
 * Projects and positions a parishioner's overhead 2D chat bubble above their head.
 */
function projectEntityBubble(entry, char, hasActiveBubble, w, h) {
  if (!hasActiveBubble) {
    if (char.activeComment) char.activeComment = null;
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
    return;
  }
  char.getHeadWorldPosition(tmpWorldPos);
  const bScreen = projectToScreen(tmpWorldPos, w, h);
  if (!bScreen) {
    setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', false, '');
    return;
  }
  if (entry.lastBubbleText !== char.activeComment) {
    entry.lastBubbleText = char.activeComment;
    entry.bubbleEl.textContent = char.activeComment;
  }
  const qx = formatQuantizedCoord(bScreen.x, 0, false);
  const qy = formatQuantizedCoord(bScreen.y, PHYSICS_CONFIG.BUBBLE_OFFSET_Y, false);
  const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, -100%)`;
  setOverlayVisibleAndTransform(entry.bubbleEl, entry, '_bbHidden', '_bbTx', true, tx);
}

/**
 * Projects and updates a clergy member's (Priest / Lector) 2D nameplate.
 */
function updateClergyNameplate(clergyChar, nameplateObj, w, h) {
  if (!clergyChar || !nameplateObj || !clergyChar.group.visible) {
    if (nameplateObj) {
      setOverlayVisibleAndTransform(nameplateObj.root, nameplateObj, '_npHidden', '_npTx', false, '');
    }
    return;
  }
  clergyChar.getNameplateWorldPosition(tmpWorldPos);
  const screenPt = projectToScreen(tmpWorldPos, w, h);
  if (!screenPt) {
    setOverlayVisibleAndTransform(nameplateObj.root, nameplateObj, '_npHidden', '_npTx', false, '');
    return;
  }
  const qx = formatQuantizedCoord(screenPt.x, 0, false);
  const qy = formatQuantizedCoord(screenPt.y, PHYSICS_CONFIG.NAMEPLATE_OFFSET_Y, false);
  const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, 0)`;
  setOverlayVisibleAndTransform(nameplateObj.root, nameplateObj, '_npHidden', '_npTx', true, tx);
}

/**
 * Ensures the 2D floating world counter badges for the Indoor and Grotto Sacred Word Trees exist.
 */
function ensureWordTreeWorldBadges() {
  if (state.wordTreeWorldBadges || !dom.overlayLayer || typeof document === 'undefined') {
    return state.wordTreeWorldBadges;
  }
  const spots = [
    { key: 'indoor', x: INDOOR_WORD_TREE_POS.x, y: WORD_TREE_BADGE_HEIGHT_Y, z: INDOOR_WORD_TREE_POS.z },
    { key: 'grotto', x: GROTTO_WORD_TREE_POS.x, y: WORD_TREE_BADGE_HEIGHT_Y, z: GROTTO_WORD_TREE_POS.z }
  ];
  state.wordTreeWorldBadges = spots.map((spot) => {
    const root = document.createElement('div');
    root.className = 'p-nameplate word-tree-world-overlay is-hidden';

    const pill = document.createElement('div');
    pill.className = 'word-tree-world-badge';

    const titleEl = document.createElement('span');
    titleEl.className = 'wtw-title';
    titleEl.textContent = '🌳 Cây Lộc Lời Chúa';

    const countEl = document.createElement('span');
    countEl.className = 'wtw-count';
    countEl.textContent = '📜 Đã hái: 38 lộc';

    pill.append(titleEl, countEl);
    root.appendChild(pill);
    dom.overlayLayer.appendChild(root);

    return { ...spot, root, pill, countEl, lastKey: '' };
  });
  return state.wordTreeWorldBadges;
}

/**
 * Projects and updates the floating 2D world counter badges above the 3D Sacred Word Blessing Trees.
 */
function updateWordTreeWorldOverlays(camX, camZ, w, h) {
  const badges = ensureWordTreeWorldBadges();
  if (!badges) return;

  const drawsCount = Math.max(1, Number(state.wordDrawsCount) || 38);
  const plucked = Boolean(state.hasPluckedSacredWord);
  const stateKey = `${drawsCount}:${plucked ? 1 : 0}`;

  for (const item of badges) {
    if (item.lastKey !== stateKey) {
      item.lastKey = stateKey;
      item.countEl.textContent = plucked
        ? `📜 Đã hái: ${drawsCount} lộc • ✅ Đã nhận (1/1)`
        : `📜 Đã hái: ${drawsCount} lộc (Mỗi người 1 lần)`;
      item.pill.classList.toggle('is-plucked', plucked);
    }

    const dx = item.x - camX;
    const dz = item.z - camZ;
    if (dx * dx + dz * dz > WORD_TREE_BADGE_MAX_DIST_SQ) {
      setOverlayVisibleAndTransform(item.root, item, '_wtHidden', '_wtTx', false, '');
      continue;
    }

    tmpWorldPos.set(item.x, item.y, item.z);
    const screenPt = projectToScreen(tmpWorldPos, w, h);
    if (!screenPt) {
      setOverlayVisibleAndTransform(item.root, item, '_wtHidden', '_wtTx', false, '');
      continue;
    }
    const qx = formatQuantizedCoord(screenPt.x, 0, false);
    const qy = formatQuantizedCoord(screenPt.y, 0, false);
    const tx = `translate3d(${qx}px, ${qy}px, 0) translate(-50%, -100%)`;
    setOverlayVisibleAndTransform(item.root, item, '_wtHidden', '_wtTx', true, tx);
  }
}

/**
 * Projects all visible parishioner and clergy 3D positions to 2D screen overlays.
 *
 * @param {number} nowPerf - Current `performance.now()` timestamp
 */
export function updateProjectedOverlays(nowPerf) {
  const w = state.cachedViewW;
  const h = state.cachedViewH;
  const maxDistSq = getMaxNameplateDistSq(state.playersMap.size);
  const camX = state.camera.position.x;
  const camZ = state.camera.position.z;

  for (const entry of state.playersMap.values()) {
    updateSinglePlayerOverlay(entry, nowPerf, camX, camZ, maxDistSq, w, h);
  }
  updateClergyNameplate(state.priest, state.priestNameplate, w, h);
  updateClergyNameplate(state.lector, state.lectorNameplate, w, h);
  updateWordTreeWorldOverlays(camX, camZ, w, h);
}

// Register remote player actions for cross-module access
actions.createOrUpdatePlayerEntity = createOrUpdatePlayerEntity;
actions.removePlayerEntity = removePlayerEntity;
actions.clearAllPlayerEntities = clearAllPlayerEntities;
actions.refreshKneelerFloorHalos = refreshKneelerFloorHalos;
actions.clearEntrySpeechBubble = clearEntrySpeechBubble;
actions.updateProjectedOverlays = updateProjectedOverlays;
