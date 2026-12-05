/** GET /api/ai/status — is the Model Gateway / speech provider configured? (no secrets; lists the natural-voice models the key can use) */
import { geminiConfigured, modelChain } from "@/lib/ai/gemini";
import { json } from "@/lib/ai/auth";
import { ttsModels } from "@/lib/ai/tts";

export const dynamic = "force-dynamic";

export async function GET() {
  const key = process.env.GEMINI_API_KEY;
  const voices = key ? await ttsModels(key).catch(() => []) : [];
  return json({ configured: geminiConfigured(), provider: "google-gemini", models: modelChain(), speech: Boolean(process.env.LINGOLIX_API_KEY), voices });
}
