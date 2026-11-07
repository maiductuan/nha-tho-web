/**
 * @fileoverview Traffic chart controller, KPI summary cards, live online player
 * synchronization, interactive hover tooltips, and API data loader.
 */

import {
  DEFAULT_MAX_REAL_PLAYERS,
  MS_PER_MINUTE,
  TRAFFIC_CHART_CONFIG
} from './admin-config.js';
import { adminFetch } from './api-client.js';
import { escapeHtml, setSanitizedHtml, setTextById } from './dom-utils.js';
import { adminState } from './state.js';
import {
  drawTrafficChart,
  formatTrafficBucketRangeLabel,
  formatTrafficShortDateTime
} from './traffic-canvas-renderer.js';

export { drawTrafficChart };

/**
 * Updates the 4 KPI summary cards above the traffic chart.
 * @returns {void}
 */
export function renderTrafficKpis() {
  const live = adminState.traffic.liveSnapshot;
  const botCount = Math.max(0, live.totalEntities - live.realOnline);
  setTextById('tkpi-live-real', live.realOnline);
  setTextById(
    'tkpi-live-sub',
    `Sức chứa: ${live.realOnline}/${live.maxRealPlayers} • Hàng chờ: ${live.waitingQueue} • AI nền: ${botCount}`
  );

  const timeline = adminState.traffic.timelineData;
  const summary = timeline && timeline.summary;
  if (!summary) return;

  const peakNote =
    summary.peakReal > 0 && summary.peakAt
      ? `Đạt đỉnh lúc ${formatTrafficShortDateTime(summary.peakAt)}`
      : 'Chưa có người thật trực tuyến trong kỳ';

  setTextById('tkpi-peak-real', summary.peakReal || 0);
  setTextById('tkpi-peak-sub', peakNote);
  setTextById('tkpi-avg-real', summary.avgReal ?? 0);
  setTextById(
    'tkpi-avg-sub',
    `${summary.recordedBuckets || 0}/${summary.totalBuckets || 0} mốc có dữ liệu ghi nhận`
  );
  setTextById('tkpi-total-joins', summary.totalJoins || 0);
  setTextById(
    'tkpi-joins-sub',
    `Đỉnh hàng chờ: ${summary.peakQueue || 0} (chỉ tính người thật)`
  );
}

/**
 * Merges the latest live online snapshot into the rightmost chart bucket and summary.
 * @param {Record<string, any>} lastPt - Rightmost data point in the timeline.
 * @param {number} bucketMs - Bucket duration in milliseconds.
 * @param {Record<string, any> | undefined} summary - Timeline summary object.
 * @returns {void}
 */
function updateLatestTrafficBucket(lastPt, bucketMs, summary) {
  const live = adminState.traffic.liveSnapshot;
  lastPt.realLast = live.realOnline;
  if (live.realOnline > lastPt.realPeak) lastPt.realPeak = live.realOnline;
  if (bucketMs <= MS_PER_MINUTE) lastPt.realAvg = live.realOnline;
  if (live.waitingQueue > lastPt.queuePeak) lastPt.queuePeak = live.waitingQueue;
  if (live.totalEntities > lastPt.totalPeak) lastPt.totalPeak = live.totalEntities;
  lastPt.recorded = true;

  if (!summary) return;
  if (lastPt.realPeak >= (summary.peakReal || 0) && lastPt.realPeak > 0) {
    summary.peakReal = lastPt.realPeak;
    summary.peakAt = lastPt.ts;
  }
  if (lastPt.queuePeak > (summary.peakQueue || 0)) summary.peakQueue = lastPt.queuePeak;
  if (lastPt.totalPeak > (summary.peakTotalEntities || 0)) {
    summary.peakTotalEntities = lastPt.totalPeak;
  }
}

/**
 * Synchronizes live online player counts into the traffic KPI cards and rightmost chart bucket.
 * @param {number} realOnline - Current real human players count.
 * @param {number} waitingQueue - Current lobby queue count.
 * @param {number} totalEntities - Total entities count (real + AI parishioners).
 * @param {number} maxRealPlayers - Room capacity for real players.
 * @returns {void}
 */
