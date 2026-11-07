/**
 * Parishioner Account Login, Registration, Post-Entry Prompt Modal,
 * and Cross-Device Account State Synchronization (`public/js/ui/user-auth-ui.js`).
 *
 * Implements:
 * 1. Entry Modal "Đã có tài khoản" login view (`#entry-login-box`).
 * 2. Post-Entry Registration / Dismissible Prompt (`#account-prompt-modal`) when a player
 *    enters the Cathedral with only a display name (can register username + password or close
 *    to continue playing without an account).
 * 3. Full account state hydration & debounced sync (`/api/user/me`, `/api/user/sync`) for
 *    avatar profile, pilgrimage quests, Rosary progress, and UI/audio preferences.
 *
 * @module public/js/ui/user-auth-ui
 */

import { STORAGE_KEYS, PROFILE_LIMITS } from '../config/web-config.js';
import { STARTER_QUESTS } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom, showCenterToast } from '../core/dom-registry.js';
import { writeStorageItem } from '../core/profile-storage.js';
import { getTodayRosaryStats } from './rosary-audio-helper.js';
import {
  renderBodyTypeChips,
  renderAccessoryChips,
  setFormGender,
  updateMyProfileBadge,
  completeEnterCathedral,
  setQueueViewActive,
  showEntryError
} from './entry-queue-modal.js';

const PROMPT_OPEN_DELAY_MS = 550;
const SYNC_DEBOUNCE_MS = 450;

let syncDebounceTimer = null;

/**
 * Collects the current client state payload (`profile`, `completedQuests`, `rosaryStats`, `prefs`)
 * to send during registration, login, or `/api/user/sync`.
 */
export function buildClientAccountStatePayload() {
  const rosary = getTodayRosaryStats();
  const totalBeads = Math.max(rosary.beads, Number(state.accountRosaryStats?.totalBeads) || 0);
  const totalDecades = Math.max(rosary.decades, Number(state.accountRosaryStats?.totalDecades) || 0);
  return {
    profile: { ...state.myProfile },
    completedQuests: Array.from(state.completedQuestsSet),
    rosaryStats: {
      date: rosary.date,
      beads: rosary.beads,
      decades: rosary.decades,
      totalBeads,
      totalDecades
    },
    prefs: {
      prayerFontScale: state.prayerFontScale,
      localMuted: state.localMuted,
      localVolPct: state.localVolPct,
      confessPrivateVoiceOn: state.confessPrivateVoiceOn,
      massCardCollapsed: state.massCardCollapsed,
      questCardCollapsed: state.questCardCollapsed,
      totalExp: state.myTotalExp,
      level: state.myLevel,
      pluckedWordCardId: state.pluckedSacredWordCardId || ''
    }
  };
}

/**
 * Applies a server user account's profile fields into `state.myProfile`, form state, and `localStorage`.
 */
function hydrateProfileFromAccount(prof, fallbackName = '') {
  if (!prof || typeof prof !== 'object') return;
  const resolvedNick = String(
    prof.nickname || state.myProfile.nickname || fallbackName || 'Giáo Dân'
  )
    .trim()
    .slice(0, PROFILE_LIMITS.MAX_NICKNAME_LEN);
  state.myProfile = {
    nickname: resolvedNick || 'Giáo Dân',
    gender: prof.gender === 'female' ? 'female' : 'male',
    outfitId: Number(prof.outfitId) || 0,
    bodyType: String(prof.bodyType || PROFILE_LIMITS.DEFAULT_BODY_TYPE),
    hairId: Number(prof.hairId) || 0,
    accessoryId: Number(prof.accessoryId) || 0
  };
  writeStorageItem(STORAGE_KEYS.PROFILE, JSON.stringify(state.myProfile));

  state.formBodyType = state.myProfile.bodyType;
  state.formHairId = state.myProfile.hairId;
  state.formAccessoryId = state.myProfile.accessoryId;
  state.formOutfitId = state.myProfile.outfitId;
  if (dom.inpNickname && !state.isEditingProfile) {
    dom.inpNickname.value = state.myProfile.nickname;
  }
  renderBodyTypeChips();
  renderAccessoryChips();
  setFormGender(state.myProfile.gender);
  updateMyProfileBadge();
}

/**
 * Applies a server user account's quests, Rosary stats, and preferences to local state.
 */
