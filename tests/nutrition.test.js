import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bmr, computeTargets, weeklyRate, reviewCalories, projection, recipeMacros, scaleDay, weightSeries } from '../js/logic/nutrition.js';
import { FOODS, baseFood, SUBSTITUTES } from '../js/data/foods.js';
import { RECIPES, DEFAULT_WEEK, SLOTS } from '../js/data/recipes.js';
import { addDays } from '../js/util.js';

const profile = { weightKg: 60, heightCm: 177, age: 26, sex: 'male', job: 'light' };
const settings = { trainingDays: [6, 1, 3, 4] };

test('BMR and targets are in a sensible range', () => {
  assert.equal(Math.round(bmr(profile)), 1581);
  const t = computeTargets(profile, settings);
  assert.ok(t.kcal >= 2500 && t.kcal <= 3000, `kcal ${t.kcal}`);
  assert.ok(t.protein >= 100 && t.protein <= 130);
  assert.ok(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.kcal) < 40);
});

test('targets update when weight changes', () => {
  const a = computeTargets(profile, settings);
  const b = computeTargets({ ...profile, weightKg: 64 }, settings);
  assert.ok(b.kcal > a.kcal && b.protein > a.protein);
});

const series = (rateKgWeek, days = 21, start = 60) => Array.from({ length: days }, (_, i) => ({ date: addDays('2026-11-01', i), kg: start + (rateKgWeek / 7) * i + (i % 2 ? 0.2 : -0.2) }));

test('weekly rate from noisy weigh-ins', () => {
  const r = weeklyRate(series(0.35), '2026-11-21');
  assert.ok(Math.abs(r - 0.35) < 0.1, `rate ${r}`);
  assert.equal(weeklyRate(series(0.3, 3), '2026-11-03'), null);
});

test('calorie review: stalled => +150, too fast => -150, on track => 0, poor adherence => no increase', () => {
  assert.equal(reviewCalories(series(0), {}, '2026-11-21').delta, 150);
  assert.equal(reviewCalories(series(0.9), {}, '2026-11-21').delta, -150);
  assert.equal(reviewCalories(series(0.3), {}, '2026-11-21').delta, 0);
  assert.equal(reviewCalories(series(0), {}, '2026-11-21', 0.5).status, 'adherence');
  assert.equal(reviewCalories(series(0), { lastReview: '2026-11-18' }, '2026-11-21').status, 'recent');
});

test('projection is honest: 75 kg is not promised in 6 months', () => {
  const p = projection(60, 75);
  assert.ok(p.sixMonthHigh < 75);
  assert.ok(p.monthsTypical > 6);
});

test('food database and recipes are consistent', () => {
  for (const f of FOODS) {
    const { kcal, p, c, f: fat } = f.per100;
    const est = p * 4 + c * 4 + fat * 9;
    assert.ok(Math.abs(est - kcal) < Math.max(10, kcal * 0.25), `${f.id} ${kcal} vs ${est}`);
  }
  for (const [k, v] of Object.entries(SUBSTITUTES)) { assert.ok(baseFood(k), k); v.forEach((x) => assert.ok(baseFood(x), x)); }
  for (const r of RECIPES) for (const i of r.ingredients) assert.ok(baseFood(i.f), `${r.id}:${i.f}`);
  const ids = new Set(RECIPES.map((r) => r.id));
  for (const day of DEFAULT_WEEK) { assert.equal(day.length, SLOTS.length); day.forEach((id) => assert.ok(ids.has(id), id)); }
});

test('default week reaches the calorie and protein target after scaling', () => {
  const t = computeTargets(profile, settings);
  const R = (id) => RECIPES.find((r) => r.id === id);
  for (const day of DEFAULT_WEEK) {
    const slots = day.map((recipe, i) => ({ slot: SLOTS[i], recipe, servings: 1 }));
    const scaled = scaleDay(slots, R, baseFood, t.kcal);
    const tot = scaled.reduce((a, s) => { const m = recipeMacros(R(s.recipe), baseFood, s.servings); return { k: a.k + m.kcal, p: a.p + m.p }; }, { k: 0, p: 0 });
    assert.ok(Math.abs(tot.k - t.kcal) / t.kcal < 0.12, `${day[0]} kcal ${Math.round(tot.k)} vs ${t.kcal}`);
    assert.ok(tot.p >= t.protein * 0.85, `${day[0]} protein ${Math.round(tot.p)}`);
  }
});

test('weight series has 7-day average', () => {
  const s = weightSeries(series(0.3, 10));
  assert.equal(s.length, 10);
  assert.ok(s[9].avg7 > 60);
});

test('meal library: 100+ meals, unique ids, valid slots, every slot well stocked', () => {
  assert.ok(RECIPES.length >= 100, `only ${RECIPES.length}`);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  const by = { breakfast: 0, main: 0, snack: 0 };
  for (const r of RECIPES) { assert.ok(r.slot in by, r.id); by[r.slot]++; assert.ok(r.n.fr && r.n.en && r.steps.fr && r.steps.en, r.id); }
  assert.ok(by.breakfast >= 15 && by.main >= 50 && by.snack >= 15, JSON.stringify(by));
  for (const r of RECIPES) {
    const m = recipeMacros(r, baseFood, 1);
    const kcalMin = r.slot === 'snack' ? 150 : 300;
    assert.ok(m.kcal >= kcalMin && m.kcal <= 1300, `${r.id}: ${Math.round(m.kcal)} kcal`);
    if (r.slot === 'main') assert.ok(m.p >= 15, `${r.id}: ${Math.round(m.p)} g protein`);
  }
});