export function syncTrafficLiveFromOnlineStats(
  realOnline,
  waitingQueue,
  totalEntities,
  maxRealPlayers
) {
  const live = adminState.traffic.liveSnapshot;
  live.realOnline = Math.max(0, Math.round(Number(realOnline) || 0));
  live.waitingQueue = Math.max(0, Math.round(Number(waitingQueue) || 0));
  live.totalEntities = Math.max(live.realOnline, Math.round(Number(totalEntities) || 0));
  if (maxRealPlayers) {
    live.maxRealPlayers = Math.max(
      1,
      Math.round(Number(maxRealPlayers) || DEFAULT_MAX_REAL_PLAYERS)
    );
  }

  const timeline = adminState.traffic.timelineData;
  const pts = timeline && Array.isArray(timeline.points) ? timeline.points : [];
  if (!pts.length) {
    renderTrafficKpis();
    return;
  }

  const bucketMs = Number(timeline.bucketMs) || MS_PER_MINUTE;
  const nowEst = Date.now() - (Number(adminState.adminServerSkewMs) || 0);
  if (nowEst >= Number(timeline.endTs) + bucketMs) {
    renderTrafficKpis();
    loadTrafficChart({ silent: true });
    return;
  }

  updateLatestTrafficBucket(pts[pts.length - 1], bucketMs, timeline.summary);
  renderTrafficKpis();
  drawTrafficChart();
  if (adminState.traffic.hoverIndex === pts.length - 1) {
    updateTrafficTooltip(adminState.traffic.hoverIndex);
  }
}

/**
 * Increments the live joins counter on the rightmost bucket when `admin:trafficJoin` fires.
 * @returns {void}
 */
export function handleLiveTrafficJoin() {
  const timeline = adminState.traffic.timelineData;
  const pts = timeline && Array.isArray(timeline.points) ? timeline.points : [];
  if (!pts.length) return;

  const lastPt = pts[pts.length - 1];
  lastPt.joins = (Number(lastPt.joins) || 0) + 1;
  lastPt.recorded = true;
  if (timeline.summary) {
    timeline.summary.totalJoins = (Number(timeline.summary.totalJoins) || 0) + 1;
  }
  renderTrafficKpis();
  drawTrafficChart();
  if (adminState.traffic.hoverIndex === pts.length - 1) {
    updateTrafficTooltip(adminState.traffic.hoverIndex);
  }
}

/**
 * Computes and applies clamped pixel coordinates for the traffic tooltip box.
 * @param {HTMLElement} tooltipEl - Tooltip DOM element.
 * @param {number} idx - Hovered point index.
 * @param {number} totalPts - Total number of points in the series.
 * @param {Record<string, number>} metrics - Plot geometry metrics.
 * @returns {void}
 */
function positionTrafficTooltipElement(tooltipEl, idx, totalPts, metrics) {
  const { padLeft, plotW, width, height } = metrics;
  const pointX = totalPts <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (totalPts - 1)) * plotW;
  const tipW = tooltipEl.offsetWidth || TRAFFIC_CHART_CONFIG.tooltipDefaultW;
  const tipH = tooltipEl.offsetHeight || TRAFFIC_CHART_CONFIG.tooltipDefaultH;
  const offsetX = TRAFFIC_CHART_CONFIG.tooltipOffsetX;
  const margin = TRAFFIC_CHART_CONFIG.tooltipMargin;

  let left = pointX + offsetX;
  if (left + tipW > width - margin) {
    left = pointX - tipW - offsetX;
  }
  left = Math.max(margin, Math.min(width - tipW - margin, left));
  const top = Math.max(
    margin,
    Math.min(height - tipH - margin, TRAFFIC_CHART_CONFIG.tooltipTopDefault)
  );
  tooltipEl.style.left = `${Math.round(left)}px`;
  tooltipEl.style.top = `${Math.round(top)}px`;
}

/**
 * Builds the inner HTML markup for the traffic chart hover tooltip.
 * @param {Record<string, any>} pt - Hovered timeline point.
 * @param {number} bucketMs - Bucket duration in milliseconds.
 * @param {boolean} isLatest - Whether `pt` is the rightmost live bucket.
 * @returns {string} Escaped tooltip HTML string.
 */
function buildTrafficTooltipMarkup(pt, bucketMs, isLatest) {
  const suffix = isLatest ? ' (Hiện tại)' : '';
  const headLabel = `${formatTrafficBucketRangeLabel(pt.ts, bucketMs)}${suffix}`;
  const avgExtra =
    bucketMs > MS_PER_MINUTE && pt.recorded
      ? ` <small style="color:#c8b08c;font-weight:600">(TB ${escapeHtml(pt.realAvg)})</small>`
      : '';
  const aiRowHtml = adminState.traffic.visibleSeries.totalPeak
    ? `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-total"></span>Tổng cả AI nền</span><span class="ttooltip-val">${Number(pt.totalPeak) || 0}</span></div>`
    : '';

  return (
    `<div class="ttooltip-head">🕒 ${escapeHtml(headLabel)}</div>` +
    `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-real"></span>Người thật (đỉnh)</span><span class="ttooltip-val">${Number(pt.realPeak) || 0}${avgExtra}</span></div>` +
    `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-queue"></span>Hàng chờ sảnh</span><span class="ttooltip-val">${Number(pt.queuePeak) || 0}</span></div>` +
    `<div class="ttooltip-row"><span class="ttooltip-left"><span class="tseries-swatch swatch-joins"></span>Lượt vào mới</span><span class="ttooltip-val">+${Number(pt.joins) || 0}</span></div>` +
    aiRowHtml
  );
}

