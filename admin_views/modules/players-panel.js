/**
 * @fileoverview Online players table, real/AI parishioner filter tabs,
 * church-wide bell broadcast announcements, and player kick controls.
 */

import { DEFAULT_MAX_REAL_PLAYERS } from './admin-config.js';
import { emitAdmin } from './api-client.js';
import { escapeHtml, isBotPlayerId, poseLabel, setSanitizedHtml } from './dom-utils.js';
import { adminState } from './state.js';
import { syncTrafficLiveFromOnlineStats } from './traffic-chart.js';

/**
 * Splits the raw online entities list into real human players and AI parishioners.
 * @param {Array<Record<string, any>>} players - Raw online entities array.
 * @returns {{ realPlayers: Array<Record<string, any>>, botPlayers: Array<Record<string, any>> }} Partitioned lists.
 */
function partitionOnlineEntities(players) {
  const safeList = Array.isArray(players) ? players : [];
  const realPlayers = safeList.filter((p) => p && !p.isBot && !isBotPlayerId(p.playerId));
  const botPlayers = safeList.filter((p) => p && (p.isBot || isBotPlayerId(p.playerId)));
  return { realPlayers, botPlayers };
}

/**
 * Updates the topbar online counters and filter tab badges.
 * @param {Record<string, number>} counts - Computed player and candle counts.
 * @returns {void}
 */
function updateOnlineTopbarStats(counts) {
  const statRealOnline = document.getElementById('stat-real-online');
  const statMaxOnline = document.getElementById('stat-max-online');
  const statQueueOnline = document.getElementById('stat-queue-online');
  const statTotalOnline = document.getElementById('stat-total-online');
  const statCandles = document.getElementById('stat-candles');
  const playersTabRealCount = document.getElementById('players-tab-real-count');
  const playersTabBotCount = document.getElementById('players-tab-bot-count');

  if (statRealOnline) statRealOnline.textContent = String(counts.realDisplayCount);
  if (statMaxOnline) statMaxOnline.textContent = String(counts.maxCap);
  if (statQueueOnline) statQueueOnline.textContent = String(counts.queueCount);
  if (statTotalOnline) statTotalOnline.textContent = String(counts.botCount);
  if (statCandles) statCandles.textContent = String(counts.candlesCount);
  if (playersTabRealCount) playersTabRealCount.textContent = String(counts.realTabCount);
  if (playersTabBotCount) playersTabBotCount.textContent = String(counts.botCount);
}

/**
 * Syncs the active visual state of the Real vs AI Parishioner filter buttons.
 * @returns {void}
 */
function updateFilterButtonsAppearance() {
  const btnReal = document.getElementById('btn-players-filter-real');
  const btnBots = document.getElementById('btn-players-filter-bots');
  if (!btnReal || !btnBots) return;
  const showingReal = adminState.playersFilterMode !== 'bots';
  btnReal.className = showingReal ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
  btnBots.className = !showingReal ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
}

/**
 * Builds the HTML `<tr>` markup for a single online player or AI parishioner.
 * @param {Record<string, any>} player - Player entity snapshot.
 * @returns {string} Escaped table row HTML string.
 */
function renderPlayerRowHtml(player) {
  const gIcon = player.gender === 'female' ? '👩 Nữ' : '👨 Nam';
  const botTag = player.isBot ? ' <small style="color:#c8b08c">[AI nền]</small>' : '';
  const ipDisplay = player.ipHash
    ? `<small title="${escapeHtml(player.ipHash)}">${escapeHtml(player.ipHash.slice(0, 8))}…</small>`
    : '<small style="color:#666">—</small>';
  const actionBtns = player.isBot
    ? '<small style="color:#a89272">Tự động</small>'
    : `<button type="button" class="btn-danger btn-sm" data-kick-id="${escapeHtml(player.playerId)}">Mời ra</button>`
      + (player.ipHash ? ` <button type="button" class="btn-outline btn-sm" data-ban-id="${escapeHtml(player.playerId)}" data-ban-ip="${escapeHtml(player.ipHash)}" title="Chặn IP ${escapeHtml(player.ipHash.slice(0, 8))}…">🚫 Chặn IP</button>` : '');
  const posX = Number(player.x || 0).toFixed(1);
  const posZ = Number(player.z || 0).toFixed(1);
  const msgCount = Number(player.messagesCount) || 0;
  const candleCount = Number(player.candlesLitCount) || 0;

  return `
    <tr>
      <td><b>${escapeHtml(player.nickname)}</b>${botTag}</td>
      <td>${gIcon}</td>
      <td>${poseLabel(player.pose)} <small style="color:#a89272">(${posX}, ${posZ})</small></td>
      <td>💬 ${msgCount} • 🕯️ ${candleCount}</td>
      <td>${ipDisplay}</td>
      <td>${actionBtns}</td>
    </tr>
  `;
}

/**
 * Renders the online players table and updates live topbar & traffic chart counters.
 * @param {Array<Record<string, any>>} [players=[]] - Online entities list.
 * @param {number} [realCount=0] - Real human online count.
 * @param {number} [totalCandles=0] - Total lit candles count.
 * @param {number} [maxRealPlayers=100] - Maximum real player capacity.
 * @param {number} [waitingQueueCount=0] - Lobby waiting queue count.
 * @returns {void}
 */
