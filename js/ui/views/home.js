import * as store from '../../store.js';
import { S, sessionOf } from '../../store.js';
import { html, when, registerActions, openSheet, closeSheet, toast, formData } from '../dom.js';
import { tt, L, fmtDateLong, fmtDate, fmtNum } from '../../i18n.js';
import { icon, pill, workoutRow, bar, workoutStatus, variantLabel, SPORT_ICON } from '../common.js';
import { today, addDays, diffDays, weekday } from '../../util.js';
import { missedWorkouts, detectGap, ACTIVE, dayStatus } from '../../logic/schedule.js';
import { weeklyStreak, consistency, nextMilestone, currentPhase, phaseReadiness } from '../../logic/progress.js';
import { weightSeries, weeklyRate, recipeMacros, addMacros, ZERO, macrosOf } from '../../logic/nutrition.js';
import { PHASES } from '../../data/program.js';
import { SLOTS } from '../../data/recipes.js';
import '../sessionActions.js';

export function dayTotals(date) {
  let t = { ...ZERO };
  for (const e of store.entriesOn(date)) t = addMacros(t, e.macros || ZERO);
  return t;
}

export function plannedMealsFor(date) {
  const plan = store.meta('mealPlan');
  if (!plan) return [];
  const idx = (weekday(date) + 6) % 7; // Monday = 0
  return plan.days[idx] || [];
}

function motivation(ctx) {
  const { cons, streak, rate, done7, missed } = ctx;
  if (missed >= 3) return tt('Une pause arrive à tout le monde. L’important, c’est la prochaine séance — pas celles d’avant.', 'Everyone takes breaks. What matters is the next session — not the ones before.');
  if (streak >= 4) return tt(`${streak} semaines régulières d’affilée. C’est exactement comme ça qu’on reconstruit un genou et une condition physique.`, `${streak} consistent weeks in a row. This is exactly how you rebuild a knee and your fitness.`);
  if (rate !== null && rate >= 0.2) return tt(`+${fmtNum(rate, 2)} kg/semaine : votre alimentation fonctionne. Continuez.`, `+${fmtNum(rate, 2)} kg/week: your nutrition is working. Keep going.`);
  if (cons !== null && cons >= 0.8) return tt(`${Math.round(cons * 100)} % de séances faites sur 2 semaines. Très solide.`, `${Math.round(cons * 100)} % of sessions done over 2 weeks. Very solid.`);
  if (done7 >= 1) return tt('Chaque séance faite compte. Une de plus cette semaine ?', 'Every session counts. One more this week?');
  return tt('Commencez petit : 20 minutes aujourd’hui valent mieux qu’une séance parfaite jamais faite.', 'Start small: 20 minutes today beat a perfect session never done.');
}

