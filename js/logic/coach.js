// Rule-based coach. Uses only the user's own data; every answer lists its reasoning.
// No network, no AI API. Returns { title, lines[], why[], actions[] } in the requested language.
import { diffDays, addDays } from '../util.js';
import { ACTIVE, DONE, missedWorkouts, missedOptions, detectGap, loadOf } from './schedule.js';
import { consistency, recentKneePain, currentPhase, triReadiness, nextMilestone } from './progress.js';
import { weeklyRate, reviewCalories, GAIN_RATE } from './nutrition.js';
import { PHASES } from '../data/program.js';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export const INTENTS = ['today', 'missed', 'short', 'knee', 'tired', 'weight', 'busy', 'tri', 'breath', 'smoking'];

const KEYWORDS = {
  missed: ['rate', 'manque', 'missed', 'miss', 'hier', 'yesterday', 'skipped', 'oublie'],
  short: ['30', 'peu de temps', 'pas le temps', 'only', 'minutes', 'short', 'court', 'rapide', 'quick'],
  knee: ['genou', 'knee', 'douleur', 'pain', 'mal', 'gonfle', 'swell'],
  tired: ['fatigue', 'tired', 'creve', 'epuise', 'exhausted', 'sommeil', 'sleep'],
  weight: ['poids', 'weight', 'grossir', 'gain', 'kilo', 'manger', 'eat', 'calorie', 'masse'],
  busy: ['charge', 'busy', 'semaine', 'week', 'reorgan', 'travail', 'work', 'occupe'],
  tri: ['triathlon', 'progres', 'progress', 'pret', 'ready', 'objectif', 'goal'],
  breath: ['souffle', 'essouffle', 'breath', 'respir', 'poumon', 'lung'],
  smoking: ['cigarette', 'fumer', 'smok', 'tabac', 'fume'],
  today: ['aujourd', 'today', 'quoi faire', 'what should', 'programme du jour'],
};

export function detectIntent(text) {
  const t = norm(text || '');
  let best = null, bestN = 0;
  for (const [intent, words] of Object.entries(KEYWORDS)) {
    const n = words.filter((w) => t.includes(w)).length;
    if (n > bestN) { best = intent; bestN = n; }
  }
  return best || 'today';
}

function nameOf(w, ctx) { return ctx.titleOf(w); }

