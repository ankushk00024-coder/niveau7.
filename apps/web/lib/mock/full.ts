/**
 * Full mock test (Pro): exam-length listening and reading, written fresh by the AI at the learner's level.
 * Pure and tested — the route asks Gemini for batches, `cleanBatch` keeps only questions that pass QA, and the mock
 * tops up from the item bank if the AI is slow or down.
 *
 * Official structure (TEF Canada / TCF Canada):
 *  - TEF: listening 40 questions · 40 min, reading 40 questions · 60 min, writing 2 tasks · 60 min, speaking 2 tasks · 15 min
 *  - TCF: listening 39 questions · 35 min, reading 39 questions · 60 min, writing 3 tasks · 60 min, speaking 3 tasks · 12 min
 */
import type { ListenAccent, McqItem, McqQType, McqSkill, Stimulus, StimulusKind } from "@/lib/types";
import type { Schema } from "@/lib/ai/gemini";

export type ExamId = "TEF_CANADA" | "TCF_CANADA";
export const FULL_MCQ: Record<ExamId, Record<McqSkill, { questions: number; minutes: number }>> = {
  TEF_CANADA: { listening: { questions: 40, minutes: 40 }, reading: { questions: 40, minutes: 60 } },
  TCF_CANADA: { listening: { questions: 39, minutes: 35 }, reading: { questions: 39, minutes: 60 } },
};
/** Questions asked of the AI per call (a mock section = 4 calls in parallel). */
export const AI_BATCH = 10;
export const AI_BATCHES = 4;

/** Seconds for a section of `count` questions: the exam's time per question, rounded to the minute. */
export function sectionSeconds(exam: ExamId, skill: McqSkill, count: number) {
  const s = FULL_MCQ[exam][skill];
  const n = Math.max(1, Math.min(s.questions, count));
  return Math.max(5, Math.round((s.minutes * n) / s.questions)) * 60;
}

/**
 * Level band for each batch, easy → hard, centred on the learner (the real exams also run from easy to hard).
 * NCLC scale 1–12; the hardest batch sits one level above the learner so strong learners are stretched.
 */
export function batchLevels(level: number | null, batches = AI_BATCHES): number[] {
  const l = Math.max(2, Math.min(11, level ?? 5));
  const lo = Math.max(1, l - 2);
  const hi = Math.min(12, l + 1);
  return Array.from({ length: batches }, (_, i) => Math.round((lo + ((hi - lo) * i) / Math.max(1, batches - 1)) * 2) / 2);
}

export function cefr(nclc: number) {
  return nclc <= 2 ? "A1" : nclc <= 4 ? "A2" : nclc <= 6 ? "B1" : nclc <= 8 ? "B2" : nclc <= 10 ? "C1" : "C2";
}

const LISTEN_KINDS: StimulusKind[] = ["dialogue", "voicemail", "announcement", "radio", "interview", "phone_menu"];
const READ_KINDS: StimulusKind[] = ["notice", "email", "ad", "article", "letter", "opinion", "document"];
const QTYPES: McqQType[] = ["gist", "detail", "numbers", "inference", "attitude", "vocab", "reference", "instructions", "argument"];
const THEMES = ["work", "housing", "health", "transport", "shopping", "school", "leisure", "environment", "public services", "community", "technology", "culture", "weather", "family", "food"];

export function mockPrompt(o: { exam: ExamId; skill: McqSkill; level: number; count: number; seed: number }) {
  const examName = o.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada";
  const level = `NCLC ${o.level} (≈ CEFR ${cefr(o.level)})`;
  // like the exam: several questions on the same text, so the learner works through one passage at a time
  const perText = o.skill === "listening" ? "3 to 5" : "4 to 6";
  const themes = [0, 1, 2, 3].map((i) => THEMES[(o.seed + i * 4) % THEMES.length]).join(", ");
  const system = [
    `You write ORIGINAL practice questions for the ${o.skill} section of the ${examName} exam, for adults immigrating to Canada.`,
    "Never copy or paraphrase real exam questions. Everyday Canadian life (Québec, Ontario, Acadie, the West), neutral and respectful.",
    "French must be natural and correct. Each question has exactly 4 options in French, one correct answer, and the distractors must be plausible but clearly wrong from the text.",
    "`evidence` is a short phrase copied EXACTLY (same characters) from the text that proves the answer.",
    o.skill === "listening"
      ? "Listening: each recording is spoken lines (speaker name, gender f/m, text) — a dialogue, voicemail, announcement, radio extract or interview. 4–12 lines, ≤ 200 characters each, spoken style, with enough content for every question. The learner hears it once."
      : "Reading: each text is a notice, e-mail, ad, article, letter, opinion piece or official document, 120–380 words depending on the level, with enough content for every question.",
    "All the questions about a text must be answerable from that text only, in the order the information appears.",
  ].join("\n");
  const user = [
    `Write ${o.count} questions at ${level}, spread over several ${o.skill === "listening" ? "recordings" : "texts"} (${perText} questions each).`,
    `Vary the question types (main idea, detail, numbers/times, inference, attitude, vocabulary in context, instructions). Themes to use: ${themes}.`,
    `Give every question its own level (NCLC, number) close to ${o.level}.`,
  ].join("\n");
  return { system, user };
}

