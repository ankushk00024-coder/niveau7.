"use client";

/**
 * "Teach French on Parlé 7" — public page for instructors (EN /teach, FR /fr/enseigner), copy from the marketplace brief:
 * hero + apply button, what Parlé 7 is, why list, what you can list, cost (applying is free; terms shown before anything goes
 * live — the fee details are still being decided), who should apply, how it works, FAQ, and the application form.
 * The form asks no card, bank details, ID or student records.
 */
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { DEFAULT_COMMISSION_PCT, FOUNDING_TEACHERS, HOSTING_CENTS, money, PAYOUT_WAIT_DAYS } from "@/lib/instructors/money";
import { useRef, useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, GraduationCap, Loader2, MessagesSquare, Plus, ShieldCheck, Sparkles, Star, Target, Trash2, UserRound, Users, Video, Wallet } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { EMPTY_APPLICATION, validateApplication, type ApplicationErrors, type ApplicationInput } from "@/lib/instructors/apply";

/** Teacher accounts (e-mail + password) exist on the test site only until the real back end is live. */
const teacher = INSTRUCTOR_DEMO;

export default function TeachPage() {
  const { t } = useI18n();
  const formRef = useRef<HTMLHeadingElement>(null);
  const toForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => formRef.current?.focus(), 400);
  };
  const openFaq = (id: string) => {
    const d = document.getElementById(id) as HTMLDetailsElement | null;
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const values = [
    {
      icon: Wallet,
      tone: "red" as const,
      title: t({ en: "Earn from your teaching", fr: "Gagnez avec votre enseignement" }),
      body: t({
        en: "Your sessions and courses, your expertise. Learners book you through Parlé 7 and you build an income doing what you love.",
        fr: "Vos séances et vos cours, votre expertise. Les apprenants vous réservent via Parlé 7 et vous bâtissez un revenu en faisant ce que vous aimez.",
      }),
    },
    {
      icon: Target,
      tone: "blue" as const,
      title: t({ en: "Learners with a real goal", fr: "Des apprenants avec un vrai objectif" }),
      body: t({
        en: "People preparing for TEF and TCF Canada, aiming for NCLC 7 and permanent residence. Motivated, with an exam month and a plan.",
        fr: "Des personnes qui préparent le TEF et le TCF Canada, visent le NCLC 7 et la résidence permanente. Motivées, avec un mois d’examen et un plan.",
      }),
    },
    {
      icon: Users,
      tone: "light" as const,
      title: t({ en: "A French teaching community", fr: "Une communauté de professeurs" }),
      body: t({
        en: "Join instructors from around the world who teach French for Canada. Share what works, grow your reputation, be part of something bigger.",
        fr: "Rejoignez des professeurs du monde entier qui enseignent le français pour le Canada. Partagez ce qui marche, bâtissez votre réputation, faites partie d’un projet plus grand.",
      }),
    },
    {
      icon: MessagesSquare,
      tone: "light" as const,
      title: t({ en: "Everything built in", fr: "Tout est intégré" }),
      body: t({
        en: "Your own dashboard: chat with learners, schedule Google Meet sessions, share notes and collect reviews. No tools to juggle.",
        fr: "Votre propre tableau de bord : discutez avec les apprenants, planifiez des séances Google Meet, partagez des notes et recevez des avis. Aucun outil à jongler.",
      }),
    },
  ];
  const topics = [
    "TEF Canada", "TCF Canada", t({ en: "Speaking practice", fr: "Expression orale" }), t({ en: "Writing feedback", fr: "Correction d’écrits" }),
    t({ en: "Grammar", fr: "Grammaire" }), t({ en: "Pronunciation", fr: "Prononciation" }), t({ en: "French from zero", fr: "Français débutant" }),
    t({ en: "Québécois French", fr: "Français québécois" }), t({ en: "Mock exams", fr: "Examens blancs" }), t({ en: "Conversation", fr: "Conversation" }),
    "NCLC 7", t({ en: "Listening skills", fr: "Compréhension orale" }),
  ];
  const offers = [
    { icon: BookOpen, title: t({ en: "Courses", fr: "Cours" }), body: t({ en: "A French course for a level, or a TEF / TCF Canada prep course.", fr: "Un cours de français pour un niveau, ou une préparation TEF / TCF Canada." }) },
    { icon: Video, title: t({ en: "One-on-one sessions", fr: "Séances individuelles" }), body: t({ en: "Private tutoring, speaking practice, writing feedback.", fr: "Tutorat, entraînement à l’oral, correction de textes." }) },
    { icon: Sparkles, title: t({ en: "Something else", fr: "Autre chose" }), body: t({ en: "Group classes, workshops, mock exams… tell us about it.", fr: "Cours de groupe, ateliers, examens blancs… parlez-nous-en." }) },
  ];
  const steps = [
    { t: t({ en: "Apply", fr: "Postulez" }), b: t({ en: "Tell us about your teaching and what you’d like to offer. About 5 minutes.", fr: "Parlez-nous de votre enseignement et de votre offre. Environ 5 minutes." }) },
    { t: t({ en: "We review", fr: "Nous examinons" }), b: t({ en: "A real person reads every application and replies by e-mail.", fr: "Une vraie personne lit chaque candidature et répond par courriel." }) },
    { t: t({ en: "Build your profile", fr: "Créez votre profil" }), b: t({ en: "Photo, experience, results. You see the terms before anything goes live.", fr: "Photo, expérience, résultats. Vous voyez les conditions avant toute mise en ligne." }) },
    { t: t({ en: "Start teaching", fr: "Commencez à enseigner" }), b: t({ en: "Learners find you, message you and book sessions, all on Parlé 7.", fr: "Les apprenants vous trouvent, vous écrivent et réservent, tout sur Parlé 7." }) },
  ];
  const faq = [
    {
      id: "faq-why",
      q: t({ en: "Why join Parlé 7?", fr: "Pourquoi rejoindre Parlé 7 ?" }),
      a: t({
        en: "Parlé 7 is where learners practise every day for TEF and TCF Canada on their way to NCLC 7. When they want a human teacher, they look right here. You get in front of motivated learners, keep everything in one dashboard, and grow your reputation with reviews from real sessions.",
        fr: "Parlé 7, c’est l’endroit où des apprenants s’entraînent chaque jour pour le TEF et le TCF Canada en route vers le NCLC 7. Quand ils veulent un vrai professeur, c’est ici qu’ils cherchent. Vous êtes visible auprès d’apprenants motivés, tout est dans un seul tableau de bord, et votre réputation grandit avec les avis de vraies séances.",
      }),
    },
    {
      id: "faq-earn",
      q: t({ en: "How do I earn?", fr: "Comment suis-je payé ?" }),
      a: t({
        en: "Learners pay for your sessions and courses through Parlé 7. If you’re approved, you’ll see the full terms, your earnings and any fees before you choose to go live. Applying is always free.",
        fr: "Les apprenants paient vos séances et vos cours via Parlé 7. Si vous êtes accepté, vous verrez toutes les conditions, vos revenus et les éventuels frais avant de choisir de vous mettre en ligne. Postuler est toujours gratuit.",
      }),
    },
    {
      id: "faq-who",
      q: t({ en: "Who can apply?", fr: "Qui peut postuler ?" }),
      a: t({
        en: "Anyone who teaches French and can show qualifications or teaching experience: certified teachers, tutors, examiners, high scorers who coach others. Tell us who you teach and what you’d like to offer.",
        fr: "Toute personne qui enseigne le français et peut montrer des diplômes ou de l’expérience : professeurs certifiés, tuteurs, examinateurs, excellents candidats qui accompagnent d’autres personnes. Dites-nous à qui vous enseignez et ce que vous aimeriez proposer.",
      }),
    },
    {
      id: "faq-cost",
      q: t({ en: "Does it cost anything to apply?", fr: "Postuler coûte-t-il quelque chose ?" }),
      a: t({
        en: "No. Applying is free and we never ask for card or bank details in the application.",
        fr: "Non. Postuler est gratuit et nous ne demandons jamais de carte ni de coordonnées bancaires dans la candidature.",
      }),
    },
    {
      id: "faq-world",
      q: t({ en: "Can I apply from outside Canada?", fr: "Puis-je postuler depuis l’extérieur du Canada ?" }),
      a: t({
        en: "Yes. French instructors worldwide are welcome. Lessons happen online on Google Meet.",
        fr: "Oui. Les professeurs de français du monde entier sont les bienvenus. Les cours ont lieu en ligne sur Google Meet.",
      }),
    },
    {
      id: "faq-live",
      q: t({ en: "Does applying put me in the marketplace?", fr: "Postuler me met-il en ligne ?" }),
      a: t({
        en: "No. Your application is private. We review it, and nothing goes live until you’re approved and have accepted the terms.",
        fr: "Non. Votre candidature est privée. Nous l’examinons, et rien n’est en ligne avant votre acceptation et votre accord sur les conditions.",
      }),
    },
    {
      id: "faq-exam",
      q: t({ en: "Do I need to teach exam prep?", fr: "Dois-je préparer aux examens ?" }),
      a: t({
        en: "No. General French, conversation and exam prep are all welcome. Most learners here aim for TEF or TCF Canada, so exam experience helps.",
        fr: "Non. Français général, conversation et préparation aux examens sont tous bienvenus. La plupart des apprenants visent le TEF ou le TCF Canada, donc l’expérience des examens est un atout.",
      }),
    },
    {
      id: "faq-onplatform",
      q: t({ en: "Why does everything happen on Parlé 7?", fr: "Pourquoi tout se passe-t-il sur Parlé 7 ?" }),
      a: t({
        en: "Chats, sessions, notes and payments stay on Parlé 7 so you and your learners are protected, and so your reviews and reputation build up in one place.",
        fr: "Discussions, séances, notes et paiements restent sur Parlé 7 pour vous protéger, vous et vos apprenants, et pour que vos avis et votre réputation se construisent au même endroit.",
      }),
    },
    {
      id: "faq-dashboard",
      q: t({ en: "I’m already an instructor. How do I open my dashboard?", fr: "Je suis déjà professeur. Comment ouvrir mon tableau de bord ?" }),
      a: teacher ? t({ en: "Sign in with your e-mail and the password you chose. Forgot it? The sign-in page sends you a link for a new one.", fr: "Connectez-vous avec votre courriel et le mot de passe choisi. Oublié ? La page de connexion vous envoie un lien pour en choisir un nouveau." }) : t({
        en: "Use the private dashboard link we e-mailed you. Lost it? Write to hello@parle7.com and we’ll send a new one.",
        fr: "Utilisez le lien privé que nous vous avons envoyé par courriel. Perdu ? Écrivez à hello@parle7.com et nous vous en enverrons un nouveau.",
      }),
    },
    { id: "faq-contact", q: t({ en: "Other questions?", fr: "D’autres questions ?" }), a: t({ en: "E-mail hello@parle7.com. We reply to every message.", fr: "Écrivez à hello@parle7.com. Nous répondons à chaque message." }) },
  ];

  return (
    <div className="min-h-dvh bg-[#F4F2EE]">
      <Nav tone="light" />
      <main>
        {/* hero */}
        <section className="mx-auto max-w-4xl px-5 pb-8 pt-10 text-center sm:pb-10 sm:pt-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-900/[0.08] px-4 py-1.5 text-[13.5px] font-bold text-ink-900">
            <GraduationCap size={15} aria-hidden /> {t({ en: "Parlé 7 Instructor Program", fr: "Programme des professeurs Parlé 7" })}
          </span>
          <h1 className="hero-in mx-auto mt-6 max-w-3xl font-display text-[2.7rem] font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[4.4rem]">
            {t({ en: "Teach French. Earn from every learner you help.", fr: "Enseignez le français. Gagnez avec chaque apprenant que vous aidez." })}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[17px] leading-relaxed text-navy/80 sm:text-[18.5px]">
            {t({
              en: "Thousands of people are learning French for Canada. Be the teacher who gets them there. Join the Parlé 7 marketplace and help learners reach NCLC 7, on your schedule, from anywhere.",
              fr: "Des milliers de personnes apprennent le français pour le Canada. Soyez le professeur qui les y mène. Rejoignez la plateforme Parlé 7 et aidez des apprenants à atteindre le NCLC 7, selon votre horaire, de partout.",
            })}
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <button type="button" onClick={toForm} className="inline-flex h-14 items-center rounded-2xl bg-maple-400 px-9 text-[17px] font-bold text-white transition hover:bg-maple" data-testid="teach-apply-top">
              {t({ en: "Apply to teach", fr: "Postuler" })}
            </button>
            {teacher ? (
              <a href="/teach/sign-in" className="inline-flex h-12 items-center rounded-2xl bg-ink-900/[0.07] px-6 text-[15px] font-bold text-navy transition hover:bg-ink-900/[0.12]">
                {t({ en: "Already an instructor? Sign in", fr: "Déjà professeur ? Connectez-vous" })}
              </a>
            ) : (
              <button type="button" onClick={() => openFaq("faq-dashboard")} className="inline-flex h-12 items-center rounded-2xl bg-ink-900/[0.07] px-6 text-[15px] font-bold text-navy transition hover:bg-ink-900/[0.12]">
                {t({ en: "Already an instructor? Open your dashboard", fr: "Déjà professeur ? Ouvrez votre tableau de bord" })}
              </button>
            )}
          </div>
        </section>

        {/* picture panel with floating dashboard cards (Kit-style) */}
        <section className="mx-auto max-w-6xl px-3 pb-8 sm:px-5">
          <div className="relative overflow-hidden rounded-[32px] bg-[#D8D7D9] sm:rounded-[40px]">
            <img
              src="/teach/instructors.webp"
              srcSet="/teach/instructors-768.webp 768w, /teach/instructors.webp 1536w"
              sizes="(min-width: 1152px) 1152px, 100vw"
              width={1536}
              height={1024}
              alt={t({ en: "Illustration of seven French instructors standing together", fr: "Illustration de sept professeurs de français réunis" })}
              className="teach-rise block h-auto w-full select-none"
              draggable={false}
            />
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/85 px-3 py-1 text-[11.5px] font-bold text-navy sm:bottom-5 sm:text-[12.5px]">
              {t({ en: "Cards show an example instructor dashboard", fr: "Les cartes montrent un exemple de tableau de bord" })}
            </span>
            {/* floating cards: laptops only, over the picture */}
            <div className="pointer-events-none absolute inset-0 hidden lg:block">
              <div className="teach-pop teach-float absolute left-[1.5%] top-[50%] w-[232px] rounded-2xl bg-white p-4 shadow-[0_24px_50px_-24px_rgba(10,26,80,0.55)]">
                <MiniLearner />
              </div>
              <div className="teach-pop teach-float absolute right-[1.5%] top-[40%] w-[232px] rounded-2xl bg-white p-4 shadow-[0_24px_50px_-24px_rgba(10,26,80,0.55)] [animation-delay:0.25s,1.4s]">
                <MiniSession />
              </div>
              <div className="teach-pop teach-float absolute bottom-[9%] left-[37%] w-[232px] rounded-2xl bg-white p-4 shadow-[0_24px_50px_-24px_rgba(10,26,80,0.55)] [animation-delay:0.5s,2.6s]">
                <MiniReview />
              </div>
            </div>
          </div>
          {/* same cards under the picture on phones and tablets */}
          <div className="-mt-6 grid gap-3 px-3 sm:-mt-10 sm:grid-cols-3 sm:px-6 lg:hidden">
            {[<MiniLearner key="l" />, <MiniSession key="s" />, <MiniReview key="r" />].map((c, i) => (
              <div key={i} className="relative rounded-2xl bg-white p-4 shadow-[0_18px_40px_-22px_rgba(10,26,80,0.5)]">{c}</div>
            ))}
          </div>
        </section>

        {/* what instructors teach — moving strip */}
        <section aria-label={t({ en: "What instructors teach", fr: "Ce que les professeurs enseignent" })} className="overflow-hidden py-6">
          <div className="teach-marquee flex w-max gap-3">
            {[0, 1].map((k) => (
              <div key={k} className="flex gap-3" aria-hidden={k === 1}>
                {topics.map((x) => (
                  <span key={x} className="whitespace-nowrap rounded-full bg-white px-5 py-2.5 text-[15px] font-bold text-navy">{x}</span>
                ))}
              </div>
            ))}
          </div>
        </section>

        {/* big statement */}
        <section className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
          <p className="text-center font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[3.2rem]">
            {t({ en: "Your students. Your schedule.", fr: "Vos élèves. Votre horaire." })}{" "}
            <span className="text-maple-400">{t({ en: "Your reputation.", fr: "Votre réputation." })}</span>
          </p>
          <p className="mx-auto mt-4 max-w-2xl text-center text-[16.5px] text-navy/75">
            {t({
              en: "You teach the way you want. Parlé 7 brings the learners, the chat, the sessions and the reviews into one place.",
              fr: "Vous enseignez à votre façon. Parlé 7 réunit les apprenants, la messagerie, les séances et les avis au même endroit.",
            })}
          </p>
        </section>

        {/* values */}
        <section className="mx-auto max-w-6xl px-5 pb-14">
          <h2 className="mx-auto max-w-2xl text-center font-display text-[2rem] font-bold leading-tight text-ink sm:text-[2.6rem]">
            {t({ en: "Build something that matters, with people who care", fr: "Construisez quelque chose qui compte, avec des gens engagés" })}
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {values.map((v) => (
              <div key={v.title} className={cn("rounded-[28px] p-7", v.tone === "red" ? "bg-maple-400 text-white" : v.tone === "blue" ? "bg-ink-900 text-white" : "bg-white text-navy")}>
                <span className={cn("grid h-12 w-12 place-items-center rounded-2xl", v.tone === "light" ? "bg-light text-ink-900" : "bg-white/15 text-white")}>
                  <v.icon size={22} aria-hidden />
                </span>
                <p className="mt-4 text-[21px] font-bold leading-snug">{v.title}</p>
                <p className={cn("mt-2 text-[15px] leading-relaxed", v.tone === "light" ? "text-slate-ink" : "text-white/85")}>{v.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* what you can offer */}
        <section className="mx-auto max-w-6xl px-5 pb-14">
          <h2 className="font-display text-[1.8rem] font-bold text-ink">{t({ en: "What you can offer", fr: "Ce que vous pouvez proposer" })}</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {offers.map((o) => (
              <div key={o.title} className="rounded-[24px] bg-white p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-light text-ink-900">
                  <o.icon size={21} aria-hidden />
                </span>
                <p className="mt-3 text-[17px] font-bold text-navy">{o.title}</p>
                <p className="mt-1 text-[14.5px] text-slate-ink">{o.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* how it works */}
        <section className="mx-auto max-w-6xl px-5 pb-14">
          <h2 className="font-display text-[1.8rem] font-bold text-ink">{t({ en: "How it works", fr: "Comment ça marche" })}</h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={i} className="rounded-[24px] bg-white p-6">
                <span className="font-display text-[2.6rem] font-bold leading-none text-maple-400">{i + 1}</span>
                <p className="mt-3 text-[17px] font-bold text-navy">{s.t}</p>
                <p className="mt-1 text-[14.5px] text-slate-ink">{s.b}</p>
              </li>
            ))}
          </ol>
        </section>

        {teacher && (
          <section className="mx-auto max-w-6xl px-5 pb-14" data-testid="teach-terms">
            <h2 className="font-display text-[1.8rem] font-bold text-ink">{t({ en: "What it costs, what you earn", fr: "Ce que ça coûte, ce que vous gagnez" })}</h2>
            <dl className="mt-5 divide-y divide-navy/[0.08] rounded-[24px] bg-white px-6 text-[16px]">
              {[
                [t({ en: "You keep", fr: "Vous gardez" }), t({ en: `${100 - DEFAULT_COMMISSION_PCT}% of every sale. Parlé 7 keeps ${DEFAULT_COMMISSION_PCT}% and pays the card fees.`, fr: `${100 - DEFAULT_COMMISSION_PCT} % de chaque vente. Parlé 7 garde ${DEFAULT_COMMISSION_PCT} % et paie les frais de carte.` })],
                [t({ en: "Your profile", fr: "Votre profil" }), t({ en: `First month free, then ${money(HOSTING_CENTS, "en")} a month. The first ${FOUNDING_TEACHERS} instructors to publish never pay it.`, fr: `Premier mois gratuit, puis ${money(HOSTING_CENTS, "fr")} par mois. Les ${FOUNDING_TEACHERS} premiers professeurs à publier ne le paient jamais.` })],
                [t({ en: "You’re paid", fr: "Vous êtes payé" }), t({ en: `On the 1st and the 15th, for sessions finished at least ${PAYOUT_WAIT_DAYS} days before.`, fr: `Le 1er et le 15, pour les séances terminées depuis au moins ${PAYOUT_WAIT_DAYS} jours.` })],
                [t({ en: "Your price", fr: "Votre prix" }), t({ en: "You set it. It must not be higher here than where else you teach.", fr: "Vous le fixez. Il ne doit pas être plus élevé ici qu’ailleurs." })],
              ].map(([k, v]) => (
                <div key={k} className="grid gap-1 py-4 sm:grid-cols-[180px_1fr]"><dt className="font-bold text-navy">{k}</dt><dd className="text-slate-ink">{v}</dd></div>
              ))}
            </dl>
          </section>
        )}

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-5 pb-14" id="faq">
          <h2 className="text-center font-display text-[1.9rem] font-bold text-ink sm:text-[2.3rem]">{t({ en: "Questions, answered", fr: "Vos questions, nos réponses" })}</h2>
          <div className="mt-6 divide-y divide-navy/[0.07] overflow-hidden rounded-[24px] bg-white">
            {faq.map((f) => (
              <details key={f.id} id={f.id} className="group scroll-mt-28 px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-bold text-navy">
                  {f.q} <ChevronDown size={18} className="shrink-0 transition group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-ink">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* final call */}
        <section className="mx-auto max-w-5xl px-5 pb-14">
          <div className="rounded-[34px] bg-maple-400 px-6 py-12 text-center text-white sm:px-12 sm:py-16">
            <p className="mx-auto max-w-2xl font-display text-[2rem] font-bold leading-tight sm:text-[2.8rem]">
              {t({ en: "Ready to teach with Parlé 7?", fr: "Prêt à enseigner avec Parlé 7 ?" })}
            </p>
            <p className="mx-auto mt-3 max-w-xl text-[16.5px] text-white/90">
              {t({ en: "It takes about 5 minutes. Applying is free, and a real person reviews every application.", fr: "Environ 5 minutes. Postuler est gratuit, et une vraie personne examine chaque candidature." })}
            </p>
            <button type="button" onClick={toForm} className="mt-7 inline-flex h-14 items-center rounded-2xl bg-white px-9 text-[17px] font-bold text-maple transition hover:bg-white/90">
              {t({ en: "Fill in the form", fr: "Remplir le formulaire" })}
            </button>
          </div>
        </section>

        <ApplicationForm headingRef={formRef} />
      </main>
      <Footer />
    </div>
  );
}

// ── example dashboard cards (clearly labelled as an example on the page) ──
function MiniLearner() {
  const { t } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-slate-ink">{t({ en: "New learner", fr: "Nouvel apprenant" })}</p>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-light text-ink-900"><UserRound size={16} aria-hidden /></span>
      </div>
      <p className="mt-1 text-[16px] font-bold text-navy">Priya S. · TEF Canada</p>
      <p className="mt-2 rounded-xl bg-light px-3 py-2 text-[13px] text-navy">{t({ en: "“Bonjour ! Can you help me with oral section B?”", fr: "« Bonjour ! Pouvez-vous m’aider pour l’oral, section B ? »" })}</p>
    </>
  );
}
function MiniSession() {
  const { t } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-slate-ink">{t({ en: "Next session", fr: "Prochaine séance" })}</p>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-light text-ink-900"><Video size={16} aria-hidden /></span>
      </div>
      <p className="mt-1 text-[16px] font-bold text-navy">{t({ en: "Speaking: convince in 10 min", fr: "Oral : convaincre en 10 min" })}</p>
      <p className="text-[13px] text-slate-ink">{t({ en: "Tue · 7:00 p.m. · Google Meet", fr: "mar. · 19 h · Google Meet" })}</p>
    </>
  );
}
function MiniReview() {
  const { t } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-slate-ink">{t({ en: "New review", fr: "Nouvel avis" })}</p>
        <span className="flex gap-0.5 text-maple-400" aria-label="5/5">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={14} fill="currentColor" aria-hidden />)}</span>
      </div>
      <p className="mt-1.5 text-[13.5px] text-navy">{t({ en: "“Clear, kind and very practical. My oral finally feels natural.”", fr: "« Claire, bienveillante et très concrète. Mon oral est enfin naturel. »" })}</p>
    </>
  );
}

