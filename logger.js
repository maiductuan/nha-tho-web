const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { DATA_DIR } = require('./db');

const LOGS_DIR = path.join(DATA_DIR, 'logs');
const SERVER_LOG_FILE = path.join(LOGS_DIR, 'server.jsonl');
const ANOMALY_LOG_FILE = path.join(LOGS_DIR, 'anomalies.jsonl');

const MAX_LOG_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per log file before rotation
const MAX_RECENT_LOGS = 500;
const MAX_RECENT_ANOMALIES = 300;
const MAX_SIGNAL_ACTORS = 4000;

const SUSPICIOUS_SCANNER_PATH_RE =
  /(?:^|\/)(?:\.env|\.git|\.aws|\.ssh|wp-admin|wp-login\.php|wp-content|xmlrpc\.php|phpmyadmin|pma|adminer|actuator|cgi-bin|vendor\/phpunit|boaform|HNAP1|solr|Autodiscover|ecp\/Current|_ignition|console|debug\/default)(?:\/|$|\?)/i;

const recentLogs = [];
const recentAnomalies = [];
const signalWindows = new Map();
const anomalyDedupMap = new Map();

let registeredIo = null;
let lastEventLoopLagMs = 0;
let runtimeMonitorTimer = null;
let logSeqCounter = Date.now();

function ensureLogsDir() {
  try {
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }
  } catch (_e) {}
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function maskIpForDisplay(rawIp) {
  const ip = String(rawIp || '').trim();
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return '127.0.0.1';
  const v4 = ip.replace(/^::ffff:/i, '');
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(v4)) {
    return v4;
  }
  return ip.slice(0, 45);
}

function getRequestClientIp(req) {
  if (process.env.TRUST_PROXY === '1' && req && req.headers) {
    if (req.headers['cf-connecting-ip']) {
      return maskIpForDisplay(String(req.headers['cf-connecting-ip']).split(',')[0].trim());
    }
    if (req.headers['x-forwarded-for']) {
      return maskIpForDisplay(String(req.headers['x-forwarded-for']).split(',')[0].trim());
    }
  }
  return maskIpForDisplay((req && req.socket && req.socket.remoteAddress) || 'unknown');
}

function getSocketClientIp(socket) {
  if (
    process.env.TRUST_PROXY === '1' &&
    socket &&
    socket.handshake &&
    socket.handshake.headers
  ) {
    if (socket.handshake.headers['cf-connecting-ip']) {
      return maskIpForDisplay(
        String(socket.handshake.headers['cf-connecting-ip']).split(',')[0].trim()
      );
    }
    if (socket.handshake.headers['x-forwarded-for']) {
      return maskIpForDisplay(
        String(socket.handshake.headers['x-forwarded-for']).split(',')[0].trim()
      );
    }
  }
  return maskIpForDisplay(
    (socket && socket.handshake && socket.handshake.address) || 'unknown'
  );
}

function rotateFileIfNeededSync(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const st = fs.statSync(filePath);
    if (st.size >= MAX_LOG_FILE_BYTES) {
      const backupPath = `${filePath}.1`;
      try {
        if (fs.existsSync(backupPath)) fs.unlinkSync(backupPath);
      } catch (_e) {}
      fs.renameSync(filePath, backupPath);
    }
  } catch (_e) {}
}

function appendJsonLine(filePath, entry) {
  try {
    ensureLogsDir();
    rotateFileIfNeededSync(filePath);
    fs.appendFile(filePath, `${JSON.stringify(entry)}\n`, 'utf8', () => {});
  } catch (_e) {}
}

function loadTailJsonLinesSync(filePath, maxItems) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/).filter(Boolean);
    const slice = lines.slice(-maxItems);
    const parsed = [];
    for (const line of slice) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') parsed.push(obj);
      } catch (_e) {}
    }
    return parsed;
  } catch (_e) {
    return [];
  }
}

function hydrateRecentLogsFromDisk() {
  ensureLogsDir();
  const loadedLogs = loadTailJsonLinesSync(SERVER_LOG_FILE, MAX_RECENT_LOGS);
  recentLogs.splice(0, recentLogs.length, ...loadedLogs.reverse());
  const loadedAnomalies = loadTailJsonLinesSync(ANOMALY_LOG_FILE, MAX_RECENT_ANOMALIES);
  recentAnomalies.splice(0, recentAnomalies.length, ...loadedAnomalies.reverse());
}

hydrateRecentLogsFromDisk();

