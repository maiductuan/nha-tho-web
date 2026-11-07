/**
 * 15-Step Catholic Holy Mass Rites Builder (Cha Chủ Tế • Người Phục Vụ • Cộng Đoàn).
 * Constructs the complete sequence of Opening Rites, Liturgy of the Word,
 * Liturgy of the Eucharist, Communion Rite, and Concluding Rites.
 *
 * @module src/services/liturgy/mass-rites-builder
 */
'use strict';

const { getTrackFileName } = require('../../utils/path-security');
const { PSALM_REFRAINS_BY_TRACK, EXTRA_PSALM_REFRAINS } = require('../../config/liturgy-hymns-data');
const { FIRST_READINGS_POOL } = require('../../config/liturgy-readings-data');
const {
  LITURGY_SETS,
  SIGN_AND_PENITENTIAL_DIALOGUE,
  GLORIA_PREFIX_DIALOGUE,
  CONSECRATION_HOST_DIALOGUE,
  CONSECRATION_CHALICE_DIALOGUE,
  COMMUNION_DIALOGUE,
  FINAL_BLESSING_DIALOGUE,
  CLOSING_PRAYER_DIALOGUE
} = require('../../config/liturgy-sets-data');
const { pickRandomAvoidingRecent, resolveHymnForSlot } = require('./hymn-resolver');
const { estimateStepDurationMs } = require('./mass-scheduler');

/** Step delay constants in milliseconds */
const POST_HYMN_LONG_DELAY_MS = 1800;
const POST_HYMN_CLOSING_DELAY_MS = 2000;
const STEP_SHORT_DELAY_MS = 400;
const STEP_MED_DELAY_MS = 500;
const STEP_HOMILY_DELAY_MS = 550;

/**
 * Normalizes a single liturgical rite step with default posture, station, and gesture properties.
 *
 * @param {object} spec - Partial step specification
 * @returns {object} Complete rite step object
 */
function createRiteStep(spec) {
  return {
    id: spec.id,
    sectionTitle: spec.sectionTitle,
    riteTitle: spec.riteTitle,
    hymnSlot: spec.hymnSlot || null,
    resolvedHymn: spec.resolvedHymn || null,
    posture: spec.posture || 'stand',
    priestStation: spec.priestStation || 'altar_facing_people',
    priestGesture: spec.priestGesture || 'orans',
    lectorStation: spec.lectorStation || 'sanctuary_side',
    lectorGesture: spec.lectorGesture || 'folded_hands',
    lectorRoleLabel: spec.lectorRoleLabel || '📖 Người Phục Vụ',
    altarEffect: spec.altarEffect || 'none',
    bell: spec.bell || 'none',
    postHymnDelayMs: spec.postHymnDelayMs || 0,
    subtitle: spec.subtitle,
    congregationResponse: spec.congregationResponse,
    dialogue: spec.dialogue || []
  };
}

/**
 * Creates a dialogue turn object for Priest, Lector, or Congregation.
 *
 * @param {string} role - Speaker role
 * @param {string} label - UI display label
 * @param {string} text - Spoken text
 * @returns {{ role: string, label: string, text: string }}
 */
function turn(role, label, text) {
  return { role, label, text };
}

/**
 * Formats the display title of a resolved hymn or returns an empty string.
 *
 * @param {object|null} hymn - Resolved hymn descriptor
 * @returns {string} Display title
 */
function getHymnDisplayLabel(hymn) {
  if (!hymn) return '';
  return hymn.cleanTitle || hymn.title || '';
}

/**
 * Builds Steps 1–3: Entrance Hymn, Sign of the Cross & Penitential Act, Gloria & Collect.
 *
 * @param {object} lit - Selected Liturgy Set
 * @param {object|null} entranceHymn - Resolved Entrance Hymn
 * @returns {Array<object>} Steps 1 to 3
 */
