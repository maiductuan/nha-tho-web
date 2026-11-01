const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { EdgeTTS } = require('@andresaya/edge-tts');
const { cacheGetBuffer, cacheSetBuffer } = require('./redis_cache');

const TTS_CACHE_DIR = path.join(
  path.resolve(process.env.NHA_THO_DATA_DIR || path.join(__dirname, 'data')),
  'tts_cache'
);
const ENGINE_CACHE_VER = 'v4_natural_human_vi';
const CONGREGATION_CHOIR_VER = 'v5_choir6_stereo_vi';

if (!fs.existsSync(TTS_CACHE_DIR)) {
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
} else {
  // Purge legacy v1/v2/v3 cache files on boot so no old/ghostly audio ever replays
  const markerFile = path.join(TTS_CACHE_DIR, `.${ENGINE_CACHE_VER}.ok`);
  if (!fs.existsSync(markerFile)) {
    try {
      for (const fn of fs.readdirSync(TTS_CACHE_DIR)) {
        if (fn.endsWith('.mp3') || (fn.startsWith('.v') && fn.endsWith('.ok'))) {
          try {
            fs.unlinkSync(path.join(TTS_CACHE_DIR, fn));
          } catch (_e) {}
        }
      }
      fs.writeFileSync(markerFile, String(Date.now()), 'utf8');
    } catch (_e) {}
  }
}

const PRIEST_VOICE_STYLES = {
  warm_baritone: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-8%',
    pitch: '-4Hz',
    label: 'Cha Nam Minh — Trầm ấm, trang nghiêm (Khuyên dùng)'
  },
  elder_pastor: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-12%',
    pitch: '-8Hz',
    label: 'Cha Chánh Xứ — Trầm sâu, hiền từ, chậm rãi'
  },
  bright_clear: {
    voice: 'vi-VN-NamMinhNeural',
    rate: '-5%',
    pitch: '+0Hz',
    label: 'Cha Trẻ — Vang sáng, dõng dạc, rõ chữ'
  }
};

// 6 distinct natural Vietnamese parishioners (3 Women + 3 Men across ages & left/center/right pews)
const CONGREGATION_CHOIR_VOICES = [
  // 1. Nữ trung niên rõ chữ (dãy giữa trái)
  { id: 'f_lead', voice: 'vi-VN-HoaiMyNeural', rate: '-5%', pitch: '+0Hz', delayMs: 0, gainL: 0.58, gainR: 0.30 },
  // 2. Nam trung niên ấm rõ (dãy giữa phải)
  { id: 'm_adult', voice: 'vi-VN-NamMinhNeural', rate: '-4%', pitch: '-1Hz', delayMs: 18, gainL: 0.30, gainR: 0.58 },
  // 3. Nữ trẻ thanh sáng (cánh trái)
  { id: 'f_young', voice: 'vi-VN-HoaiMyNeural', rate: '-4%', pitch: '+7Hz', delayMs: 34, gainL: 0.42, gainR: 0.14 },
  // 4. Nam lớn tuổi trầm sâu (cánh phải)
  { id: 'm_elder', voice: 'vi-VN-NamMinhNeural', rate: '-5%', pitch: '-8Hz', delayMs: 46, gainL: 0.14, gainR: 0.42 },
  // 5. Nữ lớn tuổi trầm dịu (trung tâm)
  { id: 'f_alto', voice: 'vi-VN-HoaiMyNeural', rate: '-6%', pitch: '-5Hz', delayMs: 25, gainL: 0.32, gainR: 0.32 },
  // 6. Nam thanh niên sáng (hàng ghế sau)
  { id: 'm_young', voice: 'vi-VN-NamMinhNeural', rate: '-3%', pitch: '+4Hz', delayMs: 39, gainL: 0.24, gainR: 0.34 }
];

// Phonetic normalizer so Vietnamese Neural TTS NEVER switches to English pronunciation
// on Jesus ("Giê su"), Saints, Biblical books, or Latin liturgical responses.
const CATHOLIC_VI_PHONETIC_RULES = [
  [/(?<![\p{L}])(?:Giê-?su|Jê-?sus|Jesus)(?![\p{L}])/giu, 'Giê su'],
  [/(?<![\p{L}])(?:Ki-?tô|Christus|Christ)(?![\p{L}])/giu, 'Ki tô'],
  [/(?<![\p{L}])(?:Ma-?ri-?a|Mary)(?![\p{L}])/giu, 'Ma ri a'],
  [/(?<![\p{L}])(?:Giu-?se|Joseph)(?![\p{L}])/giu, 'Giu se'],
  [/(?<![\p{L}])(?:Phao-?lô|Paul)(?![\p{L}])/giu, 'Phao lô'],
  [/(?<![\p{L}])(?:Phê-?rô|Peter)(?![\p{L}])/giu, 'Phê rô'],
  [/(?<![\p{L}])(?:Gio-?an|John)(?![\p{L}])/giu, 'Gio an'],
  [/(?<![\p{L}])(?:Mát-?thêu|Mat-?thêu|Mattheu|Matthew)(?![\p{L}])/giu, 'Mát thêu'],
  [/(?<![\p{L}])(?:Mác-?cô|Máccô|Marco)(?![\p{L}])/giu, 'Mác cô'],
  [/(?<![\p{L}])(?:Lu-?ca|Luke)(?![\p{L}])/giu, 'Lu ca'],
  [/(?<![\p{L}])(?:Phi-?líp-?phê|Philipphê|Philípphê)(?![\p{L}])/giu, 'Phi líp phê'],
  [/(?<![\p{L}])(?:Ê-?đê-?ki-?en|Ê-?dê-?ki-?en|Êdêkien)(?![\p{L}])/giu, 'Ê đê ki en'],
  [/(?<![\p{L}])(?:I-?sai-?a|Isaia)(?![\p{L}])/giu, 'I sai a'],
  [/(?<![\p{L}])(?:Cô-?lô-?xê|Côlôxê)(?![\p{L}])/giu, 'Cô lô xê'],
  [/(?<![\p{L}])(?:Ê-?phê-?xô|Êphêxô)(?![\p{L}])/giu, 'Ê phê xô'],
  [/(?<![\p{L}])(?:Sa-?lô-?môn|Salômôn)(?![\p{L}])/giu, 'Sa lô môn'],
  [/(?<![\p{L}])(?:Tê-?rê-?sa|Teresa)(?![\p{L}])/giu, 'Tê rê sa'],
  [/(?<![\p{L}])(?:Ca-?ta-?ri-?na|Catarina)(?![\p{L}])/giu, 'Ca ta ri na'],
  [/(?<![\p{L}])(?:Phan-?xi-?cô|Phanxicô)(?![\p{L}])/giu, 'Phan xi cô'],
  [/(?<![\p{L}])(?:An-?tôn|Antôn)(?![\p{L}])/giu, 'An tôn'],
  [/(?<![\p{L}])(?:Đa-?minh|Đaminh)(?![\p{L}])/giu, 'Đa minh'],
  [/(?<![\p{L}])(?:Vinh-?sơn|Vinhsơn)(?![\p{L}])/giu, 'Vinh sơn'],
  [/(?<![\p{L}])(?:Mi-?ca-?en|Micaen)(?![\p{L}])/giu, 'Mi ca en'],
  [/(?<![\p{L}])(?:Ga-?bri-?en|Gabrien)(?![\p{L}])/giu, 'Ga bri en'],
  [/(?<![\p{L}])(?:Al-?lê-?lu-?i-?a|Alleluia|Alêluia|Hallelujah)(?![\p{L}])/giu, 'A lê lui a'],
  [/(?<![\p{L}])(?:A-?men|Amen)(?![\p{L}])/giu, 'A men'],
  [/(?<![\p{L}])(?:Hô-?sa-?na|Hosanna)(?![\p{L}])/giu, 'Hô sa na']
];

