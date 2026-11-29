// Session sheet + scheduling flows shared by Home, Calendar, Workout and Coach.
import * as store from '../store.js';
import { S, sessionOf } from '../store.js';
import { html, when, openSheet, closeSheet, closeAllSheets, registerActions, toast, confirmSheet, formData } from './dom.js';
import { tt, L, fmtDate, fmtDateLong } from '../i18n.js';
import { titleOf, durationOf, pill, workoutStatus, variantLabel, icon, SPORT_ICON } from './common.js';
import { today, addDays } from '../util.js';
import { proposeMove, applyMove, missedOptions, detectGap, applyGapReturn, proposeBusyWeek, applyChanges, ACTIVE } from '../logic/schedule.js';
import { go } from './nav.js';

const CONFLICT_TXT = {
  same_day: () => tt('Deux séances exigeantes le même jour', 'Two demanding sessions on the same day'),
  same_day_light: () => tt('Deux séances le même jour (dont une légère)', 'Two sessions on the same day (one light)'),
  strength_48h: () => tt('Moins de 48 h entre deux séances de force', 'Less than 48 h between two strength sessions'),
  hard_adjacent: () => tt('Deux séances difficiles consécutives', 'Two hard sessions back-to-back'),
  week_overload: () => tt('Trop de séances difficiles sur 7 jours', 'Too many hard sessions within 7 days'),
  busy_week: () => tt('Semaine chargée', 'Busy week'),
  extend_phase: () => tt('Semaine de consolidation', 'Consolidation week'),
};

// ---------- Session sheet ----------
export function openSessionSheet(id) {
  const w = store.workout(id);
  if (!w) return;
  const t = today();
  const s = sessionOf(w);
  const st = workoutStatus(w, t);
  const moved = w.originalDate !== w.date || w.originalTime !== w.time;
  const done = w.status === 'completed' || w.status === 'partial';
  openSheet(html`
    <div class="sess-head">
      <span class="wrow-ic big sport-${s.sport}">${icon(SPORT_ICON[s.sport])}</span>
      <div><div class="h3">${L(s.title)}</div>
      <div class="muted">${fmtDateLong(w.date)} · ${w.time} · ~${s.durationMin} min</div>
      <div class="muted small">${tt('Phase', 'Phase')} ${w.phase} · ${tt('semaine', 'week')} ${w.week}${w.deload ? ' · ' + tt('semaine allégée', 'lighter week') : ''}</div></div>
    </div>
    <div class="row gap">${pill(st)}${when(variantLabel(w.variant), html`<span class="pill st-modified">${variantLabel(w.variant)}</span>`)}</div>
    ${when(moved, html`<p class="note">${tt('Initialement prévue le', 'Originally planned for')} ${fmtDate(w.originalDate)} ${w.originalTime}.</p>`)}
    ${when(s.approvalNeeded, html`<p class="note warn">${icon('alert')} ${tt('Contient des exercices à faire uniquement avec l’accord de votre kiné.', 'Contains exercises to do only with your physio’s approval.')}</p>`)}
    <div class="stack">
      <button class="btn primary block" data-act="open-workout" data-id="${w.id}">${done ? tt('Voir le détail', 'View details') : tt('Ouvrir la séance', 'Open session')}</button>
      ${when(!done, html`
        <button class="btn block" data-act="move-sheet" data-id="${w.id}">${icon('calendar')} ${tt('Changer la date ou l’heure', 'Change date or time')}</button>
        <div class="grid2">
          <button class="btn" data-act="variant" data-id="${w.id}" data-variant="short">${tt('Version courte', 'Short version')}</button>
          <button class="btn" data-act="variant" data-id="${w.id}" data-variant="easy">${tt('Plus facile (récup.)', 'Easier (recovery)')}</button>
          <button class="btn" data-act="variant" data-id="${w.id}" data-variant="knee">${tt('Version genou', 'Knee-friendly')}</button>
          ${when(w.variant !== 'full', html`<button class="btn" data-act="variant" data-id="${w.id}" data-variant="full">${tt('Version complète', 'Full version')}</button>`)}
        </div>
        <div class="grid2">
          <button class="btn" data-act="quick-complete" data-id="${w.id}">${icon('check')} ${tt('Marquer faite', 'Mark done')}</button>
          <button class="btn" data-act="postpone" data-id="${w.id}">${tt('Reporter', 'Postpone')}</button>
          <button class="btn ghost" data-act="skip-sheet" data-id="${w.id}">${tt('Sauter', 'Skip')}</button>
          ${when(w.date < t, html`<button class="btn ghost" data-act="missed-flow" data-id="${w.id}">${tt('Que faire ?', 'What now?')}</button>`)}
        </div>`)}
      ${when(done || w.status === 'skipped', html`
        <button class="btn block" data-act="repeat-sheet" data-id="${w.id}">${tt('Refaire cette séance', 'Repeat this workout')}</button>
        ${when(w.status === 'skipped', html`<button class="btn block ghost" data-act="unskip" data-id="${w.id}">${tt('Annuler « sautée »', 'Undo skip')}</button>`)}`)}
    </div>
    ${when(w.history?.length, () => html`<details class="hist"><summary>${tt('Historique des changements', 'Change history')} (${w.history.length})</summary>
      <ul>${w.history.map((h) => html`<li>${new Date(h.at).toLocaleString()} — ${historyText(h)}</li>`)}</ul></details>`)}
  `, { title: tt('Séance', 'Session') });
}