export function render() {
  const t = today();
  const p = store.profile();
  const st = store.settings();
  const todays = S.workouts.filter((w) => w.date === t && w.status !== 'skipped');
  const missed = missedWorkouts(S.workouts, t);
  const gap = detectGap(S.workouts, t);
  const upcoming = S.workouts.filter((w) => ACTIVE(w) && w.date > t).slice(0, 3);
  const status = dayStatus(S.workouts, t, t);
  const tg = store.targets();
  const isTrainingDay = todays.some((w) => w.status !== 'skipped');
  const kcalTarget = isTrainingDay ? tg.kcal : tg.restDay.kcal;
  const eaten = dayTotals(t);
  const daily = store.dailyOf(t);
  const water = daily.waterMl || 0;
  const waterTarget = tg.waterMl + (isTrainingDay ? tg.trainingDayExtraWaterMl : 0);
  const series = weightSeries(S.weights);
  const lastW = series[series.length - 1];
  const rate = weeklyRate(S.weights, t);
  const streak = weeklyStreak(S.workouts, t);
  const cons = consistency(S.workouts, t, 14);
  const ms = nextMilestone(S.workouts, t);
  const ph = currentPhase(S.workouts, t);
  const done7 = S.workouts.filter((w) => (w.status === 'completed' || w.status === 'partial') && diffDays(w.date, t) <= 7 && w.date <= t).length;
  const meals = plannedMealsFor(t);
  const loggedSlots = new Set(store.entriesOn(t).map((e) => e.slot));
  const phase = PHASES[ph.phase - 1];
  const readiness = ms.daysLeft <= 3 ? phaseReadiness(S.workouts, ph.phase, t, store.meta('phaseChecks', {})) : null;

  const statusText = {
    rest: tt('Jour de repos', 'Rest day'), recovery: tt('Jour de récupération', 'Recovery day'), completed: tt('Terminé', 'Completed'),
    partial: tt('Partiellement fait', 'Partially done'), in_progress: tt('En cours', 'In progress'), modified: tt('Séance modifiée', 'Modified workout'),
    not_started: tt('Pas commencé', 'Not started'), skipped: tt('Séance sautée', 'Skipped'), missed: tt('Manquée', 'Missed'),
  }[status];

  return html`
  <header class="page-head">
    <div><div class="eyebrow">${fmtDateLong(t)}</div>
    <h1>${tt('Bonjour', 'Hello')}${p.name ? ' ' + p.name : ''}</h1></div>
    <a class="icon-btn" href="#/settings" aria-label="${tt('Réglages', 'Settings')}">${icon('gear')}</a>
  </header>

  ${when(gap, html`<div class="alert">${icon('info')}<div><b>${tt('Reprise en douceur', 'Easing back in')}</b>
    <p>${tt(`Plusieurs séances manquées. Pas de rattrapage : je propose d’alléger les 2 prochaines.`, `Several missed sessions. No backlog: I suggest lightening the next 2.`)}</p>
    <button class="btn small primary" data-act="gap-return">${tt('Voir la proposition', 'See proposal')}</button></div></div>`,
    when(missed.length, () => html`<div class="alert">${icon('info')}<div><b>${tt('Séance non validée', 'Session not logged')}</b>
      <p>${sessionTitle(missed[missed.length - 1])} — ${fmtDate(missed[missed.length - 1].date)}</p>
      <div class="row gap"><button class="btn small primary" data-act="missed-flow" data-id="${missed[missed.length - 1].id}">${tt('Que faire ?', 'What now?')}</button>
      <button class="btn small" data-act="quick-complete" data-id="${missed[missed.length - 1].id}">${tt('Je l’ai faite', 'I did it')}</button></div></div></div>`))}

  ${when(store.needsBackupReminder(), html`<div class="alert subtle">${icon('info')}<div>${tt('Pensez à sauvegarder vos données (fichier dans iCloud Drive).', 'Remember to back up your data (file in iCloud Drive).')}
    <button class="btn small" data-act="go" data-route="settings" data-params='{"tab":"data"}'>${tt('Sauvegarder', 'Back up')}</button></div></div>`)}

  ${when(readiness, () => html`<div class="alert">${icon('test')}<div><b>${tt('Bilan de phase', 'Phase review')} ${ph.phase}</b>
    <p>${tt('Fin de phase proche : vérifions si vous êtes prêt pour la suite.', 'End of phase soon: let’s check if you are ready to move on.')}</p>
    <button class="btn small primary" data-act="go" data-route="progress" data-params='{"tab":"milestones"}'>${tt('Faire le bilan', 'Review')}</button></div></div>`)}

  <section class="hero card">
    <div class="row between"><span class="eyebrow">${tt('Aujourd’hui', 'Today')}</span><span class="pill st-${status}">${statusText}</span></div>
    ${todays.length ? todays.map((w) => heroWorkout(w, t)) : html`
      <h2 class="hero-title">${tt('Repos & récupération', 'Rest & recovery')}</h2>
      <p class="muted">${tt('Routine genou 10 min : extension talon surélevé 3 min, 2 × 10 contractions du quadriceps, glissés de talon. Marche légère conseillée.', '10-min knee routine: heel prop 3 min, 2 × 10 quad sets, heel slides. A light walk is a good idea.')}</p>
      <label class="check-line"><input type="checkbox" data-change="knee-routine" ${daily.kneeRoutine ? 'checked' : ''}> ${tt('Routine genou faite', 'Knee routine done')}</label>
      ${when(upcoming[0], () => html`<p class="small muted">${tt('Prochaine séance', 'Next session')} : ${sessionTitle(upcoming[0])}, ${fmtDate(upcoming[0].date)} ${upcoming[0].time}</p>`)}`}
  </section>

  <section class="card">
    <div class="row between"><h3>${tt('Nutrition du jour', 'Today’s nutrition')}</h3><a href="#/food" class="link">${tt('Journal', 'Log')} ›</a></div>
    <div class="macro-line"><span>${tt('Calories', 'Calories')}</span><b>${fmtNum(eaten.kcal)} / ${fmtNum(kcalTarget)} kcal</b></div>
    ${bar(eaten.kcal, kcalTarget, 'kcal')}
    <div class="macro-line"><span>${tt('Protéines', 'Protein')}</span><b>${fmtNum(eaten.p)} / ${tg.protein} g</b></div>
    ${bar(eaten.p, tg.protein, 'protein')}
    <div class="meal-mini">${meals.map((m) => {
      const r = store.recipe(m.recipe);
      if (!r) return '';
      const logged = loggedSlots.has(m.slot);
      return html`<div class="meal-mini-row ${logged ? 'done' : ''}"><span class="slot">${slotName(m.slot)}</span><span class="name">${L(r.n)}</span>
        ${logged ? icon('check') : html`<button class="btn tiny" data-act="log-planned" data-slot="${m.slot}">${tt('Mangé', 'Eaten')}</button>`}</div>`;
    })}</div>
  </section>

  <section class="grid2">
    <div class="card tight">
      <div class="row between"><h3>${icon('water')} ${tt('Eau', 'Water')}</h3></div>
      <div class="big-num">${fmtNum(water / 1000, 2)}<small> / ${fmtNum(waterTarget / 1000, 1)} L</small></div>
      ${bar(water, waterTarget, 'water')}
      <div class="row gap"><button class="btn small" data-act="water" data-ml="250">+250 ml</button><button class="btn small ghost" data-act="water" data-ml="-250" aria-label="−250 ml">−</button></div>
    </div>
    <div class="card tight">
      <div class="row between"><h3>${icon('scale')} ${tt('Poids', 'Weight')}</h3></div>
      <div class="big-num">${lastW ? fmtNum(lastW.kg, 1) : '—'}<small> kg</small></div>
      <div class="small muted">${rate !== null ? `${rate >= 0 ? '+' : ''}${fmtNum(rate, 2)} kg/${tt('sem.', 'wk')}` : tt('Tendance : 2 sem. de pesées', 'Trend: needs 2 wks of data')}</div>
      <button class="btn small" data-act="weight-sheet">${tt('Peser', 'Log')}</button>
    </div>
  </section>

  <section class="card">
    <div class="row between"><h3>${tt('Récupération', 'Recovery')}</h3><span class="small muted">${tt('optionnel', 'optional')}</span></div>
    <div class="checkin">
      ${scale('sleepH', tt('Sommeil (h)', 'Sleep (h)'), [5, 6, 7, 8, 9], daily.sleepH)}
      ${scale('fatigue', tt('Fatigue', 'Fatigue'), [1, 2, 3, 4, 5], daily.fatigue, tt('1 = en forme · 5 = épuisé', '1 = fresh · 5 = exhausted'))}
      ${scale('recovery', tt('Récupération ressentie', 'Perceived recovery'), [1, 2, 3, 4, 5], daily.recovery, tt('1 = mauvaise · 5 = excellente', '1 = poor · 5 = great'))}
      ${scale('knee', tt('Genou (douleur 0–10)', 'Knee (pain 0–10)'), [0, 1, 2, 3, 4, 5, 6], daily.knee)}
      ${when(st.trackSmoking, html`<div class="cig"><span>${tt('Cigarettes', 'Cigarettes')}</span>
        <button class="btn small ghost" data-act="cig" data-d="-1" aria-label="−1">−</button><b>${daily.cigarettes ?? 0}</b><button class="btn small" data-act="cig" data-d="1" aria-label="+1">+</button></div>`)}
    </div>
  </section>

  <section class="card">
    <div class="row between"><h3>${tt('Régularité', 'Consistency')}</h3><a href="#/progress?tab=training" class="link">${tt('Détails', 'Details')} ›</a></div>
    <div class="stats3">
      <div><div class="big-num">${streak}</div><div class="small muted">${tt('semaines d’affilée', 'weeks in a row')}</div></div>
      <div><div class="big-num">${cons === null ? '—' : Math.round(cons * 100) + '%'}</div><div class="small muted">${tt('séances (14 j)', 'sessions (14 d)')}</div></div>
      <div><div class="big-num">${ph.phase}<small>/6</small></div><div class="small muted">${L(phase.name)}</div></div>
    </div>
    <p class="motivation">${motivation({ cons, streak, rate, done7, missed: missed.length })}</p>
    <div class="milestone">${icon('test')} <span>${tt('Prochain jalon', 'Next milestone')} : ${tt('bilan de la phase', 'phase')} ${ms.phase} ${tt('dans', 'review in')} ${ms.daysLeft} ${tt('j', 'd')}</span></div>
  </section>

  <section class="card">
    <div class="row between"><h3>${tt('À venir', 'Coming up')}</h3><a href="#/train" class="link">${tt('Calendrier', 'Calendar')} ›</a></div>
    <div class="list">${upcoming.map((w) => workoutRow(w, t))}</div>
  </section>
  `;
}

