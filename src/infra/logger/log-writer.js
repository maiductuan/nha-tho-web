/**
 * JSONL disk persistence, log file rotation, startup ring-buffer hydration,
 * and structured `logServerEvent` emission.
 *
 * @module src/infra/logger/log-writer
 */
'use strict';

const fs = require('fs');
const {
  LOGS_DIR,
  SERVER_LOG_FILE,
  ANOMALY_LOG_FILE,
  MAX_LOG_FILE_BYTES,
  MAX_RECENT_LOGS,
  MAX_RECENT_ANOMALIES,
  recentLogs,
  recentAnomalies,
  nextLogSeqId,
  pushRingBuffer,
  maskIpForDisplay,
  sanitizeMeta
} = require('./log-config');

/** Maximum length of a log message string */
const MAX_LOG_MESSAGE_LEN = 500;

/** Maximum length of an actor identifier string */
const MAX_ACTOR_LEN = 80;

/** Icon lookup map by log severity level */
const LEVEL_ICON_MAP = {
  CRITICAL: '🚨',
  ERROR: '❌',
  WARN: '⚠️'
};

/**
 * Ensures the `data/logs` directory exists on disk.
 */
function ensureLogsDir() {
  try {
    if (!fs.existsSync(LOGS_DIR)) {
      fs.mkdirSync(LOGS_DIR, { recursive: true });
    }
  } catch (_err) {
    // Ignore directory creation failure on read-only filesystems
  }
}

/**
 * Deletes an existing `.1` backup log file before rotation.
 *
 * @param {string} backupPath - Backup file path
 */
function unlinkBackupSafe(backupPath) {
  try {
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
    }
  } catch (_err) {
    // Ignore unlink error during log rotation
  }
}

/**
 * Rotates `filePath` to `${filePath}.1` if its size reaches `MAX_LOG_FILE_BYTES`.
 *
 * @param {string} filePath - Target JSONL file path
 */
function rotateFileIfNeededSync(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const st = fs.statSync(filePath);
    if (st.size >= MAX_LOG_FILE_BYTES) {
      const backupPath = `${filePath}.1`;
      unlinkBackupSafe(backupPath);
      fs.renameSync(filePath, backupPath);
    }
  } catch (_err) {
    // Ignore rotation errors so logging never crashes the server
  }
}

/**
 * Appends a single JSON object as a newline-delimited record to `filePath`.
 *
 * @param {string} filePath - Target JSONL file path
 * @param {object} entry - Structured log record
 */
function appendJsonLine(filePath, entry) {
  try {
    ensureLogsDir();
    rotateFileIfNeededSync(filePath);
    fs.appendFile(filePath, `${JSON.stringify(entry)}\n`, 'utf8', () => {
      // Async fire-and-forget log write callback
    });
  } catch (_err) {
    // Ignore disk write failures
  }
}

/**
 * Safely parses a single JSONL line into an object or null.
 *
 * @param {string} line - Raw JSON line
 * @returns {object|null} Parsed object or null
 */
function parseJsonLineSafe(line) {
  try {
    const obj = JSON.parse(line);
    return obj && typeof obj === 'object' ? obj : null;
  } catch (_err) {
    // Skip malformed JSON line
    return null;
  }
}

/**
 * Loads up to `maxItems` trailing JSON records from a JSONL file on disk.
 *
 * @param {string} filePath - Source JSONL file path
 * @param {number} maxItems - Maximum tail entries to parse
 * @returns {object[]} Parsed log objects in chronological order
 */
function loadTailJsonLinesSync(filePath, maxItems) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const content = fs.readFileSync(filePath, 'utf8');
    const slice = content.split(/\r?\n/).filter(Boolean).slice(-maxItems);
    const parsed = [];
    for (const line of slice) {
      const obj = parseJsonLineSafe(line);
      if (obj) parsed.push(obj);
    }
    return parsed;
  } catch (_err) {
    // Return empty list if log file cannot be read
    return [];
  }
}

/**
 * Hydrates the in-memory `recentLogs` and `recentAnomalies` buffers from disk on startup.
 */
function hydrateRecentLogsFromDisk() {
  ensureLogsDir();
  const loadedLogs = loadTailJsonLinesSync(SERVER_LOG_FILE, MAX_RECENT_LOGS);
  recentLogs.splice(0, recentLogs.length, ...loadedLogs.reverse());
  const loadedAnomalies = loadTailJsonLinesSync(ANOMALY_LOG_FILE, MAX_RECENT_ANOMALIES);
  recentAnomalies.splice(0, recentAnomalies.length, ...loadedAnomalies.reverse());
}

hydrateRecentLogsFromDisk();

/**
 * Formats and writes a structured log entry to stdout unless `SILENT_SERVER_LOGS=1`.
 *
 * @param {object} entry - Normalized log entry
 */
function writeLogEntryToStdout(entry) {
  if (process.env.SILENT_SERVER_LOGS === '1') return;
  const icon = LEVEL_ICON_MAP[entry.level] || '📝';
  const ipTag = entry.ip ? ` [ip=${entry.ip}]` : '';
  const actorTag = entry.actor ? ` [actor=${entry.actor}]` : '';
  process.stdout.write(
    ` ${icon} [${entry.isoTime}] [${entry.level}:${entry.category}:${entry.event}]${ipTag}${actorTag} ${entry.message}\n`
  );
}

/**
 * Normalizes raw event parameters into a structured server log entry object.
 *
 * @param {object} opts - Event options
 * @returns {object} Normalized log entry
 */
function buildServerLogEntry(opts = {}) {
  const now = Date.now();
  const numStatus = Number(opts.statusCode);
  return {
    id: nextLogSeqId(),
    ts: now,
    isoTime: new Date(now).toISOString(),
    level: String(opts.level || 'INFO').toUpperCase(),
    category: String(opts.category || 'system'),
    event: String(opts.event || 'server_event'),
    message: String(opts.message || '').slice(0, MAX_LOG_MESSAGE_LEN),
    ip: opts.ip ? maskIpForDisplay(opts.ip) : '',
    actor: String(opts.actor || '').slice(0, MAX_ACTOR_LEN),
    statusCode: Number.isFinite(numStatus) && opts.statusCode !== null ? numStatus : null,
    meta: sanitizeMeta(opts.meta)
  };
}

/**
 * Records a structured server event into the in-memory ring buffer, `server.jsonl`, and stdout.
 *
 * @param {object} [options={}] - Log event fields
 * @returns {object} Recorded log entry
 */
function logServerEvent(options = {}) {
  const entry = buildServerLogEntry(options);
  pushRingBuffer(recentLogs, entry, MAX_RECENT_LOGS);
  appendJsonLine(SERVER_LOG_FILE, entry);
  writeLogEntryToStdout(entry);
  return entry;
}

module.exports = {
  ensureLogsDir,
  rotateFileIfNeededSync,
  appendJsonLine,
  loadTailJsonLinesSync,
  hydrateRecentLogsFromDisk,
  logServerEvent
};
