import { describe, expect, it } from "vitest";
import { argumentQuality, cap, examinerReply, factsAsked, initialState, isQuestion, MAX_REPLY_WORDS, openingTurn } from "./examiner";
import { PERSONAS, SPEAKING_SCENARIOS, VOICES, SPEAKING_BLUEPRINTS, SPEAKING_RUBRICS } from "./content";
import { estimateTimings, speechSignals, typedDurationMs } from "@/lib/ml/speech";
import { scoreSpeaking } from "./scorer";
import type { ExaminerState, SpeakingSession, SpeakingTurn } from "@/lib/types";

const sc = (id: string) => SPEAKING_SCENARIOS.find((s) => s.id === id)!;
const persona = (id: string) => PERSONAS.find((p) => p.id === id)!;

function run(scenarioId: string, pressure: number, lines: string[], mode: "exam" | "confidence" = "exam") {
  const s = sc(scenarioId);
  let state: ExaminerState = initialState();
  const replies = [];
  for (const l of lines) {
    const r = examinerReply({ scenario: s, blueprintId: s.blueprint_id, persona: persona(s.persona_id), pressure, mode, state, learnerText: l, timeRemainingSec: mode === "confidence" ? null : 300 });
    state = r.state;
    replies.push(r);
    if (r.should_end) break;
  }
  return { state, replies };
}

describe("signal layer", () => {
  it("computes rate, pauses, runs and filled pauses from word timings", () => {
    const words = [
      { w: "je", start_ms: 0, end_ms: 200 },
      { w: "pense", start_ms: 220, end_ms: 500 },
      { w: "euh", start_ms: 1700, end_ms: 1900 }, // 1.2 s pause before
      { w: "que", start_ms: 1950, end_ms: 2100 },
      { w: "c'est", start_ms: 2500, end_ms: 2700 }, // 400 ms pause
      { w: "formidable", start_ms: 2720, end_ms: 3200 },
    ];
    const s = speechSignals([{ words, duration_ms: 3200 }], false);
    expect(s.learner_words).toBe(6);
    expect(s.pause_count).toBe(2);
    expect(s.long_pause_ratio).toBe(0.5);
    expect(s.pause_mean_ms).toBe(800);
    expect(s.filled_pauses).toBe(1);
    expect(s.mean_length_of_run).toBe(2);
    expect(s.speech_rate_wpm).toBeCloseTo(112.5, 0);
    expect(s.articulation_rate_wpm).toBeGreaterThan(s.speech_rate_wpm);
    expect(s.advanced_vocab_share).toBeGreaterThan(0);
  });
  it("estimated timings cover the turn evenly", () => {
    const w = estimateTimings("un deux trois quatre", 2000);
    expect(w).toHaveLength(4);
    expect(w[3].start_ms).toBe(1500);
    expect(typedDurationMs("mot ".repeat(125))).toBe(60000);
  });
});