function buildOpeningRites(lit, entranceHymn) {
  const entTitle = getHymnDisplayLabel(entranceHymn);
  const step1 = createRiteStep({
    id: 'entrance_hymn',
    sectionTitle: 'CA NHẬP LỄ TẬP THỂ',
    riteTitle: entTitle ? `Ca Nhập Lễ — ${entTitle}` : 'Hát Mở Lễ Tập Thể & Rước Đầu Lễ',
    hymnSlot: 'entrance',
    resolvedHymn: entranceHymn,
    priestStation: 'procession_in',
    priestGesture: 'folded_hands',
    lectorStation: 'procession_in',
    bell: 'cathedral_grand',
    subtitle: entranceHymn
      ? `🎵 ${entranceHymn.label}: "${entranceHymn.title}" — Cộng đoàn đứng hát Mở Lễ đón Người Phục Vụ và Cha Chủ Tế tiến lên Cung Thánh.`
      : '🎵 Cộng đoàn đứng hát Ca Nhập Lễ đón đoàn rước tiến lên Cung Thánh.',
    congregationResponse: entTitle
      ? `🎵 Cộng đoàn hát Ca Nhập Lễ: "${entTitle}" 🙏`
      : '🎵 Cộng đoàn đứng hát Ca Nhập Lễ tập thể 🙏'
  });

  const step2 = createRiteStep({
    id: 'sign_and_penitential',
    sectionTitle: 'NGHI THỨC ĐẦU LỄ',
    riteTitle: 'Làm Dấu Thánh Giá & Kinh Thú Nhận Tập Thể',
    postHymnDelayMs: POST_HYMN_LONG_DELAY_MS,
    subtitle: 'Cha Chủ Tế làm dấu Thánh Giá mở đầu Thánh Lễ — Cộng đoàn đồng thanh thưa đáp và đọc Kinh Thú Nhận.',
    congregationResponse: '👥 Cộng đoàn: "Và ở cùng Cha! ... Tôi thú nhận cùng Thiên Chúa toàn năng..."',
    dialogue: SIGN_AND_PENITENTIAL_DIALOGUE.slice()
  });

  const step3 = createRiteStep({
    id: 'gloria_collect',
    sectionTitle: 'NGHI THỨC ĐẦU LỄ',
    riteTitle: 'Kinh Vinh Danh Tập Thể & Lời Nguyện Nhập Lễ',
    bell: 'altar',
    postHymnDelayMs: STEP_SHORT_DELAY_MS,
    subtitle: `Kinh Vinh Danh & Lời Nguyện Nhập Lễ (${lit.themeTitle}).`,
    congregationResponse: '👥 Cộng đoàn đọc Kinh Vinh Danh & thưa: "Amen."',
    dialogue: [
      ...GLORIA_PREFIX_DIALOGUE,
      turn('priest', 'Cha Chủ Tế — Lời Nguyện Nhập Lễ', lit.collectPrayer),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Amen.')
    ]
  });

  return [step1, step2, step3];
}

/**
 * Builds Steps 4–5: First Reading and Responsorial Psalm.
 *
 * @param {object} firstReading - Selected First Reading
 * @param {object|null} psalmHymn - Resolved Psalm Hymn
 * @param {object} psalmMeta - Resolved Psalm title and refrain
 * @returns {Array<object>} Steps 4 and 5
 */
function buildReadingAndPsalmRites(firstReading, psalmHymn, psalmMeta) {
  const step4 = createRiteStep({
    id: 'first_reading',
    sectionTitle: 'PHỤNG VỤ LỜI CHÚA',
    riteTitle: `Bài Đọc I — ${firstReading.title}`,
    posture: 'sit',
    priestStation: 'chair',
    priestGesture: 'seated_listen',
    lectorStation: 'ambo',
    lectorGesture: 'proclaim_book',
    lectorRoleLabel: '📖 Người Phục Vụ • Bài Đọc I',
    postHymnDelayMs: STEP_MED_DELAY_MS,
    subtitle: `Người Phục Vụ đọc Bài Đọc I: ${firstReading.title}`,
    congregationResponse: '👥 Cộng đoàn đồng thanh: "Tạ ơn Chúa."',
    dialogue: [
      turn('lector', 'Người Phục Vụ — Bài Đọc I', firstReading.text),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Tạ ơn Chúa.')
    ]
  });

  const step5 = createRiteStep({
    id: 'responsorial_psalm',
    sectionTitle: 'THÁNH VỊNH ĐÁP CA',
    riteTitle: `Đáp Ca — ${psalmMeta.psalmTitle}`,
    hymnSlot: 'psalm',
    resolvedHymn: psalmHymn,
    posture: 'sit',
    priestStation: 'chair',
    priestGesture: 'seated_listen',
    lectorStation: 'ambo',
    lectorGesture: 'cantor_sing',
    lectorRoleLabel: '📖 Người Phục Vụ • Xướng Đáp Ca',
    subtitle: psalmHymn
      ? `🎵 ${psalmHymn.title} — Câu Đáp: "${psalmMeta.refrain}"`
      : `🎵 ${psalmMeta.psalmTitle} — Câu Đáp: "${psalmMeta.refrain}"`,
    congregationResponse: `🎵 Đáp Ca: "${psalmMeta.refrain}" 🙏`
  });

  return [step4, step5];
}

