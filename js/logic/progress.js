// Progress analytics: streaks, consistency, per-exercise history, symmetry, readiness.
import { addDays, diffDays, avg, weekStart } from '../util.js';
import { DONE } from './schedule.js';
import { PHASES } from '../data/program.js';

/** Consecutive weeks (ending this week) where >= 2/3 of planned sessions were done. */
export function weeklyStreak(workouts, today) {
  let streak = 0;
  let ws = weekStart(today);
  // current week counts only if already good, otherwise start from previous
  for (let i = 0; i < 60; i++) {
    const we = addDays(ws, 6);
    const inWeek = workouts.filter((w) => w.date >= ws && w.date <= we && w.date <= today);
    const planned = inWeek.filter((w) => w.status !== 'skipped' || w.skipReason !== 'schedule').length;
    const done = inWeek.filter(DONE).length;
    if (i === 0 && (planned === 0 || done / planned < 0.67)) { ws = addDays(ws, -7); continue; }
    if (planned === 0 || done / planned < 0.67) break;
    streak++;
    ws = addDays(ws, -7);
  }
  return streak;
}

export function consistency(workouts, today, days = 28) {
  const from = addDays(today, -days);
  const past = workouts.filter((w) => w.date >= from && w.date < today && !(w.status === 'skipped' && w.skipReason === 'schedule'));
  if (!past.length) return null;
  return past.filter(DONE).length / past.length;
}

export function weeklyCounts(workouts, today, weeks = 8) {
  const out = [];
  let ws = weekStart(today);
  for (let i = 0; i < weeks; i++) {
    const we = addDays(ws, 6);
    const list = workouts.filter((w) => w.date >= ws && w.date <= we);
    out.unshift({ week: ws, planned: list.filter((w) => !(w.status === 'skipped' && w.skipReason === 'schedule')).length, done: list.filter(DONE).length });
    ws = addDays(ws, -7);
  }
  return out;
}

/** Every logged set for an exercise, grouped by session date. */
export function exerciseHistory(workouts, exId) {
  const out = [];
  for (const w of workouts) {
    if (!DONE(w) || !w.log?.exercises) continue;
    const e = w.log.exercises.find((x) => x.ex === exId);
    if (!e) continue;
    const sets = (e.sets || []).filter((s) => s.done);
    if (!sets.length) continue;
    const topKg = Math.max(...sets.map((s) => Number(s.kg) || 0));
    const totalReps = sets.reduce((a, s) => a + (Number(s.reps) || 0), 0);
    const e1rm = Math.max(...sets.map((s) => (Number(s.kg) || 0) * (1 + (Number(s.reps) || 0) / 30)));
    out.push({ date: w.date, sets, topKg, totalReps, e1rm: Math.round(e1rm * 10) / 10, value: e.value, sides: e.sides });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Last logged sets of an exercise (used to prefill and suggest progression). */
export function lastPerformance(workouts, exId, beforeDate = '9999-12-31') {
  const h = exerciseHistory(workouts.filter((w) => w.date < beforeDate), exId);
  return h[h.length - 1] || null;
}

/**
 * Progression suggestion for weighted exercises, conservative (double progression):
 * all sets reached the top of the rep range with effort ≤ target and no knee symptoms
 * => +2.5 kg (upper body/machines) or +1–2 kg (dumbbells). Otherwise keep.
 */
export function suggestLoad(last, repsRange, symptomsOk) {
  if (!last || !last.topKg) return null;
  if (!symptomsOk) return { kg: last.topKg, why: 'symptoms' };
  const top = Number(String(repsRange).split(/[–-]/).pop()) || 10;
  const allTop = last.sets.every((s) => (Number(s.reps) || 0) >= top);
  if (allTop) return { kg: Math.round((last.topKg + 2.5) * 2) / 2, why: 'progress' };
  return { kg: last.topKg, why: 'repeat' };
}

/** Limb symmetry index from a test with sides [healthy, operated]. */
export function symmetry(workouts, exId) {
  const h = exerciseHistory(workouts, exId).filter((x) => x.sides);
  const last = h[h.length - 1];
  if (!last) return null;
  const [healthy, operated] = last.sides.map(Number);
  if (!healthy) return null;
  return { date: last.date, healthy, operated, lsi: Math.round((operated / healthy) * 100) };
}

export function cardioHistory(workouts, sport) {
  return workouts
    .filter((w) => DONE(w) && w.log && (w.sport === sport || (sport === 'run' && w.kind === 'brick')))
    .map((w) => ({ date: w.date, min: Number(w.log.durationMin) || 0, km: Number(w.log.distanceKm) || 0, rpe: w.log.rpe, breathing: w.log.breathing }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function recentKneePain(workouts, today, days = 14) {
  const from = addDays(today, -days);
  const v = workouts.filter((w) => DONE(w) && w.date >= from && w.log?.kneePain !== undefined).map((w) => Number(w.log.kneePain));
  return v.length ? Math.round(avg(v) * 10) / 10 : null;
}

/** Data-driven part of a phase milestone (the rest is user-confirmed checkboxes). */
export function phaseReadiness(workouts, phaseN, today, confirmed = {}) {
  const phase = PHASES[phaseN - 1];
  const cons = consistency(workouts, today, 14);
  const pain = recentKneePain(workouts, today);
  const checks = [
    { id: 'consistency', ok: cons !== null && cons >= 0.75, value: cons },
    { id: 'pain', ok: pain === null ? null : pain <= 2, value: pain },
    ...phase.checks.map((c) => ({ id: c.id, ok: !!confirmed[c.id], manual: true })),
  ];
  const ready = checks.every((c) => c.ok === true || c.ok === null) && checks.some((c) => c.ok === true);
  return { phase: phaseN, checks, ready };
}

export function currentPhase(workouts, today) {
  const upcoming = workouts.filter((w) => w.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const last = workouts.filter((w) => w.date < today).sort((a, b) => b.date.localeCompare(a.date))[0];
  const ref = upcoming || last;
  return ref ? { phase: ref.phase, week: ref.week, weekInPhase: ref.weekInPhase } : { phase: 1, week: 1, weekInPhase: 1 };
}

/** Next milestone: end of the current phase. */
export function nextMilestone(workouts, today) {
  const { phase } = currentPhase(workouts, today);
  const inPhase = workouts.filter((w) => w.phase === phase && w.status !== 'skipped');
  const end = inPhase.length ? inPhase[inPhase.length - 1].date : today;
  return { phase, date: end, daysLeft: Math.max(0, diffDays(today, end)) };
}

/** Triathlon readiness per discipline, from logged data (not a race clearance). */
export function triReadiness(workouts, today) {
  const run = cardioHistory(workouts, 'run');
  const bike = cardioHistory(workouts, 'bike');
  const swim = cardioHistory(workouts, 'swim');
  const longest = (h) => (h.length ? Math.max(...h.map((x) => x.min)) : 0);
  const recent = (h) => h.filter((x) => diffDays(x.date, today) <= 28).length;
  const score = (min, goal) => Math.min(100, Math.round((min / goal) * 100));
  return {
    run: { longest: longest(run), sessions28: recent(run), score: score(longest(run), 45) },
    bike: { longest: longest(bike), sessions28: recent(bike), score: score(longest(bike), 60) },
    swim: { longest: longest(swim), sessions28: recent(swim), score: score(longest(swim), 30) },
    strength: { sessions28: workouts.filter((w) => DONE(w) && w.sport === 'strength' && diffDays(w.date, today) <= 28).length },
  };
}
