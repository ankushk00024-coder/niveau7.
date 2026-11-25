/**
 * PRD §8.3 voice pipeline behind one interface. Turn-based = STT → examiner LLM → TTS (current);
 * Realtime = a speech-to-speech provider streaming audio both ways (feature flag `realtime_voice`,
 * A/B on reply latency and session completion). Preview: both simulate their latency profile.
 */
export interface LatencyParts {
  stt_ms: number;
  llm_ms: number;
  tts_ms: number;
  total_ms: number;
}
export interface VoiceProvider {
  kind: "turn" | "realtime";
  label: string;
  /** deterministic latency sample for a turn (`r` = three uniforms in [0,1)) */
  latency(r: [number, number, number], typed: boolean): LatencyParts;
}

export const TurnBasedProvider: VoiceProvider = {
  kind: "turn",
  label: "Turn-based (STT → LLM → TTS)",
  latency([a, b, c], typed) {
    const p = { stt_ms: typed ? 0 : Math.round(260 + a * 380), llm_ms: Math.round(480 + b * 650), tts_ms: Math.round(170 + c * 260), total_ms: 0 };
    p.total_ms = p.stt_ms + p.llm_ms + p.tts_ms;
    return p;
  },
};

export const RealtimeProvider: VoiceProvider = {
  kind: "realtime",
  label: "Realtime (speech-to-speech, streamed)",
  latency([a, b, c], typed) {
    // no separate STT pass; the first audio chunk streams while the reply is still generating
    const p = { stt_ms: typed ? 0 : Math.round(60 + a * 90), llm_ms: Math.round(260 + b * 360), tts_ms: Math.round(70 + c * 110), total_ms: 0 };
    p.total_ms = p.stt_ms + p.llm_ms + p.tts_ms;
    return p;
  },
};

export function providerFor(realtime: boolean): VoiceProvider {
  return realtime ? RealtimeProvider : TurnBasedProvider;
}