export const MOCK_SCHEMA: Schema = {
  type: "OBJECT",
  properties: {
    texts: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          theme: { type: "STRING" },
          kind: { type: "STRING" },
          text: { type: "STRING", description: "reading: the full text; listening: empty" },
          lines: { type: "ARRAY", items: { type: "OBJECT", properties: { speaker: { type: "STRING" }, gender: { type: "STRING", enum: ["f", "m"] }, text: { type: "STRING" } }, required: ["speaker", "gender", "text"] } },
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { stem: { type: "STRING" }, options: { type: "ARRAY", items: { type: "STRING" } }, answer: { type: "INTEGER" }, evidence: { type: "STRING" }, qtype: { type: "STRING" }, level: { type: "NUMBER" } },
              required: ["stem", "options", "answer", "evidence"],
            },
          },
        },
        required: ["title", "questions"],
      },
    },
  },
  required: ["texts"],
};

type RawQ = { stem?: unknown; options?: unknown; answer?: unknown; evidence?: unknown; qtype?: unknown; level?: unknown };
type RawText = { title?: unknown; theme?: unknown; kind?: unknown; text?: unknown; lines?: unknown; questions?: unknown };
const str = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

/**
 * Keep only well-formed questions: 4 distinct options, a valid key, evidence found in the text, French text present.
 * Returns stimuli + items ready for a mock (status live, source ai_generated, never added to the shared bank).
 */
export function cleanBatch(raw: unknown, o: { skill: McqSkill; level: number; uid: () => string; now?: string; accent?: ListenAccent }): { stimuli: Stimulus[]; items: McqItem[]; rejected: number } {
  const texts = (raw && typeof raw === "object" && Array.isArray((raw as { texts?: unknown }).texts) ? (raw as { texts: RawText[] }).texts : []).slice(0, 12);
  const stimuli: Stimulus[] = [];
  const items: McqItem[] = [];
  let rejected = 0;
  const now = o.now ?? new Date().toISOString();
  for (const t of texts) {
    const qs = Array.isArray(t.questions) ? (t.questions as RawQ[]).slice(0, 6) : [];
    let lines: Stimulus["lines"];
    let text: string;
    if (o.skill === "listening") {
      lines = (Array.isArray(t.lines) ? (t.lines as { speaker?: unknown; gender?: unknown; text?: unknown }[]) : [])
        .slice(0, 12)
        .map((l) => ({ speaker: str(l.speaker, 40) || "Voix", gender: l.gender === "m" ? ("m" as const) : ("f" as const), text: str(l.text, 300) }))
        .filter((l) => l.text.length >= 2);
      text = lines.map((l) => l.text).join("\n");
      if (lines.length < 1 || text.length < 40) {
        rejected += qs.length;
        continue;
      }
    } else {
      text = typeof t.text === "string" ? t.text.trim().slice(0, 4000) : "";
      if (text.length < 120) {
        rejected += qs.length;
        continue;
      }
    }
    const sid = o.uid();
    const kinds = o.skill === "listening" ? LISTEN_KINDS : READ_KINDS;
    const kept: McqItem[] = [];
    for (const q of qs) {
      const stem = str(q.stem, 300);
      const options = Array.isArray(q.options) ? (q.options as unknown[]).map((x) => str(x, 200)) : [];
      const answer = typeof q.answer === "number" && Number.isInteger(q.answer) ? q.answer : -1;
      const evidence = str(q.evidence, 300);
      const distinct = new Set(options.map(norm)).size === 4 && options.every((x) => x.length > 0);
      const found = evidence.length >= 2 && norm(text).includes(norm(evidence));
      if (stem.length < 4 || options.length !== 4 || !distinct || answer < 0 || answer > 3 || !found) {
        rejected++;
        continue;
      }
      const lv = typeof q.level === "number" && Number.isFinite(q.level) ? Math.max(1, Math.min(12, Math.round(q.level * 2) / 2)) : o.level;
      kept.push({
        id: o.uid(), stimulus_id: sid, skill: o.skill, level_target: lv,
        qtype: QTYPES.includes(q.qtype as McqQType) ? (q.qtype as McqQType) : "detail",
        micro_skills: [], stem, options, answer, evidence, status: "live", source: "ai_generated",
        irt_b: null, irt_n: 0, reviewed_by: null, reviewed_at: null, created_at: now,
      });
    }
    if (!kept.length) continue;
    const kind = kinds.includes(t.kind as StimulusKind) ? (t.kind as StimulusKind) : kinds[0];
    stimuli.push({
      id: sid, skill: o.skill, kind, title: str(t.title, 120) || "Document", theme: str(t.theme, 40) || "life",
      accent: o.skill === "listening" ? (o.accent ?? "qc") : null,
      level: Math.round((kept.reduce((a, i) => a + i.level_target, 0) / kept.length) * 2) / 2,
      text, ...(lines ? { lines } : {}), glossary: [],
    });
    items.push(...kept);
  }
  return { stimuli, items, rejected };
}

/** Order a section: easiest first (like the exams), keeping each text's questions together. */
export function orderSection(items: McqItem[]): McqItem[] {
  const byStim = new Map<string, McqItem[]>();
  for (const i of items) byStim.set(i.stimulus_id, [...(byStim.get(i.stimulus_id) ?? []), i]);
  const avg = (xs: McqItem[]) => xs.reduce((a, i) => a + i.level_target, 0) / xs.length;
  return [...byStim.values()].sort((a, b) => avg(a) - avg(b)).flat();
}
