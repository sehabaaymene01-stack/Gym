import * as store from '../../store.js';
import { S, sessionOf } from '../../store.js';
import { html, when, registerActions, openSheet, closeSheet, closeAllSheets, toast, formData, $ } from '../dom.js';
import { tt, L, fmtDateLong, fmtDate } from '../../i18n.js';
import { icon, pill, workoutStatus, variantLabel, SPORT_ICON } from '../common.js';
import { EXERCISES } from '../../data/exercises.js';
import { evaluateSymptoms, canProgress } from '../../logic/safety.js';
import { lastPerformance, suggestLoad } from '../../logic/progress.js';
import { today, deepClone } from '../../util.js';
import { go } from '../nav.js';
import '../sessionActions.js';

const EQUIP = {
  none: ['Aucun', 'None'], towel: ['Serviette', 'Towel'], band: ['Élastique', 'Resistance band'], wall: ['Mur', 'Wall'], machine: ['Machine de salle', 'Gym machine'],
  dumbbell: ['Haltères', 'Dumbbells'], barbell: ['Barre + banc', 'Barbell + bench'], step: ['Marche / box', 'Step / box'], partner: ['Partenaire ou point d’ancrage', 'Partner or anchor'],
  bike: ['Vélo / vélo d’appartement', 'Bike / stationary bike'], shoes: ['Chaussures de course', 'Running shoes'], pool: ['Piscine surveillée', 'Supervised pool'], rower: ['Rameur', 'Rowing machine'],
};
const eq = (k) => tt(...(EQUIP[k] || [k, k]));

const NEEDS_CHECK = new Set(['strength', 'run', 'brick', 'test', 'bike', 'swim']);

function startGuide(type) {
  if (type === 'weight') return tt('Charge de départ : commencez très léger (barre vide, 2–5 kg ou plus petite charge machine). Ajoutez du poids à chaque série jusqu’à ce que les répétitions demandées soient faisables avec 3–4 répétitions « en réserve » (effort 6–7/10). Notez cette charge : c’est votre référence.',
    'Starting load: begin very light (empty bar, 2–5 kg or the lightest machine setting). Add weight each set until the target reps feel like you could do 3–4 more (effort 6–7/10). Record that load: it is your reference.');
  if (type === 'band') return tt('Choisissez un élastique qui permet toutes les répétitions avec contrôle.', 'Pick a band that allows every rep with control.');
  if (type === 'cardio') return tt('Intensité : « test de la parole » — vous devez pouvoir parler par phrases sauf indication contraire.', 'Intensity: “talk test” — you should be able to speak in sentences unless told otherwise.');
  return '';
}

function ensureLog(w) {
  const s = sessionOf(w);
  const log = deepClone(w.log || {});
  log.exercises ||= [];
  s.main.forEach((m, idx) => {
    if (!log.exercises.find((e) => e.idx === idx)) {
      const exId = log.swaps?.[idx] || m.ex;
      const ex = EXERCISES[exId];
      const nSets = m.sides ? 2 : m.sets;
      const last = lastPerformance(S.workouts, exId, w.date);
      const sets = Array.from({ length: nSets }, (_, i) => {
        const prev = last?.sets?.[i] || last?.sets?.[last.sets.length - 1];
        return { kg: ex.type === 'weight' && prev ? prev.kg : '', reps: '', done: false };
      });
      log.exercises.push({ idx, ex: exId, sets });
    }
  });
  return log;
}