function normalizeCatholicVietnameseForTts(rawText = '') {
  let out = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!out) return '';
  for (const [regex, replacement] of CATHOLIC_VI_PHONETIC_RULES) {
    out = out.replace(regex, replacement);
  }
  return out.replace(/\s+/g, ' ').trim();
}

const inflightSyntheses = new Map();
const mp3DurationCache = new Map();
const MAX_DURATION_CACHE_ENTRIES = 2000;

// Persistent L2 disk cache quota (prevents unbounded disk growth from long-term TTS synthesis)
const MAX_TTS_DISK_CACHE_BYTES = 350 * 1024 * 1024; // 350 MB
const MAX_TTS_DISK_FILES = 1500;
let diskWritesSincePrune = 0;
let diskPruneInFlight = false;

// L0 in-process memory LRU cache for active Mass / Confessional MP3 buffers (zero-copy serving for 100+ clients)
const ttsMemoryLru = new Map();
let ttsMemoryLruBytes = 0;
const MAX_TTS_LRU_BYTES = 32 * 1024 * 1024; // 32 MB budget
const MAX_TTS_LRU_ITEMS = 96;

// Tracked filenames present in TTS_CACHE_DIR to avoid synchronous fs.existsSync on the event loop
const knownDiskCacheFiles = new Set();

async function enforceDiskCacheQuota({
  maxBytes = MAX_TTS_DISK_CACHE_BYTES,
  maxFiles = MAX_TTS_DISK_FILES
} = {}) {
  if (diskPruneInFlight) return { prunedFiles: 0 };
  diskPruneInFlight = true;
  let prunedFiles = 0;
  try {
    const names = await fs.promises.readdir(TTS_CACHE_DIR);
    const entries = [];
    for (const fn of names) {
      if (!fn.endsWith('.mp3')) continue;
      const fullPath = path.join(TTS_CACHE_DIR, fn);
      try {
        const st = await fs.promises.stat(fullPath);
        if (st.isFile()) {
          entries.push({ fn, fullPath, size: st.size, mtimeMs: st.mtimeMs });
        }
      } catch (_e) {}
    }

    // Sort newest first so oldest cached MP3 files are evicted when over quota
    entries.sort((a, b) => b.mtimeMs - a.mtimeMs);

    let keptBytes = 0;
    let keptFiles = 0;
    for (const entry of entries) {
      if (keptFiles < maxFiles && keptBytes + entry.size <= maxBytes) {
        keptFiles += 1;
        keptBytes += entry.size;
        knownDiskCacheFiles.add(entry.fn);
      } else {
        knownDiskCacheFiles.delete(entry.fn);
        await fs.promises.unlink(entry.fullPath).catch(() => {});
        prunedFiles += 1;
      }
    }
  } catch (_e) {
  } finally {
    diskPruneInFlight = false;
  }
  return { prunedFiles };
}

function maybeScheduleDiskCachePrune() {
  diskWritesSincePrune += 1;
  if (diskWritesSincePrune >= 20) {
    diskWritesSincePrune = 0;
    enforceDiskCacheQuota().catch(() => {});
  }
}

fs.promises
  .readdir(TTS_CACHE_DIR)
  .then((files) => {
    for (const f of files) {
      if (f.endsWith('.mp3')) knownDiskCacheFiles.add(f);
    }
    if (knownDiskCacheFiles.size > MAX_TTS_DISK_FILES) {
      enforceDiskCacheQuota().catch(() => {});
    }
  })
  .catch(() => {});

function getTtsLru(cachePath) {
  const buf = ttsMemoryLru.get(cachePath);
  if (!buf) return null;
  ttsMemoryLru.delete(cachePath);
  ttsMemoryLru.set(cachePath, buf);
  return buf;
}

