/**
 * @fileoverview UI & 3D Gameplay Controller for:
 *  1. "Hái Lộc Thánh Lời Chúa" (Scripture Card Draw, Neural TTS, & High-Res PNG Card Download)
 *  2. "Cây Thông Nguyện Ước Hang Đá Bêlem" (Real-time 3D Wish Ornaments & "Hiệp ý Amen +1")
 *  3. "Bình Nước Thánh & Giếng Rửa Tội" (Holy Water Sign of the Cross & Baptismal Promises Renewal)
 *
 * Strictly uses safe DOM creation (`document.createElement` & `clearChildren`) without `.innerHTML`.
 */

import {
  state as appState,
  actions,
  getLocalEntry
} from '../core/app-state.js';
import {
  dom,
  bindClick,
  clearChildren,
  isWordWishModalOpen,
  showCenterToast
} from '../core/dom-registry.js';
import {
  SACRED_WORD_THEMES,
  SACRED_WORD_CARDS,
  WISH_ORNAMENT_STYLES,
  QUICK_WISH_TEMPLATES,
  HOLY_WATER_BLESSING_RITE,
  BAPTISTERY_RENEWAL_RITE,
  getWishOrnamentStyle
} from '../config/sacred-word-wishes-config.js';
import {
  completeStarterQuest,
  walkLocalCharacterTo
} from './quests-autowalk-ui.js';
import { emitLocalMoveImmediate } from '../core/player-physics.js';
import { STORAGE_KEYS } from '../config/web-config.js';

const PNG_CARD_W = 1080;
const PNG_CARD_H = 1350;

/**
 * Finds a Sacred Word card by ID from `SACRED_WORD_CARDS`.
 */
function findSacredWordCardById(cardId) {
  if (!cardId) return null;
  return SACRED_WORD_CARDS.find((c) => c.id === cardId) || null;
}

/**
 * Loads the persisted 1-time plucked Sacred Word card from `localStorage`.
 */
function loadSavedPluckedSacredWord() {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PLUCKED_SACRED_WORD);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const card = findSacredWordCardById(parsed?.cardId);
    if (card) {
      appState.hasPluckedSacredWord = true;
      appState.pluckedSacredWordCardId = card.id;
      appState.currentDrawnWordCard = card;
      appState.hasSharedSacredWordToChat = Boolean(parsed?.sharedToChat);
    }
  } catch (_err) {
    /* Ignore localStorage read errors */
  }
}

/**
 * Persists the parishioner's 1-time plucked Sacred Word card to `localStorage` and account `prefs`.
 */
function savePluckedSacredWord(card) {
  if (!card || !card.id) return;
  appState.hasPluckedSacredWord = true;
  appState.pluckedSacredWordCardId = card.id;
  appState.currentDrawnWordCard = card;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PLUCKED_SACRED_WORD,
        JSON.stringify({
          cardId: card.id,
          drawnAt: Date.now(),
          sharedToChat: Boolean(appState.hasSharedSacredWordToChat)
        })
      );
    } catch (_err) {
      /* Ignore storage quota errors */
    }
  }
  syncSacredWordDrawButtonState();
  appState.cathedral?.updateWordTreeCounterSign?.(
    appState.wordDrawsCount,
    appState.hasPluckedSacredWord
  );
  actions.syncUserAccountStateToServer?.();
}

/**
 * Restores a logged-in parishioner's 1-time plucked Sacred Word card from account `prefs`.
 */
export function restorePluckedSacredWordFromAccount(cardId) {
  const card = findSacredWordCardById(cardId);
  if (!card) return;
  savePluckedSacredWord(card);
}

/**
 * Updates the `#btn-draw-sacred-word` button and modal subtitle to reflect the 1-time-per-person rule.
 */
function syncSacredWordDrawButtonState() {
  const plucked = Boolean(appState.hasPluckedSacredWord);
  if (dom.btnDrawSacredWord) {
    dom.btnDrawSacredWord.textContent = plucked
      ? '🔒 Đã nhận Lộc duy nhất (1/1)'
      : '🌳 Hái Lộc (1/1)';
    dom.btnDrawSacredWord.classList.toggle('is-locked', plucked);
    dom.btnDrawSacredWord.classList.toggle('is-hidden', plucked);
    dom.btnDrawSacredWord.title = plucked
      ? 'Mỗi người chỉ hái 1 Lộc Lời Chúa duy nhất (không đổi thẻ khác)'
      : 'Hái Lộc Lời Chúa (Mỗi người 1 lần)';
  }
  if (dom.btnWordShareChat) {
    const shared = Boolean(appState.hasSharedSacredWordToChat);
    dom.btnWordShareChat.textContent = shared ? '✅ Đã chia sẻ lên Chat' : '💬 Chia sẻ lên Chat';
    dom.btnWordShareChat.classList.toggle('is-locked', shared);
    dom.btnWordShareChat.disabled = shared;
  }
  const bannerEl = document.getElementById('scroll-one-time-banner');
  if (bannerEl) {
    bannerEl.classList.toggle('is-plucked', plucked);
  }
  const subEl = document.getElementById('word-wish-modal-sub');
  if (subEl) {
    subEl.textContent = plucked
      ? '✨ Mỗi người chỉ nhận 1 Lộc Thánh Lời Chúa duy nhất (không bốc lại thẻ khác) • Xin suy niệm và sống Lời Chúa'
      : 'Mỗi người được hái 1 Thẻ Lộc Lời Chúa duy nhất từ Cây Lộc Thánh Kinh';
  }
}

/**
 * Updates the wish count badge in the modal tab header and live word draw counter badge.
 */
