/* ============================================================
   CHARTS — dependency-free SVG charts with accessible titles
   ============================================================ */

export const CHART_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
  'var(--chart-1)',
];

function safe(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Vertical bars. data: [{label, value, highlight?}] */
export function barChart({ data = [], formatTick = (v) => v, formatValue = (v) => v, height = 240, ariaLabel = 'Bar chart' }) {
  const width = 680;
  const pad = { top: 22, right: 16, bottom: 38, left: 62 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(...data.map((d) => safe(d.value)), 1);
  const niceMax = niceCeil(max);
  const steps = 4;
  const slot = innerW / Math.max(data.length, 1);
  const barW = Math.min(46, slot * 0.5);

  const grid = Array.from({ length: steps + 1 }, (_, i) => {
    const y = pad.top + (innerH / steps) * i;
    const value = niceMax - (niceMax / steps) * i;
    return `
      <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="var(--chart-grid)" stroke-width="1"/>
      <text x="${pad.left - 10}" y="${y + 4}" text-anchor="end" class="chart__tick">${escapeSvg(formatTick(value))}</text>`;
  }).join('');

  const bars = data.map((item, index) => {
    const value = safe(item.value);
    const h = value === 0 ? 0 : Math.max(3, (value / niceMax) * innerH);
    const x = pad.left + slot * index + (slot - barW) / 2;
    const y = pad.top + innerH - h;
    const label = item.label || '';
    return `
      <g class="chart__bar-group">
        <title>${escapeSvg(`${label}: ${formatValue(value)}`)}</title>
        <rect x="${x}" y="${pad.top}" width="${barW}" height="${innerH}" rx="6" fill="var(--chart-track)" opacity=".45"/>
        <rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="${item.highlight ? 'var(--chart-4)' : 'var(--chart-1)'}" class="chart__bar"/>
        <text x="${x + barW / 2}" y="${height - pad.bottom + 18}" text-anchor="middle" class="chart__label">${escapeSvg(label)}</text>
      </g>`;
  }).join('');

  return `
    <div class="chart" role="img" aria-label="${escapeSvg(ariaLabel)}">
      <svg viewBox="0 0 ${width} ${height}" class="chart__svg" preserveAspectRatio="xMidYMid meet">
        ${grid}
        ${bars}
      </svg>
    </div>`;
}

/** Donut using stroke-dasharray circles. slices: [{label,value,color?}] */
export function donutChart({ slices = [], size = 188, thickness = 24, centerValue = '', centerLabel = '', ariaLabel = 'Donut chart' }) {
  const total = slices.reduce((sum, s) => sum + safe(s.value), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const rings = slices.map((slice, index) => {
    const value = safe(slice.value);
    const fraction = total > 0 ? value / total : 0;
    const dash = fraction * circumference;
    const gap = circumference - dash;
    const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="${slice.color || CHART_COLORS[index % CHART_COLORS.length]}" stroke-width="${thickness}" stroke-dasharray="${dash} ${gap}" stroke-dashoffset="${-offset}" stroke-linecap="butt"><title>${escapeSvg(`${slice.label}: ${slice.formatted || value}`)}</title></circle>`;
    offset += dash;
    return el;
  }).join('');

  return `
    <div class="donut" role="img" aria-label="${escapeSvg(ariaLabel)}">
      <svg viewBox="0 0 ${size} ${size}" class="donut__svg">
        <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="var(--chart-track)" stroke-width="${thickness}"/>
        <g transform="rotate(-90 ${size / 2} ${size / 2})">${rings}</g>
      </svg>
      <div class="donut__center">
        <span class="donut__value">${centerValue}</span>
        <span class="donut__label">${centerLabel}</span>
      </div>
    </div>`;
}

export function donutLegend(slices = []) {
  return `<ul class="donut-legend">${slices.map((slice, index) => `
    <li class="donut-legend__item">
      <span class="donut-legend__dot" style="background:${slice.color || CHART_COLORS[index % CHART_COLORS.length]}"></span>
      <span class="donut-legend__name">${escapeSvg(slice.label)}</span>
      <span class="donut-legend__value">${escapeSvg(slice.formatted || '')}</span>
    </li>`).join('')}</ul>`;
}

/** Horizontal ranked bars built with HTML/CSS. */
export function rankedBars(items = []) {
  return `<ul class="ranked">${items.map((item, index) => `
    <li class="ranked__row">
      <span class="ranked__rank">${index + 1}</span>
      <div class="ranked__body">
        <div class="ranked__head">
          <span class="ranked__name">${escapeSvg(item.label)}</span>
          <span class="ranked__value">${escapeSvg(item.formatted || '')}</span>
        </div>
        <div class="ranked__track"><span class="ranked__fill" style="width:${Math.max(2, item.pct || 0)}%;background:${item.color || CHART_COLORS[index % CHART_COLORS.length]}"></span></div>
      </div>
    </li>`).join('')}</ul>`;
}

function niceCeil(value) {
  if (value <= 0) return 1;
  const exponent = Math.floor(Math.log10(value));
  const fraction = value / 10 ** exponent;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

function escapeSvg(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
