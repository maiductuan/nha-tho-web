/**
 * Sacred Liturgical Actions, Shrine/Grotto/Altar Prayers, Pew & Courtyard Stone
 * Bench Seating, Kneeling Posture Toggles, and Contextual 3D Proximity Prompts.
 * @module public/js/ui/sacred-actions-ui
 */

import { VIEWPORT_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import {
  SACRED_SPOTS, WAYPOINT_BOUNDS, PROXIMITY_RADII, SHRINE_PRAYER_CONFIGS, SACRED_PROMPT_TEXTS
} from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom } from '../core/dom-registry.js';
import { isTouchCapable } from '../core/profile-storage.js';
import { randomRange } from '../core/math-utils.js';
import {
  getLocalEntry, getOccupiedPewSeatsSet, getOccupiedCourtyardSeatsCoords, getOccupiedKneelSlotsSet
} from '../core/remote-players.js';
import {
  openCandleModal, closeCandleModal, submitLightCandle, handleWalkToCandleStandAndOpen
} from './chat-voice-ui.js';

export { openCandleModal, closeCandleModal, submitLightCandle, handleWalkToCandleStandAndOpen };

const SHRINE_PRAYER_BUBBLE_MS = 7500;

/** Synchronizes network movement, HUD buttons, proximity prompt, and quest completion. */
function syncLocalPoseChange(forceProx = false, quest1 = null, quest2 = null) {
  actions.emitLocalMoveImmediate?.();
  actions.updateActionBarButtons?.();
  updateProximityPrompt(forceProx);
  if (quest1) actions.completeStarterQuest?.(quest1);
  if (quest2) actions.completeStarterQuest?.(quest2);
}

/** Plays altar bell, shows prayer comment bubble, and completes kneeling shrine quests. */
function finalizeKneelingPrayerArrival(char, camYaw, bubble, questId, toast) {
  state.camYaw = camYaw;
  state.cameraMode = 'follow';
  actions.updateCameraModeLabel?.();
  state.audio?.playAltarBell();
  char.triggerCommentBubble(bubble, SHRINE_PRAYER_BUBBLE_MS);
  syncLocalPoseChange(true, 'kneel', questId);
  actions.awardPlayerExp?.('PRAY_AMEN');
  actions.showCenterToast?.(toast);
}

/** Walks to a shrine/grotto kneeler spot and applies kneeling posture + prayer bubble on arrival. */
function walkAndKneelAtShrine(cfg) {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const spot = state.cathedral?.[cfg.finderMethod]?.(char.group.position.x, char.group.position.z) || cfg.fallback;
  actions.walkLocalCharacterTo?.(spot.x, spot.z, () => {
    char.group.position.set(spot.x, 0, spot.z);
    char.netTargetPos.set(spot.x, 0, spot.z);
    char.kneelInPlace(cfg.kneelYaw);
    finalizeKneelingPrayerArrival(char, cfg.camYaw, cfg.bubble, cfg.questId, cfg.toast);
  }, { walkToast: cfg.walkToast });
}

/** Walks the local character to the High Altar sanctuary kneelers and kneels in prayer. */
export function handlePrayAtHighAltar() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const occ = getOccupiedKneelSlotsSet(state.myPlayerId);
  const fb = SACRED_SPOTS.ALTAR_KNEEL_FALLBACK;
  const chosen =
    state.cathedral?.findNearestKneelSlot(char.group.position.x, char.group.position.z, PROXIMITY_RADII.KNEEL_SLOT_SEARCH_NEAR, occ) ||
    state.cathedral?.findNearestKneelSlot(fb.x, fb.z, PROXIMITY_RADII.KNEEL_SLOT_SEARCH_FAR, occ);
  actions.walkLocalCharacterTo?.(chosen?.slot ? chosen.slot.x : fb.x, chosen?.slot ? chosen.slot.z : fb.z, () => {
    const occNow = getOccupiedKneelSlotsSet(state.myPlayerId);
    const finalSlot = state.cathedral?.findNearestKneelSlot(char.group.position.x, char.group.position.z, PROXIMITY_RADII.KNEEL_SLOT_ARRIVE, occNow) || chosen;
    if (finalSlot) char.kneelAtAltarSlot(finalSlot.slotIndex);
    else char.kneelInPlace(Math.PI);
    finalizeKneelingPrayerArrival(char, 0, SACRED_PROMPT_TEXTS.ALTAR_BUBBLE, 'pray_church', SACRED_PROMPT_TEXTS.ALTAR_ARRIVE_TOAST);
  }, { walkToast: SACRED_PROMPT_TEXTS.ALTAR_WALK_TOAST });
}