/**
 * Builds Steps 6–7: Gospel Proclamation and Celebrant Homily.
 *
 * @param {object} lit - Selected Liturgy Set
 * @returns {Array<object>} Steps 6 and 7
 */
function buildGospelAndHomilyRites(lit) {
  const step6 = createRiteStep({
    id: 'gospel',
    sectionTitle: 'PHỤNG VỤ LỜI CHÚA',
    riteTitle: 'Tung Hô Alleluia & Cha Công Bố Tin Mừng',
    priestStation: 'ambo',
    priestGesture: 'proclaim_book',
    bell: 'candle',
    postHymnDelayMs: POST_HYMN_LONG_DELAY_MS,
    subtitle: lit.gospelSummary,
    congregationResponse: '👥 Cộng đoàn: "Lạy Chúa, vinh danh Chúa! ... Lạy Chúa Kitô, ngợi khen Chúa!"',
    dialogue: [
      turn('congregation', 'Cộng đoàn tung hô Tin Mừng', lit.alleluiaVerse),
      turn('priest', 'Cha Chủ Tế', 'Chúa ở cùng anh chị em.'),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Và ở cùng Cha.'),
      turn('priest', 'Cha Chủ Tế', lit.gospelAnnouncement),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Lạy Chúa, vinh danh Chúa.'),
      turn('priest', 'Cha Chủ Tế — Công bố Tin Mừng', lit.gospelText),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Lạy Chúa Kitô, ngợi khen Chúa.')
    ]
  });

  const step7 = createRiteStep({
    id: 'homily',
    sectionTitle: 'BÀI GIẢNG LỜI CHÚA',
    riteTitle: `Cha Giảng Lễ: ${lit.themeTitle}`,
    posture: 'sit',
    priestStation: 'ambo',
    priestGesture: 'homily',
    postHymnDelayMs: STEP_HOMILY_DELAY_MS,
    subtitle: `Bài giảng của Cha Chủ Tế: "${lit.themeTitle}".`,
    congregationResponse: '🙏 Cộng đoàn ngồi trang nghiêm lắng nghe Bài Giảng Lời Chúa',
    dialogue: [turn('priest', 'Cha Chủ Tế giảng lễ', lit.homilyText)]
  });

  return [step6, step7];
}

/**
 * Builds Steps 8–9: Universal Prayer of the Faithful and Offertory Hymn.
 *
 * @param {object} lit - Selected Liturgy Set
 * @param {object|null} offertoryHymn - Resolved Offertory Hymn
 * @returns {Array<object>} Steps 8 and 9
 */