export function renderOnlinePlayers(
  players = [],
  realCount = 0,
  totalCandles = 0,
  maxRealPlayers = DEFAULT_MAX_REAL_PLAYERS,
  waitingQueueCount = 0
) {
  adminState.lastOnlinePlayersSnapshot = {
    players,
    realCount,
    totalCandles,
    maxRealPlayers,
    waitingQueueCount
  };

  const { realPlayers, botPlayers } = partitionOnlineEntities(players);
  const realDisplayCount = realCount ?? realPlayers.length;
  const maxCap = maxRealPlayers || DEFAULT_MAX_REAL_PLAYERS;
  const queueCount = waitingQueueCount || 0;

  updateOnlineTopbarStats({
    realDisplayCount,
    realTabCount: realPlayers.length,
    botCount: botPlayers.length,
    candlesCount: totalCandles || 0,
    maxCap,
    queueCount
  });
  updateFilterButtonsAppearance();
  syncTrafficLiveFromOnlineStats(realDisplayCount, queueCount, players.length, maxCap);

  const playersTbody = document.getElementById('players-tbody');
  if (!playersTbody) return;

  const isBotsView = adminState.playersFilterMode === 'bots';
  const visibleList = isBotsView ? botPlayers : realPlayers;
  if (!visibleList.length) {
    const emptyMsg = isBotsView
      ? 'Hiện không có Giáo dân AI nền nào đang hoạt động'
      : 'Chưa có người dùng thật trực tuyến trong nhà thờ';
    setSanitizedHtml(playersTbody, `<tr><td colspan="6" class="empty-cell">${emptyMsg}</td></tr>`);
    return;
  }

  const rowsMarkup = visibleList.map(renderPlayerRowHtml).join('');
  setSanitizedHtml(playersTbody, rowsMarkup);
}

/**
 * Switches between Real Players and AI Parishioners filter modes and re-renders.
 * @param {'real' | 'bots'} [mode='real'] - Target filter mode.
 * @returns {void}
 */
export function setPlayersFilterMode(mode = 'real') {
  adminState.playersFilterMode = mode === 'bots' ? 'bots' : 'real';
  const snap = adminState.lastOnlinePlayersSnapshot;
  if (snap) {
    renderOnlinePlayers(
      snap.players,
      snap.realCount,
      snap.totalCandles,
      snap.maxRealPlayers,
      snap.waitingQueueCount
    );
  }
}

/**
 * Emits a church-wide announcement broadcast accompanied by an altar bell chime.
 * @param {HTMLInputElement | null} inpBroadcast - Broadcast text input element.
 * @returns {void}
 */
function sendAdminBroadcast(inpBroadcast) {
  if (!inpBroadcast) return;
  const msg = inpBroadcast.value.trim();
  if (!msg) return;
  emitAdmin('admin:broadcastAnnouncement', { message: msg, bell: 'altar' }, (res) => {
    if (res && res.ok) {
      inpBroadcast.value = '';
    }
  });
}

/**
 * Initializes event listeners for the online players panel and broadcast bar.
 * @returns {void}
 */
export function initPlayersPanel() {
  const btnFilterReal = document.getElementById('btn-players-filter-real');
  const btnFilterBots = document.getElementById('btn-players-filter-bots');
  const playersTbody = document.getElementById('players-tbody');
  const inpBroadcast = document.getElementById('inp-broadcast');
  const btnSendBroadcast = document.getElementById('btn-send-broadcast');

  if (btnFilterReal) {
    btnFilterReal.addEventListener('click', () => setPlayersFilterMode('real'));
  }
  if (btnFilterBots) {
    btnFilterBots.addEventListener('click', () => setPlayersFilterMode('bots'));
  }
  if (playersTbody) {
    playersTbody.addEventListener('click', (e) => {
      const kickBtn = e.target.closest('[data-kick-id]');
      if (kickBtn) {
        const playerId = kickBtn.getAttribute('data-kick-id');
        if (!playerId) return;
        if (!confirm('Mời người dùng này rời khỏi phòng Nhà Thờ?')) return;
        emitAdmin('admin:kickPlayer', { playerId });
        return;
      }
      const banBtn = e.target.closest('[data-ban-id]');
      if (banBtn) {
        const playerId = banBtn.getAttribute('data-ban-id');
        const ipHash = banBtn.getAttribute('data-ban-ip');
        if (!playerId || !ipHash) return;
        if (!confirm(`Chặn IP và mời ra: ${ipHash.slice(0, 8)}…?\nNgười chơi sẽ không thể vào lại.`)) return;
        emitAdmin('admin:kickAndBanPlayer', { playerId, reason: 'Chặn bởi Admin' }, (res) => {
          if (res && res.ok) alert('Đã chặn IP thành công!');
        });
        return;
      }
    });
  }
  if (btnSendBroadcast) {
    btnSendBroadcast.addEventListener('click', () => sendAdminBroadcast(inpBroadcast));
  }
  if (inpBroadcast) {
    inpBroadcast.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendAdminBroadcast(inpBroadcast);
    });
  }
}
