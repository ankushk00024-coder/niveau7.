/**
 * Full mock test (Pro): exam-length listening and reading, written fresh by the AI at the learner's level.
 * Pure and tested — the route asks Gemini for batches, `cleanBatch` keeps only questions that pass QA, and the mock
 * tops up from the item bank if the AI is slow or down.
 *
 * Official structure (TEF Canada / TCF Canada, from the FEI and CCIP candidate guides):
 *  - TEF: listening 40 questions · 40 min, reading 40 questions · 60 min,
 *         writing Section A (continue a news story, 80+ words, 25 min) + Section B (argued letter, 200+ words, 35 min),
 *         speaking Section A (phone call: get information, 5 min) + Section B (convince a friend, 10 min)
 *  - TCF: listening 39 questions · 35 min, reading 39 questions · 60 min,
 *         writing Task 1 (message 60–120 words) + Task 2 (article/blog 120–150) + Task 3 (two views + opinion 120–180), 60 min,
 *         speaking Task 1 (guided interview, 2 min) + Task 2 (role play: ask questions, 5 min 30) + Task 3 (point of view, 4 min 30)
 * The questions are original (never real past papers): the AI is given the paper's structure and the CEFR level descriptors.
 */
import type { ListenAccent, McqItem, McqQType, McqSkill, Stimulus, StimulusKind } from "@/lib/types";
import type { Schema } from "@/lib/ai/gemini";

export type ExamId = "TEF_CANADA" | "TCF_CANADA";
export const FULL_MCQ: Record<ExamId, Record<McqSkill, { questions: number; minutes: number }>> = {
  TEF_CANADA: { listening: { questions: 40, minutes: 40 }, reading: { questions: 40, minutes: 60 } },
  TCF_CANADA: { listening: { questions: 39, minutes: 35 }, reading: { questions: 39, minutes: 60 } },
};
/** The production tasks of each paper, in order, with their real timing. */
export type MockTask = { skill: "writing" | "speaking"; blueprint: string; seconds: number; en: string; fr: string };
export const EXAM_TASKS: Record<ExamId, MockTask[]> = {
  TEF_CANADA: [
    { skill: "writing", blueprint: "TEF_EE_A", seconds: 25 * 60, en: "Section A · continue a news story (80+ words)", fr: "Section A · suite d’un fait divers (80 mots et +)" },
    { skill: "writing", blueprint: "TEF_EE_B", seconds: 35 * 60, en: "Section B · argued letter (200+ words)", fr: "Section B · lettre argumentée (200 mots et +)" },
    { skill: "speaking", blueprint: "TEF_EO_A", seconds: 5 * 60, en: "Section A · phone call: ask for information", fr: "Section A · appel : obtenir des informations" },
    { skill: "speaking", blueprint: "TEF_EO_B", seconds: 10 * 60, en: "Section B · convince a friend", fr: "Section B · convaincre un ami" },
  ],
  TCF_CANADA: [
    { skill: "writing", blueprint: "TCF_EE_T1", seconds: 10 * 60, en: "Task 1 · short message (60–120 words)", fr: "Tâche 1 · message (60 à 120 mots)" },
    { skill: "writing", blueprint: "TCF_EE_T2", seconds: 20 * 60, en: "Task 2 · article or blog post (120–150 words)", fr: "Tâche 2 · article ou blogue (120 à 150 mots)" },
    { skill: "writing", blueprint: "TCF_EE_T3", seconds: 30 * 60, en: "Task 3 · compare two views + your opinion (120–180 words)", fr: "Tâche 3 · deux points de vue + votre avis (120 à 180 mots)" },
    { skill: "speaking", blueprint: "TCF_EO_T1", seconds: 2 * 60, en: "Task 1 · guided interview", fr: "Tâche 1 · entretien dirigé" },
    { skill: "speaking", blueprint: "TCF_EO_T2", seconds: 5 * 60 + 30, en: "Task 2 · role play: ask questions", fr: "Tâche 2 · exercice en interaction" },
    { skill: "speaking", blueprint: "TCF_EO_T3", seconds: 4 * 60 + 30, en: "Task 3 · defend your point of view", fr: "Tâche 3 · expression d’un point de vue" },
  ],
};
export function taskOf(exam: ExamId, blueprint: string | null | undefined) {
  return EXAM_TASKS[exam].find((t) => t.blueprint === blueprint) ?? null;
}