function updateWishStarsCountBadge() {
  if (dom.wishStarsCountBadgeEl) {
    const count = Array.isArray(appState.wishStars) ? appState.wishStars.length : 0;
    dom.wishStarsCountBadgeEl.textContent = String(count);
  }
  const safeCount = Math.max(1, Number(appState.wordDrawsCount) || 38);
  const labelText = appState.hasPluckedSacredWord
    ? `🌳 Đã hái: ${safeCount} lộc • ✅ Bạn đã nhận (1/1)`
    : `🌳 Đã hái: ${safeCount} lộc • Mỗi người 1 lần`;
  const drawsEl = document.getElementById('word-draws-count-badge');
  if (drawsEl) {
    drawsEl.textContent = labelText;
  }
  const scrollPillEl = document.getElementById('scroll-tree-count-pill');
  if (scrollPillEl) {
    scrollPillEl.textContent = labelText;
  }
}

/**
 * Synchronizes the total Sacred Word draws count from the server snapshot.
 */
export function syncWordDrawsCount(count) {
  const n = Math.max(1, Number(count) || 38);
  appState.wordDrawsCount = n;
  appState.cathedral?.updateWordTreeCounterSign?.(n, Boolean(appState.hasPluckedSacredWord));
  updateWishStarsCountBadge();
}

/**
 * Handles incoming `church:wordDrawn` socket broadcast when any parishioner plucks a blessing.
 */
export function onSocketWordDrawn(data = {}) {
  if (Number.isFinite(Number(data.wordDrawsCount))) {
    syncWordDrawsCount(data.wordDrawsCount);
  }
  if (data.playerId && data.playerId !== appState.myPlayerId) {
    const remoteEntry = appState.playersMap.get(data.playerId);
    if (remoteEntry?.char) {
      remoteEntry.char.pluckBlessingFromTree?.(1.35);
      remoteEntry.char.triggerHolyBlessingAura?.(8.0, 0xffdf72);
    }
  }
}

let scrollRevealTimer = null;

function stopScrollRevealTimer() {
  if (scrollRevealTimer) {
    clearInterval(scrollRevealTimer);
    scrollRevealTimer = null;
  }
}

/**
 * Switches the active tab inside `#word-wish-modal` ('word' | 'wish' | 'baptism').
 *
 * @param {'word'|'wish'|'baptism'} tab - Target tab key
 */
export function switchWordWishModalTab(tab = 'word') {
  const validTab = tab === 'wish' || tab === 'baptism' ? tab : 'word';
  appState.wordWishModalTab = validTab;

  dom.tabWordDraw?.classList.toggle('is-active', validTab === 'word');
  dom.tabWishTree?.classList.toggle('is-active', validTab === 'wish');
  dom.tabBaptismRite?.classList.toggle('is-active', validTab === 'baptism');

  dom.wordDrawViewEl?.classList.toggle('is-hidden', validTab !== 'word');
  dom.wishTreeViewEl?.classList.toggle('is-hidden', validTab !== 'wish');
  dom.baptismRiteViewEl?.classList.toggle('is-hidden', validTab !== 'baptism');

  const dialogEl = document.getElementById('word-wish-dialog');
  dialogEl?.classList.toggle('is-scroll-mode', validTab === 'word');
  dialogEl?.classList.toggle('is-wide-tab', validTab !== 'word');

  if (validTab === 'word') {
    if (!appState.currentDrawnWordCard) {
      drawRandomSacredWordCard({ playSfx: false });
    } else {
      renderCurrentSacredWordCard();
    }
  } else if (validTab === 'wish') {
    stopScrollRevealTimer();
    renderWishStarsGallery();
  } else if (validTab === 'baptism') {
    stopScrollRevealTimer();
    renderBaptismRiteStep();
  }
}

/**
 * Opens the Sacred Word, Wish Tree & Baptistery modal on the requested tab.
 *
 * @param {'word'|'wish'|'baptism'} [tab='word'] - Initial tab to display
 */
export function openWordWishModal(tab = 'word') {
  if (!dom.wordWishModal) return;
  dom.wordWishModal.classList.remove('is-hidden');
  switchWordWishModalTab(tab);
}

/**
 * Closes the Sacred Word, Wish Tree & Baptistery modal.
 */
export function closeWordWishModal() {
  stopScrollRevealTimer();
  if (!dom.wordWishModal) return;
  dom.wordWishModal.classList.add('is-hidden');
}

/**
 * Renders the theme filter chips for "Hái Lộc Thánh Lời Chúa".
 */
function renderWordThemeChips() {
  const wrap = dom.wordThemeChipsEl;
  if (!wrap) return;
  clearChildren(wrap);

  for (const theme of SACRED_WORD_THEMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rosary-mystery-tab';
    if (appState.selectedWordTheme === theme.id) {
      btn.classList.add('is-active');
    }
    btn.textContent = `${theme.icon} ${theme.shortLabel}`;
    btn.title = theme.label;
    btn.addEventListener('click', () => {
      if (appState.hasPluckedSacredWord) {
        showCenterToast(
          '📜 Mỗi người chỉ hái 1 Lộc Lời Chúa duy nhất (1/1). Đây là Lời Chúa dành riêng cho bạn!',
          4200
        );
        return;
      }
      appState.selectedWordTheme = theme.id;
      renderWordThemeChips();
    });
    wrap.appendChild(btn);
  }
}

/**
 * Progressively reveals the Scripture verse word-by-word onto the unrolled parchment scroll.
 */
function animateScrollVerseReveal(verseEl, fullVerseText, actionsBarEl) {
  stopScrollRevealTimer();
  if (!verseEl) return;
  clearChildren(verseEl);
  actionsBarEl?.classList.remove('is-visible');

  const words = String(fullVerseText || '').split(/\s+/).filter(Boolean);
  const tokenEls = [];

  for (let i = 0; i < words.length; i++) {
    const span = document.createElement('span');
    span.className = 'scroll-word-token';
    span.textContent = words[i];
    verseEl.appendChild(span);
    if (i < words.length - 1) {
      verseEl.appendChild(document.createTextNode(' '));
    }
    tokenEls.push(span);
  }

  let idx = 0;
  const startDelayMs = 340;
  setTimeout(() => {
    scrollRevealTimer = setInterval(() => {
      if (idx < tokenEls.length) {
        tokenEls[idx].classList.add('is-shown');
        idx += 1;
      } else {
        stopScrollRevealTimer();
        actionsBarEl?.classList.add('is-visible');
      }
    }, 42);
  }, startDelayMs);
}