/** Walks the local character to the Left Transept Marian Shrine and kneels in prayer. */
export function handlePrayAtMarianShrine() {
  walkAndKneelAtShrine(SHRINE_PRAYER_CONFIGS.MARIAN);
}

/** Walks the local character to the Right Transept Saint Joseph Shrine and kneels in prayer. */
export function handlePrayAtJosephShrine() {
  walkAndKneelAtShrine(SHRINE_PRAYER_CONFIGS.JOSEPH);
}

/** Walks the local character out to the Bethlehem Nativity Grotto and kneels in prayer. */
export function handlePrayAtGrotto() {
  walkAndKneelAtShrine(SHRINE_PRAYER_CONFIGS.GROTTO);
}

/** Sits the local character on a courtyard bench seat and updates HUD state. */
function sitOnCourtyardSeatNow(char, seat) {
  char.sitAtCourtyardBench(seat);
  syncLocalPoseChange(true);
  actions.showCenterToast?.(SACRED_PROMPT_TEXTS.BENCH_SIT_TOAST);
}

/** Walks to or sits directly on a stone bench in the exterior courtyard plaza. */
export function handleSitAtCourtyardBench(benchIndex = null) {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const px = char.group.position.x;
  const pz = char.group.position.z;
  const occ = getOccupiedCourtyardSeatsCoords(state.myPlayerId);
  const found = Number.isFinite(benchIndex)
    ? state.cathedral?.findCourtyardBenchSeatByBenchIndex(benchIndex, px, pz, occ)
    : state.cathedral?.findNearestCourtyardBenchSeat(px, pz, PROXIMITY_RADII.COURTYARD_BENCH_FAR, occ);
  if (!found?.seat) return void actions.showCenterToast?.(SACRED_PROMPT_TEXTS.BENCH_FULL_TOAST);
  if (found.dist <= PROXIMITY_RADII.COURTYARD_BENCH_DIRECT) return void sitOnCourtyardSeatNow(char, found.seat);

  actions.walkLocalCharacterTo?.(found.seat.aisleX, found.seat.aisleZ, () => {
    const occNow = getOccupiedCourtyardSeatsCoords(state.myPlayerId);
    const nx = char.group.position.x;
    const nz = char.group.position.z;
    const finalFound = Number.isFinite(benchIndex)
      ? state.cathedral?.findCourtyardBenchSeatByBenchIndex(benchIndex, nx, nz, occNow)
      : state.cathedral?.findNearestCourtyardBenchSeat(nx, nz, PROXIMITY_RADII.COURTYARD_BENCH_ARRIVE, occNow);
    sitOnCourtyardSeatNow(char, finalFound?.seat || found.seat);
  }, { walkToast: SACRED_PROMPT_TEXTS.BENCH_WALK_TOAST });
}

/** Sits the local character on a nave pew seat and completes the join_mass quest. */
function sitOnPewSeatNow(char, seatIndex) {
  char.sitAtPewSeat(seatIndex);
  state.camYaw = 0;
  syncLocalPoseChange(false, 'join_mass');
}

/** Toggles sitting on a wooden nave pew or exterior courtyard bench. */
export function handleToggleSit() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (char.poseState === 'seated') {
    char.standUpForFreeRoam();
    return void syncLocalPoseChange(false);
  }
  if (char.group.position.z > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) return void handleSitAtCourtyardBench(null);
  const px = char.group.position.x;
  const pz = char.group.position.z;
  const occ = getOccupiedPewSeatsSet(state.myPlayerId);
  const nearest =
    state.cathedral?.findNearestPewSeat(px, pz, PROXIMITY_RADII.PEW_NEAR_SEARCH, occ) ||
    state.cathedral?.findNearestPewSeat(px, pz, PROXIMITY_RADII.PEW_FAR_SEARCH, occ);
  if (!nearest) return void actions.showCenterToast?.(SACRED_PROMPT_TEXTS.PEW_FULL_TOAST);
  if (nearest.dist <= PROXIMITY_RADII.PEW_DIRECT_SIT) return void sitOnPewSeatNow(char, nearest.seatIndex);

  actions.walkLocalCharacterTo?.(nearest.seat.x, nearest.seat.z, () => {
    const occNow = getOccupiedPewSeatsSet(state.myPlayerId);
    const finalSeat = !occNow.has(nearest.seatIndex)
      ? nearest
      : state.cathedral?.findNearestPewSeat(char.group.position.x, char.group.position.z, PROXIMITY_RADII.PEW_ARRIVE_SEARCH, occNow);
    if (finalSeat) sitOnPewSeatNow(char, finalSeat.seatIndex);
  }, { destPewAisleZ: nearest.seat.aisleZ, walkToast: SACRED_PROMPT_TEXTS.PEW_WALK_TOAST });
}