function hydrateProgressAndPrefsFromAccount(user) {
  if (Array.isArray(user.completedQuests)) {
    for (const qId of user.completedQuests) {
      if (STARTER_QUESTS.some((q) => q.id === qId)) {
        state.completedQuestsSet.add(qId);
      }
    }
    writeStorageItem(STORAGE_KEYS.STARTER_QUESTS, JSON.stringify(Array.from(state.completedQuestsSet)));
    actions.renderQuestTrackerUi?.();
  }

  if (user.rosaryStats && typeof user.rosaryStats === 'object') {
    const localRosary = getTodayRosaryStats();
    const accRosary = user.rosaryStats;
    const isSameDay = accRosary.date === localRosary.date;
    const mergedRosary = {
      date: localRosary.date,
      beads: isSameDay ? Math.max(localRosary.beads, Number(accRosary.beads) || 0) : localRosary.beads,
      decades: isSameDay ? Math.max(localRosary.decades, Number(accRosary.decades) || 0) : localRosary.decades,
      totalBeads: Math.max(
        Number(accRosary.totalBeads) || 0,
        Number(user.stats?.rosaryBeadsCount) || 0,
        localRosary.beads
      ),
      totalDecades: Math.max(Number(accRosary.totalDecades) || 0, localRosary.decades)
    };
    state.accountRosaryStats = mergedRosary;
    writeStorageItem(STORAGE_KEYS.ROSARY_STATS, JSON.stringify(mergedRosary));
  }

  const prefs = user.prefs;
  if (prefs && typeof prefs === 'object') {
    if (Number.isFinite(Number(prefs.prayerFontScale))) {
      state.prayerFontScale = Number(prefs.prayerFontScale);
      writeStorageItem(STORAGE_KEYS.PRAYER_FONT_SIZE, String(state.prayerFontScale));
    }
    if (typeof prefs.confessPrivateVoiceOn === 'boolean') {
      state.confessPrivateVoiceOn = prefs.confessPrivateVoiceOn;
      writeStorageItem(STORAGE_KEYS.CONFESS_VOICE, prefs.confessPrivateVoiceOn ? '1' : '0');
    }
    if (Number.isFinite(Number(prefs.totalExp)) && Number(prefs.totalExp) > 0) {
      actions.mergeAccountExpState?.(Number(prefs.totalExp));
    }
    if (typeof prefs.pluckedWordCardId === 'string' && prefs.pluckedWordCardId.trim()) {
      actions.restorePluckedSacredWordFromAccount?.(prefs.pluckedWordCardId.trim());
    }
  }
}

/**
 * Transitions the local 3D entity in `state.playersMap` from a guest `playerId` to the account `playerId`.
 */
function rebindLocalPlayerEntityId(newPlayerId) {
  if (!newPlayerId || !state.myPlayerId || state.myPlayerId === newPlayerId) {
    if (newPlayerId && !state.myPlayerId && state.hasJoined) state.myPlayerId = newPlayerId;
    return;
  }
  const oldPid = state.myPlayerId;
  const existingEntry = state.playersMap.get(oldPid);
  state.myPlayerId = newPlayerId;
  if (existingEntry && !state.playersMap.has(newPlayerId)) {
    state.playersMap.delete(oldPid);
    state.playersMap.set(newPlayerId, existingEntry);
  }
}

/**
 * Hydrates `state.currentUser` and all account-linked data from a server user object.
 */
export function applyAuthenticatedUserAccount(user, { updateProfile = true } = {}) {
  if (!user || !user.id) return;
  state.currentUser = user;
  if (user.playerId && state.hasJoined) {
    rebindLocalPlayerEntityId(user.playerId);
  }
  if (updateProfile && user.profile) {
    hydrateProfileFromAccount(user.profile, user.username);
  }
  hydrateProgressAndPrefsFromAccount(user);
  syncEntryAuthUi();
}

/**
 * Updates the Entry Modal's top auth bar (`#entry-guest-auth-bar` vs `#entry-user-auth-bar`).
 */
export function syncEntryAuthUi() {
  const isLogged = Boolean(state.currentUser && state.currentUser.username);
  const inQueue = Boolean(state.isWaitingInQueue);
  const inLoginBox = dom.entryLoginBoxEl && !dom.entryLoginBoxEl.classList.contains('is-hidden');

  dom.entryGuestAuthBarEl?.classList.toggle('is-hidden', isLogged || inQueue || inLoginBox);
  dom.entryUserAuthBarEl?.classList.toggle('is-hidden', !isLogged || inQueue);
  if (dom.entryUserNameEl && isLogged) {
    dom.entryUserNameEl.textContent = `@${state.currentUser.username}`;
  }
  if (dom.btnNextToAvatar) {
    dom.btnNextToAvatar.textContent =
      isLogged && !state.isEditingProfile
        ? '⛪ Bước Vào Nhà Thờ Ngay →'
        : '✨ Tiếp tục chọn nhân vật →';
  }
}