/**
 * Renders and positions the floating HTML tooltip for the hovered traffic bucket index.
 * @param {number} idx - Hovered point index.
 * @returns {void}
 */
export function updateTrafficTooltip(idx) {
  const tooltipEl = document.getElementById('traffic-chart-tooltip');
  const timeline = adminState.traffic.timelineData;
  const metrics = adminState.traffic.plotMetrics;
  const pts = timeline && Array.isArray(timeline.points) ? timeline.points : [];
  if (!tooltipEl || !metrics || idx < 0 || idx >= pts.length) {
    if (tooltipEl) tooltipEl.classList.add('is-hidden');
    return;
  }

  const pt = pts[idx];
  const bucketMs = Number(timeline.bucketMs) || MS_PER_MINUTE;
  const sanitizedMarkup = buildTrafficTooltipMarkup(pt, bucketMs, idx === pts.length - 1);

  setSanitizedHtml(tooltipEl, sanitizedMarkup);
  tooltipEl.classList.remove('is-hidden');
  positionTrafficTooltipElement(tooltipEl, idx, pts.length, metrics);
}

/**
 * Applies fetched traffic API response payload to state and DOM labels.
 * @param {Record<string, any>} data - Response JSON from `/api/admin/traffic`.
 * @param {string} reqRange - Requested range code.
 * @returns {void}
 */
function applyTrafficChartPayload(data, reqRange) {
  adminState.traffic.timelineData = data;
  if (typeof data.serverNowMs === 'number' && data.serverNowMs > 0) {
    adminState.adminServerSkewMs = Date.now() - data.serverNowMs;
  }

  const live = adminState.traffic.liveSnapshot;
  if (typeof data.currentRealOnline === 'number') live.realOnline = data.currentRealOnline;
  if (typeof data.currentQueue === 'number') live.waitingQueue = data.currentQueue;
  if (typeof data.currentTotalEntities === 'number') live.totalEntities = data.currentTotalEntities;
  if (typeof data.maxRealPlayers === 'number') live.maxRealPlayers = data.maxRealPlayers;

  if (data.label) {
    setTextById(
      'traffic-range-subtitle',
      `${data.label} • Tự động lưu lịch sử mỗi phút vào cơ sở dữ liệu`
    );
  }
  const exportBtn = document.getElementById('btn-traffic-export');
  if (exportBtn) {
    exportBtn.href = `/api/admin/traffic/export.csv?range=${encodeURIComponent(data.range || reqRange)}`;
  }
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour12: false });
  setTextById(
    'traffic-updated-note',
    `Cập nhật lúc ${nowStr} • Rê chuột lên biểu đồ để xem chi tiết`
  );
}

/**
 * Fetches traffic timeline data for the active range and redraws the chart.
 * @param {{ silent?: boolean }} [options={}] - Options for background silent refresh.
 * @returns {Promise<void>}
 */
export async function loadTrafficChart({ silent = false } = {}) {
  const canvas = document.getElementById('traffic-chart-canvas');
  if (!canvas) return;

  const mySeq = ++adminState.traffic.reqSeq;
  const reqRange = adminState.traffic.currentRange;
  if (!silent) {
    setTextById('traffic-updated-note', '⏳ Đang đồng bộ dữ liệu...');
  }

  try {
    const apiPath = `/api/admin/traffic?range=${encodeURIComponent(reqRange)}`;
    const res = await adminFetch(apiPath);
    const data = await res.json();
    if (!data || !data.ok) return;
    if (mySeq !== adminState.traffic.reqSeq || reqRange !== adminState.traffic.currentRange) return;

    applyTrafficChartPayload(data, reqRange);
    renderTrafficKpis();
    drawTrafficChart();
    const hoverIdx = adminState.traffic.hoverIndex;
    if (hoverIdx >= 0 && Array.isArray(data.points) && hoverIdx < data.points.length) {
      updateTrafficTooltip(hoverIdx);
    }
  } catch (_err) {
    // Show non-blocking warning note if active request fails.
    if (mySeq === adminState.traffic.reqSeq && !silent) {
      setTextById('traffic-updated-note', '⚠️ Không thể tải dữ liệu biểu đồ');
    }
  }
}

