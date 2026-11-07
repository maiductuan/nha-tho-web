/**
 * Admin concurrent users (CCU) and traffic timeline metrics repository (`web_traffic_metrics`).
 * Persists 1-minute traffic buckets and aggregates multi-resolution timelines (1h..30d).
 *
 * @module src/infra/db/traffic-repo
 */
'use strict';

const {
  formatViDateTime,
  escapeCsvCell,
  buildParamPlaceholders
} = require('./db-config');
const { pool } = require('./pool');

/** Time unit constants in milliseconds */
const MINUTE_MS = 60000;
const FIVE_MIN_MS = 5 * MINUTE_MS;
const FIFTEEN_MIN_MS = 15 * MINUTE_MS;
const HOUR_MS = 3600 * 1000;
const TWO_HOURS_MS = 2 * HOUR_MS;
const SIX_HOURS_MS = 6 * HOUR_MS;
const DAY_MS = 86400 * 1000;
const SEVEN_DAYS_MS = 7 * DAY_MS;
const THIRTY_DAYS_MS = 30 * DAY_MS;

/** Traffic metric retention constants */
const DEFAULT_RETENTION_DAYS = 35;
const MIN_RETENTION_DAYS = 7;

/** Supported timeline range specifications */
const TRAFFIC_RANGE_SPECS = {
  '1h': {
    key: '1h',
    durationMs: HOUR_MS,
    bucketMs: MINUTE_MS,
    label: '1 giờ qua (mỗi 1 phút)'
  },
  '6h': {
    key: '6h',
    durationMs: SIX_HOURS_MS,
    bucketMs: FIVE_MIN_MS,
    label: '6 giờ qua (mỗi 5 phút)'
  },
  '24h': {
    key: '24h',
    durationMs: 24 * HOUR_MS,
    bucketMs: FIFTEEN_MIN_MS,
    label: '24 giờ qua (mỗi 15 phút)'
  },
  '7d': {
    key: '7d',
    durationMs: SEVEN_DAYS_MS,
    bucketMs: TWO_HOURS_MS,
    label: '7 ngày qua (mỗi 2 giờ)'
  },
  '30d': {
    key: '30d',
    durationMs: THIRTY_DAYS_MS,
    bucketMs: SIX_HOURS_MS,
    label: '30 ngày qua (mỗi 6 giờ)'
  }
};

/**
 * Records or updates a 1-minute traffic metric point in `web_traffic_metrics`.
 *
 * @param {object} [options={}] - Metric point values
 * @returns {Promise<void>}
 */
async function recordTrafficMetricPoint({
  ts = Date.now(),
  realOnline = 0,
  peakReal = null,
  totalEntities = 0,
  waitingQueue = 0,
  addJoins = 0
} = {}) {
  const now = Math.max(0, Math.round(Number(ts) || Date.now()));
  const bucketTs = Math.floor(now / MINUTE_MS) * MINUTE_MS;
  const rOnline = Math.max(0, Math.round(Number(realOnline) || 0));
  const rawPeak = peakReal !== null && peakReal !== undefined ? Math.round(Number(peakReal) || 0) : rOnline;
  const pReal = Math.max(rOnline, rawPeak);
  const tEntities = Math.max(rOnline, Math.round(Number(totalEntities) || 0));
  const wQueue = Math.max(0, Math.round(Number(waitingQueue) || 0));
  const joins = Math.max(0, Math.round(Number(addJoins) || 0));

  await pool.query(
    `INSERT INTO web_traffic_metrics (
       bucket_ts, real_online, peak_real, total_entities, waiting_queue, unique_joins, updated_at
     )
     VALUES (${buildParamPlaceholders(7)})
     ON CONFLICT (bucket_ts) DO UPDATE SET
       real_online = EXCLUDED.real_online,
       peak_real = CASE
         WHEN web_traffic_metrics.peak_real > EXCLUDED.peak_real
         THEN web_traffic_metrics.peak_real
         ELSE EXCLUDED.peak_real
       END,
       total_entities = CASE
         WHEN web_traffic_metrics.total_entities > EXCLUDED.total_entities
         THEN web_traffic_metrics.total_entities
         ELSE EXCLUDED.total_entities
       END,
       waiting_queue = CASE
         WHEN web_traffic_metrics.waiting_queue > EXCLUDED.waiting_queue
         THEN web_traffic_metrics.waiting_queue
         ELSE EXCLUDED.waiting_queue
       END,
       unique_joins = web_traffic_metrics.unique_joins + EXCLUDED.unique_joins,
       updated_at = EXCLUDED.updated_at`,
    [bucketTs, rOnline, pReal, tEntities, wQueue, joins, now]
  );
}

/**
 * Deletes traffic metric buckets older than `retentionDays`.
 *
 * @param {number} [retentionDays=DEFAULT_RETENTION_DAYS] - Days of history to retain
 * @returns {Promise<number>} Number of pruned bucket rows
 */
