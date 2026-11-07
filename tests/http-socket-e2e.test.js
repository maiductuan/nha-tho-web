'use strict';

/**
 * End-to-End HTTP REST, Admin Auth/CSRF, Good Deeds Upload, and Socket.IO Realtime Test Suite.
 * Spawns `server.js` in an isolated child process with a temporary data directory.
 *
 * Covered End-to-End Scenarios:
 * 1. Public pages (`/`, `/vao-nha-tho`), CSP/Security headers, signed browser UID cookie, and `/api/health`.
 * 2. Admin login (`/api/admin/login`), session verification (`/api/admin/me`), CSRF enforcement (`X-Admin-CSRF`),
 *    protected Admin GET endpoints, manual donation creation, and Good Deeds PNG upload + approval.
 * 3. Realtime Socket.IO client flow (`church:init`, `player:join`, `player:lightCandle`, `player:chat`,
 *    1-by-1 Confessional Booth entry, confession turn, Penance Absolution, and `player:leave`).
 * 4. Authenticated Admin Socket.IO commands (`admin:updateSettings`, `admin:startMass`, `admin:nextMassStep`,
 *    `admin:stopMass`, `admin:ringTowerBell`, `admin:broadcastAnnouncement`, and `/api/admin/logout`).
 *
 * @module tests/http-socket-e2e.test
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

/** Test server configuration constants */
const E2E_PORT = 39188;
const BASE_URL = `http://127.0.0.1:${E2E_PORT}`;
const ADMIN_USER = 'admin_e2e';
const ADMIN_PASS = 'AdminE2e#Pass2026!';
const SERVER_BOOT_TIMEOUT_MS = 12000;
const SHUTDOWN_WAIT_MS = 250;
const SAMPLE_DONATION_VND = 500000;
const VALID_PNG_SIZE_BYTES = 320;
const MAX_ACK_POLL_ATTEMPTS = 6;

/**
 * Starts `server.js` in a child process and resolves once the HTTP server is listening.
 */
function startTestServerProcess(tmpDataDir) {
  return new Promise((resolve, reject) => {
    const serverPath = path.join(__dirname, '..', 'server.js');
    const child = spawn(process.execPath, [serverPath], {
      cwd: path.join(__dirname, '..'),
      env: {
        ...process.env,
        PORT: String(E2E_PORT),
        HOST: '127.0.0.1',
        NODE_ENV: 'development',
        NHA_THO_DATA_DIR: tmpDataDir,
        DATABASE_URL: 'postgresql://nhatho:nhatho@127.0.0.1:59999/nhatho_test_unreachable',
        DB_INIT_MAX_RETRIES: '2',
        DB_INIT_RETRY_DELAY_MS: '20',
        ADMIN_USERNAME: ADMIN_USER,
        ADMIN_PASSWORD: ADMIN_PASS,
        GEMINI_API_KEY: '',
        GOOGLE_API_KEY: '',
        SILENT_SERVER_LOGS: '1'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdoutBuf = '';
    let stderrBuf = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`Server startup timed out. stdout=${stdoutBuf} stderr=${stderrBuf}`));
    }, SERVER_BOOT_TIMEOUT_MS);

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      if (stdoutBuf.includes('NHÀ THỜ CÔNG GIÁO 3D ONLINE')) {
        clearTimeout(timeout);
        resolve(child);
      }
    });

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    child.once('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Server exited early with code ${code}. stderr=${stderrBuf}`));
    });
  });
}

/**
 * Extracts `name=value` cookie pairs from a Fetch response `set-cookie` header list.
 */
function extractCookiesHeader(res, existingCookieHeader = '') {
  const map = new Map();
  if (existingCookieHeader) {
    for (const part of existingCookieHeader.split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      }
    }
  }
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [res.headers.get('set-cookie')].filter(Boolean);
  for (const raw of setCookies) {
    const firstPair = String(raw).split(';')[0];
    const idx = firstPair.indexOf('=');
    if (idx > 0) {
      map.set(firstPair.slice(0, idx).trim(), firstPair.slice(idx + 1).trim());
    }
  }
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

/**
 * Inspects a batch of Engine.IO packets, replying to pings and extracting a matching Socket.IO ACK.
 *
 * @param {string[]} packets - Engine.IO packet strings
 * @param {string} ackPrefix - Expected `43<id>` ack prefix
 * @param {string} sid - Engine.IO session ID
 * @param {object} headers - Request headers
 * @returns {Promise<{ found: boolean, value: any }>} Matched ack result
 */
