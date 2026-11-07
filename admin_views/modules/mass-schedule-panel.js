/**
 * @fileoverview Holy Mass liturgy selector, periodic/fixed schedule builder,
 * live Mass status banner, and manual Mass celebration controls.
 */

import {
  DEFAULT_FIXED_FALLBACK_SLOT,
  DEFAULT_INTERVAL_END_TOTAL_MIN,
  DEFAULT_INTERVAL_START_TOTAL_MIN,
  DEFAULT_MASS_INTERVAL_MIN,
  DEFAULT_MASS_TOTAL_STEPS,
  MASS_COUNTDOWN_SECONDS,
  MAX_HOUR_OF_DAY,
  MAX_MASS_INTERVAL_MIN,
  MAX_MINUTE_OF_HOUR,
  MIN_MASS_INTERVAL_MIN,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  MS_PER_SECOND,
  PREVIEW_SLOTS_HEAD_COUNT,
  PREVIEW_SLOTS_MAX_INLINE,
  PREVIEW_SLOTS_TAIL_OFFSET
} from './admin-config.js';
import { emitAdmin } from './api-client.js';
import {
  escapeHtml,
  formatAdminCountdown,
  formatIntervalVietnamese,
  getCheckboxChecked,
  getInputValue,
  setCheckboxChecked,
  setInputValue,
  setSanitizedHtml
} from './dom-utils.js';
import { adminState } from './state.js';

/**
 * Renders the liturgy theme options into `#cfg-mass-liturgy-mode`.
 */
