/**
 * Socket.IO Real-Time Multiplayer Client & Authoritative Room State Synchronization.
 *
 * Key responsibilities:
 * - Initializes the Socket.IO client (`state.socket`) and binds all real-time multiplayer,
 *   liturgical Mass, confessional queue, votive candle, chat, donation, and Good Deeds events.
 * - Applies authoritative room snapshots (`applyRoomSnapshot`) on initial connection and
 *   background tab wake resynchronization.
 * - Automatically restores the local parishioner character or FIFO queue position after
 *   brief mobile/Wi-Fi network drops (`connect` handler).
 *
 * Architectural notes:
 * - Delegates local seat/kneeler resolution (`handleLocalSeatResolved`), remote movement packet
 *   application (`applyRemoteMovePacket`), and active character reconnect (`handleReconnectWhileJoined`)
 *   to `../core/player-physics.js`.
 * - Each socket event callback is decomposed into a focused handler to keep cyclomatic
 *   complexity low and maintainability high.
 *
 * @module public/js/ui/socket-client
 */

import { UI_CONFIG, UI_MESSAGES } from '../config/web-config.js';
import { SACRED_SPOTS } from '../config/web-quests-config.js';
import { state, actions } from '../core/app-state.js';
import { dom, clearChildren, isConfessionalModalOpen, isDonateModalOpen, showCenterToast } from '../core/dom-registry.js';
import { formatVndDisplay } from '../core/profile-storage.js';
import {
  clearEntrySpeechBubble, createOrUpdatePlayerEntity, getLocalEntry,
  refreshKneelerFloorHalos, removePlayerEntity
} from '../core/remote-players.js';
import {
  applyRemoteMovePacket, emitLocalMoveImmediate, handleLocalSeatResolved, handleReconnectWhileJoined
} from '../core/player-physics.js';

export { applyRemoteMovePacket };

const CONFESS_TURN_STARTED_TOAST =
  '🕯️ Đã đến lượt con! Mời con bước vào Bục Xưng Tội (Tối đa 5 phút • 100% Ẩn danh)';
const CONFESS_EXPIRED_TOAST =
  '⏱️ Đã hết 5 phút xưng tội! Hệ thống tự động đưa bạn rời Bục Xưng Tội để nhường lượt cho người tiếp theo.';

const recentJoinToastByPlayer = new Map();

/** Synchronizes room capacity counters, playlist, settings, and votive candles from a snapshot. */
function syncRoomSnapshotCountsAndCandles(snapshot) {
  if (Number.isFinite(snapshot.realOnlineCount)) state.realOnlinePlayersCount = snapshot.realOnlineCount;
  if (Number.isFinite(snapshot.maxRealPlayers) && snapshot.maxRealPlayers >= 1) {
    state.maxRealPlayersLimit = snapshot.maxRealPlayers;
  }
  if (Number.isFinite(snapshot.waitingQueueCount)) state.waitingQueueTotalCount = snapshot.waitingQueueCount;
  if (Array.isArray(snapshot.musicPlaylist)) state.audio?.setPlaylist(snapshot.musicPlaylist);
  actions.applySettingsToClient?.(snapshot.settings);

  state.cathedral?.resetVotiveCandles();
  if (!Array.isArray(snapshot.candles)) return;
  let litCount = 0;
  snapshot.candles.forEach((c) => {
    if (c) {
      state.cathedral?.igniteVotiveCandle(c.index);
      litCount++;
    }
  });
  state.totalCandlesLitCount = Math.max(litCount, snapshot.totalCandlesLit || litCount);
}

/** Synchronizes online player entities from a room snapshot and prunes departed entities. */
function syncRoomSnapshotPlayers(players, isTabResync) {
  const incomingIds = new Set();
  if (Array.isArray(players)) {
    state.onlineDirectory = players;
    players.forEach((p) => {
      incomingIds.add(p.playerId);
      const entry = createOrUpdatePlayerEntity(p);
      if (isTabResync && entry && !entry.char.isLocal) entry.char.snapToTargetImmediate();
    });
  }
  for (const [pid, entry] of Array.from(state.playersMap.entries())) {
    if (pid !== state.myPlayerId && (!incomingIds.has(pid) || entry.char.isExiting)) {
      removePlayerEntity(pid, { walkOut: false });
    }
  }
  refreshKneelerFloorHalos();
  actions.renderOnlineHeaderAndPopover?.();
}

