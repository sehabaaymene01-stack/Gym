// First-run setup. Personal data is entered here and stays on the device (nothing personal is in the code).
import * as store from '../../store.js';
import { html, when, registerActions, toast, formData } from '../dom.js';
import { tt, weekdayNames, setLang, getLang } from '../../i18n.js';
import { icon } from '../common.js';
import { today, addDays, weekday } from '../../util.js';
import { go } from '../nav.js';

let step = 0;
const draft = {};

export function render() {
  const steps = [welcome, me, knee, schedule, sports];
  return html`<div class="onb">
    <div class="onb-progress">${steps.map((_, i) => html`<i class="${i <= step ? 'on' : ''}"></i>`)}</div>
    ${steps[step]()}
  </div>`;
}

const v = (k, d = '') => (draft[k] !== undefined ? draft[k] : d);
const opt = (val, cur, label) => html`<option value="${val}" ${String(val) === String(cur) ? 'selected' : ''}>${label}</option>`;

function welcome() {
  return html`<section class="stack">
    <div class="onb-logo">${icon('tri')}</div>
    <h1>${tt('Votre coach personnel', 'Your personal coach')}</h1>
    <p>${tt('Reconstruire la force après le LCA, regagner la forme, prendre du muscle avec une alimentation algérienne abordable, puis préparer le triathlon — à votre rythme.', 'Rebuild strength after ACL surgery, regain fitness, build muscle with affordable Algerian food, then prepare for triathlon — at your pace.')}</p>
    <div class="card"><p class="small">${tt('Vos données restent sur cet iPhone. Pas de compte, pas d’abonnement.', 'Your data stays on this iPhone. No account, no subscription.')}</p>
    <p class="small">${tt('Cette app ne remplace pas votre médecin ou votre kiné et ne pose aucun diagnostic. Elle reste prudente et vous dit quand demander un avis professionnel.', 'This app does not replace your doctor or physio and does not diagnose. It stays conservative and tells you when to seek professional advice.')}</p></div>
    <div class="seg">${[['fr', 'Français'], ['en', 'English']].map(([l, n]) => html`<button class="seg-btn ${getLang() === l ? 'on' : ''}" data-act="onb-lang" data-l="${l}">${n}</button>`)}</div>
    <button class="btn primary block" data-act="onb-next">${tt('Commencer', 'Get started')}</button>
    <label class="btn ghost block file-btn">${tt('J’ai une sauvegarde à restaurer', 'I have a backup to restore')}<input type="file" accept="application/json,.json" data-change="restore" hidden></label>
  </section>`;
}

function me() {
  return html`<form class="stack" data-submit="onb-me">
    <h2>${tt('Vous', 'You')}</h2>
    <label class="field"><span>${tt('Prénom (optionnel)', 'First name (optional)')}</span><input name="name" value="${v('name')}" maxlength="30"></label>
    <div class="grid2">
      <label class="field"><span>${tt('Âge', 'Age')}</span><input type="number" inputmode="numeric" name="age" min="14" max="90" value="${v('age')}" required></label>
      <label class="field"><span>${tt('Taille (cm)', 'Height (cm)')}</span><input type="number" inputmode="numeric" name="heightCm" min="120" max="230" value="${v('heightCm')}" required></label>
      <label class="field"><span>${tt('Poids (kg)', 'Weight (kg)')}</span><input type="number" inputmode="decimal" step="0.1" name="weightKg" min="30" max="200" value="${v('weightKg')}" required></label>
      <label class="field"><span>${tt('Poids visé (kg)', 'Target (kg)')}</span><input type="number" inputmode="decimal" step="0.5" name="targetKg" min="30" max="200" value="${v('targetKg')}" required></label>
    </div>
    <label class="field"><span>${tt('Activité au travail', 'Activity at work')}</span><select name="job">
      ${opt('sedentary', v('job', 'light'), tt('Assis (bureau)', 'Seated (desk)'))}${opt('light', v('job', 'light'), tt('Léger (un peu debout)', 'Light (some standing)'))}${opt('active', v('job', 'light'), tt('Actif (debout, marche)', 'Active (standing, walking)'))}${opt('heavy', v('job', 'light'), tt('Physique (port de charges)', 'Physical (lifting)'))}</select></label>
    <label class="check-line"><input type="checkbox" name="trackSmoking" ${v('trackSmoking') ? 'checked' : ''}> ${tt('Je veux suivre ma consommation de tabac (optionnel, sans jugement)', 'I want to track smoking (optional, no judgment)')}</label>
    ${nav()}
  </form>`;
}