/**
 * Renders the currently drawn Sacred Word Scripture card into the unrolling parchment scroll.
 */
function renderCurrentSacredWordCard() {
  const card = appState.currentDrawnWordCard || SACRED_WORD_CARDS[0];
  if (!card) return;

  if (dom.wordCardBadgeEl) {
    dom.wordCardBadgeEl.textContent = `${card.icon} Chủ đề: ${card.themeLabel}`;
  }
  if (dom.wordCardTitleEl) {
    dom.wordCardTitleEl.textContent = card.title;
  }
  if (dom.wordCardRefEl) {
    dom.wordCardRefEl.textContent = card.reference;
  }
  if (dom.wordCardReflectEl) {
    dom.wordCardReflectEl.textContent = `💡 Suy niệm: ${card.reflection}`;
  }
  if (dom.wordCardBlessingEl) {
    dom.wordCardBlessingEl.textContent = `🙌 Lời chúc lành: ${card.blessing}`;
  }

  if (dom.wordCardStageEl) {
    dom.wordCardStageEl.classList.remove('is-unrolling');
    void dom.wordCardStageEl.offsetWidth;
    dom.wordCardStageEl.classList.add('is-unrolling');
  }

  const actionsBarEl = document.getElementById('scroll-ink-actions');
  if (dom.wordCardVerseEl) {
    animateScrollVerseReveal(dom.wordCardVerseEl, `“${card.verse}”`, actionsBarEl);
  }
}

/**
 * Draws a random Bible verse card matching `appState.selectedWordTheme`.
 * Enforces the 1-time-per-person rule when `playSfx` or `emitDraw` is true.
 */
export function drawRandomSacredWordCard({ playSfx = true, emitDraw = false } = {}) {
  const isRealPluck = Boolean(playSfx || emitDraw);

  if (appState.hasPluckedSacredWord) {
    const savedCard =
      findSacredWordCardById(appState.pluckedSacredWordCardId) ||
      appState.currentDrawnWordCard ||
      SACRED_WORD_CARDS[0];
    appState.currentDrawnWordCard = savedCard;
    renderCurrentSacredWordCard();
    syncSacredWordDrawButtonState();
    updateWishStarsCountBadge();
    if (isRealPluck) {
      showCenterToast(
        `📜 Mỗi người chỉ hái 1 Lộc Lời Chúa duy nhất (1/1): "${savedCard.title}" (${savedCard.reference})`,
        4400
      );
    }
    return;
  }

  const theme = appState.selectedWordTheme || 'all';
  const pool =
    theme === 'all'
      ? SACRED_WORD_CARDS
      : SACRED_WORD_CARDS.filter((c) => c.theme === theme);
  const candidates =
    pool.length > 1 && appState.currentDrawnWordCard
      ? pool.filter((c) => c.id !== appState.currentDrawnWordCard.id)
      : pool;

  const picked =
    candidates[Math.floor(Math.random() * candidates.length)] || SACRED_WORD_CARDS[0];
  appState.currentDrawnWordCard = picked;
  renderCurrentSacredWordCard();

  if (isRealPluck) {
    savePluckedSacredWord(picked);
    syncWordDrawsCount((Number(appState.wordDrawsCount) || 38) + 1);
    appState.socket?.emit(
      'player:drawSacredWord',
      {
        cardId: picked.id,
        reference: picked.reference
      },
      (ack) => {
        if (ack && Number.isFinite(Number(ack.wordDrawsCount))) {
          syncWordDrawsCount(ack.wordDrawsCount);
        }
      }
    );
  } else {
    syncSacredWordDrawButtonState();
  }

  if (playSfx) {
    appState.audio?.playCandleChime?.();
    completeStarterQuest('word_wish');
    actions.awardPlayerExp?.('DRAW_SACRED_WORD');
    showCenterToast(`📜 Bạn vừa hái Lộc Thánh Lời Chúa (1/1): "${picked.title}" (${picked.reference})`, 4600);
  }
}

/**
 * Speaks the currently drawn Sacred Word card via Neural TTS (`/api/tts`).
 */
function speakCurrentSacredWordCard() {
  const card = appState.currentDrawnWordCard || SACRED_WORD_CARDS[0];
  if (!card || !appState.audio) return;
  appState.audio.unlock?.();
  appState.audio.stopActiveSpeechNow?.();
  appState.audio.enqueueSpeech?.(card.spokenText, {
    role: 'lector',
    priority: true
  });
  showCenterToast(`🔊 Đang đọc Lộc Thánh Lời Chúa (${card.reference})...`, 4000);
}

/**
 * Shares the currently drawn Sacred Word card to the live Cathedral Chat (limited to 1 time per plucked card to prevent spam).
 */
function shareCurrentSacredWordToChat() {
  const card = appState.currentDrawnWordCard || SACRED_WORD_CARDS[0];
  if (!card) return;
  if (appState.hasSharedSacredWordToChat) {
    showCenterToast(
      '✅ Bạn đã chia sẻ Lộc Lời Chúa này lên khung Chat rồi (Mỗi người chỉ nhận & chia sẻ 1 Lộc duy nhất).',
      4200
    );
    return;
  }
  if (!appState.hasJoined || !appState.socket) {
    showCenterToast('⚠️ Vui lòng bước vào nhà thờ trước khi chia sẻ lên khung chat.', 3800);
    return;
  }
  const msg = `📜 Lộc Lời Chúa (${card.reference}): "${card.verse}"`.slice(0, 180);
  appState.socket.emit('player:chat', { message: msg }, (res) => {
    if (res && res.ok) {
      appState.hasSharedSacredWordToChat = true;
      savePluckedSacredWord(card);
      showCenterToast('💬 Đã chia sẻ Lộc Thánh Lời Chúa của bạn lên khung Chat Giáo Xứ!', 4000);
    } else if (res && res.error) {
      showCenterToast(`⚠️ ${res.error}`, 3800);
    }
  });
}

/**
 * Wraps multi-line text onto a 2D Canvas context and returns the new Y coordinate.
 */