export function renderLiturgySetOptions(sets = [], selectedMode = 'random') {
  const selectEl = document.getElementById('cfg-mass-liturgy-mode');
  if (!selectEl) return;
  const normalized = !selectedMode || selectedMode === 'rotate' ? 'random' : String(selectedMode);
  const baseOpt = '<option value="random">🎲 Ngẫu nhiên mỗi Thánh Lễ (Bài Đọc I + Đáp Ca + Tin Mừng + Nhạc Lễ)</option>';
  const safeSets = Array.isArray(sets) ? sets : [];
  const setOpts = safeSets
    .map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === normalized ? 'selected' : ''}>📖 Ghim chủ đề Tin Mừng: ${escapeHtml(s.themeTitle)} (vẫn random Bài Đọc I, Đáp Ca &amp; Nhạc)</option>`)
    .join('');

  setSanitizedHtml(selectEl, baseOpt + setOpts);
  const hasMatch = Array.from(selectEl.options).some((o) => o.value === normalized);
  selectEl.value = hasMatch ? normalized : 'random';
}

/**
 * Parses a single time token (`HH:mm` or `HHhMM`) into hours, minutes, and label.
 */
export function parseSingleTimeToken(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return null;
  const colonMatch = /^(\d{1,2}):(\d{2})$/.exec(s);
  const hMatch = colonMatch ? null : /^(\d{1,2})[hH](\d{1,2})?$/.exec(s);
  const hh = colonMatch ? Number(colonMatch[1]) : hMatch ? Number(hMatch[1]) : NaN;
  const mm = colonMatch ? Number(colonMatch[2]) : hMatch ? Number(hMatch[2] || 0) : NaN;

  const validHour = Number.isInteger(hh) && hh >= 0 && hh <= MAX_HOUR_OF_DAY;
  const validMin = Number.isInteger(mm) && mm >= 0 && mm <= MAX_MINUTE_OF_HOUR;
  if (!validHour || !validMin) return null;

  const label = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return { hh, mm, totalMinutes: hh * MINUTES_PER_HOUR + mm, label };
}

/**
 * Parses a comma/space-separated schedule string into sorted unique daily time slots.
 */
export function parseScheduleTimesList(timesStr = '', withFallback = true) {
  const tokens = String(timesStr || '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
  const byMin = new Map();
  for (const tk of tokens) {
    const parsed = parseSingleTimeToken(tk);
    if (parsed) byMin.set(parsed.totalMinutes, parsed);
  }
  const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
  if (sorted.length > 0 || !withFallback) return sorted;
  return [{ ...DEFAULT_FIXED_FALLBACK_SLOT }];
}

/**
 * Clamps a numeric interval in minutes to the valid `[15, 720]` range.
 */
export function clampMassIntervalMinutes(rawVal) {
  const num = Math.round(Number(rawVal) || DEFAULT_MASS_INTERVAL_MIN);
  return Math.max(MIN_MASS_INTERVAL_MIN, Math.min(MAX_MASS_INTERVAL_MIN, num));
}

/**
 * Builds daily time slots when the Mass schedule is in periodic `interval` mode.
 */
function buildIntervalDailySlots() {
  const stepMin = clampMassIntervalMinutes(getInputValue('cfg-mass-interval-min'));
  const allDay = getCheckboxChecked('cfg-mass-interval-allday', true);
  const byMin = new Map();

  const addSlot = (totalMin) => {
    const norm = ((totalMin % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    const hh = Math.floor(norm / MINUTES_PER_HOUR);
    const mm = norm % MINUTES_PER_HOUR;
    const label = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    byMin.set(norm, { hh, mm, totalMinutes: norm, label });
  };

  if (allDay) {
    const minTail = Math.min(MIN_MASS_INTERVAL_MIN, stepMin);
    for (let m = 0; m < MINUTES_PER_DAY; m += stepMin) {
      if (m > 0 && MINUTES_PER_DAY - m < minTail) break;
      addSlot(m);
    }
  } else {
    const startP = parseSingleTimeToken(getInputValue('cfg-mass-interval-start'));
    const endP = parseSingleTimeToken(getInputValue('cfg-mass-interval-end'));
    const startMin = startP ? startP.totalMinutes : DEFAULT_INTERVAL_START_TOTAL_MIN;
    const endMin = endP ? endP.totalMinutes : DEFAULT_INTERVAL_END_TOTAL_MIN;
    const limit = startMin <= endMin ? endMin : endMin + MINUTES_PER_DAY;
    for (let m = startMin; m <= limit; m += stepMin) addSlot(m);
  }

  const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
  return sorted.length ? sorted : [{ ...DEFAULT_FIXED_FALLBACK_SLOT }];
}

/**
 * Renders the removable time tag pills and highlights matching fixed-time presets.
 */
export function renderFixedTimeTags() {
  const massFixedTags = document.getElementById('mass-fixed-tags');
  if (!massFixedTags) return;

  const slots = parseScheduleTimesList(getInputValue('cfg-mass-times'), false);
  const normalizedJoin = slots.map((s) => s.label).join(', ');

  if (!slots.length) {
    setSanitizedHtml(massFixedTags, '<span class="muted-note">Chưa có khung giờ hợp lệ (mặc định hệ thống sẽ lấy 17:30).</span>');
  } else {
    const tagsMarkup = slots
      .map((sl) => `<span class="mass-time-tag">🔔 ${escapeHtml(sl.label)}<button type="button" data-remove-mass-time="${escapeHtml(sl.label)}" title="Xóa khung giờ ${escapeHtml(sl.label)}">✕</button></span>`)
      .join('');
    setSanitizedHtml(massFixedTags, tagsMarkup);
  }

  document.querySelectorAll('[data-fixed-preset]').forEach((btn) => {
    const presetSlots = parseScheduleTimesList(btn.getAttribute('data-fixed-preset') || '', false);
    const presetJoin = presetSlots.map((s) => s.label).join(', ');
    btn.classList.toggle('is-active', Boolean(normalizedJoin) && normalizedJoin === presetJoin);
  });
}

/**
 * Updates the bottom summary preview box inside the Mass schedule builder.
 */
function renderMassSchedulePreview(enabled, curInterval, allDay) {
  const previewEl = document.getElementById('mass-schedule-preview');
  if (!previewEl) return;

  if (!enabled) {
    setSanitizedHtml(previewEl, '⏸️ <b>Đang tắt lịch tự động:</b> Nhà thờ chỉ cử hành Thánh Lễ khi Admin bấm nút Bắt Đầu ở trên.');
    return;
  }

  const isInterval = adminState.currentMassScheduleMode === 'interval';
  const slots = isInterval ? buildIntervalDailySlots() : parseScheduleTimesList(getInputValue('cfg-mass-times'), true);
  const labels = slots.map((s) => s.label);
  const listPreview =
    labels.length <= PREVIEW_SLOTS_MAX_INLINE
      ? labels.join(' • ')
      : `${labels.slice(0, PREVIEW_SLOTS_HEAD_COUNT).join(' • ')} ... ${labels.slice(PREVIEW_SLOTS_TAIL_OFFSET).join(' • ')}`;

  if (isInterval) {
    const startVal = getInputValue('cfg-mass-interval-start', '05:00');
    const endVal = getInputValue('cfg-mass-interval-end', '22:30');
    const rangeText = allDay ? 'Cả ngày 24/24' : `${startVal} → ${endVal}`;
    const freqText = formatIntervalVietnamese(curInterval);
    setSanitizedHtml(previewEl, `📅 <b>Lặp định kỳ (${escapeHtml(freqText)} • ${escapeHtml(rangeText)}):</b> Tổng <b>${slots.length} ca lễ/ngày</b> — ${escapeHtml(listPreview)}`);
    return;
  }

  setSanitizedHtml(previewEl, `📅 <b>Khung giờ cố định:</b> Tổng <b>${slots.length} ca lễ/ngày</b> — ${escapeHtml(listPreview)}`);
}

/**
 * Synchronizes the Mass schedule builder tabs, preset chips, fixed tags, and preview banner.
 */
export function syncMassScheduleUi() {
  const massScheduleBox = document.querySelector('.mass-schedule-box');
  const massPanelInterval = document.getElementById('mass-sched-panel-interval');
  const massPanelFixed = document.getElementById('mass-sched-panel-fixed');
  const massIntervalPresets = document.getElementById('mass-interval-presets');
  const massIntervalWindow = document.getElementById('mass-interval-window');

  const enabled = getCheckboxChecked('cfg-mass-schedule-on', true);
  if (massScheduleBox) massScheduleBox.classList.toggle('is-disabled', !enabled);

  const activeMode = adminState.currentMassScheduleMode;
  document.querySelectorAll('.mass-mode-tab[data-sched-mode]').forEach((tab) => {
    tab.classList.toggle('is-active', tab.getAttribute('data-sched-mode') === activeMode);
  });
  if (massPanelInterval) massPanelInterval.classList.toggle('is-hidden', activeMode !== 'interval');
  if (massPanelFixed) massPanelFixed.classList.toggle('is-hidden', activeMode !== 'fixed');

  const curInterval = clampMassIntervalMinutes(getInputValue('cfg-mass-interval-min'));
  if (massIntervalPresets) {
    massIntervalPresets.querySelectorAll('[data-interval-min]').forEach((chip) => {
      const chipMin = Number(chip.getAttribute('data-interval-min'));
      chip.classList.toggle('is-active', chipMin === curInterval);
    });
  }

  const allDay = getCheckboxChecked('cfg-mass-interval-allday', true);
  if (massIntervalWindow) massIntervalWindow.classList.toggle('is-hidden', allDay);

  renderFixedTimeTags();
  renderMassSchedulePreview(enabled, curInterval, allDay);
}

/**
 * Renders the active liturgy rite progress inside `#mass-current-info`.
 */