/** Questions asked of the AI per call (a mock section = 4 calls in parallel). */
export const AI_BATCH = 10;
export const AI_BATCHES = 4;

/** Seconds for a section of `count` questions: the exam's time per question, rounded to the minute. */
export function sectionSeconds(exam: ExamId, skill: McqSkill, count: number) {
  const s = FULL_MCQ[exam][skill];
  const n = Math.max(1, Math.min(s.questions, count));
  return Math.max(5, Math.round((s.minutes * n) / s.questions)) * 60;
}

// ── chosen level ────────────────────────────────────────────────────────────────────────────────

export type MockLevelId = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
/**
 * The level a learner picks at the top of the practice exam. `nclc` is the centre of the paper on our NCLC scale
 * (A1 ≈ NCLC 1–2 … C2 ≈ NCLC 11–12). Every AI question, writing task and speaking scenario is chosen around it.
 */
export const MOCK_LEVELS: { id: MockLevelId; nclc: number; en: string; fr: string; hint_en: string; hint_fr: string }[] = [
  { id: "A1", nclc: 2, en: "Beginner", fr: "Débutant", hint_en: "Very short, slow, everyday messages", hint_fr: "Messages très courts, lents, du quotidien" },
  { id: "A2", nclc: 3.5, en: "Elementary", fr: "Élémentaire", hint_en: "Simple texts on familiar topics", hint_fr: "Textes simples sur des sujets familiers" },
  { id: "B1", nclc: 5.5, en: "Intermediate", fr: "Intermédiaire", hint_en: "Clear standard French, opinions and stories", hint_fr: "Français standard clair, opinions et récits" },
  { id: "B2", nclc: 7.5, en: "Upper intermediate · NCLC 7", fr: "Avancé · NCLC 7", hint_en: "The Canadian PR level: arguments, news, interviews", hint_fr: "Le niveau RP : arguments, actualité, entrevues" },
  { id: "C1", nclc: 9.5, en: "Advanced", fr: "Autonome", hint_en: "Long, dense texts, fast natural speech, implied meaning", hint_fr: "Textes longs et denses, débit naturel rapide, implicite" },
  { id: "C2", nclc: 11, en: "Mastery · hardest", fr: "Maîtrise · le plus difficile", hint_en: "The toughest questions: nuance, irony, abstract debate", hint_fr: "Les questions les plus dures : nuance, ironie, débat abstrait" },
];
export function mockLevelId(nclc: number | null | undefined): MockLevelId {
  return cefr(nclc ?? 5.5) as MockLevelId;
}
export function nclcOfLevel(id: string | null | undefined): number | null {
  return MOCK_LEVELS.find((l) => l.id === id)?.nclc ?? null;
}

/**
 * Level band for each batch, easy → hard (the real exams also run from easy to hard), held tightly around the
 * chosen level: one level below to half a level above. A1 stays A1; C2 stays C2.
 */
export function batchLevels(level: number | null, batches = AI_BATCHES): number[] {
  const l = Math.max(1.5, Math.min(11.5, level ?? 5.5));
  const lo = Math.max(1, l - 1);
  const hi = Math.min(12, l + 0.5);
  return Array.from({ length: batches }, (_, i) => Math.round((lo + ((hi - lo) * i) / Math.max(1, batches - 1)) * 2) / 2);
}

export function cefr(nclc: number) {
  return nclc <= 2 ? "A1" : nclc <= 4 ? "A2" : nclc <= 6 ? "B1" : nclc <= 8 ? "B2" : nclc <= 10 ? "C1" : "C2";
}

const LISTEN_KINDS: StimulusKind[] = ["dialogue", "voicemail", "announcement", "radio", "interview", "phone_menu"];
const READ_KINDS: StimulusKind[] = ["notice", "email", "ad", "article", "letter", "opinion", "document"];
const QTYPES: McqQType[] = ["gist", "detail", "numbers", "inference", "attitude", "vocab", "reference", "instructions", "argument"];
const THEMES = ["work", "housing", "health", "transport", "shopping", "school", "leisure", "environment", "public services", "community", "technology", "culture", "weather", "family", "food", "immigration", "banking", "volunteering", "sport", "media"];

// ── what the real papers look like (public descriptions from FEI / France Éducation international) ──

