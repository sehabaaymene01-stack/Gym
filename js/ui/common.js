// Shared UI pieces.
import { html, raw } from './dom.js';
import { tt, L, fmtDate } from '../i18n.js';
import { sessionOf } from '../store.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M5 3v6M9 3v6M17 21V3c-2 1-3 4-3 8h3"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  strength: '<path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/>',
  run: '<circle cx="14" cy="4" r="2"/><path d="M8 21l3-6 3 2v4M6 12l3-4 4 1 3 4 3 1M11 15l-2-3"/>',
  bike: '<circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h6l3.5 8M9 9l3 8h-6M14 5h2l-1 4"/>',
  swim: '<path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 13c2 0 2-1.5 4-1.5S8 13 10 13s2-1.5 4-1.5 2 1.5 4 1.5"/><circle cx="16" cy="6" r="2"/><path d="M5 10l5-4 4 3"/>',
  mobility: '<path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10zM12 8v6"/>',
  test: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
  brick: '<path d="M4 12h16M12 4l8 8-8 8"/>',
  tri: '<path d="M12 3 2 20h20z"/>',
  water: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  scale: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9a4 4 0 0 1 8 0z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevL: '<path d="M15 18l-6-6 6-6"/>',
  chevR: '<path d="M9 18l6-6-6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  alert: '<path d="M12 3 2 21h20zM12 10v5M12 18v.5"/>',
  star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.5 11h11L21 7H6"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
  knee: '<path d="M9 3v7l3 3-1 8M15 3v6l-3 4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',
};

export function icon(name, cls = '') {
  return raw(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`);
}

export const SPORT_ICON = { strength: 'strength', run: 'run', bike: 'bike', swim: 'swim', mobility: 'mobility', test: 'test', brick: 'brick' };

export function variantLabel(v) {
  return {
    full: '',
    short: tt('Version courte', 'Short version'),
    easy: tt('Récupération', 'Recovery'),
    return: tt('Reprise progressive', 'Gradual return'),
    knee: tt('Version genou', 'Knee-friendly'),
  }[v] || '';
}

export function titleOf(w) {
  const s = sessionOf(w);
  return L(s.title);
}
export function durationOf(w) { return sessionOf(w).durationMin; }

export const STATUS = {
  not_started: () => tt('Pas commencée', 'Not started'),
  in_progress: () => tt('En cours', 'In progress'),
  completed: () => tt('Terminée', 'Completed'),
  partial: () => tt('Partielle', 'Partial'),
  skipped: () => tt('Sautée', 'Skipped'),
  postponed: () => tt('Reportée', 'Postponed'),
  planned: () => tt('Prévue', 'Planned'),
  missed: () => tt('Manquée', 'Missed'),
  rest: () => tt('Repos', 'Rest day'),
  recovery: () => tt('Récupération', 'Recovery day'),
  modified: () => tt('Séance modifiée', 'Modified workout'),
};

export function workoutStatus(w, today) {
  if (w.status === 'completed') return 'completed';
  if (w.status === 'partial') return 'partial';
  if (w.status === 'skipped') return 'skipped';
  if (w.inProgress) return 'in_progress';
  if (w.date < today) return 'missed';
  if (w.status === 'postponed') return 'postponed';
  if (w.variant && w.variant !== 'full') return 'modified';
  return 'not_started';
}

export function pill(code) {
  return html`<span class="pill st-${code}">${(STATUS[code] || (() => code))()}</span>`;
}

export function workoutRow(w, today, { act = 'session-sheet', showDate = true } = {}) {
  const s = sessionOf(w);
  const st = workoutStatus(w, today);
  const moved = w.originalDate && w.originalDate !== w.date;
  return html`<button class="wrow" data-act="${act}" data-id="${w.id}">
    <span class="wrow-ic sport-${s.sport}">${icon(SPORT_ICON[s.sport] || 'strength')}</span>
    <span class="wrow-main">
      <span class="wrow-title">${L(s.title)}</span>
      <span class="wrow-sub">${showDate ? fmtDate(w.date) + ' · ' : ''}${w.time} · ~${s.durationMin} min${variantLabel(w.variant) ? ' · ' + variantLabel(w.variant) : ''}${moved ? ' · ' + tt('déplacée', 'moved') : ''}</span>
    </span>
    ${pill(st)}
  </button>`;
}

export function bar(value, max, cls = '') {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return html`<div class="bar-track ${cls}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="bar-fill" style="width:${pct}%"></div></div>`;
}

export function segmented(name, options, current, act = 'seg') {
  return html`<div class="seg" role="tablist">${options.map(([v, label]) => html`<button role="tab" class="seg-btn ${v === current ? 'on' : ''}" aria-selected="${v === current}" data-act="${act}" data-name="${name}" data-value="${v}">${label}</button>`)}</div>`;
}

export function emptyState(text, action) {
  return html`<div class="empty">${text}${action || ''}</div>`;
}
