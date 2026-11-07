/**
 * Context-aware Catholic pastoral counseling generator, penance prayer matcher,
 * 3D waiting-line spot calculator, public shadow masking helpers, and TTS speech
 * verification utilities for the Confessional Booth.
 *
 * @module src/services/confessional/pastoral-counsel
 */
'use strict';

const crypto = require('crypto');
const {
  formatConfessionalTextForSpeech,
  normalizeCatholicVietnameseForTts,
  prewarmDialogueTurns
} = require('../tts');
const {
  BOOTH_WORLD_INFO,
  QUEUE_SPOT_PRESETS,
  QUEUE_EXTRA_X_BASE,
  QUEUE_EXTRA_X_STEP,
  QUEUE_EXTRA_Z_MAX,
  QUEUE_EXTRA_Z_BASE,
  QUEUE_EXTRA_Z_STEP,
  QUEUE_COLUMNS,
  COORD_PRECISION_DIGITS,
  PENANCE_PRAYERS,
  PASTORAL_TOPICS,
  GENERAL_EMPATHY_LINES,
  GENERAL_COUNSEL_LINES,
  GENERAL_SCRIPTURE_LINE,
  FOLLOWUP_GRATITUDE_REGEX,
  SEED_TEXT_MULT,
  SEED_TURN_MULT,
  SEED_PRIMARY_COUNSEL_OFFSET,
  SEED_SECONDARY_COUNSEL_OFFSET,
  MIN_PRAYER_NORM_LEN,
  MAX_TRANSCRIPT_ITEMS,
  SAFE_PUBLIC_SHADOW_POSES,
  DEFAULT_SHADOW_Z,
  CURTAIN_BOX_MAX_X,
  CURTAIN_BOX_MIN_Z,
  MS_PER_MINUTE,
  SESSION_TOKEN_BYTES,
  RADIX_BASE36,
  ABSOLUTION_SPEECH_TEXT
} = require('../../config/confessional-data');

/** Combining diacritical marks regex for Vietnamese accent stripping */
const DIACRITICS_REGEX = /[\u0300-\u036f]/g;

/** Minimum transcript length before splicing index 1 instead of shifting index 0 */
const KEEP_GREETING_MIN_LEN = 2;

/**
 * Computes the 3D waiting-line standing spot for a penitent at `queueIdx`.
 *
 * @param {number} [queueIdx=0] - Zero-based queue index
 * @returns {{ x: number, y: number, z: number, rotY: number }} 3D spot coordinates
 */
function getQueueSpotCoords(queueIdx = 0) {
  if (queueIdx >= 0 && queueIdx < QUEUE_SPOT_PRESETS.length) {
    return QUEUE_SPOT_PRESETS[queueIdx];
  }
  const extra = Math.max(0, queueIdx - QUEUE_SPOT_PRESETS.length);
  const xCoord = QUEUE_EXTRA_X_BASE + (extra % QUEUE_COLUMNS) * QUEUE_EXTRA_X_STEP;
  const zCoord = Math.min(
    QUEUE_EXTRA_Z_MAX,
    QUEUE_EXTRA_Z_BASE + Math.floor(extra / QUEUE_COLUMNS) * QUEUE_EXTRA_Z_STEP
  );
  return {
    x: Number(xCoord.toFixed(COORD_PRECISION_DIGITS)),
    y: 0,
    z: Number(zCoord.toFixed(COORD_PRECISION_DIGITS)),
    rotY: Math.PI
  };
}

/**
 * Strips Vietnamese diacritics and lowercases a string for keyword matching.
 *
 * @param {string} [str=''] - Input string
 * @returns {string} Accent-stripped lowercase text
 */