/** Synchronizes recent fellowship chat history from a room snapshot. */
function syncRoomSnapshotChat(recentChats, isTabResync) {
  if (!Array.isArray(recentChats) || !dom.chatMessagesEl) return;
  const knownIds = new Set();
  if (isTabResync) {
    dom.chatMessagesEl.querySelectorAll('[data-chat-id]').forEach((el) => {
      if (el.dataset.chatId) knownIds.add(el.dataset.chatId);
    });
  }
  clearChildren(dom.chatMessagesEl);
  recentChats.forEach((c) => {
    const cid = String(c.id || '');
    const countUnread = Boolean(isTabResync && knownIds.size > 0 && cid && !knownIds.has(cid));
    actions.appendChatMessageUI?.(c, { playSound: false, countUnread });
  });
}

/** Synchronizes Honor Boards, Community Hall Good Deeds, Holy Mass, and Confessional state. */
function syncRoomSnapshotBoardsAndConfessional(snapshot, isTabResync) {
  if (snapshot.donations) {
    const d = snapshot.donations;
    state.currentDonations = {
      topDonations: Array.isArray(d.topDonations) ? d.topDonations : [],
      recentDonations: Array.isArray(d.recentDonations) ? d.recentDonations : [],
      totalApprovedCount: Number(d.totalApprovedCount) || 0,
      totalApprovedAmount: Number(d.totalApprovedAmount) || 0
    };
  }
  actions.renderHonorBoards?.();

  if (snapshot.goodDeeds) {
    const g = snapshot.goodDeeds;
    state.currentGoodDeeds = {
      items: Array.isArray(g.items) ? g.items : [],
      totalApprovedCount: Number(g.totalApprovedCount) || 0,
      maxStoryLength: Number(g.maxStoryLength) || UI_CONFIG.GOOD_DEED_MAX_STORY_LEN
    };
  }
  actions.syncCommunityHallWallAndUi?.();

  if (snapshot.mass) {
    actions.applyMassStateUpdate?.(snapshot.mass, { instant: true, preserveActiveStepAudio: isTabResync });
  }
  if (snapshot.confessional) applyPublicConfessionalState(snapshot.confessional);
}

/**
 * Applies an authoritative room snapshot (`church:init` or `player:syncState`).
 *
 * @param {Object} [snapshot] - Authoritative room snapshot payload
 * @param {Object} [options]
 * @param {boolean} [options.isTabResync=false] - True when resynchronizing after tab wake
 */
export function applyRoomSnapshot(snapshot = {}, { isTabResync = false } = {}) {
  if (!snapshot || typeof snapshot !== 'object') return;
  syncRoomSnapshotCountsAndCandles(snapshot);
  syncRoomSnapshotPlayers(snapshot.players, isTabResync);
  syncRoomSnapshotChat(snapshot.recentChats, isTabResync);
  syncRoomSnapshotBoardsAndConfessional(snapshot, isTabResync);
  if (snapshot.rosaryLeaderboard) { state.rosaryLeaderboard = snapshot.rosaryLeaderboard; }
  if (Array.isArray(snapshot.wishStars)) { actions.syncInitialWishStars?.(snapshot.wishStars); }
  if (Number.isFinite(Number(snapshot.wordDrawsCount))) { actions.syncWordDrawsCount?.(snapshot.wordDrawsCount); }
}

/**
 * Builds the `player:join` profile payload for socket connection or reconnection.
 * @returns {Object} Parishioner profile join payload
 */
function buildJoinProfilePayload() {
  const p = state.myProfile;
  return { token: state.clientToken, nickname: p.nickname, gender: p.gender, outfitId: p.outfitId, bodyType: p.bodyType, hairId: p.hairId, accessoryId: p.accessoryId };
}

