/** GET /api/ai/status — is the Model Gateway configured? (no secrets, no model call) */
import { geminiConfigured, modelChain } from "@/lib/ai/gemini";
import { json } from "@/lib/ai/auth";

export async function GET() {
  return json({ configured: geminiConfigured(), provider: "google-gemini", models: modelChain() });
}
