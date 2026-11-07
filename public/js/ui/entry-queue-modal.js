/**
 * Welcome / Entry Modal, 3D Avatar Customization (Body, Hair, Accessories, Outfits),
 * and Live Waiting Queue UI when the Cathedral reaches its 100-player capacity.
 *
 * @module public/js/ui/entry-queue-modal
 */

import {
  BODY_TYPES,
  MALE_HAIR_STYLES,
  FEMALE_HAIR_STYLES,
  CHARACTER_ACCESSORIES,
  MALE_OUTFITS,
  FEMALE_OUTFITS
} from '../characters.js';
import { PROFILE_LIMITS, CAMERA_CONFIG, UI_CONFIG } from '../config/web-config.js';
import { WAYPOINT_BOUNDS } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import {
  dom,
  clearChildren,
  isMobileUiViewport,
  showCenterToast
} from '../core/dom-registry.js';
import { saveProfileLocal } from '../core/profile-storage.js';
import { createOrUpdatePlayerEntity } from '../core/remote-players.js';
import { updateCamera } from '../core/player-physics.js';
import { renderCharacterPresetGallery } from './character-presets-ui.js';

const SWATCH_ANGLE_DEG = 135;
const SWATCH_STOP_PRIMARY = 64;
const SWATCH_STOP_SECONDARY = 65;

/** Formats a numeric RGB color integer into a 6-digit CSS hex string. */
function numToHexCss(val, fallback = PROFILE_LIMITS.FALLBACK_HEX_COLOR) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return `#${val.toString(PROFILE_LIMITS.HEX_RADIX).padStart(PROFILE_LIMITS.HEX_PAD_LEN, '0')}`;
}

/** Renders the selectable body-type chips inside the character customization form. */
export function renderBodyTypeChips() {
  if (!dom.bodyTypeGridEl) return;
  if (!BODY_TYPES.some((b) => b.id === state.formBodyType)) {
    state.formBodyType = PROFILE_LIMITS.DEFAULT_BODY_TYPE;
  }
  clearChildren(dom.bodyTypeGridEl);
  BODY_TYPES.forEach((bt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${bt.id === state.formBodyType ? ' is-selected' : ''}`;
    btn.textContent = `${bt.icon} ${bt.label}`;
    btn.title = `Vóc dáng: ${bt.label}`;
    btn.addEventListener('click', () => {
      state.formBodyType = bt.id;
      renderBodyTypeChips();
      refreshPresetGallerySelection();
    });
    dom.bodyTypeGridEl.appendChild(btn);
  });
  const active = BODY_TYPES.find((b) => b.id === state.formBodyType) || BODY_TYPES[0];
  if (dom.selectedBodyNameEl && active) dom.selectedBodyNameEl.textContent = active.label;
}

/** Renders the selectable hairstyle chips for the currently selected gender. */
export function renderHairStyleChips() {
  if (!dom.hairStyleGridEl) return;
  const list = state.formGender === 'female' ? FEMALE_HAIR_STYLES : MALE_HAIR_STYLES;
  if (!list.some((h) => h.id === state.formHairId)) state.formHairId = 0;
  clearChildren(dom.hairStyleGridEl);
  list.forEach((hs) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${hs.id === state.formHairId ? ' is-selected' : ''}`;
    btn.textContent = hs.label;
    btn.title = `Kiểu tóc: ${hs.label}`;
    btn.addEventListener('click', () => {
      state.formHairId = hs.id;
      renderHairStyleChips();
      refreshPresetGallerySelection();
    });
    dom.hairStyleGridEl.appendChild(btn);
  });
  const active = list.find((h) => h.id === state.formHairId) || list[0];
  if (dom.selectedHairNameEl && active) dom.selectedHairNameEl.textContent = active.label;
}