function sessionTitle(w) { return L(sessionOf(w).title); }

function heroWorkout(w, t) {
  const s = sessionOf(w);
  const st = workoutStatus(w, t);
  const done = w.status === 'completed' || w.status === 'partial';
  return html`<div class="hero-w">
    <div class="row gap"><span class="wrow-ic big sport-${s.sport}">${icon(SPORT_ICON[s.sport])}</span>
    <div><h2 class="hero-title">${L(s.title)}</h2>
    <div class="muted">${w.time} · ~${s.durationMin} min${variantLabel(w.variant) ? ' · ' + variantLabel(w.variant) : ''}</div></div></div>
    ${when(!done, html`<div class="btn-row">
      <button class="btn primary grow" data-act="open-workout" data-id="${w.id}">${w.inProgress ? tt('Continuer', 'Continue') : tt('Commencer', 'Start')}</button>
      <button class="btn" data-act="session-sheet" data-id="${w.id}">${tt('Modifier', 'Change')}</button></div>
      <div class="row gap wrap">
        <button class="btn small ghost" data-act="variant" data-id="${w.id}" data-variant="short">${tt('Je n’ai que 30 min', 'Only 30 min')}</button>
        <button class="btn small ghost" data-act="variant" data-id="${w.id}" data-variant="easy">${tt('Trop fatigué', 'Too tired')}</button>
        <button class="btn small ghost" data-act="move-sheet" data-id="${w.id}">${tt('Déplacer', 'Move')}</button>
      </div>`, html`<p class="done-line">${icon('check')} ${tt('Séance validée. Bien joué.', 'Session logged. Well done.')} <a class="link" href="#/workout/${w.id}">${tt('Voir', 'View')}</a></p>`)}
  </div>`;
}