function buildPrayerAndOffertoryRites(lit, offertoryHymn) {
  const step8 = createRiteStep({
    id: 'universal_prayer',
    sectionTitle: 'LỜI NGUYỆN TÍN HỮU',
    riteTitle: 'Người Phục Vụ Đọc Lời Cầu Nguyện Chung',
    priestStation: 'chair',
    lectorStation: 'ambo',
    lectorGesture: 'proclaim_book',
    lectorRoleLabel: '📖 Người Phục Vụ • Lời Cầu Nguyện',
    postHymnDelayMs: STEP_MED_DELAY_MS,
    subtitle: 'Người Phục Vụ bước lên Giảng Đài xướng các ý Lời Nguyện Tín Hữu — Cộng đoàn đồng thanh cầu xin Chúa.',
    congregationResponse: '👥 Cộng đoàn đồng thanh: "Xin Chúa nhậm lời chúng con."',
    dialogue: [
      turn('priest', 'Cha Chủ Tế mời gọi', 'Anh chị em thân mến, tin tưởng vào tình thương vô biên của Thiên Chúa, chúng ta cùng tha thiết dâng lên Chúa những lời nguyện xin chung của cộng đoàn.'),
      turn('lector', 'Người Phục Vụ — Lời Cầu Nguyện 1', lit.intercessions[0]),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Xin Chúa nhậm lời chúng con.'),
      turn('lector', 'Người Phục Vụ — Lời Cầu Nguyện 2', lit.intercessions[1]),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Xin Chúa nhậm lời chúng con.'),
      turn('lector', 'Người Phục Vụ — Lời Cầu Nguyện 3', lit.intercessions[2] || lit.intercessions[0]),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Xin Chúa nhậm lời chúng con.'),
      turn('priest', 'Cha Chủ Tế kết nguyện', 'Lạy Chúa, xin thương đoái nhận những ước nguyện chân thành của đoàn con cái Chúa, và ban cho chúng con muôn ơn bình an hồn xác. Chúng con cầu xin nhờ Đức Kitô, Chúa chúng con.'),
      turn('congregation', 'Cộng đoàn đồng thanh', 'Amen.')
    ]
  });

  const offTitle = getHymnDisplayLabel(offertoryHymn);
  const step9 = createRiteStep({
    id: 'offertory',
    sectionTitle: 'CA DÂNG LỄ TẬP THỂ',
    riteTitle: offTitle ? `Ca Dâng Lễ — ${offTitle}` : 'Hát Ca Dâng Lễ Tập Thể & Tiến Dâng Bánh Rượu',
    hymnSlot: 'offertory',
    resolvedHymn: offertoryHymn,
    posture: 'sit',
    priestStation: 'altar_facing_altar',
    priestGesture: 'offertory_lift',
    lectorStation: 'altar_server',
    lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
    altarEffect: 'offertory',
    subtitle: offertoryHymn
      ? `🎵 ${offertoryHymn.label}: "${offertoryHymn.title}" — Tiến dâng bánh miến rượu nho cùng mọi ước nguyện của cộng đoàn lên Bàn Thờ.`
      : '🎵 Cộng đoàn hát Ca Dâng Lễ tiến dâng bánh rượu lên Bàn Thờ.',
    congregationResponse: offTitle
      ? `🎵 Cộng đoàn hát Ca Dâng Lễ: "${offTitle}" 🙏`
      : '🎵 Cộng đoàn hát Ca Dâng Lễ tập thể 🙏'
  });

  return [step8, step9];
}

/**
 * Builds Steps 10–12: Consecration of the Host, Consecration of the Chalice, and Communion Rite.
 *
 * @returns {Array<object>} Steps 10 to 12
 */
function buildEucharistAndCommunionRites() {
  const consecrationBase = {
    sectionTitle: 'PHỤNG VỤ THÁNH THỂ',
    posture: 'kneel',
    priestStation: 'altar_facing_altar',
    priestGesture: 'elevate_high',
    lectorStation: 'altar_server',
    lectorGesture: 'kneel_adore',
    lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
    bell: 'sanctus_triple'
  };
  const step10 = createRiteStep({
    ...consecrationBase,
    id: 'consecration_host',
    riteTitle: 'Kinh Thánh Thánh Thánh & Truyền Phép Mình Thánh Chúa',
    altarEffect: 'elevate_host',
    postHymnDelayMs: POST_HYMN_LONG_DELAY_MS,
    subtitle: '✟ Tất cả các con hãy nhận lấy mà ăn: NÀY LÀ MÌNH THẦY, hiến tế vì các con.',
    congregationResponse: '👥 Cộng đoàn quỳ đọc Kinh Thánh Thánh Thánh & thờ lạy Mình Thánh Chúa 🙏',
    dialogue: CONSECRATION_HOST_DIALOGUE.slice()
  });
  const step11 = createRiteStep({
    ...consecrationBase,
    id: 'consecration_chalice',
    riteTitle: 'Truyền Phép Chén Máu Thánh & Tung Hô Đức Tin',
    altarEffect: 'elevate_chalice',
    postHymnDelayMs: STEP_SHORT_DELAY_MS,
    subtitle: '✟ NÀY LÀ CHÉN MÁU THẦY, máu Giao Ước mới và vĩnh cửu — Đây là Mầu Nhiệm Đức Tin.',
    congregationResponse: '👥 Cộng đoàn: "Lạy Chúa, chúng con loan truyền Chúa chịu chết, và tuyên xưng Chúa sống lại..."',
    dialogue: CONSECRATION_CHALICE_DIALOGUE.slice()
  });
  const step12 = createRiteStep({
    id: 'communion',
    sectionTitle: 'NGHI THỨC HIỆP LỄ',
    riteTitle: 'Kinh Lạy Cha Tập Thể & Rước Lễ Thiêng Liêng',
    priestStation: 'communion_front',
    priestGesture: 'holding_host',
    lectorStation: 'altar_server',
    lectorRoleLabel: '📖 Người Phục Vụ Bàn Thờ',
    altarEffect: 'communion',
    bell: 'altar',
    postHymnDelayMs: STEP_SHORT_DELAY_MS,
    subtitle: 'Cộng đoàn đồng thanh đọc Kinh Lạy Cha & Rước Chúa Giê su Thánh Thể ngự thiêng liêng vào tâm hồn.',
    congregationResponse: '👥 Cộng đoàn đọc Kinh Lạy Cha & Kinh Rước Lễ Thiêng Liêng 🙏',
    dialogue: COMMUNION_DIALOGUE.slice()
  });
  return [step10, step11, step12];
}

