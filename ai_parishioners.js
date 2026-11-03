// ============================================================================
// AUTONOMOUS 3D AI PARISHIONER DIRECTOR (ai_parishioners.js)
// ============================================================================
// Gives AI parishioners lifelike free-roam navigation, actions, and social
// interaction inside the 3D Grand Gothic Basilica:
//   - Obstacle-free waypoint walking along the Central Carpet, 4 Pew Blocks,
//     Crossing Dome Plaza, Transept Shrines & Outer Side Promenades
//   - Walking up to 4 Votive Candle Stands (Sanctuary + Marian & St. Joseph Chapels)
//   - Kneeling on 12 Altar Rail velvet cushions, clasping hands & praying
//   - Sitting across 336 pews, visiting Đền Đức Mẹ & Đền Thánh Giuse, admiring
//     Rose Windows, Pipe Organ & 3D Honor Boards
//   - Dynamic visitor arrivals & departures through the Grand Narthex Portals
//   - 28 diverse character silhouettes (6 body shapes, 24 outfits, 12 hairstyles,
//     5 sacred accessories)
// ============================================================================

const AI_PROFILES = [
  { id: 'bot_maria_lan',      nickname: 'Maria Ngọc Lan',      gender: 'female', outfitId: 0,  bodyType: 'tall_slim', hairId: 0, accessoryId: 2, speed: 1.66, trait: 'devout' },
  { id: 'bot_giuse_minh',     nickname: 'Giuse Văn Minh',      gender: 'male',   outfitId: 2,  bodyType: 'balanced',  hairId: 0, accessoryId: 0, speed: 1.80, trait: 'warm' },
  { id: 'bot_teresa_ha',      nickname: 'Têrêsa Thu Hà',       gender: 'female', outfitId: 2,  bodyType: 'balanced',  hairId: 5, accessoryId: 2, speed: 1.58, trait: 'contemplative' },
  { id: 'bot_phaolo_hung',    nickname: 'Phaolô Quốc Hùng',    gender: 'male',   outfitId: 0,  bodyType: 'athletic',  hairId: 1, accessoryId: 1, speed: 1.84, trait: 'pilgrim' },
  { id: 'bot_anna_thao',      nickname: 'Anna Phương Thảo',    gender: 'female', outfitId: 1,  bodyType: 'petite',    hairId: 1, accessoryId: 3, speed: 1.64, trait: 'warm' },
  { id: 'bot_phero_tuan',     nickname: 'Phêrô Anh Tuấn',      gender: 'male',   outfitId: 4,  bodyType: 'tall_slim', hairId: 4, accessoryId: 2, speed: 1.78, trait: 'devout' },
  { id: 'bot_catarina_vy',    nickname: 'Catarina Thảo Vy',    gender: 'female', outfitId: 5,  bodyType: 'tall_slim', hairId: 2, accessoryId: 0, speed: 1.62, trait: 'pilgrim' },
  { id: 'bot_gioan_khoa',     nickname: 'Gioan Đăng Khoa',     gender: 'male',   outfitId: 8,  bodyType: 'balanced',  hairId: 3, accessoryId: 3, speed: 1.88, trait: 'warm' },
  { id: 'bot_maria_huong',    nickname: 'Bà Maria Thanh Hương',gender: 'female', outfitId: 4,  bodyType: 'elder',     hairId: 0, accessoryId: 4, speed: 1.38, trait: 'devout' },
  { id: 'bot_anton_nam',      nickname: 'Ông Antôn Hoàng Nam', gender: 'male',   outfitId: 5,  bodyType: 'elder',     hairId: 0, accessoryId: 1, speed: 1.42, trait: 'contemplative' },
  { id: 'bot_cecilia_linh',   nickname: 'Cêcilia Mỹ Linh',     gender: 'female', outfitId: 8,  bodyType: 'balanced',  hairId: 4, accessoryId: 2, speed: 1.70, trait: 'warm' },
  { id: 'bot_daminh_duc',     nickname: 'Đaminh Minh Đức',     gender: 'male',   outfitId: 7,  bodyType: 'balanced',  hairId: 5, accessoryId: 0, speed: 1.74, trait: 'pilgrim' },
  { id: 'bot_monica_ngoc',    nickname: 'Mônica Bích Ngọc',    gender: 'female', outfitId: 7,  bodyType: 'petite',    hairId: 1, accessoryId: 3, speed: 1.60, trait: 'devout' },
  { id: 'bot_phanxico_kiet',  nickname: 'Phanxicô Tuấn Kiệt',  gender: 'male',   outfitId: 6,  bodyType: 'athletic',  hairId: 2, accessoryId: 0, speed: 1.86, trait: 'warm' },
  { id: 'bot_rosa_nhung',     nickname: 'Bé Rosa Hồng Nhung',  gender: 'female', outfitId: 11, bodyType: 'youth',     hairId: 3, accessoryId: 0, speed: 1.72, trait: 'warm' },
  { id: 'bot_leo_bao',        nickname: 'Bé Lêô Gia Bảo',      gender: 'male',   outfitId: 11, bodyType: 'youth',     hairId: 2, accessoryId: 0, speed: 1.75, trait: 'pilgrim' },
  { id: 'bot_elisabet_linh',  nickname: 'Êlisabét Khánh Linh', gender: 'female', outfitId: 6,  bodyType: 'balanced',  hairId: 2, accessoryId: 1, speed: 1.63, trait: 'warm' },
  { id: 'bot_augustino_quan', nickname: 'Augustinô Minh Quân', gender: 'male',   outfitId: 3,  bodyType: 'tall_slim', hairId: 1, accessoryId: 2, speed: 1.82, trait: 'devout' },
  { id: 'bot_agnes_mai',      nickname: 'Anê Tuyết Mai',       gender: 'female', outfitId: 3,  bodyType: 'petite',    hairId: 4, accessoryId: 4, speed: 1.59, trait: 'contemplative' },
  { id: 'bot_luca_khang',     nickname: 'Luca Bảo Khang',      gender: 'male',   outfitId: 1,  bodyType: 'balanced',  hairId: 0, accessoryId: 1, speed: 1.79, trait: 'warm' },
  { id: 'bot_marta_yen',      nickname: 'Mácta Hải Yến',       gender: 'female', outfitId: 9,  bodyType: 'athletic',  hairId: 0, accessoryId: 3, speed: 1.64, trait: 'devout' },
  { id: 'bot_mattheu_phuc',   nickname: 'Mátthêu Hồng Phúc',   gender: 'male',   outfitId: 9,  bodyType: 'balanced',  hairId: 3, accessoryId: 2, speed: 1.77, trait: 'pilgrim' },
  { id: 'bot_clara_anh',      nickname: 'Clara Minh Ánh',      gender: 'female', outfitId: 10, bodyType: 'tall_slim', hairId: 1, accessoryId: 3, speed: 1.65, trait: 'devout' },
  { id: 'bot_vinhson_tai',    nickname: 'Vinh Sơn Đức Tài',    gender: 'male',   outfitId: 10, bodyType: 'athletic',  hairId: 4, accessoryId: 4, speed: 1.81, trait: 'contemplative' },
  { id: 'bot_lucia_truc',     nickname: 'Lucia Thanh Trúc',    gender: 'female', outfitId: 1,  bodyType: 'youth',     hairId: 3, accessoryId: 2, speed: 1.69, trait: 'warm' },
  { id: 'bot_ toma_hieu',     nickname: 'Tôma Trung Hiếu',     gender: 'male',   outfitId: 2,  bodyType: 'tall_slim', hairId: 1, accessoryId: 1, speed: 1.83, trait: 'pilgrim' },
  { id: 'bot_madalena_thuy',  nickname: 'Mađalêna Thu Thủy',   gender: 'female', outfitId: 2,  bodyType: 'elder',     hairId: 5, accessoryId: 4, speed: 1.40, trait: 'devout' },
  { id: 'bot_benedicto_hoa',  nickname: 'Bênêđictô Thái Hòa',  gender: 'male',   outfitId: 0,  bodyType: 'balanced',  hairId: 2, accessoryId: 2, speed: 1.76, trait: 'warm' }
].map((p) => ({ ...p, id: p.id.trim().replace(/\s+/g, '_') }));

