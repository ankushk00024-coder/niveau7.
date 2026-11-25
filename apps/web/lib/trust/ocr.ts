/**
 * Certificate prefill. Production: LLM vision via the Model Gateway reads the photo/PDF.
 * Preview (no gateway yet): we read the document's own text layer — PDFs with real text
 * (Flate-compressed or plain content streams) and .txt files. Photos and scanned PDFs have no
 * text layer, so the learner types the scores; nothing is ever guessed. The learner always
 * confirms every field before submitting.
 */
import type { Skill } from "@/lib/types";
import type { ConvExam } from "@/lib/core/nclc";

export interface Prefill {
  exam: ConvExam | null;
  test_date: string | null;
  scores: Partial<Record<Skill, number>>;
  found: number;
  /** false = the file has no readable text (photo / scan) */
  had_text: boolean;
}

const latin1 = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return s;
};

async function inflate(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const ds = new DecompressionStream("deflate");
    const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  } catch {
    return null;
  }
}

/** Strings drawn with Tj / TJ / ' / " in a PDF content stream. */
export function textFromContent(content: string): string {
  const out: string[] = [];
  const readStr = (s: string, i: number): [string, number] => {
    // s[i] === "("
    let depth = 1;
    let r = "";
    i++;
    while (i < s.length && depth > 0) {
      const c = s[i];
      if (c === "\\") {
        const n = s[i + 1];
        if (/[0-7]/.test(n)) {
          const oct = s.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)![0];
          r += String.fromCharCode(parseInt(oct, 8));
          i += 1 + oct.length;
          continue;
        }
        r += n === "n" ? "\n" : n === "r" ? "\r" : n === "t" ? "\t" : n;
        i += 2;
        continue;
      }
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (depth > 0) r += c;
      i++;
    }
    return [r, i];
  };
  let line = "";
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (c === "(") {
      const [str, j] = readStr(content, i);
      line += str;
      i = j - 1;
    } else if (c === "T" && (content[i + 1] === "*" || content[i + 1] === "d" || content[i + 1] === "D")) {
      if (line.trim()) out.push(line);
      line = "";
    } else if (c === "E" && content[i + 1] === "T") {
      if (line.trim()) out.push(line);
      line = "";
    } else if ((c === "'" || c === '"') && line) {
      out.push(line);
      line = "";
    }
  }
  if (line.trim()) out.push(line);
  return out.join("\n");
}

/** Text layer of a PDF (best effort) — empty for scans. */
export async function pdfText(bytes: Uint8Array): Promise<string> {
  const raw = latin1(bytes);
  const parts: string[] = [];
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    const dictStart = raw.lastIndexOf("<<", m.index);
    const dict = dictStart >= 0 ? raw.slice(dictStart, m.index) : "";
    let stop = end;
    // the EOL before `endstream` is not part of the data
    while (stop > start && (bytes[stop - 1] === 0x0a || bytes[stop - 1] === 0x0d)) stop--;
    let body = bytes.subarray(start, stop);
    if (/FlateDecode/.test(dict)) {
      const inflated = await inflate(body);
      if (!inflated) continue;
      body = inflated;
    } else if (/\/Filter/.test(dict)) continue; // images, other encodings
    const content = latin1(body);
    if (/\bBT\b/.test(content)) parts.push(textFromContent(content));
    re.lastIndex = end;
  }
  return parts.join("\n");
}

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, "'");

const LABELS: Record<Skill, RegExp> = {
  listening: /comprehension (?:de l'|de l |)oral(?:e)?|listening/,
  reading: /comprehension (?:de l'|de l |des |)ecrit(?:e|s)?|reading/,
  writing: /expression ecrite|expression de l'ecrit|writing/,
  speaking: /expression orale|expression de l'oral|speaking/,
};
const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** Find exam, test date and the four raw scores in certificate text. */
export function parseCertificate(text: string): Prefill {
  const t = norm(text);
  const exam: ConvExam | null = /\btef\b/.test(t) ? "TEF_CANADA" : /\btcf\b/.test(t) ? "TCF_CANADA" : null;
  const scores: Partial<Record<Skill, number>> = {};
  for (const [skill, re] of Object.entries(LABELS) as [Skill, RegExp][]) {
    const g = new RegExp(re.source, "g");
    let mm: RegExpExecArray | null;
    while ((mm = g.exec(t))) {
      const rest = t.slice(mm.index + mm[0].length);
      const lineEnd = rest.indexOf("\n");
      const line = rest.slice(0, lineEnd < 0 ? 90 : Math.min(lineEnd, 90));
      // TEF certificates print the newer 0–699 score and the “équivalence ancien score”: prefer the latter
      const ancien = line.match(/ancien score[^\d]{0,8}(\d{1,3})/);
      if (ancien) {
        scores[skill] = Number(ancien[1]);
        break;
      }
      const after = rest.slice(0, 48);
      const n = after.match(/(?:^|[^\da-z])(\d{1,3})(?![\d/.-]\d)/);
      if (n) {
        scores[skill] = Number(n[1]);
        break;
      }
    }
  }
  let test_date: string | null = null;
  const pad = (n: number) => String(n).padStart(2, "0");
  const near = t.match(/(?:date (?:de l'|du |d')?(?:examen|test|session|passation)|test date|exam date)[^\d]{0,12}([^\n]{6,24})/);
  const scan = near ? near[1] : t;
  const iso = scan.match(/(20\d{2})-(\d{2})-(\d{2})/);
  const dmy = scan.match(/\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/);
  const fr = scan.match(new RegExp(`\\b(\\d{1,2})(?:er)? (${MONTHS.join("|")}) (20\\d{2})\\b`));
  if (iso) test_date = `${iso[1]}-${iso[2]}-${iso[3]}`;
  else if (dmy) test_date = `${dmy[3]}-${pad(+dmy[2])}-${pad(+dmy[1])}`;
  else if (fr) test_date = `${fr[3]}-${pad(MONTHS.indexOf(fr[2]) + 1)}-${pad(+fr[1])}`;
  const found = Object.keys(scores).length + (exam ? 1 : 0) + (test_date ? 1 : 0);
  return { exam, test_date, scores, found, had_text: text.trim().length > 0 };
}

/** Read a certificate file's text (PDF text layer or .txt) and parse it. */
export async function prefillFromFile(file: Blob & { name?: string }): Promise<Prefill> {
  const type = file.type || "";
  let text = "";
  if (type === "application/pdf" || file.name?.toLowerCase().endsWith(".pdf")) text = await pdfText(new Uint8Array(await file.arrayBuffer()));
  else if (type.startsWith("text/")) text = await file.text();
  return parseCertificate(text);
}
