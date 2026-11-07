/**
 * Security & operational anomaly detection, deduplication, Socket.IO admin push,
 * and external webhook / Telegram alerting.
 *
 * @module src/infra/logger/anomaly-alerts
 */
'use strict';

const https = require('https');
const http = require('http');
const {
  ANOMALY_LOG_FILE,
  MAX_RECENT_ANOMALIES,
  recentAnomalies,
  anomalyDedupMap,
  runtimeState,
  nextLogSeqId,
  pushRingBuffer,
  maskIpForDisplay,
  sanitizeMeta
} = require('./log-config');
const { appendJsonLine, logServerEvent } = require('./log-writer');

/** Outbound webhook HTTP request timeout in milliseconds */
const DEFAULT_WEBHOOK_TIMEOUT_MS = 4500;

/** External alert deduplication cooldown window in milliseconds (3 minutes) */
const EXTERNAL_ALERT_DEDUP_MS = 180 * 1000;

/** Local anomaly stream deduplication cooldown window in milliseconds (30 seconds) */
const LOCAL_ANOMALY_DEDUP_MS = 30 * 1000;

/** Maximum entries retained in the anomaly deduplication Map */
const MAX_DEDUP_MAP_SIZE = 1000;

/** Maximum length for anomaly title strings */
const MAX_ANOMALY_TITLE_LEN = 160;

/** Maximum length for anomaly message strings */
const MAX_ANOMALY_MSG_LEN = 500;

/** Maximum length for actor names */
const MAX_ACTOR_LEN = 80;

/** Default HTTPS and HTTP port numbers */
const HTTPS_DEFAULT_PORT = 443;
const HTTP_DEFAULT_PORT = 80;

/**
 * Builds HTTP request options for a JSON POST call.
 *
 * @param {URL} parsed - Parsed destination URL
 * @param {number} bodyLength - Byte length of JSON payload
 * @param {number} timeoutMs - Request timeout in milliseconds
 * @returns {object} Node http/https request options
 */
function buildJsonPostOptions(parsed, bodyLength, timeoutMs) {
  const defaultPort = parsed.protocol === 'https:' ? HTTPS_DEFAULT_PORT : HTTP_DEFAULT_PORT;
  return {
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    port: parsed.port || defaultPort,
    path: `${parsed.pathname}${parsed.search}`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': bodyLength
    },
    timeout: timeoutMs
  };
}

/**
 * Sends a JSON POST request over HTTP/HTTPS with a strict timeout.
 *
 * @param {string} urlString - Destination webhook URL
 * @param {object} payloadObj - JSON payload to send
 * @param {number} [timeoutMs=DEFAULT_WEBHOOK_TIMEOUT_MS] - Socket timeout in ms
 * @returns {Promise<{ ok: boolean, statusCode?: number, error?: string }>} Delivery result
 */
function postJsonOverHttp(urlString, payloadObj, timeoutMs = DEFAULT_WEBHOOK_TIMEOUT_MS) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlString);
      const bodyBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.request(
        buildJsonPostOptions(parsed, bodyBuf.length, timeoutMs),
        (res) => {
          res.resume();
          const ok = res.statusCode >= 200 && res.statusCode < 300;
          resolve({ ok, statusCode: res.statusCode });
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

/**
 * Checks and updates the anomaly deduplication timestamp map.
 *
 * @param {string} key - Deduplication key
 * @param {number} windowMs - Cooldown window in milliseconds
 * @param {boolean} force - Bypass cooldown check when true
 * @returns {boolean} True if throttled (duplicate within window)
 */
function isAnomalyThrottled(key, windowMs, force) {
  const now = Date.now();
  if (!force) {
    const prevAt = anomalyDedupMap.get(key) || 0;
    if (now - prevAt < windowMs) {
      return true;
    }
  }
  anomalyDedupMap.set(key, now);
  if (anomalyDedupMap.size > MAX_DEDUP_MAP_SIZE) {
    const oldest = anomalyDedupMap.keys().next().value;
    if (oldest !== undefined) anomalyDedupMap.delete(oldest);
  }
  return false;
}

/**
 * Formats a human-readable Vietnamese alert summary for external webhooks/Telegram.
 *
 * @param {object} anomaly - Structured anomaly object
 * @returns {string} Multi-line text summary
 */
function formatAnomalyTextSummary(anomaly) {
  const domain = String(process.env.DOMAIN_NAME || 'nhatho.io.vn').trim();
  const icon = anomaly.severity === 'CRITICAL' ? '🚨' : '⚠️';
  const timeStr = new Date(anomaly.ts).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh'
  });
  return [
    `${icon} [${anomaly.severity}] CẢNH BÁO BẤT THƯỜNG — ${domain}`,
    `• Mã quy tắc: ${anomaly.ruleId}`,
    `• Nội dung: ${anomaly.title}`,
    `• Chi tiết: ${anomaly.message}`,
    anomaly.ip ? `• IP: ${anomaly.ip}` : null,
    anomaly.actor ? `• Đối tượng: ${anomaly.actor}` : null,
    `• Thời gian: ${timeStr}`
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Dispatches an anomaly notification to configured Webhook and/or Telegram channels.
 *
 * @param {object} anomaly - Anomaly record
 * @param {object} [options={}] - Dispatch options (`{ force }`)
 * @returns {Promise<{ configured: boolean, sent: boolean, deduplicated?: boolean, results?: object[] }>}
 */
async function dispatchExternalAnomalyAlert(anomaly, { force = false } = {}) {
  const webhookUrl = String(process.env.ALERT_WEBHOOK_URL || '').trim();
  const tgToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!webhookUrl && (!tgToken || !tgChatId)) {
    return { configured: false, sent: false };
  }

  const dedupKey = `${anomaly.ruleId}:${anomaly.ip || anomaly.actor || 'global'}`;
  if (isAnomalyThrottled(dedupKey, EXTERNAL_ALERT_DEDUP_MS, force)) {
    return { configured: true, sent: false, deduplicated: true };
  }

  const textSummary = formatAnomalyTextSummary(anomaly);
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
    results.push(await postJsonOverHttp(tgUrl, { chat_id: tgChatId, text: textSummary }));
  }

  return {
    configured: true,
    sent: results.some((r) => Boolean(r && r.ok)),
    results
  };
}

