import * as store from '../../store.js';
import { S } from '../../store.js';
import { html, when, registerActions, openSheet, download } from '../dom.js';
import { tt, L, fmtDate, fmtNum, fmtDateLong } from '../../i18n.js';
import { icon, bar } from '../common.js';
import { today, diffDays, avg } from '../../util.js';
import { triReadiness, currentPhase, consistency, symmetry, recentKneePain, weeklyStreak, cardioHistory } from '../../logic/progress.js';
import { weeklyRate } from '../../logic/nutrition.js';
import { PHASES } from '../../data/program.js';
import { EXERCISES } from '../../data/exercises.js';

export function render() {
  const t = today();
  const r = triReadiness(S.workouts, t);
  const ph = currentPhase(S.workouts, t);
  const st = store.settings();
  const last = S.workouts[S.workouts.length - 1];
  const weeksLeft = last ? Math.max(0, Math.ceil(diffDays(t, last.date) / 7)) : 0;
  const sel = (name, value, opts) => html`<select class="select" data-change="tri-set" data-name="${name}">${opts.map(([v, l]) => html`<option value="${v}" ${v === value ? 'selected' : ''}>${l}</option>`)}</select>`;
  return html`
  <header class="page-head sub"><button class="icon-btn" data-act="back" aria-label="${tt('Retour', 'Back')}">${icon('chevL')}</button>
    <div class="grow"><div class="eyebrow">${tt('Fondations pour 3 sports', 'Foundations for 3 sports')}</div><h1>${tt('Préparation triathlon', 'Triathlon preparation')}</h1></div></header>
  <section class="card">
    <p>${tt('Objectif de ces 6 mois : être capable de COMMENCER un vrai plan triathlon — pas de faire une course. Phase actuelle', 'Goal of these 6 months: be able to START a real triathlon plan — not to race. Current phase')} : <b>${ph.phase}/6 — ${L(PHASES[ph.phase - 1].name)}</b>. ${weeksLeft} ${tt('semaines restantes', 'weeks left')}.</p>
    ${disc(tt('Course', 'Run'), 'run', r.run, 45, tt('45 min de course facile continue', '45 min easy continuous run'))}
    ${disc(tt('Vélo', 'Bike'), 'bike', r.bike, 60, tt('60 min de vélo régulier', '60 min steady ride'))}
    ${disc(tt('Natation', 'Swim'), 'swim', r.swim, 30, tt('30 min de crawl (pauses autorisées)', '30 min front crawl (rests allowed)'))}
    <p class="small muted">${tt('Force', 'Strength')} : ${r.strength.sessions28} ${tt('séances sur 28 jours (objectif ≥ 6)', 'sessions in 28 days (goal ≥ 6)')}</p>
    <button class="btn primary block" data-act="tri-report">${tt('Générer le rapport de préparation', 'Generate readiness report')}</button>
  </section>
  <section class="card"><h3>${tt('Mon accès aux sports', 'My sport access')}</h3>
    <label class="field"><span>${tt('Piscine', 'Pool')}</span>${sel('poolAccess', st.poolAccess, [['unknown', tt('Je ne sais pas encore', 'Not sure yet')], ['yes', tt('Oui, piscine accessible', 'Yes, I have access')], ['no', tt('Non', 'No')]])}</label>
    <label class="field"><span>${tt('Niveau en natation', 'Swimming level')}</span>${sel('swimAbility', st.swimAbility, [['unknown', tt('Je ne sais pas', 'Not sure')], ['none', tt('Je ne sais pas nager', 'I cannot swim')], ['basic', tt('Je nage un peu (25–50 m)', 'I can swim a little (25–50 m)')], ['comfortable', tt('À l’aise (200 m +)', 'Comfortable (200 m +)')]])}</label>
    <label class="field"><span>${tt('Vélo', 'Bike')}</span>${sel('bikeAccess', st.bikeAccess, [['stationary', tt('Vélo d’appartement (salle)', 'Stationary bike (gym)')], ['road', tt('Vélo + itinéraire sûr', 'Bike + safe route')], ['none', tt('Aucun', 'None')]])}</label>
    <p class="tiny muted">${tt('Changer la piscine régénère les séances futures non modifiées (aperçu dans Réglages > Planning).', 'Changing pool access regenerates future untouched sessions (preview in Settings > Schedule).')}</p>
  </section>
  ${guide(tt('Natation — sécurité & technique', 'Swimming — safety & technique'), 'swim', [
    tt('Jamais seul : toujours dans une piscine surveillée par un maître-nageur. Pas de mer avant d’être à l’aise en piscine (et jamais seul).', 'Never alone: always in a lifeguarded pool. No sea swimming until comfortable in the pool (and never alone).'),
    tt('Si vous ne savez pas nager : un cours avec un moniteur est le meilleur investissement. Commencez par le petit bain.', 'If you cannot swim: a lesson with an instructor is the best investment. Start in shallow water.'),
    tt('Crawl et dos : battements de jambes depuis la hanche, genoux presque tendus. Évitez le ciseau de brasse au début (rotation du genou).', 'Front crawl and backstroke: kick from the hip, knees nearly straight. Avoid the breaststroke whip kick early on (knee rotation).'),
    tt('Respiration : expirez sous l’eau en continu, tournez la tête sur le côté pour inspirer.', 'Breathing: exhale continuously underwater, turn your head to the side to inhale.'),
  ])}
  ${guide(tt('Vélo — sécurité & technique', 'Cycling — safety & technique'), 'bike', [
    tt('Commencez sur vélo d’appartement. Sur route : casque obligatoire, éclairage, routes calmes ou circuits, jamais de nuit sans lumière.', 'Start on a stationary bike. On the road: helmet, lights, quiet roads or loops, never at night without lights.'),
    tt('Réglage : genou presque tendu en bas du pédalage. Selle trop basse = douleur devant le genou.', 'Fit: knee almost straight at the bottom of the stroke. Saddle too low = pain at the front of the knee.'),
    tt('Cadence 80–90 tours/min plutôt que grosse résistance : plus doux pour le genou.', 'Cadence 80–90 rpm rather than heavy resistance: gentler on the knee.'),
  ])}
  ${guide(tt('Course — sécurité & technique', 'Running — safety & technique'), 'run', [
    tt('Allure conversationnelle. Marcher fait partie de l’entraînement.', 'Conversational pace. Walking is part of training.'),
    tt('Terrain plat (piste, stade, tapis) ; évitez les descentes raides et les virages serrés au début.', 'Flat ground (track, stadium, treadmill); avoid steep downhills and tight turns early on.'),
    tt('Pas de sprint maximal, de sauts ni de changements de direction sans l’accord de votre kiné.', 'No max sprints, jumps or cutting without your physio’s approval.'),
    tt('Arrêtez si boiterie, gonflement, douleur > 3/10, douleur thoracique ou vertige.', 'Stop if limping, swelling, pain > 3/10, chest pain or dizziness.'),
  ])}
  <section class="card"><h3>${tt('Distance future', 'Future distance')}</h3>
    ${sel('triDistance', st.triDistance || 'sprint', [['sprint', tt('Sprint : 750 m / 20 km / 5 km (recommandé pour débuter)', 'Sprint: 750 m / 20 km / 5 km (recommended first)')], ['olympic', tt('Olympique : 1,5 km / 40 km / 10 km', 'Olympic: 1.5 km / 40 km / 10 km')], ['undecided', tt('Pas encore décidé', 'Not decided')]])}
  </section>`;
}