async function pruneOldTrafficMetrics(retentionDays = DEFAULT_RETENTION_DAYS) {
  const days = Math.max(MIN_RETENTION_DAYS, Number(retentionDays) || DEFAULT_RETENTION_DAYS);
  const cutoff = Date.now() - days * DAY_MS;
  const res = await pool.query(`DELETE FROM web_traffic_metrics WHERE bucket_ts < $1`, [cutoff]);
  return Number(res.rowCount) || 0;
}

/**
 * Creates a fresh empty slot accumulator for traffic timeline aggregation.
 *
 * @returns {object} Empty slot accumulator
 */
function createEmptyTrafficSlot() {
  return {
    sumReal: 0,
    lastReal: 0,
    samples: 0,
    peakReal: 0,
    peakQueue: 0,
    peakTotal: 0,
    joins: 0
  };
}

/**
 * Accumulates a single database row into a timeline bucket slot.
 *
 * @param {object} slot - Target slot accumulator
 * @param {object} row - Raw `web_traffic_metrics` row
 */
function accumulateTrafficRowIntoSlot(slot, row) {
  const rOnline = Math.max(0, Number(row.real_online) || 0);
  const pReal = Math.max(rOnline, Number(row.peak_real) || 0);
  const pQueue = Math.max(0, Number(row.waiting_queue) || 0);
  const pTotal = Math.max(pReal, Number(row.total_entities) || 0);
  const uJoins = Math.max(0, Number(row.unique_joins) || 0);

  slot.sumReal += rOnline;
  slot.lastReal = rOnline;
  slot.samples += 1;
  slot.peakReal = Math.max(slot.peakReal, pReal);
  slot.peakQueue = Math.max(slot.peakQueue, pQueue);
  slot.peakTotal = Math.max(slot.peakTotal, pTotal);
  slot.joins += uJoins;
}

/**
 * Groups raw database metric rows into aligned `bucketMs` time slots.
 *
 * @param {object[]} rows - Database metric rows
 * @param {number} startBucketTs - Earliest slot timestamp
 * @param {number} bucketMs - Bucket width in milliseconds
 * @returns {Map<number, object>} Slot map keyed by aligned timestamp
 */
function groupTrafficRowsBySlot(rows, startBucketTs, bucketMs) {
  const grouped = new Map();
  for (const r of rows) {
    const rawTs = Number(r.bucket_ts) || 0;
    if (rawTs < startBucketTs) continue;
    const slotTs = Math.floor(rawTs / bucketMs) * bucketMs;
    let slot = grouped.get(slotTs);
    if (!slot) {
      slot = createEmptyTrafficSlot();
      grouped.set(slotTs, slot);
    }
    accumulateTrafficRowIntoSlot(slot, r);
  }
  return grouped;
}

/**
 * Merges the live in-memory CCU snapshot into the rightmost current bucket slot.
 *
 * @param {Map<number, object>} grouped - Grouped slot map
 * @param {number} endBucketTs - Timestamp of the rightmost slot
 * @param {object|null} liveNow - Live server CCU state
 */
function mergeLiveTrafficIntoEndSlot(grouped, endBucketTs, liveNow) {
  if (!liveNow || typeof liveNow !== 'object') return;
  const curReal = Math.max(0, Math.round(Number(liveNow.realOnline) || 0));
  const curQueue = Math.max(0, Math.round(Number(liveNow.waitingQueue) || 0));
  const curTotal = Math.max(curReal, Math.round(Number(liveNow.totalEntities) || 0));

  const existing = grouped.get(endBucketTs);
  if (!existing) {
    grouped.set(endBucketTs, {
      sumReal: curReal,
      lastReal: curReal,
      samples: 1,
      peakReal: curReal,
      peakQueue: curQueue,
      peakTotal: curTotal,
      joins: 0
    });
    return;
  }

  existing.lastReal = curReal;
  existing.peakReal = Math.max(existing.peakReal, curReal);
  existing.peakQueue = Math.max(existing.peakQueue, curQueue);
  existing.peakTotal = Math.max(existing.peakTotal, curTotal);
}

/**
 * Builds a single timeline point from a populated or empty slot.
 *
 * @param {number} slotTs - Slot timestamp
 * @param {object|undefined} slot - Aggregated slot or undefined
 * @param {number} bucketMs - Bucket width in milliseconds
 * @returns {object} Timeline data point
 */
function buildSingleTimelinePoint(slotTs, slot, bucketMs) {
  if (!slot || slot.samples <= 0) {
    return {
      ts: slotTs,
      realPeak: 0,
      realAvg: 0,
      realLast: 0,
      queuePeak: 0,
      totalPeak: 0,
      joins: 0,
      recorded: false
    };
  }
  const avgVal =
    bucketMs === MINUTE_MS ? slot.lastReal : Number((slot.sumReal / slot.samples).toFixed(1));
  return {
    ts: slotTs,
    realPeak: slot.peakReal,
    realAvg: avgVal,
    realLast: slot.lastReal,
    queuePeak: slot.peakQueue,
    totalPeak: slot.peakTotal,
    joins: slot.joins,
    recorded: true
  };
}

