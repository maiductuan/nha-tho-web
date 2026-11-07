/**
 * Liturgical Neural TTS allowlist corpus, per-IP rate limiter, HTTP Byte-Range
 * MP3 streamer, and `/api/tts` + `/api/confessional/tts` REST endpoints.
 *
 * @module src/http/routes/tts-routes
 */
'use strict';

const {
  FIRST_READINGS_POOL,
  LITURGY_SETS,
  hydrateMassRandomHistory,
  exportMassRandomHistory,
  buildMassSessionRites
} = require('../../services/liturgy');
const {
  CORE_CONGREGATION_TEXTS,
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  getTtsRequestMeta,
  synthesizeTtsBuffer
} = require('../../services/tts');
const { authenticateRequest } = require('../../services/auth');
const {
  BROWSER_UID_COOKIE_NAME,
  DEFAULT_SETTINGS,
  TTS_RATE_WINDOW_MS,
  TTS_RATE_MAX_REQUESTS,
  BOUNDED_MAP_MAX_ENTRIES,
  TTS_MAX_TEXT_LEN,
  DYNAMIC_TTS_CORPUS_MAX_SIZE,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  parseCookieHeader,
  verifySignedBrowserUid,
  derivePublicPlayerIdFromBrowserUid
} = require('../security-headers');
const { ROSARY_AND_PRAYERS_TTS_CORPUS } = require('../../config/rosary-prayers-data');
const { SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS } = require('../../config/sacred-word-wishes-data');
const { state, getRoomContext } = require('../../realtime/room-state');

const staticAllowedPublicTtsTexts = new Set();
const dynamicAllowedPublicTtsTexts = new Set();
const ttsIpRateMap = new Map();

/**
 * Registers a liturgical or announcement phrase in the server-side TTS allowlist.
 *
 * @param {string} rawText - Raw Vietnamese text phrase
 * @param {object} [options] - Registration options
 * @param {boolean} [options.isStatic=false] - Whether phrase belongs to permanent static corpus
 * @returns {string} Normalized spoken text or empty string
 */
function registerAllowedPublicTtsText(rawText, { isStatic = false } = {}) {
  const clean = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, TTS_MAX_TEXT_LEN);
  if (!clean) return '';
  const spoken = normalizeCatholicVietnameseForTts(clean);
  if (!spoken) return '';
  if (isStatic || staticAllowedPublicTtsTexts.has(spoken)) {
    if (isStatic) staticAllowedPublicTtsTexts.add(spoken);
    return spoken;
  }
  dynamicAllowedPublicTtsTexts.delete(spoken);
  dynamicAllowedPublicTtsTexts.add(spoken);
  while (dynamicAllowedPublicTtsTexts.size > DYNAMIC_TTS_CORPUS_MAX_SIZE) {
    const oldest = dynamicAllowedPublicTtsTexts.values().next().value;
    if (oldest === undefined) break;
    dynamicAllowedPublicTtsTexts.delete(oldest);
  }
  return spoken;
}

/**
 * Checks whether a normalized spoken phrase is registered in the public TTS allowlist.
 *
 * @param {string} spokenText - Normalized spoken text
 * @returns {boolean} True if allowed for unauthenticated public synthesis
 */
function isAllowedPublicTtsSpokenText(spokenText) {
  if (!spokenText) return false;
  return (
    staticAllowedPublicTtsTexts.has(spokenText) || dynamicAllowedPublicTtsTexts.has(spokenText)
  );
}

/**
 * Indexes all dialogue turns from a single liturgy set into the static TTS allowlist.
 *
 * @param {object} lit - Liturgy set definition
 */
function indexSingleLiturgySet(lit) {
  if (!lit) return;
  const fields = [
    lit.collectPrayer,
    lit.alleluiaVerse,
    lit.gospelAnnouncement,
    lit.gospelText,
    lit.homilyText
  ];
  for (const text of fields) {
    registerAllowedPublicTtsText(text, { isStatic: true });
  }
  for (const it of lit.intercessions || []) {
    registerAllowedPublicTtsText(it, { isStatic: true });
  }
  const sampleSession = buildMassSessionRites({
    settings: { ...DEFAULT_SETTINGS, massLiturgySetMode: lit.id },
    playlist: []
  });
  for (const r of (sampleSession && sampleSession.rites) || []) {
    for (const turn of (r && r.dialogue) || []) {
      if (turn && turn.text) {
        registerAllowedPublicTtsText(turn.text, { isStatic: true });
      }
    }
  }
}

/**
 * Populates the static liturgical TTS allowlist corpus at module initialization.
 */
