/** PRD §10.1 — Bayesian Knowledge Tracing per micro-skill. Interface stays stable for a learned model later. */
export type BktParams = { p_learn: number; p_slip: number; p_guess: number };

export function updateMastery(p: number, correct: boolean, { p_learn, p_slip, p_guess }: BktParams) {
  const pObs = correct ? (p * (1 - p_slip)) / (p * (1 - p_slip) + (1 - p) * p_guess) : (p * p_slip) / (p * p_slip + (1 - p) * (1 - p_guess));
  return pObs + (1 - pObs) * p_learn;
}