export function render(params) {
  const w = store.workout(params.id);
  if (!w) return html`<div class="card"><p>${tt('Séance introuvable.', 'Session not found.')}</p><a class="btn" href="#/train">${tt('Calendrier', 'Calendar')}</a></div>`;
  const t = today();
  const s = sessionOf(w);
  const st = workoutStatus(w, t);
  const log = ensureLog(w);
  const done = w.status === 'completed' || w.status === 'partial';
  const sym = w.log?.symptomLevel;
  const needsCheck = NEEDS_CHECK.has(s.sport) && !sym && !done;

  return html`
  <header class="page-head sub">
    <button class="icon-btn" data-act="back" aria-label="${tt('Retour', 'Back')}">${icon('chevL')}</button>
    <div class="grow"><div class="eyebrow">${fmtDateLong(w.date)} · ${w.time}</div><h1 class="h2">${L(s.title)}</h1></div>
    <button class="icon-btn" data-act="session-sheet" data-id="${w.id}" aria-label="${tt('Options', 'Options')}">⋯</button>
  </header>
  <div class="row gap wrap">${pill(st)}<span class="pill">${icon('clock')} ~${s.durationMin} min</span>
    ${when(variantLabel(w.variant), html`<span class="pill st-modified">${variantLabel(w.variant)}</span>`)}
    ${when(w.deload, html`<span class="pill">${tt('Semaine allégée', 'Lighter week')}</span>`)}
    <span class="pill">${tt('Phase', 'Phase')} ${w.phase}</span></div>

  ${when(sym === 'stop', html`<div class="alert danger">${icon('alert')}<div><b>${tt('Séance arrêtée par sécurité', 'Session stopped for safety')}</b>
    <p>${tt('Vous avez signalé un symptôme qui demande l’avis d’un professionnel. Ne poursuivez pas l’activité concernée.', 'You reported a symptom that needs professional advice. Do not continue the affected activity.')}</p></div></div>`)}

  ${needsCheck ? html`<section class="card hero">
      <h3>${icon('knee')} ${tt('Contrôle avant séance', 'Pre-session check')}</h3>
      <p class="muted">${tt('30 secondes pour vérifier que la séance est adaptée aujourd’hui.', '30 seconds to make sure today’s session suits you.')}</p>
      <button class="btn primary block" data-act="symptom-check" data-id="${w.id}">${tt('Faire le contrôle', 'Run the check')}</button>
      <button class="btn ghost block small" data-act="symptom-skip" data-id="${w.id}">${tt('Tout va bien, aucun symptôme', 'All good, no symptoms')}</button>
    </section>` : ''}

  ${when(s.approvalNeeded, html`<p class="note warn">${icon('alert')} ${tt('Les exercices marqués « kiné » sont inclus car vous avez indiqué l’accord de votre kiné. En cas de doute, remplacez-les par l’alternative.', 'Exercises marked “physio” are included because you indicated your physio’s approval. If in doubt, use the alternative.')}</p>`)}

  <section class="card">
    <h3>${tt('Échauffement', 'Warm-up')}</h3>
    <ul class="checklist">${s.warmup.map((x, i) => item(w, log, 'warmup', i, x))}</ul>
  </section>

  <section class="stack">
    ${s.main.map((m, idx) => exerciseCard(w, log, m, idx, done))}
  </section>

  <section class="card">
    <h3>${tt('Retour au calme', 'Cool-down')}</h3>
    <ul class="checklist">${s.cooldown.map((x, i) => item(w, log, 'cooldown', i, x))}</ul>
  </section>

  ${done ? summary(w) : html`<div class="sticky-actions">
    <button class="btn primary grow" data-act="finish-sheet" data-id="${w.id}">${tt('Terminer la séance', 'Finish session')}</button></div>`}
  <div id="rest-timer" class="rest-timer" hidden></div>
  `;
}

function item(w, log, part, i, x) {
  const key = `${part}${i}`;
  const ex = EXERCISES[x.ex];
  const on = (log.checks || []).includes(key);
  return html`<li><label class="check-line"><input type="checkbox" data-change="wcheck" data-id="${w.id}" data-key="${key}" ${on ? 'checked' : ''}>
    <span><b>${L(ex.n)}</b> — ${L(x.dose)}</span></label>
    <button class="icon-btn tiny" data-act="ex-info" data-ex="${x.ex}" aria-label="${tt('Détails', 'Details')}">${icon('info')}</button></li>`;
}

function prescription(m, ex) {
  if (m.min) return L(m.reps);
  const reps = typeof m.reps === 'object' ? L(m.reps) : L(m.reps);
  return `${m.sides ? tt('2 côtés', '2 sides') : `${m.sets} ×`} ${reps}${m.rest ? ` · ${tt('repos', 'rest')} ${m.rest} s` : ''}`;
}

