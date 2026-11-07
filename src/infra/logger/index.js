/**
 * Structured Server Logger & Security Anomaly Monitor Barrel (`src/infra/logger/index.js`).
 * Re-exports all logging, anomaly detection, security signal, request monitoring,
 * and admin log query helpers from `src/infra/logger/*`.
 *
 * @module src/infra/logger
 */
'use strict';

const {
  LOGS_DIR,
  SERVER_LOG_FILE,
  ANOMALY_LOG_FILE,
  getRequestClientIp,
  getSocketClientIp
} = require('./log-config');

const { logServerEvent } = require('./log-writer');

const {
  triggerAnomaly,
  dispatchExternalAnomalyAlert
} = require('./anomaly-alerts');

const { recordSecuritySignal } = require('./security-signals');

const {
  createRequestMonitoringMiddleware,
  startRuntimeAnomalyMonitor,
  stopRuntimeAnomalyMonitor
} = require('./request-monitor');

const {
  getSecurityMonitoringSnapshot,
  clearSecurityLogs,
  exportSecurityLogsAsCsv
} = require('./log-queries');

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
