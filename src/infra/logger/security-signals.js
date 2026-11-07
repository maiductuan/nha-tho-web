/**
 * Sliding-window security signal counters and rule handlers for brute-force,
 * unauthorized admin probing, CSRF violations, rate-limit floods, and 404/5xx spikes.
 *
 * @module src/infra/logger/security-signals
 */
'use strict';

const {
  MAX_SIGNAL_ACTORS,
  signalWindows,
  maskIpForDisplay
} = require('./log-config');
const { logServerEvent } = require('./log-writer');
const { triggerAnomaly } = require('./anomaly-alerts');

/** Sliding window durations in milliseconds */
const WINDOW_1_MIN_MS = 60 * 1000;
const WINDOW_2_MIN_MS = 2 * 60 * 1000;
const WINDOW_5_MIN_MS = 5 * 60 * 1000;

/** Thresholds for anomaly escalation */
const THRESHOLD_LOGIN_FAIL = 3;
const THRESHOLD_ADMIN_PROBE_WARN = 4;
const THRESHOLD_ADMIN_PROBE_CRIT = 10;
const THRESHOLD_CSRF_BLOCK = 2;
const THRESHOLD_TTS_ABUSE = 3;
const THRESHOLD_CHAT_FLOOD = 8;
const THRESHOLD_DONATION_SPAM = 3;
const THRESHOLD_SCANNER_CRIT = 5;
const THRESHOLD_HTTP_404_BURST = 25;
const THRESHOLD_HTTP_5XX_SPIKE = 5;

/**
 * Increments a sliding-window counter for `bucketKey` and evicts oldest actors when full.
 *
 * @param {string} bucketKey - Counter key (`signal:actor`)
 * @param {number} windowMs - Window duration in milliseconds
 * @returns {number} Updated count within the active window
 */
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

/**
 * Handles `admin_login_fail` signals and triggers brute-force alerts after 3 failures.
 *
 * @param {object} ctx - Normalized signal context
 */
