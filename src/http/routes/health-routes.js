/**
 * Infrastructure health probe coalescing and `/api/health` + `/healthz` REST endpoints.
 *
 * @module src/http/routes/health-routes
 */
'use strict';

const { getPostgresHealth } = require('../../infra/db');
const { getRedisHealth } = require('../../infra/redis');
const {
  HEALTH_PROBE_CACHE_TTL_MS,
  HTTP_STATUS
} = require('../../config/server-constants');
const {
  state,
  getRealPlayersCount,
  getMaxRealPlayers
} = require('../../realtime/room-state');

let cachedHealthProbe = null;
let cachedHealthProbeExp = 0;
let inflightHealthProbe = null;

/**
 * Coalesces concurrent PostgreSQL and Redis health probes over a 1.5s TTL window.
 *
 * @returns {Promise<{pgHealth: object, redisHealth: object}>} Coalesced health status
 */
async function getHealthProbesCoalesced() {
  const now = Date.now();
  if (cachedHealthProbe && now < cachedHealthProbeExp) {
    return cachedHealthProbe;
  }
  if (inflightHealthProbe) {
    return inflightHealthProbe;
  }
  inflightHealthProbe = Promise.all([getPostgresHealth(), getRedisHealth()])
    .then(([pgHealth, redisHealth]) => {
      const res = { pgHealth, redisHealth };
      cachedHealthProbe = res;
      cachedHealthProbeExp = Date.now() + HEALTH_PROBE_CACHE_TTL_MS;
      return res;
    })
    .finally(() => {
      inflightHealthProbe = null;
    });
  return inflightHealthProbe;
}

/**
 * Handles `GET /api/health` and `GET /healthz` requests with database, Redis,
 * and room occupancy diagnostics.
 *
 * @param {import('express').Request} _req - Express request
 * @param {import('express').Response} res - Express response
 */
async function handleGetHealth(_req, res) {
  try {
    const { pgHealth, redisHealth } = await getHealthProbesCoalesced();
    const ok = Boolean(pgHealth && pgHealth.connected);
    return res.status(ok ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      ok,
      edition: 'nha-tho-online-web-3d',
      database: pgHealth,
      redis: redisHealth,
      onlineCount: state.players.size,
      realOnlineCount: getRealPlayersCount(),
      maxRealPlayers: getMaxRealPlayers(),
      waitingQueueCount: state.waitingQueue.length,
      uptimeSec: Math.round(process.uptime())
    });
  } catch (err) {
    return res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      ok: false,
      edition: 'nha-tho-online-web-3d',
      error: err.message || String(err)
    });
  }
}

/**
 * Registers health check endpoints on the Express application.
 *
 * @param {import('express').Application} app - Express application
 */
function registerHealthRoutes(app) {
  app.get('/api/health', handleGetHealth);
  app.get('/healthz', handleGetHealth);
}

module.exports = {
  getHealthProbesCoalesced,
  handleGetHealth,
  registerHealthRoutes
};
