// Generates the six-month calendar from the user's start date and training days.
import { addDays, weekday, uid } from '../util.js';
import { TOTAL_WEEKS, phaseForWeek, WEEK_PRIORITY } from '../data/program.js';
import { KIND_META } from '../data/templates.js';

// Sessions that load the legs heavily need 48 h between them. Upper days only carry light leg work.
const isStrength = (k) => k === 'legs' || k === 'baseline' || k === 'strA' || k === 'strB';
const isUpper = (k) => k === 'push' || k === 'pull' || k === 'upper';
// Week 1: baseline tests first, then gentle sessions (strength loads are found during the baseline)
const WEEK1 = ['baseline', 'pull', 'push', 'run2', 'bike', 'mobility'];
const isRun = (k) => k === 'run' || k === 'run2' || k === 'runLong' || k === 'brick';

function permutations(arr) {
  if (arr.length <= 1) return [arr.slice()];
  const out = [];
  arr.forEach((x, i) => {
    const rest = arr.slice(0, i).concat(arr.slice(i + 1));
    for (const p of permutations(rest)) out.push([x, ...p]);
  });
  return out;
}

/**
 * Score an assignment of kinds to day offsets (0..6 within a 7-day window, circular).
 * Lower is better. Shared by weekly generation and the "busy week" reorganizer.
 */
export function scoreAssignment(pairs, circular = true) {
  // pairs: [{ d: dayOffset, k: kind }]
  let s = 0;
  const sorted = pairs.slice().sort((a, b) => a.d - b.d);
  const gap = (a, b) => {
    const g = Math.abs(a.d - b.d);
    return circular ? Math.min(g, 7 - g) : g;
  };
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i], b = sorted[j];
      const g = gap(a, b);
      if (g === 0) s += 50;
      if (g === 1) {
        if (isStrength(a.k) && isStrength(b.k)) s += 12;
        if (a.k === b.k && isUpper(a.k)) s += 6;
        if ((KIND_META[a.k]?.load || 1) >= 3 && (KIND_META[b.k]?.load || 1) >= 3) s += 5;
        if (isRun(a.k) && isRun(b.k)) s += 4;
      }
      if (g === 2 && isStrength(a.k) && isStrength(b.k)) s += 1; // 72h ideal
    }
  }
  // Prefer strA before strB in the week, and priority order roughly chronological
  const order = ['legs', 'push', 'pull'].map((k) => sorted.findIndex((p) => p.k === k)).filter((i) => i > -1);
  for (let i = 1; i < order.length; i++) if (order[i] < order[i - 1]) s += 0.2;
  // The baseline assessment must open the program (first training day of week 1)
  const bl = sorted.findIndex((p) => p.k === 'baseline');
  if (bl > 0) s += 30;
  // Avoid 3+ consecutive training days
  const days = new Set(sorted.map((p) => p.d));
  for (const d of days) if (days.has(d + 1) && days.has(d + 2)) s += 2;
  return s;
}

/** Best assignment of the given kinds to the given day offsets. */
export function assignWeek(kinds, dayOffsets, circular = true) {
  const n = Math.min(kinds.length, dayOffsets.length);
  const ks = kinds.slice(0, n);
  let best = null;
  let bestScore = Infinity;
  for (const perm of permutations(ks)) {
    const pairs = perm.map((k, i) => ({ d: dayOffsets[i], k }));
    const sc = scoreAssignment(pairs, circular);
    if (sc < bestScore - 1e-9) { bestScore = sc; best = pairs; }
  }
  return best || [];
}

/**
 * @param {object} p
 * @param {string} p.startDate  'YYYY-MM-DD' (first day of week 1)
 * @param {number[]} p.trainingDays  weekdays 0=Sun..6=Sat
 * @param {string} p.time  default 'HH:MM'
 * @param {Object<number,string>} [p.dayTimes] optional per-weekday time
 * @param {number} [p.fromWeek] regenerate from this 0-based week
 */
export function generatePlan({ startDate, trainingDays, time = '18:00', dayTimes = {}, fromWeek = 0, weeks = TOTAL_WEEKS, poolAccess = 'unknown' }) {
  const days = [...new Set(trainingDays)].sort((a, b) => a - b);
  if (!days.length) return [];
  // Day offsets within the 7-day window starting at startDate
  const startWd = weekday(startDate);
  const offsets = days.map((wd) => (wd - startWd + 7) % 7).sort((a, b) => a - b);
  const out = [];
  for (let w = fromWeek; w < weeks; w++) {
    const { phase, weekInPhase, deload } = phaseForWeek(w);
    let kinds = (w === 0 ? WEEK1 : WEEK_PRIORITY[phase]).slice(0, offsets.length);
    if (poolAccess === 'no') kinds = kinds.map((k) => (k === 'swim' ? (kinds.includes('bike') ? 'run2' : 'bike') : k));
    const pairs = assignWeek(kinds, offsets);
    for (const { d, k: k0 } of pairs) {
      let k = k0;
      if (k === 'run' && phase === 6 && weekInPhase === 3) k = 'final';
      const date = addDays(startDate, w * 7 + d);
      const t = dayTimes[weekday(date)] || time;
      out.push({
        id: uid('w'),
        date, time: t,
        originalDate: date, originalTime: t,
        kind: k, sport: KIND_META[k].sport, phase, week: w + 1, weekInPhase, deload,
        variant: 'full',
        status: 'planned',
        history: [],
      });
    }
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
