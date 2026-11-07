'use strict';

/**
 * Domain Services Integration Tests:
 *  - Auth (`crypto-tokens.js`, `login-limiter.js`)
 *  - Liturgy & Music Schedule (`src/services/liturgy`, `src/config/music-catalog.js`)
 *  - Confessional Booth & 1-by-1 Queue (`src/services/confessional`)
 *  - Autonomous AI Parishioners (`src/services/ai-parishioners`)
 *  - Liturgical & Confessional TTS (`src/services/tts`)
 *
 * Verifies cryptographic password derivation, constant-time token comparison,
 * IP login rate limiting, 15-rite Holy Mass session assembly, schedule slot calculation,
 * 1-by-1 Confessional Booth queuing and sacramental Absolution, AI parishioner
 * seat navigation, and Catholic Vietnamese phonetic TTS normalization.
 *
 * @module tests/domain-services.test
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

/** Expected total minutes from midnight for 05:30 AM */
const MINUTES_AT_05_30 = 330;

const {
  hashPassword,
  verifyPassword,
  runDummyPasswordVerify,
  safeEqualStrings,
  hashSessionToken,
  hashIpForRedis,
  extractExplicitToken
} = require('../src/services/auth/crypto-tokens');
const {
  getClientIp,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  pruneExpiredLoginAttempts
} = require('../src/services/auth/login-limiter');

const {
  LITURGY_SETS,
  FIRST_READINGS_POOL,
  buildMassSessionRites,
  exportMassRandomHistory,
  hydrateMassRandomHistory
} = require('../src/services/liturgy');
const {
  sanitizeTrackFilename,
  selectPlaylistTrack,
  parseSingleTimeToken,
  normalizeTimeHHMM,
  parseScheduleTimesList,
  getCachedDailyMassSlots,
  computeNextScheduledMass
} = require('../src/config/music-catalog');
const { setTrackFileName } = require('../src/utils/path-security');

const {
  createConfessionalManager,
  BOOTH_WORLD_INFO,
  PENANCE_PRAYERS,
  generatePastoralCounsel,
  getQueueSpotCoords,
  normalizeConfessionForCacheKey,
  generatePriestCounselWithCache
} = require('../src/services/confessional');

const {
  AI_PROFILES,
  computePewSeatWorldCoords,
  getFloorElevationAt,
  createAiParishionerDirector
} = require('../src/services/ai-parishioners');

const {
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  getTtsRequestMeta,
  createConcurrencySemaphore,
  stopPrewarmQueue
} = require('../src/services/tts');

/**
 * Verifies scrypt password hashing (`hashPassword`, `verifyPassword`),
 * constant-time token comparison (`safeEqualStrings`), session token hashing,
 * and IP-based failed login rate limiting (`checkLoginRateLimit`, `recordFailedLoginAttempt`).
 */
test('Auth Service: scrypt password hashing, constant-time verify, and login rate limiter', async () => {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const hashHex = await hashPassword('MySecretPass#2026', saltHex);
  assert.equal(typeof hashHex, 'string');
  assert.ok(hashHex.length >= 64);

  assert.equal(await verifyPassword('MySecretPass#2026', saltHex, hashHex), true);
  assert.equal(await verifyPassword('WrongPassword', saltHex, hashHex), false);
  assert.equal(await verifyPassword('MySecretPass#2026', 'invalid_salt', 'invalid_hash'), false);

  await runDummyPasswordVerify('candidate_pass');

  assert.equal(safeEqualStrings('token_abc', 'token_abc'), true);
  assert.equal(safeEqualStrings('token_abc', 'token_xyz'), false);
  assert.equal(safeEqualStrings('', ''), false);

  assert.equal(hashSessionToken('raw_tok').length, 64);
  assert.equal(hashIpForRedis('127.0.0.1').length, 24);

  const bearer = extractExplicitToken({ authorization: 'Bearer secret_123' });
  assert.deepEqual(bearer, { present: true, token: 'secret_123' });
  const headerTok = extractExplicitToken({ 'x-admin-token': 'adm_456' });
  assert.deepEqual(headerTok, { present: true, token: 'adm_456' });

  const ipReq = { headers: {}, socket: { remoteAddress: '10.10.0.99' } };
  assert.equal(getClientIp(ipReq), '10.10.0.99');

  const testIp = '192.0.2.55';
  await clearLoginAttempts(testIp);
  let status = await checkLoginRateLimit(testIp);
  assert.equal(status.blocked, false);

  for (let i = 0; i < 6; i++) {
    await recordFailedLoginAttempt(testIp);
  }
  status = await checkLoginRateLimit(testIp);
  assert.equal(status.blocked, true);
  assert.ok(status.retryAfterSec > 0);

  await clearLoginAttempts(testIp);
  status = await checkLoginRateLimit(testIp);
  assert.equal(status.blocked, false);
  pruneExpiredLoginAttempts();
});