function exerciseCard(w, log, m, idx, done) {
  const e = log.exercises.find((x) => x.idx === idx);
  const exId = e.ex;
  const ex = EXERCISES[exId];
  const swapped = exId !== m.ex;
  const last = lastPerformance(S.workouts, exId, w.date);
  const lastW = last && S.workouts.find((x) => x.date === last.date && x.log?.exercises?.some((y) => y.ex === exId));
  const sug = ex.type === 'weight' ? suggestLoad(last, typeof m.reps === 'string' ? m.reps : '10', canProgress(lastW?.log) && w.log?.symptomLevel !== 'modify') : null;
  const allDone = e.sets.every((x) => x.done);
  return html`<article class="card ex ${allDone ? 'complete' : ''}" id="ex-${idx}">
    <div class="row between top">
      <div><h3 class="ex-name">${L(ex.n)}${when(ex.approval, html` <span class="pill warn">${tt('kiné', 'physio')}</span>`)}${when(m.legs, html` <span class="pill legs">${tt('jambes', 'legs')}</span>`)}${when(m.key, html` <span class="pill key">${tt('clé', 'key')}</span>`)}</h3>
      <div class="ex-rx">${prescription(m, ex)}</div>
      ${when(swapped, html`<div class="small muted">${tt('Remplace', 'Replaces')} : ${L(EXERCISES[m.ex].n)}</div>`)}
      ${when(m.swapped, () => html`<div class="small muted">${tt('Adapté (version genou) depuis', 'Adapted (knee version) from')} : ${L(EXERCISES[m.swapped].n)}</div>`)}</div>
      <button class="icon-btn" data-act="ex-info" data-ex="${exId}" aria-label="${tt('Technique', 'Technique')}">${icon('info')}</button>
    </div>
    ${when(last, () => html`<div class="small muted">${tt('Dernière fois', 'Last time')} (${fmtDate(last.date)}) : ${last.sets.map((x) => `${x.kg ? x.kg + ' kg × ' : ''}${x.reps || x.sec || x.min || ''}`).join(' · ')}</div>`)}
    ${when(sug, () => html`<div class="sug ${sug?.why}">${sug?.why === 'progress' ? tt(`Suggestion : ${sug.kg} kg (toutes les répétitions faites la dernière fois)`, `Suggestion: ${sug?.kg} kg (all reps done last time)`) : sug?.why === 'symptoms' ? tt('Même charge : symptômes signalés, pas de progression.', 'Same load: symptoms reported, no progression.') : tt(`Même charge (${sug?.kg} kg) : visez toutes les répétitions.`, `Same load (${sug?.kg} kg): aim for all reps.`)}</div>`)}
    ${when(!last && ex.type === 'weight', html`<div class="small muted">${tt('Première fois : trouvez votre charge (voir ⓘ).', 'First time: find your load (see ⓘ).')}</div>`)}
    <div class="sets">
      ${e.sets.map((set, si) => setRow(w, idx, si, set, ex, m, done))}
    </div>
    ${when(!done && !m.sides && !m.min, html`<div class="row gap"><button class="btn tiny ghost" data-act="add-set" data-id="${w.id}" data-idx="${idx}">+ ${tt('série', 'set')}</button>
      ${when(ex.alt && !swapped, () => html`<button class="btn tiny ghost" data-act="swap-ex" data-id="${w.id}" data-idx="${idx}" data-to="${ex.alt}">${tt('Plus facile', 'Easier')} : ${L(EXERCISES[ex.alt].n)}</button>`)}
      ${when(swapped, html`<button class="btn tiny ghost" data-act="swap-ex" data-id="${w.id}" data-idx="${idx}" data-to="${m.ex}">${tt('Revenir à l’original', 'Back to original')}</button>`)}</div>`)}
  </article>`;
}