/**
 * Reclaims the player's FIFO waiting queue spot after a brief mobile/Wi-Fi socket drop.
 */
function handleReconnectWhileQueued() {
  state.socket?.emit('player:join', buildJoinProfilePayload(), (res) => {
    if (!res || !res.ok) return;
    if (res.queued) {
      state.myQueuePosition = res.position || 1;
      state.waitingQueueTotalCount = res.queueLength || 1;
      if (Number.isFinite(res.realOnlineCount)) state.realOnlinePlayersCount = res.realOnlineCount;
      if (Number.isFinite(res.maxRealPlayers)) state.maxRealPlayersLimit = res.maxRealPlayers;
      actions.setQueueViewActive?.(true);
    } else if (res.player) actions.completeEnterCathedral?.(res.player, { fromQueue: true });
  });
}

/** Updates public Confessional Booth busy/queue state from a server broadcast or snapshot. */
function applyPublicConfessionalState(st = {}) {
  state.publicConfessionalState = {
    busy: Boolean(st.busy),
    massActive: typeof st.massActive === 'boolean' ? st.massActive : Boolean(state.currentMassState?.active),
    queueCount: Math.max(0, Number(st.queueCount) || 0),
    maxDurationMs: Number(st.maxDurationMs) || UI_CONFIG.CONFESS_MAX_DURATION_MS
  };
  state.publicBoothDeadlinePerf =
    state.publicConfessionalState.busy && Number.isFinite(Number(st.activeRemainingMs))
      ? performance.now() + Math.max(0, Number(st.activeRemainingMs))
      : 0;
  actions.sync3dConfessionalBoothState?.();
  actions.updateActionBarButtons?.();
  actions.updateProximityPrompt?.();
  actions.updateConfessionalCountdownUi?.();
  if (isConfessionalModalOpen() && state.myConfessionalStatus === 'active' && dom.confessOutsideWaitersEl) {
    const waitCnt = state.publicConfessionalState.queueCount;
    dom.confessOutsideWaitersEl.textContent =
      waitCnt > 0 ? `⏳ Bên ngoài chờ: ${waitCnt} người` : '🟢 Bên ngoài chưa có người chờ';
  }
}

/** Handles `confessional:ticket` when the player is placed or updated in the queue. */
function applyConfessionalQueuedTicket(tk) {
  state.myConfessionalStatus = 'queued';
  state.myConfessQueuePos = tk.position || 1;
  state.myConfessQueueTotal = tk.queueCount || 1;
  const local = getLocalEntry();
  if (local && tk.queueSpot) {
    local.char.standInConfessionalQueue(tk.queueSpot);
    emitLocalMoveImmediate();
  }
  if (isConfessionalModalOpen()) actions.renderConfessionalModalView?.();
  else actions.syncConfessQueueFloatingPill?.();
  actions.updateActionBarButtons?.();
}

/** Handles `confessional:ticket` updates for queue position, active session, or idle release. */
function handleConfessionalTicket(tk = {}) {
  if (tk.status === 'queued') return void applyConfessionalQueuedTicket(tk);
  if (tk.status === 'active') {
    state.myConfessionalStatus = 'active';
    if (tk.session) actions.setActiveConfessionSession?.(tk.session);
    actions.syncConfessQueueFloatingPill?.();
    actions.updateActionBarButtons?.();
    actions.updateProximityPrompt?.();
    return;
  }
  if (tk.status === 'idle') {
    const local = getLocalEntry();
    if (state.myConfessionalStatus !== 'idle' || local?.char?.poseState === 'queuing_confession') {
      actions.finalizeClientExitFromBooth?.(tk.exitSpot || null);
    } else {
      actions.resetConfessionalClientState?.();
      actions.updateProximityPrompt?.();
    }
    if (tk.reason === 'mass_started') showCenterToast(tk.notice || UI_MESSAGES.MASS_NO_CONFESS_TOAST);
  }
}

