// Schedule intelligence: conflicts, moves with proposals, missed sessions, returning after a gap,
// reorganizing a busy week. All functions are pure: they return proposals; the store applies them.
import { addDays, diffDays, deepClone } from '../util.js';
import { KIND_META } from '../data/templates.js';
import { assignWeek } from './plan.js';

export const ACTIVE = (w) => w.status === 'planned' || w.status === 'postponed';
export const DONE = (w) => w.status === 'completed' || w.status === 'partial';

const isStrength = (w) => w.kind === 'legs' || w.kind === 'strA' || w.kind === 'strB' || w.kind === 'baseline';
const isUpper = (w) => w.kind === 'push' || w.kind === 'pull' || w.kind === 'upper';
const loadOf = (w) => {
  const base = KIND_META[w.kind]?.load ?? 2;
  if (w.variant === 'easy') return 1;
  if (w.variant === 'short' || w.variant === 'return') return Math.max(1, base - 1);
  return base;
};
export { loadOf };

/** Sessions that count on a date (planned/postponed and done ones; skipped do not). */
function onDate(workouts, date, excludeId) {
  return workouts.filter((w) => w.id !== excludeId && w.date === date && (ACTIVE(w) || DONE(w)));
}

/**
 * Conflicts if workout `w` were placed on `date`.
 * level 'block' = never do this (two demanding sessions same day);
 * level 'warn' = possible but not ideal (recovery spacing).
 */
export function conflictsFor(workouts, w, date) {
  const out = [];
  const same = onDate(workouts, date, w.id);
  const lw = loadOf(w);
  for (const o of same) {
    const lo = loadOf(o);
    if (lw >= 2 && lo >= 2) out.push({ level: 'block', code: 'same_day', other: o.id });
    else if (lw + lo >= 3) out.push({ level: 'warn', code: 'same_day_light', other: o.id });
  }
  for (const delta of [-1, 1]) {
    for (const o of onDate(workouts, addDays(date, delta), w.id)) {
      if (isStrength(w) && isStrength(o)) out.push({ level: 'warn', code: 'strength_48h', other: o.id });
      else if (isUpper(w) && o.kind === w.kind) out.push({ level: 'warn', code: 'strength_48h', other: o.id });
      else if (lw >= 3 && loadOf(o) >= 3) out.push({ level: 'warn', code: 'hard_adjacent', other: o.id });
    }
  }
  // Rolling 7-day load: more than 1 extra hard session vs. usual is too much
  const window = workouts.filter((o) => o.id !== w.id && (ACTIVE(o) || DONE(o))
    && Math.abs(diffDays(date, o.date)) <= 3);
  const hard = window.filter((o) => loadOf(o) >= 3).length + (lw >= 3 ? 1 : 0);
  if (hard >= 4) out.push({ level: 'warn', code: 'week_overload' });
  return out;
}

function isFreeFor(workouts, w, date) {
  return !conflictsFor(workouts, w, date).some((c) => c.level === 'block' || c.code === 'strength_48h');
}

/**
 * Propose moving workout `id` to (date, time). Never mutates.
 * Returns { ok, target, adjustments[], warnings[] } where adjustments are other sessions we
 * suggest to move (or skip) so that no two demanding sessions land together.
 */
export function proposeMove(workouts, id, date, time, today) {
  const w = workouts.find((x) => x.id === id);
  if (!w) return { ok: false, error: 'not_found' };
  if (date < today) return { ok: false, error: 'past' };
  const moved = { ...w, date, time: time || w.time };
  let sim = workouts.map((x) => (x.id === id ? moved : x));
  const conflicts = conflictsFor(sim, moved, date);
  const adjustments = [];
  const warnings = [];
  const handled = new Set();
  for (const c of conflicts) {
    if (!c.other || handled.has(c.other)) { if (!c.other) warnings.push(c); continue; }
    if (c.level !== 'block' && c.code !== 'strength_48h') { warnings.push(c); continue; }
    handled.add(c.other);
    const other = sim.find((x) => x.id === c.other);
    if (!ACTIVE(other)) { warnings.push(c); continue; } // a completed session cannot be moved
    // Candidate dates: the vacated date first (a swap), then nearby days
    const cands = [w.date, addDays(other.date, 1), addDays(other.date, 2), addDays(other.date, -1), addDays(other.date, 3), addDays(other.date, -2)]
      .filter((d, i, a) => a.indexOf(d) === i && d >= today && d !== date);
    const dest = cands.find((d) => isFreeFor(sim, other, d));
    if (dest) {
      adjustments.push({ id: other.id, action: 'move', from: other.date, to: dest, reason: c.code });
      sim = sim.map((x) => (x.id === other.id ? { ...x, date: dest } : x));
    } else if ((KIND_META[other.kind]?.priority ?? 9) > (KIND_META[w.kind]?.priority ?? 9)) {
      adjustments.push({ id: other.id, action: 'skip', from: other.date, reason: c.code });
      sim = sim.map((x) => (x.id === other.id ? { ...x, status: 'skipped' } : x));
    } else {
      warnings.push({ ...c, unresolved: true });
    }
  }
  const remaining = conflictsFor(sim, { ...moved }, date).filter((c) => c.level === 'block');
  return {
    ok: remaining.length === 0,
    target: { id, from: w.date, to: date, fromTime: w.time, toTime: moved.time },
    adjustments,
    warnings,
    blocked: remaining,
  };
}

