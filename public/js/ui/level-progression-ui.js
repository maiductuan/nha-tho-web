/**
 * Gunny-Style Level Emblem Renderer, Floating `+1 EXP` Screen Popups,
 * Continuous Devotional EXP Ticker, and HUD Level Progress Controller
 * (`public/js/ui/level-progression-ui.js`).
 *
 * @module public/js/ui/level-progression-ui
 */

import * as THREE from 'three';
import { STORAGE_KEYS } from '../config/web-config.js';
import {
  MAX_PLAYER_LEVEL,
  DEVOTIONAL_TICK_INTERVAL_SEC,
  GUNNY_LEVEL_TIERS,
  EXP_ACTION_REWARDS,
  computeLevelStateFromTotalExp,
  getGunnyLevelTier
} from '../config/level-progression-config.js';
import { state, actions, getLocalEntry } from '../core/app-state.js';
import { dom, clearChildren, showCenterToast } from '../core/dom-registry.js';
import { readStorageItem, writeStorageItem } from '../core/profile-storage.js';
import { projectToScreen } from '../core/remote-players.js';

const EMBLEM_CANVAS_W = 88;
const EMBLEM_CANVAS_H = 68;
const emblemDataUrlCache = new Map();
const actionCooldownMap = new Map();
const headWorldTmp = new THREE.Vector3();

let devotionalTickAccumulator = 0;
let levelSyncTimer = null;