/** Handles `confessional:sessionStarted` when a queued penitent is admitted into the booth. */
function handleConfessionalSessionStarted({ fromQueue = false, session = null } = {}) {
  if (!session) return;
  state.myConfessionalStatus = 'active';
  actions.setActiveConfessionSession?.(session);
  state.audio?.setInConfessionalBooth(true);

  const local = getLocalEntry();
  if (local && session.boothSpot) {
    local.char.enterConfessionalKneel(session.boothSpot);
    state.camYaw = SACRED_SPOTS.CONFESSIONAL_KNEEL_CAM_YAW;
    emitLocalMoveImmediate();
  }
  actions.updateProximityPrompt?.();
  if (fromQueue) {
    state.audio?.playAltarBell();
    showCenterToast(CONFESS_TURN_STARTED_TOAST);
  }
  actions.openConfessionalModalUi?.();
  actions.maybeSpeakInitialPriestGreeting?.(session);
}

/** Handles `confessional:ended` when a confession finishes, expires, or is interrupted by Mass. */
function handleConfessionalEnded({ reason = 'left', absolved = false, exitSpot = null, notice = '' } = {}) {
  actions.finalizeClientExitFromBooth?.(exitSpot);
  if (absolved) return void showCenterToast('✨ Bình an của Chúa ở cùng con! Tội con đã được tha.');
  if (reason === 'mass_started') {
    if (!document.hidden) state.audio?.playAltarBell();
    return void showCenterToast(notice || UI_MESSAGES.MASS_NO_CONFESS_TOAST);
  }
  if (reason === 'max_time_expired') {
    state.audio?.playAltarBell();
    return void showCenterToast(CONFESS_EXPIRED_TOAST);
  }
  const endMessages = {
    idle_timeout: '🕯️ Phiên xưng tội tạm khép lại để nhường lượt cho người đang xếp hàng.',
    admin_released: '🕯️ Bục Xưng Tội đã được làm mới.'
  };
  showCenterToast(endMessages[reason] || '🙏 Bạn đã bước ra khỏi Bục Xưng Tội.');
}

/** Handles `church:donationsUpdated` broadcasts and celebrates newly approved donors. */
function handleDonationsUpdated(payload = {}) {
  state.currentDonations = {
    topDonations: Array.isArray(payload.topDonations) ? payload.topDonations : [],
    recentDonations: Array.isArray(payload.recentDonations) ? payload.recentDonations : [],
    totalApprovedCount: Number(payload.totalApprovedCount) || 0,
    totalApprovedAmount: Number(payload.totalApprovedAmount) || 0
  };
  if (payload.newlyApproved) (state.honorRecentOffset2d = 0, state.honorModalRecentOffset = 0);
  actions.renderHonorBoards?.();
  if (!payload.newlyApproved?.donorName) return;
  if (!document.hidden) state.audio?.playCandleChime();
  if (state.hasJoined) {
    const amt = Number(payload.newlyApproved.amount);
    const amtLabel = state.lastServerSettings.donationShowAmount !== false && amt > 0 ? ` (${formatVndDisplay(amt)})` : '';
    showCenterToast(`💛 Bảng Vàng Công Ích: Vinh danh ${payload.newlyApproved.donorName}${amtLabel}`);
  }
}

/** Handles `church:goodDeedsUpdated` broadcasts for the Parish Community Hall photo wall. */
function handleGoodDeedsUpdated(payload = {}) {
  state.currentGoodDeeds = {
    items: Array.isArray(payload.items) ? payload.items : [],
    totalApprovedCount: Number(payload.totalApprovedCount) || 0,
    maxStoryLength: Number(payload.maxStoryLength) || UI_CONFIG.GOOD_DEED_MAX_STORY_LEN
  };
  actions.syncCommunityHallWallAndUi?.();
  if (state.myGoodDeedIpState.mySubmission?.status === 'pending') actions.fetchGoodDeedsPublicState?.();
  if (!payload.newlyApproved?.authorName) return;
  if (!document.hidden) state.audio?.playCandleChime();
  if (state.hasJoined) showCenterToast(`🌱 Nhà Sinh Hoạt Giáo Xứ: Ảnh & câu chuyện việc tốt của ${payload.newlyApproved.authorName} vừa được treo lên tường!`);
}