/** Renders the selectable accessory chips inside the character customization form. */
export function renderAccessoryChips() {
  if (!dom.accessoryGridEl) return;
  if (!CHARACTER_ACCESSORIES.some((a) => a.id === state.formAccessoryId)) state.formAccessoryId = 0;
  clearChildren(dom.accessoryGridEl);
  CHARACTER_ACCESSORIES.forEach((acc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `look-chip${acc.id === state.formAccessoryId ? ' is-selected' : ''}`;
    btn.textContent = acc.label;
    btn.title = `Phụ kiện: ${acc.label}`;
    btn.addEventListener('click', () => {
      state.formAccessoryId = acc.id;
      renderAccessoryChips();
      refreshPresetGallerySelection();
    });
    dom.accessoryGridEl.appendChild(btn);
  });
  const active =
    CHARACTER_ACCESSORIES.find((a) => a.id === state.formAccessoryId) || CHARACTER_ACCESSORIES[0];
  if (dom.selectedAccessoryNameEl && active) dom.selectedAccessoryNameEl.textContent = active.label;
}

/** Renders the two-tone outfit color swatches for the currently selected gender. */
export function renderOutfitSwatches() {
  if (!dom.outfitSwatchesEl) return;
  const list = state.formGender === 'female' ? FEMALE_OUTFITS : MALE_OUTFITS;
  if (state.formOutfitId >= list.length || state.formOutfitId < 0) state.formOutfitId = 0;

  clearChildren(dom.outfitSwatchesEl);
  list.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `swatch-btn${item.id === state.formOutfitId ? ' is-selected' : ''}`;
    const secondaryHex = numToHexCss(item.accent ?? item.skirt ?? item.pants, item.swatch);
    btn.style.background = `linear-gradient(${SWATCH_ANGLE_DEG}deg, ${item.swatch} 0%, ${item.swatch} ${SWATCH_STOP_PRIMARY}%, ${secondaryHex} ${SWATCH_STOP_SECONDARY}%, ${secondaryHex} 100%)`;
    btn.title = item.label;
    btn.addEventListener('click', () => {
      state.formOutfitId = item.id;
      renderOutfitSwatches();
      refreshPresetGallerySelection();
    });
    dom.outfitSwatchesEl.appendChild(btn);
  });

  const active = list[state.formOutfitId] || list[0];
  if (dom.selectedOutfitNameEl && active) dom.selectedOutfitNameEl.textContent = active.label;
}

/** Switches the form gender ('male' or 'female') and refreshes hair/outfit chips. */
export function setFormGender(gender) {
  state.formGender = gender === 'female' ? 'female' : 'male';
  dom.btnGenderMale?.classList.toggle('is-selected', state.formGender === 'male');
  dom.btnGenderFemale?.classList.toggle('is-selected', state.formGender === 'female');
  renderHairStyleChips();
  renderOutfitSwatches();
  refreshPresetGallerySelection();
}

/** Applies a selected character preset and refreshes all customization chips. */
function applyCharacterPreset(preset) {
  if (!preset) return;
  state.formBodyType = preset.bodyType;
  state.formHairId = preset.hairId;
  state.formAccessoryId = preset.accessoryId;
  state.formOutfitId = preset.outfitId;
  renderBodyTypeChips();
  renderAccessoryChips();
  setFormGender(preset.gender);
}

/** Re-renders the Character Preset Gallery (`#character-preset-grid`) with current selection. */
export function refreshPresetGallerySelection() {
  if (dom.entryStepAvatarEl?.classList.contains('is-hidden')) return;
  renderCharacterPresetGallery(dom.characterPresetGridEl, applyCharacterPreset);
}

/** Switches between Step 1 (Enter Name) and Step 2 (Choose Character Preset). */
export function setEntryStep(stepNumber) {
  const isStep2 = stepNumber === 2;
  dom.entryStepNameEl?.classList.toggle('is-hidden', isStep2);
  dom.entryStepAvatarEl?.classList.toggle('is-hidden', !isStep2);
  showEntryError('');
  if (isStep2) {
    const cleanName = String(dom.inpNickname?.value || state.myProfile.nickname || 'Giáo Dân').trim();
    if (dom.entryStep2NameLabelEl) dom.entryStep2NameLabelEl.textContent = cleanName;
    refreshPresetGallerySelection();
  } else if (!isMobileUiViewport()) {
    setTimeout(() => dom.inpNickname?.focus(), UI_CONFIG.FOCUS_DELAY_MS);
  }
}

