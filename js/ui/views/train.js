import * as store from '../../store.js';
import { S, sessionOf } from '../../store.js';
import { html, when, registerActions, openSheet, toast, $$ } from '../dom.js';
import { tt, L, fmtDate, fmtDateLong, weekdayNames } from '../../i18n.js';
import { icon, workoutRow, segmented, pill, workoutStatus, SPORT_ICON, emptyState } from '../common.js';
import { today, addDays, weekStart, diffDays, parseISODate, toISODate } from '../../util.js';
import { dayStatus, ACTIVE, DONE } from '../../logic/schedule.js';
import { PHASES } from '../../data/program.js';
import { setParam } from '../nav.js';
import { previewMove, openBusyWeek } from '../sessionActions.js';

export function render(params) {
  const view = params.view || 'week';
  const t = today();
  const postponed = S.workouts.filter((w) => w.status === 'postponed');
  return html`
  <header class="page-head"><div><div class="eyebrow">${tt('Programme 6 mois', '6-month program')}</div><h1>${tt('Entraînement', 'Training')}</h1></div>
    <button class="btn small" data-act="busy-week">${tt('Semaine chargée', 'Busy week')}</button></header>
  ${segmented('view', [['week', tt('Semaine', 'Week')], ['month', tt('Mois', 'Month')], ['program', tt('Programme', 'Program')], ['history', tt('Historique', 'History')]], view, 'train-view')}
  ${when(postponed.length, html`<div class="card"><h3>${tt('À replanifier', 'To reschedule')}</h3><div class="list">${postponed.map((w) => workoutRow(w, t))}</div></div>`)}
  ${view === 'week' ? weekView(params.d || t, t) : view === 'month' ? monthView(params.d || t, t) : view === 'program' ? programView(t) : historyView(params.f || 'all', t)}
  `;
}

// Weeks follow the program (week 1 starts on the program start day), so "week N/26" is exact.
function programWeekStart(date) {
  const start = store.settings().startDate || date;
  return addDays(start, Math.floor(diffDays(start, date) / 7) * 7);
}