function setTtsLru(cachePath, buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 256 || buf.length > 2 * 1024 * 1024) return;
  const prev = ttsMemoryLru.get(cachePath);
  if (prev) {
    ttsMemoryLruBytes -= prev.length;
    ttsMemoryLru.delete(cachePath);
  }
  ttsMemoryLru.set(cachePath, buf);
  ttsMemoryLruBytes += buf.length;
  while (
    (ttsMemoryLruBytes > MAX_TTS_LRU_BYTES || ttsMemoryLru.size > MAX_TTS_LRU_ITEMS) &&
    ttsMemoryLru.size > 1
  ) {
    const oldestKey = ttsMemoryLru.keys().next().value;
    if (oldestKey === undefined) break;
    const evicted = ttsMemoryLru.get(oldestKey);
    ttsMemoryLru.delete(oldestKey);
    if (evicted) ttsMemoryLruBytes = Math.max(0, ttsMemoryLruBytes - evicted.length);
  }
}

function setDurationCache(cachePath, durMs) {
  if (!Number.isFinite(durMs) || durMs <= 0) return;
  if (mp3DurationCache.has(cachePath)) {
    mp3DurationCache.delete(cachePath);
  } else if (mp3DurationCache.size >= MAX_DURATION_CACHE_ENTRIES) {
    const oldestKey = mp3DurationCache.keys().next().value;
    if (oldestKey !== undefined) mp3DurationCache.delete(oldestKey);
  }
  mp3DurationCache.set(cachePath, durMs);
}

function createConcurrencySemaphore(maxConcurrent) {
  let active = 0;
  const waiters = [];
  return async function withPermit(fn) {
    if (active >= maxConcurrent) {
      await new Promise((resolve) => waiters.push(resolve));
    }
    active++;
    try {
      return await fn();
    } finally {
      active--;
      const next = waiters.shift();
      if (next) next();
    }
  };
}

const withSingleVoicePermit = createConcurrencySemaphore(3);
const withChoirVoicePermit = createConcurrencySemaphore(1);
const withFfmpegPermit = createConcurrencySemaphore(2);

const MPEG_V1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MPEG_V2_L3_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const MPEG_SAMPLE_RATES = {
  3: [44100, 48000, 32000, 0], // MPEG v1
  2: [22050, 24000, 16000, 0], // MPEG v2
  0: [11025, 12000, 8000, 0]   // MPEG v2.5
};

/**
 * Computes exact MP3 playback duration in milliseconds directly from MPEG Layer III frames.
 * Zero external spawn overhead (< 0.5ms per buffer), works identically for CBR & VBR MP3s.
 */
function getMp3DurationMs(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return 0;

  let offset = 0;
  // Skip optional ID3v2 header (syncsafe 28-bit integer size + optional 10-byte footer)
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33 && buf.length >= 10) {
    const id3Flags = buf[5];
    const id3Size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + id3Size + (id3Flags & 0x10 ? 10 : 0);
  }

  let totalSec = 0;
  let frameCount = 0;

  while (offset + 4 <= buf.length) {
    // Stop cleanly if we hit an ID3v1 'TAG' trailer at EOF
    if (
      offset + 128 === buf.length &&
      buf[offset] === 0x54 &&
      buf[offset + 1] === 0x41 &&
      buf[offset + 2] === 0x47
    ) {
      break;
    }

    if (buf[offset] === 0xff && (buf[offset + 1] & 0xe0) === 0xe0) {
      const b1 = buf[offset + 1];
      const b2 = buf[offset + 2];
      const verBits = (b1 >> 3) & 0x03;
      const layerBits = (b1 >> 1) & 0x03;
      const brIdx = (b2 >> 4) & 0x0f;
      const srIdx = (b2 >> 2) & 0x03;
      const pad = (b2 >> 1) & 0x01;

      // MPEG Layer III: layerBits === 1, valid version (not reserved 1), valid bitrate & sample rate
      if (verBits !== 1 && layerBits === 1 && brIdx > 0 && brIdx < 15 && srIdx < 3) {
        const sr = MPEG_SAMPLE_RATES[verBits][srIdx];
        const kbps = verBits === 3 ? MPEG_V1_L3_BITRATES[brIdx] : MPEG_V2_L3_BITRATES[brIdx];
        const samplesPerFrame = verBits === 3 ? 1152 : 576;
        const frameLen = Math.floor(((samplesPerFrame / 8) * (kbps * 1000)) / sr) + pad;

        if (frameLen > 20 && offset + frameLen <= buf.length + 4) {
          // On frame 0, confirm next frame sync or EOF so metadata bytes never cause a false lock
          const nextPos = offset + frameLen;
          const validNextSync =
            frameCount > 0 ||
            nextPos + 2 > buf.length ||
            (buf[nextPos] === 0xff && (buf[nextPos + 1] & 0xe0) === 0xe0) ||
            (buf[nextPos] === 0x54 && buf[nextPos + 1] === 0x41 && buf[nextPos + 2] === 0x47);

          if (validNextSync) {
            totalSec += samplesPerFrame / sr;
            frameCount++;
            offset = nextPos;
            continue;
          }
        }
      }
    }
    offset++;
  }

  if (frameCount > 0) {
    return Math.max(250, Math.round(totalSec * 1000));
  }
  // Safe 48kbps fallback if non-standard stream
  return Math.max(400, Math.round((buf.length * 8) / 48));
}