/** Handles `church:trackChanged` broadcasts when the server switches the background hymn. */
function handleTrackChanged(trackPayload = {}) {
  const trackFile = String(trackPayload['file' + 'name'] || '');
  if (!trackFile) return;
  state.lastServerSettings.currentTrackFile = trackFile;
  state.audio?.applySettings({ localMuted: state.localMuted, localMasterVolume: state.localVolPct / 100, currentTrackFile: trackFile });
  if (!state.audio?.inCourtyard && !state.localMuted && state.localVolPct > 0 && trackPayload.title && state.hasJoined) {
    showCenterToast(`🎵 Thánh Ca: ${trackPayload.title}`);
  }
}

/** Handles `church:playerJoined` broadcasts and shows a rate-limited arrival toast. */
function handlePlayerJoined(player) {
  if (!player) return;
  createOrUpdatePlayerEntity(player);
  refreshKneelerFloorHalos();
  const isSelf =
    (state.myPlayerId && player.playerId === state.myPlayerId) ||
    (!state.myPlayerId && state.myProfile?.nickname && player.nickname === state.myProfile.nickname);
  if (state.hasJoined && !isSelf && !player.isBot) {
    const now = Date.now();
    const prevAt = recentJoinToastByPlayer.get(player.playerId) || 0;
    if (now - prevAt > UI_CONFIG.JOIN_TOAST_COOLDOWN_MS) {
      recentJoinToastByPlayer.set(player.playerId, now);
      showCenterToast(`⛪ ${player.nickname} vừa bước vào Nhà Thờ`);
    }
  }
}

/** Handles `church:onlineStats` and `church:queueUpdated` capacity counter broadcasts. */
function handleOnlineOrQueueStats(stats = {}) {
  if (Array.isArray(stats.players)) state.onlineDirectory = stats.players;
  if (Number.isFinite(stats.position) && stats.position >= 1) state.myQueuePosition = stats.position;
  if (Number.isFinite(stats.realOnlineCount)) state.realOnlinePlayersCount = stats.realOnlineCount;
  if (Number.isFinite(stats.maxRealPlayers) && stats.maxRealPlayers >= 1) state.maxRealPlayersLimit = stats.maxRealPlayers;
  const qCount = stats.waitingQueueCount ?? stats.queueLength;
  if (Number.isFinite(qCount)) state.waitingQueueTotalCount = qCount;
  if (Number.isFinite(stats.totalCandlesLit) && stats.totalCandlesLit > 0) {
    state.totalCandlesLitCount = Math.max(state.totalCandlesLitCount, stats.totalCandlesLit);
  }
  actions.renderOnlineHeaderAndPopover?.();
}

/** Handles `church:candleLit` broadcasts when any parishioner lights a votive candle. */
function handleCandleLit({ candle, playerId, nickname, totalCandlesLit, chat } = {}) {
  if (candle && Number.isFinite(candle.index)) state.cathedral?.igniteVotiveCandle(candle.index);
  if (state.myPlayerId && playerId === state.myPlayerId) actions.completeStarterQuest?.('light_candle');
  if (Number.isFinite(totalCandlesLit)) {
    state.totalCandlesLitCount = Math.max(state.totalCandlesLitCount, totalCandlesLit);
    actions.renderOnlineHeaderAndPopover?.();
  }
  if (!document.hidden) state.audio?.playCandleChime();
  const entry = state.playersMap.get(playerId);
  if (entry) {
    entry.char.holdLitCandle(UI_CONFIG.CANDLE_HOLD_SEC);
    if (chat?.message) entry.char.triggerCommentBubble(chat.message, UI_CONFIG.CANDLE_BUBBLE_MS);
  }
  if (chat) actions.appendChatMessageUI?.(chat, { playSound: false });
  if (nickname) showCenterToast(`🕯️ ${nickname} vừa thắp sáng một ngọn nến cầu nguyện`);
}

/**
 * Handles `church:kicked` when the server removes the local session.
 * Resets all HUD panels, modals, and camera mode back to the welcome screen.
 */
