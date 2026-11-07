/**
 * @fileoverview Church environment settings, lighting time overrides, background music
 * playlist management, MP3 upload handler, and unified settings persistence.
 */

import {
  DEFAULT_AMBIENT_COUNT,
  DEFAULT_DONATION_MSG_LEN,
  DEFAULT_MASS_INTERVAL_MIN,
  DEFAULT_MAX_REAL_PLAYERS,
  DEFAULT_MUSIC_VOL,
  DEFAULT_TTS_VOL,
  MAX_DONATION_MSG_LEN,
  MAX_MAX_REAL_PLAYERS,
  MIN_DONATION_MSG_LEN,
  MIN_MAX_REAL_PLAYERS,
  PERCENT_MULTIPLIER
} from './admin-config.js';
import { adminFetch, emitAdmin } from './api-client.js';
import {
  escapeHtml,
  flashSaveButton,
  getCheckboxChecked,
  getInputValue,
  getTrackFileName,
  setCheckboxChecked,
  setInputValue,
  setSanitizedHtml,
  setTextById
} from './dom-utils.js';
import { renderAdminQrPreview } from './donations-panel.js';
import {
  clampMassIntervalMinutes,
  parseScheduleTimesList,
  syncMassScheduleUi
} from './mass-schedule-panel.js';
import { adminState, mergeSettingsCache } from './state.js';

const VALID_TIME_MODES = ['auto', 'day', 'sunset', 'night'];

/**
 * Renders the music playlist `<option>` list inside `#cfg-current-track`.
 * @param {Array<Record<string, any>>} [tracks=[]] - Playlist tracks array.
 * @param {string} [selectedFile=''] - Currently active track file name.
 * @returns {void}
 */
export function renderTrackOptions(tracks = [], selectedFile = '') {
  const safeTracks = Array.isArray(tracks) ? tracks : [];
  adminState.currentTracks = safeTracks;
  const selectEl = document.getElementById('cfg-current-track');
  if (!selectEl) return;

  const optionsMarkup = safeTracks
    .map((track) => {
      const trackFile = getTrackFileName(track);
      const selectedAttr = trackFile === selectedFile ? 'selected' : '';
      return `<option value="${escapeHtml(trackFile)}" ${selectedAttr}>${escapeHtml(track.title)}</option>`;
    })
    .join('');
  setSanitizedHtml(selectEl, optionsMarkup);
}

/**
 * Populates the church title, lighting mode, music volume, and room capacity inputs.
 * @param {Record<string, any>} s - Settings snapshot object.
 * @returns {void}
 */
function populateEnvironmentSettings(s) {
  setInputValue('cfg-church-title', s.churchTitle || 'NHÀ THỜ BÌNH AN');
  setInputValue('cfg-welcome-notice', s.welcomeNotice || '');

  const activeTimeMode = VALID_TIME_MODES.includes(s.timeOverrideMode)
    ? s.timeOverrideMode
    : 'auto';
  setInputValue('cfg-time-override-mode', activeTimeMode);
  document.querySelectorAll('[data-admin-time-mode]').forEach((btn) => {
    const m = btn.getAttribute('data-admin-time-mode');
    btn.className = m === activeTimeMode ? 'btn-gold btn-sm' : 'btn-outline btn-sm';
  });

  setInputValue('cfg-music-mode', s.musicMode || 'mp3');
  if (s.currentTrackFile && adminState.currentTracks.length) {
    renderTrackOptions(adminState.currentTracks, s.currentTrackFile);
  }

  const mVol = s.musicVolume ?? DEFAULT_MUSIC_VOL;
  const tVol = s.ttsVolume ?? DEFAULT_TTS_VOL;
  setInputValue('cfg-music-vol', mVol);
  setTextById('val-music-vol', `${Math.round(mVol * PERCENT_MULTIPLIER)}%`);
  setInputValue('cfg-tts-vol', tVol);
  setTextById('val-tts-vol', `${Math.round(tVol * PERCENT_MULTIPLIER)}%`);

  setCheckboxChecked('cfg-ambient-bots', Boolean(s.ambientBotsEnabled));
  setInputValue('cfg-ambient-count', s.ambientBotsCount ?? DEFAULT_AMBIENT_COUNT);
  setInputValue('cfg-max-real-players', s.maxRealPlayers ?? DEFAULT_MAX_REAL_PLAYERS);
  if (s.maxRealPlayers) {
    setTextById('stat-max-online', s.maxRealPlayers);
  }
}

