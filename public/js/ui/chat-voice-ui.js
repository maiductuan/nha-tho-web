/**
 * Real-Time Multiplayer Fellowship Chat Panel, Quick Prayer Chips Popover,
 * and Votive Candle Intention Modal.
 *
 * Key responsibilities:
 * - Toggles the fellowship chat panel between expanded and minimized states,
 *   including mutual exclusion with the 2D Honor Boards on mobile viewports.
 * - Updates the live character counter and renders incoming chat, system, and
 *   votive candle intention messages in the scrollable feed.
 * - Sends chat messages and quick prayer chip messages via `player:chat`.
 * - Manages the Votive Candle Intention Modal (`openCandleModal`, `closeCandleModal`,
 *   `submitLightCandle`, `handleWalkToCandleStandAndOpen`) and `player:lightCandle`.
 *
 * @module public/js/ui/chat-voice-ui
 */

import { STORAGE_KEYS, PROFILE_LIMITS, UI_CONFIG } from '../config/web-config.js';
import { CANDLE_STAND_SPOTS, PROXIMITY_RADII, SACRED_PROMPT_TEXTS } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom, isMobileUiViewport, showCenterToast } from '../core/dom-registry.js';
import { createRandomIdToken, writeStorageItem } from '../core/profile-storage.js';
import { getLocalEntry } from '../core/remote-players.js';

const MAX_CHAT_CHARS = PROFILE_LIMITS.MAX_CHAT_CHARS || 180;
const MAX_DOM_CHAT_MESSAGES = UI_CONFIG.MAX_DOM_CHAT_MESSAGES || 120;
const CANDLE_FOCUS_DELAY_MS = 50;

/**
 * Expands or minimizes the bottom-left Fellowship Chat panel.
 *
 * @param {boolean} minimized - Whether to minimize the chat panel
 */
export function setChatMinimized(minimized) {
  state.isChatMinimized = Boolean(minimized);
  document.body.classList.toggle('is-chat-minimized', state.isChatMinimized);
  dom.btnChatFab?.classList.toggle('is-active', state.hasJoined && !state.isChatMinimized);
  if (!state.hasJoined) return;

  if (!state.isChatMinimized && isMobileUiViewport()) {
    // Mutual exclusion on mobile: opening Chat collapses any open 2D Honor Board
    state.honorLeftCollapsed = true;
    state.honorRightCollapsed = true;
    actions.syncHonorBoardsVisibility?.();
  }

  dom.chatPanel?.classList.toggle('is-hidden', state.isChatMinimized);
  actions.updateTouchJoystickVisibility?.();

  if (!state.isChatMinimized) {
    state.unreadChatCount = 0;
    dom.chatUnreadBadge?.classList.add('is-hidden');
    if (dom.chatMessagesEl) {
      dom.chatMessagesEl.scrollTop = dom.chatMessagesEl.scrollHeight;
    }
  }
}

/**
 * Updates the character counter label next to the chat input box.
 */
export function updateChatCharCounter() {
  if (!dom.chatCharCountEl || !dom.chatInput) return;
  const len = Array.from(String(dom.chatInput.value || '')).length;
  dom.chatCharCountEl.textContent = `${Math.min(MAX_CHAT_CHARS, len)}/${MAX_CHAT_CHARS}`;
}

/**
 * Formats a Date or timestamp into `HH:MM` for chat message headers.
 *
 * @param {string|number|Date} value - Timestamp to format
 * @returns {string} Formatted `HH:MM` string
 */
