// Pre-workout symptom check. This is NOT a diagnosis: it applies conservative, transparent rules.

/**
 * answers: {
 *   swelling: bool (new or increased swelling), instability: bool (giving way),
 *   locking: bool (locking/catching), sharp: bool (sharp pain), worse: bool (worse than last time),
 *   pain: 0-10 (current knee pain), chest: bool (chest pain/pressure), dizzy: bool (faint/dizzy),
 *   breath: bool (unusual breathlessness at rest or with little effort), sick: bool (fever/illness)
 * }
 * returns { level: 'stop'|'modify'|'go', reasons: [codes], variant?: 'knee'|'easy' }
 */
export function evaluateSymptoms(a = {}) {
  const reasons = [];
  if (a.chest) reasons.push('chest');
  if (a.dizzy) reasons.push('dizzy');
  if (a.breath) reasons.push('breath');
  if (reasons.length) return { level: 'stop', reasons, medical: 'urgent' };

  if (a.swelling) reasons.push('swelling');
  if (a.instability) reasons.push('instability');
  if (a.locking) reasons.push('locking');
  if (a.sharp) reasons.push('sharp');
  if ((a.pain ?? 0) >= 6) reasons.push('pain_high');
  if (reasons.length) return { level: 'stop', reasons, medical: 'knee', variant: 'easy' };

  if (a.sick) return { level: 'modify', reasons: ['sick'], variant: 'easy' };
  if ((a.pain ?? 0) >= 4 || a.worse) {
    return { level: 'modify', reasons: [a.worse ? 'worse' : 'pain_mid'], variant: 'knee' };
  }
  return { level: 'go', reasons: (a.pain ?? 0) > 0 ? ['pain_low'] : [] };
}

/** Pain-monitoring rule used during/after exercise (common in knee rehab). */
export function painRule(painDuring, painNextMorning) {
  if (painDuring > 5 || painNextMorning > 3) return 'reduce';
  if (painDuring > 3) return 'hold';
  return 'ok';
}

/** Whether a logged session allows progressing load next time. */
export function canProgress(log) {
  if (!log) return false;
  if ((log.kneePain ?? 0) > 3) return false;
  if (log.symptomLevel && log.symptomLevel !== 'go') return false;
  return true;
}