/**
 * Toggles the Entry Modal between the main character form and the Login form (`#entry-login-box`).
 */
export function setEntryLoginViewActive(active) {
  const showLogin = Boolean(active);
  dom.entryForm?.classList.toggle('is-hidden', showLogin);
  dom.entryLoginBoxEl?.classList.toggle('is-hidden', !showLogin);
  showEntryError('');
  setLoginBoxError('');
  syncEntryAuthUi();
  if (showLogin) {
    setTimeout(() => dom.inpLoginUsername?.focus(), 60);
  } else {
    setTimeout(() => dom.inpNickname?.focus(), 60);
  }
}

/**
 * Displays or clears an error message inside `#entry-login-box`.
 */
function setLoginBoxError(msg) {
  if (!dom.loginErrorEl) return;
  if (!msg) {
    dom.loginErrorEl.classList.add('is-hidden');
    dom.loginErrorEl.textContent = '';
    return;
  }
  dom.loginErrorEl.textContent = msg;
  dom.loginErrorEl.classList.remove('is-hidden');
}

/**
 * Displays or clears feedback inside `#account-prompt-modal`.
 */
function setPromptModalFeedback(msg, { isSuccess = false } = {}) {
  if (!dom.registerFeedbackEl) return;
  if (!msg) {
    dom.registerFeedbackEl.classList.add('is-hidden');
    dom.registerFeedbackEl.classList.remove('is-success');
    dom.registerFeedbackEl.textContent = '';
    return;
  }
  dom.registerFeedbackEl.textContent = msg;
  dom.registerFeedbackEl.classList.toggle('is-success', Boolean(isSuccess));
  dom.registerFeedbackEl.classList.remove('is-hidden');
}

/**
 * Configures the text and button labels of `#account-prompt-modal` for `'register'` or `'login'` mode.
 */
function applyAccountPromptModeUi(mode) {
  state.accountPromptMode = mode === 'login' ? 'login' : 'register';
  const isLogin = state.accountPromptMode === 'login';
  const nick = state.myProfile.nickname || 'Giáo Dân';

  if (dom.accountPromptNickPreviewEl) dom.accountPromptNickPreviewEl.textContent = nick;
  if (dom.accountPromptTitleEl) {
    dom.accountPromptTitleEl.textContent = isLogin
      ? 'ĐĂNG NHẬP TÀI KHOẢN'
      : 'ĐĂNG KÝ LƯU TÀI KHOẢN';
  }
  if (dom.accountPromptDescEl) {
    dom.accountPromptDescEl.textContent = isLogin
      ? 'Nhập Tên đăng nhập và Mật khẩu tài khoản đã có để đồng bộ nhân vật và toàn bộ dữ liệu của bạn.'
      : `Nhập Tên đăng nhập và Mật khẩu để lưu nhân vật "${nick}" cùng trang phục, nhiệm vụ, chuỗi Mân Côi cho những lần đăng nhập sau — hoặc tắt đi để tiếp tục chơi không cần tài khoản.`;
  }
  if (dom.btnSubmitRegister) {
    dom.btnSubmitRegister.textContent = isLogin
      ? '🔑 Đăng Nhập Tài Khoản'
      : '💾 Lưu Tài Khoản (Đăng Ký)';
  }
  if (dom.btnPromptSwitchMode) {
    dom.btnPromptSwitchMode.textContent = isLogin
      ? 'Chưa có tài khoản? Bấm vào đây để Đăng ký mới'
      : 'Đã có tài khoản? Bấm vào đây để Đăng nhập';
  }
  setPromptModalFeedback('');
}

/**
 * Opens `#account-prompt-modal` in `'register'` or `'login'` mode.
 */
export function openAccountPromptModal(mode = 'register') {
  applyAccountPromptModeUi(mode);
  if (dom.inpRegPassword) dom.inpRegPassword.value = '';
  dom.accountPromptModal?.classList.remove('is-hidden');
  setTimeout(() => dom.inpRegUsername?.focus(), 80);
}