function historyText(h) {
  switch (h.action) {
    case 'move': return `${tt('déplacée', 'moved')} ${h.from ? fmtDate(h.from) : ''} → ${h.to ? fmtDate(h.to) : ''}${h.toTime ? ' ' + h.toTime : ''}`;
    case 'auto_move': return `${tt('ajustée automatiquement (proposition acceptée)', 'adjusted (accepted proposal)')} ${fmtDate(h.from)} → ${fmtDate(h.to)}`;
    case 'auto_skip': case 'skip': return tt('sautée', 'skipped') + (h.reason ? ` (${CONFLICT_TXT[h.reason]?.() || h.reason})` : '');
    case 'skip_gap': return tt('sautée (reprise progressive)', 'skipped (gradual return)');
    case 'variant': return `${tt('version', 'version')} : ${variantLabel(h.to) || tt('complète', 'full')}`;
    case 'status': return `${tt('statut', 'status')} : ${h.to}`;
    default: return h.action;
  }
}

// ---------- Move flow ----------
function openMoveSheet(id, presetDate) {
  const w = store.workout(id);
  const t = today();
  const s = openSheet(html`<form data-submit="move-preview" data-id="${id}" class="stack">
      <label class="field"><span>${tt('Nouvelle date', 'New date')}</span><input type="date" name="date" min="${t}" value="${presetDate || (w.date < t ? t : w.date)}" required></label>
      <label class="field"><span>${tt('Heure', 'Time')}</span><input type="time" name="time" value="${w.time}" required></label>
      <p class="muted small">${tt('Je vérifie les conflits et le repos avant de changer quoi que ce soit.', 'I check conflicts and recovery before changing anything.')}</p>
      <button class="btn primary block" type="submit">${tt('Vérifier', 'Check')}</button>
    </form>`, { title: tt('Déplacer la séance', 'Move session') });
  return s;
}