function disc(label, sport, d, goal, goalTxt) {
  return html`<div class="disc"><div class="row between"><b>${icon(sport)} ${label}</b><span class="small muted">${d.longest} / ${goal} min · ${d.sessions28} ${tt('séances (28 j)', 'sessions (28 d)')}</span></div>
    ${bar(d.longest, goal, sport)}<div class="tiny muted">${tt('Objectif', 'Goal')} : ${goalTxt}</div></div>`;
}

function guide(title, ic, items) {
  return html`<details class="card"><summary><h3>${icon(ic)} ${title}</h3></summary><ul class="bul">${items.map((i) => html`<li>${i}</li>`)}</ul></details>`;
}

export function buildReport() {
  const t = today();
  const r = triReadiness(S.workouts, t);
  const p = store.profile();
  const cons = consistency(S.workouts, t, 56);
  const pain = recentKneePain(S.workouts, t, 28);
  const lsi = ['step_down', 'sl_bridge', 'sl_calf_raise'].map((id) => ({ id, s: symmetry(S.workouts, id) })).filter((x) => x.s);
  const rate = weeklyRate(S.weights, t, 42);
  const first = S.weights[0], last = S.weights[S.weights.length - 1];
  const run = cardioHistory(S.workouts, 'run');
  const breath = run.filter((x) => x.breathing);
  const crit = [
    { ok: cons !== null && cons >= 0.75, fr: 'Régularité ≥ 75 % sur 8 semaines', en: 'Consistency ≥ 75 % over 8 weeks' },
    { ok: pain !== null ? pain <= 2 : null, fr: 'Douleur genou moyenne ≤ 2/10', en: 'Average knee pain ≤ 2/10' },
    { ok: r.run.longest >= 45, fr: '45 min de course facile', en: '45 min easy run' },
    { ok: r.bike.longest >= 60, fr: '60 min de vélo', en: '60 min ride' },
    { ok: r.swim.longest >= 30, fr: '30 min de natation', en: '30 min swim' },
    { ok: lsi.length ? lsi.every((x) => x.s.lsi >= 90) : null, fr: 'Symétrie ≥ 90 % aux tests unipodaux', en: 'Symmetry ≥ 90 % on single-leg tests' },
    { ok: store.settings().plyoApproved, fr: 'Accord du kiné pour sauts / retour au sport', en: 'Physio approval for jumping / return to sport' },
  ];
  const met = crit.filter((c) => c.ok === true).length;
  const verdict = met === crit.length
    ? tt('Les critères de base sont remplis. Proposition : commencer un plan triathlon Sprint de 12–16 semaines (3 natation, 2–3 vélo, 3 course, 2 force/semaine), progression ≤ 10 %/semaine, avec un bilan médical (cardio-respiratoire et genou) avant la première compétition.',
      'The baseline criteria are met. Proposal: start a 12–16 week Sprint triathlon plan (3 swim, 2–3 bike, 3 run, 2 strength per week), ≤ 10 %/week progression, with a medical check (heart/lungs and knee) before the first race.')
    : met >= crit.length - 2
      ? tt('Presque prêt. Proposition : 4–6 semaines de « pré-triathlon » pour combler les critères manquants avant un plan structuré.', 'Almost ready. Proposal: 4–6 weeks of “pre-triathlon” to close the missing criteria before a structured plan.')
      : tt('Base encore en construction. Proposition : refaire les phases 4–5 (8–10 semaines) en se concentrant sur les critères manquants. Ce n’est pas un échec : c’est la bonne progression.', 'Base still building. Proposal: repeat phases 4–5 (8–10 weeks) focusing on missing criteria. This is not failure: it is the right progression.');
  return { t, p, r, cons, pain, lsi, rate, first, last, breath, crit, met, verdict };
}

