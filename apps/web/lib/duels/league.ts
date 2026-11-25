/**
 * PRD M10 Examiner Duels: asynchronous ranked speaking battles on the same prompt within a level league.
 * Score = AI score + peer votes, with the peer share capped at 30% (and ramped up only as votes arrive).
 * Seasons last 4 weeks; top 20% promote, bottom 20% relegate. Pure functions, unit-tested.
 */
export const SEASON_WEEKS = 4;
/** Season 1 starts on this Monday (UTC). */
export const SEASON_ANCHOR = Date.UTC(2026, 10, 2);
export const PEER_CAP = 0.3;
export const FULL_VOTES = 10;
const WEEK = 7 * 864e5;

export interface League {
  id: "bronze" | "silver" | "gold" | "platinum" | "diamond";
  en: string;
  fr: string;
  min: number;
  max: number;
  color: string;
}
export const LEAGUES: League[] = [
  { id: "bronze", en: "Bronze", fr: "Bronze", min: 0, max: 5.5, color: "#c27c4a" },
  { id: "silver", en: "Silver", fr: "Argent", min: 5.5, max: 6.5, color: "#8f9bb3" },
  { id: "gold", en: "Gold", fr: "Or", min: 6.5, max: 7.5, color: "#e0a91b" },
  { id: "platinum", en: "Platinum", fr: "Platine", min: 7.5, max: 8.5, color: "#2a9d8f" },
  { id: "diamond", en: "Diamond", fr: "Diamant", min: 8.5, max: 99, color: "#7c6cf0" },
];

export function leagueFor(speakingMean: number | null): League {
  const m = speakingMean ?? 6;
  return LEAGUES.find((l) => m >= l.min && m < l.max) ?? LEAGUES[0];
}

export function seasonFor(now = Date.now()) {
  const weeks = Math.floor((now - SEASON_ANCHOR) / WEEK);
  const index = Math.floor(weeks / SEASON_WEEKS);
  const start = SEASON_ANCHOR + index * SEASON_WEEKS * WEEK;
  const end = start + SEASON_WEEKS * WEEK;
  return { number: index + 1, start: new Date(start).toISOString(), end: new Date(end).toISOString(), week: (weeks % SEASON_WEEKS) + 1, week_index: weeks, days_left: Math.ceil((end - now) / 864e5) };
}

/** Peer share of the score: 0 with no votes, growing to the 30% cap at 10 votes. */
export function peerWeight(votes: number) {
  return PEER_CAP * Math.min(1, Math.max(0, votes) / FULL_VOTES);
}
/** Smoothed win rate (Laplace) as 0–100, so one lucky vote can’t dominate. */
export function peerScore(wins: number, votes: number) {
  return ((wins + 1) / (votes + 2)) * 100;
}
/** AI NCLC (3–12) mapped to 0–100. */
export function aiScore(nclc: number) {
  return Math.min(100, Math.max(0, ((nclc - 3) / 9) * 100));
}
export function duelPoints(aiNclc: number, wins: number, votes: number) {
  const w = peerWeight(votes);
  return Math.round((1 - w) * aiScore(aiNclc) + w * peerScore(wins, votes));
}

export interface Standing {
  id: string;
  points: number;
  zone: "promote" | "stay" | "relegate";
  rank: number;
}
/** Season table: total points over rounds; top/bottom 20% zones when the league has ≥ 5 players. */
export function standings(rows: { id: string; points: number }[]): Standing[] {
  const sorted = [...rows].sort((a, b) => b.points - a.points);
  const n = sorted.length;
  const k = n >= 5 ? Math.max(1, Math.floor(n * 0.2)) : 0;
  return sorted.map((r, i) => ({ id: r.id, points: r.points, rank: i + 1, zone: i < k ? "promote" : i >= n - k ? "relegate" : "stay" }));
}

/** Next pair to judge: never your own answer, never a pair you already judged, least-voted first. */
export function nextPair<T extends { id: string; author: string; votes: number; hidden?: boolean }>(subs: T[], voter: string, judged: Set<string>): [T, T] | null {
  const pool = subs.filter((s) => s.author !== voter && !s.hidden).sort((a, b) => a.votes - b.votes);
  for (let i = 0; i < pool.length; i++) {
    for (let j = i + 1; j < pool.length; j++) {
      const key = [pool[i].id, pool[j].id].sort().join("|");
      if (!judged.has(key)) return [pool[i], pool[j]];
    }
  }
  return null;
}
export const pairKey = (a: string, b: string) => [a, b].sort().join("|");
