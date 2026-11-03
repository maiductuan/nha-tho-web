require('./env');
const fs = require('fs');
const path = require('path');
const http = require('http');
const zlib = require('zlib');
const crypto = require('crypto');
const express = require('express');
const { Server } = require('socket.io');

const {
  DATA_DIR,
  DB_PATH,
  initDatabase,
  closeDatabase,
  getPostgresHealth,
  saveWebChatMessage,
  getRecentWebChats,
  queryWebChatHistory,
  deleteWebChatMessage,
  clearWebChatHistory,
  exportWebChatsAsCsv,
  loadPersistedSettings,
  savePersistedSettings,
  loadAppStateJson,
  saveAppStateJson,
  createWebDonation,
  getWebDonationById,
  getPublicDonationsSnapshot,
  countPendingDonations,
  countClientPendingDonations,
  queryAdminDonations,
  updateWebDonationStatus,
  deleteWebDonation,
  clearWebDonations,
  exportWebDonationsAsCsv,
  createOrUpdateConfessionRecord,
  queryAdminConfessions,
  deleteWebConfession,
  clearWebConfessions,
  exportWebConfessionsAsCsv,
  recordTrafficMetricPoint,
  pruneOldTrafficMetrics,
  queryTrafficTimeline,
  exportTrafficTimelineAsCsv,
  createGoodDeedPost,
  getGoodDeedById,
  getGoodDeedByIpHash,
  getPublicGoodDeedsSnapshot,
  countPendingGoodDeeds,
  queryAdminGoodDeeds,
  updateGoodDeedStatus,
  deleteGoodDeedPost,
  clearGoodDeeds,
  exportGoodDeedsAsCsv
} = require('./db');

const {
  initRedis,
  closeRedis,
  getRedisHealth,
  cacheGetJson,
  cacheSetJson,
  cacheDel,
  tryAcquireCooldown
} = require('./redis_cache');

const {
  FIRST_READINGS_POOL,
  LITURGY_SETS,
  hydrateMassRandomHistory,
  exportMassRandomHistory,
  buildMassSessionRites
} = require('./liturgy');
const {
  PRIEST_VOICE_STYLES,
  CORE_CONGREGATION_TEXTS,
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  getTtsRequestMeta,
  synthesizeTtsBuffer,
  getCachedDialogueDurationMs,
  measureDialogueDurationMs,
  prewarmDialogueTurns,
  stopPrewarmQueue
} = require('./tts_engine');
const {
  SECRETS_DIR,
  ensureInitialAdminAccount,
  authenticateRequest,
  requireAdminPage,
  requireAdminApi,
  authenticateSocketHandshake,
  requireSocketAdmin,
  attachAdminSocketLifecycle,
  isSecureRequest,
  shouldRequireHttpsAdmin,
  enforceHttpsAdmin,
  registerAdminAuthRoutes
} = require('./auth');
const {
  computePewSeatWorldCoords,
  createAiParishionerDirector
} = require('./ai_parishioners');
const { BOOTH_WORLD_INFO, createConfessionalManager } = require('./confessional');
const {
  LOGS_DIR,
  SERVER_LOG_FILE,
  ANOMALY_LOG_FILE,
  getRequestClientIp,
  getSocketClientIp,
  logServerEvent,
  triggerAnomaly,
  recordSecuritySignal,
  createRequestMonitoringMiddleware,
  startRuntimeAnomalyMonitor,
  stopRuntimeAnomalyMonitor,
  getSecurityMonitoringSnapshot,
  clearSecurityLogs,
  exportSecurityLogsAsCsv
} = require('./logger');

// ============================================================================
// NHÀ THỜ ONLINE 3D — STANDALONE MULTIPLAYER WEB EDITION (PORT 3889)
// ============================================================================
const PORT =
  process.env.PORT !== undefined && String(process.env.PORT).trim() !== ''
    ? Number(process.env.PORT)
    : 3889;
const ADMIN_VIEWS_DIR = path.join(__dirname, 'admin_views');
const PUBLIC_ASSETS_DIR = path.join(DATA_DIR, 'public_assets');
const GOOD_DEEDS_DIR = path.join(PUBLIC_ASSETS_DIR, 'good_deeds');
const MUSIC_DIR = path.join(__dirname, 'public', 'music');
const TRACKS_JSON_PATH = path.join(MUSIC_DIR, 'tracks.json');
const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.ogg', '.wav', '.m4a']);
const GOOD_DEED_FILENAME_RE = /^deed_[a-z0-9_]+\.(png|jpg|jpeg|webp)$/i;
const GOOD_DEED_MAX_STORY_LEN = 200;
const TOTAL_CANDLES = 72;
const TOTAL_PEW_SEATS = 336;
const TOTAL_KNEEL_SLOTS = 15;
let serverReady = false;

try {
  fs.mkdirSync(PUBLIC_ASSETS_DIR, { recursive: true });
  fs.mkdirSync(GOOD_DEEDS_DIR, { recursive: true });
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const legacyQr = path.join(DATA_DIR, `custom_donation_qr${ext}`);
    const isolatedQr = path.join(PUBLIC_ASSETS_DIR, `custom_donation_qr${ext}`);
    if (fs.existsSync(legacyQr) && !fs.existsSync(isolatedQr)) {
      fs.renameSync(legacyQr, isolatedQr);
    }
  }
} catch (_e) {}

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') {
  app.set('trust proxy', 1);
}
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  maxHttpBufferSize: 32 * 1024
});

// Zero-dependency streaming HTTP Brotli/Gzip compression for HTML, CSS, JS, JSON, SVG & CSV (>1KB)
const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(text\/|application\/(javascript|ecmascript|x-javascript|json|manifest\+json|xml|xhtml\+xml)|image\/svg\+xml)/i;

function createHttpCompressionMiddleware() {
  return (req, res, next) => {
    if (req.method === 'HEAD' || req.headers['x-no-compression'] || req.headers.range) {
      return next();
    }
    const accept = String(req.headers['accept-encoding'] || '');
    const supportsBr = /\bbr\b/.test(accept);
    const supportsGzip = /\bgzip\b/.test(accept);
    if (!supportsBr && !supportsGzip) {
      return next();
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    const origWriteHead = res.writeHead.bind(res);

    let decided = false;
    let compressor = null;
    let pendingStatusArgs = null;

    function appendVaryAcceptEncoding() {
      const prev = res.getHeader('Vary');
      if (!prev) {
        res.setHeader('Vary', 'Accept-Encoding');
      } else {
        const str = Array.isArray(prev) ? prev.join(', ') : String(prev);
        if (!/accept-encoding/i.test(str)) {
          res.setHeader('Vary', `${str}, Accept-Encoding`);
        }
      }
    }

    function shouldCompress(firstChunkLen) {
      const code = pendingStatusArgs ? pendingStatusArgs[0] : res.statusCode;
      if (code !== 200) return false;
      if (res.getHeader('Content-Encoding')) return false;
      const cc = String(res.getHeader('Cache-Control') || '');
      if (/no-transform/i.test(cc)) return false;
      const ct = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_CONTENT_TYPE_RE.test(ct)) return false;
      const cl = Number(res.getHeader('Content-Length'));
      if (Number.isFinite(cl) && cl > 0 && cl < 1024) return false;
      if (!Number.isFinite(cl) && firstChunkLen !== null && firstChunkLen < 1024) return false;
      return true;
    }

    function decide(firstChunkLen) {
      if (decided) return;
      decided = true;

      if (!shouldCompress(firstChunkLen)) {
        if (pendingStatusArgs) {
          origWriteHead(...pendingStatusArgs);
          pendingStatusArgs = null;
        }
        return;
      }

      appendVaryAcceptEncoding();
      res.removeHeader('Content-Length');
      const encoding = supportsBr ? 'br' : 'gzip';
      res.setHeader('Content-Encoding', encoding);

      if (pendingStatusArgs) {
        if (pendingStatusArgs.length > 1 && typeof pendingStatusArgs[pendingStatusArgs.length - 1] === 'object') {
          const hdrs = pendingStatusArgs[pendingStatusArgs.length - 1];
          delete hdrs['Content-Length'];
          delete hdrs['content-length'];
        }
        origWriteHead(...pendingStatusArgs);
        pendingStatusArgs = null;
      }

      compressor =
        encoding === 'br'
          ? zlib.createBrotliCompress({
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 }
            })
          : zlib.createGzip({ level: 6 });

      compressor.on('data', (chunk) => {
        if (!origWrite(chunk)) {
          compressor.pause();
        }
      });
      res.on('drain', () => {
        if (compressor) compressor.resume();
      });
      compressor.on('drain', () => {
        res.emit('drain');
      });
      compressor.on('end', () => {
        origEnd();
      });
      compressor.on('error', () => {
        try {
          origEnd();
        } catch (_e) {}
      });
    }

    res.writeHead = function writeHeadHook(...args) {
      if (!decided) {
        pendingStatusArgs = args;
        return res;
      }
      return origWriteHead(...args);
    };

    res.write = function writeHook(chunk, encoding, cb) {
      const buf =
        chunk === undefined || chunk === null
          ? null
          : Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined);
      if (!decided) {
        decide(null);
      }
      if (!compressor) {
        return origWrite(chunk, encoding, cb);
      }
      return buf ? compressor.write(buf, cb) : true;
    };

    res.end = function endHook(chunk, encoding, cb) {
      const buf =
        chunk === undefined || chunk === null || typeof chunk === 'function'
          ? null
          : Buffer.isBuffer(chunk)
            ? chunk
            : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined);
      const finalCb =
        typeof chunk === 'function' ? chunk : typeof encoding === 'function' ? encoding : cb;
      if (!decided) {
        decide(buf ? buf.length : 0);
      }
      if (!compressor) {
        return origEnd(chunk, encoding, cb);
      }
      if (finalCb) {
        res.once('finish', finalCb);
      }
      if (buf) {
        compressor.end(buf);
      } else {
        compressor.end();
      }
      return res;
    };

    next();
  };
}

function computeIndexImportMapCspHash() {
  try {
    const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'), 'utf8');
    const match = /<script\s+type=["']importmap["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
    if (!match) return '';
    const digest = crypto.createHash('sha256').update(match[1].replace(/\r\n/g, '\n'), 'utf8').digest('base64');
    return `'sha256-${digest}'`;
  } catch (_e) {
    return '';
  }
}

const IMPORTMAP_CSP_HASH = computeIndexImportMapCspHash();
const GLOBAL_CSP_HEADER = [
  "default-src 'self'",
  `script-src 'self'${IMPORTMAP_CSP_HASH ? ` ${IMPORTMAP_CSP_HASH}` : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://img.vietqr.io",
  "media-src 'self' blob: data:",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'"
].join('; ');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', GLOBAL_CSP_HEADER);
  next();
});

app.use(createHttpCompressionMiddleware());
app.use(createRequestMonitoringMiddleware());
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));

// ============================================================================
// BROWSER-LEVEL SINGLE-SESSION IDENTITY COOKIE (1 BROWSER = 1 ACTIVE USER)
// ============================================================================
const BROWSER_UID_COOKIE_NAME = 'nha_tho_browser_uid';

function loadOrGenerateBrowserHmacSecret() {
  const envSecret = String(process.env.BROWSER_TOKEN_SECRET || '').trim();
  if (envSecret.length >= 32) {
    return envSecret;
  }
  try {
    fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
    const secretFile = path.join(SECRETS_DIR, 'browser_token_secret');
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf8').trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, `${generated}\n`, { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(secretFile, 0o600);
    } catch (_e) {}
    return generated;
  } catch (_e) {
    return crypto.randomBytes(32).toString('hex');
  }
}

const BROWSER_UID_HMAC_SECRET = loadOrGenerateBrowserHmacSecret();

function derivePublicPlayerIdFromBrowserUid(browserId) {
  if (!browserId || typeof browserId !== 'string') return '';
  const digest = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`public_entity:${browserId}`)
    .digest('hex')
    .slice(0, 20);
  return `pub_${digest}`;
}

function parseCookieHeader(cookieHeader) {
  const out = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch (_e) {
      out[key] = rawVal;
    }
  }
  return out;
}

function signBrowserUid(browserId) {
  const sig = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(String(browserId))
    .digest('hex')
    .slice(0, 24);
  return `${browserId}.${sig}`;
}

function verifySignedBrowserUid(rawCookie) {
  if (!rawCookie || typeof rawCookie !== 'string') return null;
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;
  const browserId = rawCookie.slice(0, dotIdx).trim();
  const providedSig = rawCookie.slice(dotIdx + 1).trim();
  if (!/^brw_[a-f0-9]{20}$/.test(browserId) || !/^[a-f0-9]{24}$/.test(providedSig)) {
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(browserId)
    .digest('hex')
    .slice(0, 24);
  try {
    const bufA = Buffer.from(providedSig, 'hex');
    const bufB = Buffer.from(expectedSig, 'hex');
    if (bufA.length !== bufB.length) return null;
    return crypto.timingSafeEqual(bufA, bufB) ? browserId : null;
  } catch (_e) {
    return null;
  }
}

function buildBrowserUidCookieHeader(signedVal, req) {
  const attrs = [
    `${BROWSER_UID_COOKIE_NAME}=${encodeURIComponent(signedVal)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=31536000'
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

// Redirect legacy /admin.html path to protected /admin route
app.get('/admin.html', (req, res) => {
  if (!enforceHttpsAdmin(req, res, { isApi: false })) return;
  res.redirect('/admin');
});

// Admin Login & Protected Admin Dashboard Assets (NOT exposed in public/)
app.get('/admin/admin.css', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.css'));
});

app.get('/admin/admin-login.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin-login.js'));
});

app.get('/admin/login', async (req, res) => {
  if (!enforceHttpsAdmin(req, res, { isApi: false })) return;
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const principal = await authenticateRequest(req);
    if (principal && principal.role === 'admin') {
      return res.redirect('/admin');
    }
  } catch (_e) {}
  return res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin-login.html'));
});

app.get('/admin', requireAdminPage, (_req, res) => {
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.html'));
});

app.get('/admin/admin.js', requireAdminPage, (_req, res) => {
  res.sendFile(path.join(ADMIN_VIEWS_DIR, 'admin.js'));
});

// Ensure every browser receives a tamper-proof HttpOnly identity cookie ONLY on HTML entry navigation
app.use((req, res, next) => {
  if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
    const cookies = parseCookieHeader(req.headers.cookie);
    let browserId = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
    if (!browserId) {
      browserId = `brw_${crypto.randomBytes(10).toString('hex')}`;
      res.append('Set-Cookie', buildBrowserUidCookieHeader(signBrowserUid(browserId), req));
    }
    req.browserUid = browserId;
    req.browserPlayerId = derivePublicPlayerIdFromBrowserUid(browserId);
  }
  next();
});

app.use(
  '/vendor/three',
  express.static(path.join(__dirname, 'node_modules', 'three'), {
    maxAge: '365d',
    immutable: true
  })
);
app.use(
  express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
      if (/\.(mp3|ogg|wav|m4a)$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=604800');
      } else if (/\.html$/i.test(filePath) || /tracks\.json$/i.test(filePath)) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      } else if (/\.(css|js)$/i.test(filePath)) {
        const hasVersionTag = Boolean(res.req && res.req.query && res.req.query.v);
        res.setHeader(
          'Cache-Control',
          hasVersionTag ? 'public, max-age=86400' : 'no-cache, must-revalidate'
        );
      }
    }
  })
);

let memoryPlaylistCache = null;