export function slotName(slot) {
  return { breakfast: tt('Petit-déj.', 'Breakfast'), snack1: tt('Collation', 'Snack'), lunch: tt('Déjeuner', 'Lunch'), snack2: tt('Goûter', 'Afternoon'), dinner: tt('Dîner', 'Dinner') }[slot] || slot;
}

function scale(field, label, values, current, hint) {
  return html`<div class="scale"><div class="scale-label">${label}${hint ? html` <span class="muted small">${hint}</span>` : ''}</div>
    <div class="scale-row">${values.map((v) => html`<button class="sc ${Number(current) === v ? 'on' : ''}" data-act="daily" data-field="${field}" data-value="${v}">${v}</button>`)}</div></div>`;
}

export function openWeightSheet() {
  const t = today();
  const last = S.weights[S.weights.length - 1];
  openSheet(html`<form data-submit="weight-save" class="stack">
    <label class="field"><span>${tt('Date', 'Date')}</span><input type="date" name="date" value="${t}" max="${t}" required></label>
    <label class="field"><span>${tt('Poids (kg)', 'Weight (kg)')}</span><input type="number" inputmode="decimal" step="0.1" min="30" max="200" name="kg" value="${last ? last.kg : ''}" required autofocus></label>
    <p class="muted small">${tt('Le matin, après les toilettes, avant de manger. La tendance compte plus qu’un jour.', 'In the morning, after the bathroom, before eating. The trend matters more than one day.')}</p>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button></form>`, { title: tt('Pesée', 'Weigh-in') });
}

