/**
 * Parish Community Hall ("Nhà Sinh Hoạt Giáo Xứ — Bức Tường Việc Tốt"):
 * 3D Good Deeds Photo Wall Synchronization, Spotlight Lightbox, and 1-Per-IP
 * Photo & Story Upload Modal.
 *
 * Key responsibilities:
 * - Fetches public approved Good Deeds items and per-IP upload quota state from
 *   `/api/good-deeds/public`.
 * - Synchronizes the 6 framed 3D photo slots on the Community Hall interior wall
 *   via `state.cathedral.updateCommunityHallWall`.
 * - Renders the 2D Good Deeds Wall Grid, Spotlight Lightbox viewer, and caller IP's
 *   submission status card vs. upload form.
 * - Compresses user-selected images client-side on an offscreen HTML5 Canvas before
 *   uploading to `/api/good-deeds/upload`.
 * - Teleports/walks the local character to the Parish Community Hall entrance.
 *
 * Security & Quality Safeguards:
 * - Uses `clearChildren` and `document.createElement` (never `.innerHTML`) to prevent DOM XSS.
 * - Enforces client-side file type (`image/*`), size (`<= 12MB`), and story length (`8..200` chars)
 *   validation before sending JSON payloads to the server.
 * - Uses `randomRange` from `../core/math-utils.js` for entrance arrival jitter.
 * - Preserves strict 1-upload-per-IP state synchronization between public fetches and form submits.
 *
 * @module public/js/ui/community-hall-ui
 */

import { SACRED_SPOTS, PROXIMITY_RADII } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import {
  dom, clearChildren, isCommunityHallModalOpen, showCenterToast
} from '../core/dom-registry.js';
import { randomRange } from '../core/math-utils.js';
import { getLocalEntry } from '../core/remote-players.js';

const MAX_WALL_3D_SLOTS = 6;
const MAX_DOCK_BADGE_COUNT = 99;
const DOCK_BADGE_OVERFLOW_TEXT = '99+';
const WALL_3D_SUFFIX = 'trên Tường 3D';
const SLOT_3D_TAG_PREFIX = 'Khung 3D #';
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
const MAX_PHOTO_SIZE_ERR = 'Ảnh gốc quá lớn (tối đa 12MB)';
const PHOTO_MAX_DIM = 1280;
const PHOTO_FALLBACK_W = 800;
const PHOTO_FALLBACK_H = 600;
const PHOTO_BG_FILL = '#140f0a';
const PHOTO_JPEG_QUALITY = 0.86;
const MIN_AUTHOR_LEN = 2;
const MIN_STORY_LEN = 8;
const MAX_STORY_LEN = 200;
const STORY_LEN_ERR = 'Câu chuyện ngắn cần từ 8 đến tối đa 200 ký tự.';

export { isCommunityHallModalOpen };