/**
 * Materializes all timeline points and computes aggregate summary KPIs across the window.
 *
 * @param {Map<number, object>} grouped - Grouped slot map
 * @param {number} startBucketTs - Start bucket timestamp
 * @param {number} bucketMs - Bucket duration in milliseconds
 * @param {number} numBuckets - Total buckets in range
 * @returns {{ points: object[], summary: object }} Points array and summary stats
 */
function buildTimelinePointsAndSummary(grouped, startBucketTs, bucketMs, numBuckets) {
  const points = [];
  let peakReal = 0;
  let peakAt = 0;
  let peakQueue = 0;
  let peakTotalEntities = 0;
  let totalJoins = 0;
  let activeSumAvg = 0;
  let recordedBuckets = 0;

  for (let i = 0; i < numBuckets; i++) {
    const slotTs = startBucketTs + i * bucketMs;
    const slot = grouped.get(slotTs);
    points.push(buildSingleTimelinePoint(slotTs, slot, bucketMs));
    if (slot && slot.samples > 0) {
      recordedBuckets += 1;
      activeSumAvg += slot.sumReal / slot.samples;
      totalJoins += slot.joins;
      if (slot.peakReal >= peakReal && slot.peakReal > 0) {
        peakReal = slot.peakReal;
        peakAt = slotTs;
      }
      peakQueue = Math.max(peakQueue, slot.peakQueue);
      peakTotalEntities = Math.max(peakTotalEntities, slot.peakTotal);
    }
  }

  return {
    points,
    summary: {
      peakReal,
      peakAt,
      peakQueue,
      peakTotalEntities,
      avgReal: recordedBuckets > 0 ? Number((activeSumAvg / recordedBuckets).toFixed(1)) : 0,
      totalJoins,
      recordedBuckets,
      totalBuckets: numBuckets
    }
  };
}

/**
 * Queries the bucketed traffic timeline for the requested range (`1h`, `6h`, `24h`, `7d`, `30d`).
 *
 * @param {object} [options={}] - Options (`{ range, liveNow }`)
 * @returns {Promise<object>} Timeline points and summary statistics
 */
async function queryTrafficTimeline({ range = '24h', liveNow = null } = {}) {
  const spec = TRAFFIC_RANGE_SPECS[range] || TRAFFIC_RANGE_SPECS['24h'];
  const now = Date.now();
  const bucketMs = spec.bucketMs;
  const endBucketTs = Math.floor(now / bucketMs) * bucketMs;
  const numBuckets = Math.max(2, Math.round(spec.durationMs / bucketMs));
  const startBucketTs = endBucketTs - (numBuckets - 1) * bucketMs;

  const res = await pool.query(
    `SELECT bucket_ts, real_online, peak_real, total_entities, waiting_queue, unique_joins
     FROM web_traffic_metrics
     WHERE bucket_ts >= $1
     ORDER BY bucket_ts ASC`,
    [startBucketTs]
  );

  const grouped = groupTrafficRowsBySlot(res.rows, startBucketTs, bucketMs);
  mergeLiveTrafficIntoEndSlot(grouped, endBucketTs, liveNow);
  const { points, summary } = buildTimelinePointsAndSummary(
    grouped,
    startBucketTs,
    bucketMs,
    numBuckets
  );

  return {
    range: spec.key,
    label: spec.label,
    bucketMs,
    startTs: startBucketTs,
    endTs: endBucketTs,
    serverNowMs: now,
    summary,
    points
  };
}

/**
 * Exports the traffic timeline for `range` as a UTF-8 BOM CSV document.
 *
 * @param {object} [options={}] - Options (`{ range, liveNow }`)
 * @returns {Promise<string>} CSV document
 */
async function exportTrafficTimelineAsCsv({ range = '24h', liveNow = null } = {}) {
  const data = await queryTrafficTimeline({ range, liveNow });
  const header = [
    'Mốc Thời Gian',
    'Người Thật (Đỉnh)',
    'Người Thật (Trung Bình)',
    'Hàng Chờ (Đỉnh)',
    'Lượt Vào Phòng',
    'Tổng Nhân Vật (Cả AI)'
  ].join(',');

  const lines = data.points.map((pt) =>
    [
      formatViDateTime(pt.ts),
      pt.realPeak,
      pt.realAvg,
      pt.queuePeak,
      pt.joins,
      pt.totalPeak
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return '\uFEFF' + [header, ...lines].join('\r\n');
}

module.exports = {
  TRAFFIC_RANGE_SPECS,
  recordTrafficMetricPoint,
  pruneOldTrafficMetrics,
  queryTrafficTimeline,
  exportTrafficTimelineAsCsv
};
