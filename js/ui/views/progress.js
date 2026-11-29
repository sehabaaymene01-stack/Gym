import * as store from '../../store.js';
import { S, sessionOf } from '../../store.js';
import { html, when, registerActions, openSheet, closeSheet, toast, formData, confirmSheet } from '../dom.js';
import { tt, L, fmtDate, fmtNum } from '../../i18n.js';
import { icon, segmented, emptyState } from '../common.js';
import { lineChart, barChart } from '../chart.js';
import { today, addDays, weekStart, avg, uid, diffDays } from '../../util.js';
import { weightSeries, weeklyRate, reviewCalories, projection, GAIN_RATE } from '../../logic/nutrition.js';
import { weeklyCounts, weeklyStreak, consistency, exerciseHistory, symmetry, cardioHistory, phaseReadiness, currentPhase } from '../../logic/progress.js';
import { proposeExtendPhase } from '../../logic/schedule.js';
import { EXERCISES } from '../../data/exercises.js';
import { PHASES } from '../../data/program.js';
import { setParam } from '../nav.js';
import { openWeightSheet, dayTotals } from './home.js';
import { openChangesPreview } from '../sessionActions.js';

export function render(params) {
  const tab = params.tab || 'weight';
  return html`
  <header class="page-head"><div><div class="eyebrow">${tt('Tendances, pas un seul jour', 'Trends, not single days')}</div><h1>${tt('Progrès', 'Progress')}</h1></div>
    <a class="btn small" href="#/tri">${icon('tri')} ${tt('Triathlon', 'Triathlon')}</a></header>
  ${segmented('tab', [['weight', tt('Poids', 'Weight')], ['training', tt('Entraînement', 'Training')], ['body', tt('Corps & récup', 'Body & recovery')], ['milestones', tt('Jalons', 'Milestones')]], tab, 'prog-tab')}
  ${tab === 'weight' ? weightTab() : tab === 'training' ? trainingTab(params.ex) : tab === 'body' ? bodyTab() : milestonesTab()}`;
}

// ---------- Weight ----------
function adherence(t) {
  const tg = store.targets();
  const days = Array.from({ length: 14 }, (_, i) => addDays(t, -i - 1)).filter((d) => store.entriesOn(d).length);
  if (days.length < 5) return null;
  return days.filter((d) => dayTotals(d).kcal >= tg.kcal * 0.9).length / days.length;
}