function formatConfessionalTextForSpeech(rawText = '') {
  let s = String(rawText || '');
  if (!s) return '';

  // 1. Strip parenthetical UI timer note & parenthetical Bible verse shorthand like (Ep 4,2), (2 Cr 12,9), (Ge 2,12-13)
  s = s.replace(/\([^)]*Thời gian tối đa mỗi lượt[^)]*\)/gi, ' ');
  s = s.replace(
    /\(\s*(?:[1-3]\s*)?[A-Za-zĐđÀ-ỹ]{1,6}\s+\d+\s*[,:]\s*\d+(?:\s*[-–]\s*\d+)?\s*\)/g,
    ''
  );

  // 2. Smooth section labels & UI-pointing phrases into natural spoken Vietnamese
  s = s.replace(/\(Thánh Phanxicô\)/gi, 'của Thánh Phanxicô');
  s = s.replace(/💡\s*Lời khuyên của Cha\s*:/gi, '');
  s = s.replace(/📖\s*/g, '');
  s = s.replace(/📿\s*Việc đền tội sám hối\s*:/gi, 'Về việc đền tội sám hối,');
  s = s.replace(/\bở khung bên dưới\b/gi, '');
  s = s.replace(/\bngay bên dưới\b/gi, '');
  s = s.replace(/\bbên dưới\b/gi, '');
  s = s.replace(/\b100%/g, 'một trăm phần trăm');
  s = s.replace(/\bđọc\s+1\s+(Kinh|Lời Nguyện)\b/gi, 'đọc một $1');

  // 3. Strip crosses, emojis, markdown asterisks, quotes, and tidy punctuation spacing
  s = s
    .replace(/[†✟✨🙏📿🕯️💛🔒⏳⏱️💡📖🔴🟢•*"]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+([,.;:?!])/g, '$1')
    .replace(/—/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

function normalizeRole(role) {
  const r = String(role || 'announcer').toLowerCase().trim();
  if (
    r === 'priest' ||
    r === 'lector' ||
    r === 'congregation' ||
    r === 'announcer' ||
    r === 'penitent_male' ||
    r === 'penitent_female'
  ) {
    return r;
  }
  return 'announcer';
}

function normalizePriestStyle(style) {
  const s = String(style || 'warm_baritone').toLowerCase().trim();
  return PRIEST_VOICE_STYLES[s] ? s : 'warm_baritone';
}

function buildTtsCacheHash(spokenText, role, priestStyle) {
  const ver = role === 'congregation' ? CONGREGATION_CHOIR_VER : ENGINE_CACHE_VER;
  const effectiveStyle = role === 'priest' ? priestStyle : role === 'congregation' ? 'choir6' : 'std';
  const key = `${ver}|${role}|${effectiveStyle}|${spokenText}`;
  return crypto.createHash('sha1').update(key, 'utf8').digest('hex');
}

function buildCacheFilePath(spokenText, role, priestStyle) {
  const hash = buildTtsCacheHash(spokenText, role, priestStyle);
  return path.join(TTS_CACHE_DIR, `${role}_${hash}.mp3`);
}

function buildRedisTtsKey(spokenText, role, priestStyle) {
  const hash = buildTtsCacheHash(spokenText, role, priestStyle);
  return `tts:mp3:${role}:${hash}`;
}

function getTtsRequestMeta({ text, role = 'announcer', priestStyle = 'warm_baritone' } = {}) {
  const rawClean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2600);
  const spokenText = normalizeCatholicVietnameseForTts(rawClean);
  if (!spokenText) return null;
  const normRole = normalizeRole(role);
  const normStyle = normalizePriestStyle(priestStyle);
  const hash = buildTtsCacheHash(spokenText, normRole, normStyle);
  const fileName = `${normRole}_${hash}.mp3`;
  return {
    spokenText,
    normRole,
    normStyle,
    hash,
    etag: `"${normRole}-${hash}"`,
    fileName,
    cachePath: path.join(TTS_CACHE_DIR, fileName),
    redisTtsKey: `tts:mp3:${normRole}:${hash}`
  };
}

async function generateNaturalEdgeResult(text, voice, options = {}) {
  const tts = new EdgeTTS();
  let timer = null;
  try {
    const res = await Promise.race([
      tts.generate(text, voice, options),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('EDGE_TTS_TIMEOUT')), 16000);
        if (typeof timer.unref === 'function') timer.unref();
      })
    ]);
    if (!res || !Buffer.isBuffer(res.audio) || res.audio.length < 256) {
      throw new Error('Empty EdgeTTS audio buffer');
    }
    return res;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateNaturalEdgeMp3(text, voice, options = {}) {
  const res = await generateNaturalEdgeResult(text, voice, options);
  return res.audio;
}

function runFfmpeg(args) {
  return withFfmpegPermit(
    () =>
      new Promise((resolve, reject) => {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), 15000);
        if (typeof timer.unref === 'function') timer.unref();
        execFile(
          'ffmpeg',
          args,
          {
            timeout: 15000,
            killSignal: 'SIGKILL',
            signal: ac.signal,
            maxBuffer: 20 * 1024 * 1024
          },
          (err, stdout, stderr) => {
            clearTimeout(timer);
            if (err) {
              return reject(new Error(stderr || err.message));
            }
            resolve({ stdout, stderr });
          }
        );
      })
  );
}

function getEdgeSpeechBounds(res) {
  const wb = Array.isArray(res.wordBoundaries) ? res.wordBoundaries : [];
  if (wb.length === 0) {
    return { firstSec: 0.04, lastEndSec: Math.max(0.4, Number(res.duration) || 1.0) };
  }
  const firstSec = Math.max(0, (wb[0].offset || 0) / 1e7);
  const last = wb[wb.length - 1];
  const lastEndSec = Math.max(firstSec + 0.18, ((last.offset || 0) + (last.duration || 0)) / 1e7);
  return { firstSec, lastEndSec };
}