async function scanMusicPlaylistAsync() {
  await fs.promises.mkdir(MUSIC_DIR, { recursive: true });
  let metaList = [];
  try {
    const rawMeta = await fs.promises.readFile(TRACKS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(rawMeta);
    if (Array.isArray(parsed)) metaList = parsed;
  } catch (_e) {
    metaList = [];
  }

  const metaByFile = new Map();
  for (const item of metaList) {
    if (item && item.filename) metaByFile.set(item.filename, item);
  }

  const dirEntries = await fs.promises.readdir(MUSIC_DIR);
  const files = dirEntries.filter((f) => ALLOWED_AUDIO_EXTS.has(path.extname(f).toLowerCase()));
  const fileSet = new Set(files);

  const statEntries = await Promise.all(
    files.map(async (f) => {
      try {
        const st = await fs.promises.stat(path.join(MUSIC_DIR, f));
        return [f, st.size];
      } catch (_e) {
        return [f, 0];
      }
    })
  );
  const sizeByFile = new Map(statEntries);

  const tracks = [];
  for (const m of metaList) {
    if (m && m.filename && fileSet.has(m.filename)) {
      tracks.push({
        filename: m.filename,
        title: m.title || path.basename(m.filename, path.extname(m.filename)),
        url: `/music/${encodeURIComponent(m.filename)}`,
        sizeBytes: sizeByFile.get(m.filename) || 0
      });
    }
  }
  for (const f of files) {
    if (!metaByFile.has(f)) {
      tracks.push({
        filename: f,
        title: path.basename(f, path.extname(f)).replace(/[-_]+/g, ' '),
        url: `/music/${encodeURIComponent(f)}`,
        sizeBytes: sizeByFile.get(f) || 0
      });
    }
  }
  memoryPlaylistCache = tracks;
  return tracks;
}

const MUSIC_PLAYLIST_CACHE_KEY = 'music:playlist';
let memoryPlaylistExpiresAt = 0;

async function getMusicPlaylistCached({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && Array.isArray(memoryPlaylistCache) && now < memoryPlaylistExpiresAt) {
    return memoryPlaylistCache;
  }
  if (!forceRefresh) {
    const cached = await cacheGetJson(MUSIC_PLAYLIST_CACHE_KEY);
    if (Array.isArray(cached)) {
      memoryPlaylistCache = cached;
      memoryPlaylistExpiresAt = now + 60000;
      return cached;
    }
  }
  const tracks = await scanMusicPlaylistAsync();
  memoryPlaylistExpiresAt = Date.now() + 60000;
  await cacheSetJson(MUSIC_PLAYLIST_CACHE_KEY, tracks, 120);
  return tracks;
}

function getMusicPlaylistFastSync() {
  if (Array.isArray(memoryPlaylistCache)) {
    return memoryPlaylistCache;
  }
  getMusicPlaylistCached({ forceRefresh: true }).catch(() => {});
  return [];
}

const DEFAULT_SETTINGS = {
  churchTitle: 'NHÀ THỜ BÌNH AN',
  welcomeNotice: 'Chào mừng bạn bước vào Nhà Thờ Online 3D — Chúc bạn cùng gia đình luôn bình an!',
  timeOverrideMode: 'auto', // 'auto' | 'day' | 'sunset' | 'night' (controlled exclusively by Admin)
  audioEnabled: true,
  musicMode: 'mp3', // 'mp3' | 'synth' | 'off'
  currentTrackFile: '01-ave-maria-hoa-tau.mp3',
  musicShuffle: false,
  musicVolume: 0.28,
  bellVolume: 0.65,
  ttsEnabled: true,
  ttsVolume: 0.88,
  chatCooldownMs: 650,
  maxRealPlayers: 100,
  ambientBotsEnabled: true,
  ambientBotsCount: 14,
  // Holy Mass (Thánh Lễ)
  massScheduleEnabled: true,
  massScheduleMode: 'fixed', // 'fixed' | 'interval'
  massTimes: '05:30, 17:30, 20:00',
  massIntervalMinutes: 30, // 15..720 minutes (e.g. 30 = mỗi 30 phút 1 lần)
  massIntervalAllDay: true,
  massIntervalStart: '05:00',
  massIntervalEnd: '22:30',
  massTitle: 'THÁNH LỄ CẦU BÌNH AN',
  massPriestName: 'Cha Giuse',
  massPace: 'standard', // 'solemn' | 'standard' | 'compact'
  massShowCountdownBanner: true,
  massVoiceEnabled: true,
  massPriestVoiceStyle: 'warm_baritone',
  massLiturgySetMode: 'random',
  // Bảng Công Ích (2 bên 3D & UI) + Donate Chuyển Khoản / Quét QR
  donationEnabled: true,
  donationAutoApprove: false,
  donationShowAmount: true,
  donationMaxMsgLen: 80,
  donationBankId: 'MB',
  donationBankName: 'MB Bank',
  donationAccountNo: '',
  donationAccountName: 'NHA THO BINH AN',
  donationTransferPrefix: 'CONGICH',
  donationCustomQrFile: '',
  donationCustomQrUpdatedAt: 0,
  donationTitleLeft: 'BẢNG VÀNG TOP CÔNG ÍCH',
  donationTitleRight: 'CÔNG ÍCH GẦN ĐÂY'
};

const ALLOWED_QR_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const CUSTOM_QR_FILENAME_RE = /^custom_donation_qr\.(png|jpg|jpeg|webp)$/;
const SAFE_TRACK_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(mp3|ogg|wav|m4a)$/i;

function parseSingleTimeToken(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return null;
  let hh = NaN;
  let mm = NaN;
  const colonMatch = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (colonMatch) {
    hh = Number(colonMatch[1]);
    mm = Number(colonMatch[2]);
  } else {
    const hMatch = /^(\d{1,2})[hH](\d{1,2})?$/.exec(s);
    if (hMatch) {
      hh = Number(hMatch[1]);
      mm = hMatch[2] !== undefined && hMatch[2] !== '' ? Number(hMatch[2]) : 0;
    }
  }
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return {
    hh,
    mm,
    totalMinutes: hh * 60 + mm,
    label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  };
}

function normalizeTimeHHMM(raw, fallback = '05:00') {
  const parsed = parseSingleTimeToken(raw);
  return parsed ? parsed.label : fallback;
}

const INSTRUMENTAL_BG_TRACKS = new Set([
  '01-ave-maria-hoa-tau.mp3',
  '04-amazing-grace-dan-organ.ogg',
  '06-banh-thien-than-panis-angelicus.ogg'
]);

function sanitizeTrackFilename(rawTrack, fallbackTrack = '01-ave-maria-hoa-tau.mp3') {
  const cand = String(rawTrack || '').trim();
  const baseSafe = INSTRUMENTAL_BG_TRACKS.has(fallbackTrack)
    ? fallbackTrack
    : '01-ave-maria-hoa-tau.mp3';
  if (!SAFE_TRACK_FILENAME_RE.test(cand) || cand.includes('..') || !INSTRUMENTAL_BG_TRACKS.has(cand)) {
    return baseSafe;
  }
  return cand;
}

function sanitizeSettings(partial = {}, base = DEFAULT_SETTINGS) {
  const merged = { ...base, ...partial };
  const rawQr = String(merged.donationCustomQrFile ?? '').trim();
  const safeQr = CUSTOM_QR_FILENAME_RE.test(rawQr) ? rawQr : '';
  return {
    churchTitle: String(merged.churchTitle || DEFAULT_SETTINGS.churchTitle).trim().slice(0, 48),
    welcomeNotice: String(merged.welcomeNotice ?? DEFAULT_SETTINGS.welcomeNotice).trim().slice(0, 180),
    timeOverrideMode: ['auto', 'day', 'sunset', 'night'].includes(merged.timeOverrideMode)
      ? merged.timeOverrideMode
      : 'auto',
    audioEnabled: Boolean(merged.audioEnabled),
    musicMode: ['mp3', 'synth', 'off'].includes(merged.musicMode) ? merged.musicMode : 'mp3',
    currentTrackFile: sanitizeTrackFilename(
      merged.currentTrackFile,
      base && base.currentTrackFile ? base.currentTrackFile : DEFAULT_SETTINGS.currentTrackFile
    ),
    musicShuffle: Boolean(merged.musicShuffle),
    musicVolume: Math.min(1, Math.max(0, Number(merged.musicVolume ?? 0.42))),
    bellVolume: Math.min(1, Math.max(0, Number(merged.bellVolume ?? 0.65))),
    ttsEnabled: Boolean(merged.ttsEnabled),
    ttsVolume: Math.min(1, Math.max(0, Number(merged.ttsVolume ?? 0.88))),
    chatCooldownMs: Math.min(5000, Math.max(250, Number(merged.chatCooldownMs ?? 650))),
    maxRealPlayers: Math.min(500, Math.max(1, Math.round(Number(merged.maxRealPlayers ?? 100)))),
    ambientBotsEnabled: Boolean(merged.ambientBotsEnabled),
    ambientBotsCount: Math.min(28, Math.max(2, Math.round(Number(merged.ambientBotsCount ?? 14)))),
    massScheduleEnabled: Boolean(merged.massScheduleEnabled),
    massScheduleMode: merged.massScheduleMode === 'interval' ? 'interval' : 'fixed',
    massTimes: String(merged.massTimes || '05:30, 17:30, 20:00').trim().slice(0, 600),
    massIntervalMinutes: Math.min(
      720,
      Math.max(15, Math.round(Number(merged.massIntervalMinutes ?? 30) || 30))
    ),
    massIntervalAllDay: merged.massIntervalAllDay !== false,
    massIntervalStart: normalizeTimeHHMM(merged.massIntervalStart, '05:00'),
    massIntervalEnd: normalizeTimeHHMM(merged.massIntervalEnd, '22:30'),
    massTitle: String(merged.massTitle || 'THÁNH LỄ CẦU BÌNH AN').trim().slice(0, 56),
    massPriestName: String(merged.massPriestName || 'Cha Giuse').trim().slice(0, 36),
    massPace: ['solemn', 'standard', 'compact'].includes(merged.massPace)
      ? merged.massPace
      : 'standard',
    massShowCountdownBanner: Boolean(merged.massShowCountdownBanner),
    massVoiceEnabled: Boolean(merged.massVoiceEnabled),
    massPriestVoiceStyle: ['warm_baritone', 'elder_pastor', 'bright_clear'].includes(
      merged.massPriestVoiceStyle
    )
      ? merged.massPriestVoiceStyle
      : 'warm_baritone',
    massLiturgySetMode: LITURGY_SETS.some((s) => s.id === merged.massLiturgySetMode)
      ? merged.massLiturgySetMode
      : 'random',
    donationEnabled: merged.donationEnabled !== false,
    donationAutoApprove: Boolean(merged.donationAutoApprove),
    donationShowAmount: merged.donationShowAmount !== false,
    donationMaxMsgLen: Math.min(120, Math.max(30, Math.round(Number(merged.donationMaxMsgLen ?? 80)))),
    donationBankId: String(merged.donationBankId || 'MB')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .toUpperCase()
      .slice(0, 20) || 'MB',
    donationBankName: String(merged.donationBankName || 'MB Bank').trim().slice(0, 42),
    donationAccountNo: String(merged.donationAccountNo ?? '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 30),
    donationAccountName: String(merged.donationAccountName ?? 'NHA THO BINH AN')
      .replace(/[\r\n\t<>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 52),
    donationTransferPrefix:
      String(merged.donationTransferPrefix || 'CONGICH')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'D')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 14) || 'CONGICH',
    donationCustomQrFile: safeQr,
    donationCustomQrUpdatedAt: safeQr ? Number(merged.donationCustomQrUpdatedAt) || 0 : 0,
    donationTitleLeft: (() => {
      const raw = String(merged.donationTitleLeft || '').trim();
      if (!raw || raw === 'BẢNG VÀNG CÔNG ÍCH') return 'BẢNG VÀNG TOP CÔNG ÍCH';
      return raw.slice(0, 36);
    })(),
    donationTitleRight: (() => {
      const raw = String(merged.donationTitleRight || '').trim();
      if (!raw || raw === 'CÔNG ÍCH MỚI NHẤT') return 'CÔNG ÍCH GẦN ĐÂY';
      return raw.slice(0, 36);
    })()
  };
}

function sanitizePublicSettings(s = DEFAULT_SETTINGS) {
  if (!s || typeof s !== 'object') return { ...DEFAULT_SETTINGS };
  if (s.donationEnabled === false) {
    return {
      ...s,
      donationAccountNo: '',
      donationAccountName: '',
      donationCustomQrFile: '',
      donationCustomQrUpdatedAt: 0
    };
  }
  return { ...s };
}

function sanitizePublicDonationEntry(item, { showAmount = true } = {}) {
  if (!item || typeof item !== 'object') return null;
  const out = {
    id: item.id,
    donorName: item.donorName,
    amount: showAmount ? item.amount : null,
    message: item.message || '',
    status: item.status || 'approved',
    createdAt: item.createdAt,
    approvedAt: item.approvedAt
  };
  if (item.donationsCount !== undefined) {
    out.donationsCount = item.donationsCount;
  }
  return out;
}

function sanitizePublicDonationsSnapshot(snap, s = DEFAULT_SETTINGS) {
  if (!snap || typeof snap !== 'object' || (s && s.donationEnabled === false)) {
    return {
      topDonations: [],
      recentDonations: [],
      totalApprovedCount: 0,
      totalApprovedAmount: null
    };
  }
  const showAmount = !s || s.donationShowAmount !== false;
  return {
    topDonations: Array.isArray(snap.topDonations)
      ? snap.topDonations.map((it) => sanitizePublicDonationEntry(it, { showAmount })).filter(Boolean)
      : [],
    recentDonations: Array.isArray(snap.recentDonations)
      ? snap.recentDonations.map((it) => sanitizePublicDonationEntry(it, { showAmount })).filter(Boolean)
      : [],
    totalApprovedCount: Number(snap.totalApprovedCount) || 0,
    totalApprovedAmount: showAmount ? Number(snap.totalApprovedAmount) || 0 : null
  };
}

const initialSettings = sanitizeSettings({}, DEFAULT_SETTINGS);

// ============================================================================
// REALTIME MULTIPLAYER CATHEDRAL ROOM STATE
// ============================================================================
const MAX_WAITING_QUEUE_SIZE = 300;

const state = {
  players: new Map(), // playerId -> PlayerRecord
  disconnectTimers: new Map(), // playerId -> timeoutId (brief reconnect grace)
  waitingQueue: [], // FIFO queue when realOnlineCount >= maxRealPlayers
  queueDisconnectTimers: new Map(), // playerId -> timeoutId (brief reconnect grace while queued)
  candles: new Array(TOTAL_CANDLES).fill(null),
  nextCandleCursor: 0,
  totalCandlesLit: 0,
  recentEvents: [],
  settings: initialSettings,
  mass: {
    active: false,
    sessionCounter: 0,
    liturgySetId: '',
    liturgyThemeTitle: '',
    firstReadingTitle: '',
    psalmTitle: '',
    gospelSummary: '',
    selectedHymns: null,
    activeRites: [],
    stepIndex: -1,
    totalSteps: 15,
    riteId: '',
    sectionTitle: '',
    riteTitle: '',
    subtitle: '',
    congregationResponse: '',
    posture: 'sit',
    priestStation: 'hidden',
    priestGesture: 'folded_hands',
    lectorStation: 'hidden',
    lectorGesture: 'folded_hands',
    lectorRoleLabel: '📖 Người Phục Vụ',
    altarEffect: 'none',
    bell: 'none',
    massHymn: null,
    dialogue: [],
    postHymnDelayMs: 0,
    startedAt: null,
    stepStartedAt: null,
    stepDurationMs: 0,
    nextScheduledAtMs: null,
    nextScheduledTimeStr: '',
    customTargetAtMs: null,
    lastAutoTriggeredKey: '',
    announced5MinForAt: null,
    announced1MinForAt: null
  }
};

// Pre-light 8 votive candles on boot across all 4 stands for warm sacred ambiance
for (const idx of [2, 3, 20, 21, 38, 39, 56, 57]) {
  state.candles[idx] = {
    index: idx,
    litBy: 'Nhà Thờ Bình An',
    litAt: Date.now()
  };
}

const VI_TIME_FMT = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

function hasAdminSockets() {
  const rooms = io && io.sockets && io.sockets.adapter && io.sockets.adapter.rooms;
  const adminRoom = rooms && rooms.get('admins');
  return Boolean(adminRoom && adminRoom.size > 0);
}

function pushRecentEvent(type, text) {
  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    time: VI_TIME_FMT.format(new Date()),
    type,
    text
  };
  state.recentEvents.unshift(entry);
  if (state.recentEvents.length > 60) state.recentEvents.length = 60;
  if (hasAdminSockets()) {
    io.to('admins').emit('admin:eventLog', entry);
  }
}

function serializePublicPlayer(p) {
  const masked = !p.isBot && (p.inConfessional || p.inConfessionalQueue) && p.publicShadow;
  const src = masked ? p.publicShadow : p;
  return {
    playerId: p.playerId,
    nickname: p.nickname,
    gender: p.gender,
    outfitId: p.outfitId,
    bodyType: p.bodyType || 'balanced',
    hairId: Number.isFinite(Number(p.hairId)) ? Number(p.hairId) : -1,
    accessoryId: Number.isFinite(Number(p.accessoryId)) ? Number(p.accessoryId) : 0,
    x: Number((Number(src.x) || 0).toFixed(3)),
    y: Number((Number(src.y) || 0).toFixed(3)),
    z: Number((Number(src.z) || 0).toFixed(3)),
    rotY: Number((Number.isFinite(Number(src.rotY)) ? Number(src.rotY) : Math.PI).toFixed(3)),
    pose: masked ? src.pose || 'standing' : p.pose,
    pewSeat: masked ? (src.pewSeat ?? null) : p.pewSeat,
    kneelSlot: masked ? (src.kneelSlot ?? null) : p.kneelSlot,
    holdingCandle: masked ? false : Boolean(p.holdingCandle),
    isBot: Boolean(p.isBot),
    joinedAt: p.joinedAt,
    messagesCount: p.messagesCount || 0,
    candlesLitCount: p.candlesLitCount || 0
  };
}

function serializeAdminPlayer(p) {
  const realPose = p.inConfessional
    ? 'confessing'
    : p.inConfessionalQueue
      ? 'queuing_confession'
      : p.pose;
  return {
    playerId: p.playerId,
    nickname: p.nickname,
    gender: p.gender,
    outfitId: p.outfitId,
    bodyType: p.bodyType || 'balanced',
    hairId: Number.isFinite(Number(p.hairId)) ? Number(p.hairId) : -1,
    accessoryId: Number.isFinite(Number(p.accessoryId)) ? Number(p.accessoryId) : 0,
    x: Number((Number(p.x) || 0).toFixed(3)),
    y: Number((Number(p.y) || 0).toFixed(3)),
    z: Number((Number(p.z) || 0).toFixed(3)),
    rotY: Number((Number.isFinite(Number(p.rotY)) ? Number(p.rotY) : Math.PI).toFixed(3)),
    pose: realPose,
    pewSeat: p.pewSeat,
    kneelSlot: p.kneelSlot,
    holdingCandle: Boolean(p.holdingCandle),
    isBot: Boolean(p.isBot),
    joinedAt: p.joinedAt,
    messagesCount: p.messagesCount || 0,
    candlesLitCount: p.candlesLitCount || 0
  };
}

const serializePlayer = serializePublicPlayer;

function getPublicOnlinePlayersList() {
  return Array.from(state.players.values()).map(serializePublicPlayer);
}

function getAdminOnlinePlayersList() {
  return Array.from(state.players.values()).map(serializeAdminPlayer);
}

function broadcastPlayerUpdated(player) {
  if (!player) return;
  io.to('cathedral_viewers').emit('church:playerUpdated', serializePublicPlayer(player));
  if (hasAdminSockets()) {
    io.to('admins').emit('church:playerUpdated', serializeAdminPlayer(player));
  }
}

function broadcastSettingsUpdated() {
  io.to('cathedral_viewers').emit('church:settingsUpdated', sanitizePublicSettings(state.settings));
  if (hasAdminSockets()) {
    io.to('admins').emit('church:settingsUpdated', state.settings);
  }
}

function getRealPlayersCount() {
  let count = 0;
  for (const p of state.players.values()) {
    if (!p.isBot) count++;
  }
  return count;
}

function getMaxRealPlayers() {
  return Math.min(500, Math.max(1, Math.round(Number(state.settings.maxRealPlayers) || 100)));
}

function serializeMassState() {
  return {
    active: state.mass.active,
    liturgySetId: state.mass.liturgySetId,
    liturgyThemeTitle: state.mass.liturgyThemeTitle,
    firstReadingTitle: state.mass.firstReadingTitle,
    psalmTitle: state.mass.psalmTitle,
    gospelSummary: state.mass.gospelSummary,
    selectedHymns: state.mass.selectedHymns,
    stepIndex: state.mass.stepIndex,
    totalSteps: state.mass.totalSteps,
    riteId: state.mass.riteId,
    sectionTitle: state.mass.sectionTitle,
    riteTitle: state.mass.riteTitle,
    subtitle: state.mass.subtitle,
    congregationResponse: state.mass.congregationResponse,
    posture: state.mass.posture,
    priestStation: state.mass.priestStation,
    priestGesture: state.mass.priestGesture,
    lectorStation: state.mass.lectorStation,
    lectorGesture: state.mass.lectorGesture,
    lectorRoleLabel: state.mass.lectorRoleLabel,
    altarEffect: state.mass.altarEffect,
    bell: state.mass.bell,
    massHymn: state.mass.massHymn,
    dialogue: state.mass.dialogue,
    postHymnDelayMs: state.mass.postHymnDelayMs,
    massTitle: state.settings.massTitle,
    priestName: state.settings.massPriestName,
    priestVoiceStyle: state.settings.massPriestVoiceStyle,
    voiceEnabled: state.settings.massVoiceEnabled,
    scheduleEnabled: state.settings.massScheduleEnabled,
    scheduleMode: state.settings.massScheduleMode || 'fixed',
    intervalMinutes: state.settings.massIntervalMinutes || 30,
    intervalAllDay: state.settings.massIntervalAllDay !== false,
    intervalStart: state.settings.massIntervalStart || '05:00',
    intervalEnd: state.settings.massIntervalEnd || '22:30',
    massTimes: state.settings.massTimes,
    startedAt: state.mass.startedAt,
    stepStartedAt: state.mass.stepStartedAt,
    stepDurationMs: state.mass.stepDurationMs,
    nextScheduledAtMs: state.mass.nextScheduledAtMs,
    nextScheduledTimeStr: state.mass.nextScheduledTimeStr,
    serverNowMs: Date.now()
  };
}

let cachedPublicSnapshot = null;
let cachedPublicSnapshotExp = 0;
let inflightPublicSnapshotPromise = null;

function invalidatePublicRoomSnapshot() {
  cachedPublicSnapshot = null;
  cachedPublicSnapshotExp = 0;
}

async function buildRoomSnapshotRaw({ includeAdminData = false } = {}) {
  const [recentChats, donations, goodDeeds, musicPlaylist, pendingDonationsCount, pendingGoodDeedsCount] =
    await Promise.all([
      getRecentWebChats(45),
      getPublicDonationsSnapshot({ topLimit: 25, recentLimit: 40 }),
      getPublicGoodDeedsSnapshot({ limit: 24 }),
      getMusicPlaylistCached(),
      includeAdminData ? countPendingDonations() : Promise.resolve(0),
      includeAdminData ? countPendingGoodDeeds() : Promise.resolve(0)
    ]);

  const base = {
    settings: includeAdminData ? state.settings : sanitizePublicSettings(state.settings),
    players: includeAdminData ? getAdminOnlinePlayersList() : getPublicOnlinePlayersList(),
    onlineCount: state.players.size,
    realOnlineCount: getRealPlayersCount(),
    maxRealPlayers: getMaxRealPlayers(),
    waitingQueueCount: state.waitingQueue.length,
    candles: state.candles,
    totalCandlesLit: state.totalCandlesLit,
    recentChats,
    donations: includeAdminData
      ? donations
      : sanitizePublicDonationsSnapshot(donations, state.settings),
    goodDeeds,
    musicPlaylist,
    mass: serializeMassState(),
    confessional: confessionalManager.getPublicState()
  };
  if (includeAdminData) {
    base.confessionalAdminLive = confessionalManager.getAdminLiveState();
    base.waitingQueue = state.waitingQueue.map((q, idx) => ({
      position: idx + 1,
      playerId: q.playerId,
      nickname: q.nickname,
      gender: q.gender,
      queuedAt: q.queuedAt
    }));
    base.pendingDonationsCount = pendingDonationsCount;
    base.pendingGoodDeedsCount = pendingGoodDeedsCount;
    base.recentEvents = state.recentEvents.slice(0, 30);
    base.liturgySets = LITURGY_SETS.map((s) => ({ id: s.id, themeTitle: s.themeTitle }));
    base.priestVoiceStyles = Object.entries(PRIEST_VOICE_STYLES).map(([id, v]) => ({
      id,
      label: v.label
    }));
  }
  return base;
}

async function serializeRoomSnapshot({ includeAdminData = false } = {}) {
  if (includeAdminData) {
    return buildRoomSnapshotRaw({ includeAdminData: true });
  }
  const now = Date.now();
  if (cachedPublicSnapshot && now < cachedPublicSnapshotExp) {
    return {
      ...cachedPublicSnapshot,
      settings: sanitizePublicSettings(state.settings),
      players: getPublicOnlinePlayersList(),
      onlineCount: state.players.size,
      realOnlineCount: getRealPlayersCount(),
      maxRealPlayers: getMaxRealPlayers(),
      waitingQueueCount: state.waitingQueue.length,
      candles: state.candles,
      totalCandlesLit: state.totalCandlesLit,
      mass: serializeMassState(),
      confessional: confessionalManager.getPublicState()
    };
  }
  if (inflightPublicSnapshotPromise) {
    return inflightPublicSnapshotPromise.then((snap) => ({
      ...snap,
      settings: sanitizePublicSettings(state.settings),
      players: getPublicOnlinePlayersList(),
      onlineCount: state.players.size,
      realOnlineCount: getRealPlayersCount(),
      maxRealPlayers: getMaxRealPlayers(),
      waitingQueueCount: state.waitingQueue.length,
      candles: state.candles,
      totalCandlesLit: state.totalCandlesLit,
      mass: serializeMassState(),
      confessional: confessionalManager.getPublicState()
    }));
  }
  inflightPublicSnapshotPromise = buildRoomSnapshotRaw({ includeAdminData: false })
    .then((snap) => {
      cachedPublicSnapshot = snap;
      cachedPublicSnapshotExp = Date.now() + 180;
      return snap;
    })
    .finally(() => {
      inflightPublicSnapshotPromise = null;
    });
  return inflightPublicSnapshotPromise;
}

const SPAM_LINK_REGEX =
  /(https?:\/\/|www\.|[a-z0-9-]{2,}\.(com|net|org|vn|io|me|xyz|info|biz|bet|club|vip|top|online|site|shop|app)\b)/i;

function parseStrictVndInteger(rawAmount) {
  if (typeof rawAmount === 'number') {
    return Number.isInteger(rawAmount) ? rawAmount : NaN;
  }
  if (typeof rawAmount !== 'string') {
    return NaN;
  }
  const trimmed = rawAmount.replace(/[\sđ₫]+$/i, '').trim();
  if (!trimmed) return NaN;
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (/^\d{1,3}([.,]\d{3})+$/.test(trimmed)) {
    return Number(trimmed.replace(/[.,]/g, ''));
  }
  return NaN;
}

