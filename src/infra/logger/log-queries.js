/**
 * Security monitoring dashboard queries, log filtering, log clearing, and CSV export.
 *
 * @module src/infra/logger/log-queries
 */
'use strict';

const fs = require('fs');
const {
  SERVER_LOG_FILE,
  ANOMALY_LOG_FILE,
  recentLogs,
  recentAnomalies,
  runtimeState,
  escapeCsvCell
} = require('./log-config');

/** 24-hour lookback window in milliseconds */
const WINDOW_24H_MS = 24 * 3600 * 1000;

/** Bytes per megabyte */
const BYTES_PER_MB = 1024 * 1024;

/** Snapshot pagination limits */
const MIN_SNAPSHOT_LIMIT = 10;
const DEFAULT_SNAPSHOT_LIMIT = 100;
const MAX_SNAPSHOT_LIMIT = 300;
const RECENT_ANOMALIES_PREVIEW_COUNT = 30;

/** Set of log levels included when filtering by `WARN_PLUS` */
const WARN_PLUS_LEVELS = new Set(['WARN', 'ERROR', 'CRITICAL']);

/**
 * Checks whether external webhook or Telegram alerting is configured in `process.env`.
 *
 * @returns {boolean} True if at least one external alert channel is configured
 */
function isExternalWebhookConfigured() {
  const hasWebhook = Boolean(String(process.env.ALERT_WEBHOOK_URL || '').trim());
  if (hasWebhook) return true;
  const hasTgToken = Boolean(String(process.env.TELEGRAM_BOT_TOKEN || '').trim());
  const hasTgChat = Boolean(String(process.env.TELEGRAM_CHAT_ID || '').trim());
  return hasTgToken && hasTgChat;
}

/**
 * Computes 24-hour summary counters across `recentAnomalies` and `recentLogs`.
 *
 * @param {number} cutoffTs - Timestamp for 24 hours ago
 * @returns {object} Summary statistics object
 */
function compute24hLogSummary(cutoffTs) {
  const anomalies24h = recentAnomalies.filter((a) => a.ts >= cutoffTs);
  const critical24h = anomalies24h.filter((a) => a.severity === 'CRITICAL').length;
  const authBlocks24h = recentLogs.filter((l) => {
    const isSecCat = l.category === 'admin_auth' || l.category === 'security';
    return l.ts >= cutoffTs && isSecCat && l.level !== 'INFO';
  }).length;
  const rateLimits24h = recentLogs.filter(
    (l) => l.ts >= cutoffTs && l.category === 'rate_limit'
  ).length;

  return {
    anomalies24hCount: anomalies24h.length,
    critical24hCount: critical24h,
    authBlocks24hCount: authBlocks24h,
    rateLimits24hCount: rateLimits24h,
    totalBufferedLogs: recentLogs.length,
    totalBufferedAnomalies: recentAnomalies.length
  };
}

/**
 * Checks whether a log or anomaly entry matches the requested severity level filter.
 *
 * @param {object} item - Log or anomaly entry
 * @param {string} cleanLevel - Uppercase level filter (`ALL`, `WARN_PLUS`, `WARN`, etc.)
 * @returns {boolean} True if level matches
 */
function matchesLogLevel(item, cleanLevel) {
  if (cleanLevel === 'ALL') return true;
  const itemLvl = String(item.severity || item.level || 'INFO').toUpperCase();
  if (itemLvl === cleanLevel) return true;
  return cleanLevel === 'WARN_PLUS' && WARN_PLUS_LEVELS.has(itemLvl);
}

/**
 * Checks whether a log or anomaly entry matches a lowercase search query.
 *
 * @param {object} item - Log or anomaly entry
 * @param {string} search - Lowercase search substring
 * @returns {boolean} True if entry matches search query
 */
function matchesLogSearch(item, search) {
  if (!search) return true;
  const hay = [
    item.ruleId || item.event || '',
    item.title || '',
    item.message || '',
    item.ip || '',
    item.actor || '',
    item.category || ''
  ]
    .join(' ')
    .toLowerCase();
  return hay.includes(search);
}

