// Six-phase program definition. Phases are criteria-gated: the calendar places them
// on default dates, but the app only proposes progressing when the milestone is met.

export const PHASES = [
  {
    n: 1, weeks: 4,
    name: { fr: 'Fondations', en: 'Foundations' },
    goal: {
      fr: 'Reprendre une routine régulière, mesurer votre point de départ, récupérer l’extension du genou et apprendre la technique avec des charges légères.',
      en: 'Rebuild a regular routine, measure your baseline, regain knee extension and learn technique with light loads.',
    },
    intensity: { fr: 'Effort 5–6/10 (RIR 4). Jamais jusqu’à l’échec.', en: 'Effort 5–6/10 (RIR 4). Never to failure.' },
    strength: { sets: 2, reps: '12–15', rest: 75, rpe: 6 },
    milestone: {
      fr: '≥ 75 % des séances faites sur 2 semaines, douleur du genou ≤ 2/10 en séance, 20 min de course/marche avec un souffle acceptable, 8 descentes latérales propres côté opéré.',
      en: '≥ 75 % of sessions done over 2 weeks, knee pain ≤ 2/10 during training, 20 min of run/walk with acceptable breathing, 8 clean lateral step-downs on the operated side.',
    },
    checks: [
      { id: 'p1_stepdown', fr: '8 descentes latérales contrôlées côté opéré', en: '8 controlled lateral step-downs on the operated side' },
      { id: 'p1_runwalk', fr: '20 min de course/marche sans douleur > 3/10', en: '20 min run/walk without pain > 3/10' },
      { id: 'p1_ext', fr: 'Extension du genou en progrès (vérifiée par le kiné si possible)', en: 'Knee extension improving (checked by physio if possible)' },
    ],
  },
  {
    n: 2, weeks: 4,
    name: { fr: 'Force de base', en: 'Basic strength' },
    goal: { fr: 'Construire la force des jambes et du haut du corps, courir 20–30 min en continu.', en: 'Build leg and upper-body strength; run 20–30 min continuously.' },
    intensity: { fr: 'Effort 6–7/10 (RIR 3).', en: 'Effort 6–7/10 (RIR 3).' },
    strength: { sets: 3, reps: '10–12', rest: 90, rpe: 7 },
    milestone: {
      fr: '25 min de course continue facile, presse unilatérale : côté opéré ≥ 80 % du côté sain, aucun gonflement après les séances.',
      en: '25 min easy continuous run, single-leg press: operated side ≥ 80 % of healthy side, no swelling after sessions.',
    },
    checks: [
      { id: 'p2_run25', fr: '25 min de course continue facile', en: '25 min easy continuous run' },
      { id: 'p2_lsi80', fr: 'Presse unilatérale : côté opéré ≥ 80 % du côté sain', en: 'Single-leg press: operated ≥ 80 % of healthy side' },
      { id: 'p2_noswell', fr: 'Aucun gonflement le lendemain des séances', en: 'No swelling the day after sessions' },
    ],
  },
  {
    n: 3, weeks: 4,
    name: { fr: 'Force & endurance contrôlée', en: 'Strength & controlled endurance' },
    goal: { fr: 'Augmenter les charges, travailler l’unilatéral, introduire la natation technique et allonger le vélo.', en: 'Increase loads, emphasise single-leg work, introduce technical swimming and longer rides.' },
    intensity: { fr: 'Effort 7–8/10 (RIR 2–3).', en: 'Effort 7–8/10 (RIR 2–3).' },
    strength: { sets: 3, reps: '8–10', rest: 120, rpe: 7.5 },
    milestone: {
      fr: '35 min de course facile, 45 min de vélo, force côté opéré ≥ 85 % du côté sain. Bilan kiné recommandé avant les exercices de saut.',
      en: '35 min easy run, 45 min ride, operated-side strength ≥ 85 % of healthy side. Physio review recommended before jumping exercises.',
    },
    checks: [
      { id: 'p3_run35', fr: '35 min de course facile', en: '35 min easy run' },
      { id: 'p3_bike45', fr: '45 min de vélo continu', en: '45 min continuous ride' },
      { id: 'p3_lsi85', fr: 'Force côté opéré ≥ 85 % du côté sain', en: 'Operated-side strength ≥ 85 % of healthy side' },
      { id: 'p3_physio', fr: 'Bilan kiné fait (tests de saut / retour au sport)', en: 'Physio review done (hop / return-to-sport tests)' },
    ],
  },
  {
    n: 4, weeks: 5,
    name: { fr: 'Capacité athlétique', en: 'Athletic capacity' },
    goal: { fr: 'Élargir la capacité : sorties plus longues, premiers blocs soutenus, exercices de réception si le kiné les autorise.', en: 'Broaden capacity: longer sessions, first steady blocks, landing drills if your physio approves.' },
    intensity: { fr: 'Effort 7–8/10 en force ; endurance surtout facile.', en: 'Effort 7–8/10 for strength; endurance mostly easy.' },
    strength: { sets: 4, reps: '6–8', rest: 120, rpe: 8 },
    milestone: {
      fr: '45 min de course facile, 60 min de vélo, 400 m de crawl avec pauses, force côté opéré ≥ 90 %.',
      en: '45 min easy run, 60 min ride, 400 m front crawl with rests, operated-side strength ≥ 90 %.',
    },
    checks: [
      { id: 'p4_run45', fr: '45 min de course facile', en: '45 min easy run' },
      { id: 'p4_bike60', fr: '60 min de vélo', en: '60 min ride' },
      { id: 'p4_swim400', fr: '400 m de crawl (avec pauses)', en: '400 m front crawl (with rests)' },
    ],
  },
  {
    n: 5, weeks: 5,
    name: { fr: 'Trois disciplines', en: 'Three disciplines' },
    goal: { fr: 'Entraînement régulier en natation, vélo et course, premiers enchaînements vélo→course courts, force en maintien.', en: 'Regular swim, bike and run training, first short bike→run bricks, strength maintenance.' },
    intensity: { fr: '80 % facile, 20 % modéré.', en: '80 % easy, 20 % moderate.' },
    strength: { sets: 3, reps: '6–8', rest: 120, rpe: 7.5 },
    milestone: {
      fr: '3 semaines avec les trois sports chaque semaine, enchaînement 40 min vélo + 10 min course sans douleur.',
      en: '3 weeks with all three sports each week, 40 min bike + 10 min run brick pain-free.',
    },
    checks: [
      { id: 'p5_three', fr: 'Les trois sports chaque semaine pendant 3 semaines', en: 'All three sports each week for 3 weeks' },
      { id: 'p5_brick', fr: 'Enchaînement 40 min vélo + 10 min course sans douleur', en: '40 min bike + 10 min run brick pain-free' },
    ],
  },
  {
    n: 6, weeks: 4,
    name: { fr: 'Évaluation & préparation triathlon', en: 'Assessment & triathlon readiness' },
    goal: { fr: 'Consolider, réaliser les tests de fin de programme et générer le rapport de préparation pour la suite.', en: 'Consolidate, complete end-of-program tests and generate the readiness report for the next phase.' },
    intensity: { fr: 'Volume stable, tests en semaine 3, semaine 4 allégée.', en: 'Stable volume, tests in week 3, lighter week 4.' },
    strength: { sets: 3, reps: '6–8', rest: 120, rpe: 7.5 },
    milestone: {
      fr: 'Tests : 5 km course, 20 km vélo, 400–750 m natation, force et symétrie. Rapport de préparation généré.',
      en: 'Tests: 5 km run, 20 km ride, 400–750 m swim, strength and symmetry. Readiness report generated.',
    },
    checks: [
      { id: 'p6_tests', fr: 'Tests de fin de programme réalisés', en: 'End-of-program tests completed' },
    ],
  },
];