function formatChatHourMinute(value) {
  const d = new Date(value || Date.now());
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * Builds the DOM row element for a single chat, candle, or system message.
 *
 * @param {object} chatObj - Chat message payload
 * @param {boolean} isMine - Whether the message belongs to the local player
 * @returns {HTMLElement} Constructed chat message row element
 */
function createChatMessageElement(chatObj, isMine) {
  const msgType = chatObj.msgType || 'chat';
  const row = document.createElement('div');
  row.dataset.chatId = String(chatObj.id || '');
  row.className = 'chat-msg';
  if (isMine) row.classList.add('is-mine');
  if (msgType === 'candle') row.classList.add('is-candle');
  if (msgType === 'system') row.classList.add('is-system');

  const meta = document.createElement('div');
  meta.className = 'chat-msg-meta';

  const sender = document.createElement('span');
  sender.className = 'chat-sender';
  if (msgType === 'system') {
    sender.textContent = `⛪ ${chatObj.nickname}`;
  } else {
    const resolvedLv = isMine
      ? Math.max(1, Number(state.myLevel) || Number(chatObj.level) || 1)
      : Math.max(
          1,
          Number(chatObj.level) ||
            Number(state.playersMap.get(chatObj.playerId)?.char?.level) ||
            1
        );
    const badgeEl = actions.createGunnyLevelBadgeNode?.(resolvedLv, {
      showLvText: true,
      compact: true
    });
    if (badgeEl) sender.appendChild(badgeEl);
    const nameText = document.createElement('span');
    nameText.textContent = `${chatObj.nickname}${isMine ? ' (Bạn)' : ''}`;
    sender.appendChild(nameText);
  }

  const timeEl = document.createElement('span');
  timeEl.className = 'chat-time';
  timeEl.textContent = formatChatHourMinute(chatObj.createdAt);
  meta.append(sender, timeEl);

  const textEl = document.createElement('div');
  textEl.className = 'chat-text';
  textEl.textContent = chatObj.message;

  row.append(meta, textEl);
  return row;
}

/**
 * Appends a chat, candle, or system message row to the Fellowship Chat DOM container.
 *
 * @param {object} chatObj - Chat message payload
 * @param {object} [options] - Playback and unread counter options
 */
export function appendChatMessageUI(chatObj, { playSound = false, countUnread = true } = {}) {
  if (!chatObj || !chatObj.message || !dom.chatMessagesEl) return;

  const isMine = Boolean(state.myPlayerId && chatObj.playerId === state.myPlayerId);
  const row = createChatMessageElement(chatObj, isMine);
  dom.chatMessagesEl.appendChild(row);

  while (dom.chatMessagesEl.children.length > MAX_DOM_CHAT_MESSAGES) {
    dom.chatMessagesEl.removeChild(dom.chatMessagesEl.firstChild);
  }
  dom.chatMessagesEl.scrollTop = dom.chatMessagesEl.scrollHeight;

  if (countUnread && state.hasJoined && state.isChatMinimized && !isMine) {
    state.unreadChatCount += 1;
    if (dom.chatUnreadBadge) {
      dom.chatUnreadBadge.textContent = String(state.unreadChatCount);
      dom.chatUnreadBadge.classList.remove('is-hidden');
    }
  }
  if (playSound && !document.hidden) {
    state.audio?.playSoftCommentTick();
  }
}

/**
 * Emits a chat message to the server and completes the `chat` onboarding quest.
 *
 * @param {string} text - Raw chat text to send
 */
export function sendChatMessage(text) {
  const clean = String(text || '').trim();
  if (!clean || !state.hasJoined) return;
  state.audio?.unlock().catch(() => {
    // Ignore audio unlock error on chat send
  });

  state.socket?.emit('player:chat', { message: clean }, (res) => {
    if (res && !res.ok && res.error) {
      showCenterToast(res.error);
      return;
    }
    actions.completeStarterQuest?.('chat');
  });
}

/**
 * Opens the votive candle prayer intention modal.
 */
export function openCandleModal() {
  if (!state.hasJoined || actions.guardBlockedWhileInConfessional?.()) return;
  if (dom.inpCandlePrayer) dom.inpCandlePrayer.value = '';
  dom.candleModal?.classList.remove('is-hidden');
  setTimeout(() => dom.inpCandlePrayer?.focus(), CANDLE_FOCUS_DELAY_MS);
}

/**
 * Closes the votive candle prayer intention modal.
 */
export function closeCandleModal() {
  dom.candleModal?.classList.add('is-hidden');
}

/**
 * Submits a votive candle lighting request to the server.
 */
export function submitLightCandle() {
  const prayer = (dom.inpCandlePrayer ? dom.inpCandlePrayer.value : '').trim();
  closeCandleModal();
  state.audio?.unlock().catch(() => {
    // Ignore audio unlock error on candle submit
  });
  state.socket?.emit('player:lightCandle', { prayer }, (res) => {
    if (res && !res.ok && res.error) {
      showCenterToast(res.error);
      return;
    }
    actions.completeStarterQuest?.('light_candle');
    actions.awardPlayerExp?.('LIGHT_VOTIVE_CANDLE');
  });
}

/**
 * Walks the local character to the nearest votive candle stand and opens the candle modal.
 */
export function handleWalkToCandleStandAndOpen() {
  if (actions.guardBlockedWhileInConfessional?.()) return;
  const local = getLocalEntry();
  if (!local) return;
  const char = local.char;
  const px = char.group.position.x;
  const pz = char.group.position.z;
  if (state.cathedral?.isNearCandleStand(px, pz, PROXIMITY_RADII.CANDLE_STAND_QUEST)) {
    openCandleModal();
    return;
  }
  let bestSpot = CANDLE_STAND_SPOTS[0];
  let bestDist = Infinity;
  for (const sp of CANDLE_STAND_SPOTS) {
    const d = Math.hypot(px - sp.x, pz - sp.z);
    if (d < bestDist) {
      bestDist = d;
      bestSpot = sp;
    }
  }
  actions.walkLocalCharacterTo?.(
    bestSpot.x,
    bestSpot.z,
    () => {
      char.targetRotationY = bestSpot.rotY;
      char.group.rotation.y = bestSpot.rotY;
      state.camYaw = bestSpot.camYaw;
      actions.emitLocalMoveImmediate?.();
      actions.updateActionBarButtons?.();
      actions.updateProximityPrompt?.(true);
      openCandleModal();
    },
    { walkToast: SACRED_PROMPT_TEXTS.CANDLE_WALK_TOAST }
  );
}

/**
 * Synchronizes voice toggle button states and speaking highlights across confessional transcript turns.
 */
export function syncConfessionalSpeechHighlights() {
  const speaking = Boolean(state.audio?.isConfessSpeaking);
  const activeId = speaking && state.audio?.activeConfessTurnId ? String(state.audio.activeConfessTurnId) : '';
  const voiceOn = state.confessPrivateVoiceOn;

  if (dom.btnConfessVoiceToggle) {
    dom.btnConfessVoiceToggle.classList.toggle('is-muted', !voiceOn);
    dom.btnConfessVoiceToggle.classList.toggle('is-speaking', voiceOn && speaking);
    dom.btnConfessVoiceToggle.textContent = !voiceOn
      ? '🔇 Giọng Cha: Tắt'
      : speaking
        ? '🔊 Đang đọc (Chỉ bạn nghe)'
        : '🔊 Giọng Cha: Bật';
  }
  if (dom.btnListenPenance) {
    const isPreviewSpeaking = speaking && activeId === 'penance_preview';
    dom.btnListenPenance.textContent = isPreviewSpeaking ? '⏹ Dừng đọc Kinh' : '🔊 Nghe đọc Kinh';
  }
  if (!dom.confessMessagesEl) return;
  dom.confessMessagesEl.querySelectorAll('.confess-turn').forEach((row) => {
    const isRowSpeaking = Boolean(speaking && activeId && (row.dataset.turnId || '') === activeId);
    row.classList.toggle('is-speaking', isRowSpeaking);
    const btn = row.querySelector('.confess-turn-speak-btn');
    if (btn) {
      btn.classList.toggle('is-speaking', isRowSpeaking);
      btn.textContent = isRowSpeaking ? '⏹ Đang đọc...' : '🔊 Nghe';
    }
  });
}

/** Unmutes global client audio if the user explicitly clicks a private confessional listen button. */
export function ensureGlobalAudioUnmutedForExplicitVoiceClick() {
  if (!state.localMuted && state.localVolPct > 0) return;
  state.localMuted = false;
  if (state.localVolPct <= 0) state.localVolPct = UI_CONFIG.DEFAULT_VOL_PCT;
  writeStorageItem(STORAGE_KEYS.LOCAL_MUTE, '0');
  writeStorageItem(STORAGE_KEYS.LOCAL_VOL, String(state.localVolPct));
  actions.renderLocalAudioButton?.();
  state.audio?.applySettings({ localMuted: false, localMasterVolume: state.localVolPct / 100 });
}

/** Speaks one or more private confessional dialogue turns through the audio engine. */
export function speakPrivateConfessionalTurns(turns = [], { forceUnmute = false } = {}) {
  if (!Array.isArray(turns) || turns.length === 0 || state.myConfessionalStatus !== 'active') return;
  if (forceUnmute) {
    ensureGlobalAudioUnmutedForExplicitVoiceClick();
    if (!state.confessPrivateVoiceOn) {
      state.confessPrivateVoiceOn = true;
      writeStorageItem(STORAGE_KEYS.CONFESS_VOICE, '1');
      state.audio?.setConfessionalVoiceEnabled(true);
    }
  }
  if (!state.confessPrivateVoiceOn || state.localMuted) return;
  const lastTurn = turns[turns.length - 1];
  if (lastTurn?.id) state.lastSpokenConfessTurnId = String(lastTurn.id);
  state.audio?.setInConfessionalBooth(true);
  state.audio?.speakConfessionalSequence(turns).catch(() => {
    // Ignore speech synthesis interruption
  });
}

/** Resumes speaking the latest priest or prayer turn after the user unmutes audio. */
export function resumeConfessionalVoiceAfterUnmuteIfNeeded() {
  const transcript = state.activeConfessionSession?.transcript;
  if (
    state.myConfessionalStatus !== 'active' ||
    !state.confessPrivateVoiceOn ||
    state.localMuted ||
    state.audio?.isConfessSpeaking ||
    !Array.isArray(transcript)
  ) {
    return;
  }
  const latestSpoken = [...transcript].reverse().find((t) => t && (t.sender === 'priest' || t.isPrayer));
  if (latestSpoken && String(latestSpoken.id || '') !== state.lastSpokenConfessTurnId) {
    speakPrivateConfessionalTurns([latestSpoken]);
  }
}

/** Automatically speaks the initial priest greeting once per confession session. */
export function maybeSpeakInitialPriestGreeting(session) {
  if (!session || session.hasConfessed || !session.sessionKey) return;
  if (state.lastSpokenGreetingSessionKey === session.sessionKey) return;
  if (state.localMuted || !state.confessPrivateVoiceOn) return;
  const firstPriestTurn = Array.isArray(session.transcript)
    ? session.transcript.find((t) => t && t.sender === 'priest')
    : null;
  if (!firstPriestTurn) return;
  state.lastSpokenGreetingSessionKey = session.sessionKey;
  speakPrivateConfessionalTurns([firstPriestTurn]);
}

/** Creates the private "🔊 Nghe" button for a priest or prayer transcript turn. */
function createTurnSpeakButton(turn, turnId, isPriest) {
  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'confess-turn-speak-btn';
  speakBtn.title = 'Nghe đọc thành tiếng (100% riêng tư chỉ mình bạn nghe)';
  speakBtn.textContent = '🔊 Nghe';
  speakBtn.addEventListener('click', () => {
    if (state.audio?.isConfessSpeaking && state.audio.activeConfessTurnId === turnId) {
      state.audio.stopConfessionalSpeech();
      return;
    }
    const fallbackRole = isPriest
      ? 'priest'
      : state.myProfile.gender === 'female'
        ? 'penitent_female'
        : 'penitent_male';
    speakPrivateConfessionalTurns([{ ...turn, id: turnId, voiceRole: turn.voiceRole || fallbackRole }], {
      forceUnmute: true
    });
  });
  return speakBtn;
}

/** Appends a single dialogue turn card to the Confessional Modal transcript container. */
export function appendConfessionalTurnUI(turn) {
  if (!dom.confessMessagesEl || !turn || !turn.text) return;
  const div = document.createElement('div');
  const isPriest = turn.sender === 'priest';
  const turnId = String(turn.id || createRandomIdToken('t'));
  div.dataset.turnId = turnId;
  div.className =
    `confess-turn ${isPriest ? 'is-priest' : 'is-penitent'}` +
    `${turn.isAbsolution ? ' is-absolution' : ''}${turn.isPrayer ? ' is-prayer' : ''}`;

  const headerEl = document.createElement('div');
  headerEl.className = 'confess-turn-header';
  const senderEl = document.createElement('div');
  senderEl.className = 'confess-turn-sender';
  senderEl.textContent = turn.senderLabel || (isPriest ? '✟ Cha Giải Tội' : '🙏 Con (100% Ẩn danh)');
  headerEl.appendChild(senderEl);

  if (isPriest || turn.isPrayer) headerEl.appendChild(createTurnSpeakButton(turn, turnId, isPriest));
  const bodyEl = document.createElement('div');
  bodyEl.textContent = turn.text;

  div.append(headerEl, bodyEl);
  dom.confessMessagesEl.appendChild(div);
  dom.confessMessagesEl.scrollTop = dom.confessMessagesEl.scrollHeight;
  syncConfessionalSpeechHighlights();
}

/** Handles toggling the private priest voice on/off inside the Confessional Modal. */
export function handleConfessVoiceToggleClick() {
  state.confessPrivateVoiceOn = !state.confessPrivateVoiceOn;
  writeStorageItem(STORAGE_KEYS.CONFESS_VOICE, state.confessPrivateVoiceOn ? '1' : '0');
  if (state.confessPrivateVoiceOn) ensureGlobalAudioUnmutedForExplicitVoiceClick();
  state.audio?.setConfessionalVoiceEnabled(state.confessPrivateVoiceOn);
  syncConfessionalSpeechHighlights();
  const transcript = state.activeConfessionSession?.transcript;
  if (state.confessPrivateVoiceOn && Array.isArray(transcript)) {
    const latestSpoken = [...transcript].reverse().find((t) => t && (t.sender === 'priest' || t.isPrayer));
    if (latestSpoken) speakPrivateConfessionalTurns([latestSpoken], { forceUnmute: true });
  }
}

/** Handles clicking the "Nghe đọc Kinh" button on the Penance card. */
export function handleListenPenanceClick() {
  const penance = state.activeConfessionSession?.penance;
  if (state.myConfessionalStatus !== 'active' || !penance) return;
  if (state.audio?.isConfessSpeaking && state.audio.activeConfessTurnId === 'penance_preview') {
    return void state.audio.stopConfessionalSpeech();
  }
  const role = state.myProfile.gender === 'female' ? 'penitent_female' : 'penitent_male';
  speakPrivateConfessionalTurns(
    [{ id: 'penance_preview', sender: 'penitent', isPrayer: true, voiceRole: role, text: penance.prayerText, spokenText: penance.prayerText }],
    { forceUnmute: true }
  );
}

/**
 * Binds DOM event listeners for the votive candle intention modal.
 */
function bindCandleModalControls() {
  dom.btnActCandle?.addEventListener('click', openCandleModal);
  dom.btnCandleCancel?.addEventListener('click', closeCandleModal);
  dom.btnCandleConfirm?.addEventListener('click', submitLightCandle);
  dom.inpCandlePrayer?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitLightCandle();
    } else if (e.key === 'Escape') {
      closeCandleModal();
    }
  });
}

