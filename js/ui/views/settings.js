import * as store from '../../store.js';
import { S, APP_VERSION } from '../../store.js';
import { html, when, registerActions, openSheet, closeSheet, closeAllSheets, toast, formData, confirmSheet, download } from '../dom.js';
import { tt, L, fmtDate, weekdayNames, setLang } from '../../i18n.js';
import { icon, segmented, titleOf, durationOf } from '../common.js';
import { today, addDays, diffDays } from '../../util.js';
import { workoutsCSV, toCSV, validateBackup } from '../../logic/backup.js';
import { buildICS } from '../../logic/ics.js';
import { setParam, go } from '../nav.js';
import { ACTIVE } from '../../logic/schedule.js';

export function render(params) {
  const tab = params.tab || 'profile';
  return html`
  <header class="page-head sub"><button class="icon-btn" data-act="back" aria-label="${tt('Retour', 'Back')}">${icon('chevL')}</button>
    <div class="grow"><h1>${tt('Profil & réglages', 'Profile & settings')}</h1></div></header>
  ${segmented('tab', [['profile', tt('Profil', 'Profile')], ['schedule', tt('Planning', 'Schedule')], ['reminders', tt('Rappels', 'Reminders')], ['data', tt('Données', 'Data')]], tab, 'set-tab')}
  ${tab === 'profile' ? profileTab() : tab === 'schedule' ? scheduleTab() : tab === 'reminders' ? remindersTab() : dataTab()}`;
}