function handleChurchKicked({ message } = {}) {
  state.hasJoined = false;
  if (state.myPlayerId) removePlayerEntity(state.myPlayerId, { walkOut: false });
  state.myPlayerId = null;
  actions.setJoinedHudVisible?.(false);
  [dom.joystickZone, dom.chatPanel, dom.candleModal].forEach((el) => el?.classList.add('is-hidden'));
  dom.btnChatFab?.classList.remove('is-active');
  actions.closeDonateModal?.();
  actions.closeHonorBoardModal?.();
  actions.resetConfessionalClientState?.();
  actions.syncHonorBoardsVisibility?.();
  state.cameraMode = 'overview';
  actions.updateCameraModeLabel?.();
  actions.openEntryModal?.({ editMode: false });
  actions.showEntryError?.(message || 'Bạn đã rời khỏi phòng Nhà Thờ.');
}

/**
 * Handles `church:chatDeleted` by removing the DOM row and clearing overhead 3D speech bubbles.
 */
function handleChatDeleted({ id, playerId, message } = {}) {
  if (!id) return;
  dom.chatMessagesEl?.querySelector(`[data-chat-id="${id}"]`)?.remove();
  if (playerId && state.playersMap.has(playerId)) clearEntrySpeechBubble(state.playersMap.get(playerId), message || '');
  else if (message) state.playersMap.forEach((entry) => clearEntrySpeechBubble(entry, message));
}

/**
 * Binds church room, donation, Good Deeds, audio track, and liturgy Socket.IO listeners.
 */
function bindChurchRoomAndBoardEvents(socket) {
  socket.on('church:init', (snapshot) => {
    if (!state.cathedral?.isBuilt) state.pendingInitialSnapshot = snapshot;
    else applyRoomSnapshot(snapshot, { isTabResync: false });
    if (!state.initialInitReceived) {
      state.initialInitReceived = true;
      state.initialInitResolver?.(snapshot);
    }
  });
  socket.on('church:settingsUpdated', (settings) => {
    actions.applySettingsToClient?.(settings);
    actions.renderMassHudTick?.();
    actions.renderHonorBoards?.();
    actions.updateDonMsgCounter?.();
    if (isDonateModalOpen()) actions.refreshDonateQrImageImmediate?.();
  });
  socket.on('church:donationsUpdated', handleDonationsUpdated);
  socket.on('church:goodDeedsUpdated', handleGoodDeedsUpdated);
  socket.on('church:playlistUpdated', (tracks) => state.audio?.setPlaylist(tracks));
  socket.on('church:trackChanged', handleTrackChanged);
}

/**
 * Binds player presence, movement, chat, and votive candle Socket.IO listeners.
 */
function bindPlayerAndChatEvents(socket) {
  socket.on('church:playerJoined', handlePlayerJoined);
  socket.on('church:playerUpdated', (player) => createOrUpdatePlayerEntity(player));
  socket.on('church:playerMoved', (pkt) => applyRemoteMovePacket(pkt) && refreshKneelerFloorHalos());
  socket.on('church:playersMovedBatch', (batch) => Array.isArray(batch) && batch.some((pkt) => applyRemoteMovePacket(pkt)) && refreshKneelerFloorHalos());
  socket.on('church:localSeatResolved', handleLocalSeatResolved);
  socket.on('church:playerLeft', ({ playerId, nickname, walkOut = true } = {}) => {
    if (playerId === state.myPlayerId) return;
    removePlayerEntity(playerId, { walkOut });
    refreshKneelerFloorHalos();
    if (nickname && walkOut) showCenterToast(`🚶 ${nickname} đã rời Nhà Thờ`);
  });
  socket.on('church:onlineStats', handleOnlineOrQueueStats);
  socket.on('church:queueUpdated', handleOnlineOrQueueStats);
  socket.on('church:queueAdmitted', ({ player } = {}) => player && !state.hasJoined && actions.completeEnterCathedral?.(player, { fromQueue: true }));
  socket.on('church:chatMessage', (chatObj) => {
    if (!chatObj) return;
    actions.appendChatMessageUI?.(chatObj, { playSound: true });
    state.playersMap.get(chatObj.playerId)?.char.triggerCommentBubble(chatObj.message, UI_CONFIG.CHAT_BUBBLE_MS);
  });
  socket.on('church:chatDeleted', handleChatDeleted);
  socket.on('church:chatCleared', () => {
    if (dom.chatMessagesEl) clearChildren(dom.chatMessagesEl);
    state.playersMap.forEach((entry) => clearEntrySpeechBubble(entry));
  });
  socket.on('church:candleLit', handleCandleLit);
  socket.on('church:wishStarAdded', (data = {}) => {
    actions.onSocketWishStarAdded?.(data);
    if (data.chat) actions.appendChatMessageUI?.(data.chat, { playSound: false });
    if (data.playerId && data.chat?.message) {
      state.playersMap.get(data.playerId)?.char.triggerCommentBubble(data.chat.message, UI_CONFIG.CANDLE_BUBBLE_MS);
    }
  });
  socket.on('church:wishStarAmened', (data = {}) => {
    actions.onSocketWishStarAmened?.(data);
  });
  socket.on('church:wordDrawn', (data = {}) => {
    actions.onSocketWordDrawn?.(data);
  });
  socket.on('rosary:leaderboard', (lb) => { state.rosaryLeaderboard = lb; actions.renderRosaryHud?.(); });
}

