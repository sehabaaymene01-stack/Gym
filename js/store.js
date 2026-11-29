// Application state: an in-memory mirror of IndexedDB. Every mutation is written to the
// database first (atomically), then the mirror is updated and the UI re-rendered.
import * as db from './db.js';
import { STORES, makeBackup, validateBackup } from './logic/backup.js';
import { generatePlan } from './logic/plan.js';
import { computeTargets } from './logic/nutrition.js';
import { buildSession } from './data/templates.js';
import { FOODS, baseFood } from './data/foods.js';
import { RECIPES, DEFAULT_WEEK, SLOTS } from './data/recipes.js';
import { uid, today, deepClone, addDays, diffDays } from './util.js';

export const APP_VERSION = '1.1.0';

export const S = {
  ready: false,
  meta: {},
  workouts: [],
  weights: [],
  daily: [],
  foodEntries: [],
  foods: [],
  recipes: [],
  measurements: [],
  changes: [],
};

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { for (const fn of listeners) fn(); }

export const DEFAULT_SETTINGS = {
  lang: 'fr',
  trainingDays: [6, 1, 3, 4],
  time: '18:00',
  startDate: null,
  poolAccess: 'unknown',
  swimAbility: 'unknown',
  bikeAccess: 'stationary',
  plyoApproved: false,
  trackSmoking: false,
  smokingGoal: null,
  surplus: 300,
  reminders: {
    workout: { on: true, min: 60 },
    meals: { on: false, times: ['08:00', '13:00', '20:00'] },
    water: { on: false, times: ['10:00', '15:00', '18:00'] },
    weigh: { on: true, time: '08:00', days: [6, 3] },
    review: { on: true, day: 5, time: '10:00' },
    grocery: { on: false, day: 5, time: '09:00' },
  },
  lastBackup: null,
};

export const meta = (k, fallback = null) => (S.meta[k] !== undefined ? S.meta[k] : fallback);
export const settings = () => ({ ...DEFAULT_SETTINGS, ...(S.meta.settings || {}), reminders: { ...DEFAULT_SETTINGS.reminders, ...(S.meta.settings?.reminders || {}) } });
export const profile = () => S.meta.profile || null;

export async function init() {
  const all = await db.loadAll(STORES);
  S.meta = Object.fromEntries((all.meta || []).map((r) => [r.key, r.value]));
  for (const s of STORES) if (s !== 'meta') S[s] = all[s] || [];
  sortAll();
  S.ready = true;
  db.requestPersistence();
  await migratePlan();
}

// Plan format version. v2 = leg day / push / pull split (upper days include some leg work).
export const PLAN_VERSION = 2;

/**
 * Upgrade an existing program to the current plan structure. Only FUTURE sessions that were
 * never touched (planned, not moved, not modified) are replaced; history is never changed.
 */
async function migratePlan() {
  if (!profile()) return;
  if ((S.meta.planVersion || 1) >= PLAN_VERSION) return;
  const st = settings();
  const t = today();
  const untouched = S.workouts.filter((w) => w.status === 'planned' && w.date >= t && (!w.history || !w.history.length) && w.variant === 'full' && !w.log);
  const keptDates = new Set(S.workouts.filter((w) => w.date >= t && !untouched.includes(w)).map((w) => w.date));
  const fresh = generatePlan({ startDate: st.startDate, trainingDays: st.trainingDays, time: st.time, poolAccess: st.poolAccess })
    .filter((w) => w.date >= t && !keptDates.has(w.date));
  const ops = [
    ...untouched.map((w) => ({ store: 'workouts', del: w.id })),
    ...fresh.map((w) => ({ store: 'workouts', put: w })),
    { store: 'meta', put: { key: 'planVersion', value: PLAN_VERSION } },
    changeOp('plan_upgrade', { removed: untouched.length, added: fresh.length }),
  ];
  await commit(ops, { silent: true });
  S.meta.planUpgradeNotice = true;
}

function sortAll() {
  S.workouts.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  S.weights.sort((a, b) => a.date.localeCompare(b.date));
  S.daily.sort((a, b) => a.date.localeCompare(b.date));
}

