import * as THREE from 'three';

// ============================================================================
// HIGH-CRAFT PROCEDURAL CATHEDRAL TEXTURE GENERATOR
// ============================================================================

export function createRedCarpetTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  // Deep royal crimson velvet base with subtle weave gradient
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, '#680a10');
  bg.addColorStop(0.14, '#8f1119');
  bg.addColorStop(0.5, '#a91922');
  bg.addColorStop(0.86, '#8f1119');
  bg.addColorStop(1, '#680a10');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 1024);

  // Velvet micro-pile texture noise (tiled 128x128 pattern instead of 6,500 full-canvas fillRects)
  const noiseTile = document.createElement('canvas');
  noiseTile.width = 128;
  noiseTile.height = 128;
  const nCtx = noiseTile.getContext('2d');
  for (let i = 0; i < 420; i++) {
    const x = (Math.random() * 128) | 0;
    const y = (Math.random() * 128) | 0;
    nCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,205,140,0.035)' : 'rgba(30,0,5,0.07)';
    nCtx.fillRect(x, y, 2, 2);
  }
  const velvetPattern = ctx.createPattern(noiseTile, 'repeat');
  if (velvetPattern) {
    ctx.fillStyle = velvetPattern;
    ctx.fillRect(0, 0, 512, 1024);
  }

  // Ornate outer & inner golden borders
  ctx.fillStyle = '#e2b155';
  ctx.fillRect(18, 0, 12, 1024);
  ctx.fillRect(482, 0, 12, 1024);

  ctx.fillStyle = '#f6d588';
  ctx.fillRect(42, 0, 5, 1024);
  ctx.fillRect(465, 0, 5, 1024);

  ctx.fillStyle = '#c89238';
  ctx.fillRect(62, 0, 3, 1024);
  ctx.fillRect(447, 0, 3, 1024);

  // Side border scroll motifs
  ctx.strokeStyle = '#ecc067';
  ctx.lineWidth = 2.2;
  for (let y = 16; y < 1024; y += 32) {
    ctx.beginPath();
    ctx.arc(54, y, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(458, y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Repeating sacred golden floral-cross medallions along center aisle
  for (let cy = 128; cy < 1024; cy += 256) {
    ctx.save();
    ctx.translate(256, cy);

    // Outer diamond filigree
    ctx.strokeStyle = 'rgba(243, 199, 107, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(96, 0);
    ctx.lineTo(0, 82);
    ctx.lineTo(-96, 0);
    ctx.closePath();
    ctx.stroke();

    // Inner quatrefoil ring
    ctx.strokeStyle = 'rgba(255, 221, 145, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized liturgical lily / cross petals
    ctx.fillStyle = 'rgba(238, 189, 92, 0.55)';
    for (let a = 0; a < 4; a++) {
      ctx.save();
      ctx.rotate((a * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(16, -34, 0, -58);
      ctx.quadraticCurveTo(-16, -34, 0, -12);
      ctx.fill();
      ctx.restore();
    }

    // Center golden jewel dot
    ctx.fillStyle = '#ffe099';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  tex.anisotropy = 8;
  return tex;
}

export function createMarbleFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Warm honey-cream basilica marble
  ctx.fillStyle = '#c8a574';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile variation (4x4 tiles)
  const step = 128;
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = ((gx + gy) % 2 === 0) ? 'rgba(255, 236, 200, 0.16)' : 'rgba(130, 88, 42, 0.10)';
      ctx.fillStyle = shade;
      ctx.fillRect(gx * step, gy * step, step, step);

      // Soft marble veining
      ctx.strokeStyle = 'rgba(255, 244, 222, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx * step + 10, gy * step + 25 + (gx * 17) % 50);
      ctx.bezierCurveTo(
        gx * step + 50, gy * step + 10,
        gx * step + 80, gy * step + 95,
        gx * step + 120, gy * step + 80
      );
      ctx.stroke();

      // Grout border
      ctx.strokeStyle = 'rgba(110, 72, 34, 0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx * step, gy * step, step, step);
    }
  }

  // Decorative diamond accent intersections
  ctx.fillStyle = 'rgba(155, 102, 46, 0.42)';
  for (let gx = 1; gx < 4; gx++) {
    for (let gy = 1; gy < 4; gy++) {
      const x = gx * step;
      const y = gy * step;
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 9);
      ctx.lineTo(x - 9, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 20);
  tex.anisotropy = 8;
  return tex;
}

export function createWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#4a2614';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const v = Math.sin(y * 0.14) * 12 + (Math.random() * 10 - 5);
    const r = Math.min(255, Math.max(30, 78 + v));
    const g = Math.min(255, Math.max(15, 40 + v * 0.55));
    const b = Math.min(255, Math.max(8, 21 + v * 0.3));
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, y, 256, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createAltarClothTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Crisp liturgical ivory-white linen
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#fffdf7');
  grad.addColorStop(0.82, '#f5ebd8');
  grad.addColorStop(1, '#e6d2ad');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Golden brocade trim at top & bottom lace hem
  ctx.fillStyle = '#d4a03e';
  ctx.fillRect(0, 0, 512, 14);
  ctx.fillRect(0, 224, 512, 18);

  // Scalloped golden lace bottom edge
  ctx.fillStyle = '#ecc268';
  for (let x = 8; x < 512; x += 16) {
    ctx.beginPath();
    ctx.arc(x, 242, 7, 0, Math.PI);
    ctx.fill();
  }

  // Central golden Laurel & Cross + IHS sacred medallion
  ctx.save();
  ctx.translate(256, 118);

  ctx.strokeStyle = '#c8922e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e7b958';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 47, 0, Math.PI * 2);
  ctx.stroke();

  // Radiant golden cross inside medallion
  ctx.fillStyle = '#cf962c';
  ctx.fillRect(-7, -36, 14, 72);
  ctx.fillRect(-28, -14, 56, 13);

  ctx.restore();

  // Flanking golden crosses
  for (const fx of [102, 410]) {
    ctx.fillStyle = 'rgba(207, 150, 44, 0.75)';
    ctx.fillRect(fx - 4, 96, 8, 44);
    ctx.fillRect(fx - 16, 109, 32, 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStainedGlassTexture(paletteType = 'amber') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Dark lead frame background
  ctx.fillStyle = '#1d0e08';
  ctx.fillRect(0, 0, 256, 512);

  const palettes = {
    amber: ['#ffcf6b', '#f59e2d', '#d94e1f', '#ffeaa8', '#4f8fc9', '#e3642b'],
    rose: ['#ffbe5c', '#e63e4a', '#5386d6', '#ffd984', '#3ca374', '#c92e58'],
    royal: ['#ffd875', '#3e7ad9', '#d6453a', '#64b5f6', '#f2a23a', '#48a878'],
    marian: ['#82c8ff', '#2e74d4', '#fff1b8', '#5fa9f2', '#e8c455', '#1d4ea6'],
    emerald: ['#ffd972', '#2f9e66', '#d48c2a', '#6ad49b', '#e85d35', '#276fbf']
  };
  const colors = palettes[paletteType] || palettes.amber;

  // Mosaic stained-glass diamond/stone cells
  const cellW = 28;
  const cellH = 32;
  for (let y = 16; y < 496; y += cellH) {
    for (let x = 16; x < 240; x += cellW) {
      const col = colors[Math.floor((x * 7 + y * 13) % colors.length)];
      ctx.fillStyle = col;
      ctx.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);

      // Inner jewel glow
      ctx.fillStyle = 'rgba(255,255,230,0.28)';
      ctx.fillRect(x + 6, y + 6, cellW - 12, cellH - 12);
    }
  }

  // Warm central radial sunburst
  const glow = ctx.createRadialGradient(128, 170, 12, 128, 170, 140);
  glow.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
  glow.addColorStop(0.45, 'rgba(255, 198, 88, 0.45)');
  glow.addColorStop(1, 'rgba(255, 140, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 512);

  // Stained-glass sacred Cross motif
  ctx.fillStyle = '#fff5cc';
  ctx.strokeStyle = '#24120b';
  ctx.lineWidth = 4;
  ctx.fillRect(114, 92, 28, 185);
  ctx.strokeRect(114, 92, 28, 185);
  ctx.fillRect(74, 142, 108, 28);
  ctx.strokeRect(74, 142, 108, 28);

  // Gothic arch tracery lead lines
  ctx.strokeStyle = '#211009';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 240, 496);
  ctx.beginPath();
  ctx.arc(128, 156, 86, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 252, 232, 1)');
  g.addColorStop(0.25, 'rgba(255, 214, 120, 0.85)');
  g.addColorStop(0.6, 'rgba(255, 152, 48, 0.28)');
  g.addColorStop(1, 'rgba(255, 120, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHaloRingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Soft outer aura
  const g = ctx.createRadialGradient(128, 128, 40, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 215, 105, 0.16)');
  g.addColorStop(0.68, 'rgba(255, 210, 95, 0.55)');
  g.addColorStop(0.84, 'rgba(255, 244, 190, 0.92)');
  g.addColorStop(1, 'rgba(255, 190, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Sacred decorative rays inside VIP ring
  ctx.save();
  ctx.translate(128, 128);
  ctx.strokeStyle = 'rgba(255, 244, 195, 0.7)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16);
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(106, 0);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLightBeamTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d');

  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255, 220, 140, 0)');
  hGrad.addColorStop(0.5, 'rgba(255, 232, 175, 0.42)');
  hGrad.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 512);

  // Fade out smoothly at top & bottom
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vGrad.addColorStop(0.18, 'rgba(0,0,0,0.95)');
  vGrad.addColorStop(0.75, 'rgba(0,0,0,0.45)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawRoundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function clampCanvasText(ctx, text, maxWidth) {
  const str = String(text || '').trim();
  if (!str) return '';
  if (ctx.measureText(str).width <= maxWidth) return str;
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = `${str.slice(0, mid).trim()}…`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return `${str.slice(0, Math.max(1, lo)).trim()}…`;
}

function wrapTwoLinesCanvas(ctx, text, maxWidth) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const words = raw.split(' ');
  let line1 = '';
  let idx = 0;
  while (idx < words.length) {
    const test = line1 ? `${line1} ${words[idx]}` : words[idx];
    if (ctx.measureText(test).width <= maxWidth) {
      line1 = test;
      idx++;
    } else {
      if (!line1) {
        line1 = clampCanvasText(ctx, words[idx], maxWidth);
        idx++;
      }
      break;
    }
  }
  if (idx >= words.length) return [line1];
  const rest = words.slice(idx).join(' ');
  const line2 = clampCanvasText(ctx, rest, maxWidth);
  return [line1, line2];
}

function formatRelativePlaqueTime(item) {
  const ts = Number(item && (item.approvedAt || item.createdAt)) || 0;
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}p trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} ngày`;
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function renderHonorBoardCanvas(
  canvas,
  {
    mode = 'top', // 'top' | 'recent'
    title = 'BẢNG VÀNG TOP CÔNG ÍCH',
    subtitle = 'VINH DANH TOP 5 ĐÓNG GÓP',
    items = [],
    showAmount = true,
    totalCount = 0
  } = {}
) {
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  // Deep royal lacquer crimson-mahogany background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#36130b');
  bg.addColorStop(0.18, '#280e07');
  bg.addColorStop(0.85, '#1a0803');
  bg.addColorStop(1, '#120502');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Warm upper golden radial glow behind crest
  const topGlow = ctx.createRadialGradient(W / 2, 115, 10, W / 2, 115, 290);
  topGlow.addColorStop(0, 'rgba(255, 206, 102, 0.28)');
  topGlow.addColorStop(0.55, 'rgba(230, 152, 40, 0.08)');
  topGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, 420);

  // Outer & inner ornate golden borders
  ctx.strokeStyle = '#e7b854';
  ctx.lineWidth = 10;
  drawRoundRectPath(ctx, 18, 18, W - 36, H - 36, 22);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 228, 156, 0.68)';
  ctx.lineWidth = 3;
  drawRoundRectPath(ctx, 32, 32, W - 64, H - 64, 16);
  ctx.stroke();

  // Corner golden jewel medallions
  for (const [cx, cy] of [
    [42, 42],
    [W - 42, 42],
    [42, H - 42],
    [W - 42, H - 42]
  ]) {
    ctx.fillStyle = '#ffd97d';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top sacred Cross emblem
  ctx.fillStyle = '#ffe294';
  ctx.font = '700 42px "Cinzel", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✟', W / 2, 66);

  // Main Board Title
  ctx.fillStyle = '#ffe08c';
  ctx.font = '800 33px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(clampCanvasText(ctx, title.toUpperCase(), W - 120), W / 2, 113);

  // Subtitle & total count
  const subText =
    totalCount > 0 ? `${subtitle} • ${totalCount} TẤM LÒNG` : subtitle;
  ctx.fillStyle = '#e8c488';
  ctx.font = '600 19px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(clampCanvasText(ctx, subText, W - 120), W / 2, 147);

  // Clear Purpose Note: server maintenance & author support
  ctx.fillStyle = '#ffd984';
  ctx.font = '600 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(
    clampCanvasText(ctx, 'Chi phí để duy trì server cho Nhà Thờ và ủng hộ tác giả', W - 104),
    W / 2,
    176
  );

  // Divider line with diamond
  ctx.strokeStyle = 'rgba(255, 214, 122, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 198);
  ctx.lineTo(W - 76, 198);
  ctx.stroke();

  ctx.fillStyle = '#ffd97d';
  ctx.beginPath();
  ctx.moveTo(W / 2, 191);
  ctx.lineTo(W / 2 + 8, 198);
  ctx.lineTo(W / 2, 205);
  ctx.lineTo(W / 2 - 8, 198);
  ctx.closePath();
  ctx.fill();

  // Donor Rows (strictly max 5 visible rows on the 3D plaque so it never overflows)
  const list = Array.isArray(items) ? items.slice(0, 5) : [];
  if (list.length === 0) {
    ctx.fillStyle = 'rgba(255, 232, 184, 0.78)';
    ctx.font = '600 24px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('Chưa có danh sách ghi danh', W / 2, H / 2 - 18);
    ctx.fillStyle = 'rgba(222, 192, 145, 0.72)';
    ctx.font = '500 20px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('Quét mã QR để đóng góp & lưu lời cầu nguyện', W / 2, H / 2 + 22);
  } else {
    let curY = 220;
    const cardX = 52;
    const cardW = W - 104;
    const cardH = 114;
    const gapY = 14;

    list.forEach((item, idx) => {
      const isTopThree = mode === 'top' && idx < 3;
      drawRoundRectPath(ctx, cardX, curY, cardW, cardH, 14);
      ctx.fillStyle = isTopThree
        ? 'rgba(255, 198, 86, 0.14)'
        : 'rgba(255, 236, 196, 0.065)';
      ctx.fill();

      ctx.strokeStyle = isTopThree
        ? 'rgba(255, 217, 122, 0.62)'
        : 'rgba(255, 210, 120, 0.26)';
      ctx.lineWidth = isTopThree ? 2.4 : 1.5;
      ctx.stroke();

      // Rank / Badge circle
      const badgeX = cardX + 34;
      const badgeY = curY + 33;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, 18, 0, Math.PI * 2);
      ctx.fillStyle =
        mode === 'top' && idx === 0
          ? '#f6c445'
          : mode === 'top' && idx === 1
            ? '#d9e0e8'
            : mode === 'top' && idx === 2
              ? '#df9b5c'
              : 'rgba(255, 212, 122, 0.22)';
      ctx.fill();

      ctx.fillStyle = isTopThree ? '#261203' : '#ffe29a';
      ctx.font = '800 17px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mode === 'top' ? `#${idx + 1}` : '✟', badgeX, badgeY + 1);

      // Amount text (& relative time on Recent board) at top-right of card
      let rightMetaWidth = 0;
      const rightEdgeX = cardX + cardW - 18;
      if (showAmount && Number(item.amount) > 0) {
        const amtStr = `${new Intl.NumberFormat('vi-VN').format(Number(item.amount))}đ`;
        ctx.font = '800 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
        ctx.fillStyle = '#ffd975';
        ctx.textAlign = 'right';
        ctx.fillText(amtStr, rightEdgeX, badgeY);
        rightMetaWidth += ctx.measureText(amtStr).width + 14;
      }

      if (mode === 'recent') {
        const timeStr = formatRelativePlaqueTime(item);
        if (timeStr) {
          ctx.font = '600 16px "Be Vietnam Pro", "Segoe UI", sans-serif';
          ctx.fillStyle = 'rgba(232, 204, 156, 0.80)';
          ctx.textAlign = 'right';
          ctx.fillText(timeStr, rightEdgeX - rightMetaWidth, badgeY + 1);
          rightMetaWidth += ctx.measureText(timeStr).width + 16;
        }
      }

      // Donor Name (top-left next to badge)
      ctx.font = '700 23.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#fff7e6';
      ctx.textAlign = 'left';
      const maxNameW = Math.max(120, cardW - 84 - rightMetaWidth);
      ctx.fillText(clampCanvasText(ctx, item.donorName || 'Giáo dân', maxNameW), cardX + 64, badgeY);

      // Short Blessing / Message (clamped strictly to max 2 lines)
      const msgRaw = String(item.message || '').trim() || 'Cầu bình an cho gia đình và cộng đoàn';
      ctx.font = 'italic 500 18.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
      ctx.fillStyle = '#ebd0a2';
      const msgLines = wrapTwoLinesCanvas(ctx, `"${msgRaw}"`, cardW - 44);
      if (msgLines[0]) {
        ctx.fillText(msgLines[0], cardX + 22, curY + 70);
      }
      if (msgLines[1]) {
        ctx.fillText(msgLines[1], cardX + 22, curY + 93);
      }

      curY += cardH + gapY;
    });
  }

  // Footer CTA Strip
  drawRoundRectPath(ctx, 56, H - 84, W - 112, 42, 21);
  ctx.fillStyle = 'rgba(240, 184, 72, 0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 125, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#ffe6a3';
  ctx.font = '700 18.5px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⛶ Bấm vào bảng để hiện lên màn hình • [G] Quét QR', W / 2, H - 63);
}