/** Document types and question style by exam and skill, as described in the official candidate guides. */
const EXAM_SPEC: Record<ExamId, Record<McqSkill, string>> = {
  TEF_CANADA: {
    listening: [
      "TEF Canada · Compréhension orale: 40 questions, 40 minutes, each recording heard ONCE, 4 options (A–D), questions read before the recording.",
      "The paper moves through: (1) short everyday messages — public announcements (train station, airport, store, metro), voicemails, phone-menu instructions;",
      "(2) short everyday conversations (at a counter, between colleagues, neighbours, a medical office);",
      "(3) radio extracts — news flashes, weather, traffic, cultural agenda, ads;",
      "(4) longer interviews, reports and debates where people give and defend opinions.",
      "Questions test: the situation and who is speaking, the purpose of the message, precise details (times, prices, places, numbers), the speaker's attitude/feeling, and implicit meaning.",
    ].join("\n"),
    reading: [
      "TEF Canada · Compréhension écrite: 40 questions, 60 minutes, 4 options (A–D).",
      "The paper moves through: (1) everyday documents — signs, notices, short ads, menus, schedules, forms, short e-mails and text messages;",
      "(2) practical texts — instructions, regulations, letters from a landlord/employer/city, job ads;",
      "(3) press articles — local news, faits divers, reports on society, work, health, environment in Canada;",
      "(4) opinion and argumentative texts — editorials, readers' letters, essays, where the reader must follow the author's reasoning and position.",
      "Several questions can be asked on the same document. Questions test: the type and purpose of the document, precise information, the logical organisation, the author's opinion/tone, vocabulary in context and what is implied.",
    ].join("\n"),
  },
  TCF_CANADA: {
    listening: [
      "TCF Canada · Compréhension orale: 39 questions, 35 minutes, each recording heard ONCE, 4 options (A–D), difficulty rising steadily from A1 to C2.",
      "Each recording is usually short and carries 1 (sometimes 2) questions; the higher the level, the longer and faster the recording.",
      "Low levels: simple announcements, messages and short exchanges in everyday life (identify a place, a time, a price, what someone wants).",
      "Middle levels: conversations, voicemails, radio items, people explaining or describing.",
      "High levels: radio debates, interviews, lectures, testimonies — main idea, opinion, argument, nuance and implied meaning.",
    ].join("\n"),
    reading: [
      "TCF Canada · Compréhension écrite: 39 questions, 60 minutes, 4 options (A–D), difficulty rising steadily from A1 to C2.",
      "Each document is usually short and carries 1 (sometimes 2) questions; the higher the level, the longer and denser the text.",
      "Low levels: signs, labels, short messages, ads, schedules, simple e-mails.",
      "Middle levels: letters, news items, practical guides, blog posts, readers' testimonies.",
      "High levels: press articles, editorials, essays, literary or scientific popularisation — the author's thesis, argument structure, tone and implicit meaning.",
    ].join("\n"),
  },
};

/** What each CEFR level means for the documents and the questions (Council of Europe CEFR descriptors, condensed). */
const LEVEL_GUIDE: Record<string, { read: string; listen: string; q: string }> = {
  A1: {
    read: "Very short texts (30–80 words): signs, notices, a postcard, a simple ad. Only the 500 most common words, present tense, short sentences, concrete everyday facts (name, time, price, place, opening hours).",
    listen: "Very short (2–4 lines), slow and very clearly articulated speech; isolated everyday phrases; names, numbers, prices, times, places.",
    q: "Questions ask for one explicit, concrete detail. Distractors are clearly different (another day, another price, another place). No inference.",
  },
  A2: {
    read: "Short texts (80–150 words): short personal e-mails, simple ads, menus, schedules, short instructions. Frequent vocabulary, passé composé and futur proche allowed.",
    listen: "Short (3–6 lines), slow, clear speech: announcements, simple phone messages, simple exchanges in a shop or at work.",
    q: "Questions ask for explicit information and the main purpose of the message. Distractors use words from the text but in the wrong place or time.",
  },
  B1: {
    read: "Texts of 150–250 words: personal and formal letters, short news items, blog posts, practical guides. Standard language, connectors (parce que, pourtant, donc), several tenses.",
    listen: "Recordings of 5–8 lines at normal but clear speed: conversations, voicemails, radio news, people describing experiences and giving simple opinions.",
    q: "Mix main idea, details and simple inference (why, what will happen). Distractors are plausible and partly true.",
  },
  B2: {
    read: "Texts of 250–350 words: press articles, readers' letters, reports, argued opinion pieces on work, society, environment, technology. Rich vocabulary, subjunctive, complex sentences.",
    listen: "Recordings of 6–10 lines at natural speed: radio reports, interviews, debates, workplace discussions with opinions and arguments.",
    q: "Questions test opinion, attitude, purpose, argument and implicit information as much as details. Distractors are close paraphrases that are wrong in one key point.",
  },
  C1: {
    read: "Long, dense texts of 350–450 words: editorials, analyses, essays, specialised popular science. Idiomatic and abstract language, long sentences, nuanced argumentation.",
    listen: "Long recordings of 8–12 lines at fast natural speed: debates, lectures, interviews with several speakers, idiomatic spoken French, interruptions and hesitations.",
    q: "Questions test the author's or speaker's implicit position, nuance, irony, concession vs. thesis, the function of a passage, and the meaning of idiomatic expressions. All four options are close; only careful understanding separates them.",
  },
  C2: {
    read: "Very demanding texts of 400–550 words: literary prose, philosophical or sociological essays, sharp editorials with irony, specialised analyses. Rare vocabulary, figurative language, implicit references.",
    listen: "Long, fast, natural recordings of 8–12 lines: heated debates, academic talks, satirical radio columns, colloquial and regional expressions, speakers who contradict and nuance each other.",
    q: "The hardest questions: subtle shifts of meaning, irony and understatement, the logic of the whole argument, the speaker's unstated assumption, register and intention. Every distractor must be defensible on a quick read and wrong on a careful one.",
  },
};