/**
 * Draws the lateral wings or upturned Gunny dragon/seraph horns on the emblem canvas.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D canvas context
 * @param {typeof GUNNY_LEVEL_TIERS[0]} tier - Visual tier config
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 */
function drawEmblemWingsAndHorns(ctx, tier, cx, cy) {
  const style = tier.wingStyle;
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);

    const wingGrad = ctx.createLinearGradient(12, -22, 40, 18);
    wingGrad.addColorStop(0, tier.wingPrimary);
    wingGrad.addColorStop(0.55, tier.rimGold);
    wingGrad.addColorStop(1, tier.wingSecondary);

    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = tier.digitStroke;
    ctx.lineWidth = 2.2;

    if (style === 'sprout') {
      // Tier 1 (Lv.1-4): Small bronze-gold olive leaves on sides
      ctx.beginPath();
      ctx.moveTo(16, 4);
      ctx.quadraticCurveTo(30, -10, 32, -2);
      ctx.quadraticCurveTo(28, 10, 16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === 'small_wing' || style === 'angel_wing') {
      // Tier 2 & 3 (Lv.5-19): Feathered knight/angel wings
      const span = style === 'angel_wing' ? 39 : 34;
      ctx.beginPath();
      ctx.moveTo(15, -4);
      ctx.quadraticCurveTo(28, -22, span, -15);
      ctx.quadraticCurveTo(34, -4, span - 3, 1);
      ctx.quadraticCurveTo(29, 6, span - 7, 9);
      ctx.quadraticCurveTo(22, 13, 15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (style === 'gunny_horn_wing') {
      // Tier 6 (Lv.40-49): Iconic Gunny Lv.40 upturned golden-bronze horns + lower wing curve
      ctx.beginPath();
      ctx.moveTo(15, -6);
      ctx.quadraticCurveTo(27, -26, 39, -20);
      ctx.quadraticCurveTo(36, -6, 31, 4);
      ctx.quadraticCurveTo(37, 10, 29, 17);
      ctx.quadraticCurveTo(20, 22, 12, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Tier 4, 5, 7, 8 (Lv.20-39, 50+): Grand multi-feathered Seraph / Phoenix wings
      const isGrand = style === 'seraph_six_wing' || style === 'celestial_halo_wing';
      const outerX = isGrand ? 42 : 40;
      ctx.beginPath();
      ctx.moveTo(14, -8);
      ctx.quadraticCurveTo(28, -28, outerX, -21);
      ctx.quadraticCurveTo(36, -10, outerX - 1, -4);
      ctx.quadraticCurveTo(33, 2, outerX - 4, 7);
      ctx.quadraticCurveTo(28, 13, outerX - 9, 16);
      ctx.quadraticCurveTo(20, 20, 13, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Draws the ornate metallic shield body and top crown/gemstone on the emblem canvas.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D canvas context
 * @param {typeof GUNNY_LEVEL_TIERS[0]} tier - Visual tier config
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 */
function drawEmblemShieldAndCrown(ctx, tier, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);

  // Optional Celestial Halo ring for Lv.50+
  if (tier.minLevel >= 50) {
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.strokeStyle = tier.rimGold;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Outer metallic shield plate (rounded crest tapering at bottom like Gunny Lv.40)
  const shieldGrad = ctx.createLinearGradient(0, -22, 0, 24);
  shieldGrad.addColorStop(0, tier.rimGold);
  shieldGrad.addColorStop(0.5, tier.shieldOuter);
  shieldGrad.addColorStop(1, tier.digitStroke);

  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.bezierCurveTo(21, -21, 25, -4, 21, 11);
  ctx.bezierCurveTo(17, 20, 7, 24, 0, 26);
  ctx.bezierCurveTo(-7, 24, -17, 20, -21, 11);
  ctx.bezierCurveTo(-25, -4, -21, -21, 0, -21);
  ctx.closePath();
  ctx.fillStyle = shieldGrad;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = tier.digitStroke;
  ctx.stroke();

  // Inner dark glowing core plate
  const innerGrad = ctx.createRadialGradient(0, -2, 2, 0, 2, 20);
  innerGrad.addColorStop(0, tier.shieldOuter);
  innerGrad.addColorStop(1, tier.shieldInner);
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.bezierCurveTo(16, -16, 19, -2, 16, 9);
  ctx.bezierCurveTo(13, 16, 5, 19, 0, 21);
  ctx.bezierCurveTo(-5, 19, -13, 16, -16, 9);
  ctx.bezierCurveTo(-19, -2, -16, -16, 0, -16);
  ctx.closePath();
  ctx.fillStyle = innerGrad;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = tier.rimGold;
  ctx.stroke();

  // Top Crown / Gemstone Crest
  if (tier.crownStyle !== 'none') {
    ctx.beginPath();
    if (tier.crownStyle === 'imperial_crown') {
      ctx.moveTo(-10, -19);
      ctx.lineTo(-12, -28);
      ctx.lineTo(-5, -23);
      ctx.lineTo(0, -31);
      ctx.lineTo(5, -23);
      ctx.lineTo(12, -28);
      ctx.lineTo(10, -19);
      ctx.closePath();
      ctx.fillStyle = tier.rimGold;
      ctx.fill();
      ctx.strokeStyle = tier.digitStroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Faceted top gem (emerald/ruby/sapphire like Gunny crest top)
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(6, -20);
    ctx.lineTo(0, -14);
    ctx.lineTo(-6, -20);
    ctx.closePath();
    ctx.fillStyle = tier.gemColor;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tier.digitStroke;
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the bold 3D-extruded Gunny metallic level digits and diagonal light flare slash.
 *
 * @param {CanvasRenderingContext2D} ctx - 2D canvas context
 * @param {number} level - Level integer (1..99)
 * @param {typeof GUNNY_LEVEL_TIERS[0]} tier - Visual tier config
 * @param {number} cx - Center X
 * @param {number} cy - Center Y
 */
function drawEmblemDigitsAndFlare(ctx, level, tier, cx, cy) {
  const text = String(Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1))));
  const fontSize = text.length >= 2 ? 25 : 28;

  ctx.save();
  ctx.font = `900 ${fontSize}px "Cinzel", "Be Vietnam Pro", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 1. Deep 3D extruded dark-brown/black drop shadow
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = 6.2;
  ctx.strokeStyle = tier.digitStroke;
  ctx.strokeText(text, cx, cy + 3.5);

  // 2. Main thick dark outline
  ctx.lineWidth = 5.4;
  ctx.strokeStyle = tier.digitStroke;
  ctx.strokeText(text, cx, cy + 1);

  // 3. Fiery metallic vertical gradient fill (Yellow-Gold -> Orange-Amber -> Crimson-Bronze)
  const textGrad = ctx.createLinearGradient(cx, cy - 13, cx, cy + 14);
  textGrad.addColorStop(0, tier.digitTop);
  textGrad.addColorStop(0.48, tier.digitMid);
  textGrad.addColorStop(1, tier.digitBot);
  ctx.fillStyle = textGrad;
  ctx.fillText(text, cx, cy + 1);

  // 4. Inner bright rim highlight on top half of digits
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(255, 255, 235, 0.65)';
  ctx.strokeText(text, cx, cy + 0.5);

  // 5. Iconic Gunny diagonal light slash flare across the emblem (strongest at Lv.30 / Lv.40+)
  if (tier.flareIntensity >= 0.45) {
    ctx.save();
    ctx.translate(cx, cy + 2);
    ctx.rotate(-0.58);
    const flareGrad = ctx.createLinearGradient(-26, 0, 26, 0);
    flareGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    flareGrad.addColorStop(0.42, `rgba(255, 244, 190, ${(0.42 * tier.flareIntensity).toFixed(2)})`);
    flareGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(0.95, 0.72 * tier.flareIntensity).toFixed(2)})`);
    flareGrad.addColorStop(0.58, `rgba(255, 220, 130, ${(0.42 * tier.flareIntensity).toFixed(2)})`);
    flareGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Generates (and caches) a PNG data URL for the Gunny-style Level Emblem at `level`.
 *
 * @param {number} level - Player level (1..99)
 * @returns {string} Cached PNG Data URL (or empty string in headless mock)
 */
export function getGunnyLevelEmblemDataUrl(level) {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1)));
  if (emblemDataUrlCache.has(lv)) {
    return emblemDataUrlCache.get(lv);
  }

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = EMBLEM_CANVAS_W;
  canvas.height = EMBLEM_CANVAS_H;
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return '';

  const tier = getGunnyLevelTier(lv);
  const cx = EMBLEM_CANVAS_W * 0.5;
  const cy = EMBLEM_CANVAS_H * 0.53;

  drawEmblemWingsAndHorns(ctx, tier, cx, cy);
  drawEmblemShieldAndCrown(ctx, tier, cx, cy);
  drawEmblemDigitsAndFlare(ctx, lv, tier, cx, cy);

  const dataUrl = typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : '';
  emblemDataUrlCache.set(lv, dataUrl);
  return dataUrl;
}

/**
 * Creates a DOM `<span class="gunny-lv-badge">` containing the Gunny winged emblem
 * image and `Lv.XX` label to prefix a player's display name.
 *
 * @param {number} level - Player level (1..99)
 * @param {{ showLvText?: boolean, compact?: boolean }} [options] - Display options
 * @returns {HTMLSpanElement} Constructed badge element
 */
export function createGunnyLevelBadgeNode(level, { showLvText = true, compact = false } = {}) {
  const lv = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1)));
  const tier = getGunnyLevelTier(lv);

  const wrap = document.createElement('span');
  wrap.className = `gunny-lv-badge ${tier.id}${compact ? ' is-compact' : ''}`;
  wrap.title = `Cấp ${lv} (${tier.title})`;

  const dataUrl = getGunnyLevelEmblemDataUrl(lv);
  if (dataUrl) {
    const img = document.createElement('img');
    img.className = 'gunny-lv-emblem';
    img.src = dataUrl;
    img.alt = `Lv.${lv}`;
    img.decoding = 'async';
    wrap.appendChild(img);
  }

  if (showLvText) {
    const txt = document.createElement('span');
    txt.className = 'gunny-lv-text';
    txt.textContent = `Lv.${lv}`;
    wrap.appendChild(txt);
  }

  return wrap;
}

