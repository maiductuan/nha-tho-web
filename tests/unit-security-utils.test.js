/**
 * Unit tests for security utilities, CSPRNG helpers, path traversal protection,
 * environment parser/bootstrapper, HMAC browser identity cookies, and request validators.
 *
 * Covered Modules:
 * 1. `src/utils/random.js`: Cryptographically secure random numbers, ranges, and hex tokens.
 * 2. `src/utils/path-security.js`: Filename sanitization and child path confinement checks.
 * 3. `src/config/env-config.js`: `.env` key parsing and comment-preserving key upserts.
 * 4. `src/http/security-headers.js`: CSP policy, HMAC browser UID cookies, and CORS origin checks.
 * 5. `src/http/validators.js`: VND currency parsing, donation/good-deed sanitizers, and magic bytes.
 *
 * @module tests/unit-security-utils.test
 */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

/** Named currency test constants to avoid magic numbers */
const VND_50K = 50000;
const VND_100K = 100000;
const VND_1250K = 1250000;
const VND_BELOW_MIN = 500;
const DEFAULT_MIN_COOLDOWN_MS = 250;

const {
  randomFloat,
  randomRange,
  randomInt,
  randomChoice,
  randomHex
} = require('../src/utils/random');

const {
  sanitizeBasename,
  resolveSafeChildPath,
  getTrackFileName,
  setTrackFileName
} = require('../src/utils/path-security');

const {
  parseEnvKeys,
  upsertEnvKeysInRaw
} = require('../src/config/env-config');

const {
  GLOBAL_CSP_HEADER,
  validateSocketOrigin,
  derivePublicPlayerIdFromBrowserUid,
  parseCookieHeader,
  signBrowserUid,
  verifySignedBrowserUid,
  hashRequestIp
} = require('../src/http/security-headers');

const {
  sanitizeSettings,
  sanitizePublicSettings,
  parseStrictVndInteger,
  formatVndText,
  validateAndCleanDonationInput,
  validateAndCleanGoodDeedInput,
  detectValidImageBufferFormat,
  sanitizeNickname,
  sanitizePlayerId,
  sanitizeCharacterLook
} = require('../src/http/validators');

/**
 * Verifies CSPRNG float/range/int/choice/hex generators in `src/utils/random.js`.
 */
test('CSPRNG random utilities generate bounded values and hex tokens', () => {
  for (let i = 0; i < 50; i++) {
    const f = randomFloat();
    assert.ok(f >= 0 && f < 1, `randomFloat() out of bounds: ${f}`);

    const r = randomRange(10, 20);
    assert.ok(r >= 10 && r < 20, `randomRange(10, 20) out of bounds: ${r}`);

    const n = randomInt(5, 10);
    assert.ok(Number.isInteger(n) && n >= 5 && n < 10, `randomInt(5, 10) out of bounds: ${n}`);
  }

  assert.equal(randomRange(20, 10), 20);
  assert.equal(randomInt(5, 5), 5);
  assert.equal(randomChoice([]), undefined);

  const items = ['alpha', 'beta', 'gamma'];
  assert.ok(items.includes(randomChoice(items)));

  const token = randomHex(16);
  assert.match(token, /^[a-f0-9]{32}$/);
});

/**
 * Verifies basename sanitization and child path confinement in `src/utils/path-security.js`.
 */
test('Path security utilities sanitize filenames and prevent path traversal', () => {
  assert.equal(sanitizeBasename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeBasename('track 01!@#.mp3'), 'track_01___.mp3');
  assert.equal(sanitizeBasename('voice_clip', '.mp3'), 'voice_clip.mp3');
  assert.equal(sanitizeBasename('..'), '');
  assert.equal(sanitizeBasename('bad\0file.mp3'), '');

  const baseDir = path.resolve(__dirname, '..', 'public', 'audio');
  const safeTarget = resolveSafeChildPath(baseDir, 'ave_maria.mp3');
  assert.ok(safeTarget && safeTarget.startsWith(baseDir));

  assert.equal(resolveSafeChildPath(baseDir, '../../server.js'), null);
  assert.equal(resolveSafeChildPath(baseDir, '..\\..\\package.json'), null);
  assert.equal(resolveSafeChildPath(baseDir, 'evil\0.mp3'), null);

  const track = {};
  setTrackFileName(track, 'thanh_ca.mp3');
  assert.equal(getTrackFileName(track), 'thanh_ca.mp3');
});

/**
 * Verifies `.env` key parsing and comment-preserving key upserts in `src/config/env-config.js`.
 */
test('Environment config parser and upserter preserve comments and update keys', () => {
  const raw = [
    '# Comment line',
    'PORT=3889',
    'EXPORTED_VAR="hello world"',
    'OLD_KEY=old_value'
  ].join('\n');

  const parsed = parseEnvKeys(raw);
  assert.equal(parsed.get('PORT'), '3889');
  assert.equal(parsed.get('EXPORTED_VAR'), 'hello world');
  assert.equal(parsed.get('OLD_KEY'), 'old_value');

  const updates = new Map([
    ['OLD_KEY', 'updated_value'],
    ['NEW_SECRET_KEY', 'secret_123']
  ]);
  const updatedRaw = upsertEnvKeysInRaw(raw, updates);
  const reParsed = parseEnvKeys(updatedRaw);
  assert.equal(reParsed.get('OLD_KEY'), 'updated_value');
  assert.equal(reParsed.get('NEW_SECRET_KEY'), 'secret_123');
  assert.ok(updatedRaw.includes('# Comment line'));
});

/**
 * Verifies CSP headers, HMAC browser UID cookies, and CORS origin whitelist in `src/http/security-headers.js`.
 */
