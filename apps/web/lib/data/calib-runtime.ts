/**
 * Calibrator step of the scoring pipeline (PRD A10 / §10.4). The ACTIVE `model_versions` row decides
 * what the learner sees; a SHADOW row (if any) is computed on the same input and only logged, so staff
 * can compare before promoting. v0 (identity) is the seeded active row for both skills.
 * TODO(supabase): model_versions table; shadow log → `agent_runs.trace` or a `calib_shadow` table.
 */
import { calibrate, V0 } from "@/lib/ml/calibrator";
import type { ModelVersion, ShadowEntry, WritingResult } from "@/lib/types";
import { read, write } from "./store";

export const MK = { models: "n7.mock.models", shadow: "n7.mock.calibShadow" };

export const SEED_MODELS: ModelVersion[] = (["writing", "speaking"] as const).map((s) => ({
  id: `calib-${s}-v0`,
  kind: `calibrator_${s}` as const,
  version: "v0",
  params: V0,
  metrics: null,
  status: "active",
  simulated: false,
  data_from: null,
  data_to: null,
  created_at: "2026-11-24T00:00:00Z",
  promoted_at: "2026-11-24T00:00:00Z",
  promoted_by: "system",
}));

export function models(): ModelVersion[] {
  return read<ModelVersion[]>(MK.models) ?? SEED_MODELS;
}
export function saveModels(list: ModelVersion[]) {
  write(MK.models, list);
}
export function shadowLog(): ShadowEntry[] {
  return read<ShadowEntry[]>(MK.shadow) ?? [];
}

/** Apply the active calibrator to a fresh result; log the shadow calibrator's answer next to it. */
export function applyCalibration<R extends Pick<WritingResult, "overall" | "ci_low" | "ci_high" | "disagreement" | "model_version" | "raw_overall">>(skill: "writing" | "speaking", result: R, l1: string | null, attemptId: string): R {
  const list = models().filter((m) => m.kind === `calibrator_${skill}`);
  const active = list.find((m) => m.status === "active");
  const shadow = list.find((m) => m.status === "shadow");
  const raw = result.overall;
  let out = result;
  if (active && active.version !== "v0") {
    const c = calibrate(active.params, raw, l1, result.disagreement);
    out = { ...result, raw_overall: raw, overall: c.overall, ci_low: c.ci_low, ci_high: c.ci_high, model_version: active.id };
  }
  if (shadow) {
    const s = calibrate(shadow.params, raw, l1, result.disagreement);
    const e: ShadowEntry = { attempt_id: attemptId, skill, l1, at: new Date().toISOString(), raw, active: out.overall, active_id: active?.id ?? "none", shadow: s.overall, shadow_id: shadow.id };
    write(MK.shadow, [e, ...shadowLog()].slice(0, 200));
  }
  return out;
}
