import * as store from '../../store.js';
import { S } from '../../store.js';
import { html, when, registerActions, toast } from '../dom.js';
import { tt, getLang, fmtDate } from '../../i18n.js';
import { icon, titleOf, durationOf } from '../common.js';
import { today, avg, diffDays, addDays } from '../../util.js';
import { answer, detectIntent } from '../../logic/coach.js';
import { DONE } from '../../logic/schedule.js';
import { dayTotals } from './home.js';
import { go } from '../nav.js';
import '../sessionActions.js';

const thread = []; // in-memory conversation for this visit

const QUESTIONS = [
  ['today', () => tt('Que dois-je faire aujourd’hui ?', 'What should I do today?')],
  ['missed', () => tt('J’ai manqué une séance', 'I missed a workout')],
  ['short', () => tt('Je n’ai que 30 minutes', 'I only have 30 minutes')],
  ['knee', () => tt('Mon genou est inconfortable', 'My knee feels uncomfortable')],
  ['tired', () => tt('Je suis trop fatigué', 'I am too tired')],
  ['weight', () => tt('Je ne prends pas de poids', 'I am not gaining weight')],
  ['busy', () => tt('Semaine chargée : réorganise', 'Busy week: reorganize')],
  ['tri', () => tt('Je progresse vers le triathlon ?', 'Am I on track for triathlon?')],
  ['breath', () => tt('Je suis très essoufflé', 'I get very breathless')],
  ['smoking', () => tt('Tabac et sport', 'Smoking and training')],
];

function ctx() {
  const t = today();
  const runs = S.workouts.filter((w) => DONE(w) && w.log?.breathing && diffDays(w.date, t) <= 28);
  const tg = store.targets();
  const logged = Array.from({ length: 14 }, (_, i) => addDays(t, -i - 1)).filter((d) => store.entriesOn(d).length);
  return {
    lang: getLang(), today: t, workouts: S.workouts, weights: S.weights, daily: store.dailyOf(t),
    nutritionState: store.meta('nutrition', {}), titleOf, durationOf, fmtDate,
    breathingTrend: runs.length ? Math.round(avg(runs.map((w) => w.log.breathing)) * 10) / 10 : null,
    foodAdherence: logged.length >= 5 ? logged.filter((d) => dayTotals(d).kcal >= tg.kcal * 0.9).length / logged.length : null,
  };
}

export function render() {
  return html`
  <header class="page-head"><div><div class="eyebrow">${tt('Basé sur vos données, sans IA externe', 'Based on your data, no external AI')}</div><h1>${tt('Coach', 'Coach')}</h1></div></header>
  <div class="chips-scroll">${QUESTIONS.map(([k, l]) => html`<button class="chip-btn" data-act="coach" data-intent="${k}">${l()}</button>`)}</div>
  <div class="thread">${thread.length ? thread.slice().reverse().map(bubble) : html`<div class="card"><p>${tt('Posez une question ou choisissez un sujet. Je réponds avec vos séances, votre poids, votre récupération et vos symptômes — et j’explique toujours pourquoi.', 'Ask a question or pick a topic. I answer using your sessions, weight, recovery and symptoms — and always explain why.')}</p>
    <p class="small muted">${tt('Je ne pose pas de diagnostic médical. En cas de symptôme inquiétant, consultez un professionnel.', 'I do not give medical diagnoses. For worrying symptoms, see a professional.')}</p></div>`}</div>
  <form class="coach-input" data-submit="coach-ask"><input name="q" placeholder="${tt('Écrire une question…', 'Type a question…')}" autocomplete="off" maxlength="200"><button class="btn primary" type="submit" aria-label="${tt('Envoyer', 'Send')}">${icon('chevR')}</button></form>`;
}

function bubble(m) {
  return html`<div class="msg">
    ${when(m.q, html`<div class="q">${m.q}</div>`)}
    <div class="a card"><h3>${m.a.title}</h3>${m.a.lines.map((l) => html`<p>${l}</p>`)}
      ${when(m.a.why.length, html`<div class="why-box small"><b>${tt('Pourquoi', 'Why')}</b><ul>${m.a.why.map((w) => html`<li>${w}</li>`)}</ul></div>`)}
      ${when(m.a.actions.length, html`<div class="row gap wrap">${m.a.actions.map((a) => html`<button class="btn small ${a === m.a.actions[0] ? 'primary' : ''}" data-act="coach-action" data-a='${JSON.stringify(a).replace(/'/g, '&#39;')}'>${a.label}</button>`)}</div>`)}</div></div>`;
}

function ask(intent, q) {
  thread.push({ q, a: answer(intent, ctx()) });
  if (thread.length > 20) thread.shift();
  window.dispatchEvent(new Event('rerender'));
}

registerActions({
  coach: (el) => {
    if (location.hash.startsWith('#/coach')) ask(el.dataset.intent, QUESTIONS.find(([k]) => k === el.dataset.intent)?.[1]());
    else { thread.push({ q: null, a: answer(el.dataset.intent, ctx()) }); go('coach'); }
  },
  'coach-ask': (form) => {
    const q = form.elements.q.value.trim();
    if (!q) return;
    ask(detectIntent(q), q);
  },
  'coach-action': async (el) => {
    const a = JSON.parse(el.dataset.a);
    switch (a.action) {
      case 'open-workout': go('workout', { id: a.id }); break;
      case 'go': go(a.route); break;
      case 'coach': ask(a.intent, null); break;
      case 'variant': await store.updateWorkout(a.id, { variant: a.variant }, { action: 'variant', to: a.variant }); toast(tt('Séance adaptée', 'Session adapted')); break;
      case 'kcal-adjust': await store.adjustCalories(a.delta, 'coach'); toast(tt('Objectif ajusté', 'Target adjusted')); break;
      default: {
        // Delegate to the shared session actions (gap-return, missed-flow, busy-week, symptom-check)
        const fake = document.createElement('button');
        fake.dataset.act = a.action === 'symptom-check' ? 'open-workout' : a.action;
        if (a.id) fake.dataset.id = a.id;
        document.body.appendChild(fake); fake.click(); fake.remove();
      }
    }
  },
});