// Group short exclamations (e.g. "Thánh! Thánh! Thánh!") together while splitting sentences cleanly
// so all 6 voices take communal breaths together and never drift out of sync across long prayers.
function splitIntoCongregationPhrases(spokenText) {
  const rawParts = String(spokenText || '')
    .split(/(?<=[.?!;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawParts.length <= 1) return rawParts.length ? rawParts : [spokenText];

  const phrases = [];
  let acc = '';
  for (const part of rawParts) {
    if (!acc) {
      acc = part;
      continue;
    }
    if (acc.length < 18 || part.length < 14) {
      acc = `${acc} ${part}`;
    } else {
      phrases.push(acc);
      acc = part;
    }
  }
  if (acc) phrases.push(acc);
  return phrases;
}

async function synthesizeCongregationPhraseWav(phraseText, tmpDir, phraseIdx) {
  const takes = await Promise.all(
    CONGREGATION_CHOIR_VOICES.map(async (cfg, vIdx) => {
      const res = await generateNaturalEdgeResult(phraseText, cfg.voice, {
        rate: cfg.rate,
        pitch: cfg.pitch
      });
      const file = path.join(tmpDir, `p${phraseIdx}_v${vIdx}.mp3`);
      await fs.promises.writeFile(file, res.audio);
      return { cfg, file, bounds: getEdgeSpeechBounds(res) };
    })
  );

  const leadSpan = Math.max(0.20, takes[0].bounds.lastEndSec - takes[0].bounds.firstSec);
  const inputs = [];
  const filterParts = [];
  const mixLabels = [];

  takes.forEach((take, idx) => {
    inputs.push('-i', take.file);
    const trimStart = Math.max(0, take.bounds.firstSec - 0.035);
    const trimEnd = take.bounds.lastEndSec + 0.24;
    const span = Math.max(0.20, take.bounds.lastEndSec - take.bounds.firstSec);
    const tempo = Math.max(0.88, Math.min(1.14, span / leadSpan));
    const d = take.cfg.delayMs;
    const gL = take.cfg.gainL.toFixed(3);
    const gR = take.cfg.gainR.toFixed(3);

    const chain = [
      `[${idx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=mono`,
      `atrim=start=${trimStart.toFixed(3)}:end=${trimEnd.toFixed(3)}`,
      `asetpts=PTS-STARTPTS`,
      Math.abs(tempo - 1) > 0.012 ? `atempo=${tempo.toFixed(4)}` : null,
      d > 0 ? `adelay=${d}` : null,
      `pan=stereo|c0=${gL}*c0|c1=${gR}*c0[v${idx}]`
    ]
      .filter(Boolean)
      .join(',');

    filterParts.push(chain);
    mixLabels.push(`[v${idx}]`);
  });

  const outWav = path.join(tmpDir, `phrase_${phraseIdx}.wav`);
  filterParts.push(
    `${mixLabels.join('')}amix=inputs=${takes.length}:duration=longest:dropout_transition=0:normalize=0,highpass=f=80,lowpass=f=13500,afade=t=in:st=0:d=0.015[outa]`
  );

  await runFfmpeg([
    '-y',
    ...inputs,
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[outa]',
    '-ar',
    '44100',
    '-ac',
    '2',
    outWav
  ]);

  return outWav;
}

async function synthesizeMultiVoiceCongregationMp3(spokenText) {
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'nha_tho_choir_'));
  try {
    const phrases = splitIntoCongregationPhrases(spokenText);
    const wavs = new Array(phrases.length);

    // Process up to 2 phrases concurrently so long prayers synthesize quickly without spiking CPU
    for (let i = 0; i < phrases.length; i += 2) {
      const batch = [
        synthesizeCongregationPhraseWav(phrases[i], tmpDir, i).then((w) => {
          wavs[i] = w;
        })
      ];
      if (i + 1 < phrases.length) {
        batch.push(
          synthesizeCongregationPhraseWav(phrases[i + 1], tmpDir, i + 1).then((w) => {
            wavs[i + 1] = w;
          })
        );
      }
      await Promise.all(batch);
    }

    const inputs = [];
    const concatLabels = [];
    const filterParts = [];

    wavs.forEach((w, idx) => {
      inputs.push('-i', w);
      if (idx < wavs.length - 1) {
        filterParts.push(`[${idx}:a]apad=pad_dur=0.18[s${idx}]`);
        concatLabels.push(`[s${idx}]`);
      } else {
        concatLabels.push(`[${idx}:a]`);
      }
    });

    const outMp3 = path.join(tmpDir, 'congregation_final.mp3');
    const postFilter =
      wavs.length > 1
        ? `${concatLabels.join('')}concat=n=${wavs.length}:v=0:a=1,volume=1.18,alimiter=limit=0.90:attack=5:release=60:level=false[final]`
        : `[0:a]volume=1.18,alimiter=limit=0.90:attack=5:release=60:level=false[final]`;
    filterParts.push(postFilter);

    await runFfmpeg([
      '-y',
      ...inputs,
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[final]',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      outMp3
    ]);

    return await fs.promises.readFile(outMp3);
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

function splitTextIntoChunks(text, maxLen = 165) {
  const sentences = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.?!;:])\s+/);

  const chunks = [];
  let current = '';

  for (const s of sentences) {
    if (!s) continue;
    if ((current + ' ' + s).trim().length <= maxLen) {
      current = (current + ' ' + s).trim();
    } else {
      if (current) chunks.push(current);
      if (s.length <= maxLen) {
        current = s;
      } else {
        const words = s.split(' ');
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length <= maxLen) {
            sub = (sub + ' ' + w).trim();
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        current = sub;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

async function synthesizeGoogleChunkedFallback(text) {
  const chunks = splitTextIntoChunks(text, 165);
  const buffers = [];
  for (const chunk of chunks) {
    const url =
      'https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=' +
      encodeURIComponent(chunk);
    const resp = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!resp.ok) {
      throw new Error(`Fallback TTS HTTP ${resp.status}`);
    }
    buffers.push(Buffer.from(await resp.arrayBuffer()));
  }
  return Buffer.concat(buffers);
}

async function synthesizeTtsBuffer({ text, role = 'announcer', priestStyle = 'warm_baritone' } = {}) {
  const meta = getTtsRequestMeta({ text, role, priestStyle });
  if (!meta) {
    throw new Error('Missing text');
  }

  const { spokenText, normRole, normStyle, fileName, cachePath, redisTtsKey } = meta;

  // L0 Cache: Zero-copy in-process memory LRU (serves 100+ Mass step clients in <0.05ms with 0 Redis/Disk I/O)
  const memHit = getTtsLru(cachePath);
  if (memHit) {
    if (!mp3DurationCache.has(cachePath)) {
      setDurationCache(cachePath, getMp3DurationMs(memHit));
    }
    return memHit;
  }

  // Singleflight BEFORE Redis/disk reads so concurrent cache-miss bursts share 1 async lookup/synthesis
  if (inflightSyntheses.has(cachePath)) {
    return inflightSyntheses.get(cachePath);
  }

  const job = (async () => {
    try {
      // L1 Cache: Redis in-memory binary MP3 buffer
      const redisHit = await cacheGetBuffer(redisTtsKey);
      if (Buffer.isBuffer(redisHit) && redisHit.length > 512) {
        knownDiskCacheFiles.add(fileName);
        setTtsLru(cachePath, redisHit);
        if (!mp3DurationCache.has(cachePath)) {
          setDurationCache(cachePath, getMp3DurationMs(redisHit));
        }
        return redisHit;
      }

      // L2 Cache: Persistent disk MP3 file (async read, auto-warms L0 RAM + Redis L1 on hit)
      try {
        const stat = await fs.promises.stat(cachePath);
        if (stat.size > 512) {
          const diskBuf = await fs.promises.readFile(cachePath);
          knownDiskCacheFiles.add(fileName);
          setTtsLru(cachePath, diskBuf);
          if (!mp3DurationCache.has(cachePath)) {
            setDurationCache(cachePath, getMp3DurationMs(diskBuf));
          }
          cacheSetBuffer(redisTtsKey, diskBuf, 86400).catch(() => {});
          return diskBuf;
        }
      } catch (_e) {}

      let mp3Buf;
      if (normRole === 'congregation') {
        // 3. Cộng Đoàn Giáo Dân đồng thanh nhiều giọng (6 giọng Nam & Nữ nhiều lứa tuổi căn nhịp tự nhiên)
        mp3Buf = await withChoirVoicePermit(async () => {
          try {
            return await synthesizeMultiVoiceCongregationMp3(spokenText);
          } catch (_choirErr) {
            return await generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
              rate: '-5%',
              pitch: '+0Hz'
            });
          }
        });
      } else {
        mp3Buf = await withSingleVoicePermit(async () => {
          if (normRole === 'priest') {
            // 1. Cha Chủ Tế: Trầm ấm, trang nghiêm
            const preset = PRIEST_VOICE_STYLES[normStyle];
            return await generateNaturalEdgeMp3(spokenText, preset.voice, {
              rate: preset.rate,
              pitch: preset.pitch
            });
          }
          if (normRole === 'lector') {
            // 2. Người Phục Vụ (Nam thanh niên đọc Bài Đọc I & Lời Cầu Nguyện Tín Hữu)
            return await generateNaturalEdgeMp3(spokenText, 'vi-VN-NamMinhNeural', {
              rate: '-1%',
              pitch: '+4Hz'
            });
          }
          if (normRole === 'penitent_male') {
            // 2b. Giáo dân Nam đọc Kinh Sám Hối riêng tư trong Bục Xưng Tội
            return await generateNaturalEdgeMp3(spokenText, 'vi-VN-NamMinhNeural', {
              rate: '-4%',
              pitch: '+3Hz'
            });
          }
          if (normRole === 'penitent_female') {
            // 2c. Giáo dân Nữ đọc Kinh Sám Hối riêng tư trong Bục Xưng Tội
            return await generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
              rate: '-5%',
              pitch: '+0Hz'
            });
          }
          // 4. Thông báo ngoài giờ lễ
          return await generateNaturalEdgeMp3(spokenText, 'vi-VN-HoaiMyNeural', {
            rate: '-2%',
            pitch: '+1Hz'
          });
        });
      }

      setDurationCache(cachePath, getMp3DurationMs(mp3Buf));
      setTtsLru(cachePath, mp3Buf);
      knownDiskCacheFiles.add(fileName);
      await fs.promises.writeFile(cachePath, mp3Buf).catch(() => {});
      maybeScheduleDiskCachePrune();
      await cacheSetBuffer(redisTtsKey, mp3Buf, 86400);
      return mp3Buf;
    } catch (_edgeErr) {
      const fbBuf = await withSingleVoicePermit(() => synthesizeGoogleChunkedFallback(spokenText));
      if (Buffer.isBuffer(fbBuf) && fbBuf.length > 512) {
        setDurationCache(cachePath, getMp3DurationMs(fbBuf));
        setTtsLru(cachePath, fbBuf);
        knownDiskCacheFiles.add(fileName);
        await fs.promises.writeFile(cachePath, fbBuf).catch(() => {});
        maybeScheduleDiskCachePrune();
        await cacheSetBuffer(redisTtsKey, fbBuf, 7200).catch(() => {});
      }
      return fbBuf;
    } finally {
      inflightSyntheses.delete(cachePath);
    }
  })();

  inflightSyntheses.set(cachePath, job);
  return job;
}