function validateAndCleanDonationInput(
  { donorName = '', amount = 0, message = '', transferCode = '' } = {},
  maxMsgLen = 80
) {
  const safeMaxLen = Math.min(120, Math.max(30, Number(maxMsgLen) || 80));

  const cleanName = String(donorName || '')
    .replace(/[\x00-\x1F\x7F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(.)\1{4,}/gu, '$1$1$1')
    .trim();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Vui lòng nhập Tên hiển thị trên Bảng Công Ích (tối thiểu 2 ký tự).' };
  }
  if (cleanName.length > 28) {
    return { ok: false, error: 'Tên hiển thị tối đa 28 ký tự.' };
  }
  if (SPAM_LINK_REGEX.test(cleanName)) {
    return { ok: false, error: 'Tên hiển thị không được chứa đường dẫn (link).' };
  }

  const numAmount = parseStrictVndInteger(amount);
  if (!Number.isInteger(numAmount) || numAmount < 1000) {
    return { ok: false, error: 'Số tiền đóng góp tối thiểu là 1.000đ (số nguyên hợp lệ).' };
  }
  if (numAmount > 500000000) {
    return { ok: false, error: 'Số tiền nhập vượt quá hạn mức cho phép.' };
  }

  let rawMsg = String(message || '')
    .replace(/[\x00-\x1F\x7F<>]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (Array.from(rawMsg).length > safeMaxLen) {
    return {
      ok: false,
      error: `Lời nhắn tối đa ${safeMaxLen} ký tự để tránh quá dài trên Bảng Công Ích.`
    };
  }

  // Collapse excessive repeated characters / symbols (anti-spam wall)
  rawMsg = rawMsg.replace(/(.)\1{4,}/gu, '$1$1$1');

  if (rawMsg && SPAM_LINK_REGEX.test(rawMsg)) {
    return { ok: false, error: 'Lời nhắn không được chứa đường dẫn (link) quảng cáo.' };
  }

  // Reject unbroken long gibberish words (> 28 chars without space) that try to stretch UI
  const tokens = rawMsg.split(' ');
  if (tokens.some((tk) => Array.from(tk).length > 28)) {
    return { ok: false, error: 'Lời nhắn chứa từ quá dài không hợp lệ, vui lòng viết ngắn gọn.' };
  }

  const cleanMsg = Array.from(rawMsg).slice(0, safeMaxLen).join('');
  const cleanCode = String(transferCode || '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);

  return {
    ok: true,
    donorName: cleanName,
    amount: numAmount,
    message: cleanMsg,
    transferCode: cleanCode
  };
}

function formatVndText(amount) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Number(amount) || 0))}đ`;
}

async function emitDonationsUpdated({ newlyApproved = null } = {}) {
  invalidatePublicRoomSnapshot();
  const [publicSnap, pendingCount] = await Promise.all([
    getPublicDonationsSnapshot({ topLimit: 25, recentLimit: 40 }),
    countPendingDonations()
  ]);

  const sanitizedPublicSnap = sanitizePublicDonationsSnapshot(publicSnap, state.settings);
  const sanitizedNewlyApproved =
    newlyApproved && state.settings.donationEnabled !== false
      ? sanitizePublicDonationEntry(newlyApproved, {
          showAmount: state.settings.donationShowAmount !== false
        })
      : null;

  io.to('cathedral_viewers').emit('church:donationsUpdated', {
    ...sanitizedPublicSnap,
    newlyApproved: sanitizedNewlyApproved
  });

  if (hasAdminSockets()) {
    io.to('admins').emit('church:donationsUpdated', {
      ...publicSnap,
      newlyApproved
    });
  }

  io.to('admins').emit('admin:donationsUpdated', {
    pendingCount,
    approvedCount: publicSnap.totalApprovedCount,
    totalApprovedAmount: publicSnap.totalApprovedAmount
  });

  if (newlyApproved && newlyApproved.status === 'approved' && state.settings.donationEnabled !== false) {
    const showAmt = state.settings.donationShowAmount !== false;
    const amtText = showAmt && newlyApproved.amount > 0 ? ` (${formatVndText(newlyApproved.amount)})` : '';
    const msgText = newlyApproved.message ? ` — "${newlyApproved.message}"` : '';
    const gratitudeLine = `💛 Tri ân Công Ích: ${newlyApproved.donorName}${amtText}${msgText}`;

    const savedChat = await saveWebChatMessage({
      playerId: 'system_church',
      nickname: '💛 Bảng Vàng Công Ích',
      gender: 'male',
      outfitId: 0,
      message: gratitudeLine,
      msgType: 'system'
    });
    if (savedChat) {
      io.emit('church:chatMessage', savedChat);
    }
    pushRecentEvent('donation', gratitudeLine);
  }
}

function hashRequestIp(req) {
  const xff =
    process.env.TRUST_PROXY === '1' && req && req.headers && req.headers['x-forwarded-for']
      ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
      : '';
  const rawIp =
    xff ||
    (req && req.socket && req.socket.remoteAddress) ||
    (req && req.ip) ||
    'unknown';
  return crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`nhatho_ip:${rawIp}`)
    .digest('hex')
    .slice(0, 24);
}

function detectValidImageBufferFormat(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 32) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

function validateAndCleanGoodDeedInput({ authorName = '', story = '' } = {}) {
  const cleanName = String(authorName || '')
    .replace(/[\x00-\x1F\x7F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(.)\1{4,}/gu, '$1$1$1')
    .trim();

  if (cleanName.length < 2) {
    return { ok: false, error: 'Vui lòng nhập Tên Thánh / Tên người chia sẻ (tối thiểu 2 ký tự).' };
  }
  if (cleanName.length > 28) {
    return { ok: false, error: 'Tên người chia sẻ tối đa 28 ký tự.' };
  }
  if (SPAM_LINK_REGEX.test(cleanName)) {
    return { ok: false, error: 'Tên hiển thị không được chứa đường dẫn (link).' };
  }

  let rawStory = String(story || '')
    .replace(/[\x00-\x1F\x7F<>]/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const charCount = Array.from(rawStory).length;
  if (charCount < 8) {
    return {
      ok: false,
      error: 'Vui lòng viết câu chuyện ngắn về bức ảnh việc tốt (tối thiểu 8 ký tự).'
    };
  }
  if (charCount > GOOD_DEED_MAX_STORY_LEN) {
    return {
      ok: false,
      error: `Câu chuyện giới hạn tối đa ${GOOD_DEED_MAX_STORY_LEN} ký tự (1 đoạn ngắn vừa phải).`
    };
  }

  rawStory = rawStory.replace(/(.)\1{4,}/gu, '$1$1$1');
  if (SPAM_LINK_REGEX.test(rawStory)) {
    return { ok: false, error: 'Câu chuyện không được chứa đường dẫn (link) website.' };
  }

  const tokens = rawStory.split(' ');
  if (tokens.some((tk) => Array.from(tk).length > 30)) {
    return { ok: false, error: 'Câu chuyện chứa từ quá dài không hợp lệ, vui lòng viết tự nhiên.' };
  }

  const cleanStory = Array.from(rawStory).slice(0, GOOD_DEED_MAX_STORY_LEN).join('');
  return {
    ok: true,
    authorName: cleanName,
    story: cleanStory
  };
}

async function emitGoodDeedsUpdated({ newlyApproved = null } = {}) {
  invalidatePublicRoomSnapshot();
  const [publicSnap, pendingCount] = await Promise.all([
    getPublicGoodDeedsSnapshot({ limit: 24 }),
    countPendingGoodDeeds()
  ]);

  io.emit('church:goodDeedsUpdated', {
    ...publicSnap,
    newlyApproved
  });

  if (hasAdminSockets()) {
    io.to('admins').emit('admin:goodDeedsUpdated', {
      pendingCount,
      approvedCount: publicSnap.totalApprovedCount
    });
  }

  if (newlyApproved && newlyApproved.status === 'approved') {
    const shortPreview =
      newlyApproved.story.length > 90
        ? `${newlyApproved.story.slice(0, 88)}…`
        : newlyApproved.story;
    const wallLine = `🏠 Bức Tường Việc Tốt (Nhà Sinh Hoạt Giáo Xứ): ${newlyApproved.authorName} vừa được duyệt ảnh & câu chuyện — "${shortPreview}"`;
    const savedChat = await saveWebChatMessage({
      playerId: 'system_church',
      nickname: '🏠 Nhà Sinh Hoạt Giáo Xứ',
      gender: 'female',
      outfitId: 0,
      message: wallLine,
      msgType: 'system'
    });
    if (savedChat) {
      io.emit('church:chatMessage', savedChat);
    }
    pushRecentEvent('good_deed', wallLine);
  }
}

let publicOnlineStatsTimer = null;
let adminOnlineStatsTimer = null;
let trafficFlushTimer = null;
let pendingTrafficJoins = 0;
let pendingTrafficPeakReal = 0;
let pendingTrafficPeakQueue = 0;
let pendingTrafficPeakTotal = 0;

function scheduleTrafficMetricFlush({ addJoin = 0, immediate = false } = {}) {
  if (!serverReady) return;
  const curReal = getRealPlayersCount();
  const curQueue = state.waitingQueue.length;
  const curTotal = state.players.size;
  if (addJoin > 0) pendingTrafficJoins += addJoin;
  if (curReal > pendingTrafficPeakReal) pendingTrafficPeakReal = curReal;
  if (curQueue > pendingTrafficPeakQueue) pendingTrafficPeakQueue = curQueue;
  if (curTotal > pendingTrafficPeakTotal) pendingTrafficPeakTotal = curTotal;

  const doFlush = () => {
    trafficFlushTimer = null;
    const nowReal = getRealPlayersCount();
    const nowQueue = state.waitingQueue.length;
    const nowTotal = state.players.size;
    const joinsToSave = pendingTrafficJoins;
    const peakRealToSave = Math.max(nowReal, pendingTrafficPeakReal);
    const peakQueueToSave = Math.max(nowQueue, pendingTrafficPeakQueue);
    const peakTotalToSave = Math.max(nowTotal, pendingTrafficPeakTotal);
    pendingTrafficJoins = 0;
    pendingTrafficPeakReal = 0;
    pendingTrafficPeakQueue = 0;
    pendingTrafficPeakTotal = 0;

    recordTrafficMetricPoint({
      ts: Date.now(),
      realOnline: nowReal,
      peakReal: peakRealToSave,
      totalEntities: peakTotalToSave,
      waitingQueue: peakQueueToSave,
      addJoins: joinsToSave
    }).catch(() => {});
  };

  if (immediate) {
    if (trafficFlushTimer) {
      clearTimeout(trafficFlushTimer);
      trafficFlushTimer = null;
    }
    doFlush();
    return;
  }

  if (!trafficFlushTimer) {
    trafficFlushTimer = setTimeout(doFlush, 2000);
    if (typeof trafficFlushTimer.unref === 'function') trafficFlushTimer.unref();
  }
}

setInterval(() => {
  if (!serverReady) return;
  scheduleTrafficMetricFlush({ immediate: true });
}, 30000).unref();

setInterval(() => {
  if (!serverReady) return;
  pruneOldTrafficMetrics(35).catch(() => {});
}, 3600 * 1000).unref();

function buildOnlineStatsPayload({ includeAdminData = false } = {}) {
  const players = includeAdminData ? getAdminOnlinePlayersList() : getPublicOnlinePlayersList();
  return {
    onlineCount: players.length,
    realOnlineCount: getRealPlayersCount(),
    maxRealPlayers: getMaxRealPlayers(),
    waitingQueueCount: state.waitingQueue.length,
    totalCandlesLit: state.totalCandlesLit,
    players
  };
}

function emitSplitOnlineStatsNow() {
  io.to('cathedral_viewers').emit(
    'church:onlineStats',
    buildOnlineStatsPayload({ includeAdminData: false })
  );
  if (hasAdminSockets()) {
    io.to('admins').emit('church:onlineStats', buildOnlineStatsPayload({ includeAdminData: true }));
  }
}

function broadcastOnlineStats({ adminOnly = false, immediate = false } = {}) {
  invalidatePublicRoomSnapshot();
  if (!adminOnly) {
    scheduleTrafficMetricFlush();
  }
  if (adminOnly) {
    if (!hasAdminSockets()) return;
    if (adminOnlineStatsTimer || publicOnlineStatsTimer) return;
    adminOnlineStatsTimer = setTimeout(() => {
      adminOnlineStatsTimer = null;
      if (hasAdminSockets()) {
        io.to('admins').emit(
          'church:onlineStats',
          buildOnlineStatsPayload({ includeAdminData: true })
        );
      }
    }, 220);
    if (typeof adminOnlineStatsTimer.unref === 'function') adminOnlineStatsTimer.unref();
    return;
  }

  if (adminOnlineStatsTimer) {
    clearTimeout(adminOnlineStatsTimer);
    adminOnlineStatsTimer = null;
  }
  if (immediate) {
    if (publicOnlineStatsTimer) {
      clearTimeout(publicOnlineStatsTimer);
      publicOnlineStatsTimer = null;
    }
    emitSplitOnlineStatsNow();
    return;
  }
  if (publicOnlineStatsTimer) return;
  publicOnlineStatsTimer = setTimeout(() => {
    publicOnlineStatsTimer = null;
    emitSplitOnlineStatsNow();
  }, 100);
  if (typeof publicOnlineStatsTimer.unref === 'function') publicOnlineStatsTimer.unref();
}

// ============================================================================
// BATCHED WORLD-STATE MOVEMENT TICK (80ms / 12.5Hz) FOR 100-PLAYER SCALABILITY
// ============================================================================
const MOVE_BATCH_INTERVAL_MS = 80;
const pendingPublicMoveBatch = new Map();
let moveBatchTimer = null;

function flushPublicMoveBatchNow() {
  if (moveBatchTimer) {
    clearTimeout(moveBatchTimer);
    moveBatchTimer = null;
  }
  if (pendingPublicMoveBatch.size === 0) return;
  const list = Array.from(pendingPublicMoveBatch.values());
  pendingPublicMoveBatch.clear();
  if (list.length === 1) {
    io.to('cathedral_viewers').emit('church:playerMoved', list[0]);
  } else {
    io.to('cathedral_viewers').emit('church:playersMovedBatch', list);
  }
}

function queuePublicMoveBroadcast(movePayload, { immediate = false } = {}) {
  if (!movePayload || !movePayload.playerId) return;
  if (immediate) {
    pendingPublicMoveBatch.delete(movePayload.playerId);
    io.to('cathedral_viewers').emit('church:playerMoved', movePayload);
    return;
  }
  pendingPublicMoveBatch.set(movePayload.playerId, movePayload);
  if (!moveBatchTimer) {
    moveBatchTimer = setTimeout(flushPublicMoveBatchNow, MOVE_BATCH_INTERVAL_MS);
    if (typeof moveBatchTimer.unref === 'function') moveBatchTimer.unref();
  }
}

// ============================================================================
// AUTONOMOUS 3D AI PARISHIONERS (WALKING, CANDLES, KNEELING, PRAYER & CHAT)
// ============================================================================
const aiDirector = createAiParishionerDirector({
  io,
  state,
  totalCandles: TOTAL_CANDLES,
  serializePlayer,
  broadcastOnlineStats,
  pushRecentEvent,
  saveWebChatMessage,
  queuePublicMoveBroadcast
});

function syncAmbientBots() {
  aiDirector.syncAmbientBots();
}

// ============================================================================
// 100% ANONYMOUS 3D CONFESSIONAL BOOTH & STRICT 1-BY-1 FIFO QUEUE
// ============================================================================
const confessionalManager = createConfessionalManager({
  io,
  state,
  pushRecentEvent,
  createOrUpdateConfessionRecord,
  onAdminStatsChanged: () => broadcastOnlineStats({ adminOnly: true }),
  maxSessionDurationMs: Number(process.env.CONFESSION_MAX_MS) || undefined
});

// ============================================================================
// HOLY MASS (THÁNH LỄ 15 NGHI THỨC) SCHEDULER & LITURGICAL ENGINE
// ============================================================================
let massStepTimer = null;
let activeMassStepToken = 0;

function clearMassTimers() {
  activeMassStepToken++;
  if (massStepTimer) {
    clearTimeout(massStepTimer);
    massStepTimer = null;
  }
}

function parseScheduleTimesList(timesStr = '05:30, 17:30, 20:00') {
  const tokens = String(timesStr || '')
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const byMin = new Map();
  for (const tk of tokens) {
    const parsed = parseSingleTimeToken(tk);
    if (parsed) {
      byMin.set(parsed.totalMinutes, parsed);
    }
  }
  const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
  return sorted.length > 0
    ? sorted
    : [{ hh: 17, mm: 30, totalMinutes: 1050, label: '17:30' }];
}

function buildEffectiveDailyMassSlots(settings = DEFAULT_SETTINGS) {
  if (settings && settings.massScheduleMode === 'interval') {
    const stepMin = Math.min(
      720,
      Math.max(15, Math.round(Number(settings.massIntervalMinutes ?? 30) || 30))
    );
    const byMin = new Map();
    const addSlot = (totalMin) => {
      const norm = ((totalMin % 1440) + 1440) % 1440;
      const hh = Math.floor(norm / 60);
      const mm = norm % 60;
      byMin.set(norm, {
        hh,
        mm,
        totalMinutes: norm,
        label: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      });
    };

    if (settings.massIntervalAllDay !== false) {
      for (let m = 0; m < 1440; m += stepMin) {
        if (m > 0 && 1440 - m < Math.min(15, stepMin)) break;
        addSlot(m);
      }
    } else {
      const startParsed = parseSingleTimeToken(settings.massIntervalStart) || { totalMinutes: 300 };
      const endParsed = parseSingleTimeToken(settings.massIntervalEnd) || { totalMinutes: 1350 };
      const startMin = startParsed.totalMinutes;
      const endMin = endParsed.totalMinutes;
      if (startMin <= endMin) {
        for (let m = startMin; m <= endMin; m += stepMin) {
          addSlot(m);
        }
      } else {
        const limit = endMin + 1440;
        for (let m = startMin; m <= limit; m += stepMin) {
          addSlot(m);
        }
      }
    }

    const sorted = Array.from(byMin.values()).sort((a, b) => a.totalMinutes - b.totalMinutes);
    return sorted.length > 0
      ? sorted
      : [{ hh: 17, mm: 30, totalMinutes: 1050, label: '17:30' }];
  }

  return parseScheduleTimesList(settings && settings.massTimes);
}

let cachedDailySlotsKey = '';
let cachedDailySlotsList = null;

function getCachedDailyMassSlots(settings = DEFAULT_SETTINGS) {
  const key = `${settings.massScheduleMode || 'fixed'}|${settings.massIntervalMinutes ?? 30}|${
    settings.massIntervalAllDay !== false ? '1' : '0'
  }|${settings.massIntervalStart || ''}|${settings.massIntervalEnd || ''}|${settings.massTimes || ''}`;
  if (cachedDailySlotsList && key === cachedDailySlotsKey) {
    return cachedDailySlotsList;
  }
  cachedDailySlotsKey = key;
  cachedDailySlotsList = buildEffectiveDailyMassSlots(settings);
  return cachedDailySlotsList;
}

function computeNextScheduledMass(nowMs = Date.now()) {
  if (state.mass.customTargetAtMs && state.mass.customTargetAtMs > nowMs - 2000) {
    const d = new Date(state.mass.customTargetAtMs);
    const label = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    return { targetAtMs: state.mass.customTargetAtMs, timeStr: label };
  }

  if (!state.settings.massScheduleEnabled) {
    return { targetAtMs: null, timeStr: '' };
  }

  const slots = getCachedDailyMassSlots(state.settings);
  let bestAt = Infinity;
  let bestLabel = '';

  for (const sl of slots) {
    const candidate = new Date(nowMs);
    candidate.setHours(sl.hh, sl.mm, 0, 0);
    let candMs = candidate.getTime();
    if (candMs < nowMs - 3000 || String(candMs) === state.mass.lastAutoTriggeredKey) {
      candMs += 24 * 60 * 60 * 1000;
    }
    if (candMs < bestAt) {
      bestAt = candMs;
      bestLabel = sl.label;
    }
  }

  return Number.isFinite(bestAt)
    ? { targetAtMs: bestAt, timeStr: bestLabel }
    : { targetAtMs: null, timeStr: '' };
}

function broadcastMassState(extra = {}) {
  io.emit('church:massState', {
    ...serializeMassState(),
    ...extra
  });
}

function refreshMassScheduleState(emitUpdate = false) {
  const next = computeNextScheduledMass(Date.now());
  const changed =
    state.mass.nextScheduledAtMs !== next.targetAtMs ||
    state.mass.nextScheduledTimeStr !== next.timeStr;

  state.mass.nextScheduledAtMs = next.targetAtMs;
  state.mass.nextScheduledTimeStr = next.timeStr;

  if (emitUpdate || changed) {
    broadcastMassState();
  }
}

function applyMassStep(stepIdx) {
  clearMassTimers();
  const stepToken = activeMassStepToken;

  const rites = Array.isArray(state.mass.activeRites) ? state.mass.activeRites : [];
  if (stepIdx < 0 || stepIdx >= rites.length) {
    stopCatholicMass('completed');
    return;
  }

  const prevRite = stepIdx > 0 ? rites[stepIdx - 1] : null;
  const prevWasHymn = Boolean(prevRite && prevRite.hymnSlot);

  const rite = rites[stepIdx];
  const now = Date.now();
  const resolvedMassHymn = rite.resolvedHymn || null;
  const voiceAllowed =
    state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false;
  const spokenDialogue = voiceAllowed && Array.isArray(rite.dialogue) ? rite.dialogue : [];
  const priestStyle = state.settings.massPriestVoiceStyle || 'warm_baritone';
  const postHymnDelayMs = prevWasHymn
    ? Math.max(1800, Number(rite.postHymnDelayMs) || 1800)
    : Number(rite.postHymnDelayMs) || 450;

  let durationMs = Math.max(6500, Number(rite.estimatedDurationMs) || 28000);
  let hasExactDuration = Boolean(rite.hymnSlot) || !voiceAllowed || spokenDialogue.length === 0;

  if (!hasExactDuration) {
    const cachedExactMs = getCachedDialogueDurationMs(spokenDialogue, {
      priestStyle,
      postHymnDelayMs,
      tailPauseMs: 1550
    });
    if (Number.isFinite(cachedExactMs) && cachedExactMs >= 5500) {
      durationMs = cachedExactMs;
      hasExactDuration = true;
    }
  }

  // Proactively pre-warm the next upcoming spoken rite so its MP3s & exact duration are ready at t=0
  if (voiceAllowed) {
    for (let nextIdx = stepIdx + 1; nextIdx < rites.length; nextIdx++) {
      const nextRite = rites[nextIdx];
      if (nextRite && !nextRite.hymnSlot && Array.isArray(nextRite.dialogue) && nextRite.dialogue.length > 0) {
        prewarmDialogueTurns(nextRite.dialogue, priestStyle);
        break;
      }
    }
  }

  state.mass.active = true;
  state.mass.stepIndex = stepIdx;
  state.mass.totalSteps = rites.length;
  state.mass.riteId = rite.id;
  state.mass.sectionTitle = rite.sectionTitle;
  state.mass.riteTitle = rite.riteTitle;
  state.mass.subtitle = rite.subtitle;
  state.mass.congregationResponse = rite.congregationResponse;
  state.mass.posture = rite.posture;
  state.mass.priestStation = rite.priestStation;
  state.mass.priestGesture = rite.priestGesture;
  state.mass.lectorStation = rite.lectorStation || 'sanctuary_side';
  state.mass.lectorGesture = rite.lectorGesture || 'folded_hands';
  state.mass.lectorRoleLabel = rite.lectorRoleLabel || '📖 Người Phục Vụ';
  state.mass.altarEffect = rite.altarEffect;
  state.mass.bell = rite.bell;
  state.mass.massHymn = resolvedMassHymn;
  state.mass.dialogue = spokenDialogue;
  state.mass.postHymnDelayMs = postHymnDelayMs;
  state.mass.stepStartedAt = now;
  state.mass.stepDurationMs = durationMs;

  broadcastMassState({
    stepChanged: true,
    dialogue: spokenDialogue,
    postHymnDelayMs
  });

  pushRecentEvent(
    'mass',
    `✟ [Thánh Lễ ${stepIdx + 1}/${rites.length}] ${rite.sectionTitle}: ${rite.riteTitle}`
  );

  massStepTimer = setTimeout(() => {
    applyMassStep(stepIdx + 1);
  }, durationMs);

  // If any turn was uncached at step start, synthesize immediately and lock timer + client timeline
  // to the exact real MP3 frame duration so there is never a silent tail after turn N/N.
  if (!hasExactDuration) {
    measureDialogueDurationMs(spokenDialogue, {
      priestStyle,
      postHymnDelayMs,
      tailPauseMs: 1550
    })
      .then((exactDurationMs) => {
        if (
          !Number.isFinite(exactDurationMs) ||
          stepToken !== activeMassStepToken ||
          !state.mass.active ||
          state.mass.stepIndex !== stepIdx
        ) {
          return;
        }
        const elapsedMs = Math.max(0, Date.now() - state.mass.stepStartedAt);
        const remainingMs = Math.max(900, exactDurationMs - elapsedMs);
        const effectiveTotalMs = Math.max(exactDurationMs, elapsedMs + remainingMs);

        if (Math.abs(effectiveTotalMs - state.mass.stepDurationMs) < 350) {
          return;
        }

        if (massStepTimer) {
          clearTimeout(massStepTimer);
        }
        state.mass.stepDurationMs = effectiveTotalMs;
        massStepTimer = setTimeout(() => {
          applyMassStep(stepIdx + 1);
        }, remainingMs);

        broadcastMassState({
          stepChanged: false,
          durationRefined: true
        });
      })
      .catch(() => {});
  }
}

// ============================================================================
// SERVER-REGISTERED LITURGICAL & ANNOUNCEMENT TTS ALLOWLIST (ANTI-ABUSE GATE)
// ============================================================================
const staticAllowedPublicTtsTexts = new Set();
const dynamicAllowedPublicTtsTexts = new Set();

function registerAllowedPublicTtsText(rawText, { isStatic = false } = {}) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, 2600);
  if (!clean) return '';
  const spoken = normalizeCatholicVietnameseForTts(clean);
  if (!spoken) return '';
  if (isStatic) {
    staticAllowedPublicTtsTexts.add(spoken);
    return spoken;
  }
  if (staticAllowedPublicTtsTexts.has(spoken)) {
    return spoken;
  }
  dynamicAllowedPublicTtsTexts.delete(spoken);
  dynamicAllowedPublicTtsTexts.add(spoken);
  while (dynamicAllowedPublicTtsTexts.size > 300) {
    const oldest = dynamicAllowedPublicTtsTexts.values().next().value;
    if (oldest === undefined) break;
    dynamicAllowedPublicTtsTexts.delete(oldest);
  }
  return spoken;
}

function isAllowedPublicTtsSpokenText(spokenText) {
  if (!spokenText) return false;
  return (
    staticAllowedPublicTtsTexts.has(spokenText) ||
    dynamicAllowedPublicTtsTexts.has(spokenText)
  );
}

(function indexStaticLiturgicalTtsCorpus() {
  if (Array.isArray(CORE_CONGREGATION_TEXTS)) {
    for (const phrase of CORE_CONGREGATION_TEXTS) {
      registerAllowedPublicTtsText(phrase, { isStatic: true });
    }
  }
  if (Array.isArray(FIRST_READINGS_POOL)) {
    for (const fr of FIRST_READINGS_POOL) {
      if (fr && fr.text) registerAllowedPublicTtsText(fr.text, { isStatic: true });
    }
  }
  const savedHist = exportMassRandomHistory();
  try {
    for (const lit of LITURGY_SETS) {
      if (!lit) continue;
      registerAllowedPublicTtsText(lit.collectPrayer, { isStatic: true });
      registerAllowedPublicTtsText(lit.alleluiaVerse, { isStatic: true });
      registerAllowedPublicTtsText(lit.gospelAnnouncement, { isStatic: true });
      registerAllowedPublicTtsText(lit.gospelText, { isStatic: true });
      registerAllowedPublicTtsText(lit.homilyText, { isStatic: true });
      if (Array.isArray(lit.intercessions)) {
        for (const it of lit.intercessions) {
          registerAllowedPublicTtsText(it, { isStatic: true });
        }
      }
      const sampleSession = buildMassSessionRites({
        settings: { ...DEFAULT_SETTINGS, massLiturgySetMode: lit.id },
        playlist: []
      });
      if (sampleSession && Array.isArray(sampleSession.rites)) {
        for (const r of sampleSession.rites) {
          if (r && Array.isArray(r.dialogue)) {
            for (const turn of r.dialogue) {
              if (turn && turn.text) {
                registerAllowedPublicTtsText(turn.text, { isStatic: true });
              }
            }
          }
        }
      }
    }
  } finally {
    hydrateMassRandomHistory(savedHist);
  }
  registerAllowedPublicTtsText(
    'Xin cộng đoàn ổn định tâm hồn, Thánh Lễ sẽ bắt đầu sau một phút nữa.',
    { isStatic: true }
  );
})();

function startCatholicMass(triggerReason = 'manual') {
  clearMassTimers();
  state.mass.customTargetAtMs = null;
  state.mass.startedAt = Date.now();
  state.mass.sessionCounter = (Number(state.mass.sessionCounter) || 0) + 1;

  const session = buildMassSessionRites({
    settings: state.settings,
    playlist: getMusicPlaylistFastSync()
  });
  state.mass.activeRites = session.rites;
  state.mass.liturgySetId = session.liturgySetId;
  state.mass.liturgyThemeTitle = session.liturgyThemeTitle;
  state.mass.firstReadingTitle = session.firstReadingTitle || '';
  state.mass.psalmTitle = session.psalmTitle || '';
  state.mass.gospelSummary = session.gospelSummary || '';
  state.mass.selectedHymns = session.selectedHymns || null;
  state.mass.totalSteps = session.rites.length;

  // Persist anti-repeat randomization history across server/Docker restarts
  saveAppStateJson('mass_random_history_v1', exportMassRandomHistory()).catch(() => {});

  const allSessionTurns = [];
  for (const r of session.rites) {
    if (Array.isArray(r.dialogue)) {
      for (const t of r.dialogue) {
        if (t && t.text) registerAllowedPublicTtsText(t.text);
        allSessionTurns.push(t);
      }
    }
  }
  if (state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false) {
    prewarmDialogueTurns(allSessionTurns, state.settings.massPriestVoiceStyle || 'warm_baritone');
  }

  refreshMassScheduleState(false);

  const label = triggerReason === 'scheduled' ? 'theo lịch hẹn giờ' : 'theo lệnh Admin';
  pushRecentEvent(
    'mass',
    `🔔 Bắt đầu ${state.settings.massTitle} (${label}) • Chủ đề: ${session.liturgyThemeTitle} • Bài Đọc I: ${session.firstReadingTitle} • Đáp Ca: ${session.psalmTitle}`
  );
  io.emit('church:massAnnouncement', {
    type: 'mass_started',
    title: state.settings.massTitle || 'THÁNH LỄ CẦU BÌNH AN',
    message: `🔔 ${state.settings.massTitle || 'THÁNH LỄ'} BẮT ĐẦU (${session.liturgyThemeTitle}) — Mời cộng đoàn cùng hiệp thông tham dự`,
    bell: 'none',
    ttsText: ''
  });

  applyMassStep(0);
  invalidatePublicRoomSnapshot();
  confessionalManager.onMassStarted().catch(() => {});
}

function advanceMassStep() {
  if (!state.mass.active) {
    startCatholicMass('manual');
    return;
  }
  applyMassStep(state.mass.stepIndex + 1);
}

function stopCatholicMass(reason = 'stopped') {
  clearMassTimers();
  const wasActive = state.mass.active;

  state.mass.active = false;
  state.mass.activeRites = [];
  state.mass.stepIndex = -1;
  state.mass.riteId = '';
  state.mass.sectionTitle = '';
  state.mass.riteTitle = '';
  state.mass.subtitle = '';
  state.mass.congregationResponse = '';
  state.mass.posture = 'sit';
  state.mass.priestStation = 'hidden';
  state.mass.priestGesture = 'folded_hands';
  state.mass.lectorStation = 'hidden';
  state.mass.lectorGesture = 'folded_hands';
  state.mass.lectorRoleLabel = '📖 Người Phục Vụ';
  state.mass.altarEffect = 'none';
  state.mass.bell = 'none';
  state.mass.massHymn = null;
  state.mass.dialogue = [];
  state.mass.postHymnDelayMs = 0;
  state.mass.startedAt = null;
  state.mass.stepStartedAt = null;
  state.mass.stepDurationMs = 0;

  refreshMassScheduleState(false);
  broadcastMassState({ ended: true, reason });
  invalidatePublicRoomSnapshot();
  confessionalManager.onMassEnded();

  if (wasActive) {
    pushRecentEvent(
      'mass',
      reason === 'completed'
        ? '✨ Đã hoàn tất trọn vẹn Thánh Lễ — Tạ ơn Chúa!'
        : '⏹️ Đã kết thúc nghi thức Thánh Lễ'
    );
  }
}

function scheduleMassInSeconds(seconds = 60) {
  const sec = Math.max(5, Math.min(3600, Number(seconds) || 60));
  const targetMs = Date.now() + sec * 1000;
  state.mass.customTargetAtMs = targetMs;
  state.mass.announced5MinForAt = sec <= 315 ? targetMs : null;
  state.mass.announced1MinForAt = sec <= 75 ? targetMs : null;
  refreshMassScheduleState(true);

  const timeStr = state.mass.nextScheduledTimeStr;
  const msg = `🔔 Thông báo: ${state.settings.massTitle || 'Thánh Lễ'} sẽ bắt đầu sau ${sec} giây (${timeStr})`;
  pushRecentEvent('mass', msg);
  const ttsText =
    state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false
      ? `Xin cộng đoàn chuẩn bị tâm hồn, Thánh Lễ sẽ bắt đầu sau ${sec >= 60 ? `${Math.round(sec / 60)} phút` : `${sec} giây`}.`
      : '';
  if (ttsText) registerAllowedPublicTtsText(ttsText);
  io.emit('church:massAnnouncement', {
    type: 'pre_mass_notice',
    title: state.settings.massTitle || 'THÁNH LỄ CẦU BÌNH AN',
    message: msg,
    bell: 'tower_pre_mass',
    ttsText
  });
}

const massScheduleInterval = setInterval(() => {
  if (!serverReady || state.mass.active) return;
  const now = Date.now();

  const next = computeNextScheduledMass(now);
  const schedChanged =
    state.mass.nextScheduledAtMs !== next.targetAtMs ||
    state.mass.nextScheduledTimeStr !== next.timeStr;
  state.mass.nextScheduledAtMs = next.targetAtMs;
  state.mass.nextScheduledTimeStr = next.timeStr;
  if (schedChanged) {
    broadcastMassState();
  }
  if (!next.targetAtMs) return;

  const diffMs = next.targetAtMs - now;

  if (
    diffMs <= 5 * 60 * 1000 &&
    diffMs > 4 * 60 * 1000 + 45000 &&
    state.mass.announced5MinForAt !== next.targetAtMs
  ) {
    state.mass.announced5MinForAt = next.targetAtMs;
    const msg = `🔔 THÔNG BÁO: ${state.settings.massTitle} sẽ bắt đầu lúc ${next.timeStr} (còn 5 phút)`;
    const ttsText =
      state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false
        ? `Xin thông báo cùng cộng đoàn, Thánh Lễ sẽ bắt đầu lúc ${next.timeStr}, còn 5 phút nữa.`
        : '';
    if (ttsText) registerAllowedPublicTtsText(ttsText);
    io.emit('church:massAnnouncement', {
      type: 'pre_mass_5m',
      title: state.settings.massTitle,
      message: msg,
      bell: 'tower_pre_mass',
      ttsText
    });
  }

  if (
    diffMs <= 60 * 1000 &&
    diffMs > 45 * 1000 &&
    state.mass.announced1MinForAt !== next.targetAtMs
  ) {
    state.mass.announced1MinForAt = next.targetAtMs;
    const msg = `🔔 SẮP ĐẾN GIỜ LỄ (${next.timeStr}): Còn 1 phút nữa Cha Chủ Tế sẽ bắt đầu Thánh Lễ`;
    const ttsText =
      state.settings.ttsEnabled !== false && state.settings.massVoiceEnabled !== false
        ? 'Xin cộng đoàn ổn định tâm hồn, Thánh Lễ sẽ bắt đầu sau một phút nữa.'
        : '';
    if (ttsText) registerAllowedPublicTtsText(ttsText);
    io.emit('church:massAnnouncement', {
      type: 'pre_mass_1m',
      title: state.settings.massTitle,
      message: msg,
      bell: 'tower_pre_mass',
      ttsText
    });
  }

  if (diffMs <= 600 && diffMs >= -3500) {
    const triggerKey = `${next.targetAtMs}`;
    if (state.mass.lastAutoTriggeredKey !== triggerKey) {
      state.mass.lastAutoTriggeredKey = triggerKey;
      state.mass.customTargetAtMs = null;
      startCatholicMass('scheduled');
    }
  }
}, 1000);
if (typeof massScheduleInterval.unref === 'function') massScheduleInterval.unref();

// ============================================================================
// REST APIS (HEALTH, ADMIN AUTH, PROTECTED ADMIN APIS, NEURAL TTS)
// ============================================================================
let cachedHealthProbe = null;
let cachedHealthProbeExp = 0;
let inflightHealthProbe = null;

async function getHealthProbesCoalesced() {
  const now = Date.now();
  if (cachedHealthProbe && now < cachedHealthProbeExp) {
    return cachedHealthProbe;
  }
  if (inflightHealthProbe) {
    return inflightHealthProbe;
  }
  inflightHealthProbe = Promise.all([getPostgresHealth(), getRedisHealth()])
    .then(([pgHealth, redisHealth]) => {
      const res = { pgHealth, redisHealth };
      cachedHealthProbe = res;
      cachedHealthProbeExp = Date.now() + 1500;
      return res;
    })
    .finally(() => {
      inflightHealthProbe = null;
    });
  return inflightHealthProbe;
}

app.get('/api/health', async (_req, res) => {
  try {
    const { pgHealth, redisHealth } = await getHealthProbesCoalesced();
    const ok = Boolean(pgHealth && pgHealth.connected);
    return res.status(ok ? 200 : 503).json({
      ok,
      edition: 'nha-tho-online-web-3d',
      database: pgHealth,
      redis: redisHealth,
      onlineCount: state.players.size,
      realOnlineCount: getRealPlayersCount(),
      maxRealPlayers: getMaxRealPlayers(),
      waitingQueueCount: state.waitingQueue.length,
      uptimeSec: Math.round(process.uptime())
    });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      edition: 'nha-tho-online-web-3d',
      error: err.message || String(err)
    });
  }
});

// Admin Authentication API (/api/admin/login, /api/admin/me, /api/admin/logout, /api/admin/change-password)
registerAdminAuthRoutes(app, {
  io,
  onAuditLog: pushRecentEvent
});

// Protected Admin APIs (strictly require valid Admin session cookie, Bearer token, or ADMIN_API_KEY)
app.get('/api/settings', requireAdminApi, async (_req, res) => {
  try {
    const snap = await serializeRoomSnapshot({ includeAdminData: true });
    return res.json({
      ok: true,
      ...snap
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/chats', requireAdminApi, async (req, res) => {
  try {
    const result = await queryWebChatHistory({
      q: req.query.q || '',
      limit: req.query.limit || 50,
      offset: req.query.offset || 0
    });
    return res.json({
      ok: true,
      dbEngine: 'postgresql',
      dbFile: DB_PATH,
      total: result.total,
      rows: result.rows
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.delete('/api/chats/:id', requireAdminApi, async (req, res) => {
  try {
    const deletedRow = await deleteWebChatMessage(req.params.id);
    if (deletedRow) {
      if (deletedRow.message) {
        state.recentEvents = state.recentEvents.filter(
          (ev) => !(ev.type === 'chat' && String(ev.text || '').includes(`"${deletedRow.message}"`))
        );
      }
      invalidatePublicRoomSnapshot();
      io.emit('church:chatDeleted', {
        id: deletedRow.id || Number(req.params.id),
        playerId: deletedRow.playerId || '',
        message: deletedRow.message || ''
      });
    }
    return res.json({ ok: true, deleted: Boolean(deletedRow) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/chats/clear', requireAdminApi, async (_req, res) => {
  try {
    const count = await clearWebChatHistory();
    state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'chat');
    invalidatePublicRoomSnapshot();
    io.emit('church:chatCleared');
    pushRecentEvent('admin', `🗑️ Admin đã xóa ${count} tin nhắn lịch sử chat`);
    return res.json({ ok: true, cleared: count });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/chats/export.csv', requireAdminApi, async (_req, res) => {
  try {
    const csv = await exportWebChatsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="lich_su_chat_nha_tho_web.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

app.get('/api/music', requireAdminApi, async (_req, res) => {
  try {
    const tracks = await getMusicPlaylistCached();
    return res.json({
      ok: true,
      tracks,
      currentTrackFile: state.settings.currentTrackFile,
      musicMode: state.settings.musicMode,
      musicShuffle: state.settings.musicShuffle
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post(
  '/api/music/upload',
  requireAdminApi,
  express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '45mb' }),
  async (req, res) => {
    try {
      const rawName = String(req.query.filename || 'thanh-ca.mp3').trim();
      const ext = path.extname(rawName).toLowerCase() || '.mp3';
      if (!ALLOWED_AUDIO_EXTS.has(ext)) {
        return res.status(400).json({ ok: false, error: 'Chỉ hỗ trợ file âm thanh (.mp3, .ogg, .wav, .m4a)' });
      }
      if (!Buffer.isBuffer(req.body) || req.body.length < 256) {
        return res.status(400).json({ ok: false, error: 'Dữ liệu file nhạc trống hoặc không hợp lệ' });
      }

      const baseSlug =
        path
          .basename(rawName, ext)
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/gi, 'd')
          .replace(/[^a-zA-Z0-9_-]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 64) || `thanh-ca-${Date.now()}`;

      const safeFilename = `${baseSlug}${ext}`;
      const cleanTitle = String(req.query.title || path.basename(rawName, ext)).trim() || safeFilename;

      await fs.promises.mkdir(MUSIC_DIR, { recursive: true });
      await fs.promises.writeFile(path.join(MUSIC_DIR, safeFilename), req.body);

      const currentTracks = await scanMusicPlaylistAsync();
      const existingIdx = currentTracks.findIndex((t) => t.filename === safeFilename);
      const trackEntry = {
        filename: safeFilename,
        title: cleanTitle,
        url: `/music/${encodeURIComponent(safeFilename)}`,
        sizeBytes: req.body.length
      };
      if (existingIdx !== -1) {
        currentTracks[existingIdx] = trackEntry;
      } else {
        currentTracks.push(trackEntry);
      }
      const persistedMeta = currentTracks.map(({ filename, title, sizeBytes }) => ({
        filename,
        title,
        sizeBytes
      }));
      await fs.promises.writeFile(TRACKS_JSON_PATH, JSON.stringify(persistedMeta, null, 2), 'utf8');

      memoryPlaylistCache = currentTracks;
      memoryPlaylistExpiresAt = Date.now() + 60000;
      await cacheSetJson(MUSIC_PLAYLIST_CACHE_KEY, currentTracks, 120);
      invalidatePublicRoomSnapshot();
      io.emit('church:playlistUpdated', currentTracks);
      pushRecentEvent('music', `🎵 Đã tải lên bài Thánh Ca mới: "${cleanTitle}"`);
      return res.json({ ok: true, track: trackEntry, tracks: currentTracks });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || String(err) });
    }
  }
);

const ttsIpRateMap = new Map();
function checkTtsIpRateLimit(req) {
  const xff =
    process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']
      ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
      : '';
  const ip = xff || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  let rec = ttsIpRateMap.get(ip);
  if (!rec || now - rec.winStart > 10000) {
    rec = { count: 0, winStart: now };
    if (!ttsIpRateMap.has(ip) && ttsIpRateMap.size >= 4000) {
      const oldest = ttsIpRateMap.keys().next().value;
      if (oldest !== undefined) ttsIpRateMap.delete(oldest);
    }
    ttsIpRateMap.set(ip, rec);
  }
  rec.count++;
  return rec.count <= 65;
}

function sendMp3BufferWithRange(req, res, buf) {
  const total = buf.length;
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');

  const rangeHeader = req.headers.range;
  if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader)) {
    const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, '').split('-');
    let start = startStr ? parseInt(startStr, 10) : 0;
    let end = endStr ? parseInt(endStr, 10) : total - 1;
    if (!startStr && endStr) {
      start = Math.max(0, total - parseInt(endStr, 10));
      end = total - 1;
    }
    if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < total) {
      end = Math.min(end, total - 1);
      if (start <= end) {
        const slice = buf.subarray(start, end + 1);
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(slice.length));
        return res.end(slice);
      }
    }
    res.status(416);
    res.setHeader('Content-Range', `bytes */${total}`);
    return res.end();
  }

  res.setHeader('Content-Length', String(total));
  return res.end(buf);
}

app.get('/api/tts', async (req, res) => {
  try {
    if (state.settings.ttsEnabled === false) {
      return res.status(503).json({ ok: false, error: 'Hệ thống giọng đọc TTS hiện đang tạm tắt' });
    }
    const text = String(req.query.text || '').replace(/\s+/g, ' ').trim().slice(0, 2600);
    if (!text) {
      return res.status(400).json({ ok: false, error: 'Missing text' });
    }
    if (!checkTtsIpRateLimit(req)) {
      return res.status(429).json({ ok: false, error: 'Too many TTS requests' });
    }

    const role = normalizeRole(req.query.role || 'announcer');
    const priestStyle = normalizePriestStyle(
      req.query.style || state.settings.massPriestVoiceStyle || 'warm_baritone'
    );

    const meta = getTtsRequestMeta({ text, role, priestStyle });
    if (!meta) {
      return res.status(400).json({ ok: false, error: 'Missing text' });
    }

    const isPenitentVoice = role === 'penitent_male' || role === 'penitent_female';
    const isPublicCorpus = !isPenitentVoice && isAllowedPublicTtsSpokenText(meta.spokenText);
    if (!isPublicCorpus) {
      const principal = await authenticateRequest(req);
      if (!principal || principal.role !== 'admin') {
        return res.status(403).json({
          ok: false,
          error: 'Chỉ hỗ trợ giọng đọc phụng vụ Thánh Lễ đã đăng ký trên máy chủ'
        });
      }
    }

    res.setHeader(
      'Cache-Control',
      isPublicCorpus ? 'public, max-age=604800, immutable' : 'private, no-store'
    );
    res.setHeader('ETag', meta.etag);
    if (req.headers['if-none-match'] === meta.etag) {
      return res.status(304).end();
    }

    const buf = await synthesizeTtsBuffer({ text, role, priestStyle });
    return sendMp3BufferWithRange(req, res, buf);
  } catch (err) {
    return res.status(502).json({ ok: false, error: err.message || String(err) });
  }
});

// Private 1-on-1 Confessional TTS (POST body only — zero query-string logging, private no-store response)
app.post('/api/confessional/tts', async (req, res) => {
  try {
    if (state.settings.ttsEnabled === false) {
      return res.status(503).json({ ok: false, error: 'Hệ thống giọng đọc TTS hiện đang tạm tắt' });
    }
    if (!checkTtsIpRateLimit(req)) {
      return res.status(429).json({ ok: false, error: 'Too many TTS requests' });
    }
    const rawText = String((req.body && req.body.text) || '').trim().slice(0, 2600);
    const cleanText = formatConfessionalTextForSpeech(rawText);
    if (!cleanText) {
      return res.status(400).json({ ok: false, error: 'Missing text' });
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const browserUid = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
    const callerPid = browserUid ? derivePublicPlayerIdFromBrowserUid(browserUid) : '';
    const allowedPenitent = Boolean(
      callerPid && confessionalManager.isAllowedConfessionalSpeech(callerPid, rawText)
    );
    if (!allowedPenitent) {
      const principal = await authenticateRequest(req);
      if (!principal || principal.role !== 'admin') {
        return res.status(403).json({
          ok: false,
          error: 'Chỉ phục vụ giọng đọc riêng tư trong phiên Tòa Giải Tội hợp lệ'
        });
      }
    }

    const role = normalizeRole((req.body && req.body.role) || 'priest');
    const priestStyle = normalizePriestStyle(
      (req.body && req.body.style) || state.settings.massPriestVoiceStyle || 'warm_baritone'
    );

    const buf = await synthesizeTtsBuffer({ text: cleanText, role, priestStyle });
    res.setHeader('Cache-Control', 'private, no-store');
    return sendMp3BufferWithRange(req, res, buf);
  } catch (err) {
    return res.status(502).json({ ok: false, error: err.message || String(err) });
  }
});

// ============================================================================
// HONOR BOARD DONATIONS REST APIS (PUBLIC SNAPSHOT, QR IMAGE & ADMIN APPROVAL)
// ============================================================================
app.get('/api/donations/public', async (_req, res) => {
  try {
    const snap = await getPublicDonationsSnapshot({ topLimit: 25, recentLimit: 40 });
    return res.json({
      ok: true,
      ...sanitizePublicDonationsSnapshot(snap, state.settings)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/donations/custom-qr', async (_req, res) => {
  if (state.settings.donationEnabled === false) {
    return res.status(404).json({ ok: false, error: 'Bảng Công Ích hiện đang tạm đóng' });
  }
  const qrFile = String(state.settings.donationCustomQrFile || '').trim();
  if (!qrFile || !CUSTOM_QR_FILENAME_RE.test(qrFile)) {
    return res.status(404).json({ ok: false, error: 'Chưa có ảnh QR riêng' });
  }
  const resolvedBase = path.resolve(PUBLIC_ASSETS_DIR);
  const safePath = path.resolve(resolvedBase, path.basename(qrFile));
  if (!safePath.startsWith(resolvedBase + path.sep)) {
    return res.status(404).json({ ok: false, error: 'Đường dẫn ảnh QR không hợp lệ' });
  }
  const ext = path.extname(safePath).toLowerCase();
  if (!ALLOWED_QR_IMAGE_EXTS.has(ext)) {
    return res.status(404).json({ ok: false, error: 'Định dạng ảnh QR không hợp lệ' });
  }
  try {
    await fs.promises.access(safePath, fs.constants.R_OK);
  } catch (_e) {
    return res.status(404).json({ ok: false, error: 'Không tìm thấy file ảnh QR' });
  }
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  return res.sendFile(safePath);
});

app.get('/api/donations', requireAdminApi, async (req, res) => {
  try {
    const result = await queryAdminDonations({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || 100,
      offset: req.query.offset || 0
    });
    return res.json({
      ok: true,
      ...result
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/donations/manual', requireAdminApi, async (req, res) => {
  try {
    const check = validateAndCleanDonationInput(
      req.body || {},
      state.settings.donationMaxMsgLen || 80
    );
    if (!check.ok) {
      return res.status(400).json({ ok: false, error: check.error });
    }
    const created = await createWebDonation({
      playerId: 'admin_manual',
      donorName: check.donorName,
      amount: check.amount,
      message: check.message,
      transferCode: check.transferCode || `${state.settings.donationTransferPrefix || 'CONGICH'} ADMIN`,
      status: 'approved'
    });
    await emitDonationsUpdated({ newlyApproved: created });
    return res.json({ ok: true, donation: created });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/donations/:id/approve', requireAdminApi, async (req, res) => {
  try {
    const existing = await getWebDonationById(req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy bản ghi công ích' });
    }
    const wasAlreadyApproved = existing.status === 'approved';
    const updated = await updateWebDonationStatus(req.params.id, 'approved');
    await emitDonationsUpdated({ newlyApproved: wasAlreadyApproved ? null : updated });
    return res.json({ ok: true, donation: updated });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.delete('/api/donations/:id', requireAdminApi, async (req, res) => {
  try {
    const deleted = await deleteWebDonation(req.params.id);
    if (deleted) {
      await emitDonationsUpdated({ newlyApproved: null });
      pushRecentEvent('admin', `🗑️ Admin đã xóa bản ghi Công Ích #${Number(req.params.id)}`);
    }
    return res.json({ ok: true, deleted });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/donations/clear', requireAdminApi, async (req, res) => {
  try {
    const mode = req.query.mode === 'pending' ? 'pending' : 'all';
    const cleared = await clearWebDonations(mode);
    await emitDonationsUpdated({ newlyApproved: null });
    pushRecentEvent(
      'admin',
      mode === 'pending'
        ? `🗑️ Admin đã xóa ${cleared} yêu cầu Công Ích chờ duyệt`
        : `🗑️ Admin đã xóa toàn bộ (${cleared}) danh sách Bảng Công Ích`
    );
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/donations/export.csv', requireAdminApi, async (_req, res) => {
  try {
    const csv = await exportWebDonationsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="bang_cong_ich_nha_tho_web.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

app.post(
  '/api/donations/qr-upload',
  requireAdminApi,
  express.raw({ type: ['image/*', 'application/octet-stream'], limit: '6mb' }),
  async (req, res) => {
    try {
      const rawName = String(req.query.filename || 'qr-cong-ich.png').trim();
      const ext = path.extname(rawName).toLowerCase() || '.png';
      if (!ALLOWED_QR_IMAGE_EXTS.has(ext)) {
        return res
          .status(400)
          .json({ ok: false, error: 'Chỉ hỗ trợ file ảnh QR (.png, .jpg, .jpeg, .webp)' });
      }
      if (!Buffer.isBuffer(req.body) || req.body.length < 128) {
        return res.status(400).json({ ok: false, error: 'Dữ liệu file ảnh QR không hợp lệ' });
      }

      // Clean up any previous custom QR image files asynchronously (both isolated dir & legacy DATA_DIR)
      await fs.promises.mkdir(PUBLIC_ASSETS_DIR, { recursive: true });
      await Promise.all(
        Array.from(ALLOWED_QR_IMAGE_EXTS, (oldExt) =>
          Promise.all([
            fs.promises.unlink(path.join(PUBLIC_ASSETS_DIR, `custom_donation_qr${oldExt}`)).catch(() => {}),
            fs.promises.unlink(path.join(DATA_DIR, `custom_donation_qr${oldExt}`)).catch(() => {})
          ])
        )
      );

      const targetFile = `custom_donation_qr${ext}`;
      await fs.promises.writeFile(path.join(PUBLIC_ASSETS_DIR, targetFile), req.body);

      state.settings = sanitizeSettings(
        {
          donationCustomQrFile: targetFile,
          donationCustomQrUpdatedAt: Date.now()
        },
        state.settings
      );
      await savePersistedSettings(state.settings);
      invalidatePublicRoomSnapshot();
      broadcastSettingsUpdated();
      pushRecentEvent('admin', '📲 Admin đã tải lên ảnh Mã QR Công Ích riêng');
      return res.json({ ok: true, settings: state.settings });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message || String(err) });
    }
  }
);