function drawWrappedCanvasText(ctx, text, x, startY, maxWidth, lineHeight) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let y = startY;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

/**
 * Renders a high-resolution 1080×1350 Gothic gold & crimson parchment greeting card
 * for the active Sacred Word verse and triggers a PNG download.
 */
export function downloadSacredWordPngCard() {
  const card = appState.currentDrawnWordCard || SACRED_WORD_CARDS[0];
  if (!card || typeof document === 'undefined') return;

  const canvas = document.createElement('canvas');
  canvas.width = PNG_CARD_W;
  canvas.height = PNG_CARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Deep royal burgundy & midnight gold gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, PNG_CARD_H);
  bgGrad.addColorStop(0, '#1e0e18');
  bgGrad.addColorStop(0.5, '#2b1321');
  bgGrad.addColorStop(1, '#140911');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, PNG_CARD_W, PNG_CARD_H);

  // 2. Soft golden radial halo behind the centerpiece
  const haloGrad = ctx.createRadialGradient(
    PNG_CARD_W / 2,
    460,
    40,
    PNG_CARD_W / 2,
    460,
    520
  );
  haloGrad.addColorStop(0, 'rgba(255, 216, 115, 0.24)');
  haloGrad.addColorStop(1, 'rgba(255, 216, 115, 0)');
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, PNG_CARD_W, PNG_CARD_H);

  // 3. Double ornate Gothic gold border frames
  ctx.strokeStyle = '#f3c667';
  ctx.lineWidth = 6;
  ctx.strokeRect(44, 44, PNG_CARD_W - 88, PNG_CARD_H - 88);
  ctx.strokeStyle = 'rgba(243, 198, 103, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(62, 62, PNG_CARD_W - 124, PNG_CARD_H - 124);

  // 4. Header Crest & Title
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97d';
  ctx.font = 'bold 34px "Cinzel", "Times New Roman", serif';
  ctx.fillText('✝ NHÀ THỜ CÔNG GIÁO 3D ONLINE ✝', PNG_CARD_W / 2, 130);

  ctx.fillStyle = '#f8e7c2';
  ctx.font = 'bold 54px "Cinzel", "Times New Roman", serif';
  ctx.fillText('LỘC THÁNH LỜI CHÚA', PNG_CARD_W / 2, 205);

  ctx.fillStyle = '#e7b85c';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${card.icon} Chủ đề: ${card.themeLabel}`, PNG_CARD_W / 2, 265);

  // Divider line
  ctx.strokeStyle = 'rgba(243, 198, 103, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(220, 305);
  ctx.lineTo(PNG_CARD_W - 220, 305);
  ctx.stroke();

  // 5. Card Title & Scripture Reference
  ctx.fillStyle = '#ffe599';
  ctx.font = 'bold 44px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(card.title, PNG_CARD_W / 2, 380);

  ctx.fillStyle = '#9ce6ff';
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`📖 ${card.reference}`, PNG_CARD_W / 2, 435);

  // 6. Scripture Verse Body
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 38px "Times New Roman", serif';
  let nextY = drawWrappedCanvasText(
    ctx,
    `“${card.verse}”`,
    PNG_CARD_W / 2,
    525,
    PNG_CARD_W - 210,
    56
  );

  // 7. Pastoral Reflection & Blessing Box
  nextY = Math.max(nextY + 45, 770);
  ctx.fillStyle = 'rgba(255, 218, 130, 0.09)';
  ctx.fillRect(105, nextY - 52, PNG_CARD_W - 210, 320);
  ctx.strokeStyle = 'rgba(243, 198, 103, 0.38)';
  ctx.strokeRect(105, nextY - 52, PNG_CARD_W - 210, 320);

  ctx.fillStyle = '#f8dfa1';
  ctx.font = '600 29px "Plus Jakarta Sans", sans-serif';
  nextY = drawWrappedCanvasText(
    ctx,
    `💡 Suy niệm: ${card.reflection}`,
    PNG_CARD_W / 2,
    nextY,
    PNG_CARD_W - 270,
    44
  );

  ctx.fillStyle = '#b4f5d0';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  drawWrappedCanvasText(
    ctx,
    `🙌 Chúc lành: ${card.blessing}`,
    PNG_CARD_W / 2,
    nextY + 26,
    PNG_CARD_W - 270,
    42
  );

  // 8. Footer with Parishioner Name & Date
  const nickname = appState.myProfile?.nickname || 'Giáo dân';
  const dateStr = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date());
  ctx.fillStyle = 'rgba(248, 231, 194, 0.78)';
  ctx.font = '500 25px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Người nhận lộc: ${nickname}  •  Ngày ${dateStr}`, PNG_CARD_W / 2, PNG_CARD_H - 95);

  if (typeof canvas.toDataURL === 'function') {
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `Loc-Thanh-Loi-Chua-${card.id}.png`;
    document.body?.appendChild(a);
    a.click();
    a.remove?.();
    showCenterToast('🖼️ Đã tải Thiệp Lộc Thánh Lời Chúa (PNG) về máy của bạn!', 4200);
  }
}

/**
 * Renders the 5 ornament style buttons and quick wish chips in Tab 2 ("Nguyện Ước Hang Đá").
 */
function renderWishOrnamentPickerAndQuickChips() {
  if (dom.wishOrnamentPickerEl) {
    clearChildren(dom.wishOrnamentPickerEl);
    for (const style of WISH_ORNAMENT_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rosary-mystery-tab';
      if (appState.selectedWishOrnament === style.id) {
        btn.classList.add('is-active');
      }
      btn.textContent = `${style.icon} ${style.shortLabel}`;
      btn.title = style.label;
      btn.addEventListener('click', () => {
        appState.selectedWishOrnament = style.id;
        renderWishOrnamentPickerAndQuickChips();
      });
      dom.wishOrnamentPickerEl.appendChild(btn);
    }
  }

  if (dom.wishQuickChipsEl && dom.wishQuickChipsEl.childElementCount === 0) {
    for (const tpl of QUICK_WISH_TEMPLATES) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'confess-chip';
      chip.textContent = `✨ ${tpl.slice(0, 48)}...`;
      chip.title = tpl;
      chip.addEventListener('click', () => {
        if (dom.inpWishMessage) {
          dom.inpWishMessage.value = tpl;
          if (dom.wishCharCounterEl) {
            dom.wishCharCounterEl.textContent = `${tpl.length}/140`;
          }
        }
      });
      dom.wishQuickChipsEl.appendChild(chip);
    }
  }
}