function normalizeDialogueTurnsList(turns = []) {
  if (!Array.isArray(turns) || turns.length === 0) return [];
  const list = [];
  for (const raw of turns) {
    if (!raw) continue;
    const role = typeof raw === 'string' ? 'priest' : normalizeRole(raw.role || 'priest');
    const text = typeof raw === 'string' ? raw.trim() : String(raw.text || '').trim();
    const spokenText = normalizeCatholicVietnameseForTts(text);
    if (spokenText) {
      list.push({ role, text, spokenText });
    }
  }
  return list;
}

function computeDialoguePlaybackTimelineMs(
  turnDurationsMs,
  validTurns,
  { postHymnDelayMs = 450, tailPauseMs = 1550, perTurnOverheadMs = 55 } = {}
) {
  // Mirrors public/js/audio.js runLiturgicalDialogueSequence millisecond-for-millisecond:
  // initialWait + sum(mp3Duration + browser decode/play overhead) + sum(interTurnPause 360/480ms) + reverent tail
  const initialWaitMs = Math.max(250, Number(postHymnDelayMs) || 450);
  let totalMs = initialWaitMs;

  for (let i = 0; i < validTurns.length; i++) {
    totalMs += (Number(turnDurationsMs[i]) || 0) + perTurnOverheadMs;
    if (i < validTurns.length - 1) {
      const pauseMs = validTurns[i + 1].role !== validTurns[i].role ? 360 : 480;
      totalMs += pauseMs;
    }
  }

  totalMs += Math.max(600, Number(tailPauseMs) || 1550);
  return Math.max(5500, Math.round(totalMs));
}