function weightTab() {
  const t = today();
  const p = store.profile();
  const series = weightSeries(S.weights);
  const recent = series.filter((x) => diffDays(x.date, t) <= 120);
  const rate = weeklyRate(S.weights, t);
  const nState = store.meta('nutrition', { adjust: 0 });
  const adh = adherence(t);
  const review = reviewCalories(S.weights, nState, t, adh);
  const pr = projection(p.weightKg, p.targetKg || 75);
  const weeks = {};
  for (const w of S.weights) (weeks[weekStart(w.date)] ||= []).push(w.kg);
  const weekRows = Object.entries(weeks).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);
  const tg = store.targets();
  const reviewTxt = {
    insufficient: tt('Pas encore assez de pesées (au moins 4 sur 10 jours) pour juger la tendance.', 'Not enough weigh-ins yet (at least 4 over 10 days) to judge the trend.'),
    recent: tt('Ajustement récent : attendez 10–14 jours avant de juger.', 'Recent adjustment: wait 10–14 days before judging.'),
    on_track: tt('Vous êtes dans la fourchette visée : ne changez rien.', 'You are in the target range: change nothing.'),
    too_slow: tt('Le poids stagne : je propose +150 kcal/jour (≈ 1 verre de lait + 4 dattes).', 'Weight is stalling: I suggest +150 kcal/day (≈ 1 glass of milk + 4 dates).'),
    too_fast: tt('Prise rapide : vérifiez votre tour de taille. Je propose −150 kcal/jour.', 'Fast gain: check your waist. I suggest −150 kcal/day.'),
    adherence: tt('Avant d’augmenter : vous atteignez votre objectif calorique moins de 70 % des jours notés. Commencez par l’atteindre plus souvent.', 'Before increasing: you reach your calorie target on fewer than 70 % of logged days. Hit it more often first.'),
  }[review.status];
  return html`
  <section class="card">
    <div class="row between"><h3>${tt('Poids', 'Weight')}</h3><button class="btn small primary" data-act="weight-sheet">${icon('plus')} ${tt('Pesée', 'Weigh-in')}</button></div>
    ${lineChart([
      { name: tt('Pesées', 'Weigh-ins'), cls: 'raw', dots: true, points: recent.map((x) => ({ x: x.date, y: x.kg })) },
      { name: tt('Moyenne 7 j', '7-day average'), cls: 'main', points: recent.map((x) => ({ x: x.date, y: x.avg7 })) },
    ], { unit: 'kg', digits: 1, label: tt('Évolution du poids', 'Weight trend'), empty: tt('Ajoutez au moins 2 pesées pour voir la courbe.', 'Add at least 2 weigh-ins to see the chart.') })}
    <div class="stats3">
      <div><div class="big-num">${series.length ? fmtNum(series[series.length - 1].avg7, 1) : '—'}</div><div class="small muted">${tt('moyenne 7 j (kg)', '7-day avg (kg)')}</div></div>
      <div><div class="big-num">${rate === null ? '—' : (rate > 0 ? '+' : '') + fmtNum(rate, 2)}</div><div class="small muted">kg / ${tt('semaine', 'week')}</div></div>
      <div><div class="big-num">${fmtNum(p.targetKg || 75, 0)}</div><div class="small muted">${tt('objectif (kg)', 'target (kg)')}</div></div>
    </div>
  </section>
  <section class="card">
    <h3>${tt('Revue des calories', 'Calorie review')}</h3>
    <p>${reviewTxt}</p>
    ${when(review.delta, html`<button class="btn primary" data-act="kcal-adjust" data-delta="${review.delta}">${tt('Appliquer', 'Apply')} ${review.delta > 0 ? '+' : ''}${review.delta} kcal</button>`)}
    <p class="small muted">${tt('Objectif actuel', 'Current target')} : <b>${tg.kcal} kcal</b> (${tt('maintien estimé', 'estimated maintenance')} ${tg.maintenance} + ${store.settings().surplus} ${tt('surplus', 'surplus')}${nState.adjust ? ` ${nState.adjust > 0 ? '+' : ''}${nState.adjust} ${tt('ajusté', 'adjusted')}` : ''}). ${tt('Fourchette visée', 'Target range')} : +${GAIN_RATE.min} à +${GAIN_RATE.max} kg/${tt('semaine', 'week')}.</p>
  </section>
  <section class="card">
    <h3>${tt('Objectif réaliste', 'Realistic outlook')}</h3>
    <p>${tt(`De ${p.weightKg} à ${p.targetKg || 75} kg, à un rythme sain (+${GAIN_RATE.min}–${GAIN_RATE.max} kg/sem.), 6 mois mènent plutôt vers ${pr.sixMonthLow}–${pr.sixMonthHigh} kg. ${p.targetKg || 75} kg est réaliste en ~${Math.round(pr.monthsTypical)} mois. Plus vite = surtout du gras.`,
      `From ${p.weightKg} to ${p.targetKg || 75} kg at a healthy rate (+${GAIN_RATE.min}–${GAIN_RATE.max} kg/wk), 6 months leads to roughly ${pr.sixMonthLow}–${pr.sixMonthHigh} kg. ${p.targetKg || 75} kg is realistic in ~${Math.round(pr.monthsTypical)} months. Faster = mostly fat.`)}</p>
    <p class="small muted">${tt('Prise de poids ≠ prise de muscle ≠ performance. Le muscle se voit aux charges qui montent et aux mensurations (bras, cuisses) ; la performance aux durées de course/vélo/nage. Suivez les trois.', 'Weight gain ≠ muscle gain ≠ performance. Muscle shows in rising loads and measurements (arms, thighs); performance in run/bike/swim durations. Track all three.')}</p>
  </section>
  <section class="card"><h3>${tt('Moyennes hebdomadaires', 'Weekly averages')}</h3>
    ${weekRows.length ? html`<table class="tbl"><thead><tr><th>${tt('Semaine du', 'Week of')}</th><th>${tt('Moy.', 'Avg')}</th><th>${tt('Pesées', 'Entries')}</th></tr></thead><tbody>
      ${weekRows.map(([ws, arr]) => html`<tr><td>${fmtDate(ws)}</td><td><b>${fmtNum(avg(arr), 1)} kg</b></td><td>${arr.length}</td></tr>`)}</tbody></table>` : emptyState(tt('Aucune pesée.', 'No weigh-ins.'))}
    ${when(S.weights.length, html`<details><summary class="small">${tt('Toutes les pesées', 'All weigh-ins')}</summary><div class="list">${S.weights.slice().reverse().map((w) => html`<div class="entry"><span class="grow">${fmtDate(w.date)} — <b>${fmtNum(w.kg, 1)} kg</b></span>
      <button class="icon-btn" data-act="del-weight" data-date="${w.date}" aria-label="${tt('Supprimer', 'Delete')}">${icon('trash')}</button></div>`)}</div></details>`)}
  </section>`;
}