/**
 * Renders the live grid of Wish Stars hung on the Grotto pine trees.
 */
export function renderWishStarsGallery() {
  updateWishStarsCountBadge();
  const grid = dom.wishStarsGridEl;
  if (!grid) return;
  clearChildren(grid);

  const list = Array.isArray(appState.wishStars) ? appState.wishStars : [];
  if (list.length === 0) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'rosary-meditation-box';
    emptyEl.textContent = '🌟 Hãy là người đầu tiên treo Thẻ Nguyện Ước lên Cây Thông Hang Đá Bêlem!';
    grid.appendChild(emptyEl);
    return;
  }

  for (const wish of list) {
    const style = getWishOrnamentStyle(wish.ornament);
    const card = document.createElement('div');
    card.className = 'wish-star-card';

    const topRow = document.createElement('div');
    topRow.className = 'wish-star-card__top';

    const authorSpan = document.createElement('span');
    authorSpan.className = 'wish-star-card__author';
    authorSpan.textContent = `${style.icon} ${wish.nickname || 'Giáo dân'}`;

    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'wish-star-card__badge';
    badgeSpan.style.color = style.cssColor;
    badgeSpan.textContent = style.shortLabel;

    topRow.appendChild(authorSpan);
    topRow.appendChild(badgeSpan);

    const msgP = document.createElement('p');
    msgP.className = 'wish-star-card__msg';
    msgP.textContent = `“${wish.message || ''}”`;

    const footRow = document.createElement('div');
    footRow.className = 'wish-star-card__foot';

    const treeTag = document.createElement('span');
    treeTag.className = 'wish-star-card__tree';
    treeTag.textContent = `🎄 Cây thông Hang Đá #${((Number(wish.treeIndex) || 0) % 4) + 1}`;

    const amenBtn = document.createElement('button');
    amenBtn.type = 'button';
    amenBtn.className = 'wish-star-card__amen-btn';
    const alreadyAmened = appState.amenedWishIds.has(wish.id);
    if (alreadyAmened) amenBtn.classList.add('is-amened');
    amenBtn.textContent = `🙏 Hiệp ý Amen (${Number(wish.amenCount) || 1})`;
    amenBtn.addEventListener('click', () => handleAmenWishStar(wish.id, amenBtn));

    footRow.appendChild(treeTag);
    footRow.appendChild(amenBtn);

    card.appendChild(topRow);
    card.appendChild(msgP);
    card.appendChild(footRow);
    grid.appendChild(card);
  }
}

/**
 * Emits `player:amenWishStar` to join in prayer on a Grotto Wish Star.
 */
function handleAmenWishStar(wishId, btnEl) {
  if (!wishId || !appState.socket) return;
  if (appState.amenedWishIds.has(wishId)) {
    showCenterToast('🙏 Bạn đã hiệp ý cầu nguyện cho Thẻ Nguyện Ước này rồi.', 3200);
    return;
  }
  appState.amenedWishIds.add(wishId);
  if (btnEl) btnEl.classList.add('is-amened');

  appState.socket.emit('player:amenWishStar', { wishId }, (res) => {
    if (res && res.ok) {
      appState.audio?.playSoftCommentTick?.();
      actions.awardPlayerExp?.('AMEN_WISH_STAR');
      showCenterToast('🙏 Hiệp ý cầu nguyện: Amen! Xin Chúa nhậm lời.', 3200);
    } else if (res && res.error && !res.alreadyAmened) {
      appState.amenedWishIds.delete(wishId);
      showCenterToast(`⚠️ ${res.error}`, 3500);
    }
  });
}

/**
 * Submits the form to hang a new 3D Wish Star on the Grotto pine trees.
 */
function handleHangWishStarSubmit(ev) {
  if (ev) ev.preventDefault();
  if (!appState.hasJoined || !appState.socket) {
    showCenterToast('⚠️ Vui lòng bước vào nhà thờ trước khi treo Thẻ Nguyện Ước.', 3800);
    return;
  }
  const msg = String(dom.inpWishMessage?.value || '').trim();
  if (msg.length < 3) {
    if (dom.wishFeedbackEl) {
      dom.wishFeedbackEl.textContent = '⚠️ Vui lòng nhập lời nguyện ước ít nhất 3 ký tự.';
      dom.wishFeedbackEl.classList.remove('is-hidden');
    }
    return;
  }
  if (dom.btnHangWishSubmit) dom.btnHangWishSubmit.disabled = true;

  appState.socket.emit(
    'player:hangWishStar',
    {
      ornament: appState.selectedWishOrnament || 'star_gold',
      message: msg
    },
    (res) => {
      if (dom.btnHangWishSubmit) dom.btnHangWishSubmit.disabled = false;
      if (!res || !res.ok) {
        if (dom.wishFeedbackEl) {
          dom.wishFeedbackEl.textContent = `⚠️ ${(res && res.error) || 'Không thể treo thẻ lúc này.'}`;
          dom.wishFeedbackEl.classList.remove('is-hidden');
        }
        return;
      }
      if (dom.inpWishMessage) dom.inpWishMessage.value = '';
      if (dom.wishCharCounterEl) dom.wishCharCounterEl.textContent = '0/140';
      if (dom.wishFeedbackEl) {
        dom.wishFeedbackEl.textContent = '🌟 Đã treo Thẻ Nguyện Ước lên Cây Thông Hang Đá Bêlem!';
        dom.wishFeedbackEl.classList.remove('is-hidden');
      }
      appState.audio?.playCandleChime?.();
      completeStarterQuest('word_wish');
      actions.awardPlayerExp?.('HANG_WISH_STAR');
      appState.cathedral?.triggerSacredWaterBlessingBurst?.(18.25, 2.2, 40.85, 0xffdf72);

      const myEntry = getLocalEntry();
      if (myEntry?.char) {
        myEntry.char.prayStandingAmen();
        myEntry.char.triggerHolyBlessingAura(12.0, 0xffdf72);
      }
      showCenterToast('🌟 Đã treo Thẻ Nguyện Ước 3D tại Hang Đá Bêlem! Xin Chúa chúc lành cho bạn.', 4800);
    }
  );
}