/** Handles kneeling when near the Bethlehem Nativity Grotto in the courtyard. */
function kneelAtCourtyardGrotto(char) {
  const px = char.group.position.x;
  const pz = char.group.position.z;
  const spot = state.cathedral?.findNearestGrottoKneelSpot(px, pz);
  if (spot && Math.hypot(px - spot.x, pz - spot.z) <= PROXIMITY_RADII.GROTTO_TOGGLE) {
    char.group.position.set(spot.x, 0, spot.z);
    char.netTargetPos.set(spot.x, 0, spot.z);
  }
  char.kneelInPlace(Math.PI / 2);
  state.camYaw = -Math.PI / 2;
  state.audio?.playAltarBell();
  syncLocalPoseChange(true, 'kneel', 'pray_grotto');
  actions.showCenterToast?.(SACRED_PROMPT_TEXTS.GROTTO_KNEEL_TOAST);
}

/** Toggles kneeling posture at the nearest shrine, grotto, sanctuary rail, or in place. */
export function handleToggleKneel() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (char.poseState === 'kneeling_altar' || char.poseState === 'kneeling_vip') {
    char.standUpForFreeRoam();
    return void syncLocalPoseChange(false);
  }
  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (state.cathedral?.isNearMarianShrine(px, pz, PROXIMITY_RADII.SHRINE_TOGGLE)) return void handlePrayAtMarianShrine();
  if (state.cathedral?.isNearJosephShrine(px, pz, PROXIMITY_RADII.SHRINE_TOGGLE)) return void handlePrayAtJosephShrine();
  if (state.cathedral?.isNearNativityGrotto(px, pz, PROXIMITY_RADII.GROTTO_TOGGLE) || (pz > WAYPOINT_BOUNDS.COURTYARD_GROTTO_Z && px > WAYPOINT_BOUNDS.COURTYARD_GROTTO_MIN_X)) {
    return void kneelAtCourtyardGrotto(char);
  }
  const nearAltar = state.cathedral?.findNearestKneelSlot(px, pz, PROXIMITY_RADII.KNEEL_SLOT_TOGGLE, getOccupiedKneelSlotsSet(state.myPlayerId));
  if (nearAltar) {
    char.kneelAtAltarSlot(nearAltar.slotIndex);
    state.camYaw = 0;
    syncLocalPoseChange(false, 'kneel', 'pray_church');
  } else {
    char.kneelInPlace();
    syncLocalPoseChange(false, 'kneel', pz < WAYPOINT_BOUNDS.NAVE_PRAY_MAX_Z ? 'pray_church' : null);
  }
}

/** Performs a standing "Amen" prayer gesture and completes the matching location quest. */
export function handlePrayAmen() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  char.prayStandingAmen();
  actions.emitLocalMoveImmediate?.();
  actions.updateActionBarButtons?.();
  actions.awardPlayerExp?.('PRAY_AMEN');
  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (state.cathedral?.isNearMarianShrine(px, pz, PROXIMITY_RADII.SHRINE_AMEN)) actions.completeStarterQuest?.('pray_mary');
  else if (state.cathedral?.isNearJosephShrine(px, pz, PROXIMITY_RADII.SHRINE_AMEN)) actions.completeStarterQuest?.('pray_joseph');
  else if (state.cathedral?.isNearNativityGrotto(px, pz, PROXIMITY_RADII.GROTTO_AMEN) || pz > WAYPOINT_BOUNDS.COURTYARD_GROTTO_Z) actions.completeStarterQuest?.('pray_grotto');
  else actions.completeStarterQuest?.('pray_church');
}