// ---------- Training ----------
function trainingTab(exSel) {
  const t = today();
  const wc = weeklyCounts(S.workouts, t, 8);
  const streak = weeklyStreak(S.workouts, t);
  const cons = consistency(S.workouts, t, 28);
  const logged = new Set();
  for (const w of S.workouts) for (const e of w.log?.exercises || []) if ((e.sets || []).some((s) => s.done) && EXERCISES[e.ex]?.type === 'weight') logged.add(e.ex);
  const exIds = [...logged];
  const ex = exSel && logged.has(exSel) ? exSel : exIds[0];
  const hist = ex ? exerciseHistory(S.workouts, ex) : [];
  const sym = ['step_down', 'sl_bridge', 'sl_calf_raise', 'sl_balance'].map((id) => ({ id, s: symmetry(S.workouts, id) })).filter((x) => x.s);
  const cardio = [['run', tt('Course', 'Running')], ['bike', tt('Vélo', 'Cycling')], ['swim', tt('Natation', 'Swimming')]];
  return html`
  <section class="card"><div class="row between"><h3>${tt('Séances par semaine', 'Sessions per week')}</h3><span class="small muted">${streak} ${tt('sem. régulières', 'consistent wks')} · ${cons === null ? '—' : Math.round(cons * 100) + '%'} ${tt('sur 28 j', 'over 28 d')}</span></div>
    ${barChart(wc.map((w) => ({ label: fmtDate(w.week, { day: 'numeric', month: 'numeric' }), value: w.done, max: w.planned, title: `${w.done}/${w.planned}` })), { label: tt('Séances faites / prévues', 'Sessions done / planned') })}
    <div class="legend-row small muted"><span><i class="sw main"></i>${tt('faites', 'done')}</span><span><i class="sw bg"></i>${tt('prévues', 'planned')}</span></div>
  </section>
  <section class="card"><h3>${tt('Progression en force', 'Strength progress')}</h3>
    ${exIds.length ? html`<select class="select" data-change="prog-ex">${exIds.map((id) => html`<option value="${id}" ${id === ex ? 'selected' : ''}>${L(EXERCISES[id].n)}</option>`)}</select>
      ${lineChart([{ name: tt('Charge max (kg)', 'Top load (kg)'), cls: 'main', dots: true, points: hist.map((h) => ({ x: h.date, y: h.topKg })) }], { unit: 'kg', digits: 1, empty: tt('Au moins 2 séances nécessaires.', 'At least 2 sessions needed.') })}
      ${when(hist.length, () => html`<p class="small muted">${tt('Dernière séance', 'Last session')} : ${hist[hist.length - 1].sets.map((s) => `${s.kg} kg × ${s.reps}`).join(' · ')}</p>`)}`
    : emptyState(tt('Enregistrez des charges pendant vos séances pour voir votre progression.', 'Log loads during sessions to see your progress.'))}
  </section>
  <section class="card"><h3>${tt('Symétrie jambe opérée / saine', 'Operated / healthy leg symmetry')}</h3>
    ${sym.length ? html`<table class="tbl"><thead><tr><th>${tt('Test', 'Test')}</th><th>${tt('Sain', 'Healthy')}</th><th>${tt('Opéré', 'Operated')}</th><th>%</th></tr></thead><tbody>
      ${sym.map(({ id, s }) => html`<tr><td>${L(EXERCISES[id].n)}<div class="tiny muted">${fmtDate(s.date)}</div></td><td>${s.healthy}</td><td>${s.operated}</td><td><b class="${s.lsi >= 90 ? 'good' : s.lsi >= 80 ? 'warn' : 'bad'}">${s.lsi}%</b></td></tr>`)}</tbody></table>
      <p class="tiny muted">${tt('Repère courant en rééducation : ≥ 90 % avant les sauts et le sport. Les tests officiels se font avec votre kiné.', 'Common rehab benchmark: ≥ 90 % before jumping and sport. Official tests are done with your physio.')}</p>`
    : emptyState(tt('Faites l’évaluation de départ (semaine 1) pour obtenir vos valeurs.', 'Do the baseline assessment (week 1) to get your values.'))}
  </section>
  ${cardio.map(([sport, label]) => { const h = cardioHistory(S.workouts, sport); return html`<section class="card"><h3>${label}</h3>
    ${h.length ? html`${lineChart([{ name: tt('Durée (min)', 'Duration (min)'), cls: 'main', dots: true, points: h.map((x) => ({ x: x.date, y: x.min })) }], { unit: 'min', digits: 0, minSpan: 5, empty: tt('Au moins 2 séances nécessaires.', 'At least 2 sessions needed.') })}
      <p class="small muted">${h.length} ${tt('séances', 'sessions')} · ${tt('plus longue', 'longest')} ${Math.max(...h.map((x) => x.min))} min${h.some((x) => x.km) ? ` · ${tt('distance totale', 'total distance')} ${fmtNum(h.reduce((a, x) => a + x.km, 0), 1)} km` : ''}${h.some((x) => x.breathing) ? ` · ${tt('souffle moyen', 'avg breathing')} ${fmtNum(avg(h.filter((x) => x.breathing).map((x) => x.breathing)), 1)}/5` : ''}</p>`
    : emptyState(tt('Pas encore de séance enregistrée.', 'No session logged yet.'))}</section>`; })}`;
}

