/**
 * @fileoverview Pure HTML5 Canvas 2D drawing routines, scale calculation,
 * and axis tick formatting for the Admin Traffic Chart (`admin_views/modules/`).
 */

import { MS_PER_MINUTE, TRAFFIC_CHART_CONFIG } from './admin-config.js';
import { adminState } from './state.js';

/**
 * Pads a non-negative integer to at least 2 digits with a leading zero.
 */
export function pad2Traffic(numVal) {
  const safeInt = Math.max(0, Math.floor(Number(numVal) || 0));
  return String(safeInt).padStart(2, '0');
}

/**
 * Formats an epoch timestamp into a short `DD/MM HH:mm` string.
 */
export function formatTrafficShortDateTime(ts) {
  const d = new Date(Number(ts) || Date.now());
  const datePart = `${pad2Traffic(d.getDate())}/${pad2Traffic(d.getMonth() + 1)}`;
  const timePart = `${pad2Traffic(d.getHours())}:${pad2Traffic(d.getMinutes())}`;
  return `${datePart} ${timePart}`;
}

/**
 * Formats an X-axis tick label according to the active time range and day boundary.
 */
function formatTrafficAxisTick(ts, range, idx, points) {
  const d = new Date(Number(ts) || Date.now());
  const dayMonth = `${pad2Traffic(d.getDate())}/${pad2Traffic(d.getMonth() + 1)}`;
  const hh = pad2Traffic(d.getHours());
  const mi = pad2Traffic(d.getMinutes());

  if (range === '30d') return dayMonth;
  if (range === '7d') return `${dayMonth} ${hh}h`;

  const prevPoint = idx > 0 && Array.isArray(points) ? points[idx - 1] : null;
  if (prevPoint) {
    const prevDate = new Date(Number(prevPoint.ts) || 0);
    if (prevDate.getDate() !== d.getDate()) return `${dayMonth} ${hh}:${mi}`;
  } else if (d.getHours() === 0 && d.getMinutes() === 0) {
    return `${dayMonth} 00:00`;
  }
  return `${hh}:${mi}`;
}

/**
 * Formats the time span header shown at the top of the hover tooltip.
 */
export function formatTrafficBucketRangeLabel(ts, bucketMs) {
  const startTs = Number(ts) || Date.now();
  const d1 = new Date(startTs);
  const date1 = `${pad2Traffic(d1.getDate())}/${pad2Traffic(d1.getMonth() + 1)}/${d1.getFullYear()}`;
  const time1 = `${pad2Traffic(d1.getHours())}:${pad2Traffic(d1.getMinutes())}`;
  const spanMs = Number(bucketMs) || MS_PER_MINUTE;
  if (spanMs <= MS_PER_MINUTE) {
    return `${date1} • ${time1}`;
  }
  const d2 = new Date(startTs + spanMs);
  const time2 = `${pad2Traffic(d2.getHours())}:${pad2Traffic(d2.getMinutes())}`;
  const isSameDayOrMidnight =
    d2.getDate() === d1.getDate() || (d2.getHours() === 0 && d2.getMinutes() === 0);
  if (!isSameDayOrMidnight) {
    const date2 = `${pad2Traffic(d2.getDate())}/${pad2Traffic(d2.getMonth() + 1)}`;
    return `${date1} ${time1} → ${date2} ${time2}`;
  }
  return `${date1} • ${time1} – ${time2}`;
}

/**
 * Computes nice integer Y-axis upper bound, step size, and grid tick values.
 */