function getCachedTurnDurationMs({ spokenText, role, priestStyle }) {
  const cachePath = buildCacheFilePath(spokenText, role, priestStyle);
  if (mp3DurationCache.has(cachePath)) {
    const dur = mp3DurationCache.get(cachePath);
    mp3DurationCache.delete(cachePath);
    mp3DurationCache.set(cachePath, dur);
    return dur;
  }
  const memBuf = ttsMemoryLru.get(cachePath);
  if (memBuf) {
    const durMs = getMp3DurationMs(memBuf);
    setDurationCache(cachePath, durMs);
    return durMs;
  }
  return null;
}

/**
 * Synchronously returns the exact total step playback duration in ms if all dialogue turns
 * are already cached in memory or on disk; otherwise returns null.
 */
function getCachedDialogueDurationMs(
  turns = [],
  { priestStyle = 'warm_baritone', postHymnDelayMs = 450, tailPauseMs = 1550 } = {}
) {
  const validTurns = normalizeDialogueTurnsList(turns);
  if (validTurns.length === 0) return null;
  const normStyle = normalizePriestStyle(priestStyle);
  const turnDurationsMs = [];

  for (const t of validTurns) {
    const durMs = getCachedTurnDurationMs({
      spokenText: t.spokenText,
      role: t.role,
      priestStyle: normStyle
    });
    if (!Number.isFinite(durMs) || durMs <= 0) {
      return null;
    }
    turnDurationsMs.push(durMs);
  }

  return computeDialoguePlaybackTimelineMs(turnDurationsMs, validTurns, {
    postHymnDelayMs,
    tailPauseMs
  });
}

/**
 * Ensures all turns of an active step are synthesized & cached immediately (warming Redis L1 + Disk L2
 * ahead of client /api/tts fetches) and resolves to the exact total step playback duration in ms.
 */
async function measureDialogueDurationMs(
  turns = [],
  { priestStyle = 'warm_baritone', postHymnDelayMs = 450, tailPauseMs = 1550 } = {}
) {
  const validTurns = normalizeDialogueTurnsList(turns);
  if (validTurns.length === 0) return null;
  const normStyle = normalizePriestStyle(priestStyle);
  const turnDurationsMs = new Array(validTurns.length).fill(0);

  // Process up to 2 turns concurrently so cold-step measurement finishes 2x faster
  for (let i = 0; i < validTurns.length; i += 2) {
    const jobs = [];
    for (let j = i; j < Math.min(validTurns.length, i + 2); j++) {
      const t = validTurns[j];
      const cachedDur = getCachedTurnDurationMs({
        spokenText: t.spokenText,
        role: t.role,
        priestStyle: normStyle
      });
      if (Number.isFinite(cachedDur) && cachedDur > 0) {
        turnDurationsMs[j] = cachedDur;
      } else {
        jobs.push(
          synthesizeTtsBuffer({
            text: t.spokenText,
            role: t.role,
            priestStyle: normStyle
          }).then((buf) => {
            turnDurationsMs[j] = getMp3DurationMs(buf);
          })
        );
      }
    }
    if (jobs.length > 0) {
      await Promise.all(jobs);
    }
  }

  return computeDialoguePlaybackTimelineMs(turnDurationsMs, validTurns, {
    postHymnDelayMs,
    tailPauseMs
  });
}

// Background pre-warmer (throttled & deduplicated so live requests remain instant)
let prewarmQueue = [];
const prewarmQueuedPaths = new Set();
let activePrewarmWorkers = 0;
let prewarmStopped = false;
let bootPrewarmTimer = null;
const MAX_PREWARM_QUEUE_SIZE = 250;

function stopPrewarmQueue() {
  prewarmStopped = true;
  if (bootPrewarmTimer) {
    clearTimeout(bootPrewarmTimer);
    bootPrewarmTimer = null;
  }
  prewarmQueue = [];
  prewarmQueuedPaths.clear();
}

function pumpPrewarmQueue() {
  if (prewarmStopped || process.env.TTS_PREWARM_ENABLED === '0') return;
  while (activePrewarmWorkers < 1 && prewarmQueue.length > 0) {
    const item = prewarmQueue.shift();
    if (item && item.cachePath) {
      prewarmQueuedPaths.delete(item.cachePath);
    }
    activePrewarmWorkers++;
    synthesizeTtsBuffer(item)
      .catch(() => {})
      .finally(() => {
        activePrewarmWorkers--;
        pumpPrewarmQueue();
      });
  }
}

function prewarmDialogueTurns(turns = [], priestStyle = 'warm_baritone', { urgent = true } = {}) {
  if (prewarmStopped || process.env.TTS_PREWARM_ENABLED === '0') return;
  if (!Array.isArray(turns) || turns.length === 0) return;
  const normStyle = normalizePriestStyle(priestStyle);
  const newItems = [];
  for (const turn of turns) {
    if (!turn || !turn.text) continue;
    const role = normalizeRole(turn.role);
    const spokenText = normalizeCatholicVietnameseForTts(turn.text);
    if (!spokenText) continue;
    const cachePath = buildCacheFilePath(spokenText, role, normStyle);
    const fileName = path.basename(cachePath);
    if (
      ttsMemoryLru.has(cachePath) ||
      (knownDiskCacheFiles.has(fileName) && mp3DurationCache.has(cachePath)) ||
      prewarmQueuedPaths.has(cachePath) ||
      inflightSyntheses.has(cachePath)
    ) {
      continue;
    }
    prewarmQueuedPaths.add(cachePath);
    newItems.push({ text: spokenText, role, priestStyle: normStyle, cachePath });
  }
  if (newItems.length === 0) return;

  if (urgent) {
    // Prepend active Mass turns ahead of idle boot prewarm items
    prewarmQueue = [...newItems, ...prewarmQueue];
  } else {
    prewarmQueue.push(...newItems);
  }
  while (prewarmQueue.length > MAX_PREWARM_QUEUE_SIZE) {
    const dropped = prewarmQueue.pop();
    if (dropped && dropped.cachePath) prewarmQueuedPaths.delete(dropped.cachePath);
  }
  pumpPrewarmQueue();
}