test('Security headers, HMAC browser UID signing/verification, and CORS origin check', () => {
  assert.ok(GLOBAL_CSP_HEADER.includes("default-src 'self'"));
  assert.ok(GLOBAL_CSP_HEADER.includes("frame-ancestors 'none'"));

  const validUid = 'brw_0123456789abcdef0123';
  const signed = signBrowserUid(validUid);
  assert.equal(verifySignedBrowserUid(signed), validUid);
  assert.equal(verifySignedBrowserUid(`${validUid}.000000000000000000000000`), null);
  assert.equal(verifySignedBrowserUid('invalid_cookie'), null);

  const pubId1 = derivePublicPlayerIdFromBrowserUid(validUid);
  const pubId2 = derivePublicPlayerIdFromBrowserUid(validUid);
  assert.match(pubId1, /^pub_[a-f0-9]{20}$/);
  assert.equal(pubId1, pubId2);

  const cookies = parseCookieHeader('a=1; nhatho_buid=brw_test%20val; malformed=%E0%A4%A');
  assert.equal(cookies.a, '1');
  assert.equal(cookies.nhatho_buid, 'brw_test val');

  const ipHash = hashRequestIp({ headers: {}, socket: { remoteAddress: '127.0.0.1' } });
  assert.match(ipHash, /^[a-f0-9]{24}$/);

  const prevCors = process.env.CORS_ALLOWED_ORIGINS;
  process.env.CORS_ALLOWED_ORIGINS = 'https://nhatho.vn, https://admin.nhatho.vn';
  try {
    validateSocketOrigin('https://nhatho.vn', (err, allow) => {
      assert.equal(err, null);
      assert.equal(allow, true);
    });
    validateSocketOrigin('https://evil.example.com', (err, allow) => {
      assert.equal(err, null);
      assert.equal(allow, false);
    });
  } finally {
    if (prevCors === undefined) delete process.env.CORS_ALLOWED_ORIGINS;
    else process.env.CORS_ALLOWED_ORIGINS = prevCors;
  }
});

/**
 * Verifies church settings sanitization, VND integer parsing, donation/good-deed
 * anti-spam validation, binary image magic-byte inspection, and avatar look clamping.
 */
test('Validators sanitize church settings, VND currency, donations, good deeds, and magic bytes', () => {
  assert.equal(parseStrictVndInteger(VND_50K), VND_50K);
  assert.equal(parseStrictVndInteger('100.000đ'), VND_100K);
  assert.equal(parseStrictVndInteger('1,250,000 ₫'), VND_1250K);
  assert.ok(Number.isNaN(parseStrictVndInteger('12.34')));
  assert.ok(formatVndText(VND_50K).endsWith('đ'));

  const validDon = validateAndCleanDonationInput({
    donorName: 'Giuse Nguyễn Văn A',
    amount: '50.000',
    message: 'Xin cầu bình an cho gia đình',
    transferCode: 'CONGICH 1234'
  });
  assert.equal(validDon.ok, true);
  assert.equal(validDon.amount, VND_50K);

  const spamDon = validateAndCleanDonationInput({
    donorName: 'Giuse',
    amount: VND_50K,
    message: 'Truy cập https://spam.example.com ngay'
  });
  assert.equal(spamDon.ok, false);

  const lowDon = validateAndCleanDonationInput({
    donorName: 'Giuse',
    amount: VND_BELOW_MIN,
    message: 'Test'
  });
  assert.equal(lowDon.ok, false);

  const validDeed = validateAndCleanGoodDeedInput({
    authorName: 'Maria Trần',
    story: 'Hôm nay gia đình cùng nhau chia sẻ phần ăn sáng cho các cụ già neo đơn.'
  });
  assert.equal(validDeed.ok, true);

  const shortDeed = validateAndCleanGoodDeedInput({
    authorName: 'Maria',
    story: 'Ngắn'
  });
  assert.equal(shortDeed.ok, false);

  // Magic byte detection for PNG, JPEG, WEBP, and invalid buffers
  const pngBuf = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  assert.deepEqual(detectValidImageBufferFormat(pngBuf), { ext: '.png', mime: 'image/png' });

  const jpgBuf = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);
  assert.deepEqual(detectValidImageBufferFormat(jpgBuf), { ext: '.jpg', mime: 'image/jpeg' });

  const webpBuf = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBP'),
    Buffer.alloc(24)
  ]);
  assert.deepEqual(detectValidImageBufferFormat(webpBuf), { ext: '.webp', mime: 'image/webp' });
  assert.equal(detectValidImageBufferFormat(Buffer.from('not an image buffer at all........')), null);

  // Settings & profile sanitizers
  const s = sanitizeSettings({
    churchTitle: '  Nhà Thờ Chính Tòa  ',
    musicVolume: 5,
    chatCooldownMs: 10,
    donationEnabled: false,
    donationAccountNo: '123456789'
  });
  assert.equal(s.churchTitle, 'Nhà Thờ Chính Tòa');
  assert.equal(s.musicVolume, 1);
  assert.equal(s.chatCooldownMs, DEFAULT_MIN_COOLDOWN_MS);

  const pubS = sanitizePublicSettings(s);
  assert.equal(pubS.donationAccountNo, '');

  assert.equal(sanitizeNickname('  <b>Phêrô</b>\nMinh  '), 'b Phêrô /b Minh');
  assert.match(sanitizePlayerId(''), /^p_[a-f0-9]{12}$/);
  assert.deepEqual(sanitizeCharacterLook({ gender: 'female', outfitId: 15, bodyType: 'tall_slim', hairId: 7, accessoryId: 6 }), {
    gender: 'female',
    outfitId: 3,
    bodyType: 'tall_slim',
    hairId: 1,
    accessoryId: 1,
    level: 1,
    exp: 0
  });
});