/**
 * Populates a 3D overhead nameplate `.p-nameplate-pill` with the Gunny Level Emblem,
 * `Lv.XX` prefix, and player nickname, applying tier-specific border glow.
 *
 * @param {HTMLElement} pillEl - Nameplate pill element
 * @param {Record<string, any>} pData - Player state payload
 * @param {boolean} isLocal - Whether this is the local player
 */
export function populatePlayerNameplatePill(pillEl, pData, isLocal) {
  if (!pillEl || !pData) return;
  const lv = isLocal
    ? Math.max(1, Number(state.myLevel) || Number(pData.level) || 1)
    : Math.max(1, Number(pData.level) || 1);
  const tier = getGunnyLevelTier(lv);

  clearChildren(pillEl);
  if (pillEl.dataset) pillEl.dataset.lvTier = tier.id;
  if (pillEl.style && typeof pillEl.style.setProperty === 'function') {
    pillEl.style.setProperty('--np-tier-border', tier.pillBorder);
    pillEl.style.setProperty('--np-tier-glow', tier.pillGlow);
  }

  const badgeNode = createGunnyLevelBadgeNode(lv, { showLvText: true, compact: true });
  const nameSpan = document.createElement('span');
  nameSpan.className = 'p-nameplate-name';
  nameSpan.textContent = isLocal ? `${pData.nickname} (Bạn)` : String(pData.nickname || 'Giáo dân');

  if (typeof pillEl.append === 'function') {
    pillEl.append(badgeNode, nameSpan);
  } else if (typeof pillEl.appendChild === 'function') {
    pillEl.appendChild(badgeNode);
    pillEl.appendChild(nameSpan);
  }
}