export function createHonorBoardTexture(initialData = {}) {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 1024;
  renderHonorBoardCanvas(c, initialData);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas: c, texture: tex };
}

// 9. Carved Wooden Diamond Lattice Grille Texture for Confessional Booth
export function createConfessionalGrilleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Warm amber candle-lit interior backdrop behind the lattice
  const bg = ctx.createRadialGradient(128, 128, 18, 128, 128, 155);
  bg.addColorStop(0, '#ffd47e');
  bg.addColorStop(0.55, '#b8681e');
  bg.addColorStop(1, '#3d1d09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle silhouette cross glow behind the lattice screen
  ctx.fillStyle = 'rgba(255, 240, 195, 0.36)';
  ctx.fillRect(118, 42, 20, 172);
  ctx.fillRect(74, 86, 108, 20);

  // Diagonal carved walnut lattice slats
  ctx.strokeStyle = '#2d1406';
  ctx.lineWidth = 10;
  const step = 32;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }

  // Golden bevel highlight on lattice slats
  ctx.strokeStyle = 'rgba(235, 180, 92, 0.45)';
  ctx.lineWidth = 2;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 258, 256);
    ctx.stroke();
  }

  // Outer carved frame
  ctx.strokeStyle = '#d4a348';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 10. Dynamic Illuminated 3D Confessional Booth Sign ("XƯNG TỘI 100% ẨN DANH")
