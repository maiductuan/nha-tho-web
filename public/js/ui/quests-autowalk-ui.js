/**
 * Starter Onboarding Quests ("Nhiệm Vụ Khi Mới Vào") and Obstacle-Free
 * Basilica Aisle Waypoint Auto-Walk Router.
 *
 * Key responsibilities:
 * - Renders the 9 Starter Pilgrimage Quests progress tracker card, completion badges, and reset button.
 * - Computes obstacle-free 3D waypoints along Basilica aisles, transepts, central portal, and courtyard lanes.
 * - Executes smooth auto-walk sequences and triggers sacred arrival actions for each quest:
 *   - Kneeling in reverence (`kneel`)
 *   - Praying at the High Altar (`pray_church`)
 *   - Praying at Our Lady's Shrine (`pray_mary`)
 *   - Praying at Saint Joseph's Shrine (`pray_joseph`)
 *   - Praying at the Nativity Grotto (`pray_grotto`)
 *   - Lighting a votive candle (`light_candle`)
 *   - Sitting in a pew for Mass (`join_mass`)
 *   - Entering the Confessional (`confess`)
 *   - Sending a fellowship chat greeting (`chat`)
 *
 * Architectural notes:
 * - Waypoint generation avoids pews, columns, altars, and walls by routing
 *   first into the nearest longitudinal aisle (-5.95, 0, or +5.95) before
 *   traversing cross-aisles (-6.55, -2.8, 24.4) or the central portal (29.8..35.2).
 * - Deduplicates consecutive points closer than `WAYPOINT_BOUNDS.DEDUPE_MIN_DIST`
 *   and samples exact floor elevation from `state.cathedral.getFloorElevationAt`.
 *
 * @module public/js/ui/quests-autowalk-ui
 */

import * as THREE from 'three';
import { STORAGE_KEYS, PHYSICS_CONFIG } from '../config/web-config.js';
import {
  STARTER_QUESTS, SACRED_SPOTS, WAYPOINT_BOUNDS, PROXIMITY_RADII
} from '../config/web-quests-config.js';
import { state, actions, getLocalEntry } from '../core/app-state.js';
import { dom, clearChildren, showCenterToast } from '../core/dom-registry.js';
import { saveStarterQuestsLocal, writeStorageItem } from '../core/profile-storage.js';
import { emitLocalMoveImmediate, isStationaryPosture } from '../core/player-physics.js';

/** Creates a single quest row button element for the Starter Quests tracker card. */
function createQuestItemButton(q, isDone) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `qt-item${isDone ? ' is-done' : ''}`;
  btn.title = `${q.title} — ${q.sub}`;

  const checkEl = document.createElement('span');
  checkEl.className = 'qt-check';
  checkEl.textContent = isDone ? '✓' : '';
  const iconEl = document.createElement('span');
  iconEl.className = 'qt-item-icon';
  iconEl.textContent = q.icon;

  const textWrap = document.createElement('div');
  textWrap.className = 'qt-item-text';
  const labelEl = document.createElement('div');
  labelEl.className = 'qt-item-label';
  labelEl.textContent = q.title;
  const subEl = document.createElement('div');
  subEl.className = 'qt-item-sub';
  subEl.textContent = q.sub;
  textWrap.append(labelEl, subEl);

  const ctaEl = document.createElement('span');
  ctaEl.className = 'qt-item-cta';
  ctaEl.textContent = isDone ? 'Xong' : q.cta;

  btn.append(checkEl, iconEl, textWrap, ctaEl);
  btn.addEventListener('click', () => handleStarterQuestClick(q.id));
  return btn;
}

