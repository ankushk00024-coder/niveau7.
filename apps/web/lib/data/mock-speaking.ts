/**
 * Mock of the M4 speaking API: sessions, turn-based voice loop (STT → Examiner → TTS) with
 * simulated latency, Calm practice redo / private sessions, scoring via the preview speaking
 * scorer, latency logs, speaking gold samples and audio retention.
 * TODO(supabase): /api/v1/speaking/* + Storage `audio` bucket + score_speaking queue.
 */
import type { Attempt, ExaminerInsight, GoldSample, LatencyLog, Profile, SpeakingSession, SpeakingTurn } from "@/lib/types";
import type { DataSource, Session } from "./source";
import { applyCalibration } from "./calib-runtime";
import { read, uuid, wait, write } from "./store";
import { insertAttempt, insertGold } from "./mock-writing";
import { linkMockAttempt } from "./mock-mcq";
import { logEffort, scoringAllowance } from "./mock-plan";
import { personaById, scenarioById, SPEAKING_SCENARIOS } from "@/lib/speaking/content";
import { providerFor } from "@/lib/speaking/voice-provider";
import { flagOn } from "@/lib/flags";
import { examinerReply, isRepeatRequest, lostIn, openingTurn } from "@/lib/speaking/examiner";
import { sameWords } from "@/lib/speech/heard";

/** The AI that tells the engine what the learner's last answer meant (set by the Supabase data source). */
export type ExaminerListener = (c: { scenario_id: string; asked: string[]; history: { speaker: string; text: string }[]; correct: boolean }) => Promise<ExaminerInsight | null>;
let listener: ExaminerListener | null = null;
export function setExaminerListener(fn: ExaminerListener | null) {
  listener = fn;
}
import { scoreSpeaking } from "@/lib/speaking/scorer";
import { deleteAllClips, purgeOlderThan } from "@/lib/speaking/audio-store";
import { estimateTimings } from "@/lib/ml/speech";

const K = { session: "n7.mock.session", profile: "n7.mock.profile", sessions: "n7.mock.speaking", streak: "n7.mock.abandonStreak", latency: "n7.mock.latency" };