export function renderConfessionalSignCanvas(
  canvas,
  { busy = false, queueCount = 0, massActive = false } = {}
) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // Deep royal mahogany & sacred purple-crimson background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a1219');
  bg.addColorStop(0.5, '#1e0c10');
  bg.addColorStop(1, '#130709');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Double gilded border frame
  drawRoundRectPath(ctx, 12, 12, W - 24, H - 24, 18);
  ctx.strokeStyle = '#f2c76e';
  ctx.lineWidth = 6;
  ctx.stroke();

  drawRoundRectPath(ctx, 24, 24, W - 48, H - 48, 12);
  ctx.strokeStyle = 'rgba(242, 199, 110, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top Header: BỤC XƯNG TỘI • TÒA GIẢI TỘI
  ctx.fillStyle = '#ffd884';
  ctx.font = '800 32px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('✟ BỤC XƯNG TỘI • TÒA GIẢI TỘI ✟', W / 2, 66);

  // Prominent Gold Highlight Banner: 🔒 XƯNG TỘI 100% ẨN DANH
  drawRoundRectPath(ctx, 58, 104, W - 116, 82, 16);
  const anonGrad = ctx.createLinearGradient(58, 104, W - 58, 186);
  anonGrad.addColorStop(0, 'rgba(246, 196, 69, 0.24)');
  anonGrad.addColorStop(0.5, 'rgba(255, 217, 112, 0.34)');
  anonGrad.addColorStop(1, 'rgba(246, 196, 69, 0.24)');
  ctx.fillStyle = anonGrad;
  ctx.fill();
  ctx.strokeStyle = '#ffe082';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#fff6d6';
  ctx.font = '800 40px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('🔒 XƯNG TỘI 100% ẨN DANH', W / 2, 146);

  // Pastoral subtitle: 1-by-1 & Father's advice + penance prayer
  ctx.fillStyle = '#edd1a1';
  ctx.font = '600 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('Xưng tội từng người 1 • Cha khuyên nhủ & đọc kinh sám hối', W / 2, 224);

  // Live Occupancy & Queue Status Pill
  drawRoundRectPath(ctx, 48, 264, W - 96, 72, 36);
  if (massActive) {
    ctx.fillStyle = 'rgba(196, 128, 18, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#ffd269';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#fff1c4';
    ctx.font = '800 25px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(
      clampCanvasText(ctx, '⛪ ĐANG CỬ HÀNH THÁNH LỄ — TẠM NGƯNG GIẢI TỘI', W - 128),
      W / 2,
      300
    );
  } else if (busy) {
    ctx.fillStyle = 'rgba(185, 34, 48, 0.42)';
    ctx.fill();
    ctx.strokeStyle = '#ff7b86';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffd4d8';
    ctx.font = '800 25px "Be Vietnam Pro", "Segoe UI", sans-serif';
    const qLabel =
      queueCount > 0
        ? `🔴 ĐANG XƯNG TỘI (1/1) • ĐANG XẾP HÀNG: ${queueCount} NGƯỜI`
        : '🔴 ĐANG CÓ NGƯỜI XƯNG TỘI • BẤM ĐỂ XẾP HÀNG';
    ctx.fillText(clampCanvasText(ctx, qLabel, W - 128), W / 2, 300);
  } else {
    ctx.fillStyle = 'rgba(26, 138, 76, 0.38)';
    ctx.fill();
    ctx.strokeStyle = '#6cf0a6';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#d7ffe7';
    ctx.font = '800 26px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText('🟢 ĐANG TRỐNG — BẤM VÀO BỤC ĐỂ XƯNG TỘI', W / 2, 300);
  }

  // Bottom hint
  ctx.fillStyle = 'rgba(255, 224, 156, 0.85)';
  ctx.font = '600 19px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(
    massActive
      ? 'Cha đang dâng Lễ trên Cung Thánh • Mở lại Bục Xưng Tội sau khi tan Lễ'
      : 'Chạm trực tiếp vào Bục Xưng Tội hoặc nhấn phím [C] để vào / xếp hàng',
    W / 2,
    372
  );
}

