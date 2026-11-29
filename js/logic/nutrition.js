// Nutrition estimates. Everything here is an ESTIMATE to be corrected by the real weight trend.
import { round, clamp, diffDays, addDays, avg } from '../util.js';

/** Mifflin–St Jeor resting energy (kcal/day). */
export function bmr({ weightKg, heightCm, age, sex = 'male' }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'female' ? base - 161 : base + 5;
}

/** Activity multiplier from training days/week + daily job activity. */
export function activityFactor(daysPerWeek, job = 'light') {
  const jobBase = { sedentary: 1.3, light: 1.4, active: 1.55, heavy: 1.7 }[job] ?? 1.4;
  return jobBase + clamp(daysPerWeek, 0, 7) * 0.035;
}

export const GAIN_RATE = { min: 0.2, target: 0.3, max: 0.5 }; // kg per week, lean-gain range

/**
 * Daily targets.
 * state.adjust: cumulative kcal correction from weekly reviews (starts at 0)
 */
export function computeTargets(profile, settings, state = {}) {
  const w = profile.weightKg;
  const days = (settings.trainingDays || []).length || 4;
  const maintenance = bmr(profile) * activityFactor(days, profile.job);
  const surplus = settings.surplus ?? 300;
  const kcal = round(maintenance + surplus + (state.adjust || 0), 50);
  const protein = round(clamp(w * 1.8, 90, 180), 5);
  const fat = round((kcal * 0.28) / 9, 5);
  const carbs = round((kcal - protein * 4 - fat * 9) / 4, 5);
  const fiber = Math.min(40, round((kcal / 1000) * 13, 1));
  const waterMl = round(w * 35 + 500, 250);
  return {
    maintenance: round(maintenance, 50),
    kcal, protein, fat, carbs, fiber, waterMl,
    restDay: {
      kcal: kcal - 150,
      carbs: carbs - round(150 / 4, 5),
      protein, fat,
    },
    trainingDayExtraWaterMl: 500,
  };
}

/**
 * Smoothed trend: 7-day trailing averages on dates with entries.
 * weights: [{date, kg}] any order.
 */
export function weightSeries(weights) {
  const s = weights.slice().sort((a, b) => a.date.localeCompare(b.date));
  return s.map((p) => {
    const win = s.filter((q) => q.date <= p.date && diffDays(q.date, p.date) < 7).map((q) => q.kg);
    return { date: p.date, kg: p.kg, avg7: Math.round(avg(win) * 100) / 100 };
  });
}

/** Linear-regression slope in kg/week over the last `days` days. Needs >= 4 points over >= 10 days. */
export function weeklyRate(weights, today, days = 21) {
  const from = addDays(today, -days);
  const pts = weights.filter((p) => p.date >= from && p.date <= today);
  if (pts.length < 4) return null;
  const xs = pts.map((p) => diffDays(from, p.date));
  if (Math.max(...xs) - Math.min(...xs) < 10) return null;
  const ys = pts.map((p) => p.kg);
  const mx = avg(xs), my = avg(ys);
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  if (!den) return null;
  return Math.round((num / den) * 7 * 100) / 100;
}

/**
 * Weekly review: suggest small corrections only, never automatically applied.
 * Returns null when no change is needed or there is not enough data.
 */
export function reviewCalories(weights, state, today, adherence = null) {
  const rate = weeklyRate(weights, today);
  if (rate === null) return { status: 'insufficient', rate: null };
  if (state.lastReview && diffDays(state.lastReview, today) < 10) return { status: 'recent', rate };
  if (rate < GAIN_RATE.min - 0.05) {
    if (adherence !== null && adherence < 0.7) return { status: 'adherence', rate, delta: 0 };
    return { status: 'too_slow', rate, delta: +150 };
  }
  if (rate > GAIN_RATE.max + 0.1) return { status: 'too_fast', rate, delta: -150 };
  return { status: 'on_track', rate, delta: 0 };
}

/** Honest projection for the target weight. */
export function projection(currentKg, targetKg) {
  const gap = Math.max(0, targetKg - currentKg);
  const weeksFast = gap / GAIN_RATE.max;
  const weeksTarget = gap / GAIN_RATE.target;
  return {
    gap,
    sixMonthLow: Math.round((currentKg + GAIN_RATE.min * 26) * 10) / 10,
    sixMonthHigh: Math.round((currentKg + GAIN_RATE.max * 26) * 10) / 10,
    monthsMin: Math.round((weeksFast / 4.33) * 10) / 10,
    monthsTypical: Math.round((weeksTarget / 4.33) * 10) / 10,
  };
}

export function macrosOf(food, grams) {
  const k = grams / 100;
  const p = food.per100;
  return { kcal: p.kcal * k, p: p.p * k, c: p.c * k, f: p.f * k, fib: (p.fib || 0) * k };
}

export function addMacros(a, b) {
  return { kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f, fib: (a.fib || 0) + (b.fib || 0) };
}

export const ZERO = { kcal: 0, p: 0, c: 0, f: 0, fib: 0 };

export function recipeMacros(recipe, foodLookup, servings = 1) {
  let t = { ...ZERO };
  for (const ing of recipe.ingredients) {
    const f = foodLookup(ing.f);
    if (f) t = addMacros(t, macrosOf(f, ing.g * servings));
  }
  return t;
}

export function costOf(food, grams) {
  if (!food?.price) return null;
  const { v, per } = food.price;
  if (per === 'unit') return (grams / (food.unit?.g || 100)) * v;
  return (grams / 1000) * v; // kg or L (≈ 1 kg)
}

export function recipeCost(recipe, foodLookup, servings = 1) {
  let total = 0;
  for (const ing of recipe.ingredients) {
    const c = costOf(foodLookup(ing.f), ing.g * servings);
    if (c === null) return null;
    total += c;
  }
  return total;
}

/**
 * Scale a day's servings so total kcal approaches the target, keeping each meal within
 * 0.5–2 servings (so portions stay realistic). Snacks absorb more of the change.
 */
export function scaleDay(slots, recipeLookup, foodLookup, targetKcal) {
  const base = slots.map((s) => ({ ...s, kcal: recipeMacros(recipeLookup(s.recipe), foodLookup, 1).kcal }));
  const total = base.reduce((a, s) => a + s.kcal * (s.servings || 1), 0);
  if (!total) return slots;
  const ratio = targetKcal / total;
  return base.map((s) => {
    const weight = s.slot.startsWith('snack') && ratio > 1 ? 1.3 : 1; // snacks absorb increases; reductions are spread evenly
    const f = 1 + (ratio - 1) * weight;
    return { slot: s.slot, recipe: s.recipe, servings: Math.round(clamp((s.servings || 1) * f, 0.5, 2) * 10) / 10 };
  });
}

/** What is left today and a suggestion to fill the gap. */
export function remaining(targets, eaten) {
  return {
    kcal: Math.round(targets.kcal - eaten.kcal),
    p: Math.round(targets.protein - eaten.p),
    c: Math.round(targets.carbs - eaten.c),
    f: Math.round(targets.fat - eaten.f),
  };
}
