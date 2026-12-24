"use client";

import Link from "next/link";
import { ArrowRight, MessagesSquare, Mic } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** Speaking starts with one choice: practise useful sentences first, or go to the exam tasks. */
export default function SpeakingHome() {
  const { t } = useI18n();
  const choices = [
    {
      id: "guided",
      href: "/app/speak/guided",
      icon: Mic,
      cls: "bg-[#1d6b47] hover:bg-[#185a3c]",
      title: { en: "Guided Speaking", fr: "Oral guidé" },
      line: { en: "Practise before the exam. Listen, repeat one sentence at a time, then put it together.", fr: "Pratiquez avant l’examen. Écoutez, répétez une phrase à la fois, puis dites le tout." },
    },
    {
      id: "exam",
      href: "/app/speak/exam",
      icon: MessagesSquare,
      cls: "bg-ink-900 hover:bg-ink-800",
      title: { en: "Exam Practice", fr: "Pratique d’examen" },
      line: { en: "Choose a TCF or TEF task and speak with the AI examiner.", fr: "Choisissez une tâche du TCF ou du TEF et parlez avec l’examinateur IA." },
    },
  ];
  return (
    <div>
      <h1 className="text-[clamp(1.8rem,5vw,2.4rem)] font-bold leading-tight tracking-[-0.02em] text-navy">{t({ en: "Speaking", fr: "Oral" })}</h1>
      <p className="mt-1 text-[16px] text-slate-ink">{t({ en: "How do you want to practise?", fr: "Comment voulez-vous pratiquer ?" })}</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {choices.map((c) => (
          <Link key={c.id} href={c.href} className={cn("flex min-h-52 flex-col rounded-[26px] p-6 text-white transition", c.cls)} data-testid={`speak-${c.id}`}>
            <c.icon size={28} aria-hidden />
            <span className="mt-5 text-[1.5rem] font-bold leading-tight">{t(c.title)}</span>
            <span className="mt-2 text-[15.5px] leading-relaxed text-white/90">{t(c.line)}</span>
            <ArrowRight size={20} className="mt-auto self-end" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