export function createConfessionalSignTexture(initialData = {}) {
  const c = document.createElement('canvas');
  c.width = 860;
  c.height = 416;
  renderConfessionalSignCanvas(c, initialData);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas: c, texture: tex };
}

// 11. Golden Queue Spot Floor Marker Texture (#1, #2, #3, #4)
export function createQueueFloorBadgeTexture(positionNum = 1) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 256, 256);

  // Soft outer golden glow ring
  const rad = ctx.createRadialGradient(128, 128, 42, 128, 128, 124);
  rad.addColorStop(0, 'rgba(54, 24, 14, 0.88)');
  rad.addColorStop(0.75, 'rgba(38, 15, 9, 0.82)');
  rad.addColorStop(1, 'rgba(255, 206, 104, 0.0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 214, 118, 0.88)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 224, 150, 0.42)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97e';
  ctx.font = '700 22px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('XẾP HÀNG', 128, 92);

  ctx.fillStyle = '#fff7df';
  ctx.font = '800 54px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(`#${positionNum}`, 128, 144);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 12. Radial 12-Petal Gothic Rose Window Mandala Texture
export function createRoseWindowTexture(paletteType = 'royal') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 512, 512);

  const palettes = {
    royal: ['#2a65d4', '#e03e4b', '#ffcf63', '#52a7f7', '#35a170', '#f08729'],
    marian: ['#2c73de', '#7cc7ff', '#fff0b3', '#1e4da8', '#e6bc4c', '#a8dcff'],
    joseph: ['#e59d2c', '#2e8f5e', '#ffe294', '#c74b2b', '#4982cf', '#ffd066']
  };
  const cols = palettes[paletteType] || palettes.royal;

  ctx.save();
  ctx.translate(256, 256);

  // Outer stone/lead wheel rim
  ctx.fillStyle = '#1b0d07';
  ctx.beginPath();
  ctx.arc(0, 0, 248, 0, Math.PI * 2);
  ctx.fill();

  // Outer glowing background aura
  const aura = ctx.createRadialGradient(0, 0, 14, 0, 0, 238);
  aura.addColorStop(0, '#fffbe0');
  aura.addColorStop(0.35, cols[2]);
  aura.addColorStop(0.72, cols[0]);
  aura.addColorStop(1, '#1a0c08');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 236, 0, Math.PI * 2);
  ctx.fill();

  // 12 outer stained-glass lancet petals + trefoil medallions
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 12);

    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(34, -142, 0, -222);
    ctx.quadraticCurveTo(-34, -142, 0, -56);
    ctx.closePath();
    ctx.fillStyle = cols[i % cols.length];
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#211009';
    ctx.stroke();

    // Outer jewel roundel
    ctx.beginPath();
    ctx.arc(0, -184, 21, 0, Math.PI * 2);
    ctx.fillStyle = cols[(i + 2) % cols.length];
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#211009';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -184, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 250, 224, 0.88)';
    ctx.fill();

    ctx.restore();
  }

  // Concentric Gothic tracery rings
  for (const r of [236, 152, 94, 48]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = r === 236 ? 12 : 7;
    ctx.strokeStyle = '#221109';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255, 219, 138, 0.55)';
    ctx.stroke();
  }

  // Inner 12-spoke golden wheel
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 12 + Math.PI / 12);
    ctx.strokeStyle = '#241109';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(0, -152);
    ctx.stroke();
    ctx.restore();
  }

  // Center luminous sacred cross & sun core
  ctx.fillStyle = '#fff8dc';
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d99826';
  ctx.fillRect(-6, -30, 12, 60);
  ctx.fillRect(-26, -6, 52, 12);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// 13. Grand Inlaid Marble & Gold Crossing Compass Star Floor Medallion