function computeNiceTrafficScale(rawMax) {
  const maxVal = Math.max(0, Math.ceil(Number(rawMax) || 0));
  if (maxVal <= TRAFFIC_CHART_CONFIG.smallScaleMax) {
    return {
      yMax: TRAFFIC_CHART_CONFIG.smallScaleMax,
      step: 1,
      ticks: [...TRAFFIC_CHART_CONFIG.smallScaleTicks]
    };
  }
  const targetTop = Math.ceil(maxVal * TRAFFIC_CHART_CONFIG.scaleHeadroomFactor);
  const candidates = TRAFFIC_CHART_CONFIG.stepCandidates;
  let step = candidates[candidates.length - 1];
  for (let i = 0; i < candidates.length; i++) {
    if (candidates[i] * TRAFFIC_CHART_CONFIG.scaleMaxTicks >= targetTop) {
      step = candidates[i];
      break;
    }
  }
  const intervals = Math.max(TRAFFIC_CHART_CONFIG.scaleMinIntervals, Math.ceil(targetTop / step));
  const yMax = intervals * step;
  const ticks = [];
  for (let v = 0; v <= yMax; v += step) {
    ticks.push(v);
  }
  return { yMax, step, ticks };
}

/**
 * Finds the maximum value across all currently visible series in the timeline.
 */
function computeRawMaxForVisibleSeries(points) {
  const vis = adminState.traffic.visibleSeries;
  const activeKeys = ['realPeak', 'queuePeak', 'joins', 'totalPeak'].filter((k) => vis[k]);
  let rawMax = 1;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    for (let k = 0; k < activeKeys.length; k++) {
      const val = Number(pt[activeKeys[k]]) || 0;
      if (val > rawMax) rawMax = val;
    }
  }
  return rawMax;
}

/**
 * Draws horizontal Y-axis gridlines and integer tick labels.
 */
function drawTrafficYAxisGrid(ctx, metrics, ticks, yOf) {
  const { padLeft, plotW } = metrics;
  ctx.font = '600 11px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  for (let t = 0; t < ticks.length; t++) {
    const val = ticks[t];
    const y = Math.round(yOf(val)) + 0.5;
    ctx.beginPath();
    ctx.setLineDash(val === 0 ? [] : [4, 4]);
    ctx.strokeStyle = val === 0 ? 'rgba(240, 194, 94, 0.28)' : 'rgba(240, 194, 94, 0.11)';
    ctx.lineWidth = 1;
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + plotW, y);
    ctx.stroke();

    ctx.fillStyle = '#c8b08c';
    ctx.fillText(String(val), padLeft - 8, y);
  }
  ctx.setLineDash([]);
}

/**
 * Computes non-overlapping X-axis tick indices and draws their labels.
 */
function drawTrafficXAxisTicks(ctx, points, metrics, xOf) {
  const n = points.length;
  const { plotW, baseY } = metrics;
  const maxLabels = Math.max(
    TRAFFIC_CHART_CONFIG.xTickMinLabels,
    Math.min(
      TRAFFIC_CHART_CONFIG.xTickMaxLabels,
      Math.floor(plotW / TRAFFIC_CHART_CONFIG.xTickPxSpacing)
    )
  );
  const stride = Math.max(1, Math.ceil((n - 1) / Math.max(1, maxLabels - 1)));
  const xTickIndices = [];
  for (let i = 0; i < n; i += stride) {
    xTickIndices.push(i);
  }
  const lastTick = xTickIndices[xTickIndices.length - 1];
  if (lastTick !== n - 1) {
    const isTooClose =
      xTickIndices.length > 1 &&
      n - 1 - lastTick < Math.ceil(stride * TRAFFIC_CHART_CONFIG.xTickMergeRatio);
    if (isTooClose) xTickIndices[xTickIndices.length - 1] = n - 1;
    else xTickIndices.push(n - 1);
  }

  const timeline = adminState.traffic.timelineData;
  const activeRange = (timeline && timeline.range) || adminState.traffic.currentRange;
  ctx.font = '600 11px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  for (let k = 0; k < xTickIndices.length; k++) {
    const idx = xTickIndices[k];
    const x = xOf(idx);
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(240, 194, 94, 0.24)';
    ctx.lineWidth = 1;
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY + 4);
    ctx.stroke();

    ctx.textAlign = idx === 0 ? 'left' : idx === n - 1 ? 'right' : 'center';
    ctx.fillStyle = idx === n - 1 ? '#ffe094' : '#c8b08c';
    ctx.fillText(formatTrafficAxisTick(points[idx].ts, activeRange, idx, points), x, baseY + 8);
  }
}

/**
 * Draws the gold column bars for unique room joins per bucket.
 */