function knee() {
  return html`<form class="stack" data-submit="onb-knee">
    <h2>${tt('Votre genou', 'Your knee')}</h2>
    <div class="grid2">
      <label class="field"><span>${tt('Genou opéré', 'Operated knee')}</span><select name="side">${opt('right', v('side', 'right'), tt('Droit', 'Right'))}${opt('left', v('side', 'right'), tt('Gauche', 'Left'))}</select></label>
      <label class="field"><span>${tt('Greffe', 'Graft')}</span><select name="graft">${opt('hamstring', v('graft', 'unknown'), tt('Ischio-jambiers', 'Hamstring'))}${opt('patellar', v('graft', 'unknown'), tt('Tendon rotulien', 'Patellar tendon'))}${opt('quad', v('graft', 'unknown'), tt('Tendon quadricipital', 'Quadriceps tendon'))}${opt('allograft', v('graft', 'unknown'), tt('Donneur', 'Allograft'))}${opt('unknown', v('graft', 'unknown'), tt('Je ne sais pas', 'Not sure'))}</select></label>
      <label class="field"><span>${tt('Mois de l’opération', 'Surgery month')}</span><input type="month" name="surgeryMonth" value="${v('surgeryMonth')}"></label>
      <label class="field"><span>${tt('Ménisque', 'Meniscus')}</span><select name="meniscus">${opt('unknown', v('meniscus', 'unknown'), tt('Je ne sais pas', 'Not sure'))}${opt('none', v('meniscus', 'unknown'), tt('Rien de signalé', 'Nothing reported'))}${opt('repair', v('meniscus', 'unknown'), tt('Suturé', 'Repaired'))}${opt('trim', v('meniscus', 'unknown'), tt('Retiré en partie', 'Trimmed'))}</select></label>
    </div>
    <label class="check-line"><input type="checkbox" name="cleared" ${v('cleared', true) ? 'checked' : ''}> ${tt('Mon médecin m’a autorisé la salle de sport et la course', 'My doctor cleared me for the gym and running')}</label>
    <label class="check-line"><input type="checkbox" name="plyoApproved" ${v('plyoApproved') ? 'checked' : ''}> ${tt('Mon kiné a déjà autorisé les sauts / réceptions (sinon laissez décoché)', 'My physio already approved jumping / landing (otherwise leave unticked)')}</label>
    <div class="note small">${tt('Le programme commence prudemment : extension du genou chaque jour, force progressive sans flexion profonde douloureuse, course/marche à allure facile, aucun saut ni sprint sans accord du kiné. Avant chaque séance, un contrôle des symptômes adapte ou arrête la séance si besoin.', 'The plan starts conservatively: daily knee extension work, progressive strength without painful deep flexion, easy run/walk, no jumping or sprinting without physio approval. Before each session, a symptom check adapts or stops it if needed.')}</div>
    ${nav()}
  </form>`;
}

function nextWeekday(wd) {
  const t = today();
  return addDays(t, (wd - weekday(t) + 7) % 7);
}

function schedule() {
  const names = weekdayNames(false);
  const days = v('trainingDays', [6, 1, 3, 4]);
  return html`<form class="stack" data-submit="onb-schedule">
    <h2>${tt('Votre semaine', 'Your week')}</h2>
    <p class="muted">${tt('Quels jours pouvez-vous vous entraîner ? (4 recommandés)', 'Which days can you train? (4 recommended)')}</p>
    <div class="chips">${[6, 0, 1, 2, 3, 4, 5].map((d) => html`<label class="chip"><input type="checkbox" name="days" value="${d}" data-multi ${days.includes(d) ? 'checked' : ''}><span>${names[d]}</span></label>`)}</div>
    <div class="grid2">
      <label class="field"><span>${tt('Heure habituelle', 'Usual time')}</span><input type="time" name="time" value="${v('time', '18:00')}" required></label>
      <label class="field"><span>${tt('Début du programme', 'Program start')}</span><input type="date" name="startDate" value="${v('startDate', today())}" min="${addDays(today(), -7)}" required></label>
    </div>
    <p class="small muted">${tt('Tout reste modifiable : chaque séance peut être déplacée, raccourcie ou remplacée.', 'Everything stays editable: every session can be moved, shortened or replaced.')}</p>
    ${nav()}
  </form>`;
}