export function createCrossingMedallionTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);

  // Outer porphyry & cream marble rings
  ctx.beginPath();
  ctx.arc(0, 0, 246, 0, Math.PI * 2);
  ctx.fillStyle = '#6b2220';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 232, 0, Math.PI * 2);
  ctx.fillStyle = '#ead5b0';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 206, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2216';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, 192, 0, Math.PI * 2);
  ctx.fillStyle = '#cfa974';
  ctx.fill();

  // Golden border circles
  for (const r of [244, 232, 206, 192, 118, 56]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#e7b95a';
    ctx.stroke();
  }

  // 8-point Basilica compass star (alternating gold-ivory & crimson porphyry points)
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -186);
    ctx.lineTo(34, -64);
    ctx.lineTo(0, -24);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#fff2cf' : '#852420';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -186);
    ctx.lineTo(-34, -64);
    ctx.lineTo(0, -24);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#d8a548' : '#591614';
    ctx.fill();
    ctx.restore();
  }

  // Center golden medallion disc + cross
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fillStyle = '#7c1e1c';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#f5cb70';
  ctx.stroke();

  ctx.fillStyle = '#ffe39c';
  ctx.fillRect(-5, -28, 10, 56);
  ctx.fillRect(-28, -5, 56, 10);

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// 14. Festive Gloria Excelsis Deo Ribbon Banner for Hang Đá Bêlem
export function createNativityGloriaBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 1024, 256);

  // Warm parchment-gold & royal crimson scroll background
  const bg = ctx.createLinearGradient(0, 16, 1024, 240);
  bg.addColorStop(0, '#5e0d14');
  bg.addColorStop(0.18, '#8a141e');
  bg.addColorStop(0.5, '#a81c26');
  bg.addColorStop(0.82, '#8a141e');
  bg.addColorStop(1, '#5e0d14');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(18, 20, 988, 216, 36);
  ctx.fill();

  // Inner golden glow
  const radial = ctx.createRadialGradient(512, 128, 20, 512, 128, 480);
  radial.addColorStop(0, 'rgba(255, 230, 140, 0.28)');
  radial.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.roundRect(18, 20, 988, 216, 36);
  ctx.fill();

  // Double ornate gold border
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#ffd875';
  ctx.beginPath();
  ctx.roundRect(22, 24, 980, 208, 32);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#fff3c4';
  ctx.beginPath();
  ctx.roundRect(34, 36, 956, 184, 24);
  ctx.stroke();

  // Corner 8-point Bethlehem star motifs
  const drawMiniStar = (cx, cy, rOuter, rInner) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffe89e';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? rOuter : rInner;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawMiniStar(86, 128, 28, 10);
  drawMiniStar(938, 128, 28, 10);

  // Main Gloria Headline
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = '#fff5cc';
  ctx.font = '800 44px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('VINH DANH THIÊN CHÚA TRÊN TRỜI', 512, 102);

  ctx.fillStyle = '#ffd97d';
  ctx.font = '700 27px "Be Vietnam Pro", sans-serif';
  ctx.fillText('✦ BÌNH AN DƯỚI THẾ CHO NGƯỜI THIỆN TÂM ✦', 512, 166);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// 15. Engraved Stone & Gold Plaque for Hang Đá Bêlem
export function createGrottoPlaqueTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#22150e';
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 148, 20);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = '#e7b95a';
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 140, 16);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe8a3';
  ctx.font = '800 34px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('★ HANG ĐÁ BÊLEM ★', 256, 62);

  ctx.fillStyle = '#f5cfa0';
  ctx.font = '600 21px "Be Vietnam Pro", sans-serif';
  ctx.fillText('MỪNG CHÚA GIÁNG SINH • EMMANUEL', 256, 112);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// 16. Ornate Gilded Front Plaque & Overhead Sign for Grotto Donation Box (Hòm Công Đức Hang Đá)
export function createGrottoDonationBoxTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d');

  // Deep royal crimson & mahogany background
  const bg = ctx.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, '#5a0e16');
  bg.addColorStop(0.5, '#3b080e');
  bg.addColorStop(1, '#220408');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 624, 28);
  ctx.fill();

  // Warm golden radial glow in the center
  const glow = ctx.createRadialGradient(256, 300, 24, 256, 300, 260);
  glow.addColorStop(0, 'rgba(255, 220, 120, 0.30)');
  glow.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 624, 28);
  ctx.fill();

  // Double ornate gold border
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#f5c862';
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 612, 24);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 238, 186, 0.72)';
  ctx.beginPath();
  ctx.roundRect(26, 26, 460, 588, 18);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top Sacred Cross
  ctx.fillStyle = '#ffe596';
  ctx.font = '800 46px "Be Vietnam Pro", serif';
  ctx.fillText('✟', 256, 74);

  // Main Title
  ctx.fillStyle = '#fff4c8';
  ctx.font = '800 42px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('HÒM CÔNG ĐỨC', 256, 138);

  ctx.fillStyle = '#ffd678';
  ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText('✦ HANG ĐÁ BÊLEM • BÁC ÁI ✦', 256, 184);

  // Center Golden Medallion with Heart & Cross
  ctx.beginPath();
  ctx.arc(256, 312, 82, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(245, 196, 82, 0.18)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffd97a';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(256, 312, 68, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff1bf';
  ctx.stroke();

  ctx.fillStyle = '#ffe89e';
  ctx.font = '700 68px "Be Vietnam Pro", sans-serif';
  ctx.fillText('💛', 256, 316);

  // Purpose lines
  ctx.fillStyle = '#f8e3b8';
  ctx.font = '600 20px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Chi phí duy trì server Nhà Thờ & ủng hộ tác giả', 256, 434);
  ctx.fillStyle = '#ebd09a';
  ctx.font = '500 18.5px "Be Vietnam Pro", sans-serif';
  ctx.fillText('Ghi danh trang trọng trên Bảng Vàng', 256, 468);

  // Bottom Call-to-Action Button Pill
  ctx.fillStyle = '#e5a93c';
  ctx.beginPath();
  ctx.roundRect(44, 514, 424, 72, 36);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fff5cf';
  ctx.beginPath();
  ctx.roundRect(44, 514, 424, 72, 36);
  ctx.stroke();

  ctx.fillStyle = '#241004';
  ctx.font = '800 25px "Be Vietnam Pro", sans-serif';
  ctx.fillText('👆 BẤM ĐỂ CÔNG ĐỨC • QR', 256, 550);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


