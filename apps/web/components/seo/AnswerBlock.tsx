import { ExternalLink } from "lucide-react";
import { JsonLd } from "./JsonLd";
import { faq } from "@/lib/schema";

export type Answer = { question: string; answer: string; source?: { label: string; url: string } };

/**
 * Answer-ready block (audit E3): a question as an H2/H3, a short direct answer (≤ 60 words), its primary source and a visible
 * "Last updated" date. `schema` prints FAQPage JSON-LD for the list (leave it off when the page graph already includes it).
 */
export function AnswerList({
  items,
  updated,
  updatedLabel,
  sourceLabel,
  locale,
  heading = "h2",
  schema = true,
  dark = false,
}: {
  items: Answer[];
  updated: string;
  updatedLabel: string;
  sourceLabel: string;
  locale: "en" | "fr";
  heading?: "h2" | "h3";
  schema?: boolean;
  dark?: boolean;
}) {
  const H = heading;
  const date = new Date(`${updated}T12:00:00Z`).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { year: "numeric", month: "long", day: "numeric" });
  return (
    <div data-testid="answer-list">
      {schema && <JsonLd data={{ "@context": "https://schema.org", ...faq(items.map((i) => ({ q: i.question, a: i.answer }))) }} />}
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((i) => (
          <section key={i.question} className={dark ? "rounded-[24px] bg-white/[0.06] p-6 text-white" : "rounded-[24px] bg-white p-6 ring-1 ring-navy/[0.06]"}>
            <H className={dark ? "text-[1.15rem] font-bold leading-snug" : "text-[1.15rem] font-bold leading-snug text-navy"}>{i.question}</H>
            <p className={dark ? "mt-2.5 text-[15.5px] leading-relaxed text-white/75" : "mt-2.5 text-[15.5px] leading-relaxed text-slate-ink"}>{i.answer}</p>
            {i.source && (
              <p className="mt-3 text-[13.5px]">
                <span className={dark ? "text-white/55" : "text-slate-ink"}>{sourceLabel} </span>
                <a href={i.source.url} target="_blank" rel="noopener" className={dark ? "inline-flex items-center gap-1 font-semibold text-white underline underline-offset-4" : "inline-flex items-center gap-1 font-semibold text-navy underline underline-offset-4"}>
                  {i.source.label}
                  <ExternalLink size={12} aria-hidden />
                </a>
              </p>
            )}
          </section>
        ))}
      </div>
      <p className={dark ? "mt-4 text-[13px] text-white/55" : "mt-4 text-[13px] text-slate-ink"}>
        {updatedLabel} <time dateTime={updated}>{date}</time>
      </p>
    </div>
  );
}