/**
 * Resolves the 2D screen coordinates where a floating `+1 EXP` popup should spawn.
 * Prefers projecting above the local 3D character's head; falls back to upper-center screen
 * when a modal is open or the character is outside the camera frustum.
 *
 * @returns {{ x: number, y: number }} Screen pixel coordinates
 */
function resolveFloatingExpSpawnPoint() {
  const viewW = state.cachedViewW || window.innerWidth || 1280;
  const viewH = state.cachedViewH || window.innerHeight || 720;
  const jitterX = (Math.random() - 0.5) * 34;
  const jitterY = (Math.random() - 0.5) * 12;

  const anyModalOpen =
    (dom.rosaryPrayerModal && !dom.rosaryPrayerModal.classList.contains('is-hidden')) ||
    (dom.wordWishModal && !dom.wordWishModal.classList.contains('is-hidden')) ||
    (dom.communityHallModal && !dom.communityHallModal.classList.contains('is-hidden')) ||
    (dom.confessionalModal && !dom.confessionalModal.classList.contains('is-hidden'));

  if (!anyModalOpen && state.camera) {
    const local = getLocalEntry();
    if (local && local.char) {
      local.char.getHeadWorldPosition(headWorldTmp);
      headWorldTmp.y += 0.28;
      const screenPt = projectToScreen(headWorldTmp, viewW, viewH);
      if (screenPt) {
        return {
          x: Math.round(screenPt.x + jitterX),
          y: Math.round(screenPt.y - 18 + jitterY)
        };
      }
    }
  }

  return {
    x: Math.round(viewW * 0.5 + jitterX * 1.4),
    y: Math.round(viewH * 0.24 + jitterY)
  };
}

/**
 * Spawns a floating `+1 EXP` (or `+2 EXP`, `+3 EXP`) popup on the screen that rises and fades out.
 *
 * @param {number} expAmount - Positive EXP gained
 * @param {string} [reasonLabel] - Short Vietnamese context tag (e.g. '🙏 Cầu nguyện')
 * @param {{ isLevelUp?: boolean, newLevel?: number, title?: string }} [options] - Optional level-up banner mode
 */
export function spawnFloatingExpPopup(expAmount, reasonLabel = '', options = {}) {
  if (typeof document === 'undefined' || document.hidden) return;
  const pt = resolveFloatingExpSpawnPoint();

  const el = document.createElement('div');
  if (options.isLevelUp) {
    el.className = 'floating-exp-popup is-level-up';
    const badge = createGunnyLevelBadgeNode(options.newLevel || state.myLevel, {
      showLvText: true,
      compact: false
    });
    const textSpan = document.createElement('span');
    textSpan.textContent = `🎉 THĂNG CẤP Lv.${options.newLevel}! • ${options.title || ''}`;
    el.append(badge, textSpan);
  } else {
    el.className = 'floating-exp-popup';
    const numSpan = document.createElement('span');
    numSpan.className = 'floating-exp-num';
    numSpan.textContent = `+${expAmount} EXP`;
    el.appendChild(numSpan);

    if (reasonLabel) {
      const lblSpan = document.createElement('span');
      lblSpan.className = 'floating-exp-reason';
      lblSpan.textContent = reasonLabel;
      el.appendChild(lblSpan);
    }
  }

  el.style.left = `${pt.x}px`;
  el.style.top = `${pt.y}px`;
  document.body.appendChild(el);

  setTimeout(() => {
    el.remove();
  }, options.isLevelUp ? 3400 : 1950);
}

/**
 * Renders the local player's Gunny Level Emblem, `Lv.XX` title, and EXP progress bar
 * in the Top-Right HUD (`#hud-level-pill`) and Entry Modal badge.
 */