/** Renders the Starter Onboarding Quests progress card and quest items list. */
export function renderStarterQuestsUi() {
  if (!dom.questTrackerWrapEl) return;
  const total = STARTER_QUESTS.length;
  const doneCount = state.completedQuestsSet.size;
  const allDone = doneCount >= total;

  dom.questTrackerWrapEl.classList.toggle('is-collapsed', state.questCardCollapsed);
  dom.questTrackerWrapEl.classList.toggle('is-all-done', allDone);
  if (dom.questProgressBadgeEl) dom.questProgressBadgeEl.textContent = `${doneCount}/${total}`;
  if (dom.questProgressFillEl) {
    dom.questProgressFillEl.style.width = `${Math.round((doneCount / total) * 100)}%`;
  }
  if (dom.questSubHintEl) {
    dom.questSubHintEl.textContent = allDone
      ? `✨ Bạn đã hoàn thành trọn vẹn ${total} nhiệm vụ hành hương!`
      : 'Bấm vào nhiệm vụ để dẫn đường / thực hiện ngay';
  }
  if (dom.btnQuestCollapse) dom.btnQuestCollapse.textContent = state.questCardCollapsed ? '▾' : '▴';
  dom.btnQuestReset?.classList.toggle('is-hidden', doneCount === 0);

  if (!dom.questItemsListEl) return;
  clearChildren(dom.questItemsListEl);
  STARTER_QUESTS.forEach((q) => {
    dom.questItemsListEl.appendChild(createQuestItemButton(q, state.completedQuestsSet.has(q.id)));
  });
}

/** Toggles the Starter Quests tracker card between expanded and collapsed states. */
export function toggleQuestTrackerCard() {
  state.questCardCollapsed = !state.questCardCollapsed;
  writeStorageItem(STORAGE_KEYS.STARTER_QUESTS_COLLAPSED, state.questCardCollapsed ? '1' : '0');
  renderStarterQuestsUi();
}

/** Marks a starter quest as completed, persists it, and plays a celebratory chime + toast. */
export function completeStarterQuest(questId) {
  if (!questId || state.completedQuestsSet.has(questId)) return false;
  const questDef = STARTER_QUESTS.find((q) => q.id === questId);
  if (!questDef) return false;

  state.completedQuestsSet.add(questId);
  saveStarterQuestsLocal();
  renderStarterQuestsUi();

  const doneCount = state.completedQuestsSet.size;
  const total = STARTER_QUESTS.length;
  if (!document.hidden) state.audio?.playCandleChime();
  actions.awardPlayerExp?.('STARTER_QUEST_DONE');
  if (doneCount >= total) {
    setTimeout(() => actions.awardPlayerExp?.('ALL_QUESTS_BONUS'), 650);
  }
  showCenterToast(
    doneCount >= total
      ? `🎉 Chúc mừng! Bạn đã hoàn thành trọn bộ ${total}/${total} Nhiệm Vụ Hành Hương Thánh Đường!`
      : `✅ Hoàn thành nhiệm vụ (${doneCount}/${total}): ${questDef.title}`
  );
  return true;
}

/** Picks the nearest longitudinal basilica aisle X coordinate (-5.95, 0, or +5.95). */
function pickNearestAisleX(x, splitThreshold = WAYPOINT_BOUNDS.CENTER_TO_SIDE_SPLIT_X) {
  const wb = WAYPOINT_BOUNDS;
  return Math.abs(x) < splitThreshold ? 0 : x < 0 ? -wb.SIDE_AISLE_X : wb.SIDE_AISLE_X;
}

/** Steps out of an interior pew row into the nearest open longitudinal aisle. */
function stepOutOfPewRow(curX, curZ, startPewAisleZ, pushPt) {
  const wb = WAYPOINT_BOUNDS;
  const rowIdx = Math.max(
    0,
    Math.min(wb.PEW_ROW_MAX_INDEX, Math.round((curZ - wb.PEW_ROW_BASE_Z) / wb.PEW_ROW_STEP_Z))
  );
  const rowAisleZ = Number.isFinite(startPewAisleZ)
    ? startPewAisleZ
    : wb.PEW_ROW_BASE_Z + rowIdx * wb.PEW_ROW_STEP_Z;
  const aisleX = pickNearestAisleX(curX);
  pushPt(curX, rowAisleZ);
  pushPt(aisleX, rowAisleZ);
  return { x: aisleX, z: rowAisleZ };
}

