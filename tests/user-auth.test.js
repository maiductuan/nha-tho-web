/**
 * Unit & Integration Tests for Parishioner User Accounts (`web_users`, `user_sessions`),
 * guest-to-account migration, and account state synchronization.
 */
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');

const tmpUserAuthDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nha-tho-user-auth-'));
process.env.NODE_ENV = 'development';
process.env.NHA_THO_DATA_DIR = tmpUserAuthDir;
process.env.DATABASE_URL = 'postgresql://nhatho:nhatho@127.0.0.1:59999/nhatho_test_unreachable';
process.env.DB_INIT_MAX_RETRIES = '2';
process.env.DB_INIT_RETRY_DELAY_MS = '10';

const {
  initDatabase,
  closeDatabase,
  deriveAccountPlayerId,
  parseAccountUserIdFromPlayerId,
  serializePublicUserAccount,
  getUserByUsername,
  getUserById,
  createWebUser,
  updateUserProfileAndState,
  incrementUserActivityCounters,
  migrateGuestDataToAccount,
  createUserSession,
  getUserSessionByHash,
  deleteUserSessionByHash,
  saveWebChatMessage
} = require('../src/infra/db');
const { hashPassword, verifyPassword, hashSessionToken } = require('../src/services/auth/crypto-tokens');
const { resolveUserSessionFromCookieHeader } = require('../src/http/security-headers');

test('Parishioner User Accounts: creation, login verification, state sync, and guest migration', async () => {
  await initDatabase();

  const uname = `giuse_test_${Date.now().toString(36)}`;
  const salt = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  const hash = await hashPassword('SecretPass123!', salt);

  const guestPid = `pub_guest_${Date.now().toString(36)}`;
  await saveWebChatMessage({
    playerId: guestPid,
    nickname: 'Giuse Khách',
    gender: 'male',
    outfitId: 2,
    message: 'Xin Chúa chúc lành!',
    msgType: 'chat',
    createdAt: Date.now()
  });

  const createdRow = await createWebUser({
    username: uname,
    passwordSalt: salt,
    passwordHash: hash,
    nickname: 'Giuse Minh Tuấn',
    gender: 'male',
    outfitId: 3,
    bodyType: 'athletic',
    hairId: 2,
    accessoryId: 1,
    completedQuests: ['light_candle', 'pray_church'],
    rosaryStats: { date: '2026-11-07', beads: 10, decades: 1, totalBeads: 10, totalDecades: 1 },
    prefs: { prayerFontScale: 1.16, confessPrivateVoiceOn: true },
    candlesLitCount: 2,
    messagesCount: 1,
    rosaryBeadsCount: 10
  });

  assert.ok(createdRow && createdRow.id > 0);
  const accPid = deriveAccountPlayerId(createdRow.id);
  assert.equal(accPid, `acc_${createdRow.id}`);
  assert.equal(parseAccountUserIdFromPlayerId(accPid), Number(createdRow.id));
  assert.equal(parseAccountUserIdFromPlayerId(guestPid), null);

  const pubUser = serializePublicUserAccount(createdRow);
  assert.equal(pubUser.username, uname);
  assert.equal(pubUser.profile.nickname, 'Giuse Minh Tuấn');
  assert.equal(pubUser.profile.outfitId, 3);
  assert.deepEqual(pubUser.completedQuests, ['light_candle', 'pray_church']);
  assert.equal(pubUser.stats.candlesLitCount, 2);
  assert.equal(pubUser.stats.rosaryBeadsCount, 10);

  const validPass = await verifyPassword('SecretPass123!', createdRow.password_salt, createdRow.password_hash);
  assert.equal(validPass, true);
  const wrongPass = await verifyPassword('WrongPass', createdRow.password_salt, createdRow.password_hash);
  assert.equal(wrongPass, false);

  await migrateGuestDataToAccount(guestPid, accPid);
  await incrementUserActivityCounters(createdRow.id, { candles: 3, messages: 2, rosaryBeads: 5 });

  const updatedRow = await updateUserProfileAndState(createdRow.id, {
    profile: { nickname: 'Giuse Tuấn Đã Đổi', outfitId: 5 },
    completedQuests: ['light_candle', 'pray_church', 'visit_grotto'],
    prefs: { prayerFontScale: 1.24 }
  });
  const pubUpdated = serializePublicUserAccount(updatedRow);
  assert.equal(pubUpdated.profile.nickname, 'Giuse Tuấn Đã Đổi');
  assert.equal(pubUpdated.profile.outfitId, 5);
  assert.equal(pubUpdated.completedQuests.length, 3);
  assert.equal(pubUpdated.prefs.prayerFontScale, 1.24);
  assert.equal(pubUpdated.stats.candlesLitCount, 5);
  assert.equal(pubUpdated.stats.messagesCount, 3);
  assert.equal(pubUpdated.stats.rosaryBeadsCount, 15);

  const rawToken = 'token_parishioner_session_1234567890abcdef';
  const sessionHash = hashSessionToken(rawToken);
  await createUserSession({
    sessionHash,
    userId: createdRow.id,
    username: createdRow.username,
    ip: '127.0.0.1',
    userAgent: 'TestRunner',
    expiresAt: Date.now() + 3600000
  });

  const resolved = await resolveUserSessionFromCookieHeader(`nha_tho_user_sid=${rawToken}`);
  assert.ok(resolved);
  assert.equal(resolved.userId, Number(createdRow.id));
  assert.equal(resolved.playerId, accPid);

  await deleteUserSessionByHash(sessionHash);
  const afterDel = await getUserSessionByHash(sessionHash);
  assert.equal(afterDel, null);

  const byId = await getUserById(createdRow.id);
  const byName = await getUserByUsername(uname.toUpperCase());
  assert.equal(byId.id, byName.id);

  await closeDatabase();
  fs.rmSync(tmpUserAuthDir, { recursive: true, force: true });
});