/** Formats an ISO timestamp or Date into a short Vietnamese date string (`DD/MM/YYYY`). */
export function formatShortViDate(isoOrDate) {
  if (!isoOrDate) return 'Mới đây';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return 'Mới đây';
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Updates the inline feedback banner inside the Good Deeds upload form. */
export function setGoodDeedFeedback(msg, isError = false) {
  if (!dom.goodDeedFeedbackEl) return;
  if (!msg) {
    dom.goodDeedFeedbackEl.textContent = '';
    dom.goodDeedFeedbackEl.classList.add('is-hidden');
    dom.goodDeedFeedbackEl.classList.remove('is-error', 'is-ok');
    return;
  }
  dom.goodDeedFeedbackEl.textContent = msg;
  dom.goodDeedFeedbackEl.classList.remove('is-hidden');
  dom.goodDeedFeedbackEl.classList.toggle('is-error', Boolean(isError));
  dom.goodDeedFeedbackEl.classList.toggle('is-ok', !isError);
}

/** Displays a Good Deed item inside the modal's enlarged Spotlight viewer. */
export function showGoodDeedSpotlight(item, slotIdx = null) {
  if (!dom.chSpotlightBox || !item) return;
  dom.chSpotlightBox.classList.remove('is-hidden');
  if (dom.chSpotlightImg) dom.chSpotlightImg.src = item.imageUrl || '';
  if (dom.chSpotlightSlotBadge) {
    const items = Array.isArray(state.currentGoodDeeds.items) ? state.currentGoodDeeds.items : [];
    const resolvedIdx = Number.isFinite(slotIdx) && slotIdx >= 0
      ? slotIdx
      : items.findIndex((x) => Number(x.id) === Number(item.id));
    dom.chSpotlightSlotBadge.textContent = resolvedIdx >= 0 && resolvedIdx < MAX_WALL_3D_SLOTS
      ? `🖼️ Đang treo ở Khung #${resolvedIdx + 1} ${WALL_3D_SUFFIX}`
      : '🌱 Câu chuyện Việc Tốt đã duyệt';
  }
  if (dom.chSpotlightAuthor) dom.chSpotlightAuthor.textContent = `👤 ${item.authorName || 'Giáo dân'}`;
  if (dom.chSpotlightDate) dom.chSpotlightDate.textContent = formatShortViDate(item.approvedAt || item.createdAt);
  if (dom.chSpotlightStory) dom.chSpotlightStory.textContent = item.story || '';
}

/** Hides the Good Deed Spotlight viewer inside the Community Hall modal. */
export function hideGoodDeedSpotlight() {
  dom.chSpotlightBox?.classList.add('is-hidden');
}

/** Creates a single `<article class="ch-wall-card">` DOM element for the approved grid. */
function createGoodDeedWallCard(item, idx) {
  const card = document.createElement('article');
  card.className = 'ch-wall-card';
  card.title = 'Bấm để phóng to ảnh và đọc trọn câu chuyện';

  const imgWrap = document.createElement('div');
  imgWrap.className = 'ch-wall-card-img-wrap';
  const img = document.createElement('img');
  img.className = 'ch-wall-card-img';
  img.loading = 'lazy';
  img.src = item.imageUrl || '';
  img.alt = `Ảnh việc tốt của ${item.authorName || 'Giáo dân'}`;
  imgWrap.appendChild(img);

  if (idx < MAX_WALL_3D_SLOTS) {
    const slotTag = document.createElement('span');
    slotTag.className = 'ch-wall-slot-tag';
    slotTag.textContent = `${SLOT_3D_TAG_PREFIX}${idx + 1}`;
    imgWrap.appendChild(slotTag);
  }

  const body = document.createElement('div');
  body.className = 'ch-wall-card-body';
  const meta = document.createElement('div');
  meta.className = 'ch-wall-card-meta';

  const authorEl = document.createElement('span');
  authorEl.className = 'ch-wall-card-author';
  authorEl.textContent = `👤 ${item.authorName || 'Giáo dân'}`;
  const dateEl = document.createElement('span');
  dateEl.className = 'ch-wall-card-date';
  dateEl.textContent = formatShortViDate(item.approvedAt || item.createdAt);
  meta.append(authorEl, dateEl);

  const storyEl = document.createElement('p');
  storyEl.className = 'ch-wall-card-story';
  storyEl.textContent = item.story || '';
  body.append(meta, storyEl);

  card.append(imgWrap, body);
  card.addEventListener('click', () => showGoodDeedSpotlight(item, idx));
  return card;
}

/** Renders the caller IP's own submission status box vs. the upload form. */
function renderMyGoodDeedSubmissionState() {
  const mySub = state.myGoodDeedIpState.mySubmission;
  const alreadyUsedIpQuota = !state.myGoodDeedIpState.canUpload || Boolean(mySub);

  if (dom.chMySubmissionBox) {
    dom.chMySubmissionBox.classList.toggle('is-hidden', !alreadyUsedIpQuota);
    if (alreadyUsedIpQuota && mySub) {
      const isApproved = mySub.status === 'approved';
      if (dom.chMySubStatusBadge) {
        dom.chMySubStatusBadge.className = `ch-sub-status-pill ${isApproved ? 'is-approved' : 'is-pending'}`;
        dom.chMySubStatusBadge.textContent = isApproved
          ? '✅ Đã được Admin duyệt & hiển thị trên tường'
          : '⏳ Đang chờ Admin duyệt lên tường';
      }
      if (dom.chMySubImg) dom.chMySubImg.src = mySub.imageUrl || '';
      if (dom.chMySubAuthor) dom.chMySubAuthor.textContent = `👤 ${mySub.authorName || 'Bạn'}`;
      if (dom.chMySubStory) dom.chMySubStory.textContent = mySub.story || '';
    }
  }
  dom.goodDeedUploadForm?.classList.toggle('is-hidden', alreadyUsedIpQuota);
}

/** Renders the Community Hall modal counters, approved wall grid, and IP quota view. */
export function renderCommunityHallModalContent() {
  const items = Array.isArray(state.currentGoodDeeds.items) ? state.currentGoodDeeds.items : [];
  const totalCount = Math.max(items.length, Number(state.currentGoodDeeds.totalApprovedCount) || 0);

  // Update approved story counter pill and action dock badge
  if (dom.chApprovedCountPill) dom.chApprovedCountPill.textContent = `🖼️ ${totalCount} câu chuyện trên tường`;
  if (dom.communityHallDockBadge) {
    dom.communityHallDockBadge.classList.toggle('is-hidden', totalCount <= 0);
    if (totalCount > 0) {
      dom.communityHallDockBadge.textContent = totalCount > MAX_DOCK_BADGE_COUNT ? DOCK_BADGE_OVERFLOW_TEXT : String(totalCount);
    }
  }

  // Rebuild the 2D approved photo cards grid using safe DOM element creation
  if (dom.chWallGrid) {
    clearChildren(dom.chWallGrid);
    if (items.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'ch-wall-empty';
      emptyEl.textContent =
        '🌱 Bức Tường Việc Tốt đang chờ những tấm ảnh và câu chuyện đầu tiên của giáo dân! Hãy chia sẻ một việc tốt ở khung bên phải nhé.';
      dom.chWallGrid.appendChild(emptyEl);
    } else {
      items.forEach((item, idx) => dom.chWallGrid.appendChild(createGoodDeedWallCard(item, idx)));
    }
  }
  renderMyGoodDeedSubmissionState();
}

/** Updates both the 3D Community Hall photo frames and the 2D modal content. */
export function syncCommunityHallWallAndUi() {
  state.cathedral?.updateCommunityHallWall(state.currentGoodDeeds.items || []);
  renderCommunityHallModalContent();
}

/** Fetches the public Good Deeds state and caller IP quota from `/api/good-deeds/public`. */
export async function fetchGoodDeedsPublicState() {
  try {
    const res = await fetch('/api/good-deeds/public', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !data.ok) return;

    state.currentGoodDeeds = {
      items: Array.isArray(data.items) ? data.items : [],
      totalApprovedCount: Number(data.totalApprovedCount) || 0,
      maxStoryLength: Number(data.maxStoryLength) || MAX_STORY_LEN
    };
    state.myGoodDeedIpState = {
      canUpload: Boolean(data.canUpload),
      mySubmission: data.mySubmission || null,
      loaded: true
    };
    syncCommunityHallWallAndUi();
  } catch (_e) {
    // Ignore transient network errors when polling Good Deeds wall state
  }
}

/** Opens the Parish Community Hall modal and optionally highlights a specific 3D frame slot. */
export function openCommunityHallModal({ slotIndex = null } = {}) {
  if (!state.hasJoined || actions.guardBlockedWhileInConfessional?.() || !dom.communityHallModal) return;
  setGoodDeedFeedback('');
  if (dom.inpGoodDeedAuthor && !dom.inpGoodDeedAuthor.value.trim() && state.myProfile?.nickname) {
    dom.inpGoodDeedAuthor.value = state.myProfile.nickname;
  }
  syncCommunityHallWallAndUi();
  const items = state.currentGoodDeeds.items;
  if (Number.isFinite(slotIndex) && slotIndex >= 0 && Array.isArray(items) && items[slotIndex]) {
    showGoodDeedSpotlight(items[slotIndex], slotIndex);
  } else {
    hideGoodDeedSpotlight();
  }
  dom.communityHallModal.classList.remove('is-hidden');
  fetchGoodDeedsPublicState();
}

/** Closes the Parish Community Hall modal. */
export function closeCommunityHallModal() {
  dom.communityHallModal?.classList.add('is-hidden');
}

/** Teleports the local character inside the open entrance of the Parish Community Hall. */
export function handleVisitCommunityHall() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  closeCommunityHallModal();
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  char.standUpForFreeRoam();

  // Position the character inside the open entrance facing -X toward the 14.8m Good Deeds Wall
  const cfg = SACRED_SPOTS.COMMUNITY_HALL_VISIT;
  const halfJitter = cfg.jitter / 2;
  const hx = cfg.x;
  const hz = cfg.z + randomRange(-halfJitter, halfJitter);
  const hy = state.cathedral ? state.cathedral.getFloorElevationAt(hx, hz) : 0;

  // Apply position, rotation, and camera follow yaw
  char.group.position.set(hx, hy, hz);
  char.netTargetPos.set(hx, hy, hz);
  char.targetRotationY = cfg.rotY;
  char.group.rotation.y = cfg.rotY;
  state.camYaw = cfg.camYaw;
  state.camPitch = cfg.camPitch;
  state.cameraMode = 'follow';
  actions.updateCameraModeLabel?.();
  actions.emitLocalMoveImmediate?.();
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.(true);
  showCenterToast(
    '🏠 Bạn đang đứng trước Nhà Sinh Hoạt Giáo Xứ — Chạm vào Bức Tường Việc Tốt hoặc nhấn [E] để xem & đăng ảnh!'
  );
}