/**
 * Handles incoming `church:wishStarAdded` socket broadcast.
 */
export function onSocketWishStarAdded(data = {}) {
  const wishStar = data.wishStar;
  if (!wishStar || !wishStar.id) return;
  if (!Array.isArray(appState.wishStars)) appState.wishStars = [];
  if (!appState.wishStars.some((w) => w.id === wishStar.id)) {
    appState.wishStars.unshift(wishStar);
    if (appState.wishStars.length > 60) appState.wishStars.length = 60;
  }
  appState.cathedral?.updateGrottoWishOrnaments?.(appState.wishStars);
  updateWishStarsCountBadge();
  if (isWordWishModalOpen() && appState.wordWishModalTab === 'wish') {
    renderWishStarsGallery();
  }
}

/**
 * Handles incoming `church:wishStarAmened` socket broadcast.
 */
export function onSocketWishStarAmened(data = {}) {
  const { wishId, amenCount } = data;
  if (!wishId || !Array.isArray(appState.wishStars)) return;
  const target = appState.wishStars.find((w) => w && w.id === wishId);
  if (target && Number.isFinite(Number(amenCount))) {
    target.amenCount = Number(amenCount);
  }
  if (isWordWishModalOpen() && appState.wordWishModalTab === 'wish') {
    renderWishStarsGallery();
  }
}

/**
 * Synchronizes the initial `wishStars` list from the room snapshot.
 */
export function syncInitialWishStars(list = []) {
  if (!Array.isArray(list)) return;
  appState.wishStars = list.slice(0, 60);
  appState.cathedral?.updateGrottoWishOrnaments?.(appState.wishStars);
  updateWishStarsCountBadge();
}

/**
 * Executes the Holy Water Sign of the Cross & Blessing at the nearest Narthex Holy Water Font.
 */
export function performHolyWaterBlessing({ speakTts = false } = {}) {
  const myEntry = getLocalEntry();
  if (!myEntry) return;

  const px = myEntry.char.group.position.x;
  const fontX = px < 0 ? -3.45 : 3.45;
  const fontZ = 31.2;

  appState.cathedral?.triggerSacredWaterBlessingBurst?.(fontX, 1.05, fontZ, 0x7ceeff);
  appState.audio?.playCandleChime?.();

  myEntry.char.prayStandingAmen();
  myEntry.char.triggerHolyBlessingAura(16.0, 0x7ceeff);
  myEntry.char.triggerCommentBubble(HOLY_WATER_BLESSING_RITE.chatBubble, 8500);
  emitLocalMoveImmediate();
  completeStarterQuest('holy_water');
  actions.awardPlayerExp?.('HOLY_WATER_BLESS');

  if (speakTts && appState.audio) {
    appState.audio.unlock?.();
    appState.audio.stopActiveSpeechNow?.();
    appState.audio.enqueueSpeech?.(HOLY_WATER_BLESSING_RITE.spokenText, {
      role: 'congr',
      priority: true
    });
  }

  showCenterToast(
    '💧 Nhân danh Cha và Con và Thánh Thần. Amen! Nước Thánh đã chúc lành cho tâm hồn bạn.',
    4800
  );
}

/**
 * Walks the local player to the nearest Narthex Holy Water Font and performs the Sign of the Cross.
 */
export function walkToHolyWaterFont3d() {
  const myEntry = getLocalEntry();
  if (!myEntry || !appState.cathedral) return;
  closeWordWishModal();
  const px = myEntry.char.group.position.x;
  const pz = myEntry.char.group.position.z;
  const spot = appState.cathedral.findNearestHolyWaterFontSpot(px, pz);

  if (appState.cathedral.isNearHolyWaterFont(px, pz)) {
    performHolyWaterBlessing({ speakTts: false });
    return;
  }

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      myEntry.char.targetRotationY = spot.rotY;
      myEntry.char.group.rotation.y = spot.rotY;
      performHolyWaterBlessing({ speakTts: false });
    },
    { walkToast: '🚶 Đang tiến đến Bình Nước Thánh Tiền Sảnh...' }
  );
}

/**
 * Renders the current step of the 3-step Baptismal Promises Renewal in Tab 3.
 */
function renderBaptismRiteStep() {
  const steps = BAPTISTERY_RENEWAL_RITE.steps;
  const idx = Math.max(0, Math.min(steps.length - 1, appState.baptismStepIdx || 0));
  const step = steps[idx];
  if (!step) return;

  if (dom.baptismStepBadgeEl) dom.baptismStepBadgeEl.textContent = step.badge;
  if (dom.baptismPromptTextEl) dom.baptismPromptTextEl.textContent = `“${step.prompt}”`;
  if (dom.baptismResponsePillEl) {
    dom.baptismResponsePillEl.textContent = `🙏 Cộng đoàn đáp: "${step.response}"`;
  }
  if (dom.btnBaptismRespond) {
    dom.btnBaptismRespond.textContent =
      idx < steps.length - 1
        ? `🙌 Thưa: "${step.response}" (Tiếp theo →)`
        : `🕯️ Thưa: "${step.response}" & Nhận Ánh Sáng Phục Sinh`;
  }
}

/**
 * Advances through the 3 Baptismal Promises and lights the Paschal taper candle in the player's hand.
 */
