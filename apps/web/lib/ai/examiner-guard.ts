/**
 * Cleans and checks an AI-phrased examiner line before a learner sees or hears it (pure, tested). The line must be what the
 * examiner says out loud — never a label, a stage direction or a piece of the instructions it was given. Anything doubtful is
 * rejected and the exam engine's own line is used instead.
 */

/** Words from the examiner's instructions that a real examiner never says. */
const PROMPT_MARKERS = [
  /\bmoteur d[’']examen\b/i, /\bton prochain coup\b/i, /\bprochain coup\b/i, /\br[èe]gles?\s*:/i, /\btemp[ée]rament\b/i,
  /\bta r[ée]plique\b/i, /\bsituation donn[ée]e au candidat\b/i, /\bconversation jusqu[’']ici\b/i, /\b45 mots\b/i,
  /\bpas d[’']anglais\b/i, /\bm[êe]me intention\b/i, /\bcommence toujours\b/i, /\bfais ton coup\b/i, /\bn[’']invente aucun fait\b/i,
  /\breply_fr\b/i, /\bsystem\b/i, /\bprompt\b/i, /\binstruction/i, /\bexaminer\b/i, /\bcandidate\b/i, /\bas an ai\b/i,
];

export function cleanExaminerLine(raw: string, personaName?: string): string {
  let s = String(raw ?? "").replace(/\s+/g, " ").trim();
  // speaker labels at the start: "Examinateur :", "Jean-Philippe:", "**Examinateur**:"
  const names = ["examinateur", "examinatrice", "examiner", ...(personaName ? [personaName] : [])].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  s = s.replace(new RegExp(`^\\**\\s*(?:${names.join("|")})\\s*\\**\\s*:\\s*`, "i"), "");
  // a quoted whole line → its content
  s = s.replace(/^["«“]\s*(.*?)\s*["»”]$/, "$1");
  // stage directions and markdown: (sourit), [pause], *rit*
  s = s.replace(/\([^)]{0,60}\)|\[[^\]]{0,60}\]|\*[^*]{0,60}\*/g, " ").replace(/[*_#`]/g, "");
  return s.replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").trim();
}

export function examinerLineOk(line: string): { ok: boolean; reason?: string } {
  if (!line) return { ok: false, reason: "empty" };
  const words = line.split(" ").length;
  if (words > 70) return { ok: false, reason: "too_long" };
  if (PROMPT_MARKERS.some((r) => r.test(line))) return { ok: false, reason: "prompt_leak" };
  const english = (line.match(/(?:^|\s)(the|and|you|is|are|your|with|this|please|read|say)(?=[\s,.!?]|$)/gi) ?? []).length;
  if (english >= 2) return { ok: false, reason: "english" };
  if (/[{}<>]|\\n/.test(line)) return { ok: false, reason: "markup" };
  return { ok: true };
}
