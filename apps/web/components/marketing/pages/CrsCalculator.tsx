"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Loader2, Mail, Sparkles } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { CrsPanel, DEFAULT_CRS_FORM, computeCrs, type CrsForm } from "@/components/strategist/CrsPanel";
import { loadData } from "@/lib/data/lazy";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { AnswerList } from "@/components/seo/AnswerBlock";
import { CRS_FAQ, CRS_FAQ_UPDATED } from "@/lib/content/crs-faq";

export default function CrsCalculatorPage() {
  const { t, locale } = useI18n();
  const [form, setForm] = useState<CrsForm>({ ...DEFAULT_CRS_FORM, french: 5 });
  const out = useMemo(() => computeCrs(form), [form]);

  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="relative isolate overflow-hidden bg-ink-900 pb-40 pt-32 text-white sm:pt-40">
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[12.5px] text-white/80">
            <Sparkles size={14} className="text-gold" /> {t({ en: "Free · no account needed", fr: "Gratuit · sans compte" })}
          </motion.span>
          <h1 className="hero-in mt-6 text-[clamp(2.3rem,6vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.035em]"
          >
            {t({ en: "What is French worth to your", fr: "Que vaut le français pour votre" })}{" "}
            <span>{t({ en: "CRS score?", fr: "score SCG ?" })}</span>
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="mx-auto mt-5 max-w-2xl text-[17px] text-white/65">
            {t({
              en: "Express Entry gives extra points for French — up to 50 more when you reach NCLC 7 in all four skills. See your number in 30 seconds.",
              fr: "Entrée express accorde des points pour le français — jusqu’à 50 de plus au NCLC 7 dans les quatre compétences. Voyez votre chiffre en 30 secondes.",
            })}
          </motion.p>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-28 max-w-6xl px-4 sm:px-6">
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="rounded-[32px] bg-light/90 p-3 shadow-[0_40px_100px_-40px_rgba(20,33,61,0.5)] ring-1 ring-navy/[0.06] backdrop-blur sm:p-5">
          <CrsPanel value={form} onChange={setForm} />
        </motion.div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <LeadCapture form={form} delta={out.delta} locale={locale} />
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-labelledby="crs-faq">
        <h2 id="crs-faq" className="text-[clamp(1.6rem,3.4vw,2.2rem)] font-bold tracking-[-0.02em] text-navy">
          {t({ en: "French and your CRS score: quick answers", fr: "Le français et votre score CRS : réponses rapides" })}
        </h2>
        <div className="mt-6">
          <AnswerList
            heading="h3"
            schema={false}
            locale={locale}
            updated={CRS_FAQ_UPDATED}
            updatedLabel={t({ en: "Last updated", fr: "Mis à jour le" })}
            sourceLabel={t({ en: "Source:", fr: "Source :" })}
            items={CRS_FAQ.map((f) => ({ question: t(f.q), answer: t(f.a), source: { label: t(f.source.label), url: f.source.url } }))}
          />
        </div>
      </section>

      <Footer />
    </main>
  );
}

function LeadCapture({ form, delta, locale }: { form: CrsForm; delta: number; locale: "en" | "fr" }) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!consent) return;
    setState("busy");
    try {
      const data = await loadData();
      await data.createLead({ email: email.trim(), locale, consent_marketing: true, source: "crs_calculator", payload: { ...form, delta } });
      data.track({ name: "lead_captured", props: { source: "crs_calculator" } });
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="grid overflow-hidden rounded-[32px] bg-navy text-white lg:grid-cols-[1.1fr_1fr]">
      <div className="relative p-8 sm:p-10">
        <div className="relative">
          <h2 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]">
            {delta > 0
              ? t({ en: `Get the plan for your +${delta}`, fr: `Recevez le plan pour vos +${delta}` })
              : t({ en: "Get the plan for your French", fr: "Recevez le plan pour votre français" })}
          </h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
            {t({
              en: "We’ll email your result and a short guide to reaching NCLC 7 on TEF or TCF — plus when we open new spots.",
              fr: "Nous vous enverrons votre résultat et un court guide pour atteindre le NCLC 7 au TEF ou au TCF — et l’ouverture de nouvelles places.",
            })}
          </p>
          <Link href="/sign-in?mode=signup" className="mt-6 inline-flex items-center gap-2 text-[14px] font-semibold text-gold hover:underline">
            {t({ en: "Or start free now", fr: "Ou commencez gratuitement" })} <ArrowRight size={15} />
          </Link>
        </div>
      </div>
      <div className="bg-white/[0.04] p-8 sm:p-10">
        <AnimatePresence mode="wait">
          {state === "done" ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex h-full flex-col items-start justify-center">
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-mint text-white">
                <Check size={26} />
              </motion.span>
              <h3 className="mt-5 text-xl font-semibold">{t({ en: "You’re on the list.", fr: "Vous êtes inscrit." })}</h3>
              <p className="mt-1.5 text-[14px] text-white/60">{t({ en: "Check your inbox in a few minutes. Unsubscribe any time.", fr: "Consultez vos courriels dans quelques minutes. Désabonnement en tout temps." })}</p>
            </motion.div>
          ) : (
            <motion.form key="form" onSubmit={submit} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              <label htmlFor="lead-email" className="block text-[13px] font-medium text-white/80">
                {t({ en: "Email", fr: "Courriel" })}
              </label>
              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/60" />
                <input
                  id="lead-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => (setEmail(e.target.value), state === "error" && setState("idle"))}
                  placeholder={t({ en: "you@example.com", fr: "vous@exemple.com" })}
                  className="h-[52px] w-full rounded-xl border border-white/15 bg-white/[0.06] pl-11 pr-4 text-[15px] text-white outline-none placeholder:text-white/30 focus:border-white/40 focus:ring-4 focus:ring-white/10"
                />
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-snug text-white/70">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-maple" />
                {t({
                  en: "Yes, email me my result and Parlé 7 updates. I can unsubscribe at any time.",
                  fr: "Oui, envoyez-moi mon résultat et des nouvelles de Parlé 7. Je peux me désabonner en tout temps.",
                })}
              </label>
              {state === "error" && <p className="text-[13px] text-maple-300">{t({ en: "That email doesn’t look right.", fr: "Cette adresse ne semble pas valide." })}</p>}
              <button
                type="submit"
                disabled={!consent || !email || state === "busy"}
                className={cn("flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-maple text-[15px] font-semibold transition hover:bg-maple disabled:opacity-40")}
              >
                {state === "busy" ? <Loader2 size={18} className="animate-spin" /> : t({ en: "Send me my plan", fr: "Envoyez-moi mon plan" })}
              </button>
              <p className="text-[11.5px] text-white/60">{t({ en: "Stored in Canada. We never sell your data.", fr: "Hébergé au Canada. Nous ne vendons jamais vos données." })}</p>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
