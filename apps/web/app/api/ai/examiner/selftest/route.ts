/**
 * POST /api/ai/examiner/selftest { scenario_id, lines: string[], pressure? } — plays a whole speaking session through the real
 * AI listener + exam engine and returns the dialogue, timings and any examiner sentence said twice. No learner account and
 * nothing stored. Protected by the Vault cron key (`x-p7-cron`), like the other server jobs.
 */
import { json, readJson } from "@/lib/ai/auth";
import { listenToLearner } from "@/lib/ai/examiner-server";
import { serviceRpc } from "@/lib/billing/server/db";
import { personaById, scenarioById } from "@/lib/speaking/content";
import { examinerReply, examinerSentences, openingTurn } from "@/lib/speaking/examiner";

export const maxDuration = 60;

export async function POST(req: Request) {
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key) || !(await serviceRpc<boolean>("cron_key_ok", { k: key }).catch(() => false))) return json({ error: "forbidden" }, 403);
  const b = await readJson<{ scenario_id?: string; lines?: string[]; pressure?: number }>(req, 12_000);
  const sc = b?.scenario_id ? scenarioById(b.scenario_id) : undefined;
  if (!sc || !Array.isArray(b?.lines)) return json({ error: "validation" }, 400);
  const persona = personaById(sc.persona_id);
  const pressure = b.pressure ?? 3;
  const open = openingTurn(sc, persona, pressure, "exam");
  let state = open.state;
  const talk: { speaker: string; text: string; note?: string; ms?: number; ai?: boolean }[] = [{ speaker: "examiner", text: open.reply_fr }];
  for (const text of b.lines.slice(0, 12)) {
    talk.push({ speaker: "learner", text: String(text) });
    const t0 = Date.now();
    const insight = await listenToLearner(sc, state.asked, talk).catch(() => null);
    const r = examinerReply({ scenario: sc, blueprintId: sc.blueprint_id, persona, pressure, mode: "exam", state, learnerText: String(text), timeRemainingSec: 200, insight });
    talk.push({ speaker: "examiner", text: r.reply_fr, note: r.internal_note, ms: Date.now() - t0, ai: Boolean(insight) });
    state = r.state;
    if (r.should_end) break;
  }
  const said = talk.filter((t) => t.speaker === "examiner").flatMap((t) => examinerSentences(t.text));
  return json({ scenario: sc.id, talk, said_twice: [...new Set(said.filter((s, i) => said.indexOf(s) !== i))] });
}