async function findAckInPacketBatch(packets, ackPrefix, sid, headers) {
  for (const pkt of packets) {
    if (pkt === '2') {
      await fetch(`${BASE_URL}/socket.io/?EIO=4&transport=polling&sid=${sid}`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'text/plain;charset=UTF-8' },
        body: '3'
      });
    }
    if (pkt.startsWith(ackPrefix)) {
      const parsed = JSON.parse(pkt.slice(ackPrefix.length));
      return { found: true, value: parsed[0] };
    }
  }
  return { found: false, value: null };
}

/**
 * Minimal Engine.IO v4 / Socket.IO v4 HTTP Long-Polling test client.
 *
 * @param {string} [cookieHeader=''] - Optional HTTP Cookie header
 * @returns {Promise<{ sid: string, pollPackets: Function, emitWithAck: Function }>} Polling client
 */
async function createPollingSocketClient(cookieHeader = '') {
  const headers = cookieHeader ? { Cookie: cookieHeader } : {};
  const openRes = await fetch(`${BASE_URL}/socket.io/?EIO=4&transport=polling`, { headers });
  assert.equal(openRes.status, 200);
  const openText = await openRes.text();
  const jsonStart = openText.indexOf('{');
  const openPacket = JSON.parse(openText.slice(jsonStart));
  const sid = openPacket.sid;
  assert.ok(sid, 'Engine.IO handshake should return sid');

  // Send Socket.IO CONNECT packet ("40") to default "/" namespace
  const connRes = await fetch(`${BASE_URL}/socket.io/?EIO=4&transport=polling&sid=${sid}`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'text/plain;charset=UTF-8' },
    body: '40'
  });
  assert.equal(connRes.status, 200);

  let nextAckId = 1;

  async function pollPackets() {
    const pollRes = await fetch(`${BASE_URL}/socket.io/?EIO=4&transport=polling&sid=${sid}`, {
      headers
    });
    assert.equal(pollRes.status, 200);
    const raw = await pollRes.text();
    return raw.split('\x1e');
  }

  async function emitWithAck(eventName, payload) {
    const ackId = nextAckId++;
    const body = `42${ackId}${JSON.stringify([eventName, payload])}`;
    const postRes = await fetch(`${BASE_URL}/socket.io/?EIO=4&transport=polling&sid=${sid}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'text/plain;charset=UTF-8' },
      body
    });
    assert.equal(postRes.status, 200);

    const ackPrefix = `43${ackId}`;
    for (let i = 0; i < MAX_ACK_POLL_ATTEMPTS; i++) {
      const packets = await pollPackets();
      const match = await findAckInPacketBatch(packets, ackPrefix, sid, headers);
      if (match.found) return match.value;
    }
    throw new Error(`Did not receive Socket.IO ack for ${eventName}`);
  }

  return { sid, pollPackets, emitWithAck };
}

test('End-to-End Server Suite: Public HTTP, Admin Auth/CSRF, Uploads, and Realtime Socket.IO', async (t) => {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nha-tho-e2e-'));
  const serverProc = await startTestServerProcess(tmpDataDir);

  t.after(async () => {
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, SHUTDOWN_WAIT_MS));
    if (!serverProc.killed) serverProc.kill('SIGKILL');
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  });

  let browserCookie = '';
  let adminCookie = '';
  let adminCsrfToken = '';

  await t.test('1. Public pages, security headers, signed browser cookie, and health checks', async () => {
    const homeRes = await fetch(`${BASE_URL}/`);
    assert.equal(homeRes.status, 200);
    assert.ok(homeRes.headers.get('content-security-policy'));
    assert.equal(homeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(homeRes.headers.get('x-frame-options'), 'DENY');
    browserCookie = extractCookiesHeader(homeRes);
    assert.ok(browserCookie.includes('nha_tho_browser_uid='), 'Should issue signed browser UID cookie');

    const playRes = await fetch(`${BASE_URL}/vao-nha-tho`, {
      headers: { Cookie: browserCookie }
    });
    assert.equal(playRes.status, 200);

    const healthRes = await fetch(`${BASE_URL}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.database.connected, true);

    const pubDonRes = await fetch(`${BASE_URL}/api/donations/public`);
    assert.equal(pubDonRes.status, 200);
    const pubDonJson = await pubDonRes.json();
    assert.equal(pubDonJson.ok, true);

    const pubDeedsRes = await fetch(`${BASE_URL}/api/good-deeds/public`);
    assert.equal(pubDeedsRes.status, 200);
    const pubDeedsJson = await pubDeedsRes.json();
    assert.equal(pubDeedsJson.ok, true);

    const notFoundRes = await fetch(`${BASE_URL}/api/non-existent-endpoint`);
    assert.equal(notFoundRes.status, 404);
  });

  await t.test('2. Admin authentication, CSRF enforcement, protected APIs, and Good Deeds moderation', async () => {
    // Unauthenticated request to /api/settings -> 401
    const unauthRes = await fetch(`${BASE_URL}/api/settings`);
    assert.equal(unauthRes.status, 401);

    // Invalid login -> 401
    const badLoginRes = await fetch(`${BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ username: ADMIN_USER, password: 'WrongPassword123!' })
    });
    assert.equal(badLoginRes.status, 401);

    // Valid Admin login -> 200 + session cookie + CSRF token
    const loginRes = await fetch(`${BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: JSON.stringify({ username: ADMIN_USER, password: ADMIN_PASS })
    });
    assert.equal(loginRes.status, 200);
    adminCookie = extractCookiesHeader(loginRes);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.ok, true);
    assert.ok(loginJson.csrfToken);
    adminCsrfToken = loginJson.csrfToken;

    // Check /api/admin/me
    const meRes = await fetch(`${BASE_URL}/api/admin/me`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(meRes.status, 200);
    const meJson = await meRes.json();
    assert.equal(meJson.ok, true);
    assert.equal(meJson.user.username, ADMIN_USER);

    // Check protected GET endpoints
    for (const ep of [
      '/api/settings',
      '/api/music',
      '/api/chats',
      '/api/donations',
      '/api/good-deeds',
      '/api/confessions',
      '/api/admin/traffic',
      '/api/admin/security-logs'
    ]) {
      const res = await fetch(`${BASE_URL}${ep}`, {
        headers: { Cookie: adminCookie }
      });
      assert.equal(res.status, 200, `Expected 200 on ${ep}`);
      const data = await res.json();
      assert.equal(data.ok, true, `Expected ok:true on ${ep}`);
    }

    // Mutating Admin POST without CSRF token -> 403
    const noCsrfRes = await fetch(`${BASE_URL}/api/donations/manual`, {
      method: 'POST',
      headers: {
        Cookie: adminCookie,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ donorName: 'Phêrô Tài', amount: 100000 })
    });
    assert.equal(noCsrfRes.status, 403);

    // Mutating Admin POST with valid CSRF token -> 200
    const manualDonRes = await fetch(`${BASE_URL}/api/donations/manual`, {
      method: 'POST',
      headers: {
        Cookie: adminCookie,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Admin-CSRF': adminCsrfToken
      },
      body: JSON.stringify({
        donorName: 'Phêrô Tài',
        amount: SAMPLE_DONATION_VND,
        message: 'Dâng hiến xây dựng giáo xứ',
        status: 'approved'
      })
    });
    assert.equal(manualDonRes.status, 200);
    const manualDonJson = await manualDonRes.json();
    assert.equal(manualDonJson.ok, true);

    // Upload a valid PNG to Good Deeds Wall (`POST /api/good-deeds/upload`)
    const validPngBuffer = Buffer.alloc(VALID_PNG_SIZE_BYTES);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(validPngBuffer, 0);
    const uploadUrl =
      `${BASE_URL}/api/good-deeds/upload?` +
      new URLSearchParams({
        authorName: 'Maria Thảo',
        story: 'Cùng hội Bác Ái phát 100 suất cháo ấm cho bệnh nhân nghèo.'
      }).toString();

    const uploadDeedRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Cookie: browserCookie,
        'Content-Type': 'image/png',
        'X-Requested-With': 'XMLHttpRequest'
      },
      body: validPngBuffer
    });
    assert.equal(uploadDeedRes.status, 200);
    const uploadDeedJson = await uploadDeedRes.json();
    assert.equal(uploadDeedJson.ok, true);
    const deedId = uploadDeedJson.submission.id;

    // Approve Good Deed as Admin
    const approveDeedRes = await fetch(`${BASE_URL}/api/good-deeds/${deedId}/approve`, {
      method: 'POST',
      headers: {
        Cookie: adminCookie,
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Admin-CSRF': adminCsrfToken
      },
      body: JSON.stringify({ status: 'approved' })
    });
    assert.equal(approveDeedRes.status, 200);
  });

  await t.test('3. Socket.IO Realtime: church:init, player:join, candle, chat, and Confessional flow', async () => {
    const client = await createPollingSocketClient(browserCookie);

    // Poll initial packets (`40{...}` and `42["church:init", ...]`)
    let hasInitEvent = false;
    for (let attempt = 0; attempt < 4 && !hasInitEvent; attempt++) {
      const pkts = await client.pollPackets();
      if (pkts.some((p) => p.includes('"church:init"'))) {
        hasInitEvent = true;
      }
    }
    assert.ok(hasInitEvent, 'Should receive church:init snapshot on connection');

    // 1. Join the 3D Cathedral
    const joinAck = await client.emitWithAck('player:join', {
      nickname: 'Giuse E2E',
      gender: 'male',
      outfitId: 1,
      bodyType: 'balanced',
      hairId: 0,
      accessoryId: 0
    });
    assert.equal(joinAck.ok, true);
    assert.equal(joinAck.queued, false);
    assert.equal(joinAck.player.nickname, 'Giuse E2E');

    // 2. Light a votive candle
    const candleAck = await client.emitWithAck('player:lightCandle', {
      index: 25,
      prayer: 'Xin Chúa ban bình an cho toàn giáo xứ'
    });
    assert.equal(candleAck.ok, true);

    // 3. Send a cathedral chat message
    const chatAck = await client.emitWithAck('player:chat', {
      message: 'Bình an của Chúa ở cùng anh chị em!'
    });
    assert.equal(chatAck.ok, true);

    // 4. Enter the Confessional Booth, confess, complete penance, and leave
    const enterConfAck = await client.emitWithAck('confessional:enterOrQueue', {});
    assert.equal(enterConfAck.ok, true);
    assert.equal(enterConfAck.status, 'active');

    const confMsgAck = await client.emitWithAck('confessional:message', {
      message: 'Thưa Cha, con trót nóng giận và thiếu kiên nhẫn với người thân.'
    });
    assert.equal(confMsgAck.ok, true);
    assert.ok(confMsgAck.priestTurn && confMsgAck.priestTurn.text);

    const penanceAck = await client.emitWithAck('confessional:completePenance', {});
    assert.equal(penanceAck.ok, true);
    assert.ok(penanceAck.absolutionTurn && penanceAck.absolutionTurn.isAbsolution);

    const leaveConfAck = await client.emitWithAck('confessional:leave', {});
    assert.equal(leaveConfAck.ok, true);

    // 5. Leave the Cathedral cleanly
    const leaveAck = await client.emitWithAck('player:leave', {});
    assert.equal(leaveAck.ok, true);
  });

  await t.test('4. Admin Socket.IO commands: Holy Mass lifecycle, settings update, bell, and logout', async () => {
    const adminSocket = await createPollingSocketClient(adminCookie);

    let hasAdminInit = false;
    for (let attempt = 0; attempt < 4 && !hasAdminInit; attempt++) {
      const pkts = await adminSocket.pollPackets();
      if (pkts.some((p) => p.includes('"church:init"'))) {
        hasAdminInit = true;
      }
    }
    assert.ok(hasAdminInit, 'Admin socket should receive church:init with admin data');

    const updateAck = await adminSocket.emitWithAck('admin:updateSettings', {
      churchTitle: 'NHÀ THỜ CÔNG GIÁO 3D (E2E)',
      ambientBotsEnabled: true,
      ambientBotsCount: 4
    });
    assert.equal(updateAck.ok, true);
    assert.equal(updateAck.settings.churchTitle, 'NHÀ THỜ CÔNG GIÁO 3D (E2E)');

    const startMassAck = await adminSocket.emitWithAck('admin:startMass', {});
    assert.equal(startMassAck.ok, true);

    const nextStepAck = await adminSocket.emitWithAck('admin:nextMassStep', {});
    assert.equal(nextStepAck.ok, true);

    const stopMassAck = await adminSocket.emitWithAck('admin:stopMass', {});
    assert.equal(stopMassAck.ok, true);

    const bellAck = await adminSocket.emitWithAck('admin:ringTowerBell', {});
    assert.equal(bellAck.ok, true);

    const announceAck = await adminSocket.emitWithAck('admin:broadcastAnnouncement', {
      message: 'Xin mời cộng đoàn hiệp ý cầu nguyện tối nay.',
      bell: 'altar'
    });
    assert.equal(announceAck.ok, true);

    // Logout Admin HTTP session
    const logoutRes = await fetch(`${BASE_URL}/api/admin/logout`, {
      method: 'POST',
      headers: {
        Cookie: adminCookie,
        'X-Requested-With': 'XMLHttpRequest',
        'X-Admin-CSRF': adminCsrfToken
      }
    });
    assert.equal(logoutRes.status, 200);
  });
});