/** Checks if `(x, z)` lies inside a side transept wing. */
function isInTranseptWing(x, z) {
  const wb = WAYPOINT_BOUNDS;
  return z >= wb.TRANSEPT_MIN_Z && z <= wb.TRANSEPT_MAX_Z && Math.abs(x) > wb.TRANSEPT_OUTER_X;
}

/** Steps out of an interior pew row, transept, or narthex corner into an open basilica aisle. */
function stepOutToInteriorAisle(curX, curZ, destX, destZ, startPewAisleZ, pushPt) {
  const wb = WAYPOINT_BOUNDS;
  const inPewBand =
    curZ >= wb.PEW_BAND_MIN_Z &&
    curZ <= wb.PEW_BAND_MAX_Z &&
    Math.abs(curX) > wb.PEW_BAND_MIN_X &&
    Math.abs(Math.abs(curX) - wb.SIDE_AISLE_X) > wb.PEW_AISLE_TOL &&
    Math.abs(curX) < wb.PEW_BAND_MAX_X;
  if (inPewBand) return stepOutOfPewRow(curX, curZ, startPewAisleZ, pushPt);

  if (isInTranseptWing(curX, curZ)) {
    if (isInTranseptWing(destX, destZ) && Math.sign(destX) === Math.sign(curX)) {
      return { x: curX, z: curZ };
    }
    const aisleX = curX < 0 ? -wb.SIDE_AISLE_X : wb.SIDE_AISLE_X;
    pushPt(curX, wb.TRANSEPT_CROSS_Z);
    pushPt(aisleX, wb.TRANSEPT_CROSS_Z);
    return { x: aisleX, z: wb.TRANSEPT_CROSS_Z };
  }

  if (curZ >= wb.NARTHEX_MIN_Z && Math.abs(curX) > wb.TRANSEPT_OUTER_X) {
    const aisleX = curX < 0 ? -wb.SIDE_AISLE_X : wb.SIDE_AISLE_X;
    pushPt(aisleX, wb.NARTHEX_CROSS_Z);
    return { x: aisleX, z: wb.NARTHEX_CROSS_Z };
  }

  if (Math.abs(curX) > wb.AISLE_MID_X && Math.abs(Math.abs(curX) - wb.SIDE_AISLE_X) > wb.AISLE_OUTER_TOL) {
    const safeZ =
      curZ <= wb.SANCTUARY_Z
        ? wb.SANCTUARY_CROSS_Z
        : curZ <= wb.TRANSEPT_MAX_Z
          ? wb.TRANSEPT_CROSS_Z
          : wb.NARTHEX_CROSS_Z;
    const aisleX = pickNearestAisleX(curX);
    pushPt(aisleX, safeZ);
    return { x: aisleX, z: safeZ };
  }
  return { x: curX, z: curZ };
}

/** Routes from an interior aisle out through the central portal to the exterior courtyard. */
function routeAisleToCourtyard(curX, curZ, destX, destZ, pushPt) {
  const wb = WAYPOINT_BOUNDS;
  if (Math.abs(curX) > wb.PORTAL_CLEAR_X) {
    const crossZ = curZ <= wb.CROSS_SPLIT_Z ? wb.TRANSEPT_CROSS_Z : wb.NARTHEX_CROSS_Z;
    pushPt(curX, crossZ);
    pushPt(0, crossZ);
  }
  pushPt(0, wb.PORTAL_INNER_Z);
  pushPt(0, wb.COURTYARD_LANE_Z);
  if (Math.abs(destX) > wb.COURTYARD_APPROACH_MIN_X) {
    const approachX =
      destX > 0 ? Math.min(wb.COURTYARD_APPROACH_X, destX) : Math.max(-wb.COURTYARD_APPROACH_X, destX);
    pushPt(approachX, wb.COURTYARD_LANE_Z);
    if (Math.abs(destZ - wb.COURTYARD_LANE_Z) > wb.PORTAL_CLEAR_X) pushPt(approachX, destZ);
  }
  pushPt(destX, destZ);
}

