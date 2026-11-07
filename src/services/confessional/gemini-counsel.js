/**
 * Backend-only Gemini Pastoral Counsel Generator with Git-Tracked Template Cache
 * (`src/config/confessional-gemini-cache.json`).
 *
 * Key responsibilities:
 * - Normalizes penitent confession messages by stripping personal names, Priest names,
 *   and polite opening formulas so identical confessions map to the same canonical key.
 * - Looks up cached Priest response templates in L0 RAM, L2 Git-tracked JSON file
 *   (`src/config/confessional-gemini-cache.json` + `data/confessional-gemini-cache.json`),
 *   and L1 Redis (`confess:gemini:v1:<sha256>`).
 * - Substitutes `{{PRIEST_NAME}}`, `{{PENITENT_CALL}}`, and `{{PENITENT_NAME}}` at render time
 *   so repeated confessions only swap names without consuming any Gemini tokens.
 * - On cache miss, invokes Google Gemini (`GEMINI_API_KEY`) on the backend to craft a
 *   compassionate Catholic Priest pastoral response + Scripture + Penance Prayer, converts
 *   names into placeholders, and persists the reusable template back into the Git cache.
 * - Gracefully falls back to deterministic pastoral counsel when `GEMINI_API_KEY` is absent
 *   or unreachable.
 *
 * @module src/services/confessional/gemini-counsel
 */
'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { DATA_DIR } = require('../../infra/db');
const { cacheGetJson, cacheSetJson } = require('../../infra/redis');
const { logServerEvent } = require('../../infra/logger');
const {
  PENANCE_PRAYERS,
  FOLLOWUP_GRATITUDE_REGEX,
  SENSITIVE_CONFESSION_GUARDRAILS,
  GEMINI_PRIEST_SYSTEM_PROMPT
} = require('../../config/confessional-data');
const { stripAccents, generatePastoralCounsel } = require('./pastoral-counsel');

/** Path to the Git-tracked confession counsel template cache */
const GIT_CACHE_FILE_PATH = path.resolve(__dirname, '..', '..', 'config', 'confessional-gemini-cache.json');

/** Path to the runtime persistent volume mirror of the confession counsel cache */
const RUNTIME_CACHE_FILE_PATH = path.join(DATA_DIR, 'confessional-gemini-cache.json');

/** Default Gemini model and request timeout */
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_TIMEOUT_MS = 6500;
const GEMINI_MAX_OUTPUT_TOKENS = 1200;
const REDIS_CACHE_TTL_SEC = 30 * 86400;
const MAX_CACHE_ENTRIES = 1500;

/** Placeholders used inside cached templates for zero-token name substitution */
const PLACEHOLDER_PRIEST = '{{PRIEST_NAME}}';
const PLACEHOLDER_PENITENT_CALL = '{{PENITENT_CALL}}';
const PLACEHOLDER_PENITENT_NAME = '{{PENITENT_NAME}}';

/** In-memory L0 map of `canonicalKey -> templateEntry` */
const memoryTemplateCache = new Map();
let cacheInitialized = false;

/**
 * Escapes special characters in a string for safe use inside a RegExp.
 *
 * @param {string} str - Input string
 * @returns {string} RegExp-escaped string
 */
function escapeRegExp(str = '') {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Loads entries from a JSON cache file on disk into `memoryTemplateCache`.
 *
 * @param {string} filePath - Absolute JSON cache file path
 */
function loadCacheFileIntoMemory(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const entries = parsed && typeof parsed.entries === 'object' ? parsed.entries : null;
    if (!entries) return;
    for (const [key, val] of Object.entries(entries)) {
      if (key && val && typeof val === 'object' && val.empathyTemplate && val.counselTemplate) {
        memoryTemplateCache.set(key, val);
      }
    }
  } catch (_err) {
    // Ignore malformed or unreadable cache file on startup
  }
}

/**
 * Initializes the in-memory template cache by merging the Git-tracked JSON file
 * and the persistent runtime `data/` mirror.
 */
function ensureCacheInitialized() {
  if (cacheInitialized) return;
  cacheInitialized = true;
  loadCacheFileIntoMemory(GIT_CACHE_FILE_PATH);
  loadCacheFileIntoMemory(RUNTIME_CACHE_FILE_PATH);
}

/**
 * Serializes `memoryTemplateCache` to disk (both Git-tracked `src/config/confessional-gemini-cache.json`
 * and runtime `data/confessional-gemini-cache.json`) so newly learned templates can be committed to Git.
 */