export function mockPrompt(o: { exam: ExamId; skill: McqSkill; level: number; count: number; seed: number }) {
  const examName = o.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada";
  const band = cefr(o.level);
  const level = `NCLC ${o.level} (≈ CEFR ${band})`;
  const guide = LEVEL_GUIDE[band];
  // TEF asks several questions on a document; TCF mostly one question per short document (both: one text at a time)
  const perText = o.exam === "TCF_CANADA" ? "1 to 2" : o.skill === "listening" ? "2 to 4" : "3 to 5";
  const themes = [0, 1, 2, 3, 4].map((i) => THEMES[(o.seed + i * 5) % THEMES.length]).join(", ");
  const system = [
    `You are a senior item writer for French-as-a-foreign-language exams. You write ORIGINAL practice questions for the ${o.skill} section of the ${examName} exam, for adults immigrating to Canada.`,
    "Never copy, recall or paraphrase real exam questions or published past papers; write new documents in the same format and style.",
    "",
    "THE REAL PAPER:",
    EXAM_SPEC[o.exam][o.skill],
    "",
    `THE LEVEL OF THIS BATCH — ${level}:`,
    o.skill === "listening" ? guide.listen : guide.read,
    guide.q,
    "",
    "RULES:",
    "Everyday and professional life in Canada (Québec, Ontario, New Brunswick/Acadie, the West), sometimes France or francophone Africa; neutral, respectful, no stereotypes.",
    "French must be natural, idiomatic and 100% correct. Each question has exactly 4 options in French (no letters in the options), one correct answer, and three distractors that are plausible at this level but clearly wrong from the document.",
    "Options are similar in length and form, so the right one doesn't stand out. Never 'all of the above'.",
    "`evidence` is a short phrase copied EXACTLY (same characters) from the document that proves the answer.",
    o.skill === "listening"
      ? "Listening: each recording is spoken lines (speaker name, gender f/m, text) — announcement, voicemail, conversation, radio extract, interview or debate. Lines ≤ 220 characters, spoken style (hesitations and fillers only from B2 up), with enough content for every question. `text` stays empty."
      : "Reading: each document is a sign, notice, e-mail, ad, article, letter, opinion piece or official document with a realistic title, at the length given for the level, with enough content for every question.",
    "All the questions about a document must be answerable from that document only, in the order the information appears.",
    "`level` on each question is its true difficulty on the NCLC scale (1–12); keep it within one level of the batch level.",
  ].join("\n");
  const user = [
    `Write ${o.count} questions at ${level}, spread over several ${o.skill === "listening" ? "recordings" : "documents"} (${perText} questions each), easiest first.`,
    `Vary the question types (main idea, detail, numbers/times, inference, attitude, vocabulary in context, instructions, argument). Themes to use: ${themes}.`,
    `Use the document types the real ${examName} paper uses at this level.`,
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