/** Validates the nickname on Step 1 and advances to Step 2 (or joins directly if logged in). */
function handleNextToAvatarStep() {
  const cleanName = String(dom.inpNickname?.value || '').replace(/\s+/g, ' ').trim();
  if (!cleanName) {
    showEntryError('Vui lòng nhập Tên Thánh hoặc Tên hiển thị của bạn trước khi chọn nhân vật.');
    dom.inpNickname?.focus();
    return;
  }
  if (state.currentUser && !state.isEditingProfile) {
    submitProfileAndEnterCathedral(cleanName);
    return;
  }
  setEntryStep(2);
}

/** Displays or clears an error or informational notice inside the Entry Modal. */
export function showEntryError(msg, { isNotice = false } = {}) {
  if (!dom.entryErrorEl) return;
  if (!msg) {
    dom.entryErrorEl.classList.add('is-hidden');
    dom.entryErrorEl.classList.remove('is-notice');
    dom.entryErrorEl.textContent = '';
    return;
  }
  dom.entryErrorEl.classList.toggle('is-notice', Boolean(isNotice));
  dom.entryErrorEl.textContent = msg;
  dom.entryErrorEl.classList.remove('is-hidden');
}

/** Updates the live room capacity pill and queue position counters in the Entry Modal. */
export function renderCapacityAndQueueUi() {
  const maxCap = Math.max(1, Number(state.maxRealPlayersLimit) || UI_CONFIG.DEFAULT_MAX_PLAYERS);
  const curReal = Math.max(0, Number(state.realOnlinePlayersCount) || 0);
  const qCount = Math.max(0, Number(state.waitingQueueTotalCount) || 0);
  const isFull = curReal >= maxCap;
  const rawTotalPresent = Math.max(curReal, state.onlineDirectory.length, state.playersMap.size);
  const displayPresent =
    isFull || qCount > 0
      ? Math.max(maxCap, rawTotalPresent)
      : maxCap > 1 && rawTotalPresent >= maxCap
        ? maxCap - 1
        : rawTotalPresent;

  if (dom.entryCapacityPillEl) {
    dom.entryCapacityPillEl.classList.toggle('is-full', isFull || qCount > 0);
    dom.entryCapacityPillEl.classList.toggle(
      'is-hidden',
      state.isEditingProfile || state.isWaitingInQueue
    );
    dom.entryCapacityPillEl.textContent =
      qCount > 0
        ? `⏳ Hiện diện: ${displayPresent}/${maxCap} người • Hàng chờ: ${qCount}`
        : `👥 Hiện diện: ${displayPresent} / ${maxCap} người`;
  }

  if (dom.queuePosValueEl) {
    dom.queuePosValueEl.textContent = `#${Math.max(1, state.myQueuePosition || 1)}`;
  }
  if (dom.queueTotalValueEl) {
    dom.queueTotalValueEl.textContent = `${Math.max(1, qCount || 1)} người`;
  }
  if (dom.queueRoomValueEl) {
    dom.queueRoomValueEl.textContent = `${displayPresent}/${maxCap}`;
  }
}

/** Switches the Entry Modal between the avatar form view and the waiting queue view. */
export function setQueueViewActive(active) {
  state.isWaitingInQueue = Boolean(active);
  if (!state.isWaitingInQueue) state.myQueuePosition = 0;
  dom.entryForm?.classList.toggle('is-hidden', state.isWaitingInQueue);
  dom.entryLoginBoxEl?.classList.add('is-hidden');
  dom.queueWaitingBoxEl?.classList.toggle('is-hidden', !state.isWaitingInQueue);
  dom.entryModalDesc?.classList.toggle('is-hidden', state.isWaitingInQueue);
  actions.syncEntryAuthUi?.();
  renderCapacityAndQueueUi();
}