export function createGrottoDonationSignTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 176;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 512, 176);
  bg.addColorStop(0, '#4a0c12');
  bg.addColorStop(0.5, '#7a121c');
  bg.addColorStop(1, '#4a0c12');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 500, 164, 28);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd978';
  ctx.beginPath();
  ctx.roundRect(10, 10, 492, 156, 24);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff5c8';
  ctx.font = '800 33px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('💛 HÒM CÔNG ĐỨC 💛', 256, 64);

  ctx.fillStyle = '#ffd97d';
  ctx.font = '700 22px "Be Vietnam Pro", sans-serif';
  ctx.fillText('BẤM VÀO ĐỂ DÂNG LỄ • QUÉT MÃ QR', 256, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// 17. Seamless Cathedral Terracotta-Brick & Sandstone Masonry Wall Texture (Ốp Gạch Đá Nhà Thờ)
export function createCathedralBrickWallTexture(repeatX = 6, repeatY = 5) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Warm limestone mortar base
  ctx.fillStyle = '#d8c3a5';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const mortar = 3.2;

  // Deterministic pseudo-random for rich brick color variation (Notre-Dame terracotta + warm sandstone)
  const palette = [
    '#a8583b',
    '#b56343',
    '#9c4e33',
    '#be6e4b',
    '#ad5c3e',
    '#c47852',
    '#94482e',
    '#b86847'
  ];

  for (let r = 0; r < rows; r++) {
    const isOffset = r % 2 === 1;
    const y = r * rowH;

    for (let col = -1; col <= cols; col++) {
      const x = col * colW + (isOffset ? colW * 0.5 : 0);
      if (x + colW <= 0 || x >= 512) continue;

      const hash = Math.abs((r * 31 + (col + 8) * 17 + r * col * 7) % palette.length);
      const baseHex = palette[hash];

      const bx = x + mortar * 0.5;
      const by = y + mortar * 0.5;
      const bw = colW - mortar;
      const bh = rowH - mortar;

      // Main brick body gradient
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, baseHex);
      grad.addColorStop(1, '#7d3b24');
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);

      // Top & left warm sunlit bevel edge
      ctx.fillStyle = 'rgba(255, 228, 196, 0.28)';
      ctx.fillRect(bx, by, bw, 2.2);
      ctx.fillRect(bx, by, 2.2, bh);

      // Bottom & right recessed shadow edge
      ctx.fillStyle = 'rgba(42, 16, 8, 0.36)';
      ctx.fillRect(bx, by + bh - 2.4, bw, 2.4);
      ctx.fillRect(bx + bw - 2.4, by, 2.4, bh);

      // Subtle stone grain speckle inside each brick
      ctx.fillStyle = (r + col) % 2 === 0 ? 'rgba(255, 240, 215, 0.06)' : 'rgba(30, 12, 5, 0.07)';
      ctx.fillRect(bx + 5, by + 4, bw - 10, bh * 0.45);
    }
  }

  // Ornamental horizontal carved limestone belt course every 8 rows
  for (const bandY of [0, 256]) {
    ctx.fillStyle = '#e5cfaf';
    ctx.fillRect(0, bandY, 512, 8);
    ctx.fillStyle = 'rgba(90, 50, 24, 0.45)';
    ctx.fillRect(0, bandY + 7, 512, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 18. Seamless Carved Limestone Ashlar Block Texture for Bell Towers & Buttresses
export function createStoneAshlarTexture(repeatX = 4, repeatY = 4) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#bfa37c';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 512 / cols;
  const shades = ['#ead5b7', '#dfc6a2', '#e7d0b0', '#d8be98', '#efe0c6'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const y = r * rowH;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      if (x + colW <= 0 || x >= 512) continue;
      const shade = shades[Math.abs(r * 13 + (col + 4) * 7) % shades.length];
      ctx.fillStyle = shade;
      ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

      ctx.strokeStyle = 'rgba(255, 250, 238, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, colW - 8, rowH - 8);

      ctx.fillStyle = 'rgba(72, 48, 24, 0.25)';
      ctx.fillRect(x + 2, y + rowH - 4, colW - 4, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 19. Illuminated Ornate Roman-Numeral Cathedral Bell Tower Clock Texture
export function createBellTowerClockTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);

  // Outer gilded bezel ring
  ctx.beginPath();
  ctx.arc(cx, cy, 244, 0, Math.PI * 2);
  ctx.fillStyle = '#3a1d0c';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#f3c662';
  ctx.stroke();

  // Warm ivory & gold backlit dial face
  const dialGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 224);
  dialGrad.addColorStop(0, '#fffdf4');
  dialGrad.addColorStop(0.7, '#f8e6bd');
  dialGrad.addColorStop(1, '#d7b06a');
  ctx.beginPath();
  ctx.arc(cx, cy, 226, 0, Math.PI * 2);
  ctx.fillStyle = dialGrad;
  ctx.fill();

  // Inner royal blue & gold filigree ring
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#8c5818';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.fillStyle = '#1d325e';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#f0c05a';
  ctx.stroke();

  // 8-point golden star inside clock center
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -72);
    ctx.lineTo(12, -18);
    ctx.lineTo(-12, -18);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#ffd978' : '#d69e3a';
    ctx.fill();
    ctx.restore();
  }

  // 60 minute tick marks + 12 Roman numerals
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 60; i++) {
    const ang = (i * Math.PI) / 30 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r1 = isHour ? 204 : 212;
    const r2 = 220;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
    ctx.lineWidth = isHour ? 5 : 2;
    ctx.strokeStyle = '#3b1e0a';
    ctx.stroke();
  }

  for (let h = 0; h < 12; h++) {
    const ang = (h * Math.PI) / 6 - Math.PI / 2;
    const rx = cx + Math.cos(ang) * 180;
    const ry = cy + Math.sin(ang) * 180;
    ctx.fillStyle = '#2d1406';
    ctx.font = '800 30px "Cinzel", Georgia, serif';
    ctx.fillText(numerals[h], rx, ry);
  }

  // Central golden boss pin (3D hour & minute hands rotate dynamically in cathedral.js)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd873';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#3b1e0a';
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// 20. Parish Community Hall Gable Sign ("NHÀ SINH HOẠT GIÁO XỨ — BỨC TƯỜNG VIỆC TỐT")
export function createCommunityHallSignTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 1024, 256);

  // Warm deep emerald-forest & royal mahogany lacquer board
  const bg = ctx.createLinearGradient(0, 12, 1024, 244);
  bg.addColorStop(0, '#163024');
  bg.addColorStop(0.22, '#1f4433');
  bg.addColorStop(0.5, '#26533e');
  bg.addColorStop(0.78, '#1f4433');
  bg.addColorStop(1, '#163024');

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(16, 16, 992, 224, 34);
  ctx.fill();

  // Warm radial golden glow
  const glow = ctx.createRadialGradient(512, 128, 24, 512, 128, 460);
  glow.addColorStop(0, 'rgba(255, 230, 145, 0.25)');
  glow.addColorStop(1, 'rgba(255, 190, 70, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(16, 16, 992, 224, 34);
  ctx.fill();

  // Ornate double gold frame
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#f5cb6c';
  ctx.beginPath();
  ctx.roundRect(22, 22, 980, 212, 28);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(255, 243, 198, 0.78)';
  ctx.beginPath();
  ctx.roundRect(34, 34, 956, 188, 22);
  ctx.stroke();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  ctx.fillStyle = '#fff6d1';
  ctx.font = '800 44px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('✟ NHÀ SINH HOẠT GIÁO XỨ ✟', 512, 98);

  ctx.fillStyle = '#ffd97d';
  ctx.font = '700 26px "Be Vietnam Pro", sans-serif';
  ctx.fillText('🌱 BỨC TƯỜNG VIỆC TỐT • LAN TỎA YÊU THƯƠNG 🌱', 512, 166);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

// 21. Interior Wall Header Banner for the Good Deeds Wall ("BỨC TƯỜNG VIỆC TỐT")
export function createCommunityWallBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 150;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.scale(1536 / 2048, 150 / 200);

  const bg = ctx.createLinearGradient(0, 0, 2048, 0);
  bg.addColorStop(0, '#3a1a0e');
  bg.addColorStop(0.5, '#592715');
  bg.addColorStop(1, '#3a1a0e');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(12, 10, 2024, 180, 26);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f2c464';
  ctx.beginPath();
  ctx.roundRect(20, 18, 2008, 164, 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff4c8';
  ctx.font = '800 44px "Be Vietnam Pro", "Cinzel", serif';
  ctx.fillText('🌱 BỨC TƯỜNG VIỆC TỐT — GƯƠNG SÁNG GIÁO XỨ 🌱', 1024, 70, 1940);

  ctx.fillStyle = '#ffd984';
  ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    '👆 BẤM TRỰC TIẾP VÀO TƯỜNG HOẶC KHUNG ẢNH ĐỂ ĐĂNG ẢNH VIỆC TỐT + CÂU CHUYỆN NGẮN',
    1024,
    136,
    1940
  );
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

// 21B. Prominent Click-to-Share CTA Plaque for the Good Deeds Wall ("BẤM VÀO TƯỜNG ĐỂ ĐĂNG ẢNH")
export function createCommunityWallShareCtaTexture() {
  const c = document.createElement('canvas');
  c.width = 1440;
  c.height = 150;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.scale(1440 / 1920, 150 / 200);

  const bg = ctx.createLinearGradient(0, 0, 1920, 0);
  bg.addColorStop(0, '#0f3d26');
  bg.addColorStop(0.5, '#1b6b42');
  bg.addColorStop(1, '#0f3d26');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(12, 10, 1896, 180, 28);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffd86b';
  ctx.beginPath();
  ctx.roundRect(20, 18, 1880, 164, 22);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(182, 255, 212, 0.75)';
  ctx.beginPath();
  ctx.roundRect(30, 28, 1860, 144, 16);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 42px "Be Vietnam Pro", sans-serif';
  ctx.fillText('➕ BẤM VÀO TƯỜNG ĐỂ ĐĂNG ẢNH & CÂU CHUYỆN VIỆC TỐT', 960, 70, 1800);

  ctx.fillStyle = '#d8ffe8';
  ctx.font = '600 27px "Be Vietnam Pro", sans-serif';
  ctx.fillText(
    'Mỗi IP gửi 1 câu chuyện đẹp (≤ 200 ký tự) • Hiển thị trên tường sau khi Admin duyệt',
    960,
    136,
    1800
  );
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function wrapMultiLinesCanvas(ctx, text, maxWidth, maxLines = 4) {
  const raw = String(text || '').replace(/\s+/g, ' ').trim();
  if (!raw) return [];
  const words = raw.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i)].filter(Boolean).join(' ');
        lines.push(clampCanvasText(ctx, rest, maxWidth));
        return lines;
      }
      if (!current) {
        lines.push(clampCanvasText(ctx, word, maxWidth));
      } else {
        lines.push(current);
        current = word;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(clampCanvasText(ctx, current, maxWidth));
  }
  return lines;
}