function pushRingBuffer(arr, item, maxLen) {
  arr.unshift(item);
  if (arr.length > maxLen) {
    arr.length = maxLen;
  }
}

function sanitizeMeta(meta = {}) {
  if (!meta || typeof meta !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(meta)) {
    if (/password|secret|token|cookie|authorization|confession/i.test(k)) {
      continue;
    }
    if (v === undefined) continue;
    if (typeof v === 'string') {
      clean[k] = v.slice(0, 300);
    } else if (typeof v === 'number' || typeof v === 'boolean' || v === null) {
      clean[k] = v;
    } else {
      try {
        clean[k] = JSON.stringify(v).slice(0, 300);
      } catch (_e) {}
    }
  }
  return clean;
}

function logServerEvent({
  level = 'INFO',
  category = 'system',
  event = 'server_event',
  message = '',
  ip = '',
  actor = '',
  statusCode = null,
  meta = {}
} = {}) {
  const now = Date.now();
  const entry = {
    id: ++logSeqCounter,
    ts: now,
    isoTime: new Date(now).toISOString(),
    level: String(level || 'INFO').toUpperCase(),
    category: String(category || 'system'),
    event: String(event || 'server_event'),
    message: String(message || '').slice(0, 500),
    ip: ip ? maskIpForDisplay(ip) : '',
    actor: String(actor || '').slice(0, 80),
    statusCode: Number.isFinite(Number(statusCode)) ? Number(statusCode) : null,
    meta: sanitizeMeta(meta)
  };

  pushRingBuffer(recentLogs, entry, MAX_RECENT_LOGS);
  appendJsonLine(SERVER_LOG_FILE, entry);

  if (process.env.SILENT_SERVER_LOGS !== '1') {
    const icon =
      entry.level === 'CRITICAL'
        ? '≡ƒÜ¿'
        : entry.level === 'ERROR'
          ? 'Γ¥î'
          : entry.level === 'WARN'
            ? 'ΓÜá∩╕Å'
            : '≡ƒô¥';
    const ipTag = entry.ip ? ` [ip=${entry.ip}]` : '';
    const actorTag = entry.actor ? ` [actor=${entry.actor}]` : '';
    console.log(
      ` ${icon} [${entry.isoTime}] [${entry.level}:${entry.category}:${entry.event}]${ipTag}${actorTag} ${entry.message}`
    );
  }

  return entry;
}

function postJsonOverHttp(urlString, payloadObj, timeoutMs = 4500) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlString);
      const bodyBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Content-Length': bodyBuf.length
          },
          timeout: timeoutMs
        },
        (res) => {
          res.resume();
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, statusCode: res.statusCode });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, error: 'timeout' });
      });
      req.on('error', (err) => {
        resolve({ ok: false, error: err.message || String(err) });
      });
      req.write(bodyBuf);
      req.end();
    } catch (err) {
      resolve({ ok: false, error: err.message || String(err) });
    }
  });
}

async function dispatchExternalAnomalyAlert(anomaly, { force = false } = {}) {
  const webhookUrl = String(process.env.ALERT_WEBHOOK_URL || '').trim();
  const tgToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!webhookUrl && (!tgToken || !tgChatId)) {
    return { configured: false, sent: false };
  }

  const dedupKey = `${anomaly.ruleId}:${anomaly.ip || anomaly.actor || 'global'}`;
  const now = Date.now();
  if (!force) {
    const prevSentAt = anomalyDedupMap.get(dedupKey) || 0;
    if (now - prevSentAt < 180 * 1000) {
      return { configured: true, sent: false, deduplicated: true };
    }
  }
  anomalyDedupMap.set(dedupKey, now);
  if (anomalyDedupMap.size > 1000) {
    const oldest = anomalyDedupMap.keys().next().value;
    if (oldest !== undefined) anomalyDedupMap.delete(oldest);
  }

  const domain = String(process.env.DOMAIN_NAME || 'nhatho.io.vn').trim();
  const icon = anomaly.severity === 'CRITICAL' ? '≡ƒÜ¿' : 'ΓÜá∩╕Å';
  const textSummary = [
    `${icon} [${anomaly.severity}] Cß║óNH B├üO Bß║ñT TH╞»ß╗£NG ΓÇö ${domain}`,
    `ΓÇó M├ú quy tß║»c: ${anomaly.ruleId}`,
    `ΓÇó Nß╗Öi dung: ${anomaly.title}`,
    `ΓÇó Chi tiß║┐t: ${anomaly.message}`,
    anomaly.ip ? `ΓÇó IP: ${anomaly.ip}` : null,
    anomaly.actor ? `ΓÇó ─Éß╗æi t╞░ß╗úng: ${anomaly.actor}` : null,
    `ΓÇó Thß╗¥i gian: ${new Date(anomaly.ts).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`
  ]
    .filter(Boolean)
    .join('\n');

  const results = [];
  if (webhookUrl) {
    results.push(
      await postJsonOverHttp(webhookUrl, {
        content: textSummary,
        text: textSummary,
        anomaly
      })
    );
  }
  if (tgToken && tgChatId) {
    const tgUrl = `https://api.telegram.org/bot${encodeURIComponent(tgToken)}/sendMessage`;
    results.push(
      await postJsonOverHttp(tgUrl, {
        chat_id: tgChatId,
        text: textSummary
      })
    );
  }

  return {
    configured: true,
    sent: results.some((r) => r && r.ok),
    results
  };
}