function renderActiveMassBanner(m, badgeEl, infoEl) {
  const stepNum = (Number(m.stepIndex) || 0) + 1;
  const totalSteps = Number(m.totalSteps) || DEFAULT_MASS_TOTAL_STEPS;
  badgeEl.textContent = `Đang Lễ (${stepNum}/${totalSteps})`;
  badgeEl.classList.add('is-live');

  const metaParts = [
    m.liturgyThemeTitle ? `Chủ đề: ${escapeHtml(m.liturgyThemeTitle)}` : '',
    m.firstReadingTitle ? `Bài Đọc I: ${escapeHtml(m.firstReadingTitle)}` : '',
    m.psalmTitle ? `Đáp Ca: ${escapeHtml(m.psalmTitle)}` : ''
  ].filter(Boolean);
  const metaHtml = metaParts.length ? `<div style="margin-top:4px;font-size:12px;color:#d6be96">🎲 ${metaParts.join(' • ')}</div>` : '';
  const activeHtml = `<b>✟ ${escapeHtml(m.sectionTitle)} — ${escapeHtml(m.riteTitle)}</b><br/>${escapeHtml(m.subtitle || '')}${metaHtml}`;
  setSanitizedHtml(infoEl, activeHtml);
}

/**
 * Updates the live Mass status badge and countdown banner in the Holy Mass card.
 */
