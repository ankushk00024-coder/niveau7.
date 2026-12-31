/** New Year price, the $11 reminder, "meet a teacher" and "your next two months are free" (pure, EN/FR). */
import { ADVISOR, roleLabel } from "@/lib/instructors/shared";
import { isPlanId, monthsOf, planId, PLANS, savingOf, SOLD_TERMS, termLabel, tierOf } from "@/lib/billing/catalog";
import type { Block, EmailVars } from "./templates";

export type TeacherCard = {
  slug: string; name: string; headline: string | null; bio: string | null; photo: string | null; years: number | null; taught: number | null;
  qualifications: { title?: string | null; issuer?: string | null; year?: string | null }[]; results: { label?: string | null; detail?: string | null }[];
  highlights: string[]; languages: string[]; exams: string[]; levels: string[]; formats: string[]; demo: boolean;
};

const KEEP = /^(TEF|TCF|DELF|DALF|CLB|NCLC|TEFAQ|PR|IRCC|CIEP|FLE|CEFR|SAT|IELTS)$/;
/** Text teachers typed, made fit for one line: line breaks become commas, SHOUTED words are written normally, a cut sentence ends at a whole word. */
export function tidy(raw: string | null | undefined): string {
  let s = (raw ?? "").split(/\s*\n\s*/).map((x) => x.trim()).filter(Boolean).join(", ").replace(/\s+/g, " ");
  s = s.replace(/\b\p{Lu}{4,}\b/gu, (w) => (KEEP.test(w) ? w : w.toLowerCase())).replace(/(\p{L}{4,})-(\d)/gu, "$1 $2");
  s = s.replace(/^([^,]*(?:credentials|results|scores))\s*,\s*/i, "$1: ").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  if ((raw ?? "").length >= 118 && !/[.!?]$/.test(s)) s = `${s.slice(0, s.lastIndexOf(" "))}…`;
  return s;
}
const join = (...x: (string | null | undefined)[]) => x.map(tidy).filter(Boolean).join(", ").replace(/\.,/g, ",");