function openReport() {
  const R = buildReport();
  openSheet(html`<div class="stack report">
    <p class="muted small">${fmtDateLong(R.t)}</p>
    <p class="note">${tt('Ce rapport résume vos données. Il ne remplace pas un avis médical et ne vous déclare pas prêt pour une course.', 'This report summarizes your data. It does not replace medical advice and does not declare you race-ready.')}</p>
    <h4>${tt('Critères', 'Criteria')} (${R.met}/${R.crit.length})</h4>
    <ul class="checks">${R.crit.map((c) => html`<li class="${c.ok ? 'ok' : 'no'}">${c.ok === true ? '✓' : c.ok === null ? '?' : '·'} ${L(c)}</li>`)}</ul>
    <h4>${tt('Données', 'Data')}</h4>
    <dl class="kv">
      <dt>${tt('Régularité (8 sem.)', 'Consistency (8 wks)')}</dt><dd>${R.cons === null ? '—' : Math.round(R.cons * 100) + ' %'}</dd>
      <dt>${tt('Course la plus longue', 'Longest run')}</dt><dd>${R.r.run.longest} min</dd>
      <dt>${tt('Vélo le plus long', 'Longest ride')}</dt><dd>${R.r.bike.longest} min</dd>
      <dt>${tt('Natation la plus longue', 'Longest swim')}</dt><dd>${R.r.swim.longest} min</dd>
      <dt>${tt('Douleur genou (28 j)', 'Knee pain (28 d)')}</dt><dd>${R.pain ?? '—'}/10</dd>
      <dt>${tt('Souffle en course', 'Breathing when running')}</dt><dd>${R.breath.length ? fmtNum(avg(R.breath.map((x) => x.breathing)), 1) + '/5' : '—'}</dd>
      <dt>${tt('Poids', 'Weight')}</dt><dd>${R.first ? `${fmtNum(R.first.kg, 1)} → ${fmtNum(R.last.kg, 1)} kg` : '—'}${R.rate !== null ? ` (${R.rate > 0 ? '+' : ''}${fmtNum(R.rate, 2)} kg/${tt('sem.', 'wk')})` : ''}</dd>
      ${R.lsi.map((x) => html`<dt>${L(EXERCISES[x.id].n)}</dt><dd>${x.s.lsi} %</dd>`)}
    </dl>
    <h4>${tt('Proposition pour la suite', 'Proposed next phase')}</h4>
    <p>${R.verdict}</p>
    <button class="btn block" data-act="tri-report-dl">${tt('Exporter (texte)', 'Export (text)')}</button>
  </div>`, { title: tt('Rapport de préparation', 'Readiness report') });
}

registerActions({
  'tri-set': (el) => {
    if (el.dataset.name === 'poolAccess') {
      import('./settings.js').then((m) => m.previewSettingsChange({ poolAccess: el.value }));
      return;
    }
    store.saveSettings({ [el.dataset.name]: el.value });
  },
  'tri-report': () => openReport(),
  'tri-report-dl': () => {
    const R = buildReport();
    const lines = [
      tt('RAPPORT DE PRÉPARATION TRIATHLON', 'TRIATHLON READINESS REPORT'), R.t, '',
      ...R.crit.map((c) => `${c.ok === true ? '[x]' : c.ok === null ? '[?]' : '[ ]'} ${L(c)}`), '',
      `${tt('Course la plus longue', 'Longest run')}: ${R.r.run.longest} min`,
      `${tt('Vélo le plus long', 'Longest ride')}: ${R.r.bike.longest} min`,
      `${tt('Natation la plus longue', 'Longest swim')}: ${R.r.swim.longest} min`,
      `${tt('Douleur genou', 'Knee pain')}: ${R.pain ?? '-'}/10`, '', R.verdict, '',
      tt('Ce rapport ne remplace pas un avis médical.', 'This report does not replace medical advice.'),
    ];
    download(`rapport-triathlon-${R.t}.txt`, lines.join('\n'), 'text/plain');
  },
});

export { fmtDate };
