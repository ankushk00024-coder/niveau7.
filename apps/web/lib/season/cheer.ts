/** A little burst of stars where something good happened (a right answer, a finished lesson…). Drawn by the Christmas snow layer; does nothing when it isn't there. */
export const CHEER = "p7:cheer";
export type CheerDetail = { x?: number; y?: number; big?: boolean };
export function cheer(detail: CheerDetail = {}) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<CheerDetail>(CHEER, { detail }));
}