function mirrorPut(store, obj) {
  if (store === 'meta') { S.meta[obj.key] = obj.value; return; }
  const key = store === 'weights' || store === 'daily' ? 'date' : 'id';
  const i = S[store].findIndex((r) => r[key] === obj[key]);
  if (i >= 0) S[store][i] = obj; else S[store].push(obj);
}
function mirrorDel(store, k) {
  if (store === 'meta') { delete S.meta[k]; return; }
  const key = store === 'weights' || store === 'daily' ? 'date' : 'id';
  S[store] = S[store].filter((r) => r[key] !== k);
}

/** Atomic write + mirror update + re-render. */
export async function commit(ops, { silent = false } = {}) {
  await db.batch(ops);
  for (const o of ops) {
    if (o.clear) S[o.store] = o.store === 'meta' ? {} : [];
    else if (o.del !== undefined) mirrorDel(o.store, o.del);
    else mirrorPut(o.store, deepClone(o.put));
  }
  sortAll();
  if (!silent) emit();
}

export const setMeta = (key, value) => commit([{ store: 'meta', put: { key, value } }]);
export const saveSettings = (patch) => setMeta('settings', { ...settings(), ...patch });

// ---------- Setup ----------
export async function completeOnboarding(profileData, settingsData) {
  const st = { ...DEFAULT_SETTINGS, ...settingsData };
  const plan = generatePlan({ startDate: st.startDate, trainingDays: st.trainingDays, time: st.time, poolAccess: st.poolAccess });
  const ops = [
    { store: 'meta', put: { key: 'profile', value: profileData } },
    { store: 'meta', put: { key: 'settings', value: st } },
    { store: 'meta', put: { key: 'nutrition', value: { adjust: 0, history: [] } } },
    { store: 'meta', put: { key: 'mealPlan', value: defaultMealPlan() } },
    { store: 'meta', put: { key: 'phaseChecks', value: {} } },
    { store: 'meta', put: { key: 'createdAt', value: new Date().toISOString() } },
    { store: 'meta', put: { key: 'planVersion', value: PLAN_VERSION } },
    { store: 'workouts', clear: true },
    ...plan.map((w) => ({ store: 'workouts', put: w })),
  ];
  if (profileData.weightKg) ops.push({ store: 'weights', put: { date: today(), kg: profileData.weightKg } });
  await commit(ops);
}

export function defaultMealPlan() {
  return { days: DEFAULT_WEEK.map((d) => d.map((recipe, i) => ({ slot: SLOTS[i], recipe, servings: 1 }))), autoScale: true };
}

/**
 * Regenerate FUTURE untouched sessions (planned, never moved/modified) after a settings change.
 * Returns the list of changes so the UI can show it before applying.
 */
export function previewRegenerate(newSettings) {
  const t = today();
  const st = { ...settings(), ...newSettings };
  const start = st.startDate;
  const fromWeek = Math.max(0, Math.floor(diffDays(start, t) / 7) + 1);
  const fresh = generatePlan({ startDate: start, trainingDays: st.trainingDays, time: st.time, poolAccess: st.poolAccess, fromWeek });
  const untouched = S.workouts.filter((w) => w.status === 'planned' && w.week > fromWeek && (!w.history || w.history.length === 0) && w.variant === 'full');
  return { remove: untouched, add: fresh, fromWeek };
}
export async function applyRegenerate(newSettings, preview) {
  const st = { ...settings(), ...newSettings };
  const ops = [{ store: 'meta', put: { key: 'settings', value: st } }];
  const keptWeeks = new Set(S.workouts.filter((w) => w.week > preview.fromWeek && !preview.remove.includes(w)).map((w) => w.date));
  for (const w of preview.remove) ops.push({ store: 'workouts', del: w.id });
  for (const w of preview.add) if (!keptWeeks.has(w.date)) ops.push({ store: 'workouts', put: w });
  ops.push(changeOp('regenerate', { removed: preview.remove.length, added: preview.add.length }));
  await commit(ops);
}

// ---------- Workouts ----------
export const workout = (id) => S.workouts.find((w) => w.id === id);

export function sessionOf(w) {
  const st = settings();
  return buildSession(w.kind, w.phase, w.weekInPhase, st, w.variant || 'full', w.deload);
}

export function changeOp(type, detail) {
  return { store: 'changes', put: { id: uid('c'), at: new Date().toISOString(), type, detail } };
}

export async function saveWorkouts(list, change) {
  const ops = list.map((w) => ({ store: 'workouts', put: w }));
  if (change) ops.push(changeOp(change.type, change.detail));
  await commit(ops);
}