/**
 * Broadcasts a newly triggered anomaly to connected Socket.IO admins if any are online.
 *
 * @param {object} anomaly - Anomaly payload
 */
function emitAnomalyToAdmins(anomaly) {
  const io = runtimeState.registeredIo;
  if (!io) return;
  try {
    const rooms = io.sockets && io.sockets.adapter && io.sockets.adapter.rooms;
    const adminRoom = rooms && rooms.get('admins');
    if (adminRoom && adminRoom.size > 0) {
      io.to('admins').emit('admin:anomalyAlert', anomaly);
    }
  } catch (_err) {
    // Ignore Socket.IO broadcast errors
  }
}

/**
 * Builds a normalized anomaly entry from caller options.
 *
 * @param {object} opts - Anomaly options
 * @returns {object} Structured anomaly entry
 */
function buildAnomalyRecord(opts = {}) {
  const now = Date.now();
  return {
    id: nextLogSeqId(),
    ts: now,
    isoTime: new Date(now).toISOString(),
    severity: opts.severity === 'CRITICAL' ? 'CRITICAL' : 'WARN',
    ruleId: String(opts.ruleId || 'ANOMALY_DETECTED'),
    title: String(opts.title || 'Phát hiện hành vi bất thường').slice(0, MAX_ANOMALY_TITLE_LEN),
    message: String(opts.message || '').slice(0, MAX_ANOMALY_MSG_LEN),
    ip: opts.ip ? maskIpForDisplay(opts.ip) : '',
    actor: String(opts.actor || '').slice(0, MAX_ACTOR_LEN),
    count: Number(opts.count) || 1,
    meta: sanitizeMeta(opts.meta)
  };
}

/**
 * Records a security or infrastructure anomaly, logs it, notifies connected admins,
 * and dispatches external alerts.
 *
 * @param {object} [options={}] - Anomaly options
 * @returns {object|null} Created anomaly record or null if throttled
 */
function triggerAnomaly(options = {}) {
  const ruleId = options.ruleId || 'ANOMALY_DETECTED';
  const targetKey = options.ip || options.actor || 'global';
  const localKey = `local:${ruleId}:${targetKey}`;
  if (isAnomalyThrottled(localKey, LOCAL_ANOMALY_DEDUP_MS, Boolean(options.forceExternalAlert))) {
    return null;
  }

  const anomaly = buildAnomalyRecord(options);
  pushRingBuffer(recentAnomalies, anomaly, MAX_RECENT_ANOMALIES);
  appendJsonLine(ANOMALY_LOG_FILE, anomaly);

  logServerEvent({
    level: anomaly.severity,
    category: 'anomaly',
    event: anomaly.ruleId,
    message: `${anomaly.title} — ${anomaly.message}`,
    ip: anomaly.ip,
    actor: anomaly.actor,
    meta: { count: anomaly.count, ...anomaly.meta }
  });

  emitAnomalyToAdmins(anomaly);
  dispatchExternalAnomalyAlert(anomaly, { force: Boolean(options.forceExternalAlert) }).catch(
    () => {
      // Ignore background external webhook errors
    }
  );
  return anomaly;
}

module.exports = {
  postJsonOverHttp,
  dispatchExternalAnomalyAlert,
  triggerAnomaly
};