// ---------- Body & recovery ----------
const MEAS = [['waist', 'Tour de taille', 'Waist', 'Taille', 'Waist'], ['chest', 'Poitrine', 'Chest', 'Poit.', 'Chest'], ['arm', 'Bras (contracté)', 'Arm (flexed)', 'Bras', 'Arm'], ['thighH', 'Cuisse côté sain', 'Thigh healthy side', 'Cuisse S', 'Thigh H'], ['thighO', 'Cuisse côté opéré', 'Thigh operated side', 'Cuisse O', 'Thigh O'], ['calf', 'Mollet', 'Calf', 'Mollet', 'Calf']];

function bodyTab() {
  const t = today();
  const m = S.measurements.slice().sort((a, b) => b.date.localeCompare(a.date));
  const last30 = S.daily.filter((d) => diffDays(d.date, t) <= 30);
  const pts = (k) => last30.filter((d) => d[k] !== undefined && d[k] !== null).map((d) => ({ x: d.date, y: Number(d[k]) }));
  const st = store.settings();
  return html`
  <section class="card"><div class="row between"><h3>${tt('Mensurations (cm)', 'Measurements (cm)')}</h3><button class="btn small" data-act="meas-sheet">${icon('plus')} ${tt('Ajouter', 'Add')}</button></div>
    <p class="tiny muted">${tt('Optionnel. Mesurez la cuisse 15 cm au-dessus de la rotule des deux côtés : l’écart montre la récupération du quadriceps.', 'Optional. Measure thighs 15 cm above the kneecap on both sides: the gap shows quad recovery.')}</p>
    ${m.length ? html`<table class="tbl"><thead><tr><th>${tt('Date', 'Date')}</th>${MEAS.map(([, , , sf, se]) => html`<th>${tt(sf, se)}</th>`)}</tr></thead><tbody>
      ${m.slice(0, 8).map((r) => html`<tr><td>${fmtDate(r.date, { day: 'numeric', month: 'short' })}</td>${MEAS.map(([k]) => html`<td>${r[k] ?? '—'}</td>`)}</tr>`)}</tbody></table>
      <p class="tiny muted">${tt('S = côté sain · O = côté opéré', 'H = healthy side · O = operated side')}</p>` : emptyState(tt('Aucune mesure.', 'No measurements.'))}
  </section>
  <section class="card"><h3>${tt('Sommeil (30 j)', 'Sleep (30 d)')}</h3>${lineChart([{ name: tt('Heures', 'Hours'), cls: 'main', dots: true, points: pts('sleepH') }], { unit: 'h', digits: 1, minSpan: 1, empty: tt('Notez votre sommeil sur l’accueil.', 'Log your sleep on the home screen.') })}</section>
  <section class="card"><h3>${tt('Fatigue & récupération (1–5)', 'Fatigue & recovery (1–5)')}</h3>${lineChart([
    { name: tt('Fatigue', 'Fatigue'), cls: 'raw', dots: true, points: pts('fatigue') },
    { name: tt('Récupération', 'Recovery'), cls: 'main', dots: true, points: pts('recovery') }], { digits: 0, minSpan: 1, empty: tt('Notez fatigue et récupération sur l’accueil.', 'Log fatigue and recovery on the home screen.') })}</section>
  <section class="card"><h3>${tt('Genou au quotidien (0–10)', 'Daily knee (0–10)')}</h3>${lineChart([{ name: tt('Douleur', 'Pain'), cls: 'main', dots: true, points: pts('knee') }], { digits: 0, minSpan: 1, empty: tt('Notez votre genou sur l’accueil.', 'Log your knee on the home screen.') })}</section>
  <section class="card"><div class="row between"><h3>${tt('Fréquence cardiaque au repos', 'Resting heart rate')}</h3><button class="btn small" data-act="rhr-sheet">${icon('plus')}</button></div>
    ${lineChart([{ name: 'bpm', cls: 'main', dots: true, points: pts('rhr') }], { unit: 'bpm', digits: 0, minSpan: 3, empty: tt('Optionnel : au réveil, comptez votre pouls 30 s × 2 (ou montre).', 'Optional: on waking, count your pulse for 30 s × 2 (or a watch).') })}</section>
  ${when(st.trackSmoking, html`<section class="card"><h3>${tt('Cigarettes / jour', 'Cigarettes / day')}</h3>${lineChart([{ name: tt('Cigarettes', 'Cigarettes'), cls: 'main', dots: true, points: pts('cigarettes') }], { digits: 0, minSpan: 2, empty: tt('Notez sur l’accueil.', 'Log on the home screen.') })}
    <p class="small muted">${tt('Sans jugement : c’est un outil pour vous, pas une condition.', 'No judgment: it is a tool for you, not a condition.')}</p></section>`)}`;
}