function sessions(): SpeakingSession[] {
  return read<SpeakingSession[]>(K.sessions) ?? [];
}
function save(s: SpeakingSession) {
  const list = sessions().filter((x) => x.id !== s.id);
  write(K.sessions, [s, ...list].slice(0, 60));
}
function find(id: string) {
  const me = read<Session>(K.session);
  const s = sessions().find((x) => x.id === id);
  return s && me && s.user_id === me.userId ? s : null; // RLS: own rows only
}
function rnd(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/** Sample history so the latency dashboard has a baseline before anyone has spoken. */
function seedLatency(): LatencyLog[] {
  const out: LatencyLog[] = [];
  const now = Date.now();
  for (let i = 0; i < 140; i++) {
    const stt = Math.round(280 + rnd(i) * 420);
    const llm = Math.round(520 + rnd(i + 7) * 900 + (rnd(i + 3) > 0.93 ? 1400 : 0));
    const tts = Math.round(180 + rnd(i + 11) * 300);
    out.push({ session_id: `seed-${i % 30}`, blueprint_id: ["TEF_EO_A", "TEF_EO_B", "TCF_EO_T1", "TCF_EO_T2", "TCF_EO_T3"][i % 5], at: new Date(now - i * 47 * 60000).toISOString(), stt_ms: stt, llm_ms: llm, tts_ms: tts, total_ms: stt + llm + tts });
  }
  return out;
}

export const speakingMock: Pick<
  DataSource,
  "listSpeakingScenarios" | "startSpeaking" | "speakingTurn" | "redoLastAnswer" | "completeSpeaking" | "abandonSpeaking" | "getSpeakingSession" | "getAbandonStreak" | "listLatency" | "createSpeakingGoldSample" | "purgeExpiredAudio"
> = {
  async listSpeakingScenarios(blueprintId, includeId) {
    await wait(80);
    // story scenarios (Canada Life) are only served when a story task asks for one by id
    const story = includeId ? scenarioById(includeId) : undefined;
    return [...SPEAKING_SCENARIOS.filter((s) => !blueprintId || s.blueprint_id === blueprintId), ...(story && !SPEAKING_SCENARIOS.includes(story) ? [story] : [])];
  },

  async startSpeaking({ scenarioId, mode, pressure, accent, context: ctx, privateNoScore, inputMode, missionId, mockId, ghostOf }) {
    const context = mockId ? "mock" : ctx;
    await wait(400);
    const me = read<Session>(K.session);
    if (!me) throw new Error("UNAUTHENTICATED");
    const profile = read<Profile>(K.profile);
    // voice consent is required before the first recording (typed practice records nothing)
    if (inputMode === "voice" && !profile?.consent_voice) throw new Error("CONSENT_REQUIRED");
    // private Confidence-Mode practice is never scored, so it never counts against the free limit
    if (!privateNoScore && !scoringAllowance(context).allowed) throw new Error("ENTITLEMENT_REQUIRED");
    const sc = scenarioById(scenarioId);
    if (!sc) throw new Error("NOT_FOUND");
    const persona = personaById(sc.persona_id);
    const p = mode === "confidence" ? Math.min(2, Math.max(1, pressure)) : Math.min(5, Math.max(1, pressure));
    const open = openingTurn(sc, persona, p, mode);
    const first: SpeakingTurn = { idx: 0, speaker: "examiner", text: open.reply_fr, started_ms: 0, ended_ms: 0, audio_key: null, stt_confidence: null, words: [], input: "examiner", voice_style: open.voice_style };
    const s: SpeakingSession = {
      id: uuid(),
      user_id: me.userId,
      blueprint_id: sc.blueprint_id,
      scenario_id: sc.id,
      persona_id: persona.id,
      accent,
      mode,
      pressure_level: p,
      context,
      private_no_score: privateNoScore,
      state: open.state,
      turns: [first],
      attempt_id: null,
      started_at: new Date().toISOString(),
      ended_at: null,
      abandoned: false,
      state_history: [],
      mission_id: missionId ?? null,
      mock_id: mockId ?? null,
      ghost_of: ghostOf ?? null,
      voice_provider: flagOn("realtime_voice") ? "realtime" : "turn",
    };
    save(s);
    return s;
  },

  async speakingTurn(sessionId, input) {
    const s = find(sessionId);
    if (!s) throw new Error("NOT_FOUND");
    if (s.ended_at) throw new Error("SESSION_ENDED");
    const text = input.text.trim();
    if (!text) throw new Error("VALIDATION");
    // simulated pipeline latency: STT → examiner LLM → first TTS byte (target < 2.5 s)
    const seed = s.turns.length + text.length;
    // voice provider chosen per session (A/B behind the realtime_voice flag)
    const provider = providerFor(s.voice_provider === "realtime");
    const lat = provider.latency([rnd(seed), rnd(seed + 1), rnd(seed + 2)], input.input === "typed");
    // simulated latency only in the offline demo (never on the live app: the examiner answers at once)
    if (!listener && process.env.NEXT_PUBLIC_DATA_SOURCE === "mock") await wait(Math.min(1800, lat.stt_ms + lat.llm_ms));
    const sc = scenarioById(s.scenario_id)!;
    const persona = personaById(s.persona_id);
    const learner: SpeakingTurn = {
      idx: s.turns.length,
      speaker: "learner",
      text,
      started_ms: input.startedMs,
      ended_ms: input.startedMs + input.durationMs,
      audio_key: input.audioKey,
      stt_confidence: input.sttConfidence,
      words: input.input === "voice" ? estimateTimings(text, input.durationMs) : [],
      input: input.input,
    };
    const calm = s.mode === "confidence"; // corrections as you go; an exam stays an exam (they come with the result)
    // the AI says what the learner meant (null when late: the rules decide alone)
    const insight = listener ? await listener({ scenario_id: sc.id, asked: s.state.asked, history: [...s.turns, learner].slice(-6).map((t) => ({ speaker: t.speaker, text: t.text })), correct: calm }).catch(() => null) : null;
    const out = examinerReply({ scenario: sc, blueprintId: s.blueprint_id, persona, pressure: s.pressure_level, mode: s.mode, state: s.state, learnerText: text, timeRemainingSec: input.timeRemainingSec, insight });
    if (calm) {
      const lost = isRepeatRequest(text) ? null : lostIn(text, insight);
      const fix = insight?.fix_fr && !sameWords(insight.fix_fr, text) ? insight.fix_fr : null;
      if (lost || fix) learner.correction = { lost, fix_fr: fix };
    }
    const reply: SpeakingTurn = { idx: s.turns.length + 1, speaker: "examiner", text: out.reply_fr, started_ms: learner.ended_ms + lat.total_ms, ended_ms: learner.ended_ms + lat.total_ms, audio_key: null, stt_confidence: null, words: [], input: "examiner", latency: lat, voice_style: out.voice_style };
    const next: SpeakingSession = { ...s, state_history: [...(s.state_history ?? []), s.state], state: out.state, turns: [...s.turns, learner, reply] };
    save(next);
    const logs = read<LatencyLog[]>(K.latency) ?? [];
    write(K.latency, [{ session_id: s.id, blueprint_id: s.blueprint_id, at: new Date().toISOString(), ...lat, provider: provider.kind }, ...logs].slice(0, 400));
    return { session: next, reply, shouldEnd: out.should_end };
  },

  async redoLastAnswer(sessionId) {
    await wait(150);
    const s = find(sessionId);
    if (!s) throw new Error("NOT_FOUND");
    const hist = s.state_history ?? [];
    if (!hist.length || s.turns.length < 3) return s;
    const next: SpeakingSession = { ...s, state: hist[hist.length - 1], state_history: hist.slice(0, -1), turns: s.turns.slice(0, -2) };
    save(next);
    return next;
  },

  async completeSpeaking(sessionId, { score }) {
    await wait(450);
    const s = find(sessionId);
    if (!s) throw new Error("NOT_FOUND");
    write(K.streak, 0);
    const ended: SpeakingSession = { ...s, ended_at: s.ended_at ?? new Date().toISOString() };
    const learnerTurns = s.turns.filter((t) => t.speaker === "learner");
    // effort minutes = time in the session (capped), logged once
    if (!s.ended_at && learnerTurns.length) logEffort("speaking", Math.min(20, (Date.now() - new Date(s.started_at).getTime()) / 60000), s.mission_id);
    if (!score || !learnerTurns.length) {
      save(ended);
      return { session: ended, attempt: null };
    }
    // "score it anyway" on a private session counts like any scored attempt
    if (s.private_no_score && !scoringAllowance(s.context).allowed) {
      save(ended);
      throw new Error("ENTITLEMENT_REQUIRED");
    }
    const sc = scenarioById(s.scenario_id)!;
    const profile = read<Profile>(K.profile);
    const attemptId = uuid();
    const result = applyCalibration("speaking", scoreSpeaking(ended, sc, profile?.l1 ?? null), profile?.l1 ?? null, attemptId);
    const transcript = learnerTurns.map((t) => t.text).join(" ");
    const a: Attempt = {
      id: attemptId,
      user_id: s.user_id,
      item_id: s.scenario_id,
      blueprint_id: s.blueprint_id,
      context: s.context,
      skill: "speaking",
      response_text: transcript,
      duration_ms: learnerTurns.reduce((x, t) => x + (t.ended_ms - t.started_ms), 0),
      word_count: result.signals.learner_words,
      status: "queued",
      error_message: null,
      created_at: new Date().toISOString(),
      scored_at: null,
      result: null,
      speaking_result: result,
      session_id: s.id,
      mission_id: s.mission_id ?? null,
      mock_id: s.mock_id ?? null,
      ghost_of: s.ghost_of ?? null,
    };
    insertAttempt(a);
    if (s.mock_id) linkMockAttempt(s.mock_id, "speaking", a.id);
    const withAttempt = { ...ended, attempt_id: a.id };
    save(withAttempt);
    return { session: withAttempt, attempt: { ...a, speaking_result: null } };
  },

  async abandonSpeaking(sessionId) {
    const s = find(sessionId);
    if (!s || s.ended_at) return;
    save({ ...s, ended_at: new Date().toISOString(), abandoned: true });
    write(K.streak, (read<number>(K.streak) ?? 0) + 1);
  },

  async getSpeakingSession(id) {
    await wait(60);
    return find(id);
  },

  async getAbandonStreak() {
    return read<number>(K.streak) ?? 0;
  },

  async listLatency() {
    await wait(150);
    return [...(read<LatencyLog[]>(K.latency) ?? []), ...seedLatency()];
  },

  async createSpeakingGoldSample(sessionId) {
    await wait(300);
    const s = find(sessionId);
    if (!s) throw new Error("NOT_FOUND");
    const profile = read<Profile>(K.profile);
    if (!profile?.consent_research) throw new Error("CONSENT_REQUIRED");
    const sc = scenarioById(s.scenario_id)!;
    const text = s.turns.map((t) => `${t.speaker === "examiner" ? "Examinateur" : "Candidat"} : ${t.text}`).join("\n");
    const g: GoldSample = {
      id: `gs-sp-${uuid().slice(0, 6)}`,
      skill: "speaking",
      blueprint_id: s.blueprint_id,
      l1: profile.l1 ?? "other",
      text,
      prompt_fr: sc.task_fr,
      status: "open",
      assigned_to: [],
      ai_overall: scoreSpeaking(s, sc, null).overall,
      marks: [],
      adjudicated_nclc: null,
      created_at: new Date().toISOString(),
    };
    insertGold(g);
    return g;
  },

  async purgeExpiredAudio() {
    const p = read<Profile>(K.profile);
    return purgeOlderThan(p?.audio_retention_days ?? 90);
  },
};

export { deleteAllClips };
