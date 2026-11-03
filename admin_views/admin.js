(function () {
  let socket = null;
  let csrfToken = '';
  let currentAdminUser = null;
  let currentTracks = [];

  const adminUsernameEl = document.getElementById('admin-username');
  const btnLogout = document.getElementById('btn-logout');

  // Change Password Modal Elements
  const pwdModal = document.getElementById('pwd-modal');
  const btnOpenPwdModal = document.getElementById('btn-open-pwd-modal');
  const btnClosePwdModal = document.getElementById('btn-close-pwd-modal');
  const btnCancelPwd = document.getElementById('btn-cancel-pwd');
  const pwdForm = document.getElementById('pwd-form');
  const pwdAlert = document.getElementById('pwd-alert');
  const inpNewUsername = document.getElementById('inp-new-username');
  const inpCurPwd = document.getElementById('inp-cur-pwd');
  const inpNewPwd = document.getElementById('inp-new-pwd');
  const inpConfirmPwd = document.getElementById('inp-confirm-pwd');
  const btnSubmitPwd = document.getElementById('btn-submit-pwd');

  // Dashboard Elements
  const statRealOnline = document.getElementById('stat-real-online');
  const statMaxOnline = document.getElementById('stat-max-online');
  const statQueueOnline = document.getElementById('stat-queue-online');
  const statTotalOnline = document.getElementById('stat-total-online');
  const statCandles = document.getElementById('stat-candles');
  const playersTbody = document.getElementById('players-tbody');
  const btnPlayersFilterReal = document.getElementById('btn-players-filter-real');
  const btnPlayersFilterBots = document.getElementById('btn-players-filter-bots');
  const playersTabRealCount = document.getElementById('players-tab-real-count');
  const playersTabBotCount = document.getElementById('players-tab-bot-count');
  let playersFilterMode = 'real'; // 'real' (default: only real human users) | 'bots' (separate AI view)
  let lastOnlinePlayersSnapshot = null;

  const inpBroadcast = document.getElementById('inp-broadcast');
  const btnSendBroadcast = document.getElementById('btn-send-broadcast');

  const massLiveBadge = document.getElementById('mass-live-badge');
  const massCurrentInfo = document.getElementById('mass-current-info');
  const btnMassStart = document.getElementById('btn-mass-start');
  const btnMassNext = document.getElementById('btn-mass-next');
  const btnMassCountdown = document.getElementById('btn-mass-countdown');
  const btnMassStop = document.getElementById('btn-mass-stop');

  const cfgChurchTitle = document.getElementById('cfg-church-title');
  const cfgWelcomeNotice = document.getElementById('cfg-welcome-notice');
  const cfgTimeOverrideMode = document.getElementById('cfg-time-override-mode');
  const adminTimeModeBtns = Array.from(document.querySelectorAll('[data-admin-time-mode]'));
  const cfgMusicMode = document.getElementById('cfg-music-mode');
  const cfgCurrentTrack = document.getElementById('cfg-current-track');
  const btnAdminPrevTrack = document.getElementById('btn-admin-prev-track');
  const btnAdminNextTrack = document.getElementById('btn-admin-next-track');
  const btnAdminRandTrack = document.getElementById('btn-admin-rand-track');
  const cfgMusicVol = document.getElementById('cfg-music-vol');
  const valMusicVol = document.getElementById('val-music-vol');
  const cfgTtsVol = document.getElementById('cfg-tts-vol');
  const valTtsVol = document.getElementById('val-tts-vol');
  const cfgAmbientBots = document.getElementById('cfg-ambient-bots');
  const cfgAmbientCount = document.getElementById('cfg-ambient-count');
  const cfgMaxRealPlayers = document.getElementById('cfg-max-real-players');

  const cfgMassTitle = document.getElementById('cfg-mass-title');
  const cfgPriestName = document.getElementById('cfg-priest-name');
  const cfgMassTimes = document.getElementById('cfg-mass-times');
  const cfgPriestVoice = document.getElementById('cfg-priest-voice');
  const cfgMassLiturgyMode = document.getElementById('cfg-mass-liturgy-mode');
  const cfgMassScheduleOn = document.getElementById('cfg-mass-schedule-on');
  const cfgMassVoiceOn = document.getElementById('cfg-mass-voice-on');
  const btnSaveMassSettings = document.getElementById('btn-save-mass-settings');
  const massScheduleBox = document.querySelector('.mass-schedule-box');
  const massModeTabs = Array.from(document.querySelectorAll('.mass-mode-tab[data-sched-mode]'));
  const massPanelInterval = document.getElementById('mass-sched-panel-interval');
  const massPanelFixed = document.getElementById('mass-sched-panel-fixed');
  const massIntervalPresets = document.getElementById('mass-interval-presets');
  const cfgMassIntervalMin = document.getElementById('cfg-mass-interval-min');
  const cfgMassIntervalAllday = document.getElementById('cfg-mass-interval-allday');
  const massIntervalWindow = document.getElementById('mass-interval-window');
  const cfgMassIntervalStart = document.getElementById('cfg-mass-interval-start');
  const cfgMassIntervalEnd = document.getElementById('cfg-mass-interval-end');
  const massFixedTags = document.getElementById('mass-fixed-tags');
  const inpAddMassTime = document.getElementById('inp-add-mass-time');
  const btnAddMassTime = document.getElementById('btn-add-mass-time');
  const massSchedulePreview = document.getElementById('mass-schedule-preview');

  let currentMassScheduleMode = 'fixed';
  let latestMassState = {};
  let adminServerSkewMs = 0;

  const btnSaveSettings = document.getElementById('btn-save-settings');
  const inpUploadMusic = document.getElementById('inp-upload-music');
  const uploadStatus = document.getElementById('upload-status');

  const inpChatSearch = document.getElementById('inp-chat-search');
  const btnChatRefresh = document.getElementById('btn-chat-refresh');
  const btnClearChats = document.getElementById('btn-clear-chats');
  const chatsTbody = document.getElementById('chats-tbody');
  const chatShownCountEl = document.getElementById('chat-shown-count');
  const chatTotalCountEl = document.getElementById('chat-total-count');

  // Two-Sided Honor Boards & Bank Transfer / QR Donation Elements
  let currentSettingsCache = {};
  const statPendingChip = document.getElementById('stat-pending-chip');
  const statPendingDonations = document.getElementById('stat-pending-donations');
  const statInfraChip = document.getElementById('stat-infra-chip');
  const statInfraText = document.getElementById('stat-infra-text');
  const donStatApproved = document.getElementById('don-stat-approved');
  const donStatAmount = document.getElementById('don-stat-amount');
  const donStatPendingInline = document.getElementById('don-stat-pending-inline');
  const btnSaveDonationSettings = document.getElementById('btn-save-donation-settings');

  const cfgDonBankId = document.getElementById('cfg-don-bank-id');
  const cfgDonBankName = document.getElementById('cfg-don-bank-name');
  const cfgDonAccNo = document.getElementById('cfg-don-acc-no');
  const cfgDonAccName = document.getElementById('cfg-don-acc-name');
  const cfgDonPrefix = document.getElementById('cfg-don-prefix');
  const cfgDonMaxMsg = document.getElementById('cfg-don-max-msg');
  const cfgDonTitleLeft = document.getElementById('cfg-don-title-left');
  const cfgDonTitleRight = document.getElementById('cfg-don-title-right');
  const cfgDonEnabled = document.getElementById('cfg-don-enabled');
  const cfgDonShowAmount = document.getElementById('cfg-don-show-amount');
  const cfgDonAutoApprove = document.getElementById('cfg-don-auto-approve');

  const adminQrPreviewImg = document.getElementById('admin-qr-preview-img');
  const adminQrPreviewEmpty = document.getElementById('admin-qr-preview-empty');
  const adminQrModeNote = document.getElementById('admin-qr-mode-note');
  const inpUploadQr = document.getElementById('inp-upload-qr');
  const btnRemoveQr = document.getElementById('btn-remove-qr');
  const qrUploadStatus = document.getElementById('qr-upload-status');

  const inpManualDonName = document.getElementById('inp-manual-don-name');
  const inpManualDonAmount = document.getElementById('inp-manual-don-amount');
  const inpManualDonMsg = document.getElementById('inp-manual-don-msg');
  const btnAddManualDon = document.getElementById('btn-add-manual-don');
  const manualDonFeedback = document.getElementById('manual-don-feedback');

  const selDonFilter = document.getElementById('sel-don-filter');
  const inpDonSearch = document.getElementById('inp-don-search');
  const btnDonRefresh = document.getElementById('btn-don-refresh');
  const btnClearPendingDon = document.getElementById('btn-clear-pending-don');
  const btnClearAllDon = document.getElementById('btn-clear-all-don');
  const donationsTbody = document.getElementById('donations-tbody');

  // Parish Community Hall — Good Deeds Photo + Story Elements
  const statPendingDeedsChip = document.getElementById('stat-pending-deeds-chip');
  const statPendingDeeds = document.getElementById('stat-pending-deeds');
  const gdStatApproved = document.getElementById('gd-stat-approved');
  const gdStatPendingInline = document.getElementById('gd-stat-pending-inline');
  const selGdFilter = document.getElementById('sel-gd-filter');
  const inpGdSearch = document.getElementById('inp-gd-search');
  const btnGdRefresh = document.getElementById('btn-gd-refresh');
  const btnClearPendingGd = document.getElementById('btn-clear-pending-gd');
  const btnClearAllGd = document.getElementById('btn-clear-all-gd');
  const goodDeedsTbody = document.getElementById('good-deeds-tbody');

  // Confessional Booth Admin Monitor & Confession Logs Elements
  const cfStatTotal = document.getElementById('cf-stat-total');
  const cfStatAbsolved = document.getElementById('cf-stat-absolved');
  const cfStatQueue = document.getElementById('cf-stat-queue');
  const btnAdminReleaseBooth = document.getElementById('btn-admin-release-booth');
  const cfLiveActive = document.getElementById('cf-live-active');
  const cfLiveQueue = document.getElementById('cf-live-queue');
  const selCfFilter = document.getElementById('sel-cf-filter');
  const inpCfSearch = document.getElementById('inp-cf-search');
  const btnCfRefresh = document.getElementById('btn-cf-refresh');
  const btnCfClearAll = document.getElementById('btn-cf-clear-all');
  const confessionsTbody = document.getElementById('confessions-tbody');

  // Traffic Over Time Chart Elements & State
  const trafficRangeSubtitle = document.getElementById('traffic-range-subtitle');
  const trafficRangeTabs = Array.from(
    document.querySelectorAll('.traffic-range-tab[data-traffic-range]')
  );
  const btnTrafficRefresh = document.getElementById('btn-traffic-refresh');
  const btnTrafficExport = document.getElementById('btn-traffic-export');
  const tkpiLiveReal = document.getElementById('tkpi-live-real');
  const tkpiLiveSub = document.getElementById('tkpi-live-sub');
  const tkpiPeakReal = document.getElementById('tkpi-peak-real');
  const tkpiPeakSub = document.getElementById('tkpi-peak-sub');
  const tkpiAvgReal = document.getElementById('tkpi-avg-real');
  const tkpiAvgSub = document.getElementById('tkpi-avg-sub');
  const tkpiTotalJoins = document.getElementById('tkpi-total-joins');
  const tkpiJoinsSub = document.getElementById('tkpi-joins-sub');
  const trafficSeriesChips = Array.from(
    document.querySelectorAll('.traffic-series-chip[data-series]')
  );
  const trafficUpdatedNote = document.getElementById('traffic-updated-note');
  const trafficCanvasStage = document.getElementById('traffic-canvas-stage');
  const trafficChartCanvas = document.getElementById('traffic-chart-canvas');
  const trafficChartTooltip = document.getElementById('traffic-chart-tooltip');

  let currentTrafficRange = '24h';
  let trafficTimelineData = null;
  let trafficReqSeq = 0;
  let trafficHoverIndex = -1;
  let trafficPlotMetrics = null;
  const trafficVisibleSeries = {
    realPeak: true,
    queuePeak: true,
    joins: true,
    totalPeak: false
  };
  const trafficLiveSnapshot = {
    realOnline: 0,
    waitingQueue: 0,
    totalEntities: 0,
    maxRealPlayers: 100
  };

  function redirectToLogin(expired = true) {
    if (socket) {
      try {
        socket.disconnect();
      } catch (_e) {}
    }
    window.location.replace(expired ? '/admin/login?reason=expired' : '/admin/login');
  }

  async function adminFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});
    if (csrfToken) {
      headers.set('X-Admin-CSRF', csrfToken);
    }
    const res = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers
    });
    if (res.status === 401) {
      redirectToLogin(true);
      throw new Error('Phiên đăng nhập Admin đã hết hạn');
    }
    return res;
  }

  function emitAdmin(eventName, payload, callback) {
    if (!socket) return;
    const handleAck = (res) => {
      if (res && res.code === 'UNAUTHORIZED') {
        redirectToLogin(true);
        return;
      }
      if (typeof callback === 'function') callback(res);
    };
    if (payload !== undefined) {
      socket.emit(eventName, payload, handleAck);
    } else {
      socket.emit(eventName, handleAck);
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function poseLabel(pose) {
    if (pose === 'confessing') return '🔒 Đang xưng tội (Trong bục)';
    if (pose === 'queuing_confession') return '⏳ Xếp hàng xưng tội';
    if (pose === 'seated') return '🪑 Ngồi ghế';
    if (pose === 'kneeling_altar' || pose === 'kneeling_vip') return '🧎 Quỳ cầu nguyện';
    if (pose === 'praying') return '🙏 Chắp tay';
    if (pose === 'walking') return '🚶 Đang đi bộ';
    return '🧍 Đang đứng';
  }

  function renderOnlinePlayers(
    players = [],
    realCount = 0,
    totalCandles = 0,
    maxRealPlayers = 100,
    waitingQueueCount = 0
  ) {
    lastOnlinePlayersSnapshot = {
      players,
      realCount,
      totalCandles,
      maxRealPlayers,
      waitingQueueCount
    };

    const realPlayers = players.filter(
      (p) => p && !p.isBot && !/^(bot_|npc_)/i.test(String(p.playerId || ''))
    );
    const botPlayers = players.filter(
      (p) => p && (p.isBot || /^(bot_|npc_)/i.test(String(p.playerId || '')))
    );

    statRealOnline.textContent = String(realCount ?? realPlayers.length);
    if (statMaxOnline) statMaxOnline.textContent = String(maxRealPlayers || 100);
    if (statQueueOnline) statQueueOnline.textContent = String(waitingQueueCount || 0);
    statTotalOnline.textContent = String(botPlayers.length);
    statCandles.textContent = String(totalCandles || 0);

    if (playersTabRealCount) playersTabRealCount.textContent = String(realPlayers.length);
    if (playersTabBotCount) playersTabBotCount.textContent = String(botPlayers.length);

    if (btnPlayersFilterReal && btnPlayersFilterBots) {
      const showingReal = playersFilterMode !== 'bots';
      btnPlayersFilterReal.className = showingReal ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
      btnPlayersFilterBots.className = !showingReal ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
    }

    syncTrafficLiveFromOnlineStats(
      realCount ?? realPlayers.length,
      waitingQueueCount || 0,
      players.length,
      maxRealPlayers || 100
    );

    const visibleList = playersFilterMode === 'bots' ? botPlayers : realPlayers;

    if (!visibleList.length) {
      const emptyMsg =
        playersFilterMode === 'bots'
          ? 'Hiện không có Giáo dân AI nền nào đang hoạt động'
          : 'Chưa có người dùng thật trực tuyến trong nhà thờ';
      playersTbody.innerHTML = `<tr><td colspan="5" class="empty-cell">${emptyMsg}</td></tr>`;
      return;
    }

    playersTbody.innerHTML = visibleList
      .map((p) => {
        const gIcon = p.gender === 'female' ? '👩 Nữ' : '👨 Nam';
        const botTag = p.isBot ? ' <small style="color:#c8b08c">[AI nền]</small>' : '';
        const kickBtn = p.isBot
          ? '<small style="color:#a89272">Tự động</small>'
          : `<button type="button" class="btn-danger btn-sm" data-kick-id="${escapeHtml(p.playerId)}">Mời ra</button>`;
        return `
          <tr>
            <td><b>${escapeHtml(p.nickname)}</b>${botTag}</td>
            <td>${gIcon}</td>
            <td>${poseLabel(p.pose)} <small style="color:#a89272">(${p.x.toFixed(1)}, ${p.z.toFixed(1)})</small></td>
            <td>💬 ${p.messagesCount || 0} • 🕯️ ${p.candlesLitCount || 0}</td>
            <td>${kickBtn}</td>
          </tr>
        `;
      })
      .join('');
  }

  function setPlayersFilterMode(mode = 'real') {
    playersFilterMode = mode === 'bots' ? 'bots' : 'real';
    if (lastOnlinePlayersSnapshot) {
      renderOnlinePlayers(
        lastOnlinePlayersSnapshot.players,
        lastOnlinePlayersSnapshot.realCount,
        lastOnlinePlayersSnapshot.totalCandles,
        lastOnlinePlayersSnapshot.maxRealPlayers,
        lastOnlinePlayersSnapshot.waitingQueueCount
      );
    }
  }

  if (btnPlayersFilterReal) {
    btnPlayersFilterReal.addEventListener('click', () => setPlayersFilterMode('real'));
  }
  if (btnPlayersFilterBots) {
    btnPlayersFilterBots.addEventListener('click', () => setPlayersFilterMode('bots'));
  }

  playersTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kick-id]');
    if (!btn) return;
    const playerId = btn.getAttribute('data-kick-id');
    if (!playerId) return;
    if (!confirm('Mời người dùng này rời khỏi phòng Nhà Thờ?')) return;
    emitAdmin('admin:kickPlayer', { playerId });
  });

  function renderTrackOptions(tracks = [], selectedFile = '') {
    currentTracks = tracks;
    cfgCurrentTrack.innerHTML = tracks
      .map(
        (t) =>
          `<option value="${escapeHtml(t.filename)}" ${t.filename === selectedFile ? 'selected' : ''}>${escapeHtml(t.title)}</option>`
      )
      .join('');
  }

  function renderLiturgySetOptions(sets = [], selectedMode = 'random') {
    if (!cfgMassLiturgyMode) return;
    const normalized =
      !selectedMode || selectedMode === 'rotate' ? 'random' : String(selectedMode);
    const baseOpt =
      '<option value="random">🎲 Ngẫu nhiên mỗi Thánh Lễ (Bài Đọc I + Đáp Ca + Tin Mừng + Nhạc Lễ)</option>';
    const setOpts = (Array.isArray(sets) ? sets : [])
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}" ${s.id === normalized ? 'selected' : ''}>📖 Ghim chủ đề Tin Mừng: ${escapeHtml(s.themeTitle)} (vẫn random Bài Đọc I, Đáp Ca &amp; Nhạc)</option>`
      )
      .join('');
    cfgMassLiturgyMode.innerHTML = baseOpt + setOpts;
    cfgMassLiturgyMode.value = Array.from(cfgMassLiturgyMode.options).some(
      (o) => o.value === normalized
    )
      ? normalized
      : 'random';
  }

  function renderAdminQrPreview() {
    if (!adminQrPreviewImg || !adminQrPreviewEmpty) return;
    const customQr = String(currentSettingsCache.donationCustomQrFile || '').trim();
    const bankId = (cfgDonBankId && cfgDonBankId.value) || 'MB';
    const accNo = String((cfgDonAccNo && cfgDonAccNo.value) || '').replace(/\s+/g, '').trim();
    const accName = String((cfgDonAccName && cfgDonAccName.value) || '').trim();
    const prefix = String((cfgDonPrefix && cfgDonPrefix.value) || 'CONGICH').trim() || 'CONGICH';

    if (btnRemoveQr) {
      btnRemoveQr.classList.toggle('is-hidden', !customQr);
    }

    let url = '';
    if (customQr) {
      url = `/api/donations/custom-qr?v=${encodeURIComponent(currentSettingsCache.donationCustomQrUpdatedAt || Date.now())}`;
      if (adminQrModeNote) {
        adminQrModeNote.textContent = 'Đang hiển thị Ảnh Mã QR riêng bạn đã tải lên (ưu tiên hơn VietQR tự động).';
      }
    } else if (accNo) {
      const params = new URLSearchParams();
      params.set('amount', '50000');
      params.set('addInfo', prefix);
      if (accName) params.set('accountName', accName);
      url = `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(accNo)}-compact2.png?${params.toString()}`;
      if (adminQrModeNote) {
        adminQrModeNote.textContent = 'Đang dùng VietQR tự động theo Ngân hàng & Số tài khoản ở trên (tự nhúng số tiền & mã nội dung).';
      }
    } else if (adminQrModeNote) {
      adminQrModeNote.textContent =
        'Nhập Số tài khoản ở trên để tự sinh mã VietQR động, hoặc tải ảnh Mã QR cố định từ app ngân hàng lên bên dưới:';
    }

    if (!url) {
      adminQrPreviewImg.removeAttribute('src');
      adminQrPreviewImg.classList.add('is-hidden');
      adminQrPreviewEmpty.classList.remove('is-hidden');
      adminQrPreviewEmpty.textContent = 'Chưa có STK / QR';
      return;
    }

    adminQrPreviewImg.onload = () => {
      adminQrPreviewImg.classList.remove('is-hidden');
      adminQrPreviewEmpty.classList.add('is-hidden');
    };
    adminQrPreviewImg.onerror = () => {
      adminQrPreviewImg.classList.add('is-hidden');
      adminQrPreviewEmpty.classList.remove('is-hidden');
      adminQrPreviewEmpty.textContent = 'Lỗi ảnh QR';
    };
    adminQrPreviewImg.src = url;
  }

  function parseSingleTimeToken(raw = '') {
    const s = String(raw || '').trim();
    if (!s) return null;
    let hh = NaN;
    let mm = NaN;
    const colonMatch = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (colonMatch) {
      hh = Number(colonMatch[1]);
      mm = Number(colonMatch[2]);
    } else {
      const hMatch = /^(\d{1,2})[hH](\d{1,2})?$/.exec(s);
      if (hMatch) {
        hh = Number(hMatch[1]);
        mm = hMatch[2] !== undefined && hMatch[2] !== '' ? Number(hMatch[2]) : 0;
      }
    }
    if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
      return null;
    }
    return {
      hh,
      mm,
      totalMinutes: hh * 60 + mm,
      label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
    };
  }

  function parseScheduleTimesList(timesStr = '', withFallback = true) {
    const tokens = String(timesStr || '')
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const byMin = new Map();
    for (const tk of tokens) {
      const parsed = parseSingleTimeToken(tk);
      if (parsed) byMin.set(parsed.totalMinutes, parsed);
    }
    const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
    if (sorted.length > 0 || !withFallback) return sorted;
    return [{ hh: 17, mm: 30, totalMinutes: 1050, label: '17:30' }];
  }

  function formatIntervalVietnamese(min) {
    const m = Math.max(15, Math.min(720, Math.round(Number(min) || 30)));
    if (m >= 60 && m % 60 === 0) return `${m / 60} tiếng/lần`;
    if (m > 60) return `${Math.floor(m / 60)} tiếng ${m % 60} phút/lần`;
    return `${m} phút/lần`;
  }

  function buildPreviewDailySlots() {
    if (currentMassScheduleMode === 'interval') {
      const stepMin = Math.max(
        15,
        Math.min(720, Math.round(Number(cfgMassIntervalMin && cfgMassIntervalMin.value) || 30))
      );
      const allDay = cfgMassIntervalAllday ? cfgMassIntervalAllday.checked : true;
      const byMin = new Map();
      const addSlot = (totalMin) => {
        const norm = ((totalMin % 1440) + 1440) % 1440;
        const hh = Math.floor(norm / 60);
        const mm = norm % 60;
        byMin.set(norm, {
          hh,
          mm,
          totalMinutes: norm,
          label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
        });
      };

      if (allDay) {
        for (let m = 0; m < 1440; m += stepMin) {
          if (m > 0 && 1440 - m < Math.min(15, stepMin)) break;
          addSlot(m);
        }
      } else {
        const startP = parseSingleTimeToken(cfgMassIntervalStart && cfgMassIntervalStart.value) || {
          totalMinutes: 300
        };
        const endP = parseSingleTimeToken(cfgMassIntervalEnd && cfgMassIntervalEnd.value) || {
          totalMinutes: 1350
        };
        if (startP.totalMinutes <= endP.totalMinutes) {
          for (let m = startP.totalMinutes; m <= endP.totalMinutes; m += stepMin) {
            addSlot(m);
          }
        } else {
          const limit = endP.totalMinutes + 1440;
          for (let m = startP.totalMinutes; m <= limit; m += stepMin) {
            addSlot(m);
          }
        }
      }
      const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
      return sorted.length ? sorted : [{ hh: 17, mm: 30, totalMinutes: 1050, label: '17:30' }];
    }

    return parseScheduleTimesList(cfgMassTimes ? cfgMassTimes.value : '', true);
  }

  function renderFixedTimeTags() {
    if (!massFixedTags || !cfgMassTimes) return;
    const slots = parseScheduleTimesList(cfgMassTimes.value, false);
    const normalizedJoin = slots.map((s) => s.label).join(', ');

    if (!slots.length) {
      massFixedTags.innerHTML =
        '<span class="muted-note">Chưa có khung giờ hợp lệ (mặc định hệ thống sẽ lấy 17:30).</span>';
    } else {
      massFixedTags.innerHTML = slots
        .map(
          (sl) =>
            `<span class="mass-time-tag">🔔 ${escapeHtml(sl.label)}<button type="button" data-remove-mass-time="${escapeHtml(sl.label)}" title="Xóa khung giờ ${escapeHtml(sl.label)}">✕</button></span>`
        )
        .join('');
    }

    document.querySelectorAll('[data-fixed-preset]').forEach((btn) => {
      const presetSlots = parseScheduleTimesList(btn.getAttribute('data-fixed-preset') || '', false);
      const presetJoin = presetSlots.map((s) => s.label).join(', ');
      btn.classList.toggle('is-active', Boolean(normalizedJoin) && normalizedJoin === presetJoin);
    });
  }

  function syncMassScheduleUi() {
    const enabled = cfgMassScheduleOn ? cfgMassScheduleOn.checked : true;
    if (massScheduleBox) {
      massScheduleBox.classList.toggle('is-disabled', !enabled);
    }

    massModeTabs.forEach((tab) => {
      const mode = tab.getAttribute('data-sched-mode');
      tab.classList.toggle('is-active', mode === currentMassScheduleMode);
    });

    if (massPanelInterval) {
      massPanelInterval.classList.toggle('is-hidden', currentMassScheduleMode !== 'interval');
    }
    if (massPanelFixed) {
      massPanelFixed.classList.toggle('is-hidden', currentMassScheduleMode !== 'fixed');
    }

    const curInterval = Math.max(
      15,
      Math.min(720, Math.round(Number(cfgMassIntervalMin && cfgMassIntervalMin.value) || 30))
    );
    if (massIntervalPresets) {
      massIntervalPresets.querySelectorAll('[data-interval-min]').forEach((chip) => {
        chip.classList.toggle(
          'is-active',
          Number(chip.getAttribute('data-interval-min')) === curInterval
        );
      });
    }

    const allDay = cfgMassIntervalAllday ? cfgMassIntervalAllday.checked : true;
    if (massIntervalWindow) {
      massIntervalWindow.classList.toggle('is-hidden', allDay);
    }

    renderFixedTimeTags();

    if (massSchedulePreview) {
      if (!enabled) {
        massSchedulePreview.innerHTML =
          '⏸️ <b>Đang tắt lịch tự động:</b> Nhà thờ chỉ cử hành Thánh Lễ khi Admin bấm nút Bắt Đầu ở trên.';
      } else {
        const slots = buildPreviewDailySlots();
        const labels = slots.map((s) => s.label);
        const listPreview =
          labels.length <= 14
            ? labels.join(' • ')
            : `${labels.slice(0, 8).join(' • ')} ... ${labels.slice(-4).join(' • ')}`;

        if (currentMassScheduleMode === 'interval') {
          const rangeText = allDay
            ? 'Cả ngày 24/24'
            : `${(cfgMassIntervalStart && cfgMassIntervalStart.value) || '05:00'} → ${(cfgMassIntervalEnd && cfgMassIntervalEnd.value) || '22:30'}`;
          massSchedulePreview.innerHTML = `📅 <b>Lặp định kỳ (${escapeHtml(formatIntervalVietnamese(curInterval))} • ${escapeHtml(rangeText)}):</b> Tổng <b>${slots.length} ca lễ/ngày</b> — ${escapeHtml(listPreview)}`;
        } else {
          massSchedulePreview.innerHTML = `📅 <b>Khung giờ cố định:</b> Tổng <b>${slots.length} ca lễ/ngày</b> — ${escapeHtml(listPreview)}`;
        }
      }
    }
  }

  function populateSettingsForm(s = {}) {
    currentSettingsCache = { ...currentSettingsCache, ...s };
    cfgChurchTitle.value = s.churchTitle || 'NHÀ THỜ BÌNH AN';
    cfgWelcomeNotice.value = s.welcomeNotice || '';
    const activeTimeMode = ['auto', 'day', 'sunset', 'night'].includes(s.timeOverrideMode)
      ? s.timeOverrideMode
      : 'auto';
    if (cfgTimeOverrideMode) {
      cfgTimeOverrideMode.value = activeTimeMode;
    }
    adminTimeModeBtns.forEach((btn) => {
      const m = btn.getAttribute('data-admin-time-mode');
      btn.className = m === activeTimeMode ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
    });
    cfgMusicMode.value = s.musicMode || 'mp3';
    if (s.currentTrackFile && currentTracks.length) {
      renderTrackOptions(currentTracks, s.currentTrackFile);
    }
    cfgMusicVol.value = s.musicVolume ?? 0.42;
    valMusicVol.textContent = `${Math.round((s.musicVolume ?? 0.42) * 100)}%`;
    cfgTtsVol.value = s.ttsVolume ?? 0.88;
    valTtsVol.textContent = `${Math.round((s.ttsVolume ?? 0.88) * 100)}%`;
    cfgAmbientBots.checked = Boolean(s.ambientBotsEnabled);
    cfgAmbientCount.value = s.ambientBotsCount ?? 14;
    if (cfgMaxRealPlayers) cfgMaxRealPlayers.value = s.maxRealPlayers ?? 100;
    if (statMaxOnline && s.maxRealPlayers) statMaxOnline.textContent = String(s.maxRealPlayers);

    cfgMassTitle.value = s.massTitle || 'THÁNH LỄ CẦU BÌNH AN';
    cfgPriestName.value = s.massPriestName || 'Cha Giuse';
    if (document.activeElement !== cfgMassTimes) {
      cfgMassTimes.value = s.massTimes || '05:30, 17:30, 20:00';
    }
    currentMassScheduleMode = s.massScheduleMode === 'interval' ? 'interval' : 'fixed';
    if (cfgMassIntervalMin && document.activeElement !== cfgMassIntervalMin) {
      cfgMassIntervalMin.value = s.massIntervalMinutes ?? 30;
    }
    if (cfgMassIntervalAllday) {
      cfgMassIntervalAllday.checked = s.massIntervalAllDay !== false;
    }
    if (cfgMassIntervalStart) {
      cfgMassIntervalStart.value = s.massIntervalStart || '05:00';
    }
    if (cfgMassIntervalEnd) {
      cfgMassIntervalEnd.value = s.massIntervalEnd || '22:30';
    }
    cfgPriestVoice.value = s.massPriestVoiceStyle || 'warm_baritone';
    if (cfgMassLiturgyMode) {
      const modeVal =
        !s.massLiturgySetMode || s.massLiturgySetMode === 'rotate'
          ? 'random'
          : s.massLiturgySetMode;
      if (Array.from(cfgMassLiturgyMode.options).some((o) => o.value === modeVal)) {
        cfgMassLiturgyMode.value = modeVal;
      } else {
        cfgMassLiturgyMode.value = 'random';
      }
    }
    cfgMassScheduleOn.checked = s.massScheduleEnabled !== false;
    cfgMassVoiceOn.checked = s.massVoiceEnabled !== false;
    syncMassScheduleUi();

    if (cfgDonBankId) cfgDonBankId.value = s.donationBankId || 'MB';
    if (cfgDonBankName) cfgDonBankName.value = s.donationBankName || 'MB Bank';
    if (cfgDonAccNo) cfgDonAccNo.value = s.donationAccountNo || '';
    if (cfgDonAccName) cfgDonAccName.value = s.donationAccountName || 'NHA THO BINH AN';
    if (cfgDonPrefix) cfgDonPrefix.value = s.donationTransferPrefix || 'CONGICH';
    const maxMsgLen = Math.max(30, Math.min(120, Number(s.donationMaxMsgLen) || 80));
    if (cfgDonMaxMsg) cfgDonMaxMsg.value = maxMsgLen;
    if (inpManualDonMsg) {
      inpManualDonMsg.maxLength = maxMsgLen;
      inpManualDonMsg.placeholder = `Lời nhắn ngắn cầu nguyện (tối đa ${maxMsgLen} ký tự)...`;
    }
    if (cfgDonTitleLeft) cfgDonTitleLeft.value = s.donationTitleLeft || 'BẢNG VÀNG TOP CÔNG ÍCH';
    if (cfgDonTitleRight) cfgDonTitleRight.value = s.donationTitleRight || 'CÔNG ÍCH GẦN ĐÂY';
    if (cfgDonEnabled) cfgDonEnabled.checked = s.donationEnabled !== false;
    if (cfgDonShowAmount) cfgDonShowAmount.checked = s.donationShowAmount !== false;
    if (cfgDonAutoApprove) cfgDonAutoApprove.checked = Boolean(s.donationAutoApprove);

    renderAdminQrPreview();
  }

  cfgMusicVol.addEventListener('input', () => {
    valMusicVol.textContent = `${Math.round(Number(cfgMusicVol.value) * 100)}%`;
  });
  cfgTtsVol.addEventListener('input', () => {
    valTtsVol.textContent = `${Math.round(Number(cfgTtsVol.value) * 100)}%`;
  });

  function saveAllSettings(sourceBtn) {
    const normalizedFixedSlots = parseScheduleTimesList(cfgMassTimes.value, true);
    const normalizedMassTimes = normalizedFixedSlots.map((sl) => sl.label).join(', ');
    if (document.activeElement !== cfgMassTimes) {
      cfgMassTimes.value = normalizedMassTimes;
    }

    const payload = {
      churchTitle: cfgChurchTitle.value.trim(),
      welcomeNotice: cfgWelcomeNotice.value.trim(),
      timeOverrideMode: cfgTimeOverrideMode ? cfgTimeOverrideMode.value : 'auto',
      musicMode: cfgMusicMode.value,
      currentTrackFile: cfgCurrentTrack.value,
      musicVolume: Number(cfgMusicVol.value),
      ttsVolume: Number(cfgTtsVol.value),
      ambientBotsEnabled: cfgAmbientBots.checked,
      ambientBotsCount: Number(cfgAmbientCount.value),
      maxRealPlayers: cfgMaxRealPlayers ? Math.max(1, Math.min(500, Number(cfgMaxRealPlayers.value) || 100)) : 100,
      massTitle: cfgMassTitle.value.trim(),
      massPriestName: cfgPriestName.value.trim(),
      massScheduleMode: currentMassScheduleMode,
      massTimes: normalizedMassTimes,
      massIntervalMinutes: cfgMassIntervalMin
        ? Math.max(15, Math.min(720, Math.round(Number(cfgMassIntervalMin.value) || 30)))
        : 30,
      massIntervalAllDay: cfgMassIntervalAllday ? cfgMassIntervalAllday.checked : true,
      massIntervalStart: (cfgMassIntervalStart && cfgMassIntervalStart.value) || '05:00',
      massIntervalEnd: (cfgMassIntervalEnd && cfgMassIntervalEnd.value) || '22:30',
      massPriestVoiceStyle: cfgPriestVoice.value,
      massLiturgySetMode: cfgMassLiturgyMode ? cfgMassLiturgyMode.value : 'random',
      massScheduleEnabled: cfgMassScheduleOn.checked,
      massVoiceEnabled: cfgMassVoiceOn.checked,
      donationEnabled: cfgDonEnabled ? cfgDonEnabled.checked : true,
      donationAutoApprove: cfgDonAutoApprove ? cfgDonAutoApprove.checked : false,
      donationShowAmount: cfgDonShowAmount ? cfgDonShowAmount.checked : true,
      donationMaxMsgLen: cfgDonMaxMsg ? Number(cfgDonMaxMsg.value) || 80 : 80,
      donationBankId: cfgDonBankId ? cfgDonBankId.value : 'MB',
      donationBankName: cfgDonBankName ? cfgDonBankName.value.trim() : 'MB Bank',
      donationAccountNo: cfgDonAccNo ? cfgDonAccNo.value.trim() : '',
      donationAccountName: cfgDonAccName ? cfgDonAccName.value.trim() : 'NHA THO BINH AN',
      donationTransferPrefix: cfgDonPrefix ? cfgDonPrefix.value.trim() : 'CONGICH',
      donationTitleLeft: cfgDonTitleLeft ? cfgDonTitleLeft.value.trim() : 'BẢNG VÀNG TOP CÔNG ÍCH',
      donationTitleRight: cfgDonTitleRight ? cfgDonTitleRight.value.trim() : 'CÔNG ÍCH GẦN ĐÂY'
    };
    emitAdmin('admin:updateSettings', payload, (res) => {
      if (res && res.ok) {
        if (res.settings) {
          populateSettingsForm(res.settings);
        }
        const targetBtn =
          sourceBtn instanceof HTMLElement ? sourceBtn : btnSaveSettings;
        if (!targetBtn.dataset.origLabel) {
          targetBtn.dataset.origLabel = targetBtn.textContent;
        }
        clearTimeout(targetBtn.__saveFlashTimer);
        targetBtn.textContent = '✅ Đã Lưu!';
        targetBtn.__saveFlashTimer = setTimeout(() => {
          targetBtn.textContent = targetBtn.dataset.origLabel;
        }, 1500);
      }
    });
  }

  btnSaveSettings.addEventListener('click', () => saveAllSettings(btnSaveSettings));
  if (btnSaveMassSettings) {
    btnSaveMassSettings.addEventListener('click', () => saveAllSettings(btnSaveMassSettings));
  }
  if (btnSaveDonationSettings) {
    btnSaveDonationSettings.addEventListener('click', () => saveAllSettings(btnSaveDonationSettings));
  }
  cfgCurrentTrack.addEventListener('change', () => saveAllSettings(btnSaveSettings));
  cfgMusicMode.addEventListener('change', () => saveAllSettings(btnSaveSettings));
  if (cfgTimeOverrideMode) {
    cfgTimeOverrideMode.addEventListener('change', () => saveAllSettings(btnSaveSettings));
  }
  adminTimeModeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-admin-time-mode') || 'auto';
      if (cfgTimeOverrideMode) cfgTimeOverrideMode.value = mode;
      saveAllSettings(btn);
    });
  });
  cfgAmbientBots.addEventListener('change', () => saveAllSettings(btnSaveSettings));

  // Smart Mass Schedule Builder Interactions
  const massSaveTarget = () => btnSaveMassSettings || btnSaveSettings;

  massModeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextMode = tab.getAttribute('data-sched-mode') === 'interval' ? 'interval' : 'fixed';
      if (currentMassScheduleMode === nextMode) return;
      currentMassScheduleMode = nextMode;
      if (cfgMassScheduleOn && !cfgMassScheduleOn.checked) {
        cfgMassScheduleOn.checked = true;
      }
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  });

  if (massIntervalPresets) {
    massIntervalPresets.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-interval-min]');
      if (!chip) return;
      const mins = Math.max(15, Math.min(720, Number(chip.getAttribute('data-interval-min')) || 30));
      currentMassScheduleMode = 'interval';
      if (cfgMassIntervalMin) cfgMassIntervalMin.value = String(mins);
      if (cfgMassScheduleOn) cfgMassScheduleOn.checked = true;
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }

  if (cfgMassIntervalMin) {
    cfgMassIntervalMin.addEventListener('input', syncMassScheduleUi);
    cfgMassIntervalMin.addEventListener('change', () => {
      const clamped = Math.max(15, Math.min(720, Math.round(Number(cfgMassIntervalMin.value) || 30)));
      cfgMassIntervalMin.value = String(clamped);
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }

  if (cfgMassIntervalAllday) {
    cfgMassIntervalAllday.addEventListener('change', () => {
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }

  [cfgMassIntervalStart, cfgMassIntervalEnd].forEach((el) => {
    if (!el) return;
    el.addEventListener('change', () => {
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  });

  function addFixedMassTimeFromPicker() {
    if (!inpAddMassTime || !cfgMassTimes) return;
    const parsed = parseSingleTimeToken(inpAddMassTime.value);
    if (!parsed) return;
    const existing = parseScheduleTimesList(cfgMassTimes.value, false);
    const byMin = new Map(existing.map((s) => [s.totalMinutes, s]));
    byMin.set(parsed.totalMinutes, parsed);
    const merged = Array.from(byMin.values())
      .sort((a, b) => a.totalMinutes - b.totalMinutes)
      .map((s) => s.label)
      .join(', ');
    cfgMassTimes.value = merged;
    currentMassScheduleMode = 'fixed';
    if (cfgMassScheduleOn) cfgMassScheduleOn.checked = true;
    syncMassScheduleUi();
    saveAllSettings(massSaveTarget());
  }

  if (btnAddMassTime) {
    btnAddMassTime.addEventListener('click', addFixedMassTimeFromPicker);
  }
  if (inpAddMassTime) {
    inpAddMassTime.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addFixedMassTimeFromPicker();
      }
    });
  }

  if (massFixedTags) {
    massFixedTags.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-remove-mass-time]');
      if (!rmBtn || !cfgMassTimes) return;
      const targetLabel = rmBtn.getAttribute('data-remove-mass-time');
      const existing = parseScheduleTimesList(cfgMassTimes.value, false);
      if (existing.length <= 1) {
        alert('Cần giữ lại ít nhất 1 khung giờ (nếu muốn tắt lịch tự động, bạn hãy bỏ tích ô "Bật tự động cử hành Thánh Lễ").');
        return;
      }
      const remaining = existing.filter((s) => s.label !== targetLabel);
      cfgMassTimes.value = remaining.map((s) => s.label).join(', ');
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }

  document.querySelectorAll('[data-fixed-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-fixed-preset');
      if (!preset || !cfgMassTimes) return;
      cfgMassTimes.value = preset;
      currentMassScheduleMode = 'fixed';
      if (cfgMassScheduleOn) cfgMassScheduleOn.checked = true;
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  });

  if (cfgMassTimes) {
    cfgMassTimes.addEventListener('input', syncMassScheduleUi);
    cfgMassTimes.addEventListener('change', () => {
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }

  if (cfgMassScheduleOn) {
    cfgMassScheduleOn.addEventListener('change', () => {
      syncMassScheduleUi();
      saveAllSettings(massSaveTarget());
    });
  }
  if (cfgMassVoiceOn) {
    cfgMassVoiceOn.addEventListener('change', () => saveAllSettings(massSaveTarget()));
  }
  if (cfgPriestVoice) {
    cfgPriestVoice.addEventListener('change', () => saveAllSettings(massSaveTarget()));
  }
  if (cfgMassLiturgyMode) {
    cfgMassLiturgyMode.addEventListener('change', () => saveAllSettings(massSaveTarget()));
  }

  if (cfgDonBankId) {
    cfgDonBankId.addEventListener('change', () => {
      const opt = cfgDonBankId.options[cfgDonBankId.selectedIndex];
      const suggestedName = opt && opt.getAttribute('data-name');
      if (suggestedName && cfgDonBankName) {
        cfgDonBankName.value = suggestedName;
      }
      renderAdminQrPreview();
    });
  }
  [cfgDonAccNo, cfgDonAccName, cfgDonPrefix].forEach((inp) => {
    if (!inp) return;
    inp.addEventListener('input', () => {
      clearTimeout(window.__adminQrPrevTimer);
      window.__adminQrPrevTimer = setTimeout(renderAdminQrPreview, 300);
    });
  });

  function adminSwitchTrack(direction) {
    emitAdmin('admin:changeTrack', { direction }, (res) => {
      if (res && res.ok && res.track) {
        cfgCurrentTrack.value = res.track.filename;
      }
    });
  }

  btnAdminPrevTrack.addEventListener('click', () => adminSwitchTrack('prev'));
  btnAdminNextTrack.addEventListener('click', () => adminSwitchTrack('next'));
  btnAdminRandTrack.addEventListener('click', () => adminSwitchTrack('random'));

  btnSendBroadcast.addEventListener('click', () => {
    const msg = inpBroadcast.value.trim();
    if (!msg) return;
    emitAdmin('admin:broadcastAnnouncement', { message: msg, bell: 'altar' }, (res) => {
      if (res && res.ok) inpBroadcast.value = '';
    });
  });

  inpBroadcast.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') btnSendBroadcast.click();
  });

  function formatAdminCountdown(diffMs) {
    const totalSec = Math.max(0, Math.floor(diffMs / 1000));
    const hh = Math.floor(totalSec / 3600);
    const mm = Math.floor((totalSec % 3600) / 60);
    const ss = totalSec % 60;
    if (hh > 0) {
      return `${hh} giờ ${String(mm).padStart(2, '0')} phút ${String(ss).padStart(2, '0')} giây`;
    }
    return `${String(mm).padStart(2, '0')} phút ${String(ss).padStart(2, '0')} giây`;
  }

  function updateMassInfoBanner() {
    const m = latestMassState || {};
    if (m.active) {
      massLiveBadge.textContent = `Đang Lễ (${(m.stepIndex || 0) + 1}/${m.totalSteps || 15})`;
      massLiveBadge.classList.add('is-live');
      const randomMetaParts = [];
      if (m.liturgyThemeTitle) randomMetaParts.push(`Chủ đề: ${escapeHtml(m.liturgyThemeTitle)}`);
      if (m.firstReadingTitle) randomMetaParts.push(`Bài Đọc I: ${escapeHtml(m.firstReadingTitle)}`);
      if (m.psalmTitle) randomMetaParts.push(`Đáp Ca: ${escapeHtml(m.psalmTitle)}`);
      const randomMetaHtml = randomMetaParts.length
        ? `<div style="margin-top:4px;font-size:12px;color:#d6be96">🎲 ${randomMetaParts.join(' • ')}</div>`
        : '';
      massCurrentInfo.innerHTML = `<b>✟ ${escapeHtml(m.sectionTitle)} — ${escapeHtml(m.riteTitle)}</b><br/>${escapeHtml(m.subtitle || '')}${randomMetaHtml}`;
      return;
    }

    massLiveBadge.textContent = 'Đang nghỉ';
    massLiveBadge.classList.remove('is-live');
    if (m.nextScheduledTimeStr && m.nextScheduledAtMs) {
      const estNow = Date.now() + adminServerSkewMs;
      const diffMs = Math.max(0, Number(m.nextScheduledAtMs) - estNow);
      const modeDesc =
        m.scheduleMode === 'interval'
          ? `Lặp mỗi ${formatIntervalVietnamese(m.intervalMinutes || 30)}`
          : 'Khung giờ cố định';
      massCurrentInfo.innerHTML = `🔔 <b>Giờ Thánh Lễ tự động kế tiếp: ${escapeHtml(m.nextScheduledTimeStr)}</b> <span style="color:#c8b08c">(${escapeHtml(modeDesc)})</span> • Còn <b>${escapeHtml(formatAdminCountdown(diffMs))}</b>`;
    } else if (m.nextScheduledTimeStr) {
      massCurrentInfo.textContent = `🔔 Giờ Thánh Lễ tự động kế tiếp: ${m.nextScheduledTimeStr}`;
    } else {
      massCurrentInfo.textContent = '⏸️ Chưa bật lịch Thánh Lễ tự động.';
    }
  }

  function renderMassStatus(m = {}) {
    if (m && typeof m === 'object') {
      if (m.serverNowMs) {
        adminServerSkewMs = Number(m.serverNowMs) - Date.now();
      }
      latestMassState = { ...latestMassState, ...m };
    }
    updateMassInfoBanner();
  }

  setInterval(() => {
    if (latestMassState && !latestMassState.active && latestMassState.nextScheduledAtMs) {
      updateMassInfoBanner();
    }
  }, 1000);

  const btnRingTowerBell = document.getElementById('btn-ring-tower-bell');
  btnMassStart.addEventListener('click', () => emitAdmin('admin:startMass'));
  btnMassNext.addEventListener('click', () => emitAdmin('admin:nextMassStep'));
  btnMassCountdown.addEventListener('click', () => emitAdmin('admin:scheduleMassCountdown', { seconds: 60 }));
  if (btnRingTowerBell) {
    btnRingTowerBell.addEventListener('click', () => {
      emitAdmin('admin:ringTowerBell', {}, () => {});
    });
  }
  btnMassStop.addEventListener('click', () => emitAdmin('admin:stopMass'));

  // Upload MP3 (CSRF-protected Admin API)
  inpUploadMusic.addEventListener('change', async () => {
    const file = inpUploadMusic.files && inpUploadMusic.files[0];
    if (!file) return;
    uploadStatus.textContent = `Đang tải lên "${file.name}"...`;
    try {
      const buf = await file.arrayBuffer();
      const res = await adminFetch(
        `/api/music/upload?filename=${encodeURIComponent(file.name)}&title=${encodeURIComponent(file.name.replace(/\.[^.]+$/, ''))}`,
        {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'audio/mpeg' },
          body: buf
        }
      );
      const data = await res.json();
      if (data.ok) {
        uploadStatus.textContent = `✅ Đã thêm: ${data.track.title}`;
        renderTrackOptions(data.tracks, data.track.filename);
      } else {
        uploadStatus.textContent = `❌ Lỗi: ${data.error}`;
      }
    } catch (err) {
      uploadStatus.textContent = `❌ Lỗi tải nhạc: ${err.message}`;
    }
    inpUploadMusic.value = '';
  });

  // PostgreSQL Chat History (Authenticated Admin API — Strictly Real Users & Official System Notices)
  async function loadChatsTable() {
    const q = inpChatSearch.value.trim();
    try {
      const res = await adminFetch(`/api/chats?limit=80&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const rawRows = data && data.ok && Array.isArray(data.rows) ? data.rows : [];
      const realRows = rawRows.filter(
        (r) => r && !/^(bot_|npc_)/i.test(String(r.player_id || r.playerId || ''))
      );
      if (chatShownCountEl) chatShownCountEl.textContent = String(realRows.length);
      if (chatTotalCountEl) {
        chatTotalCountEl.textContent = String(
          Math.max(realRows.length, Number(data && data.total) || 0)
        );
      }
      if (!realRows.length) {
        chatsTbody.innerHTML =
          '<tr><td colspan="4" class="empty-cell">Chưa có tin nhắn hay lời cầu nguyện nào từ người dùng thật</td></tr>';
        return;
      }
      chatsTbody.innerHTML = realRows
        .map((r) => {
          const t = new Date(r.created_at).toLocaleString('vi-VN', { hour12: false });
          const icon = r.msg_type === 'system' ? '⛪' : r.gender === 'female' ? '👩' : '👨';
          return `
            <tr>
              <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(t)}</td>
              <td><b>${icon} ${escapeHtml(r.nickname)}</b></td>
              <td>${escapeHtml(r.message)}</td>
              <td><button type="button" class="btn-danger btn-sm" data-delete-chat-id="${Number(r.id)}">✕</button></td>
            </tr>
          `;
        })
        .join('');
    } catch (_e) {}
  }

  chatsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-chat-id]');
    if (!btn) return;
    const id = Number(btn.getAttribute('data-delete-chat-id'));
    if (!id) return;
    await adminFetch(`/api/chats/${id}`, { method: 'DELETE' });
    loadChatsTable();
  });

  btnChatRefresh.addEventListener('click', loadChatsTable);
  inpChatSearch.addEventListener('input', () => {
    clearTimeout(window.__chatSearchTimer);
    window.__chatSearchTimer = setTimeout(loadChatsTable, 250);
  });

  btnClearChats.addEventListener('click', async () => {
    if (!confirm('Xóa toàn bộ lịch sử chat PostgreSQL của bản Web?')) return;
    await adminFetch('/api/chats/clear', { method: 'POST' });
    loadChatsTable();
  });

  // ==========================================================================
  // HONOR BOARDS & BANK TRANSFER / QR DONATION ADMIN MANAGEMENT
  // ==========================================================================
  function formatVnd(amount) {
    return `${(Math.max(0, Math.round(Number(amount) || 0))).toLocaleString('vi-VN')}đ`;
  }

  function updateDonationStatsBadges({ pendingCount, approvedCount, totalApprovedAmount } = {}) {
    if (pendingCount !== undefined) {
      const p = Math.max(0, Number(pendingCount) || 0);
      if (statPendingDonations) statPendingDonations.textContent = String(p);
      if (donStatPendingInline) donStatPendingInline.textContent = String(p);
      if (statPendingChip) statPendingChip.classList.toggle('has-pending', p > 0);
    }
    if (approvedCount !== undefined && donStatApproved) {
      donStatApproved.textContent = String(Math.max(0, Number(approvedCount) || 0));
    }
    if (totalApprovedAmount !== undefined && donStatAmount) {
      donStatAmount.textContent = formatVnd(totalApprovedAmount);
    }
  }

  if (inpUploadQr) {
    inpUploadQr.addEventListener('change', async () => {
      const file = inpUploadQr.files && inpUploadQr.files[0];
      if (!file) return;
      if (qrUploadStatus) qrUploadStatus.textContent = `⏳ Đang tải ảnh QR "${file.name}"...`;
      try {
        const buf = await file.arrayBuffer();
        const res = await adminFetch(
          `/api/donations/qr-upload?filename=${encodeURIComponent(file.name)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'image/png' },
            body: buf
          }
        );
        const data = await res.json();
        if (data.ok && data.settings) {
          populateSettingsForm(data.settings);
          if (qrUploadStatus) qrUploadStatus.textContent = '✅ Đã cập nhật ảnh Mã QR riêng thành công!';
        } else if (qrUploadStatus) {
          qrUploadStatus.textContent = `❌ Lỗi: ${(data && data.error) || 'Không thể tải ảnh QR'}`;
        }
      } catch (err) {
        if (qrUploadStatus) qrUploadStatus.textContent = `❌ Lỗi tải ảnh QR: ${err.message}`;
      }
      inpUploadQr.value = '';
    });
  }

  if (btnRemoveQr) {
    btnRemoveQr.addEventListener('click', async () => {
      if (!confirm('Gỡ ảnh Mã QR riêng và quay lại dùng mã VietQR tự động theo Số tài khoản?')) return;
      try {
        const res = await adminFetch('/api/donations/qr-upload', { method: 'DELETE' });
        const data = await res.json();
        if (data.ok && data.settings) {
          populateSettingsForm(data.settings);
          if (qrUploadStatus) qrUploadStatus.textContent = '✅ Đã gỡ ảnh QR riêng, chuyển sang VietQR tự động.';
        }
      } catch (err) {
        if (qrUploadStatus) qrUploadStatus.textContent = `❌ Lỗi: ${err.message}`;
      }
    });
  }

  async function loadDonationsTable() {
    if (!donationsTbody) return;
    const status = (selDonFilter && selDonFilter.value) || 'all';
    const q = (inpDonSearch && inpDonSearch.value.trim()) || '';
    try {
      const res = await adminFetch(
        `/api/donations?limit=150&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (!data || !data.ok) return;

      updateDonationStatsBadges({
        pendingCount: data.pendingCount,
        approvedCount: data.approvedCount,
        totalApprovedAmount: data.totalApprovedAmount
      });

      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (!rows.length) {
        donationsTbody.innerHTML =
          '<tr><td colspan="6" class="empty-cell">Không có bản ghi Bảng Công Ích nào khớp bộ lọc</td></tr>';
        return;
      }

      donationsTbody.innerHTML = rows
        .map((r) => {
          const t = new Date(r.createdAt || Date.now()).toLocaleString('vi-VN', { hour12: false });
          const isPending = r.status !== 'approved';
          const statusBadge = isPending
            ? '<span class="status-pill is-pending">⏳ Chờ duyệt</span>'
            : '<span class="status-pill is-approved">✅ Đã lên bảng</span>';
          const approveBtn = isPending
            ? `<button type="button" class="btn-success" data-approve-don-id="${Number(r.id)}">✓ Duyệt</button>`
            : '';
          const codeHtml = r.transferCode
            ? `<span class="don-code-sub">${escapeHtml(r.transferCode)}</span>`
            : '';
          const conflictBadgeHtml = r.nameConflictWarning
            ? '<div style="margin-top:3px;font-size:11px;color:#ffbe6b" title="Tên trùng với nhà hảo tâm đã duyệt trước đó nhưng gửi từ phiên trình duyệt khác">⚠️ Trùng tên nhà hảo tâm khác phiên</div>'
            : '';
          const msgHtml = r.message ? `“${escapeHtml(r.message)}”` : '<span style="color:#8d785b">—</span>';

          return `
            <tr>
              <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(t)}</td>
              <td><b>${escapeHtml(r.donorName)}</b>${conflictBadgeHtml}</td>
              <td style="white-space:nowrap"><b style="color:#ffe094">${escapeHtml(formatVnd(r.amount))}</b>${codeHtml}</td>
              <td class="don-msg-cell">${msgHtml}</td>
              <td>${statusBadge}</td>
              <td style="white-space:nowrap">
                <div style="display:flex;gap:6px;align-items:center">
                  ${approveBtn}
                  <button type="button" class="btn-danger btn-sm" data-delete-don-id="${Number(r.id)}" title="Xóa bản ghi">✕</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (_e) {}
  }

  if (donationsTbody) {
    donationsTbody.addEventListener('click', async (e) => {
      const approveBtn = e.target.closest('[data-approve-don-id]');
      if (approveBtn) {
        const id = Number(approveBtn.getAttribute('data-approve-don-id'));
        if (!id) return;
        approveBtn.disabled = true;
        approveBtn.textContent = '...';
        try {
          await adminFetch(`/api/donations/${id}/approve`, { method: 'POST' });
          await loadDonationsTable();
        } catch (_e) {
          approveBtn.disabled = false;
          approveBtn.textContent = '✓ Duyệt';
        }
        return;
      }

      const delBtn = e.target.closest('[data-delete-don-id]');
      if (delBtn) {
        const id = Number(delBtn.getAttribute('data-delete-don-id'));
        if (!id) return;
        if (!confirm('Xóa bản ghi Công Ích này khỏi danh sách?')) return;
        await adminFetch(`/api/donations/${id}`, { method: 'DELETE' });
        await loadDonationsTable();
      }
    });
  }

  if (btnAddManualDon) {
    btnAddManualDon.addEventListener('click', async () => {
      const donorName = String((inpManualDonName && inpManualDonName.value) || '').trim();
      const amount = Math.round(Number(inpManualDonAmount && inpManualDonAmount.value) || 0);
      const message = String((inpManualDonMsg && inpManualDonMsg.value) || '').trim();

      if (!donorName) {
        if (manualDonFeedback) manualDonFeedback.textContent = '⚠️ Vui lòng nhập Tên ghi danh trước khi thêm.';
        if (inpManualDonName) inpManualDonName.focus();
        return;
      }

      btnAddManualDon.disabled = true;
      if (manualDonFeedback) manualDonFeedback.textContent = '⏳ Đang ghi danh lên Bảng Công Ích 2 bên...';
      try {
        const res = await adminFetch('/api/donations/manual', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ donorName, amount, message })
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          if (manualDonFeedback) {
            manualDonFeedback.textContent = `❌ ${(data && data.error) || 'Không thể thêm vinh danh'}`;
          }
        } else {
          if (inpManualDonName) inpManualDonName.value = '';
          if (inpManualDonMsg) inpManualDonMsg.value = '';
          if (manualDonFeedback) {
            manualDonFeedback.textContent = `✅ Đã ghi danh "${data.donation.donorName}" lên Bảng Công Ích 2 bên!`;
          }
          await loadDonationsTable();
        }
      } catch (err) {
        if (manualDonFeedback) manualDonFeedback.textContent = `❌ Lỗi: ${err.message}`;
      } finally {
        btnAddManualDon.disabled = false;
      }
    });
  }

  if (btnDonRefresh) btnDonRefresh.addEventListener('click', loadDonationsTable);
  if (selDonFilter) selDonFilter.addEventListener('change', loadDonationsTable);
  if (inpDonSearch) {
    inpDonSearch.addEventListener('input', () => {
      clearTimeout(window.__donSearchTimer);
      window.__donSearchTimer = setTimeout(loadDonationsTable, 250);
    });
  }

  if (btnClearPendingDon) {
    btnClearPendingDon.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ các yêu cầu Công Ích đang ở trạng thái "Chờ duyệt"?')) return;
      await adminFetch('/api/donations/clear?mode=pending', { method: 'POST' });
      loadDonationsTable();
    });
  }

  if (btnClearAllDon) {
    btnClearAllDon.addEventListener('click', async () => {
      if (!confirm('CẢNH BÁO: Xóa TOÀN BỘ danh sách trên Bảng Công Ích 2 bên? Thao tác này không thể hoàn tác.')) return;
      await adminFetch('/api/donations/clear?mode=all', { method: 'POST' });
      loadDonationsTable();
    });
  }

  // ==========================================================================
  // PARISH COMMUNITY HALL — GOOD DEEDS PHOTO + STORY ADMIN MANAGEMENT
  // ==========================================================================
  function updateGoodDeedsStatsBadges({ pendingCount, approvedCount } = {}) {
    if (pendingCount !== undefined) {
      const p = Math.max(0, Number(pendingCount) || 0);
      if (statPendingDeeds) statPendingDeeds.textContent = String(p);
      if (gdStatPendingInline) gdStatPendingInline.textContent = String(p);
      if (statPendingDeedsChip) statPendingDeedsChip.classList.toggle('has-pending', p > 0);
    }
    if (approvedCount !== undefined && gdStatApproved) {
      gdStatApproved.textContent = String(Math.max(0, Number(approvedCount) || 0));
    }
  }

  async function loadGoodDeedsTable() {
    if (!goodDeedsTbody) return;
    const status = (selGdFilter && selGdFilter.value) || 'all';
    const q = (inpGdSearch && inpGdSearch.value.trim()) || '';
    try {
      const res = await adminFetch(
        `/api/good-deeds?limit=150&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (!data || !data.ok) return;

      updateGoodDeedsStatsBadges({
        pendingCount: data.pendingCount,
        approvedCount: data.approvedCount
      });

      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (!rows.length) {
        goodDeedsTbody.innerHTML =
          '<tr><td colspan="6" class="empty-cell">Chưa có bài chia sẻ Ảnh Việc Tốt nào khớp bộ lọc</td></tr>';
        return;
      }

      goodDeedsTbody.innerHTML = rows
        .map((r) => {
          const t = new Date(r.createdAt || Date.now()).toLocaleString('vi-VN', { hour12: false });
          const isPending = r.status !== 'approved';
          const statusBadge = isPending
            ? '<span class="status-pill is-pending">⏳ Chờ duyệt</span>'
            : '<span class="status-pill is-approved">✅ Đã treo tường</span>';
          const approveBtn = isPending
            ? `<button type="button" class="btn-success" data-approve-gd-id="${Number(r.id)}">✓ Duyệt lên tường</button>`
            : '';
          const imgUrl = r.imageUrl || `/api/good-deeds/image/${encodeURIComponent(r.imageFile || '')}`;
          const ipShort = r.ipHash ? String(r.ipHash).slice(0, 10) : '—';

          return `
            <tr>
              <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(t)}</td>
              <td>
                <a href="${escapeHtml(imgUrl)}" target="_blank" rel="noopener noreferrer" class="gd-thumb-link" title="Bấm để xem ảnh gốc kích thước lớn">
                  <img src="${escapeHtml(imgUrl)}" alt="Ảnh Việc Tốt" class="gd-thumb-img" loading="lazy" />
                </a>
              </td>
              <td>
                <b>${escapeHtml(r.authorName)}</b>
                <div><span class="gd-ip-badge" title="Mã băm IP (giới hạn 1 bài/IP)">IP#${escapeHtml(ipShort)}</span></div>
              </td>
              <td class="gd-story-cell">“${escapeHtml(r.story)}”</td>
              <td>${statusBadge}</td>
              <td style="white-space:nowrap">
                <div style="display:flex;gap:6px;align-items:center">
                  ${approveBtn}
                  <button type="button" class="btn-danger btn-sm" data-delete-gd-id="${Number(r.id)}" title="Xóa bài & giải phóng lượt IP này">✕</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (_e) {}
  }

  if (goodDeedsTbody) {
    goodDeedsTbody.addEventListener('click', async (e) => {
      const approveBtn = e.target.closest('[data-approve-gd-id]');
      if (approveBtn) {
        const id = Number(approveBtn.getAttribute('data-approve-gd-id'));
        if (!id) return;
        approveBtn.disabled = true;
        approveBtn.textContent = '...';
        try {
          await adminFetch(`/api/good-deeds/${id}/approve`, { method: 'POST' });
          await loadGoodDeedsTable();
        } catch (_e) {
          approveBtn.disabled = false;
          approveBtn.textContent = '✓ Duyệt lên tường';
        }
        return;
      }

      const delBtn = e.target.closest('[data-delete-gd-id]');
      if (delBtn) {
        const id = Number(delBtn.getAttribute('data-delete-gd-id'));
        if (!id) return;
        if (!confirm('Xóa bài Ảnh Việc Tốt này (đồng thời xóa file ảnh và mở lại lượt gửi cho IP đó)?')) return;
        await adminFetch(`/api/good-deeds/${id}`, { method: 'DELETE' });
        await loadGoodDeedsTable();
      }
    });
  }

  if (btnGdRefresh) btnGdRefresh.addEventListener('click', loadGoodDeedsTable);
  if (selGdFilter) selGdFilter.addEventListener('change', loadGoodDeedsTable);
  if (inpGdSearch) {
    inpGdSearch.addEventListener('input', () => {
      clearTimeout(window.__gdSearchTimer);
      window.__gdSearchTimer = setTimeout(loadGoodDeedsTable, 250);
    });
  }

  if (btnClearPendingGd) {
    btnClearPendingGd.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ các bài Ảnh Việc Tốt đang ở trạng thái "Chờ duyệt"?')) return;
      await adminFetch('/api/good-deeds/clear?mode=pending', { method: 'POST' });
      loadGoodDeedsTable();
    });
  }

  if (btnClearAllGd) {
    btnClearAllGd.addEventListener('click', async () => {
      if (!confirm('CẢNH BÁO: Xóa TOÀN BỘ Ảnh & Câu Chuyện Việc Tốt trên tường Nhà Sinh Hoạt? Thao tác này không thể hoàn tác.')) return;
      await adminFetch('/api/good-deeds/clear?mode=all', { method: 'POST' });
      loadGoodDeedsTable();
    });
  }

  // Logout
  btnLogout.addEventListener('click', async () => {
    if (!confirm('Bạn có chắc muốn đăng xuất khỏi Bảng Điều Khiển Admin?')) return;
    try {
      await adminFetch('/api/admin/logout', { method: 'POST' });
    } catch (_e) {}
    redirectToLogin(false);
  });

  // Change Password Modal
  function showPwdAlert(msg, isSuccess = false) {
    pwdAlert.textContent = msg;
    pwdAlert.className = `alert-box is-visible ${isSuccess ? 'alert-success' : 'alert-error'}`;
  }

  function closePwdModal() {
    pwdModal.classList.remove('is-open');
    pwdModal.setAttribute('aria-hidden', 'true');
    pwdAlert.className = 'alert-box';
    inpCurPwd.value = '';
    inpNewPwd.value = '';
    inpConfirmPwd.value = '';
  }

  btnOpenPwdModal.addEventListener('click', () => {
    inpNewUsername.value = (currentAdminUser && currentAdminUser.username) || 'admin';
    pwdAlert.className = 'alert-box';
    pwdModal.classList.add('is-open');
    pwdModal.setAttribute('aria-hidden', 'false');
    inpCurPwd.focus();
  });

  btnClosePwdModal.addEventListener('click', closePwdModal);
  btnCancelPwd.addEventListener('click', closePwdModal);
  pwdModal.addEventListener('click', (e) => {
    if (e.target === pwdModal) closePwdModal();
  });

  let isRotatingOwnPassword = false;

  pwdForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pwdAlert.className = 'alert-box';

    const newUsername = inpNewUsername.value.trim();
    const currentPassword = inpCurPwd.value;
    const newPassword = inpNewPwd.value;
    const confirmPassword = inpConfirmPwd.value;

    if (newPassword.length < 8) {
      showPwdAlert('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showPwdAlert('Xác nhận mật khẩu mới không trùng khớp.');
      return;
    }

    btnSubmitPwd.disabled = true;
    btnSubmitPwd.textContent = '⏳ Đang lưu...';
    isRotatingOwnPassword = true;

    try {
      const res = await adminFetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newUsername,
          currentPassword,
          newPassword
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        isRotatingOwnPassword = false;
        showPwdAlert(data.error || 'Không thể đổi mật khẩu.');
        return;
      }

      csrfToken = data.csrfToken || csrfToken;
      if (data.user) {
        currentAdminUser = data.user;
        adminUsernameEl.textContent = data.user.username;
      }
      if (socket) {
        try {
          socket.removeAllListeners('admin:unauthorized');
          socket.disconnect();
        } catch (_e) {}
      }
      isRotatingOwnPassword = false;
      connectAdminSocket();

      showPwdAlert('✅ Đã cập nhật thông tin mật khẩu Admin thành công!', true);
      inpCurPwd.value = '';
      inpNewPwd.value = '';
      inpConfirmPwd.value = '';
      setTimeout(closePwdModal, 1200);
    } catch (err) {
      isRotatingOwnPassword = false;
      showPwdAlert('Lỗi kết nối: ' + (err.message || err));
    } finally {
      btnSubmitPwd.disabled = false;
      btnSubmitPwd.textContent = '💾 Cập Nhật Bảo Mật';
    }
  });

  let chatsReloadTimer = null;
  let donationsReloadTimer = null;
  let confessionsReloadTimer = null;
  let goodDeedsReloadTimer = null;
  const pendingHiddenReloads = {
    chats: false,
    donations: false,
    confessions: false,
    goodDeeds: false,
    health: false,
    traffic: false
  };

  function scheduleLoadChatsTable(delayMs = 800) {
    if (document.hidden) {
      pendingHiddenReloads.chats = true;
      return;
    }
    if (chatsReloadTimer) return;
    chatsReloadTimer = setTimeout(() => {
      chatsReloadTimer = null;
      if (document.hidden) {
        pendingHiddenReloads.chats = true;
        return;
      }
      if (!inpChatSearch || !inpChatSearch.value.trim()) {
        loadChatsTable();
      }
    }, delayMs);
  }

  function scheduleLoadDonationsTable(delayMs = 800) {
    if (document.hidden) {
      pendingHiddenReloads.donations = true;
      return;
    }
    if (donationsReloadTimer) return;
    donationsReloadTimer = setTimeout(() => {
      donationsReloadTimer = null;
      if (document.hidden) {
        pendingHiddenReloads.donations = true;
        return;
      }
      loadDonationsTable();
    }, delayMs);
  }

  function scheduleLoadGoodDeedsTable(delayMs = 800) {
    if (document.hidden) {
      pendingHiddenReloads.goodDeeds = true;
      return;
    }
    if (goodDeedsReloadTimer) return;
    goodDeedsReloadTimer = setTimeout(() => {
      goodDeedsReloadTimer = null;
      if (document.hidden) {
        pendingHiddenReloads.goodDeeds = true;
        return;
      }
      loadGoodDeedsTable();
    }, delayMs);
  }

  function scheduleLoadConfessionsTable(delayMs = 800) {
    if (document.hidden) {
      pendingHiddenReloads.confessions = true;
      return;
    }
    if (confessionsReloadTimer) return;
    confessionsReloadTimer = setTimeout(() => {
      confessionsReloadTimer = null;
      if (document.hidden) {
        pendingHiddenReloads.confessions = true;
        return;
      }
      loadConfessionsTable();
    }, delayMs);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !currentAdminUser) return;
    if (pendingHiddenReloads.chats) {
      pendingHiddenReloads.chats = false;
      if (!inpChatSearch || !inpChatSearch.value.trim()) loadChatsTable();
    }
    if (pendingHiddenReloads.donations) {
      pendingHiddenReloads.donations = false;
      loadDonationsTable();
    }
    if (pendingHiddenReloads.goodDeeds) {
      pendingHiddenReloads.goodDeeds = false;
      loadGoodDeedsTable();
    }
    if (pendingHiddenReloads.confessions) {
      pendingHiddenReloads.confessions = false;
      loadConfessionsTable();
    }
    if (pendingHiddenReloads.health) {
      pendingHiddenReloads.health = false;
      refreshInfraHealth();
    }
    if (pendingHiddenReloads.traffic) {
      pendingHiddenReloads.traffic = false;
      loadTrafficChart({ silent: true });
    }
  });

  // Connect authenticated Admin Socket.IO only after verifying session
  function connectAdminSocket() {
    socket = window.io({
      auth: { adminClient: true }
    });

    socket.on('admin:unauthorized', () => {
      if (isRotatingOwnPassword) return;
      redirectToLogin(true);
    });

    socket.on('church:init', (snap) => {
      renderTrackOptions(snap.musicPlaylist || [], snap.settings && snap.settings.currentTrackFile);
      renderLiturgySetOptions(
        snap.liturgySets || [],
        (snap.settings && snap.settings.massLiturgySetMode) || 'random'
      );
      populateSettingsForm(snap.settings || {});
      renderOnlinePlayers(
        snap.players || [],
        snap.realOnlineCount || 0,
        snap.totalCandlesLit || 0,
        snap.maxRealPlayers || (snap.settings && snap.settings.maxRealPlayers) || 100,
        snap.waitingQueueCount || 0
      );
      renderMassStatus(snap.mass || {});
      if (snap.pendingDonationsCount !== undefined) {
        updateDonationStatsBadges({ pendingCount: snap.pendingDonationsCount });
      }
      if (snap.pendingGoodDeedsCount !== undefined) {
        updateGoodDeedsStatsBadges({ pendingCount: snap.pendingGoodDeedsCount });
      }
      if (snap.confessionalAdminLive) {
        renderConfessionalLiveState(snap.confessionalAdminLive);
      }
      loadChatsTable();
      loadDonationsTable();
      loadGoodDeedsTable();
      loadConfessionsTable();
      if (activeAdminTab === 'monitoring') {
        loadTrafficChart();
        loadSecurityLogsTable();
      }
    });

    socket.on('church:settingsUpdated', (s) => {
      if (s && typeof s === 'object') {
        populateSettingsForm(s);
      }
    });

    socket.on('admin:donationPending', ({ pendingCount } = {}) => {
      updateDonationStatsBadges({ pendingCount });
      scheduleLoadDonationsTable();
    });

    socket.on('admin:donationsUpdated', (stats = {}) => {
      updateDonationStatsBadges(stats);
      scheduleLoadDonationsTable();
    });

    socket.on('admin:goodDeedPending', ({ pendingCount } = {}) => {
      updateGoodDeedsStatsBadges({ pendingCount });
      scheduleLoadGoodDeedsTable();
    });

    socket.on('admin:goodDeedsUpdated', (stats = {}) => {
      updateGoodDeedsStatsBadges(stats);
      scheduleLoadGoodDeedsTable();
    });

    socket.on('church:trackChanged', ({ filename } = {}) => {
      if (filename) cfgCurrentTrack.value = filename;
    });

    socket.on(
      'church:onlineStats',
      ({ players, realOnlineCount, maxRealPlayers, waitingQueueCount, totalCandlesLit }) => {
        renderOnlinePlayers(
          players || [],
          realOnlineCount || 0,
          totalCandlesLit || 0,
          maxRealPlayers || currentSettingsCache.maxRealPlayers || 100,
          waitingQueueCount || 0
        );
      }
    );

    socket.on('church:massState', (m) => {
      renderMassStatus(m);
    });

    socket.on('church:chatMessage', (msg) => {
      if (msg && (msg.isBot || /^(bot_|npc_)/i.test(String(msg.playerId || '')))) return;
      if (!inpChatSearch.value.trim()) scheduleLoadChatsTable();
    });

    socket.on('church:candleLit', (pkt) => {
      if (pkt && (pkt.isBot || /^(bot_|npc_)/i.test(String(pkt.playerId || '')))) return;
      if (!inpChatSearch.value.trim()) scheduleLoadChatsTable();
    });

    socket.on('admin:confessionalLive', (liveState) => {
      renderConfessionalLiveState(liveState);
    });

    socket.on('admin:confessionRecordUpdated', () => {
      scheduleLoadConfessionsTable();
    });

    socket.on('admin:confessionDeleted', () => {
      scheduleLoadConfessionsTable();
    });

    socket.on('admin:confessionsCleared', () => {
      scheduleLoadConfessionsTable();
    });

    socket.on('admin:trafficJoin', () => {
      if (activeAdminTab === 'monitoring') {
        handleLiveTrafficJoin();
      }
    });

    socket.on('admin:anomalyAlert', () => {
      if (activeAdminTab === 'monitoring') {
        scheduleLoadSecurityLogsTable(350);
      } else {
        unreadAnomaliesCount += 1;
        updateAnomalyTabBadge();
      }
    });
  }

  // ==========================================================================
  // CONFESSIONAL BOOTH ADMIN LIVE MONITOR & CONFESSION LOGS (ADMIN-ONLY)
  // ==========================================================================
  function renderConfessionalLiveState(live = {}) {
    const queueList = Array.isArray(live.queue) ? live.queue : [];
    if (cfStatQueue) {
      cfStatQueue.textContent = String(queueList.length);
    }

    if (cfLiveActive) {
      if (live.busy && live.active) {
        const a = live.active;
        const gIcon = a.gender === 'female' ? '👩' : '👨';
        const remSec = Math.max(0, Math.ceil((Number(a.remainingMs) || 0) / 1000));
        const remMm = String(Math.floor(remSec / 60)).padStart(2, '0');
        const remSs = String(remSec % 60).padStart(2, '0');
        const maxMin = Math.max(1, Math.round((Number(a.maxDurationMs || live.maxDurationMs) || 300000) / 60000));
        const timePill = `<span style="margin-left:6px;padding:2px 8px;border-radius:999px;background:rgba(240,194,94,0.16);border:1px solid rgba(240,194,94,0.4);color:#ffe29c;font-variant-numeric:tabular-nums">⏱️ Còn ${remMm}:${remSs} / 0${maxMin}:00</span>`;
        const penanceNote = a.penanceTitle
          ? ` • Kinh giao: <b>${escapeHtml(a.penanceTitle)}</b> (${a.penanceCompleted ? '✅ Đã đọc' : '⏳ Chưa đọc'})`
          : '';
        cfLiveActive.innerHTML =
          `🔴 <b>${gIcon} ${escapeHtml(a.nickname)}</b> <small style="color:#c8b08c">[${escapeHtml(a.playerId)}]</small>${timePill}` +
          ` — Đã thưa: <b>${Number(a.turnsCount) || 0}</b> lượt${penanceNote}`;
      } else if (live.massActive) {
        cfLiveActive.innerHTML =
          '⛪ <b style="color:#ffd884">Đang cử hành Thánh Lễ</b> — Tạm ngưng nhận xưng tội đến khi tan Lễ';
      } else {
        cfLiveActive.innerHTML = '🟢 Đang trống — Sẵn sàng đón hối nhân tiếp theo';
      }
    }

    if (cfLiveQueue) {
      if (!queueList.length) {
        cfLiveQueue.innerHTML = '<span style="color:#a89272">Chưa có người xếp hàng bên ngoài</span>';
      } else {
        cfLiveQueue.innerHTML = queueList
          .map((q) => {
            const gIcon = q.gender === 'female' ? '👩' : '👨';
            return `<span style="display:inline-block;margin-right:10px;margin-bottom:4px;padding:3px 9px;border-radius:999px;background:rgba(240,194,94,0.14);border:1px solid rgba(240,194,94,0.35)"><b>#${Number(q.position)}</b> ${gIcon} ${escapeHtml(q.nickname)} <small style="color:#c8b08c">(${Number(q.waitingSec) || 0}s)</small></span>`;
          })
          .join('');
      }
    }
  }

  async function loadConfessionsTable() {
    if (!confessionsTbody) return;
    const status = (selCfFilter && selCfFilter.value) || 'all';
    const q = (inpCfSearch && inpCfSearch.value.trim()) || '';

    try {
      const res = await adminFetch(
        `/api/confessions?limit=80&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (!data || !data.ok) return;

      if (data.live) {
        renderConfessionalLiveState(data.live);
      }
      if (cfStatTotal) cfStatTotal.textContent = String(data.totalAll ?? data.total ?? 0);
      if (cfStatAbsolved) cfStatAbsolved.textContent = String(data.absolvedCount ?? 0);

      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (!rows.length) {
        confessionsTbody.innerHTML =
          '<tr><td colspan="6" class="empty-cell">Chưa có nhật ký xưng tội nào phù hợp</td></tr>';
        return;
      }

      confessionsTbody.innerHTML = rows
        .map((r) => {
          const tIn = new Date(Number(r.createdAt) || Date.now()).toLocaleString('vi-VN', {
            hour12: false
          });
          const gIcon = r.gender === 'female' ? '👩 Nữ' : '👨 Nam';
          const penanceTag = r.penancePrayer
            ? `<div class="cf-penance-tag">📿 ${escapeHtml(r.penancePrayer)} — ${r.penanceCompleted ? '✅ Đã đọc kinh' : '⏳ Chưa đọc'}</div>`
            : '';

          let statusPill = '<span class="status-pill is-pending">🚪 Đã rời bục</span>';
          if (r.penanceCompleted || r.status === 'absolved') {
            statusPill = '<span class="status-pill is-approved">✨ Đã đọc kinh &amp; Xá giải</span>';
          } else if (r.status === 'active') {
            statusPill = '<span class="status-pill is-active-booth">🔴 Đang trong bục</span>';
          }

          return `
            <tr>
              <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(tIn)}</td>
              <td>
                <b>${escapeHtml(r.nickname)}</b>
                <div style="font-size:11.5px;color:#c8b08c">${gIcon} • <code>${escapeHtml(r.playerId)}</code></div>
              </td>
              <td class="cf-text-cell">${escapeHtml(r.confessionText)}</td>
              <td class="cf-advice-cell">${penanceTag}<div>${escapeHtml(r.priestAdvice)}</div></td>
              <td>${statusPill}</td>
              <td>
                <button type="button" class="btn-danger btn-sm" data-delete-cf-id="${Number(r.id)}">✕</button>
              </td>
            </tr>
          `;
        })
        .join('');
    } catch (_e) {}
  }

  if (confessionsTbody) {
    confessionsTbody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete-cf-id]');
      if (!btn) return;
      const id = Number(btn.getAttribute('data-delete-cf-id'));
      if (!id) return;
      if (!confirm('Xóa bản ghi nhật ký xưng tội này?')) return;
      await adminFetch(`/api/confessions/${id}`, { method: 'DELETE' });
      loadConfessionsTable();
    });
  }

  if (btnCfRefresh) {
    btnCfRefresh.addEventListener('click', loadConfessionsTable);
  }
  if (selCfFilter) {
    selCfFilter.addEventListener('change', loadConfessionsTable);
  }
  if (inpCfSearch) {
    inpCfSearch.addEventListener('input', () => {
      clearTimeout(window.__cfSearchTimer);
      window.__cfSearchTimer = setTimeout(loadConfessionsTable, 260);
    });
  }
  if (btnCfClearAll) {
    btnCfClearAll.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ nhật ký xưng tội trong cơ sở dữ liệu?')) return;
      await adminFetch('/api/confessions/clear', { method: 'POST' });
      loadConfessionsTable();
    });
  }
  if (btnAdminReleaseBooth) {
    btnAdminReleaseBooth.addEventListener('click', () => {
      if (!confirm('Giải phóng Bục Xưng Tội hiện tại và mời người kế tiếp trong hàng chờ vào?')) return;
      emitAdmin('admin:forceReleaseConfessional', {}, () => {
        loadConfessionsTable();
      });
    });
  }

  // ==========================================================================
  // CONCURRENT USERS / TRAFFIC OVER TIME CHART (HIGH-DPI HTML5 CANVAS)
  // ==========================================================================
  function pad2Traffic(n) {
    return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
  }

  function formatTrafficShortDateTime(ts) {
    const d = new Date(Number(ts) || Date.now());
    return `${pad2Traffic(d.getDate())}/${pad2Traffic(d.getMonth() + 1)} ${pad2Traffic(d.getHours())}:${pad2Traffic(d.getMinutes())}`;
  }

  function formatTrafficAxisTick(ts, range, idx, points) {
    const d = new Date(Number(ts) || Date.now());
    const dd = pad2Traffic(d.getDate());
    const mm = pad2Traffic(d.getMonth() + 1);
    const hh = pad2Traffic(d.getHours());
    const mi = pad2Traffic(d.getMinutes());

    if (range === '30d') {
      return `${dd}/${mm}`;
    }
    if (range === '7d') {
      return `${dd}/${mm} ${hh}h`;
    }
    if (idx > 0 && Array.isArray(points) && points[idx - 1]) {
      const prevD = new Date(Number(points[idx - 1].ts) || 0);
      if (prevD.getDate() !== d.getDate()) {
        return `${dd}/${mm} ${hh}:${mi}`;
      }
    } else if (d.getHours() === 0 && d.getMinutes() === 0) {
      return `${dd}/${mm} 00:00`;
    }
    return `${hh}:${mi}`;
  }

  function formatTrafficBucketRangeLabel(ts, bucketMs) {
    const startTs = Number(ts) || Date.now();
    const d1 = new Date(startTs);
    const date1 = `${pad2Traffic(d1.getDate())}/${pad2Traffic(d1.getMonth() + 1)}/${d1.getFullYear()}`;
    const time1 = `${pad2Traffic(d1.getHours())}:${pad2Traffic(d1.getMinutes())}`;
    const bMs = Number(bucketMs) || 60000;
    if (bMs <= 60000) {
      return `${date1} • ${time1}`;
    }
    const d2 = new Date(startTs + bMs);
    const time2 = `${pad2Traffic(d2.getHours())}:${pad2Traffic(d2.getMinutes())}`;
    if (d2.getDate() !== d1.getDate() && !(d2.getHours() === 0 && d2.getMinutes() === 0)) {
      const date2 = `${pad2Traffic(d2.getDate())}/${pad2Traffic(d2.getMonth() + 1)}`;
      return `${date1} ${time1} → ${date2} ${time2}`;
    }
    return `${date1} • ${time1} – ${time2}`;
  }

  function computeNiceTrafficScale(rawMax) {
    const maxVal = Math.max(0, Math.ceil(Number(rawMax) || 0));
    if (maxVal <= 4) {
      return { yMax: 4, step: 1, ticks: [0, 1, 2, 3, 4] };
    }
    const targetTop = Math.ceil(maxVal * 1.1);
    const stepCandidates = [1, 2, 5, 10, 15, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000];
    let step = stepCandidates[stepCandidates.length - 1];
    for (let i = 0; i < stepCandidates.length; i++) {
      if (stepCandidates[i] * 5 >= targetTop) {
        step = stepCandidates[i];
        break;
      }
    }
    const intervals = Math.max(4, Math.ceil(targetTop / step));
    const yMax = intervals * step;
    const ticks = [];
    for (let v = 0; v <= yMax; v += step) {
      ticks.push(v);
    }
    return { yMax, step, ticks };
  }

  function renderTrafficKpis() {
    if (tkpiLiveReal) {
      tkpiLiveReal.textContent = String(trafficLiveSnapshot.realOnline);
    }
    if (tkpiLiveSub) {
      const botCount = Math.max(0, trafficLiveSnapshot.totalEntities - trafficLiveSnapshot.realOnline);
      tkpiLiveSub.textContent =
        `Sức chứa: ${trafficLiveSnapshot.realOnline}/${trafficLiveSnapshot.maxRealPlayers}` +
        ` • Hàng chờ: ${trafficLiveSnapshot.waitingQueue} • AI nền: ${botCount}`;
    }

    if (!trafficTimelineData || !trafficTimelineData.summary) return;
    const s = trafficTimelineData.summary;

    if (tkpiPeakReal) {
      tkpiPeakReal.textContent = String(s.peakReal || 0);
    }
    if (tkpiPeakSub) {
      tkpiPeakSub.textContent =
        s.peakReal > 0 && s.peakAt
          ? `Đạt đỉnh lúc ${formatTrafficShortDateTime(s.peakAt)}`
          : 'Chưa có người thật trực tuyến trong kỳ';
    }
    if (tkpiAvgReal) {
      tkpiAvgReal.textContent = String(s.avgReal ?? 0);
    }
    if (tkpiAvgSub) {
      tkpiAvgSub.textContent = `${s.recordedBuckets || 0}/${s.totalBuckets || 0} mốc có dữ liệu ghi nhận`;
    }
    if (tkpiTotalJoins) {
      tkpiTotalJoins.textContent = String(s.totalJoins || 0);
    }
    if (tkpiJoinsSub) {
      tkpiJoinsSub.textContent = `Đỉnh hàng chờ: ${s.peakQueue || 0} (chỉ tính người thật)`;
    }
  }

  function syncTrafficLiveFromOnlineStats(realOnline, waitingQueue, totalEntities, maxRealPlayers) {
    trafficLiveSnapshot.realOnline = Math.max(0, Math.round(Number(realOnline) || 0));
    trafficLiveSnapshot.waitingQueue = Math.max(0, Math.round(Number(waitingQueue) || 0));
    trafficLiveSnapshot.totalEntities = Math.max(
      trafficLiveSnapshot.realOnline,
      Math.round(Number(totalEntities) || 0)
    );
    if (maxRealPlayers) {
      trafficLiveSnapshot.maxRealPlayers = Math.max(1, Math.round(Number(maxRealPlayers) || 100));
    }

    if (
      trafficTimelineData &&
      Array.isArray(trafficTimelineData.points) &&
      trafficTimelineData.points.length > 0
    ) {
      const bucketMs = Number(trafficTimelineData.bucketMs) || 60000;
      const nowEst = Date.now() - (Number(adminServerSkewMs) || 0);
      if (nowEst >= Number(trafficTimelineData.endTs) + bucketMs) {
        renderTrafficKpis();
        loadTrafficChart({ silent: true });
        return;
      }

      const pts = trafficTimelineData.points;
      const lastPt = pts[pts.length - 1];
      lastPt.realLast = trafficLiveSnapshot.realOnline;
      if (trafficLiveSnapshot.realOnline > lastPt.realPeak) {
        lastPt.realPeak = trafficLiveSnapshot.realOnline;
      }
      if (bucketMs <= 60000) {
        lastPt.realAvg = trafficLiveSnapshot.realOnline;
      }
      if (trafficLiveSnapshot.waitingQueue > lastPt.queuePeak) {
        lastPt.queuePeak = trafficLiveSnapshot.waitingQueue;
      }
      if (trafficLiveSnapshot.totalEntities > lastPt.totalPeak) {
        lastPt.totalPeak = trafficLiveSnapshot.totalEntities;
      }
      lastPt.recorded = true;

      if (trafficTimelineData.summary) {
        const s = trafficTimelineData.summary;
        if (lastPt.realPeak >= (s.peakReal || 0) && lastPt.realPeak > 0) {
          s.peakReal = lastPt.realPeak;
          s.peakAt = lastPt.ts;
        }
        if (lastPt.queuePeak > (s.peakQueue || 0)) {
          s.peakQueue = lastPt.queuePeak;
        }
        if (lastPt.totalPeak > (s.peakTotalEntities || 0)) {
          s.peakTotalEntities = lastPt.totalPeak;
        }
      }

      renderTrafficKpis();
      drawTrafficChart();
      if (trafficHoverIndex === pts.length - 1) {
        updateTrafficTooltip(trafficHoverIndex);
      }
      return;
    }

    renderTrafficKpis();
  }

  function handleLiveTrafficJoin() {
    if (
      !trafficTimelineData ||
      !Array.isArray(trafficTimelineData.points) ||
      !trafficTimelineData.points.length
    ) {
      return;
    }
    const pts = trafficTimelineData.points;
    const lastPt = pts[pts.length - 1];
    lastPt.joins = (Number(lastPt.joins) || 0) + 1;
    lastPt.recorded = true;
    if (trafficTimelineData.summary) {
      trafficTimelineData.summary.totalJoins =
        (Number(trafficTimelineData.summary.totalJoins) || 0) + 1;
    }
    renderTrafficKpis();
    drawTrafficChart();
    if (trafficHoverIndex === pts.length - 1) {
      updateTrafficTooltip(trafficHoverIndex);
    }
  }

  function updateTrafficTooltip(idx) {
    if (
      !trafficChartTooltip ||
      !trafficCanvasStage ||
      !trafficPlotMetrics ||
      !trafficTimelineData ||
      !Array.isArray(trafficTimelineData.points) ||
      idx < 0 ||
      idx >= trafficTimelineData.points.length
    ) {
      if (trafficChartTooltip) trafficChartTooltip.classList.add('is-hidden');
      return;
    }

    const pt = trafficTimelineData.points[idx];
    const isLatest = idx === trafficTimelineData.points.length - 1;
    const bucketMs = Number(trafficTimelineData.bucketMs) || 60000;
    const headLabel =
      formatTrafficBucketRangeLabel(pt.ts, bucketMs) + (isLatest ? ' (Hiện tại)' : '');

    const avgExtra =
      bucketMs > 60000 && pt.recorded
        ? ` <small style="color:#c8b08c;font-weight:600">(TB ${pt.realAvg})</small>`
        : '';

    const aiRowHtml = trafficVisibleSeries.totalPeak
      ? `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-total"></span>Tổng cả AI nền</span><span class="ttooltip-val">${Number(pt.totalPeak) || 0}</span></div>`
      : '';

    trafficChartTooltip.innerHTML =
      `<div class="ttooltip-head">🕒 ${escapeHtml(headLabel)}</div>` +
      `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-real"></span>Người thật (đỉnh)</span><span class="ttooltip-val">${Number(pt.realPeak) || 0}${avgExtra}</span></div>` +
      `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-queue"></span>Hàng chờ sảnh</span><span class="ttooltip-val">${Number(pt.queuePeak) || 0}</span></div>` +
      `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-joins"></span>Lượt vào mới</span><span class="ttooltip-val">+${Number(pt.joins) || 0}</span></div>` +
      aiRowHtml;

    trafficChartTooltip.classList.remove('is-hidden');

    const { padLeft, plotW, width, height } = trafficPlotMetrics;
    const totalPts = trafficTimelineData.points.length;
    const pointX =
      totalPts <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (totalPts - 1)) * plotW;

    const tipW = trafficChartTooltip.offsetWidth || 226;
    const tipH = trafficChartTooltip.offsetHeight || 118;
    let left = pointX + 14;
    if (left + tipW > width - 10) {
      left = pointX - tipW - 14;
    }
    left = Math.max(10, Math.min(width - tipW - 10, left));
    const top = Math.max(10, Math.min(height - tipH - 10, 14));

    trafficChartTooltip.style.left = `${Math.round(left)}px`;
    trafficChartTooltip.style.top = `${Math.round(top)}px`;
  }

  function drawTrafficChart() {
    if (!trafficChartCanvas || !trafficCanvasStage) return;
    const width = trafficCanvasStage.clientWidth;
    const height = trafficCanvasStage.clientHeight;
    if (width < 40 || height < 40) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPxW = Math.round(width * dpr);
    const targetPxH = Math.round(height * dpr);
    if (trafficChartCanvas.width !== targetPxW || trafficChartCanvas.height !== targetPxH) {
      trafficChartCanvas.width = targetPxW;
      trafficChartCanvas.height = targetPxH;
    }

    const ctx = trafficChartCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const points =
      trafficTimelineData && Array.isArray(trafficTimelineData.points)
        ? trafficTimelineData.points
        : [];

    if (!points.length) {
      ctx.fillStyle = '#c8b08c';
      ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Đang tải dữ liệu biểu đồ trực tuyến...', width / 2, height / 2);
      return;
    }

    let rawMax = 1;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (trafficVisibleSeries.realPeak && p.realPeak > rawMax) rawMax = p.realPeak;
      if (trafficVisibleSeries.queuePeak && p.queuePeak > rawMax) rawMax = p.queuePeak;
      if (trafficVisibleSeries.joins && p.joins > rawMax) rawMax = p.joins;
      if (trafficVisibleSeries.totalPeak && p.totalPeak > rawMax) rawMax = p.totalPeak;
    }

    const { yMax, ticks } = computeNiceTrafficScale(rawMax);
    const padLeft = yMax >= 1000 ? 52 : 42;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 32;
    const plotW = Math.max(10, width - padLeft - padRight);
    const plotH = Math.max(10, height - padTop - padBottom);
    const baseY = padTop + plotH;

    trafficPlotMetrics = {
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      width,
      height,
      yMax
    };

    const n = points.length;
    const xOf = (i) => (n <= 1 ? padLeft + plotW / 2 : padLeft + (i / (n - 1)) * plotW);
    const yOf = (val) => baseY - (Math.max(0, Number(val) || 0) / yMax) * plotH;

    // 1. Horizontal Y-Axis Gridlines & Integer Labels
    ctx.font = '600 11px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let t = 0; t < ticks.length; t++) {
      const val = ticks[t];
      const y = Math.round(yOf(val)) + 0.5;
      ctx.beginPath();
      if (val === 0) {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(240, 194, 94, 0.28)';
      } else {
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = 'rgba(240, 194, 94, 0.11)';
      }
      ctx.lineWidth = 1;
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = '#c8b08c';
      ctx.fillText(String(val), padLeft - 8, y);
    }
    ctx.setLineDash([]);

    // 2. X-Axis Time Ticks & Non-Overlapping Labels
    const maxLabels = Math.max(4, Math.min(9, Math.floor(plotW / 102)));
    const stride = Math.max(1, Math.ceil((n - 1) / Math.max(1, maxLabels - 1)));
    const xTickIndices = [];
    for (let i = 0; i < n; i += stride) {
      xTickIndices.push(i);
    }
    if (xTickIndices[xTickIndices.length - 1] !== n - 1) {
      if (
        xTickIndices.length > 1 &&
        n - 1 - xTickIndices[xTickIndices.length - 1] < Math.ceil(stride * 0.55)
      ) {
        xTickIndices[xTickIndices.length - 1] = n - 1;
      } else {
        xTickIndices.push(n - 1);
      }
    }

    ctx.font = '600 11px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textBaseline = 'top';
    for (let k = 0; k < xTickIndices.length; k++) {
      const idx = xTickIndices[k];
      const x = xOf(idx);
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(240, 194, 94, 0.24)';
      ctx.lineWidth = 1;
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY + 4);
      ctx.stroke();

      if (idx === 0) {
        ctx.textAlign = 'left';
      } else if (idx === n - 1) {
        ctx.textAlign = 'right';
      } else {
        ctx.textAlign = 'center';
      }
      ctx.fillStyle = idx === n - 1 ? '#ffe094' : '#c8b08c';
      const label = formatTrafficAxisTick(
        points[idx].ts,
        trafficTimelineData.range || currentTrafficRange,
        idx,
        points
      );
      ctx.fillText(label, x, baseY + 8);
    }

    // 3. Series: Unique Joins Columns (Gold Bars)
    if (trafficVisibleSeries.joins) {
      const stepPx = n > 1 ? plotW / (n - 1) : 16;
      const barW = Math.max(3, Math.min(14, stepPx * 0.56));
      for (let i = 0; i < n; i++) {
        const jVal = Number(points[i].joins) || 0;
        if (jVal <= 0) continue;
        const bx = xOf(i) - barW / 2;
        const by = yOf(jVal);
        const bh = Math.max(2, baseY - by);
        ctx.fillStyle = 'rgba(240, 194, 94, 0.25)';
        ctx.fillRect(bx, by, barW, bh);
        ctx.fillStyle = 'rgba(240, 194, 94, 0.78)';
        ctx.fillRect(bx, by, barW, Math.min(2.5, bh));
      }
    }

    // Helper to draw an area + polyline series
    const drawSeriesCurve = (key, strokeColor, gradTopColor, gradBotColor, lineW, dashed) => {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const px = xOf(i);
        const py = yOf(points[i][key]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(xOf(n - 1), baseY);
      ctx.lineTo(xOf(0), baseY);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, padTop, 0, baseY);
      grad.addColorStop(0, gradTopColor);
      grad.addColorStop(1, gradBotColor);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      if (dashed) ctx.setLineDash([5, 4]);
      for (let i = 0; i < n; i++) {
        const px = xOf(i);
        const py = yOf(points[i][key]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = lineW;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    };

    // 4. Optional Series: Total Entities (Real + AI Parishioners)
    if (trafficVisibleSeries.totalPeak) {
      drawSeriesCurve(
        'totalPeak',
        '#a78bfa',
        'rgba(167, 139, 250, 0.16)',
        'rgba(167, 139, 250, 0.01)',
        1.8,
        true
      );
    }

    // 5. Series: Waiting Queue
    if (trafficVisibleSeries.queuePeak) {
      drawSeriesCurve(
        'queuePeak',
        '#fb923c',
        'rgba(251, 146, 60, 0.18)',
        'rgba(251, 146, 60, 0.01)',
        2.0,
        false
      );
    }

    // 6. Primary Series: Real Online Users
    if (trafficVisibleSeries.realPeak) {
      drawSeriesCurve(
        'realPeak',
        '#4ade80',
        'rgba(74, 222, 128, 0.30)',
        'rgba(74, 222, 128, 0.01)',
        2.4,
        false
      );

      // Peak marker badge if peak > 0
      let peakIdx = -1;
      let peakVal = 0;
      for (let i = 0; i < n; i++) {
        if (points[i].realPeak >= peakVal && points[i].realPeak > 0) {
          peakVal = points[i].realPeak;
          peakIdx = i;
        }
      }
      if (peakIdx >= 0 && peakIdx !== n - 1) {
        const pkX = xOf(peakIdx);
        const pkY = yOf(peakVal);
        ctx.beginPath();
        ctx.arc(pkX, pkY, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#1f130b';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffe094';
        ctx.stroke();
      }

      // Live endpoint pulse dot on rightmost bucket
      const liveX = xOf(n - 1);
      const liveY = yOf(points[n - 1].realPeak);
      ctx.beginPath();
      ctx.arc(liveX, liveY, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(liveX, liveY, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#4ade80';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // 7. Interactive Hover Crosshair & Active Point Highlights
    if (trafficHoverIndex >= 0 && trafficHoverIndex < n) {
      const hx = Math.round(xOf(trafficHoverIndex)) + 0.5;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(255, 224, 148, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, baseY);
      ctx.stroke();
      ctx.restore();

      const drawHoverDot = (val, color) => {
        const hy = yOf(val);
        ctx.beginPath();
        ctx.arc(xOf(trafficHoverIndex), hy, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#130b06';
        ctx.stroke();
      };

      const hp = points[trafficHoverIndex];
      if (trafficVisibleSeries.totalPeak) drawHoverDot(hp.totalPeak, '#a78bfa');
      if (trafficVisibleSeries.queuePeak) drawHoverDot(hp.queuePeak, '#fb923c');
      if (trafficVisibleSeries.realPeak) drawHoverDot(hp.realPeak, '#4ade80');
    }
  }

  async function loadTrafficChart({ silent = false } = {}) {
    if (!trafficChartCanvas) return;
    const mySeq = ++trafficReqSeq;
    const reqRange = currentTrafficRange;
    if (!silent && trafficUpdatedNote) {
      trafficUpdatedNote.textContent = '⏳ Đang đồng bộ dữ liệu...';
    }

    try {
      const res = await adminFetch(
        `/api/admin/traffic?range=${encodeURIComponent(reqRange)}`
      );
      const data = await res.json();
      if (!data || !data.ok) return;

      // Ignore stale response if a newer request or tab switch occurred
      if (mySeq !== trafficReqSeq || reqRange !== currentTrafficRange) return;

      trafficTimelineData = data;
      if (typeof data.serverNowMs === 'number' && data.serverNowMs > 0) {
        adminServerSkewMs = Date.now() - data.serverNowMs;
      }

      if (typeof data.currentRealOnline === 'number') {
        trafficLiveSnapshot.realOnline = data.currentRealOnline;
      }
      if (typeof data.currentQueue === 'number') {
        trafficLiveSnapshot.waitingQueue = data.currentQueue;
      }
      if (typeof data.currentTotalEntities === 'number') {
        trafficLiveSnapshot.totalEntities = data.currentTotalEntities;
      }
      if (typeof data.maxRealPlayers === 'number') {
        trafficLiveSnapshot.maxRealPlayers = data.maxRealPlayers;
      }

      if (trafficRangeSubtitle && data.label) {
        trafficRangeSubtitle.textContent =
          `${data.label} • Tự động lưu lịch sử mỗi phút vào cơ sở dữ liệu`;
      }
      if (btnTrafficExport) {
        btnTrafficExport.href = `/api/admin/traffic/export.csv?range=${encodeURIComponent(data.range || reqRange)}`;
      }
      if (trafficUpdatedNote) {
        const nowStr = new Date().toLocaleTimeString('vi-VN', { hour12: false });
        trafficUpdatedNote.textContent = `Cập nhật lúc ${nowStr} • Rê chuột lên biểu đồ để xem chi tiết`;
      }

      renderTrafficKpis();
      drawTrafficChart();
      if (
        trafficHoverIndex >= 0 &&
        Array.isArray(data.points) &&
        trafficHoverIndex < data.points.length
      ) {
        updateTrafficTooltip(trafficHoverIndex);
      }
    } catch (_e) {
      if (mySeq === trafficReqSeq && !silent && trafficUpdatedNote) {
        trafficUpdatedNote.textContent = '⚠️ Không thể tải dữ liệu biểu đồ';
      }
    }
  }

  trafficRangeTabs.forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const nextRange = tabBtn.getAttribute('data-traffic-range');
      if (!nextRange || nextRange === currentTrafficRange) return;
      currentTrafficRange = nextRange;
      trafficHoverIndex = -1;
      if (trafficChartTooltip) trafficChartTooltip.classList.add('is-hidden');
      trafficRangeTabs.forEach((b) =>
        b.classList.toggle('is-active', b.getAttribute('data-traffic-range') === nextRange)
      );
      if (btnTrafficExport) {
        btnTrafficExport.href = `/api/admin/traffic/export.csv?range=${encodeURIComponent(nextRange)}`;
      }
      loadTrafficChart();
    });
  });

  trafficSeriesChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const seriesKey = chip.getAttribute('data-series');
      if (!seriesKey || !(seriesKey in trafficVisibleSeries)) return;
      const activeCount = Object.values(trafficVisibleSeries).filter(Boolean).length;
      if (trafficVisibleSeries[seriesKey] && activeCount <= 1) {
        return; // Keep at least 1 series visible on chart
      }
      trafficVisibleSeries[seriesKey] = !trafficVisibleSeries[seriesKey];
      chip.classList.toggle('is-active', trafficVisibleSeries[seriesKey]);
      drawTrafficChart();
    });
  });

  if (btnTrafficRefresh) {
    btnTrafficRefresh.addEventListener('click', () => {
      loadTrafficChart();
    });
  }

  if (trafficChartCanvas) {
    const handlePointerHover = (clientX) => {
      if (
        !trafficPlotMetrics ||
        !trafficTimelineData ||
        !Array.isArray(trafficTimelineData.points) ||
        !trafficTimelineData.points.length
      ) {
        return;
      }
      const rect = trafficChartCanvas.getBoundingClientRect();
      const relX = clientX - rect.left;
      const n = trafficTimelineData.points.length;
      const ratio = (relX - trafficPlotMetrics.padLeft) / Math.max(1, trafficPlotMetrics.plotW);
      const idx = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
      if (idx !== trafficHoverIndex) {
        trafficHoverIndex = idx;
        drawTrafficChart();
      }
      updateTrafficTooltip(idx);
    };

    trafficChartCanvas.addEventListener('pointermove', (e) => {
      handlePointerHover(e.clientX);
    });

    trafficChartCanvas.addEventListener('pointerdown', (e) => {
      handlePointerHover(e.clientX);
    });

    trafficChartCanvas.addEventListener('pointerleave', () => {
      if (trafficHoverIndex !== -1) {
        trafficHoverIndex = -1;
        drawTrafficChart();
      }
      if (trafficChartTooltip) {
        trafficChartTooltip.classList.add('is-hidden');
      }
    });
  }

  if (trafficCanvasStage && typeof window.ResizeObserver === 'function') {
    const ro = new window.ResizeObserver(() => {
      drawTrafficChart();
    });
    ro.observe(trafficCanvasStage);
  } else {
    window.addEventListener('resize', () => {
      drawTrafficChart();
    });
  }

  async function refreshInfraHealth() {
    if (!statInfraText || !statInfraChip) return;
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const data = await res.json();
      const pgOk = Boolean(data && data.database && data.database.connected);
      const redisOk = Boolean(data && data.redis && data.redis.connected);
      const hits = (data && data.redis && data.redis.stats && data.redis.stats.hits) || 0;

      statInfraChip.classList.toggle('infra-ok', pgOk && redisOk);
      statInfraChip.classList.toggle('infra-warn', !pgOk || !redisOk);

      if (pgOk && redisOk) {
        statInfraText.textContent = `Online (${hits} hits)`;
      } else if (pgOk && !redisOk) {
        statInfraText.textContent = 'PG OK • Redis Fallback';
      } else {
        statInfraText.textContent = 'Mất kết nối PG';
      }
    } catch (_e) {
      statInfraChip.classList.remove('infra-ok');
      statInfraChip.classList.add('infra-warn');
      statInfraText.textContent = 'Ngoại tuyến';
    }
  }

  async function bootstrapAdmin() {
    try {
      const res = await fetch('/api/admin/me', { credentials: 'same-origin' });
      if (!res.ok) {
        redirectToLogin(true);
        return;
      }
      const data = await res.json();
      if (!data || !data.ok || !data.user || data.user.role !== 'admin') {
        redirectToLogin(true);
        return;
      }
      currentAdminUser = data.user;
      csrfToken = data.csrfToken || '';
      adminUsernameEl.textContent = data.user.username;
      connectAdminSocket();
      refreshInfraHealth();
      setInterval(() => {
        if (document.hidden) {
          pendingHiddenReloads.health = true;
          return;
        }
        refreshInfraHealth();
      }, 25000);
      setInterval(() => {
        if (activeAdminTab !== 'monitoring') return;
        if (document.hidden) {
          pendingHiddenReloads.traffic = true;
          return;
        }
        loadTrafficChart({ silent: true });
      }, 45000);
    } catch (_e) {
      redirectToLogin(true);
    }
  }

  // ==========================================================================
  // WORKSPACE TABS (SETTINGS vs MONITORING — 100% LAZY LOADED)
  // ==========================================================================
  let activeAdminTab = 'settings';
  let unreadAnomaliesCount = 0;
  let hasLoadedMonitoringOnce = false;
  const workspaceTabBtns = document.querySelectorAll('[data-admin-tab]');
  const workspaceTabPanes = document.querySelectorAll('[data-tab-pane]');
  const tabAnomalyBadge = document.getElementById('tab-anomaly-badge');

  function updateAnomalyTabBadge() {
    if (!tabAnomalyBadge) return;
    if (unreadAnomaliesCount > 0 && activeAdminTab !== 'monitoring') {
      tabAnomalyBadge.textContent = String(unreadAnomaliesCount);
      tabAnomalyBadge.classList.remove('is-hidden');
    } else {
      tabAnomalyBadge.classList.add('is-hidden');
    }
  }

  function switchAdminWorkspaceTab(targetTab) {
    activeAdminTab = targetTab === 'monitoring' ? 'monitoring' : 'settings';
    workspaceTabBtns.forEach((btn) => {
      const isMatch = btn.getAttribute('data-admin-tab') === activeAdminTab;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });
    workspaceTabPanes.forEach((pane) => {
      const isMatch = pane.getAttribute('data-tab-pane') === activeAdminTab;
      pane.classList.toggle('is-tab-hidden', !isMatch);
    });

    if (activeAdminTab === 'monitoring') {
      unreadAnomaliesCount = 0;
      updateAnomalyTabBadge();
      if (!hasLoadedMonitoringOnce) {
        hasLoadedMonitoringOnce = true;
        loadTrafficChart();
      } else {
        setTimeout(() => drawTrafficChart(), 30);
      }
      loadSecurityLogsTable();
    }
  }

  workspaceTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchAdminWorkspaceTab(btn.getAttribute('data-admin-tab'));
    });
  });

  // ==========================================================================
  // REAL-TIME SERVER SECURITY LOGS & ANOMALY DETECTION MONITOR
  // ==========================================================================
  const secStatAnomalies = document.getElementById('sec-stat-anomalies');
  const secStatCritical = document.getElementById('sec-stat-critical');
  const secStatAuth = document.getElementById('sec-stat-auth');
  const secStatRatelimit = document.getElementById('sec-stat-ratelimit');
  const secStatRam = document.getElementById('sec-stat-ram');
  const secStatLag = document.getElementById('sec-stat-lag');
  const selSecMode = document.getElementById('sel-sec-mode');
  const selSecLevel = document.getElementById('sel-sec-level');
  const inpSecSearch = document.getElementById('inp-sec-search');
  const btnSecRefresh = document.getElementById('btn-sec-refresh');
  const btnSecExport = document.getElementById('btn-sec-export');
  const btnSecClearAnomalies = document.getElementById('btn-sec-clear-anomalies');
  const btnSecClearAll = document.getElementById('btn-sec-clear-all');
  const btnSecTestAlert = document.getElementById('btn-sec-test-alert');
  const securityLogsTbody = document.getElementById('security-logs-tbody');
  let secLogsReloadTimer = null;

  function scheduleLoadSecurityLogsTable(delayMs = 600) {
    if (document.hidden) return;
    if (secLogsReloadTimer) return;
    secLogsReloadTimer = setTimeout(() => {
      secLogsReloadTimer = null;
      loadSecurityLogsTable();
    }, delayMs);
  }

  function renderSecurityLevelBadge(rawLevel) {
    const lvl = String(rawLevel || 'INFO').toUpperCase();
    if (lvl === 'CRITICAL') {
      return '<span class="badge-rejected" style="background:rgba(220,53,69,0.28);color:#ff9b9b;border:1px solid rgba(255,107,107,0.55)">🚨 CRITICAL</span>';
    }
    if (lvl === 'ERROR') {
      return '<span class="badge-rejected">❌ ERROR</span>';
    }
    if (lvl === 'WARN') {
      return '<span class="badge-pending">⚠️ WARN</span>';
    }
    return '<span class="badge-approved">📝 INFO</span>';
  }

  async function loadSecurityLogsTable() {
    if (!securityLogsTbody) return;
    try {
      const mode = (selSecMode && selSecMode.value) || 'all';
      const level = (selSecLevel && selSecLevel.value) || 'all';
      const q = (inpSecSearch && inpSecSearch.value.trim()) || '';
      if (btnSecExport) {
        btnSecExport.href = `/api/admin/security-logs/export.csv?mode=${encodeURIComponent(mode)}`;
      }
      const url = `/api/admin/security-logs?mode=${encodeURIComponent(mode)}&level=${encodeURIComponent(level)}&q=${encodeURIComponent(q)}&limit=100`;
      const res = await adminFetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (!data || !data.ok) return;

      if (data.summary) {
        if (secStatAnomalies) secStatAnomalies.textContent = String(data.summary.anomalies24hCount || 0);
        if (secStatCritical) secStatCritical.textContent = String(data.summary.critical24hCount || 0);
        if (secStatAuth) secStatAuth.textContent = String(data.summary.authBlocks24hCount || 0);
        if (secStatRatelimit) secStatRatelimit.textContent = String(data.summary.rateLimits24hCount || 0);
      }
      if (data.runtime) {
        if (secStatRam) secStatRam.textContent = `${data.runtime.rssMb || 0} MB`;
        if (secStatLag) secStatLag.textContent = `${data.runtime.eventLoopLagMs || 0} ms`;
      }

      const rows = Array.isArray(data.rows) ? data.rows : [];
      if (rows.length === 0) {
        securityLogsTbody.innerHTML =
          '<tr><td colspan="5" class="empty-cell">Không có cảnh báo hoặc nhật ký nào khớp bộ lọc</td></tr>';
        return;
      }

      securityLogsTbody.innerHTML = rows
        .map((r) => {
          const d = new Date(Number(r.ts) || Date.now());
          const t = d.toLocaleString('vi-VN', { hour12: false });
          const badge = renderSecurityLevelBadge(r.severity || r.level);
          const code = r.ruleId || r.event || r.category || 'event';
          const cat = r.category || (r.ruleId ? 'anomaly' : 'system');
          const ipActor = [
            r.ip ? `<span style="color:#ffd27d">IP: ${escapeHtml(r.ip)}</span>` : '',
            r.actor ? `<div style="font-size:11px;color:#b8c7dc">${escapeHtml(r.actor)}</div>` : ''
          ]
            .filter(Boolean)
            .join('');
          const detailText = r.title
            ? `<b style="color:#ffe5a3">${escapeHtml(r.title)}</b> — ${escapeHtml(r.message || '')}`
            : escapeHtml(r.message || '');

          return `
            <tr>
              <td style="white-space:nowrap;color:#c8b08c">${escapeHtml(t)}</td>
              <td style="white-space:nowrap">${badge}</td>
              <td style="white-space:nowrap">
                <b style="color:#f5deb3">${escapeHtml(code)}</b>
                <div style="font-size:11px;color:#9aabbf">${escapeHtml(cat)}</div>
              </td>
              <td style="white-space:nowrap">${ipActor || '<span style="color:#778899">—</span>'}</td>
              <td class="don-msg-cell">${detailText}</td>
            </tr>
          `;
        })
        .join('');
    } catch (_e) {}
  }

  if (btnSecRefresh) btnSecRefresh.addEventListener('click', loadSecurityLogsTable);
  if (selSecMode) selSecMode.addEventListener('change', loadSecurityLogsTable);
  if (selSecLevel) selSecLevel.addEventListener('change', loadSecurityLogsTable);
  if (inpSecSearch) {
    inpSecSearch.addEventListener('input', () => {
      clearTimeout(window.__secSearchTimer);
      window.__secSearchTimer = setTimeout(loadSecurityLogsTable, 250);
    });
  }
  if (btnSecClearAnomalies) {
    btnSecClearAnomalies.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ danh sách Cảnh báo Bất thường hiện tại?')) return;
      await adminFetch('/api/admin/security-logs/clear?mode=anomalies', { method: 'POST' });
      loadSecurityLogsTable();
    });
  }
  if (btnSecClearAll) {
    btnSecClearAll.addEventListener('click', async () => {
      if (!confirm('Xóa toàn bộ Nhật ký Bảo mật & Hệ thống (server.jsonl + anomalies.jsonl)?')) return;
      await adminFetch('/api/admin/security-logs/clear?mode=all', { method: 'POST' });
      loadSecurityLogsTable();
    });
  }
  if (btnSecTestAlert) {
    btnSecTestAlert.addEventListener('click', async () => {
      btnSecTestAlert.disabled = true;
      try {
        await adminFetch('/api/admin/security-logs/test-alert', { method: 'POST' });
        await loadSecurityLogsTable();
      } catch (_e) {
      } finally {
        btnSecTestAlert.disabled = false;
      }
    });
  }

  bootstrapAdmin();
})();