/** Updates the top-right profile badge with the local player's nickname and gender icon. */
export function updateMyProfileBadge() {
  const nick = String(state.myProfile.nickname || '').trim();
  if (dom.myGenderIconEl) {
    dom.myGenderIconEl.textContent = state.myProfile.gender === 'female' ? '👩' : '👨';
  }
  if (dom.myNicknameLabelEl) dom.myNicknameLabelEl.textContent = nick || 'Bạn';
  if (dom.myAvatarInitialEl) {
    const firstMatch = nick.match(/\p{L}|\p{N}/u);
    dom.myAvatarInitialEl.textContent = firstMatch ? firstMatch[0].toLocaleUpperCase('vi-VN') : 'B';
  }
  if (dom.myProfileBadge) {
    dom.myProfileBadge.title = `${nick || 'Bạn'} — Chạm để đổi tên hiển thị, giới tính hoặc trang phục`;
  }
}

/** Plays entry chime, displays welcome toast, and schedules Santa sky check upon joining. */
function announceWelcomeUponEntry(fromQueue, tookOverTab) {
  if (tookOverTab) {
    state.audio?.playCandleChime();
    showCenterToast('🔄 Đã chuyển phiên điều khiển nhân vật sang tab này');
  } else if (fromQueue) {
    state.audio?.playCandleChime();
    const churchName = state.lastServerSettings.churchTitle || 'Nhà Thờ';
    showCenterToast(`⛪ Đã tới lượt của bạn! Chào mừng bước vào ${churchName}`);
  } else if (state.lastServerSettings.welcomeNotice) {
    showCenterToast(`⛪ ${state.lastServerSettings.welcomeNotice}`);
  }

  if (state.cathedral?.santaFlyState?.active) {
    setTimeout(() => {
      if (state.hasJoined && state.cathedral?.santaFlyState?.active) {
        actions.announceSantaSkyAppearance?.();
      }
    }, UI_CONFIG.SANTA_JOIN_DELAY_MS);
  }
}

/**
 * Finalizes entering the 3D Cathedral, snapping the follow camera behind the local avatar.
 */
export function completeEnterCathedral(player, { fromQueue = false, tookOverTab = false } = {}) {
  if (!player?.playerId) return;
  actions.claimBrowserTabOwnership?.();
  setQueueViewActive(false);
  state.myPlayerId = player.playerId;
  state.hasJoined = true;
  dom.entryModal?.classList.add('is-hidden');
  actions.setJoinedHudVisible?.(true);
  updateMyProfileBadge();

  actions.setChatMinimized?.(true);
  actions.syncHonorBoardsVisibility?.();
  actions.updateTouchJoystickVisibility?.();
  actions.scheduleControlsHintAutoFade?.();

  const localEntry = createOrUpdatePlayerEntity(player);
  if (localEntry) {
    const inCourtyardInit =
      localEntry.char.group.position.z > WAYPOINT_BOUNDS.COURTYARD_AUDIO_Z;
    localEntry._wasInCourtyard = inCourtyardInit;
    state.audio?.setInCourtyard(inCourtyardInit);
    state.camYaw = CAMERA_CONFIG.DEFAULT_YAW;
    state.camPitch = CAMERA_CONFIG.JOIN_PITCH;
    state.cameraMode = 'follow';
    actions.updateCameraModeLabel?.();
    if (state.clock) {
      updateCamera(state.clock.elapsedTime, 1.0);
      state.clock.getDelta();
    }
  }
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.(true);
  announceWelcomeUponEntry(fromQueue, tookOverTab);
  actions.maybeShowPostEntryAccountPrompt?.();
}

/**
 * Applies heading, description, button label, and disclaimer visibility for the Entry Modal.
 */