/** Routes from an interior aisle position to the target destination. */
function routeFromAisleToDestination(curX, curZ, destX, destZ, destPewAisleZ, pushPt) {
  const wb = WAYPOINT_BOUNDS;
  if (destZ > wb.COURTYARD_Z) return void routeAisleToCourtyard(curX, curZ, destX, destZ, pushPt);

  if (destZ >= wb.TRANSEPT_MIN_Z && destZ <= wb.TRANSEPT_MAX_Z && Math.abs(destX) > wb.SHRINE_MIN_X) {
    if (!(isInTranseptWing(curX, curZ) && Math.sign(curX) === Math.sign(destX))) {
      pushPt(curX, wb.TRANSEPT_CROSS_Z);
    }
    pushPt(destX, wb.TRANSEPT_CROSS_Z);
    return void pushPt(destX, destZ);
  }

  if (destX <= wb.CONFESS_DEST_MAX_X && destZ >= wb.CONFESS_DEST_MIN_Z) {
    if (Math.abs(curX - -wb.SIDE_AISLE_X) > wb.AISLE_MATCH_TOL) {
      const crossZ = curZ <= wb.CROSS_SPLIT_Z ? wb.TRANSEPT_CROSS_Z : wb.NARTHEX_CROSS_Z;
      pushPt(curX, crossZ);
      pushPt(-wb.SIDE_AISLE_X, crossZ);
    }
    pushPt(-wb.SIDE_AISLE_X, wb.NARTHEX_CROSS_Z);
    pushPt(wb.CONFESS_APPROACH_X, wb.CONFESS_APPROACH_Z);
    return void pushPt(destX, destZ);
  }

  const splitX = destZ <= wb.SANCTUARY_Z ? wb.SANCTUARY_SPLIT_X : wb.CENTER_TO_SIDE_SPLIT_X;
  const targetAisleX = pickNearestAisleX(destX, splitX);
  if (Math.abs(curX - targetAisleX) > wb.AISLE_MATCH_TOL) {
    const crossZ = curZ > wb.NAVE_MID_Z ? wb.NARTHEX_CROSS_Z : wb.TRANSEPT_CROSS_Z;
    pushPt(curX, crossZ);
    pushPt(targetAisleX, crossZ);
  }
  const approachZ =
    destZ <= wb.SANCTUARY_Z
      ? wb.SANCTUARY_CROSS_Z
      : Number.isFinite(destPewAisleZ)
        ? destPewAisleZ
        : destZ;
  pushPt(targetAisleX, approachZ);
  pushPt(destX, Number.isFinite(destPewAisleZ) ? destPewAisleZ : destZ);
}