// Pre-warm all recurring Catholic congregation responses & communal prayers in background on boot
const CORE_CONGREGATION_TEXTS = [
  'Amen.',
  'Và ở cùng Cha.',
  'Tạ ơn Chúa.',
  'Lạy Chúa, vinh danh Chúa.',
  'Lạy Chúa Kitô, ngợi khen Chúa.',
  'Xin Chúa nhậm lời chúng con.',
  'Chúng con đang hướng về Chúa.',
  'Amen. Xin Chúa thương xót chúng con. Xin Chúa Kitô thương xót chúng con.',
  'Tôi thú nhận cùng Thiên Chúa toàn năng, và cùng anh chị em: tôi đã phạm tội nhiều trong tư tưởng, lời nói, việc làm, và những điều thiếu sót; lỗi tại tôi, lỗi tại tôi, lỗi tại tôi mọi đàng. Vì vậy tôi xin Đức Bà Maria trọn đời đồng trinh, các thiên thần, các thánh, và anh chị em, khẩn cầu cho tôi trước tòa Thiên Chúa, Chúa chúng ta.',
  'Và bình an dưới thế cho người thiện tâm. Chúng con ca ngợi Chúa, chúng con chúc tụng Chúa, chúng con thờ lạy Chúa, chúng con tôn vinh Chúa, chúng con cảm tạ Chúa vì vinh quang cao cả Chúa. Lạy Chúa là Thiên Chúa, là Vua trên trời, là Chúa Cha toàn năng. Chỉ có Chúa là Đấng Thánh, chỉ có Chúa là Chúa, cùng Đức Chúa Thánh Thần trong vinh quang Đức Chúa Cha. Amen.',
  'Thật là chính đáng. Thánh! Thánh! Thánh! Chúa là Thiên Chúa các đạo binh. Trời đất đầy vinh quang Chúa. Hoan hô Chúa trên các tầng trời! Chúc tụng Đấng ngự đến nhân danh Chúa. Hoan hô Chúa trên các tầng trời!',
  'Lạy Chúa, chúng con loan truyền Chúa chịu chết, và tuyên xưng Chúa sống lại, cho tới khi Chúa đến.',
  'Lạy Cha chúng con ở trên trời, chúng con nguyện danh Cha cả sáng, Nước Cha trị đến, ý Cha thể hiện dưới đất cũng như trên trời. Xin Cha cho chúng con hôm nay lương thực hằng ngày, và tha nợ chúng con, như chúng con cũng tha kẻ có nợ chúng con. Xin chớ để chúng con sa chước cám dỗ, nhưng cứu chúng con cho khỏi sự dữ.',
  'Và ở cùng Cha. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin thương xót chúng con. Lạy Chiên Thiên Chúa, Đấng xóa tội trần gian, xin ban bình an cho chúng con.',
  'Lạy Chúa, con chẳng đáng Chúa ngự vào nhà con, nhưng xin Chúa phán một lời, thì linh hồn con sẽ lành mạnh. Lạy Đức Chúa Giê su, con tin thật Chúa ngự trong Phép Mình Thánh. Con kính mến Chúa trên hết mọi sự, cùng ước ao chịu lấy Chúa trong linh hồn con. Xin Chúa hãy ngự vào linh hồn con cách thiêng liêng, xin chớ để con lìa bỏ Chúa bao giờ. Amen.',
  'Chúng con cám ơn Đức Chúa Trời là Chúa lòng lành vô cùng, chẳng bỏ chúng con, mà lại sinh ra chúng con, cho chúng con được làm người, cùng hằng gìn giữ chúng con, và ban ơn cho chúng con được sốt sắng hiệp dâng Thánh Lễ hôm nay. Chúng con trông cậy rất thánh Đức Mẹ Chúa Trời, xin chớ chê chớ bỏ lời chúng con nguyện trong cơn gian nan thiếu thốn, Đức Nữ Đồng Trinh hiển vinh sáng láng. Hằng chữa chúng con cho khỏi mọi sự dữ. Amen.',
  'Lạy Rất Thánh Trái Tim Đức Chúa Giê su, thương xót chúng con. Lạy Trái Tim cực thanh cực tịnh Rất Thánh Đức Bà Maria, cầu cho chúng con. Lạy Ông Thánh Giuse là bạn thanh sạch Đức Bà Maria trọn đời đồng trinh, cầu cho chúng con. Nhân danh Cha, và Con, và Thánh Thần. Amen.'
];

if (process.env.TTS_PREWARM_ENABLED !== '0') {
  bootPrewarmTimer = setTimeout(() => {
    bootPrewarmTimer = null;
    prewarmDialogueTurns(
      CORE_CONGREGATION_TEXTS.map((text) => ({ role: 'congregation', text })),
      'warm_baritone',
      { urgent: false }
    );
  }, 2000);
  if (typeof bootPrewarmTimer.unref === 'function') {
    bootPrewarmTimer.unref();
  }
}

module.exports = {
  TTS_CACHE_DIR,
  PRIEST_VOICE_STYLES,
  CORE_CONGREGATION_TEXTS,
  createConcurrencySemaphore,
  enforceDiskCacheQuota,
  normalizeCatholicVietnameseForTts,
  formatConfessionalTextForSpeech,
  normalizeRole,
  normalizePriestStyle,
  getTtsRequestMeta,
  getMp3DurationMs,
  synthesizeTtsBuffer,
  getCachedDialogueDurationMs,
  measureDialogueDurationMs,
  prewarmDialogueTurns,
  stopPrewarmQueue
};