function applyEntryModalModeText(editMode) {
  const tag = '3' + 'D';
  const headingText = editMode
    ? `TÙY CHỈNH NHÂN VẬT ${tag}`
    : state.lastServerSettings.churchTitle || `ĐẠI THÁNH ĐƯỜNG ${tag}`;
  const descText = editMode
    ? 'Đổi tên hiển thị, hình dáng cơ thể, kiểu tóc, phụ kiện và trang phục ngay trong Thánh Đường.'
    : `Tạo hình dáng, kiểu tóc và trang phục nhân vật ${tag} để bước vào Đại Thánh Đường, tự do đi lại và cầu nguyện cùng cộng đoàn.`;
  const btnText = editMode ? '💾 Lưu Thay Đổi' : '⛪ Bước Vào Nhà Thờ';

  if (dom.entryModalHeading) dom.entryModalHeading.textContent = headingText;
  if (dom.entryModalDesc) dom.entryModalDesc.textContent = descText;
  if (dom.btnEnterChurch) dom.btnEnterChurch.textContent = btnText;
  dom.btnCancelEdit?.classList.toggle('is-hidden', !editMode);
  dom.entryPastoralDisclaimerEl?.classList.toggle('is-hidden', editMode);
}

/**
 * Opens the Entry / Profile Modal in either initial welcome mode or in-place profile edit mode.
 */
export function openEntryModal({ editMode = false } = {}) {
  state.isEditingProfile = editMode;
  setQueueViewActive(false);
  showEntryError('');
  if (dom.inpNickname) dom.inpNickname.value = state.myProfile.nickname || '';
  state.formBodyType = state.myProfile.bodyType || PROFILE_LIMITS.DEFAULT_BODY_TYPE;
  state.formHairId = Number.isFinite(state.myProfile.hairId) ? state.myProfile.hairId : 0;
  state.formAccessoryId = Number.isFinite(state.myProfile.accessoryId)
    ? state.myProfile.accessoryId
    : 0;
  state.formOutfitId = state.myProfile.outfitId || 0;
  renderBodyTypeChips();
  renderAccessoryChips();
  setFormGender(state.myProfile.gender);
  applyEntryModalModeText(editMode);
  dom.entryCustomDrawerEl?.classList.add('is-hidden');
  setEntryStep(editMode ? 2 : 1);
  actions.syncEntryAuthUi?.();
  renderCapacityAndQueueUi();

  dom.entryModal?.classList.remove('is-hidden');
}

/**
 * Handles the `player:join` server callback response from the Entry Form submission.
 */
function handleJoinServerResponse(res) {
  if (dom.btnEnterChurch) dom.btnEnterChurch.disabled = false;
  if (!res?.ok) {
    showEntryError(res?.error || 'Không thể kết nối vào Nhà Thờ, vui lòng thử lại.');
    return;
  }
  if (res.queued) {
    actions.claimBrowserTabOwnership?.();
    state.myQueuePosition = res.position || 1;
    state.waitingQueueTotalCount = res.queueLength || 1;
    if (Number.isFinite(res.realOnlineCount)) state.realOnlinePlayersCount = res.realOnlineCount;
    if (Number.isFinite(res.maxRealPlayers)) state.maxRealPlayersLimit = res.maxRealPlayers;
    setQueueViewActive(true);
    if (res.tookOverTab) showCenterToast('🔄 Đã chuyển lượt xếp hàng sang tab này');
    return;
  }
  completeEnterCathedral(res.player, {
    fromQueue: false,
    tookOverTab: Boolean(res.tookOverTab)
  });
}

/**
 * Emits an in-place profile update when the player is already inside the Cathedral.
 */
function submitInPlaceProfileUpdate() {
  state.socket?.emit(
    'player:updateProfile',
    { ...state.myProfile, level: state.myLevel, exp: state.myTotalExp },
    (res) => {
      if (res?.ok) {
        dom.entryModal?.classList.add('is-hidden');
        state.isEditingProfile = false;
        updateMyProfileBadge();
        actions.syncAccountState?.();
        showCenterToast('✨ Đã cập nhật diện mạo nhân vật');
      } else {
        showEntryError(res?.error || 'Không thể cập nhật hồ sơ');
      }
    }
  );
}

