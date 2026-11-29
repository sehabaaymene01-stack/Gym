import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePlan } from '../js/logic/plan.js';
import { buildSession } from '../js/data/templates.js';
import { EXERCISES } from '../js/data/exercises.js';
import { TOTAL_WEEKS } from '../js/data/program.js';
import { diffDays } from '../js/util.js';

const base = { startDate: '2026-11-29', trainingDays: [6, 1, 3, 4], time: '18:00' };

test('plan covers 26 weeks, 4 sessions/week, only on chosen weekdays', () => {
  const p = generatePlan(base);
  assert.equal(TOTAL_WEEKS, 26);
  assert.equal(p.length, 26 * 4);
  for (const w of p) assert.ok([6, 1, 3, 4].includes(new Date(w.date + 'T12:00').getDay()));
});

test('never two leg-heavy sessions on consecutive days', () => {
  for (const days of [[6, 1, 3, 4], [0, 1, 2, 3], [5, 6, 0], [0, 1, 2, 3, 4, 5]]) {
    const p = generatePlan({ ...base, trainingDays: days });
    const str = p.filter((w) => w.kind === 'legs' || w.kind === 'baseline');
    for (let i = 1; i < str.length; i++) assert.ok(diffDays(str[i - 1].date, str[i].date) >= 2, `days ${days}: ${str[i-1].date} ${str[i].date}`);
  }
});

test('one session per day maximum', () => {
  const p = generatePlan(base);
  const dates = p.map((w) => w.date);
  assert.equal(new Set(dates).size, dates.length);
});

test('week 1 starts with a baseline assessment and week 23 has the final test', () => {
  const p = generatePlan(base);
  assert.ok(p.some((w) => w.week === 1 && w.kind === 'baseline'));
  for (const days of [[6, 1, 3, 4], [0, 2, 4], [1, 2, 3, 4, 5]]) {
    const q = generatePlan({ ...base, trainingDays: days });
    assert.equal(q[0].kind, 'baseline', `days ${days}`);
    const str = q.filter((w) => ['baseline', 'legs'].includes(w.kind));
    for (let i = 1; i < str.length; i++) assert.ok(diffDays(str[i - 1].date, str[i].date) >= 2, `days ${days}: ${str[i-1].kind} ${str[i-1].date} ${str[i].kind} ${str[i].date}`);
  }
  assert.ok(p.some((w) => w.phase === 6 && w.kind === 'final'));
});

test('no pool => no swim sessions', () => {
  const p = generatePlan({ ...base, trainingDays: [0, 1, 2, 3, 4, 5], poolAccess: 'no' });
  assert.equal(p.filter((w) => w.kind === 'swim').length, 0);
});

test('every session of every phase builds with valid exercises and content', () => {
  const kinds = ['legs', 'push', 'pull', 'upper', 'strA', 'strB', 'run', 'run2', 'runLong', 'bike', 'swim', 'brick', 'mobility', 'baseline', 'final', 'recovery'];
  for (let ph = 1; ph <= 6; ph++) for (let wk = 1; wk <= 5; wk++) for (const k of kinds) for (const v of ['full', 'short', 'easy', 'return', 'knee']) {
    const s = buildSession(k, ph, wk, { swimAbility: 'basic', plyoApproved: true }, v, wk === 4);
    assert.ok(s.main.length > 0, `${k} p${ph}w${wk} ${v}`);
    for (const m of [...s.warmup, ...s.main, ...s.cooldown]) assert.ok(EXERCISES[m.ex], `missing exercise ${m.ex}`);
    assert.ok(s.durationMin >= 10);
  }
});

test('approval-required exercises only appear when approved', () => {
  for (let ph = 1; ph <= 6; ph++) for (const k of ['legs', 'push', 'pull', 'upper']) {
    const s = buildSession(k, ph, 1, { plyoApproved: false });
    assert.ok(!s.main.some((m) => EXERCISES[m.ex].approval), `phase ${ph} ${k}`);
  }
  const s4 = buildSession('legs', 4, 1, { plyoApproved: true });
  assert.ok(s4.main.some((m) => EXERCISES[m.ex].approval));
});

test('knee variant removes running and deep-flexion/impact exercises', () => {
  const s = buildSession('run', 3, 1, {}, 'knee');
  assert.ok(s.main.every((m) => EXERCISES[m.ex].cat !== 'run'));
  const a = buildSession('legs', 4, 1, { plyoApproved: true }, 'knee');
  assert.ok(!a.main.some((m) => ['split_squat', 'goblet_box_squat', 'landing_drill', 'pogo_hops'].includes(m.ex)));
});

test('short variant is shorter than full', () => {
  const f = buildSession('legs', 2, 2, {});
  const s = buildSession('legs', 2, 2, {}, 'short');
  assert.ok(s.durationMin < f.durationMin);
});

const LEG_CATS = new Set(['legs', 'knee', 'hips', 'balance', 'plyo']);
test('leg day is legs only; push/pull/upper days are upper body + a few leg exercises', () => {
  for (let ph = 1; ph <= 6; ph++) {
    const legs = buildSession('legs', ph, 1, { plyoApproved: true });
    assert.ok(legs.main.every((m) => LEG_CATS.has(EXERCISES[m.ex].cat)), `leg day phase ${ph}: ${legs.main.map((m) => m.ex)}`);
    for (const k of ['push', 'pull', 'upper']) {
      const s = buildSession(k, ph, 1, {});
      const legEx = s.main.filter((m) => LEG_CATS.has(EXERCISES[m.ex].cat));
      const upEx = s.main.filter((m) => EXERCISES[m.ex].cat === 'upper');
      assert.ok(legEx.length >= 3 && legEx.length <= 4, `${k} p${ph} has ${legEx.length} leg exercises`);
      assert.ok(upEx.length >= 4, `${k} p${ph} upper exercises`);
      assert.ok(legEx.every((m) => m.legs), 'leg extras are flagged');
    }
  }
  const pull = buildSession('pull', 2, 1, {});
  assert.ok(pull.main.some((m) => m.ex === 'biceps_curl') && pull.main.some((m) => m.ex === 'lat_pulldown'));
  const push = buildSession('push', 2, 1, {});
  assert.ok(push.main.some((m) => m.ex === 'db_bench') && push.main.some((m) => m.ex.startsWith('triceps')));
});

test('weekly plan has a leg day plus upper-body days', () => {
  const p = generatePlan(base);
  const wk2 = p.filter((w) => w.week === 2).map((w) => w.kind).sort();
  assert.deepEqual(wk2, ['legs', 'pull', 'push', 'run']);
  const wk20 = p.filter((w) => w.week === 20).map((w) => w.kind).sort();
  assert.ok(wk20.includes('legs') && wk20.includes('upper'));
});