function persistTemplateCacheToDisk() {
  ensureCacheInitialized();
  const entriesObj = Object.fromEntries(memoryTemplateCache.entries());
  const payload = `${JSON.stringify(
    {
      version: 1,
      description:
        'Git-tracked cache of Priest pastoral counsel templates (Gemini-generated & reusable by substituting {{PRIEST_NAME}} and {{PENITENT_CALL}} / {{PENITENT_NAME}} to avoid redundant token usage).',
      entries: entriesObj
    },
    null,
    2
  )}\n`;

  for (const targetPath of [GIT_CACHE_FILE_PATH, RUNTIME_CACHE_FILE_PATH]) {
    try {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetPath, payload, 'utf8');
    } catch (_err) {
      // Ignore write error on read-only filesystem
    }
  }
}

/**
 * Normalizes a raw confession message into a canonical, name-agnostic key.
 * Strips Priest names, penitent nicknames, and introductory greetings so identical
 * confessions from different players hit the exact same cache entry.
 *
 * @param {string} [rawText=''] - Raw confession text
 * @param {{ penitentName?: string, priestName?: string }} [names] - Session names to strip
 * @returns {string} Canonical lowercase accent-stripped cache key
 */
function normalizeConfessionForCacheKey(rawText = '', { penitentName = '', priestName = '' } = {}) {
  let norm = stripAccents(String(rawText || ''));

  const normPriest = stripAccents(priestName).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (normPriest && normPriest.length >= 2) {
    norm = norm.replace(new RegExp(`\\b(?:thua|lay|cha)?\\s*${escapeRegExp(normPriest)}\\b`, 'gi'), ' ');
  }

  const normPen = stripAccents(penitentName).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (normPen && normPen.length >= 2 && normPen !== 'con' && normPen !== 'an danh') {
    norm = norm.replace(
      new RegExp(`\\b(?:con la|con ten la|con ten|toi la|con)?\\s*${escapeRegExp(normPen)}\\b`, 'gi'),
      ' '
    );
  }

  norm = norm
    .replace(/^(?:[\s,.:;-]*)(?:thua cha|lay cha|cha oi)(?:\s+(?!con\b|toi\b|em\b|xin\b)[a-z]+)?[\s,.:;-]*/i, ' ')
    .replace(/^(?:[\s,.:;-]*)(?:con la|con ten la|con ten|toi la)\s+[a-z0-9_]+(?:\s+(?!con\b|xin\b|trot\b|da\b|hay\b)[a-z0-9_]+)?[\s,.:;-]*/i, ' ')
    .replace(/^(?:[\s,.:;-]*)(?:con xin thanh tam xung toi|con xin xung toi|con xin thu nhan|con muon xung toi|xin xung toi)[\s,.:;-]*/i, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return norm || stripAccents(String(rawText || '')).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Computes the Redis key for a canonical confession string.
 *
 * @param {string} canonicalKey - Normalized confession key
 * @returns {string} Redis key
 */
function buildRedisCacheKey(canonicalKey) {
  const hash = crypto.createHash('sha256').update(canonicalKey, 'utf8').digest('hex').slice(0, 32);
  return `confess:gemini:v1:${hash}`;
}

/**
 * Formats the clean penitent address (`Con <Name>` or `Con`) for template substitution.
 *
 * @param {string} [penitentName=''] - Raw player nickname
 * @returns {{ penitentCall: string, penitentShort: string }}
 */
function resolvePenitentAddress(penitentName = '') {
  const clean = String(penitentName || '').replace(/[\r\n\t<>]/g, ' ').replace(/\s+/g, ' ').trim();
  const norm = stripAccents(clean);
  if (!clean || norm === 'con' || norm === 'khach' || norm.includes('an danh')) {
    return { penitentCall: 'Con', penitentShort: 'con' };
  }
  return {
    penitentCall: /^con\s+/i.test(clean) ? clean : `Con ${clean}`,
    penitentShort: clean
  };
}

/**
 * Substitutes `{{PRIEST_NAME}}`, `{{PENITENT_CALL}}`, and `{{PENITENT_NAME}}` into a cached
 * template entry to produce the final Priest pastoral response without using any tokens.
 *
 * @param {object} entry - Cached template object
 * @param {{ priestName?: string, penitentName?: string, turnCount?: number }} [context] - Session context
 * @returns {{ isFollowUpNote: boolean, adviceText: string, penance: object, fromCache: boolean }}
 */
function renderCachedCounselTemplate(entry, { priestName = 'Cha Giuse', penitentName = '', turnCount = 1 } = {}) {
  const safePriest = String(priestName || 'Cha Giuse').trim() || 'Cha Giuse';
  const { penitentCall, penitentShort } = resolvePenitentAddress(penitentName);
  const replaceTokens = (str = '') =>
    String(str || '')
      .replace(/\{\{\s*PRIEST_NAME\s*\}\}/g, safePriest)
      .replace(/\{\{\s*PENITENT_CALL\s*\}\}/g, penitentCall)
      .replace(/\{\{\s*PENITENT_NAME\s*\}\}/g, penitentShort);

  const empathy = replaceTokens(entry.empathyTemplate);
  const counsel = replaceTokens(entry.counselTemplate);
  const rawScripture = replaceTokens(entry.scripture || '').trim();
  const scriptureLine = rawScripture
    ? rawScripture.startsWith('📖') ? rawScripture : `📖 ${rawScripture}`
    : '📖 Lời Chúa nhắc nhở: "Nếu chúng ta thú nhận tội lỗi, Thiên Chúa là Đấng trung thành và công chính sẽ tha tội cho chúng ta" (1 Ga 1,9).';

  const penance = PENANCE_PRAYERS[entry.penanceId] || PENANCE_PRAYERS.kinh_an_nan_toi;
  const penancePrompt =
    turnCount <= 1
      ? `📿 Việc đền tội sám hối: Để giao hòa cùng Chúa và thanh luyện tâm hồn, ${safePriest} mời con thành tâm đọc 1 ${penance.title} ngay bên dưới nhé.`
      : `📿 ${safePriest} ghi nhận thêm lời thú nhận này của con trong ơn thương xót Chúa. Con hãy thành tâm đọc ${penance.title} bên dưới để hoàn tất việc đền tội sám hối nhé.`;

  const adviceText = `${empathy}\n\n💡 Lời khuyên của ${safePriest}: ${counsel}\n${scriptureLine}\n\n${penancePrompt}`;
  return { isFollowUpNote: false, adviceText, penance, fromCache: true };
}

/**
 * Replaces literal occurrences of `priestName` or `penitentName` in Gemini's text
 * with `{{PRIEST_NAME}}` and `{{PENITENT_CALL}}` before storing in the Git cache.
 *
 * @param {string} text - Raw text from Gemini
 * @param {{ priestName?: string, penitentName?: string }} [names] - Session names
 * @returns {string} Template-normalized string
 */
function templatizeLiteralNames(text = '', { priestName = '', penitentName = '' } = {}) {
  let out = String(text || '').trim();
  const cleanPriest = String(priestName || '').trim();
  if (cleanPriest && cleanPriest.length >= 2) {
    out = out.replace(new RegExp(escapeRegExp(cleanPriest), 'gi'), PLACEHOLDER_PRIEST);
  }
  const cleanPen = String(penitentName || '').trim();
  if (cleanPen && cleanPen.length >= 2 && !/^(con|khách|ẩn danh)$/i.test(cleanPen)) {
    out = out.replace(new RegExp(`\\bCon\\s+${escapeRegExp(cleanPen)}\\b`, 'gi'), PLACEHOLDER_PENITENT_CALL);
    out = out.replace(new RegExp(escapeRegExp(cleanPen), 'gi'), PLACEHOLDER_PENITENT_NAME);
  }
  return out;
}

function handleGeminiHttpResponse(res, resolve, reject) {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => {
    const rawBody = Buffer.concat(chunks).toString('utf8');
    if (res.statusCode < 200 || res.statusCode >= 300) {
      return reject(new Error(`Gemini HTTP ${res.statusCode}: ${rawBody.slice(0, 200)}`));
    }
    try {
      resolve(JSON.parse(rawBody));
    } catch (err) {
      reject(new Error(`Invalid Gemini JSON response: ${err.message}`));
    }
  });
}

function postGeminiGenerateContent(apiKey, model, requestBody) {
  return new Promise((resolve, reject) => {
    const payloadStr = JSON.stringify(requestBody);
    const reqPath = `/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(payloadStr, 'utf8')
    };
    const req = https.request(
      { hostname: 'generativelanguage.googleapis.com', port: 443, path: reqPath, method: 'POST', headers, timeout: GEMINI_TIMEOUT_MS },
      (res) => handleGeminiHttpResponse(res, resolve, reject)
    );
    req.on('timeout', () => req.destroy(new Error('Gemini request timeout')));
    req.on('error', (err) => reject(err));
    req.write(payloadStr);
    req.end();
  });
}

function extractGeminiJsonObject(apiResponse) {
  const parts = apiResponse?.candidates?.[0]?.content?.parts;
  const textPart = Array.isArray(parts) ? parts.find((p) => typeof p?.text === 'string')?.text : '';
  if (!textPart) return null;

  const cleanedJson = textPart.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleanedJson);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_err) {
    return null;
  }
}

function parseGeminiTemplateResponse(apiResponse, canonicalKey, names = {}) {
  const parsed = extractGeminiJsonObject(apiResponse);
  if (!parsed) return null;

  let empathyTemplate = templatizeLiteralNames(parsed.empathyTemplate || parsed.empathy || '', names);
  const counselTemplate = templatizeLiteralNames(parsed.counselTemplate || parsed.counsel || '', names);
  if (!empathyTemplate || !counselTemplate) return null;

  const scripture = String(parsed.scripture || '').trim();
  const rawPenanceId = String(parsed.penanceId || '').trim();
  const penanceId = PENANCE_PRAYERS[rawPenanceId] ? rawPenanceId : 'kinh_an_nan_toi';

  if (!empathyTemplate.includes(PLACEHOLDER_PENITENT_CALL)) {
    empathyTemplate = `${PLACEHOLDER_PENITENT_CALL} thân mến, ${empathyTemplate.replace(/^[A-ZÀ-Ỹ]/, (c) => c.toLowerCase())}`;
  }
  if (!empathyTemplate.includes(PLACEHOLDER_PRIEST) && !counselTemplate.includes(PLACEHOLDER_PRIEST)) {
    empathyTemplate = empathyTemplate.replace(/\bCha\b/, PLACEHOLDER_PRIEST);
  }

  return {
    canonicalText: canonicalKey,
    empathyTemplate,
    counselTemplate,
    scripture:
      scripture ||
      'Lời Chúa nhắc nhở: "Nếu chúng ta thú nhận tội lỗi, Thiên Chúa là Đấng trung thành và công chính sẽ tha tội cho chúng ta" (1 Ga 1,9).',
    penanceId,
    source: 'gemini'
  };
}

/**
 * Deterministic safety & canonical pastoral guardrail for grave/sensitive confessions
 * (e.g., homicide/violent crime, self-harm/suicide, abortion) so the Priest never gives
 * permissive or legally/morally inappropriate advice.
 *
 * @param {string} canonicalKey - Normalized confession text
 * @returns {object|null} Guardrail template entry or null if standard confession
 */
function matchSensitiveConfessionGuardrail(canonicalKey = '') {
  if (!canonicalKey) return null;

  for (const rule of SENSITIVE_CONFESSION_GUARDRAILS) {
    if (rule.excludeRegex && rule.excludeRegex.test(canonicalKey)) continue;
    if (rule.matchRegex.test(canonicalKey)) {
      return {
        canonicalText: canonicalKey,
        empathyTemplate: rule.empathyTemplate,
        counselTemplate: rule.counselTemplate,
        scripture: rule.scripture,
        penanceId: rule.penanceId,
        source: rule.source
      };
    }
  }

  return null;
}

/**
 * Requests a structured JSON pastoral counsel template from Google Gemini on the backend.
 *
 * @param {string} rawText - Penitent's raw confession message
 * @param {string} canonicalKey - Normalized confession key
 * @param {{ priestName?: string, penitentName?: string }} [names={}] - Session names
 * @returns {Promise<object|null>} Parsed template entry or null on failure
 */
async function requestGeminiCounselTemplate(rawText, canonicalKey, names = {}) {
  const apiKey = String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = String(process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  const requestBody = {
    systemInstruction: { parts: [{ text: GEMINI_PRIEST_SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: `Lời xưng tội của hối nhân: "${rawText}"` }] }],
    generationConfig: {
      temperature: 0.45,
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingBudget: 0 }
    }
  };

  try {
    const apiRes = await postGeminiGenerateContent(apiKey, model, requestBody);
    return parseGeminiTemplateResponse(apiRes, canonicalKey, names);
  } catch (err) {
    logServerEvent('warn', 'Confessional Gemini counsel fallback triggered', { error: err.message });
    return null;
  }
}

/**
 * Stores a newly created template entry into L0 RAM, L2 Git cache JSON, and L1 Redis.
 *
 * @param {string} canonicalKey - Canonical confession key
 * @param {object} entry - Template entry
 */
async function storeTemplateInCaches(canonicalKey, entry) {
  if (!canonicalKey || !entry) return;
  ensureCacheInitialized();
  if (memoryTemplateCache.size >= MAX_CACHE_ENTRIES && !memoryTemplateCache.has(canonicalKey)) {
    const oldestKey = memoryTemplateCache.keys().next().value;
    if (oldestKey) memoryTemplateCache.delete(oldestKey);
  }
  memoryTemplateCache.set(canonicalKey, entry);
  persistTemplateCacheToDisk();
  await cacheSetJson(buildRedisCacheKey(canonicalKey), entry, REDIS_CACHE_TTL_SEC).catch(() => {
    // Ignore transient Redis error
  });
}

/**
 * Generates empathetic Priest pastoral counsel using the multi-tier Git Cache + Gemini backend,
 * substituting `priestName` and `penitentName` so identical confessions consume 0 extra tokens.
 *
 * @param {string} [rawText=''] - Penitent's confession message
 * @param {{ turnCount?: number, priestName?: string, penitentName?: string }} [options] - Session options
 * @returns {Promise<{ isFollowUpNote: boolean, adviceText: string, penance: object|null, fromCache?: boolean }>}
 */
async function generatePriestCounselWithCache(
  rawText = '',
  { turnCount = 1, priestName = 'Cha Giuse', penitentName = '' } = {}
) {
  ensureCacheInitialized();

  const normRaw = stripAccents(rawText);
  if (turnCount > 1 && FOLLOWUP_GRATITUDE_REGEX.test(normRaw)) {
    const { penitentCall } = resolvePenitentAddress(penitentName);
    return {
      isFollowUpNote: true,
      adviceText: `Tạ ơn Chúa vì tâm hồn thiện chí của con. ${penitentCall} thân mến, ${priestName} luôn cầu nguyện cho con giữ vững quyết tâm tốt đẹp ấy. Khi con sẵn sàng, hãy thành tâm đọc kinh đền tội bên dưới để lãnh nhận ơn xá giải nhé 🙏`,
      penance: null,
      fromCache: true
    };
  }

  const canonicalKey = normalizeConfessionForCacheKey(rawText, { penitentName, priestName });

  // 0. Check Sensitive / Grave Sin Guardrail first (homicide, violent crime, self-harm, abortion)
  const guardrailEntry = matchSensitiveConfessionGuardrail(canonicalKey);
  if (guardrailEntry) {
    return renderCachedCounselTemplate(guardrailEntry, { priestName, penitentName, turnCount });
  }

  // 1. Check L0 In-Memory + L2 Git-Tracked Cache
  if (canonicalKey && memoryTemplateCache.has(canonicalKey)) {
    return renderCachedCounselTemplate(memoryTemplateCache.get(canonicalKey), { priestName, penitentName, turnCount });
  }

  // 2. Check L1 Redis Cache
  if (canonicalKey) {
    const redisEntry = await cacheGetJson(buildRedisCacheKey(canonicalKey));
    if (redisEntry && redisEntry.empathyTemplate && redisEntry.counselTemplate) {
      memoryTemplateCache.set(canonicalKey, redisEntry);
      return renderCachedCounselTemplate(redisEntry, { priestName, penitentName, turnCount });
    }
  }

  // 3. Cache Miss -> Request Gemini on Backend (if GEMINI_API_KEY configured)
  const geminiEntry = await requestGeminiCounselTemplate(rawText, canonicalKey, { priestName, penitentName });
  if (geminiEntry) {
    await storeTemplateInCaches(canonicalKey, geminiEntry);
    return renderCachedCounselTemplate(geminiEntry, { priestName, penitentName, turnCount });
  }

  // 4. Fallback to deterministic pastoral counsel (with personalized name substitution)
  const fallback = generatePastoralCounsel(rawText, turnCount, priestName);
  if (fallback.isFollowUpNote) return fallback;

  const { penitentCall } = resolvePenitentAddress(penitentName);
  let personalizedAdvice = fallback.adviceText
    .replace(/^Cha hiểu/i, `${penitentCall} thân mến, ${priestName} hiểu`)
    .replace(/^Cha ghi nhận/i, `${penitentCall} thân mến, ${priestName} ghi nhận`)
    .replace(/💡 Lời khuyên của Cha:/g, `💡 Lời khuyên của ${priestName}:`);

  if (!personalizedAdvice.startsWith(penitentCall)) {
    personalizedAdvice = `${penitentCall} thân mến, ${personalizedAdvice.charAt(0).toLowerCase()}${personalizedAdvice.slice(1)}`;
  }

  return { ...fallback, adviceText: personalizedAdvice, fromCache: false };
}

module.exports = {
  GIT_CACHE_FILE_PATH,
  RUNTIME_CACHE_FILE_PATH,
  normalizeConfessionForCacheKey,
  matchSensitiveConfessionGuardrail,
  renderCachedCounselTemplate,
  templatizeLiteralNames,
  generatePriestCounselWithCache,
  getMemoryCacheSize: () => (ensureCacheInitialized(), memoryTemplateCache.size)
};