/**
 * Switches the chat filter between 'people' (user chat only) and 'all'.
 * @param {'people'|'all'} mode
 */
function switchChatFilter(mode) {
  if (!dom.chatMessagesEl) return;
  dom.chatMessagesEl.dataset.filter = mode;
  dom.btnChatTabPeople?.classList.toggle('is-active', mode === 'people');
  dom.btnChatTabAll?.classList.toggle('is-active', mode === 'all');
  dom.chatMessagesEl.scrollTop = dom.chatMessagesEl.scrollHeight;
}

/**
 * Initializes the fellowship chat UI, quick prayer chips, and votive candle modal listeners.
 */
export function initChatVoiceUi() {
  Object.assign(actions, {
    setChatMinimized,
    updateChatCharCounter,
    appendChatMessageUI,
    sendChatMessage,
    openCandleModal,
    closeCandleModal,
    submitLightCandle,
    handleWalkToCandleStandAndOpen
  });

  dom.btnChatMinimize?.addEventListener('click', () => setChatMinimized(true));
  dom.btnChatFab?.addEventListener('click', () => setChatMinimized(!state.isChatMinimized));
  dom.chatInput?.addEventListener('input', updateChatCharCounter);

  // Chat filter tabs: "Trò chuyện" (people-only) vs "Tất cả"
  dom.btnChatTabPeople?.addEventListener('click', () => switchChatFilter('people'));
  dom.btnChatTabAll?.addEventListener('click', () => switchChatFilter('all'));

  if (dom.btnQuickPrayerToggle && dom.quickPrayersPopover) {
    dom.btnQuickPrayerToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const nowHidden = dom.quickPrayersPopover.classList.toggle('is-hidden');
      dom.btnQuickPrayerToggle.classList.toggle('is-active', !nowHidden);
    });
  }

  dom.chatForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (dom.chatInput ? dom.chatInput.value : '').trim();
    if (!val) return;
    sendChatMessage(val);
    if (dom.chatInput) dom.chatInput.value = '';
    updateChatCharCounter();
  });

  document.querySelectorAll('.qp-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const msg = chip.getAttribute('data-msg');
      if (msg) sendChatMessage(msg);
      dom.quickPrayersPopover?.classList.add('is-hidden');
      dom.btnQuickPrayerToggle?.classList.remove('is-active');
    });
  });

  bindCandleModalControls();
}