/** Builds an obstacle-free list of 3D waypoints from `(startX, startZ)` to `(destX, destZ)`. */
export function buildCathedralWalkWaypoints(
  startX,
  startZ,
  destX,
  destZ,
  { startPewAisleZ = null, destPewAisleZ = null } = {}
) {
  const wb = WAYPOINT_BOUNDS;
  const rawPts = [];
  const pushPt = (x, z) => rawPts.push({ x, z });
  let curX = startX;
  let curZ = startZ;

  if (curZ > wb.COURTYARD_Z) {
    if (destZ > wb.COURTYARD_Z) {
      if (
        Math.abs(curX - destX) > wb.COURTYARD_CROSS_X_DIFF &&
        (curZ > wb.COURTYARD_DEEP_Z || destZ > wb.COURTYARD_DEEP_Z)
      ) {
        pushPt(curX, wb.COURTYARD_LANE_Z);
        pushPt(destX, wb.COURTYARD_LANE_Z);
      }
      pushPt(destX, destZ);
    } else {
      if (curZ > wb.COURTYARD_PORTAL_Z && Math.abs(curX) > wb.COURTYARD_PORTAL_X) {
        const clampedX =
          curX < 0 ? Math.max(-wb.COURTYARD_MAX_CLAMP_X, curX) : Math.min(wb.COURTYARD_MAX_CLAMP_X, curX);
        pushPt(clampedX, wb.COURTYARD_LANE_Z);
      }
      pushPt(0, wb.COURTYARD_LANE_Z);
      pushPt(0, wb.PORTAL_INNER_Z);
      curX = 0;
      curZ = wb.PORTAL_INNER_Z;
    }
  } else {
    const stepped = stepOutToInteriorAisle(curX, curZ, destX, destZ, startPewAisleZ, pushPt);
    curX = stepped.x;
    curZ = stepped.z;
  }

  const lastPt = rawPts[rawPts.length - 1];
  if (!lastPt || Math.hypot(lastPt.x - destX, lastPt.z - destZ) > PHYSICS_CONFIG.INPUT_MIN_LEN) {
    routeFromAisleToDestination(curX, curZ, destX, destZ, destPewAisleZ, pushPt);
  }

  const filtered = [];
  let prevX = startX;
  let prevZ = startZ;
  for (const pt of rawPts) {
    if (Math.hypot(pt.x - prevX, pt.z - prevZ) >= wb.DEDUPE_MIN_DIST) {
      const y = state.cathedral ? state.cathedral.getFloorElevationAt(pt.x, pt.z) : 0;
      filtered.push(new THREE.Vector3(pt.x, y, pt.z));
      prevX = pt.x;
      prevZ = pt.z;
    }
  }
  return filtered;
}

/** Smoothly walks the local character along basilica aisles to `(destX, destZ)` and invokes `onArrive`. */
export function walkLocalCharacterTo(
  destX,
  destZ,
  onArrive,
  { destPewAisleZ = null, walkSpeed = PHYSICS_CONFIG.WALK_SPEED_AUTO, walkToast = '' } = {}
) {
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  let startPewAisleZ = null;
  if (char.poseState === 'seated' && char.pewSeat !== null) {
    const curSeat = state.cathedral?.getPewSeatPosition(char.pewSeat);
    if (curSeat) startPewAisleZ = curSeat.aisleZ;
  }

  if (isStationaryPosture(char.poseState)) {
    char.standUpForFreeRoam();
    actions.updateActionBarButtons?.();
  }

  const startX = char.group.position.x;
  const startZ = char.group.position.z;
  const effectiveDestZ = Number.isFinite(destPewAisleZ) ? destPewAisleZ : destZ;
  if (Math.hypot(startX - destX, startZ - effectiveDestZ) <= WAYPOINT_BOUNDS.DIRECT_ARRIVE_DIST) {
    char.waypoints = [];
    char.onArriveCallback = null;
    char.walkSpeed = PHYSICS_CONFIG.WALK_SPEED_DEFAULT;
    if (typeof onArrive === 'function') onArrive();
    return;
  }

  const waypoints = buildCathedralWalkWaypoints(startX, startZ, destX, destZ, {
    startPewAisleZ,
    destPewAisleZ
  });
  if (waypoints.length === 0) {
    if (typeof onArrive === 'function') onArrive();
    return;
  }

  state.cameraMode = 'follow';
  actions.updateCameraModeLabel?.();
  char.walkSpeed = walkSpeed;
  char.poseState = 'walking';
  char.waypoints = waypoints;
  char.onArriveCallback = () => {
    char.walkSpeed = PHYSICS_CONFIG.WALK_SPEED_DEFAULT;
    if (typeof onArrive === 'function') onArrive();
  };

  if (walkToast) showCenterToast(walkToast);
  emitLocalMoveImmediate();
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.(true);
}

/**
 * Executes the "Kneel in Reverence" starter quest.
 * Walks into the Nave if currently outside in the courtyard away from the Nativity Grotto.
 */