export async function previewMove(id, date, time) {
  const t = today();
  const p = proposeMove(S.workouts, id, date, time, t);
  if (!p.ok && p.error) { toast(p.error === 'past' ? tt('Impossible de planifier dans le passé', 'Cannot schedule in the past') : p.error, 'error'); return; }
  const w = store.workout(id);
  const noChange = date === w.date && time === w.time;
  if (noChange) { closeSheet(); return; }
  if (!p.adjustments.length && !p.warnings.length && !p.blocked.length) {
    await store.replaceWorkouts(applyMove(S.workouts, p), { type: 'move', detail: { id, to: date } });
    closeAllSheets();
    toast(tt('Séance déplacée', 'Session moved'));
    return;
  }
  openSheet(html`<form data-submit="move-apply" class="stack" data-proposal='${JSON.stringify(p).replace(/'/g, '&#39;')}'>
    <div class="change-row main">${icon('calendar')} <b>${titleOf(w)}</b> : ${fmtDate(p.target.from)} ${p.target.fromTime} → <b>${fmtDate(p.target.to)} ${p.target.toTime}</b></div>
    ${when(p.adjustments.length, html`<h4>${tt('Ajustements proposés', 'Proposed adjustments')}</h4>
      <p class="muted small">${tt('Décochez ce que vous refusez.', 'Untick anything you reject.')}</p>
      ${p.adjustments.map((a) => html`<label class="change-row check"><input type="checkbox" name="adj" value="${a.id}" data-multi checked>
        <span><b>${titleOf(store.workout(a.id))}</b> : ${a.action === 'move' ? html`${fmtDate(a.from)} → <b>${fmtDate(a.to)}</b>` : tt('sautée (aucun créneau sûr)', 'skipped (no safe slot)')}
        <br><span class="muted small">${tt('Pourquoi :', 'Why:')} ${CONFLICT_TXT[a.reason]?.()}</span></span></label>`)}`)}
    ${when(p.warnings.length || p.blocked.length, html`<div class="note warn">${[...p.blocked, ...p.warnings].map((c) => html`<div>${icon('alert')} ${CONFLICT_TXT[c.code]?.()}${c.unresolved ? tt(' — non résolu', ' — unresolved') : ''}</div>`)}</div>`)}
    <div class="btn-row">
      <button class="btn ghost" type="button" data-act="close-sheet">${tt('Refuser', 'Reject')}</button>
      <button class="btn primary" type="submit">${tt('Appliquer', 'Apply')}</button>
    </div>
  </form>`, { title: tt('Vérification du planning', 'Schedule check') });
}

// ---------- Missed flow ----------
const REASONS = [
  ['time', () => tt('Pas le temps', 'No time')], ['tired', () => tt('Fatigué', 'Tired')], ['sick', () => tt('Malade', 'Sick')],
  ['knee', () => tt('Genou / douleur', 'Knee / pain')], ['motivation', () => tt('Pas motivé', 'Not motivated')],
  ['forgot', () => tt('Oublié', 'Forgot')], ['other', () => tt('Autre', 'Other')],
];

function openMissedFlow(id) {
  const w = store.workout(id);
  openSheet(html`<form data-submit="missed-evaluate" data-id="${id}" class="stack">
    <p><b>${titleOf(w)}</b> — ${fmtDate(w.date)}</p>
    <fieldset class="chips"><legend>${tt('Pourquoi avez-vous manqué la séance ?', 'Why did you miss it?')}</legend>
      ${REASONS.map(([v, l], i) => html`<label class="chip"><input type="radio" name="reason" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l()}</span></label>`)}
    </fieldset>
    <fieldset class="chips"><legend>${tt('Combien de temps avez-vous aujourd’hui ?', 'How much time do you have today?')}</legend>
      ${[[60, '45 min +'], [30, '~30 min'], [15, tt('< 20 min / rien', '< 20 min / none')]].map(([v, l], i) => html`<label class="chip"><input type="radio" name="minutes" value="${v}" ${i === 0 ? 'checked' : ''}><span>${l}</span></label>`)}
    </fieldset>
    <button class="btn primary block" type="submit">${tt('Voir les options', 'See options')}</button>
  </form>`, { title: tt('Séance manquée', 'Missed session') });
}