function triggerAnomaly({
  severity = 'WARN',
  ruleId = 'ANOMALY_DETECTED',
  title = 'Ph├ít hiß╗çn h├ánh vi bß║Ñt th╞░ß╗¥ng',
  message = '',
  ip = '',
  actor = '',
  count = 1,
  meta = {},
  forceExternalAlert = false
} = {}) {
  const now = Date.now();
  const dedupKey = `${ruleId}:${ip || actor || 'global'}`;
  const prevAnomalyAt = anomalyDedupMap.get(`local:${dedupKey}`) || 0;
  // Throttle identical anomaly emissions from same IP/actor to once per 30 seconds in log stream
  if (!forceExternalAlert && now - prevAnomalyAt < 30 * 1000) {
    return null;
  }
  anomalyDedupMap.set(`local:${dedupKey}`, now);

  const anomaly = {
    id: ++logSeqCounter,
    ts: now,
    isoTime: new Date(now).toISOString(),
    severity: severity === 'CRITICAL' ? 'CRITICAL' : 'WARN',
    ruleId: String(ruleId || 'ANOMALY_DETECTED'),
    title: String(title || 'Ph├ít hiß╗çn bß║Ñt th╞░ß╗¥ng').slice(0, 160),
    message: String(message || '').slice(0, 500),
    ip: ip ? maskIpForDisplay(ip) : '',
    actor: String(actor || '').slice(0, 80),
    count: Number(count) || 1,
    meta: sanitizeMeta(meta)
  };

  pushRingBuffer(recentAnomalies, anomaly, MAX_RECENT_ANOMALIES);
  appendJsonLine(ANOMALY_LOG_FILE, anomaly);

  // Also record into main server.jsonl
  logServerEvent({
    level: anomaly.severity,
    category: 'anomaly',
    event: anomaly.ruleId,
    message: `${anomaly.title} ΓÇö ${anomaly.message}`,
    ip: anomaly.ip,
    actor: anomaly.actor,
    meta: { count: anomaly.count, ...anomaly.meta }
  });

  if (registeredIo) {
    try {
      const adminRoom =
        registeredIo.sockets &&
        registeredIo.sockets.adapter &&
        registeredIo.sockets.adapter.rooms &&
        registeredIo.sockets.adapter.rooms.get('admins');
      if (adminRoom && adminRoom.size > 0) {
        registeredIo.to('admins').emit('admin:anomalyAlert', anomaly);
      }
    } catch (_e) {}
  }

  dispatchExternalAnomalyAlert(anomaly, { force: forceExternalAlert }).catch(() => {});
  return anomaly;
}

function incrementSlidingWindow(bucketKey, windowMs) {
  const now = Date.now();
  let rec = signalWindows.get(bucketKey);
  if (!rec || now - rec.windowStart > windowMs) {
    rec = { count: 0, windowStart: now };
  }
  rec.count += 1;
  signalWindows.delete(bucketKey);
  signalWindows.set(bucketKey, rec);
  while (signalWindows.size > MAX_SIGNAL_ACTORS) {
    const oldest = signalWindows.keys().next().value;
    if (oldest === undefined) break;
    signalWindows.delete(oldest);
  }
  return rec.count;
}

