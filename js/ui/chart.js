// Small dependency-free SVG charts with a tap/hover tooltip. Thin 2px lines, recessive grid,
// one y-axis, text in text colors. Series colors come from CSS tokens.
import { html, raw } from './dom.js';
import { fmtDate, fmtNum } from '../i18n.js';
import { parseISODate } from '../util.js';

let chartSeq = 0;

/**
 * series: [{ name, points: [{x: 'YYYY-MM-DD', y}], cls: 'raw'|'main', dots?: bool }]
 * opts: { unit, height, digits }
 */
export function lineChart(series, opts = {}) {
  const id = `ch${++chartSeq}`;
  const W = 340, H = opts.height || 180, P = { l: 36, r: 10, t: 12, b: 24 };
  const all = series.flatMap((s) => s.points);
  if (Math.max(...series.map((s) => s.points.length)) < 2) return html`<div class="chart-empty">${opts.empty || '—'}</div>`;
  const xs = all.map((p) => parseISODate(p.x).getTime());
  const ys = all.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max((y1 - y0) * 0.15, opts.minSpan || 0.5);
  y0 = Math.floor((y0 - pad) * 2) / 2; y1 = Math.ceil((y1 + pad) * 2) / 2;
  const sx = (t) => P.l + ((t - x0) / (x1 - x0)) * (W - P.l - P.r);
  const sy = (v) => P.t + (1 - (v - y0) / (y1 - y0)) * (H - P.t - P.b);
  const ticks = 4;
  const grid = Array.from({ length: ticks + 1 }, (_, i) => y0 + ((y1 - y0) * i) / ticks);
  const paths = series.map((s) => {
    const pts = s.points.map((p) => [sx(parseISODate(p.x).getTime()), sy(p.y)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    const dots = s.dots ? pts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" class="dot ${s.cls}"/>`).join('') : '';
    return `<path d="${d}" class="line ${s.cls}" fill="none"/>${dots}`;
  }).join('');
  const xl = [x0, (x0 + x1) / 2, x1].map((t, i) => {
    const iso = new Date(t).toISOString().slice(0, 10);
    const anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle';
    return `<text x="${sx(t).toFixed(1)}" y="${H - 6}" text-anchor="${anchor}" class="axis">${fmtDate(iso, { day: 'numeric', month: 'short' })}</text>`;
  }).join('');
  const yl = grid.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${sy(v).toFixed(1)}" y2="${sy(v).toFixed(1)}" class="grid"/><text x="${P.l - 6}" y="${(sy(v) + 4).toFixed(1)}" text-anchor="end" class="axis">${fmtNum(v, opts.digits ?? 1)}</text>`).join('');
  const data = JSON.stringify(series.map((s) => ({ name: s.name, cls: s.cls, pts: s.points.map((p) => [sx(parseISODate(p.x).getTime()), sy(p.y), p.x, p.y]) })));
  const legend = series.length > 1
    ? html`<div class="legend">${series.map((s) => html`<span class="lg"><i class="sw ${s.cls}"></i>${s.name}</span>`)}</div>`
    : '';
  return html`<figure class="chart" id="${id}" data-chart='${raw(data.replace(/'/g, '&#39;'))}' data-unit="${opts.unit || ''}" data-digits="${opts.digits ?? 1}">
    ${legend}
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || ''}">${raw(yl)}${raw(paths)}${raw(xl)}
      <line class="cross" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" visibility="hidden"/>
      <rect class="hit" x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}" fill="transparent"/></svg>
    <div class="tip" hidden></div>
  </figure>`;
}

export function barChart(bars, opts = {}) {
  // bars: [{ label, value, max? }]
  const W = 340, H = opts.height || 120, P = { l: 8, r: 8, t: 10, b: 22 };
  if (!bars.length) return html`<div class="chart-empty">—</div>`;
  const maxV = Math.max(1, ...bars.map((b) => Math.max(b.value, b.max || 0)));
  const bw = (W - P.l - P.r) / bars.length;
  const inner = bars.map((b, i) => {
    const x = P.l + i * bw + 3;
    const w = bw - 6;
    const hMax = b.max ? ((H - P.t - P.b) * b.max) / maxV : 0;
    const h = ((H - P.t - P.b) * b.value) / maxV;
    const yb = H - P.b;
    return `${b.max ? `<rect x="${x}" y="${yb - hMax}" width="${w}" height="${hMax}" rx="4" class="bar-bg"/>` : ''}
      ${h > 0 ? `<rect x="${x}" y="${yb - h}" width="${w}" height="${h}" rx="4" class="bar"><title>${b.title || b.value}</title></rect>` : ''}
      <text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="axis">${b.label}</text>`;
  }).join('');
  return html`<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || ''}">${raw(inner)}</svg></figure>`;
}

/** Wire tooltips for charts inside root. */
export function mountCharts(root) {
  for (const fig of root.querySelectorAll('figure[data-chart]')) {
    const svg = fig.querySelector('svg');
    const tip = fig.querySelector('.tip');
    const cross = fig.querySelector('.cross');
    const data = JSON.parse(fig.dataset.chart);
    const unit = fig.dataset.unit;
    const digits = Number(fig.dataset.digits);
    const show = (ev) => {
      const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      const x = ((ev.clientX - r.left) / r.width) * vb.width;
      const main = data[data.length - 1];
      let best = null;
      for (const p of main.pts) if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
      if (!best) return;
      cross.setAttribute('x1', best[0]); cross.setAttribute('x2', best[0]); cross.setAttribute('visibility', 'visible');
      const lines = data.map((s) => {
        const p = s.pts.find((q) => q[2] === best[2]);
        return p ? `<div><i class="sw ${s.cls}"></i>${s.name}: <b>${fmtNum(p[3], digits)} ${unit}</b></div>` : '';
      }).join('');
      tip.innerHTML = `<div class="tip-date">${fmtDate(best[2])}</div>${lines}`;
      tip.hidden = false;
      const left = (best[0] / vb.width) * r.width;
      tip.style.left = `${Math.min(Math.max(left, 60), r.width - 60)}px`;
    };
    svg.addEventListener('pointermove', show);
    svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });
  }
}