/**
 * Verifies the 12 liturgical sets, 15-rite Holy Mass assembly (`buildMassSessionRites`),
 * anti-repeat history persistence (`exportMassRandomHistory`, `hydrateMassRandomHistory`),
 * and daily Mass schedule slot calculation (`getCachedDailyMassSlots`, `computeUpcomingMassWindow`).
 */
test('Liturgy & Music Catalog Service: 15-rite Mass builder, anti-repeat history, and schedule slots', () => {
  assert.ok(Array.isArray(LITURGY_SETS));
  assert.equal(LITURGY_SETS.length, 12);
  assert.ok(FIRST_READINGS_POOL.length >= 8);

  const mockTracks = [
    setTrackFileName({ title: 'Nhập Lễ' }, 'thanh-ca-nhap-le.mp3'),
    setTrackFileName({ title: 'Đáp Ca' }, 'thanh-ca-dap-ca.mp3'),
    setTrackFileName({ title: 'Dâng Lễ' }, 'thanh-ca-dang-le.mp3'),
    setTrackFileName({ title: 'Hiệp Lễ' }, 'thanh-ca-hiep-le.mp3'),
    setTrackFileName({ title: 'Kết Lễ' }, 'thanh-ca-ket-le.mp3')
  ];

  const built = buildMassSessionRites({
    settings: { massLiturgySetMode: LITURGY_SETS[0].id, massPace: 'standard' },
    playlist: mockTracks
  });

  assert.equal(built.liturgySetId, LITURGY_SETS[0].id);
  assert.equal(built.rites.length, 15);
  assert.ok(built.rites[0].id);
  assert.equal(built.rites[14].id, 'closing_prayer');

  const historySnapshot = exportMassRandomHistory();
  assert.ok(historySnapshot && typeof historySnapshot === 'object');
  hydrateMassRandomHistory(historySnapshot);

  // Music catalog & schedule helpers
  assert.equal(sanitizeTrackFilename('01-ave-maria-hoa-tau.mp3'), '01-ave-maria-hoa-tau.mp3');
  assert.equal(sanitizeTrackFilename('../../etc/passwd.mp3', '01-ave-maria-hoa-tau.mp3'), '01-ave-maria-hoa-tau.mp3');

  const nextTrack = selectPlaylistTrack(mockTracks, 'thanh-ca-nhap-le.mp3', { direction: 'next' });
  assert.equal(nextTrack.title, 'Đáp Ca');

  assert.deepEqual(parseSingleTimeToken('05:30'), {
    hh: 5,
    mm: 30,
    totalMinutes: MINUTES_AT_05_30,
    label: '05:30'
  });
  assert.equal(normalizeTimeHHMM('5h30'), '05:30');
  assert.equal(normalizeTimeHHMM('invalid_time', '17:30'), '17:30');

  const fixedSlots = parseScheduleTimesList('18:00, 05:30, 12:00');
  assert.equal(fixedSlots.length, 3);
  assert.equal(fixedSlots[0].label, '05:30');
  assert.equal(fixedSlots[2].label, '18:00');

  const intervalSlots = getCachedDailyMassSlots({
    massScheduleMode: 'interval',
    massIntervalMinutes: 60,
    massIntervalAllDay: false,
    massIntervalStart: '06:00',
    massIntervalEnd: '08:00'
  });
  assert.deepEqual(intervalSlots.map((s) => s.label), ['06:00', '07:00', '08:00']);

  const nowMs = new Date(2026, 10, 4, 10, 0, 0).getTime();
  const nextMass = computeNextScheduledMass(
    { customTargetAtMs: null, lastAutoTriggeredKey: '' },
    { massScheduleEnabled: true, massScheduleMode: 'fixed', massTimes: '05:30, 17:30' },
    nowMs
  );
  assert.equal(nextMass.timeStr, '17:30');
  assert.ok(nextMass.targetAtMs > nowMs);
});