function stripAccents(str = '') {
  return String(str || '')
    .normalize('NFD')
    .replace(DIACRITICS_REGEX, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

/**
 * Deterministically selects an array element using `seed`.
 *
 * @param {string[]} arr - Candidate strings
 * @param {number} seed - Deterministic integer seed
 * @returns {string} Selected string
 */
function pickBySeed(arr, seed) {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return arr[Math.abs(seed) % arr.length];
}

/**
 * Builds the general pastoral response when a free-form confession does not hit a specific topic.
 *
 * @param {number} seed - Selection seed
 * @returns {{ isFollowUpNote: boolean, adviceText: string, penance: object }}
 */
function buildGeneralPastoralCounsel(seed) {
  const penance = PENANCE_PRAYERS.kinh_an_nan_toi;
  const adviceText =
    `${pickBySeed(GENERAL_EMPATHY_LINES, seed)}\n\n` +
    `💡 Lời khuyên của Cha: ${pickBySeed(GENERAL_COUNSEL_LINES, seed + 1)}\n` +
    `${GENERAL_SCRIPTURE_LINE}\n\n` +
    `📿 Việc đền tội sám hối: Con hãy thành tâm đọc 1 ${penance.title} ở khung bên dưới để dâng lòng thống hối lên Chúa nhé.`;

  return { isFollowUpNote: false, adviceText, penance };
}

/**
 * Generates empathetic Catholic pastoral counsel, Scripture encouragement, and
 * a canonical Penance Prayer tailored to the penitent's message.
 *
 * @param {string} [rawText=''] - Penitent's confession message
 * @param {number} [turnCount=1] - Current confession turn count in the session
 * @param {string} [priestName='Cha Giuse'] - Display name of the Confessor Priest
 * @returns {{ isFollowUpNote: boolean, adviceText: string, penance: object|null }}
 */
function generatePastoralCounsel(rawText = '', turnCount = 1, priestName = 'Cha Giuse') {
  const norm = stripAccents(rawText);
  const seed = rawText.length * SEED_TEXT_MULT + turnCount * SEED_TURN_MULT;
  const matched = PASTORAL_TOPICS.filter((topic) => topic.regex.test(norm));

  if (turnCount > 1 && matched.length === 0 && FOLLOWUP_GRATITUDE_REGEX.test(norm)) {
    return {
      isFollowUpNote: true,
      adviceText:
        `Tạ ơn Chúa vì tâm hồn thiện chí của con. ${priestName} luôn cầu nguyện cho con giữ vững quyết tâm tốt đẹp ấy. Khi con sẵn sàng, hãy thành tâm đọc kinh đền tội bên dưới để lãnh nhận ơn xá giải nhé 🙏`,
      penance: null
    };
  }

  const primary = matched[0] || null;
  const secondary = matched[1] || null;
  if (!primary) {
    return buildGeneralPastoralCounsel(seed);
  }

  const penance = PENANCE_PRAYERS[primary.penanceId] || PENANCE_PRAYERS.kinh_an_nan_toi;
  const empathyPart = pickBySeed(primary.empathy, seed);
  let counselPart = pickBySeed(primary.counsel, seed + SEED_PRIMARY_COUNSEL_OFFSET);

  if (secondary && secondary.key !== primary.key) {
    const extraCounsel = pickBySeed(secondary.counsel, seed + SEED_SECONDARY_COUNSEL_OFFSET).replace(
      /^[A-ZÀ-Ỹ]/,
      (c) => c.toLowerCase()
    );
    counselPart += ` Đồng thời, ${extraCounsel}`;
  }

  const penancePrompt =
    turnCount <= 1
      ? `📿 Việc đền tội sám hối: Để giao hòa cùng Chúa và thanh luyện tâm hồn, Cha mời con thành tâm đọc 1 ${penance.title} ngay bên dưới nhé.`
      : `📿 Cha ghi nhận thêm lời thú nhận này của con trong ơn thương xót Chúa. Con hãy thành tâm đọc ${penance.title} bên dưới để hoàn tất việc đền tội sám hối nhé.`;

  const adviceText =
    `${empathyPart}\n\n` +
    `💡 Lời khuyên của Cha: ${counselPart}\n` +
    `📖 ${primary.scripture}\n\n` +
    penancePrompt;

  return { isFollowUpNote: false, adviceText, penance };
}

/**
 * Checks whether a penitent's typed message is a recitation of one of the penance prayers.
 *
 * @param {string} [rawText=''] - Penitent's message
 * @returns {boolean} True if the message matches a penance prayer recitation
 */
function looksLikePrayerRecitation(rawText = '') {
  const norm = stripAccents(rawText);
  if (norm.length < MIN_PRAYER_NORM_LEN) return false;
  const canonicalPhrases = [
    'lay chua con, chua la dang tron tot',
    'lay cha chung con o tren troi',
    'kinh mung maria day on phuc',
    'lay chua tu nhan, xin cho con biet men yeu',
    'lay dang chi thanh la thien chua'
  ];
  if (canonicalPhrases.some((phrase) => norm.includes(phrase))) {
    return true;
  }
  return norm.includes('amen') && (norm.includes('an nan toi') || norm.includes('doc lòng chua cai'));
}

/**
 * Freezes a real player's nave avatar coordinates into `player.publicShadow`
 * so other parishioners cannot infer who entered the Confessional Booth.
 *
 * @param {object} p - Server player state object
 */
function capturePlayerPublicShadowIfNeeded(p) {
  if (!p || p.isBot || p.publicShadow) return;
  const safeX = Number.isFinite(p.x) ? Number(p.x.toFixed(COORD_PRECISION_DIGITS)) : 0;
  const safeY = Number.isFinite(p.y) ? Number(p.y.toFixed(COORD_PRECISION_DIGITS)) : 0;
  const safeZ = Number.isFinite(p.z) ? Number(p.z.toFixed(COORD_PRECISION_DIGITS)) : DEFAULT_SHADOW_Z;
  const safeRotY = Number.isFinite(p.rotY) ? Number(p.rotY.toFixed(COORD_PRECISION_DIGITS)) : Math.PI;
  const safePose = SAFE_PUBLIC_SHADOW_POSES.has(p.pose) ? p.pose : 'standing';

  p.publicShadow = {
    x: safeX,
    y: safeY,
    z: safeZ,
    rotY: safeRotY,
    pose: safePose,
    pewSeat: safePose === 'seated' ? p.pewSeat : null,
    kneelSlot: safePose === 'kneeling_altar' ? p.kneelSlot : null
  };
  const insideCurtainBox = safeX < CURTAIN_BOX_MAX_X && safeZ > CURTAIN_BOX_MIN_Z;
  p.preConfessionSpot = insideCurtainBox
    ? { ...BOOTH_WORLD_INFO.exitStandSpot }
    : { x: safeX, y: safeY, z: safeZ, rotY: safeRotY };
}

/**
 * Restores a player's nave coordinates from `publicShadow` when exiting the booth or queue.
 *
 * @param {object} p - Server player state object
 * @returns {{ x: number, y: number, z: number, rotY: number }} Exit coordinates for the client
 */
function clearPlayerConfessionalMask(p) {
  if (!p || p.isBot) return BOOTH_WORLD_INFO.exitStandSpot;
  const shadow = p.publicShadow;
  const exitSpot = p.preConfessionSpot || shadow || BOOTH_WORLD_INFO.exitStandSpot;
  const target = shadow || exitSpot;

  p.inConfessional = false;
  p.inConfessionalQueue = false;
  p.x = Number(target.x) || 0;
  p.y = Number(target.y) || 0;
  p.z = Number(target.z) || DEFAULT_SHADOW_Z;
  p.rotY = Number.isFinite(target.rotY) ? Number(target.rotY) : Math.PI;
  p.pose = shadow ? shadow.pose : 'standing';
  p.pewSeat = shadow ? shadow.pewSeat : null;
  p.kneelSlot = shadow ? shadow.kneelSlot : null;
  p.publicShadow = null;
  p.preConfessionSpot = null;
  return exitSpot;
}

/**
 * Trims a session transcript in-place to `MAX_TRANSCRIPT_ITEMS`, preserving the opening greeting.
 *
 * @param {object} session - Active confession session
 */
function trimTranscriptInPlace(session) {
  if (!session || !Array.isArray(session.transcript)) return;
  while (session.transcript.length > MAX_TRANSCRIPT_ITEMS) {
    if (session.transcript.length > KEEP_GREETING_MIN_LEN) {
      session.transcript.splice(1, 1);
    } else {
      session.transcript.shift();
    }
  }
}

/**
 * Builds the opening Priest greeting text for a new confession session.
 *
 * @param {string} priestName - Confessor Priest display name
 * @param {number} maxMinLabel - Session limit in minutes
 * @returns {string} Opening greeting text
 */
function buildInitialGreetingText(priestName, maxMinLabel) {
  return (
    `† Nhân danh Cha và Con và Thánh Thần. Amen.\n` +
    `Bình an của Chúa ở cùng con. ${priestName} đang lắng nghe con đây. ` +
    `Nơi Bục Xưng Tội này hoàn toàn ẩn danh 100% trước cộng đoàn — con hãy an tâm mở lòng thú nhận những lỗi lầm, yếu đuối hay điều đang đè nặng lương tâm con nhé.\n` +
    `(⏱️ Thời gian tối đa mỗi lượt là ${maxMinLabel} phút để tránh làm anh chị em bên ngoài chờ lâu).`
  );
}

/**
 * Creates a fresh Confessional Session state object and pre-warms the Priest's greeting TTS.
 *
 * @param {object} candidate - Penitent candidate descriptor
 * @param {number} sessionMaxMs - Maximum session duration in ms
 * @param {string} priestName - Confessor Priest display name
 * @param {string} priestStyle - Confessor Priest voice style
 * @returns {object} Initialized session state
 */
function createInitialSessionState(candidate, sessionMaxMs, priestName, priestStyle) {
  const now = Date.now();
  const maxMinLabel = Math.max(1, Math.round(sessionMaxMs / MS_PER_MINUTE));
  const randomSuffix = crypto.randomBytes(SESSION_TOKEN_BYTES).toString('hex');
  const greeting = buildInitialGreetingText(priestName, maxMinLabel);
  const spokenGreeting = formatConfessionalTextForSpeech(greeting);
  prewarmDialogueTurns([{ role: 'priest', text: spokenGreeting }], priestStyle);

  return {
    sessionKey: `cf_${now.toString(RADIX_BASE36)}_${randomSuffix}`,
    playerId: candidate.playerId,
    socketId: candidate.socketId,
    nickname: candidate.nickname,
    gender: candidate.gender,
    ipHash: candidate.ipHash || '',
    startedAt: now,
    expiresAt: now + sessionMaxMs,
    maxDurationMs: sessionMaxMs,
    lastActivityAt: now,
    lastConfessionMsgAt: 0,
    inFlightTurn: false,
    absolvedAt: null,
    warnedTimeLimit: false,
    warnedIdle: false,
    hasConfessed: false,
    dbPersisted: false,
    penance: null,
    penanceCompleted: false,
    status: 'active',
    confessionTexts: [],
    priestAdvices: [],
    transcript: [
      {
        id: `m_${now}_greet`,
        sender: 'priest',
        senderLabel: `✟ ${priestName}`,
        text: greeting,
        voiceRole: 'priest',
        spokenText: spokenGreeting,
        at: now
      }
    ]
  };
}

/**
 * Pre-warms the assigned Penance Prayer and Priest Absolution TTS audio in the background.
 *
 * @param {object} currentSession - Active confession session
 * @param {string} priestStyle - Priest voice style key
 */
function prewarmConfessionTurnAudio(currentSession, priestStyle) {
  const prewarmList = [];
  if (
    currentSession.penance &&
    currentSession.penance.prayerText &&
    currentSession.prewarmedPenanceId !== currentSession.penance.id
  ) {
    currentSession.prewarmedPenanceId = currentSession.penance.id;
    prewarmList.push({
      role: currentSession.gender === 'female' ? 'penitent_female' : 'penitent_male',
      text: formatConfessionalTextForSpeech(currentSession.penance.prayerText)
    });
  }
  if (!currentSession.absolutionPrewarmed) {
    currentSession.absolutionPrewarmed = true;
    prewarmList.push({
      role: 'priest',
      text: formatConfessionalTextForSpeech(ABSOLUTION_SPEECH_TEXT)
    });
  }
  if (prewarmList.length > 0) {
    prewarmDialogueTurns(prewarmList, priestStyle);
  }
}

/**
 * Appends a system closing note to `finished.transcript` when a session is auto-released.
 *
 * @param {object} finished - Releasing session object
 * @param {string} reason - Release reason code
 * @param {string} priestName - Confessor Priest display name
 */
function appendReleaseReasonTurn(finished, reason, priestName) {
  if (finished.penanceCompleted || !finished.hasConfessed) return;
  const now = Date.now();
  const reasonMap = {
    max_time_expired: {
      advice: '[Hết thời gian 5 phút — hệ thống tự động kết thúc lượt để nhường bục]',
      idSuffix: 'timeout',
      text: '⏱️ Đã hết 5 phút của lượt xưng tội, Cha xin tạm khép lại để nhường lượt cho anh chị em đang chờ bên ngoài. Khi nào sẵn sàng con có thể vào lại nhé. Bình an của Chúa ở cùng con!'
    },
    idle_timeout: {
      advice: '[Không tương tác quá hạn — hệ thống tự động nhường bục cho người kế tiếp]',
      idSuffix: 'idle',
      text: '⏳ Do lâu chưa thấy con phản hồi trong lúc bên ngoài có người đang chờ, Cha xin tạm khép lại lượt này nhé. Bình an của Chúa ở cùng con!'
    },
    mass_started: {
      advice: '[Thánh Lễ bắt đầu — tạm ngưng giải tội để Cha lên Cung Thánh dâng Lễ]',
      idSuffix: 'mass_started',
      text: '🔔 Đã đến giờ cử hành Thánh Lễ! Cha cần lên Cung Thánh dâng Lễ cùng cộng đoàn nên xin tạm khép lại lượt xưng tội tại đây. Mời con cùng hiệp thông tham dự Thánh Lễ và quay lại Bục Xưng Tội sau khi tan Lễ nhé. Bình an của Chúa ở cùng con!'
    }
  };
  const spec = reasonMap[reason];
  if (!spec) return;
  finished.priestAdvices.push(spec.advice);
  finished.transcript.push({
    id: `m_${now}_${spec.idSuffix}`,
    sender: 'priest',
    senderLabel: `✟ ${priestName}`,
    text: spec.text,
    at: now
  });
}

/**
 * Checks whether `candidateClean` or `candidateDirect` matches an existing transcript turn.
 */
function matchesTranscriptSpeech(transcript, candidateClean, candidateDirect) {
  for (const turn of transcript) {
    const isSpokenTurn = Boolean(turn) && (turn.sender === 'priest' || Boolean(turn.isPrayer));
    if (!isSpokenTurn) continue;
    const tSpoken = normalizeCatholicVietnameseForTts(
      turn.spokenText || formatConfessionalTextForSpeech(turn.text || '')
    );
    if (tSpoken && (tSpoken === candidateClean || tSpoken === candidateDirect)) {
      return true;
    }
  }
  return false;
}

/**
 * Verifies that `playerId` holds `activeSession` and `rawText` matches an allowed spoken turn.
 *
 * @param {object|null} activeSession - Current booth session
 * @param {string} playerId - Requesting player ID
 * @param {string} [rawText=''] - Candidate TTS text
 * @returns {boolean} True if authorized for confessional TTS synthesis
 */
function checkAllowedConfessionalSpeech(activeSession, playerId, rawText = '') {
  if (!activeSession || !playerId || activeSession.playerId !== playerId) {
    return false;
  }
  const candidateClean = normalizeCatholicVietnameseForTts(formatConfessionalTextForSpeech(rawText));
  const candidateDirect = normalizeCatholicVietnameseForTts(rawText);
  if (!candidateClean && !candidateDirect) return false;

  if (matchesTranscriptSpeech(activeSession.transcript, candidateClean, candidateDirect)) {
    return true;
  }
  for (const p of Object.values(PENANCE_PRAYERS)) {
    const pSpoken = normalizeCatholicVietnameseForTts(
      formatConfessionalTextForSpeech((p && p.prayerText) || '')
    );
    if (pSpoken && (pSpoken === candidateClean || pSpoken === candidateDirect)) {
      return true;
    }
  }
  return false;
}

module.exports = {
  getQueueSpotCoords,
  stripAccents,
  pickBySeed,
  generatePastoralCounsel,
  looksLikePrayerRecitation,
  capturePlayerPublicShadowIfNeeded,
  clearPlayerConfessionalMask,
  trimTranscriptInPlace,
  createInitialSessionState,
  prewarmConfessionTurnAudio,
  appendReleaseReasonTurn,
  checkAllowedConfessionalSpeech
};
