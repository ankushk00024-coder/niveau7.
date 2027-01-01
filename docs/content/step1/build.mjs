// Drafts of step 1, normalised (typographic apostrophes, right answers spread over A–D). Used by the checks, the teacher's documents and, once approved, the app.
import { WRITING } from "./writing.mjs";
import { SPEAKING } from "./speaking.mjs";
import { LISTENING } from "./listening.mjs";
import { READING } from "./reading.mjs";
const fix = (v) => (typeof v === "string" ? v.replace(/'/g, "’") : Array.isArray(v) ? v.map(fix) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v);
const pad = (n) => String(n).padStart(2, "0");
const seq = (code) => ((c) => (k) => `${code(k)}${pad((c[k] = (c[k] ?? 0) + 1))}`)({});

/** Positions of the right answer: each block of four questions uses A, B, C and D once, in a fixed mixed order. */
const ORDER = [[2, 0, 3, 1], [1, 3, 0, 2], [3, 2, 1, 0], [0, 1, 2, 3], [2, 3, 1, 0], [1, 0, 3, 2], [3, 0, 2, 1]];
const at = (n) => ORDER[Math.floor(n / 4) % ORDER.length][n % 4];
const mcq = (texts, letter) => {
  let n = 0;
  return fix(texts).map((t, k) => ({ id: `${letter}${pad(k + 1)}`, ...t, questions: t.questions.map(([qtype, stem, options, evidence], q) => {
    const answer = at(n++);
    const wrong = options.slice(1);
    return { id: `${letter}${pad(k + 1)}-${q + 1}`, qtype, stem, options: [...wrong.slice(0, answer), options[0], ...wrong.slice(answer)], answer, evidence };
  }) }));
};
const wid = seq((k) => `W-${k.replace("_EE_", "-")}-`);
const sid = seq((k) => `S-${k.replace("_EO_", "-")}-`);
export const writing = fix(WRITING).map(([bp, level, theme, text, elements]) => ({ id: wid(bp), bp, level, theme, elements, ...(bp === "TEF_EE_A" ? { lead: text, prompt: "Rédigez la suite de cet article (80 mots minimum)." } : { prompt: text }) }));
export const speaking = fix(SPEAKING).map((s) => ({ id: sid(s.bp), ...s }));
export const listening = mcq(LISTENING, "L");
export const reading = mcq(READING, "R");