/**
 * Handles pointer hover over the traffic canvas and updates the active index.
 * @param {number} clientX - Pointer X coordinate in viewport space.
 * @param {HTMLCanvasElement} canvas - Traffic chart canvas element.
 * @returns {void}
 */
function handleTrafficPointerHover(clientX, canvas) {
  const metrics = adminState.traffic.plotMetrics;
  const timeline = adminState.traffic.timelineData;
  const pts = timeline && Array.isArray(timeline.points) ? timeline.points : [];
  if (!metrics || !pts.length) return;

  const rect = canvas.getBoundingClientRect();
  const relX = clientX - rect.left;
  const n = pts.length;
  const ratio = (relX - metrics.padLeft) / Math.max(1, metrics.plotW);
  const idx = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
  if (idx !== adminState.traffic.hoverIndex) {
    adminState.traffic.hoverIndex = idx;
    drawTrafficChart();
  }
  updateTrafficTooltip(idx);
}

/**
 * Attaches pointer and resize listeners to the traffic chart canvas and container stage.
 * @param {HTMLCanvasElement | null} canvas - Traffic chart canvas element.
 * @param {HTMLElement | null} stage - Canvas stage wrapper element.
 * @param {HTMLElement | null} tooltipEl - Tooltip overlay element.
 * @returns {void}
 */
function bindTrafficCanvasEvents(canvas, stage, tooltipEl) {
  if (canvas) {
    canvas.addEventListener('pointermove', (e) => handleTrafficPointerHover(e.clientX, canvas));
    canvas.addEventListener('pointerdown', (e) => handleTrafficPointerHover(e.clientX, canvas));
    canvas.addEventListener('pointerleave', () => {
      if (adminState.traffic.hoverIndex !== -1) {
        adminState.traffic.hoverIndex = -1;
        drawTrafficChart();
      }
      if (tooltipEl) tooltipEl.classList.add('is-hidden');
    });
  }
  if (stage && typeof window.ResizeObserver === 'function') {
    const ro = new window.ResizeObserver(() => drawTrafficChart());
    ro.observe(stage);
  } else {
    window.addEventListener('resize', () => drawTrafficChart());
  }
}

/**
 * Binds range tabs, series toggle chips, pointer events, and ResizeObserver for the traffic chart.
 * @returns {void}
 */
export function initTrafficChartPanel() {
  const rangeTabs = Array.from(document.querySelectorAll('.traffic-range-tab[data-traffic-range]'));
  const seriesChips = Array.from(document.querySelectorAll('.traffic-series-chip[data-series]'));
  const btnRefresh = document.getElementById('btn-traffic-refresh');
  const btnExport = document.getElementById('btn-traffic-export');
  const canvas = document.getElementById('traffic-chart-canvas');
  const stage = document.getElementById('traffic-canvas-stage');
  const tooltipEl = document.getElementById('traffic-chart-tooltip');

  rangeTabs.forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const nextRange = tabBtn.getAttribute('data-traffic-range');
      if (!nextRange || nextRange === adminState.traffic.currentRange) return;
      adminState.traffic.currentRange = nextRange;
      adminState.traffic.hoverIndex = -1;
      if (tooltipEl) tooltipEl.classList.add('is-hidden');
      rangeTabs.forEach((b) =>
        b.classList.toggle('is-active', b.getAttribute('data-traffic-range') === nextRange)
      );
      if (btnExport) {
        btnExport.href = `/api/admin/traffic/export.csv?range=${encodeURIComponent(nextRange)}`;
      }
      loadTrafficChart();
    });
  });

  seriesChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const seriesKey = chip.getAttribute('data-series');
      const vis = adminState.traffic.visibleSeries;
      if (!seriesKey || !(seriesKey in vis)) return;
      const activeCount = Object.values(vis).filter(Boolean).length;
      if (vis[seriesKey] && activeCount <= 1) return;
      vis[seriesKey] = !vis[seriesKey];
      chip.classList.toggle('is-active', vis[seriesKey]);
      drawTrafficChart();
    });
  });

  if (btnRefresh) {
    btnRefresh.addEventListener('click', () => loadTrafficChart());
  }
  bindTrafficCanvasEvents(canvas, stage, tooltipEl);
}
