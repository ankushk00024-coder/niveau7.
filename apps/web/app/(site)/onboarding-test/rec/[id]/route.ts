/** Test site only, temporary: records one fixed line of the onboarding script. Removed once the files are saved. */
import { pcmToWav, rateOf, ttsModels, verifyRecording } from "@/lib/ai/tts";
import { polishSpeech } from "@/lib/ai/tts-polish";
import { SAY, type SayId } from "@/lib/onboarding/script";

export const maxDuration = 60;
export const dynamic = "force-dynamic";
const VOICES = ["Leda", "Puck", "Sulafat"];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const key = process.env.GEMINI_API_KEY;
  if (process.env.VERCEL_GIT_COMMIT_REF !== "instructors-test" || !(id in SAY) || !key) return new Response("no", { status: 404 });
  const q = new URL(req.url).searchParams;
  const voice = VOICES.includes(q.get("v") ?? "") ? q.get("v")! : "Leda";
  const text = SAY[id as SayId];
  const only = q.get("m") ?? "gemini-2.5-flash-preview-tts"; // one model for the whole script: the same voice from line to line
  const tried: string[] = [];
  const t0 = Date.now();
  for (const mode of ["styled", "styled", "bare"] as const)
    for (const model of await ttsModels(key)) {
      if (model !== only || Date.now() - t0 > 40_000) continue;
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: mode === "styled" ? `Say cheerfully and playfully, like a cartoon friend:\n${text}` : text }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
        }),
        signal: AbortSignal.timeout(25_000),
      }).catch(() => null);
      if (!r?.ok) {
        tried.push(`${model}:${r?.status ?? "timeout"}`);
        continue;
      }
      const j = (await r.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] };
      const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
      if (!part?.data) {
        tried.push(`${model}:empty`);
        continue;
      }
      const wav = pcmToWav(Uint8Array.from(atob(part.data), (c) => c.charCodeAt(0)), rateOf(part.mimeType));
      const v = await verifyRecording([{ speaker: "", gender: "f", text }], wav, false);
      if (!v.ok) {
        tried.push(`${model}:${mode}:${v.why}`);
        continue;
      }
      return new Response(polishSpeech(wav) as BodyInit, { headers: { "content-type": "audio/wav", "x-made": `${model}/${mode}`, "x-tried": tried.join(" ") } });
    }
  return new Response(tried.join("\n"), { status: 502 });
}