function sports() {
  return html`<form class="stack" data-submit="onb-finish">
    <h2>${tt('Natation & vélo', 'Swimming & cycling')}</h2>
    <label class="field"><span>${tt('Accès à une piscine', 'Pool access')}</span><select name="poolAccess">${opt('unknown', v('poolAccess', 'unknown'), tt('Je ne sais pas encore', 'Not sure yet'))}${opt('yes', v('poolAccess', 'unknown'), tt('Oui', 'Yes'))}${opt('no', v('poolAccess', 'unknown'), tt('Non', 'No'))}</select></label>
    <label class="field"><span>${tt('Niveau en natation', 'Swimming level')}</span><select name="swimAbility">${opt('unknown', v('swimAbility', 'unknown'), tt('Je ne sais pas', 'Not sure'))}${opt('none', v('swimAbility', 'unknown'), tt('Je ne sais pas nager', 'I cannot swim'))}${opt('basic', v('swimAbility', 'unknown'), tt('Un peu (25–50 m)', 'A little (25–50 m)'))}${opt('comfortable', v('swimAbility', 'unknown'), tt('À l’aise (200 m +)', 'Comfortable (200 m +)'))}</select></label>
    <label class="field"><span>${tt('Vélo', 'Bike')}</span><select name="bikeAccess">${opt('stationary', v('bikeAccess', 'stationary'), tt('Vélo d’appartement (salle)', 'Stationary bike (gym)'))}${opt('road', v('bikeAccess', 'stationary'), tt('Vélo + itinéraire sûr', 'Bike + safe route'))}${opt('none', v('bikeAccess', 'stationary'), tt('Aucun', 'None'))}</select></label>
    <p class="small muted">${tt('Si vous ne savez pas, choisissez « Je ne sais pas » : les séances de natation resteront de l’aisance aquatique en petit bain, jamais seul.', 'If unsure, choose “Not sure”: swim sessions stay as shallow-water confidence work, never alone.')}</p>
    <div class="row gap"><button type="button" class="btn ghost" data-act="onb-back">${tt('Retour', 'Back')}</button>
    <button class="btn primary grow" type="submit">${tt('Créer mon programme', 'Create my program')}</button></div>
  </form>`;
}

function nav() {
  return html`<div class="row gap"><button type="button" class="btn ghost" data-act="onb-back">${tt('Retour', 'Back')}</button><button class="btn primary grow" type="submit">${tt('Suivant', 'Next')}</button></div>`;
}

const rerender = () => window.dispatchEvent(new Event('rerender'));
const num = (x) => Number(String(x).replace(',', '.'));

registerActions({
  'onb-lang': async (el) => { setLang(el.dataset.l); draft.lang = el.dataset.l; rerender(); },
  'onb-next': () => { step = 1; rerender(); },
  'onb-back': () => { step = Math.max(0, step - 1); rerender(); },
  'onb-me': (f) => { const d = formData(f); Object.assign(draft, { name: d.name.trim(), age: num(d.age), heightCm: num(d.heightCm), weightKg: num(d.weightKg), targetKg: num(d.targetKg), job: d.job, trackSmoking: d.trackSmoking }); step = 2; rerender(); },
  'onb-knee': (f) => { const d = formData(f); Object.assign(draft, d); step = 3; rerender(); },
  'onb-schedule': (f) => {
    const d = formData(f);
    const days = (d.days || []).map(Number);
    if (days.length < 3 || days.length > 6) { toast(tt('Choisissez 3 à 6 jours', 'Choose 3 to 6 days'), 'error'); return; }
    Object.assign(draft, { trainingDays: days, time: d.time, startDate: d.startDate });
    step = 4; rerender();
  },
  'onb-finish': async (f) => {
    const d = formData(f);
    Object.assign(draft, d);
    const profile = { name: draft.name, age: draft.age, heightCm: draft.heightCm, weightKg: draft.weightKg, targetKg: draft.targetKg, sex: 'male', job: draft.job, side: draft.side, graft: draft.graft, surgeryMonth: draft.surgeryMonth, meniscus: draft.meniscus, cleared: draft.cleared };
    const settings = { lang: getLang(), trainingDays: draft.trainingDays, time: draft.time, startDate: draft.startDate, poolAccess: draft.poolAccess, swimAbility: draft.swimAbility, bikeAccess: draft.bikeAccess, plyoApproved: !!draft.plyoApproved, trackSmoking: !!draft.trackSmoking };
    await store.completeOnboarding(profile, settings);
    step = 0;
    toast(tt('Programme créé : 26 semaines', 'Program created: 26 weeks'));
    go('home');
  },
});

export { nextWeekday, when };