app.delete('/api/donations/qr-upload', requireAdminApi, async (_req, res) => {
  try {
    await Promise.all(
      Array.from(ALLOWED_QR_IMAGE_EXTS, (oldExt) =>
        Promise.all([
          fs.promises.unlink(path.join(PUBLIC_ASSETS_DIR, `custom_donation_qr${oldExt}`)).catch(() => {}),
          fs.promises.unlink(path.join(DATA_DIR, `custom_donation_qr${oldExt}`)).catch(() => {})
        ])
      )
    );
    state.settings = sanitizeSettings(
      {
        donationCustomQrFile: '',
        donationCustomQrUpdatedAt: 0
      },
      state.settings
    );
    await savePersistedSettings(state.settings);
    invalidatePublicRoomSnapshot();
    broadcastSettingsUpdated();
    pushRecentEvent('admin', '🗑️ Admin đã gỡ ảnh QR riêng, chuyển về VietQR tự động');
    return res.json({ ok: true, settings: state.settings });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

// ============================================================================
// CONFESSIONAL BOOTH ADMIN-ONLY REST APIS (100% PROTECTED BY requireAdminApi)
// ============================================================================
app.get('/api/confessions', requireAdminApi, async (req, res) => {
  try {
    const result = await queryAdminConfessions({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || 80,
      offset: req.query.offset || 0
    });
    return res.json({
      ok: true,
      live: confessionalManager.getAdminLiveState(),
      ...result
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.delete('/api/confessions/:id', requireAdminApi, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deletedRow = await deleteWebConfession(id);
    if (deletedRow) {
      confessionalManager.purgeSessionMemory({ sessionKey: deletedRow.sessionKey });
      state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'confession');
      io.to('admins').emit('admin:confessionDeleted', { id: deletedRow.id || id });
      pushRecentEvent('admin', `🗑️ Admin đã xóa nhật ký Xưng Tội #${id}`);
    }
    return res.json({ ok: true, deleted: Boolean(deletedRow) });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/confessions/clear', requireAdminApi, async (_req, res) => {
  try {
    const cleared = await clearWebConfessions();
    confessionalManager.purgeSessionMemory({ all: true });
    state.recentEvents = state.recentEvents.filter((ev) => ev.type !== 'confession');
    io.to('admins').emit('admin:confessionsCleared', { cleared });
    pushRecentEvent('admin', `🗑️ Admin đã xóa toàn bộ (${cleared}) nhật ký Tòa Giải Tội`);
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/confessions/export.csv', requireAdminApi, async (_req, res) => {
  try {
    const csv = await exportWebConfessionsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nhat_ky_xung_toi_admin_only.csv"');
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

// ============================================================================
// ADMIN TRAFFIC / CONCURRENT USERS OVER TIME CHART APIS
// ============================================================================
app.get('/api/admin/traffic', requireAdminApi, async (req, res) => {
  try {
    const range = String(req.query.range || '24h').trim();
    const curReal = getRealPlayersCount();
    const curQueue = state.waitingQueue.length;
    const curTotal = state.players.size;
    const timeline = await queryTrafficTimeline({
      range,
      liveNow: {
        realOnline: curReal,
        waitingQueue: curQueue,
        totalEntities: curTotal
      }
    });
    return res.json({
      ok: true,
      currentRealOnline: curReal,
      currentQueue: curQueue,
      currentTotalEntities: curTotal,
      maxRealPlayers: getMaxRealPlayers(),
      ...timeline
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/admin/traffic/export.csv', requireAdminApi, async (req, res) => {
  try {
    const range = String(req.query.range || '24h').replace(/[^a-z0-9]/gi, '').slice(0, 8) || '24h';
    const csv = await exportTrafficTimelineAsCsv({
      range,
      liveNow: {
        realOnline: getRealPlayersCount(),
        waitingQueue: state.waitingQueue.length,
        totalEntities: state.players.size
      }
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="luong_nguoi_online_${range}_nha_tho_web.csv"`
    );
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

// ============================================================================
// PARISH COMMUNITY HALL ("NHÀ SINH HOẠT GIÁO XỨ — BỨC TƯỜNG VIỆC TỐT") APIS
// ============================================================================
const goodDeedInFlightIps = new Set();

function serializeMyGoodDeedSubmission(row) {
  if (!row) return null;
  return {
    id: row.id,
    authorName: row.authorName,
    story: row.story,
    imageUrl: row.imageUrl,
    status: row.status,
    createdAt: row.createdAt,
    approvedAt: row.approvedAt
  };
}

app.get('/api/good-deeds/public', async (req, res) => {
  try {
    const ipHash = hashRequestIp(req);
    const [snap, myRow] = await Promise.all([
      getPublicGoodDeedsSnapshot({ limit: 24 }),
      getGoodDeedByIpHash(ipHash)
    ]);
    return res.json({
      ok: true,
      items: snap.items || [],
      totalApprovedCount: snap.totalApprovedCount || 0,
      maxStoryLen: GOOD_DEED_MAX_STORY_LEN,
      maxStoryLength: GOOD_DEED_MAX_STORY_LEN,
      canUpload: !myRow,
      mySubmission: serializeMyGoodDeedSubmission(myRow)
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/good-deeds/image/:filename', async (req, res) => {
  const fileParam = String(req.params.filename || '').trim();
  if (!fileParam || !GOOD_DEED_FILENAME_RE.test(fileParam)) {
    return res.status(404).json({ ok: false, error: 'Tên tệp ảnh không hợp lệ' });
  }
  const resolvedBase = path.resolve(GOOD_DEEDS_DIR);
  const safePath = path.resolve(resolvedBase, path.basename(fileParam));
  if (!safePath.startsWith(resolvedBase + path.sep)) {
    return res.status(404).json({ ok: false, error: 'Đường dẫn tệp ảnh không hợp lệ' });
  }
  try {
    await fs.promises.access(safePath, fs.constants.R_OK);
  } catch (_e) {
    return res.status(404).json({ ok: false, error: 'Không tìm thấy ảnh việc tốt' });
  }
  const ext = path.extname(safePath).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(safePath);
});

app.post(
  '/api/good-deeds/upload',
  express.raw({ type: ['image/*', 'application/octet-stream'], limit: '6mb' }),
  async (req, res) => {
    const ipHash = hashRequestIp(req);
    if (goodDeedInFlightIps.has(ipHash)) {
      return res.status(429).json({
        ok: false,
        code: 'IN_FLIGHT',
        error: 'Hệ thống đang xử lý bức ảnh của bạn, xin chờ giây lát.'
      });
    }

    goodDeedInFlightIps.add(ipHash);
    try {
      // Strict 1-upload-per-IP check
      const existingByIp = await getGoodDeedByIpHash(ipHash);
      if (existingByIp) {
        const statusLabel =
          existingByIp.status === 'approved'
            ? 'đã được Admin duyệt và đang trưng bày trên Tường Nhà Sinh Hoạt'
            : 'đang chờ Admin phê duyệt';
        const serializedExisting = serializeMyGoodDeedSubmission(existingByIp);
        return res.status(409).json({
          ok: false,
          code: 'IP_LIMIT_REACHED',
          error: `Mỗi địa chỉ IP chỉ được gửi 1 lần. Bài chia sẻ của bạn (${existingByIp.authorName}) hiện ${statusLabel}.`,
          existing: serializedExisting,
          mySubmission: serializedExisting
        });
      }

      const isJsonBody =
        req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body);

      const rawAuthor =
        (isJsonBody && req.body.authorName) ||
        req.query.authorName ||
        (req.headers['x-good-deed-author']
          ? decodeURIComponent(String(req.headers['x-good-deed-author']))
          : '');
      const rawStory =
        (isJsonBody && req.body.story) ||
        req.query.story ||
        (req.headers['x-good-deed-story']
          ? decodeURIComponent(String(req.headers['x-good-deed-story']))
          : '');

      const check = validateAndCleanGoodDeedInput({
        authorName: rawAuthor,
        story: rawStory
      });
      if (!check.ok) {
        return res.status(400).json({ ok: false, error: check.error });
      }

      let imgBuffer = null;
      if (Buffer.isBuffer(req.body)) {
        imgBuffer = req.body;
      } else if (isJsonBody && typeof req.body.imageDataUrl === 'string') {
        const dataUrl = req.body.imageDataUrl.trim();
        const m = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
        if (m && m[1]) {
          imgBuffer = Buffer.from(m[1], 'base64');
        }
      }

      if (!Buffer.isBuffer(imgBuffer) || imgBuffer.length < 256) {
        return res.status(400).json({
          ok: false,
          error: 'Vui lòng chọn một bức ảnh hợp lệ (.jpg, .png hoặc .webp) để tải lên.'
        });
      }
      if (imgBuffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({
          ok: false,
          error: 'Dung lượng ảnh tối đa 5MB. Vui lòng chọn ảnh nhỏ hơn.'
        });
      }

      const imgFormat = detectValidImageBufferFormat(imgBuffer);
      if (!imgFormat) {
        return res.status(400).json({
          ok: false,
          error: 'Định dạng tệp không hợp lệ — chỉ chấp nhận ảnh thật (.jpg, .png, .webp).'
        });
      }

      const cookies = parseCookieHeader(req.headers.cookie);
      const browserUid = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
      const callerPid =
        (browserUid ? derivePublicPlayerIdFromBrowserUid(browserUid) : '') ||
        (isJsonBody && typeof req.body.playerId === 'string' ? req.body.playerId.slice(0, 48) : '');

      await fs.promises.mkdir(GOOD_DEEDS_DIR, { recursive: true });
      const filename = `deed_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}${imgFormat.ext}`;
      const targetPath = path.join(GOOD_DEEDS_DIR, filename);
      await fs.promises.writeFile(targetPath, imgBuffer);

      const created = await createGoodDeedPost({
        playerId: callerPid,
        authorName: check.authorName,
        story: check.story,
        imageFile: filename,
        status: 'pending',
        ipHash,
        createdAt: Date.now()
      });

      const pendingCount = await countPendingGoodDeeds();
      if (hasAdminSockets()) {
        io.to('admins').emit('admin:goodDeedPending', {
          pendingCount,
          post: created
        });
      }
      pushRecentEvent(
        'good_deed_pending',
        `🌱 [Chờ duyệt Việc Tốt] ${created.authorName}: "${created.story}"`
      );

      const serializedCreated = serializeMyGoodDeedSubmission(created);
      const successMsg =
        '🌱 Cảm ơn bạn đã lan tỏa việc tốt! Ảnh và câu chuyện của bạn đã được gửi tới Admin chờ duyệt để treo lên Bức Tường Nhà Sinh Hoạt Giáo Xứ.';
      return res.json({
        ok: true,
        submission: serializedCreated,
        mySubmission: serializedCreated,
        message: successMsg,
        notice: successMsg
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        error: err.message || 'Không thể tải ảnh lên lúc này, vui lòng thử lại.'
      });
    } finally {
      goodDeedInFlightIps.delete(ipHash);
    }
  }
);

app.get('/api/good-deeds', requireAdminApi, async (req, res) => {
  try {
    const result = await queryAdminGoodDeeds({
      status: req.query.status || 'all',
      q: req.query.q || '',
      limit: req.query.limit || 120,
      offset: req.query.offset || 0
    });
    return res.json({
      ok: true,
      ...result
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/good-deeds/:id/approve', requireAdminApi, async (req, res) => {
  try {
    const existing = await getGoodDeedById(req.params.id);
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Không tìm thấy bài chia sẻ Việc Tốt' });
    }
    const wasAlreadyApproved = existing.status === 'approved';
    const updated = await updateGoodDeedStatus(req.params.id, 'approved');
    await emitGoodDeedsUpdated({ newlyApproved: wasAlreadyApproved ? null : updated });
    pushRecentEvent(
      'admin',
      `✅ Admin đã duyệt ảnh Việc Tốt #${Number(req.params.id)} của "${updated.authorName}" lên Tường Nhà Sinh Hoạt`
    );
    return res.json({ ok: true, post: updated });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.delete('/api/good-deeds/:id', requireAdminApi, async (req, res) => {
  try {
    const deleted = await deleteGoodDeedPost(req.params.id);
    if (deleted) {
      if (deleted.imageFile && GOOD_DEED_FILENAME_RE.test(deleted.imageFile)) {
        const imgPath = path.join(GOOD_DEEDS_DIR, path.basename(deleted.imageFile));
        await fs.promises.unlink(imgPath).catch(() => {});
      }
      await emitGoodDeedsUpdated({ newlyApproved: null });
      pushRecentEvent(
        'admin',
        `🗑️ Admin đã xóa bài Việc Tốt #${Number(req.params.id)} (${deleted.authorName})`
      );
    }
    return res.json({ ok: true, deleted });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/good-deeds/clear', requireAdminApi, async (req, res) => {
  try {
    const mode = req.query.mode === 'all' ? 'all' : 'pending';
    const removedFiles = await clearGoodDeeds(mode);
    await Promise.all(
      removedFiles.map((f) => {
        if (!GOOD_DEED_FILENAME_RE.test(f)) return Promise.resolve();
        return fs.promises.unlink(path.join(GOOD_DEEDS_DIR, path.basename(f))).catch(() => {});
      })
    );
    await emitGoodDeedsUpdated({ newlyApproved: null });
    pushRecentEvent(
      'admin',
      mode === 'pending'
        ? `🗑️ Admin đã xóa ${removedFiles.length} bài Việc Tốt chờ duyệt`
        : `🗑️ Admin đã xóa toàn bộ (${removedFiles.length}) bài trên Bức Tường Việc Tốt`
    );
    return res.json({ ok: true, cleared: removedFiles.length });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/good-deeds/export.csv', requireAdminApi, async (_req, res) => {
  try {
    const csv = await exportGoodDeedsAsCsv();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="nha_sinh_hoat_viec_tot_nha_tho_web.csv"'
    );
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

// ============================================================================
// ADMIN SECURITY LOGGING & ANOMALY DETECTION APIS
// ============================================================================
app.get('/api/admin/security-logs', requireAdminApi, (req, res) => {
  try {
    const snap = getSecurityMonitoringSnapshot({
      mode: req.query.mode || 'all',
      level: req.query.level || 'all',
      q: req.query.q || '',
      limit: req.query.limit || 100
    });
    return res.json({
      ok: true,
      ...snap
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.post('/api/admin/security-logs/clear', requireAdminApi, (req, res) => {
  try {
    const mode = req.query.mode === 'anomalies' ? 'anomalies' : 'all';
    const cleared = clearSecurityLogs({ mode });
    pushRecentEvent(
      'admin',
      mode === 'anomalies'
        ? `🧹 Admin đã làm trống danh sách Cảnh báo Bất thường (${cleared} bản ghi)`
        : `🧹 Admin đã làm trống toàn bộ Nhật ký Bảo mật & Hệ thống (${cleared} bản ghi)`
    );
    return res.json({ ok: true, cleared });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.get('/api/admin/security-logs/export.csv', requireAdminApi, (req, res) => {
  try {
    const mode = req.query.mode === 'anomalies' ? 'anomalies' : 'all';
    const csv = exportSecurityLogsAsCsv({ mode });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="nhat_ky_${mode === 'anomalies' ? 'bat_thuong' : 'he_thong'}_nha_tho_web.csv"`
    );
    return res.send(csv);
  } catch (err) {
    return res.status(500).send(err.message || String(err));
  }
});

app.post('/api/admin/security-logs/test-alert', requireAdminApi, (req, res) => {
  try {
    const anomaly = triggerAnomaly({
      severity: 'WARN',
      ruleId: 'ADMIN_TEST_ALERT',
      title: 'Kiểm tra hệ thống Giám sát & Cảnh báo Bất thường',
      message: `Quản trị viên "${(req.admin && req.admin.username) || 'admin'}" đã kích hoạt kiểm tra cảnh báo thủ công.`,
      ip: getRequestClientIp(req),
      actor: (req.admin && req.admin.username) || 'admin',
      count: 1,
      forceExternalAlert: true
    });
    return res.json({ ok: true, anomaly });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || String(err) });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ ok: false, error: 'API endpoint không tồn tại' });
});

// ============================================================================
// SOCKET.IO MULTIPLAYER WEB CHANNELS
// ============================================================================
function sanitizeNickname(raw) {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28);
  return cleaned;
}

function sanitizePlayerId(rawToken) {
  const cleaned = String(rawToken || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  return cleaned || `p_${crypto.randomBytes(6).toString('hex')}`;
}

function clearQueueDisconnectTimer(playerId) {
  const pending = state.queueDisconnectTimers.get(playerId);
  if (pending) {
    clearTimeout(pending);
    state.queueDisconnectTimers.delete(playerId);
  }
}

function notifyWaitingQueuePositions() {
  const queueLength = state.waitingQueue.length;
  if (queueLength === 0) return;
  const realOnlineCount = getRealPlayersCount();
  const maxRealPlayers = getMaxRealPlayers();
  for (let i = 0; i < queueLength; i++) {
    const entry = state.waitingQueue[i];
    if (entry && entry.socketId) {
      const s = io.sockets.sockets.get(entry.socketId);
      if (!s || !s.connected) continue;
      io.to(entry.socketId).emit('church:queueUpdated', {
        position: i + 1,
        queueLength,
        realOnlineCount,
        maxRealPlayers
      });
    }
  }
}

function removeFromWaitingQueue(playerId, { broadcast = true } = {}) {
  clearQueueDisconnectTimer(playerId);
  const idx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
  if (idx === -1) return false;
  const [removed] = state.waitingQueue.splice(idx, 1);
  if (removed && removed.socketId) {
    const s = io.sockets.sockets.get(removed.socketId);
    if (s && s.data && s.data.queuedPlayerId === playerId) {
      s.data.queuedPlayerId = null;
    }
  }
  if (broadcast) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return true;
}

const ALLOWED_BODY_TYPES = new Set([
  'balanced',
  'tall_slim',
  'petite',
  'athletic',
  'youth',
  'elder'
]);

function sanitizeCharacterLook(payload = {}) {
  const gender = payload.gender === 'female' ? 'female' : 'male';
  const outfitId = Math.abs(Math.round(Number(payload.outfitId) || 0)) % 12;
  const bodyType = ALLOWED_BODY_TYPES.has(payload.bodyType) ? payload.bodyType : 'balanced';
  const rawHair = Number(payload.hairId);
  const hairId = Number.isFinite(rawHair) && rawHair >= 0 ? Math.abs(Math.round(rawHair)) % 6 : -1;
  const accessoryId = Math.abs(Math.round(Number(payload.accessoryId) || 0)) % 5;
  return { gender, outfitId, bodyType, hairId, accessoryId };
}

function createAndSpawnRealPlayer({
  playerId,
  socketId,
  nickname,
  gender,
  outfitId,
  bodyType = 'balanced',
  hairId = -1,
  accessoryId = 0,
  isEphemeralNoCookie = false,
  fromQueue = false
}) {
  // Spawn gracefully on the Grand Basilica Red Carpet Narthex facing the High Altar (-Z => rotY = Math.PI)
  const spawnX = Number(((Math.random() - 0.5) * 1.65).toFixed(3));
  const spawnZ = Number((25.4 + Math.random() * 2.2).toFixed(3));
  const player = {
    playerId,
    socketId,
    nickname,
    gender,
    outfitId,
    bodyType,
    hairId,
    accessoryId,
    isEphemeralNoCookie: Boolean(isEphemeralNoCookie),
    x: spawnX,
    y: 0,
    z: spawnZ,
    rotY: Math.PI,
    pose: 'standing',
    pewSeat: null,
    kneelSlot: null,
    holdingCandle: false,
    isBot: false,
    joinedAt: Date.now(),
    messagesCount: 0,
    candlesLitCount: 0
  };
  state.players.set(playerId, player);
  scheduleTrafficMetricFlush({ addJoin: 1 });
  if (hasAdminSockets()) {
    io.to('admins').emit('admin:trafficJoin', { ts: Date.now() });
  }
  const viewersTarget = socketId
    ? io.to('cathedral_viewers').except(socketId)
    : io.to('cathedral_viewers');
  viewersTarget.emit('church:playerJoined', serializePublicPlayer(player));
  if (hasAdminSockets()) {
    io.to('admins').emit('church:playerJoined', serializeAdminPlayer(player));
  }
  pushRecentEvent(
    'join',
    fromQueue
      ? `⛪ ${nickname} (${gender === 'female' ? 'Nữ' : 'Nam'}) đã vào Nhà Thờ từ hàng chờ`
      : `⛪ ${nickname} (${gender === 'female' ? 'Nữ' : 'Nam'}) vừa bước vào Nhà Thờ`
  );
  aiDirector.onRealPlayerJoined(player);
  return player;
}

function processWaitingQueue() {
  const maxLimit = getMaxRealPlayers();
  let promotedAny = false;

  while (getRealPlayersCount() < maxLimit && state.waitingQueue.length > 0) {
    const readyIdx = state.waitingQueue.findIndex((q) => {
      const s = io.sockets.sockets.get(q.socketId);
      return Boolean(s && s.connected);
    });
    if (readyIdx === -1) break;

    const [entry] = state.waitingQueue.splice(readyIdx, 1);
    clearQueueDisconnectTimer(entry.playerId);

    const targetSocket = io.sockets.sockets.get(entry.socketId);
    if (!targetSocket || !targetSocket.connected) continue;

    const existing = state.players.get(entry.playerId);
    let player;
    if (existing && !existing.isBot) {
      existing.socketId = targetSocket.id;
      existing.nickname = entry.nickname;
      existing.gender = entry.gender;
      existing.outfitId = entry.outfitId;
      existing.bodyType = entry.bodyType || 'balanced';
      existing.hairId = Number.isFinite(entry.hairId) ? entry.hairId : -1;
      existing.accessoryId = Number.isFinite(entry.accessoryId) ? entry.accessoryId : 0;
      existing.isEphemeralNoCookie = Boolean(entry.isEphemeralNoCookie);
      player = existing;
      broadcastPlayerUpdated(player);
    } else {
      player = createAndSpawnRealPlayer({
        playerId: entry.playerId,
        socketId: targetSocket.id,
        nickname: entry.nickname,
        gender: entry.gender,
        outfitId: entry.outfitId,
        bodyType: entry.bodyType,
        hairId: entry.hairId,
        accessoryId: entry.accessoryId,
        isEphemeralNoCookie: Boolean(entry.isEphemeralNoCookie),
        fromQueue: true
      });
    }

    targetSocket.data.queuedPlayerId = null;
    targetSocket.data.boundPlayerId = player.playerId;
    targetSocket.emit('church:queueAdmitted', {
      ok: true,
      player: serializePublicPlayer(player)
    });
    promotedAny = true;
  }

  if (promotedAny) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return promotedAny;
}

function removePlayerImmediate(playerId, { walkOut = true, reason = 'left' } = {}) {
  const pendingTimer = state.disconnectTimers.get(playerId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    state.disconnectTimers.delete(playerId);
  }
  const existing = state.players.get(playerId);
  if (!existing || existing.isBot) return false;

  if (existing.socketId) {
    const s = io.sockets.sockets.get(existing.socketId);
    if (s && s.data && s.data.boundPlayerId === playerId) {
      s.data.boundPlayerId = null;
    }
  }

  state.players.delete(playerId);
  pendingPublicMoveBatch.delete(playerId);
  Promise.resolve(confessionalManager.onPlayerRemoved(playerId)).catch(() => {});
  io.emit('church:playerLeft', {
    playerId,
    nickname: existing.nickname,
    gender: existing.gender,
    walkOut,
    reason
  });
  pushRecentEvent('leave', `🚶 ${existing.nickname} đã rời Nhà Thờ`);

  // Immediately admit the next waiting parishioner in FIFO queue if a slot opened
  const promoted = processWaitingQueue();
  if (!promoted) {
    notifyWaitingQueuePositions();
    broadcastOnlineStats();
  }
  return true;
}

const donationIpCooldownMap = new Map();
const donationActorCooldownMap = new Map();
const donationInFlightLocks = new Set();
const chatCooldownByActor = new Map();
const candleCooldownByActor = new Map();

function setBoundedCooldown(map, key, ts, maxEntries = 4000) {
  map.delete(key);
  map.set(key, ts);
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

function hashSocketIp(socket) {
  const xff =
    process.env.TRUST_PROXY === '1' &&
    socket.handshake &&
    socket.handshake.headers &&
    socket.handshake.headers['x-forwarded-for']
      ? String(socket.handshake.headers['x-forwarded-for']).split(',')[0].trim()
      : '';
  const rawIp = xff || (socket.handshake && socket.handshake.address) || 'unknown';
  return crypto
    .createHmac('sha256', BROWSER_UID_HMAC_SECRET)
    .update(`nhatho_ip:${rawIp}`)
    .digest('hex')
    .slice(0, 24);
}

io.engine.on('initial_headers', (headers, req) => {
  const cookies = parseCookieHeader(req && req.headers && req.headers.cookie);
  let browserId = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
  if (!browserId && req && req.url && req.url.includes('transport=polling')) {
    browserId = `brw_${crypto.randomBytes(10).toString('hex')}`;
    const cookieStr = buildBrowserUidCookieHeader(signBrowserUid(browserId), req);
    const prevSetCookie = headers['Set-Cookie'];
    if (Array.isArray(prevSetCookie)) {
      headers['Set-Cookie'] = [...prevSetCookie, cookieStr];
    } else if (prevSetCookie) {
      headers['Set-Cookie'] = [prevSetCookie, cookieStr];
    } else {
      headers['Set-Cookie'] = [cookieStr];
    }
    req._assignedBrowserUid = browserId;
  }
});

const ALLOWED_PLAYER_POSES = new Set([
  'standing',
  'walking',
  'seated',
  'kneeling_altar',
  'kneeling_vip',
  'praying'
]);

io.use(async (socket, next) => {
  try {
    const cookies = parseCookieHeader(
      socket.handshake && socket.handshake.headers && socket.handshake.headers.cookie
    );
    const assignedUid = socket.request && socket.request._assignedBrowserUid;
    if (socket.request && '_assignedBrowserUid' in socket.request) {
      delete socket.request._assignedBrowserUid;
    }
    const verifiedUid =
      verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]) || assignedUid || null;
    socket.data.browserUid = verifiedUid;
    socket.data.isEphemeralNoCookie = !verifiedUid;
    socket.data.canonicalPlayerId = verifiedUid
      ? derivePublicPlayerIdFromBrowserUid(verifiedUid)
      : `ephem_${crypto.randomBytes(10).toString('hex')}`;
  } catch (_e) {
    socket.data.browserUid = null;
    socket.data.isEphemeralNoCookie = true;
    socket.data.canonicalPlayerId = `ephem_${crypto.randomBytes(10).toString('hex')}`;
  }
  try {
    const adminPrincipal = await authenticateSocketHandshake(socket);
    socket.data.adminPrincipal = adminPrincipal || null;
  } catch (_e) {
    socket.data.adminPrincipal = null;
  }
  next();
});

const KNEEL_SLOT_WORLD_COORDS = [
  { slotIndex: 0, x: 0.0, y: 0.98, z: -8.70, tier: 'vip' },
  { slotIndex: 1, x: -2.10, y: 0.98, z: -8.70, tier: 'vip' },
  { slotIndex: 2, x: 2.10, y: 0.98, z: -8.70, tier: 'vip' },
  { slotIndex: 3, x: -0.95, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 4, x: 0.95, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 5, x: -2.05, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 6, x: 2.05, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 7, x: -3.15, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 8, x: 3.15, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 9, x: -4.25, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 10, x: 4.25, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 11, x: -5.35, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 12, x: 5.35, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 13, x: -6.45, y: 0.33, z: -7.31, tier: 'altar' },
  { slotIndex: 14, x: 6.45, y: 0.33, z: -7.31, tier: 'altar' }
];

function resolveRealPlayerSeatAndKneelCollision(player) {
  if (!player || player.isBot) return false;

  if (player.pewSeat !== null) {
    const occupiedSeats = new Set();
    for (const other of state.players.values()) {
      if (other.isBot || other.playerId === player.playerId || other.inConfessional) continue;
      const otherSeat =
        other.inConfessionalQueue && other.publicShadow
          ? other.publicShadow.pewSeat
          : other.pewSeat;
      if (otherSeat !== null && otherSeat !== undefined) {
        occupiedSeats.add(Number(otherSeat));
      }
    }
    if (occupiedSeats.has(player.pewSeat)) {
      let bestSeat = null;
      let bestDistSq = Infinity;
      for (let idx = 0; idx < TOTAL_PEW_SEATS; idx++) {
        if (occupiedSeats.has(idx)) continue;
        const c = computePewSeatWorldCoords(idx);
        const dSq = (c.x - player.x) * (c.x - player.x) + (c.z - player.z) * (c.z - player.z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSeat = c;
        }
      }
      if (bestSeat) {
        player.pewSeat = bestSeat.seatIndex;
        player.kneelSlot = null;
        player.x = bestSeat.x;
        player.y = bestSeat.y;
        player.z = bestSeat.z;
        player.rotY = Math.PI;
        player.pose = 'seated';
      } else {
        player.pewSeat = null;
        player.pose = 'standing';
      }
      return true;
    }
  }

  if (player.kneelSlot !== null) {
    const occupiedKneel = new Set();
    for (const other of state.players.values()) {
      if (other.isBot || other.playerId === player.playerId || other.inConfessional) continue;
      const otherSlot =
        other.inConfessionalQueue && other.publicShadow
          ? other.publicShadow.kneelSlot
          : other.kneelSlot;
      if (otherSlot !== null && otherSlot !== undefined) {
        occupiedKneel.add(Number(otherSlot));
      }
    }
    if (occupiedKneel.has(player.kneelSlot)) {
      let bestSlot = null;
      let bestDistSq = 3.8 * 3.8;
      for (const s of KNEEL_SLOT_WORLD_COORDS) {
        if (occupiedKneel.has(s.slotIndex)) continue;
        const dSq = (s.x - player.x) * (s.x - player.x) + (s.z - player.z) * (s.z - player.z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSlot = s;
        }
      }
      if (bestSlot) {
        player.kneelSlot = bestSlot.slotIndex;
        player.pewSeat = null;
        player.x = bestSlot.x;
        player.y = bestSlot.y;
        player.z = bestSlot.z;
        player.rotY = Math.PI;
        player.pose = bestSlot.tier === 'vip' ? 'kneeling_vip' : 'kneeling_altar';
      } else {
        player.kneelSlot = null;
        player.pose = 'kneeling_altar';
        player.rotY = Math.PI;
      }
      return true;
    }
  }

  return false;
}

io.on('connection', (socket) => {
  socket.data.boundPlayerId = null;
  socket.data.queuedPlayerId = null;
  let lastChatAt = 0;
  let lastCandleAt = 0;
  let lastDonationAt = 0;
  let lastMoveBroadcastAt = 0;
  let pendingMoveBroadcastTimer = null;
  let lastBroadcastMove = null;
  const socketIpHash = hashSocketIp(socket);

  function clearPendingMoveBroadcast() {
    if (pendingMoveBroadcastTimer) {
      clearTimeout(pendingMoveBroadcastTimer);
      pendingMoveBroadcastTimer = null;
    }
  }
  socket.data.clearPendingMoveBroadcast = clearPendingMoveBroadcast;

  function notifyAndDetachOtherTabSocket(prevSocketId, playerId, newNickname, message) {
    if (!prevSocketId || prevSocketId === socket.id) return false;
    const prevSocket = io.sockets.sockets.get(prevSocketId);
    if (!prevSocket) return false;
    if (prevSocket.data && typeof prevSocket.data.clearPendingMoveBroadcast === 'function') {
      prevSocket.data.clearPendingMoveBroadcast();
    }
    prevSocket.data.boundPlayerId = null;
    prevSocket.data.queuedPlayerId = null;
    if (prevSocket.connected) {
      prevSocket.emit('church:sessionReplaced', {
        playerId,
        nickname: newNickname,
        message
      });
      return true;
    }
    return false;
  }

  const adminPrincipal = socket.data.adminPrincipal || null;
  const wantsAdmin = Boolean(
    socket.handshake && socket.handshake.auth && socket.handshake.auth.adminClient
  );
  if (wantsAdmin && !adminPrincipal) {
    socket.emit('admin:unauthorized', {
      code: 'UNAUTHORIZED',
      error: 'Yêu cầu đăng nhập quyền Quản trị viên (Admin).'
    });
    socket.disconnect(true);
    return;
  }

  if (adminPrincipal) {
    socket.join('admins');
    attachAdminSocketLifecycle(io, socket);
  }
  if (!wantsAdmin) {
    socket.join('cathedral_viewers');
  }

  serializeRoomSnapshot({ includeAdminData: Boolean(adminPrincipal) })
    .then((snap) => {
      if (socket.connected) {
        socket.emit('church:init', snap);
      }
    })
    .catch((err) => {
      console.error(' ⚠️ [Socket init snapshot error]:', err.message || err);
    });

  let lastSyncReqAt = 0;
  socket.on('church:requestSync', async (_payload, maybeAck) => {
    const ack = typeof _payload === 'function' ? _payload : maybeAck;
    const now = Date.now();
    if (now - lastSyncReqAt < 900) {
      if (typeof ack === 'function') ack({ ok: false, throttled: true });
      return;
    }
    lastSyncReqAt = now;
    try {
      const snap = await serializeRoomSnapshot({ includeAdminData: false });
      const bPid = socket.data.boundPlayerId;
      const boundObj = bPid ? state.players.get(bPid) : null;
      const boundPlayer =
        boundObj && !boundObj.isBot && boundObj.socketId === socket.id
          ? serializePlayer(boundObj)
          : null;

      let queueInfo = null;
      if (socket.data.queuedPlayerId) {
        const qIdx = state.waitingQueue.findIndex(
          (q) => q.playerId === socket.data.queuedPlayerId && q.socketId === socket.id
        );
        if (qIdx !== -1) {
          queueInfo = {
            position: qIdx + 1,
            queueLength: state.waitingQueue.length,
            realOnlineCount: getRealPlayersCount(),
            maxRealPlayers: getMaxRealPlayers()
          };
        }
      }

      if (boundObj && !boundObj.isBot && boundObj.socketId === socket.id) {
        confessionalManager.onPlayerSocketUpdated(boundObj);
      }

      if (typeof ack === 'function') {
        ack({ ok: true, snapshot: snap, boundPlayer, queueInfo });
      } else if (socket.connected) {
        socket.emit('church:init', snap);
      }
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Lỗi đồng bộ trạng thái phòng' });
      }
    }
  });

  // 1. Player enters the Cathedral (1 Browser = 1 Active User; opening a new tab transfers the session!)
  socket.on('player:join', (payload = {}, ack) => {
    const nickname = sanitizeNickname(payload.nickname);
    if (!nickname) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Vui lòng nhập tên hiển thị của bạn' });
      return;
    }

    const { gender, outfitId, bodyType, hairId, accessoryId } = sanitizeCharacterLook(payload);
    const playerId =
      socket.data.canonicalPlayerId || `ephem_${crypto.randomBytes(10).toString('hex')}`;
    const isEphemeralNoCookie = Boolean(socket.data.isEphemeralNoCookie);

    // Cancel any pending disconnect walk-out / queue grace timers if player reconnected quickly
    const pendingTimer = state.disconnectTimers.get(playerId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      state.disconnectTimers.delete(playerId);
    }
    clearQueueDisconnectTimer(playerId);

    // If this socket was previously bound or queued under another playerId, clean up the old one
    if (socket.data.boundPlayerId && socket.data.boundPlayerId !== playerId) {
      removePlayerImmediate(socket.data.boundPlayerId, { walkOut: false, reason: 'rejoin' });
      socket.data.boundPlayerId = null;
    }
    if (socket.data.queuedPlayerId && socket.data.queuedPlayerId !== playerId) {
      removeFromWaitingQueue(socket.data.queuedPlayerId, { broadcast: true });
      socket.data.queuedPlayerId = null;
    }

    const existing = state.players.get(playerId);

    // Case A: Already inside the Cathedral (micro-reconnect OR new tab taking over session from old tab)
    if (existing && !existing.isBot) {
      const tookOverTab = notifyAndDetachOtherTabSocket(
        existing.socketId,
        playerId,
        nickname,
        'Phiên điều khiển nhân vật đã được chuyển sang tab mới trên trình duyệt này.'
      );

      const existingQ = state.waitingQueue.find((q) => q.playerId === playerId);
      if (existingQ && existingQ.socketId && existingQ.socketId !== socket.id) {
        notifyAndDetachOtherTabSocket(
          existingQ.socketId,
          playerId,
          nickname,
          'Phiên của bạn đã được chuyển sang tab mới trên trình duyệt này.'
        );
      }
      removeFromWaitingQueue(playerId, { broadcast: false });
      socket.data.queuedPlayerId = null;
      socket.data.boundPlayerId = playerId;

      const prevNickname = existing.nickname;
      existing.socketId = socket.id;
      existing.nickname = nickname;
      existing.gender = gender;
      existing.outfitId = outfitId;
      existing.bodyType = bodyType;
      existing.hairId = hairId;
      existing.accessoryId = accessoryId;
      existing.isEphemeralNoCookie = isEphemeralNoCookie;

      const serialized = serializePublicPlayer(existing);
      broadcastPlayerUpdated(existing);
      broadcastOnlineStats();

      if (tookOverTab) {
        pushRecentEvent(
          'join',
          `🔄 ${nickname}${prevNickname && prevNickname !== nickname ? ` (đổi từ ${prevNickname})` : ''} đã chuyển phiên sang tab mới`
        );
      }

      if (typeof ack === 'function') {
        ack({
          ok: true,
          queued: false,
          isReconnect: true,
          tookOverTab,
          player: serialized
        });
      }

      // Sync active Confessional Booth / Confessional Queue ticket after ack so new tab has myPlayerId set
      confessionalManager.onPlayerSocketUpdated(existing);
      return;
    }

    // Case B: Cathedral reached maxRealPlayers (default 100) or FIFO queue already has active waiters
    const maxLimit = getMaxRealPlayers();
    const currentRealCount = getRealPlayersCount();
    const existingQueueIdx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
    const hasConnectedWaitersAhead = state.waitingQueue.some((q) => {
      if (q.playerId === playerId) return false;
      const s = io.sockets.sockets.get(q.socketId);
      return Boolean(s && s.connected);
    });

    if (currentRealCount >= maxLimit || hasConnectedWaitersAhead) {
      let position = 1;
      let tookOverQueueTab = false;
      if (existingQueueIdx !== -1) {
        tookOverQueueTab = notifyAndDetachOtherTabSocket(
          state.waitingQueue[existingQueueIdx].socketId,
          playerId,
          nickname,
          'Lượt xếp hàng vào Nhà Thờ đã được chuyển sang tab mới trên trình duyệt này.'
        );
        state.waitingQueue[existingQueueIdx].socketId = socket.id;
        state.waitingQueue[existingQueueIdx].nickname = nickname;
        state.waitingQueue[existingQueueIdx].gender = gender;
        state.waitingQueue[existingQueueIdx].outfitId = outfitId;
        state.waitingQueue[existingQueueIdx].bodyType = bodyType;
        state.waitingQueue[existingQueueIdx].hairId = hairId;
        state.waitingQueue[existingQueueIdx].accessoryId = accessoryId;
        state.waitingQueue[existingQueueIdx].isEphemeralNoCookie = isEphemeralNoCookie;
        position = existingQueueIdx + 1;
      } else {
        if (state.waitingQueue.length >= MAX_WAITING_QUEUE_SIZE) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: 'Hàng chờ vào Nhà Thờ hiện đã đầy, xin vui lòng thử lại sau ít phút nhé.'
            });
          }
          return;
        }
        state.waitingQueue.push({
          playerId,
          socketId: socket.id,
          nickname,
          gender,
          outfitId,
          bodyType,
          hairId,
          accessoryId,
          isEphemeralNoCookie,
          queuedAt: Date.now()
        });
        position = state.waitingQueue.length;
        pushRecentEvent(
          'queue',
          `⏳ ${nickname} xếp hàng chờ vào Nhà Thờ (vị trí #${position}, hiện diện ${currentRealCount}/${maxLimit})`
        );
      }

      socket.data.boundPlayerId = null;
      socket.data.queuedPlayerId = playerId;

      // Drain head-of-line in strict FIFO order if a slot is open right now
      if (getRealPlayersCount() < maxLimit) {
        processWaitingQueue();
        const admittedNow = state.players.get(playerId);
        if (admittedNow && !admittedNow.isBot) {
          if (typeof ack === 'function') {
            ack({
              ok: true,
              queued: false,
              isReconnect: false,
              tookOverTab: tookOverQueueTab,
              player: serializePublicPlayer(admittedNow)
            });
          }
          return;
        }
      }

      const updatedIdx = state.waitingQueue.findIndex((q) => q.playerId === playerId);
      const finalPos = updatedIdx !== -1 ? updatedIdx + 1 : position;
      notifyWaitingQueuePositions();
      broadcastOnlineStats();

      if (typeof ack === 'function') {
        ack({
          ok: true,
          queued: true,
          tookOverTab: tookOverQueueTab,
          position: finalPos,
          queueLength: state.waitingQueue.length,
          realOnlineCount: getRealPlayersCount(),
          maxRealPlayers: maxLimit
        });
      }
      return;
    }

    // Case C: Capacity available (< maxLimit) -> Spawn directly inside the Cathedral
    if (existingQueueIdx !== -1) {
      notifyAndDetachOtherTabSocket(
        state.waitingQueue[existingQueueIdx].socketId,
        playerId,
        nickname,
        'Phiên của bạn đã được chuyển sang tab mới trên trình duyệt này.'
      );
      state.waitingQueue.splice(existingQueueIdx, 1);
    }
    socket.data.queuedPlayerId = null;
    socket.data.boundPlayerId = playerId;

    const player = createAndSpawnRealPlayer({
      playerId,
      socketId: socket.id,
      nickname,
      gender,
      outfitId,
      bodyType,
      hairId,
      accessoryId,
      isEphemeralNoCookie,
      fromQueue: false
    });

    notifyWaitingQueuePositions();
    broadcastOnlineStats();

    if (typeof ack === 'function') {
      ack({
        ok: true,
        queued: false,
        isReconnect: false,
        player: serializePublicPlayer(player)
      });
    }
  });

  // 1b. Player voluntarily cancels waiting in the queue
  socket.on('player:leaveQueue', (ack) => {
    if (socket.data.queuedPlayerId) {
      const qid = socket.data.queuedPlayerId;
      socket.data.queuedPlayerId = null;
      removeFromWaitingQueue(qid, { broadcast: true });
    }
    if (typeof ack === 'function') ack({ ok: true });
  });

  // 2. Player edits Name / Gender / Outfit live inside the Cathedral
  socket.on('player:updateProfile', (payload = {}, ack) => {
    if (!socket.data.boundPlayerId) return;
    const player = state.players.get(socket.data.boundPlayerId);
    if (!player || player.isBot) return;

    const nickname = sanitizeNickname(payload.nickname);
    if (!nickname) {
      if (typeof ack === 'function') ack({ ok: false, error: 'Tên không được để trống' });
      return;
    }
    const look = sanitizeCharacterLook(payload);
    player.nickname = nickname;
    player.gender = look.gender;
    player.outfitId = look.outfitId;
    player.bodyType = look.bodyType;
    player.hairId = look.hairId;
    player.accessoryId = look.accessoryId;

    const serialized = serializePlayer(player);
    broadcastPlayerUpdated(player);
    broadcastOnlineStats();
    if (typeof ack === 'function') ack({ ok: true, player: serialized });
  });

  function flushPlayerMoveBroadcast(player, { immediate = false } = {}) {
    clearPendingMoveBroadcast();
    if (!player || player.isBot || !state.players.has(player.playerId)) return;
    if (player.inConfessional) return;
    if (player.inConfessionalQueue && player.pose === 'queuing_confession') return;

    const src =
      player.inConfessionalQueue && player.publicShadow ? player.publicShadow : player;
    const payload = {
      playerId: player.playerId,
      x: Number((Number(src.x) || 0).toFixed(3)),
      y: Number((Number(src.y) || 0).toFixed(3)),
      z: Number((Number(src.z) || 0).toFixed(3)),
      rotY: Number((Number.isFinite(Number(src.rotY)) ? Number(src.rotY) : Math.PI).toFixed(3)),
      pose: src.pose || 'standing',
      pewSeat: src.pewSeat ?? null,
      kneelSlot: src.kneelSlot ?? null
    };
    lastMoveBroadcastAt = Date.now();
    lastBroadcastMove = { ...payload };
    queuePublicMoveBroadcast(payload, { immediate });
    if (payload.pewSeat !== null || payload.kneelSlot !== null) {
      aiDirector.onRealPlayerMoved(player);
    }
  }

  // 3. Real-time WASD / Joystick free-roam movement & pose updates
  socket.on('player:move', (pkt = {}) => {
    if (!socket.data.boundPlayerId) return;
    const player = state.players.get(socket.data.boundPlayerId);
    if (!player || player.isBot) return;

    // While actively inside the 100% Anonymous Confessional Booth, drop all movement packets
    if (player.inConfessional) {
      clearPendingMoveBroadcast();
      player.x = BOOTH_WORLD_INFO.penitentInside.x;
      player.y = BOOTH_WORLD_INFO.penitentInside.y;
      player.z = BOOTH_WORLD_INFO.penitentInside.z;
      player.rotY = BOOTH_WORLD_INFO.penitentInside.rotY;
      player.pose = 'confessing';
      player.pewSeat = null;
      player.kneelSlot = null;
      return;
    }

    // While queuing for the Confessional Booth, drop queue-spot pose packets so publicShadow never moves toward the booth
    if (
      player.inConfessionalQueue &&
      (pkt.pose === 'queuing_confession' || pkt.pose === 'confessing')
    ) {
      clearPendingMoveBroadcast();
      player.pose = 'queuing_confession';
      player.pewSeat = null;
      player.kneelSlot = null;
      return;
    }

    const ref = lastBroadcastMove || {
      x: player.x,
      y: player.y,
      z: player.z,
      rotY: player.rotY,
      pose: player.pose,
      pewSeat: player.pewSeat,
      kneelSlot: player.kneelSlot
    };

    if (Number.isFinite(pkt.x)) player.x = Math.max(-29.5, Math.min(27.5, Number(pkt.x)));
    if (Number.isFinite(pkt.y)) player.y = Math.max(0, Math.min(1.85, Number(pkt.y)));
    if (Number.isFinite(pkt.z)) player.z = Math.max(-9.3, Math.min(69.5, Number(pkt.z)));
    if (Number.isFinite(pkt.rotY)) player.rotY = Number(pkt.rotY);

    if (ALLOWED_PLAYER_POSES.has(pkt.pose)) {
      player.pose = pkt.pose;
    }

    player.pewSeat =
      pkt.pewSeat !== null &&
      pkt.pewSeat !== undefined &&
      Number.isInteger(Number(pkt.pewSeat)) &&
      Number(pkt.pewSeat) >= 0 &&
      Number(pkt.pewSeat) < TOTAL_PEW_SEATS
        ? Number(pkt.pewSeat)
        : null;

    player.kneelSlot =
      pkt.kneelSlot !== null &&
      pkt.kneelSlot !== undefined &&
      Number.isInteger(Number(pkt.kneelSlot)) &&
      Number(pkt.kneelSlot) >= 0 &&
      Number(pkt.kneelSlot) < TOTAL_KNEEL_SLOTS
        ? Number(pkt.kneelSlot)
        : null;

    // Keep Confessional Queue 100% anonymous to public viewers (matching serializePublicPlayer)
    if (player.inConfessionalQueue) {
      if (player.pose === 'queuing_confession') {
        clearPendingMoveBroadcast();
        if (hasAdminSockets()) {
          io.to('admins').emit('church:playerMoved', {
            playerId: player.playerId,
            x: Number(player.x.toFixed(3)),
            y: Number(player.y.toFixed(3)),
            z: Number(player.z.toFixed(3)),
            rotY: Number(player.rotY.toFixed(3)),
            pose: player.pose,
            pewSeat: null,
            kneelSlot: null
          });
        }
        return;
      }
      // If queued player roams freely around the nave while waiting, keep their publicShadow updated
      const seatAdjustedWhileQueued = resolveRealPlayerSeatAndKneelCollision(player);
      player.publicShadow = {
        x: Number(player.x.toFixed(3)),
        y: Number(player.y.toFixed(3)),
        z: Number(player.z.toFixed(3)),
        rotY: Number(player.rotY.toFixed(3)),
        pose: player.pose,
        pewSeat: player.pose === 'seated' ? player.pewSeat : null,
        kneelSlot:
          player.pose === 'kneeling_altar' || player.pose === 'kneeling_vip'
            ? player.kneelSlot
            : null
      };
      if (seatAdjustedWhileQueued) {
        socket.emit('church:localSeatResolved', {
          x: Number(player.x.toFixed(3)),
          y: Number(player.y.toFixed(3)),
          z: Number(player.z.toFixed(3)),
          rotY: Number(player.rotY.toFixed(3)),
          pose: player.pose,
          pewSeat: player.pewSeat,
          kneelSlot: player.kneelSlot
        });
      }
    } else if (resolveRealPlayerSeatAndKneelCollision(player)) {
      socket.emit('church:localSeatResolved', {
        x: Number(player.x.toFixed(3)),
        y: Number(player.y.toFixed(3)),
        z: Number(player.z.toFixed(3)),
        rotY: Number(player.rotY.toFixed(3)),
        pose: player.pose,
        pewSeat: player.pewSeat,
        kneelSlot: player.kneelSlot
      });
    }

    const stateTransitioned =
      player.pose !== ref.pose ||
      player.pewSeat !== ref.pewSeat ||
      player.kneelSlot !== ref.kneelSlot;
    const movedSignificantly =
      Math.abs(player.x - ref.x) > 0.001 ||
      Math.abs(player.y - ref.y) > 0.001 ||
      Math.abs(player.z - ref.z) > 0.001 ||
      Math.abs(player.rotY - ref.rotY) > 0.002;

    if (!stateTransitioned && !movedSignificantly) {
      return;
    }

    const now = Date.now();
    if (!stateTransitioned && now - lastMoveBroadcastAt < 45) {
      if (!pendingMoveBroadcastTimer) {
        const waitMs = Math.max(8, 45 - (now - lastMoveBroadcastAt));
        pendingMoveBroadcastTimer = setTimeout(() => {
          pendingMoveBroadcastTimer = null;
          if (socket.data.boundPlayerId === player.playerId) {
            const cur = state.players.get(player.playerId);
            if (cur && !cur.isBot && cur.socketId === socket.id) {
              flushPlayerMoveBroadcast(cur);
            }
          }
        }, waitMs);
        if (typeof pendingMoveBroadcastTimer.unref === 'function') {
          pendingMoveBroadcastTimer.unref();
        }
      }
      return;
    }

    flushPlayerMoveBroadcast(player, { immediate: stateTransitioned });
  });

  // 4. Real-time Chat inside the Cathedral (3D overhead bubble + 2D chat feed + PostgreSQL persistence)
  socket.on('player:chat', async (payload = {}, ack) => {
    try {
      if (!socket.data.boundPlayerId) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Bạn cần bước vào nhà thờ trước khi chat' });
        return;
      }
      const player = state.players.get(socket.data.boundPlayerId);
      if (!player || player.isBot) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Phiên kết nối không hợp lệ' });
        return;
      }

      const now = Date.now();
      const cooldown = state.settings.chatCooldownMs || 650;
      const pidChatKey = `pid:${player.playerId}`;
      const ipChatKey = `ip:${socketIpHash}`;
      const ipChatCooldown = player.isEphemeralNoCookie ? cooldown : Math.min(cooldown, 450);
      if (
        now - lastChatAt < cooldown ||
        now - (chatCooldownByActor.get(pidChatKey) || 0) < cooldown ||
        now - (chatCooldownByActor.get(ipChatKey) || 0) < ipChatCooldown
      ) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Bạn đang gửi tin nhắn hơi nhanh, xin chờ một chút nhé' });
        return;
      }

      const cleanMsg = String(payload.message || '')
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 240);

      if (!cleanMsg) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Nội dung tin nhắn trống' });
        return;
      }

      lastChatAt = now;
      setBoundedCooldown(chatCooldownByActor, pidChatKey, now);
      setBoundedCooldown(chatCooldownByActor, ipChatKey, now);
      player.messagesCount = (player.messagesCount || 0) + 1;

      const saved = await saveWebChatMessage({
        playerId: player.playerId,
        nickname: player.nickname,
        gender: player.gender,
        outfitId: player.outfitId,
        message: cleanMsg,
        msgType: 'chat',
        createdAt: now
      });

      invalidatePublicRoomSnapshot();
      io.emit('church:chatMessage', saved);
      pushRecentEvent('chat', `💬 ${player.nickname}: "${cleanMsg}"`);
      broadcastOnlineStats({ adminOnly: true });
      aiDirector.onRealPlayerChat(player, cleanMsg);

      if (typeof ack === 'function') ack({ ok: true, chat: saved });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || 'Lỗi gửi tin nhắn' });
    }
  });

  // 5. Light a Votive Prayer Candle on the Sanctuary Stands
  socket.on('player:lightCandle', async (payload = {}, ack) => {
    try {
      if (!socket.data.boundPlayerId) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Vui lòng vào nhà thờ trước' });
        return;
      }
      const player = state.players.get(socket.data.boundPlayerId);
      if (!player || player.isBot) return;

      const now = Date.now();
      const pidCandleKey = `pid:${player.playerId}`;
      const ipCandleKey = `ip:${socketIpHash}`;
      const ipCandleCooldown = player.isEphemeralNoCookie ? 1800 : 900;
      if (
        now - lastCandleAt < 1800 ||
        now - (candleCooldownByActor.get(pidCandleKey) || 0) < 1800 ||
        now - (candleCooldownByActor.get(ipCandleKey) || 0) < ipCandleCooldown
      ) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Xin chờ giây lát trước khi thắp thêm nến' });
        return;
      }
      lastCandleAt = now;
      setBoundedCooldown(candleCooldownByActor, pidCandleKey, now);
      setBoundedCooldown(candleCooldownByActor, ipCandleKey, now);

      const candleIndex = state.nextCandleCursor % TOTAL_CANDLES;
      state.nextCandleCursor = (state.nextCandleCursor + 1) % TOTAL_CANDLES;
      state.totalCandlesLit++;
      player.candlesLitCount = (player.candlesLitCount || 0) + 1;
      player.holdingCandle = true;
      setTimeout(() => {
        const cur = state.players.get(player.playerId);
        if (cur) cur.holdingCandle = false;
      }, 8000).unref();

      const candleObj = {
        index: candleIndex,
        litBy: player.nickname,
        playerId: player.playerId,
        litAt: now
      };
      state.candles[candleIndex] = candleObj;

      const optionalNote = String(payload.prayer || '').trim().slice(0, 140);
      const chatNote = optionalNote
        ? `🕯️ Đã thắp nến cầu nguyện: "${optionalNote}"`
        : '🕯️ Đã thắp một ngọn nến cầu nguyện bình an';

      const savedChat = await saveWebChatMessage({
        playerId: player.playerId,
        nickname: player.nickname,
        gender: player.gender,
        outfitId: player.outfitId,
        message: chatNote,
        msgType: 'candle',
        createdAt: now
      });

      invalidatePublicRoomSnapshot();
      io.emit('church:candleLit', {
        candle: candleObj,
        playerId: player.playerId,
        nickname: player.nickname,
        gender: player.gender,
        totalCandlesLit: state.totalCandlesLit,
        chat: savedChat
      });

      pushRecentEvent('candle', `🕯️ ${player.nickname} vừa thắp nến cầu nguyện (ô #${candleIndex + 1})`);
      broadcastOnlineStats({ adminOnly: true });
      aiDirector.onRealPlayerCandle(player);

      if (typeof ack === 'function') ack({ ok: true, candle: candleObj });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || 'Lỗi thắp nến' });
    }
  });

  // 5b. Submit Honor Board Donation (Bảng Công Ích — QR Bank Transfer + Short Blessing)
  socket.on('player:submitDonation', async (payload = {}, ack) => {
    const pid =
      socket.data.boundPlayerId ||
      socket.data.canonicalPlayerId ||
      `ephem_${crypto.randomBytes(10).toString('hex')}`;
    const ipLockKey = `ip:${socketIpHash}`;
    const pidLockKey = `pid:${pid}`;

    if (donationInFlightLocks.has(ipLockKey) || donationInFlightLocks.has(pidLockKey)) {
      if (typeof ack === 'function') {
        ack({
          ok: false,
          error: 'Yêu cầu xác nhận công ích trước đó đang được xử lý, vui lòng đợi giây lát.'
        });
      }
      return;
    }

    donationInFlightLocks.add(ipLockKey);
    donationInFlightLocks.add(pidLockKey);
    try {
      if (state.settings.donationEnabled === false) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'Bảng Công Ích hiện đang tạm đóng.' });
        }
        return;
      }

      const now = Date.now();
      const prevPidAt = donationActorCooldownMap.get(pidLockKey) || 0;
      const prevIpAt = donationIpCooldownMap.get(socketIpHash) || 0;
      if (now - lastDonationAt < 18000 || now - prevPidAt < 18000 || now - prevIpAt < 15000) {
        if (typeof ack === 'function') {
          ack({
            ok: false,
            error: 'Bạn vừa gửi xác nhận công ích, vui lòng đợi khoảng 20 giây trước khi gửi tiếp nhé.'
          });
        }
        return;
      }

      const check = validateAndCleanDonationInput(
        payload,
        state.settings.donationMaxMsgLen || 80
      );
      if (!check.ok) {
        if (typeof ack === 'function') ack({ ok: false, error: check.error });
        return;
      }

      if (!state.settings.donationAutoApprove) {
        const pendingByClient = await countClientPendingDonations({
          playerId: pid,
          ipHash: socketIpHash
        });
        if (pendingByClient >= 4) {
          if (typeof ack === 'function') {
            ack({
              ok: false,
              error: 'Bạn đang có các khoản công ích chờ Admin duyệt, xin vui lòng đợi giây lát.'
            });
          }
          return;
        }
      }

      // Distributed Redis cooldown lock (with in-memory fallback when Redis is offline)
      const redisCooldown = await tryAcquireCooldown(`cooldown:donation:${socketIpHash}`, 15000);
      if (redisCooldown && !redisCooldown.allowed) {
        if (typeof ack === 'function') {
          ack({
            ok: false,
            error: 'Bạn vừa gửi xác nhận công ích, vui lòng đợi khoảng 20 giây trước khi gửi tiếp nhé.'
          });
        }
        return;
      }

      lastDonationAt = now;
      setBoundedCooldown(donationActorCooldownMap, pidLockKey, now, 2000);
      setBoundedCooldown(donationIpCooldownMap, socketIpHash, now, 2000);

      const autoApprove = Boolean(state.settings.donationAutoApprove);
      const created = await createWebDonation({
        playerId: pid,
        donorName: check.donorName,
        amount: check.amount,
        message: check.message,
        transferCode: check.transferCode,
        status: autoApprove ? 'approved' : 'pending',
        ipHash: socketIpHash,
        createdAt: now
      });

      if (autoApprove) {
        await emitDonationsUpdated({ newlyApproved: created });
      } else {
        const pendingCount = await countPendingDonations();
        io.to('admins').emit('admin:donationPending', {
          donation: created,
          pendingCount
        });
        pushRecentEvent(
          'donation',
          `⏳ [Chờ duyệt Công Ích] ${created.donorName} (${formatVndText(created.amount)})${created.message ? `: "${created.message}"` : ''}`
        );
      }

      if (typeof ack === 'function') {
        ack({
          ok: true,
          autoApproved: autoApprove,
          donation: created
        });
      }
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Lỗi ghi nhận công ích' });
      }
    } finally {
      donationInFlightLocks.delete(ipLockKey);
      donationInFlightLocks.delete(pidLockKey);
    }
  });

  // ==========================================================================
  // 5c. 100% ANONYMOUS CONFESSIONAL BOOTH (1-BY-1 FIFO QUEUE, PASTORAL ADVICE & PENANCE)
  // ==========================================================================
  socket.on('confessional:enterOrQueue', (_payload, maybeAck) => {
    const ack = typeof _payload === 'function' ? _payload : maybeAck;
    try {
      const pid = socket.data.boundPlayerId;
      const player = pid ? state.players.get(pid) : null;
      const result = confessionalManager.enterOrQueue(player, {
        socketId: socket.id,
        ipHash: socketIpHash
      });
      if (typeof ack === 'function') ack(result);
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Không thể vào Tòa Giải Tội' });
      }
    }
  });

  socket.on('confessional:message', async (payload = {}, ack) => {
    try {
      const pid = socket.data.boundPlayerId;
      if (!pid) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Phiên kết nối không hợp lệ' });
        return;
      }
      const result = await confessionalManager.handleConfessionMessage(pid, payload.message);
      if (typeof ack === 'function') ack(result);
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Lỗi gửi lời xưng tội' });
      }
    }
  });

  socket.on('confessional:completePenance', async (_payload, maybeAck) => {
    const ack = typeof _payload === 'function' ? _payload : maybeAck;
    try {
      const pid = socket.data.boundPlayerId;
      if (!pid) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Phiên kết nối không hợp lệ' });
        return;
      }
      const result = await confessionalManager.completePenance(pid);
      if (typeof ack === 'function') ack(result);
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Lỗi xác nhận đọc kinh sám hối' });
      }
    }
  });

  socket.on('confessional:leave', async (_payload, maybeAck) => {
    const ack = typeof _payload === 'function' ? _payload : maybeAck;
    try {
      const pid = socket.data.boundPlayerId;
      const result = await confessionalManager.leaveBoothOrQueue(pid, 'manual_leave');
      if (typeof ack === 'function') ack(result);
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ ok: false, error: err.message || 'Lỗi rời Bục Xưng Tội' });
      }
    }
  });

  // 6. Explicit leave button clicked by player
  socket.on('player:leave', (ack) => {
    clearPendingMoveBroadcast();
    if (socket.data.queuedPlayerId) {
      const qid = socket.data.queuedPlayerId;
      socket.data.queuedPlayerId = null;
      removeFromWaitingQueue(qid, { broadcast: true });
    }
    if (socket.data.boundPlayerId) {
      const pid = socket.data.boundPlayerId;
      socket.data.boundPlayerId = null;
      removePlayerImmediate(pid, { walkOut: true, reason: 'manual_leave' });
    }
    if (typeof ack === 'function') ack({ ok: true });
  });

  // 7. Browser tab closed / network disconnected (stays online as long as tab is open!)
  socket.on('disconnect', () => {
    clearPendingMoveBroadcast();
    const qid = socket.data.queuedPlayerId;
    if (qid) {
      const qEntry = state.waitingQueue.find((q) => q.playerId === qid);
      if (qEntry && qEntry.socketId === socket.id) {
        clearQueueDisconnectTimer(qid);
        const qTimer = setTimeout(() => {
          state.queueDisconnectTimers.delete(qid);
          const curQ = state.waitingQueue.find((q) => q.playerId === qid);
          if (curQ && curQ.socketId === socket.id) {
            removeFromWaitingQueue(qid, { broadcast: true });
          }
        }, 5000);
        state.queueDisconnectTimers.set(qid, qTimer);
      }
    }

    const pid = socket.data.boundPlayerId;
    if (!pid) return;
    const existing = state.players.get(pid);
    if (!existing || existing.isBot || existing.socketId !== socket.id) return;

    // 2.5s grace window so mobile/Wi-Fi micro-reconnects don't despawn the player
    const timer = setTimeout(() => {
      state.disconnectTimers.delete(pid);
      const current = state.players.get(pid);
      if (current && current.socketId === socket.id) {
        removePlayerImmediate(pid, { walkOut: true, reason: 'disconnect' });
      }
    }, 2500);
    state.disconnectTimers.set(pid, timer);
  });

  // ==========================================================================
  // ADMIN CONTROLS (STRICTLY AUTHENTICATED & SESSION-VERIFIED ON EVERY EVENT)
  // ==========================================================================
  socket.on('admin:updateSettings', async (partial = {}, ack) => {
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const prevTrack = state.settings.currentTrackFile;
      const prevTimeMode = state.settings.timeOverrideMode || 'auto';
      const prevDonationEnabled = state.settings.donationEnabled;
      const prevDonationShowAmount = state.settings.donationShowAmount;
      state.settings = sanitizeSettings(partial, state.settings);
      await savePersistedSettings(state.settings);
      syncAmbientBots();
      invalidatePublicRoomSnapshot();
      broadcastSettingsUpdated();
      if (state.settings.timeOverrideMode !== prevTimeMode) {
        const timeLabels = {
          auto: '🔄 Chu kỳ Ngày & Đêm Tự Động (1 giờ = 1 ngày đêm)',
          day: '☀️ Luôn Ban Ngày',
          sunset: '🌇 Luôn Hoàng Hôn',
          night: '🌙 Luôn Đêm Bêlem (Đèn nháy rực rỡ)'
        };
        pushRecentEvent(
          'admin',
          `🌤️ Admin đã chuyển thời gian Nhà Thờ sang: ${timeLabels[state.settings.timeOverrideMode] || timeLabels.auto}`
        );
      }
      if (
        state.settings.donationEnabled !== prevDonationEnabled ||
        state.settings.donationShowAmount !== prevDonationShowAmount
      ) {
        await emitDonationsUpdated({ newlyApproved: null });
      }
      if (!processWaitingQueue()) {
        notifyWaitingQueuePositions();
        broadcastOnlineStats();
      }
      if (state.settings.currentTrackFile && state.settings.currentTrackFile !== prevTrack) {
        const playlist = await getMusicPlaylistCached();
        const chosen = playlist.find((t) => t.filename === state.settings.currentTrackFile);
        io.emit('church:trackChanged', {
          filename: state.settings.currentTrackFile,
          title: (chosen && chosen.title) || state.settings.currentTrackFile
        });
        pushRecentEvent(
          'music',
          `🎵 Admin đã đổi nhạc Thánh Ca sang: "${(chosen && chosen.title) || state.settings.currentTrackFile}"`
        );
      }
      refreshMassScheduleState(true);
      if (typeof ack === 'function') ack({ ok: true, savedAt: Date.now(), settings: state.settings });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:changeTrack', async ({ direction = 'next', filename = '' } = {}, ack) => {
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const playlist = await getMusicPlaylistCached();
      if (!playlist.length) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Kho nhạc đang trống' });
        return;
      }

      let chosen = null;
      if (filename) {
        chosen = playlist.find((t) => t.filename === filename) || null;
      }
      if (!chosen) {
        const curIdx = Math.max(0, playlist.findIndex((t) => t.filename === state.settings.currentTrackFile));
        if (direction === 'random' && playlist.length > 1) {
          let rnd = curIdx;
          while (rnd === curIdx) rnd = Math.floor(Math.random() * playlist.length);
          chosen = playlist[rnd];
        } else if (direction === 'prev') {
          chosen = playlist[(curIdx - 1 + playlist.length) % playlist.length];
        } else {
          chosen = playlist[(curIdx + 1) % playlist.length];
        }
      }

      state.settings.currentTrackFile = chosen.filename;
      await savePersistedSettings(state.settings);
      invalidatePublicRoomSnapshot();
      io.emit('church:trackChanged', { filename: chosen.filename, title: chosen.title });
      broadcastSettingsUpdated();
      pushRecentEvent('music', `🎵 Admin đã đổi nhạc Thánh Ca sang: "${chosen.title}"`);
      if (typeof ack === 'function') ack({ ok: true, track: chosen });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:kickPlayer', async ({ playerId } = {}, ack) => {
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      if (!playerId) {
        if (typeof ack === 'function') ack({ ok: false, error: 'Thiếu playerId' });
        return;
      }
      const target = state.players.get(playerId);
      if (target && target.socketId) {
        io.to(target.socketId).emit('church:kicked', {
          message: 'Quản trị viên đã mời bạn rời khỏi phòng Nhà Thờ.'
        });
      }
      const ok = removePlayerImmediate(playerId, { walkOut: true, reason: 'kicked' });
      if (typeof ack === 'function') ack({ ok });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:broadcastAnnouncement', async ({ message, bell = 'altar' } = {}, ack) => {
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const clean = String(message || '').trim().slice(0, 200);
      if (!clean) {
        if (typeof ack === 'function') ack({ ok: false });
        return;
      }
      const saved = await saveWebChatMessage({
        playerId: 'system_church',
        nickname: '⛪ Thông Báo Nhà Thờ',
        gender: 'male',
        outfitId: 0,
        message: clean,
        msgType: 'system'
      });
      invalidatePublicRoomSnapshot();
      io.emit('church:chatMessage', saved);
      io.emit('church:massAnnouncement', {
        type: 'admin_notice',
        title: state.settings.churchTitle,
        message: `🔔 ${clean}`,
        bell,
        ttsText: ''
      });
      pushRecentEvent('admin', `📢 Thông báo toàn nhà thờ: "${clean}"`);
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:startMass', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      startCatholicMass('manual');
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:nextMassStep', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      advanceMassStep();
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:stopMass', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      stopCatholicMass('admin_stopped');
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:scheduleMassCountdown', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const seconds =
        payloadOrAck && typeof payloadOrAck === 'object' ? payloadOrAck.seconds ?? 60 : 60;
      scheduleMassInSeconds(seconds);
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:ringTowerBell', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const msg = '🔔 Đại Hồng Chung trên hai Tháp Chuông Nhà Thờ đang ngân vang!';
      pushRecentEvent('mass', msg);
      io.emit('church:massAnnouncement', {
        type: 'tower_bell_ring',
        title: state.settings.churchTitle || 'ĐẠI HỒNG CHUNG NHÀ THỜ',
        message: msg,
        bell: 'tower_pre_mass',
        ttsText: ''
      });
      if (typeof ack === 'function') ack({ ok: true });
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });

  socket.on('admin:forceReleaseConfessional', async (payloadOrAck, maybeAck) => {
    const ack = typeof payloadOrAck === 'function' ? payloadOrAck : maybeAck;
    try {
      if (!(await requireSocketAdmin(socket, ack))) return;
      const res = await confessionalManager.forceReleaseByAdmin();
      if (typeof ack === 'function') ack(res);
    } catch (err) {
      if (typeof ack === 'function') ack({ ok: false, error: err.message || String(err) });
    }
  });
});