function indexStaticLiturgicalTtsCorpus() {
  for (const phrase of CORE_CONGREGATION_TEXTS || []) {
    registerAllowedPublicTtsText(phrase, { isStatic: true });
  }
  for (const phrase of ROSARY_AND_PRAYERS_TTS_CORPUS || []) {
    registerAllowedPublicTtsText(phrase, { isStatic: true });
  }
  for (const phrase of SACRED_WORD_AND_BAPTISTERY_TTS_CORPUS || []) {
    registerAllowedPublicTtsText(phrase, { isStatic: true });
  }
  for (const fr of FIRST_READINGS_POOL || []) {
    if (fr && fr.text) registerAllowedPublicTtsText(fr.text, { isStatic: true });
  }
  const savedHist = exportMassRandomHistory();
  try {
    for (const lit of LITURGY_SETS) {
      indexSingleLiturgySet(lit);
    }
  } finally {
    hydrateMassRandomHistory(savedHist);
  }
  registerAllowedPublicTtsText(
    'Xin cộng đoàn ổn định tâm hồn, Thánh Lễ sẽ bắt đầu sau một phút nữa.',
    { isStatic: true }
  );
}

indexStaticLiturgicalTtsCorpus();

/**
 * Enforces per-IP rate limiting on TTS synthesis endpoints.
 *
 * @param {import('express').Request} req - Express request
 * @returns {boolean} True when request is within rate limit
 */
function checkTtsIpRateLimit(req) {
  const xff =
    process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']
      ? String(req.headers['x-forwarded-for']).split(',')[0].trim()
      : '';
  const ip = xff || (req.socket && req.socket.remoteAddress) || 'unknown';
  const now = Date.now();
  let rec = ttsIpRateMap.get(ip);
  if (!rec || now - rec.winStart > TTS_RATE_WINDOW_MS) {
    rec = { count: 0, winStart: now };
    if (!ttsIpRateMap.has(ip) && ttsIpRateMap.size >= BOUNDED_MAP_MAX_IPS_FALLBACK()) {
      const oldest = ttsIpRateMap.keys().next().value;
      if (oldest !== undefined) ttsIpRateMap.delete(oldest);
    }
    ttsIpRateMap.set(ip, rec);
  }
  rec.count++;
  return rec.count <= TTS_RATE_MAX_REQUESTS;
}

/**
 * Returns the maximum number of IP entries retained in `ttsIpRateMap`.
 */
function BOUNDED_MAP_MAX_IPS_FALLBACK() {
  return BOUNDED_MAP_MAX_ENTRIES;
}

/**
 * Parses an HTTP `Range: bytes=start-end` header against a buffer length.
 *
 * @param {string} rangeHeader - Raw Range header value
 * @param {number} total - Total buffer byte length
 * @returns {{valid: boolean, start?: number, end?: number}} Parsed byte range
 */
function parseByteRangeHeader(rangeHeader, total) {
  const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, '').split('-');
  const radix = 10;
  let start = startStr ? parseInt(startStr, radix) : 0;
  let end = endStr ? parseInt(endStr, radix) : total - 1;
  if (!startStr && endStr) {
    start = Math.max(0, total - parseInt(endStr, radix));
    end = total - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total) {
    return { valid: false };
  }
  end = Math.min(end, total - 1);
  return start <= end ? { valid: true, start, end } : { valid: false };
}

/**
 * Sends an MP3 audio buffer with full support for HTTP 206 Partial Content byte ranges.
 *
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 * @param {Buffer} buf - MP3 audio buffer
 */
function sendMp3BufferWithRange(req, res, buf) {
  const total = buf.length;
  res.setHeader('Content-Type', 'audio/mpeg');
  res.setHeader('Accept-Ranges', 'bytes');

  const rangeHeader = req.headers.range;
  if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader)) {
    const parsed = parseByteRangeHeader(rangeHeader, total);
    if (parsed.valid) {
      const slice = buf.subarray(parsed.start, parsed.end + 1);
      res.status(HTTP_STATUS.PARTIAL_CONTENT);
      res.setHeader('Content-Range', `bytes ${parsed.start}-${parsed.end}/${total}`);
      res.setHeader('Content-Length', String(slice.length));
      return res.end(slice);
    }
    res.status(HTTP_STATUS.RANGE_NOT_SATISFIABLE);
    res.setHeader('Content-Range', `bytes */${total}`);
    return res.end();
  }

  res.setHeader('Content-Length', String(total));
  return res.end(buf);
}

/**
 * Verifies whether a request is authenticated as an Admin principal.
 *
 * @param {import('express').Request} req - Express request
 * @returns {Promise<boolean>} True if request belongs to an Admin
 */
async function isRequestAdminAuthorized(req) {
  const principal = await authenticateRequest(req);
  return Boolean(principal && principal.role === 'admin');
}

/**
 * Parses and normalizes query parameters for `GET /api/tts`.
 *
 * @param {import('express').Request} req - Express request
 * @returns {{text: string, role: string, priestStyle: string, meta: object|null, isPublicCorpus: boolean}}
 */
function resolvePublicTtsParams(req) {
  const text = String(req.query.text || '').replace(/\s+/g, ' ').trim().slice(0, TTS_MAX_TEXT_LEN);
  const role = normalizeRole(req.query.role || 'announcer');
  const styleCandidate = req.query.style || state.settings.massPriestVoiceStyle || 'warm_baritone';
  const priestStyle = normalizePriestStyle(styleCandidate);
  const meta = text ? getTtsRequestMeta({ text, role, priestStyle }) : null;
  const isPenitent = role === 'penitent_male' || role === 'penitent_female';
  const isPublicCorpus = Boolean(meta && !isPenitent && isAllowedPublicTtsSpokenText(meta.spokenText));
  return { text, role, priestStyle, meta, isPublicCorpus };
}