describe("examiner behaviour (preview agent)", () => {
  it("replies never exceed 60 words", () => {
    expect(cap("mot ".repeat(90)).split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(MAX_REPLY_WORDS + 1);
    for (const s of SPEAKING_SCENARIOS) {
      const o = openingTurn(s, persona(s.persona_id), 3, "exam");
      expect(o.reply_fr.split(/\s+/).length).toBeLessThanOrEqual(MAX_REPLY_WORDS);
    }
  });
  it("TEF A: answers only what is asked and tracks revealed info", () => {
    const { state, replies } = run("s-tefa-1", 3, ["Bonjour, combien coûte le loyer ?", "Est-ce que les animaux sont acceptés ?", "Je m'appelle Ravi."]);
    expect(replies[0].reply_fr).toContain("1 650 $");
    expect(replies[0].reply_fr).not.toContain("rue Rachel");
    expect(replies[1].reply_fr).toContain("chats");
    expect(state.asked).toEqual(["price", "pets"]);
    expect(replies[2].internal_note).toBe("not_a_question");
  });
  it("TEF A: repeated question gets 'comme je vous l’ai dit'", () => {
    const { replies } = run("s-tefa-1", 3, ["Quel est le prix ?", "Pardon, c'est combien par mois ?"]);
    expect(replies[1].reply_fr).toMatch(/Comme je vous l’ai dit/);
  });
  const weak = "Je pense que c'est bien, vraiment bien.";
  const strong = "Je comprends, mais le club prête des imperméables, donc la pluie n'est pas un problème. Par exemple, la semaine dernière on a roulé sous la pluie et c'était génial.";
  it("TEF B: at pressure 1 a weak argument is enough to move on", () => {
    const { state } = run("s-tefb-1", 1, [weak]);
    expect(state.conceded).toBe(1);
  });
  it("TEF B: at pressure 5 a weak argument is pushed back", () => {
    const { state, replies } = run("s-tefb-1", 5, [weak]);
    expect(state.conceded).toBe(0);
    expect(replies[0].reply_fr).toMatch(/convainc|preuves|vrai|exemple/i);
    expect(replies[0].voice_style).toBe("brisk");
  });
  it("TEF B: objections strengthen with pressure — strong arguments win at every level", () => {
    // the opening line, then the five prepared objections
    for (const p of [1, 3, 5]) {
      const { state } = run("s-tefb-1", p, [strong, strong, strong, strong, strong, strong]);
      expect(state.conceded).toBe(6);
      expect(state.ended).toBe(true);
    }
    // weak arguments: more concessions at low pressure than at high pressure
    const low = run("s-tefb-1", 1, [weak, weak, weak]).state.conceded;
    const high = run("s-tefb-1", 5, [weak, weak, weak]).state.conceded;
    expect(low).toBeGreaterThan(high);
  });
  it("pressure ≥ 4 interrupts long monologues; Confidence Mode never does", () => {
    const long = "parce que ".repeat(50);
    expect(run("s-tefb-1", 5, [long]).replies[0].reply_fr.startsWith("Attends")).toBe(true);
    expect(run("s-tefb-1", 2, [long], "confidence").replies[0].reply_fr.startsWith("Attends")).toBe(false);
    expect(run("s-tefb-1", 2, [long], "confidence").replies[0].voice_style).toBe("warm");
  });
  it("ends cleanly when time is up", () => {
    const s = sc("s-tcf3-1");
    const r = examinerReply({ scenario: s, blueprintId: s.blueprint_id, persona: persona(s.persona_id), pressure: 3, mode: "exam", state: initialState(), learnerText: "Je pense que oui.", timeRemainingSec: 5 });
    expect(r.should_end).toBe(true);
    expect(r.internal_note).toBe("time_up");
  });
  it("TCF T1: asks a follow-up when the answer is short", () => {
    const { replies } = run("s-tcf1-1", 3, ["Je suis Ravi.", "Je m'appelle Ravi, je suis ingénieur logiciel et j'habite à Toronto depuis deux ans avec ma femme."]);
    expect(replies[0].internal_note).toBe("follow_up:0");
    expect(replies[1].internal_note).toBe("question:0");
  });
  it("question detection and argument quality", () => {
    expect(isQuestion("Est-ce que l'appartement est libre")).toBe(true);
    expect(isQuestion("Pourriez-vous me dire le prix")).toBe(true);
    expect(isQuestion("J'aime le quartier.")).toBe(false);
    expect(argumentQuality("Oui.")).toBe(0);
    expect(argumentQuality(strong)).toBe(3);
  });
});

describe("speaking scorer (preview)", () => {
  function session(lines: string[], scenarioId = "s-tefb-1", pressure = 3): SpeakingSession {
    const s = sc(scenarioId);
    const { state } = run(scenarioId, pressure, lines);
    let t = 0;
    const turns: SpeakingTurn[] = lines.map((text, i) => {
      const dur = typedDurationMs(text);
      const turn: SpeakingTurn = { idx: i * 2 + 1, speaker: "learner", text, started_ms: t, ended_ms: t + dur, audio_key: null, stt_confidence: null, words: [], input: "typed" };
      t += dur + 3000;
      return turn;
    });
    return { id: "sess", user_id: "u", blueprint_id: s.blueprint_id, scenario_id: s.id, persona_id: s.persona_id, accent: "qc", mode: "exam", pressure_level: pressure, context: "practice", private_no_score: false, state, turns, attempt_id: null, started_at: new Date().toISOString(), ended_at: null, abandoned: false };
  }
  const strongLines = [
    "Je comprends, mais le club prête des imperméables, donc la pluie n'est pas un problème. Par exemple, la semaine dernière on a roulé sous la pluie et c'était génial.",
    "C'est vrai que ça coûte quelque chose, cependant l'inscription est gratuite le premier mois et en plus tu économises l'essence, par exemple cinquante dollars par mois.",
    "Je te comprends, mais on roule le samedi matin, donc ça ne prend pas tes soirées. D'ailleurs, le sport donne de l'énergie, par exemple moi je dors mieux.",
  ];
  const weakLines = ["Euh c'est bien.", "Euh oui parce que bien.", "Je sais pas euh."];
  it("strong conversation scores above a weak one, with a CI and 5 criteria", () => {
    const a = scoreSpeaking(session(strongLines), sc("s-tefb-1"), null);
    const b = scoreSpeaking(session(weakLines), sc("s-tefb-1"), null);
    expect(a.overall).toBeGreaterThan(b.overall + 1);
    expect(a.criteria.map((c) => c.key)).toEqual(["task", "coherence", "lexicon", "grammar", "fluency"]);
    expect(a.ci_low).toBeLessThan(a.overall);
    expect(a.signals.estimated).toBe(true);
  });
  it("moments point into the learner's own turns, ≤ 3, with replay times", () => {
    const r = scoreSpeaking(session(["Il faut que je vais au club parce que c'est pas cher et je ai allé hier, cependant il pleuvait."], "s-tefb-1"), sc("s-tefb-1"), null);
    expect(r.moments.length).toBeGreaterThan(0);
    expect(r.moments.length).toBeLessThanOrEqual(3);
    for (const m of r.moments) {
      expect(m.turn_idx).toBe(1);
      expect(m.start_ms).toBeGreaterThanOrEqual(0);
    }
    expect(r.say_it_better?.better).toContain("Il faut que j’aille");
  });
  it("a strong error-free session is never told to 'develop each answer'", () => {
    const r = scoreSpeaking(session(strongLines), sc("s-tefb-1"), null);
    expect(r.feedback.top_fix.title_en).not.toBe("Develop each answer");
    expect(r.overall).toBeLessThan(9.5);
  });
  it("weak short answers get a speaking-specific Top Fix", () => {
    const r = scoreSpeaking(session(weakLines), sc("s-tefb-1"), null);
    expect(["Develop each answer", "Swap “euh” for a thinking phrase", "Back every argument with an example"]).toContain(r.feedback.top_fix.title_en);
    expect(r.overall).toBeLessThanOrEqual(5);
  });
});

describe("seeds", () => {
  it("6 personas × 3 accents in the voices table, every blueprint has a scenario and rubric", () => {
    expect(VOICES).toHaveLength(18);
    for (const b of SPEAKING_BLUEPRINTS) {
      expect(SPEAKING_SCENARIOS.some((s) => s.blueprint_id === b.id)).toBe(true);
      expect(SPEAKING_RUBRICS.some((r) => r.id === b.rubric_id)).toBe(true);
    }
  });
});

describe("facts found from everyday questions", () => {
  const withInfo = SPEAKING_SCENARIOS.filter((s) => s.info?.length);
  const slots = (id: string, q: string) => factsAsked(withInfo.find((s) => s.id === id)!.info!, q).map((f) => f.slot);
  it("answers opening hours, days and prices however they are asked", () => {
    expect(slots("s-tefa-e1", "Quels sont les horaires ?")).toEqual(["days", "time"]);
    expect(slots("s-tefa-e1", "Quels jours ?")).toEqual(["days"]);
    expect(slots("s-tefa-e1", "Quel est le tarif ?")).toEqual(["price"]);
    for (const s of withInfo) {
      const has = (...x: string[]) => s.info!.some((f) => x.includes(f.slot));
      const got = (q: string) => factsAsked(s.info!, q).map((f) => f.slot);
      if (has("hours", "time", "schedule")) expect(got("Quels sont vos horaires ?").some((x) => ["hours", "time", "schedule", "days"].includes(x)), s.id).toBe(true);
      if (has("price", "cost")) for (const q of ["Quel est le tarif ?", "Ça coûte combien ?", "Quel est le prix ?"]) expect(got(q).some((x) => ["price", "cost"].includes(x)), `${s.id} ${q}`).toBe(true);
      if (has("location")) expect(got("Quelle est l'adresse ?"), s.id).toContain("location");
    }
  });
  it("does not mistake a daycare spot for an address, or a duration for a price", () => {
    const daycare = withInfo.find((s) => s.info!.some((f) => f.slot === "place" && !f.keywords.includes("où")))!;
    expect(factsAsked(daycare.info!, "C'est où ?").map((f) => f.slot)).not.toContain("place");
    for (const s of withInfo) expect(factsAsked(s.info!.filter((f) => f.slot === "price" && !f.keywords.includes("combien")), "Combien de temps ça dure ?"), s.id).toEqual([]);
  });
});