/** Applies character orientation and camera follow mode after walking to a destination. */
function applyWalkOrientationArrival(char, rotY, camYaw, toastText) {
  char.targetRotationY = rotY;
  char.group.rotation.y = rotY;
  state.camYaw = camYaw;
  state.cameraMode = 'follow';
  actions.updateCameraModeLabel?.();
  syncLocalPoseChange(true);
  actions.showCenterToast?.(toastText);
}

/** Walks between the exterior Bethlehem Nativity Grotto and the interior Cathedral Nave. */
export function handleVisitOrLeaveGrotto() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (char.group.position.z > WAYPOINT_BOUNDS.COURTYARD_GROTTO_Z) {
    const half = SACRED_SPOTS.NAVE_RETURN_JITTER / 2;
    actions.walkLocalCharacterTo?.(randomRange(-half, half), SACRED_SPOTS.NAVE_RETURN_Z, () => {
      applyWalkOrientationArrival(char, Math.PI, 0, SACRED_PROMPT_TEXTS.NAVE_ENTER_TOAST);
    }, { walkToast: SACRED_PROMPT_TEXTS.NAVE_WALK_TOAST });
    return;
  }
  const gHalf = SACRED_SPOTS.GROTTO_VISIT_JITTER / 2;
  const spot = state.cathedral?.findNearestGrottoKneelSpot(SACRED_SPOTS.GROTTO_VISIT_X, SACRED_SPOTS.GROTTO_VISIT_Z + randomRange(-gHalf, gHalf));
  actions.walkLocalCharacterTo?.(SACRED_SPOTS.GROTTO_VISIT_X, spot ? spot.z : SACRED_SPOTS.GROTTO_VISIT_Z, () => {
    applyWalkOrientationArrival(char, Math.PI / 2, -Math.PI / 2, SACRED_PROMPT_TEXTS.GROTTO_STAND_TOAST);
  }, { walkToast: SACRED_PROMPT_TEXTS.GROTTO_WALK_TOAST });
}

/** Synchronizes the bottom-center proximity prompt button DOM state. */
export function syncProximityPromptDom(action) {
  state.currentProximityAction = action;
  if (!action) {
    if (!state.lastPromptHidden) {
      dom.proximityPromptBtn?.classList.add('is-hidden');
      state.lastPromptHidden = true;
    }
    return;
  }
  if (state.lastPromptText !== action.label) {
    if (dom.proximityPromptBtn) dom.proximityPromptBtn.textContent = action.label;
    state.lastPromptText = action.label;
  }
  if (state.lastPromptHidden) {
    dom.proximityPromptBtn?.classList.remove('is-hidden');
    state.lastPromptHidden = false;
  }
}

/** Resolves the stand-up prompt while the local character is kneeling or seated. */
function resolvePostureStandUpPrompt(char, touchUi) {
  const px = char.group.position.x;
  const pz = char.group.position.z;
  const hint = touchUi ? 'Chạm để Đứng dậy' : 'Nhấn [E] để Đứng dậy';
  if (char.poseState === 'kneeling_altar' || char.poseState === 'kneeling_vip') {
    if (pz > WAYPOINT_BOUNDS.COURTYARD_GROTTO_Z) return { type: 'stand_up', label: `🧎 Đang quỳ trước Hang Đá • ${hint} (hoặc bấm Hòm Công Đức để Dâng lễ)` };
    if (state.cathedral?.isNearMarianShrine(px, pz, PROXIMITY_RADII.SHRINE_KNEELING_STANDUP)) return { type: 'stand_up', label: `🌹 Đang quỳ trước Đền Đức Mẹ Maria • ${hint}` };
    if (state.cathedral?.isNearJosephShrine(px, pz, PROXIMITY_RADII.SHRINE_KNEELING_STANDUP)) return { type: 'stand_up', label: `⚜️ Đang quỳ trước Đền Ông Thánh Giuse • ${hint}` };
    return null;
  }
  if (char.poseState === 'seated') {
    return char.courtyardSeat || pz > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z
      ? { type: 'stand_up', label: `🪑 Đang ngồi ghế đá sân Nhà Thờ • ${hint}` }
      : null;
  }
  return undefined;
}