function weekView(anchor, t) {
  const ws = programWeekStart(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const first = S.workouts.find((w) => w.date >= ws && w.date <= days[6]);
  return html`
  <div class="cal-nav">
    <button class="icon-btn" data-act="cal-shift" data-d="${addDays(ws, -7)}" aria-label="${tt('Semaine précédente', 'Previous week')}">${icon('chevL')}</button>
    <div class="center"><b>${fmtDate(ws, { day: 'numeric', month: 'short' })} – ${fmtDate(days[6], { day: 'numeric', month: 'short' })}</b>
      ${when(first, () => html`<div class="small muted">${tt('Phase', 'Phase')} ${first?.phase} · ${tt('semaine', 'week')} ${first?.week}/26</div>`)}</div>
    <button class="icon-btn" data-act="cal-shift" data-d="${addDays(ws, 7)}" aria-label="${tt('Semaine suivante', 'Next week')}">${icon('chevR')}</button>
  </div>
  ${when(anchor !== t && !days.includes(t), html`<button class="btn small ghost center-btn" data-act="cal-shift" data-d="${t}">${tt('Aujourd’hui', 'Today')}</button>`)}
  <p class="hint">${tt('Astuce : maintenez une séance puis glissez-la sur un autre jour.', 'Tip: press and hold a session, then drag it to another day.')}</p>
  <div class="week" id="week">
    ${days.map((d) => {
      const list = S.workouts.filter((w) => w.date === d);
      const st = dayStatus(S.workouts, d, t);
      return html`<div class="day ${d === t ? 'today' : ''} ${d < t ? 'past' : ''}" data-date="${d}">
        <div class="day-head"><span>${fmtDate(d, { weekday: 'short' })}</span><b>${parseISODate(d).getDate()}</b></div>
        <div class="day-body">${list.length ? list.map((w) => chip(w, t)) : html`<span class="rest-label">${st === 'rest' ? tt('Repos', 'Rest') : ''}</span>`}</div>
      </div>`;
    })}
  </div>`;
}

function chip(w, t) {
  const s = sessionOf(w);
  const st = workoutStatus(w, t);
  return html`<button class="wchip st-${st} sport-${s.sport}" data-act="session-sheet" data-id="${w.id}" data-drag="${ACTIVE(w) ? '1' : ''}">
    ${icon(SPORT_ICON[s.sport])}<span class="wchip-t">${L(s.title)}</span><span class="wchip-s">${w.time} · ${s.durationMin}′</span></button>`;
}

function monthView(anchor, t) {
  const a = parseISODate(anchor);
  const first = toISODate(new Date(a.getFullYear(), a.getMonth(), 1, 12));
  const start = weekStart(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const month = a.getMonth();
  const names = weekdayNames();
  const order = [1, 2, 3, 4, 5, 6, 0];
  const prev = toISODate(new Date(a.getFullYear(), month - 1, 1, 12));
  const next = toISODate(new Date(a.getFullYear(), month + 1, 1, 12));
  return html`
  <div class="cal-nav">
    <button class="icon-btn" data-act="cal-shift" data-d="${prev}" aria-label="${tt('Mois précédent', 'Previous month')}">${icon('chevL')}</button>
    <b class="center cap">${new Intl.DateTimeFormat(document.documentElement.lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' }).format(a)}</b>
    <button class="icon-btn" data-act="cal-shift" data-d="${next}" aria-label="${tt('Mois suivant', 'Next month')}">${icon('chevR')}</button>
  </div>
  <div class="month">
    ${order.map((i) => html`<div class="mh">${names[i]}</div>`)}
    ${cells.map((d) => {
      const list = S.workouts.filter((w) => w.date === d && w.status !== 'skipped');
      const st = dayStatus(S.workouts, d, t);
      const inMonth = parseISODate(d).getMonth() === month;
      return html`<button class="mc ${inMonth ? '' : 'out'} ${d === t ? 'today' : ''} mst-${st}" data-act="day-sheet" data-date="${d}">
        <span>${parseISODate(d).getDate()}</span>
        <span class="dots">${list.map((w) => html`<i class="dot sport-${sessionOf(w).sport}"></i>`)}</span></button>`;
    })}
  </div>
  <div class="legend-row small muted"><span><i class="dot sport-strength"></i>${tt('Force', 'Strength')}</span><span><i class="dot sport-run"></i>${tt('Course', 'Run')}</span><span><i class="dot sport-bike"></i>${tt('Vélo', 'Bike')}</span><span><i class="dot sport-swim"></i>${tt('Natation', 'Swim')}</span><span><i class="dot sport-mobility"></i>${tt('Mobilité', 'Mobility')}</span></div>`;
}

function programView(t) {
  return html`<div class="stack">${PHASES.map((p) => {
    const list = S.workouts.filter((w) => w.phase === p.n);
    const done = list.filter(DONE).length;
    const total = list.filter((w) => !(w.status === 'skipped' && w.skipReason === 'schedule')).length;
    const from = list[0]?.date, to = list[list.length - 1]?.date;
    const current = from && from <= t && to >= t;
    const weeks = [...new Set(list.map((w) => w.week))];
    return html`<details class="card phase ${current ? 'current' : ''}" ${current ? 'open' : ''}>
      <summary><div class="row between"><div><div class="eyebrow">${tt('Phase', 'Phase')} ${p.n}${current ? ' · ' + tt('en cours', 'current') : ''}</div><h3>${L(p.name)}</h3>
      <div class="small muted">${from ? fmtDate(from, { day: 'numeric', month: 'short' }) + ' – ' + fmtDate(to, { day: 'numeric', month: 'short' }) : ''} · ${done}/${total} ${tt('séances', 'sessions')}</div></div>${icon('chevR', 'rot')}</div></summary>
      <p>${L(p.goal)}</p>
      <dl class="kv"><dt>${tt('Intensité', 'Intensity')}</dt><dd>${L(p.intensity)}</dd>
      <dt>${tt('Force', 'Strength')}</dt><dd>${p.strength.sets} × ${p.strength.reps}, ${tt('repos', 'rest')} ${p.strength.rest} s</dd>
      <dt>${tt('Jalon', 'Milestone')}</dt><dd>${L(p.milestone)}</dd>
      <dt>${tt('Récupération', 'Recovery')}</dt><dd>${tt('Au moins 48 h entre deux séances de force ; dernière semaine de phase allégée.', 'At least 48 h between strength sessions; last week of each phase is lighter.')}</dd></dl>
      <div class="weeks">${weeks.map((wk) => {
        const ws = list.filter((w) => w.week === wk);
        return html`<button class="wk" data-act="go-week" data-d="${ws[0].date}"><span>S${wk}</span>${ws.map((w) => html`<i class="dot sport-${sessionOf(w).sport} ${DONE(w) ? 'done' : w.status === 'skipped' ? 'skip' : ''}"></i>`)}</button>`;
      })}</div>
    </details>`;
  })}</div>`;
}

function historyView(filter, t) {
  const list = S.workouts.filter((w) => (DONE(w) || w.status === 'skipped' || (ACTIVE(w) && w.date < t)) && (filter === 'all' || sessionOf(w).sport === filter))
    .sort((a, b) => b.date.localeCompare(a.date));
  const changes = S.changes.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 15);
  return html`
  ${segmented('f', [['all', tt('Tout', 'All')], ['strength', tt('Force', 'Strength')], ['run', tt('Course', 'Run')], ['bike', tt('Vélo', 'Bike')], ['swim', tt('Nage', 'Swim')]], filter, 'hist-filter')}
  <div class="list card">${list.length ? list.map((w) => histRow(w, t)) : emptyState(tt('Aucune séance passée pour l’instant.', 'No past sessions yet.'))}</div>
  ${when(changes.length, html`<details class="card"><summary><h3>${tt('Modifications du planning', 'Schedule changes')}</h3></summary>
    <ul class="changes">${changes.map((c) => html`<li><span class="muted small">${new Date(c.at).toLocaleString()}</span> — ${changeText(c)}</li>`)}</ul></details>`)}`;
}

function changeText(c) {
  const map = { move: tt('séance déplacée', 'session moved'), bulk: tt('réorganisation', 'reorganization'), gap_return: tt('reprise progressive', 'gradual return'), missed: tt('séance manquée adaptée', 'missed session adapted'), regenerate: tt('programme régénéré (réglages)', 'plan regenerated (settings)'), plan_upgrade: tt('programme mis à jour (nouvelle répartition)', 'program updated (new split)'), add: tt('séance ajoutée', 'session added'), extend_phase: tt('phase prolongée', 'phase extended') };
  return map[c.type] || c.type;
}

function histRow(w, t) {
  const s = sessionOf(w);
  const log = w.log || {};
  const sets = (log.exercises || []).reduce((a, e) => a + (e.sets || []).filter((x) => x.done).length, 0);
  return html`<button class="wrow" data-act="session-sheet" data-id="${w.id}">
    <span class="wrow-ic sport-${s.sport}">${icon(SPORT_ICON[s.sport])}</span>
    <span class="wrow-main"><span class="wrow-title">${L(s.title)}</span>
    <span class="wrow-sub">${fmtDate(w.date)}${log.durationMin ? ` · ${log.durationMin} min` : ''}${log.rpe ? ` · ${tt('effort', 'effort')} ${log.rpe}/10` : ''}${sets ? ` · ${sets} ${tt('séries', 'sets')}` : ''}${log.distanceKm ? ` · ${log.distanceKm} km` : ''}</span></span>
    ${pill(workoutStatus(w, t))}</button>`;
}

function openDaySheet(date) {
  const t = today();
  const list = S.workouts.filter((w) => w.date === date);
  openSheet(html`<div class="stack">
    ${list.length ? html`<div class="list">${list.map((w) => workoutRow(w, t, { showDate: false }))}</div>` : html`<p class="muted">${tt('Jour de repos.', 'Rest day.')}</p>`}
    ${when(date >= t, html`<button class="btn block" data-act="add-session-sheet" data-date="${date}">${icon('plus')} ${tt('Ajouter une séance ce jour', 'Add a session on this day')}</button>`)}
    <button class="btn block ghost" data-act="go-week" data-d="${date}">${tt('Voir la semaine', 'View week')}</button>
  </div>`, { title: fmtDateLong(date) });
}

function openAddSession(date) {
  const kinds = [['mobility', tt('Mobilité & routine genou', 'Mobility & knee routine')], ['run2', tt('Course facile', 'Easy run')], ['bike', tt('Vélo', 'Bike')], ['swim', tt('Natation', 'Swim')], ['legs', tt('Jour jambes', 'Leg day')], ['push', tt('Pectoraux, épaules & triceps', 'Chest, shoulders & triceps')], ['pull', tt('Dos & biceps', 'Back & biceps')]];
  openSheet(html`<div class="stack">${kinds.map(([k, l]) => html`<button class="btn block" data-act="add-session" data-kind="${k}" data-date="${date}">${l}</button>`)}
    <p class="muted small">${tt('La séance suit la phase en cours. Les conflits de repos sont vérifiés.', 'The session follows the current phase. Recovery conflicts are checked.')}</p></div>`, { title: tt('Ajouter une séance', 'Add a session') });
}

registerActions({
  'train-view': (el) => setParam('view', el.dataset.value),
  'hist-filter': (el) => setParam('f', el.dataset.value),
  'cal-shift': (el) => setParam('d', el.dataset.d),
  'go-week': (el) => { document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove()); location.hash = `#/train?view=week&d=${el.dataset.d}`; },
  'day-sheet': (el) => openDaySheet(el.dataset.date),
  'add-session-sheet': (el) => openAddSession(el.dataset.date),
  'add-session': async (el) => {
    const date = el.dataset.date;
    const ref = S.workouts.filter((w) => w.date <= date).pop() || S.workouts[0];
    const { KIND_META } = await import('../../data/templates.js');
    const { conflictsFor } = await import('../../logic/schedule.js');
    const kind = el.dataset.kind;
    const draft = { id: 'draft', date, time: store.settings().time, kind, sport: KIND_META[kind].sport, phase: ref.phase, week: ref.week, weekInPhase: ref.weekInPhase, deload: false, variant: 'full', status: 'planned' };
    const conflicts = conflictsFor(S.workouts, draft, date);
    document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove());
    if (conflicts.some((c) => c.level === 'block')) {
      toast(tt('Il y a déjà une séance exigeante ce jour-là. Choisissez un autre jour ou une séance de mobilité.', 'There is already a demanding session that day. Pick another day or a mobility session.'), 'error');
      return;
    }
    if (conflicts.length) {
      const { confirmSheet } = await import('../dom.js');
      const ok = await confirmSheet({ title: tt('Attention au repos', 'Mind your recovery'), body: tt('Cette séance réduit le repos entre deux séances proches. L’ajouter quand même ?', 'This session reduces recovery between nearby sessions. Add it anyway?'), ok: tt('Ajouter', 'Add') });
      if (!ok) return;
    }
    const { id, ...rest } = draft;
    await store.addWorkout(rest);
    toast(tt('Séance ajoutée', 'Session added'));
  },
});

