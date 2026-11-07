/**
 * @fileoverview Authenticated HTTP API client, Socket.IO command emitter,
 * session redirect handler, and PostgreSQL/Redis health indicator updater.
 */

import { HTTP_STATUS_UNAUTHORIZED } from './admin-config.js';
import { adminState } from './state.js';

const LOGIN_EXPIRED_PATH = '/admin/login?reason=expired';
const LOGIN_BASE_PATH = '/admin/login';
const HEALTH_API_PATH = '/api/health';

/**
 * Safely disconnects the active admin Socket.IO connection and redirects to the login page.
 * @param {boolean} [expired=true] - Whether to append `?reason=expired` to the login URL.
 * @returns {void}
 */
export function redirectToLogin(expired = true) {
  if (adminState.socket) {
    try {
      adminState.socket.disconnect();
    } catch (_err) {
      // Ignore socket disconnect errors during navigation redirect.
    }
  }
  const targetLocation = expired ? LOGIN_EXPIRED_PATH : LOGIN_BASE_PATH;
  window.location.replace(targetLocation);
}

/**
 * Performs a same-origin fetch request to a relative Admin API path with CSRF protection.
 * @param {string} endpointPath - Relative API path starting with `/`.
 * @param {RequestInit} [requestOptions={}] - Fetch options (method, headers, body).
 * @returns {Promise<Response>} HTTP response object.
 */
export async function adminFetch(endpointPath, requestOptions = {}) {
  if (typeof endpointPath !== 'string' || !endpointPath.startsWith('/')) {
    throw new Error('Invalid relative API path');
  }
  const headers = new Headers(requestOptions.headers || {});
  if (adminState.csrfToken) {
    headers.set('X-Admin-CSRF', adminState.csrfToken);
  }
  const fetchOptions = {
    ...requestOptions,
    credentials: 'same-origin',
    headers
  };
  const res = await fetch(endpointPath, fetchOptions);
  if (res.status === HTTP_STATUS_UNAUTHORIZED) {
    redirectToLogin(true);
    throw new Error('Phiên đăng nhập Admin đã hết hạn');
  }
  return res;
}

/**
 * Performs an authenticated admin fetch and parses the JSON body safely.
 * @param {string} endpointPath - Relative API path starting with `/`.
 * @param {RequestInit} [requestOptions={}] - Fetch options.
 * @returns {Promise<Record<string, any>>} Parsed JSON object or empty object on failure.
 */
export async function fetchJson(endpointPath, requestOptions = {}) {
  const res = await adminFetch(endpointPath, requestOptions);
  try {
    return await res.json();
  } catch (_err) {
    // Return empty fallback object if response body is not valid JSON.
    return {};
  }
}

/**
 * Emits an authenticated Socket.IO admin event and redirects if the session is unauthorized.
 * @param {string} eventName - Socket.IO event name (e.g., `admin:updateSettings`).
 * @param {unknown} [payload] - Optional event payload object.
 * @param {((res: any) => void)} [callback] - Optional acknowledgment callback.
 * @returns {void}
 */
export function emitAdmin(eventName, payload, callback) {
  if (!adminState.socket) return;
  const handleAck = (res) => {
    if (res && res.code === 'UNAUTHORIZED') {
      redirectToLogin(true);
      return;
    }
    if (typeof callback === 'function') {
      callback(res);
    }
  };
  if (payload !== undefined) {
    adminState.socket.emit(eventName, payload, handleAck);
  } else {
    adminState.socket.emit(eventName, handleAck);
  }
}

/**
 * Computes the status label and CSS state for the PostgreSQL + Redis health chip.
 * @param {Record<string, any> | null} healthData - JSON payload from `/api/health`.
 * @returns {{ allHealthy: boolean, labelText: string }} Normalized health display info.
 */
function parseInfraHealthDisplay(healthData) {
  const dbSection = healthData && healthData.database;
  const redisSection = healthData && healthData.redis;
  const pgOk = Boolean(dbSection && dbSection.connected);
  const redisOk = Boolean(redisSection && redisSection.connected);
  const redisStats = redisSection && redisSection.stats;
  const cacheHits = (redisStats && redisStats.hits) || 0;

  if (pgOk && redisOk) {
    return { allHealthy: true, labelText: `Online (${cacheHits} hits)` };
  }
  if (pgOk) {
    return { allHealthy: false, labelText: 'PG OK • Redis Fallback' };
  }
  return { allHealthy: false, labelText: 'Mất kết nối PG' };
}

/**
 * Polls `/api/health` and updates the topbar PostgreSQL & Redis status badge.
 * @returns {Promise<void>}
 */
export async function refreshInfraHealth() {
  const statInfraChip = document.getElementById('stat-infra-chip');
  const statInfraText = document.getElementById('stat-infra-text');
  if (!statInfraText || !statInfraChip) return;

  try {
    const res = await fetch(HEALTH_API_PATH, { cache: 'no-store' });
    const healthData = await res.json();
    const { allHealthy, labelText } = parseInfraHealthDisplay(healthData);
    statInfraChip.classList.toggle('infra-ok', allHealthy);
    statInfraChip.classList.toggle('infra-warn', !allHealthy);
    statInfraText.textContent = labelText;
  } catch (_err) {
    // Mark infrastructure badge as offline when health check request fails.
    statInfraChip.classList.remove('infra-ok');
    statInfraChip.classList.add('infra-warn');
    statInfraText.textContent = 'Ngoại tuyến';
  }
}