function drawFittedPhotoOnCanvas(ctx, img, x, y, w, h, radius = 16) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;

  ctx.save();
  drawRoundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  // 1. Subtle darkened cover backdrop so any aspect ratio looks rich without stark bars
  const coverScale = Math.max(w / iw, h / ih);
  const csw = w / coverScale;
  const csh = h / coverScale;
  const csx = Math.max(0, (iw - csw) * 0.5);
  const csy = Math.max(0, (ih - csh) * 0.5);
  ctx.globalAlpha = 0.26;
  ctx.drawImage(img, csx, csy, csw, csh, x, y, w, h);

  ctx.fillStyle = 'rgba(14, 7, 3, 0.52)';
  ctx.fillRect(x, y, w, h);

  // 2. Crisp uncropped full photo (contain-fit with 1:1 pixel aspect ratio so text/faces never squash or clip)
  ctx.globalAlpha = 1;
  const containScale = Math.min(w / iw, h / ih);
  const dw = iw * containScale;
  const dh = ih * containScale;
  const dx = x + (w - dw) * 0.5;
  const dy = y + (h - dh) * 0.5;
  ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);

  ctx.restore();
}

// 22. Dynamic 3D Framed Good Deed Photo + Short Story Renderer (1400x600 design space scaled cleanly to 1050x450 HD matching 3.36m x 1.44m 1:1)
export function renderGoodDeedWallFrameCanvas(
  canvas,
  { item = null, slotIndex = 0, loadedImg = null } = {}
) {
  const W = 1400;
  const H = 600;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);

  // Warm parchment & dark walnut gallery frame background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a160c');
  bg.addColorStop(0.5, '#1f1008');
  bg.addColorStop(1, '#160a05');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer & inner gilded borders
  ctx.strokeStyle = '#eab957';
  ctx.lineWidth = 8;
  drawRoundRectPath(ctx, 10, 10, W - 20, H - 20, 20);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 232, 168, 0.52)';
  ctx.lineWidth = 2.5;
  drawRoundRectPath(ctx, 20, 20, W - 40, H - 40, 14);
  ctx.stroke();

  if (!item) {
    // Empty inviting frame placeholder in true 1400x600 (2.333:1) proportions
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.5, 24, W * 0.5, H * 0.5, 520);
    glow.addColorStop(0, 'rgba(110, 210, 145, 0.16)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(24, 24, W - 48, H - 48);

    // Left badge box
    const lx = 36;
    const ly = 36;
    const lw = 470;
    const lh = H - 72;
    drawRoundRectPath(ctx, lx, ly, lw, lh, 16);
    ctx.fillStyle = 'rgba(255, 240, 205, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 203, 108, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const lcx = lx + lw * 0.5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 84px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#ffe59e';
    ctx.fillText('🌱', lcx, 175);

    ctx.font = '800 32px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#ffe59c';
    ctx.fillText(`GÓC VIỆC TỐT #${slotIndex + 1}`, lcx, 295);

    ctx.font = '600 22px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#dfc192';
    ctx.fillText('Chia sẻ bức ảnh làm việc tốt', lcx, 355);
    ctx.fillText('& câu chuyện ngắn lan tỏa yêu thương', lcx, 390);

    // Right invitation & CTA area
    const rcx = 530 + (W - 566) * 0.5;
    ctx.font = '800 30px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fff1c8';
    ctx.fillText('MỖI NGƯỜI DÂN ĐÓNG GÓP 1 CÂU CHUYỆN ĐẸP', rcx, 165);

    ctx.font = '500 24px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#e0be8b';
    ctx.fillText('Tải lên 1 tấm ảnh việc tốt kèm câu chuyện ngắn (≤ 200 ký tự).', rcx, 235);
    ctx.fillText('Sau khi Admin duyệt, ảnh & câu chuyện sẽ hiển thị', rcx, 275);
    ctx.fillText('trang trọng và sắc nét ngay trên bức tường này.', rcx, 315);

    // Bottom CTA pill on right side
    const btnW = 700;
    const btnH = 74;
    const btnX = rcx - btnW * 0.5;
    const btnY = 398;
    drawRoundRectPath(ctx, btnX, btnY, btnW, btnH, 37);
    ctx.fillStyle = 'rgba(36, 152, 88, 0.54)';
    ctx.fill();
    ctx.strokeStyle = '#92ffbe';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px "Be Vietnam Pro", sans-serif';
    ctx.fillText('➕ BẤM VÀO ĐÂY ĐỂ ĐĂNG ẢNH VIỆC TỐT', rcx, btnY + btnH * 0.5);
    ctx.restore();
    return;
  }

  // 1. Left High-Resolution Photo Region (868 x 536 -> 16:10 wide landscape, uncropped & sharp)
  const px = 30;
  const py = 32;
  const pw = 868;
  const ph = H - 64;

  drawRoundRectPath(ctx, px, py, pw, ph, 16);
  ctx.fillStyle = '#100703';
  ctx.fill();

  if (loadedImg && (loadedImg.complete || loadedImg.naturalWidth > 0)) {
    try {
      drawFittedPhotoOnCanvas(ctx, loadedImg, px, py, pw, ph, 16);
    } catch (_e) {}
  } else {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd984';
    ctx.font = '700 58px "Be Vietnam Pro", sans-serif';
    ctx.fillText('🖼️', px + pw / 2, py + ph / 2 - 22);
    ctx.fillStyle = '#e4c493';
    ctx.font = '600 24px "Be Vietnam Pro", sans-serif';
    ctx.fillText('Đang tải ảnh việc tốt...', px + pw / 2, py + ph / 2 + 34);
    ctx.restore();
  }

  // Golden inner bezel around photo
  drawRoundRectPath(ctx, px, py, pw, ph, 16);
  ctx.strokeStyle = '#f2c464';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 2. Right Author & Story Plaque Region (x = 920 .. 1370, w = 450, h = 536)
  const rx = 920;
  const ry = 32;
  const rw = W - rx - 30;
  const rh = H - 64;

  drawRoundRectPath(ctx, rx, ry, rw, rh, 16);
  ctx.fillStyle = 'rgba(255, 240, 208, 0.05)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 196, 100, 0.36)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const padX = rx + 24;
  const innerW = rw - 48;

  // Badge label
  ctx.font = '700 17px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#98f5be';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌟 GƯƠNG SÁNG VIỆC TỐT', padX, ry + 36);

  // Author Name
  ctx.font = '800 29px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#ffe59c';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    clampCanvasText(ctx, `🌱 ${item.authorName || 'Giáo dân'}`, innerW),
    padX,
    ry + 78
  );

  // Relative Time
  const timeStr = formatRelativePlaqueTime(item) || 'Đã duyệt lên tường';
  ctx.font = '600 18.5px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#d8b786';
  ctx.fillText(timeStr, padX, ry + 114);

  // Subtle gold divider line
  ctx.strokeStyle = 'rgba(245, 200, 106, 0.32)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(padX, ry + 138);
  ctx.lineTo(rx + rw - 24, ry + 138);
  ctx.stroke();

  // 3. Story Paragraph (up to 7 lines, large crisp font)
  const storyRaw = String(item.story || '').trim() || 'Lan tỏa yêu thương trong giáo xứ.';
  ctx.font = 'italic 500 23.5px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#fff5e0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const lines = wrapMultiLinesCanvas(ctx, `“${storyRaw}”`, innerW, 7);
  let lineY = ry + 158;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], padX, lineY);
    lineY += 35;
  }

  // 4. Footer CTA Strip inside right plaque
  const ctaH = 50;
  const ctaY = ry + rh - ctaH - 18;
  drawRoundRectPath(ctx, padX, ctaY, innerW, ctaH, 25);
  ctx.fillStyle = 'rgba(242, 196, 100, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 136, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffe59e';
  ctx.font = '700 18.5px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🔍 Bấm xem ảnh lớn & chia sẻ', rx + rw / 2, ctaY + ctaH / 2);
  ctx.restore();
}

export function createGoodDeedWallFrameTexture(slotIndex = 0) {
  const c = document.createElement('canvas');
  c.width = 1050;
  c.height = 450;
  renderGoodDeedWallFrameCanvas(c, { item: null, slotIndex });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas: c, texture: tex };
}



