/**
 * Express HTTP request monitoring middleware (flood protection, scanner detection,
 * 404/5xx tracking, slow request logging) and periodic runtime health monitor.
 *
 * @module src/infra/logger/request-monitor
 */
'use strict';

const {
  SUSPICIOUS_SCANNER_PATH_RE,
  runtimeState,
  getRequestClientIp
} = require('./log-config');
const { logServerEvent } = require('./log-writer');
const { triggerAnomaly } = require('./anomaly-alerts');
const { incrementSlidingWindow, recordSecuritySignal } = require('./security-signals');

/** Global `/api/*` rate-limit window (10 seconds) and max requests per IP */
const API_FLOOD_WINDOW_MS = 10 * 1000;
const API_FLOOD_MAX_REQ = 180;

/** Nanoseconds per millisecond divisor */
const NS_PER_MS = 1000000;

/** Slow HTTP request warning threshold in milliseconds */
const SLOW_HTTP_THRESHOLD_MS = 4500;

/** Maximum length of User-Agent string captured in scanner metadata */
const MAX_UA_LEN = 120;

/** Runtime monitor interval in milliseconds (15 seconds) */
const RUNTIME_MONITOR_INTERVAL_MS = 15000;

/** Event loop lag thresholds in milliseconds */
const LAG_WARN_THRESHOLD_MS = 650;
const LAG_CRIT_THRESHOLD_MS = 1800;

/** Process RSS memory usage thresholds in megabytes */
const RSS_WARN_THRESHOLD_MB = 850;
const RSS_CRIT_THRESHOLD_MB = 1200;

/** Bytes per megabyte */
const BYTES_PER_MB = 1024 * 1024;

/**
 * Checks whether an incoming `/api/*` request should be rate-limited.
 *
 * @param {string} urlPath - Clean URL pathname
 * @param {string} ip - Client IP address
 * @returns {number} Request count if rate limit exceeded, or 0 if allowed
 */
function checkApiFloodCount(urlPath, ip) {
  const isApiRoute = urlPath.startsWith('/api/') && !urlPath.startsWith('/api/tts');
  const isExternalIp = ip !== '127.0.0.1' && ip !== 'unknown';
  if (!isApiRoute || !isExternalIp) return 0;

  const apiCount = incrementSlidingWindow(`http_api_10s:${ip}`, API_FLOOD_WINDOW_MS);
  return apiCount > API_FLOOD_MAX_REQ ? apiCount : 0;
}

/**
 * Inspects a completed HTTP response and emits scanner, 5xx, 404, or slow-request signals.
 *
 * @param {object} req - Express request
 * @param {object} res - Express response
 * @param {string} urlPath - Clean URL pathname
 * @param {string} ip - Client IP
 * @param {bigint} startHr - High-resolution start timestamp
 */