function setRow(w, idx, si, set, ex, m, done) {
  const dis = done ? 'disabled' : '';
  const label = m.sides ? (si === 0 ? tt('Côté sain', 'Healthy side') : tt('Côté opéré', 'Operated side')) : `${tt('Série', 'Set')} ${si + 1}`;
  const base = `data-id="${w.id}" data-idx="${idx}" data-si="${si}"`;
  const target = (String(L(m.reps)).match(/\d+/) || ['—'])[0];
  let inputs;
  if (m.min) {
    inputs = html`<label class="mini"><input type="number" inputmode="decimal" min="0" step="1" placeholder="${m.min}" value="${set.min ?? ''}" data-change="set-field" data-field="min" ${raw(base)} ${dis}><span>min</span></label>
      ${when(['run', 'bike', 'swim'].includes(ex.cat) || m.test === 'km', html`<label class="mini"><input type="number" inputmode="decimal" min="0" step="0.01" placeholder="km" value="${set.km ?? ''}" data-change="set-field" data-field="km" ${raw(base)} ${dis}><span>km</span></label>`)}`;
  } else if (m.test === 'sec' || ex.type === 'time') {
    inputs = html`<label class="mini"><input type="number" inputmode="numeric" min="0" placeholder="${target}" value="${set.reps ?? ''}" data-change="set-field" data-field="reps" ${raw(base)} ${dis}><span>s</span></label>`;
  } else if (ex.type === 'weight') {
    inputs = html`<label class="mini"><input type="number" inputmode="decimal" min="0" step="0.5" placeholder="—" value="${set.kg ?? ''}" data-change="set-field" data-field="kg" ${raw(base)} ${dis}><span>kg</span></label>
      <label class="mini"><input type="number" inputmode="numeric" min="0" placeholder="${target}" value="${set.reps ?? ''}" data-change="set-field" data-field="reps" ${raw(base)} ${dis}><span>${tt('rép.', 'reps')}</span></label>`;
  } else {
    inputs = html`<label class="mini"><input type="number" inputmode="numeric" min="0" placeholder="${target}" value="${set.reps ?? ''}" data-change="set-field" data-field="reps" ${raw(base)} ${dis}><span>${tt('rép.', 'reps')}</span></label>`;
  }
  return html`<div class="set ${set.done ? 'done' : ''}"><span class="set-n">${label}</span>${inputs}
    <button class="set-check ${set.done ? 'on' : ''}" data-act="set-done" ${raw(base)} data-rest="${m.rest || 0}" ${dis} aria-label="${tt('Série faite', 'Set done')}">${icon('check')}</button></div>`;
}
import { raw } from '../dom.js';

function summary(w) {
  const l = w.log || {};
  return html`<section class="card"><h3>${tt('Bilan', 'Summary')}</h3>
    <dl class="kv">
      <dt>${tt('Statut', 'Status')}</dt><dd>${w.status === 'completed' ? tt('Terminée', 'Completed') : tt('Partielle', 'Partial')}</dd>
      ${when(l.durationMin, html`<dt>${tt('Durée', 'Duration')}</dt><dd>${l.durationMin} min</dd>`)}
      ${when(l.distanceKm, html`<dt>${tt('Distance', 'Distance')}</dt><dd>${l.distanceKm} km</dd>`)}
      ${when(l.rpe, html`<dt>${tt('Effort', 'Effort')}</dt><dd>${l.rpe}/10</dd>`)}
      ${when(l.kneePain !== undefined && l.kneePain !== null, html`<dt>${tt('Genou', 'Knee')}</dt><dd>${l.kneePain}/10</dd>`)}
      ${when(l.breathing, html`<dt>${tt('Souffle', 'Breathing')}</dt><dd>${l.breathing}/5</dd>`)}
      ${when(l.notes, html`<dt>${tt('Notes', 'Notes')}</dt><dd>${l.notes}</dd>`)}
    </dl>
    <div class="btn-row"><button class="btn" data-act="finish-sheet" data-id="${w.id}">${tt('Modifier le bilan', 'Edit summary')}</button>
    <button class="btn" data-act="repeat-sheet" data-id="${w.id}">${tt('Refaire', 'Repeat')}</button></div></section>`;
}

// ---------- Exercise info ----------
function openExInfo(exId) {
  const ex = EXERCISES[exId];
  openSheet(html`<div class="stack ex-info">
    <p>${L(ex.d)}</p>
    <dl class="kv"><dt>${tt('Matériel', 'Equipment')}</dt><dd>${eq(ex.equip)}</dd></dl>
    <h4>${tt('Technique', 'Technique')}</h4><p>${L(ex.t)}</p>
    <h4>${tt('Erreurs fréquentes', 'Common mistakes')}</h4><p>${L(ex.m)}</p>
    <h4>${icon('knee')} ${tt('Précautions genou', 'Knee precautions')}</h4><p>${L(ex.k)}</p>
    ${when(startGuide(ex.type), html`<h4>${tt('Charge / intensité', 'Load / intensity')}</h4><p>${startGuide(ex.type)}</p>`)}
    ${when(ex.alt, html`<h4>${tt('Alternative plus facile', 'Easier alternative')}</h4><p><b>${L(EXERCISES[ex.alt]?.n)}</b> — ${L(EXERCISES[ex.alt]?.d)}</p>`)}
    ${when(ex.approval, html`<p class="note warn">${tt('Cet exercice nécessite l’accord explicite de votre kiné ou médecin du sport.', 'This exercise requires explicit approval from your physio or sports doctor.')}</p>`)}
    <p class="small muted">${tt('Règle de la douleur : une gêne ≤ 3/10 qui disparaît le lendemain est acceptable. Au-delà, réduisez ou arrêtez.', 'Pain rule: discomfort ≤ 3/10 that settles by the next morning is acceptable. Beyond that, reduce or stop.')}</p>
  </div>`, { title: L(ex.n) });
}

