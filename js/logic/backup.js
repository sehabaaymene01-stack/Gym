// Export / import / validation. The backup format is versioned so future app versions can migrate it.
export const BACKUP_FORMAT = 'forme-backup';
export const BACKUP_VERSION = 1;
export const STORES = ['meta', 'workouts', 'weights', 'daily', 'foodEntries', 'foods', 'recipes', 'measurements', 'changes'];

export function makeBackup(data, appVersion) {
  const out = { format: BACKUP_FORMAT, version: BACKUP_VERSION, appVersion, exportedAt: new Date().toISOString() };
  for (const s of STORES) out[s] = data[s] || [];
  return out;
}

/** Returns { ok, errors[], counts } without touching the database. */
export function validateBackup(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') return { ok: false, errors: ['not_object'] };
  if (obj.format !== BACKUP_FORMAT) errors.push('format');
  if (typeof obj.version !== 'number' || obj.version > BACKUP_VERSION) errors.push('version');
  const counts = {};
  for (const s of STORES) {
    if (obj[s] === undefined) { counts[s] = 0; continue; }
    if (!Array.isArray(obj[s])) { errors.push(`store:${s}`); continue; }
    const keyField = s === 'meta' ? 'key' : (s === 'weights' || s === 'daily' ? 'date' : 'id');
    const bad = obj[s].filter((r) => !r || typeof r !== 'object' || r[keyField] === undefined);
    if (bad.length) errors.push(`records:${s}`);
    counts[s] = obj[s].length;
  }
  for (const w of obj.workouts || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(w.date || '')) { errors.push('workout_date'); break; }
  }
  return { ok: errors.length === 0, errors, counts };
}

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function toCSV(rows, columns) {
  const head = columns.map((c) => csvCell(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(','));
  return [head, ...body].join('\n');
}

export function workoutsCSV(workouts, titleOf) {
  const rows = [];
  for (const w of workouts) {
    const ex = w.log?.exercises || [];
    if (!ex.length) {
      rows.push({ w, ex: '', set: '', kg: '', reps: '' });
    } else {
      for (const e of ex) {
        (e.sets || []).forEach((s, i) => rows.push({ w, ex: e.ex, set: i + 1, kg: s.kg, reps: s.reps, done: s.done }));
      }
    }
  }
  return toCSV(rows, [
    { label: 'date', get: (r) => r.w.date },
    { label: 'time', get: (r) => r.w.time },
    { label: 'session', get: (r) => titleOf(r.w) },
    { label: 'status', get: (r) => r.w.status },
    { label: 'variant', get: (r) => r.w.variant },
    { label: 'original_date', get: (r) => r.w.originalDate },
    { label: 'duration_min', get: (r) => r.w.log?.durationMin },
    { label: 'distance_km', get: (r) => r.w.log?.distanceKm },
    { label: 'rpe', get: (r) => r.w.log?.rpe },
    { label: 'knee_pain', get: (r) => r.w.log?.kneePain },
    { label: 'exercise', key: 'ex' },
    { label: 'set', key: 'set' },
    { label: 'kg', key: 'kg' },
    { label: 'reps', key: 'reps' },
    { label: 'notes', get: (r) => r.w.log?.notes },
  ]);
}
