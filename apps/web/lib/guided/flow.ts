/**
 * The guided lesson as a small state machine (pure, tested): sentence 1 … n, then the paragraph, then done.
 * - every recording is an `attempt`; an answer for an older attempt is ignored, so a late check can't overwrite a newer one;
 * - `advance` names the step it leaves, so a double tap can't skip a sentence.
 */
import type { Feedback } from "./feedback";

export type Phase = "ready" | "starting" | "recording" | "checking" | "result";
/** the paragraph has no grade: "saved" means the learner can listen to it */
export type Outcome = Feedback | { kind: "saved" };
export type Flow = { step: number; steps: number; phase: Phase; attempt: number; outcome: Outcome | null; done: boolean };
export type FlowEvent =
  | { type: "record" }
  | { type: "recording"; attempt: number }
  | { type: "stop" }
  | { type: "outcome"; attempt: number; outcome: Outcome }
  | { type: "retry" }
  | { type: "advance"; from: number }
  | { type: "restart" };

export const startFlow = (steps: number, step = 0): Flow => ({ step: Number.isInteger(step) && step > 0 && step <= steps ? step : 0, steps, phase: "ready", attempt: 0, outcome: null, done: false });
export const onParagraph = (f: Flow) => f.step === f.steps;

export function flow(f: Flow, e: FlowEvent): Flow {
  if (f.done && e.type !== "restart") return f;
  switch (e.type) {
    case "record":
      return f.phase === "ready" || f.phase === "result" ? { ...f, phase: "starting", attempt: f.attempt + 1, outcome: null } : f;
    case "recording":
      return f.phase === "starting" && e.attempt === f.attempt ? { ...f, phase: "recording" } : f;
    case "stop":
      return f.phase === "recording" ? { ...f, phase: "checking" } : f;
    case "outcome":
      return e.attempt === f.attempt && (f.phase === "starting" || f.phase === "checking") ? { ...f, phase: "result", outcome: e.outcome } : f;
    case "retry":
      return f.phase === "result" ? { ...f, phase: "ready", outcome: null } : f;
    case "advance":
      if (e.from !== f.step || f.phase === "recording") return f;
      // a new attempt number: anything still on its way belongs to the step we just left
      return f.step >= f.steps ? { ...f, phase: "ready", outcome: null, attempt: f.attempt + 1, done: true } : { ...f, step: f.step + 1, phase: "ready", outcome: null, attempt: f.attempt + 1 };
    case "restart":
      return { ...startFlow(f.steps), attempt: f.attempt + 1 };
  }
}