export function renderPlayerLevelHud() {
  const lvState = computeLevelStateFromTotalExp(state.myTotalExp);
  state.myLevel = lvState.level;
  const tier = lvState.tier;

  if (dom.hudLevelEmblemImg) {
    const url = getGunnyLevelEmblemDataUrl(lvState.level);
    if (url && dom.hudLevelEmblemImg.getAttribute('src') !== url) {
      dom.hudLevelEmblemImg.src = url;
    }
  }
  if (dom.hudLevelNumText) {
    dom.hudLevelNumText.textContent = `Lv.${lvState.level}`;
  }
  if (dom.hudLevelTitleText) {
    dom.hudLevelTitleText.textContent = tier.title;
  }
  if (dom.hudExpBarFill) {
    dom.hudExpBarFill.style.width = `${lvState.progressPct}%`;
  }
  if (dom.hudExpNumbersText) {
    dom.hudExpNumbersText.textContent = `${lvState.currentLevelExp}/${lvState.nextLevelReqExp} EXP`;
  }
  if (dom.hudLevelPill) {
    dom.hudLevelPill.dataset.lvTier = tier.id;
    dom.hudLevelPill.title = `Cấp ${lvState.level} (${tier.title}) • Kinh nghiệm: ${lvState.currentLevelExp} / ${lvState.nextLevelReqExp} EXP (${lvState.progressPct}%). Quỳ cầu nguyện, lần hạt, đọc kinh & làm nhiệm vụ để tích lũy +1 EXP!`;
  }

  // Refresh local 3D character overhead nameplate if spawned
  const local = getLocalEntry();
  if (local && local.pillEl) {
    local.char.level = lvState.level;
    populatePlayerNameplatePill(
      local.pillEl,
      {
        nickname: state.myProfile.nickname || local.char.nickname,
        gender: state.myProfile.gender || local.char.gender,
        level: lvState.level
      },
      true
    );
  }
}

/**
 * Persists `state.myTotalExp` and `state.myLevel` to `localStorage` and schedules
 * a debounced `player:syncLevel` broadcast + account sync.
 *
 * @param {boolean} [immediateSocket=false] - True to emit `player:syncLevel` immediately (e.g. on level up)
 */
function persistAndSyncPlayerLevel(immediateSocket = false) {
  writeStorageItem(
    STORAGE_KEYS.PLAYER_EXP,
    JSON.stringify({
      totalExp: state.myTotalExp,
      level: state.myLevel,
      updatedAt: Date.now()
    })
  );
  actions.syncAccountState?.();

  const emitSync = () => {
    levelSyncTimer = null;
    if (state.hasJoined && state.socket?.connected) {
      state.socket.emit('player:syncLevel', {
        level: state.myLevel,
        exp: state.myTotalExp
      });
    }
  };

  if (immediateSocket) {
    if (levelSyncTimer) clearTimeout(levelSyncTimer);
    emitSync();
  } else if (!levelSyncTimer) {
    levelSyncTimer = setTimeout(emitSync, 2500);
  }
}

/**
 * Awards granular EXP to the local player for a devotional or pilgrimage action,
 * enforcing per-action cooldowns, spawning a floating `+1 EXP` popup, and handling level-ups.
 *
 * @param {keyof typeof EXP_ACTION_REWARDS | string} actionKey - Action identifier in `EXP_ACTION_REWARDS`
 * @param {number} [overrideExp] - Optional custom EXP amount
 * @param {string} [overrideLabel] - Optional custom popup label
 * @returns {boolean} True if EXP was awarded
 */
export function awardPlayerExp(actionKey, overrideExp = null, overrideLabel = '') {
  if (!state.hasJoined) return false;
  const def = EXP_ACTION_REWARDS[actionKey] || { exp: 1, cooldownMs: 3000, label: '✨ Tích lũy' };
  const now = Date.now();
  const prevAt = actionCooldownMap.get(actionKey) || 0;
  if (now - prevAt < def.cooldownMs) return false;
  actionCooldownMap.set(actionKey, now);

  const addExp = Math.max(1, Math.round(Number(overrideExp ?? def.exp) || 1));
  const oldLevel = Math.max(1, Number(state.myLevel) || 1);

  state.myTotalExp = Math.max(0, (Number(state.myTotalExp) || 0) + addExp);
  const nextState = computeLevelStateFromTotalExp(state.myTotalExp);
  state.myLevel = nextState.level;

  renderPlayerLevelHud();
  spawnFloatingExpPopup(addExp, overrideLabel || def.label);

  // Brief pulse animation on the top-right HUD level pill
  if (dom.hudLevelPill) {
    dom.hudLevelPill.classList.remove('is-exp-pulse');
    void dom.hudLevelPill.offsetWidth;
    dom.hudLevelPill.classList.add('is-exp-pulse');
  }

  const leveledUp = nextState.level > oldLevel;
  persistAndSyncPlayerLevel(leveledUp);

  if (leveledUp) {
    state.audio?.playCandleChime();
    const local = getLocalEntry();
    if (local && local.char) {
      local.char.triggerHolyBlessingAura?.(12.0, 0xffd700);
      const pos = local.char.group.position;
      state.cathedral?.triggerSacredWaterBlessingBurst?.(pos.x, 1.05, pos.z, 0xffe484);
    }
    setTimeout(() => {
      spawnFloatingExpPopup(0, '', {
        isLevelUp: true,
        newLevel: nextState.level,
        title: nextState.tier.title
      });
      showCenterToast(
        `🎉 Chúc mừng thăng cấp Lv.${nextState.level} — Danh hiệu: ${nextState.tier.title}!`
      );
    }, 320);
  }
  return true;
}

