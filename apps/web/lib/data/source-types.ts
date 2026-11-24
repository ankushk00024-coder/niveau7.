import type { McqSkill, Skill } from "@/lib/types";

export interface DiagnosticStatus {
  skills: Record<Skill, { done: boolean; nclc: number | null; sd: number | null }>;
  started_at: string | null;
  complete: boolean;
}
export interface IrtReportT {
  at: string;
  fitted: number;
  total: number;
  responses: number;
  r: number | null;
  points: { id: string; skill: McqSkill; level_b: number; fitted_b: number; n: number }[];
}
