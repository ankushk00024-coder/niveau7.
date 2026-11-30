import type { SquadMemberStat } from "@/lib/types";

export function fmtMinutes(m: number) {
  const mins = Math.floor(m);
  if (mins < 1) return "0 min";
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, "0")}`;
}

/** Ranks the squad by practice time (this week or today); level breaks ties. */
export function rankMembers(members: SquadMemberStat[], by: "week" | "today") {
  const key = (m: SquadMemberStat) => (by === "week" ? m.minutes_week : m.minutes_today);
  return [...members].sort((a, b) => key(b) - key(a) || (b.level ?? -1) - (a.level ?? -1) || a.name.localeCompare(b.name));
}