/**
 * Closes `#account-prompt-modal` so the player can continue playing in the Cathedral.
 */
export function closeAccountPromptModal() {
  dom.accountPromptModal?.classList.add('is-hidden');
  setPromptModalFeedback('');
}

/**
 * Automatically shows the post-entry registration prompt once per session when a guest
 * enters the Cathedral with only a display name (`!state.currentUser`).
 */
export function maybeShowPostEntryAccountPrompt() {
  if (state.currentUser || state.hasShownAccountPrompt) return;
  state.hasShownAccountPrompt = true;
  setTimeout(() => {
    if (!state.hasJoined || state.currentUser) return;
    openAccountPromptModal('register');
  }, PROMPT_OPEN_DELAY_MS);
}

/**
 * Joins the 3D Cathedral immediately after logging in or restoring an authenticated account session,
 * bypassing the character selection modal completely.
 */
function joinCathedralAfterEntryLogin() {
  if (state.hasJoined) {
    dom.entryModal?.classList.add('is-hidden');
    state.isEditingProfile = false;
    return;
  }
  if (!state.socket) {
    setTimeout(() => joinCathedralAfterEntryLogin(), 80);
    return;
  }
  dom.entryModal?.classList.add('is-hidden');
  state.audio?.unlock().catch(() => {});
  if (dom.btnSubmitLogin) dom.btnSubmitLogin.disabled = true;

  const joinPayload = {
    token: state.clientToken,
    ...state.myProfile,
    nickname: String(state.myProfile.nickname || state.currentUser?.username || 'Giáo Dân').trim(),
    level: state.myLevel,
    exp: state.myTotalExp
  };

  state.socket.emit('player:join', joinPayload, (res) => {
    if (dom.btnSubmitLogin) dom.btnSubmitLogin.disabled = false;
    if (!res?.ok) {
      dom.entryModal?.classList.remove('is-hidden');
      setEntryLoginViewActive(false);
      showEntryError(res?.error || 'Không thể kết nối vào Nhà Thờ.');
      return;
    }
    if (res.queued) {
      actions.claimBrowserTabOwnership?.();
      state.myQueuePosition = res.position || 1;
      state.waitingQueueTotalCount = res.queueLength || 1;
      dom.entryModal?.classList.remove('is-hidden');
      setEntryLoginViewActive(false);
      setQueueViewActive(true);
      return;
    }
    setEntryLoginViewActive(false);
    completeEnterCathedral(res.player, {
      fromQueue: false,
      tookOverTab: Boolean(res.tookOverTab)
    });
  });
}

/**
 * Submits `POST /api/user/login` from `#entry-login-form` inside `#entry-modal`.
 */
async function handleEntryLoginSubmit(ev) {
  ev.preventDefault();
  const username = String(dom.inpLoginUsername?.value || '').trim();
  const password = String(dom.inpLoginPassword?.value || '');
  if (!username || !password) {
    setLoginBoxError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
    return;
  }
  setLoginBoxError('');
  if (dom.btnSubmitLogin) dom.btnSubmitLogin.disabled = true;

  try {
    const resp = await fetch('/api/user/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        password,
        guestPlayerId: state.myPlayerId || '',
        ...buildClientAccountStatePayload()
      })
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      setLoginBoxError(data.error || 'Đăng nhập không thành công.');
      return;
    }
    applyAuthenticatedUserAccount(data.user, { updateProfile: true });
    showCenterToast(`🔑 Xin chào @${data.user.username}! Đang vào Nhà Thờ với nhân vật của bạn...`);
    joinCathedralAfterEntryLogin();
  } catch (_err) {
    setLoginBoxError('Lỗi kết nối máy chủ khi đăng nhập, vui lòng thử lại.');
  } finally {
    if (dom.btnSubmitLogin) dom.btnSubmitLogin.disabled = false;
  }
}

/**
 * Submits `POST /api/user/register` or `POST /api/user/login` from `#account-prompt-modal`.
 */
