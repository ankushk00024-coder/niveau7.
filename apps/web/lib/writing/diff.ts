/** Word-level diff (LCS) for the "See rewrite" view. Whitespace is kept attached to tokens. */
export type DiffPart = { type: "same" | "add" | "del"; text: string };

export function tokenize(s: string) {
  return s.match(/\s+|[^\s]+/g) ?? [];
}

export function wordDiff(a: string, b: string): DiffPart[] {
  const A = tokenize(a);
  const B = tokenize(b);
  const n = A.length;
  const m = B.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out: DiffPart[] = [];
  const push = (type: DiffPart["type"], text: string) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) push("same", A[i++]), j++;
    else if (L[i + 1][j] >= L[i][j + 1]) push("del", A[i++]);
    else push("add", B[j++]);
  }
  while (i < n) push("del", A[i++]);
  while (j < m) push("add", B[j++]);
  return out;
}

/** Share of original words that were changed (PRD AC: ≤ 25%). */
export function changeRatio(a: string, b: string) {
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const total = words(a);
  if (!total) return 0;
  const del = wordDiff(a, b)
    .filter((p) => p.type === "del")
    .reduce((s, p) => s + words(p.text), 0);
  return del / total;
}