/** Resolves proximity prompts for confessional, altar kneelers, and side shrines. */
function resolveSacredStationPrompt(px, pz, touchUi, massActiveNow) {
  if (state.cathedral?.isNearConfessionalBooth(px, pz, PROXIMITY_RADII.CONFESSIONAL_PROMPT)) {
    if (massActiveNow) return { type: 'confess_blocked_mass', label: SACRED_PROMPT_TEXTS.CONFESS_MASS_BLOCKED };
    const busyNow = Boolean(state.publicConfessionalState.busy) && state.myConfessionalStatus !== 'active';
    const qCnt = Number(state.publicConfessionalState.queueCount) || 0;
    const label = state.myConfessionalStatus === 'queued'
      ? `⏳ Bạn đang xếp hàng #${state.myConfessQueuePos || 1} — Chạm để mở Bục Xưng Tội`
      : busyNow
        ? touchUi ? `🔒 Bục đang có người • Chạm để Xếp hàng (${qCnt} người chờ) — 100% Ẩn danh` : `🔒 Bục đang có người • Nhấn [E]/[C] để Xếp hàng (${qCnt} chờ) — 100% Ẩn danh`
        : touchUi ? SACRED_PROMPT_TEXTS.CONFESS_ENTER_TOUCH : SACRED_PROMPT_TEXTS.CONFESS_ENTER_KEY;
    return { type: 'confess', label };
  }
  const nearKneel = state.cathedral?.findNearestKneelSlot(px, pz, PROXIMITY_RADII.KNEEL_SLOT_PROMPT, getOccupiedKneelSlotsSet(state.myPlayerId));
  const actVerb = touchUi ? 'Chạm' : 'Nhấn [E] hoặc chạm';
  if (nearKneel) return { type: 'kneel', slotIndex: nearKneel.slotIndex, label: `🧎 ${actVerb} để Quỳ tại bục cầu nguyện` };
  if (state.cathedral?.isNearMarianShrine(px, pz, PROXIMITY_RADII.SHRINE_PROMPT)) return { type: 'mary_pray', label: `🌹 ${actVerb} để Quỳ lạy trước Đền Đức Mẹ Maria` };
  if (state.cathedral?.isNearJosephShrine(px, pz, PROXIMITY_RADII.SHRINE_PROMPT)) return { type: 'joseph_pray', label: `⚜️ ${actVerb} để Quỳ lạy trước Đền Ông Thánh Giuse` };
  return null;
}

/** Resolves proximity prompts for boards, candles, grotto, community hall, and seats. */
function resolveSecondaryStationPrompt(px, pz, touchUi) {
  const actVerb = touchUi ? 'Chạm' : 'Nhấn [E] hoặc chạm';
  const nearBoardSide = state.lastServerSettings.donationEnabled !== false
    ? state.cathedral?.getNearestDonationBoardSide(px, pz, PROXIMITY_RADII.DONATION_BOARD_PROMPT)
    : null;
  if (nearBoardSide) {
    const isRecent = nearBoardSide === 'right';
    return {
      type: 'honor_board',
      tab: isRecent ? 'recent' : 'top',
      label: isRecent ? `💛 ${actVerb} để mở Bảng Công Ích Gần Đây lên màn hình` : `🏆 ${actVerb} để mở Bảng Vàng Top Công Ích lên màn hình`
    };
  }
  if (state.cathedral?.isNearCandleStand(px, pz, PROXIMITY_RADII.CANDLE_STAND_PROMPT)) {
    return { type: 'candle', label: touchUi ? SACRED_PROMPT_TEXTS.CANDLE_TOUCH : SACRED_PROMPT_TEXTS.CANDLE_KEY };
  }
  if (state.cathedral?.isNearHolyWaterFont(px, pz)) {
    return {
      type: 'holy_water',
      label: `💧 ${actVerb} để Chấm Nước Thánh & Làm Dấu Thánh Giá`
    };
  }
  if (state.cathedral?.isNearBaptisteryFont(px, pz)) {
    return {
      type: 'baptistery',
      label: `🕊️ ${actVerb} để Lập Lại Lời Hứa Rửa Tội & Nhận Ánh Sáng Phục Sinh`
    };
  }
  if (state.cathedral?.isNearGrottoWishTree(px, pz)) {
    const count = Math.max(1, Number(state.wordDrawsCount) || 38);
    return {
      type: 'wish_tree',
      label: state.hasPluckedSacredWord
        ? `🌳 ${actVerb} để Xem lại Thẻ Lộc Lời Chúa của bạn (1/1) • Đã hái: ${count} lộc`
        : `🌳 ${actVerb} để Giơ Tay Hái Lộc Lời Chúa (Mỗi người 1 lần • Đã hái: ${count} lộc)`
    };
  }
  if (state.lastServerSettings.donationEnabled !== false && state.cathedral?.isNearGrottoDonationBox(px, pz, PROXIMITY_RADII.GROTTO_BOX_PROMPT)) {
    return { type: 'donate', label: `💛 ${actVerb} để Bỏ Hòm Công Đức Hang Đá • Quét Mã QR` };
  }
  if (state.cathedral?.isNearNativityGrotto(px, pz, PROXIMITY_RADII.GROTTO_PROMPT)) return { type: 'grotto_pray', label: `🌟 ${actVerb} để Quỳ cầu nguyện trước Hang Đá Bêlem` };
  if (state.cathedral?.isNearCommunityHall(px, pz, PROXIMITY_RADII.COMMUNITY_HALL_PROMPT)) {
    return { type: 'community_hall', label: `🏠 ${actVerb} để Xem & Đăng Ảnh Việc Tốt lên Tường Nhà Sinh Hoạt Giáo Xứ` };
  }
  return resolveSeatProximityPrompt(px, pz, actVerb);
}

