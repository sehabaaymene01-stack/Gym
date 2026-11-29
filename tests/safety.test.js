import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSymptoms } from '../js/logic/safety.js';
import { buildICS } from '../js/logic/ics.js';
import { makeBackup, validateBackup, workoutsCSV } from '../js/logic/backup.js';
import { answer, detectIntent, INTENTS } from '../js/logic/coach.js';
import { generatePlan } from '../js/logic/plan.js';
import { suggestLoad } from '../js/logic/progress.js';

test('red flags stop the session', () => {
  for (const k of ['swelling', 'instability', 'locking', 'sharp', 'chest', 'dizzy', 'breath']) {
    assert.equal(evaluateSymptoms({ [k]: true }).level, 'stop', k);
  }
  assert.equal(evaluateSymptoms({ chest: true }).medical, 'urgent');
  assert.equal(evaluateSymptoms({ pain: 7 }).level, 'stop');
});
test('moderate pain modifies, low pain goes', () => {
  assert.equal(evaluateSymptoms({ pain: 4 }).level, 'modify');
  assert.equal(evaluateSymptoms({ pain: 4 }).variant, 'knee');
  assert.equal(evaluateSymptoms({ worse: true, pain: 2 }).level, 'modify');
  assert.equal(evaluateSymptoms({ pain: 2 }).level, 'go');
});
test('no load progression with symptoms', () => {
  const last = { topKg: 40, sets: [{ kg: 40, reps: 12, done: true }, { kg: 40, reps: 12, done: true }] };
  assert.equal(suggestLoad(last, '10–12', false).kg, 40);
  assert.equal(suggestLoad(last, '10–12', true).kg, 42.5);
  assert.equal(suggestLoad({ ...last, sets: [{ kg: 40, reps: 9 }] }, '10–12', true).kg, 40);
});
test('ICS contains events and alarms', () => {
  const s = buildICS([{ uid: 'a', date: '2026-12-01', time: '18:00', durationMin: 60, title: 'Force A, test; x', alarmMin: 30 }]);
  assert.ok(s.includes('BEGIN:VEVENT') && s.includes('TRIGGER:-PT30M') && s.includes('DTSTART;TZID=Africa/Algiers:20261201T180000'));
  assert.ok(s.includes(String.raw`SUMMARY:Force A\, test\; x`));
});
test('backup round-trip validation', () => {
  const ws = generatePlan({ startDate: '2026-11-29', trainingDays: [1, 3], time: '18:00' });
  const b = makeBackup({ workouts: ws, meta: [{ key: 'profile', value: {} }], weights: [{ date: '2026-11-29', kg: 60 }] }, '1.0.0');
  const v = validateBackup(JSON.parse(JSON.stringify(b)));
  assert.ok(v.ok, v.errors.join());
  assert.equal(v.counts.workouts, ws.length);
  assert.equal(validateBackup({ format: 'x' }).ok, false);
  assert.equal(validateBackup({ ...b, workouts: [{ id: 1, date: 'bad' }] }).ok, false);
  const csv = workoutsCSV(ws.slice(0, 3), (w) => w.kind);
  assert.equal(csv.split('\n').length, 4);
});
test('coach answers every intent in both languages with reasons', () => {
  const ws = generatePlan({ startDate: '2026-11-29', trainingDays: [6, 1, 3, 4], time: '18:00' });
  for (const lang of ['fr', 'en']) for (const i of INTENTS) {
    const ctx = { lang, today: '2026-12-10', workouts: ws, weights: [], daily: {}, titleOf: (w) => w.kind, durationOf: () => 45, fmtDate: (d) => d };
    const r = answer(i, ctx);
    assert.ok(r.title && r.lines.length, `${lang} ${i}`);
  }
  assert.equal(detectIntent("j'ai raté ma séance hier"), 'missed');
  assert.equal(detectIntent('my knee hurts'), 'knee');
  assert.equal(detectIntent('je ne prends pas de poids'), 'weight');
});
