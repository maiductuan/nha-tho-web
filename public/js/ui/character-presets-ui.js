/**
 * Pre-made Catholic Parishioner Character Presets & Canvas Portrait Renderer
 * (`public/js/ui/character-presets-ui.js`).
 *
 * Provides 8 curated character cards (with generated portrait illustrations) so
 * players can pick a complete 3D avatar in 1 click after entering their name.
 *
 * @module public/js/ui/character-presets-ui
 */

import { state } from '../core/app-state.js';
import { clearChildren } from '../core/dom-registry.js';

/**
 * 8 curated Catholic parishioner character presets mapping directly to
 * `gender`, `bodyType`, `hairId`, `accessoryId`, and `outfitId`.
 */
export const CHARACTER_PRESETS = [
  {
    id: 'male_shirt_cross',
    title: 'Thanh Niên Lịch Lãm',
    subtitle: 'Sơ mi trắng • Thánh Giá',
    gender: 'male',
    bodyType: 'balanced',
    hairId: 0,
    accessoryId: 2,
    outfitId: 0,
    palette: { bg1: '#2b2138', bg2: '#15101e', skin: '#f0c7a5', hair: '#221712', top: '#f4f0e8', collar: '#d9d0c1', accent: '#ffd46b', badge: '✟' }
  },
  {
    id: 'female_aodai_white',
    title: 'Thiếu Nữ Áo Dài Trắng',
    subtitle: 'Áo dài trắng • Khăn voan',
    gender: 'female',
    bodyType: 'tall_slim',
    hairId: 1,
    accessoryId: 3,
    outfitId: 1,
    palette: { bg1: '#33243b', bg2: '#181120', skin: '#f7d5b9', hair: '#1f1512', top: '#f6f3eb', collar: '#e5be5c', accent: '#fff4d2', badge: '🕊️' }
  },
  {
    id: 'male_navy_suit',
    title: 'Nam Vest Hoàng Gia',
    subtitle: 'Vest xanh Navy • Kính vàng',
    gender: 'male',
    bodyType: 'athletic',
    hairId: 1,
    accessoryId: 1,
    outfitId: 2,
    palette: { bg1: '#1e2942', bg2: '#101524', skin: '#ebc09c', hair: '#1a1310', top: '#233c63', collar: '#f4f0e8', accent: '#dba642', badge: '✨' }
  },
  {
    id: 'female_aodai_pink',
    title: 'Nữ Áo Dài Hồng Phấn',
    subtitle: 'Áo dài lụa • Chuỗi Mân Côi',
    gender: 'female',
    bodyType: 'balanced',
    hairId: 0,
    accessoryId: 4,
    outfitId: 0,
    palette: { bg1: '#3d2030', bg2: '#1c0f17', skin: '#f9dcc3', hair: '#261a12', top: '#df7b96', collar: '#f6d379', accent: '#ffd97d', badge: '📿' }
  },
  {
    id: 'male_altar_server',
    title: 'Lễ Sinh Cung Thánh',
    subtitle: 'Áo giúp lễ Đỏ – Trắng',
    gender: 'male',
    bodyType: 'balanced',
    hairId: 2,
    accessoryId: 2,
    outfitId: 6,
    palette: { bg1: '#3b1a22', bg2: '#1a0b0f', skin: '#f3ceb0', hair: '#241813', top: '#9e1c28', collar: '#faf7f0', accent: '#e8be58', badge: '🕯️' }
  },
  {
    id: 'female_choir_robe',
    title: 'Ca Viên Ca Đoàn',
    subtitle: 'Áo choàng Ca đoàn xanh vàng',
    gender: 'female',
    bodyType: 'balanced',
    hairId: 4,
    accessoryId: 2,
    outfitId: 9,
    palette: { bg1: '#1d2b45', bg2: '#0f1624', skin: '#f7d5b9', hair: '#1d1410', top: '#27487d', collar: '#f0c85a', accent: '#ffd875', badge: '🎵' }
  },
  {
    id: 'youth_tntt_male',
    title: 'Thiếu Nhi Thánh Thể (Nam)',
    subtitle: 'Đồng phục TNTT • Khăn Đỏ',
    gender: 'male',
    bodyType: 'youth',
    hairId: 2,
    accessoryId: 0,
    outfitId: 5,
    palette: { bg1: '#362229', bg2: '#191015', skin: '#f3ceb0', hair: '#261a12', top: '#f8f9fc', collar: '#d92b2b', accent: '#d9383a', badge: '⚜️' }
  },
  {
    id: 'youth_tntt_female',
    title: 'Thiếu Nhi Thánh Thể (Nữ)',
    subtitle: 'Đồng phục TNTT • Tóc tết',
    gender: 'female',
    bodyType: 'youth',
    hairId: 3,
    accessoryId: 0,
    outfitId: 8,
    palette: { bg1: '#222d44', bg2: '#111624', skin: '#f9dcc3', hair: '#261a12', top: '#f8f9fc', collar: '#d92b2b', accent: '#2b569a', badge: '🌸' }
  },
  {
    id: 'elder_male_brocade',
    title: 'Bậc Cao Niên Áo Dài Gấm',
    subtitle: 'Áo dài gấm • Khăn đóng',
    gender: 'male',
    bodyType: 'elder',
    hairId: 5,
    accessoryId: 1,
    outfitId: 3,
    palette: { bg1: '#212d42', bg2: '#111722', skin: '#ebc09c', hair: '#d8dde6', top: '#25528f', collar: '#e6ba56', accent: '#ffd97d', badge: '🙏' }
  },
  {
    id: 'female_brocade_red',
    title: 'Hiền Mẫu Áo Dài Gấm Đỏ',
    subtitle: 'Áo dài gấm đỏ • Mấn vàng',
    gender: 'female',
    bodyType: 'balanced',
    hairId: 5,
    accessoryId: 4,
    outfitId: 4,
    palette: { bg1: '#401c22', bg2: '#1f0c10', skin: '#f7d5b9', hair: '#221612', top: '#b82937', collar: '#f4c852', accent: '#ffe082', badge: '👑' }
  }
];

