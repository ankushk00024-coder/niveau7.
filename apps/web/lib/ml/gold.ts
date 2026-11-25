import type { GoldSample } from "@/lib/types";

/** Two examiner marks more than one level apart need adjudication before the sample counts. */
export function needsAdjudication(s: GoldSample) {
  if (s.adjudicated_nclc != null || s.marks.length < 2) return false;
  const o = s.marks.map((m) => m.overall_nclc);
  return Math.max(...o) - Math.min(...o) > 1;
}