// 12 Altar rail cushions (slots 3..14) matching public/js/cathedral.js
const ALTAR_KNEEL_SLOTS = [
  { slotIndex: 3,  x: -0.95, y: 0.33, z: -7.31 },
  { slotIndex: 4,  x: 0.95,  y: 0.33, z: -7.31 },
  { slotIndex: 5,  x: -2.05, y: 0.33, z: -7.31 },
  { slotIndex: 6,  x: 2.05,  y: 0.33, z: -7.31 },
  { slotIndex: 7,  x: -3.15, y: 0.33, z: -7.31 },
  { slotIndex: 8,  x: 3.15,  y: 0.33, z: -7.31 },
  { slotIndex: 9,  x: -4.25, y: 0.33, z: -7.31 },
  { slotIndex: 10, x: 4.25,  y: 0.33, z: -7.31 },
  { slotIndex: 11, x: -5.35, y: 0.33, z: -7.31 },
  { slotIndex: 12, x: 5.35,  y: 0.33, z: -7.31 },
  { slotIndex: 13, x: -6.45, y: 0.33, z: -7.31 },
  { slotIndex: 14, x: 6.45,  y: 0.33, z: -7.31 }
];

const CHAT_ENTRANCE_LINES = [
  'Xin chào cộng đoàn, chúc mọi người giờ cầu nguyện thật bình an 🙏',
  'Bước vào Đại Thánh Đường nghe tiếng Thánh Ca vang dưới mái vòm thấy tâm hồn nhẹ nhàng hẳn ✨',
  'Chào cả nhà nhé, chúc mọi người và gia đình luôn mạnh khỏe, bình an ⛪',
  'Lạy Chúa, con xin dâng ngày hôm nay trong tay Chúa yêu thương 🙏',
  'Mừng được cùng mọi người quy tụ nơi ngôi thánh đường rộng lớn và bình yên này ✨',
  'Xin Chúa chúc lành cho tất cả anh chị em đang hiện diện nơi đây 🙏'
];

const CHAT_PRAYER_LINES = [
  'Lạy Chúa, xin ban bình an và sức khỏe cho ông bà cha mẹ chúng con 🙏',
  'Tạ ơn Chúa vì muôn hồng ân Ngài vẫn thương ban cho gia đình con mỗi ngày.',
  'Xin Chúa nâng đỡ những ai đang mỏi mệt, lo âu tìm lại được niềm vui và hy vọng.',
  'Cầu mong mọi gia đình luôn thuận hòa, yêu thương và bình an trong Chúa ✨',
  'Lạy Chúa Giêsu, con tín thác vào Chúa 🙏',
  'Xin phó thác công việc và học tập của tuần này trong bàn tay quan phòng của Chúa.',
  'Nguyện xin Đức Mẹ Maria và Thánh Cả Giuse luôn che chở, dẫn dắt gia đình chúng con 🙏',
  'Ngồi tĩnh lặng dưới mái vòm Cung Thánh một lát thấy lòng thanh thản biết bao.',
  'Xin cầu nguyện cho những người bệnh tật sớm được ơn chữa lành và bình phục 🙏',
  'Tạ ơn Chúa cho con một ngày bình an đi về ⛪'
];

const CHAT_ADMIRE_LINES = [
  'Mái vòm trung tâm và cửa kính hoa hồng chiếu nắng xuống Cung Thánh uy nghi đẹp quá ✨',
  'Tiếng Đại Phong Cầm và Thánh Ca vang lên trong thánh đường trang nghiêm thật 🎵',
  'Ghé qua Đền Đức Mẹ và Đền Thánh Giuse thắp nén hương lòng thấy ấm áp lạ thường 🕯️',
  'Không gian Đại Thánh Đường rộng rãi, thoáng đãng và bình yên quá 🙏',
  'Mỗi lần ghé Nhà Thờ Bình An nghe tiếng chuông ngân là thấy vơi hết mệt mỏi.',
  'Nhìn Bảng Vàng Công Ích ngay quảng trường trung tâm thấy ấm lòng vì sự sẻ chia của cộng đoàn 💛',
  'Hang Đá Bêlem bên ngoài sân nhà thờ trang trí đèn nháy lung linh và ấm áp quá 🌟✨',
  'Đứng trước Hang Đá Bêlem ngắm Chúa Hài Đồng, Đức Mẹ và Thánh Giuse thấy bình an lạ thường 🙏🌟'
];

const CANDLE_PRAYER_NOTES = [
  'Cầu bình an và sức khỏe cho ba mẹ cùng cả gia đình',
  'Xin ơn bình an trong tâm hồn và vững tin giữa mọi thử thách',
  'Cầu cho công việc thuận lợi, gia đạo luôn êm ấm yêu thương',
  'Tạ ơn Chúa, Đức Mẹ Maria và Thánh Giuse vì muôn ơn lành trong thời gian qua',
  'Xin cầu cho ông bà nội ngoại luôn mạnh khỏe, sống lâu bên con cháu',
  'Cầu nguyện cho những người đang đau yếu sớm được bình phục',
  'Xin Chúa soi sáng và đồng hành cùng con trên chặng đường sắp tới',
  'Cầu cho thế giới và mọi người xung quanh luôn sống trong hòa bình, nhân ái',
  'Xin dâng lời cầu cho các bạn trẻ luôn giữ vững niềm vui và đức tin',
  'Nguyện xin bình an đến với tất cả những ai ghé thăm ngôi nhà thờ này'
];

const CHAT_FAREWELL_LINES = [
  'Tạ ơn Chúa, mình xin phép ra về trước nhé. Chúc mọi người ở lại cầu nguyện bình an 🙏',
  'Mình về nghỉ ngơi đây, chúc cả nhà một ngày tràn đầy hồng ân Chúa nhé ✨',
  'Xin chào tạm biệt cộng đoàn, hẹn gặp lại mọi người ở giờ lễ tới ⛪🙏'
];

function randBetween(min, max) {
  return min + Math.random() * (max - min);
}

function randInt(min, max) {
  return Math.floor(randBetween(min, max + 1));
}

function pickAntiRepeat(list, recentSet, maxRecent = 5) {
  if (!Array.isArray(list) || list.length === 0) return '';
  const candidates = list.filter((item) => !recentSet.has(item));
  const pool = candidates.length > 0 ? candidates : list;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  recentSet.add(chosen);
  if (recentSet.size > maxRecent) {
    const first = recentSet.values().next().value;
    recentSet.delete(first);
  }
  return chosen;
}

// Matches public/js/cathedral.js 5-step Sanctuary terrace elevation
function getFloorElevationAt(x, z) {
  if (z >= -7.20) return 0;
  if (z >= -7.60) return ((-7.20 - z) / 0.40) * 0.21;
  if (z >= -8.00) return 0.21 + ((-7.60 - z) / 0.40) * 0.21;
  if (z >= -8.40) return 0.42 + ((-8.00 - z) / 0.40) * 0.21;
  if (z >= -8.80) return 0.63 + ((-8.40 - z) / 0.40) * 0.21;
  if (z >= -9.20) return 0.84 + ((-8.80 - z) / 0.40) * 0.21;
  return 1.05;
}

// Matches public/js/cathedral.js 336 seats (14 rows × 24 seats across 4 blocks)
function computePewSeatWorldCoords(seatIdx) {
  const numRows = 14;
  const firstRowZ = 2.20;
  const rowSpacing = 1.55;
  const clamped = Math.abs(Number(seatIdx) || 0) % (numRows * 24);
  const row = Math.floor(clamped / 24);
  const rem = clamped % 24;
  const rz = firstRowZ + row * rowSpacing;

  let side = -1;
  let block = 'inner';
  let col = 0;
  let sx = -2.0;
  let aisleX = -0.68;

  if (rem < 7) {
    side = -1;
    block = 'inner';
    col = rem;
    sx = -(2.00 + col * 0.50);
    aisleX = -0.68;
  } else if (rem < 14) {
    side = 1;
    block = 'inner';
    col = rem - 7;
    sx = 2.00 + col * 0.50;
    aisleX = 0.68;
  } else if (rem < 19) {
    side = -1;
    block = 'outer';
    col = rem - 14;
    sx = -(7.95 + col * 0.60);
    // Route outer pew blocks via the pillar-free Outer Promenade (x = -11.68)
    aisleX = -11.68;
  } else {
    side = 1;
    block = 'outer';
    col = rem - 19;
    sx = 7.95 + col * 0.60;
    aisleX = 11.68;
  }

  return {
    seatIndex: clamped,
    row,
    col,
    side,
    block,
    aisleX,
    x: sx,
    y: 0,
    z: rz - 0.05,
    walkwayZ: rz - 0.75
  };
}