const REASON_TXT = {
  r_knee: () => tt('Douleur au genou : on privilégie une séance douce et on surveille les symptômes.', 'Knee pain: a gentle session and symptom monitoring come first.'),
  r_sick: () => tt('Malade : le repos est prioritaire. On reprend quand vous allez mieux.', 'Sick: rest comes first. Resume when you feel better.'),
  r_tired: () => tt('Fatigue : une séance de récupération entretient l’habitude sans creuser la fatigue.', 'Tired: a recovery session keeps the habit without digging deeper.'),
  r_time: () => tt('Peu de temps : la version courte garde l’essentiel (exercices clés).', 'Little time: the short version keeps the essentials (key exercises).'),
  r_priority: () => tt('Séance prioritaire et un créneau respecte le repos.', 'Priority session and a slot respects recovery.'),
  r_today_free: () => tt('Vous n’avez rien de prévu aujourd’hui.', 'Nothing else is scheduled today.'),
  r_too_old: () => tt('Séance trop ancienne : la rattraper déséquilibrerait la semaine.', 'Session too old: catching up would unbalance the week.'),
  r_low_priority: () => tt('Séance moins prioritaire : on continue le programme.', 'Lower-priority session: continue the plan.'),
  r_no_slot: () => tt('Aucun créneau ne respecte le repos dans les 3 prochains jours.', 'No slot respects recovery in the next 3 days.'),
  r_never_double: () => tt('Je ne place jamais deux séances exigeantes ensemble pour rattraper un retard.', 'I never stack two demanding sessions to catch up.'),
};

function openMissedOptions(id, reason, minutes) {
  const w = store.workout(id);
  const o = missedOptions(S.workouts, w, { today: today(), reason, minutesToday: minutes });
  const label = {
    reschedule: () => html`${tt('Reprogrammer le', 'Reschedule to')} ${fmtDate(o.slot)}`,
    short: () => tt('Faire la version courte aujourd’hui', 'Do the short version today'),
    easy: () => tt('Faire une séance de récupération', 'Do a recovery session'),
    skip: () => tt('La sauter et continuer le programme', 'Skip it and continue the plan'),
  };
  openSheet(html`<div class="stack">
    <div class="why-box"><b>${tt('Recommandé', 'Recommended')} :</b> ${label[o.recommended]()}
      <ul>${o.reasons.map((r) => html`<li>${REASON_TXT[r]?.()}</li>`)}</ul></div>
    ${o.options.map((op) => html`<button class="btn block ${op.type === o.recommended ? 'primary' : ''}" data-act="missed-apply" data-id="${id}" data-type="${op.type}" data-date="${op.date || ''}" data-reason="${reason}">${label[op.type]()}</button>`)}
    <button class="btn block ghost" data-act="move-sheet" data-id="${id}">${tt('Choisir une autre date moi-même', 'Pick another date myself')}</button>
    ${when(reason === 'knee', html`<p class="note warn">${tt('Si vous avez un gonflement nouveau, un genou qui lâche, un blocage ou une douleur vive, arrêtez et contactez votre kiné ou médecin.', 'If you have new swelling, giving way, locking or sharp pain, stop and contact your physio or doctor.')}</p>`)}
  </div>`, { title: tt('Options', 'Options') });
}

async function applyMissed(id, type, date, reason) {
  const w = store.workout(id);
  const t = today();
  if (type === 'reschedule') {
    closeAllSheets();
    await previewMove(id, date, w.time);
    return;
  }
  if (type === 'skip') {
    await store.updateWorkout(id, { status: 'skipped', skipReason: reason }, { action: 'skip', reason });
    closeAllSheets(); toast(tt('Séance sautée — on continue', 'Session skipped — moving on'));
    return;
  }
  // short / easy: set the variant, then move it to today through the normal conflict check
  // (which shows a proposal if today already holds another session).
  const variant = type === 'short' ? 'short' : 'easy';
  await store.updateWorkout(id, { variant }, { action: 'variant', to: variant });
  closeAllSheets();
  if (w.date !== t) await previewMove(id, t, w.time);
  if (store.workout(id).date === t) go('workout', { id });
}

// ---------- Gap / return ----------
export async function applyGap() {
  const gap = detectGap(S.workouts, today());
  if (!gap) { toast(tt('Rien à ajuster', 'Nothing to adjust')); return; }
  const ok = await confirmSheet({
    title: tt('Reprise progressive', 'Gradual return'),
    body: tt(`${gap.missed.length} séance(s) passée(s) seront marquées « sautées » (sans rattrapage) et les 2 prochaines séances seront allégées (−1 série, durée −30 %). Vous pourrez revenir aux versions complètes à tout moment.`,
      `${gap.missed.length} past session(s) will be marked skipped (no backlog) and the next 2 sessions will be lighter (−1 set, −30 % duration). You can switch back to full versions anytime.`),
    ok: tt('Appliquer', 'Apply'),
  });
  if (!ok) return;
  await store.replaceWorkouts(applyGapReturn(S.workouts, gap), { type: 'gap_return', detail: gap });
  toast(tt('Reprise progressive appliquée', 'Gradual return applied'));
}