function recordSecuritySignal(signalType, { ip = '', actor = '', pathUrl = '', statusCode = null, detail = '', meta = {} } = {}) {
  const cleanIp = maskIpForDisplay(ip);
  const keyActor = cleanIp !== 'unknown' ? cleanIp : actor || 'global';

  switch (signalType) {
    case 'admin_login_fail': {
      const count = incrementSlidingWindow(`login_fail:${keyActor}`, 5 * 60 * 1000);
      logServerEvent({
        level: 'WARN',
        category: 'admin_auth',
        event: 'login_failed',
        message: `─É─âng nhß║¡p Admin thß║Ñt bß║íi (${count} lß║ºn / 5 ph├║t)${detail ? `: ${detail}` : ''}`,
        ip: cleanIp,
        actor,
        statusCode: 401,
        meta
      });
      if (count >= 3) {
        triggerAnomaly({
          severity: 'CRITICAL',
          ruleId: 'BRUTE_FORCE_ADMIN_LOGIN',
          title: 'D├▓ mß║¡t khß║⌐u Admin (Brute-force Login)',
          message: `IP ${cleanIp} ─æ├ú nhß║¡p sai mß║¡t khß║⌐u Admin ${count} lß║ºn li├¬n tiß║┐p trong 5 ph├║t.`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'admin_login_lockout': {
      logServerEvent({
        level: 'CRITICAL',
        category: 'admin_auth',
        event: 'login_lockout',
        message: `Tß║ím kh├│a ─æ─âng nhß║¡p Admin do v╞░ß╗út ng╞░ß╗íng thß╗¡ mß║¡t khß║⌐u${detail ? `: ${detail}` : ''}`,
        ip: cleanIp,
        actor,
        statusCode: 429,
        meta
      });
      triggerAnomaly({
        severity: 'CRITICAL',
        ruleId: 'ADMIN_LOGIN_LOCKOUT',
        title: 'Kh├│a tß║ím thß╗¥i IP tß║Ñn c├┤ng ─æ─âng nhß║¡p Admin',
        message: `IP ${cleanIp} bß╗ï chß║╖n ─æ─âng nhß║¡p Admin (HTTP 429 Lockout) do thß╗¡ mß║¡t khß║⌐u qu├í nhiß╗üu lß║ºn.`,
        ip: cleanIp,
        actor,
        count: 5,
        meta
      });
      break;
    }

    case 'admin_unauth_probe': {
      const count = incrementSlidingWindow(`admin_probe:${keyActor}`, 2 * 60 * 1000);
      logServerEvent({
        level: 'WARN',
        category: 'security',
        event: 'unauthorized_admin_access',
        message: `Truy cß║¡p tr├íi ph├⌐p API/Socket Admin (${pathUrl || detail || 'admin'})`,
        ip: cleanIp,
        actor,
        statusCode: statusCode || 401,
        meta
      });
      if (count >= 4) {
        triggerAnomaly({
          severity: count >= 10 ? 'CRITICAL' : 'WARN',
          ruleId: 'UNAUTHORIZED_ADMIN_PROBING',
          title: 'D├▓ qu├⌐t tr├íi ph├⌐p khu vß╗▒c Quß║ún trß╗ï (Admin API / Socket)',
          message: `Nguß╗ôn ${keyActor} ─æ├ú gß╗¡i ${count} y├¬u cß║ºu kh├┤ng c├│ quyß╗ün Admin trong 2 ph├║t (${pathUrl || detail}).`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'csrf_or_origin_blocked': {
      const count = incrementSlidingWindow(`csrf_block:${keyActor}`, 5 * 60 * 1000);
      logServerEvent({
        level: 'WARN',
        category: 'security',
        event: 'csrf_or_origin_rejected',
        message: `Chß║╖n y├¬u cß║ºu sai CSRF / Cross-Origin tß║íi ${pathUrl || 'admin'} (${detail})`,
        ip: cleanIp,
        actor,
        statusCode: 403,
        meta
      });
      if (count >= 2) {
        triggerAnomaly({
          severity: 'CRITICAL',
          ruleId: 'CSRF_OR_ORIGIN_VIOLATION',
          title: 'Ph├ít hiß╗çn giß║ú mß║ío y├¬u cß║ºu Cross-Origin / sai CSRF Token',
          message: `IP ${cleanIp} bß╗ï tß╗½ chß╗æi ${count} lß║ºn do sai Origin hoß║╖c CSRF token tr├¬n ${pathUrl || 'API Admin'}.`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'tts_abuse': {
      const count = incrementSlidingWindow(`tts_abuse:${keyActor}`, 2 * 60 * 1000);
      logServerEvent({
        level: 'WARN',
        category: 'rate_limit',
        event: 'tts_request_blocked',
        message: `Chß║╖n y├¬u cß║ºu TTS bß║Ñt th╞░ß╗¥ng (${detail || statusCode || 429})`,
        ip: cleanIp,
        actor,
        statusCode: statusCode || 429,
        meta
      });
      if (count >= 3) {
        triggerAnomaly({
          severity: 'WARN',
          ruleId: 'TTS_ABUSE_OR_SCRAPING',
          title: 'Lß║ím dß╗Ñng hoß║╖c c├áo API Giß╗ìng ─æß╗ìc AI (TTS)',
          message: `IP ${cleanIp} ─æ├ú bß╗ï chß║╖n ${count} lß║ºn tß║íi endpoint TTS trong 2 ph├║t (${detail}).`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'chat_or_candle_flood': {
      const count = incrementSlidingWindow(`flood:${keyActor}`, 60 * 1000);
      if (count >= 8) {
        triggerAnomaly({
          severity: 'WARN',
          ruleId: 'CHAT_OR_CANDLE_FLOOD',
          title: 'Spam Chat / Thß║»p Nß║┐n li├¬n tß╗Ñc v╞░ß╗út tß╗æc ─æß╗Ö',
          message: `Ng╞░ß╗¥i ch╞íi / IP ${keyActor} ─æ├ú chß║ím giß╗¢i hß║ín chß╗æng spam ${count} lß║ºn trong 60 gi├óy (${detail}).`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'donation_spam': {
      const count = incrementSlidingWindow(`don_spam:${keyActor}`, 2 * 60 * 1000);
      logServerEvent({
        level: 'WARN',
        category: 'rate_limit',
        event: 'donation_submission_blocked',
        message: `Chß║╖n gß╗¡i C├┤ng ├ìch li├¬n tß╗Ñc (${detail})`,
        ip: cleanIp,
        actor,
        meta
      });
      if (count >= 3) {
        triggerAnomaly({
          severity: 'WARN',
          ruleId: 'DONATION_SPAM_ATTEMPT',
          title: 'Spam gß╗¡i y├¬u cß║ºu Bß║úng V├áng C├┤ng ├ìch',
          message: `─Éß╗æi t╞░ß╗úng ${keyActor} ─æ├ú gß╗¡i y├¬u cß║ºu C├┤ng ├ìch bß╗ï tß╗½ chß╗æi ${count} lß║ºn trong 2 ph├║t (${detail}).`,
          ip: cleanIp,
          actor,
          count,
          meta
        });
      }
      break;
    }

    case 'http_scanner_probe': {
      const count = incrementSlidingWindow(`scanner:${keyActor}`, 5 * 60 * 1000);
      triggerAnomaly({
        severity: count >= 5 ? 'CRITICAL' : 'WARN',
        ruleId: 'HTTP_VULN_SCANNER_PROBE',
        title: 'Bot d├▓ qu├⌐t lß╗ù hß╗òng tß╗▒ ─æß╗Öng (Vulnerability Scanner)',
        message: `IP ${cleanIp} ─æang d├▓ ─æ╞░ß╗¥ng dß║½n nhß║íy cß║úm: "${pathUrl}" (HTTP ${statusCode || 404}).`,
        ip: cleanIp,
        actor,
        count,
        meta: { path: pathUrl, ...meta }
      });
      break;
    }

    case 'http_404': {
      const count = incrementSlidingWindow(`http404:${keyActor}`, 60 * 1000);
      if (count >= 25) {
        triggerAnomaly({
          severity: 'WARN',
          ruleId: 'HTTP_404_ENUMERATION_BURST',
          title: 'D├▓ qu├⌐t h├áng loß║ít ─æ╞░ß╗¥ng dß║½n kh├┤ng tß╗ôn tß║íi (404 Burst)',
          message: `IP ${cleanIp} ─æ├ú g├óy ra ${count} lß╗ùi HTTP 404 trong 60 gi├óy (gß║ºn nhß║Ñt: "${pathUrl}").`,
          ip: cleanIp,
          actor,
          count,
          meta: { path: pathUrl }
        });
      }
      break;
    }

    case 'http_5xx': {
      const count = incrementSlidingWindow('http5xx:global', 60 * 1000);
      logServerEvent({
        level: 'ERROR',
        category: 'http_error',
        event: 'http_5xx_response',
        message: `Lß╗ùi m├íy chß╗º HTTP ${statusCode} tß║íi ${pathUrl}`,
        ip: cleanIp,
        actor,
        statusCode,
        meta
      });
      if (count >= 5) {
        triggerAnomaly({
          severity: 'CRITICAL',
          ruleId: 'HTTP_5XX_ERROR_SPIKE',
          title: 'T─âng ─æß╗Öt biß║┐n lß╗ùi m├íy chß╗º (HTTP 5xx Spike)',
          message: `Hß╗ç thß╗æng ghi nhß║¡n ${count} phß║ún hß╗ôi lß╗ùi HTTP 5xx trong 60 gi├óy (gß║ºn nhß║Ñt: ${statusCode} tß║íi ${pathUrl}).`,
          ip: cleanIp,
          count,
          meta: { path: pathUrl, statusCode }
        });
      }
      break;
    }

    case 'socket_conn_flood': {
      triggerAnomaly({
        severity: 'CRITICAL',
        ruleId: 'SOCKET_CONNECTION_FLOOD',
        title: 'Chß║╖n mß╗ƒ qu├í nhiß╗üu kß║┐t nß╗æi Socket.IO tß╗½ 1 IP (Connection Flood)',
        message: `IP ${cleanIp} cß╗æ mß╗ƒ v╞░ß╗út giß╗¢i hß║ín kß║┐t nß╗æi WebSocket ─æß╗ông thß╗¥i (${detail}).`,
        ip: cleanIp,
        actor,
        count: 1,
        meta
      });
      break;
    }

    case 'socket_packet_flood': {
      triggerAnomaly({
        severity: 'CRITICAL',
        ruleId: 'SOCKET_PACKET_FLOOD',
        title: 'Tß╗▒ ─æß╗Öng ngß║»t Socket bß║»n g├│i tin qu├í tß╗æc ─æß╗Ö (Packet Flood Circuit Breaker)',
        message: `─É├ú tß╗▒ ─æß╗Öng ngß║»t kß║┐t nß╗æi Socket tß╗½ IP ${cleanIp} do bß║»n g├│i tin li├¬n tß╗Ñc v╞░ß╗út ng╞░ß╗íng an to├án (${detail}).`,
        ip: cleanIp,
        actor,
        count: 1,
        meta
      });
      break;
    }

    case 'http_api_flood': {
      triggerAnomaly({
        severity: 'WARN',
        ruleId: 'HTTP_API_FLOOD',
        title: 'Chß║╖n IP gß╗ìi API HTTP qu├í tß╗æc ─æß╗Ö (HTTP Rate-Limit)',
        message: `IP ${cleanIp} v╞░ß╗út ng╞░ß╗íng gß╗ìi API tß╗òng qu├ít tß║íi ${pathUrl} (${detail}).`,
        ip: cleanIp,
        actor,
        count: 1,
        meta
      });
      break;
    }

    default:
      break;
  }
}

function createRequestMonitoringMiddleware() {
  return (req, res, next) => {
    const startHr = process.hrtime.bigint();
    const urlPath = String(req.originalUrl || req.url || '/').split('?')[0];
    const ip = getRequestClientIp(req);

    // Global HTTP /api/* flood protection for external IPs (180 req / 10s per IP)
    if (
      urlPath.startsWith('/api/') &&
      !urlPath.startsWith('/api/tts') &&
      ip !== '127.0.0.1' &&
      ip !== 'unknown'
    ) {
      const apiCount = incrementSlidingWindow(`http_api_10s:${ip}`, 10 * 1000);
      if (apiCount > 180) {
        recordSecuritySignal('http_api_flood', {
          ip,
          pathUrl: urlPath,
          statusCode: 429,
          detail: `${apiCount} req / 10s`
        });
        res.setHeader('Retry-After', '5');
        return res.status(429).json({
          ok: false,
          code: 'TOO_MANY_REQUESTS',
          error: 'Bß║ín gß╗¡i y├¬u cß║ºu qu├í nhanh, vui l├▓ng thß╗¡ lß║íi sau v├ái gi├óy.'
        });
      }
    }

    res.on('finish', () => {
      const status = res.statusCode;
      const durationMs = Number(process.hrtime.bigint() - startHr) / 1e6;

      if (SUSPICIOUS_SCANNER_PATH_RE.test(urlPath)) {
        recordSecuritySignal('http_scanner_probe', {
          ip,
          pathUrl: urlPath,
          statusCode: status,
          meta: { method: req.method, ua: String(req.headers['user-agent'] || '').slice(0, 120) }
        });
        return;
      }

      if (status >= 500) {
        recordSecuritySignal('http_5xx', {
          ip,
          pathUrl: urlPath,
          statusCode: status,
          meta: { method: req.method, durationMs: Math.round(durationMs) }
        });
      } else if (status === 404 && !urlPath.startsWith('/music/') && !urlPath.endsWith('.map')) {
        recordSecuritySignal('http_404', {
          ip,
          pathUrl: urlPath,
          statusCode: 404
        });
      } else if (durationMs >= 4500 && !urlPath.startsWith('/api/tts')) {
        logServerEvent({
          level: 'WARN',
          category: 'performance',
          event: 'slow_http_request',
          message: `Y├¬u cß║ºu HTTP chß║¡m (${Math.round(durationMs)}ms): ${req.method} ${urlPath}`,
          ip,
          statusCode: status,
          meta: { durationMs: Math.round(durationMs), method: req.method, path: urlPath }
        });
      }
    });

    next();
  };
}

function startRuntimeAnomalyMonitor({ io, checkInfraHealth } = {}) {
  if (io) registeredIo = io;
  if (runtimeMonitorTimer) clearInterval(runtimeMonitorTimer);

  let expectedTick = Date.now() + 15000;
  runtimeMonitorTimer = setInterval(async () => {
    const now = Date.now();
    lastEventLoopLagMs = Math.max(0, now - expectedTick);
    expectedTick = now + 15000;

    const mem = process.memoryUsage();
    const rssMb = Math.round(mem.rss / (1024 * 1024));
    const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));

    if (lastEventLoopLagMs > 650) {
      triggerAnomaly({
        severity: lastEventLoopLagMs > 1800 ? 'CRITICAL' : 'WARN',
        ruleId: 'HIGH_EVENT_LOOP_LAG',
        title: '─Éß╗Ö trß╗à Event Loop Node.js cao bß║Ñt th╞░ß╗¥ng',
        message: `Event loop bß╗ï nghß║╜n ${lastEventLoopLagMs}ms (RAM RSS: ${rssMb}MB, Heap: ${heapUsedMb}MB).`,
        count: 1,
        meta: { eventLoopLagMs: lastEventLoopLagMs, rssMb, heapUsedMb }
      });
    }

    if (rssMb > 850) {
      triggerAnomaly({
        severity: rssMb > 1200 ? 'CRITICAL' : 'WARN',
        ruleId: 'HIGH_MEMORY_USAGE',
        title: 'Mß╗⌐c sß╗¡ dß╗Ñng bß╗Ö nhß╗¢ RAM Server cao',
        message: `Tiß║┐n tr├¼nh Node.js ─æang d├╣ng ${rssMb}MB RSS (Heap: ${heapUsedMb}MB).`,
        count: 1,
        meta: { rssMb, heapUsedMb }
      });
    }

    if (typeof checkInfraHealth === 'function') {
      try {
        const { pgHealth, redisHealth } = await checkInfraHealth();
        if (pgHealth && pgHealth.connected === false) {
          triggerAnomaly({
            severity: 'CRITICAL',
            ruleId: 'POSTGRES_DISCONNECTED',
            title: 'Mß║Ñt kß║┐t nß╗æi c╞í sß╗ƒ dß╗» liß╗çu PostgreSQL',
            message: `PostgreSQL kh├┤ng phß║ún hß╗ôi: ${pgHealth.error || 'disconnected'}`,
            count: 1
          });
        }
        if (redisHealth && redisHealth.enabled && redisHealth.connected === false) {
          triggerAnomaly({
            severity: 'WARN',
            ruleId: 'REDIS_FALLBACK_ACTIVE',
            title: 'Redis Cache mß║Ñt kß║┐t nß╗æi (─æang chß║íy chß║┐ ─æß╗Ö Fallback RAM)',
            message: `Redis kh├┤ng phß║ún hß╗ôi: ${redisHealth.error || 'disconnected'}`,
            count: 1
          });
        }
      } catch (_e) {}
    }
  }, 15000);

  if (typeof runtimeMonitorTimer.unref === 'function') {
    runtimeMonitorTimer.unref();
  }
}

function stopRuntimeAnomalyMonitor() {
  if (runtimeMonitorTimer) {
    clearInterval(runtimeMonitorTimer);
    runtimeMonitorTimer = null;
  }
}

function getSecurityMonitoringSnapshot({
  mode = 'all',
  level = 'all',
  q = '',
  limit = 100
} = {}) {
  const now = Date.now();
  const last24h = now - 24 * 3600 * 1000;
  const anomalies24h = recentAnomalies.filter((a) => a.ts >= last24h);
  const critical24h = anomalies24h.filter((a) => a.severity === 'CRITICAL').length;
  const authBlocks24h = recentLogs.filter(
    (l) => l.ts >= last24h && (l.category === 'admin_auth' || l.category === 'security') && l.level !== 'INFO'
  ).length;
  const rateLimits24h = recentLogs.filter(
    (l) => l.ts >= last24h && l.category === 'rate_limit'
  ).length;

  const mem = process.memoryUsage();
  const runtime = {
    uptimeSec: Math.round(process.uptime()),
    rssMb: Math.round(mem.rss / (1024 * 1024)),
    heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
    eventLoopLagMs: lastEventLoopLagMs,
    webhookConfigured: Boolean(
      String(process.env.ALERT_WEBHOOK_URL || '').trim() ||
        (String(process.env.TELEGRAM_BOT_TOKEN || '').trim() &&
          String(process.env.TELEGRAM_CHAT_ID || '').trim())
    ),
    logFiles: {
      serverLog: SERVER_LOG_FILE,
      anomalyLog: ANOMALY_LOG_FILE
    }
  };

  const sourceList = mode === 'anomalies' ? recentAnomalies : recentLogs;
  const search = String(q || '').trim().toLowerCase();
  const cleanLevel = String(level || 'all').toUpperCase();

  const filtered = sourceList.filter((item) => {
    const itemLvl = String(item.severity || item.level || 'INFO').toUpperCase();
    if (cleanLevel !== 'ALL' && itemLvl !== cleanLevel) {
      if (!(cleanLevel === 'WARN_PLUS' && (itemLvl === 'WARN' || itemLvl === 'ERROR' || itemLvl === 'CRITICAL'))) {
        return false;
      }
    }
    if (search) {
      const hay = `${item.ruleId || item.event || ''} ${item.title || ''} ${item.message || ''} ${item.ip || ''} ${item.actor || ''} ${item.category || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const safeLimit = Math.min(300, Math.max(10, Number(limit) || 100));

  return {
    summary: {
      anomalies24hCount: anomalies24h.length,
      critical24hCount: critical24h,
      authBlocks24hCount: authBlocks24h,
      rateLimits24hCount: rateLimits24h,
      totalBufferedLogs: recentLogs.length,
      totalBufferedAnomalies: recentAnomalies.length
    },
    runtime,
    recentAnomalies: recentAnomalies.slice(0, 30),
    rows: filtered.slice(0, safeLimit),
    totalFiltered: filtered.length
  };
}

function clearSecurityLogs({ mode = 'all' } = {}) {
  let cleared = 0;
  if (mode === 'anomalies' || mode === 'all') {
    cleared += recentAnomalies.length;
    recentAnomalies.length = 0;
    try {
      if (fs.existsSync(ANOMALY_LOG_FILE)) fs.writeFileSync(ANOMALY_LOG_FILE, '', 'utf8');
    } catch (_e) {}
  }
  if (mode === 'all') {
    cleared += recentLogs.length;
    recentLogs.length = 0;
    try {
      if (fs.existsSync(SERVER_LOG_FILE)) fs.writeFileSync(SERVER_LOG_FILE, '', 'utf8');
    } catch (_e) {}
  }
  return cleared;
}

function exportSecurityLogsAsCsv({ mode = 'all' } = {}) {
  const rows = mode === 'anomalies' ? recentAnomalies : recentLogs;
  const header = [
    'ID',
    'Thoi_Gian_ISO',
    'Muc_Do',
    'Phan_Loai',
    'Ma_Su_Kien',
    'IP',
    'Doi_Tuong',
    'Noi_Dung'
  ].join(',');

  const lines = rows.map((r) =>
    [
      escapeCsvCell(r.id),
      escapeCsvCell(r.isoTime),
      escapeCsvCell(r.severity || r.level || 'INFO'),
      escapeCsvCell(r.category || 'anomaly'),
      escapeCsvCell(r.ruleId || r.event || ''),
      escapeCsvCell(r.ip || ''),
      escapeCsvCell(r.actor || ''),
      escapeCsvCell(r.title ? `${r.title} ΓÇö ${r.message}` : r.message || '')
    ].join(',')
  );

  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

module.exports = {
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
  exportSecurityLogsAsCsv,
  dispatchExternalAnomalyAlert
};