async function startServer() {
  await initRedis();
  await initDatabase();

  const adminBootstrap = await ensureInitialAdminAccount();
  const [loadedSettings, savedMassRandomHistory] = await Promise.all([
    loadPersistedSettings(DEFAULT_SETTINGS),
    loadAppStateJson('mass_random_history_v1', null),
    getMusicPlaylistCached({ forceRefresh: true }).catch(() => [])
  ]);
  state.settings = sanitizeSettings(loadedSettings, DEFAULT_SETTINGS);
  hydrateMassRandomHistory(savedMassRandomHistory);

  syncAmbientBots();
  refreshMassScheduleState(false);
  serverReady = true;
  startRuntimeAnomalyMonitor({ io, checkInfraHealth: getHealthProbesCoalesced });
  logServerEvent({
    level: 'INFO',
    category: 'lifecycle',
    event: 'server_started',
    message: `Nhà Thờ Online 3D khởi động thành công trên cổng ${PORT} (Logs: ${LOGS_DIR})`
  });
  scheduleTrafficMetricFlush({ immediate: true });
  pruneOldTrafficMetrics(35).catch(() => {});

  const redisHealth = await getRedisHealth();

  await new Promise((resolve, reject) => {
    const onListenError = (err) => {
      server.removeListener('error', onListenError);
      reject(err);
    };
    server.once('error', onListenError);
    server.listen(PORT, '0.0.0.0', () => {
      server.removeListener('error', onListenError);
      const addr = server.address();
      const boundPort = addr && typeof addr === 'object' ? addr.port : PORT;
      console.log('============================================================');
      console.log(' ⛪ NHÀ THỜ ONLINE 3D — PHIÊN BẢN WEB MULTIPLAYER READY!');
      console.log(` ▶ Truy cập Nhà Thờ Web 3D:         http://localhost:${boundPort}`);
      console.log(` ▶ Đăng Nhập Quản Trị Admin:        http://localhost:${boundPort}/admin/login`);
      console.log(` ▶ Bảng Điều Khiển Admin Web:       http://localhost:${boundPort}/admin`);
      console.log(` ▶ PostgreSQL Database:             ${DB_PATH}`);
      console.log(
        ` ▶ Redis Cache Layer:               ${
          redisHealth.connected
            ? `ONLINE (${redisHealth.url})`
            : redisHealth.enabled
              ? `FALLBACK MODE (${redisHealth.url})`
              : 'DISABLED'
        }`
      );
      if (adminBootstrap && adminBootstrap.created && adminBootstrap.generatedPassword) {
        console.log('------------------------------------------------------------');
        console.log(' 🔐 TÀI KHOẢN ADMIN KHỞI TẠO LẦN ĐẦU:');
        console.log(`    • Tên đăng nhập: ${adminBootstrap.username}`);
        if (process.env.NODE_ENV !== 'production') {
          console.log(`    • Mật khẩu:      ${adminBootstrap.generatedPassword}`);
        }
        console.log(`    • File bảo mật:  ${adminBootstrap.credentialsFile}`);
      }
      console.log('============================================================');
      resolve(boundPort);
    });
  });

  return server;
}