/**
 * Persists `state.myProfile` and joins (or updates) the 3D Cathedral immediately.
 */
function submitProfileAndEnterCathedral(cleanName) {
  showEntryError('');
  state.myProfile = {
    nickname: cleanName,
    gender: state.formGender,
    outfitId: state.formOutfitId,
    bodyType: state.formBodyType,
    hairId: state.formHairId,
    accessoryId: state.formAccessoryId
  };
  saveProfileLocal(state.myProfile);
  actions.syncAccountState?.();

  state.audio?.unlock().catch(() => {
    // Ignore autoplay restriction if no audio context
  });

  if (state.isEditingProfile && state.hasJoined) return void submitInPlaceProfileUpdate();

  if (dom.btnEnterChurch) dom.btnEnterChurch.disabled = true;
  state.socket?.emit(
    'player:join',
    {
      token: state.clientToken,
      ...state.myProfile,
      level: state.myLevel,
      exp: state.myTotalExp
    },
    handleJoinServerResponse
  );
}

/**
 * Handles submission of the Entry / Profile Customization form.
 */
function handleEntryFormSubmit(e) {
  e.preventDefault();
  const isStep1Visible = dom.entryStepNameEl && !dom.entryStepNameEl.classList.contains('is-hidden');
  if (isStep1Visible && (!state.currentUser || state.isEditingProfile)) {
    handleNextToAvatarStep();
    return;
  }
  const cleanName = String(dom.inpNickname?.value || '').replace(/\s+/g, ' ').trim();
  if (!cleanName) {
    setEntryStep(1);
    showEntryError('Vui lòng nhập Tên Thánh hoặc Tên hiển thị của bạn.');
    dom.inpNickname?.focus();
    return;
  }
  submitProfileAndEnterCathedral(cleanName);
}

/**
 * Initializes the Entry / Profile Modal UI controls and registers shared actions.
 */
export function initEntryQueueModal() {
  actions.showEntryError = showEntryError;
  actions.renderCapacityAndQueueUi = renderCapacityAndQueueUi;
  actions.setQueueViewActive = setQueueViewActive;
  actions.completeEnterCathedral = completeEnterCathedral;
  actions.openEntryModal = openEntryModal;
  actions.updateMyProfileBadge = updateMyProfileBadge;

  dom.btnGenderMale?.addEventListener('click', () => setFormGender('male'));
  dom.btnGenderFemale?.addEventListener('click', () => setFormGender('female'));
  dom.btnNextToAvatar?.addEventListener('click', handleNextToAvatarStep);
  dom.btnBackToName?.addEventListener('click', () => setEntryStep(1));
  dom.btnToggleCustomLook?.addEventListener('click', () => {
    const hidden = dom.entryCustomDrawerEl?.classList.toggle('is-hidden');
    if (dom.btnToggleCustomLook) {
      dom.btnToggleCustomLook.textContent = hidden
        ? '🎨 Tùy chỉnh thêm kiểu tóc, dáng người & trang phục ▾'
        : '🎨 Thu gọn tùy chỉnh chi tiết ▴';
    }
  });

  if (dom.inpNickname) dom.inpNickname.value = state.myProfile.nickname || '';
  renderBodyTypeChips();
  renderAccessoryChips();
  setFormGender(state.myProfile.gender);
  setEntryStep(1);

  dom.btnLeaveQueue?.addEventListener('click', () => {
    setQueueViewActive(false);
    state.socket?.emit('player:leaveQueue');
  });

  dom.btnCancelEdit?.addEventListener('click', () => {
    dom.entryModal?.classList.add('is-hidden');
    state.isEditingProfile = false;
  });

  dom.entryForm?.addEventListener('submit', handleEntryFormSubmit);
}