/**
 * Populates the Holy Mass schedule and priest voice inputs.
 * @param {Record<string, any>} s - Settings snapshot object.
 * @returns {void}
 */
function populateMassSettings(s) {
  setInputValue('cfg-mass-title', s.massTitle || 'THÁNH LỄ CẦU BÌNH AN');
  setInputValue('cfg-priest-name', s.massPriestName || 'Cha Giuse');
  setInputValue('cfg-mass-times', s.massTimes || '05:30, 17:30, 20:00', true);

  adminState.currentMassScheduleMode = s.massScheduleMode === 'interval' ? 'interval' : 'fixed';
  setInputValue(
    'cfg-mass-interval-min',
    s.massIntervalMinutes ?? DEFAULT_MASS_INTERVAL_MIN,
    true
  );
  setCheckboxChecked('cfg-mass-interval-allday', s.massIntervalAllDay !== false);
  setInputValue('cfg-mass-interval-start', s.massIntervalStart || '05:00');
  setInputValue('cfg-mass-interval-end', s.massIntervalEnd || '22:30');
  setInputValue('cfg-priest-voice', s.massPriestVoiceStyle || 'warm_baritone');

  const cfgMassLiturgyMode = document.getElementById('cfg-mass-liturgy-mode');
  if (cfgMassLiturgyMode) {
    const rawMode = s.massLiturgySetMode;
    const modeVal = !rawMode || rawMode === 'rotate' ? 'random' : rawMode;
    const exists = Array.from(cfgMassLiturgyMode.options).some((o) => o.value === modeVal);
    cfgMassLiturgyMode.value = exists ? modeVal : 'random';
  }
  setCheckboxChecked('cfg-mass-schedule-on', s.massScheduleEnabled !== false);
  setCheckboxChecked('cfg-mass-voice-on', s.massVoiceEnabled !== false);
  syncMassScheduleUi();
}

/**
 * Populates the VietQR bank and Honor Board settings inputs.
 * @param {Record<string, any>} s - Settings snapshot object.
 * @returns {void}
 */
function populateDonationSettings(s) {
  setInputValue('cfg-don-bank-id', s.donationBankId || 'MB');
  setInputValue('cfg-don-bank-name', s.donationBankName || 'MB Bank');
  setInputValue('cfg-don-acc-no', s.donationAccountNo || '');
  setInputValue('cfg-don-acc-name', s.donationAccountName || 'NHA THO BINH AN');
  setInputValue('cfg-don-prefix', s.donationTransferPrefix || 'CONGICH');

  const rawMaxLen = Number(s.donationMaxMsgLen) || DEFAULT_DONATION_MSG_LEN;
  const maxMsgLen = Math.max(MIN_DONATION_MSG_LEN, Math.min(MAX_DONATION_MSG_LEN, rawMaxLen));
  setInputValue('cfg-don-max-msg', maxMsgLen);
  const inpManualDonMsg = document.getElementById('inp-manual-don-msg');
  if (inpManualDonMsg) {
    inpManualDonMsg.maxLength = maxMsgLen;
    inpManualDonMsg.placeholder = `Lời nhắn ngắn cầu nguyện (tối đa ${maxMsgLen} ký tự)...`;
  }

  setInputValue('cfg-don-title-left', s.donationTitleLeft || 'BẢNG VÀNG TOP CÔNG ÍCH');
  setInputValue('cfg-don-title-right', s.donationTitleRight || 'CÔNG ÍCH GẦN ĐÂY');
  setCheckboxChecked('cfg-don-enabled', s.donationEnabled !== false);
  setCheckboxChecked('cfg-don-show-amount', s.donationShowAmount !== false);
  setCheckboxChecked('cfg-don-auto-approve', Boolean(s.donationAutoApprove));

  renderAdminQrPreview();
}

/**
 * Populates all settings form sections (Environment, Mass, Donations) from a server snapshot.
 * @param {Record<string, any>} [settings={}] - Partial or complete settings object.
 * @returns {void}
 */
export function populateSettingsForm(settings = {}) {
  mergeSettingsCache(settings);
  populateEnvironmentSettings(settings);
  populateMassSettings(settings);
  populateDonationSettings(settings);
}

/**
 * Reads environment and audio form fields into a partial settings payload.
 * @returns {Record<string, any>} Environment settings payload fragment.
 */