/**
 * Handles `GET /api/tts` for public liturgical speech and Admin TTS previews.
 *
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handleGetPublicTts(req, res) {
  try {
    if (state.settings.ttsEnabled === false) {
      return res
        .status(HTTP_STATUS.SERVICE_UNAVAILABLE)
        .json({ ok: false, error: 'Hệ thống giọng đọc TTS hiện đang tạm tắt' });
    }
    const { text, role, priestStyle, meta, isPublicCorpus } = resolvePublicTtsParams(req);
    if (!meta) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: 'Missing text' });
    }
    if (!checkTtsIpRateLimit(req)) {
      return res
        .status(HTTP_STATUS.TOO_MANY_REQUESTS)
        .json({ ok: false, error: 'Too many TTS requests' });
    }
    if (!isPublicCorpus && !(await isRequestAdminAuthorized(req))) {
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        ok: false,
        error: 'Chỉ hỗ trợ giọng đọc phụng vụ Thánh Lễ đã đăng ký trên máy chủ'
      });
    }

    res.setHeader(
      'Cache-Control',
      isPublicCorpus ? 'public, max-age=604800, immutable' : 'private, no-store'
    );
    res.setHeader('ETag', meta.etag);
    if (req.headers['if-none-match'] === meta.etag) {
      return res.status(HTTP_STATUS.NOT_MODIFIED).end();
    }
    const buf = await synthesizeTtsBuffer({ text, role, priestStyle });
    return sendMp3BufferWithRange(req, res, buf);
  } catch (err) {
    return res
      .status(HTTP_STATUS.BAD_GATEWAY)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Checks whether the request cookie corresponds to an active Confessional Booth penitent
 * authorized to synthesize `rawText`.
 *
 * @param {import('express').Request} req - Express request
 * @param {string} rawText - Raw confessional speech text
 * @returns {boolean} True if authorized penitent
 */
function isAuthorizedConfessionalPenitent(req, rawText) {
  const cookies = parseCookieHeader(req.headers.cookie);
  const browserUid = verifySignedBrowserUid(cookies[BROWSER_UID_COOKIE_NAME]);
  const callerPid = browserUid ? derivePublicPlayerIdFromBrowserUid(browserUid) : '';
  const { confessionalManager } = getRoomContext();
  return Boolean(
    callerPid &&
      confessionalManager &&
      confessionalManager.isAllowedConfessionalSpeech(callerPid, rawText)
  );
}

/**
 * Handles `POST /api/confessional/tts` for private 1-on-1 Confessional Booth speech.
 *
 * @param {import('express').Request} req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handlePostConfessionalTts(req, res) {
  try {
    if (state.settings.ttsEnabled === false) {
      return res
        .status(HTTP_STATUS.SERVICE_UNAVAILABLE)
        .json({ ok: false, error: 'Hệ thống giọng đọc TTS hiện đang tạm tắt' });
    }
    if (!checkTtsIpRateLimit(req)) {
      return res
        .status(HTTP_STATUS.TOO_MANY_REQUESTS)
        .json({ ok: false, error: 'Too many TTS requests' });
    }
    const rawText = String((req.body && req.body.text) || '').trim().slice(0, TTS_MAX_TEXT_LEN);
    const cleanText = formatConfessionalTextForSpeech(rawText);
    if (!cleanText) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, error: 'Missing text' });
    }

    const allowedPenitent = isAuthorizedConfessionalPenitent(req, rawText);
    if (!allowedPenitent && !(await isRequestAdminAuthorized(req))) {
      return res.status(HTTP_STATUS.FORBIDDEN).json({
        ok: false,
        error: 'Chỉ phục vụ giọng đọc riêng tư trong phiên Tòa Giải Tội hợp lệ'
      });
    }

    const role = normalizeRole((req.body && req.body.role) || 'priest');
    const priestStyle = normalizePriestStyle(
      (req.body && req.body.style) || state.settings.massPriestVoiceStyle || 'warm_baritone'
    );
    const buf = await synthesizeTtsBuffer({ text: cleanText, role, priestStyle });
    res.setHeader('Cache-Control', 'private, no-store');
    return sendMp3BufferWithRange(req, res, buf);
  } catch (err) {
    return res
      .status(HTTP_STATUS.BAD_GATEWAY)
      .json({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Registers TTS synthesis routes on the Express application.
 *
 * @param {import('express').Application} app - Express application
 */
function registerTtsRoutes(app) {
  app.get('/api/tts', handleGetPublicTts);
  app.post('/api/confessional/tts', handlePostConfessionalTts);
}

module.exports = {
  registerAllowedPublicTtsText,
  isAllowedPublicTtsSpokenText,
  handleGetPublicTts,
  handlePostConfessionalTts,
  registerTtsRoutes
};
