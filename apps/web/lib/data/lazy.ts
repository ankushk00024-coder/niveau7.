/**
 * The data layer carries the whole practice content (item bank, story, course…), ~450 KB of JavaScript. Public pages load it
 * only when they actually need data (audit F), through this one lazy import; the learner app still gets it right away.
 */
import type { DataSource } from "./source";

let p: Promise<DataSource> | null = null;
export function loadData(): Promise<DataSource> {
  if (!p) p = import("./index").then((m) => m.data);
  return p;
}
