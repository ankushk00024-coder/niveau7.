/**
 * Clip & Share: picks the learner’s best sentence from their own transcript — a complete sentence of
 * 6–28 words with no detected error inside it, preferring one with a connector (argument quality).
 * Only the learner’s own words are ever used.
 */
const CONNECTORS = /\b(parce que|car|donc|cependant|pourtant|en revanche|par exemple|d’abord|d'abord|ensuite|enfin|en effet|ainsi|alors que|même si|néanmoins|c’est pourquoi|c'est pourquoi)\b/i;

export function pickBestSentence(text: string, errorSpans: { start: number; end: number }[]): string | null {
  const out: { s: string; score: number }[] = [];
  const re = /[^.!?…]+[.!?…]?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0];
    const s = raw.trim();
    const start = m.index + raw.indexOf(s);
    const end = start + s.length;
    const words = s.split(/\s+/).filter(Boolean).length;
    if (words < 6 || words > 28) continue;
    if (errorSpans.some((e) => e.start < end && e.end > start)) continue;
    const score = (CONNECTORS.test(s) ? 10 : 0) + Math.min(words, 20);
    out.push({ s: /[.!?…]$/.test(s) ? s : `${s}.`, score });
  }
  if (!out.length) return null;
  out.sort((a, b) => b.score - a.score);
  return out[0].s;
}
