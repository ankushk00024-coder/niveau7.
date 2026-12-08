/** GET /api/soya/status — whether Soya is switched on and the AI is configured (no secrets, no user data). */
import { json } from "@/lib/ai/auth";
import { soyaEnabled } from "@/lib/soya/server";

export function GET() {
  return json({ enabled: soyaEnabled() && !!process.env.GEMINI_API_KEY });
}