// ---------- Drag & drop (press-and-hold) on the week view ----------
// Move/up listeners live on the document so a drop is never lost when the finger leaves the list.
let dragAbort = null;
export function mount(root, params) {
  dragAbort?.abort();
  if ((params.view || 'week') !== 'week') return;
  const week = root.querySelector('#week');
  if (!week) return;
  dragAbort = new AbortController();
  const opt = { signal: dragAbort.signal };
  let timer = null, dragging = null, ghost = null, startX = 0, startY = 0;
  const cancel = () => { clearTimeout(timer); timer = null; };
  const cleanup = () => {
    cancel();
    dragging?.classList.remove('dragging');
    if (ghost) ghost.remove();
    ghost = null; dragging = null;
    $$('.day', week).forEach((d) => d.classList.remove('drop'));
  };
  const moveGhost = (x, y) => { if (ghost) { ghost.style.left = `${x - 60}px`; ghost.style.top = `${y - 20}px`; } };
  week.addEventListener('pointerdown', (ev) => {
    const c = ev.target.closest('.wchip[data-drag="1"]');
    if (!c) return;
    startX = ev.clientX; startY = ev.clientY;
    timer = setTimeout(() => {
      dragging = c;
      c.classList.add('dragging');
      ghost = c.cloneNode(true);
      ghost.classList.add('ghost');
      document.body.appendChild(ghost);
      moveGhost(startX, startY);
      navigator.vibrate?.(15);
    }, 380);
  }, opt);
  document.addEventListener('pointermove', (ev) => {
    if (timer && !dragging && (Math.abs(ev.clientX - startX) > 8 || Math.abs(ev.clientY - startY) > 8)) cancel();
    if (!dragging) return;
    ev.preventDefault();
    moveGhost(ev.clientX, ev.clientY);
    // auto-scroll near the screen edges so any day can be reached with one finger
    if (ev.clientY > window.innerHeight - 110) window.scrollBy(0, 14);
    else if (ev.clientY < 90) window.scrollBy(0, -14);
    $$('.day', week).forEach((d) => d.classList.remove('drop'));
    document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.day')?.classList.add('drop');
  }, { ...opt, passive: false });
  document.addEventListener('pointerup', async (ev) => {
    cancel();
    if (!dragging) return;
    const id = dragging.dataset.id;
    const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.day');
    cleanup();
    // swallow the click that follows the drop
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    document.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', stop, { capture: true }), 400);
    if (!over) return;
    const w = store.workout(id);
    if (over.dataset.date === w.date) return;
    if (over.dataset.date < today()) { toast(tt('Impossible de planifier dans le passé', 'Cannot schedule in the past'), 'error'); return; }
    await previewMove(id, over.dataset.date, w.time);
  }, opt);
  document.addEventListener('pointercancel', cleanup, opt);
  week.addEventListener('contextmenu', (e) => { if (e.target.closest('.wchip')) e.preventDefault(); }, opt);
}

export { openBusyWeek };