/** Apply a move proposal. `accepted` = set of adjustment ids the user kept. */
export function applyMove(workouts, proposal, accepted = null, now = new Date().toISOString()) {
  const keep = (adj) => !accepted || accepted.has(adj.id);
  return workouts.map((w) => {
    if (w.id === proposal.target.id) {
      const n = deepClone(w);
      n.history = [...(w.history || []), { at: now, action: 'move', from: w.date, to: proposal.target.to, fromTime: w.time, toTime: proposal.target.toTime }];
      n.date = proposal.target.to;
      n.time = proposal.target.toTime;
      if (n.status === 'postponed') n.status = 'planned';
      return n;
    }
    const adj = proposal.adjustments.find((a) => a.id === w.id);
    if (adj && keep(adj)) {
      const n = deepClone(w);
      if (adj.action === 'move') {
        n.history = [...(w.history || []), { at: now, action: 'auto_move', from: w.date, to: adj.to, reason: adj.reason }];
        n.date = adj.to;
      } else {
        n.history = [...(w.history || []), { at: now, action: 'auto_skip', reason: adj.reason }];
        n.status = 'skipped';
        n.skipReason = 'schedule';
      }
      return n;
    }
    return w;
  });
}

export function missedWorkouts(workouts, today) {
  return workouts.filter((w) => ACTIVE(w) && w.date < today).sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Options after a missed session, with a recommendation and its reasons.
 * ctx: { today, reason: 'time'|'tired'|'sick'|'knee'|'motivation'|'forgot'|'other', minutesToday?: number }
 */
export function missedOptions(workouts, w, ctx) {
  const { today, reason } = ctx;
  const options = [];
  const reasons = [];
  // 1) Reschedule within the next 3 days, only to a valid free slot
  let slot = null;
  for (let d = 0; d <= 3 && !slot; d++) {
    const date = addDays(today, d);
    const sim = workouts.map((x) => (x.id === w.id ? { ...x, date } : x));
    if (isFreeFor(sim, { ...w, date }, date)) slot = date;
  }
  if (slot) options.push({ type: 'reschedule', date: slot });
  options.push({ type: 'short' });
  options.push({ type: 'easy' });
  options.push({ type: 'skip' });

  const priority = KIND_META[w.kind]?.priority ?? 9;
  const daysLate = diffDays(w.date, today);
  let rec;
  if (reason === 'knee' || reason === 'sick') {
    rec = reason === 'knee' ? 'easy' : 'skip';
    reasons.push(reason === 'knee' ? 'r_knee' : 'r_sick');
  } else if (reason === 'tired') {
    rec = 'easy'; reasons.push('r_tired');
  } else if (ctx.minutesToday !== undefined && ctx.minutesToday < 35) {
    rec = 'short'; reasons.push('r_time');
  } else if (slot && priority <= 4 && daysLate <= 3) {
    rec = 'reschedule'; reasons.push('r_priority');
    if (slot === today) reasons.push('r_today_free');
  } else {
    rec = 'skip';
    reasons.push(daysLate > 3 ? 'r_too_old' : (slot ? 'r_low_priority' : 'r_no_slot'));
  }
  reasons.push('r_never_double');
  return { options, recommended: rec, reasons, slot };
}

/**
 * Detects a training gap and proposes a gradual return instead of a backlog:
 * mark old missed sessions skipped, make the next two sessions 'return' (lighter).
 */
export function detectGap(workouts, today) {
  const missed = missedWorkouts(workouts, today);
  const recentMissed = missed.filter((w) => diffDays(w.date, today) <= 14);
  const done = workouts.filter(DONE).sort((a, b) => b.date.localeCompare(a.date));
  const lastDone = done[0]?.date;
  const started = workouts.some((w) => w.date < today);
  const daysSince = lastDone ? diffDays(lastDone, today) : (started ? diffDays(workouts[0].date, today) : 0);
  const isGap = recentMissed.length >= 3 || (started && daysSince >= 7 && missed.length >= 2);
  if (!isGap) return null;
  const upcoming = workouts.filter((w) => ACTIVE(w) && w.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2);
  return {
    missed: missed.map((w) => w.id),
    soften: upcoming.map((w) => w.id),
    daysSince,
  };
}

export function applyGapReturn(workouts, gap, now = new Date().toISOString()) {
  return workouts.map((w) => {
    if (gap.missed.includes(w.id)) return { ...w, status: 'skipped', skipReason: 'gap', history: [...(w.history || []), { at: now, action: 'skip_gap' }] };
    if (gap.soften.includes(w.id) && w.variant === 'full') return { ...w, variant: 'return', history: [...(w.history || []), { at: now, action: 'variant', to: 'return' }] };
    return w;
  });
}

/**
 * Busy week: the user selects which dates (from today to the end of the 7-day window) they
 * can train. Keep the highest-priority sessions, spread them well, skip the rest.
 */
export function proposeBusyWeek(workouts, today, availableDates) {
  const end = addDays(today, 6);
  const week = workouts.filter((w) => ACTIVE(w) && w.date >= today && w.date <= end);
  const sorted = week.slice().sort((a, b) => (KIND_META[a.kind]?.priority ?? 9) - (KIND_META[b.kind]?.priority ?? 9));
  const dates = availableDates.filter((d) => d >= today && d <= end).sort();
  const keep = sorted.slice(0, dates.length);
  const skip = sorted.slice(dates.length);
  const offsets = dates.map((d) => diffDays(today, d));
  const pairs = assignWeek(keep.map((w) => w.kind), offsets, false);
  const used = new Set();
  const changes = [];
  for (const p of pairs) {
    const w = keep.find((x) => x.kind === p.k && !used.has(x.id));
    used.add(w.id);
    const to = addDays(today, p.d);
    if (to !== w.date) changes.push({ id: w.id, action: 'move', from: w.date, to, reason: 'busy_week' });
  }
  for (const w of skip) changes.push({ id: w.id, action: 'skip', from: w.date, reason: 'busy_week' });
  return { changes };
}

export function applyChanges(workouts, changes, accepted = null, now = new Date().toISOString()) {
  return workouts.map((w) => {
    const c = changes.find((x) => x.id === w.id);
    if (!c || (accepted && !accepted.has(c.id))) return w;
    const hist = [...(w.history || []), { at: now, action: c.action === 'move' ? 'move' : 'skip', from: c.from, to: c.to, reason: c.reason }];
    if (c.action === 'move') return { ...w, date: c.to, history: hist, status: w.status === 'postponed' ? 'planned' : w.status };
    if (c.action === 'variant') return { ...w, variant: c.to, history: hist };
    return { ...w, status: 'skipped', skipReason: c.reason, history: hist };
  });
}

/** Insert a consolidation week: shift every active session on/after `fromDate` by 7 days. */
export function proposeExtendPhase(workouts, fromDate) {
  const changes = workouts
    .filter((w) => ACTIVE(w) && w.date >= fromDate)
    .map((w) => ({ id: w.id, action: 'move', from: w.date, to: addDays(w.date, 7), reason: 'extend_phase' }));
  return { changes };
}

/** Status for a calendar day. */
export function dayStatus(workouts, date, today) {
  const list = workouts.filter((w) => w.date === date && w.status !== 'skipped');
  if (!list.length) {
    const skipped = workouts.some((w) => w.date === date && w.status === 'skipped');
    return skipped ? 'skipped' : 'rest';
  }
  const main = list.sort((a, b) => loadOf(b) - loadOf(a))[0];
  if (main.status === 'completed') return 'completed';
  if (main.status === 'partial') return 'partial';
  if (main.inProgress) return 'in_progress';
  if (main.kind === 'mobility' || main.kind === 'recovery' || main.variant === 'easy') return 'recovery';
  if (main.variant !== 'full') return 'modified';
  if (date < today) return 'missed';
  return 'not_started';
}
