import { weeksToTarget } from "@/lib/ml/forecast";

export type Stop = { nclc: number; weeks: number; label: string; goal: boolean };

/** The stops between today and the goal, with an honest pace: the same study-hours curve the dashboard uses. */
export function lineStops(current: number, target: number, hoursPerWeek: number): Stop[] {
  const marks: [number, string][] = [
    [4, "Everyday French"],
    [5, "Conversations"],
    [7, "Work and debate"],
    [9, "Advanced"],
  ];
  const at = (n: number) => weeksToTarget(current, n, hoursPerWeek, 0.25);
  const between = marks.filter(([n]) => n > current + 0.4 && n < target).slice(-2);
  return [...between.map(([nclc, label]) => ({ nclc, weeks: at(nclc), label, goal: false })), { nclc: target, weeks: at(target), label: "Your goal", goal: true }];
}

export const hoursThisYear = (hoursPerWeek: number) => hoursPerWeek * 52;

export function monthAfter(weeks: number, from = new Date()) {
  return new Date(from.getTime() + weeks * 7 * 864e5).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
}