export function updateMassInfoBanner() {
  const massLiveBadge = document.getElementById('mass-live-badge');
  const massCurrentInfo = document.getElementById('mass-current-info');
  if (!massLiveBadge || !massCurrentInfo) return;

  const m = adminState.latestMassState || {};
  if (m.active) {
    renderActiveMassBanner(m, massLiveBadge, massCurrentInfo);
    return;
  }

  massLiveBadge.textContent = 'Đang nghỉ';
  massLiveBadge.classList.remove('is-live');
  if (m.nextScheduledTimeStr && m.nextScheduledAtMs) {
    const estNow = Date.now() + adminState.adminServerSkewMs;
    const diffMs = Math.max(0, Number(m.nextScheduledAtMs) - estNow);
    const modeDesc = m.scheduleMode === 'interval' ? `Lặp mỗi ${formatIntervalVietnamese(m.intervalMinutes || DEFAULT_MASS_INTERVAL_MIN)}` : 'Khung giờ cố định';
    const nextHtml = `🔔 <b>Giờ Thánh Lễ tự động kế tiếp: ${escapeHtml(m.nextScheduledTimeStr)}</b> <span style="color:#c8b08c">(${escapeHtml(modeDesc)})</span> • Còn <b>${escapeHtml(formatAdminCountdown(diffMs))}</b>`;
    setSanitizedHtml(massCurrentInfo, nextHtml);
  } else if (m.nextScheduledTimeStr) {
    massCurrentInfo.textContent = `🔔 Giờ Thánh Lễ tự động kế tiếp: ${m.nextScheduledTimeStr}`;
  } else {
    massCurrentInfo.textContent = '⏸️ Chưa bật lịch Thánh Lễ tự động.';
  }
}

/**
 * Merges incoming Mass state from Socket.IO and updates the Mass banner.
 */
export function renderMassStatus(massState = {}) {
  if (massState && typeof massState === 'object') {
    if (massState.serverNowMs) adminState.adminServerSkewMs = Number(massState.serverNowMs) - Date.now();
    adminState.latestMassState = { ...adminState.latestMassState, ...massState };
  }
  updateMassInfoBanner();
}

/**
 * Adds a fixed Mass time slot from `#inp-add-mass-time` into `#cfg-mass-times` and saves.
 */
function addFixedMassTimeFromPicker(onSaveSettings) {
  const parsed = parseSingleTimeToken(getInputValue('inp-add-mass-time'));
  if (!parsed) return;
  const existing = parseScheduleTimesList(getInputValue('cfg-mass-times'), false);
  const byMin = new Map(existing.map((s) => [s.totalMinutes, s]));
  byMin.set(parsed.totalMinutes, parsed);
  const merged = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes).map((s) => s.label).join(', ');

  setInputValue('cfg-mass-times', merged);
  adminState.currentMassScheduleMode = 'fixed';
  setCheckboxChecked('cfg-mass-schedule-on', true);
  syncMassScheduleUi();
  onSaveSettings(document.getElementById('btn-save-mass-settings'));
}

/**
 * Binds fixed-time tags removal, preset chips, and time picker inputs.
 */
function bindFixedMassScheduleControls(onSaveSettings) {
  const btnAdd = document.getElementById('btn-add-mass-time');
  const inpAdd = document.getElementById('inp-add-mass-time');
  const massFixedTags = document.getElementById('mass-fixed-tags');
  const saveTarget = () => document.getElementById('btn-save-mass-settings');

  if (btnAdd) btnAdd.addEventListener('click', () => addFixedMassTimeFromPicker(onSaveSettings));
  if (inpAdd) {
    inpAdd.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addFixedMassTimeFromPicker(onSaveSettings);
      }
    });
  }
  if (massFixedTags) {
    massFixedTags.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-remove-mass-time]');
      if (!rmBtn) return;
      const existing = parseScheduleTimesList(getInputValue('cfg-mass-times'), false);
      if (existing.length <= 1) {
        alert('Cần giữ lại ít nhất 1 khung giờ.');
        return;
      }
      const targetLabel = rmBtn.getAttribute('data-remove-mass-time');
      const remaining = existing.filter((s) => s.label !== targetLabel).map((s) => s.label).join(', ');
      setInputValue('cfg-mass-times', remaining);
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  }
  document.querySelectorAll('[data-fixed-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.getAttribute('data-fixed-preset');
      if (!preset) return;
      setInputValue('cfg-mass-times', preset);
      adminState.currentMassScheduleMode = 'fixed';
      setCheckboxChecked('cfg-mass-schedule-on', true);
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  });
}