const opt = (v, cur, label) => html`<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;

function profileTab() {
  const p = store.profile();
  const st = store.settings();
  const tg = store.targets();
  return html`
  <form class="card stack" data-submit="profile-save">
    <h3>${tt('Moi', 'Me')}</h3>
    <div class="grid2">
      <label class="field"><span>${tt('Prénom (optionnel)', 'First name (optional)')}</span><input name="name" value="${p.name || ''}" maxlength="30"></label>
      <label class="field"><span>${tt('Âge', 'Age')}</span><input type="number" inputmode="numeric" name="age" min="14" max="90" value="${p.age}" required></label>
      <label class="field"><span>${tt('Taille (cm)', 'Height (cm)')}</span><input type="number" inputmode="numeric" name="heightCm" min="120" max="230" value="${p.heightCm}" required></label>
      <label class="field"><span>${tt('Poids actuel (kg)', 'Current weight (kg)')}</span><input type="number" inputmode="decimal" step="0.1" name="weightKg" min="30" max="200" value="${p.weightKg}" required></label>
      <label class="field"><span>${tt('Poids visé (kg)', 'Target weight (kg)')}</span><input type="number" inputmode="decimal" step="0.5" name="targetKg" min="30" max="200" value="${p.targetKg}" required></label>
      <label class="field"><span>${tt('Activité au travail', 'Activity at work')}</span><select name="job">
        ${opt('sedentary', p.job, tt('Assis (bureau)', 'Seated (desk)'))}${opt('light', p.job, tt('Léger (un peu debout)', 'Light (some standing)'))}${opt('active', p.job, tt('Actif (debout, marche)', 'Active (standing, walking)'))}${opt('heavy', p.job, tt('Physique (port de charges)', 'Physical (lifting)'))}</select></label>
    </div>
    <h3>${tt('Genou', 'Knee')}</h3>
    <div class="grid2">
      <label class="field"><span>${tt('Genou opéré', 'Operated knee')}</span><select name="side">${opt('right', p.side, tt('Droit', 'Right'))}${opt('left', p.side, tt('Gauche', 'Left'))}</select></label>
      <label class="field"><span>${tt('Greffe', 'Graft')}</span><select name="graft">${opt('hamstring', p.graft, tt('Ischio-jambiers', 'Hamstring'))}${opt('patellar', p.graft, tt('Tendon rotulien', 'Patellar tendon'))}${opt('quad', p.graft, tt('Tendon quadricipital', 'Quadriceps tendon'))}${opt('allograft', p.graft, tt('Greffe de donneur', 'Allograft'))}${opt('unknown', p.graft, tt('Je ne sais pas', 'Not sure'))}</select></label>
      <label class="field"><span>${tt('Date de l’opération (environ)', 'Surgery date (approx.)')}</span><input type="month" name="surgeryMonth" value="${p.surgeryMonth || ''}"></label>
      <label class="field"><span>${tt('Ménisque', 'Meniscus')}</span><select name="meniscus">${opt('unknown', p.meniscus, tt('Je ne sais pas', 'Not sure'))}${opt('none', p.meniscus, tt('Rien de signalé', 'Nothing reported'))}${opt('repair', p.meniscus, tt('Suture (réparé)', 'Repaired'))}${opt('trim', p.meniscus, tt('Retiré en partie', 'Trimmed'))}</select></label>
    </div>
    <label class="check-line"><input type="checkbox" name="plyoApproved" ${st.plyoApproved ? 'checked' : ''}> ${tt('Mon kiné / chirurgien a autorisé les sauts et exercices de réception (débloque ces exercices à partir de la phase 4).', 'My physio / surgeon approved jumping and landing drills (unlocks them from phase 4).')}</label>
    ${when(p.meniscus === 'repair', html`<p class="note warn">${tt('Suture méniscale : demandez à votre chirurgien s’il y a une limite de flexion profonde sous charge.', 'Meniscus repair: ask your surgeon whether loaded deep flexion is restricted.')}</p>`)}
    ${when(p.meniscus === 'unknown' || p.graft === 'unknown', html`<p class="note">${tt('Info utile à demander (compte rendu opératoire) : type de greffe et geste sur le ménisque. En attendant, le programme reste prudent.', 'Useful to ask (surgery report): graft type and meniscus procedure. Meanwhile the plan stays conservative.')}</p>`)}
    <h3>${tt('Nutrition', 'Nutrition')}</h3>
    <label class="field"><span>${tt('Surplus calorique', 'Calorie surplus')}</span><select name="surplus">${opt(200, st.surplus, '+200 kcal (' + tt('prudent', 'cautious') + ')')}${opt(300, st.surplus, '+300 kcal (' + tt('recommandé', 'recommended') + ')')}${opt(400, st.surplus, '+400 kcal (' + tt('si le poids stagne', 'if weight stalls') + ')')}</select></label>
    <p class="small muted">${tt('Estimation actuelle', 'Current estimate')} : ${tg.kcal} kcal · ${tg.protein} g ${tt('protéines', 'protein')} · ${tg.carbs} g ${tt('glucides', 'carbs')} · ${tg.fat} g ${tt('lipides', 'fat')} · ${tg.fiber} g ${tt('fibres', 'fiber')} · ${(tg.waterMl / 1000).toFixed(1)} L ${tt('d’eau', 'water')}.
      ${tt('Repas : 4–5 par jour ; un repas riche en glucides 1–3 h avant la séance (ou lben + dattes 60 min avant), et un repas avec 25–40 g de protéines dans les 2 h après.', 'Meals: 4–5 per day; a carb-rich meal 1–3 h before training (or lben + dates 60 min before), and a meal with 25–40 g protein within 2 h after.')}</p>
    <h3>${tt('Tabac (optionnel)', 'Smoking (optional)')}</h3>
    <label class="check-line"><input type="checkbox" name="trackSmoking" ${st.trackSmoking ? 'checked' : ''}> ${tt('Suivre le nombre de cigarettes par jour (sans jugement, jamais obligatoire)', 'Track cigarettes per day (no judgment, never required)')}</label>
    <h3>${tt('Langue', 'Language')}</h3>
    <select class="select" name="lang">${opt('fr', st.lang, 'Français')}${opt('en', st.lang, 'English')}</select>
    <button class="btn primary block" type="submit">${tt('Enregistrer', 'Save')}</button>
  </form>
  <section class="card"><h3>${tt('Sécurité & limites', 'Safety & limits')}</h3>
    <p class="small">${tt('Cette application est un outil d’entraînement personnel. Elle ne diagnostique pas, ne traite pas et ne donne pas d’autorisation médicale pour votre genou ou votre respiration. Les exercices marqués « kiné » demandent l’accord d’un professionnel. En cas de gonflement, instabilité, blocage, douleur vive, douleur thoracique, malaise ou essoufflement inhabituel : arrêtez et consultez.', 'This app is a personal training tool. It does not diagnose, treat or medically clear your knee or breathing. Exercises marked “physio” need professional approval. With swelling, instability, locking, sharp pain, chest pain, faintness or unusual breathlessness: stop and seek medical advice.')}</p>
    <p class="small muted">${tt('Version', 'Version')} ${APP_VERSION}</p>
  </section>`;
}

function scheduleTab() {
  const st = store.settings();
  const names = weekdayNames(false);
  const order = [6, 0, 1, 2, 3, 4, 5];
  return html`<form class="card stack" data-submit="schedule-preview">
    <h3>${tt('Jours d’entraînement', 'Training days')}</h3>
    <div class="chips">${order.map((d) => html`<label class="chip"><input type="checkbox" name="days" value="${d}" data-multi ${st.trainingDays.includes(d) ? 'checked' : ''}><span>${names[d]}</span></label>`)}</div>
    <p class="small muted">${tt('3 à 6 jours. 4 jours est l’idéal pour commencer.', '3 to 6 days. 4 days is ideal to start.')}</p>
    <label class="field"><span>${tt('Heure habituelle', 'Usual time')}</span><input type="time" name="time" value="${st.time}" required></label>
    <p class="small muted">${tt('Le changement s’applique aux séances futures non modifiées. Vos séances déplacées ou faites ne changent pas. Un aperçu est affiché avant.', 'Changes apply to future untouched sessions. Moved or completed sessions do not change. A preview is shown first.')}</p>
    <button class="btn primary block" type="submit">${tt('Aperçu des changements', 'Preview changes')}</button>
  </form>
  <section class="card"><h3>${tt('Début du programme', 'Program start')}</h3><p>${fmtDate(st.startDate)} · ${tt('fin prévue', 'planned end')} ${fmtDate(S.workouts[S.workouts.length - 1]?.date || st.startDate)}</p></section>`;
}

export async function previewSettingsChange(patch) {
  const pv = store.previewRegenerate(patch);
  const removedFuture = pv.remove.length;
  const ok = await confirmSheet({
    title: tt('Mettre à jour le programme ?', 'Update the program?'),
    body: tt(`${removedFuture} séance(s) future(s) non modifiée(s) seront recalculées selon vos nouveaux réglages (à partir de la semaine ${pv.fromWeek + 1}). Les séances faites, déplacées ou modifiées sont conservées.`,
      `${removedFuture} future untouched session(s) will be recalculated with your new settings (from week ${pv.fromWeek + 1}). Completed, moved or modified sessions are kept.`),
    ok: tt('Appliquer', 'Apply'),
  });
  if (!ok) return false;
  await store.applyRegenerate(patch, pv);
  toast(tt('Programme mis à jour', 'Program updated'));
  return true;
}

function remindersTab() {
  const r = store.settings().reminders;
  const names = weekdayNames(false);
  return html`
  <section class="card"><h3>${icon('info')} ${tt('Comment fonctionnent les rappels sur iPhone', 'How reminders work on iPhone')}</h3>
    <p class="small">${tt('Une web app sur iPhone ne peut pas programmer de notifications quand elle est fermée sans un serveur payant. La solution fiable et gratuite : exporter vos rappels dans l’app Calendrier de l’iPhone, qui vous alerte même quand cette app est fermée.', 'A web app on iPhone cannot schedule notifications while closed without a paid server. The reliable, free solution: export your reminders into the iPhone Calendar app, which alerts you even when this app is closed.')}</p>
    <p class="small">${tt('Après un changement de planning, réexportez : iOS remplace les événements existants (mêmes identifiants).', 'After schedule changes, export again: iOS replaces existing events (same identifiers).')}</p>
    <p class="small muted">${tt('Aucun rappel n’est envoyé pour « rattraper » une séance manquée.', 'No reminder is ever sent to “catch up” a missed session.')}</p>
  </section>
  <form class="card stack" data-submit="reminders-save">
    ${rem('workout', tt('Séances', 'Workouts'), r.workout.on, html`<label class="field"><span>${tt('Minutes avant', 'Minutes before')}</span><select name="workout_min">${[15, 30, 60, 120].map((m) => opt(m, r.workout.min, m + ' min'))}</select></label>`)}
    ${rem('meals', tt('Repas', 'Meals'), r.meals.on, html`<label class="field"><span>${tt('Heures (séparées par des virgules)', 'Times (comma separated)')}</span><input name="meals_times" value="${r.meals.times.join(', ')}"></label>`)}
    ${rem('water', tt('Hydratation', 'Hydration'), r.water.on, html`<label class="field"><span>${tt('Heures', 'Times')}</span><input name="water_times" value="${r.water.times.join(', ')}"></label>`)}
    ${rem('weigh', tt('Pesée', 'Weigh-in'), r.weigh.on, html`<div class="grid2"><label class="field"><span>${tt('Heure', 'Time')}</span><input type="time" name="weigh_time" value="${r.weigh.time}"></label>
      <div class="chips">${[6, 0, 1, 2, 3, 4, 5].map((d) => html`<label class="chip small"><input type="checkbox" name="weigh_days" value="${d}" data-multi ${r.weigh.days.includes(d) ? 'checked' : ''}><span>${names[d].slice(0, 3)}</span></label>`)}</div></div>`)}
    ${rem('review', tt('Bilan hebdomadaire', 'Weekly review'), r.review.on, dayTime('review', r.review, names))}
    ${rem('grocery', tt('Courses', 'Groceries'), r.grocery.on, dayTime('grocery', r.grocery, names))}
    <p class="small muted">${tt('Les jours de récupération apparaissent dans le calendrier exporté comme séances légères.', 'Recovery days appear in the exported calendar as light sessions.')}</p>
    <button class="btn primary block" type="submit">${tt('Enregistrer et exporter vers Calendrier', 'Save and export to Calendar')}</button>
  </form>`;
}
function rem(k, label, on, body) {
  return html`<fieldset class="rem"><label class="yn"><b>${label}</b><input type="checkbox" role="switch" name="${k}_on" ${on ? 'checked' : ''}></label>${body}</fieldset>`;
}
function dayTime(k, v, names) {
  return html`<div class="grid2"><label class="field"><span>${tt('Jour', 'Day')}</span><select name="${k}_day">${[6, 0, 1, 2, 3, 4, 5].map((d) => opt(d, v.day, names[d]))}</select></label>
    <label class="field"><span>${tt('Heure', 'Time')}</span><input type="time" name="${k}_time" value="${v.time}"></label></div>`;
}

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export function reminderEvents() {
  const r = store.settings().reminders;
  const t = today();
  const ev = [];
  if (r.workout.on) {
    for (const w of S.workouts.filter((x) => ACTIVE(x) && x.date >= t && x.date <= addDays(t, 60))) {
      ev.push({ uid: w.id, date: w.date, time: w.time, durationMin: durationOf(w), title: `🏋 ${titleOf(w)}`, description: tt('Ouvrez l’app Forme pour le détail.', 'Open the Forme app for details.'), alarmMin: r.workout.min });
    }
  }
  const daily = (key, times, title) => times.forEach((tm, i) => ev.push({ uid: `${key}${i}`, date: t, time: tm, durationMin: 5, title, rrule: 'FREQ=DAILY', alarmMin: 0 }));
  if (r.meals.on) daily('meal', r.meals.times, tt('🍽 Repas', '🍽 Meal'));
  if (r.water.on) daily('water', r.water.times, tt('💧 Boire un verre d’eau', '💧 Drink a glass of water'));
  if (r.weigh.on && r.weigh.days.length) ev.push({ uid: 'weigh', date: t, time: r.weigh.time, durationMin: 5, title: tt('⚖ Pesée (à jeun)', '⚖ Weigh-in (before eating)'), rrule: `FREQ=WEEKLY;BYDAY=${r.weigh.days.map((d) => BYDAY[d]).join(',')}`, alarmMin: 0 });
  if (r.review.on) ev.push({ uid: 'review', date: t, time: r.review.time, durationMin: 10, title: tt('📊 Bilan de la semaine', '📊 Weekly review'), rrule: `FREQ=WEEKLY;BYDAY=${BYDAY[r.review.day]}`, alarmMin: 0 });
  if (r.grocery.on) ev.push({ uid: 'grocery', date: t, time: r.grocery.time, durationMin: 30, title: tt('🛒 Courses de la semaine', '🛒 Weekly groceries'), rrule: `FREQ=WEEKLY;BYDAY=${BYDAY[r.grocery.day]}`, alarmMin: 0 });
  return ev;
}

function dataTab() {
  const st = store.settings();
  const counts = { workouts: S.workouts.filter((w) => w.status === 'completed' || w.status === 'partial').length, food: S.foodEntries.length, weights: S.weights.length };
  return html`
  <section class="card stack"><h3>${tt('Sauvegarde', 'Backup')}</h3>
    <p class="small">${tt('Vos données restent sur votre iPhone (aucun compte, aucun serveur). Faites une sauvegarde régulière : le fichier peut être enregistré dans iCloud Drive via « Enregistrer dans Fichiers ».', 'Your data stays on your iPhone (no account, no server). Back up regularly: save the file to iCloud Drive via “Save to Files”.')}</p>
    <p class="small muted">${tt('Dernière sauvegarde', 'Last backup')} : ${st.lastBackup ? new Date(st.lastBackup).toLocaleString() : tt('jamais', 'never')} · ${counts.workouts} ${tt('séances faites', 'sessions done')}, ${counts.food} ${tt('aliments notés', 'food entries')}, ${counts.weights} ${tt('pesées', 'weigh-ins')}</p>
    <button class="btn primary block" data-act="backup">${tt('Sauvegarder maintenant (JSON)', 'Back up now (JSON)')}</button>
    <label class="btn block file-btn">${tt('Restaurer une sauvegarde…', 'Restore a backup…')}<input type="file" accept="application/json,.json" data-change="restore" hidden></label>
  </section>
  <section class="card stack"><h3>${tt('Export tableur (CSV)', 'Spreadsheet export (CSV)')}</h3>
    <div class="grid2"><button class="btn" data-act="csv" data-k="workouts">${tt('Séances', 'Workouts')}</button><button class="btn" data-act="csv" data-k="weights">${tt('Poids', 'Weight')}</button>
    <button class="btn" data-act="csv" data-k="food">${tt('Alimentation', 'Food')}</button><button class="btn" data-act="csv" data-k="daily">${tt('Récupération', 'Recovery')}</button></div>
  </section>
  <section class="card stack"><h3>${tt('Stockage', 'Storage')}</h3><p class="small" id="storage-info">…</p>
    <p class="small muted">${tt('Important : installez l’app sur l’écran d’accueil. Safari peut effacer les données des sites non installés après 7 jours sans visite.', 'Important: install the app on your Home Screen. Safari may erase data of non-installed sites after 7 days without a visit.')}</p></section>
  <section class="card stack"><h3>${tt('Zone sensible', 'Danger zone')}</h3>
    <button class="btn danger block" data-act="reset-all">${tt('Tout effacer et recommencer', 'Erase everything and start over')}</button></section>`;
}

export function mount(root, params) {
  if (params.tab === 'data') {
    const el = root.querySelector('#storage-info');
    (async () => {
      const persisted = await navigator.storage?.persisted?.().catch(() => false);
      const est = await navigator.storage?.estimate?.().catch(() => null);
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      el.textContent = `${standalone ? tt('App installée ✓', 'App installed ✓') : tt('Ouvert dans le navigateur (pas installé)', 'Opened in the browser (not installed)')} · ${persisted ? tt('stockage persistant ✓', 'persistent storage ✓') : tt('stockage standard', 'standard storage')}${est ? ` · ${(est.usage / 1024 / 1024).toFixed(1)} Mo ${tt('utilisés', 'used')}` : ''}`;
    })();
  }
}

registerActions({
  'set-tab': (el) => setParam('tab', el.dataset.value),
  'profile-save': async (form) => {
    const d = formData(form);
    const p = store.profile();
    const num = (k) => Number(String(d[k]).replace(',', '.'));
    const np = { ...p, name: d.name.trim(), age: num('age'), heightCm: num('heightCm'), weightKg: num('weightKg'), targetKg: num('targetKg'), job: d.job, side: d.side, graft: d.graft, surgeryMonth: d.surgeryMonth, meniscus: d.meniscus };
    const ops = [{ store: 'meta', put: { key: 'profile', value: np } }];
    if (np.weightKg !== p.weightKg) ops.push({ store: 'weights', put: { date: today(), kg: np.weightKg } });
    const ns = { ...store.settings(), plyoApproved: d.plyoApproved, trackSmoking: d.trackSmoking, surplus: Number(d.surplus), lang: d.lang };
    ops.push({ store: 'meta', put: { key: 'settings', value: ns } });
    await store.commit(ops);
    setLang(ns.lang);
    toast(tt('Enregistré', 'Saved'));
  },
  'schedule-preview': async (form) => {
    const d = formData(form);
    const days = (d.days || []).map(Number);
    if (days.length < 3 || days.length > 6) { toast(tt('Choisissez 3 à 6 jours', 'Choose 3 to 6 days'), 'error'); return; }
    await previewSettingsChange({ trainingDays: days, time: d.time });
  },
  'reminders-save': async (form) => {
    const d = formData(form);
    const times = (s) => String(s || '').split(',').map((x) => x.trim()).filter((x) => /^\d{1,2}:\d{2}$/.test(x)).map((x) => x.padStart(5, '0'));
    const reminders = {
      workout: { on: d.workout_on, min: Number(d.workout_min) },
      meals: { on: d.meals_on, times: times(d.meals_times) },
      water: { on: d.water_on, times: times(d.water_times) },
      weigh: { on: d.weigh_on, time: d.weigh_time, days: (d.weigh_days || []).map(Number) },
      review: { on: d.review_on, day: Number(d.review_day), time: d.review_time },
      grocery: { on: d.grocery_on, day: Number(d.grocery_day), time: d.grocery_time },
    };
    await store.saveSettings({ reminders });
    const ev = reminderEvents();
    if (!ev.length) { toast(tt('Rappels désactivés', 'Reminders off')); return; }
    await download('forme-rappels.ics', buildICS(ev), 'text/calendar');
    toast(tt('Ouvrez le fichier pour l’ajouter au Calendrier', 'Open the file to add it to Calendar'));
  },
  backup: async () => {
    const snap = store.snapshot();
    await download(`forme-sauvegarde-${today()}.json`, JSON.stringify(snap), 'application/json');
    await store.markBackup();
    toast(tt('Sauvegarde créée', 'Backup created'));
  },
  restore: async (el) => {
    const file = el.files?.[0];
    if (!file) return;
    let obj;
    try { obj = JSON.parse(await file.text()); } catch { toast(tt('Fichier illisible (JSON invalide)', 'Unreadable file (invalid JSON)'), 'error'); return; }
    const v = validateBackup(obj);
    if (!v.ok) { toast(tt('Sauvegarde invalide : ', 'Invalid backup: ') + v.errors.join(', '), 'error'); el.value = ''; return; }
    const ok = await confirmSheet({
      title: tt('Restaurer cette sauvegarde ?', 'Restore this backup?'),
      body: tt(`Elle contient ${v.counts.workouts} séances, ${v.counts.foodEntries} aliments, ${v.counts.weights} pesées (exportée le ${new Date(obj.exportedAt).toLocaleString()}). Vos données actuelles seront d’abord téléchargées par sécurité, puis remplacées.`,
        `It contains ${v.counts.workouts} sessions, ${v.counts.foodEntries} food entries, ${v.counts.weights} weigh-ins (exported ${new Date(obj.exportedAt).toLocaleString()}). Your current data will first be downloaded for safety, then replaced.`),
      ok: tt('Restaurer', 'Restore'), danger: true,
    });
    el.value = '';
    if (!ok) return;
    if (store.profile()) await download(`forme-avant-restauration-${today()}.json`, JSON.stringify(store.snapshot()), 'application/json');
    await store.restore(obj);
    toast(tt('Données restaurées', 'Data restored'));
    go('home');
  },
  csv: async (el) => {
    const k = el.dataset.k;
    let csv;
    if (k === 'workouts') csv = workoutsCSV(S.workouts.filter((w) => w.date <= today()), titleOf);
    else if (k === 'weights') csv = toCSV(S.weights, [{ label: 'date', key: 'date' }, { label: 'kg', key: 'kg' }]);
    else if (k === 'food') csv = toCSV(S.foodEntries.slice().sort((a, b) => a.date.localeCompare(b.date)), [{ label: 'date', key: 'date' }, { label: 'meal', key: 'slot' }, { label: 'name', get: (e) => L(e.name) }, { label: 'grams', key: 'grams' }, { label: 'servings', key: 'servings' }, { label: 'kcal', get: (e) => Math.round(e.macros.kcal) }, { label: 'protein_g', get: (e) => Math.round(e.macros.p) }, { label: 'carbs_g', get: (e) => Math.round(e.macros.c) }, { label: 'fat_g', get: (e) => Math.round(e.macros.f) }]);
    else csv = toCSV(S.daily, ['date', 'sleepH', 'fatigue', 'recovery', 'knee', 'waterMl', 'cigarettes', 'rhr'].map((x) => ({ label: x, key: x })));
    await download(`forme-${k}-${today()}.csv`, '﻿' + csv, 'text/csv');
  },
  'reset-all': async () => {
    const ok = await confirmSheet({ title: tt('Tout effacer ?', 'Erase everything?'), body: tt('Toutes vos séances, repas et pesées seront supprimés de cet appareil. Une sauvegarde sera d’abord téléchargée.', 'All sessions, meals and weigh-ins will be deleted from this device. A backup will be downloaded first.'), ok: tt('Tout effacer', 'Erase all'), danger: true });
    if (!ok) return;
    const ok2 = await confirmSheet({ title: tt('Vraiment ?', 'Really?'), body: tt('Cette action est irréversible.', 'This cannot be undone.'), ok: tt('Oui, effacer', 'Yes, erase'), danger: true });
    if (!ok2) return;
    await download(`forme-sauvegarde-${today()}.json`, JSON.stringify(store.snapshot()), 'application/json');
    const { STORES } = await import('../../logic/backup.js');
    await store.commit(STORES.map((s) => ({ store: s, clear: true })));
    closeAllSheets();
    go('onboarding');
  },
});

export { diffDays, closeSheet, openSheet };