export function campaign(kind: "thank_you_again" | "new_year_offer" | "checkout_left" | "teacher_news" | "sorry_gift", v: EmailVars, day: string): Block {
  const fr = v.locale === "fr";
  const tr = (en: string, f: string) => (fr ? f : en);
  const o = v.offer ?? { price: 1500, full: 2900, months: 3 };
  const c = (n: number) => (fr ? `${n / 100} $` : `$${n / 100}`);
  const footer = [
    tr("You’re receiving this because you have a Parlé 7 account. Questions? Write to hello@parle7.com.", "Vous recevez ce courriel parce que vous avez un compte Parlé 7. Une question ? Écrivez à hello@parle7.com."),
    v.address ? `Parlé 7, ${v.address}.` : "",
  ].filter(Boolean).join(" ");
  const rows: [string, string][] = [
    [tr(`First ${o.months} months`, `${o.months} premiers mois`), tr(`${c(o.price)} CAD a month`, `${c(o.price)} CAD par mois`)],
    [tr("After that", "Ensuite"), tr(`${c(o.full)} CAD a month`, `${c(o.full)} CAD par mois`)],
    [tr("Open until", "Jusqu’au"), day],
  ];
  const opens = tr(
    "Premium opens speaking with the AI examiner, pronunciation, reading, unlimited translations and the whole French from zero course, with no daily limits.",
    "Premium ouvre l’oral avec l’examinateur IA, la prononciation, la lecture, les traductions illimitées et tout le cours de français à partir de zéro, sans limite quotidienne.",
  );
  const renews = tr("It renews every month until you cancel. You can cancel any time from Billing.", "Le forfait se renouvelle chaque mois jusqu’à annulation. Vous pouvez l’annuler à tout moment dans Facturation.");
  const cta = { label: tr(`Get Premium for ${c(o.price)}`, `Choisir Premium à ${c(o.price)}`), url: `${v.appUrl}/app/plans?from=offer` };

  if (kind === "checkout_left") {
    const tier = tierOf(v.planId);
    const name = tier === "pro" ? "Pro" : "Premium";
    const low = tier === "premium" && v.offer; // their own lower price, monthly Premium only
    const what = tier === "pro" ? tr("Pro gives you everything in Premium, plus full mock tests timed like the real exam and PDF question packs.", "Pro vous donne tout Premium, plus des examens blancs complets chronométrés comme le vrai et des recueils de questions PDF.") : opens;
    const months = low ? 1 : monthsOf(isPlanId(v.planId) ? v.planId : null);
    return {
      subject: tr(`Your Parlé 7 ${name} plan is not finished yet`, `Votre forfait Parlé 7 ${name} n’est pas encore terminé`),
      preheader: tr("Nothing was charged. Did something stop you?", "Rien n’a été prélevé. Quelque chose vous a arrêté ?"),
      heading: tr("Did something stop you?", "Quelque chose vous a arrêté ?"),
      paras: [
        tr(`You opened the payment page for ${name} but didn’t finish. Nothing was charged.`, `Vous avez ouvert la page de paiement de ${name} sans terminer. Rien n’a été prélevé.`),
        tr("If your card didn’t work or you have a question, just reply to this e-mail. A real person will help you.", "Si votre carte n’a pas fonctionné ou si vous avez une question, répondez simplement à ce courriel. Une vraie personne vous aidera."),
        what,
        ...(low ? [tr("There is no code to type: your lower price is already on your account.", "Aucun code à taper : votre prix réduit est déjà sur votre compte.")] : []),
      ],
      rows: low
        ? rows
        : SOLD_TERMS.map((m): [string, string] => {
            const p = PLANS[planId(tier, m)];
            const save = savingOf(p);
            return [termLabel(m, v.locale), `${c(p.amount)} CAD${save > 0 ? tr(` (save ${c(save)})`, ` (${c(save)} de moins)`) : ""}`];
          }),
      cta: { label: low ? cta.label : tr("Choose my plan", "Choisir mon forfait"), url: `${v.appUrl}/app/plans?from=checkout&months=${months}` },
      note: `${tr("Every plan renews automatically until you cancel. You can cancel any time from Billing.", "Chaque forfait se renouvelle automatiquement jusqu’à annulation. Vous pouvez l’annuler à tout moment dans Facturation.")} ${tr("We send this reminder only once.", "Nous n’envoyons ce rappel qu’une seule fois.")}`,
      footer,
    };
  }

  if (kind === "new_year_offer")
    return {
      subject: tr("Is Canadian PR your New Year’s resolution? A small gift", "La RP canadienne, votre résolution du Nouvel An ? Un petit cadeau"),
      preheader: tr(`Premium for ${c(o.price)} a month for ${o.months} months. Open until ${day}.`, `Premium à ${c(o.price)} par mois pendant ${o.months} mois. Jusqu’au ${day}.`),
      heading: tr("This year, make French your resolution", "Cette année, prenez le français comme résolution"),
      paras: [
        tr(
          "If you want Canadian PR this year, French is one of the best places to put your time. In Express Entry, reaching NCLC 7 in all four skills can add up to 50 points to your score.",
          "Si vous visez la résidence permanente cette année, le français est l’un des meilleurs endroits où mettre votre temps. Dans Entrée express, le NCLC 7 dans les quatre compétences peut ajouter jusqu’à 50 points à votre score.",
        ),
        tr(
          `To help you start, here is a small New Year gift: Parlé 7 Premium for ${c(o.price)} CAD a month for your first ${o.months} months, instead of ${c(o.full)}.`,
          `Pour vous aider à commencer, voici un petit cadeau du Nouvel An : Parlé 7 Premium à ${c(o.price)} CAD par mois pendant vos ${o.months} premiers mois, au lieu de ${c(o.full)}.`,
        ),
        opens,
        tr("There is no code to type: the price is already on your account.", "Aucun code à taper : le prix est déjà sur votre compte."),
      ],
      rows, cta, note: `${tr("Happy New Year from the Parlé 7 team.", "Bonne année de la part de l’équipe Parlé 7.")} ${renews}`, footer,
    };

  if (kind === "thank_you_again")
    return {
      subject: tr(`Your ${c(o.price)} price closes on ${day}`, `Votre prix à ${c(o.price)} se termine le ${day}`),
      preheader: tr("Only our regular learners got it. It is still on your account.", "Réservé à nos apprenants réguliers. Il est toujours sur votre compte."),
      heading: tr(`Your ${c(o.price)} price is still here`, `Votre prix à ${c(o.price)} est toujours là`),
      paras: [
        tr(
          `You practise so regularly that we gave you your own price: Parlé 7 Premium for ${c(o.price)} CAD a month for your first ${o.months} months, instead of ${c(o.full)}. You haven’t used it yet, so here is one reminder before it closes.`,
          `Vous pratiquez si régulièrement que nous vous avons donné votre propre prix : Parlé 7 Premium à ${c(o.price)} CAD par mois pendant vos ${o.months} premiers mois, au lieu de ${c(o.full)}. Vous ne l’avez pas encore utilisé, alors voici un rappel avant la fin.`,
        ),
        tr("Only learners who practise as often as you received it. It isn’t on our website.", "Seuls les apprenants qui pratiquent aussi souvent que vous l’ont reçu. Il n’est pas sur notre site."),
        opens,
        tr("There is no code to type: the price is already on your account.", "Aucun code à taper : le prix est déjà sur votre compte."),
      ],
      rows, cta, note: `${renews} ${tr("This is our last message about this price.", "C’est notre dernier message à propos de ce prix.")}`, footer,
    };

  if (kind === "sorry_gift") {
    const paid = v.how === "payments";
    return {
      subject: tr("We’re sorry. Your next 2 months are on us", "Nous sommes désolés. Vos 2 prochains mois sont offerts"),
      preheader: tr("And one question: what went wrong?", "Et une question : qu’est-ce qui n’allait pas ?"),
      heading: tr("We’re sorry Parlé 7 let you down", "Nous sommes désolés que Parlé 7 vous ait déçu"),
      paras: [
        tr("You gave us a low rating, and we took it seriously. Parlé 7 should have worked better for you.", "Vous nous avez donné une mauvaise note, et nous l’avons prise au sérieux. Parlé 7 aurait dû mieux fonctionner pour vous."),
        paid
          ? tr(`Your next 2 monthly payments are free. You don’t need to do anything: your plan stays on, and normal payments start again on ${day}.`, `Vos 2 prochains paiements mensuels sont gratuits. Vous n’avez rien à faire : votre forfait reste actif, et les paiements normaux reprennent le ${day}.`)
          : tr(`Everything on Parlé 7 is now open to you for free until ${day}. There is nothing to pay and no card to add.`, `Tout Parlé 7 vous est maintenant ouvert gratuitement jusqu’au ${day}. Rien à payer, aucune carte à ajouter.`),
        tr("Could you tell us what the problem was? Reply to this e-mail or use the button. A real person reads every answer, and we will do our best to fix it.", "Pouvez-vous nous dire quel était le problème ? Répondez à ce courriel ou utilisez le bouton. Une vraie personne lit chaque réponse, et nous ferons de notre mieux pour le corriger."),
        tr("We have also been working on speaking: a more reliable microphone, clearer voices and faster corrections.", "Nous avons aussi travaillé sur l’oral : un micro plus fiable, des voix plus claires et des corrections plus rapides."),
      ],
      cta: { label: tr("Tell us what went wrong", "Dites-nous ce qui n’allait pas"), url: `${v.appUrl}/app?review=1` },
      note: tr("The free months are yours whatever you answer, and you don’t have to change your rating.", "Les mois gratuits sont à vous quelle que soit votre réponse, et vous n’avez pas à changer votre note."),
      footer,
    };
  }

  const x = v.teacher!;
  const first = x.name.trim().split(/\s+/)[0];
  const adv = x.formats.includes(ADVISOR);
  const url = `${v.appUrl}/app/instructors/${x.slug}`;
  const list = (title: string, items: string[]) => (items.length ? [`# ${title}`, ...items.map((i) => `• ${i}`)] : []);
  return {
    subject: adv ? tr(`Meet ${first}, your exam advisor on Parlé 7`, `Voici ${first}, pour vous conseiller sur l’examen`) : tr(`Meet ${first}, a French teacher on Parlé 7`, `Voici ${first}, pour vos cours de français sur Parlé 7`),
    preheader: adv ? tr(`Personal advice for TEF and TCF Canada from ${first}.`, `Des conseils personnels de ${first} pour le TEF et le TCF Canada.`) : tr(`${first} can now teach you, one to one or in a small group.`.replace(x.formats.some((f) => /group/i.test(f)) ? "" : ", one to one or in a small group", ""), `${first} peut maintenant vous donner des cours.`),
    heading: adv ? tr(`${first} can now help you plan your exam`, `${first} peut maintenant vous aider à préparer votre examen`) : tr(`${first} can now teach you on Parlé 7`, `${first} peut maintenant vous donner des cours sur Parlé 7`),
    paras: [],
    hero: { name: x.name, line: adv ? (roleLabel({ formats: x.formats, years_teaching: x.years }, fr) ?? "") : tr("French teacher", "Cours de français"), photo: x.photo, url },
    more: [
      ...(x.bio ? [tidy(x.bio)] : []),
      ...list(tr("Qualifications", "Qualifications"), x.qualifications.map((q) => join(q.title, q.issuer, q.year)).filter(Boolean)),
      ...list(tr("Results", "Résultats"), [...x.results.map((r) => tidy(r.label) + (r.detail && !(r.label ?? "").includes(r.detail) ? ` (${tidy(r.detail)})` : "")), ...x.highlights.map(tidy)].filter(Boolean)),
    ],
    rows: [
      ...(!adv && x.years ? ([[tr("Teaching", "Enseignement"), fr ? `${x.years} an${x.years > 1 ? "s" : ""}` : `${x.years} year${x.years > 1 ? "s" : ""}`]] as [string, string][]) : []),
      ...(x.taught ? ([[adv ? tr("Learners helped", "Apprenants aidés") : tr("Learners taught", "Apprenants formés"), String(x.taught)]] as [string, string][]) : []),
      [tr("Exams", "Examens"), x.exams.join(", ")],
      ...(adv || !x.levels.length ? [] : ([[tr("Levels", "Niveaux"), x.levels.length > 1 ? tr(`${x.levels[0]} to ${x.levels.at(-1)}`, `${x.levels[0]} à ${x.levels.at(-1)}`) : x.levels[0]]] as [string, string][])),
      [tr("Speaks", "Parle"), x.languages.map((n) => (fr ? (({ French: "français", English: "anglais", Hindi: "hindi", Punjabi: "pendjabi" }) as Record<string, string>)[n] ?? n : n)).join(", ")],
    ],
    cta: { label: tr(`See ${first}’s profile`, `Voir le profil de ${first}`), url },
    note: adv
      ? tr(`You book a one-to-one session with ${first} directly. When you book, you write down the questions you want solved, so ${first} can read them before you meet. Everything happens inside Parlé 7: messages, booking and payment.`, `Vous réservez directement une séance individuelle avec ${first}. En réservant, vous écrivez les questions à régler, pour que ${first} les lise avant votre rendez-vous. Tout se passe dans Parlé 7 : messages, réservation et paiement.`)
      : x.demo
      ? tr(`You can book a free 15-minute demo with ${first} first. Everything happens inside Parlé 7: messages, booking and payment.`, `Vous pouvez d’abord réserver une démo gratuite de 15 minutes avec ${first}. Tout se passe dans Parlé 7 : messages, réservation et paiement.`)
      : tr("Everything happens inside Parlé 7: messages, booking and payment.", "Tout se passe dans Parlé 7 : messages, réservation et paiement."),
    footer,
  };
}