export function performBaptisteryRenewal({ speakTts = false, openModal = false } = {}) {
  const myEntry = getLocalEntry();
  if (!myEntry) return;

  appState.cathedral?.triggerSacredWaterBlessingBurst?.(9.65, 1.18, 26.85, 0x88f4ff);
  appState.audio?.playAltarBell?.();

  myEntry.char.prayStandingAmen();
  myEntry.char.holdLitCandle(22.0);
  myEntry.char.triggerHolyBlessingAura(22.0, 0xffdf72);
  myEntry.char.triggerCommentBubble(
    '🕊️ Thưa, con từ bỏ tội lỗi và tin kính Ba Ngôi Thiên Chúa! Xin Ánh Sáng Phục Sinh chiếu soi tâm hồn con. Amen!',
    9000
  );
  emitLocalMoveImmediate();
  completeStarterQuest('holy_water');
  actions.awardPlayerExp?.('PASCHAL_CANDLE_LIGHT');

  if (speakTts && appState.audio) {
    const step = BAPTISTERY_RENEWAL_RITE.steps[appState.baptismStepIdx || 0] || BAPTISTERY_RENEWAL_RITE.steps[0];
    appState.audio.unlock?.();
    appState.audio.stopActiveSpeechNow?.();
    appState.audio.enqueueSpeech?.(step.spokenText, {
      role: 'priest',
      priority: true
    });
  }

  if (openModal) {
    openWordWishModal('baptism');
  } else {
    showCenterToast(
      '🕊️ Đã lập lại Lời Hứa Rửa Tội & đón nhận Ánh Sáng Chúa Kitô từ Nến Phục Sinh!',
      5000
    );
  }
}

/**
 * Walks the local player to the Right Narthex Baptistery Font & Paschal Candle.
 */
export function walkToBaptisteryFont3d() {
  const myEntry = getLocalEntry();
  if (!myEntry || !appState.cathedral) return;
  closeWordWishModal();
  const px = myEntry.char.group.position.x;
  const pz = myEntry.char.group.position.z;
  const spot = appState.cathedral.findBaptisteryFontSpot();

  if (appState.cathedral.isNearBaptisteryFont(px, pz)) {
    performBaptisteryRenewal({ speakTts: false, openModal: true });
    return;
  }

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      myEntry.char.targetRotationY = spot.rotY;
      myEntry.char.group.rotation.y = spot.rotY;
      performBaptisteryRenewal({ speakTts: false, openModal: false });
    },
    { walkToast: '🚶 Đang đi tới Giếng Rửa Tội & Nến Phục Sinh...' }
  );
}

/**
 * Performs the 3D "Giơ tay hái Lộc Lời Chúa" character action at the nearest Blessing Tree,
 * plays the overhead arm reach animation & golden particle burst, and then reveals the plucked Scripture Card.
 */
export function performPluckSacredWordAction() {
  const myEntry = getLocalEntry();
  if (!myEntry || !appState.cathedral) {
    drawRandomSacredWordCard({ playSfx: true });
    openWordWishModal('word');
    return;
  }
  closeWordWishModal();
  const px = myEntry.char.group.position.x;
  const pz = myEntry.char.group.position.z;
  const spot = appState.cathedral.findNearestGrottoWishTreeSpot(px, pz);

  myEntry.char.targetRotationY = spot.rotY;
  myEntry.char.group.rotation.y = spot.rotY;

  if (appState.hasPluckedSacredWord) {
    const savedCard =
      findSacredWordCardById(appState.pluckedSacredWordCardId) ||
      appState.currentDrawnWordCard ||
      SACRED_WORD_CARDS[0];
    appState.currentDrawnWordCard = savedCard;
    myEntry.char.triggerHolyBlessingAura(8.0, 0xffdf72);
    myEntry.char.triggerCommentBubble(
      `📜 Lời Chúa dẫn đường của con: "${savedCard.title}" (${savedCard.reference})`,
      6800
    );
    openWordWishModal('word');
    showCenterToast(
      `📜 Bạn đã nhận Lộc Lời Chúa rồi (Mỗi người chỉ hái 1 lần duy nhất - không đổi thẻ khác). Đang mở lại Thẻ Lộc "${savedCard.title}" của bạn!`,
      5200
    );
    return;
  }

  myEntry.char.pluckBlessingFromTree(1.38);
  myEntry.char.triggerHolyBlessingAura(14.0, 0xffdf72);
  myEntry.char.triggerCommentBubble('🌳 Con xin giơ tay hái một Lộc Thánh Lời Chúa dẫn đường...', 7500);
  emitLocalMoveImmediate();

  appState.cathedral?.triggerSacredWaterBlessingBurst?.(spot.standX, 1.95, spot.standZ, 0xffdf72);
  appState.audio?.playCandleChime?.();
  completeStarterQuest('word_wish');
  actions.awardPlayerExp?.('DRAW_SACRED_WORD');
  drawRandomSacredWordCard({ playSfx: false, emitDraw: true });

  setTimeout(() => {
    const picked = appState.currentDrawnWordCard || SACRED_WORD_CARDS[0];
    openWordWishModal('word');
    if (picked) {
      showCenterToast(`📜 Đã hái Lộc Lời Chúa (1/1): "${picked.title}" (${picked.reference})`, 4500);
    }
  }, 880);
}

/**
 * Walks the local player to the nearest 3D Sacred Word Blessing Tree (if not already there),
 * then performs the overhead hand-plucking action and reveals the plucked Scripture Card.
 */
export function walkAndPluckSacredWord3d() {
  const myEntry = getLocalEntry();
  if (!myEntry || !appState.cathedral) {
    openWordWishModal('word');
    return;
  }
  closeWordWishModal();
  const px = myEntry.char.group.position.x;
  const pz = myEntry.char.group.position.z;
  if (appState.cathedral.isNearGrottoWishTree(px, pz)) {
    performPluckSacredWordAction();
    return;
  }
  const spot = appState.cathedral.findNearestGrottoWishTreeSpot(px, pz);
  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      performPluckSacredWordAction();
    },
    { walkToast: '🚶 Đang tiến đến Cây Hái Lộc Lời Chúa...' }
  );
}

/**
 * Walks the local player out to the Grotto Scripture & Wish Tree Stand at Hang Đá Bêlem.
 */