/** Renders a loaded Image element into a compressed JPEG Data URL via an offscreen canvas. */
function renderCompressedImageToDataUrl(img) {
  let w = img.naturalWidth || img.width || PHOTO_FALLBACK_W;
  let h = img.naturalHeight || img.height || PHOTO_FALLBACK_H;
  if (w > PHOTO_MAX_DIM || h > PHOTO_MAX_DIM) {
    const ratio = Math.min(PHOTO_MAX_DIM / w, PHOTO_MAX_DIM / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  ctx.fillStyle = PHOTO_BG_FILL;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return off.toDataURL('image/jpeg', PHOTO_JPEG_QUALITY);
}

/** Validates and compresses a user-selected image File into a JPEG Data URL. */
export function compressGoodDeedPhotoToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      return void reject(new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG hoặc WebP)'));
    }
    if (file.size > MAX_PHOTO_BYTES) return void reject(new Error(MAX_PHOTO_SIZE_ERR));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không đúng định dạng'));
      img.onload = () => resolve(renderCompressedImageToDataUrl(img));
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

/** Validates author, story, and image selection before uploading a Good Deed. */
function validateGoodDeedFormInputs() {
  if (!state.myGoodDeedIpState.canUpload) {
    setGoodDeedFeedback('Mỗi địa chỉ IP chỉ được gửi 1 lần duy nhất.', true);
    return null;
  }
  if (!state.selectedGoodDeedDataUrl) {
    setGoodDeedFeedback('Vui lòng chọn 1 tấm ảnh làm việc tốt trước khi gửi.', true);
    return null;
  }
  const authorName = (dom.inpGoodDeedAuthor ? dom.inpGoodDeedAuthor.value : '').trim();
  const story = (dom.inpGoodDeedStory ? dom.inpGoodDeedStory.value : '').trim();
  if (Array.from(authorName).length < MIN_AUTHOR_LEN) {
    setGoodDeedFeedback('Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).', true);
    return null;
  }
  const storyLen = Array.from(story).length;
  if (storyLen < MIN_STORY_LEN || storyLen > MAX_STORY_LEN) {
    setGoodDeedFeedback(STORY_LEN_ERR, true);
    return null;
  }
  return { authorName, story };
}

/** Processes the JSON response returned from `/api/good-deeds/upload`. */
function applyUploadedGoodDeedResponse(ok, data) {
  if (!ok || !data.ok) {
    if (data?.existing) {
      state.myGoodDeedIpState.canUpload = false;
      state.myGoodDeedIpState.mySubmission = data.existing;
      renderCommunityHallModalContent();
    }
    setGoodDeedFeedback(data?.error || 'Không thể gửi bài viết lúc này.', true);
    return;
  }
  state.myGoodDeedIpState.canUpload = false;
  state.myGoodDeedIpState.mySubmission = data.submission || null;
  actions.awardPlayerExp?.('GOOD_DEED_SHARE');
  renderCommunityHallModalContent();
  setGoodDeedFeedback(
    data.message ||
      '🌱 Đã gửi ảnh & câu chuyện việc tốt! Bài viết sẽ hiển thị trên tường Nhà Sinh Hoạt sau khi được Admin duyệt.',
    false
  );
  showCenterToast('🌱 Đã gửi ảnh Việc Tốt! Đang chờ Admin duyệt lên Tường Nhà Sinh Hoạt.');
}

/** Validates and submits a new Good Deed photo and short story to `/api/good-deeds/upload`. */
async function handleGoodDeedFormSubmit(e) {
  e.preventDefault();
  if (state.isUploadingGoodDeed) return;
  const validated = validateGoodDeedFormInputs();
  if (!validated) return;

  state.isUploadingGoodDeed = true;
  if (dom.btnSubmitGoodDeed) {
    dom.btnSubmitGoodDeed.disabled = true;
    dom.btnSubmitGoodDeed.textContent = '⏳ Đang tải ảnh lên...';
  }
  setGoodDeedFeedback('');

  try {
    const resp = await fetch('/api/good-deeds/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: state.myPlayerId || '',
        authorName: validated.authorName,
        story: validated.story,
        imageDataUrl: state.selectedGoodDeedDataUrl
      })
    });
    const data = await resp.json().catch(() => ({}));
    applyUploadedGoodDeedResponse(resp.ok, data);
  } catch (_err) {
    setGoodDeedFeedback('Lỗi kết nối mạng khi tải ảnh lên. Vui lòng thử lại.', true);
  } finally {
    state.isUploadingGoodDeed = false;
    if (dom.btnSubmitGoodDeed) {
      dom.btnSubmitGoodDeed.disabled = false;
      dom.btnSubmitGoodDeed.textContent = '🌱 Gửi Ảnh & Câu Chuyện (Chờ Admin Duyệt)';
    }
  }
}