// ── the form ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function ApplicationForm({ headingRef }: { headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const { t, locale } = useI18n();
  const [f, setF] = useState<ApplicationInput>({ ...EMPTY_APPLICATION, locale: locale === "fr" ? "fr" : "en" });
  const [errors, setErrors] = useState<ApplicationErrors>({});
  const [touched, setTouched] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error" | "limited">("idle");
  const set = <K extends keyof ApplicationInput>(k: K, v: ApplicationInput[K]) => {
    const next = { ...f, [k]: v };
    setF(next);
    if (touched) {
      const r = validateApplication(next);
      setErrors(r.ok ? {} : r.errors);
    }
  };
  const errText = (k: keyof ApplicationInput) => {
    const e = errors[k];
    if (!e) return null;
    const m = {
      required: t({ en: "Required", fr: "Obligatoire" }),
      email: t({ en: "Enter a valid e-mail address", fr: "Saisissez une adresse courriel valide" }),
      url: t({ en: "Use a full https:// link", fr: "Utilisez un lien complet en https://" }),
      short: t({ en: "Add a little more detail", fr: "Ajoutez un peu plus de détails" }),
      long: t({ en: "Too long", fr: "Trop long" }),
      accept: t({ en: "Please confirm to submit", fr: "Merci de confirmer pour envoyer" }),
    }[e];
    return (
      <span id={`err-${k}`} className="mt-1 block text-[12.5px] font-semibold text-maple" role="alert">
        {m}
      </span>
    );
  };
  const submit = async () => {
    setTouched(true);
    const r = validateApplication({ ...f, locale: locale === "fr" ? "fr" : "en" });
    if (!r.ok) {
      setErrors(r.errors);
      const first = Object.keys(r.errors)[0];
      document.getElementById(`f-${first}`)?.focus();
      return;
    }
    setState("sending");
    if (INSTRUCTOR_DEMO) {
      (await import("@/lib/instructors/demo/store")).demoApply(r.value);
      return setState("done");
    }
    try {
      const res = await fetch("/api/teach/apply", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, locale: locale === "fr" ? "fr" : "en" }) });
      if (res.status === 429) return setState("limited");
      if (!res.ok) return setState("error");
      setState("done");
    } catch {
      setState("error");
    }
  };
  const input = "mt-1 w-full rounded-2xl border border-navy/15 bg-white px-4 py-3 text-[16px] text-navy outline-none focus:border-navy-600";
  const label = "block text-[14px] font-bold text-navy";
  const req = <span className="font-semibold text-maple"> · {t({ en: "Required", fr: "Obligatoire" })}</span>;

  if (state === "done")
    return (
      <section className="mx-auto max-w-3xl scroll-mt-24 px-5 pb-20" id="apply">
        <div className="rounded-[28px] bg-ink-900 p-8 text-center text-white" role="status" data-testid="teach-done">
          <CheckCircle2 size={40} className="mx-auto text-mint" aria-hidden />
          <h2 ref={headingRef} tabIndex={-1} className="mt-3 text-[22px] font-bold outline-none">
            {t({ en: "Application received", fr: "Candidature reçue" })}
          </h2>
          <p className="mt-2 text-[15px] text-white/85">
            {t({ en: `We’ll e-mail you at ${f.email.trim()} with a decision or if we need more information. Your listing is not live.`, fr: `Nous vous écrirons à ${f.email.trim()} avec une décision ou si nous avons besoin de plus d’informations. Votre profil n’est pas en ligne.` })}
          </p>
        </div>
      </section>
    );

  return (
    <section className="mx-auto max-w-3xl scroll-mt-24 px-5 pb-20" id="apply" data-testid="teach-form">
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-[1.9rem] font-bold text-ink outline-none">
        {t({ en: "Instructor application", fr: "Candidature d’enseignant" })}
      </h2>
      <p className="mt-1 text-[15px] text-slate-ink">{t({ en: "Tell us what you teach and what you’d like to offer. We use this to review your application. Submitting it does not create a listing.", fr: "Dites-nous ce que vous enseignez et ce que vous aimeriez proposer. Nous l’utilisons pour examiner votre candidature. L’envoyer ne crée pas de profil en ligne." })}</p>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="mt-6 space-y-5"
      >
        <fieldset className="space-y-4 rounded-[24px] border border-navy/[0.08] p-5">
          <legend className="flex items-center gap-2 px-1 text-[15px] font-bold text-navy">
            <UserRound size={17} aria-hidden /> 1. {t({ en: "About you", fr: "À propos de vous" })}
          </legend>
          <label className={label} htmlFor="f-name">
            {t({ en: "Full name", fr: "Nom complet" })}
            {req}
            <input id="f-name" value={f.name} onChange={(e) => set("name", e.target.value)} autoComplete="name" className={input} aria-invalid={!!errors.name} aria-describedby={errors.name ? "err-name" : undefined} />
            <span className="mt-1 block text-[12.5px] font-normal text-slate-ink">{t({ en: "Use the name we can match to your evidence.", fr: "Le nom que nous pouvons rapprocher de vos preuves." })}</span>
            {errText("name")}
          </label>
          <label className={label} htmlFor="f-email">
            {t({ en: "E-mail address", fr: "Adresse courriel" })}
            {req}
            <input id="f-email" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" className={input} aria-invalid={!!errors.email} />
            <span className="mt-1 block text-[12.5px] font-normal text-slate-ink">{t({ en: "We’ll send your application updates here.", fr: "Nous vous enverrons les nouvelles de votre candidature ici." })}</span>
            {errText("email")}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label} htmlFor="f-country">
              {t({ en: "Country of residence", fr: "Pays de résidence" })}
              {req}
              <input id="f-country" value={f.country} onChange={(e) => set("country", e.target.value)} autoComplete="country-name" className={input} aria-invalid={!!errors.country} />
              {errText("country")}
            </label>
            <label className={label} htmlFor="f-website">
              {t({ en: "Teaching profile or website", fr: "Profil d’enseignant ou site web" })} <span className="font-normal text-slate-ink">· {t({ en: "Optional", fr: "Facultatif" })}</span>
              <input id="f-website" type="url" value={f.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" className={input} />
              {errText("website")}
            </label>
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-[24px] border border-navy/[0.08] p-5">
          <legend className="flex items-center gap-2 px-1 text-[15px] font-bold text-navy">
            <GraduationCap size={17} aria-hidden /> 2. {t({ en: "Teaching background", fr: "Parcours d’enseignement" })}
          </legend>
          <label className={label} htmlFor="f-experience">
            {t({ en: "French teaching experience", fr: "Expérience d’enseignement du français" })}
            {req}
            <textarea id="f-experience" rows={4} value={f.experience} onChange={(e) => set("experience", e.target.value)} className={input} placeholder={t({ en: "What you teach, learner levels, and any TEF or TCF Canada experience.", fr: "Ce que vous enseignez, les niveaux, et toute expérience TEF ou TCF Canada." })} />
            {errText("experience")}
          </label>
          <label className={label} htmlFor="f-qualifications">
            {t({ en: "Qualifications or experience", fr: "Diplômes ou expérience" })}
            {req}
            <textarea id="f-qualifications" rows={3} value={f.qualifications} onChange={(e) => set("qualifications", e.target.value)} className={input} placeholder={t({ en: "A diploma, a certification, years at a school…", fr: "Un diplôme, une certification, des années dans une école…" })} />
            {errText("qualifications")}
          </label>
          <div>
            <p className={label}>
              {t({ en: "Evidence links", fr: "Liens de preuve" })}
              {req}
            </p>
            <p className="mt-0.5 text-[12.5px] text-slate-ink">
              {t({ en: "Share something we can use to verify your background: a certificate, a teaching profile, a school reference or a sample lesson. Remove learner names and other private details.", fr: "Partagez un élément vérifiable : un certificat, un profil d’enseignant, une référence d’école ou un exemple de cours. Retirez les noms d’apprenants et autres données privées." })}
            </p>
            <div className="mt-2 space-y-2">
              {f.evidence_links.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    id={i === 0 ? "f-evidence_links" : undefined}
                    type="url"
                    value={l}
                    onChange={(e) => set("evidence_links", f.evidence_links.map((x, j) => (j === i ? e.target.value : x)))}
                    placeholder="https://"
                    className={cn(input, "mt-0")}
                    aria-label={t({ en: `Evidence link ${i + 1}`, fr: `Lien de preuve ${i + 1}` })}
                  />
                  {f.evidence_links.length > 1 && (
                    <button type="button" onClick={() => set("evidence_links", f.evidence_links.filter((_, j) => j !== i))} aria-label={t({ en: "Remove", fr: "Retirer" })} className="grid w-12 shrink-0 place-items-center rounded-2xl bg-light text-navy">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
              {f.evidence_links.length < 5 && (
                <button type="button" onClick={() => set("evidence_links", [...f.evidence_links, ""])} className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-navy-600">
                  <Plus size={15} /> {t({ en: "Add another link", fr: "Ajouter un lien" })}
                </button>
              )}
            </div>
            {errText("evidence_links")}
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-[24px] border border-navy/[0.08] p-5">
          <legend className="flex items-center gap-2 px-1 text-[15px] font-bold text-navy">
            <Sparkles size={17} aria-hidden /> 3. {t({ en: "Your first offer", fr: "Votre première offre" })}
          </legend>
          <div role="radiogroup" aria-labelledby="f-offer_type-label">
            <p id="f-offer_type-label" className={label}>
              {t({ en: "Offer type", fr: "Type d’offre" })}
              {req}
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {(
                [
                  ["course", { en: "Course", fr: "Cours" }],
                  ["one_on_one", { en: "One-on-one session", fr: "Séance individuelle" }],
                  ["other", { en: "Other", fr: "Autre" }],
                ] as const
              ).map(([k, l], i) => (
                <button
                  key={k}
                  id={i === 0 ? "f-offer_type" : undefined}
                  type="button"
                  role="radio"
                  aria-checked={f.offer_type === k}
                  onClick={() => set("offer_type", k)}
                  className={cn("h-12 rounded-2xl border text-[14.5px] font-bold transition", f.offer_type === k ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 bg-white text-navy hover:border-navy/30")}
                >
                  {t(l)}
                </button>
              ))}
            </div>
            {errText("offer_type")}
          </div>
          {f.offer_type === "other" && (
            <label className={label} htmlFor="f-offer_other">
              {t({ en: "What is it?", fr: "De quoi s’agit-il ?" })}
              {req}
              <input id="f-offer_other" value={f.offer_other} onChange={(e) => set("offer_other", e.target.value)} className={input} />
              {errText("offer_other")}
            </label>
          )}
          <label className={label} htmlFor="f-offer_title">
            {t({ en: "Offer title", fr: "Titre de l’offre" })}
            {req}
            <input id="f-offer_title" value={f.offer_title} onChange={(e) => set("offer_title", e.target.value)} className={input} />
            {errText("offer_title")}
          </label>
          <label className={label} htmlFor="f-offer_description">
            {t({ en: "Offer description", fr: "Description de l’offre" })}
            {req}
            <textarea id="f-offer_description" rows={4} value={f.offer_description} onChange={(e) => set("offer_description", e.target.value)} className={input} placeholder={t({ en: "Who is it for, what’s included and how will learners receive it?", fr: "Pour qui, que comprend-elle et comment les apprenants la reçoivent-ils ?" })} />
            {errText("offer_description")}
          </label>
        </fieldset>

        <div className="rounded-[24px] bg-light p-5">
          <label className="flex items-start gap-3 text-[14.5px] text-navy" htmlFor="f-accept">
            <input id="f-accept" type="checkbox" checked={f.accept} onChange={(e) => set("accept", e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#F91D27]" />
            <span>
              {t({ en: "I confirm this information is accurate, and I have permission to share the materials provided.", fr: "Je confirme que ces informations sont exactes et que j’ai le droit de partager les documents fournis." })}{" "}
              <a href={locale === "fr" ? "/fr/confidentialite" : "/privacy"} target="_blank" rel="noreferrer" className="font-bold text-navy-600 underline">
                {t({ en: "Privacy notice", fr: "Avis de confidentialité" })}
              </a>
            </span>
          </label>
          {errText("accept")}
          <p className="mt-3 flex items-start gap-2 text-[12.5px] text-slate-ink">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
            {t({ en: "We never ask for a card, bank details, ID or student records here.", fr: "Nous ne demandons jamais de carte, de coordonnées bancaires, de pièce d’identité ni de dossiers d’élèves ici." })}
          </p>
        </div>

        {(state === "error" || state === "limited") && (
          <p className="rounded-2xl bg-maple-400/[0.07] px-4 py-3 text-[14px] font-semibold text-maple" role="alert">
            {state === "limited"
              ? t({ en: "Too many applications from this network in the last hour. Please try again later.", fr: "Trop de candidatures depuis ce réseau dans la dernière heure. Réessayez plus tard." })
              : t({ en: "We couldn’t send your application. Your answers are kept: check your connection and try again.", fr: "Envoi impossible. Vos réponses sont gardées : vérifiez votre connexion et réessayez." })}
          </p>
        )}
        <button type="submit" disabled={state === "sending"} className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-maple-400 py-3.5 text-[16px] font-bold text-white transition hover:bg-maple disabled:opacity-60" data-testid="teach-submit">
          {state === "sending" && <Loader2 size={18} className="animate-spin" />} {t({ en: "Submit instructor application", fr: "Envoyer ma candidature" })}
        </button>
      </form>
    </section>
  );
}
