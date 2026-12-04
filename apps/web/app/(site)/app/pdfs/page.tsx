"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, Download, FileText, Headphones, Loader2, Mic, PenLine, Shuffle } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { PdfPack } from "@/lib/types";
import { cn } from "@/lib/cn";

const SKILL: Record<PdfPack["skill"], { en: string; fr: string; Icon: typeof FileText; bg: string }> = {
  listening: { en: "Listening", fr: "Compréhension orale", Icon: Headphones, bg: "bg-[#1f4e9e]" },
  reading: { en: "Reading", fr: "Compréhension écrite", Icon: BookOpen, bg: "bg-[#0d6470]" },
  writing: { en: "Writing", fr: "Expression écrite", Icon: PenLine, bg: "bg-[#b3121b]" },
  speaking: { en: "Speaking", fr: "Expression orale", Icon: Mic, bg: "bg-[#6b2a7a]" },
  mixed: { en: "All skills", fr: "Toutes les épreuves", Icon: Shuffle, bg: "bg-ink-900" },
};
const EXAM = { TEF_CANADA: "TEF Canada", TCF_CANADA: "TCF Canada", both: "TEF + TCF" } as const;
type ExamFilter = "all" | "TEF_CANADA" | "TCF_CANADA";

export default function PdfPacksPage() {
  const { t, locale } = useI18n();
  const [packs, setPacks] = useState<PdfPack[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [exam, setExam] = useState<ExamFilter>("all");
  const [skill, setSkill] = useState<PdfPack["skill"] | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    data
      .listPdfPacks()
      .then((p) => setPacks(p.filter((x) => x.published)))
      .catch(() => {
        setFailed(true);
        setPacks([]);
      });
  }, []);

  const shown = useMemo(
    () => (packs ?? []).filter((p) => (exam === "all" || p.exam === exam || p.exam === "both") && (skill === "all" || p.skill === skill)),
    [packs, exam, skill],
  );
  const skills = useMemo(() => Array.from(new Set((packs ?? []).map((p) => p.skill))), [packs]);

  async function open(p: PdfPack, download: boolean) {
    setErr(null);
    setBusy(p.id + (download ? ":d" : ""));
    // open the tab inside the tap so phones don't block it, then point it at the signed link
    const win = download ? null : window.open("", "_blank");
    try {
      const url = await data.openPdfPack(p.id);
      if (download) {
        const a = document.createElement("a");
        a.href = url + (url.includes("?") ? "&" : "?") + "download=" + encodeURIComponent(`${(locale === "fr" ? p.title_fr : p.title_en).replace(/[^\p{L}\p{N} -]+/gu, "").trim() || "parle7-pack"}.pdf`);
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else if (win) win.location.href = url;
      else window.location.href = url;
    } catch (e) {
      win?.close();
      const m = e instanceof Error ? e.message : "";
      setErr(
        m === "PRO_REQUIRED"
          ? t({ en: "PDF packs are part of Pro.", fr: "Les recueils PDF font partie de Pro." })
          : t({ en: "We couldn’t open this pack. Check your connection and try again.", fr: "Impossible d’ouvrir ce recueil. Vérifiez votre connexion et réessayez." }),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6" data-testid="pdf-packs">
      <header className="rounded-[28px] bg-white p-5 sm:p-7">
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-navy">{t({ en: "PDF question packs", fr: "Recueils de questions PDF" })}</h1>
        <p className="mt-1 max-w-2xl text-[15.5px] text-slate-ink">
          {t({
            en: "Printable practice built around the topics and task types that come up most often in TEF and TCF Canada, with answers and model responses. All questions are our own — never copied exam papers.",
            fr: "Des entraînements à imprimer, construits autour des thèmes et types de tâches les plus fréquents au TEF et au TCF Canada, avec corrigés et modèles. Toutes les questions sont originales — jamais copiées d’un vrai examen.",
          })}
        </p>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label={t({ en: "Exam", fr: "Examen" })}>
          {(["all", "TEF_CANADA", "TCF_CANADA"] as ExamFilter[]).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setExam(x)}
              aria-pressed={exam === x}
              className={cn("min-h-11 rounded-full border-2 px-4 text-[14.5px] font-bold transition", exam === x ? "border-ink-900 bg-ink-900 text-white" : "border-mist text-navy hover:border-navy")}
            >
              {x === "all" ? t({ en: "All exams", fr: "Tous les examens" }) : EXAM[x]}
            </button>
          ))}
        </div>
        {skills.length > 1 && (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={t({ en: "Skill", fr: "Épreuve" })}>
            {(["all", ...skills] as const).map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setSkill(x)}
                aria-pressed={skill === x}
                className={cn("min-h-10 rounded-full px-3.5 text-[13.5px] font-bold transition", skill === x ? "bg-light text-navy ring-2 ring-navy" : "bg-light text-slate-ink hover:text-navy")}
              >
                {x === "all" ? t({ en: "All skills", fr: "Toutes" }) : t(SKILL[x])}
              </button>
            ))}
          </div>
        )}
      </header>

      {err && (
        <p role="alert" className="rounded-2xl bg-[#fdecec] px-4 py-3 text-[14.5px] font-semibold text-maple">
          {err}
        </p>
      )}

      {!packs ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-[24px] bg-white" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-[28px] border-2 border-dashed border-mist p-8 text-center" data-testid="pdf-empty">
          <FileText className="mx-auto text-slate-ink" size={32} aria-hidden />
          <p className="mx-auto mt-3 max-w-md text-[15.5px] text-navy">
            {failed
              ? t({ en: "We couldn’t load the packs. Check your connection and refresh.", fr: "Impossible de charger les recueils. Vérifiez votre connexion et actualisez." })
              : packs.length
                ? t({ en: "No pack matches these filters yet.", fr: "Aucun recueil ne correspond à ces filtres pour l’instant." })
                : t({ en: "The first packs are being prepared. New packs are added here as soon as they’re ready.", fr: "Les premiers recueils sont en préparation. Ils apparaîtront ici dès qu’ils seront prêts." })}
          </p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const s = SKILL[p.skill];
            const title = locale === "fr" ? p.title_fr : p.title_en;
            const summary = locale === "fr" ? p.summary_fr : p.summary_en;
            return (
              <li key={p.id} className="flex flex-col overflow-hidden rounded-[24px] border-2 border-mist bg-white" data-testid="pdf-pack">
                <div className={cn("relative flex h-28 items-end justify-between p-4 text-white", s.bg)}>
                  <s.Icon size={30} aria-hidden />
                  <span className="rounded-full bg-white px-2.5 py-1 text-[12.5px] font-bold text-navy">{EXAM[p.exam]}</span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="text-[16.5px] font-bold leading-snug text-navy">{title}</h2>
                  {summary && <p className="mt-1.5 text-[14px] leading-relaxed text-slate-ink">{summary}</p>}
                  <p className="mt-3 text-[13px] font-semibold text-slate-ink">
                    {[t(s), p.level, p.pages ? t({ en: `${p.pages} pages`, fr: `${p.pages} pages` }) : null, p.questions ? t({ en: `${p.questions} questions`, fr: `${p.questions} questions` }) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <div className="mt-auto flex gap-2 pt-4">
                    <button
                      type="button"
                      onClick={() => open(p, false)}
                      disabled={!!busy}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-ink-900 px-4 text-[14.5px] font-bold text-white disabled:opacity-60"
                      data-testid="pdf-open"
                    >
                      {busy === p.id ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <FileText size={16} aria-hidden />}
                      {t({ en: "Open", fr: "Ouvrir" })}
                    </button>
                    <button
                      type="button"
                      onClick={() => open(p, true)}
                      disabled={!!busy}
                      aria-label={t({ en: `Download ${title}`, fr: `Télécharger ${title}` })}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 border-mist text-navy hover:border-navy disabled:opacity-60"
                    >
                      {busy === p.id + ":d" ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