/** Binds photo dropzone, file input, and story character counter listeners. */
function bindGoodDeedUploadInputs() {
  if (dom.goodDeedDropzone && dom.inpGoodDeedPhoto) {
    dom.goodDeedDropzone.addEventListener('click', () => dom.inpGoodDeedPhoto.click());
    dom.goodDeedDropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.inpGoodDeedPhoto.click();
      }
    });

    dom.inpGoodDeedPhoto.addEventListener('change', async () => {
      const file = dom.inpGoodDeedPhoto.files?.[0];
      if (!file) return;
      setGoodDeedFeedback('');
      try {
        const dataUrl = await compressGoodDeedPhotoToDataUrl(file);
        state.selectedGoodDeedDataUrl = dataUrl;
        if (dom.goodDeedPreviewImg) dom.goodDeedPreviewImg.src = dataUrl;
        dom.goodDeedDropzoneEmpty?.classList.add('is-hidden');
        dom.goodDeedPreviewWrap?.classList.remove('is-hidden');
      } catch (err) {
        state.selectedGoodDeedDataUrl = '';
        setGoodDeedFeedback(err.message || 'Không thể xử lý ảnh này', true);
      }
    });
  }
  if (dom.inpGoodDeedStory && dom.goodDeedCharCounter) {
    dom.inpGoodDeedStory.addEventListener('input', () => {
      const len = Array.from(dom.inpGoodDeedStory.value).length;
      dom.goodDeedCharCounter.textContent = `${len} / ${MAX_STORY_LEN} ký tự`;
    });
  }
}