// ---------- Symptom check ----------
function openSymptomCheck(id) {
  const q = (name, fr, en) => html`<label class="yn"><span>${tt(fr, en)}</span><input type="checkbox" name="${name}" role="switch"></label>`;
  openSheet(html`<form data-submit="symptom-eval" data-id="${id}" class="stack">
    <h4>${tt('Genou', 'Knee')}</h4>
    ${q('swelling', 'Gonflement nouveau ou plus important ?', 'New or increased swelling?')}
    ${q('instability', 'Le genou a lâché / sensation d’instabilité ?', 'Knee gave way / felt unstable?')}
    ${q('locking', 'Blocage ou accrochage ?', 'Locking or catching?')}
    ${q('sharp', 'Douleur vive ?', 'Sharp pain?')}
    ${q('worse', 'Plus douloureux que la dernière fois ?', 'More painful than last time?')}
    <label class="field"><span>${tt('Douleur actuelle (0–10)', 'Current pain (0–10)')} : <b id="pv">0</b></span>
      <input type="range" name="pain" min="0" max="10" value="0" oninput="document.getElementById('pv').textContent=this.value"></label>
    <h4>${tt('Général', 'General')}</h4>
    ${q('chest', 'Douleur ou oppression dans la poitrine ?', 'Chest pain or tightness?')}
    ${q('dizzy', 'Vertiges ou malaise ?', 'Dizziness or faintness?')}
    ${q('breath', 'Essoufflement inhabituel au repos ?', 'Unusual breathlessness at rest?')}
    ${q('sick', 'Fièvre ou maladie ?', 'Fever or illness?')}
    <button class="btn primary block" type="submit">${tt('Valider', 'Submit')}</button>
  </form>`, { title: tt('Contrôle des symptômes', 'Symptom check') });
}

const REASON = {
  chest: () => tt('douleur thoracique', 'chest pain'), dizzy: () => tt('vertiges', 'dizziness'), breath: () => tt('essoufflement inhabituel', 'unusual breathlessness'),
  swelling: () => tt('gonflement', 'swelling'), instability: () => tt('instabilité', 'instability'), locking: () => tt('blocage', 'locking'), sharp: () => tt('douleur vive', 'sharp pain'),
  pain_high: () => tt('douleur ≥ 6/10', 'pain ≥ 6/10'), pain_mid: () => tt('douleur 4–5/10', 'pain 4–5/10'), worse: () => tt('douleur en hausse', 'worsening pain'), sick: () => tt('maladie', 'illness'), pain_low: () => tt('gêne légère', 'mild discomfort'),
};