let isShuttingDown = false;
async function gracefulShutdown(signal, { exitProcess = true } = {}) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n 🛑 [${signal}] Đang đóng kết nối Server, Redis & PostgreSQL...`);
  const forceExitTimer = exitProcess ? setTimeout(() => process.exit(1), 6000) : null;
  if (forceExitTimer && typeof forceExitTimer.unref === 'function') forceExitTimer.unref();

  if (serverReady) {
    scheduleTrafficMetricFlush({ immediate: true });
  }
  serverReady = false;
  clearInterval(massScheduleInterval);
  if (publicOnlineStatsTimer) clearTimeout(publicOnlineStatsTimer);
  if (adminOnlineStatsTimer) clearTimeout(adminOnlineStatsTimer);
  for (const t of state.disconnectTimers.values()) clearTimeout(t);
  state.disconnectTimers.clear();
  for (const t of state.queueDisconnectTimers.values()) clearTimeout(t);
  state.queueDisconnectTimers.clear();

  clearMassTimers();
  stopPrewarmQueue();
  stopRuntimeAnomalyMonitor();
  logServerEvent({
    level: 'INFO',
    category: 'lifecycle',
    event: 'server_shutdown',
    message: `Server nhận tín hiệu ${signal}, đang đóng kết nối an toàn`
  });
  aiDirector.stop();
  confessionalManager.stop();
  try {
    io.close();
  } catch (_e) {}
  try {
    server.close();
  } catch (_e) {}
  await Promise.allSettled([closeRedis(), closeDatabase()]);
  if (forceExitTimer) clearTimeout(forceExitTimer);
  if (exitProcess) {
    process.exit(0);
  }
}

if (require.main === module) {
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  startServer().catch((err) => {
    console.error(' ❌ [FATAL] Không thể khởi động Nhà Thờ Online 3D:', err.message || err);
    process.exit(1);
  });
}

module.exports = {
  app,
  server,
  io,
  state,
  confessionalManager,
  startServer,
  gracefulShutdown,
  sanitizeSettings,
  sanitizePublicSettings,
  sanitizePublicDonationsSnapshot,
  validateAndCleanDonationInput,
  derivePublicPlayerIdFromBrowserUid,
  signBrowserUid,
  verifySignedBrowserUid,
  registerAllowedPublicTtsText,
  isAllowedPublicTtsSpokenText
};