/** Initializes Parish Community Hall modal listeners and registers actions. */
export function initCommunityHallUi() {
  Object.assign(actions, {
    openCommunityHallModal,
    closeCommunityHallModal,
    handleVisitCommunityHall,
    syncCommunityHallWallAndUi,
    fetchGoodDeedsPublicState
  });

  dom.btnActCommunityHall?.addEventListener('click', () => {
    const local = getLocalEntry();
    if (
      local &&
      !state.cathedral?.isNearCommunityHall(
        local.char.group.position.x,
        local.char.group.position.z,
        PROXIMITY_RADII.COMMUNITY_HALL_BUTTON
      )
    ) {
      handleVisitCommunityHall();
    }
    openCommunityHallModal();
  });

  dom.btnCloseCommunityHall?.addEventListener('click', closeCommunityHallModal);
  dom.communityHallModal?.addEventListener('click', (e) => {
    if (e.target === dom.communityHallModal) closeCommunityHallModal();
  });
  dom.btnWalkToCommunityHall?.addEventListener('click', handleVisitCommunityHall);
  dom.btnCloseChSpotlight?.addEventListener('click', hideGoodDeedSpotlight);
  bindGoodDeedUploadInputs();
  dom.goodDeedUploadForm?.addEventListener('submit', handleGoodDeedFormSubmit);
}