async function handlePromptFormSubmit(ev) {
  ev.preventDefault();
  const username = String(dom.inpRegUsername?.value || '').trim();
  const password = String(dom.inpRegPassword?.value || '');
  if (!username || !password) {
    setPromptModalFeedback('Vui lòng nhập tên đăng nhập và mật khẩu.');
    return;
  }

  const isLogin = state.accountPromptMode === 'login';
  const endpoint = isLogin ? '/api/user/login' : '/api/user/register';
  setPromptModalFeedback('');
  if (dom.btnSubmitRegister) dom.btnSubmitRegister.disabled = true;

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        password,
        guestPlayerId: state.myPlayerId || '',
        ...buildClientAccountStatePayload()
      })
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      setPromptModalFeedback(data.error || 'Không thể xử lý tài khoản.');
      return;
    }
    applyAuthenticatedUserAccount(data.user, { updateProfile: isLogin });
    closeAccountPromptModal();
    showCenterToast(
      isLogin
        ? `🔑 Đã đăng nhập tài khoản @${data.user.username}!`
        : `🎉 Đã đăng ký tài khoản @${data.user.username}! Mọi tiến trình của bạn đã được lưu theo tài khoản.`
    );
  } catch (_err) {
    setPromptModalFeedback('Lỗi kết nối máy chủ, vui lòng thử lại.');
  } finally {
    if (dom.btnSubmitRegister) dom.btnSubmitRegister.disabled = false;
  }
}

/**
 * Logs out the current parishioner account via `POST /api/user/logout`.
 */
async function handleUserLogout() {
  try {
    await fetch('/api/user/logout', { method: 'POST' });
  } catch (_err) {
    // Ignore network error on logout
  }
  state.currentUser = null;
  syncEntryAuthUi();
  showCenterToast('👋 Đã đăng xuất tài khoản.');
}

/**
 * Debounced synchronization of client state (`profile`, `completedQuests`, `rosaryStats`, `prefs`)
 * to `POST /api/user/sync` whenever the user is logged into an account.
 */
export function scheduleSyncAccountState() {
  if (!state.currentUser) return;
  if (syncDebounceTimer) clearTimeout(syncDebounceTimer);
  syncDebounceTimer = setTimeout(async () => {
    syncDebounceTimer = null;
    if (!state.currentUser) return;
    try {
      const resp = await fetch('/api/user/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildClientAccountStatePayload())
      });
      const data = await resp.json();
      if (data?.ok && data.user) {
        state.currentUser = data.user;
      }
    } catch (_err) {
      // Ignore background sync error
    }
  }, SYNC_DEBOUNCE_MS);
}

/**
 * Fetches `/api/user/me` on startup to restore an existing parishioner session if present,
 * and automatically enters the Cathedral without showing character selection again.
 */
async function fetchCurrentAccountOnBoot() {
  try {
    const resp = await fetch('/api/user/me', { credentials: 'same-origin' });
    if (!resp.ok) return;
    const data = await resp.json();
    if (data?.ok && data.authenticated && data.user) {
      applyAuthenticatedUserAccount(data.user, { updateProfile: true });
      if (!state.hasJoined && !state.isEditingProfile) {
        joinCathedralAfterEntryLogin();
      }
    }
  } catch (_err) {
    // Ignore offline boot error
  }
}

/**
 * Initializes the Parishioner Account Login & Post-Entry Registration UI and registers actions.
 */
export function initUserAuthUi() {
  actions.syncEntryAuthUi = syncEntryAuthUi;
  actions.maybeShowPostEntryAccountPrompt = maybeShowPostEntryAccountPrompt;
  actions.openAccountPromptModal = openAccountPromptModal;
  actions.closeAccountPromptModal = closeAccountPromptModal;
  actions.syncAccountState = scheduleSyncAccountState;

  dom.btnSwitchToLogin?.addEventListener('click', () => {
    if (state.isEditingProfile && state.hasJoined) {
      dom.entryModal?.classList.add('is-hidden');
      state.isEditingProfile = false;
      openAccountPromptModal('register');
      return;
    }
    setEntryLoginViewActive(true);
  });

  dom.btnBackToEntry?.addEventListener('click', () => setEntryLoginViewActive(false));
  dom.entryLoginForm?.addEventListener('submit', handleEntryLoginSubmit);
  dom.btnEntryLogout?.addEventListener('click', handleUserLogout);

  dom.btnCloseAccountPrompt?.addEventListener('click', closeAccountPromptModal);
  dom.btnSkipRegister?.addEventListener('click', closeAccountPromptModal);
  dom.accountRegisterForm?.addEventListener('submit', handlePromptFormSubmit);
  dom.btnPromptSwitchMode?.addEventListener('click', () => {
    const nextMode = state.accountPromptMode === 'login' ? 'register' : 'login';
    applyAccountPromptModeUi(nextMode);
  });

  syncEntryAuthUi();
  fetchCurrentAccountOnBoot();
}
