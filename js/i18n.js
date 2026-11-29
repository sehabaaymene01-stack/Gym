// Tiny bilingual layer. French is the default.
import { parseISODate } from './util.js';

let lang = 'fr';
export function setLang(l) { lang = l === 'en' ? 'en' : 'fr'; document.documentElement.lang = lang; }
export function getLang() { return lang; }

/** Inline translation: tt('Bonjour', 'Hello') */
export function tt(fr, en) { return lang === 'en' ? en : fr; }

/** Pick from a { fr, en } object (or return a plain string unchanged). */
export function L(o) {
  if (o === null || o === undefined) return '';
  if (typeof o === 'string') return lang === 'en' ? repsEN(o) : o;
  return o[lang] ?? o.fr ?? '';
}

// Rep strings in templates are written in French; translate common fragments for English.
function repsEN(s) {
  return s
    .replace(/\/ côté/g, '/ side').replace(/\/ bras/g, '/ arm').replace(/\/ direction/g, '/ direction')
    .replace(/pas \/ side/g, 'steps / side').replace(/très léger/g, 'very light')
    .replace(/yeux fermés/g, 'eyes closed').replace(/partiel/g, 'partial');
}

const loc = () => (lang === 'en' ? 'en-GB' : 'fr-FR');

export function fmtDate(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(loc(), opts).format(parseISODate(iso));
}
export function fmtDateLong(iso) {
  return fmtDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });
}
export function fmtNum(n, digits = 0) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat(loc(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}
export function weekdayNames(short = true) {
  // index 0 = Sunday
  const base = new Date(2026, 10, 29, 12); // a Sunday
  return Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc(), { weekday: short ? 'short' : 'long' })
    .format(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12)));
}
