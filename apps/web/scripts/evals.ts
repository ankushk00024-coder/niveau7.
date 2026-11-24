/**
 * pnpm -F web evals --suite writing [--strict]
 * Runs the writing scorer over the gold set and prints PRD §12 metrics and gates.
 * Exits 1 if a gate fails. While the gold set is below 30 marked samples the result is
 * reported as Beta and does not fail unless --strict is passed.
 * TODO(supabase): read gold_samples + gold_marks from the database instead of the seed.
 */
import { GOLD_SEED } from "../lib/writing/gold-seed";
import { WRITING_BLUEPRINTS } from "../lib/writing/content";
import { scoreWriting } from "../lib/writing/scorer";
import { GOLD_TARGET, writingGates } from "../lib/ml/metrics";

const args = process.argv.slice(2);
const suite = args[args.indexOf("--suite") + 1] ?? "writing";
const strict = args.includes("--strict");
if (suite !== "writing") {
  console.error(`Suite "${suite}" is not available yet (speaking arrives in M4).`);
  process.exit(2);
}

// samples whose examiners differ by more than one level wait for adjudication and are left out
const gap = (g: (typeof GOLD_SEED)[number]) => (g.marks.length < 2 ? 0 : Math.max(...g.marks.map((m) => m.overall)) - Math.min(...g.marks.map((m) => m.overall)));
const pending = GOLD_SEED.filter((g) => gap(g) > 1).map((g) => g.id);
const rows = GOLD_SEED.filter((g) => g.marks.length && gap(g) <= 1).map((g) => {
  const bp = WRITING_BLUEPRINTS.find((b) => b.id === g.blueprint_id)!;
  const ai = scoreWriting({ text: g.text, blueprint: bp, requiredElements: [], l1: null }).overall;
  const human = g.marks.reduce((s, m) => s + m.overall, 0) / g.marks.length;
  const twice = scoreWriting({ text: g.text, blueprint: bp, requiredElements: [], l1: null }).overall;
  return { id: g.id, l1: g.l1, ai, human, stable: Math.round(ai) === Math.round(twice) };
});

const r = writingGates(
  rows.map((x) => x.ai),
  rows.map((x) => x.human),
  rows.map((x) => x.l1),
);
const stability = rows.length ? rows.filter((x) => x.stable).length / rows.length : 0;
const gates = [...r.gates, { name: "Re-score stability", value: stability, threshold: "≥ 95%", pass: rows.length ? stability >= 0.95 : null }];

const pad = (s: string, n: number) => s.padEnd(n);
console.log(`\nNiveau 7 evals · suite=${suite} · n=${rows.length} marked samples (target ${GOLD_TARGET})${pending.length ? ` · awaiting adjudication: ${pending.join(", ")}` : ""}\n`);
console.log(pad("sample", 8), pad("L1", 4), pad("AI", 6), "examiner");
for (const x of rows) console.log(pad(x.id, 8), pad(x.l1, 4), pad(x.ai.toFixed(1), 6), x.human.toFixed(1));
console.log("\nGate".padEnd(34), "value".padEnd(10), "target".padEnd(14), "result");
for (const g of gates) {
  const v = /Within|stability/.test(g.name) ? `${Math.round(g.value * 100)}%` : g.value.toFixed(2);
  console.log(pad(g.name, 33), pad(v, 10), pad(g.threshold, 14), g.pass === null ? "n/a" : g.pass ? "PASS" : "FAIL");
}
console.log("\nBias by L1:", r.bias.map((b) => `${b.group} ${b.bias >= 0 ? "+" : ""}${b.bias.toFixed(2)} (n${b.n})`).join(" · "));

const failed = gates.filter((g) => g.pass === false);
const beta = rows.length < 30;
if (beta) console.log(`\nBETA: fewer than 30 marked samples — results are informational${strict ? " (strict mode: gates enforced)" : ""}.`);
if (failed.length && (strict || !beta)) {
  console.log(`\n✗ ${failed.length} gate(s) failed.`);
  process.exit(1);
}
console.log(failed.length ? `\n${failed.length} gate(s) below target (not enforced in beta).` : "\n✓ All evaluable gates pass.");