const portraitDataUrlCache = new Map();

/**
 * Draws the torso, collar, scarf/tie, and cross accessory onto the portrait canvas.
 */
function drawPortraitGarment(ctx, preset, p) {
  // Shoulders & Torso
  ctx.fillStyle = p.top;
  ctx.beginPath();
  ctx.arc(80, 162, 52, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();

  // Golden / Colored Collar or Scarf
  ctx.fillStyle = p.collar;
  ctx.beginPath();
  ctx.moveTo(60, 114);
  ctx.lineTo(80, 142);
  ctx.lineTo(100, 114);
  ctx.lineTo(90, 110);
  ctx.lineTo(80, 128);
  ctx.lineTo(70, 110);
  ctx.closePath();
  ctx.fill();

  // Subtle cross or chest emblem
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(80, 134);
  ctx.lineTo(80, 150);
  ctx.moveTo(74, 140);
  ctx.lineTo(86, 140);
  ctx.stroke();

  if (preset.accessoryId === 3) {
    // Lace veil behind head for female veil preset
    ctx.fillStyle = 'rgba(255, 250, 240, 0.32)';
    ctx.beginPath();
    ctx.arc(80, 74, 38, Math.PI * 0.85, Math.PI * 0.15, false);
    ctx.fill();
  }
}

/**
 * Draws the head, hairstyle / mấn / khăn đóng, eyes, smile, and glasses onto the portrait canvas.
 */
function drawPortraitHeadAndHair(ctx, preset, p) {
  const isFemale = preset.gender === 'female';
  // Back hair for long female hair
  if (isFemale && (preset.hairId === 1 || preset.hairId === 3)) {
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.roundRect(48, 52, 64, 58, 22);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = p.skin;
  ctx.fillRect(71, 96, 18, 20);

  // Face oval
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(80, 72, 26, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Mấn / Khăn đóng crown
  ctx.fillStyle = preset.hairId === 5 ? p.collar : p.hair;
  ctx.beginPath();
  ctx.arc(80, 64, 28, Math.PI * 1.05, Math.PI * -0.05, false);
  ctx.fill();

  if (isFemale && preset.hairId === 0) {
    // Top bun
    ctx.beginPath();
    ctx.arc(80, 34, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes & gentle smile
  ctx.fillStyle = '#241814';
  ctx.beginPath();
  ctx.arc(70, 72, 2.6, 0, Math.PI * 2);
  ctx.arc(90, 72, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#9e584c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(80, 78, 7, 0.15 * Math.PI, 0.85 * Math.PI, false);
  ctx.stroke();

  if (preset.accessoryId === 1) {
    // Golden glasses
    ctx.strokeStyle = '#ffd56b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(62, 67, 15, 10);
    ctx.strokeRect(83, 67, 15, 10);
    ctx.beginPath();
    ctx.moveTo(77, 72);
    ctx.lineTo(83, 72);
    ctx.stroke();
  }
}

/**
 * Generates (and caches) a 160x160 portrait data URL for a character preset.
 */
export function getPresetPortraitDataUrl(preset) {
  if (portraitDataUrlCache.has(preset.id)) {
    return portraitDataUrlCache.get(preset.id);
  }
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const p = preset.palette;
  const grad = ctx.createRadialGradient(80, 62, 12, 80, 80, 90);
  grad.addColorStop(0, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 160, 160);

  // Subtle sacred halo ring behind avatar
  ctx.strokeStyle = 'rgba(255, 217, 125, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(80, 72, 42, 0, Math.PI * 2);
  ctx.stroke();

  drawPortraitGarment(ctx, preset, p);
  drawPortraitHeadAndHair(ctx, preset, p);

  const url = canvas.toDataURL('image/png');
  portraitDataUrlCache.set(preset.id, url);
  return url;
}

/**
 * Checks if the current form state matches a given character preset.
 */
export function isPresetMatchingFormState(preset) {
  return (
    state.formGender === preset.gender &&
    state.formBodyType === preset.bodyType &&
    state.formHairId === preset.hairId &&
    state.formAccessoryId === preset.accessoryId &&
    state.formOutfitId === preset.outfitId
  );
}

/**
 * Renders the visual Character Preset Gallery (`#character-preset-grid`) with portrait images.
 * Reuses existing DOM nodes on subsequent calls for zero-layout-thrash selection updates.
 */
export function renderCharacterPresetGallery(gridEl, onSelectPreset) {
  if (!gridEl) return;
  if (gridEl.childElementCount === CHARACTER_PRESETS.length) {
    CHARACTER_PRESETS.forEach((preset, idx) => {
      const card = gridEl.children[idx];
      if (!card) return;
      const selected = isPresetMatchingFormState(preset);
      card.classList.toggle('is-selected', selected);
      const badge = card.querySelector('.char-preset-badge');
      if (badge) badge.textContent = selected ? '✓' : preset.palette.badge;
    });
    return;
  }
  clearChildren(gridEl);

  CHARACTER_PRESETS.forEach((preset) => {
    const selected = isPresetMatchingFormState(preset);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `char-preset-card${selected ? ' is-selected' : ''}`;
    card.dataset.presetId = preset.id;

    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'char-preset-thumb-wrap';

    const img = document.createElement('img');
    img.className = 'char-preset-img';
    img.src = getPresetPortraitDataUrl(preset);
    img.alt = preset.title;
    thumbWrap.appendChild(img);

    const badge = document.createElement('span');
    badge.className = 'char-preset-badge';
    badge.textContent = selected ? '✓' : preset.palette.badge;
    thumbWrap.appendChild(badge);

    const meta = document.createElement('div');
    meta.className = 'char-preset-meta';

    const titleEl = document.createElement('div');
    titleEl.className = 'char-preset-title';
    titleEl.textContent = preset.title;

    const subEl = document.createElement('div');
    subEl.className = 'char-preset-sub';
    subEl.textContent = preset.subtitle;

    meta.append(titleEl, subEl);
    card.append(thumbWrap, meta);

    card.addEventListener('click', () => {
      if (typeof onSelectPreset === 'function') onSelectPreset(preset);
    });
    gridEl.appendChild(card);
  });
}