/**
 * Builds the security monitoring dashboard snapshot with 24h KPIs, runtime metrics, and filtered rows.
 *
 * @param {object} [options={}] - Filter options (`{ mode, level, q, limit }`)
 * @returns {object} Security monitoring snapshot
 */
function getSecurityMonitoringSnapshot({
  mode = 'all',
  level = 'all',
  q = '',
  limit = DEFAULT_SNAPSHOT_LIMIT
} = {}) {
  const last24h = Date.now() - WINDOW_24H_MS;
  const mem = process.memoryUsage();
  const runtime = {
    uptimeSec: Math.round(process.uptime()),
    rssMb: Math.round(mem.rss / BYTES_PER_MB),
    heapUsedMb: Math.round(mem.heapUsed / BYTES_PER_MB),
    eventLoopLagMs: runtimeState.lastEventLoopLagMs,
    webhookConfigured: isExternalWebhookConfigured(),
    logFiles: {
      serverLog: SERVER_LOG_FILE,
      anomalyLog: ANOMALY_LOG_FILE
    }
  };

  const sourceList = mode === 'anomalies' ? recentAnomalies : recentLogs;
  const search = String(q || '').trim().toLowerCase();
  const cleanLevel = String(level || 'all').toUpperCase();
  const filtered = sourceList.filter(
    (item) => matchesLogLevel(item, cleanLevel) && matchesLogSearch(item, search)
  );
  const safeLimit = Math.min(
    MAX_SNAPSHOT_LIMIT,
    Math.max(MIN_SNAPSHOT_LIMIT, Number(limit) || DEFAULT_SNAPSHOT_LIMIT)
  );

  return {
    summary: compute24hLogSummary(last24h),
    runtime,
    recentAnomalies: recentAnomalies.slice(0, RECENT_ANOMALIES_PREVIEW_COUNT),
    rows: filtered.slice(0, safeLimit),
    totalFiltered: filtered.length
  };
}

/**
 * Truncates a log file on disk if it exists.
 *
 * @param {string} filePath - Target log file path
 */
function truncateLogFileSafe(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, '', 'utf8');
    }
  } catch (_err) {
    // Ignore file truncation errors
  }
}

/**
 * Clears in-memory and on-disk security logs (`anomalies` or `all`).
 *
 * @param {object} [options={}] - Clear options (`{ mode }`)
 * @returns {number} Number of cleared in-memory entries
 */
function clearSecurityLogs({ mode = 'all' } = {}) {
  let cleared = 0;
  if (mode === 'anomalies' || mode === 'all') {
    cleared += recentAnomalies.length;
    recentAnomalies.length = 0;
    truncateLogFileSafe(ANOMALY_LOG_FILE);
  }
  if (mode === 'all') {
    cleared += recentLogs.length;
    recentLogs.length = 0;
    truncateLogFileSafe(SERVER_LOG_FILE);
  }
  return cleared;
}

/**
 * Formats a single log or anomaly record as a CSV row string.
 *
 * @param {object} r - Log or anomaly record
 * @returns {string} Comma-separated CSV row
 */
function formatLogCsvRow(r) {
  const detailText = r.title ? `${r.title} — ${r.message}` : r.message || '';
  return [
    escapeCsvCell(r.id),
    escapeCsvCell(r.isoTime),
    escapeCsvCell(r.severity || r.level || 'INFO'),
    escapeCsvCell(r.category || 'anomaly'),
    escapeCsvCell(r.ruleId || r.event || ''),
    escapeCsvCell(r.ip || ''),
    escapeCsvCell(r.actor || ''),
    escapeCsvCell(detailText)
  ].join(',');
}

/**
 * Exports in-memory server logs or anomalies as a UTF-8 BOM CSV document.
 *
 * @param {object} [options={}] - Export options (`{ mode }`)
 * @returns {string} CSV document with UTF-8 BOM
 */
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

  const lines = rows.map(formatLogCsvRow);
  return `\uFEFF${[header, ...lines].join('\r\n')}\r\n`;
}

module.exports = {
  getSecurityMonitoringSnapshot,
  clearSecurityLogs,
  exportSecurityLogsAsCsv
};