// ---------- Busy week ----------
function openBusyWeek() {
  const t = today();
  const days = Array.from({ length: 7 }, (_, i) => addDays(t, i));
  const planned = new Set(S.workouts.filter((w) => ACTIVE(w) && days.includes(w.date)).map((w) => w.date));
  openSheet(html`<form data-submit="busy-preview" class="stack">
    <p class="muted">${tt('Cochez les jours où vous pouvez vous entraîner cette semaine.', 'Tick the days you can train this week.')}</p>
    ${days.map((d) => html`<label class="change-row check"><input type="checkbox" name="days" value="${d}" data-multi ${planned.has(d) ? 'checked' : ''}><span>${fmtDateLong(d)}</span></label>`)}
    <button class="btn primary block" type="submit">${tt('Proposer un planning', 'Propose a schedule')}</button>
  </form>`, { title: tt('Semaine chargée', 'Busy week') });
}

function openChangesPreview(changes, applyAct, title) {
  if (!changes.length) { toast(tt('Aucun changement nécessaire', 'No changes needed')); closeAllSheets(); return; }
  openSheet(html`<form data-submit="${applyAct}" class="stack" data-changes='${JSON.stringify(changes).replace(/'/g, '&#39;')}'>
    <p class="muted small">${tt('Décochez ce que vous refusez. Rien n’est modifié avant « Appliquer ».', 'Untick anything you reject. Nothing changes before “Apply”.')}</p>
    ${changes.map((c) => html`<label class="change-row check"><input type="checkbox" name="chg" value="${c.id}" data-multi checked>
      <span><b>${titleOf(store.workout(c.id))}</b> : ${c.action === 'move' ? html`${fmtDate(c.from)} → <b>${fmtDate(c.to)}</b>` : html`${fmtDate(c.from)} — ${tt('sautée', 'skipped')}`}</span></label>`)}
    <div class="btn-row"><button class="btn ghost" type="button" data-act="close-sheet">${tt('Annuler', 'Cancel')}</button>
    <button class="btn primary" type="submit">${tt('Appliquer', 'Apply')}</button></div>
  </form>`, { title });
}
export { openChangesPreview };

// ---------- Repeat ----------
function openRepeat(id) {
  const t = today();
  openSheet(html`<form data-submit="repeat-apply" data-id="${id}" class="stack">
    <label class="field"><span>${tt('Date', 'Date')}</span><input type="date" name="date" min="${t}" value="${t}" required></label>
    <label class="field"><span>${tt('Heure', 'Time')}</span><input type="time" name="time" value="${store.settings().time}" required></label>
    <button class="btn primary block" type="submit">${tt('Planifier', 'Schedule')}</button></form>`, { title: tt('Refaire la séance', 'Repeat session') });
}