/**
 * Loads saved `totalExp` and `level` from `localStorage` on client boot.
 */
export function loadSavedPlayerExpState() {
  const raw = readStorageItem(STORAGE_KEYS.PLAYER_EXP, null);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      const savedExp = Math.max(0, Math.floor(Number(parsed?.totalExp) || 0));
      const lvState = computeLevelStateFromTotalExp(savedExp);
      state.myTotalExp = lvState.totalExp;
      state.myLevel = lvState.level;
      return;
    } catch (_err) {
      // Fall back to Lv.1 (0 EXP)
    }
  }
  state.myTotalExp = 0;
  state.myLevel = 1;
}

/**
 * Merges server account EXP (`prefs.totalExp`) with local EXP so the player never loses progress.
 *
 * @param {number} accountTotalExp - Total EXP stored in user account prefs
 */
export function mergeAccountExpState(accountTotalExp) {
  const accExp = Math.max(0, Math.floor(Number(accountTotalExp) || 0));
  const mergedExp = Math.max(Number(state.myTotalExp) || 0, accExp);
  const lvState = computeLevelStateFromTotalExp(mergedExp);
  state.myTotalExp = lvState.totalExp;
  state.myLevel = lvState.level;
  renderPlayerLevelHud();
  persistAndSyncPlayerLevel(true);
}

/**
 * Per-frame ticker called from `animate()` that awards `+1 EXP` every ~6.5 seconds
 * while the player is kneeling in prayer, praying, participating in active Mass,
 * or meditating in the Rosary / Prayer Book.
 *
 * @param {number} dt - Frame delta time in seconds
 */
export function updateDevotionalExpTicker(dt) {
  if (!state.hasJoined || !Number.isFinite(dt) || dt <= 0) return;
  const local = getLocalEntry();
  if (!local || !local.char) return;

  const pose = local.char.poseState;
  const isKneelingOrPraying =
    pose === 'kneeling_altar' || pose === 'kneeling_vip' || pose === 'praying';
  const isSeatedInActiveMass = pose === 'seated' && Boolean(state.currentMassState?.active);
  const isRosaryOrPrayerActive =
    Boolean(state.rosaryHudActive) ||
    Boolean(dom.rosaryPrayerModal && !dom.rosaryPrayerModal.classList.contains('is-hidden'));

  if (!isKneelingOrPraying && !isSeatedInActiveMass && !isRosaryOrPrayerActive) {
    devotionalTickAccumulator = Math.max(0, devotionalTickAccumulator - dt * 0.5);
    return;
  }

  devotionalTickAccumulator += dt;
  if (devotionalTickAccumulator < DEVOTIONAL_TICK_INTERVAL_SEC) return;
  devotionalTickAccumulator = 0;

  if (isKneelingOrPraying) {
    awardPlayerExp('PRAYER_TICK');
  } else if (isSeatedInActiveMass) {
    awardPlayerExp('MASS_PARTICIPATION_TICK');
  } else if (isRosaryOrPrayerActive) {
    awardPlayerExp('ROSARY_PRAYER_TICK');
  }
}

/**
 * Initializes the Gunny-Style Level & EXP UI subsystem and binds `actions`.
 */
export function initLevelProgressionUi() {
  loadSavedPlayerExpState();
  renderPlayerLevelHud();

  dom.hudLevelPill?.addEventListener('click', () => {
    const lvState = computeLevelStateFromTotalExp(state.myTotalExp);
    showCenterToast(
      `🎖️ Cấp ${lvState.level} (${lvState.tier.title}) • EXP: ${lvState.currentLevelExp}/${lvState.nextLevelReqExp} (${lvState.progressPct}%) — Quỳ cầu nguyện, đọc kinh & làm nhiệm vụ để +1 EXP!`
    );
  });

  actions.awardPlayerExp = awardPlayerExp;
  actions.renderPlayerLevelHud = renderPlayerLevelHud;
  actions.mergeAccountExpState = mergeAccountExpState;
  actions.populatePlayerNameplatePill = populatePlayerNameplatePill;
  actions.createGunnyLevelBadgeNode = createGunnyLevelBadgeNode;
}