/** Binds Holy Mass, Confessional Booth, and session management Socket.IO listeners. */
function bindSacramentAndSessionEvents(socket) {
  socket.on('church:massState', (massPayload) => actions.applyMassStateUpdate?.(massPayload, { instant: false }));
  socket.on('church:massAnnouncement', ({ type, message, bell } = {}) => {
    if (message) showCenterToast(message);
    const isPreMass = ['tower_pre_mass', 'tower'].includes(bell) || ['pre_mass_notice', 'pre_mass_1m', 'pre_mass_5m'].includes(type);
    if (isPreMass) actions.playMassBellByType?.('tower_pre_mass');
    else if (bell && !document.hidden) actions.playMassBellByType?.(bell);
  });
  socket.on('church:confessionalState', applyPublicConfessionalState);
  socket.on('confessional:ticket', handleConfessionalTicket);
  socket.on('confessional:sessionStarted', handleConfessionalSessionStarted);
  socket.on('confessional:priestReminder', ({ turn } = {}) => {
    if (!turn || !state.activeConfessionSession) return;
    if (!Array.isArray(state.activeConfessionSession.transcript)) state.activeConfessionSession.transcript = [];
    state.activeConfessionSession.transcript.push(turn);
    actions.appendConfessionalTurnUI?.(turn);
    state.audio?.playSoftCommentTick();
    if (!state.audio?.isConfessSpeaking) actions.speakPrivateConfessionalTurns?.([turn]);
  });
  socket.on('confessional:ended', handleConfessionalEnded);
  socket.on('church:sessionReplaced', ({ message } = {}) => {
    actions.demoteSessionToAnotherTab?.(message ? `🔄 ${message} Bấm "Bước Vào Nhà Thờ" nếu muốn chuyển lại về tab này.` : '');
  });
  socket.on('church:kicked', handleChurchKicked);
  socket.on('server:restarting', () => showCenterToast('🔄 Đang cập nhật hệ thống, vui lòng chờ vài giây...'));
}

/** Initializes the Socket.IO client and binds all real-time multiplayer event listeners. */
export function initSocketClient() {
  Object.assign(actions, { applyRoomSnapshot, applyRemoteMovePacket });
  if (!state.socket && typeof window.io === 'function') state.socket = window.io();
  const socket = state.socket;
  if (!socket) return;

  socket.on('connect', () => {
    if (state.hasJoined && state.myProfile.nickname) handleReconnectWhileJoined(buildJoinProfilePayload());
    else if (state.isWaitingInQueue && state.myProfile.nickname) handleReconnectWhileQueued();
  });

  bindChurchRoomAndBoardEvents(socket);
  bindPlayerAndChatEvents(socket);
  bindSacramentAndSessionEvents(socket);
}
