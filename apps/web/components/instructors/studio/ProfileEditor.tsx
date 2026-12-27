"use client";

/**
 * Teachers edit their own profile here, one part at a time, see it as learners will, and send it to the team, who check a new profile before it goes live. Saving on a live profile
 * goes live at once and the team is told what changed. Contact details can't be saved: the message says where they are.
 */
import { kept } from "./session";
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, Eye, Loader2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { zoneCity } from "@/lib/instructors/intro";
import { HOSTING_CENTS, money } from "@/lib/instructors/money";
import { teacher } from "@/lib/instructors/portal-client";
import { asAdvisor, isAdvisor, EXAM_OPTIONS, LANGUAGE_OPTIONS, LEVEL_OPTIONS, REASON_TEXT, SPECIALTY_OPTIONS, type InstructorProfile } from "@/lib/instructors/shared";
import { FIELD, LIMITS, missingFor, problemsIn, tidy, type Problem, type TeacherField, type TeacherProfile, type TeacherStudio } from "@/lib/instructors/teacher";
import { InstructorPhoto } from "../bits";
import { loadPortraitTools, photoHelp } from "@/lib/instructors/portrait";
import { ProfileView } from "../ProfileView";
import { Sheet } from "../SessionCard";
import { AgreementSheet } from "./AgreementSheet";
import { area, Chips, Field, GalleryField, HoursField, line, Rows, ServicesField, TextCards } from "./fields";

type Part = "you" | "about" | "services" | "hours" | "experience" | "reviews" | "pictures" | "sections";
const PARTS: { id: Part; en: string; fr: string; fields: TeacherField[] }[] = [
  { id: "you", en: "You", fr: "Vous", fields: ["name", "photo_path", "headline", "country", "city", "timezone", "languages", "years_teaching", "learners_taught"] },
  { id: "about", en: "About", fr: "À propos", fields: ["bio", "teaching_style", "intro_video_url", "highlights"] },
  { id: "services", en: "Services and prices", fr: "Services et prix", fields: ["services"] },
  { id: "hours", en: "Availability", fr: "Disponibilités", fields: ["hours", "availability"] },
  { id: "experience", en: "Experience", fr: "Expérience", fields: ["qualifications", "specialties", "exams", "levels", "formats"] },
  { id: "reviews", en: "Results and reviews", fr: "Résultats et avis", fields: ["results", "shared_reviews", "students_agreed"] },
  { id: "pictures", en: "Pictures", fr: "Images", fields: ["gallery"] },
  { id: "sections", en: "Your own sections", fr: "Vos sections", fields: ["sections"] },
];
const partOf = (f: TeacherField) => PARTS.find((p) => p.fields.includes(f))!.id;

function useWords() {
  const { t } = useI18n();
  return (p: Problem) => {
    const where = p.item ? `“${p.item}”` : t(FIELD[p.field]);
    switch (p.why) {
      case "contact":
        return t({ en: `Take out the ${(p.reasons ?? []).map((r) => t(REASON_TEXT[r])).join(", ")} in ${where}. Learners reach you through Parlé 7.`, fr: `Retirez les coordonnées (${(p.reasons ?? []).map((r) => t(REASON_TEXT[r])).join(", ")}) dans ${where}. Les apprenants vous écrivent sur Parlé 7.` });
      case "video":
        return t({ en: "Use a YouTube or Vimeo link for your video.", fr: "Utilisez un lien YouTube ou Vimeo pour votre vidéo." });
      case "price":
        return t({ en: `Give ${where} a price from $5 to $3,000.`, fr: `Donnez à ${where} un prix de 5 $ à 3 000 $.` });
      case "minutes":
        return t({ en: `Say how long a session of ${where} lasts (15 minutes or more).`, fr: `Indiquez la durée d’une séance de ${where} (15 minutes ou plus).` });
      case "kind":
        return t({ en: `Say what kind of service ${where} is.`, fr: `Précisez le type de service de ${where}.` });
      case "agreed":
        return t({ en: "Tick the box to confirm your students agreed.", fr: "Cochez la case pour confirmer l’accord de vos élèves." });
      default:
        return p.field === "services" ? t({ en: "Give every service a name.", fr: "Donnez un nom à chaque service." }) : t({ en: `Fill in: ${t(FIELD[p.field])}.`, fr: `À remplir : ${t(FIELD[p.field])}.` });
    }
  };
}

