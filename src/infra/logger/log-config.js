/**
 * Shared configuration, ring buffers, and IP/metadata sanitization utilities
 * for the structured server logger and security anomaly monitor.
 *
 * @module src/infra/logger/log-config
 */
'use strict';

const path = require('path');

/** Base data directory resolved from environment or project root */
const DATA_DIR = path.resolve(
  process.env.NHA_THO_DATA_DIR || path.resolve(__dirname, '..', '..', '..', 'data')
);

/** Directory storing JSONL server and anomaly logs */
const LOGS_DIR = path.join(DATA_DIR, 'logs');

/** Main structured server event log file path */
const SERVER_LOG_FILE = path.join(LOGS_DIR, 'server.jsonl');

/** Security and infrastructure anomaly log file path */
const ANOMALY_LOG_FILE = path.join(LOGS_DIR, 'anomalies.jsonl');

/** Maximum bytes per JSONL log file before `.1` rotation (10 MB) */
const MAX_LOG_FILE_BYTES = 10 * 1024 * 1024;

/** Maximum recent server log entries retained in memory */
const MAX_RECENT_LOGS = 500;

/** Maximum recent anomaly entries retained in memory */
const MAX_RECENT_ANOMALIES = 300;

/** Maximum tracked actor buckets in sliding-window security counters */
const MAX_SIGNAL_ACTORS = 4000;

/** Maximum length for displayed IPv6/host strings */
const MAX_IP_DISPLAY_LEN = 45;

/** Maximum length for sanitized metadata string fields */
const MAX_META_STRING_LEN = 300;

/** Regex matching common automated vulnerability scanner probe paths */
const SUSPICIOUS_SCANNER_PATH_RE =
  /(?:^|\/)(?:\.env|\.git|\.aws|\.ssh|wp-admin|wp-login\.php|wp-content|xmlrpc\.php|phpmyadmin|pma|adminer|actuator|cgi-bin|vendor\/phpunit|boaform|HNAP1|solr|Autodiscover|ecp\/Current|_ignition|console|debug\/default)(?:\/|$|\?)/i;

/** Regex matching sensitive metadata property names that must be redacted */
const SENSITIVE_META_FIELD_RE = /password|secret|token|cookie|authorization|confession/i;

/** In-memory ring buffer of recent structured server logs (newest first) */
const recentLogs = [];

/** In-memory ring buffer of recent security anomalies (newest first) */
const recentAnomalies = [];

/** Sliding-window counters keyed by `signal:actor` */
const signalWindows = new Map();

/** Deduplication timestamps for local and external anomaly notifications */
const anomalyDedupMap = new Map();

/** Shared mutable runtime monitoring state */
const runtimeState = {
  registeredIo: null,
  lastEventLoopLagMs: 0,
  runtimeMonitorTimer: null,
  logSeqCounter: Date.now()
};

/**
 * Generates the next monotonically increasing log sequence identifier.
 *
 * @returns {number} Sequence ID
 */
function nextLogSeqId() {
  runtimeState.logSeqCounter += 1;
  return runtimeState.logSeqCounter;
}

/**
 * Inserts an item at the head of a bounded ring buffer array.
 *
 * @param {Array<unknown>} arr - Target array
 * @param {unknown} item - Entry to prepend
 * @param {number} maxLen - Maximum capacity
 */
function pushRingBuffer(arr, item, maxLen) {
  arr.unshift(item);
  if (arr.length > maxLen) {
    arr.length = maxLen;
  }
}

/**
 * Formats a value as a formula-injection-safe CSV cell wrapped in double quotes.
 *
 * @param {unknown} val - Raw cell value
 * @returns {string} Escaped CSV cell
 */
function escapeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Normalizes and truncates an IP address for display and logging.
 *
 * @param {string} rawIp - Candidate IP string
 * @returns {string} Normalized IP string
 */
function maskIpForDisplay(rawIp) {
  const ip = String(rawIp || '').trim();
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') {
    return '127.0.0.1';
  }
  const v4 = ip.replace(/^::ffff:/i, '');
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(v4)) {
    return v4;
  }
  return ip.slice(0, MAX_IP_DISPLAY_LEN);
}

/**
 * Extracts the first forwarded IP from proxy headers when `TRUST_PROXY=1`.
 *
 * @param {Record<string, unknown>|undefined} headers - HTTP/handshake headers
 * @returns {string} Forwarded client IP or empty string
 */
function extractTrustedProxyIp(headers) {
  if (process.env.TRUST_PROXY !== '1' || !headers) return '';
  const cfIp = headers['cf-connecting-ip'];
  if (cfIp) {
    return String(cfIp).split(',')[0].trim();
  }
  const xff = headers['x-forwarded-for'];
  if (xff) {
    return String(xff).split(',')[0].trim();
  }
  return '';
}

/**
 * Resolves the client IP address from an Express HTTP request.
 *
 * @param {object} req - Express request object
 * @returns {string} Normalized client IP
 */
function getRequestClientIp(req) {
  const proxyIp = extractTrustedProxyIp(req && req.headers);
  if (proxyIp) {
    return maskIpForDisplay(proxyIp);
  }
  const socketIp = (req && req.socket && req.socket.remoteAddress) || 'unknown';
  return maskIpForDisplay(socketIp);
}

/**
 * Resolves the client IP address from a Socket.IO connection instance.
 *
 * @param {object} socket - Socket.IO socket
 * @returns {string} Normalized client IP
 */
function getSocketClientIp(socket) {
  const handshake = socket && socket.handshake;
  const proxyIp = extractTrustedProxyIp(handshake && handshake.headers);
  if (proxyIp) {
    return maskIpForDisplay(proxyIp);
  }
  return maskIpForDisplay((handshake && handshake.address) || 'unknown');
}

/**
 * Coerces a single metadata property value into a bounded JSON-safe primitive.
 *
 * @param {unknown} val - Raw metadata value
 * @returns {string|number|boolean|null|undefined} Sanitized value
 */
function sanitizeMetaValue(val) {
  if (val === undefined) return undefined;
  if (typeof val === 'string') return val.slice(0, MAX_META_STRING_LEN);
  if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
    return val;
  }
  try {
    return JSON.stringify(val).slice(0, MAX_META_STRING_LEN);
  } catch (_err) {
    // Drop unserializable metadata values
    return undefined;
  }
}

/**
 * Strips sensitive keys and bounds string lengths on event metadata objects.
 *
 * @param {Record<string, unknown>} [meta={}] - Raw metadata object
 * @returns {Record<string, unknown>} Sanitized metadata copy
 */
function sanitizeMeta(meta = {}) {
  if (!meta || typeof meta !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SENSITIVE_META_FIELD_RE.test(k)) continue;
    const safeVal = sanitizeMetaValue(v);
    if (safeVal !== undefined) {
      clean[k] = safeVal;
    }
  }
  return clean;
}

module.exports = {
  DATA_DIR,
  LOGS_DIR,
  SERVER_LOG_FILE,
  ANOMALY_LOG_FILE,
  MAX_LOG_FILE_BYTES,
  MAX_RECENT_LOGS,
  MAX_RECENT_ANOMALIES,
  MAX_SIGNAL_ACTORS,
  SUSPICIOUS_SCANNER_PATH_RE,
  recentLogs,
  recentAnomalies,
  signalWindows,
  anomalyDedupMap,
  runtimeState,
  nextLogSeqId,
  pushRingBuffer,
  escapeCsvCell,
  maskIpForDisplay,
  getRequestClientIp,
  getSocketClientIp,
  sanitizeMeta
};