export const TOTAL_WEEKS = PHASES.reduce((a, p) => a + p.weeks, 0); // 26

/** Map absolute week index (0-based) to { phase, weekInPhase (1-based), deload }. */
export function phaseForWeek(weekIdx) {
  let acc = 0;
  for (const p of PHASES) {
    if (weekIdx < acc + p.weeks) {
      const w = weekIdx - acc + 1;
      return { phase: p.n, weekInPhase: w, deload: w === p.weeks && p.n !== 6 ? true : (p.n === 6 && w === 4) };
    }
    acc += p.weeks;
  }
  const last = PHASES[PHASES.length - 1];
  return { phase: last.n, weekInPhase: last.weeks, deload: false };
}

/**
 * Weekly session order by priority, per phase. The first N are used where N = number of
 * training days the user chose. Kinds map to templates in templates.js.
 */
export const WEEK_PRIORITY = {
  // Strength is split: leg day (legs only) + push and pull days that each include a few leg exercises.
  1: ['legs', 'push', 'pull', 'run', 'bike', 'mobility'],
  2: ['legs', 'push', 'pull', 'run', 'bike', 'run2'],
  3: ['legs', 'push', 'pull', 'run', 'swim', 'bike'],
  4: ['legs', 'push', 'pull', 'run', 'swim', 'runLong'],
  // Phases 5–6: triathlon focus, one leg day + one full upper-body day (with legs).
  5: ['legs', 'run', 'bike', 'upper', 'swim', 'brick'],
  6: ['legs', 'run', 'bike', 'upper', 'swim', 'brick'],
};
