"use client";

/**
 * "Teach French on Parlé 7" — public page for instructors (EN /teach, FR /fr/enseigner), copy from the marketplace brief:
 * hero + apply button, what Parlé 7 is, why list, what you can list, cost (applying is free; terms shown before anything goes
 * live — the fee details are still being decided), who should apply, how it works, FAQ, and the application form.
 * The form asks no card, bank details, ID or student records.
 */
import { useRef, useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, GraduationCap, Loader2, MessagesSquare, Plus, ShieldCheck, Sparkles, Trash2, UserRound, Video } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { EMPTY_APPLICATION, validateApplication, type ApplicationErrors, type ApplicationInput } from "@/lib/instructors/apply";

export default function TeachPage() {
  const { t } = useI18n();
  const formRef = useRef<HTMLHeadingElement>(null);
  const toForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => formRef.current?.focus(), 400);
  };
  const offers = [
    { icon: BookOpen, title: t({ en: "Courses", fr: "Cours" }), body: t({ en: "For example, a French course for a specific level or a TEF or TCF Canada prep course.", fr: "Par exemple, un cours de français pour un niveau précis, ou une préparation au TEF ou au TCF Canada." }) },
    { icon: Video, title: t({ en: "One-on-one sessions", fr: "Séances individuelles" }), body: t({ en: "For example, private tutoring, speaking practice or feedback on a writing sample.", fr: "Par exemple, du tutorat, de l’entraînement à l’oral ou une correction de texte écrit." }) },
    { icon: Sparkles, title: t({ en: "Other learning products", fr: "Autres produits d’apprentissage" }), body: t({ en: "Have something else in mind? Describe it in your application so we can review it.", fr: "Vous avez autre chose en tête ? Décrivez-le dans votre candidature et nous l’examinerons." }) },
  ];
  const steps = [
    { t: t({ en: "Apply", fr: "Postulez" }), b: t({ en: "Tell us about your teaching, share evidence of your background and describe an offer you’d like to list.", fr: "Parlez-nous de votre enseignement, partagez des preuves de votre parcours et décrivez une offre." }) },
    { t: t({ en: "We review your application", fr: "Nous examinons votre candidature" }), b: t({ en: "We’ll e-mail you with a decision or ask for more information.", fr: "Nous vous écrirons avec une décision ou pour demander plus d’informations." }) },
    { t: t({ en: "Set up your listing if approved", fr: "Préparez votre profil si vous êtes accepté" }), b: t({ en: "Complete your instructor profile, add your offer details and review the marketplace terms before going live.", fr: "Complétez votre profil, ajoutez les détails de votre offre et lisez les conditions avant la mise en ligne." }) },
    { t: t({ en: "Learners find you", fr: "Les apprenants vous trouvent" }), b: t({ en: "Once your listing is live, learners can find you, chat and book through Parlé 7. You get a private dashboard for everything.", fr: "Une fois en ligne, les apprenants vous trouvent, discutent et réservent via Parlé 7. Vous avez un tableau de bord privé pour tout gérer." }) },
  ];
  const faq = [
    { q: t({ en: "Can I apply from outside Canada?", fr: "Puis-je postuler depuis l’extérieur du Canada ?" }), a: t({ en: "Yes. French instructors worldwide are welcome to apply. Where you can sell and get paid may depend on marketplace payment support.", fr: "Oui. Les professeurs de français du monde entier sont les bienvenus. Les pays où vous pouvez vendre et être payé dépendent des moyens de paiement de la plateforme." }) },
    { q: t({ en: "Does applying put me in the marketplace?", fr: "Postuler me met-il en ligne ?" }), a: t({ en: "No. Your application is private and goes through a review. Approval isn’t automatic.", fr: "Non. Votre candidature est privée et passe par un examen. L’approbation n’est pas automatique." }) },
    { q: t({ en: "Do I need to teach exam prep?", fr: "Dois-je préparer aux examens ?" }), a: t({ en: "Tell us what you teach, whether it’s general French or exam prep. We’ll review your offer for fit with the marketplace.", fr: "Dites-nous ce que vous enseignez, français général ou préparation aux examens. Nous verrons si votre offre convient." }) },
    { q: t({ en: "Why does everything happen on Parlé 7?", fr: "Pourquoi tout se passe-t-il sur Parlé 7 ?" }), a: t({ en: "Chats, live sessions, notes and payments stay on Parlé 7 so both you and your learners are protected, and so your reviews and reputation build up in one place.", fr: "Discussions, séances, notes et paiements restent sur Parlé 7 pour vous protéger, vous et vos apprenants, et pour que vos avis et votre réputation se construisent au même endroit." }) },
    { q: t({ en: "Questions?", fr: "Des questions ?" }), a: t({ en: "E-mail hello@parle7.com.", fr: "Écrivez à hello@parle7.com." }) },
  ];

  return (
    <div className="min-h-dvh bg-white">
      <Nav tone="light" />
      <main>
        {/* hero */}
        <section className="mx-auto max-w-6xl px-5 pb-10 pt-10 sm:pt-16">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-[30px] bg-ink-900 p-7 text-white sm:p-10 lg:col-span-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12.5px] font-bold">
                <GraduationCap size={14} aria-hidden /> {t({ en: "Parlé 7 Instructor Marketplace", fr: "Plateforme des professeurs Parlé 7" })}
              </span>
              <h1 className="hero-in mt-5 font-display text-[2.3rem] font-bold leading-[1.08] sm:text-[3.2rem]">{t({ en: "Teach French on Parlé 7", fr: "Enseignez le français sur Parlé 7" })}</h1>
              <p className="mt-4 max-w-xl text-[16.5px] text-white/85">
                {t({
                  en: "Offer your courses, one-on-one sessions and other French learning products in the Parlé 7 Marketplace. Learners can discover what you teach and buy from you through Parlé 7.",
                  fr: "Proposez vos cours, séances individuelles et autres produits d’apprentissage du français sur la plateforme Parlé 7. Les apprenants découvrent ce que vous enseignez et achètent auprès de vous via Parlé 7.",
                })}
              </p>
              <button type="button" onClick={toForm} className="mt-7 inline-flex h-13 items-center gap-2 rounded-full bg-maple-400 px-7 py-3.5 text-[16px] font-bold text-white transition hover:bg-maple" data-testid="teach-apply-top">
                {t({ en: "Apply to list on Parlé 7", fr: "Postuler sur Parlé 7" })}
              </button>
              <p className="mt-3 text-[13.5px] text-white/70">{t({ en: "French instructors worldwide are welcome to apply. We review every application before a listing can go live.", fr: "Les professeurs de français du monde entier sont les bienvenus. Nous examinons chaque candidature avant toute mise en ligne." })}</p>
            </div>
            <div className="grid gap-4">
              <div className="rounded-[26px] bg-light p-6">
                <p className="text-[13px] font-bold text-slate-ink">{t({ en: "What is Parlé 7?", fr: "Qu’est-ce que Parlé 7 ?" })}</p>
                <p className="mt-2 text-[14.5px] text-navy">
                  {t({
                    en: "Parlé 7 helps learners practise for TEF and TCF Canada as they work toward NCLC 7: speaking, writing, listening and reading. The marketplace gives them a place to find teaching support alongside their practice.",
                    fr: "Parlé 7 aide les apprenants à se préparer au TEF et au TCF Canada pour atteindre le NCLC 7 : oral, écrit, écoute et lecture. La plateforme leur permet de trouver un accompagnement en plus de leur pratique.",
                  })}
                </p>
              </div>
              <div className="rounded-[26px] bg-maple-400 p-6 text-white">
                <p className="text-[13px] font-bold text-white/85">{t({ en: "Why list with us?", fr: "Pourquoi nous rejoindre ?" })}</p>
                <p className="mt-2 text-[14.5px]">
                  {t({
                    en: "Put your teaching in front of learners already working on their French. Show who your offer is for, what it includes and how you teach.",
                    fr: "Présentez votre enseignement à des apprenants qui travaillent déjà leur français. Montrez pour qui est votre offre, ce qu’elle comprend et comment vous enseignez.",
                  })}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* what you can list */}
        <section className="mx-auto max-w-6xl px-5 pb-10">
          <h2 className="font-display text-[1.7rem] font-bold text-ink">{t({ en: "What can you list?", fr: "Que pouvez-vous proposer ?" })}</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {offers.map((o) => (
              <div key={o.title} className="rounded-[26px] border border-navy/[0.07] bg-white p-6">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-light text-ink-900">
                  <o.icon size={21} aria-hidden />
                </span>
                <p className="mt-3 text-[17px] font-bold text-navy">{o.title}</p>
                <p className="mt-1 text-[14px] text-slate-ink">{o.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-[26px] bg-ink-900 p-6 text-white md:col-span-2">
              <p className="flex items-center gap-2 text-[17px] font-bold">
                <MessagesSquare size={19} aria-hidden /> {t({ en: "Everything in one place", fr: "Tout au même endroit" })}
              </p>
              <p className="mt-2 text-[14.5px] text-white/80">
                {t({
                  en: "Your private instructor dashboard shows who reached out. Chat with learners, schedule live Google Meet sessions and share notes, all inside Parlé 7, where both sides are protected.",
                  fr: "Votre tableau de bord privé montre qui vous a contacté. Discutez avec les apprenants, planifiez des séances Google Meet et partagez des notes, le tout dans Parlé 7, où chacun est protégé.",
                })}
              </p>
            </div>
            <div className="rounded-[26px] border border-navy/[0.07] bg-white p-6">
              <p className="text-[13px] font-bold text-slate-ink">{t({ en: "What does it cost?", fr: "Combien ça coûte ?" })}</p>
              <p className="mt-2 text-[14.5px] text-navy">
                {t({
                  en: "Applying is free. If you’re approved, you’ll see the full listing terms and any fees before you choose to go live. Nothing is charged for applying.",
                  fr: "Postuler est gratuit. Si vous êtes accepté, vous verrez toutes les conditions et les éventuels frais avant de choisir de vous mettre en ligne. Rien n’est facturé pour postuler.",
                })}
              </p>
            </div>
          </div>
        </section>

        {/* who + how */}
        <section className="mx-auto max-w-6xl px-5 pb-10">
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-[26px] bg-light p-6">
              <h2 className="text-[17px] font-bold text-navy">{t({ en: "Who should apply?", fr: "Qui peut postuler ?" })}</h2>
              <p className="mt-2 text-[14.5px] text-navy">
                {t({
                  en: "Apply if you teach French and can show us your qualifications or teaching experience. Tell us who you teach and share an example of what you’d like to offer. We review your background and proposed offer before approving a listing.",
                  fr: "Postulez si vous enseignez le français et pouvez montrer vos diplômes ou votre expérience. Dites-nous à qui vous enseignez et donnez un exemple de ce que vous aimeriez proposer. Nous examinons votre parcours et votre offre avant d’approuver un profil.",
                })}
              </p>
            </div>
            <div className="rounded-[26px] border border-navy/[0.07] bg-white p-6 lg:col-span-2">
              <h2 className="text-[17px] font-bold text-navy">{t({ en: "How it works", fr: "Comment ça marche" })}</h2>
              <ol className="mt-3 grid gap-3 sm:grid-cols-2">
                {steps.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-900 text-[14px] font-bold text-white">{i + 1}</span>
                    <span>
                      <span className="block text-[15px] font-bold text-navy">{s.t}</span>
                      <span className="block text-[13.5px] text-slate-ink">{s.b}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-5 pb-12">
          <h2 className="font-display text-[1.7rem] font-bold text-ink">{t({ en: "Frequently asked questions", fr: "Questions fréquentes" })}</h2>
          <div className="mt-4 divide-y divide-navy/[0.07] rounded-[22px] border border-navy/[0.07]">
            {faq.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15.5px] font-bold text-navy">
                  {f.q} <ChevronDown size={18} className="shrink-0 transition group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-2 text-[14.5px] text-slate-ink">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-6 text-center">
            <button type="button" onClick={toForm} className="inline-flex h-12 items-center rounded-full bg-maple-400 px-7 text-[15.5px] font-bold text-white hover:bg-maple">
              {t({ en: "Apply to list on Parlé 7", fr: "Postuler sur Parlé 7" })}
            </button>
          </div>
        </section>

        <ApplicationForm headingRef={formRef} />
      </main>
      <Footer />
    </div>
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