registerActions({
  water: async (el) => {
    const t = today();
    const cur = store.dailyOf(t).waterMl || 0;
    await store.patchDaily(t, { waterMl: Math.max(0, cur + Number(el.dataset.ml)) });
  },
  daily: async (el) => {
    const t = today();
    const cur = store.dailyOf(t)[el.dataset.field];
    const v = Number(el.dataset.value);
    await store.patchDaily(t, { [el.dataset.field]: cur === v ? null : v });
  },
  cig: async (el) => {
    const t = today();
    const cur = store.dailyOf(t).cigarettes || 0;
    await store.patchDaily(t, { cigarettes: Math.max(0, cur + Number(el.dataset.d)) });
  },
  'knee-routine': async (el) => store.patchDaily(today(), { kneeRoutine: el.checked }),
  'weight-sheet': () => openWeightSheet(),
  'weight-save': async (form) => {
    const d = formData(form);
    const kg = Number(String(d.kg).replace(',', '.'));
    if (!(kg >= 30 && kg <= 200)) { toast(tt('Poids invalide', 'Invalid weight'), 'error'); return; }
    await store.logWeight(d.date, kg);
    closeSheet();
    toast(tt('Poids enregistré', 'Weight saved'));
  },
  'log-planned': async (el) => {
    const t = today();
    const m = plannedMealsFor(t).find((x) => x.slot === el.dataset.slot);
    const r = store.recipe(m.recipe);
    const servings = scaledServings(t, m.slot);
    await store.addFoodEntries([{ date: t, slot: m.slot, kind: 'recipe', ref: r.id, name: r.n, servings, macros: recipeMacros(r, store.food, servings) }]);
    toast(tt('Repas ajouté au journal', 'Meal logged'));
  },
});

/** Servings for a planned meal on a date, scaled to the calorie target if auto-scale is on. */
import { scaleDay } from '../../logic/nutrition.js';
export function scaledDay(date) {
  const plan = store.meta('mealPlan');
  const day = plannedMealsFor(date);
  if (!plan?.autoScale) return day;
  const tg = store.targets();
  const training = S.workouts.some((w) => w.date === date && w.status !== 'skipped');
  return scaleDay(day, store.recipe, store.food, training ? tg.kcal : tg.restDay.kcal);
}
export function scaledServings(date, slot) {
  return scaledDay(date).find((s) => s.slot === slot)?.servings || 1;
}
export { macrosOf, SLOTS };
