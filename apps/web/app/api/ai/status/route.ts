/** GET /api/ai/status — is the Model Gateway / speech provider configured? (no secrets, no provider call) */
import { geminiConfigured, modelChain } from "@/lib/ai/gemini";
import { json } from "@/lib/ai/auth";

export async function GET() {
  return json({ configured: geminiConfigured(), provider: "google-gemini", models: modelChain(), speech: Boolean(process.env.LINGOLIX_API_KEY) });
}