// ---------- Milestones ----------
function milestonesTab() {
  const t = today();
  const ph = currentPhase(S.workouts, t);
  const confirmed = store.meta('phaseChecks', {});
  return html`${PHASES.map((p) => {
    const r = phaseReadiness(S.workouts, p.n, t, confirmed);
    const isCur = p.n === ph.phase;
    return html`<details class="card ${isCur ? 'current' : ''}" ${isCur ? 'open' : ''}><summary><div class="row between"><div><div class="eyebrow">${tt('Phase', 'Phase')} ${p.n}</div><h3>${L(p.name)}</h3></div>
      ${confirmed[`phase${p.n}_done`] ? html`<span class="pill st-completed">${tt('validée', 'passed')}</span>` : isCur ? html`<span class="pill st-in_progress">${tt('en cours', 'current')}</span>` : ''}</div></summary>
      <p class="small">${L(p.milestone)}</p>
      ${when(isCur, html`<ul class="checks">
        <li class="${r.checks[0].ok ? 'ok' : 'no'}">${r.checks[0].ok ? '✓' : '·'} ${tt('Régularité ≥ 75 % (14 j)', 'Consistency ≥ 75 % (14 d)')} — ${r.checks[0].value === null ? '—' : Math.round(r.checks[0].value * 100) + ' %'}</li>
        <li class="${r.checks[1].ok === false ? 'no' : 'ok'}">${r.checks[1].ok === false ? '·' : '✓'} ${tt('Douleur genou moyenne ≤ 2/10', 'Average knee pain ≤ 2/10')} — ${r.checks[1].value ?? '—'}</li>
      </ul>
      ${p.checks.map((c) => html`<label class="check-line"><input type="checkbox" data-change="phase-check" data-id="${c.id}" ${confirmed[c.id] ? 'checked' : ''}> ${L(c)}</label>`)}
      <div class="why-box small">${r.ready
        ? tt('Critères remplis : vous pouvez passer à la phase suivante comme prévu.', 'Criteria met: you can move to the next phase as planned.')
        : tt('Pas encore tous les critères : je recommande une semaine de consolidation (les séances suivantes sont décalées d’une semaine). Vous pouvez aussi continuer.', 'Not all criteria yet: I recommend a consolidation week (later sessions shift by one week). You may also continue.')}</div>
      <div class="btn-row">
        ${when(!r.ready && p.n < 6, html`<button class="btn" data-act="extend-phase" data-phase="${p.n}">${tt('Ajouter une semaine de consolidation', 'Add a consolidation week')}</button>`)}
        <button class="btn ${r.ready ? 'primary' : 'ghost'}" data-act="phase-pass" data-phase="${p.n}">${tt('Valider la phase', 'Mark phase passed')}</button>
      </div>`)}
    </details>`;
  })}`;
}