function inspectCompletedRequest(req, res, urlPath, ip, startHr) {
  const status = res.statusCode;
  const durationMs = Number(process.hrtime.bigint() - startHr) / NS_PER_MS;

  if (SUSPICIOUS_SCANNER_PATH_RE.test(urlPath)) {
    const ua = String((req.headers && req.headers['user-agent']) || '').slice(0, MAX_UA_LEN);
    recordSecuritySignal('http_scanner_probe', {
      ip,
      pathUrl: urlPath,
      statusCode: status,
      meta: { method: req.method, ua }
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
    return;
  }

  if (status === 404 && !urlPath.startsWith('/music/') && !urlPath.endsWith('.map')) {
    recordSecuritySignal('http_404', { ip, pathUrl: urlPath, statusCode: 404 });
    return;
  }

  if (durationMs >= SLOW_HTTP_THRESHOLD_MS && !urlPath.startsWith('/api/tts')) {
    const roundedMs = Math.round(durationMs);
    logServerEvent({
      level: 'WARN',
      category: 'performance',
      event: 'slow_http_request',
      message: `Yêu cầu HTTP chậm (${roundedMs}ms): ${req.method} ${urlPath}`,
      ip,
      statusCode: status,
      meta: { durationMs: roundedMs, method: req.method, path: urlPath }
    });
  }
}

/**
 * Creates the Express middleware for global API flood protection and response telemetry.
 *
 * @returns {Function} Express middleware `(req, res, next)`
 */
function createRequestMonitoringMiddleware() {
  return (req, res, next) => {
    const startHr = process.hrtime.bigint();
    const urlPath = String(req.originalUrl || req.url || '/').split('?')[0];
    const ip = getRequestClientIp(req);

    const floodCount = checkApiFloodCount(urlPath, ip);
    if (floodCount > 0) {
      recordSecuritySignal('http_api_flood', {
        ip,
        pathUrl: urlPath,
        statusCode: 429,
        detail: `${floodCount} req / 10s`
      });
      res.setHeader('Retry-After', '5');
      return res.status(429).json({
        ok: false,
        code: 'TOO_MANY_REQUESTS',
        error: 'Bạn gửi yêu cầu quá nhanh, vui lòng thử lại sau vài giây.'
      });
    }

    res.on('finish', () => inspectCompletedRequest(req, res, urlPath, ip, startHr));
    return next();
  };
}

/**
 * Checks Node.js event loop lag and process memory usage and emits anomalies if degraded.
 *
 * @param {number} lagMs - Measured event loop lag in milliseconds
 */
function checkProcessResourceAnomalies(lagMs) {
  const mem = process.memoryUsage();
  const rssMb = Math.round(mem.rss / BYTES_PER_MB);
  const heapUsedMb = Math.round(mem.heapUsed / BYTES_PER_MB);

  if (lagMs > LAG_WARN_THRESHOLD_MS) {
    triggerAnomaly({
      severity: lagMs > LAG_CRIT_THRESHOLD_MS ? 'CRITICAL' : 'WARN',
      ruleId: 'HIGH_EVENT_LOOP_LAG',
      title: 'Độ trễ Event Loop Node.js cao bất thường',
      message: `Event loop bị nghẽn ${lagMs}ms (RAM RSS: ${rssMb}MB, Heap: ${heapUsedMb}MB).`,
      count: 1,
      meta: { eventLoopLagMs: lagMs, rssMb, heapUsedMb }
    });
  }

  if (rssMb > RSS_WARN_THRESHOLD_MB) {
    triggerAnomaly({
      severity: rssMb > RSS_CRIT_THRESHOLD_MB ? 'CRITICAL' : 'WARN',
      ruleId: 'HIGH_MEMORY_USAGE',
      title: 'Mức sử dụng bộ nhớ RAM Server cao',
      message: `Tiến trình Node.js đang dùng ${rssMb}MB RSS (Heap: ${heapUsedMb}MB).`,
      count: 1,
      meta: { rssMb, heapUsedMb }
    });
  }
}

/**
 * Evaluates PostgreSQL and Redis connectivity via `checkInfraHealth` callback.
 *
 * @param {Function} checkInfraHealth - Async health provider
 * @returns {Promise<void>}
 */
async function evaluateInfraHealthAnomalies(checkInfraHealth) {
  if (typeof checkInfraHealth !== 'function') return;
  try {
    const { pgHealth, redisHealth } = await checkInfraHealth();
    if (pgHealth && pgHealth.connected === false) {
      triggerAnomaly({
        severity: 'CRITICAL',
        ruleId: 'POSTGRES_DISCONNECTED',
        title: 'Mất kết nối cơ sở dữ liệu PostgreSQL',
        message: `PostgreSQL không phản hồi: ${pgHealth.error || 'disconnected'}`,
        count: 1
      });
    }
    if (redisHealth && redisHealth.enabled && redisHealth.connected === false) {
      triggerAnomaly({
        severity: 'WARN',
        ruleId: 'REDIS_FALLBACK_ACTIVE',
        title: 'Redis Cache mất kết nối (đang chạy chế độ Fallback RAM)',
        message: `Redis không phản hồi: ${redisHealth.error || 'disconnected'}`,
        count: 1
      });
    }
  } catch (_err) {
    // Ignore transient health check callback errors
  }
}

/**
 * Starts the periodic 15-second runtime and infrastructure anomaly monitor.
 *
 * @param {object} [options={}] - Monitor configuration (`{ io, checkInfraHealth }`)
 */
function startRuntimeAnomalyMonitor({ io, checkInfraHealth } = {}) {
  if (io) runtimeState.registeredIo = io;
  if (runtimeState.runtimeMonitorTimer) {
    clearInterval(runtimeState.runtimeMonitorTimer);
  }

  let expectedTick = Date.now() + RUNTIME_MONITOR_INTERVAL_MS;
  runtimeState.runtimeMonitorTimer = setInterval(async () => {
    const now = Date.now();
    runtimeState.lastEventLoopLagMs = Math.max(0, now - expectedTick);
    expectedTick = now + RUNTIME_MONITOR_INTERVAL_MS;

    checkProcessResourceAnomalies(runtimeState.lastEventLoopLagMs);
    await evaluateInfraHealthAnomalies(checkInfraHealth);
  }, RUNTIME_MONITOR_INTERVAL_MS);

  if (typeof runtimeState.runtimeMonitorTimer.unref === 'function') {
    runtimeState.runtimeMonitorTimer.unref();
  }
}

/**
 * Stops the periodic runtime anomaly monitor timer if active.
 */
function stopRuntimeAnomalyMonitor() {
  if (runtimeState.runtimeMonitorTimer) {
    clearInterval(runtimeState.runtimeMonitorTimer);
    runtimeState.runtimeMonitorTimer = null;
  }
}

module.exports = {
  createRequestMonitoringMiddleware,
  startRuntimeAnomalyMonitor,
  stopRuntimeAnomalyMonitor
};