export function answer(intent, ctx) {
  const L = ctx.lang === 'en' ? 1 : 0;
  const t = (fr, en) => (L ? en : fr);
  const { today, workouts } = ctx;
  const todays = workouts.filter((w) => w.date === today && ACTIVE(w));
  const missed = missedWorkouts(workouts, today);
  const cons = consistency(workouts, today, 14);
  const pain = recentKneePain(workouts, today);
  const ph = currentPhase(workouts, today);
  const rec = ctx.daily || {};
  const next = workouts.filter((w) => ACTIVE(w) && w.date > today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const pct = (x) => `${Math.round(x * 100)} %`;

  const res = { title: '', lines: [], why: [], actions: [] };
  const why = (s) => res.why.push(s);

  switch (intent) {
    case 'today': {
      res.title = t('Que faire aujourd’hui ?', 'What should I do today?');
      const gap = detectGap(workouts, today);
      if (gap) {
        res.lines.push(t(
          `Vous n’avez pas validé de séance depuis ${gap.daysSince} jours. On reprend en douceur : pas de rattrapage, les 2 prochaines séances seront allégées.`,
          `You have not logged a session in ${gap.daysSince} days. Let’s ease back in: no backlog, the next 2 sessions will be lighter.`));
        res.actions.push({ action: 'gap-return', label: t('Appliquer la reprise progressive', 'Apply gradual return') });
        why(t('Reprendre trop fort après une pause augmente le risque de douleur et d’abandon.', 'Restarting too hard after a break raises the risk of pain and dropping out.'));
      }
      if (rec.fatigue >= 4 || (rec.sleepH && rec.sleepH < 5.5)) {
        res.lines.push(t('Votre récupération est basse aujourd’hui (fatigue/sommeil). Une version courte ou une séance de récupération est plus utile qu’une séance forcée.', 'Your recovery is low today (fatigue/sleep). A short version or a recovery session is more useful than forcing it.'));
        why(t(`Fatigue ${rec.fatigue ?? '—'}/5, sommeil ${rec.sleepH ?? '—'} h.`, `Fatigue ${rec.fatigue ?? '—'}/5, sleep ${rec.sleepH ?? '—'} h.`));
      }
      if (todays.length) {
        const w = todays[0];
        res.lines.push(t(`Au programme : ${nameOf(w, ctx)} à ${w.time} (~${ctx.durationOf(w)} min).`, `Scheduled: ${nameOf(w, ctx)} at ${w.time} (~${ctx.durationOf(w)} min).`));
        res.actions.push({ action: 'open-workout', id: w.id, label: t('Ouvrir la séance', 'Open session') });
        why(t(`Phase ${ph.phase} — ${PHASES[ph.phase - 1].name.fr}, semaine ${ph.weekInPhase}.`, `Phase ${ph.phase} — ${PHASES[ph.phase - 1].name.en}, week ${ph.weekInPhase}.`));
      } else {
        res.lines.push(t('Jour de repos. Faites votre routine genou de 10 min (extension, contractions du quadriceps), marchez, mangez et hydratez-vous bien.', 'Rest day. Do your 10-minute knee routine (extension, quad sets), walk, eat and hydrate well.'));
        if (next) res.lines.push(t(`Prochaine séance : ${nameOf(next, ctx)} le ${ctx.fmtDate(next.date)}.`, `Next session: ${nameOf(next, ctx)} on ${ctx.fmtDate(next.date)}.`));
        why(t('Le repos fait partie du programme : c’est là que les muscles se reconstruisent.', 'Rest is part of the plan: it is when muscle rebuilds.'));
      }
      if (missed.length && !gap) {
        res.lines.push(t(`${missed.length} séance(s) passée(s) non validée(s). Je peux vous aider à décider quoi en faire.`, `${missed.length} past session(s) not logged. I can help you decide what to do.`));
        res.actions.push({ action: 'coach', intent: 'missed', label: t('Gérer les séances manquées', 'Handle missed sessions') });
      }
      break;
    }
    case 'missed': {
      res.title = t('J’ai manqué une séance', 'I missed a session');
      if (!missed.length) {
        res.lines.push(t('Aucune séance manquée à gérer. Continuez le programme normalement.', 'No missed sessions to handle. Continue the plan as usual.'));
        break;
      }
      const gap = detectGap(workouts, today);
      if (gap) {
        res.lines.push(t(`Plusieurs séances manquées (${missed.length}). Je recommande de NE PAS les rattraper : on les marque comme sautées et on allège les 2 prochaines séances.`, `Several sessions missed (${missed.length}). I recommend NOT catching up: mark them skipped and lighten the next 2 sessions.`));
        res.actions.push({ action: 'gap-return', label: t('Appliquer la reprise progressive', 'Apply gradual return') });
        why(t('Un retard ne se rattrape pas en doublant les séances : la régularité compte plus que le volume.', 'You don’t make up for lost time by doubling sessions: consistency beats volume.'));
      } else {
        const w = missed[missed.length - 1];
        const o = missedOptions(workouts, w, { today, reason: 'other' });
        res.lines.push(t(`Dernière séance manquée : ${nameOf(w, ctx)} (${ctx.fmtDate(w.date)}).`, `Last missed session: ${nameOf(w, ctx)} (${ctx.fmtDate(w.date)}).`));
        if (o.recommended === 'reschedule') res.lines.push(t(`Recommandation : la placer le ${ctx.fmtDate(o.slot)} — ce créneau respecte le repos.`, `Recommendation: move it to ${ctx.fmtDate(o.slot)} — that slot respects recovery.`));
        else res.lines.push(t('Recommandation : la sauter et continuer le programme — aucun créneau libre ne respecte le repos.', 'Recommendation: skip it and continue — no free slot respects recovery.'));
        res.actions.push({ action: 'missed-flow', id: w.id, label: t('Choisir une option', 'Choose an option') });
        why(t('Je ne place jamais deux séances exigeantes le même jour, ni deux séances de force à moins de 48 h.', 'I never put two demanding sessions on the same day, nor two strength sessions within 48 h.'));
      }
      break;
    }
    case 'short': {
      res.title = t('Je n’ai que 30 minutes', 'I only have 30 minutes');
      const w = todays[0] || next;
      if (w) {
        res.lines.push(t(`Version courte de « ${nameOf(w, ctx)} » : uniquement les exercices clés, une série de moins, échauffement réduit (~${ctx.durationOf({ ...w, variant: 'short' })} min).`, `Short version of “${nameOf(w, ctx)}”: key exercises only, one fewer set, shorter warm-up (~${ctx.durationOf({ ...w, variant: 'short' })} min).`));
        res.actions.push({ action: 'variant', id: w.id, variant: 'short', label: t('Passer en version courte', 'Switch to short version') });
      }
      res.lines.push(t('Alternative : 10 min d’échauffement + 20 min de vélo facile ou de course/marche.', 'Alternative: 10 min warm-up + 20 min easy bike or run/walk.'));
      why(t('30 minutes bien utilisées valent mieux qu’une séance sautée : on garde l’habitude.', '30 good minutes beat a skipped session: you keep the habit.'));
      break;
    }
    case 'knee': {
      res.title = t('Mon genou est inconfortable', 'My knee feels uncomfortable');
      res.lines.push(t('Faites le contrôle des symptômes : il décide entre continuer, modifier la séance, ou arrêter.', 'Run the symptom check: it decides between continuing, modifying the session, or stopping.'));
      res.lines.push(t('Gonflement nouveau, genou qui lâche, blocage ou douleur vive : arrêtez l’activité et contactez votre kiné ou médecin.', 'New swelling, giving way, locking or sharp pain: stop the activity and contact your physio or doctor.'));
      res.lines.push(t('Gêne légère (≤ 3/10) qui disparaît le lendemain : acceptable. Sinon, on passe à la version « genou » (pas d’impact, flexion limitée, course remplacée par le vélo).', 'Mild discomfort (≤ 3/10) gone by next morning: acceptable. Otherwise use the “knee” version (no impact, limited flexion, bike instead of run).'));
      if (pain !== null) why(t(`Douleur moyenne récente en séance : ${pain}/10.`, `Recent average pain during sessions: ${pain}/10.`));
      if (todays[0]) res.actions.push({ action: 'symptom-check', id: todays[0].id, label: t('Contrôle des symptômes', 'Symptom check') });
      why(t('Je ne fais jamais progresser un exercice quand des symptômes sont signalés.', 'I never progress an exercise when symptoms are reported.'));
      break;
    }
    case 'tired': {
      res.title = t('Je suis trop fatigué', 'I am too tired');
      const w = todays[0];
      res.lines.push(t('Deux bonnes options : une séance de récupération (20 min de vélo facile + mobilité) ou la version courte. Si vous êtes malade (fièvre), reposez-vous.', 'Two good options: a recovery session (20 min easy bike + mobility) or the short version. If you are ill (fever), rest.'));
      if (w) {
        res.actions.push({ action: 'variant', id: w.id, variant: 'easy', label: t('Remplacer par récupération', 'Replace with recovery') });
        res.actions.push({ action: 'variant', id: w.id, variant: 'short', label: t('Version courte', 'Short version') });
      }
      if (rec.sleepH) why(t(`Sommeil enregistré : ${rec.sleepH} h.`, `Logged sleep: ${rec.sleepH} h.`));
      why(t('Une fatigue ponctuelle ne justifie pas de « rattraper » plus tard : on adapte aujourd’hui.', 'Occasional tiredness is no reason to “catch up” later: we adapt today.'));
      break;
    }
    case 'weight': {
      res.title = t('Mon poids n’augmente pas', 'My weight is not going up');
      const rate = weeklyRate(ctx.weights, today);
      const review = reviewCalories(ctx.weights, ctx.nutritionState || {}, today, ctx.foodAdherence);
      if (rate === null) {
        res.lines.push(t('Pas encore assez de pesées : pesez-vous 3–4 fois par semaine, le matin à jeun, pendant 2 semaines.', 'Not enough weigh-ins yet: weigh 3–4 times a week, mornings before eating, for 2 weeks.'));
        why(t('Le poids d’un jour varie de ±1 kg (eau, sel, digestion). Seule la tendance compte.', 'Daily weight varies ±1 kg (water, salt, digestion). Only the trend matters.'));
        break;
      }
      res.lines.push(t(`Tendance : ${rate > 0 ? '+' : ''}${rate} kg/semaine (objectif ${GAIN_RATE.min}–${GAIN_RATE.max}).`, `Trend: ${rate > 0 ? '+' : ''}${rate} kg/week (target ${GAIN_RATE.min}–${GAIN_RATE.max}).`));
      if (review.status === 'too_slow') {
        res.lines.push(t('Je propose +150 kcal/jour : par exemple un verre de lait et 4 dattes, ou une poignée de cacahuètes en plus.', 'I suggest +150 kcal/day: e.g. a glass of milk and 4 dates, or an extra handful of peanuts.'));
        res.actions.push({ action: 'kcal-adjust', delta: 150, label: t('Appliquer +150 kcal', 'Apply +150 kcal') });
      } else if (review.status === 'adherence') {
        res.lines.push(t('Avant d’augmenter l’objectif : vous atteignez votre objectif calorique moins de 70 % des jours. Le plus efficace est d’abord de l’atteindre (shake maison, collations).', 'Before raising the target: you hit your calorie goal on fewer than 70 % of days. Hitting it first is most effective (homemade shake, snacks).'));
      } else if (review.status === 'too_fast') {
        res.lines.push(t('Vous prenez plus vite que prévu : vérifiez le tour de taille. Je propose −150 kcal pour limiter la prise de gras.', 'You are gaining faster than planned: check your waist. I suggest −150 kcal to limit fat gain.'));
        res.actions.push({ action: 'kcal-adjust', delta: -150, label: t('Appliquer −150 kcal', 'Apply −150 kcal') });
      } else if (review.status === 'recent') {
        res.lines.push(t('Un ajustement a été fait récemment : attendez 10–14 jours pour voir son effet.', 'An adjustment was made recently: wait 10–14 days to see its effect.'));
      } else {
        res.lines.push(t('Vous êtes dans la bonne fourchette. Ne changez rien.', 'You are in the right range. Change nothing.'));
      }
      why(t('Calcul : régression linéaire sur vos pesées des 21 derniers jours.', 'Method: linear regression on your weigh-ins over the last 21 days.'));
      why(t('Les ajustements restent petits (±150 kcal) pour prendre du muscle sans trop de gras.', 'Adjustments stay small (±150 kcal) to gain muscle without excess fat.'));
      break;
    }
    case 'busy': {
      res.title = t('Semaine chargée', 'Busy week');
      const week = workouts.filter((w) => ACTIVE(w) && w.date >= today && w.date <= addDays(today, 6));
      res.lines.push(t(`${week.length} séance(s) prévue(s) sur les 7 prochains jours. Dites-moi quels jours vous êtes disponible : je garde les séances prioritaires (force, puis course) et je respecte le repos.`, `${week.length} session(s) planned in the next 7 days. Tell me which days you are free: I keep priority sessions (strength, then running) and respect recovery.`));
      res.actions.push({ action: 'busy-week', label: t('Réorganiser ma semaine', 'Reorganize my week') });
      why(t('Le jour jambes passe en premier, puis les séances haut du corps (qui contiennent aussi un peu de jambes) ; le reste est ajustable.', 'Leg day comes first, then upper-body days (which also include some leg work); the rest is flexible.'));
      break;
    }
    case 'tri': {
      res.title = t('Est-ce que je progresse vers le triathlon ?', 'Am I progressing toward triathlon?');
      const r = triReadiness(workouts, today);
      const ms = nextMilestone(workouts, today);
      res.lines.push(t(`Phase ${ph.phase}/6 — ${PHASES[ph.phase - 1].name.fr}. Prochain bilan dans ${ms.daysLeft} jours.`, `Phase ${ph.phase}/6 — ${PHASES[ph.phase - 1].name.en}. Next review in ${ms.daysLeft} days.`));
      res.lines.push(t(`Course : plus longue sortie ${r.run.longest} min (objectif 45). Vélo : ${r.bike.longest} min (objectif 60). Natation : ${r.swim.longest} min (objectif 30).`, `Run: longest ${r.run.longest} min (goal 45). Bike: ${r.bike.longest} min (goal 60). Swim: ${r.swim.longest} min (goal 30).`));
      if (cons !== null) res.lines.push(t(`Régularité sur 14 jours : ${pct(cons)}.`, `14-day consistency: ${pct(cons)}.`));
      res.actions.push({ action: 'go', route: 'tri', label: t('Voir la préparation triathlon', 'Open triathlon prep') });
      why(t('Objectifs de fin de programme : 45 min de course, 60 min de vélo, 30 min de natation continue, sans douleur.', 'End-of-program goals: 45 min run, 60 min ride, 30 min continuous swim, pain-free.'));
      why(t('Ce n’est pas une autorisation de course : seul un bilan réel (et médical) le permet.', 'This is not race clearance: only real (and medical) assessment can give that.'));
      break;
    }
    case 'breath': {
      res.title = t('Je suis très essoufflé en courant', 'I get very out of breath running');
      res.lines.push(t('Ralentissez jusqu’à pouvoir parler par phrases, et utilisez la course/marche. C’est normal au début et ça s’améliore en 4–8 semaines de régularité.', 'Slow down until you can speak in sentences, and use run/walk. This is normal early on and improves within 4–8 weeks of consistency.'));
      res.lines.push(t('Arrêtez et consultez si : douleur ou oppression thoracique, malaise ou vertige, sifflement, essoufflement inhabituel au repos ou qui s’aggrave.', 'Stop and see a doctor if: chest pain or tightness, faintness or dizziness, wheezing, unusual breathlessness at rest or that worsens.'));
      const br = ctx.breathingTrend;
      if (br) why(t(`Confort respiratoire moyen récent : ${br}/5.`, `Recent average breathing comfort: ${br}/5.`));
      why(t('Le tabac réduit la capacité de transport de l’oxygène ; l’app ne pose pas de diagnostic.', 'Smoking reduces oxygen-carrying capacity; the app does not diagnose.'));
      break;
    }
    case 'smoking': {
      res.title = t('Tabac et entraînement', 'Smoking and training');
      res.lines.push(t('Aucune obligation : l’app fonctionne que vous fumiez ou non. Si vous voulez réduire, quelques idées qui aident souvent :', 'No obligation: the app works whether you smoke or not. If you want to cut down, a few ideas that often help:'));
      res.lines.push(t('• Ne pas fumer dans les 2 h avant et 1 h après une séance. • Retarder la première cigarette de 30 min. • Remplacer une cigarette par 5 min de marche ou un verre d’eau. • Noter votre nombre quotidien pour voir la tendance.', '• No smoking 2 h before and 1 h after training. • Delay the first cigarette by 30 min. • Replace one cigarette with a 5-min walk or a glass of water. • Log your daily count to see the trend.'));
      res.lines.push(t('Un médecin ou pharmacien peut proposer une aide au sevrage si vous le souhaitez.', 'A doctor or pharmacist can offer quit support if you wish.'));
      res.actions.push({ action: 'go', route: 'settings', label: t('Activer le suivi (optionnel)', 'Enable tracking (optional)') });
      break;
    }
    default:
      return answer('today', ctx);
  }
  return res;
}