/**
 * Binds interval number/checkbox/window inputs and voice/liturgy dropdowns.
 */
function bindIntervalAndVoiceInputs(onSaveSettings, saveTarget) {
  const cfgMassIntervalMin = document.getElementById('cfg-mass-interval-min');
  if (cfgMassIntervalMin) {
    cfgMassIntervalMin.addEventListener('input', syncMassScheduleUi);
    cfgMassIntervalMin.addEventListener('change', () => {
      cfgMassIntervalMin.value = String(clampMassIntervalMinutes(cfgMassIntervalMin.value));
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  }

  ['cfg-mass-interval-allday', 'cfg-mass-interval-start', 'cfg-mass-interval-end', 'cfg-mass-times', 'cfg-mass-schedule-on'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === 'cfg-mass-times') el.addEventListener('input', syncMassScheduleUi);
    el.addEventListener('change', () => {
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  });

  ['cfg-mass-voice-on', 'cfg-priest-voice', 'cfg-mass-liturgy-mode'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', () => onSaveSettings(saveTarget()));
  });
}

/**
 * Binds manual Mass celebration buttons (Start, Next Step, 60s Countdown, Tower Bell, Stop).
 */
function bindMassActionButtons() {
  const btnStart = document.getElementById('btn-mass-start');
  const btnNext = document.getElementById('btn-mass-next');
  const btnCountdown = document.getElementById('btn-mass-countdown');
  const btnTowerBell = document.getElementById('btn-ring-tower-bell');
  const btnStop = document.getElementById('btn-mass-stop');

  if (btnStart) btnStart.addEventListener('click', () => emitAdmin('admin:startMass'));
  if (btnNext) btnNext.addEventListener('click', () => emitAdmin('admin:nextMassStep'));
  if (btnCountdown) btnCountdown.addEventListener('click', () => emitAdmin('admin:scheduleMassCountdown', { seconds: MASS_COUNTDOWN_SECONDS }));
  if (btnTowerBell) btnTowerBell.addEventListener('click', () => emitAdmin('admin:ringTowerBell', {}, () => {}));
  if (btnStop) btnStop.addEventListener('click', () => emitAdmin('admin:stopMass'));
}

/**
 * Binds interval presets, mode tabs, and manual Mass action buttons.
 */
export function initMassSchedulePanel(onSaveSettings) {
  const saveTarget = () => document.getElementById('btn-save-mass-settings');
  const massIntervalPresets = document.getElementById('mass-interval-presets');

  document.querySelectorAll('.mass-mode-tab[data-sched-mode]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextMode = tab.getAttribute('data-sched-mode') === 'interval' ? 'interval' : 'fixed';
      if (adminState.currentMassScheduleMode === nextMode) return;
      adminState.currentMassScheduleMode = nextMode;
      setCheckboxChecked('cfg-mass-schedule-on', true);
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  });

  if (massIntervalPresets) {
    massIntervalPresets.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-interval-min]');
      if (!chip) return;
      const mins = clampMassIntervalMinutes(chip.getAttribute('data-interval-min'));
      adminState.currentMassScheduleMode = 'interval';
      setInputValue('cfg-mass-interval-min', mins);
      setCheckboxChecked('cfg-mass-schedule-on', true);
      syncMassScheduleUi();
      onSaveSettings(saveTarget());
    });
  }

  bindIntervalAndVoiceInputs(onSaveSettings, saveTarget);
  bindFixedMassScheduleControls(onSaveSettings);
  bindMassActionButtons();

  setInterval(() => {
    const m = adminState.latestMassState;
    if (m && !m.active && m.nextScheduledAtMs) updateMassInfoBanner();
  }, MS_PER_SECOND);
}
