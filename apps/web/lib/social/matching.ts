/**
 * PRD M7 — squad matching job. Groups learners by exam + exam window (±14 days) + level band into
 * squads of 4–6. A cluster too small for a squad stays "solo for now"; nobody is forced into a squad
 * with a different exam, a different level band or a far-away date.
 */
export interface Candidate {
  id: string;
  exam: string;
  exam_date: string | null; // YYYY-MM-DD, null = not booked
  level: number; // mean NCLC across measured skills
}

export const MIN_SQUAD = 4;
export const MAX_SQUAD = 6;
export const WINDOW_DAYS = 14;

export function levelBand(level: number) {
  return level < 5 ? "≤5" : level < 6 ? "5–6" : level < 7 ? "6–7" : "7+";
}

const dayNum = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};

/** Splits n people into the fewest groups of MIN..MAX (balanced); null if impossible. */
export function splitSizes(n: number): number[] | null {
  if (n < MIN_SQUAD) return null;
  const k = Math.ceil(n / MAX_SQUAD);
  if (n / k < MIN_SQUAD) return null;
  const base = Math.floor(n / k);
  return Array.from({ length: k }, (_, i) => base + (i < n % k ? 1 : 0));
}

export function matchSquads(cands: Candidate[]): { squads: Candidate[][]; solo: Candidate[] } {
  const groups = new Map<string, Candidate[]>();
  for (const c of cands) {
    const k = `${c.exam}|${levelBand(c.level)}|${c.exam_date ? "dated" : "open"}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(c);
  }
  const squads: Candidate[][] = [];
  const solo: Candidate[] = [];
  for (const [k, list] of groups) {
    if (k.endsWith("|open")) {
      // no exam date yet: group by exam + band only
      const sizes = splitSizes(list.length);
      if (!sizes) solo.push(...list);
      else {
        let i = 0;
        for (const s of sizes) squads.push(list.slice(i, (i += s)));
      }
      continue;
    }
    const sorted = [...list].sort((a, b) => a.exam_date!.localeCompare(b.exam_date!));
    // clusters: everyone within ±14 days of the cluster’s first member’s window centre (width 28 days)
    let i = 0;
    while (i < sorted.length) {
      const start = dayNum(sorted[i].exam_date!);
      let j = i;
      while (j < sorted.length && dayNum(sorted[j].exam_date!) - start <= 2 * WINDOW_DAYS) j++;
      const cluster = sorted.slice(i, j);
      const sizes = splitSizes(cluster.length);
      if (!sizes) {
        solo.push(sorted[i]); // the earliest can’t form a squad from here; slide the window
        i++;
        continue;
      }
      let p = 0;
      for (const s of sizes) squads.push(cluster.slice(p, (p += s)));
      i = j;
    }
  }
  return { squads, solo };
}

/** Every pair in a squad shares exam and band, and their dates are within the ±14-day window. */
export function squadIsValid(s: Candidate[]) {
  if (s.length < MIN_SQUAD || s.length > MAX_SQUAD) return false;
  const exam = s[0].exam;
  const band = levelBand(s[0].level);
  if (!s.every((c) => c.exam === exam && levelBand(c.level) === band)) return false;
  const dated = s.filter((c) => c.exam_date);
  if (dated.length && dated.length !== s.length) return false;
  if (!dated.length) return true;
  const days = dated.map((c) => dayNum(c.exam_date!));
  return Math.max(...days) - Math.min(...days) <= 2 * WINDOW_DAYS;
}
