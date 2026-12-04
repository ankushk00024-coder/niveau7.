"use client";

import Link from "next/link";
import { BarChart3, FileText, Lock, Mail, Palette, UserPlus } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { AnswerList } from "@/components/seo/AnswerBlock";
import { CONSULTANT_FAQ, CONSULTANTS_UPDATED } from "@/lib/content/consultants";
import { useI18n } from "@/lib/i18n";

/** Public landing page for immigration consultants and firms. The signed-in console itself lives at /b2b (private). */
export default function ConsultantsPage() {
  const { t, locale } = useI18n();
  const features = [
    {
      icon: Palette,
      title: t({ en: "Under your brand", fr: "À votre image" }),
      body: t({ en: "Your firm’s name, logo and colour on the console and on the reports you send.", fr: "Le nom, le logo et la couleur de votre cabinet sur la console et sur les rapports envoyés." }),
    },
    {
      icon: UserPlus,
      title: t({ en: "Seats and invites", fr: "Places et invitations" }),
      body: t({ en: "Invite clients with a link. Each client signs in to their own Parlé 7 account and accepts what they share.", fr: "Invitez vos clients par un lien. Chacun se connecte à son propre compte Parlé 7 et accepte ce qu’il partage." }),
    },
    {
      icon: BarChart3,
      title: t({ en: "One dashboard for every client", fr: "Un tableau de bord pour tous vos clients" }),
      body: t({ en: "Level by skill, readiness for NCLC 7, exam month and recent activity, so you see who needs a nudge.", fr: "Niveau par compétence, préparation au NCLC 7, mois d’examen et activité récente : vous voyez qui a besoin d’un coup de pouce." }),
    },
    {
      icon: FileText,
      title: t({ en: "Progress reports", fr: "Rapports de progrès" }),
      body: t({ en: "A clean PDF report per client to support your file planning conversations.", fr: "Un rapport PDF clair par client pour appuyer vos échanges sur le dossier." }),
    },
    {
      icon: Lock,
      title: t({ en: "Consent first", fr: "Le consentement d’abord" }),
      body: t({
        en: "Clients choose what you see. Recordings, messages, payments and first language are never shared.",
        fr: "Vos clients choisissent ce que vous voyez. Enregistrements, messages, paiements et langue maternelle ne sont jamais partagés.",
      }),
    },
  ];

  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="bg-ink-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-32 sm:px-6 sm:pb-16 sm:pt-40">
          <p className="text-[15px] font-semibold text-white/70">{t({ en: "For immigration consultants and firms", fr: "Pour les consultants et cabinets en immigration" })}</p>
          <h1 className="mt-3 max-w-3xl text-[clamp(2.2rem,6vw,4rem)] font-bold leading-[1.04] tracking-[-0.035em]">
            {t({ en: "TEF and TCF Canada prep for your clients, under your brand.", fr: "La préparation TEF et TCF Canada pour vos clients, à votre image." })}
          </h1>
          <p className="mt-5 max-w-2xl text-[18px] leading-relaxed text-white/80">
            {t({
              en: "French can add up to 50 CRS points to a client’s Express Entry profile. Parlé 7 gives each client an AI exam coach and gives you one view of everyone’s progress.",
              fr: "Le français peut ajouter jusqu’à 50 points CRS au profil Entrée express d’un client. Parlé 7 donne à chacun un coach d’examen IA et à vous une vue d’ensemble de leurs progrès.",
            })}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="mailto:hello@parle7.com?subject=Parl%C3%A9%207%20for%20consultants"
              data-testid="consultants-contact"
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-maple px-7 text-[17px] font-bold text-white transition hover:bg-[#a10e15]"
            >
              <Mail size={18} aria-hidden /> {t({ en: "Talk to us", fr: "Nous écrire" })}
            </a>
            <Link href="/b2b" className="inline-flex h-14 items-center justify-center rounded-full border-2 border-white/30 px-7 text-[17px] font-bold text-white transition-colors hover:border-white/60">
              {t({ en: "Open the consultant console", fr: "Ouvrir la console consultant" })}
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="what-you-get">
        <h2 id="what-you-get" className="text-[clamp(1.6rem,3.4vw,2.2rem)] font-bold tracking-[-0.02em] text-navy">
          {t({ en: "What you get", fr: "Ce que vous obtenez" })}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <li key={f.title} className="rounded-[24px] bg-white p-6 ring-1 ring-navy/[0.06]">
              <f.icon size={22} className="text-maple" aria-hidden />
              <h3 className="mt-3 text-[1.1rem] font-bold text-navy">{f.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-ink">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6" aria-labelledby="consultant-faq">
        <h2 id="consultant-faq" className="text-[clamp(1.6rem,3.4vw,2.2rem)] font-bold tracking-[-0.02em] text-navy">
          {t({ en: "Questions consultants ask", fr: "Les questions des consultants" })}
        </h2>
        <div className="mt-6">
          <AnswerList
            heading="h3"
            schema={false}
            locale={locale}
            updated={CONSULTANTS_UPDATED}
            updatedLabel={t({ en: "Last updated", fr: "Mis à jour le" })}
            sourceLabel={t({ en: "Source:", fr: "Source :" })}
            items={CONSULTANT_FAQ.map((f) => ({ question: t(f.q), answer: t(f.a), source: f.source ? { label: t(f.source.label), url: f.source.url } : undefined }))}
          />
        </div>
      </section>
      <Footer />
    </main>
  );
}
