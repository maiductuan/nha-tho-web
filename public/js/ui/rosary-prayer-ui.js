/**
 * Interactive Rosary Bead Counter ("Lần Hạt Mân Côi") & Catholic Prayer Book
 * ("Sổ Tay Đọc Kinh") Modal UI.
 *
 * Key responsibilities:
 * - Renders the 4 Sets of Mysteries (Năm Sự Vui, Sáng, Thương, Mừng — 20 decades)
 *   with automatic day-of-week selection and an interactive 13-bead Rosary chain.
 * - Counts beads step-by-step with liturgical bell/chime synthesis, overhead 3D prayer
 *   bubbles, daily devotion tracking, and hands-free Spoken Auto-Play ("Tự động lần hạt").
 * - Renders the 16-prayer Catholic Prayer Book organized across 4 categories with
 *   reader font-size controls, Neural TTS voice playback, 3D kneeling devotion, and
 *   fellowship chat sharing.
 *
 * @module public/js/ui/rosary-prayer-ui
 */

import {
  ROSARY_MYSTERIES, MYSTERY_GROUP_ORDER, getTodayMysteryGroupKey, buildDecadeBeadSteps
} from '../config/rosary-prayers-config.js';
import { PRAYER_CATEGORIES, PRAYER_BOOK_ITEMS } from '../config/prayer-book-config.js';
import { state, actions, isTypingInInput } from '../core/app-state.js';
import { dom, clearChildren, isRosaryPrayerModalOpen, showCenterToast } from '../core/dom-registry.js';
import {
  getTodayRosaryStats, updateTodayRosaryStats, loadSavedPrayerFontScale, adjustPrayerFontScale,
  playRosaryBeadChime, stopRosaryAndPrayerSpeech, stopRosaryAutoPlay, speakDevotionalText,
  scheduleAutoPlayNextStep, trigger3dDevotionalKneelAndBubble
} from './rosary-audio-helper.js';

const FONT_STEP = 0.08;

/** Returns the active Mystery group object and current 13-step decade array. */
function getCurrentRosaryContext() {
  if (!state.rosaryGroupKey || !ROSARY_MYSTERIES[state.rosaryGroupKey]) {
    state.rosaryGroupKey = getTodayMysteryGroupKey();
  }
  const group = ROSARY_MYSTERIES[state.rosaryGroupKey] || ROSARY_MYSTERIES.vui;
  const decIdx = Math.max(0, Math.min(4, Number(state.rosaryDecadeIdx) || 0));
  state.rosaryDecadeIdx = decIdx;
  const steps = buildDecadeBeadSteps(group.key, decIdx);
  const stepIdx = Math.max(0, Math.min(steps.length - 1, Number(state.rosaryStepIdx) || 0));
  state.rosaryStepIdx = stepIdx;
  return { group, decade: group.decades[decIdx], steps, activeStep: steps[stepIdx] };
}

/** Renders the top daily devotion badge showing beads and decades completed today. */
function renderDailyRosaryBadge() {
  if (!dom.rosaryDailyBadgeEl) return;
  const stats = getTodayRosaryStats();
  dom.rosaryDailyBadgeEl.textContent = `🌹 Hôm nay: ${stats.beads} hạt • ${stats.decades} chục Mân Côi`;
}

