"use client";

import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A small, safe Markdown renderer for Soya's answers: headings, paragraphs, bold/italic, inline code, code blocks,
 * bullet and numbered lists, block quotes, tables, rules and http(s) links. Everything becomes React elements —
 * no HTML from the model is ever injected.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  return <div className={cn("soya-md space-y-2.5 break-words", className)}>{blocks(text)}</div>;
}

type Block =
  | { k: "h"; level: number; text: string }
  | { k: "p"; lines: string[] }
  | { k: "ul" | "ol"; items: string[]; start: number }
  | { k: "quote"; lines: string[] }
  | { k: "code"; text: string }
  | { k: "table"; head: string[]; rows: string[][] }
  | { k: "hr" };

export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  const isTableSep = (l: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      i++;
      continue;
    }
    if (/^\s*```/.test(l)) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push({ k: "code", text: buf.join("\n") });
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) {
      out.push({ k: "h", level: h[1].length, text: h[2].replace(/#+\s*$/, "") });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l)) {
      out.push({ k: "hr" });
      i++;
      continue;
    }
    if (l.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(l);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push({ k: "table", head, rows });
      continue;
    }
    if (/^\s*>/.test(l)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push({ k: "quote", lines: buf });
      continue;
    }
    const ul = /^\s*[-*•]\s+(.*)$/;
    const ol = /^\s*(\d+)[.)]\s+(.*)$/;
    if (ul.test(l) || ol.test(l)) {
      const ordered = ol.test(l);
      const start = ordered ? Number(ol.exec(l)![1]) : 1;
      const items: string[] = [];
      while (i < lines.length && (ordered ? ol.test(lines[i]) : ul.test(lines[i]))) {
        items.push((ordered ? ol.exec(lines[i])![2] : ul.exec(lines[i])![1]).trim());
        i++;
        // continuation lines (indented, not a new item or block) belong to the item
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !ul.test(lines[i]) && !ol.test(lines[i])) items[items.length - 1] += `\n${lines[i++].trim()}`;
      }
      out.push({ k: ordered ? "ol" : "ul", items, start });
      continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4})\s/.test(lines[i]) && !/^\s*```/.test(lines[i]) && !/^\s*[-*•]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i]) && !/^\s*>/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])))
      buf.push(lines[i++]);
    if (!buf.length) buf.push(lines[i++]);
    out.push({ k: "p", lines: buf });
  }
  return out;
}

function blocks(src: string): ReactNode[] {
  return parseBlocks(src).map((b, n) => {
    switch (b.k) {
      case "h":
        return b.level <= 2 ? (
          <h3 key={n} className="pt-1 text-[15.5px] font-bold text-navy">{inline(b.text)}</h3>
        ) : (
          <h4 key={n} className="pt-0.5 text-[14.5px] font-bold text-navy">{inline(b.text)}</h4>
        );
      case "hr":
        return <hr key={n} className="border-navy/10" />;
      case "code":
        return (
          <pre key={n} className="overflow-x-auto rounded-xl bg-navy/[0.05] px-3 py-2 text-[13px] leading-relaxed">
            <code>{b.text}</code>
          </pre>
        );
      case "quote":
        return (
          <blockquote key={n} className="rounded-r-lg border-l-[3px] border-maple-400 bg-maple/[0.04] px-3 py-1.5 text-navy/90">
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </blockquote>
        );
      case "table":
        return (
          <div key={n} className="overflow-x-auto rounded-xl ring-1 ring-navy/10">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="bg-navy/[0.05]">
                <tr>{b.head.map((c, j) => <th key={j} className="px-2.5 py-1.5 font-semibold text-navy">{inline(c)}</th>)}</tr>
              </thead>
              <tbody>
                {b.rows.map((r, j) => (
                  <tr key={j} className="border-t border-navy/[0.07]">
                    {r.map((c, k) => <td key={k} className="px-2.5 py-1.5 align-top">{inline(c)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "ul":
      case "ol": {
        const Tag = b.k === "ol" ? "ol" : "ul";
        return (
          <Tag key={n} start={b.k === "ol" ? b.start : undefined} className={cn("space-y-1 pl-5", b.k === "ol" ? "list-decimal" : "list-disc marker:text-maple-400")}>
            {b.items.map((it, j) => (
              <li key={j} className="pl-0.5">
                {it.split("\n").map((l, x) => (
                  <Fragment key={x}>
                    {x > 0 && <br />}
                    {inline(l)}
                  </Fragment>
                ))}
              </li>
            ))}
          </Tag>
        );
      }
      default:
        return (
          <p key={n}>
            {b.lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
    }
  });
}

/** Inline marks: `code`, **bold**, *italic* / _italic_, [text](https://…). */
export function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)|(\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    if (m[1]) out.push(<code key={k++} className="rounded bg-navy/[0.06] px-1 py-0.5 text-[0.92em]">{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k++} className="font-bold text-navy">{inline(t.slice(2, -2))}</strong>);
    else if (m[3]) out.push(<em key={k++}>{inline(t.slice(1, -1))}</em>);
    else if (m[4]) {
      const mm = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(t)!;
      out.push(
        <a key={k++} href={mm[2]} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-maple underline underline-offset-2">
          {mm[1]}
        </a>,
      );
    }
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