/** Replace the whole workouts array with a new version (diff-written in one transaction). */
export async function replaceWorkouts(next, change) {
  const prev = new Map(S.workouts.map((w) => [w.id, JSON.stringify(w)]));
  const changed = next.filter((w) => prev.get(w.id) !== JSON.stringify(w));
  if (!changed.length) return;
  await saveWorkouts(changed, change);
}

export async function updateWorkout(id, patch, historyAction) {
  const w = deepClone(workout(id));
  Object.assign(w, patch);
  if (historyAction) w.history = [...(w.history || []), { at: new Date().toISOString(), ...historyAction }];
  await commit([{ store: 'workouts', put: w }]);
  return w;
}

export async function addWorkout(w) {
  const nw = { id: uid('w'), status: 'planned', variant: 'full', history: [], ...w };
  nw.originalDate = nw.originalDate || nw.date;
  nw.originalTime = nw.originalTime || nw.time;
  await commit([{ store: 'workouts', put: nw }, changeOp('add', { id: nw.id, date: nw.date })]);
  return nw;
}

// ---------- Body / daily ----------
export const dailyOf = (date) => S.daily.find((d) => d.date === date) || { date };
export async function patchDaily(date, patch) {
  await commit([{ store: 'daily', put: { ...dailyOf(date), ...patch, date } }]);
}

export async function logWeight(date, kg) {
  const ops = [{ store: 'weights', put: { date, kg } }];
  const p = profile();
  const latest = S.weights.filter((w) => w.date > date).length === 0;
  if (p && latest) ops.push({ store: 'meta', put: { key: 'profile', value: { ...p, weightKg: kg } } });
  await commit(ops);
}

// ---------- Nutrition ----------
export function allFoods() {
  return [...FOODS.map((f) => withPrice(f)), ...S.foods];
}
function withPrice(f) {
  const custom = S.meta.prices?.[f.id];
  return custom ? { ...f, price: { ...f.price, v: custom } } : f;
}
export function food(id) {
  const c = S.foods.find((f) => f.id === id);
  if (c) return c;
  const b = baseFood(id);
  return b ? withPrice(b) : null;
}
export function allRecipes() { return [...RECIPES, ...S.recipes]; }
export function recipe(id) { return S.recipes.find((r) => r.id === id) || RECIPES.find((r) => r.id === id) || null; }

export function targets() {
  const p = profile();
  if (!p) return null;
  return computeTargets(p, settings(), meta('nutrition', { adjust: 0 }));
}

export const entriesOn = (date) => S.foodEntries.filter((e) => e.date === date);

export async function addFoodEntries(entries) {
  await commit(entries.map((e) => ({ store: 'foodEntries', put: { id: uid('fe'), ...e } })));
}
export const deleteFoodEntry = (id) => commit([{ store: 'foodEntries', del: id }]);

export async function copyDay(from, to) {
  const src = entriesOn(from);
  if (!src.length) return 0;
  await addFoodEntries(src.map(({ id, photo, ...e }) => ({ ...e, date: to })));
  return src.length;
}

export async function adjustCalories(delta, reason) {
  const n = meta('nutrition', { adjust: 0, history: [] });
  const next = { ...n, adjust: (n.adjust || 0) + delta, lastReview: today(), history: [...(n.history || []), { date: today(), delta, reason }] };
  await setMeta('nutrition', next);
}

// ---------- Backup ----------
export function snapshot() {
  const data = { meta: Object.entries(S.meta).map(([key, value]) => ({ key, value })) };
  for (const s of STORES) if (s !== 'meta') data[s] = S[s];
  return makeBackup(data, APP_VERSION);
}

export async function restore(obj) {
  const v = validateBackup(obj);
  if (!v.ok) return v;
  // The UI downloads a safety copy of the current data before calling this. Atomic replace:
  await db.replaceAll(obj, STORES);
  await init();
  emit();
  return v;
}

export async function markBackup() {
  await saveSettings({ lastBackup: new Date().toISOString() });
}

export function needsBackupReminder() {
  const lb = settings().lastBackup;
  if (!profile()) return false;
  if (!lb) return diffDays(meta('createdAt', new Date().toISOString()).slice(0, 10), today()) >= 7;
  return diffDays(lb.slice(0, 10), today()) >= 14;
}

export { addDays };