function drawTrafficJoinsBars(ctx, points, metrics, xOf, yOf) {
  if (!adminState.traffic.visibleSeries.joins) return;
  const n = points.length;
  const stepPx = n > 1 ? metrics.plotW / (n - 1) : TRAFFIC_CHART_CONFIG.barDefaultStepPx;
  const barW = Math.max(
    TRAFFIC_CHART_CONFIG.barMinWidth,
    Math.min(TRAFFIC_CHART_CONFIG.barMaxWidth, stepPx * TRAFFIC_CHART_CONFIG.barWidthRatio)
  );
  for (let i = 0; i < n; i++) {
    const jVal = Number(points[i].joins) || 0;
    if (jVal <= 0) continue;
    const bx = xOf(i) - barW / 2;
    const by = yOf(jVal);
    const bh = Math.max(TRAFFIC_CHART_CONFIG.barMinHeight, metrics.baseY - by);
    ctx.fillStyle = 'rgba(240, 194, 94, 0.25)';
    ctx.fillRect(bx, by, barW, bh);
    ctx.fillStyle = 'rgba(240, 194, 94, 0.78)';
    ctx.fillRect(bx, by, barW, Math.min(TRAFFIC_CHART_CONFIG.barCapHeight, bh));
  }
}

/**
 * Draws a shaded area + polyline curve for a single traffic metric series.
 */
