/** The teachers card on the phone Home: "coming soon" until the first teacher is live, then their photos. */
import type { InstructorCard, InstructorsList } from "./shared";

export const HIDE_DAYS = 7;
export type HomeCard = { kind: "soon" } | { kind: "live"; teachers: InstructorCard[] } | null;

/** `hidden` = what ✕ stored: "<kind>:<time>". Hiding "coming soon" never hides the launch. */
export function homeCard(list: InstructorsList, hidden: string | null, now: number): HomeCard {
  const teachers = list.live.filter((c) => !c.preview); // staff also receive drafts: show them what learners see
  const card: HomeCard = teachers.length ? { kind: "live", teachers } : list.interested ? null : { kind: "soon" };
  const [kind, at] = (hidden ?? "").split(":");
  return card && kind === card.kind && now - Number(at) < HIDE_DAYS * 86_400_000 ? null : card;
}