export function walkToGrottoWishTree3d() {
  const myEntry = getLocalEntry();
  if (!myEntry || !appState.cathedral) return;
  closeWordWishModal();
  const spot = appState.cathedral.findNearestGrottoWishTreeSpot(16.0, 41.0);

  walkLocalCharacterTo(
    spot.x,
    spot.z,
    () => {
      myEntry.char.targetRotationY = spot.rotY;
      myEntry.char.group.rotation.y = spot.rotY;
      appState.cathedral?.triggerSacredWaterBlessingBurst?.(spot.standX, 1.85, spot.standZ, 0xffdf72);
      openWordWishModal('wish');
    },
    { walkToast: '🚶 Đang đi ra Cây Thông Nguyện Ước Hang Đá...' }
  );
}

/**
 * Initializes all event listeners and action bindings for the Sacred Word, Wish Tree & Baptistery UI.
 */
export function initWordWishBaptismUi() {
  loadSavedPluckedSacredWord();
  renderWordThemeChips();
  renderWishOrnamentPickerAndQuickChips();
  if (appState.hasPluckedSacredWord && appState.currentDrawnWordCard) {
    renderCurrentSacredWordCard();
  } else {
    drawRandomSacredWordCard({ playSfx: false });
  }
  syncSacredWordDrawButtonState();
  renderBaptismRiteStep();
  updateWishStarsCountBadge();

  bindClick(dom.btnActWordWish, () => walkAndPluckSacredWord3d());
  bindClick(dom.btnCloseWordWish, () => closeWordWishModal());
  bindClick(document.getElementById('btn-close-scroll-inline'), () => closeWordWishModal());
  dom.wordWishModal?.addEventListener('click', (ev) => {
    if (ev.target === dom.wordWishModal) closeWordWishModal();
  });

  bindClick(dom.tabWordDraw, () => switchWordWishModalTab('word'));
  bindClick(dom.tabWishTree, () => switchWordWishModalTab('wish'));
  bindClick(dom.tabBaptismRite, () => switchWordWishModalTab('baptism'));

  // Tab 1: Sacred Word Draw actions (1-time-per-person limit)
  bindClick(dom.btnDrawSacredWord, () => {
    if (appState.hasPluckedSacredWord) {
      drawRandomSacredWordCard({ playSfx: true });
      return;
    }
    const myEntry = getLocalEntry();
    if (myEntry?.char) {
      myEntry.char.pluckBlessingFromTree(1.25);
      myEntry.char.triggerHolyBlessingAura(10.0, 0xffdf72);
    }
    drawRandomSacredWordCard({ playSfx: true });
  });
  bindClick(dom.btnWordSpeakTts, () => speakCurrentSacredWordCard());
  bindClick(dom.btnWordDownloadCard, () => downloadSacredWordPngCard());
  bindClick(dom.btnWordShareChat, () => shareCurrentSacredWordToChat());

  // Tab 2: Grotto Wish Tree actions
  dom.inpWishMessage?.addEventListener('input', () => {
    const len = (dom.inpWishMessage.value || '').length;
    if (dom.wishCharCounterEl) dom.wishCharCounterEl.textContent = `${len}/140`;
  });
  dom.wishHangForm?.addEventListener('submit', handleHangWishStarSubmit);
  bindClick(dom.btnHangWishSubmit, handleHangWishStarSubmit);
  bindClick(dom.btnWalkToWishTree, () => walkToGrottoWishTree3d());

  // Tab 3: Holy Water Font & Baptistery Renewal actions
  bindClick(dom.btnHolyWaterBlessNow, () => performHolyWaterBlessing({ speakTts: false }));
  bindClick(dom.btnHolyWaterSpeak, () => performHolyWaterBlessing({ speakTts: true }));
  bindClick(dom.btnWalkHolyWater, () => walkToHolyWaterFont3d());

  bindClick(dom.btnBaptismRespond, () => {
    const steps = BAPTISTERY_RENEWAL_RITE.steps;
    const curStep = steps[appState.baptismStepIdx || 0] || steps[0];
    const myEntry = getLocalEntry();
    if (myEntry?.char) {
      myEntry.char.triggerCommentBubble(`🙏 ${curStep.response}`, 6000);
    }
    actions.awardPlayerExp?.('BAPTISM_PROMISE_STEP');
    if ((appState.baptismStepIdx || 0) < steps.length - 1) {
      appState.baptismStepIdx = (appState.baptismStepIdx || 0) + 1;
      renderBaptismRiteStep();
      appState.audio?.playSoftCommentTick?.();
    } else {
      appState.baptismStepIdx = 0;
      renderBaptismRiteStep();
      performBaptisteryRenewal({ speakTts: false, openModal: false });
    }
  });
  bindClick(dom.btnBaptismSpeak, () => {
    const step =
      BAPTISTERY_RENEWAL_RITE.steps[appState.baptismStepIdx || 0] ||
      BAPTISTERY_RENEWAL_RITE.steps[0];
    if (step && appState.audio) {
      appState.audio.unlock?.();
      appState.audio.stopActiveSpeechNow?.();
      appState.audio.enqueueSpeech?.(step.spokenText, { role: 'priest', priority: true });
      showCenterToast(`🔊 Đang đọc nghi thức: ${step.badge}...`, 3800);
    }
  });
  bindClick(dom.btnBaptismLightPaschal, () =>
    performBaptisteryRenewal({ speakTts: false, openModal: false })
  );
  bindClick(dom.btnWalkBaptistery, () => walkToBaptisteryFont3d());

  Object.assign(actions, {
    openWordWishModal,
    closeWordWishModal,
    performPluckSacredWordAction,
    walkAndPluckSacredWord3d,
    performHolyWaterBlessing,
    performBaptisteryRenewal,
    walkToHolyWaterFont3d,
    walkToBaptisteryFont3d,
    walkToGrottoWishTree3d,
    onSocketWishStarAdded,
    onSocketWishStarAmened,
    onSocketWordDrawn,
    syncWordDrawsCount,
    syncInitialWishStars,
    restorePluckedSacredWordFromAccount
  });
}