function runKneelQuest(char) {
  if (char.poseState === 'kneeling_altar' || char.poseState === 'kneeling_vip') {
    completeStarterQuest('kneel');
    return void showCenterToast('🧎 Bạn đang quỳ lễ trang nghiêm');
  }
  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (
    pz > WAYPOINT_BOUNDS.COURTYARD_Z &&
    !state.cathedral.isNearNativityGrotto(px, pz, PROXIMITY_RADII.SHRINE_KNEEL)
  ) {
    walkLocalCharacterTo(
      SACRED_SPOTS.NAVE_KNEEL_ENTRY.x,
      SACRED_SPOTS.NAVE_KNEEL_ENTRY.z,
      () => actions.handleToggleKneel?.(),
      { walkToast: '🚶 Đang đi bộ vào trong Nhà Thờ để quỳ lễ...' }
    );
    return;
  }
  actions.handleToggleKneel?.();
}

/**
 * Handles clicking on a Starter Quest item in the onboarding tracker card.
 * Dispatches each quest to its corresponding sacred landmark or HUD action.
 */
export function handleStarterQuestClick(questId) {
  if (!state.hasJoined) return;
  if (actions.guardBlockedWhileInConfessional?.() && questId !== 'confess') return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;

  const questDispatch = {
    kneel: () => runKneelQuest(char),
    pray_church: () => actions.handlePrayAtHighAltar?.(),
    pray_mary: () => actions.handlePrayAtMarianShrine?.(),
    pray_joseph: () => actions.handlePrayAtJosephShrine?.(),
    pray_grotto: () => actions.handlePrayAtGrotto?.(),
    light_candle: () => actions.handleWalkToCandleStandAndOpen?.(),
    join_mass: () => {
      if (char.poseState === 'seated') {
        completeStarterQuest('join_mass');
        showCenterToast('🪑 Bạn đang ngồi ghế hiệp thông Thánh Lễ');
      } else actions.handleToggleSit?.();
    },
    confess: () => actions.handleWalkToConfessionalAndOpen?.(),
    holy_water: () => actions.walkToHolyWaterFont3d?.(),
    word_wish: () => actions.openWordWishModal?.('word'),
    chat: () => {
      if (state.isCleanHudHidden) actions.setCleanHudHidden?.(false);
      if (dom.quickPrayersPopover) {
        dom.quickPrayersPopover.classList.remove('is-hidden');
        dom.btnQuickPrayerToggle?.classList.add('is-active');
      }
      dom.chatInput?.focus();
      showCenterToast('💬 Chọn nhanh 1 câu nguyện tắt hoặc nhập lời nhắn rồi nhấn Enter để gửi!');
    }
  };
  questDispatch[questId]?.();
}

/** Initializes the Starter Quests tracker UI and registers auto-walk actions. */
export function initQuestsAutoWalkUi() {
  actions.renderStarterQuestsUi = renderStarterQuestsUi;
  actions.toggleQuestTrackerCard = toggleQuestTrackerCard;
  actions.completeStarterQuest = completeStarterQuest;
  actions.walkLocalCharacterTo = walkLocalCharacterTo;
  actions.handleStarterQuestClick = handleStarterQuestClick;

  dom.btnQuestHeaderToggle?.addEventListener('click', toggleQuestTrackerCard);
  dom.btnQuestCollapse?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleQuestTrackerCard();
  });
  dom.btnQuestReset?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.completedQuestsSet.clear();
    state.questCardCollapsed = false;
    saveStarterQuestsLocal();
    writeStorageItem(STORAGE_KEYS.STARTER_QUESTS_COLLAPSED, '0');
    renderStarterQuestsUi();
    showCenterToast(`📜 Đã làm mới danh sách ${STARTER_QUESTS.length} Nhiệm Vụ Khi Mới Vào`);
  });

  renderStarterQuestsUi();
}