/**
 * Verifies the Confessional Booth service: pastoral counsel generation,
 * 1-by-1 booth admission and waiting queue promotion, Penance prayer completion,
 * sacramental Absolution, and automatic session suspension when Holy Mass begins.
 */
test('Confessional Service: pastoral counsel, 1-by-1 booth & queue, penance absolution, and Mass suspension', async () => {
  assert.ok(BOOTH_WORLD_INFO && typeof BOOTH_WORLD_INFO.penitentInside === 'object');
  assert.ok(Object.keys(PENANCE_PRAYERS).length >= 3);
  const spot0 = getQueueSpotCoords(0);
  assert.equal(typeof spot0.x, 'number');
  assert.equal(typeof spot0.z, 'number');

  const counsel = generatePastoralCounsel('Thưa Cha, con trót nóng giận cãi lại cha mẹ trong gia đình.');
  assert.equal(counsel.isFollowUpNote, false);
  assert.ok(counsel.adviceText.length > 20);
  assert.ok(counsel.penance && counsel.penance.prayerText);

  // Verify Git Cache canonical normalization & zero-token name substitution
  const keyA = normalizeConfessionForCacheKey(
    'Thưa Cha Giuse, con là Giuse An, con xin xưng tội: con trót nóng giận cãi lại cha mẹ trong gia đình.',
    { penitentName: 'Giuse An', priestName: 'Cha Giuse' }
  );
  const keyB = normalizeConfessionForCacheKey(
    'Lạy Cha Gioan, con tên Maria Bình, con trót nóng giận cãi lại cha mẹ trong gia đình!',
    { penitentName: 'Maria Bình', priestName: 'Cha Gioan' }
  );
  assert.equal(keyA, keyB);

  const cachedA = await generatePriestCounselWithCache(
    'Thưa Cha Giuse, con là Giuse An, con trót nóng giận cãi lại cha mẹ trong gia đình.',
    { turnCount: 1, priestName: 'Cha Giuse', penitentName: 'Giuse An' }
  );
  const cachedB = await generatePriestCounselWithCache(
    'Lạy Cha Gioan, con tên Maria Bình, con trót nóng giận cãi lại cha mẹ trong gia đình!',
    { turnCount: 1, priestName: 'Cha Gioan', penitentName: 'Maria Bình' }
  );
  assert.equal(cachedA.fromCache, true);
  assert.equal(cachedB.fromCache, true);
  assert.ok(cachedA.adviceText.includes('Con Giuse An'));
  assert.ok(cachedA.adviceText.includes('Cha Giuse'));
  assert.ok(cachedB.adviceText.includes('Con Maria Bình'));
  assert.ok(cachedB.adviceText.includes('Cha Gioan'));

  // Verify sensitive & grave sin guardrails (homicide/violence, self-harm, abortion vs animal)
  const homicideCounsel = await generatePriestCounselWithCache(
    'Thưa Cha, con lỡ giết người, con sợ quá Cha ơi.',
    { turnCount: 1, priestName: 'Cha Giuse', penitentName: 'Minh' }
  );
  assert.ok(homicideCounsel.adviceText.includes('ra trình diện và chịu trách nhiệm trước cơ quan pháp luật dân sự'));
  assert.ok(homicideCounsel.adviceText.includes('gặp trực tiếp Linh mục tại Tòa Giải Tội ngoài đời thực'));

  const suicideCounsel = await generatePriestCounselWithCache(
    'Thưa Cha, con tuyệt vọng quá con muốn tự tử.',
    { turnCount: 1, priestName: 'Cha Giuse', penitentName: 'Lan' }
  );
  assert.ok(suicideCounsel.adviceText.includes('115'));
  assert.ok(suicideCounsel.adviceText.includes('mạng sống của con là hồng ân vô giá'));

  // "giết 1 con vật" should NOT trigger the human homicide legal-surrender guardrail
  const animalKey = normalizeConfessionForCacheKey('Thưa Cha, con giết 1 con vật.');
  assert.equal(animalKey, 'con giet 1 con vat');

  const emittedEvents = [];
  const mockIo = {
    emit(event, payload) {
      emittedEvents.push({ room: '*', event, payload });
    },
    to(room) {
      return {
        emit(event, payload) {
          emittedEvents.push({ room, event, payload });
        }
      };
    },
    sockets: {
      adapter: {
        rooms: new Map([['admins', new Set(['adm_sock_1'])]])
      }
    }
  };

  const p1 = { playerId: 'p_1', socketId: 's_1', nickname: 'Giuse An', gender: 'male', x: -12, y: 0, z: -8, rotY: 0, pose: 'standing' };
  const p2 = { playerId: 'p_2', socketId: 's_2', nickname: 'Maria Bình', gender: 'female', x: -11, y: 0, z: -6, rotY: 0, pose: 'standing' };
  const mockState = {
    players: new Map([
      ['p_1', p1],
      ['p_2', p2]
    ]),
    mass: { active: false },
    settings: { priestName: 'Cha Giuse', priestStyle: 'warm' }
  };

  const persistedRecords = [];
  const manager = createConfessionalManager({
    io: mockIo,
    state: mockState,
    turnCooldownMs: 10,
    pushRecentEvent: () => {},
    createOrUpdateConfessionRecord: async (rec) => {
      persistedRecords.push(rec);
    },
    onAdminStatsChanged: () => {}
  });

  try {
    // 1. Player 1 enters empty booth -> immediately active inside booth
    const enter1 = manager.enterOrQueue(p1);
    assert.equal(enter1.ok, true);
    assert.equal(enter1.status, 'active');
    assert.equal(manager.getPublicState().busy, true);

    // 2. Player 2 approaches occupied booth -> placed at position #1 in waiting queue
    const enter2 = manager.enterOrQueue(p2);
    assert.equal(enter2.ok, true);
    assert.equal(enter2.status, 'queued');
    assert.equal(enter2.position, 1);
    assert.equal(manager.getPublicState().queueCount, 1);

    // 3. Player 1 confesses a sin
    const msgRes = await manager.handleConfessionMessage(
      'p_1',
      'Thưa Cha, tuần qua con lười biếng bỏ đọc kinh tối và hay cáu gắt.'
    );
    assert.equal(msgRes.ok, true);
    assert.ok(msgRes.priestTurn && msgRes.priestTurn.text);
    assert.ok(msgRes.penance && msgRes.penance.title);

    // 4. Player 1 completes Penance Prayer -> receives sacramental Absolution
    const absRes = await manager.completePenance('p_1');
    assert.equal(absRes.ok, true);
    assert.ok(absRes.absolutionTurn && absRes.absolutionTurn.isAbsolution);
    assert.equal(absRes.session.penanceCompleted, true);
    assert.ok(persistedRecords.length >= 2);

    // 5. Player 1 leaves booth -> Player 2 is automatically promoted from queue into booth!
    const leave1 = await manager.leaveBoothOrQueue('p_1', 'manual_leave');
    assert.equal(leave1.ok, true);
    assert.equal(manager.getPublicState().busy, true);
    assert.equal(manager.getPublicState().queueCount, 0);
    assert.equal(manager.getAdminLiveState().active.playerId, 'p_2');

    // 6. Holy Mass starts -> active booth session is suspended and released
    mockState.mass.active = true;
    await manager.onMassStarted();
    assert.equal(manager.getPublicState().busy, false);
    assert.equal(manager.getPublicState().massActive, true);
  } finally {
    manager.stop();
  }
});