export function ProfileEditor({ k, s, pct, reload, onDirty }: { k: string; s: TeacherStudio; pct: number; reload: () => Promise<void>; onDirty: (d: boolean) => void }) {
  const { t, locale } = useI18n();
  const api = teacher!;
  const words = useWords();
  const [d, setD] = useState<TeacherProfile>(s.profile);
  const [base, setBase] = useState(() => JSON.stringify(s.profile));
  const [part, setPart] = useState<Part>("you");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<null | "save" | "publish" | "hide">(null);
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<InstructorProfile | null>(null);
  const [sheet, setSheet] = useState<null | "sign" | "done" | "sent" | "hide">(null);
  const top = useRef<HTMLDivElement>(null);
  const live = s.status === "live";
  const fresh = s.status === "draft"; // never approved yet: the team checks it first
  const waiting = fresh && !!s.review.at;
  const asked = fresh && !waiting ? s.review.note : null;
  const dirty = JSON.stringify(d) !== base;
  const problems = useMemo(() => problemsIn(d), [d]);
  const missing = useMemo(() => missingFor(tidy(d)), [d]);
  // contact details are shown at once; half-typed prices and names only after trying to save
  const seen = tried ? problems : problems.filter((p) => p.why === "contact" || p.why === "video");
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [dirty, onDirty]);

  const set = <F extends TeacherField>(f: F, v: TeacherProfile[F]) => {
    setD((x) => ({ ...x, [f]: v }));
    setNote(null);
  };
  const open = (p: Part) => {
    setPart(p);
    document.querySelector(`[data-testid=part-${p}]`)?.scrollIntoView({ block: "nearest", inline: "center" });
    if (innerWidth < 1024) top.current?.scrollIntoView({ block: "start" });
  };
  const fits = () => {
    setTried(true);
    if (problems.length) {
      open(partOf(problems[0].field));
      setNote({ bad: true, text: words(problems[0]) });
      return false;
    }
    return true;
  };
  const save = async (): Promise<boolean> => {
    if (!fits()) return false;
    if ((live || waiting) && missing.length) {
      open(partOf(missing[0]));
      setNote({ bad: true, text: t({ en: `Your profile needs this: ${t(FIELD[missing[0]])}.`, fr: `Votre profil en a besoin : ${t(FIELD[missing[0]])}.` }) });
      return false;
    }
    if (!dirty) return true;
    setBusy("save");
    try {
      await api.save(k, d);
      const clean = tidy(d);
      setD(clean);
      setBase(JSON.stringify(clean));
      setTried(false);
      setNote({ text: live ? t({ en: "Saved. Learners see it now.", fr: "Enregistré. Les apprenants le voient." }) : waiting ? t({ en: "Saved. The team will check this version.", fr: "Enregistré. L’équipe vérifiera cette version." }) : t({ en: "Saved", fr: "Enregistré" }) });
      await reload();
      return true;
    } catch (e) {
      setNote({ bad: true, text: (e as Error).message === "storage_full" ? t({ en: "The pictures are too big for this test browser. Remove one and save again.", fr: "Les images sont trop lourdes pour ce navigateur de test. Retirez-en une et enregistrez à nouveau." }) : t({ en: "Not saved. Check your connection and try again.", fr: "Non enregistré. Vérifiez votre connexion et réessayez." }) });
      return false;
    } finally {
      setBusy(null);
    }
  };
  const publish = async (signed = false) => {
    if (missing.length) {
      setPreview(null);
      open(partOf(missing[0]));
      return setNote({ bad: true, text: t({ en: `Before you send it: ${missing.map((f) => t(FIELD[f]).toLowerCase()).join(", ")}.`, fr: `Avant de l’envoyer : ${missing.map((f) => t(FIELD[f]).toLowerCase()).join(", ")}.` }) });
    }
    if (!(await save())) return setPreview(null);
    if (s.must_sign && !signed) return setSheet("sign");
    setBusy("publish");
    try {
      await api.publish(k);
      await reload();
      setPreview(null);
      setNote(null);
      setSheet(fresh ? "sent" : "done");
    } catch {
      setSheet(null);
      setNote({ bad: true, text: t({ en: "Not sent. Try again, or write to us in the Parlé 7 team tab.", fr: "Non envoyé. Réessayez, ou écrivez-nous dans l’onglet Équipe Parlé 7." }) });
    } finally {
      setBusy(null);
    }
  };
  const look = async () => {
    if (fits()) setPreview(await api.preview(k, d));
  };

  const steps: { ok: boolean; text: string; go: () => void }[] = [
    ...(["photo_path", "headline", "bio", "years_teaching", "services"] as const).map((f) => ({ ok: !missing.includes(f), text: f === "services" ? t({ en: "One service with a price", fr: "Un service avec un prix" }) : f === "bio" ? t({ en: "A few lines about you", fr: "Quelques lignes sur vous" }) : t(FIELD[f]), go: () => open(partOf(f)) })),
    { ok: !s.must_sign, text: t({ en: "Agreement signed", fr: "Entente signée" }), go: () => setSheet("sign") },
  ];
  const ready = steps.every((x) => x.ok);
  const sendLabel = !fresh ? t({ en: "Show my profile again", fr: "Afficher à nouveau mon profil" }) : asked ? t({ en: "Send it again", fr: "Renvoyer mon profil" }) : t({ en: "Send for approval", fr: "Envoyer pour approbation" });
  const waitTitle = t({ en: "We’re checking your profile", fr: "Nous vérifions votre profil" });
  const waitText = t({ en: "Learners will see it as soon as we approve it. We’ll e-mail you either way. You can still change anything: we always read the latest version.", fr: "Les apprenants le verront dès que nous l’aurons approuvé. Nous vous écrirons dans tous les cas. Vous pouvez encore tout modifier : nous lisons toujours la dernière version." });
  const publishBtn = (
    <button type="button" onClick={() => void publish()} disabled={!!busy || s.held} className="grid h-13 w-full place-items-center rounded-full bg-maple text-[16px] font-bold text-white transition hover:bg-[#b00f17] active:scale-[0.99] disabled:opacity-45" data-testid="teach-publish">
      {busy === "publish" ? <Loader2 size={18} className="animate-spin" /> : sendLabel}
    </button>
  );

  if (preview)
    return (
      <div data-testid="preview">
        <div className="sticky top-16 z-20 -mx-4 mb-4 flex flex-wrap items-center gap-3 bg-ink-900 px-4 py-3 text-white sm:-mx-6 sm:px-6">
          <p className="min-w-0 flex-1 basis-48 text-[15px] font-semibold">{live ? t({ en: "This is exactly what learners see.", fr: "Voici exactement ce que voient les apprenants." }) : t({ en: "This is exactly what learners will see.", fr: "Voici exactement ce que verront les apprenants." })}</p>
          <button type="button" onClick={() => setPreview(null)} className="h-11 rounded-full bg-white/15 px-5 text-[15px] font-bold">{t({ en: "Keep editing", fr: "Continuer" })}</button>
          {!live && !waiting && <button type="button" onClick={() => void publish()} disabled={!!busy || s.held} className="h-11 rounded-full bg-maple px-6 text-[15px] font-bold disabled:opacity-45" data-testid="preview-publish">{sendLabel}</button>}
          {(live || waiting) && dirty && <button type="button" onClick={async () => (await save()) && setPreview(null)} disabled={!!busy} className="h-11 rounded-full bg-maple px-6 text-[15px] font-bold">{t({ en: "Save changes", fr: "Enregistrer" })}</button>}
        </div>
        <ProfileView p={preview} reload={() => {}} preview />
        {sheet === "sign" && <AgreementSheet again={!!s.signature} onClose={() => setSheet(null)} onSign={async (n) => { await api.sign(k, n); await reload(); await publish(true); }} />}
      </div>
    );

  const here = seen.filter((p) => partOf(p.field) === part);
  const card = "rounded-[32px] bg-white p-5 sm:p-8";
  return (
    <div ref={top} className="scroll-mt-20 pb-28" data-testid="profile-editor">
      {asked && (
        <section className="mb-4 rounded-[28px] bg-ink-900 p-5 text-white sm:p-7" data-testid="asked">
          <h2 className="text-[20px] font-bold">{t({ en: "Please change this, then send it again", fr: "Merci de modifier ceci, puis de renvoyer votre profil" })}</h2>
          <p className="mt-2 max-w-[70ch] whitespace-pre-wrap break-words text-[16.5px] leading-relaxed">{asked}</p>
          <p className="mt-3 text-[14.5px] text-white/80">{t({ en: "From the Parlé 7 team. Something unclear? Ask us in the Parlé 7 team tab.", fr: "De la part de l’équipe Parlé 7. Une question ? Écrivez-nous dans l’onglet Équipe Parlé 7." })}</p>
        </section>
      )}
      {waiting && (
        <section className="mb-4 rounded-[28px] bg-white p-5 sm:p-7 lg:hidden">
          <h2 className="text-[19px] font-bold">{waitTitle}</h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-ink">{waitText}</p>
        </section>
      )}
      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_280px] lg:items-start">
        <nav aria-label={t({ en: "Parts of your profile", fr: "Parties de votre profil" })} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:px-0">
          {PARTS.map((p) => {
            const bad = seen.some((x) => partOf(x.field) === p.id);
            const need = missing.some((f) => partOf(f) === p.id);
            return (
              <button key={p.id} type="button" onClick={() => open(p.id)} aria-current={part === p.id ? "step" : undefined} className={cn("flex h-11 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-full px-5 text-left text-[15px] font-bold transition", part === p.id ? "bg-ink-900 text-white" : "bg-white text-navy hover:bg-navy/[0.05] lg:bg-transparent")} data-testid={`part-${p.id}`}>
                {locale === "fr" ? p.fr : p.en}
                {(bad || need) && <span className="h-2 w-2 rounded-full bg-maple-400" role="img" aria-label={t({ en: "Something to fill in", fr: "À compléter" })} />}
              </button>
            );
          })}
        </nav>

        <section className={cn(card, "min-w-0")}>
          {here.length > 0 && (
            <div className="mb-6 space-y-1 rounded-2xl bg-maple/[0.07] p-4 text-[14.5px] font-semibold text-maple" role="alert" data-testid="problems">
              {here.map((p, i) => <p key={i}>{words(p)}</p>)}
            </div>
          )}
          {part === "you" && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Photo name={d.name} path={d.photo_path} onChange={(x) => set("photo_path", x)} />
              <Field label={t({ en: "Name learners see", fr: "Nom affiché" })} className="sm:col-span-2"><input value={d.name} onChange={(e) => set("name", e.target.value.slice(0, 80))} className={line} /></Field>
              <Field label={t({ en: "Headline", fr: "Titre" })} hint={t({ en: "One line: who you help and with what.", fr: "Une ligne : qui vous aidez, et à quoi." })} className="sm:col-span-2">
                <input value={d.headline ?? ""} onChange={(e) => set("headline", e.target.value.slice(0, 140))} placeholder={t({ en: "e.g. TEF speaking coach for busy adults", fr: "ex. Coach TEF oral pour adultes pressés" })} className={line} data-testid="e-headline" />
              </Field>
              <label className="flex items-center gap-3 text-[15px] font-semibold text-navy sm:col-span-2">
                <input type="checkbox" checked={isAdvisor(d)} onChange={(e) => { const x = asAdvisor(e.target.checked, d.formats); set("formats", x.formats); set("years_teaching", x.years_teaching); }} className="h-5 w-5 shrink-0 accent-[#002654]" data-testid="e-advisor" />
                {t({ en: "I give exam advice, I don’t teach French", fr: "Je donne des conseils pour l’examen, je n’enseigne pas le français" })}
              </label>
              {!isAdvisor(d) && <Field label={t({ en: "Years teaching", fr: "Années d’enseignement" })}><Whole v={d.years_teaching} max={60} on={(x) => set("years_teaching", x)} tid="e-years" /></Field>}
              <Field label={isAdvisor(d) ? t({ en: "People helped, about", fr: "Personnes aidées, environ" }) : t({ en: "Learners taught, about", fr: "Apprenants formés, environ" })}><Whole v={d.learners_taught} max={100000} on={(x) => set("learners_taught", x)} /></Field>
              <Field label={t({ en: "City", fr: "Ville" })}><input value={d.city ?? ""} onChange={(e) => set("city", e.target.value.slice(0, 80))} className={line} /></Field>
              <Field label={t({ en: "Country", fr: "Pays" })}><input value={d.country ?? ""} onChange={(e) => set("country", e.target.value.slice(0, 80))} className={line} /></Field>
              <div className="sm:col-span-2"><Chips label={t({ en: "Languages you speak", fr: "Langues parlées" })} options={LANGUAGE_OPTIONS} value={d.languages} onChange={(v) => set("languages", v)} /></div>
            </div>
          )}
          {part === "about" && (
            <div className="grid gap-6">
              <Field label={t({ en: "About you", fr: "À propos de vous" })} hint={t({ en: "Your story, your experience, who you teach best. Sixty characters at least.", fr: "Votre parcours, votre expérience, vos élèves. Soixante caractères au moins." })}><textarea value={d.bio ?? ""} onChange={(e) => set("bio", e.target.value.slice(0, 4000))} rows={8} className={area} data-testid="e-bio" /></Field>
              <Field label={t({ en: "How you teach", fr: "Votre façon d’enseigner" })} hint={t({ en: "What a session with you looks like.", fr: "À quoi ressemble une séance avec vous." })}><textarea value={d.teaching_style ?? ""} onChange={(e) => set("teaching_style", e.target.value.slice(0, 2000))} rows={5} className={area} /></Field>
              <Field label={t({ en: "Introduction video (optional)", fr: "Vidéo de présentation (facultatif)" })} hint={t({ en: "A YouTube or Vimeo link.", fr: "Un lien YouTube ou Vimeo." })}><input value={d.intro_video_url ?? ""} onChange={(e) => set("intro_video_url", e.target.value.trim())} inputMode="url" placeholder="https://youtube.com/watch?v=…" className={line} /></Field>
              <Rows label={t({ en: "Highlights", fr: "Points forts" })} hint={t({ en: "Short facts that stand out. True ones only.", fr: "Des faits courts qui comptent. Uniquement vrais." })} rows={d.highlights.map((h) => [h])} holders={[t({ en: "e.g. Former TEF examiner", fr: "ex. Ancienne examinatrice TEF" })]} max={LIMITS.highlights} onChange={(r) => set("highlights", r.map((x) => x[0]))} />
            </div>
          )}
          {part === "services" && (
            <>
              <p className="mb-5 max-w-[60ch] text-[15.5px] leading-relaxed">{t({ en: "Learners pay on your profile, then plan the sessions with you here. Your price on Parlé 7 must not be higher than anywhere else you teach.", fr: "Les apprenants paient sur votre profil, puis planifient les séances avec vous ici. Votre prix sur Parlé 7 ne doit pas dépasser vos prix ailleurs." })}</p>
              <ServicesField value={d.services} onChange={(v) => set("services", v)} pct={pct} />
            </>
          )}
          {part === "hours" && (
            <div className="grid gap-6">
              <div>
                <p className="mb-2 max-w-[60ch] text-[15.5px] leading-relaxed">{t({ en: "Learners can ask for a free 15-minute demo inside these hours. They see the times on their own clock.", fr: "Les apprenants peuvent demander une démo gratuite de 15 minutes dans ces heures. Ils voient les heures à leur fuseau." })}</p>
                <Zone v={d.timezone} on={(z) => set("timezone", z)} />
              </div>
              <HoursField value={d.hours} onChange={(v) => set("hours", v)} />
              <Field label={t({ en: "Anything to add?", fr: "Une précision ?" })}><input value={d.availability ?? ""} onChange={(e) => set("availability", e.target.value.slice(0, 600))} placeholder={t({ en: "e.g. Away the last week of August", fr: "ex. Absente la dernière semaine d’août" })} className={line} /></Field>
            </div>
          )}
          {part === "experience" && (
            <div className="grid gap-7">
              <Rows label={t({ en: "Diplomas and certificates", fr: "Diplômes et certificats" })} rows={d.qualifications.map((q) => [q.title, q.issuer ?? "", q.year ?? ""])} holders={[t({ en: "e.g. DAEFLE", fr: "ex. DAEFLE" }), t({ en: "From (school)", fr: "Établissement" }), t({ en: "Year", fr: "Année" })]} max={LIMITS.qualifications} onChange={(r) => set("qualifications", r.map(([title, issuer, year]) => ({ title, issuer, year })))} />
              <Chips label={t({ en: "What you teach", fr: "Ce que vous enseignez" })} options={SPECIALTY_OPTIONS} value={d.specialties} onChange={(v) => set("specialties", v)} />
              <Chips label={t({ en: "Exams", fr: "Examens" })} options={EXAM_OPTIONS} value={d.exams} onChange={(v) => set("exams", v)} />
              <Chips label={t({ en: "Levels", fr: "Niveaux" })} options={LEVEL_OPTIONS} value={d.levels} onChange={(v) => set("levels", v)} custom={false} />
            </div>
          )}
          {part === "reviews" && (
            <div className="grid gap-8">
              <Rows label={t({ en: "Your students’ results", fr: "Résultats de vos élèves" })} hint={t({ en: "Real numbers only. No promises about scores or immigration.", fr: "Uniquement de vrais chiffres. Aucune promesse de score ou d’immigration." })} rows={d.results.map((r) => [r.label, r.detail ?? ""])} holders={[t({ en: "e.g. 14 learners reached NCLC 7", fr: "ex. 14 apprenants ont atteint le NCLC 7" }), t({ en: "e.g. TEF Canada, 2025", fr: "ex. TEF Canada, 2025" })]} max={LIMITS.results} onChange={(r) => set("results", r.map(([label, detail]) => ({ label, detail })))} />
              <div>
                <p className="text-[14.5px] font-bold">{t({ en: "Reviews from students you taught before", fr: "Avis d’élèves formés avant Parlé 7" })}</p>
                <p className="mb-3 max-w-[60ch] text-[13.5px] leading-snug text-slate-ink">{t({ en: "Learners see them marked “Shared by the instructor”, without stars. Star ratings come from sessions given on Parlé 7.", fr: "Les apprenants les voient avec la mention « Partagé par le professeur », sans étoiles. Les étoiles viennent des séances données sur Parlé 7." })}</p>
                <TextCards k="name" value={d.shared_reviews} onChange={(v) => set("shared_reviews", v)} max={LIMITS.shared_reviews} holders={[t({ en: "First name", fr: "Prénom" }), t({ en: "What they wrote", fr: "Ce qu’il ou elle a écrit" })]} add={t({ en: "Add a review", fr: "Ajouter un avis" })} tid="add-review" />
              </div>
              {(d.results.length > 0 || d.shared_reviews.length > 0) && (
                <label className="flex items-start gap-3 rounded-2xl bg-light p-4 text-[15.5px] font-semibold leading-snug">
                  <input type="checkbox" checked={d.students_agreed} onChange={(e) => set("students_agreed", e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#002654]" data-testid="students-agreed" />
                  {t({ en: "These are true, and my students agreed that I share them.", fr: "Tout est vrai, et mes élèves ont accepté que je les partage." })}
                </label>
              )}
            </div>
          )}
          {part === "pictures" && (
            <>
              <p className="mb-5 max-w-[60ch] text-[15.5px] leading-relaxed">{t({ en: `Your class, your material, a certificate: up to ${LIMITS.gallery} pictures. Ask before showing other people, and hide their results.`, fr: `Votre classe, votre matériel, un certificat : jusqu’à ${LIMITS.gallery} images. Demandez avant de montrer d’autres personnes, et masquez leurs résultats.` })}</p>
              <GalleryField value={d.gallery} onChange={(v) => set("gallery", v)} upload={(f) => api.upload(k, "gallery", f)} />
            </>
          )}
          {part === "sections" && (
            <>
              <p className="mb-5 max-w-[60ch] text-[15.5px] leading-relaxed">{t({ en: "Anything special to say? Give it a title and write it here: your method, a success story, questions people ask you.", fr: "Quelque chose de particulier à dire ? Donnez-lui un titre : votre méthode, une réussite, les questions qu’on vous pose." })}</p>
              <TextCards k="title" value={d.sections} onChange={(v) => set("sections", v)} max={LIMITS.sections} holders={[t({ en: "Title", fr: "Titre" }), t({ en: "Your text", fr: "Votre texte" })]} add={t({ en: "Add a section", fr: "Ajouter une section" })} tid="add-section" />
            </>
          )}
        </section>

        <aside className="rounded-[32px] bg-white p-5 sm:p-6 lg:sticky lg:top-24" data-testid="publish-card">
          {s.held ? (
            <>
              <h2 className="text-[20px] font-bold">{t({ en: "Paused by Parlé 7", fr: "En pause par Parlé 7" })}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{t({ en: "Learners can’t see your profile. We’ll contact you, or write to us in the Parlé 7 team tab.", fr: "Les apprenants ne voient pas votre profil. Nous vous contacterons, ou écrivez-nous dans l’onglet Équipe Parlé 7." })}</p>
            </>
          ) : waiting ? (
            <div data-testid="waiting">
              <h2 className="text-[20px] font-bold">{waitTitle}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{waitText}</p>
            </div>
          ) : live ? (
            <>
              <h2 className="text-[20px] font-bold">{t({ en: "Your profile is live", fr: "Votre profil est en ligne" })}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{t({ en: "Changes show as soon as you save them.", fr: "Vos changements s’affichent dès l’enregistrement." })}</p>
              <a href={`/app/instructors/${s.slug}`} target="_blank" rel="noreferrer" className="mt-4 grid h-12 place-items-center rounded-full bg-light text-[15px] font-bold">{t({ en: "Open it", fr: "L’ouvrir" })}</a>
              <button type="button" onClick={() => setSheet("hide")} className="mt-2 h-11 w-full text-[14.5px] font-bold text-slate-ink underline underline-offset-4" data-testid="teach-hide">{t({ en: "Hide my profile for a while", fr: "Masquer mon profil un moment" })}</button>
            </>
          ) : (
            <>
              <h2 className="text-[20px] font-bold">{s.status === "paused" ? t({ en: "Your profile is hidden", fr: "Votre profil est masqué" }) : ready ? t({ en: "Ready to send", fr: "Prêt à envoyer" }) : t({ en: "Before you send it", fr: "Avant de l’envoyer" })}</h2>
              <ul className="mt-3 space-y-0.5">
                {steps.map((x) => (
                  <li key={x.text}>
                    <button type="button" onClick={x.go} className="flex min-h-11 w-full items-center gap-3 text-left text-[15.5px] font-semibold">
                      <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full", x.ok ? "bg-[#0b7a5a] text-white" : "border-2 border-navy/25")} aria-hidden>{x.ok && <Check size={14} strokeWidth={3} />}</span>
                      <span className={x.ok ? "text-slate-ink" : ""}>{x.text}<span className="sr-only">{x.ok ? t({ en: ", done", fr: ", fait" }) : t({ en: ", to do", fr: ", à faire" })}</span></span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-4">{publishBtn}</div>
              {fresh && (
                <p className="mt-3 text-[13.5px] leading-relaxed text-slate-ink">
                  {t({ en: "We check every new profile before learners see it.", fr: "Nous vérifions chaque nouveau profil avant de le montrer aux apprenants." })}{" "}
                  {s.founding_left > 0
                    ? t({ en: `The first five instructors never pay the monthly fee. ${s.founding_left} ${s.founding_left === 1 ? "place is" : "places are"} left.`, fr: `Les cinq premiers professeurs ne paient jamais les frais mensuels. Il reste ${s.founding_left} ${s.founding_left === 1 ? "place" : "places"}.` })
                    : t({ en: `Your first month is free, then ${money(HOSTING_CENTS, locale)} a month.`, fr: `Le premier mois est gratuit, puis ${money(HOSTING_CENTS, locale)} par mois.` })}{" "}
                  {t({ en: `Parlé 7 keeps ${pct}% of each sale.`, fr: `Parlé 7 garde ${pct} % de chaque vente.` })}
                </p>
              )}
            </>
          )}
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy/[0.08] bg-white px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <p className={cn("min-w-0 flex-1 basis-full text-[14.5px] font-semibold sm:basis-0", note?.bad ? "text-maple" : "text-slate-ink")} role="status" data-testid="editor-note">{note?.text ?? (dirty ? t({ en: "Not saved yet", fr: "Pas encore enregistré" }) : "")}</p>
          <button type="button" onClick={() => void look()} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-light px-6 text-[15px] font-bold sm:flex-none" data-testid="teach-preview"><Eye size={18} aria-hidden /> {t({ en: "Preview", fr: "Aperçu" })}</button>
          <button type="button" onClick={() => void save()} disabled={!!busy || !dirty} className="grid h-12 flex-1 place-items-center rounded-full bg-ink-900 px-7 text-[15px] font-bold text-white disabled:opacity-40 sm:flex-none" data-testid="teach-save">
            {busy === "save" ? <Loader2 size={18} className="animate-spin" /> : live ? t({ en: "Save changes", fr: "Enregistrer" }) : t({ en: "Save", fr: "Enregistrer" })}
          </button>
        </div>
      </div>

      {sheet === "sign" && <AgreementSheet again={!!s.signature} onClose={() => setSheet(null)} onSign={async (n) => { await api.sign(k, n); await reload(); if (missing.length || dirty) setSheet(null); else await publish(true); }} />}
      {sheet === "sent" && (
        <Sheet title={t({ en: "Sent to the Parlé 7 team", fr: "Envoyé à l’équipe Parlé 7" })} onClose={() => setSheet(null)}>
          <div data-testid="sent">
            <p className="mt-3 text-[16px] leading-relaxed">{t({ en: "Thank you. We read every new profile before learners see it. You’ll get an e-mail when yours is live, or if there is something to change.", fr: "Merci. Nous lisons chaque nouveau profil avant de le montrer aux apprenants. Vous recevrez un courriel dès que le vôtre est en ligne, ou s’il y a quelque chose à modifier." })}</p>
            <button type="button" onClick={() => setSheet(null)} className="mt-6 grid h-13 w-full place-items-center rounded-full bg-maple text-[16px] font-bold text-white">{t({ en: "Back to my profile", fr: "Revenir à mon profil" })}</button>
          </div>
        </Sheet>
      )}
      {sheet === "done" && (
        <Sheet title={t({ en: "You’re live on Parlé 7", fr: "Vous êtes en ligne sur Parlé 7" })} onClose={() => setSheet(null)}>
          <div data-testid="published">
            <p className="mt-3 text-[16px] leading-relaxed">{t({ en: "Every learner can find you now, with your services and prices. We’ll e-mail you when someone writes or pays.", fr: "Tous les apprenants peuvent maintenant vous trouver, avec vos services et vos prix. Nous vous écrirons dès que quelqu’un vous contacte ou paie." })}</p>
            <a href={`/app/instructors/${s.slug}`} target="_blank" rel="noreferrer" className="mt-6 grid h-13 place-items-center rounded-full bg-maple text-[16px] font-bold text-white">{t({ en: "See my profile", fr: "Voir mon profil" })}</a>
          </div>
        </Sheet>
      )}
      {sheet === "hide" && (
        <Sheet title={t({ en: "Hide your profile?", fr: "Masquer votre profil ?" })} onClose={() => setSheet(null)}>
          <p className="mt-3 text-[16px] leading-relaxed">{t({ en: "New learners won’t find you. Your current learners can still write to you, and planned sessions stay planned. You can show it again whenever you like.", fr: "Les nouveaux apprenants ne vous trouveront plus. Vos apprenants actuels peuvent toujours vous écrire, et les séances prévues restent prévues. Vous pouvez le réafficher quand vous voulez." })}</p>
          <button type="button" disabled={!!busy} onClick={async () => { setBusy("hide"); await api.hide(k).catch(() => {}); await reload(); setBusy(null); setSheet(null); }} className="mt-6 grid h-13 w-full place-items-center rounded-full bg-ink-900 text-[16px] font-bold text-white" data-testid="teach-hide-yes">{t({ en: "Hide my profile", fr: "Masquer mon profil" })}</button>
        </Sheet>
      )}
    </div>
  );
}

function Whole({ v, max, on, tid }: { v: number | null; max: number; on: (x: number | null) => void; tid?: string }) {
  return <input inputMode="numeric" value={v ?? ""} onChange={(e) => { const x = e.target.value.replace(/\D/g, ""); on(x === "" ? null : Math.min(max, Number(x))); }} className={line} data-testid={tid} />;
}

const ZONES = ["America/Toronto", "America/Halifax", "America/Winnipeg", "America/Edmonton", "America/Vancouver", "America/St_Johns", "Europe/Paris", "Africa/Casablanca", "Africa/Algiers", "Africa/Tunis", "Africa/Dakar", "Asia/Beirut", "Asia/Dubai", "Asia/Kolkata"];
function Zone({ v, on }: { v: string | null; on: (z: string) => void }) {
  const { t } = useI18n();
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const all = [...new Set([v, mine, ...ZONES].filter(Boolean) as string[])];
  useEffect(() => {
    if (!v) on(mine);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Field label={t({ en: "Your time zone", fr: "Votre fuseau horaire" })} className="max-w-xs">
      <select value={v ?? mine} onChange={(e) => on(e.target.value)} className={line}>{all.map((z) => <option key={z} value={z}>{zoneCity(z)}</option>)}</select>
    </Field>
  );
}

function Photo({ name, path, onChange }: { name: string; path: string | null; onChange: (p: string | null) => void }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ en: string; fr: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
      <InstructorPhoto name={name || "?"} path={path} size={132} rounded="rounded-[28px]" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="text-[14.5px] font-bold">{t({ en: "Your photo", fr: "Votre photo" })}</p>
        <p className="text-[13.5px] leading-snug text-slate-ink" role="status">{busy ? t({ en: "Preparing your photo. The first time can take up to a minute.", fr: "On prépare votre photo. La première fois peut prendre jusqu’à une minute." }) : t({ en: "Face a window, look at the camera, head and shoulders visible, nobody else. We add the same blue background for every teacher; your face is never changed.", fr: "Face à une fenêtre, regard vers l’appareil, tête et épaules visibles, sans personne d’autre. Nous mettons le même fond bleu pour tous les professeurs ; votre visage n’est jamais modifié." })}</p>
        <div className="mt-2.5 flex gap-1">
          <button type="button" disabled={busy} onClick={() => { void loadPortraitTools().catch(() => {}); ref.current?.click(); }} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink-900 px-5 text-[14.5px] font-bold text-white">{busy ? <Loader2 size={17} className="animate-spin" /> : <Camera size={17} aria-hidden />} {path ? t({ en: "Change photo", fr: "Changer" }) : t({ en: "Add a photo", fr: "Ajouter une photo" })}</button>
          {path && <button type="button" onClick={() => onChange(null)} aria-label={t({ en: "Remove photo", fr: "Retirer la photo" })} className="grid h-11 w-11 place-items-center rounded-full text-slate-ink hover:bg-light"><X size={18} /></button>}
        </div>
        {err && <p className="mt-2 text-[14px] font-semibold text-maple" role="alert">{t(err)}</p>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden data-testid="photo-file" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setBusy(true);
        setErr(null);
        try { onChange(await teacher.upload(kept() ?? "", "photo", f)); } catch (x) { setErr(photoHelp(x) ?? { en: "The photo didn’t upload. Please try again.", fr: "La photo n’a pas été envoyée. Réessayez." }); }
        setBusy(false);
      }} />
    </div>
  );
}