/** Resolves proximity prompts for nave pews and exterior courtyard stone benches. */
function resolveSeatProximityPrompt(px, pz, actVerb) {
  const nearPew = state.cathedral?.findNearestPewSeat(px, pz, PROXIMITY_RADII.PEW_PROMPT, getOccupiedPewSeatsSet(state.myPlayerId));
  if (nearPew) return { type: 'sit', seatIndex: nearPew.seatIndex, label: `🪑 ${actVerb} để Ngồi vào hàng ghế này` };
  if (pz > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) {
    const nearBench = state.cathedral?.findNearestCourtyardBenchSeat(px, pz, PROXIMITY_RADII.COURTYARD_BENCH_PROMPT, getOccupiedCourtyardSeatsCoords(state.myPlayerId));
    if (nearBench?.seat) return { type: 'courtyard_sit', seat: nearBench.seat, label: `🪑 ${actVerb} để Ngồi ghế đá sân Nhà Thờ` };
  }
  return null;
}

/** Checks whether the proximity evaluation can be skipped due to small movement delta. */
function shouldSkipProximityUpdate(px, pz, stateKey, force) {
  const nowPerf = performance.now();
  if (!force && stateKey === state.lastProxStateKey) {
    const movedSq = (px - state.lastProxX) ** 2 + (pz - state.lastProxZ) ** 2;
    const elapsed = nowPerf - state.lastProxCheckAt;
    const smallIdle = movedSq < PROXIMITY_RADII.IDLE_MOVE_SQ_SMALL && elapsed < PROXIMITY_RADII.IDLE_ELAPSED_MS_SMALL;
    const medIdle = movedSq < PROXIMITY_RADII.IDLE_MOVE_SQ_MEDIUM && elapsed < PROXIMITY_RADII.IDLE_ELAPSED_MS_MEDIUM;
    if (smallIdle || medIdle) return true;
  }
  state.lastProxCheckAt = nowPerf;
  state.lastProxX = px;
  state.lastProxZ = pz;
  state.lastProxStateKey = stateKey;
  return false;
}

/** Evaluates the local character's position and updates the contextual proximity prompt. */
export function updateProximityPrompt(force = true) {
  const local = getLocalEntry();
  if (!local || !state.hasJoined) return void syncProximityPromptDom(null);
  const char = local.char;
  if (char.poseState === 'confessing' || state.myConfessionalStatus === 'active') return void syncProximityPromptDom(null);
  const touchUi = isTouchCapable() || state.cachedViewW <= VIEWPORT_CONFIG.MOBILE_UI_MAX_WIDTH;
  const standUpPrompt = resolvePostureStandUpPrompt(char, touchUi);
  if (standUpPrompt !== undefined) return void syncProximityPromptDom(standUpPrompt);

  const px = char.group.position.x;
  const pz = char.group.position.z;
  const massActiveNow = Boolean(actions.isMassCurrentlyActive?.());
  const stateKey = [
    char.poseState, state.myConfessionalStatus, state.myConfessQueuePos, massActiveNow,
    state.publicConfessionalState.busy, state.publicConfessionalState.queueCount,
    state.lastServerSettings.donationEnabled, touchUi
  ].join('|');

  if (shouldSkipProximityUpdate(px, pz, stateKey, force)) return;
  const matched = resolveSacredStationPrompt(px, pz, touchUi, massActiveNow) || resolveSecondaryStationPrompt(px, pz, touchUi);
  syncProximityPromptDom(matched);
}