async function evalSymptoms(form) {
  const id = form.dataset.id;
  const d = formData(form);
  d.pain = Number(d.pain);
  const r = evaluateSymptoms(d);
  const w = store.workout(id);
  const log = { ...ensureLog(w), symptoms: d, symptomLevel: r.level, symptomAt: new Date().toISOString() };
  closeAllSheets();
  if (r.level === 'go') {
    await store.updateWorkout(id, { log, inProgress: true });
    toast(r.reasons.length ? tt('OK — gêne légère : restez ≤ 3/10 pendant la séance', 'OK — mild discomfort: stay ≤ 3/10 during the session') : tt('Tout est bon. Bonne séance !', 'All good. Have a great session!'));
    return;
  }
  if (r.level === 'modify') {
    await store.updateWorkout(id, { log, variant: r.variant, inProgress: true }, { action: 'variant', to: r.variant });
    openSheet(html`<div class="stack"><p>${tt('Séance adaptée', 'Session adapted')} (${r.reasons.map((x) => REASON[x]()).join(', ')}) :
      <b>${r.variant === 'knee' ? tt('version genou — pas d’impact, flexion limitée, vélo à la place de la course.', 'knee version — no impact, limited flexion, bike instead of running.') : tt('séance de récupération légère.', 'light recovery session.')}</b></p>
      <p class="muted small">${tt('Aucune progression de charge aujourd’hui. Si la douleur augmente pendant la séance, arrêtez.', 'No load progression today. If pain increases during the session, stop.')}</p>
      <button class="btn primary block" data-act="close-sheet">${tt('Compris', 'Got it')}</button></div>`, { title: tt('Séance modifiée', 'Modified session') });
    return;
  }
  // stop
  await store.updateWorkout(id, { log, inProgress: false }, { action: 'status', to: 'stopped' });
  openSheet(html`<div class="stack">
    <div class="alert danger">${icon('alert')}<div><b>${tt('Arrêtez l’activité aujourd’hui', 'Stop the activity today')}</b>
    <p>${tt('Signalé', 'Reported')} : ${r.reasons.map((x) => REASON[x]()).join(', ')}.</p></div></div>
    ${r.medical === 'urgent'
      ? html`<p><b>${tt('Douleur thoracique, malaise ou essoufflement inhabituel : ne faites pas d’effort. Si c’est intense ou persistant, appelez les urgences (SAMU 115 / Protection civile 14) ou consultez immédiatement.', 'Chest pain, faintness or unusual breathlessness: do not exercise. If intense or persistent, call emergency services (SAMU 115 / Civil Protection 14) or see a doctor immediately.')}</b></p>`
      : html`<p>${tt('Ces signes au genou méritent l’avis de votre kiné ou de votre chirurgien avant de reprendre les exercices concernés. Glace, repos relatif et jambe surélevée en attendant.', 'These knee signs need your physio’s or surgeon’s advice before resuming the affected exercises. Ice, relative rest and leg elevation meanwhile.')}</p>`}
    <p class="small muted">${tt('Cette application ne pose pas de diagnostic.', 'This app does not diagnose.')}</p>
    <button class="btn block" data-act="stop-skip" data-id="${id}">${tt('Marquer la séance comme sautée (genou/santé)', 'Mark session skipped (knee/health)')}</button>
    ${when(r.medical !== 'urgent', html`<button class="btn block ghost" data-act="variant" data-id="${id}" data-variant="easy">${tt('Faire uniquement la mobilité douce (sans douleur)', 'Do gentle mobility only (pain-free)')}</button>`)}
  </div>`, { title: tt('Sécurité', 'Safety') });
}

// ---------- Rest timer ----------
let timerInt = null;
function startRest(sec) {
  if (!sec) return;
  clearInterval(timerInt);
  let left = sec;
  const draw = () => {
    const el = $('#rest-timer');
    if (!el) return;
    el.hidden = false;
    el.innerHTML = `<span>${tt('Repos', 'Rest')}</span><b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b><button class="btn tiny" data-act="rest-plus">+15 s</button><button class="btn tiny ghost" data-act="rest-stop">${tt('Passer', 'Skip')}</button>`;
  };
  draw();
  timerInt = setInterval(() => {
    left--;
    const el = $('#rest-timer');
    if (!el) { clearInterval(timerInt); return; }
    if (left <= 0) {
      clearInterval(timerInt);
      el.classList.add('ding'); el.innerHTML = `<b>${tt('C’est reparti !', 'Go!')}</b>`;
      navigator.vibrate?.([200, 100, 200]);
      setTimeout(() => { const e2 = $('#rest-timer'); if (e2) { e2.hidden = true; e2.classList.remove('ding'); } }, 2500);
      return;
    }
    draw();
  }, 1000);
  startRest.add = (n) => { left += n; draw(); };
}

// ---------- Logging helpers (silent saves keep focus while typing) ----------
async function saveLog(id, mutate, { rerender = false } = {}) {
  const w = deepClone(store.workout(id));
  w.log = ensureLog(w);
  mutate(w.log, w);
  if (!w.log.startedAt) w.log.startedAt = new Date().toISOString();
  if (w.status === 'planned' || w.status === 'postponed') w.inProgress = true;
  await store.commit([{ store: 'workouts', put: w }], { silent: !rerender });
  return w;
}