/** Renders the 4 Mystery Group selector tabs (`Năm Sự Vui / Sáng / Thương / Mừng`). */
function renderMysteryGroupTabs() {
  if (!dom.rosaryMysteryTabsEl) return;
  clearChildren(dom.rosaryMysteryTabsEl);
  const todayKey = getTodayMysteryGroupKey();
  const todayGroup = ROSARY_MYSTERIES[todayKey];
  if (dom.rosaryTodayHintEl && todayGroup) {
    dom.rosaryTodayHintEl.textContent =
      `📅 Theo phụng vụ hôm nay (${todayGroup.daysLabel}): Suy niệm ${todayGroup.title}`;
  }
  for (const key of MYSTERY_GROUP_ORDER) {
    const grp = ROSARY_MYSTERIES[key];
    if (!grp) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rosary-mystery-tab${state.rosaryGroupKey === key ? ' is-active' : ''}`;
    btn.textContent = `${grp.icon} ${grp.title}${key === todayKey ? ' • Hôm nay' : ''}`;
    btn.title = `${grp.title} (${grp.daysLabel})`;
    btn.addEventListener('click', () => {
      stopRosaryAutoPlay();
      state.rosaryGroupKey = key;
      state.rosaryDecadeIdx = 0;
      state.rosaryStepIdx = 0;
      renderRosaryTabView();
    });
    dom.rosaryMysteryTabsEl.appendChild(btn);
  }
}

/** Renders the 5 Decade selector pills (`Ngắm thứ nhất..năm`) for the active Mystery group. */
function renderDecadeTabs(group) {
  if (!dom.rosaryDecadeTabsEl || !group) return;
  clearChildren(dom.rosaryDecadeTabsEl);
  group.decades.forEach((dec, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `rosary-decade-pill${state.rosaryDecadeIdx === idx ? ' is-active' : ''}`;
    btn.textContent = `${dec.name}: ${dec.title}`;
    btn.title = `${dec.name}: ${dec.title} — ${dec.fruit}`;
    btn.addEventListener('click', () => {
      stopRosaryAutoPlay();
      state.rosaryDecadeIdx = idx;
      state.rosaryStepIdx = 0;
      renderRosaryTabView();
    });
    dom.rosaryDecadeTabsEl.appendChild(btn);
  });
}

/** Renders the interactive 13-node Rosary bead chain (`#rosary-beads-ring`). */
function renderRosaryBeadChain(steps) {
  if (!dom.rosaryBeadsRingEl) return;
  clearChildren(dom.rosaryBeadsRingEl);
  steps.forEach((step, idx) => {
    const node = document.createElement('button');
    node.type = 'button';
    const isDone = idx < state.rosaryStepIdx;
    const isActive = idx === state.rosaryStepIdx;
    const kindClass = step.type === 'large_bead' ? 'large' : step.type === 'hail_mary' ? 'small' : step.type;
    node.className = `rosary-bead-node is-${kindClass}${isDone ? ' is-done' : ''}${isActive ? ' is-active' : ''}`;
    node.title = `${step.badge}: ${step.prayerTitle}`;
    node.textContent = step.shortBeadLabel || String(idx);
    node.addEventListener('click', () => {
      stopRosaryAutoPlay();
      state.rosaryStepIdx = idx;
      playRosaryBeadChime(step);
      renderRosaryTabView();
    });
    dom.rosaryBeadsRingEl.appendChild(node);
  });
}

/** Renders the active bead card details and updates control button labels. */
export function renderRosaryTabView() {
  const { group, decade, steps, activeStep } = getCurrentRosaryContext();
  renderDailyRosaryBadge();
  renderMysteryGroupTabs();
  renderDecadeTabs(group);
  renderRosaryBeadChain(steps);

  if (dom.rosaryStepBadgeEl) dom.rosaryStepBadgeEl.textContent = activeStep.badge;
  if (dom.rosaryStepCounterEl) dom.rosaryStepCounterEl.textContent = `Bước ${state.rosaryStepIdx + 1} / ${steps.length}`;
  if (dom.rosaryCurrentTitleEl) dom.rosaryCurrentTitleEl.textContent = activeStep.prayerTitle;
  if (dom.rosaryMysterySubtitleEl) dom.rosaryMysterySubtitleEl.textContent = `${decade.name}: ${decade.title}`;
  if (dom.rosaryFruitPillEl) dom.rosaryFruitPillEl.textContent = `🍇 ${decade.fruit}`;
  if (dom.rosaryMeditationBoxEl) dom.rosaryMeditationBoxEl.textContent = `📖 Lời Chúa: ${decade.scripture}`;
  if (dom.rosaryPrayerTextEl) {
    dom.rosaryPrayerTextEl.textContent = activeStep.prayerText;
    dom.rosaryPrayerTextEl.style.fontSize = `${Math.round(state.prayerFontScale * 100)}%`;
  }
  if (dom.btnRosaryPrev) dom.btnRosaryPrev.disabled = state.rosaryStepIdx <= 0;
  if (dom.btnRosaryNext) {
    dom.btnRosaryNext.textContent = state.rosaryStepIdx >= steps.length - 1
      ? '✨ Hoàn thành Chục Hạt → Qua Thứ tiếp'
      : '📿 Lần Hạt Tiếp Theo (Space)';
  }
  syncRosarySpeechButtonsUi();
}

/** Synchronizes the speaking / auto-play button states across both modal tabs. */
export function syncRosarySpeechButtonsUi() {
  if (dom.btnRosaryAuto) {
    dom.btnRosaryAuto.classList.toggle('is-active', state.rosaryAutoPlaying);
    dom.btnRosaryAuto.textContent = state.rosaryAutoPlaying
      ? '⏹ Dừng tự động lần hạt'
      : '🔊 Tự động lần hạt & đọc kinh';
  }
  if (dom.btnRosarySpeak) {
    const singleSpeaking = state.rosarySpeaking && !state.rosaryAutoPlaying && !state.prayerSpeakingId;
    dom.btnRosarySpeak.classList.toggle('is-active', singleSpeaking);
    dom.btnRosarySpeak.textContent = singleSpeaking ? '⏹ Dừng đọc' : '🔊 Nghe đọc hạt này';
  }
  if (dom.btnPrayerSpeak) {
    const bookSpeaking = Boolean(state.rosarySpeaking && state.prayerSpeakingId);
    dom.btnPrayerSpeak.classList.toggle('is-active', bookSpeaking);
    dom.btnPrayerSpeak.textContent = bookSpeaking ? '⏹ Dừng đọc Kinh' : '🔊 Nghe đọc Kinh';
  }
}

/** Advances to the next Rosary bead or completes the active decade. */
export function advanceRosaryBead({ fromAutoPlay = false } = {}) {
  if (!fromAutoPlay) stopRosaryAutoPlay();
  const { group, decade, steps, activeStep } = getCurrentRosaryContext();
  if (activeStep.type === 'hail_mary' || activeStep.type === 'large_bead') {
    updateTodayRosaryStats({ addBeads: 1 });
    actions.awardPlayerExp?.('ROSARY_BEAD');
  }
  if (state.rosaryStepIdx < steps.length - 1) {
    state.rosaryStepIdx += 1;
    playRosaryBeadChime(steps[state.rosaryStepIdx]);
    renderRosaryTabView();
    if (state.rosaryStepIdx === 1 || state.rosaryStepIdx === 6) {
      trigger3dDevotionalKneelAndBubble(`📿 Đang lần hạt ${decade.name}: ${decade.title}...`);
    }
    if (fromAutoPlay && state.rosaryAutoPlaying) runAutoPlayCurrentStep();
    return;
  }

  updateTodayRosaryStats({ addBeads: 1, addDecades: 1 });
  actions.awardPlayerExp?.('ROSARY_DECADE');
  state.audio?.playAltarBell();
  trigger3dDevotionalKneelAndBubble(
    `🌹 Đã hoàn thành ${decade.name} (${group.title}). Amen!`,
    `✨ Bạn đã hoàn thành ${decade.name} — ${decade.title}!`
  );
  if (state.rosaryDecadeIdx < group.decades.length - 1) {
    state.rosaryDecadeIdx += 1;
    state.rosaryStepIdx = 0;
    renderRosaryTabView();
    if (fromAutoPlay && state.rosaryAutoPlaying) runAutoPlayCurrentStep();
  } else {
    stopRosaryAutoPlay();
    state.rosaryDecadeIdx = 0;
    state.rosaryStepIdx = 0;
    renderRosaryTabView();
    showCenterToast(`👑 Chúc mừng bạn đã lần trọn 5 Chục ${group.title}!`);
  }
}

/** Moves back one bead in the current Rosary decade. */
export function prevRosaryBead() {
  stopRosaryAutoPlay();
  if (state.rosaryStepIdx <= 0) return;
  state.rosaryStepIdx -= 1;
  playRosaryBeadChime(getCurrentRosaryContext().activeStep);
  renderRosaryTabView();
}

/** Speaks the current bead step and schedules advancing to the next bead in Auto-Play mode. */
function runAutoPlayCurrentStep() {
  if (!state.rosaryAutoPlaying) return;
  const { activeStep } = getCurrentRosaryContext();
  speakDevotionalText(activeStep.spokenText, {
    onFinished: () => scheduleAutoPlayNextStep(() => advanceRosaryBead({ fromAutoPlay: true }))
  });
}

/** Toggles hands-free Rosary Auto-Play ("Tự động lần hạt & đọc kinh"). */
export function handleToggleRosaryAutoPlay() {
  if (state.rosaryAutoPlaying) return void stopRosaryAutoPlay();
  state.rosaryAutoPlaying = true;
  const { decade } = getCurrentRosaryContext();
  trigger3dDevotionalKneelAndBubble(`📿 Hiệp thông lần hạt ${decade.name}: ${decade.title}...`);
  syncRosarySpeechButtonsUi();
  runAutoPlayCurrentStep();
}

/** Speaks or stops speaking only the currently selected Rosary bead. */
export function handleSpeakCurrentBead() {
  if (state.rosaryAutoPlaying) return void stopRosaryAutoPlay();
  if (state.rosarySpeaking) return void stopRosaryAndPrayerSpeech();
  speakDevotionalText(getCurrentRosaryContext().activeStep.spokenText);
}

/** Returns the currently selected Prayer Book item (or defaults to the first item). */
function getSelectedPrayerItem() {
  return PRAYER_BOOK_ITEMS.find((item) => item.id === state.selectedPrayerId) || PRAYER_BOOK_ITEMS[0];
}

/** Renders the category filter chips and prayer list cards in Tab 2 ("Sổ Tay Đọc Kinh"). */
function renderPrayerCategoryAndList() {
  if (dom.prayerCategoryTabsEl) {
    clearChildren(dom.prayerCategoryTabsEl);
    for (const cat of PRAYER_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `rosary-mystery-tab${state.prayerCategory === cat.id ? ' is-active' : ''}`;
      btn.textContent = `${cat.icon} ${cat.label}`;
      btn.addEventListener('click', () => {
        state.prayerCategory = cat.id;
        renderPrayerBookTabView();
      });
      dom.prayerCategoryTabsEl.appendChild(btn);
    }
  }
  if (!dom.prayerListGridEl) return;
  clearChildren(dom.prayerListGridEl);
  const filtered = PRAYER_BOOK_ITEMS.filter(
    (p) => state.prayerCategory === 'all' || p.category === state.prayerCategory
  );
  for (const item of filtered) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `prayer-book-item-btn${item.id === state.selectedPrayerId ? ' is-active' : ''}`;
    const titleEl = document.createElement('div');
    titleEl.className = 'prayer-book-item-title';
    titleEl.textContent = `${item.icon || '🙏'} ${item.title}`;
    const subEl = document.createElement('div');
    subEl.className = 'prayer-book-item-sub';
    subEl.textContent = item.occasion;
    card.append(titleEl, subEl);
    card.addEventListener('click', () => {
      stopRosaryAndPrayerSpeech();
      state.selectedPrayerId = item.id;
      renderPrayerBookTabView();
    });
    dom.prayerListGridEl.appendChild(card);
  }
}

/** Renders the Prayer Book tab view including category chips, prayer list, and reader pane. */
export function renderPrayerBookTabView() {
  renderPrayerCategoryAndList();
  const prayer = getSelectedPrayerItem();
  if (!prayer) return;
  state.selectedPrayerId = prayer.id;
  const catObj = PRAYER_CATEGORIES.find((c) => c.id === prayer.category);
  if (dom.prayerReaderBadgeEl) {
    dom.prayerReaderBadgeEl.textContent = catObj ? `${catObj.icon} ${catObj.label}` : '📖 Kinh Công Giáo';
  }
  if (dom.prayerReaderTitleEl) dom.prayerReaderTitleEl.textContent = `${prayer.icon || '🙏'} ${prayer.title}`;
  if (dom.prayerReaderSubEl) dom.prayerReaderSubEl.textContent = prayer.occasion;
  if (dom.prayerReaderBodyEl) {
    dom.prayerReaderBodyEl.textContent = prayer.text;
    dom.prayerReaderBodyEl.style.fontSize = `${Math.round(state.prayerFontScale * 100)}%`;
  }
  syncRosarySpeechButtonsUi();
}

/** Switches between the `'rosary'` (`📿 Lần Hạt Mân Côi`) and `'prayers'` (`📖 Sổ Tay Đọc Kinh`) tabs. */
export function switchRosaryModalTab(tab) {
  stopRosaryAutoPlay();
  state.rosaryModalTab = tab === 'prayers' ? 'prayers' : 'rosary';
  const isRosary = state.rosaryModalTab === 'rosary';
  dom.tabRosaryBeads?.classList.toggle('is-active', isRosary);
  dom.tabPrayerBook?.classList.toggle('is-active', !isRosary);
  dom.rosaryViewEl?.classList.toggle('is-hidden', !isRosary);
  dom.prayerBookViewEl?.classList.toggle('is-hidden', isRosary);
  if (isRosary) renderRosaryTabView();
  else renderPrayerBookTabView();
}

/** Opens the Rosary & Catholic Prayer Book Modal. */
export function openRosaryPrayerModal(initialTab = '') {
  if (!state.hasJoined || !dom.rosaryPrayerModal) return;
  if (actions.guardBlockedWhileInConfessional?.()) return;
  state.keysDown.clear();
  if (!state.rosaryGroupKey) state.rosaryGroupKey = getTodayMysteryGroupKey();

  // Rosary tab → activate floating HUD mode instead of modal
  if (initialTab === 'rosary' || (!initialTab && state.rosaryModalTab === 'rosary')) {
    if (typeof actions.activateRosaryMode === 'function') {
      actions.activateRosaryMode();
      return;
    }
  }
  // Prayer Book tab → open modal as before
  state.rosaryModalTab = 'prayers';
  dom.rosaryPrayerModal.classList.remove('is-hidden');
  switchRosaryModalTab('prayers');
}

/** Closes the Rosary & Catholic Prayer Book Modal and stops active speech. */
export function closeRosaryPrayerModal() {
  stopRosaryAutoPlay();
  dom.rosaryPrayerModal?.classList.add('is-hidden');
}

/** Binds Prayer Book reader action buttons (font size, TTS listen, 3D kneel, chat share). */
function bindPrayerReaderButtons() {
  dom.btnPrayerFontDec?.addEventListener('click', () => {
    adjustPrayerFontScale(-FONT_STEP);
    renderRosaryTabView();
    renderPrayerBookTabView();
  });
  dom.btnPrayerFontInc?.addEventListener('click', () => {
    adjustPrayerFontScale(FONT_STEP);
    renderRosaryTabView();
    renderPrayerBookTabView();
  });
  dom.btnPrayerSpeak?.addEventListener('click', () => {
    const prayer = getSelectedPrayerItem();
    if (!prayer) return;
    if (state.rosarySpeaking && state.prayerSpeakingId === prayer.id) return void stopRosaryAndPrayerSpeech();
    actions.awardPlayerExp?.('PRAYER_BOOK_READ');
    speakDevotionalText(prayer.spokenText, { prayerId: prayer.id });
  });
  dom.btnPrayerKneel3d?.addEventListener('click', () => {
    const prayer = getSelectedPrayerItem();
    if (!prayer) return;
    actions.awardPlayerExp?.('PRAYER_BOOK_READ');
    trigger3dDevotionalKneelAndBubble(
      `🙏 Hiệp thông đọc ${prayer.title}. Amen!`,
      `🙏 Nhân vật của bạn đang quỳ hiệp thông đọc ${prayer.title}`
    );
  });
  dom.btnPrayerShareChat?.addEventListener('click', () => {
    const prayer = getSelectedPrayerItem();
    if (!prayer) return;
    actions.sendChatMessage?.(prayer.chatIntention || `🙏 Xin hiệp ý đọc ${prayer.title} — Amen!`);
    showCenterToast(`💬 Đã gửi lời hiệp thông ${prayer.title} lên khung Trò chuyện!`);
  });
}

/** Binds Rosary tab controls and 3D Shrine quick-walk buttons. */
function bindRosaryModalButtons() {
  dom.btnActRosary?.addEventListener('click', () => openRosaryPrayerModal());
  dom.btnCloseRosaryPrayer?.addEventListener('click', closeRosaryPrayerModal);
  dom.tabRosaryBeads?.addEventListener('click', () => switchRosaryModalTab('rosary'));
  dom.tabPrayerBook?.addEventListener('click', () => switchRosaryModalTab('prayers'));
  dom.btnRosaryPrev?.addEventListener('click', prevRosaryBead);
  dom.btnRosaryNext?.addEventListener('click', () => advanceRosaryBead({ fromAutoPlay: false }));
  dom.btnRosarySpeak?.addEventListener('click', handleSpeakCurrentBead);
  dom.btnRosaryAuto?.addEventListener('click', handleToggleRosaryAutoPlay);
  dom.btnRosaryReset?.addEventListener('click', () => {
    stopRosaryAutoPlay();
    state.rosaryStepIdx = 0;
    renderRosaryTabView();
    showCenterToast('🔄 Đã đặt lại về Đầu Chục Hạt hiện tại');
  });

  const walkSpot = (fn) => () => {
    closeRosaryPrayerModal();
    if (typeof fn === 'function') fn();
  };
  dom.btnRosaryWalkMary?.addEventListener('click', walkSpot(() => actions.handlePrayAtMarianShrine?.()));
  dom.btnRosaryWalkJoseph?.addEventListener('click', walkSpot(() => actions.handlePrayAtJosephShrine?.()));
  dom.btnRosaryWalkGrotto?.addEventListener('click', walkSpot(() => actions.handlePrayAtGrotto?.()));
  dom.btnRosaryWalkAltar?.addEventListener('click', walkSpot(() => actions.handlePrayAtHighAltar?.()));
}

/** Handles keyboard shortcuts while the Rosary & Prayer Book Modal is open. */
export function handleRosaryModalKeyDown(e) {
  if (!isRosaryPrayerModalOpen() || state.rosaryModalTab !== 'rosary') return false;
  if (e.code === 'Space' || e.code === 'ArrowRight') {
    e.preventDefault();
    advanceRosaryBead({ fromAutoPlay: false });
    return true;
  }
  if (e.code === 'ArrowLeft') {
    e.preventDefault();
    prevRosaryBead();
    return true;
  }
  return false;
}

/** Initializes the Rosary & Prayer Book UI listeners and registers cross-module actions. */
export function initRosaryPrayerUi() {
  state.prayerFontScale = loadSavedPrayerFontScale();
  state.rosaryGroupKey = getTodayMysteryGroupKey();
  Object.assign(actions, {
    openRosaryPrayerModal, closeRosaryPrayerModal, switchRosaryModalTab,
    renderRosaryTabView, renderPrayerBookTabView, advanceRosaryBead,
    prevRosaryBead, syncRosarySpeechButtonsUi
  });
  bindRosaryModalButtons();
  bindPrayerReaderButtons();
  dom.rosaryPrayerModal?.addEventListener('click', (e) => {
    if (e.target === dom.rosaryPrayerModal) closeRosaryPrayerModal();
  });
  window.addEventListener('keydown', (e) => {
    if (!isTypingInInput()) handleRosaryModalKeyDown(e);
  });
}