/**
 * Builds Steps 13–15: Final Blessing, Recessional Hymn, and Closing Communal Prayers.
 *
 * @param {object|null} recessionalHymn - Resolved Recessional Hymn
 * @returns {Array<object>} Steps 13 to 15
 */
function buildConcludingRites(recessionalHymn) {
  const step13 = createRiteStep({
    id: 'final_blessing',
    sectionTitle: 'NGHI THỨC PHÉP LÀNH CUỐI LỄ',
    riteTitle: 'Phép Lành Trọng Thể & Sai Đi',
    priestGesture: 'blessing',
    lectorStation: 'altar_server',
    altarEffect: 'blessing',
    bell: 'cathedral_grand',
    postHymnDelayMs: STEP_MED_DELAY_MS,
    subtitle: 'Cha Chủ Tế ban Phép Lành Trọng Thể — "Thánh Lễ đã xong, chúc anh chị em đi bình an!"',
    congregationResponse: '👥 Cộng đoàn: "Amen! ... Tạ ơn Chúa!"',
    dialogue: FINAL_BLESSING_DIALOGUE.slice()
  });

  const recTitle = getHymnDisplayLabel(recessionalHymn);
  const step14 = createRiteStep({
    id: 'recessional',
    sectionTitle: 'CA KẾT LỄ TẬP THỂ',
    riteTitle: recTitle ? `Ca Kết Lễ — ${recTitle}` : 'Hát Ca Kết Lễ Tập Thể & Rước Kết Lễ',
    hymnSlot: 'recessional',
    resolvedHymn: recessionalHymn,
    priestStation: 'procession_out',
    priestGesture: 'folded_hands',
    lectorStation: 'procession_out',
    bell: 'altar',
    subtitle: recessionalHymn
      ? `🎵 ${recessionalHymn.label}: "${recessionalHymn.title}" — Người Phục Vụ và Cha Chủ Tế cúi chào Bàn Thờ rước về phòng thánh.`
      : '🎵 Cộng đoàn đứng hát Ca Kết Lễ tập thể khi đoàn rước trở về phòng thánh.',
    congregationResponse: recTitle
      ? `🎵 Cộng đoàn hát Ca Kết Lễ: "${recTitle}" 🙏`
      : '🎵 Cộng đoàn hát Ca Kết Lễ tập thể trước khi đọc Kinh Kết Lễ 🙏'
  });

  const step15 = createRiteStep({
    id: 'closing_prayer',
    sectionTitle: 'KINH KẾT LỄ TẬP THỂ',
    riteTitle: 'Cộng Đoàn Đọc Kinh Cám Ơn & Kinh Trông Cậy Cuối Lễ',
    priestStation: 'hidden',
    priestGesture: 'folded_hands',
    lectorStation: 'hidden',
    bell: 'altar',
    postHymnDelayMs: POST_HYMN_CLOSING_DELAY_MS,
    subtitle: 'Toàn thể cộng đoàn đứng trang nghiêm đồng thanh đọc Kinh Cám Ơn, Kinh Trông Cậy và Lạy Rất Thánh Trái Tim kết lễ.',
    congregationResponse: '👥 Cộng đoàn đồng thanh đọc Kinh Kết Lễ Tập Thể 🙏',
    dialogue: CLOSING_PRAYER_DIALOGUE.slice()
  });

  return [step13, step14, step15];
}