function readEnvironmentSettingsPayload() {
  const rawMaxPlayers = Number(
    getInputValue('cfg-max-real-players', String(DEFAULT_MAX_REAL_PLAYERS))
  );
  const clampedMaxPlayers = Math.max(
    MIN_MAX_REAL_PLAYERS,
    Math.min(MAX_MAX_REAL_PLAYERS, rawMaxPlayers || DEFAULT_MAX_REAL_PLAYERS)
  );

  return {
    churchTitle: getInputValue('cfg-church-title').trim(),
    welcomeNotice: getInputValue('cfg-welcome-notice').trim(),
    timeOverrideMode: getInputValue('cfg-time-override-mode', 'auto'),
    musicMode: getInputValue('cfg-music-mode', 'mp3'),
    currentTrackFile: getInputValue('cfg-current-track'),
    musicVolume: Number(getInputValue('cfg-music-vol', String(DEFAULT_MUSIC_VOL))),
    ttsVolume: Number(getInputValue('cfg-tts-vol', String(DEFAULT_TTS_VOL))),
    ambientBotsEnabled: getCheckboxChecked('cfg-ambient-bots', false),
    ambientBotsCount: Number(getInputValue('cfg-ambient-count', String(DEFAULT_AMBIENT_COUNT))),
    maxRealPlayers: clampedMaxPlayers
  };
}

/**
 * Reads Holy Mass and Donation form fields into a partial settings payload.
 * @param {string} normalizedMassTimes - Normalized comma-separated fixed Mass times.
 * @returns {Record<string, any>} Mass and donation settings payload fragment.
 */
function readMassAndDonationSettingsPayload(normalizedMassTimes) {
  return {
    massTitle: getInputValue('cfg-mass-title').trim(),
    massPriestName: getInputValue('cfg-priest-name').trim(),
    massScheduleMode: adminState.currentMassScheduleMode,
    massTimes: normalizedMassTimes,
    massIntervalMinutes: clampMassIntervalMinutes(getInputValue('cfg-mass-interval-min')),
    massIntervalAllDay: getCheckboxChecked('cfg-mass-interval-allday', true),
    massIntervalStart: getInputValue('cfg-mass-interval-start', '05:00'),
    massIntervalEnd: getInputValue('cfg-mass-interval-end', '22:30'),
    massPriestVoiceStyle: getInputValue('cfg-priest-voice', 'warm_baritone'),
    massLiturgySetMode: getInputValue('cfg-mass-liturgy-mode', 'random'),
    massScheduleEnabled: getCheckboxChecked('cfg-mass-schedule-on', true),
    massVoiceEnabled: getCheckboxChecked('cfg-mass-voice-on', true),
    donationEnabled: getCheckboxChecked('cfg-don-enabled', true),
    donationAutoApprove: getCheckboxChecked('cfg-don-auto-approve', false),
    donationShowAmount: getCheckboxChecked('cfg-don-show-amount', true),
    donationMaxMsgLen: Number(getInputValue('cfg-don-max-msg')) || DEFAULT_DONATION_MSG_LEN,
    donationBankId: getInputValue('cfg-don-bank-id', 'MB'),
    donationBankName: getInputValue('cfg-don-bank-name', 'MB Bank').trim(),
    donationAccountNo: getInputValue('cfg-don-acc-no').trim(),
    donationAccountName: getInputValue('cfg-don-acc-name', 'NHA THO BINH AN').trim(),
    donationTransferPrefix: getInputValue('cfg-don-prefix', 'CONGICH').trim(),
    donationTitleLeft: getInputValue('cfg-don-title-left', 'BẢNG VÀNG TOP CÔNG ÍCH').trim(),
    donationTitleRight: getInputValue('cfg-don-title-right', 'CÔNG ÍCH GẦN ĐÂY').trim()
  };
}

/**
 * Collects all form values and emits `admin:updateSettings` to persist them.
 * @param {HTMLElement | null} [sourceBtn] - Button element that triggered the save.
 * @returns {void}
 */
export function saveAllSettings(sourceBtn) {
  const normalizedSlots = parseScheduleTimesList(getInputValue('cfg-mass-times'), true);
  const normalizedMassTimes = normalizedSlots.map((sl) => sl.label).join(', ');
  setInputValue('cfg-mass-times', normalizedMassTimes, true);

  const payload = {
    ...readEnvironmentSettingsPayload(),
    ...readMassAndDonationSettingsPayload(normalizedMassTimes)
  };
  const fallbackBtn = document.getElementById('btn-save-settings');
  emitAdmin('admin:updateSettings', payload, (res) => {
    if (res && res.ok) {
      if (res.settings) populateSettingsForm(res.settings);
      flashSaveButton(sourceBtn || null, fallbackBtn);
    }
  });
}