function openFinish(id) {
  const w = store.workout(id);
  const s = sessionOf(w);
  const l = ensureLog(w);
  const doneSets = l.exercises.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  const allSets = l.exercises.reduce((a, e) => a + e.sets.length, 0);
  const cardioMin = l.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + (Number(x.min) || 0), 0), 0);
  const cardioKm = l.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + (Number(x.km) || 0), 0), 0);
  const elapsed = l.startedAt ? Math.round((Date.now() - new Date(l.startedAt)) / 60000) : null;
  const dur = l.durationMin || (elapsed && elapsed < 240 ? elapsed : (cardioMin || s.durationMin));
  const isCardio = ['run', 'bike', 'swim', 'brick'].includes(s.sport) || s.kind === 'final';
  const partialDefault = allSets && doneSets < allSets * 0.8;
  const r = (name, max, val, lbl) => html`<label class="field"><span>${lbl} : <b id="v-${name}">${val}</b></span><input type="range" name="${name}" min="${name === 'kneePain' ? 0 : 1}" max="${max}" value="${val}" oninput="document.getElementById('v-${name}').textContent=this.value"></label>`;
  openSheet(html`<form data-submit="finish-save" data-id="${id}" class="stack">
    <p class="muted">${allSets ? `${doneSets}/${allSets} ${tt('séries validées', 'sets checked')}` : ''}</p>
    <fieldset class="chips"><legend>${tt('Statut', 'Status')}</legend>
      <label class="chip"><input type="radio" name="status" value="completed" ${!partialDefault ? 'checked' : ''}><span>${tt('Terminée', 'Completed')}</span></label>
      <label class="chip"><input type="radio" name="status" value="partial" ${partialDefault ? 'checked' : ''}><span>${tt('Partielle', 'Partial')}</span></label></fieldset>
    <label class="field"><span>${tt('Durée (min)', 'Duration (min)')}</span><input type="number" inputmode="numeric" name="durationMin" min="1" max="400" value="${dur}" required></label>
    ${when(isCardio, html`<label class="field"><span>${tt('Distance (km, optionnel)', 'Distance (km, optional)')}</span><input type="number" inputmode="decimal" step="0.01" name="distanceKm" min="0" value="${l.distanceKm || (cardioKm || '')}"></label>`)}
    ${r('rpe', 10, l.rpe || 6, tt('Effort global (1–10)', 'Overall effort (1–10)'))}
    ${r('kneePain', 10, l.kneePain ?? 0, tt('Douleur au genou pendant la séance (0–10)', 'Knee pain during session (0–10)'))}
    ${r('breathing', 5, l.breathing || 3, tt('Confort respiratoire (1 = très essoufflé, 5 = facile)', 'Breathing comfort (1 = very breathless, 5 = easy)'))}
    <label class="field"><span>${tt('Notes', 'Notes')}</span><textarea name="notes" rows="3" placeholder="${tt('Sensations, douleurs, fatigue…', 'How it felt, pain, fatigue…')}">${l.notes || ''}</textarea></label>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button>
  </form>`, { title: tt('Fin de séance', 'Finish session') });
}