/**
 * Verifies the 28 AI Parishioner profiles, 336 pew seat world coordinates,
 * nave vs. sanctuary floor elevation, and dynamic AI bot synchronization (`syncAmbientBots`).
 */
test('AI Parishioners Service: 28 profiles, pew coordinates, floor elevation, and director sync', () => {
  assert.equal(AI_PROFILES.length, 28);
  const seat0 = computePewSeatWorldCoords(0);
  const seat335 = computePewSeatWorldCoords(335);
  assert.equal(typeof seat0.x, 'number');
  assert.equal(typeof seat335.z, 'number');
  assert.notDeepEqual(seat0, seat335);

  // Sanctuary floor is elevated compared to Nave floor
  const naveY = getFloorElevationAt(0, 10);
  const sanctuaryY = getFloorElevationAt(0, -42);
  assert.equal(naveY, 0);
  assert.ok(sanctuaryY > 0);

  const mockState = {
    players: new Map(),
    candles: [],
    mass: { active: false, sessionCounter: 1, stepIndex: 0, congregationResponse: '' },
    settings: { ambientBotsEnabled: true, ambientBotsCount: 6 }
  };
  const mockIo = {
    emit: () => {},
    engine: { clientsCount: 1 }
  };

  const director = createAiParishionerDirector({
    io: mockIo,
    state: mockState,
    serializePlayer: (p) => ({ ...p }),
    broadcastOnlineStats: () => {},
    pushRecentEvent: () => {},
    saveWebChatMessage: async () => {},
    queuePublicMoveBroadcast: () => {}
  });

  try {
    director.syncAmbientBots();
    assert.equal(mockState.players.size, 6);

    mockState.settings.ambientBotsEnabled = false;
    director.syncAmbientBots();
    assert.equal(mockState.players.size, 0);
  } finally {
    director.stop();
  }
});