/**
 * Resolves the Lectionary Set, First Reading, 4 non-repeating Hymns, and Psalm Refrain
 * for a new Holy Mass celebration.
 *
 * @param {object} settings - Parish settings
 * @param {Array<object>} playlist - Parish MP3 playlist
 * @param {string} pace - Mass pace
 * @returns {object} Resolved liturgical selections
 */
function selectMassSessionComponents(settings, playlist, pace) {
  const requestedMode = String(settings.massLiturgySetMode || 'random').trim();
  const pinnedSet = LITURGY_SETS.find((s) => s.id === requestedMode) || null;
  const lit =
    pinnedSet ||
    pickRandomAvoidingRecent(LITURGY_SETS, (s) => s.id, 'liturgySet') ||
    LITURGY_SETS[0];
  const firstReading =
    pickRandomAvoidingRecent(FIRST_READINGS_POOL, (r) => r.id, 'firstReading') ||
    FIRST_READINGS_POOL[0];

  const usedFilesInSession = new Set();
  const slotArgs = (slot) => ({ slot, settings, playlist, pace, usedFilesInSession });
  const entranceHymn = resolveHymnForSlot(slotArgs('entrance'));
  const psalmHymn = resolveHymnForSlot(slotArgs('psalm'));
  const offertoryHymn = resolveHymnForSlot(slotArgs('offertory'));
  const recessionalHymn = resolveHymnForSlot(slotArgs('recessional'));

  const psalmTrackFile = getTrackFileName(psalmHymn);
  const psalmMeta =
    (psalmTrackFile && PSALM_REFRAINS_BY_TRACK[psalmTrackFile]) ||
    pickRandomAvoidingRecent(EXTRA_PSALM_REFRAINS, (p) => p.id, 'psalmRefrain') ||
    EXTRA_PSALM_REFRAINS[0];

  return { lit, firstReading, psalmMeta, entranceHymn, psalmHymn, offertoryHymn, recessionalHymn };
}

/**
 * Builds a complete 15-step Holy Mass celebration session with randomized readings,
 * non-repeating hymns, and calibrated step durations.
 *
 * @param {{ settings?: object, playlist?: Array<object> }} [options] - Session options
 * @returns {object} Complete Mass session rites descriptor
 */
function buildMassSessionRites({ settings = {}, playlist = [] } = {}) {
  const pace = settings.massPace || 'standard';
  const voiceEnabled = settings.ttsEnabled !== false && settings.massVoiceEnabled !== false;
  const sel = selectMassSessionComponents(settings, playlist, pace);

  const rawRites = [
    ...buildOpeningRites(sel.lit, sel.entranceHymn),
    ...buildReadingAndPsalmRites(sel.firstReading, sel.psalmHymn, sel.psalmMeta),
    ...buildGospelAndHomilyRites(sel.lit),
    ...buildPrayerAndOffertoryRites(sel.lit, sel.offertoryHymn),
    ...buildEucharistAndCommunionRites(),
    ...buildConcludingRites(sel.recessionalHymn)
  ];

  const rites = rawRites.map((r, idx) => ({
    ...r,
    estimatedDurationMs: estimateStepDurationMs(r, {
      pace,
      voiceEnabled,
      prevWasHymn: idx > 0 && Boolean(rawRites[idx - 1].hymnSlot)
    })
  }));

  return {
    liturgySetId: sel.lit.id,
    liturgyThemeTitle: sel.lit.themeTitle,
    firstReadingId: sel.firstReading.id,
    firstReadingTitle: sel.firstReading.title,
    psalmTitle: sel.psalmMeta.psalmTitle,
    psalmRefrain: sel.psalmMeta.refrain,
    gospelSummary: sel.lit.gospelSummary,
    selectedHymns: {
      entrance: getHymnDisplayLabel(sel.entranceHymn),
      psalm: getHymnDisplayLabel(sel.psalmHymn),
      offertory: getHymnDisplayLabel(sel.offertoryHymn),
      recessional: getHymnDisplayLabel(sel.recessionalHymn)
    },
    rites
  };
}

module.exports = {
  buildMassSessionRites
};