function createAiParishionerDirector({
  io,
  state,
  totalCandles = 72,
  serializePlayer,
  broadcastOnlineStats,
  pushRecentEvent,
  saveWebChatMessage,
  queuePublicMoveBroadcast
}) {
  const botControllers = new Map(); // playerId -> internal AI controller state
  const recentPhrases = new Set();
  const recentCandleNotes = new Set();

  let profileRotationCursor = 0;
  let lastGlobalBotChatAt = 0;
  let lastGlobalBotCandleAt = 0;
  let lastGlobalRotationAt = Date.now();
  let lastWelcomeReplyAt = 0;
  let lastSocialReplyAt = 0;
  let lastObservedMassStepKey = '';
  let pendingRotationSpawnTimer = null;

  function hasConnectedViewers() {
    const rooms =
      io && io.sockets && io.sockets.adapter && io.sockets.adapter.rooms;
    const viewerRoom = rooms && rooms.get('cathedral_viewers');
    if (viewerRoom) return viewerRoom.size > 0;
    return Boolean(io && io.engine && io.engine.clientsCount > 0);
  }

  function getOccupiedPewSeats(excludePlayerId = null) {
    const occupied = new Set();
    for (const [pid, p] of state.players.entries()) {
      if (pid === excludePlayerId) continue;
      if (p.pewSeat !== null && p.pewSeat !== undefined) {
        occupied.add(Number(p.pewSeat));
      }
    }
    for (const [pid, ctrl] of botControllers.entries()) {
      if (pid === excludePlayerId) continue;
      if (ctrl.reservedPewSeat !== null && ctrl.reservedPewSeat !== undefined) {
        occupied.add(Number(ctrl.reservedPewSeat));
      }
    }
    return occupied;
  }

  function getOccupiedKneelSlots(excludePlayerId = null) {
    const occupied = new Set();
    for (const [pid, p] of state.players.entries()) {
      if (pid === excludePlayerId) continue;
      if (p.kneelSlot !== null && p.kneelSlot !== undefined) {
        occupied.add(Number(p.kneelSlot));
      }
    }
    for (const [pid, ctrl] of botControllers.entries()) {
      if (pid === excludePlayerId) continue;
      if (ctrl.reservedKneelSlot !== null && ctrl.reservedKneelSlot !== undefined) {
        occupied.add(Number(ctrl.reservedKneelSlot));
      }
    }
    return occupied;
  }

  function pickFreePewSeat(excludePlayerId = null, preferFront = false) {
    const occupied = getOccupiedPewSeats(excludePlayerId);
    const maxRow = preferFront ? 7 : 12;
    const candidates = [];

    for (let row = 0; row <= maxRow; row++) {
      for (let rem = 0; rem < 24; rem++) {
        const isOuter = rem >= 14;
        const col = rem < 7 ? rem : rem < 14 ? rem - 7 : rem < 19 ? rem - 14 : rem - 19;
        if (!isOuter && col > 5) continue;
        const idx = row * 24 + rem;
        if (!occupied.has(idx)) {
          const neighborLeft = col > 0 ? occupied.has(idx - 1) : false;
          const neighborRight = occupied.has(idx + 1);
          const baseW = isOuter ? (preferFront ? 1.2 : 2.0) : 3.2;
          candidates.push({
            idx,
            weight: neighborLeft || neighborRight ? baseW * 0.45 : baseW
          });
        }
      }
    }

    if (candidates.length === 0) {
      for (let i = 0; i < 336; i++) {
        if (!occupied.has(i)) return i;
      }
      return 25;
    }

    const totalW = candidates.reduce((acc, c) => acc + c.weight, 0);
    let r = Math.random() * totalW;
    for (const c of candidates) {
      r -= c.weight;
      if (r <= 0) return c.idx;
    }
    return candidates[0].idx;
  }

  function pickFreeAltarKneelSlot(excludePlayerId = null) {
    const occupied = getOccupiedKneelSlots(excludePlayerId);
    const available = ALTAR_KNEEL_SLOTS.filter((s) => !occupied.has(s.slotIndex));
    if (!available.length) return null;
    return available[Math.floor(Math.random() * available.length)];
  }

  function emitBotMove(bot) {
    if (!hasConnectedViewers()) return;
    const pkt = {
      playerId: bot.playerId,
      x: Number(bot.x.toFixed(3)),
      y: Number(bot.y.toFixed(3)),
      z: Number(bot.z.toFixed(3)),
      rotY: Number(bot.rotY.toFixed(3)),
      pose: bot.pose,
      pewSeat: bot.pewSeat,
      kneelSlot: bot.kneelSlot
    };
    if (typeof queuePublicMoveBroadcast === 'function') {
      queuePublicMoveBroadcast(pkt, { immediate: false });
    } else {
      io.to('cathedral_viewers').emit('church:playerMoved', pkt);
    }
  }

  async function emitBotChat(bot, rawMessage, { force = false } = {}) {
    if (!bot || !state.players.has(bot.playerId)) return;
    const cleanMsg = String(rawMessage || '').trim().slice(0, 220);
    if (!cleanMsg) return;

    const now = Date.now();
    if (!force && now - lastGlobalBotChatAt < 7500) return;
    lastGlobalBotChatAt = now;

    bot.messagesCount = (bot.messagesCount || 0) + 1;

    if (hasConnectedViewers() && typeof saveWebChatMessage === 'function') {
      try {
        const saved = await Promise.resolve(
          saveWebChatMessage({
            playerId: bot.playerId,
            nickname: bot.nickname,
            gender: bot.gender,
            outfitId: bot.outfitId,
            message: cleanMsg,
            msgType: 'chat',
            createdAt: now
          })
        );
        if (saved) {
          io.emit('church:chatMessage', saved);
          if (typeof pushRecentEvent === 'function') {
            pushRecentEvent('chat', `💬 ${bot.nickname} [AI]: "${cleanMsg}"`);
          }
          broadcastOnlineStats({ adminOnly: true });
          return;
        }
      } catch (_e) {}
    }

    if (hasConnectedViewers()) {
      io.emit('church:chatMessage', {
        id: `bot_${now}_${Math.random().toString(36).slice(2, 6)}`,
        playerId: bot.playerId,
        nickname: bot.nickname,
        gender: bot.gender,
        outfitId: bot.outfitId,
        message: cleanMsg,
        msgType: 'chat',
        createdAt: now
      });
      broadcastOnlineStats({ adminOnly: true });
    }
  }

  async function performBotLightCandle(bot, standIndex = 0) {
    if (!bot || !state.players.has(bot.playerId)) return;
    const now = Date.now();
    lastGlobalBotCandleAt = now;

    // 4 physical votive stands × 18 candles = 72 candles:
    // 0: Left Sanctuary (0..17), 1: Right Sanctuary (18..35),
    // 2: Marian Chapel (36..53), 3: St. Joseph Chapel (54..71)
    const perStand = 18;
    const clampedStand = Math.max(0, Math.min(3, Number(standIndex) || 0));
    const baseOffset = (clampedStand * perStand) % totalCandles;
    let chosenIdx = baseOffset + (state.nextCandleCursor % perStand);
    for (let offset = 0; offset < perStand; offset++) {
      const idx = baseOffset + ((state.nextCandleCursor + offset) % perStand);
      if (!state.candles[idx]) {
        chosenIdx = idx;
        break;
      }
    }
    state.nextCandleCursor = (state.nextCandleCursor + 1) % totalCandles;
    state.totalCandlesLit += 1;
    bot.candlesLitCount = (bot.candlesLitCount || 0) + 1;
    bot.holdingCandle = true;

    setTimeout(() => {
      const cur = state.players.get(bot.playerId);
      if (cur) cur.holdingCandle = false;
    }, 8000);

    const candleObj = {
      index: chosenIdx,
      litBy: bot.nickname,
      playerId: bot.playerId,
      litAt: now
    };
    state.candles[chosenIdx] = candleObj;

    const note = pickAntiRepeat(CANDLE_PRAYER_NOTES, recentCandleNotes, 6);
    const chatNote = `🕯️ Đã thắp nến cầu nguyện: "${note}"`;

    let savedChat = null;
    if (hasConnectedViewers() && typeof saveWebChatMessage === 'function') {
      try {
        savedChat = await Promise.resolve(
          saveWebChatMessage({
            playerId: bot.playerId,
            nickname: bot.nickname,
            gender: bot.gender,
            outfitId: bot.outfitId,
            message: chatNote,
            msgType: 'candle',
            createdAt: now
          })
        );
      } catch (_e) {}
    }

    if (!savedChat) {
      savedChat = {
        id: `bot_candle_${now}`,
        playerId: bot.playerId,
        nickname: bot.nickname,
        gender: bot.gender,
        outfitId: bot.outfitId,
        message: chatNote,
        msgType: 'candle',
        createdAt: now
      };
    }

    io.emit('church:candleLit', {
      candle: candleObj,
      playerId: bot.playerId,
      nickname: bot.nickname,
      gender: bot.gender,
      totalCandlesLit: state.totalCandlesLit,
      chat: savedChat
    });

    if (typeof pushRecentEvent === 'function') {
      pushRecentEvent('candle', `🕯️ ${bot.nickname} [AI] vừa thắp nến cầu nguyện (ô #${chosenIdx + 1})`);
    }
    broadcastOnlineStats({ adminOnly: true });
  }

  // ==========================================================================
  // OBSTACLE-FREE GRAND BASILICA WAYPOINT PLANNER
  // ==========================================================================
  function buildExitToCenterAisleWaypoints(bot, ctrl) {
    const wps = [];
    const laneJitter = ctrl.laneOffset;

    if (bot.pewSeat !== null && bot.pewSeat !== undefined) {
      const seat = computePewSeatWorldCoords(bot.pewSeat);
      bot.pewSeat = null;
      wps.push({ x: bot.x, z: seat.walkwayZ });
      if (seat.block === 'outer') {
        const crossZ = seat.walkwayZ < 12.5 ? -2.8 : 24.4;
        wps.push({ x: seat.aisleX, z: seat.walkwayZ });
        wps.push({ x: seat.aisleX, z: crossZ });
        wps.push({ x: seat.side * (0.64 + laneJitter), z: crossZ });
      } else {
        wps.push({ x: seat.side * (0.64 + laneJitter), z: seat.walkwayZ });
      }
      return wps;
    }

    if (bot.kneelSlot !== null && bot.kneelSlot !== undefined) {
      const sideSign = bot.x < 0 ? -1 : 1;
      bot.kneelSlot = null;
      wps.push({ x: bot.x, z: -6.0 });
      wps.push({ x: sideSign * (0.64 + laneJitter), z: -6.0 });
      return wps;
    }

    // Exterior Courtyard / Hang Đá Bêlem (z > 32.2): re-enter through the Central Portal (x ∈ [-1.2, +1.2])
    if (bot.z > 32.2) {
      const sideSign = bot.x < 0 ? -1 : 1;
      const portalX = sideSign * (0.58 + laneJitter);
      wps.push({ x: portalX, z: 41.2 });
      wps.push({ x: portalX, z: 34.2 });
      wps.push({ x: portalX, z: 30.8 });
      return wps;
    }

    // Transept chapels (|x| > 12.6): return through the wide Crossing Corridor (z = -2.8)
    if (Math.abs(bot.x) > 12.6) {
      const sideSign = bot.x < 0 ? -1 : 1;
      wps.push({ x: bot.x, z: -2.8 });
      wps.push({ x: sideSign * (0.66 + laneJitter), z: -2.8 });
      return wps;
    }

    // Outer side promenade or outer pews (|x| > 6.5): merge via Crossing (-2.8) or Rear Narthex (24.4)
    if (Math.abs(bot.x) > 6.5) {
      const sideSign = bot.x < 0 ? -1 : 1;
      const crossZ = bot.z < 12.5 ? -2.8 : 24.4;
      wps.push({ x: sideSign * 11.68, z: bot.z });
      wps.push({ x: sideSign * 11.68, z: crossZ });
      wps.push({ x: sideSign * (0.66 + laneJitter), z: crossZ });
      return wps;
    }

    // Front Sanctuary / Crossing plaza (z < 1.2)
    if (bot.z < 1.2 && Math.abs(bot.x) > 1.35) {
      const sideSign = bot.x < 0 ? -1 : 1;
      const safeZ = bot.z < -5.2 ? -6.1 : -2.8;
      wps.push({ x: bot.x, z: safeZ });
      wps.push({ x: sideSign * (0.66 + laneJitter), z: safeZ });
      return wps;
    }

    if (Math.abs(bot.x) > 1.35) {
      const sideSign = bot.x < 0 ? -1 : 1;
      wps.push({ x: sideSign * (0.66 + laneJitter), z: bot.z });
    }

    return wps;
  }

  function assignBotTask(bot, ctrl, task) {
    ctrl.reservedPewSeat = null;
    ctrl.reservedKneelSlot = null;
    ctrl.pendingArrivalAction = null;

    const wps = buildExitToCenterAisleWaypoints(bot, ctrl);
    const laneJitter = ctrl.laneOffset;

    if (task.type === 'sit_pew') {
      const seat = computePewSeatWorldCoords(task.seatIndex);
      ctrl.reservedPewSeat = seat.seatIndex;
      if (seat.block === 'outer') {
        const crossZ = seat.walkwayZ < 12.5 ? -2.8 : 24.4;
        wps.push({ x: seat.side * (0.64 + laneJitter), z: crossZ });
        wps.push({ x: seat.aisleX, z: crossZ });
        wps.push({ x: seat.aisleX, z: seat.walkwayZ });
      } else {
        wps.push({ x: seat.side * (0.64 + laneJitter), z: seat.walkwayZ });
      }
      wps.push({ x: seat.x, z: seat.walkwayZ });
      wps.push({ x: seat.x, z: seat.z });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_pew';
      ctrl.pendingArrivalAction = () => {
        ctrl.reservedPewSeat = null;
        const occ = getOccupiedPewSeats(bot.playerId);
        if (occ.has(seat.seatIndex)) {
          ctrl.nextDecisionAt = Date.now() + 800;
          bot.pose = 'standing';
          emitBotMove(bot);
          return;
        }
        bot.pewSeat = seat.seatIndex;
        bot.kneelSlot = null;
        bot.x = seat.x;
        bot.y = 0;
        bot.z = seat.z;
        bot.rotY = Math.PI;
        bot.pose = 'seated';
        ctrl.activity = 'seated_pew';
        ctrl.nextDecisionAt = Date.now() + randBetween(16000, 34000);
        emitBotMove(bot);

        if (!state.mass.active && Math.random() < 0.26) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && bot.pose === 'seated' && !state.mass.active) {
              emitBotChat(bot, pickAntiRepeat(CHAT_PRAYER_LINES, recentPhrases, 7));
            }
          }, randBetween(2500, 6500));
        }
      };
      return;
    }

    if (task.type === 'kneel_altar') {
      const slot = task.slot;
      ctrl.reservedKneelSlot = slot.slotIndex;
      const sideSign = slot.x < 0 ? -1 : 1;
      wps.push({ x: sideSign * (0.64 + laneJitter), z: -6.0 });
      wps.push({ x: slot.x, z: -6.0 });
      wps.push({ x: slot.x, z: slot.z, y: slot.y });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_kneel';
      ctrl.pendingArrivalAction = () => {
        ctrl.reservedKneelSlot = null;
        const occ = getOccupiedKneelSlots(bot.playerId);
        if (occ.has(slot.slotIndex)) {
          ctrl.nextDecisionAt = Date.now() + 800;
          bot.pose = 'standing';
          emitBotMove(bot);
          return;
        }
        bot.kneelSlot = slot.slotIndex;
        bot.pewSeat = null;
        bot.x = slot.x;
        bot.y = slot.y;
        bot.z = slot.z;
        bot.rotY = Math.PI;
        bot.pose = 'kneeling_altar';
        ctrl.activity = 'kneeling_prayer';
        ctrl.nextDecisionAt = Date.now() + randBetween(14000, 27000);
        emitBotMove(bot);

        if (!state.mass.active && Math.random() < 0.40) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && bot.pose === 'kneeling_altar' && !state.mass.active) {
              emitBotChat(bot, pickAntiRepeat(CHAT_PRAYER_LINES, recentPhrases, 7));
            }
          }, randBetween(2200, 5200));
        }
      };
      return;
    }

    if (task.type === 'light_candle') {
      const standIdx = task.standIndex; // 0: Left Sanc, 1: Right Sanc, 2: Marian Chapel, 3: St. Joseph Chapel
      let tx = -5.5;
      let tz = -7.02;
      let faceRot = Math.PI;

      if (standIdx === 0 || standIdx === 1) {
        const side = standIdx === 0 ? -1 : 1;
        tx = side * randBetween(5.15, 6.05);
        tz = -7.02;
        faceRot = Math.PI + (side < 0 ? 0.16 : -0.16);
        wps.push({ x: side * (0.66 + laneJitter), z: -6.1 });
        wps.push({ x: tx, z: -6.1 });
        wps.push({ x: tx, z: tz });
      } else {
        const side = standIdx === 2 ? -1 : 1;
        tx = side * randBetween(14.55, 15.05);
        tz = randBetween(-4.65, -4.15);
        faceRot = side < 0 ? -Math.PI / 2 : Math.PI / 2;
        wps.push({ x: side * (0.66 + laneJitter), z: -2.8 });
        wps.push({ x: tx, z: -2.8 });
        wps.push({ x: tx, z: tz });
      }

      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_candle';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        bot.rotY = faceRot;
        bot.pose = 'praying';
        ctrl.activity = 'lighting_candle';
        ctrl.nextDecisionAt = Date.now() + randBetween(7500, 11500);
        emitBotMove(bot);

        setTimeout(() => {
          if (!state.players.has(bot.playerId)) return;
          performBotLightCandle(bot, standIdx);
        }, 1400);
      };
      return;
    }

    if (task.type === 'visit_shrine') {
      const side = task.side; // -1 = Đền Đức Mẹ Maria, +1 = Đền Thánh Giuse
      const tx = side * randBetween(14.35, 15.15);
      const tz = randBetween(-3.45, -2.15);
      wps.push({ x: side * (0.66 + laneJitter), z: -2.8 });
      wps.push({ x: tx, z: -2.8 });
      wps.push({ x: tx, z: tz });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_shrine';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        bot.rotY = side < 0 ? -Math.PI / 2 : Math.PI / 2;
        bot.pose = 'praying';
        ctrl.activity = 'praying_at_shrine';
        ctrl.nextDecisionAt = Date.now() + randBetween(8500, 15000);
        emitBotMove(bot);

        if (Math.random() < 0.36) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && ctrl.activity === 'praying_at_shrine') {
              emitBotChat(bot, pickAntiRepeat(CHAT_PRAYER_LINES, recentPhrases, 7));
            }
          }, randBetween(1900, 4200));
        }
      };
      return;
    }

    if (task.type === 'admire_board') {
      const side = task.side;
      const tx = side * randBetween(7.85, 8.55);
      const tz = randBetween(-4.65, -4.15);
      wps.push({ x: side * (0.66 + laneJitter), z: -2.8 });
      wps.push({ x: tx, z: -2.8 });
      wps.push({ x: tx, z: tz });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_board';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        const boardX = side * 9.15;
        const boardZ = -5.85;
        bot.rotY = Math.atan2(boardX - bot.x, boardZ - bot.z);
        bot.pose = 'standing';
        ctrl.activity = 'admiring_board';
        ctrl.nextDecisionAt = Date.now() + randBetween(7000, 12500);
        emitBotMove(bot);

        if (Math.random() < 0.35) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && ctrl.activity === 'admiring_board') {
              emitBotChat(bot, pickAntiRepeat(CHAT_ADMIRE_LINES, recentPhrases, 6));
            }
          }, randBetween(1800, 3800));
        }
      };
      return;
    }

    if (task.type === 'stroll_side_aisle') {
      const side = task.side;
      const entryZ = bot.z < 12.5 ? -2.8 : 24.4;
      const targetZ = randBetween(2.5, 22.0);
      wps.push({ x: side * (0.66 + laneJitter), z: entryZ });
      wps.push({ x: side * 11.68, z: entryZ });
      wps.push({ x: side * 11.68, z: targetZ });
      ctrl.waypoints = wps;
      ctrl.activity = 'strolling_aisle';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        bot.rotY = Math.PI + (side < 0 ? -0.45 : 0.45);
        bot.pose = Math.random() < 0.45 ? 'praying' : 'standing';
        ctrl.activity = 'admiring_aisle';
        ctrl.nextDecisionAt = Date.now() + randBetween(6500, 12000);
        emitBotMove(bot);

        if (Math.random() < 0.32) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && ctrl.activity === 'admiring_aisle') {
              emitBotChat(bot, pickAntiRepeat(CHAT_ADMIRE_LINES, recentPhrases, 6));
            }
          }, randBetween(1600, 3600));
        }
      };
      return;
    }

    if (task.type === 'pray_standing') {
      const spotX = randBetween(-1.25, 1.25);
      const spotZ = Math.random() < 0.72 ? randBetween(-4.2, -1.8) : randBetween(24.2, 26.2);
      wps.push({ x: spotX, z: spotZ });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_pray';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        bot.rotY = Math.PI;
        bot.pose = 'praying';
        ctrl.activity = 'standing_prayer';
        ctrl.nextDecisionAt = Date.now() + randBetween(7000, 13000);
        emitBotMove(bot);
      };
      return;
    }

    if (task.type === 'visit_grotto') {
      const sideSign = Math.random() < 0.5 ? -1 : 1;
      const portalX = sideSign * (0.58 + laneJitter);
      const grottoSpotX = randBetween(7.45, 8.45);
      const grottoSpotZ = randBetween(38.9, 43.5);
      wps.push({ x: portalX, z: 30.8 });
      wps.push({ x: portalX, z: 34.5 });
      wps.push({ x: portalX, z: 41.2 });
      wps.push({ x: grottoSpotX, z: grottoSpotZ });
      ctrl.waypoints = wps;
      ctrl.activity = 'walking_to_grotto';
      ctrl.pendingArrivalAction = () => {
        bot.pewSeat = null;
        bot.kneelSlot = null;
        bot.rotY = Math.atan2(11.75 - bot.x, 41.2 - bot.z); // Face Baby Jesus in the right-side Hang Đá Bêlem (+x)
        bot.pose = Math.random() < 0.75 ? 'praying' : 'standing';
        ctrl.activity = 'praying_at_grotto';
        ctrl.nextDecisionAt = Date.now() + randBetween(11000, 19000);
        emitBotMove(bot);

        if (Math.random() < 0.42) {
          setTimeout(() => {
            if (state.players.has(bot.playerId) && ctrl.activity === 'praying_at_grotto') {
              emitBotChat(bot, pickAntiRepeat(CHAT_ADMIRE_LINES, recentPhrases, 7));
            }
          }, randBetween(1800, 4200));
        }
      };
      return;
    }

    if (task.type === 'leave_church') {
      const sideSign = bot.x < 0 ? -1 : 1;
      wps.push({ x: sideSign * 0.65, z: 30.8 });
      ctrl.waypoints = wps;
      ctrl.activity = 'leaving_church';
      if (Math.random() < 0.55) {
        emitBotChat(bot, pickAntiRepeat(CHAT_FAREWELL_LINES, recentPhrases, 3));
      }
      ctrl.pendingArrivalAction = () => {
        despawnBotForRotation(bot.playerId);
      };
    }
  }

  function decideNextBotTask(bot, ctrl) {
    const now = Date.now();

    // During active Holy Mass: gather reverently into pews or altar kneelers!
    if (state.mass.active) {
      if (bot.pose === 'seated' || bot.pose === 'kneeling_altar') {
        ctrl.nextDecisionAt = now + randBetween(12000, 22000);
        return;
      }
      if (Math.random() < 0.25) {
        const freeKneel = pickFreeAltarKneelSlot(bot.playerId);
        if (freeKneel) {
          assignBotTask(bot, ctrl, { type: 'kneel_altar', slot: freeKneel });
          return;
        }
      }
      const seatIdx = pickFreePewSeat(bot.playerId, true);
      assignBotTask(bot, ctrl, { type: 'sit_pew', seatIndex: seatIdx });
      return;
    }

    // Outside Mass: sometimes stand up in place in prayer before walking elsewhere
    if (bot.pose === 'seated' && Math.random() < 0.22) {
      const seat = computePewSeatWorldCoords(bot.pewSeat);
      bot.pose = 'praying';
      bot.rotY = Math.PI;
      ctrl.activity = 'pew_standing_prayer';
      ctrl.nextDecisionAt = now + randBetween(4500, 7500);
      if (seat) {
        bot.x = seat.x;
        bot.z = seat.z;
      }
      emitBotMove(bot);
      return;
    }

    // Occasional visitor rotation
    const desiredCount = Math.min(AI_PROFILES.length, state.settings.ambientBotsCount || 14);
    const currentBotCount = botControllers.size;
    if (
      currentBotCount >= desiredCount &&
      now - lastGlobalRotationAt > 58000 &&
      now - bot.joinedAt > 45000 &&
      !pendingRotationSpawnTimer &&
      Math.random() < 0.25
    ) {
      lastGlobalRotationAt = now;
      assignBotTask(bot, ctrl, { type: 'leave_church' });
      return;
    }

    const choices = [];
    const canLightCandle = now - lastGlobalBotCandleAt > 18000;

    if (canLightCandle && ctrl.lastTaskType !== 'light_candle') {
      choices.push({
        weight: ctrl.trait === 'devout' ? 28 : 20,
        task: { type: 'light_candle', standIndex: randInt(0, 3) }
      });
    }

    const freeKneel = pickFreeAltarKneelSlot(bot.playerId);
    if (freeKneel && ctrl.lastTaskType !== 'kneel_altar') {
      choices.push({
        weight: ctrl.trait === 'devout' || ctrl.trait === 'contemplative' ? 25 : 17,
        task: { type: 'kneel_altar', slot: freeKneel }
      });
    }

    choices.push({
      weight: ctrl.lastTaskType === 'sit_pew' ? 12 : 28,
      task: { type: 'sit_pew', seatIndex: pickFreePewSeat(bot.playerId, false) }
    });

    if (ctrl.lastTaskType !== 'visit_shrine') {
      choices.push({
        weight: ctrl.trait === 'devout' ? 20 : 14,
        task: { type: 'visit_shrine', side: Math.random() < 0.5 ? -1 : 1 }
      });
    }

    if (ctrl.lastTaskType !== 'stroll_side_aisle') {
      choices.push({
        weight: ctrl.trait === 'pilgrim' ? 22 : 14,
        task: { type: 'stroll_side_aisle', side: Math.random() < 0.5 ? -1 : 1 }
      });
    }

    if (state.settings.donationEnabled !== false && ctrl.lastTaskType !== 'admire_board') {
      choices.push({
        weight: 11,
        task: { type: 'admire_board', side: Math.random() < 0.5 ? -1 : 1 }
      });
    }

    if (ctrl.lastTaskType !== 'pray_standing') {
      choices.push({
        weight: 13,
        task: { type: 'pray_standing' }
      });
    }

    if (ctrl.lastTaskType !== 'visit_grotto') {
      choices.push({
        weight: ctrl.trait === 'pilgrim' || ctrl.trait === 'warm' ? 22 : 16,
        task: { type: 'visit_grotto' }
      });
    }

    const totalWeight = choices.reduce((sum, c) => sum + c.weight, 0);
    let roll = Math.random() * totalWeight;
    let picked = choices[0].task;
    for (const c of choices) {
      roll -= c.weight;
      if (roll <= 0) {
        picked = c.task;
        break;
      }
    }

    ctrl.lastTaskType = picked.type;
    assignBotTask(bot, ctrl, picked);
  }

  // ==========================================================================
  // SPAWNING, ROTATION & LIFECYCLE SYNC
  // ==========================================================================
  function pickNextUnusedProfile() {
    for (let i = 0; i < AI_PROFILES.length; i++) {
      const candidate = AI_PROFILES[(profileRotationCursor + i) % AI_PROFILES.length];
      if (!state.players.has(candidate.id)) {
        profileRotationCursor = (profileRotationCursor + i + 1) % AI_PROFILES.length;
        return candidate;
      }
    }
    return null;
  }

  function spawnBotFromProfile(tpl, { enterFromDoor = false, staggerIdx = 0 } = {}) {
    if (!tpl || state.players.has(tpl.id)) return null;
    const now = Date.now();
    const laneOffset = ((staggerIdx % 5) - 2) * 0.09;

    let startX = 0;
    let startY = 0;
    let startZ = 29.6;
    let startRotY = Math.PI;
    let startPose = 'standing';
    let startPew = null;
    let startKneel = null;

    const ctrl = {
      trait: tpl.trait || 'warm',
      walkSpeed: tpl.speed || 1.68,
      laneOffset,
      activity: 'idle',
      lastTaskType: '',
      waypoints: [],
      pendingArrivalAction: null,
      reservedPewSeat: null,
      reservedKneelSlot: null,
      nextDecisionAt: now + randBetween(2500, 14000)
    };

    if (enterFromDoor) {
      const sideSign = Math.random() < 0.5 ? -1 : 1;
      startX = Number((sideSign * randBetween(0.24, 0.85)).toFixed(3));
      startZ = Number(randBetween(29.4, 30.8).toFixed(3));
      startPose = 'walking';
      ctrl.activity = 'entering_narthex';
      ctrl.waypoints = [{ x: startX, z: randBetween(25.2, 26.8) }];
      ctrl.pendingArrivalAction = () => {
        const b = state.players.get(tpl.id);
        if (!b) return;
        b.rotY = Math.PI;
        b.pose = 'praying';
        ctrl.activity = 'entrance_reverence';
        ctrl.nextDecisionAt = Date.now() + randBetween(1800, 3000);
        emitBotMove(b);
        if (!state.mass.active && Math.random() < 0.55) {
          setTimeout(() => {
            const cur = state.players.get(tpl.id);
            if (cur) emitBotChat(cur, pickAntiRepeat(CHAT_ENTRANCE_LINES, recentPhrases, 5));
          }, 900);
        }
      };
    } else {
      // Initial boot distribution across pews, altar kneelers, Crossing & Transept Shrines!
      const mode = staggerIdx % 5;
      if (mode === 0 || mode === 3 || state.mass.active) {
        const seatIdx = pickFreePewSeat(tpl.id, false);
        const seat = computePewSeatWorldCoords(seatIdx);
        startX = seat.x;
        startZ = seat.z;
        startPose = 'seated';
        startPew = seatIdx;
        ctrl.activity = 'seated_pew';
        ctrl.nextDecisionAt = now + randBetween(3500, 16000);
      } else if (mode === 1) {
        const slot = pickFreeAltarKneelSlot(tpl.id);
        if (slot) {
          startX = slot.x;
          startY = slot.y;
          startZ = slot.z;
          startPose = 'kneeling_altar';
          startKneel = slot.slotIndex;
          ctrl.activity = 'kneeling_prayer';
          ctrl.nextDecisionAt = now + randBetween(4000, 15000);
        } else {
          const seatIdx = pickFreePewSeat(tpl.id, false);
          const seat = computePewSeatWorldCoords(seatIdx);
          startX = seat.x;
          startZ = seat.z;
          startPose = 'seated';
          startPew = seatIdx;
        }
      } else if (mode === 2) {
        // Spawn on central aisle walking forward
        startX = (staggerIdx % 2 === 0 ? -1 : 1) * 0.65;
        startZ = randBetween(14.5, 25.5);
        startPose = 'standing';
        ctrl.nextDecisionAt = now + randBetween(600, 2400);
      } else {
        // Spawn praying at Marian or St. Joseph Transept Chapel
        const side = staggerIdx % 2 === 0 ? -1 : 1;
        startX = side * 14.6;
        startZ = -2.8;
        startRotY = side < 0 ? -Math.PI / 2 : Math.PI / 2;
        startPose = 'praying';
        ctrl.nextDecisionAt = now + randBetween(2400, 6800);
      }
    }

    const bot = {
      playerId: tpl.id,
      socketId: null,
      nickname: tpl.nickname,
      gender: tpl.gender,
      outfitId: tpl.outfitId,
      bodyType: tpl.bodyType || 'balanced',
      hairId: Number.isFinite(tpl.hairId) ? tpl.hairId : -1,
      accessoryId: Number.isFinite(tpl.accessoryId) ? tpl.accessoryId : 0,
      x: startX,
      y: startY,
      z: startZ,
      rotY: startRotY,
      pose: startPose,
      pewSeat: startPew,
      kneelSlot: startKneel,
      holdingCandle: false,
      isBot: true,
      joinedAt: now,
      messagesCount: 0,
      candlesLitCount: 0
    };

    state.players.set(bot.playerId, bot);
    botControllers.set(bot.playerId, ctrl);
    io.emit('church:playerJoined', serializePlayer(bot));
    return bot;
  }

  function despawnBotForRotation(botId) {
    const existing = state.players.get(botId);
    botControllers.delete(botId);
    if (!existing || !existing.isBot) return;

    state.players.delete(botId);
    io.emit('church:playerLeft', {
      playerId: botId,
      nickname: existing.nickname,
      gender: existing.gender,
      walkOut: false,
      reason: 'left'
    });
    broadcastOnlineStats();

    if (pendingRotationSpawnTimer) clearTimeout(pendingRotationSpawnTimer);
    pendingRotationSpawnTimer = setTimeout(() => {
      pendingRotationSpawnTimer = null;
      if (!state.settings.ambientBotsEnabled) return;
      const desired = Math.min(AI_PROFILES.length, state.settings.ambientBotsCount || 14);
      if (botControllers.size < desired) {
        const nextTpl = pickNextUnusedProfile();
        if (nextTpl) {
          spawnBotFromProfile(nextTpl, { enterFromDoor: true, staggerIdx: randInt(0, 9) });
          broadcastOnlineStats();
        }
      }
    }, randBetween(3200, 5800));
  }

  function syncAmbientBots() {
    const enabled = Boolean(state.settings.ambientBotsEnabled);
    const targetCount = Math.min(AI_PROFILES.length, Math.max(2, Number(state.settings.ambientBotsCount) || 14));

    if (!enabled) {
      if (pendingRotationSpawnTimer) {
        clearTimeout(pendingRotationSpawnTimer);
        pendingRotationSpawnTimer = null;
      }
      let removedAny = false;
      for (const [pid, p] of Array.from(state.players.entries())) {
        if (p.isBot) {
          state.players.delete(pid);
          botControllers.delete(pid);
          io.emit('church:playerLeft', { playerId: pid, nickname: p.nickname, walkOut: false });
          removedAny = true;
        }
      }
      if (removedAny) broadcastOnlineStats();
      return;
    }

    const currentBotIds = Array.from(botControllers.keys());
    if (currentBotIds.length > targetCount) {
      const toRemove = currentBotIds.slice(targetCount);
      for (const pid of toRemove) {
        const p = state.players.get(pid);
        state.players.delete(pid);
        botControllers.delete(pid);
        if (p) {
          io.emit('church:playerLeft', { playerId: pid, nickname: p.nickname, walkOut: true });
        }
      }
    }

    const existingCount = botControllers.size;
    const needed = targetCount - existingCount;
    for (let i = 0; i < needed; i++) {
      const tpl = pickNextUnusedProfile();
      if (!tpl) break;
      const enterFromDoor = existingCount > 0 && i > 0;
      spawnBotFromProfile(tpl, { enterFromDoor, staggerIdx: existingCount + i });
    }

    broadcastOnlineStats();
  }

  // ==========================================================================
  // 10 HZ SMOOTH PHYSICS, WAYPOINT STEPPING & LITURGICAL AWARENESS LOOP
  // ==========================================================================
  const TICK_MS = 100;
  let lastTickAt = Date.now();

  const loopTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.25, Math.max(0.02, (now - lastTickAt) / 1000));
    lastTickAt = now;

    if (!state.settings.ambientBotsEnabled || botControllers.size === 0) return;
    if (!hasConnectedViewers() && !state.mass.active) return;

    const massKey = state.mass.active ? `${state.mass.sessionCounter}_${state.mass.stepIndex}` : 'inactive';
    if (massKey !== lastObservedMassStepKey) {
      const prevWasInactive = lastObservedMassStepKey === 'inactive';
      lastObservedMassStepKey = massKey;

      if (state.mass.active) {
        if (prevWasInactive) {
          let delayIdx = 0;
          for (const [pid, ctrl] of botControllers.entries()) {
            const bot = state.players.get(pid);
            if (bot && bot.pose !== 'seated' && bot.pose !== 'kneeling_altar') {
              ctrl.nextDecisionAt = now + 500 + delayIdx * 650;
              ctrl.waypoints = [];
              ctrl.pendingArrivalAction = null;
              delayIdx++;
            }
          }
        }

        const respText = String(state.mass.congregationResponse || '').trim();
        if (respText) {
          const activeBots = Array.from(botControllers.keys())
            .map((id) => state.players.get(id))
            .filter(Boolean);
          if (activeBots.length > 0) {
            const responder = activeBots[Math.floor(Math.random() * activeBots.length)];
            setTimeout(() => {
              if (state.mass.active && state.players.has(responder.playerId)) {
                emitBotChat(responder, `🙏 ${respText}`, { force: true });
              }
            }, randBetween(2400, 5200));
          }
        }
      }
    }

    for (const [pid, ctrl] of botControllers.entries()) {
      const bot = state.players.get(pid);
      if (!bot || !bot.isBot) {
        botControllers.delete(pid);
        continue;
      }

      if (ctrl.waypoints.length > 0) {
        const wp = ctrl.waypoints[0];
        const dx = wp.x - bot.x;
        const dz = wp.z - bot.z;
        const dist = Math.hypot(dx, dz);
        const step = ctrl.walkSpeed * dt;

        if (dist <= Math.max(0.07, step)) {
          bot.x = wp.x;
          bot.z = wp.z;
          bot.y = Number.isFinite(wp.y) ? wp.y : getFloorElevationAt(bot.x, bot.z);
          ctrl.waypoints.shift();

          if (ctrl.waypoints.length === 0) {
            if (typeof ctrl.pendingArrivalAction === 'function') {
              const fn = ctrl.pendingArrivalAction;
              ctrl.pendingArrivalAction = null;
              fn();
            } else {
              bot.pose = 'standing';
              emitBotMove(bot);
            }
          } else {
            const nextWp = ctrl.waypoints[0];
            const ndx = nextWp.x - bot.x;
            const ndz = nextWp.z - bot.z;
            if (Math.hypot(ndx, ndz) > 0.01) {
              bot.rotY = Math.atan2(ndx, ndz);
            }
            bot.pose = 'walking';
            emitBotMove(bot);
          }
        } else {
          bot.x += (dx / dist) * step;
          bot.z += (dz / dist) * step;
          bot.y = getFloorElevationAt(bot.x, bot.z);
          bot.rotY = Math.atan2(dx, dz);
          bot.pose = 'walking';
          emitBotMove(bot);
        }
        continue;
      }

      if (now >= ctrl.nextDecisionAt) {
        decideNextBotTask(bot, ctrl);
      }
    }
  }, TICK_MS);

  if (typeof loopTimer.unref === 'function') {
    loopTimer.unref();
  }

  const ambientChatTimer = setInterval(() => {
    if (!state.settings.ambientBotsEnabled || state.mass.active) return;
    if (!hasConnectedViewers()) return;
    const now = Date.now();
    if (now - lastGlobalBotChatAt < 20000) return;

    const bots = Array.from(botControllers.keys())
      .map((id) => state.players.get(id))
      .filter((b) => b && b.pose !== 'walking');
    if (!bots.length) return;

    const speaker = bots[Math.floor(Math.random() * bots.length)];
    const pool = Math.random() < 0.68 ? CHAT_PRAYER_LINES : CHAT_ADMIRE_LINES;
    emitBotChat(speaker, pickAntiRepeat(pool, recentPhrases, 7));
  }, 14000);

  if (typeof ambientChatTimer.unref === 'function') {
    ambientChatTimer.unref();
  }

  // ==========================================================================
  // REAL-PLAYER SOCIAL & SPATIAL INTERACTION HOOKS
  // ==========================================================================
  function pickFriendlyResponderBot(nearPlayer = null) {
    const bots = Array.from(botControllers.keys())
      .map((id) => state.players.get(id))
      .filter(Boolean);
    if (!bots.length) return null;

    if (nearPlayer && Number.isFinite(nearPlayer.x) && Number.isFinite(nearPlayer.z)) {
      bots.sort(
        (a, b) =>
          Math.hypot(a.x - nearPlayer.x, a.z - nearPlayer.z) -
          Math.hypot(b.x - nearPlayer.x, b.z - nearPlayer.z)
      );
      const top = bots.slice(0, Math.min(3, bots.length));
      return top[Math.floor(Math.random() * top.length)];
    }
    return bots[Math.floor(Math.random() * bots.length)];
  }

  function onRealPlayerJoined(player) {
    if (!state.settings.ambientBotsEnabled || !player || player.isBot || state.mass.active) return;
    const now = Date.now();
    if (now - lastWelcomeReplyAt < 18000) return;
    lastWelcomeReplyAt = now;

    setTimeout(() => {
      if (!state.players.has(player.playerId) || state.mass.active) return;
      const responder = pickFriendlyResponderBot(player);
      if (!responder) return;

      const greetings = [
        `Chào ${player.nickname} nhé! Chúc bạn giờ cầu nguyện thật bình an ⛪🙏`,
        `Mừng ${player.nickname} ghé thăm Đại Thánh Đường Bình An, chúc bạn và gia đình luôn an lành ✨`,
        `Xin chào ${player.nickname}, mời bạn cùng vào thắp nến và cầu nguyện nhé 🙏`
      ];
      const msg = greetings[Math.floor(Math.random() * greetings.length)];

      if (responder.pose === 'standing' && responder.pewSeat === null && responder.kneelSlot === null) {
        responder.rotY = Math.atan2(player.x - responder.x, player.z - responder.z);
        emitBotMove(responder);
      }
      emitBotChat(responder, msg, { force: true });
    }, randBetween(2400, 4400));
  }

  function onRealPlayerChat(player, message) {
    if (!state.settings.ambientBotsEnabled || !player || player.isBot) return;
    const now = Date.now();
    if (now - lastSocialReplyAt < 11000) return;

    const lower = String(message || '').toLowerCase();
    let replies = null;

    if (/(xin chào|chào|hello|hi\b|alo|mọi người ơi)/i.test(lower)) {
      replies = [
        `Chào ${player.nickname} nhé! Chúc bạn một ngày tràn đầy niềm vui và bình an ✨`,
        `Xin chào ${player.nickname} 🙏 Rất vui được cùng cầu nguyện với bạn hôm nay!`,
        `Chào bạn ${player.nickname}, chúc bạn cùng gia đình luôn mạnh khỏe nhé ⛪`
      ];
    } else if (/(amen|cầu nguyện|xin chúa|đức mẹ|thánh giuse|bình an|chữa lành|phù hộ|gia đình|ba mẹ)/i.test(lower)) {
      replies = [
        `Amen 🙏 Xin hiệp ý cầu nguyện cùng ${player.nickname}.`,
        `Amen! Nguyện xin Chúa nhận lời cầu nguyện của bạn ${player.nickname} 🙏`,
        `Hiệp thông cầu nguyện cùng ${player.nickname}, chúc bạn và gia đình mọi sự bình an ✨`
      ];
    } else if (/(nhạc|thánh ca|hay quá|đẹp quá|hoành tráng|rộng|yên bình|thanh thản)/i.test(lower)) {
      replies = [
        `Đúng rồi ${player.nickname} ơi, nghe tiếng Thánh Ca vang dưới mái vòm thấy lòng bình yên thật sự 🎵`,
        `Không gian Đại Thánh Đường trang nghiêm và ấm cúng quá ${player.nickname} nhỉ ✨`
      ];
    } else if (/(cảm ơn|tạ ơn)/i.test(lower)) {
      replies = [
        `Tạ ơn Chúa 🙏 Chúc ${player.nickname} luôn nhiều hồng ân nhé!`,
        `Amen, tạ ơn Chúa muôn đời ✨`
      ];
    } else if (Math.random() < 0.35) {
      replies = [
        `Chúc ${player.nickname} luôn bình an và nhiều niềm vui nhé 🙏`,
        `Hiệp ý cùng bạn ${player.nickname} nơi ngôi thánh đường bình an này ✨`
      ];
    }

    if (!replies) return;
    lastSocialReplyAt = now;

    setTimeout(() => {
      if (!state.players.has(player.playerId)) return;
      const responder = pickFriendlyResponderBot(player);
      if (!responder) return;
      const msg = replies[Math.floor(Math.random() * replies.length)];
      emitBotChat(responder, msg, { force: true });
    }, randBetween(1900, 3900));
  }

  function onRealPlayerCandle(player) {
    if (!state.settings.ambientBotsEnabled || !player || player.isBot || state.mass.active) return;
    const now = Date.now();
    if (now - lastSocialReplyAt < 14000) return;
    lastSocialReplyAt = now;

    setTimeout(() => {
      if (!state.players.has(player.playerId)) return;
      const responder = pickFriendlyResponderBot(player);
      if (!responder) return;
      const lines = [
        `Amen 🙏 Xin hiệp lời cầu nguyện cùng ngọn nến của ${player.nickname}.`,
        `Nguyện xin ánh nến cầu nguyện mang thật nhiều bình an đến cho ${player.nickname} và gia đình 🕯️🙏`
      ];
      emitBotChat(responder, lines[Math.floor(Math.random() * lines.length)], { force: true });
    }, randBetween(2200, 4200));
  }

  function onRealPlayerMoved(player) {
    if (!player || player.isBot) return;
    if (
      (player.pewSeat === null || player.pewSeat === undefined) &&
      (player.kneelSlot === null || player.kneelSlot === undefined)
    ) {
      return;
    }
    for (const [pid, ctrl] of botControllers.entries()) {
      const bot = state.players.get(pid);
      if (!bot) continue;
      const samePew =
        player.pewSeat !== null &&
        player.pewSeat !== undefined &&
        (bot.pewSeat === player.pewSeat || ctrl.reservedPewSeat === player.pewSeat);
      const sameKneel =
        player.kneelSlot !== null &&
        player.kneelSlot !== undefined &&
        (bot.kneelSlot === player.kneelSlot || ctrl.reservedKneelSlot === player.kneelSlot);

      if (samePew || sameKneel) {
        ctrl.waypoints = [];
        ctrl.pendingArrivalAction = null;
        decideNextBotTask(bot, ctrl);
      }
    }
  }

  function stop() {
    clearInterval(loopTimer);
    clearInterval(ambientChatTimer);
    if (pendingRotationSpawnTimer) {
      clearTimeout(pendingRotationSpawnTimer);
      pendingRotationSpawnTimer = null;
    }
  }

  return {
    AI_PROFILES,
    computePewSeatWorldCoords,
    syncAmbientBots,
    onRealPlayerJoined,
    onRealPlayerChat,
    onRealPlayerCandle,
    onRealPlayerMoved,
    stop
  };
}

module.exports = {
  AI_PROFILES,
  computePewSeatWorldCoords,
  createAiParishionerDirector
};