/** Fallback [E] handler when no proximity prompt is active. */
function executeFallbackProximityAction() {
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  if (['seated', 'kneeling_altar', 'kneeling_vip', 'praying'].includes(char.poseState)) {
    char.standUpForFreeRoam();
    return void syncLocalPoseChange(false);
  }
  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (pz > WAYPOINT_BOUNDS.COURTYARD_BENCH_Z) {
    const nearBench = state.cathedral?.findNearestCourtyardBenchSeat(px, pz, PROXIMITY_RADII.COURTYARD_BENCH_DIRECT, getOccupiedCourtyardSeatsCoords(state.myPlayerId));
    if (nearBench?.seat) return void sitOnCourtyardSeatNow(char, nearBench.seat);
  }
  const nearPew = state.cathedral?.findNearestPewSeat(px, pz, PROXIMITY_RADII.PEW_DIRECT_SIT, getOccupiedPewSeatsSet(state.myPlayerId));
  if (nearPew) sitOnPewSeatNow(char, nearPew.seatIndex);
}

/** Executes a single matched proximity action descriptor. */
function dispatchMatchedProximityAction(act, local) {
  const table = {
    kneel: () => {
      if (!local) return;
      local.char.kneelAtAltarSlot(act.slotIndex);
      state.camYaw = 0;
      syncLocalPoseChange(false, 'kneel', 'pray_church');
    },
    sit: () => local && sitOnPewSeatNow(local.char, act.seatIndex),
    courtyard_sit: () => local && act.seat && sitOnCourtyardSeatNow(local.char, act.seat),
    candle: () => openCandleModal(),
    honor_board: () => actions.openHonorBoardModal?.(act.tab || 'recent'),
    donate: () => actions.openDonateModal?.(),
    confess: () => actions.openOrJoinConfessional?.(),
    confess_blocked_mass: () => actions.showCenterToast?.(UI_MESSAGES.MASS_NO_CONFESS_TOAST),
    mary_pray: () => handlePrayAtMarianShrine(),
    joseph_pray: () => handlePrayAtJosephShrine(),
    grotto_pray: () => handlePrayAtGrotto(),
    holy_water: () => actions.performHolyWaterBlessing?.({ speakTts: false }),
    baptistery: () => actions.performBaptisteryRenewal?.({ speakTts: false, openModal: false }),
    wish_tree: () => actions.performPluckSacredWordAction?.(),
    community_hall: () => actions.openCommunityHallModal?.(),
    stand_up: () => {
      if (!local) return;
      local.char.standUpForFreeRoam();
      syncLocalPoseChange(true);
    }
  };
  return table[act.type];
}

/** Executes the currently active contextual proximity prompt or falls back to sit/stand. */
export function triggerProximityOrSitAction() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  updateProximityPrompt();
  const act = state.currentProximityAction;
  const fn = act ? dispatchMatchedProximityAction(act, getLocalEntry()) : null;
  if (fn) fn();
  else executeFallbackProximityAction();
}

/** Initializes sacred action bar buttons and proximity prompt clicks. */
export function initSacredActionsUi() {
  Object.assign(actions, {
    handlePrayAtHighAltar, handlePrayAtMarianShrine, handlePrayAtJosephShrine, handlePrayAtGrotto,
    handleWalkToCandleStandAndOpen, openCandleModal, closeCandleModal,
    handleSitAtCourtyardBench, handleToggleSit, handleToggleKneel,
    handlePrayAmen, handleVisitOrLeaveGrotto, updateProximityPrompt, triggerProximityOrSitAction
  });
  dom.btnActGrotto?.addEventListener('click', handleVisitOrLeaveGrotto);
  dom.btnBlGrotto?.addEventListener('click', handleVisitOrLeaveGrotto);
  dom.btnActSit?.addEventListener('click', handleToggleSit);
  dom.btnActKneel?.addEventListener('click', handleToggleKneel);
  dom.btnActPray?.addEventListener('click', handlePrayAmen);
  dom.proximityPromptBtn?.addEventListener('click', triggerProximityOrSitAction);
}
