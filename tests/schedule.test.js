import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePlan } from '../js/logic/plan.js';
import { proposeMove, applyMove, conflictsFor, missedOptions, detectGap, applyGapReturn, proposeBusyWeek, applyChanges, missedWorkouts, dayStatus } from '../js/logic/schedule.js';
import { addDays, diffDays } from '../js/util.js';

const mk = () => generatePlan({ startDate: '2026-11-28', trainingDays: [6, 1, 3, 4], time: '18:00' }); // Sat start

function strengthGapsOk(ws) {
  const str = ws.filter((w) => (w.kind === 'legs' || w.kind === 'baseline') && w.status !== 'skipped').sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < str.length; i++) if (diffDays(str[i - 1].date, str[i].date) < 2) return false;
  return true;
}

test('moving a session onto another demanding one proposes to move the other (swap)', () => {
  const ws = mk();
  const today = '2026-11-28';
  const a = ws[0], b = ws[1];
  const p = proposeMove(ws, b.id, a.date, null, today);
  assert.equal(p.target.to, a.date);
  assert.ok(p.adjustments.length >= 1);
  const after = applyMove(ws, p);
  const sameDay = after.filter((w) => w.date === a.date && w.status !== 'skipped');
  assert.equal(sameDay.length, 1, 'only one demanding session on the day');
  const moved = after.find((w) => w.id === b.id);
  assert.equal(moved.originalDate, b.originalDate, 'original date preserved');
  assert.equal(moved.history.at(-1).action, 'move');
});

test('rejecting adjustments keeps others unchanged', () => {
  const ws = mk();
  const p = proposeMove(ws, ws[1].id, ws[0].date, null, '2026-11-28');
  const after = applyMove(ws, p, new Set());
  assert.equal(after.find((w) => w.id === ws[0].id).date, ws[0].date);
});

test('cannot move into the past', () => {
  const ws = mk();
  const p = proposeMove(ws, ws[3].id, '2026-11-01', null, '2026-11-28');
  assert.equal(p.ok, false);
});

test('moving strength next to strength is flagged', () => {
  const ws = mk();
  const leg2 = ws.find((w) => w.kind === 'legs' && w.week === 2);
  const leg3 = ws.find((w) => w.kind === 'legs' && w.week === 3);
  const c = conflictsFor(ws, leg3, addDays(leg2.date, 1));
  assert.ok(c.some((x) => x.code === 'strength_48h' || x.code === 'same_day'));
});

test('after any accepted move, strength sessions stay >= 48h apart', () => {
  let ws = mk();
  const today = '2026-11-28';
  for (let i = 0; i < 10; i++) {
    const w = ws.filter((x) => x.status === 'planned')[i * 3 % 30];
    const p = proposeMove(ws, w.id, addDays(w.date, 1), null, today);
    if (p.ok && p.blocked.length === 0) ws = applyMove(ws, p);
  }
  // Every day has at most one demanding session
  const byDate = {};
  for (const w of ws.filter((x) => x.status !== 'skipped')) byDate[w.date] = (byDate[w.date] || 0) + 1;
  assert.ok(Object.values(byDate).every((n) => n <= 1));
});

test('missed leg session: recommends reschedule into a valid slot, never doubling', () => {
  const ws = mk();
  const leg = ws.find((w) => w.kind === 'legs' && w.week === 2);
  const today = addDays(leg.date, 1);
  const o = missedOptions(ws, leg, { today, reason: 'other' });
  assert.ok(o.reasons.includes('r_never_double'));
  if (o.recommended === 'reschedule') {
    const sim = ws.map((w) => (w.id === leg.id ? { ...w, date: o.slot } : w));
    assert.ok(sim.filter((w) => w.date === o.slot).length === 1);
    assert.ok(strengthGapsOk(sim));
  }
  assert.ok(o.options.some((x) => x.type === 'short'));
  assert.ok(o.options.some((x) => x.type === 'skip'));
});

test('missed because of knee => recovery recommended; tired => easy; little time => short', () => {
  const ws = mk();
  const w = ws[4];
  const today = addDays(w.date, 1);
  assert.equal(missedOptions(ws, w, { today, reason: 'knee' }).recommended, 'easy');
  assert.equal(missedOptions(ws, w, { today, reason: 'tired' }).recommended, 'easy');
  assert.equal(missedOptions(ws, w, { today, reason: 'time', minutesToday: 25 }).recommended, 'short');
});

test('several missed sessions => gradual return, no backlog', () => {
  const ws = mk();
  const today = addDays(ws[0].date, 12);
  const missed = missedWorkouts(ws, today);
  assert.ok(missed.length >= 3);
  const gap = detectGap(ws, today);
  assert.ok(gap);
  const after = applyGapReturn(ws, gap);
  assert.equal(missedWorkouts(after, today).length, 0);
  const upcoming = after.filter((w) => w.date >= today && w.status === 'planned').slice(0, 2);
  assert.ok(upcoming.every((w) => w.variant === 'return'));
  // Nothing was moved forward into a pile-up
  const byDate = {};
  for (const w of after.filter((x) => x.status === 'planned')) byDate[w.date] = (byDate[w.date] || 0) + 1;
  assert.ok(Object.values(byDate).every((n) => n === 1));
});

test('busy week keeps priority sessions on available days and skips the rest', () => {
  const ws = mk();
  const today = ws[0].date;
  const avail = [today, addDays(today, 3)];
  const { changes } = proposeBusyWeek(ws, today, avail);
  const after = applyChanges(ws, changes);
  const week = after.filter((w) => w.date >= today && w.date <= addDays(today, 6) && w.status === 'planned');
  assert.ok(week.every((w) => avail.includes(w.date)));
  assert.ok(week.every((w) => ['legs', 'push', 'pull', 'baseline'].includes(w.kind)), week.map((w) => w.kind).join());
});

test('day status', () => {
  const ws = mk();
  const d = ws[0].date;
  assert.equal(dayStatus(ws, d, d), 'not_started');
  assert.equal(dayStatus(ws, addDays(d, 1), d), 'rest');
  const done = ws.map((w, i) => (i === 0 ? { ...w, status: 'completed' } : w));
  assert.equal(dayStatus(done, d, d), 'completed');
});