registerActions({
  'prog-tab': (el) => setParam('tab', el.dataset.value),
  'prog-ex': (el) => setParam('ex', el.value),
  'kcal-adjust': async (el) => {
    const delta = Number(el.dataset.delta);
    await store.adjustCalories(delta, 'weekly_review');
    toast(`${tt('Objectif ajusté', 'Target adjusted')} : ${delta > 0 ? '+' : ''}${delta} kcal`);
  },
  'del-weight': async (el) => {
    const ok = await confirmSheet({ title: tt('Supprimer cette pesée ?', 'Delete this weigh-in?'), body: fmtDate(el.dataset.date), ok: tt('Supprimer', 'Delete'), danger: true });
    if (ok) await store.commit([{ store: 'weights', del: el.dataset.date }]);
  },
  'meas-sheet': () => openSheet(html`<form data-submit="meas-save" class="stack">
    <label class="field"><span>${tt('Date', 'Date')}</span><input type="date" name="date" value="${today()}" max="${today()}" required></label>
    <div class="grid2">${MEAS.map(([k, fr, en]) => html`<label class="field"><span>${tt(fr, en)}</span><input type="number" inputmode="decimal" step="0.1" min="10" max="200" name="${k}"></label>`)}</div>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button></form>`, { title: tt('Mensurations', 'Measurements') }),
  'meas-save': async (form) => {
    const d = formData(form);
    const rec = { id: uid('m'), date: d.date };
    let any = false;
    for (const [k] of MEAS) if (d[k]) { rec[k] = Number(String(d[k]).replace(',', '.')); any = true; }
    if (!any) { toast(tt('Saisissez au moins une mesure', 'Enter at least one measurement'), 'error'); return; }
    await store.commit([{ store: 'measurements', put: rec }]);
    closeSheet(); toast(tt('Enregistré', 'Saved'));
  },
  'rhr-sheet': () => openSheet(html`<form data-submit="rhr-save" class="stack">
    <label class="field"><span>${tt('Pouls au repos (bpm)', 'Resting pulse (bpm)')}</span><input type="number" inputmode="numeric" min="30" max="140" name="rhr" required></label>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button></form>`, { title: tt('Fréquence cardiaque', 'Heart rate') }),
  'rhr-save': async (form) => { await store.patchDaily(today(), { rhr: Number(formData(form).rhr) }); closeSheet(); },
  'phase-check': async (el) => store.setMeta('phaseChecks', { ...store.meta('phaseChecks', {}), [el.dataset.id]: el.checked }),
  'phase-pass': async (el) => {
    await store.setMeta('phaseChecks', { ...store.meta('phaseChecks', {}), [`phase${el.dataset.phase}_done`]: today() });
    toast(tt('Phase validée — bravo !', 'Phase passed — well done!'));
  },
  'extend-phase': (el) => {
    const n = Number(el.dataset.phase);
    const t = today();
    const firstNext = S.workouts.find((w) => w.phase === n + 1 && w.date >= t);
    if (!firstNext) { toast(tt('Rien à décaler', 'Nothing to shift')); return; }
    // Repeat the last week of the current phase, then shift the rest
    const { changes } = proposeExtendPhase(S.workouts, firstNext.date);
    openChangesPreview(changes, 'extend-apply', tt('Semaine de consolidation', 'Consolidation week'));
    window.__extend = { phase: n, from: firstNext.date };
  },
  'extend-apply': async (form) => {
    const { applyChanges } = await import('../../logic/schedule.js');
    const changes = JSON.parse(form.dataset.changes);
    const accepted = new Set(formData(form).chg || []);
    const next = applyChanges(S.workouts, changes, accepted);
    // Fill the freed week with copies of the phase's last week (lighter, no new load)
    const info = window.__extend;
    const lastWeek = Math.max(...S.workouts.filter((w) => w.phase === info.phase).map((w) => w.week));
    const template = S.workouts.filter((w) => w.phase === info.phase && w.week === lastWeek);
    const startTemplate = template[0]?.date;
    const adds = template.map((w) => ({ ...w, id: uid('w'), date: addDays(info.from, Math.max(0, diffDays(startTemplate, w.date))), originalDate: null, status: 'planned', variant: 'full', deload: false, log: undefined, inProgress: false, history: [{ at: new Date().toISOString(), action: 'consolidation' }] }))
      .map((w) => ({ ...w, originalDate: w.date, originalTime: w.time }));
    await store.replaceWorkouts([...next, ...adds], { type: 'extend_phase', detail: { phase: info.phase } });
    const { closeAllSheets } = await import('../dom.js');
    closeAllSheets();
    toast(tt('Semaine de consolidation ajoutée', 'Consolidation week added'));
  },
  'weight-sheet': () => openWeightSheet(),
});