function drawTrafficSeriesCurve(ctx, points, style, metrics, xOf, yOf) {
  const n = points.length;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const px = xOf(i);
    const py = yOf(points[i][style.key]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.lineTo(xOf(n - 1), metrics.baseY);
  ctx.lineTo(xOf(0), metrics.baseY);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, metrics.padTop, 0, metrics.baseY);
  grad.addColorStop(0, style.gradTop);
  grad.addColorStop(1, style.gradBot);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  if (style.dashed) ctx.setLineDash([5, 4]);
  for (let i = 0; i < n; i++) {
    const px = xOf(i);
    const py = yOf(points[i][style.key]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the peak marker dot and live endpoint pulse dot on the `realPeak` series.
 */
function drawTrafficPeakAndLiveMarkers(ctx, points, xOf, yOf) {
  const n = points.length;
  let peakIdx = -1;
  let peakVal = 0;
  for (let i = 0; i < n; i++) {
    if (points[i].realPeak >= peakVal && points[i].realPeak > 0) {
      peakVal = points[i].realPeak;
      peakIdx = i;
    }
  }
  if (peakIdx >= 0 && peakIdx !== n - 1) {
    ctx.beginPath();
    ctx.arc(xOf(peakIdx), yOf(peakVal), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1f130b';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffe094';
    ctx.stroke();
  }

  const liveX = xOf(n - 1);
  const liveY = yOf(points[n - 1].realPeak);
  ctx.beginPath();
  ctx.arc(liveX, liveY, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(liveX, liveY, 3.8, 0, Math.PI * 2);
  ctx.fillStyle = '#4ade80';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

/**
 * Draws the vertical hover crosshair and highlighted data points for the hovered bucket.
 */
function drawTrafficHoverOverlay(ctx, points, metrics, xOf, yOf) {
  const hoverIdx = adminState.traffic.hoverIndex;
  if (hoverIdx < 0 || hoverIdx >= points.length) return;

  const hx = Math.round(xOf(hoverIdx)) + 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = 'rgba(255, 224, 148, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.moveTo(hx, metrics.padTop);
  ctx.lineTo(hx, metrics.baseY);
  ctx.stroke();
  ctx.restore();

  const drawDot = (val, color) => {
    ctx.beginPath();
    ctx.arc(xOf(hoverIdx), yOf(val), 4.8, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#130b06';
    ctx.stroke();
  };

  const hp = points[hoverIdx];
  const vis = adminState.traffic.visibleSeries;
  if (vis.totalPeak) drawDot(hp.totalPeak, '#a78bfa');
  if (vis.queuePeak) drawDot(hp.queuePeak, '#fb923c');
  if (vis.realPeak) drawDot(hp.realPeak, '#4ade80');
}

/**
 * Computes plot margins and dimensions for the given canvas size and Y-axis maximum.
 */
function computeTrafficPlotMetrics(width, height, yMax) {
  const padLeft =
    yMax >= TRAFFIC_CHART_CONFIG.yMaxLargeThreshold
      ? TRAFFIC_CHART_CONFIG.padLeftLarge
      : TRAFFIC_CHART_CONFIG.padLeftNormal;
  const plotW = Math.max(
    TRAFFIC_CHART_CONFIG.minPlotDim,
    width - padLeft - TRAFFIC_CHART_CONFIG.padRight
  );
  const plotH = Math.max(
    TRAFFIC_CHART_CONFIG.minPlotDim,
    height - TRAFFIC_CHART_CONFIG.padTop - TRAFFIC_CHART_CONFIG.padBottom
  );
  return {
    padLeft,
    padRight: TRAFFIC_CHART_CONFIG.padRight,
    padTop: TRAFFIC_CHART_CONFIG.padTop,
    padBottom: TRAFFIC_CHART_CONFIG.padBottom,
    plotW,
    plotH,
    baseY: TRAFFIC_CHART_CONFIG.padTop + plotH,
    width,
    height,
    yMax
  };
}

/**
 * Renders the full traffic chart onto `#traffic-chart-canvas`.
 */
export function drawTrafficChart() {
  const canvas = document.getElementById('traffic-chart-canvas');
  const stage = document.getElementById('traffic-canvas-stage');
  if (!canvas || !stage) return;

  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (width < TRAFFIC_CHART_CONFIG.minCanvasDim || height < TRAFFIC_CHART_CONFIG.minCanvasDim) {
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, TRAFFIC_CHART_CONFIG.maxDpr);
  const targetPxW = Math.round(width * dpr);
  const targetPxH = Math.round(height * dpr);
  if (canvas.width !== targetPxW || canvas.height !== targetPxH) {
    canvas.width = targetPxW;
    canvas.height = targetPxH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const timeline = adminState.traffic.timelineData;
  const points = timeline && Array.isArray(timeline.points) ? timeline.points : [];
  if (!points.length) {
    ctx.fillStyle = '#c8b08c';
    ctx.font = '600 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Đang tải dữ liệu biểu đồ trực tuyến...', width / 2, height / 2);
    return;
  }

  const { yMax, ticks } = computeNiceTrafficScale(computeRawMaxForVisibleSeries(points));
  const metrics = computeTrafficPlotMetrics(width, height, yMax);
  adminState.traffic.plotMetrics = metrics;

  const n = points.length;
  const xOf = (i) =>
    n <= 1 ? metrics.padLeft + metrics.plotW / 2 : metrics.padLeft + (i / (n - 1)) * metrics.plotW;
  const yOf = (val) => metrics.baseY - (Math.max(0, Number(val) || 0) / yMax) * metrics.plotH;

  drawTrafficYAxisGrid(ctx, metrics, ticks, yOf);
  drawTrafficXAxisTicks(ctx, points, metrics, xOf);
  drawTrafficJoinsBars(ctx, points, metrics, xOf, yOf);
  renderActiveSeriesLayers(ctx, points, metrics, xOf, yOf);
}

/**
 * Renders the active area/polyline series, peak/live markers, and hover crosshair.
 */
function renderActiveSeriesLayers(ctx, points, metrics, xOf, yOf) {
  const vis = adminState.traffic.visibleSeries;
  const styles = TRAFFIC_CHART_CONFIG.seriesStyles;
  if (vis.totalPeak) drawTrafficSeriesCurve(ctx, points, styles.totalPeak, metrics, xOf, yOf);
  if (vis.queuePeak) drawTrafficSeriesCurve(ctx, points, styles.queuePeak, metrics, xOf, yOf);
  if (vis.realPeak) {
    drawTrafficSeriesCurve(ctx, points, styles.realPeak, metrics, xOf, yOf);
    drawTrafficPeakAndLiveMarkers(ctx, points, xOf, yOf);
  }
  drawTrafficHoverOverlay(ctx, points, metrics, xOf, yOf);
}
