// Builds the concrete content of a session from (kind, phase, week, options, variant).
// Pure function: same inputs => same workout. Stored workouts keep only the inputs,
// so improving this file improves future sessions without migrating data.

import { PHASES } from './program.js';
import { EXERCISES } from './exercises.js';

const L = (fr, en) => ({ fr, en });

function str(ex, sets, reps, rest, extra = {}) {
  return { ex, sets, reps, rest, ...extra };
}
function block(ex, min, dose, extra = {}) {
  return { ex, sets: 1, reps: dose, rest: 0, min, ...extra };
}

const WARMUP_STRENGTH = [
  { ex: 'bike_warmup', dose: L('6 min facile', '6 min easy') },
  { ex: 'leg_swings', dose: L('10 par direction', '10 each direction') },
  { ex: 'ankle_mob', dose: L('10 par côté', '10 per side') },
  { ex: 'quad_set', dose: L('10 × 5 s', '10 × 5 s') },
  { ex: 'glute_bridge', dose: L('1 × 10', '1 × 10') },
];
const WARMUP_UPPER = [
  { ex: 'bike_warmup', dose: L('5 min facile', '5 min easy') },
  { ex: 'band_pull_apart', dose: L('1 × 15', '1 × 15') },
  { ex: 'pushup', dose: L('1 × 8 inclinées (mains sur banc)', '1 × 8 incline (hands on bench)') },
  { ex: 'quad_set', dose: L('10 × 5 s', '10 × 5 s') },
];
const COOLDOWN_UPPER = [
  { ex: 'hip_flexor_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'calf_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'heel_prop', dose: L('3 min', '3 min') },
];
const WARMUP_RUN = [
  { ex: 'brisk_walk', dose: L('5 min', '5 min') },
  { ex: 'leg_swings', dose: L('10 par direction', '10 each direction') },
  { ex: 'ankle_mob', dose: L('10 par côté', '10 per side') },
  { ex: 'calf_raise', dose: L('1 × 12', '1 × 12') },
];
const WARMUP_BIKE = [{ ex: 'bike_warmup', dose: L('5 min très facile', '5 min very easy') }];
const WARMUP_SWIM = [
  { ex: 'band_pull_apart', dose: L('1 × 15 (hors de l’eau)', '1 × 15 (on deck)') },
  { ex: 'swim_confidence', dose: L('5 min d’expirations dans l’eau', '5 min bubbles / breathing') },
];
const COOLDOWN = [
  { ex: 'hip_flexor_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'calf_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'ham_stretch', dose: L('30 s par côté, léger', '30 s per side, light') },
  { ex: 'heel_prop', dose: L('3 min', '3 min') },
];
const COOLDOWN_CARDIO = [
  { ex: 'brisk_walk', dose: L('5 min de retour au calme', '5 min cool-down walk') },
  { ex: 'calf_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'hip_flexor_stretch', dose: L('40 s par côté', '40 s per side') },
  { ex: 'breathing', dose: L('2 min', '2 min') },
];

function strengthMain(which, phase, opts) {
  const p = PHASES[phase - 1].strength;
  const S = p.sets, R = p.reps, T = p.rest;
  const plyo = !!opts.plyoApproved;
  if (which === 'A') {
    switch (phase) {
      case 1: return [
        str('leg_press', S, R, T, { key: true }),
        str('step_up', S, '10 / côté', T),
        str('tke', 2, '15', 45),
        str('calf_raise', 2, '15', 45),
        str('pushup', S, '8–12', T, { key: true }),
        str('db_row', S, '12 / bras', T, { key: true }),
        str('dead_bug', 2, '8 / côté', 45),
        str('sl_balance', 2, '30 s / côté', 30),
      ];
      case 2: return [
        str('leg_press', S, R, T, { key: true }),
        str('split_squat', S, '8–10 / côté', T, { key: true }),
        str('step_down', 2, '8 / côté', 60),
        str('leg_ext', 2, '12–15', 60),
        str('sl_calf_raise', 2, '12 / côté', 45),
        str('db_bench', S, R, T, { key: true }),
        str('db_row', S, '10–12 / bras', T),
        str('plank', 2, '30–40 s', 45),
      ];
      case 3: return [
        str('goblet_box_squat', S, R, T, { key: true }),
        str('sl_leg_press', S, '10 / côté', T, { key: true }),
        str('split_squat', S, '8 / côté', T),
        str('step_down', 2, '10 / côté', 60),
        str('leg_ext', 2, '10–12', 60),
        str('sl_calf_raise', 3, '15 / côté', 45),
        str('db_bench', S, R, T, { key: true }),
        str('db_row', S, '8–10 / bras', T),
        str('dead_bug', 2, '10 / côté', 45),
      ];
      case 4: return [
        plyo ? str('landing_drill', 3, '5', 60) : str('sl_balance', 2, '30 s / côté (yeux fermés)', 30),
        str('goblet_box_squat', S, R, T, { key: true }),
        str('sl_leg_press', 3, '8 / côté', T, { key: true }),
        str('split_squat', 3, '8 / côté', T),
        str('step_down', 2, '10 / côté', 60),
        str('sl_calf_raise', 3, '15–20 / côté', 45),
        str('db_bench', S, R, T, { key: true }),
        str('db_row', 3, '8 / bras', T),
        str('pallof', 2, '10 / côté', 45),
      ];
      default: return [
        str('goblet_box_squat', S, R, T, { key: true }),
        str('split_squat', S, '8 / côté', T, { key: true }),
        str('step_down', 2, '10 / côté', 60),
        str('sl_calf_raise', 3, '20 / côté', 45),
        str('db_bench', S, R, T, { key: true }),
        str('db_row', S, '8 / bras', T),
        str('plank', 2, '45 s', 45),
      ];
    }
  }
  // B: hip dominant + pull
  switch (phase) {
    case 1: return [
      str('rdl', S, R, T, { key: true }),
      str('glute_bridge', S, '15', 60),
      str('leg_curl', 2, '12–15 (très léger)', 60),
      str('band_walk', 2, '12 pas / côté', 45),
      str('lat_pulldown', S, R, T, { key: true }),
      str('db_ohp', S, R, T),
      str('side_plank', 2, '20 s / côté', 45),
      str('slr', 2, '12', 45),
    ];
    case 2: return [
      str('rdl', S, R, T, { key: true }),
      str('hip_thrust', S, R, T, { key: true }),
      str('leg_curl', S, '12', 60),
      str('sl_bridge', 2, '10 / côté', 45),
      str('band_walk', 2, '15 pas / côté', 45),
      str('lat_pulldown', S, R, T, { key: true }),
      str('db_ohp', S, R, T),
      str('pallof', 2, '10 / côté', 45),
      str('y_reach', 2, '5 / direction / côté', 30),
    ];
    case 3: return [
      str('rdl', S, R, T, { key: true }),
      str('sl_rdl', S, '8 / côté', T),
      str('hip_thrust', S, R, T, { key: true }),
      str('leg_curl', S, '10', 60),
      str('band_walk', 2, '15 pas / côté', 45),
      str('lat_pulldown', S, R, T, { key: true }),
      str('db_ohp', S, R, T),
      str('band_pull_apart', 2, '15', 45),
      str('side_plank', 2, '30 s / côté', 45),
      str('y_reach', 2, '5 / direction / côté', 30),
    ];
    case 4: return [
      plyo ? str('pogo_hops', 3, '15 s', 60) : str('y_reach', 2, '6 / direction / côté', 30),
      str('rdl', S, R, T, { key: true }),
      str('sl_rdl', 3, '8 / côté', T),
      str('hip_thrust', S, R, T, { key: true }),
      plyo ? str('nordic', 2, '4–6 (partiel)', 120) : str('leg_curl', 3, '8–10', 90),
      str('lat_pulldown', S, R, T, { key: true }),
      str('db_ohp', 3, '8', T),
      str('side_plank', 2, '40 s / côté', 45),
    ];
    default: return [
      str('rdl', S, R, T, { key: true }),
      str('sl_rdl', 3, '8 / côté', T),
      str('hip_thrust', S, R, T, { key: true }),
      str('leg_curl', 2, '10', 90),
      str('lat_pulldown', S, R, T, { key: true }),
      str('band_pull_apart', 2, '15', 45),
      str('side_plank', 2, '40 s / côté', 45),
    ];
  }
}

// ---------- Split strength days ----------
// legs  = leg day, legs ONLY (quads, hamstrings, glutes, calves, balance).
// push  = chest, shoulders, triceps + 3 knee-friendly leg exercises.
// pull  = back, biceps + 3 knee-friendly leg exercises.
// upper = whole upper body + 3 leg exercises (phases 5–6, fewer gym days).
// Leg exercises added to upper days are marked { legs: true } and stay light (ACL work, calves, balance).
const LEGX = (ex, sets, reps, rest) => str(ex, sets, reps, rest, { legs: true });

function legDay(phase, opts) {
  const p = PHASES[phase - 1].strength;
  const S = p.sets, R = p.reps, T = p.rest;
  const plyo = !!opts.plyoApproved;
  switch (phase) {
    case 1: return [
      str('leg_press', S, R, T, { key: true }),
      str('step_up', S, '10 / côté', T),
      str('rdl', S, R, T, { key: true }),
      str('glute_bridge', S, '15', 60),
      str('leg_curl', 2, '12–15 (très léger)', 60),
      str('tke', 2, '15', 45),
      str('calf_raise', 2, '15', 45),
      str('sl_balance', 2, '30 s / côté', 30),
    ];
    case 2: return [
      str('leg_press', S, R, T, { key: true }),
      str('split_squat', S, '8–10 / côté', T, { key: true }),
      str('rdl', S, R, T, { key: true }),
      str('leg_ext', 2, '12–15', 60),
      str('leg_curl', S, '12', 60),
      str('step_down', 2, '8 / côté', 60),
      str('sl_calf_raise', 2, '12 / côté', 45),
      str('y_reach', 2, '5 / direction / côté', 30),
    ];
    case 3: return [
      str('goblet_box_squat', S, R, T, { key: true }),
      str('sl_leg_press', S, '10 / côté', T, { key: true }),
      str('rdl', S, R, T, { key: true }),
      str('split_squat', S, '8 / côté', T),
      str('leg_curl', S, '10', 60),
      str('step_down', 2, '10 / côté', 60),
      str('sl_calf_raise', 3, '15 / côté', 45),
      str('band_walk', 2, '15 pas / côté', 45),
    ];
    case 4: return [
      plyo ? str('landing_drill', 3, '5', 60) : str('sl_balance', 2, '30 s / côté (yeux fermés)', 30),
      str('goblet_box_squat', S, R, T, { key: true }),
      str('sl_leg_press', 3, '8 / côté', T, { key: true }),
      str('rdl', S, R, T, { key: true }),
      str('sl_rdl', 3, '8 / côté', T),
      str('hip_thrust', 3, R, T),
      plyo ? str('nordic', 2, '4–6 (partiel)', 120) : str('leg_curl', 3, '8–10', 90),
      str('sl_calf_raise', 3, '15–20 / côté', 45),
    ];
    default: return [
      plyo ? str('pogo_hops', 3, '15 s', 60) : str('y_reach', 2, '6 / direction / côté', 30),
      str('goblet_box_squat', S, R, T, { key: true }),
      str('split_squat', S, '8 / côté', T, { key: true }),
      str('rdl', S, R, T, { key: true }),
      str('hip_thrust', 3, R, T),
      str('step_down', 2, '10 / côté', 60),
      str('leg_curl', 2, '10', 90),
      str('sl_calf_raise', 3, '20 / côté', 45),
    ];
  }
}

function pushDay(phase) {
  const p = PHASES[phase - 1].strength;
  const S = p.sets, R = p.reps, T = p.rest;
  const legs = phase <= 1
    ? [LEGX('glute_bridge', 2, '15', 45), LEGX('calf_raise', 2, '15', 45), LEGX('sl_balance', 2, '30 s / côté', 30)]
    : phase <= 3
      ? [LEGX('step_up', 2, '10 / côté', 60), LEGX('sl_bridge', 2, '10 / côté', 45), LEGX('sl_calf_raise', 2, '15 / côté', 45)]
      : [LEGX('step_down', 2, '10 / côté', 60), LEGX('hip_thrust', 2, '12', 60), LEGX('sl_calf_raise', 2, '20 / côté', 45)];
  const main = phase <= 1 ? [
    str('pushup', S, '8–12', T, { key: true }),
    str('db_bench', S, R, T, { key: true }),
    str('db_ohp', S, R, T),
    str('lateral_raise', 2, '12–15', 60),
    str('triceps_pushdown', 2, '12–15', 60),
  ] : [
    str('db_bench', S, R, T, { key: true }),
    str('incline_db_press', S, R, T, { key: true }),
    str('db_ohp', S, R, T),
    str('lateral_raise', 3, '12–15', 60),
    str(phase >= 3 ? 'triceps_overhead' : 'triceps_pushdown', 3, '10–12', 60),
  ];
  return [...main, ...legs, str('plank', 2, phase <= 2 ? '30 s' : '45 s', 45)];
}

function pullDay(phase) {
  const p = PHASES[phase - 1].strength;
  const S = p.sets, R = p.reps, T = p.rest;
  const legs = phase <= 1
    ? [LEGX('wall_sit', 2, '30 s', 60), LEGX('tke', 2, '15', 45), LEGX('slr', 2, '12', 45)]
    : phase <= 3
      ? [LEGX('goblet_box_squat', 2, '12 (léger)', 60), LEGX('band_walk', 2, '15 pas / côté', 45), LEGX('y_reach', 2, '5 / direction / côté', 30)]
      : [LEGX('sl_rdl', 2, '8 / côté (léger)', 60), LEGX('split_squat', 2, '8 / côté (léger)', 60), LEGX('sl_balance', 2, '30 s / côté (yeux fermés)', 30)];
  return [
    str('lat_pulldown', S, R, T, { key: true }),
    str(phase <= 1 ? 'db_row' : 'seated_row', S, R, T, { key: true }),
    ...(phase >= 2 ? [str('db_row', 3, '10 / bras', T)] : []),
    str(phase <= 1 ? 'band_pull_apart' : 'face_pull', 2, '15', 45),
    str('biceps_curl', S, '10–12', 60),
    str('hammer_curl', 2, '10–12', 60),
    ...legs,
    str('dead_bug', 2, '8 / côté', 45),
  ];
}

function upperDay(phase) {
  const p = PHASES[phase - 1].strength;
  const S = p.sets, R = p.reps, T = p.rest;
  return [
    str('db_bench', S, R, T, { key: true }),
    str('lat_pulldown', S, R, T, { key: true }),
    str('db_ohp', 3, R, T),
    str('seated_row', 3, R, T),
    str('biceps_curl', 2, '10–12', 60),
    str('triceps_pushdown', 2, '10–12', 60),
    LEGX('step_down', 2, '10 / côté', 60),
    LEGX('sl_calf_raise', 2, '20 / côté', 45),
    LEGX('y_reach', 2, '6 / direction / côté', 30),
  ];
}

// Run prescriptions: [weekInPhase-1] => { ex, min, dose }
const RUN = {
  1: [
    null, // week 1 => baseline test session instead
    { ex: 'run_walk', min: 24, dose: L('8 × (2 min course facile / 1 min marche)', '8 × (2 min easy run / 1 min walk)') },
    { ex: 'run_walk', min: 24, dose: L('6 × (3 min course / 1 min marche)', '6 × (3 min run / 1 min walk)') },
    { ex: 'run_walk', min: 20, dose: L('5 × (3 min course / 1 min marche) — semaine allégée', '5 × (3 min run / 1 min walk) — lighter week') },
  ],
  2: [
    { ex: 'run_walk', min: 24, dose: L('4 × (5 min course / 1 min marche)', '4 × (5 min run / 1 min walk)') },
    { ex: 'run_walk', min: 24, dose: L('3 × (7 min course / 1 min marche)', '3 × (7 min run / 1 min walk)') },
    { ex: 'easy_run', min: 22, dose: L('22 min de course continue facile', '22 min easy continuous run') },
    { ex: 'run_walk', min: 18, dose: L('2 × (8 min course / 1 min marche) — allégée', '2 × (8 min run / 1 min walk) — lighter') },
  ],
  3: [
    { ex: 'easy_run', min: 25, dose: L('25 min facile', '25 min easy') },
    { ex: 'easy_run', min: 28, dose: L('28 min facile + 4 accélérations relâchées', '28 min easy + 4 relaxed strides') },
    { ex: 'easy_run', min: 32, dose: L('32 min facile + 4 accélérations relâchées', '32 min easy + 4 relaxed strides') },
    { ex: 'easy_run', min: 25, dose: L('25 min facile — allégée', '25 min easy — lighter') },
  ],
  4: [
    { ex: 'easy_run', min: 30, dose: L('30 min facile + 6 accélérations', '30 min easy + 6 strides') },
    { ex: 'tempo_run', min: 32, dose: L('10 min facile, 3 × 6 min soutenu (2 min facile entre), 4 min facile', '10 min easy, 3 × 6 min steady (2 min easy between), 4 min easy') },
    { ex: 'easy_run', min: 35, dose: L('35 min facile', '35 min easy') },
    { ex: 'tempo_run', min: 38, dose: L('10 min facile, 3 × 8 min soutenu, 4 min facile', '10 min easy, 3 × 8 min steady, 4 min easy') },
    { ex: 'easy_run', min: 28, dose: L('28 min facile — allégée', '28 min easy — lighter') },
  ],
  5: [
    { ex: 'easy_run', min: 35, dose: L('35 min facile + 6 accélérations', '35 min easy + 6 strides') },
    { ex: 'tempo_run', min: 40, dose: L('10 min facile, 3 × 8 min soutenu, 6 min facile', '10 min easy, 3 × 8 min steady, 6 min easy') },
    { ex: 'easy_run', min: 40, dose: L('40 min facile', '40 min easy') },
    { ex: 'tempo_run', min: 42, dose: L('10 min facile, 2 × 12 min soutenu, 4 min facile', '10 min easy, 2 × 12 min steady, 4 min easy') },
    { ex: 'easy_run', min: 30, dose: L('30 min facile — allégée', '30 min easy — lighter') },
  ],
  6: [
    { ex: 'easy_run', min: 40, dose: L('40 min facile', '40 min easy') },
    { ex: 'tempo_run', min: 44, dose: L('10 min facile, 4 × 8 min soutenu, 2 min facile', '10 min easy, 4 × 8 min steady, 2 min easy') },
    null, // week 3 => final test
    { ex: 'easy_run', min: 30, dose: L('30 min facile', '30 min easy') },
  ],
};
const RUN2 = { 1: 18, 2: 20, 3: 25, 4: 30, 5: 30, 6: 30 };
const RUN_LONG = [35, 40, 42, 45, 35];
const BIKE = {
  1: [20, 25, 30, 25], 2: [30, 35, 40, 30], 3: [40, 45, 45, 35],
  4: [45, 50, 55, 60, 45], 5: [60, 65, 70, 75, 55], 6: [60, 70, null, 45],
};

function weekRow(table, phase, w) {
  const row = table[phase];
  return row[Math.min(w, row.length) - 1];
}

function swimBlock(phase, w, opts) {
  const ability = opts.swimAbility || 'unknown';
  if (ability === 'none' || ability === 'unknown' || phase <= 2) {
    const min = phase <= 1 ? 20 : 25 + Math.min(w, 3) * 2;
    return [block('swim_confidence', min, L(
      `${min} min dans le petit bain${ability === 'none' ? ' — idéalement avec un moniteur' : ''}`,
      `${min} min in shallow water${ability === 'none' ? ' — ideally with an instructor' : ''}`))];
  }
  if (phase === 3) return [block('swim_drills', 30, L('8–12 × 25 m éducatifs, repos 45 s', '8–12 × 25 m drills, 45 s rest'))];
  if (phase === 4) return [
    block('swim_drills', 15, L('6 × 25 m éducatifs', '6 × 25 m drills')),
    block('swim_continuous', 20, L(`${4 + w} × 50 m crawl, repos 30 s`, `${4 + w} × 50 m crawl, 30 s rest`)),
  ];
  if (phase === 6 && w === 3) return [block('swim_continuous', 30, L('TEST : 400 m crawl (pauses autorisées), notez le temps', 'TEST: 400 m crawl (rests allowed), record the time'))];
  return [
    block('swim_drills', 10, L('4 × 25 m éducatifs', '4 × 25 m drills')),
    block('swim_continuous', 30, L(`${3 + Math.min(w, 4)} × 100 m crawl, repos 30 s`, `${3 + Math.min(w, 4)} × 100 m crawl, 30 s rest`)),
  ];
}

function bikeBlock(phase, w, opts) {
  const min = weekRow(BIKE, phase, w);
  const where = opts.bikeAccess === 'road' ? L('', '') : L(' (vélo d’appartement)', ' (stationary bike)');
  if (min === null) {
    return [block('bike_easy', 50, L('TEST : 20 km à effort 6/10 régulier, notez le temps', 'TEST: 20 km at a steady 6/10 effort, record the time'))];
  }
  if ((phase === 3 && (w === 2 || w === 3)) || (phase >= 4 && w % 2 === 0)) {
    const reps = phase >= 4 ? 4 : 3;
    const len = phase >= 4 ? 6 : 5;
    return [block('bike_intervals', min, L(
      `${min} min${where.fr} dont ${reps} × ${len} min effort 6–7/10`,
      `${min} min${where.en} including ${reps} × ${len} min at effort 6–7/10`))];
  }
  return [block('bike_easy', min, L(`${min} min facile${where.fr}`, `${min} min easy${where.en}`))];
}

function mobilityMain() {
  return [
    str('heel_slide', 2, '12', 30),
    str('heel_prop', 1, '4 min', 0),
    str('quad_set', 2, '10 × 5 s', 30),
    str('tke', 2, '15', 30),
    str('sl_balance', 2, '30 s / côté', 20),
    str('breathing', 1, '4 min', 0),
    block('brisk_walk', 15, L('15 min de marche', '15 min walk')),
  ];
}

const TITLES = {
  legs: L('Jour jambes', 'Leg day'),
  push: L('Pectoraux, épaules & triceps (+ jambes)', 'Chest, shoulders & triceps (+ legs)'),
  pull: L('Dos & biceps (+ jambes)', 'Back & biceps (+ legs)'),
  upper: L('Haut du corps complet (+ jambes)', 'Full upper body (+ legs)'),
  strA: L('Force A — Jambes (quadriceps) & poussée', 'Strength A — Legs (quads) & push'),
  strB: L('Force B — Chaîne postérieure & tirage', 'Strength B — Posterior chain & pull'),
  run: L('Course', 'Run'),
  run2: L('Course facile', 'Easy run'),
  runLong: L('Sortie longue facile', 'Long easy run'),
  bike: L('Vélo', 'Bike'),
  swim: L('Natation', 'Swim'),
  mobility: L('Mobilité & routine genou', 'Mobility & knee routine'),
  brick: L('Enchaînement vélo → course', 'Bike → run brick'),
  baseline: L('Évaluation de départ', 'Baseline assessment'),
  final: L('Tests de fin de programme (course 5 km)', 'End-of-program tests (5 km run)'),
  recovery: L('Séance de récupération', 'Recovery session'),
};

export const KIND_META = {
  legs: { sport: 'strength', load: 3, priority: 1 },
  push: { sport: 'strength', load: 2, priority: 2 },
  pull: { sport: 'strength', load: 2, priority: 2 },
  upper: { sport: 'strength', load: 2, priority: 2 },
  strA: { sport: 'strength', load: 3, priority: 1 },
  strB: { sport: 'strength', load: 3, priority: 2 },
  run: { sport: 'run', load: 2, priority: 3 },
  run2: { sport: 'run', load: 2, priority: 6 },
  runLong: { sport: 'run', load: 3, priority: 5 },
  bike: { sport: 'bike', load: 2, priority: 4 },
  swim: { sport: 'swim', load: 2, priority: 4 },
  brick: { sport: 'brick', load: 3, priority: 5 },
  mobility: { sport: 'mobility', load: 1, priority: 7 },
  baseline: { sport: 'test', load: 2, priority: 0 },
  final: { sport: 'test', load: 3, priority: 0 },
  recovery: { sport: 'mobility', load: 1, priority: 8 },
};

function baselineMain() {
  return [
    str('sl_balance', 2, L('Max 60 s — côté sain puis opéré (notez les secondes)', 'Max 60 s — healthy then operated side (record seconds)'), 30, { sides: true, test: 'sec' }),
    str('step_down', 2, L('Répétitions propres max (stop si genou rentre)', 'Max clean reps (stop if knee caves)'), 60, { sides: true, test: 'reps' }),
    str('sl_bridge', 2, L('Répétitions max par côté', 'Max reps per side'), 60, { sides: true, test: 'reps' }),
    str('sl_calf_raise', 2, L('Répétitions max par côté', 'Max reps per side'), 60, { sides: true, test: 'reps' }),
    str('leg_press', 3, L('Montez la charge jusqu’à 12 répétitions à effort 7/10. Notez la charge.', 'Increase load until 12 reps feel 7/10. Record the load.'), 90, { test: 'kg', key: true }),
    str('pushup', 1, L('Max de pompes propres', 'Max clean push-ups'), 60, { test: 'reps' }),
    str('plank', 1, L('Max secondes', 'Max seconds'), 60, { test: 'sec' }),
    block('run_walk', 12, L('TEST 12 min : course/marche à effort 6/10. Notez la distance (km) et le souffle.', '12-min TEST: run/walk at effort 6/10. Record distance (km) and breathing.'), { test: 'km' }),
  ];
}
function finalMain() {
  return [
    block('easy_run', 40, L('TEST 5 km : effort régulier 7/10 (pas un sprint). Notez le temps. Marchez si besoin.', '5 km TEST: steady 7/10 effort (not a sprint). Record time. Walk if needed.'), { test: 'min' }),
    str('sl_balance', 2, L('Max 60 s par côté', 'Max 60 s per side'), 30, { sides: true, test: 'sec' }),
    str('sl_calf_raise', 2, L('Répétitions max par côté', 'Max reps per side'), 60, { sides: true, test: 'reps' }),
    str('step_down', 2, L('Répétitions propres max', 'Max clean reps'), 60, { sides: true, test: 'reps' }),
  ];
}

function brickMain(phase, w) {
  const bikeMin = phase === 5 ? 30 + Math.min(w, 4) * 3 : 40;
  const runMin = phase === 5 ? 6 + Math.min(w, 4) : 10;
  return [
    block('bike_easy', bikeMin, L(`${bikeMin} min vélo facile`, `${bikeMin} min easy bike`)),
    block('easy_run', runMin, L(`${runMin} min course très facile directement après`, `${runMin} min very easy run straight after`)),
  ];
}

/**
 * Build a full session. `variant` in: full | short | easy | return | knee
 */
export function buildSession(kind, phase, weekInPhase, opts = {}, variant = 'full', deload = false) {
  let k = kind;
  // Option-driven substitutions
  if (k === 'swim' && opts.poolAccess === 'no') k = 'bike';
  if (variant === 'easy') k = 'recovery';
  if (k === 'run' && phase === 1 && weekInPhase === 1) k = 'baseline';
  if (k === 'run' && phase === 6 && weekInPhase === 3) k = 'final';

  let warmup, main, cooldown;
  switch (k) {
    case 'strA': case 'strB':
      warmup = WARMUP_STRENGTH;
      main = strengthMain(k === 'strA' ? 'A' : 'B', phase, opts);
      cooldown = COOLDOWN;
      break;
    case 'legs':
      warmup = WARMUP_STRENGTH;
      main = legDay(phase, opts);
      cooldown = COOLDOWN;
      break;
    case 'push': case 'pull': case 'upper':
      warmup = WARMUP_UPPER;
      main = k === 'push' ? pushDay(phase) : k === 'pull' ? pullDay(phase) : upperDay(phase);
      cooldown = COOLDOWN_UPPER;
      break;
    case 'run': {
      const r = weekRow(RUN, phase, weekInPhase) || RUN[phase][0];
      warmup = WARMUP_RUN; main = [block(r.ex, r.min, r.dose)]; cooldown = COOLDOWN_CARDIO;
      break;
    }
    case 'run2': {
      const m = RUN2[phase];
      const ex = phase === 1 ? 'run_walk' : 'easy_run';
      const dose = phase === 1
        ? L('6 × (2 min course / 1 min marche)', '6 × (2 min run / 1 min walk)')
        : L(`${m} min facile`, `${m} min easy`);
      warmup = WARMUP_RUN; main = [block(ex, m, dose)]; cooldown = COOLDOWN_CARDIO;
      break;
    }
    case 'runLong': {
      const m = RUN_LONG[Math.min(weekInPhase, RUN_LONG.length) - 1];
      warmup = WARMUP_RUN; main = [block('easy_run', m, L(`${m} min très facile`, `${m} min very easy`))]; cooldown = COOLDOWN_CARDIO;
      break;
    }
    case 'bike':
      warmup = WARMUP_BIKE; main = bikeBlock(phase, weekInPhase, opts); cooldown = COOLDOWN_CARDIO.slice(1);
      break;
    case 'swim':
      warmup = WARMUP_SWIM; main = swimBlock(phase, weekInPhase, opts); cooldown = COOLDOWN_CARDIO.slice(1);
      break;
    case 'brick':
      warmup = WARMUP_BIKE; main = brickMain(phase, weekInPhase); cooldown = COOLDOWN_CARDIO;
      break;
    case 'baseline':
      warmup = WARMUP_STRENGTH; main = baselineMain(); cooldown = COOLDOWN;
      break;
    case 'final':
      warmup = WARMUP_RUN; main = finalMain(); cooldown = COOLDOWN_CARDIO;
      break;
    case 'mobility': case 'recovery': default:
      warmup = [{ ex: 'brisk_walk', dose: L('3 min', '3 min') }];
      main = k === 'recovery'
        ? [block('bike_easy', 20, L('20 min très facile (ou marche)', '20 min very easy (or walk)')), ...mobilityMain().slice(0, 5)]
        : mobilityMain();
      cooldown = [{ ex: 'breathing', dose: L('3 min', '3 min') }];
      break;
  }

  main = main.map((m) => ({ ...m }));

  if (deload && variant === 'full') {
    main = main.map((m) => (m.min ? m : { ...m, sets: Math.max(1, m.sets - 1) }));
  }
  if (variant === 'short') {
    const key = main.filter((m) => m.key);
    const pick = key.length >= 2 ? key : main.slice(0, 3);
    main = pick.map((m) => (m.min ? { ...m, min: Math.round(m.min * 0.6), shortened: true } : { ...m, sets: Math.max(1, m.sets - 1) }));
    warmup = warmup.slice(0, 2);
    cooldown = cooldown.slice(-1);
  }
  if (variant === 'return') {
    main = main.filter((m) => !EXERCISES[m.ex]?.approval)
      .map((m) => (m.min ? { ...m, min: Math.round(m.min * 0.7), shortened: true } : { ...m, sets: Math.max(1, m.sets - 1) }));
  }
  if (variant === 'knee') {
    const swap = { split_squat: 'leg_press', goblet_box_squat: 'wall_sit', step_down: 'step_up', landing_drill: 'sl_balance', pogo_hops: 'y_reach', nordic: 'glute_bridge', sl_leg_press: 'leg_press', leg_ext: 'tke' };
    main = main.map((m) => {
      if (EXERCISES[m.ex]?.cat === 'run') return { ...m, ex: 'bike_easy', swapped: m.ex };
      if (swap[m.ex]) return { ...m, ex: swap[m.ex], swapped: m.ex, sets: Math.max(1, m.sets - 1) };
      return m;
    });
  }

  const title = TITLES[k] || TITLES[kind];
  const meta = KIND_META[k] || KIND_META[kind];
  return {
    kind: k,
    sport: meta.sport,
    load: variant === 'easy' ? 1 : (variant === 'short' || variant === 'return' ? Math.max(1, meta.load - 1) : meta.load),
    title,
    warmup, main, cooldown,
    durationMin: estimateDuration(warmup, main, cooldown),
    approvalNeeded: main.some((m) => EXERCISES[m.ex]?.approval),
  };
}

export function estimateDuration(warmup, main, cooldown) {
  let sec = warmup.length * 90 + cooldown.length * 75;
  for (const m of main) {
    if (m.min) sec += m.min * 60;
    else sec += m.sets * (50 + (m.rest || 60));
  }
  return Math.max(10, Math.round(sec / 60 / 5) * 5);
}

export { TITLES };