registerActions({
  'ex-info': (el) => openExInfo(el.dataset.ex),
  'symptom-check': (el) => openSymptomCheck(el.dataset.id),
  'symptom-skip': async (el) => {
    const w = store.workout(el.dataset.id);
    await store.updateWorkout(w.id, { log: { ...ensureLog(w), symptomLevel: 'go', symptoms: { pain: 0 }, symptomAt: new Date().toISOString() }, inProgress: true });
  },
  'symptom-eval': (form) => evalSymptoms(form),
  'stop-skip': async (el) => {
    await store.updateWorkout(el.dataset.id, { status: 'skipped', skipReason: 'knee', inProgress: false }, { action: 'skip', reason: 'symptoms' });
    closeAllSheets();
    go('home');
  },
  wcheck: async (el) => {
    await saveLog(el.dataset.id, (log) => {
      const set = new Set(log.checks || []);
      if (el.checked) set.add(el.dataset.key); else set.delete(el.dataset.key);
      log.checks = [...set];
    });
  },
  'set-field': async (el) => {
    const v = el.value === '' ? '' : Number(String(el.value).replace(',', '.'));
    if (v !== '' && (Number.isNaN(v) || v < 0)) { toast(tt('Valeur invalide', 'Invalid value'), 'error'); return; }
    await saveLog(el.dataset.id, (log) => {
      const e = log.exercises.find((x) => x.idx === Number(el.dataset.idx));
      e.sets[Number(el.dataset.si)][el.dataset.field] = v;
      if (e.sets.length === 2 && store.workout(el.dataset.id) && sessionOf(store.workout(el.dataset.id)).main[e.idx]?.sides) {
        e.sides = e.sets.map((s) => Number(s.reps || s.kg || 0));
      }
    });
  },
  'set-done': async (el) => {
    const idx = Number(el.dataset.idx), si = Number(el.dataset.si);
    // read current input values from the row (in case "change" did not fire yet)
    const row = el.closest('.set');
    const vals = {};
    row.querySelectorAll('input[data-field]').forEach((i) => { if (i.value !== '') vals[i.dataset.field] = Number(String(i.value).replace(',', '.')); });
    let nowDone = false;
    await saveLog(el.dataset.id, (log, w) => {
      const e = log.exercises.find((x) => x.idx === idx);
      const set = e.sets[si];
      Object.assign(set, vals);
      set.done = !set.done;
      nowDone = set.done;
      // Fill target reps when left blank
      if (set.done && (set.reps === '' || set.reps === undefined) && !vals.min) {
        const m = sessionOf(w).main[idx];
        const n = parseInt(String(L(m.reps)), 10);
        if (!Number.isNaN(n) && !m.sides && !m.test) set.reps = n;
      }
      if (sessionOf(w).main[idx]?.sides) e.sides = e.sets.map((s) => Number(s.reps || s.kg || 0));
    }, { rerender: true });
    if (nowDone) startRest(Number(el.dataset.rest));
  },
  'add-set': async (el) => {
    await saveLog(el.dataset.id, (log) => {
      const e = log.exercises.find((x) => x.idx === Number(el.dataset.idx));
      const last = e.sets[e.sets.length - 1] || {};
      e.sets.push({ kg: last.kg || '', reps: '', done: false });
    }, { rerender: true });
  },
  'swap-ex': async (el) => {
    await saveLog(el.dataset.id, (log, w) => {
      const idx = Number(el.dataset.idx);
      log.swaps = { ...(log.swaps || {}), [idx]: el.dataset.to };
      if (sessionOf(w).main[idx].ex === el.dataset.to) delete log.swaps[idx];
      log.exercises = log.exercises.filter((x) => x.idx !== idx);
    }, { rerender: true });
  },
  'rest-plus': () => startRest.add?.(15),
  'rest-stop': () => { clearInterval(timerInt); const el = $('#rest-timer'); if (el) el.hidden = true; },
  'finish-sheet': (el) => openFinish(el.dataset.id),
  'finish-save': async (form) => {
    const d = formData(form);
    const id = form.dataset.id;
    const w = store.workout(id);
    const log = { ...ensureLog(w), durationMin: Number(d.durationMin), rpe: Number(d.rpe), kneePain: Number(d.kneePain), breathing: Number(d.breathing), notes: d.notes?.trim() || '', finishedAt: new Date().toISOString() };
    if (d.distanceKm) log.distanceKm = Number(String(d.distanceKm).replace(',', '.'));
    await store.updateWorkout(id, { status: d.status, inProgress: false, log }, { action: 'status', to: d.status });
    clearInterval(timerInt);
    closeAllSheets();
    if (log.kneePain >= 5) {
      openSheet(html`<div class="stack"><p>${tt('Douleur au genou élevée (≥ 5/10). Les prochaines séances ne progresseront pas en charge. Si la douleur est encore > 3/10 demain matin, ou s’il y a un gonflement, contactez votre kiné.', 'High knee pain (≥ 5/10). Upcoming sessions will not progress load. If pain is still > 3/10 tomorrow morning, or there is swelling, contact your physio.')}</p>
        <button class="btn primary block" data-act="close-sheet">OK</button></div>`, { title: tt('À surveiller', 'Keep an eye on it') });
    } else if (log.breathing <= 1) {
      openSheet(html`<div class="stack"><p>${tt('Vous étiez très essoufflé. La prochaine fois, ralentissez (marche autorisée). Si l’essoufflement s’accompagne de douleur thoracique, sifflement, vertige, ou s’aggrave, consultez un médecin.', 'You were very breathless. Next time slow down (walking is fine). If breathlessness comes with chest pain, wheezing, dizziness, or gets worse, see a doctor.')}</p>
        <button class="btn primary block" data-act="close-sheet">OK</button></div>`, { title: tt('Souffle', 'Breathing') });
      toast(tt('Séance enregistrée', 'Session saved'));
    } else {
      toast(tt('Séance enregistrée — bravo !', 'Session saved — well done!'));
    }
  },
});