function onAdminLoginFail({ cleanIp, keyActor, actor, detail, meta }) {
  const count = incrementSlidingWindow(`login_fail:${keyActor}`, WINDOW_5_MIN_MS);
  const suffix = detail ? `: ${detail}` : '';
  logServerEvent({
    level: 'WARN',
    category: 'admin_auth',
    event: 'login_failed',
    message: `Đăng nhập Admin thất bại (${count} lần / 5 phút)${suffix}`,
    ip: cleanIp,
    actor,
    statusCode: 401,
    meta
  });
  if (count >= THRESHOLD_LOGIN_FAIL) {
    triggerAnomaly({
      severity: 'CRITICAL',
      ruleId: 'BRUTE_FORCE_ADMIN_LOGIN',
      title: 'Dò mật khẩu Admin (Brute-force Login)',
      message: `IP ${cleanIp} đã nhập sai mật khẩu Admin ${count} lần liên tiếp trong 5 phút.`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `admin_login_lockout` signals when an IP hits HTTP 429 login lockout.
 *
 * @param {object} ctx - Normalized signal context
 */
function onAdminLoginLockout({ cleanIp, actor, detail, meta }) {
  const suffix = detail ? `: ${detail}` : '';
  logServerEvent({
    level: 'CRITICAL',
    category: 'admin_auth',
    event: 'login_lockout',
    message: `Tạm khóa đăng nhập Admin do vượt ngưỡng thử mật khẩu${suffix}`,
    ip: cleanIp,
    actor,
    statusCode: 429,
    meta
  });
  triggerAnomaly({
    severity: 'CRITICAL',
    ruleId: 'ADMIN_LOGIN_LOCKOUT',
    title: 'Khóa tạm thời IP tấn công đăng nhập Admin',
    message: `IP ${cleanIp} bị chặn đăng nhập Admin (HTTP 429 Lockout) do thử mật khẩu quá nhiều lần.`,
    ip: cleanIp,
    actor,
    count: 5,
    meta
  });
}

/**
 * Handles `admin_unauth_probe` signals for unauthenticated Admin API/Socket calls.
 *
 * @param {object} ctx - Normalized signal context
 */
function onAdminUnauthProbe({ cleanIp, keyActor, actor, pathUrl, statusCode, detail, meta }) {
  const count = incrementSlidingWindow(`admin_probe:${keyActor}`, WINDOW_2_MIN_MS);
  const targetLabel = pathUrl || detail || 'admin';
  logServerEvent({
    level: 'WARN',
    category: 'security',
    event: 'unauthorized_admin_access',
    message: `Truy cập trái phép API/Socket Admin (${targetLabel})`,
    ip: cleanIp,
    actor,
    statusCode: statusCode || 401,
    meta
  });
  if (count >= THRESHOLD_ADMIN_PROBE_WARN) {
    triggerAnomaly({
      severity: count >= THRESHOLD_ADMIN_PROBE_CRIT ? 'CRITICAL' : 'WARN',
      ruleId: 'UNAUTHORIZED_ADMIN_PROBING',
      title: 'Dò quét trái phép khu vực Quản trị (Admin API / Socket)',
      message: `Nguồn ${keyActor} đã gửi ${count} yêu cầu không có quyền Admin trong 2 phút (${pathUrl || detail}).`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `csrf_or_origin_blocked` signals when Origin or CSRF validation fails.
 *
 * @param {object} ctx - Normalized signal context
 */
function onCsrfOrOriginBlocked({ cleanIp, keyActor, actor, pathUrl, detail, meta }) {
  const count = incrementSlidingWindow(`csrf_block:${keyActor}`, WINDOW_5_MIN_MS);
  logServerEvent({
    level: 'WARN',
    category: 'security',
    event: 'csrf_or_origin_rejected',
    message: `Chặn yêu cầu sai CSRF / Cross-Origin tại ${pathUrl || 'admin'} (${detail})`,
    ip: cleanIp,
    actor,
    statusCode: 403,
    meta
  });
  if (count >= THRESHOLD_CSRF_BLOCK) {
    triggerAnomaly({
      severity: 'CRITICAL',
      ruleId: 'CSRF_OR_ORIGIN_VIOLATION',
      title: 'Phát hiện giả mạo yêu cầu Cross-Origin / sai CSRF Token',
      message: `IP ${cleanIp} bị từ chối ${count} lần do sai Origin hoặc CSRF token trên ${pathUrl || 'API Admin'}.`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `tts_abuse` signals when the AI voice endpoint blocks abusive requests.
 *
 * @param {object} ctx - Normalized signal context
 */
function onTtsAbuse({ cleanIp, keyActor, actor, statusCode, detail, meta }) {
  const count = incrementSlidingWindow(`tts_abuse:${keyActor}`, WINDOW_2_MIN_MS);
  const code = statusCode || 429;
  logServerEvent({
    level: 'WARN',
    category: 'rate_limit',
    event: 'tts_request_blocked',
    message: `Chặn yêu cầu TTS bất thường (${detail || code})`,
    ip: cleanIp,
    actor,
    statusCode: code,
    meta
  });
  if (count >= THRESHOLD_TTS_ABUSE) {
    triggerAnomaly({
      severity: 'WARN',
      ruleId: 'TTS_ABUSE_OR_SCRAPING',
      title: 'Lạm dụng hoặc cào API Giọng đọc AI (TTS)',
      message: `IP ${cleanIp} đã bị chặn ${count} lần tại endpoint TTS trong 2 phút (${detail}).`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `chat_or_candle_flood` signals when chat or candle rate limits are exceeded.
 *
 * @param {object} ctx - Normalized signal context
 */
function onChatOrCandleFlood({ cleanIp, keyActor, actor, detail, meta }) {
  const count = incrementSlidingWindow(`flood:${keyActor}`, WINDOW_1_MIN_MS);
  if (count >= THRESHOLD_CHAT_FLOOD) {
    triggerAnomaly({
      severity: 'WARN',
      ruleId: 'CHAT_OR_CANDLE_FLOOD',
      title: 'Spam Chat / Thắp Nến liên tục vượt tốc độ',
      message: `Người chơi / IP ${keyActor} đã chạm giới hạn chống spam ${count} lần trong 60 giây (${detail}).`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `donation_spam` signals when Honor Board submissions are rate-limited.
 *
 * @param {object} ctx - Normalized signal context
 */
function onDonationSpam({ cleanIp, keyActor, actor, detail, meta }) {
  const count = incrementSlidingWindow(`don_spam:${keyActor}`, WINDOW_2_MIN_MS);
  logServerEvent({
    level: 'WARN',
    category: 'rate_limit',
    event: 'donation_submission_blocked',
    message: `Chặn gửi Công Ích liên tục (${detail})`,
    ip: cleanIp,
    actor,
    meta
  });
  if (count >= THRESHOLD_DONATION_SPAM) {
    triggerAnomaly({
      severity: 'WARN',
      ruleId: 'DONATION_SPAM_ATTEMPT',
      title: 'Spam gửi yêu cầu Bảng Vàng Công Ích',
      message: `Đối tượng ${keyActor} đã gửi yêu cầu Công Ích bị từ chối ${count} lần trong 2 phút (${detail}).`,
      ip: cleanIp,
      actor,
      count,
      meta
    });
  }
}

/**
 * Handles `http_scanner_probe` signals when requests target known vulnerability paths.
 *
 * @param {object} ctx - Normalized signal context
 */
function onHttpScannerProbe({ cleanIp, keyActor, actor, pathUrl, statusCode, meta }) {
  const count = incrementSlidingWindow(`scanner:${keyActor}`, WINDOW_5_MIN_MS);
  triggerAnomaly({
    severity: count >= THRESHOLD_SCANNER_CRIT ? 'CRITICAL' : 'WARN',
    ruleId: 'HTTP_VULN_SCANNER_PROBE',
    title: 'Bot dò quét lỗ hổng tự động (Vulnerability Scanner)',
    message: `IP ${cleanIp} đang dò đường dẫn nhạy cảm: "${pathUrl}" (HTTP ${statusCode || 404}).`,
    ip: cleanIp,
    actor,
    count,
    meta: { path: pathUrl, ...meta }
  });
}

/**
 * Handles `http_404` signals and triggers an anomaly on 404 enumeration bursts.
 *
 * @param {object} ctx - Normalized signal context
 */
function onHttp404({ cleanIp, keyActor, actor, pathUrl }) {
  const count = incrementSlidingWindow(`http404:${keyActor}`, WINDOW_1_MIN_MS);
  if (count >= THRESHOLD_HTTP_404_BURST) {
    triggerAnomaly({
      severity: 'WARN',
      ruleId: 'HTTP_404_ENUMERATION_BURST',
      title: 'Dò quét hàng loạt đường dẫn không tồn tại (404 Burst)',
      message: `IP ${cleanIp} đã gây ra ${count} lỗi HTTP 404 trong 60 giây (gần nhất: "${pathUrl}").`,
      ip: cleanIp,
      actor,
      count,
      meta: { path: pathUrl }
    });
  }
}

/**
 * Handles `http_5xx` server error signals and triggers an anomaly on 5xx spikes.
 *
 * @param {object} ctx - Normalized signal context
 */
function onHttp5xx({ cleanIp, actor, pathUrl, statusCode, meta }) {
  const count = incrementSlidingWindow('http5xx:global', WINDOW_1_MIN_MS);
  logServerEvent({
    level: 'ERROR',
    category: 'http_error',
    event: 'http_5xx_response',
    message: `Lỗi máy chủ HTTP ${statusCode} tại ${pathUrl}`,
    ip: cleanIp,
    actor,
    statusCode,
    meta
  });
  if (count >= THRESHOLD_HTTP_5XX_SPIKE) {
    triggerAnomaly({
      severity: 'CRITICAL',
      ruleId: 'HTTP_5XX_ERROR_SPIKE',
      title: 'Tăng đột biến lỗi máy chủ (HTTP 5xx Spike)',
      message: `Hệ thống ghi nhận ${count} phản hồi lỗi HTTP 5xx trong 60 giây (gần nhất: ${statusCode} tại ${pathUrl}).`,
      ip: cleanIp,
      count,
      meta: { path: pathUrl, statusCode }
    });
  }
}

/**
 * Handles `socket_conn_flood` signals when an IP exceeds concurrent WebSocket limits.
 *
 * @param {object} ctx - Normalized signal context
 */
function onSocketConnFlood({ cleanIp, actor, detail, meta }) {
  triggerAnomaly({
    severity: 'CRITICAL',
    ruleId: 'SOCKET_CONNECTION_FLOOD',
    title: 'Chặn mở quá nhiều kết nối Socket.IO từ 1 IP (Connection Flood)',
    message: `IP ${cleanIp} cố mở vượt giới hạn kết nối WebSocket đồng thời (${detail}).`,
    ip: cleanIp,
    actor,
    count: 1,
    meta
  });
}

/**
 * Handles `socket_packet_flood` signals when the Socket.IO packet circuit breaker trips.
 *
 * @param {object} ctx - Normalized signal context
 */
function onSocketPacketFlood({ cleanIp, actor, detail, meta }) {
  triggerAnomaly({
    severity: 'CRITICAL',
    ruleId: 'SOCKET_PACKET_FLOOD',
    title: 'Tự động ngắt Socket bắn gói tin quá tốc độ (Packet Flood Circuit Breaker)',
    message: `Đã tự động ngắt kết nối Socket từ IP ${cleanIp} do bắn gói tin liên tục vượt ngưỡng an toàn (${detail}).`,
    ip: cleanIp,
    actor,
    count: 1,
    meta
  });
}

/**
 * Handles `http_api_flood` signals when an IP exceeds the global `/api/*` rate limit.
 *
 * @param {object} ctx - Normalized signal context
 */
function onHttpApiFlood({ cleanIp, actor, pathUrl, detail, meta }) {
  triggerAnomaly({
    severity: 'WARN',
    ruleId: 'HTTP_API_FLOOD',
    title: 'Chặn IP gọi API HTTP quá tốc độ (HTTP Rate-Limit)',
    message: `IP ${cleanIp} vượt ngưỡng gọi API tổng quát tại ${pathUrl} (${detail}).`,
    ip: cleanIp,
    actor,
    count: 1,
    meta
  });
}

/** Dispatch table mapping security signal names to their handlers */
const SIGNAL_HANDLER_MAP = {
  admin_login_fail: onAdminLoginFail,
  admin_login_lockout: onAdminLoginLockout,
  admin_unauth_probe: onAdminUnauthProbe,
  csrf_or_origin_blocked: onCsrfOrOriginBlocked,
  tts_abuse: onTtsAbuse,
  chat_or_candle_flood: onChatOrCandleFlood,
  donation_spam: onDonationSpam,
  http_scanner_probe: onHttpScannerProbe,
  http_404: onHttp404,
  http_5xx: onHttp5xx,
  socket_conn_flood: onSocketConnFlood,
  socket_packet_flood: onSocketPacketFlood,
  http_api_flood: onHttpApiFlood
};

/**
 * Records a security signal and evaluates sliding-window anomaly rules.
 *
 * @param {string} signalType - Identifier of the security signal
 * @param {object} [options={}] - Signal context details
 */
function recordSecuritySignal(signalType, options = {}) {
  const handler = SIGNAL_HANDLER_MAP[signalType];
  if (!handler) return;

  const cleanIp = maskIpForDisplay(options.ip || '');
  const keyActor = cleanIp !== 'unknown' ? cleanIp : options.actor || 'global';
  handler({
    cleanIp,
    keyActor,
    actor: options.actor || '',
    pathUrl: options.pathUrl || '',
    statusCode: options.statusCode !== undefined ? options.statusCode : null,
    detail: options.detail || '',
    meta: options.meta || {}
  });
}

module.exports = {
  incrementSlidingWindow,
  recordSecuritySignal
};