/**
 * Emits `admin:changeTrack` for previous/next/random hymn switching.
 * @param {'prev' | 'next' | 'random'} direction - Track switch direction.
 * @returns {void}
 */
function adminSwitchTrack(direction) {
  emitAdmin('admin:changeTrack', { direction }, (res) => {
    if (res && res.ok && res.track) {
      setInputValue('cfg-current-track', getTrackFileName(res.track));
    }
  });
}

/**
 * Uploads a new MP3/audio hymn file via `/api/music/upload`.
 * @param {HTMLInputElement} inpUploadMusic - Audio file input element.
 * @returns {Promise<void>}
 */
async function handleMusicFileUpload(inpUploadMusic) {
  const file = inpUploadMusic.files && inpUploadMusic.files[0];
  if (!file) return;
  setTextById('upload-status', `Đang tải lên "${file.name}"...`);

  try {
    const buf = await file.arrayBuffer();
    const cleanTitle = file.name.replace(/\.[^.]+$/, '');
    const apiPath = `/api/music/upload?filename=${encodeURIComponent(file.name)}&title=${encodeURIComponent(cleanTitle)}`;
    const res = await adminFetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'audio/mpeg' },
      body: buf
    });
    const data = await res.json();
    if (data && data.ok && data.track) {
      setTextById('upload-status', `✅ Đã thêm: ${data.track.title}`);
      renderTrackOptions(data.tracks, getTrackFileName(data.track));
    } else {
      setTextById('upload-status', `❌ Lỗi: ${(data && data.error) || 'Không thể tải nhạc'}`);
    }
  } catch (err) {
    setTextById('upload-status', `❌ Lỗi tải nhạc: ${err.message}`);
  }
  inpUploadMusic.value = '';
}

/**
 * Binds live percentage labels for the music and TTS volume range sliders.
 * @returns {void}
 */
function bindVolumeSliders() {
  const cfgMusicVol = document.getElementById('cfg-music-vol');
  const cfgTtsVol = document.getElementById('cfg-tts-vol');

  if (cfgMusicVol) {
    cfgMusicVol.addEventListener('input', () => {
      setTextById(
        'val-music-vol',
        `${Math.round(Number(cfgMusicVol.value) * PERCENT_MULTIPLIER)}%`
      );
    });
  }
  if (cfgTtsVol) {
    cfgTtsVol.addEventListener('input', () => {
      setTextById('val-tts-vol', `${Math.round(Number(cfgTtsVol.value) * PERCENT_MULTIPLIER)}%`);
    });
  }
}

/**
 * Initializes event listeners for environment settings, music controls, and save buttons.
 * @returns {void}
 */
export function initSettingsMusicPanel() {
  bindVolumeSliders();
  const btnSaveSettings = document.getElementById('btn-save-settings');
  const btnSaveMass = document.getElementById('btn-save-mass-settings');
  const btnSaveDon = document.getElementById('btn-save-donation-settings');
  const inpUploadMusic = document.getElementById('inp-upload-music');

  [btnSaveSettings, btnSaveMass, btnSaveDon].forEach((btn) => {
    if (btn) btn.addEventListener('click', () => saveAllSettings(btn));
  });

  ['cfg-current-track', 'cfg-music-mode', 'cfg-time-override-mode', 'cfg-ambient-bots'].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => saveAllSettings(btnSaveSettings));
    }
  );

  document.querySelectorAll('[data-admin-time-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-admin-time-mode') || 'auto';
      setInputValue('cfg-time-override-mode', mode);
      saveAllSettings(btn);
    });
  });

  const btnPrev = document.getElementById('btn-admin-prev-track');
  const btnNext = document.getElementById('btn-admin-next-track');
  const btnRand = document.getElementById('btn-admin-rand-track');
  if (btnPrev) btnPrev.addEventListener('click', () => adminSwitchTrack('prev'));
  if (btnNext) btnNext.addEventListener('click', () => adminSwitchTrack('next'));
  if (btnRand) btnRand.addEventListener('click', () => adminSwitchTrack('random'));

  if (inpUploadMusic) {
    inpUploadMusic.addEventListener('change', () => handleMusicFileUpload(inpUploadMusic));
  }
}