registerActions({
  'session-sheet': (el) => openSessionSheet(el.dataset.id),
  'open-workout': (el) => { closeAllSheets(); go('workout', { id: el.dataset.id }); },
  'close-sheet': () => closeSheet(),
  'move-sheet': (el) => openMoveSheet(el.dataset.id, el.dataset.date),
  'move-preview': (form) => { const d = formData(form); return previewMove(form.dataset.id, d.date, d.time); },
  'move-apply': async (form) => {
    const p = JSON.parse(form.dataset.proposal);
    const accepted = new Set(formData(form).adj || []);
    await store.replaceWorkouts(applyMove(S.workouts, p, accepted), { type: 'move', detail: { id: p.target.id, to: p.target.to, adjustments: p.adjustments.filter((a) => accepted.has(a.id)) } });
    closeAllSheets();
    toast(tt('Planning mis à jour', 'Schedule updated'));
  },
  variant: async (el) => {
    const v = el.dataset.variant;
    await store.updateWorkout(el.dataset.id, { variant: v }, { action: 'variant', to: v });
    closeAllSheets();
    toast(v === 'full' ? tt('Version complète rétablie', 'Full version restored') : tt('Séance adaptée', 'Session adapted') + ' : ' + variantLabel(v));
  },
  'quick-complete': async (el) => {
    const w = store.workout(el.dataset.id);
    await store.updateWorkout(w.id, { status: 'completed', inProgress: false, log: { ...(w.log || {}), durationMin: w.log?.durationMin || durationOf(w), quick: true, finishedAt: new Date().toISOString() } }, { action: 'status', to: 'completed' });
    closeAllSheets(); toast(tt('Bravo ! Séance validée', 'Well done! Session logged'));
  },
  postpone: async (el) => {
    const w = store.workout(el.dataset.id);
    closeAllSheets();
    // Postpone = find the next safe day automatically, then show it for confirmation.
    const t = today();
    for (let i = 1; i <= 4; i++) {
      const d = addDays(w.date < t ? t : w.date, i);
      const p = proposeMove(S.workouts, w.id, d, w.time, t);
      if (p.ok && !p.adjustments.length) { await previewMove(w.id, d, w.time); return; }
    }
    await store.updateWorkout(w.id, { status: 'postponed' }, { action: 'status', to: 'postponed' });
    toast(tt('Reportée — à replanifier', 'Postponed — to be rescheduled'));
  },
  'skip-sheet': async (el) => {
    const ok = await confirmSheet({ title: tt('Sauter la séance ?', 'Skip this session?'), body: tt('Elle reste visible dans l’historique. Le programme continue normalement, sans rattrapage.', 'It stays in your history. The plan continues normally, no catching up.'), ok: tt('Sauter', 'Skip') });
    if (!ok) return;
    await store.updateWorkout(el.dataset.id, { status: 'skipped', skipReason: 'user' }, { action: 'skip' });
    closeAllSheets();
  },
  unskip: async (el) => { await store.updateWorkout(el.dataset.id, { status: 'planned', skipReason: null }, { action: 'status', to: 'planned' }); closeAllSheets(); },
  'missed-flow': (el) => openMissedFlow(el.dataset.id),
  'missed-evaluate': (form) => { const d = formData(form); openMissedOptions(form.dataset.id, d.reason, Number(d.minutes)); },
  'missed-apply': (el) => applyMissed(el.dataset.id, el.dataset.type, el.dataset.date, el.dataset.reason),
  'gap-return': () => applyGap(),
  'busy-week': () => openBusyWeek(),
  'busy-preview': (form) => {
    const days = formData(form).days || [];
    const { changes } = proposeBusyWeek(S.workouts, today(), days);
    openChangesPreview(changes, 'changes-apply', tt('Planning proposé', 'Proposed schedule'));
  },
  'changes-apply': async (form) => {
    const changes = JSON.parse(form.dataset.changes);
    const accepted = new Set(formData(form).chg || []);
    await store.replaceWorkouts(applyChanges(S.workouts, changes, accepted), { type: 'bulk', detail: { count: accepted.size } });
    closeAllSheets();
    toast(tt('Planning mis à jour', 'Schedule updated'));
  },
  'repeat-sheet': (el) => openRepeat(el.dataset.id),
  'repeat-apply': async (form) => {
    const src = store.workout(form.dataset.id);
    const d = formData(form);
    const nw = await store.addWorkout({ date: d.date, time: d.time, kind: src.kind, sport: src.sport, phase: src.phase, week: src.week, weekInPhase: src.weekInPhase, deload: false, variant: src.variant === 'easy' ? 'full' : src.variant, repeatOf: src.id });
    closeAllSheets();
    toast(tt('Séance ajoutée', 'Session added'));
    go('workout', { id: nw.id });
  },
});

export { openMoveSheet, openMissedFlow, openBusyWeek };