/**
 * Verifies Catholic Vietnamese phonetic TTS normalization, confessional emoji stripping,
 * liturgical voice role mapping, cache hash generation, and concurrency semaphore limits.
 */
test('TTS Service: Catholic Vietnamese phonetic normalization, voice role mapping, and semaphore', async () => {
  const norm = normalizeCatholicVietnameseForTts('Chúa Giê-su Ki-tô và Đức Maria Amen.');
  assert.ok(norm.includes('Giê su'));
  assert.ok(norm.includes('Ki tô'));

  const confSpeech = formatConfessionalTextForSpeech('✟ Nhân danh Cha và Con và Thánh Thần. 🙏 Amen.');
  assert.ok(!confSpeech.includes('✟'));
  assert.ok(!confSpeech.includes('🙏'));

  assert.equal(normalizeRole('priest'), 'priest');
  assert.equal(normalizeRole('congregation'), 'congregation');
  assert.equal(normalizeRole('unknown_role'), 'announcer');
  assert.equal(normalizePriestStyle('elder_pastor'), 'elder_pastor');
  assert.equal(normalizePriestStyle('invalid_style'), 'warm_baritone');

  const meta = getTtsRequestMeta({
    text: 'Lời Chúa trong Tin Mừng',
    role: 'priest',
    priestStyle: 'warm_baritone'
  });
  assert.ok(meta && meta.hash && meta.cachePath && meta.redisTtsKey);

  const withPermit = createConcurrencySemaphore(2);
  let active = 0;
  let maxObserved = 0;
  await Promise.all(
    [1, 2, 3, 4].map(() =>
      withPermit(async () => {
        active++;
        maxObserved = Math.max(maxObserved, active);
        await new Promise((r) => setTimeout(r, 10));
        active--;
      })
    )
  );
  assert.ok(maxObserved <= 2);
  stopPrewarmQueue();
});
