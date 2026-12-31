/**
 * Parlé 7 transactional e-mails (EN/FR). Pure: no network, no env — the dispatcher passes everything in.
 * Table layout + inline styles so Gmail, Outlook and Apple Mail render them the same; every e-mail also has a plain-text part.
 * Tone: honest, warm, short. No guilt, no marketing.
 */

import { reminderCopy } from "@/lib/engage/duo-streak";
import { monthsOf } from "@/lib/billing/catalog";
import { campaign, type TeacherCard } from "./campaigns";

export type Locale = "en" | "fr";
export type EmailKind =
  | "receipt"
  | "subscription_started"
  | "payment_failed"
  | "payment_action"
  | "cancel_scheduled"
  | "subscription_ended"
  | "refund"
  | "sign_in"
  | "streak_practice"
  | "streak_at_risk"
  | "review_request"
  | "creator_dashboard"
  | "sign_in_code"
  | "install_app"
  | "engage_upgrade"
  | "engage_winback"
  | "cancel_why"
  | "push_on"
  | "speaking_news"
  | "teachers_launch"
  | "thank_you_offer"
  | "thank_you_again"
  | "new_year_offer"
  | "checkout_left"
  | "teacher_news"
  | "sorry_gift"
  | "instructor_received"
  | "instructor_status"
  | "instructor_dashboard"
  | "instructor_messages"
  | "instructor_account";

export interface EmailVars {
  /** instructor_messages: they sign in with a password (otherwise: the private link) */
  account?: boolean | null;
  locale: Locale;
  name?: string | null;
  timezone?: string | null;
  appUrl: string;
  /** teachers_launch: the live teachers, whether one offers free demos, and the business address for the footer */
  teachers?: { name: string; headline: string; photo: string | null; from_cents: number | null; url: string }[];
  demo?: boolean;
  address?: string;
  /** checkout_left: the plan they were about to pay for */
  planId?: string;
  /** thank_you_offer: monthly price now and later (cents), and for how many months */
  offer?: { price: number; full: number; months: number };
  /** teacher_news: the teacher of the day; sorry_gift: free payments, or free access without a paid plan */
  teacher?: TeacherCard;
  how?: "payments" | "access";
  /** false = Stripe test mode: the e-mail says no real money moved */
  livemode?: boolean | null;
  amount?: number | null; // minor units (cents)
  currency?: string | null;
  invoiceNumber?: string | null;
  invoiceUrl?: string | null;
  invoicePdf?: string | null;
  date?: string | null; // ISO: renewal / access-until / sign-in time
  fullRefund?: boolean | null;
  /** the refund's id at Stripe, so support can find it */
  reference?: string | null;
  device?: string | null;
  place?: string | null;
  /** which paid plan a welcome e-mail is about; `upgraded` = moved up from Premium to Pro */
  plan?: "premium" | "pro" | null;
  upgraded?: boolean | null;
  /** months covered by one payment (1, 3, 6, 12) */
  months?: number | null;
  /** streak reminders */
  streak?: number | null;
  freezesLeft?: number | null;
  /** creator dashboard e-mail: the private link and what they earn */
  url?: string | null;
  commission?: string | null;
  /** sign-in code e-mail: the one-time code (url = the one-tap sign-in link) */
  code?: string | null;
  /** install reminder: how this learner's browser adds Parlé 7 to the home screen (InstallMethod) */
  method?: string | null;
  /** already on the home screen of one of their devices (push_on adds the home-screen steps when false) */
  installed?: boolean | null;
  /** false = notifications are off on every device: streak and come-back e-mails say how to turn them on */
  notifications?: boolean | null;
  /** reminders only: signed link that switches reminder e-mails off */
  stopUrl?: string | null;
  /** engagement e-mails: free sessions so far, days without practice, already paying */
  sessions?: number | null;
  idleDays?: number | null;
  paying?: boolean | null;
  /** cancellation e-mails: "autopay_off" (still has access until `date`) or "cancelled" (paid subscription ended); nth = 1, 2, 3 */
  stage?: "autopay_off" | "cancelled" | null;
  /** instructor e-mails: application status, the reason staff wrote, unread count */
  status?: "duplicate" | "needs_info" | "approved" | "declined" | null;
  reason?: string | null;
  unread?: number | null;
  nth?: number | null;
  /** teacher account e-mails: written in lib/instructors/mail.ts */
  block?: Block | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

type L = { en: string; fr: string };
const tr = (l: Locale, s: L) => s[l];

export function money(minor: number | null | undefined, currency: string | null | undefined, l: Locale) {
  if (minor == null || !Number.isFinite(Number(minor))) return "";
  const cur = (currency || "cad").toUpperCase();
  try {
    return new Intl.NumberFormat(l === "fr" ? "fr-CA" : "en-CA", { style: "currency", currency: cur }).format(Number(minor) / 100);
  } catch {
    return `${(Number(minor) / 100).toFixed(2)} ${cur}`;
  }
}

export function longDate(iso: string | null | undefined, l: Locale, tz?: string | null, withTime = false) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric", timeZone: safeTz(tz) };
  if (withTime) Object.assign(opts, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return new Intl.DateTimeFormat(l === "fr" ? "fr-CA" : "en-CA", opts).format(d);
}

function safeTz(tz?: string | null) {
  if (!tz) return "America/Toronto";
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "America/Toronto";
  }
}

export function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** First name only, trimmed, max 40 chars; never an e-mail address. */
export function firstName(name?: string | null) {
  const n = (name ?? "").trim().split(/\s+/)[0] ?? "";
  if (!n || n.includes("@")) return "";
  return n.slice(0, 40);
}

export interface Block {
  subject: string;
  preheader: string;
  heading: string;
  paras: string[];
  rows?: [string, string][];
  /** pictures with a name and a line, then more text ("# " = small heading) */
  people?: { name: string; line: string; photo: string | null; url: string }[];
  more?: string[];
  /** one person, large: photo, name and what they do */
  hero?: { name: string; line: string; photo: string | null; url: string };
  cta?: { label: string; url: string };
  note?: string;
  footer?: string;
  /** shown big, spaced and easy to copy (sign-in code) */
  code?: string;
}

function content(kind: EmailKind, v: EmailVars): Block {
  const l = v.locale;
  const amt = money(v.amount, v.currency, l);
  const day = longDate(v.date, l, v.timezone);
  const billing = `${v.appUrl}/app/billing`;
  const help = tr(l, { en: "Questions? Just reply to this e-mail.", fr: "Une question ? Répondez simplement à ce courriel." });
  switch (kind) {
    case "receipt":
      return {
        subject: tr(l, { en: `Your Parlé 7 receipt${amt ? ` · ${amt}` : ""}`, fr: `Votre reçu Parlé 7${amt ? ` · ${amt}` : ""}` }),
        preheader: tr(l, { en: "Payment received. Thank you.", fr: "Paiement reçu. Merci." }),
        heading: tr(l, { en: "Payment received", fr: "Paiement reçu" }),
        paras: [tr(l, { en: "Thank you. Your payment went through and Premium stays on.", fr: "Merci. Votre paiement est passé et Premium reste actif." })],
        note: help,
        rows: [
          [tr(l, { en: "Amount", fr: "Montant" }), amt],
          ...(v.invoiceNumber ? ([[tr(l, { en: "Invoice", fr: "Facture" }), v.invoiceNumber]] as [string, string][]) : []),
          ...(day ? ([[tr(l, { en: "Next renewal", fr: "Prochain renouvellement" }), day]] as [string, string][]) : []),
        ],
        cta: { label: tr(l, { en: "View receipt", fr: "Voir le reçu" }), url: v.invoiceUrl || billing },
      };
    case "subscription_started": {
      const pro = v.plan === "pro";
      const planName = pro ? "Parlé 7 Pro" : "Parlé 7 Premium";
      const who = firstName(v.name);
      return {
        subject: v.upgraded
          ? tr(l, { en: `You’re now on ${planName}`, fr: `Vous êtes maintenant sur ${planName}` })
          : tr(l, { en: `Congratulations! Your ${planName} is active`, fr: `Félicitations ! Votre ${planName} est activé` }),
        preheader: pro
          ? tr(l, { en: "Every feature is open, with full mock tests and PDF question packs.", fr: "Toutes les fonctions sont ouvertes, avec les examens blancs complets et les recueils PDF." })
          : tr(l, { en: "Every feature is now open to you.", fr: "Toutes les fonctions vous sont maintenant ouvertes." }),
        heading: who
          ? tr(l, { en: `Congratulations, ${who}!`, fr: `Félicitations, ${who} !` })
          : tr(l, { en: "Congratulations!", fr: "Félicitations !" }),
        paras: [
          v.upgraded
            ? tr(l, { en: `Your payment was successful and your plan is now ${planName}.`, fr: `Votre paiement a bien été reçu et votre forfait est maintenant ${planName}.` })
            : tr(l, { en: `Your payment was successful and you now have ${planName}.`, fr: `Votre paiement a bien été reçu et vous avez maintenant ${planName}.` }),
          pro
            ? tr(l, {
                en: "You can now use every feature: speaking with the AI examiner, writing feedback, pronunciation, unlimited translations, plus full mock tests timed like the real exam and the PDF question packs.",
                fr: "Vous pouvez maintenant utiliser toutes les fonctions : l’oral avec l’examinateur IA, la correction de l’écrit, la prononciation, les traductions illimitées, plus les examens blancs complets chronométrés comme le vrai et les recueils de questions PDF.",
              })
            : tr(l, {
                en: "You can now use all the features: speaking with the AI examiner, writing feedback, pronunciation, reading and listening practice, unlimited translations and more.",
                fr: "Vous pouvez maintenant utiliser toutes les fonctions : l’oral avec l’examinateur IA, la correction de l’écrit, la prononciation, la lecture et l’écoute, les traductions illimitées et plus encore.",
              }),
          tr(l, { en: "Enjoy learning French on Parlé 7.", fr: "Bon apprentissage du français sur Parlé 7." }),
          tr(l, {
            en: `Your plan renews by itself ${renewEvery(v.months, "en")}. You can cancel any time from Billing and keep it until the end of the period you paid for.`,
            fr: `Votre forfait se renouvelle ${renewEvery(v.months, "fr")}. Vous pouvez l’annuler à tout moment dans Facturation et le garder jusqu’à la fin de la période payée.`,
          }),
        ],
        rows: [
          [tr(l, { en: "Plan", fr: "Forfait" }), planName] as [string, string],
          ...((v.months ?? 1) > 1 ? ([[tr(l, { en: "Paid for", fr: "Payé pour" }), termText(v.months!, l)]] as [string, string][]) : []),
          ...(day ? ([[tr(l, { en: "Next renewal", fr: "Prochain renouvellement" }), day]] as [string, string][]) : []),
        ],
        cta: { label: tr(l, { en: "Start practising", fr: "Commencer à pratiquer" }), url: `${v.appUrl}/app` },
      };
    }
    case "payment_failed":
      return {
        subject: tr(l, { en: "Your Parlé 7 payment didn’t go through", fr: "Votre paiement Parlé 7 n’est pas passé" }),
        preheader: tr(l, { en: "Update your card to keep Premium.", fr: "Mettez à jour votre carte pour garder Premium." }),
        heading: tr(l, { en: "Your card was declined", fr: "Votre carte a été refusée" }),
        paras: [
          tr(l, {
            en: `We couldn’t take your payment${amt ? ` of ${amt}` : ""}. This happens: an expired card, a new card number or a bank limit.`,
            fr: `Nous n’avons pas pu prélever votre paiement${amt ? ` de ${amt}` : ""}. Cela arrive : carte expirée, nouveau numéro de carte ou limite de la banque.`,
          }),
          tr(l, {
            en: "Premium stays on for now. Update your card and we’ll try again automatically.",
            fr: "Premium reste actif pour l’instant. Mettez à jour votre carte et nous réessaierons automatiquement.",
          }),
        ],
        cta: { label: tr(l, { en: "Update payment method", fr: "Mettre à jour le paiement" }), url: billing },
        note: help,
      };
    case "payment_action":
      return {
        subject: tr(l, { en: "Your bank needs you to confirm a payment", fr: "Votre banque vous demande de confirmer un paiement" }),
        preheader: tr(l, { en: "One quick step to finish your payment.", fr: "Une étape rapide pour terminer votre paiement." }),
        heading: tr(l, { en: "Please confirm your payment", fr: "Veuillez confirmer votre paiement" }),
        paras: [
          tr(l, {
            en: `Your bank asked for an extra check before it approves${amt ? ` ${amt}` : " your payment"}. It only takes a moment.`,
            fr: `Votre banque demande une vérification supplémentaire avant d’approuver${amt ? ` ${amt}` : " votre paiement"}. Cela ne prend qu’un instant.`,
          }),
        ],
        cta: { label: tr(l, { en: "Confirm payment", fr: "Confirmer le paiement" }), url: v.invoiceUrl || billing },
        note: help,
      };
    case "cancel_scheduled":
      return {
        subject: tr(l, { en: "Your Premium cancellation is confirmed", fr: "L’annulation de votre Premium est confirmée" }),
        preheader: day
          ? tr(l, { en: `You keep Premium until ${day}.`, fr: `Vous gardez Premium jusqu’au ${day}.` })
          : tr(l, { en: "You keep Premium until the end of your period.", fr: "Vous gardez Premium jusqu’à la fin de votre période." }),
        heading: tr(l, { en: "Cancellation confirmed", fr: "Annulation confirmée" }),
        paras: [
          day
            ? tr(l, { en: `You won’t be charged again. Premium stays on until ${day}.`, fr: `Aucun autre montant ne vous sera facturé. Premium reste actif jusqu’au ${day}.` })
            : tr(l, { en: "You won’t be charged again. Premium stays on until the end of the period you paid for.", fr: "Aucun autre montant ne vous sera facturé. Premium reste actif jusqu’à la fin de la période payée." }),
          tr(l, {
            en: "After that, writing, listening and the score tools stay free, and your progress is kept. Changed your mind? You can resume from Billing before then.",
            fr: "Ensuite, l’écrit, l’écoute et les outils de score restent gratuits et vos progrès sont conservés. Vous changez d’avis ? Vous pouvez reprendre depuis Facturation d’ici là.",
          }),
        ],
        cta: { label: tr(l, { en: "Keep Premium", fr: "Garder Premium" }), url: billing },
      };
    case "subscription_ended":
      return {
        subject: tr(l, { en: "Your Parlé 7 Premium has ended", fr: "Votre Parlé 7 Premium a pris fin" }),
        preheader: tr(l, { en: "Your progress is saved.", fr: "Vos progrès sont conservés." }),
        heading: tr(l, { en: "Premium has ended", fr: "Premium a pris fin" }),
        paras: [
          tr(l, {
            en: "Your Premium plan has ended and you won’t be charged again. Your levels, history and plan are all saved.",
            fr: "Votre forfait Premium a pris fin et aucun autre montant ne vous sera facturé. Vos niveaux, votre historique et votre plan sont conservés.",
          }),
          tr(l, {
            en: "Writing, listening and the score tools stay free. Come back to Premium whenever you’re ready.",
            fr: "L’écrit, l’écoute et les outils de score restent gratuits. Revenez à Premium quand vous voulez.",
          }),
        ],
        cta: { label: tr(l, { en: "See Premium", fr: "Voir Premium" }), url: `${v.appUrl}/app/premium` },
      };
    case "refund":
      return {
        subject: tr(l, { en: `We’ve sent your refund${amt ? ` of ${amt}` : ""}`, fr: `Votre remboursement${amt ? ` de ${amt}` : ""} a été envoyé` }),
        preheader: tr(l, { en: "Most banks show it within 5–10 business days.", fr: "La plupart des banques l’affichent en 5 à 10 jours ouvrables." }),
        heading: tr(l, { en: "Your refund is on its way", fr: "Votre remboursement est en route" }),
        paras: [
          tr(l, {
            en: `We’ve sent${amt ? ` ${amt}` : " your refund"} back to the card or account you paid with. Most banks show it within 5–10 business days, sometimes sooner. Please check your account or card statement.`,
            fr: `Nous avons renvoyé${amt ? ` ${amt}` : " votre remboursement"} sur la carte ou le compte utilisé pour payer. La plupart des banques l’affichent en 5 à 10 jours ouvrables, parfois plus tôt. Vérifiez votre compte ou votre relevé de carte.`,
          }),
          tr(l, {
            en: "Not there after 10 business days? Reply to this e-mail with a screenshot of your statement from the refund date until today (hide your card number) and we’ll look into it with the bank.",
            fr: "Toujours rien après 10 jours ouvrables ? Répondez à ce courriel avec une capture de votre relevé, de la date du remboursement à aujourd’hui (masquez votre numéro de carte), et nous ferons les vérifications avec la banque.",
          }),
          v.fullRefund
            ? tr(l, { en: "Because the full payment was refunded, the plan it paid for has ended. Your progress is saved.", fr: "Comme le paiement complet a été remboursé, le forfait correspondant a pris fin. Vos progrès sont conservés." })
            : tr(l, { en: "This refund doesn’t end your current access.", fr: "Ce remboursement ne met pas fin à votre accès actuel." }),
        ],
        rows: [
          ...(amt ? [[tr(l, { en: "Refunded", fr: "Remboursé" }), amt] as [string, string]] : []),
          ...(v.reference ? [[tr(l, { en: "Reference", fr: "Référence" }), v.reference] as [string, string]] : []),
        ],
        cta: { label: tr(l, { en: "View billing", fr: "Voir la facturation" }), url: billing },
        note: help,
      };
    case "streak_practice":
    case "streak_at_risk": {
      const n = Math.max(0, v.streak ?? 0);
      const c = reminderCopy(kind === "streak_at_risk" ? "at_risk" : "practice", n, l, v.name);
      const settings = tr(l, {
        en: "You get at most one reminder a day, never after you’ve practised. Change the time or turn reminders off in Notifications.",
        fr: "Vous recevez au plus un rappel par jour, jamais après avoir pratiqué. Changez l’heure ou désactivez les rappels dans Notifications.",
      });
      const freeze =
        kind === "streak_at_risk" && (v.freezesLeft ?? 0) > 0
          ? tr(l, {
              en: `You have ${v.freezesLeft} streak freeze${v.freezesLeft === 1 ? "" : "s"}, so missing today won’t end it, but it will use one.`,
              fr: `Vous avez ${v.freezesLeft} protection${v.freezesLeft === 1 ? "" : "s"} de série : manquer aujourd’hui ne la termine pas, mais en utilise une.`,
            })
          : null;
      return {
        subject: c.title,
        preheader: c.body,
        heading: c.title,
        paras: [c.body.replace(/\s*🔥$/, ""), ...(freeze ? [freeze] : []), ...phoneSteps(v, l)],
        rows: n > 0 ? [[tr(l, { en: "Current streak", fr: "Série actuelle" }), tr(l, { en: `${n} day${n > 1 ? "s" : ""}`, fr: `${n} jour${n > 1 ? "s" : ""}` })]] : undefined,
        cta: { label: tr(l, { en: "Do a lesson", fr: "Faire une leçon" }), url: `${v.appUrl}/app` },
        note: settings,
      };
    }
    case "creator_dashboard":
      return {
        subject: tr(l, { en: "Your Parlé 7 creator dashboard", fr: "Votre tableau de bord créateur Parlé 7" }),
        preheader: tr(l, { en: "See how many people opened your link, joined and became paying learners.", fr: "Voyez combien de personnes ont ouvert votre lien, se sont inscrites et sont devenues payantes." }),
        heading: tr(l, { en: "Your creator dashboard is ready", fr: "Votre tableau de bord créateur est prêt" }),
        paras: [
          tr(l, {
            en: "Thank you for sharing Parlé 7. Your private dashboard shows, in real time, how many people opened your link, how many signed up and how many became paying learners.",
            fr: "Merci de faire connaître Parlé 7. Votre tableau de bord privé montre en temps réel combien de personnes ont ouvert votre lien, combien se sont inscrites et combien sont devenues payantes.",
          }),
          tr(l, {
            en: "It only shows your own numbers. For everyone’s privacy, it never shows learners’ names or e-mail addresses.",
            fr: "Il ne montre que vos propres chiffres. Par respect de la vie privée, il n’affiche jamais le nom ni l’adresse courriel des personnes.",
          }),
        ],
        rows: [],
        cta: { label: tr(l, { en: "Open my dashboard", fr: "Ouvrir mon tableau de bord" }), url: v.url || v.appUrl },
        note: tr(l, {
          en: "This link is personal: anyone who has it can see your dashboard, so please don’t share it. Bookmark it to come back any time. If it stops working, ask us for a new one.",
          fr: "Ce lien est personnel : toute personne qui l’a peut voir votre tableau de bord, ne le partagez donc pas. Ajoutez-le à vos favoris pour y revenir. S’il ne fonctionne plus, demandez-nous-en un nouveau.",
        }),
        footer: tr(l, {
          en: "You’re getting this because the Parlé 7 team set up a creator dashboard for you. Parlé 7 · hello@parle7.com",
          fr: "Vous recevez ce courriel parce que l’équipe Parlé 7 a créé un tableau de bord créateur pour vous. Parlé 7 · hello@parle7.com",
        }),
      };
    case "review_request": {
      const hi = v.name ? tr(l, { en: `Hi ${v.name},`, fr: `Bonjour ${v.name},` }) : tr(l, { en: "Hi,", fr: "Bonjour," });
      return {
        subject: tr(l, { en: "How is Parlé 7 going for you?", fr: "Comment ça se passe avec Parlé 7 ?" }),
        preheader: tr(l, { en: "Rate us out of 5 and tell us what to improve. It takes 30 seconds.", fr: "Donnez-nous une note sur 5 et dites-nous quoi améliorer. 30 secondes suffisent." }),
        heading: tr(l, { en: "How would you rate Parlé 7?", fr: "Quelle note donneriez-vous à Parlé 7 ?" }),
        paras: [
          hi,
          tr(l, {
            en: "You’ve been practising with Parlé 7 for a few days now. Thank you! We’d love to know how it’s going.",
            fr: "Vous pratiquez avec Parlé 7 depuis quelques jours. Merci ! Nous aimerions savoir comment ça se passe.",
          }),
          tr(l, {
            en: "Give us a rating out of 5 and, if you like, a suggestion: what’s hard, what’s missing, what you’d change. Our team reads every message.",
            fr: "Donnez-nous une note sur 5 et, si vous voulez, une suggestion : ce qui est difficile, ce qui manque, ce que vous changeriez. Notre équipe lit chaque message.",
          }),
        ],
        cta: { label: tr(l, { en: "Rate Parlé 7", fr: "Noter Parlé 7" }), url: `${v.appUrl}/app?review=1` },
        note: tr(l, { en: "We ask only once. You can also just reply to this e-mail.", fr: "Nous ne le demandons qu’une fois. Vous pouvez aussi répondre à ce courriel." }),
      };
    }
    case "install_app": {
      const steps = installSteps(v.method, l);
      return {
        subject: tr(l, { en: "Put Parlé 7 on your home screen", fr: "Mettez Parlé 7 sur votre écran d’accueil" }),
        preheader: tr(l, { en: "One tap to practise, like an app. It takes 10 seconds.", fr: "Un geste pour pratiquer, comme une app. 10 secondes suffisent." }),
        heading: tr(l, { en: "Practise in one tap", fr: "Pratiquez en un geste" }),
        paras: [
          tr(l, {
            en: "Add Parlé 7 to your home screen and it opens like an app: full screen, one tap away, with your practice reminders.",
            fr: "Ajoutez Parlé 7 à votre écran d’accueil et il s’ouvre comme une app : plein écran, à un geste, avec vos rappels de pratique.",
          }),
          ...steps.map((s, i) => `${i + 1}. ${s}`),
        ],
        cta: { label: tr(l, { en: "Show me how in Parlé 7", fr: "Me montrer dans Parlé 7" }), url: `${v.appUrl}/app?install=1` },
        note: tr(l, {
          en: "Open the button on the phone or computer you practise on: Parlé 7 points to the right spot for that device. We send this only once.",
          fr: "Ouvrez le bouton sur le téléphone ou l’ordinateur où vous pratiquez : Parlé 7 vous montre le bon endroit pour cet appareil. Nous ne l’envoyons qu’une fois.",
        }),
      };
    }
    case "instructor_received":
      return {
        subject: tr(l, { en: "We received your Parlé 7 instructor application", fr: "Nous avons reçu votre candidature d’enseignant Parlé 7" }),
        preheader: tr(l, { en: "Thank you. Our team reviews every application. Your listing is not live.", fr: "Merci. Notre équipe examine chaque candidature. Votre profil n’est pas en ligne." }),
        heading: tr(l, { en: "Application received", fr: "Candidature reçue" }),
        paras: [
          tr(l, {
            en: "Thank you for applying to teach French on Parlé 7. We review every application against the same standard: your teaching background, the evidence you shared and the offer you described.",
            fr: "Merci d’avoir postulé pour enseigner le français sur Parlé 7. Nous examinons chaque candidature selon les mêmes critères : votre parcours, les preuves partagées et l’offre décrite.",
          }),
          tr(l, {
            en: "We’ll e-mail you here with a decision, or if we need more information. Submitting an application doesn’t create a listing, and nobody is charged for applying.",
            fr: "Nous vous écrirons ici avec une décision, ou si nous avons besoin de plus d’informations. Une candidature ne crée pas de profil en ligne, et postuler ne coûte rien.",
          }),
        ],
        note: tr(l, { en: "Questions? Just reply to this e-mail.", fr: "Des questions ? Répondez simplement à ce courriel." }),
        footer: tr(l, { en: "Parlé 7 · hello@parle7.com", fr: "Parlé 7 · hello@parle7.com" }),
      };
    case "instructor_status": {
      const st = v.status ?? "approved";
      const reason = (v.reason ?? "").trim();
      const head: Record<string, L> = {
        duplicate: { en: "Your application is already with us", fr: "Votre candidature est déjà chez nous" },
        needs_info: { en: "We need a little more information", fr: "Il nous faut un peu plus d’informations" },
        approved: { en: "Your application was approved 🎉", fr: "Votre candidature est acceptée 🎉" },
        declined: { en: "About your Parlé 7 application", fr: "À propos de votre candidature Parlé 7" },
      };
      const body: Record<string, L> = {
        duplicate: {
          en: "We already have an application from this e-mail address and it’s still being reviewed. There’s nothing more to do: we’ll e-mail you here with a decision or if we need anything else.",
          fr: "Nous avons déjà une candidature avec cette adresse et elle est en cours d’examen. Rien d’autre à faire : nous vous écrirons ici avec une décision ou si nous avons besoin d’autre chose.",
        },
        needs_info: {
          en: "We’re reviewing your Parlé 7 instructor application. To continue, please reply to this e-mail with the following:",
          fr: "Nous examinons votre candidature d’enseignant Parlé 7. Pour continuer, merci de répondre à ce courriel avec ce qui suit :",
        },
        approved: {
          en: "Your instructor application was approved. Our team will now set up your profile with you and send your private instructor dashboard link. Nothing goes live until you’ve seen and agreed to the marketplace terms.",
          fr: "Votre candidature est acceptée. Notre équipe va maintenant préparer votre profil avec vous et vous envoyer le lien privé de votre tableau de bord. Rien n’est mis en ligne avant que vous ayez vu et accepté les conditions de la plateforme.",
        },
        declined: {
          en: "Thank you for your interest in teaching on Parlé 7. We’re not able to approve your listing at this time.",
          fr: "Merci de votre intérêt pour Parlé 7. Nous ne pouvons pas approuver votre profil pour le moment.",
        },
      };
      return {
        subject: tr(l, head[st]),
        preheader: tr(l, body[st]).slice(0, 110),
        heading: tr(l, head[st]),
        paras: [tr(l, body[st]), ...(reason && st !== "duplicate" ? [reason] : [])],
        note: tr(l, { en: "Questions? Just reply to this e-mail.", fr: "Des questions ? Répondez simplement à ce courriel." }),
        footer: tr(l, { en: "Parlé 7 · hello@parle7.com", fr: "Parlé 7 · hello@parle7.com" }),
      };
    }
    case "instructor_dashboard":
      return {
        subject: tr(l, { en: "Your Parlé 7 instructor dashboard", fr: "Votre tableau de bord d’enseignant Parlé 7" }),
        preheader: tr(l, { en: "Your learners, your chats, your sessions: all in one place.", fr: "Vos apprenants, vos discussions, vos séances : tout au même endroit." }),
        heading: tr(l, { en: "Welcome to Parlé 7 🇨🇦", fr: "Bienvenue sur Parlé 7 🇨🇦" }),
        paras: [
          tr(l, {
            en: "Your private instructor dashboard is ready. See who reached out, chat with your learners, schedule live sessions with Google Meet and share notes, all inside Parlé 7.",
            fr: "Votre tableau de bord privé est prêt. Voyez qui vous a contacté, discutez avec vos apprenants, planifiez des séances en direct avec Google Meet et partagez des notes, le tout dans Parlé 7.",
          }),
          tr(l, {
            en: "To protect you and your learners, everything stays on Parlé 7: chats, sessions, notes and payments. Contact details shared in chat are hidden automatically.",
            fr: "Pour vous protéger, vous et vos apprenants, tout reste sur Parlé 7 : discussions, séances, notes et paiements. Les coordonnées partagées dans la discussion sont masquées automatiquement.",
          }),
        ],
        cta: { label: tr(l, { en: "Open my dashboard", fr: "Ouvrir mon tableau de bord" }), url: v.url || v.appUrl },
        note: tr(l, {
          en: "This link is personal: anyone who has it can open your dashboard, so please don’t share it. Bookmark it to come back any time. If it stops working, ask us for a new one.",
          fr: "Ce lien est personnel : toute personne qui l’a peut ouvrir votre tableau de bord, ne le partagez donc pas. Ajoutez-le à vos favoris. S’il ne fonctionne plus, demandez-nous-en un nouveau.",
        }),
        footer: tr(l, { en: "Parlé 7 · hello@parle7.com", fr: "Parlé 7 · hello@parle7.com" }),
      };
    case "instructor_messages": {
      const n = Math.max(1, v.unread ?? 1);
      return {
        subject: tr(l, { en: `💬 ${n} new ${n === 1 ? "message" : "messages"} from your learners`, fr: `💬 ${n} ${n === 1 ? "nouveau message" : "nouveaux messages"} de vos apprenants` }),
        preheader: tr(l, { en: "Learners are waiting for your reply on Parlé 7.", fr: "Des apprenants attendent votre réponse sur Parlé 7." }),
        heading: tr(l, { en: "Your learners are waiting", fr: "Vos apprenants vous attendent" }),
        paras: [
          tr(l, {
            en: `You have ${n} unread ${n === 1 ? "message" : "messages"} on Parlé 7. Learners who get a reply within a few hours are far more likely to book a session with you.`,
            fr: `Vous avez ${n} ${n === 1 ? "message non lu" : "messages non lus"} sur Parlé 7. Les apprenants qui reçoivent une réponse en quelques heures réservent bien plus souvent une séance.`,
          }),
          ...(v.account ? [] : [tr(l, { en: "Open your dashboard with the private link we sent you to reply.", fr: "Ouvrez votre tableau de bord avec le lien privé que nous vous avons envoyé pour répondre." })]),
        ],
        ...(v.account ? { cta: { label: tr(l, { en: "Reply to them", fr: "Leur répondre" }), url: `${v.appUrl}/teach/dashboard` } } : {}),
        note: v.account ? undefined : tr(l, { en: "Lost your link? Reply to this e-mail and we’ll send a new one.", fr: "Lien perdu ? Répondez à ce courriel et nous vous en enverrons un nouveau." }),
        footer: tr(l, { en: "Parlé 7 · hello@parle7.com", fr: "Parlé 7 · hello@parle7.com" }),
      };
    }
    case "instructor_account":
      if (!v.block) throw new Error("missing_block");
      return v.block;
    case "push_on": {
      // notifications are off on every device: how to turn them on; iPhone needs the home-screen app first, and everyone who hasn't
      // added Parlé 7 to their home screen gets those steps in the same e-mail (one e-mail instead of two). Sent at most 15 times.
      const n = Math.max(1, v.nth ?? 1);
      const nth = n >= 15 ? 4 : ((n - 1) % 3) + 1;
      const home = v.installed === false && !!v.method && v.method !== "none";
      const iphone = !!v.method && /^(ios|ipad)/.test(v.method);
      const subj: L[] = [
        { en: "🔔 Turn on notifications so you never miss your French moment", fr: "🔔 Activez les notifications pour ne jamais manquer votre moment de français" },
        { en: "🔥 Your streak deserves a reminder. One tap to turn it on", fr: "🔥 Votre série mérite un rappel. Un geste pour l’activer" },
        { en: "🍁 NCLC 7 is built every day. Let Parlé 7 remind you", fr: "🍁 Le NCLC 7 se construit chaque jour. Laissez Parlé 7 vous le rappeler" },
        { en: "🔔 Last reminder: switch on your practice notifications", fr: "🔔 Dernier rappel : activez vos notifications de pratique" },
      ];
      return {
        subject: tr(l, subj[nth - 1]),
        preheader: home
          ? tr(l, { en: "And put Parlé 7 on your home screen, to practise in one tap.", fr: "Et mettez Parlé 7 sur votre écran d’accueil, pour pratiquer d’un geste." })
          : tr(l, { en: "One gentle reminder a day at the time you choose. 10 seconds to switch on.", fr: "Un rappel doux par jour, à l’heure que vous choisissez. 10 secondes pour l’activer." }),
        heading: tr(l, { en: "Notifications are off on your phone", fr: "Les notifications sont désactivées sur votre téléphone" }),
        paras: [
          tr(l, {
            en: "Learners who get a short daily reminder practise far more often, and that’s what gets you to NCLC 7. Turn on notifications and Parlé 7 will nudge you once a day, at the time you pick, and when your streak needs you 🔥",
            fr: "Les apprenants qui reçoivent un court rappel quotidien pratiquent bien plus souvent, et c’est ce qui mène au NCLC 7. Activez les notifications et Parlé 7 vous fera signe une fois par jour, à l’heure choisie, et quand votre série a besoin de vous 🔥",
          }),
          ...(iphone
            ? [
                tr(l, { en: "On iPhone, notifications work from the Parlé 7 app on your home screen:", fr: "Sur iPhone, les notifications fonctionnent depuis l’app Parlé 7 sur votre écran d’accueil :" }),
                ...installSteps(v.method, l).map((x, i) => `${i + 1}. ${x}`),
                tr(l, { en: "Then open Parlé 7 from your home screen and tap “Allow” when it asks.", fr: "Ouvrez ensuite Parlé 7 depuis votre écran d’accueil et touchez « Autoriser » quand il vous le demande." }),
              ]
            : [
                tr(l, { en: "1. Tap the button below on the phone or computer you practise on.", fr: "1. Touchez le bouton ci-dessous sur le téléphone ou l’ordinateur où vous pratiquez." }),
                tr(l, { en: "2. Tap “Allow notifications”, then “Allow” in your browser.", fr: "2. Touchez « Autoriser les notifications », puis « Autoriser » dans votre navigateur." }),
                ...(home
                  ? [
                      tr(l, { en: "📲 Also put Parlé 7 on your home screen, so it opens like an app:", fr: "📲 Mettez aussi Parlé 7 sur votre écran d’accueil, pour l’ouvrir comme une app :" }),
                      ...installSteps(v.method, l).map((x, i) => `${i + 1}. ${x}`),
                    ]
                  : []),
              ]),
        ],
        cta: { label: tr(l, { en: "Turn on notifications 🔔", fr: "Activer les notifications 🔔" }), url: `${v.appUrl}/app?push=1` },
        note: tr(l, { en: "You choose the time in your profile, and you can turn them off any time.", fr: "Vous choisissez l’heure dans votre profil, et vous pouvez les désactiver à tout moment." }),
        footer: tr(l, {
          en: "We send this from time to time, only while notifications are off. Turn off practice e-mails in your Parlé 7 profile to stop it. Parlé 7 · hello@parle7.com",
          fr: "Nous l’envoyons de temps en temps, seulement tant que les notifications sont désactivées. Désactivez les courriels de pratique dans votre profil Parlé 7 pour l’arrêter. Parlé 7 · hello@parle7.com",
        }),
      };
    }
    case "teachers_launch": {
      const price = (c: number | null) => {
        if (!c) return "";
        const n = c % 100 ? (c / 100).toFixed(2) : String(c / 100);
        return tr(l, { en: ` From $${n} CAD.`, fr: ` À partir de ${n.replace(".", ",")} $ CA.` });
      };
      return {
        subject: tr(l, { en: "Your French teachers are here", fr: "Vos professeurs de français sont là" }),
        preheader: tr(l, { en: "One-to-one help for TEF and TCF Canada, right inside Parlé 7.", fr: "Une aide individuelle pour le TEF et le TCF Canada, directement dans Parlé 7." }),
        heading: tr(l, { en: "Your French teachers are here", fr: "Vos professeurs de français sont là" }),
        paras: [
          tr(l, { en: "You can now work one-to-one with a real French teacher on Parlé 7.", fr: "Vous pouvez maintenant travailler en individuel avec un vrai professeur de français sur Parlé 7." }),
          tr(l, {
            en: "Bring the part you find hardest: speaking, writing, or not knowing where to start. Your teacher will work on it with you.",
            fr: "Apportez ce qui vous semble le plus difficile : l’oral, l’écrit, ou simplement savoir par où commencer. Votre professeur y travaillera avec vous.",
          }),
        ],
        people: (v.teachers ?? []).map((x) => ({ name: x.name, line: `${x.headline.trim().replace(/([^.!?…])$/, "$1.")}${price(x.from_cents)}`.trim(), photo: x.photo, url: x.url })),
        more: [
          tr(l, { en: "# How it works", fr: "# Comment ça marche" }),
          tr(l, { en: "1. Open a teacher’s profile and send them a message, or pick a service.", fr: "1. Ouvrez le profil d’un professeur et écrivez-lui, ou choisissez un service." }),
          tr(l, { en: "2. Agree on a time together in the chat.", fr: "2. Convenez ensemble d’un horaire dans la discussion." }),
          tr(l, { en: "3. Meet online on Google Meet. Your messages and notes stay in Parlé 7.", fr: "3. Rencontrez-vous en ligne sur Google Meet. Vos messages et vos notes restent dans Parlé 7." }),
          tr(l, { en: "# Your payment is protected", fr: "# Votre paiement est protégé" }),
          tr(l, {
            en: "You pay Parlé 7, and we hold the money until each session is done. Cancel at least 24 hours before a session and you get a full refund.",
            fr: "Vous payez Parlé 7, et nous gardons l’argent jusqu’à la fin de chaque séance. Annulez au moins 24 heures avant une séance et vous êtes entièrement remboursé.",
          }),
          ...(v.demo ? [tr(l, { en: "Not sure yet? Some teachers offer a free 15-minute demo.", fr: "Vous hésitez ? Certains professeurs offrent une démo gratuite de 15 minutes." })] : []),
        ],
        cta: { label: tr(l, { en: "Meet the teachers", fr: "Voir les professeurs" }), url: `${v.appUrl}/app/instructors` },
        note: tr(l, { en: "See you soon, the Parlé 7 team", fr: "À bientôt, l’équipe Parlé 7" }),
        footer: [
          tr(l, { en: "You’re receiving this because you have a Parlé 7 account. Questions? Write to hello@parle7.com.", fr: "Vous recevez ce courriel parce que vous avez un compte Parlé 7. Une question ? Écrivez à hello@parle7.com." }),
          v.address ? `Parlé 7, ${v.address}.` : "",
        ].filter(Boolean).join(" "),
      };
    }
    case "speaking_news": {
      // one-off news to everyone who tried speaking, sent twice a day apart (nth = 1, 2)
      const again = v.nth === 2;
      return {
        subject: again
          ? tr(l, { en: "🎙️ Have you tried the new Parlé 7 speaking yet?", fr: "🎙️ Avez-vous essayé le nouvel oral de Parlé 7 ?" })
          : tr(l, { en: "🎙️ We’ve made Parlé 7 speaking much better", fr: "🎙️ Nous avons beaucoup amélioré l’oral de Parlé 7" }),
        preheader: tr(l, { en: "Clearer voices, a better microphone and faster corrections. Come and try it again.", fr: "Voix plus claires, micro plus fiable et corrections plus rapides. Venez l’essayer de nouveau." }),
        heading: again ? tr(l, { en: "Say one sentence and see the difference", fr: "Dites une phrase et voyez la différence" }) : tr(l, { en: "Speaking is much better now", fr: "L’oral est bien meilleur maintenant" }),
        paras: [
          again
            ? tr(l, { en: "Yesterday we told you about the new speaking practice on Parlé 7. If you haven’t had a minute yet, here is what’s waiting for you:", fr: "Hier, nous vous avons parlé du nouvel entraînement à l’oral sur Parlé 7. Si vous n’avez pas encore eu une minute, voici ce qui vous attend :" })
            : tr(l, {
                en: "You tried speaking on Parlé 7 before, and it may not have worked as well as it should. We’re sorry about that. We listened to your feedback and rebuilt a big part of it:",
                fr: "Vous avez déjà essayé l’oral sur Parlé 7, et il n’a peut-être pas fonctionné aussi bien qu’il aurait dû. Nous en sommes désolés. Nous avons écouté vos commentaires et refait une grande partie :",
              }),
          tr(l, { en: "🗣️ Natural examiner voices, and the same voice from start to finish.", fr: "🗣️ Des voix d’examinateur naturelles, et la même voix du début à la fin." }),
          tr(l, { en: "🎙️ A microphone that starts on the first tap and stops when you finish your sentence.", fr: "🎙️ Un micro qui démarre au premier toucher et s’arrête quand vous finissez votre phrase." }),
          tr(l, { en: "✍️ What you say is written down, even when it’s wrong, so you can see what to fix.", fr: "✍️ Ce que vous dites est écrit, même quand c’est faux, pour voir quoi corriger." }),
          tr(l, { en: "⚡ Much faster corrections.", fr: "⚡ Des corrections beaucoup plus rapides." }),
          tr(l, { en: "🌱 New Guided Speaking: 20 short lessons, one sentence at a time.", fr: "🌱 Nouveau : l’oral guidé, 20 courtes leçons, une phrase à la fois." }),
        ],
        cta: { label: tr(l, { en: "Try speaking now", fr: "Essayer l’oral" }), url: `${v.appUrl}/app/speak` },
        note: tr(l, { en: "Something still not right? Reply to this e-mail and tell us. We read every answer.", fr: "Quelque chose ne va toujours pas ? Répondez à ce courriel et dites-le-nous. Nous lisons chaque réponse." }),
        footer: tr(l, {
          en: "You get this because you tried speaking on Parlé 7. Parlé 7 · hello@parle7.com",
          fr: "Vous recevez ce courriel parce que vous avez essayé l’oral sur Parlé 7. Parlé 7 · hello@parle7.com",
        }),
      };
    }
    case "thank_you_again":
    case "new_year_offer":
    case "checkout_left":
    case "teacher_news":
    case "sorry_gift":
      return campaign(kind, v, day);
    case "thank_you_offer": {
      const o = v.offer ?? { price: 1100, full: 2900, months: 3 };
      const c = (n: number) => (l === "fr" ? `${n / 100} $` : `$${n / 100}`);
      return {
        subject: tr(l, { en: `A thank-you for practising: Premium for ${c(o.price)} a month`, fr: `Merci de pratiquer si souvent : Premium à ${c(o.price)} par mois` }),
        preheader: tr(l, { en: `Your personal price for ${o.months} months, open until ${day}.`, fr: `Votre prix personnel pendant ${o.months} mois, jusqu’au ${day}.` }),
        heading: tr(l, { en: "You practise so regularly, this price is for you", fr: "Vous pratiquez si régulièrement que ce prix est pour vous" }),
        paras: [
          tr(l, {
            en: `You keep coming back to practise your French on the free plan. To thank you, you can have Parlé 7 Premium for ${c(o.price)} CAD a month for your first ${o.months} months, instead of ${c(o.full)}.`,
            fr: `Vous revenez régulièrement pratiquer votre français avec le forfait gratuit. Pour vous remercier, vous pouvez avoir Parlé 7 Premium à ${c(o.price)} CAD par mois pendant vos ${o.months} premiers mois, au lieu de ${c(o.full)}.`,
          }),
          tr(l, {
            en: "Premium opens speaking with the AI examiner, pronunciation, reading, unlimited translations and the whole French from zero course, with no daily limits.",
            fr: "Premium ouvre l’oral avec l’examinateur IA, la prononciation, la lecture, les traductions illimitées et tout le cours de français à partir de zéro, sans limite quotidienne.",
          }),
          tr(l, { en: "There is no code to type: the price is already on your account.", fr: "Aucun code à taper : le prix est déjà sur votre compte." }),
        ],
        rows: [
          [tr(l, { en: `First ${o.months} months`, fr: `${o.months} premiers mois` }), tr(l, { en: `${c(o.price)} CAD a month`, fr: `${c(o.price)} CAD par mois` })],
          [tr(l, { en: "After that", fr: "Ensuite" }), tr(l, { en: `${c(o.full)} CAD a month`, fr: `${c(o.full)} CAD par mois` })],
          [tr(l, { en: "Open until", fr: "Jusqu’au" }), day],
        ],
        cta: { label: tr(l, { en: `Get Premium for ${c(o.price)}`, fr: `Choisir Premium à ${c(o.price)}` }), url: `${v.appUrl}/app/plans?from=offer` },
        note: tr(l, { en: "It renews every month until you cancel. You can cancel any time from Billing. We’ll remind you once at most.", fr: "Le forfait se renouvelle chaque mois jusqu’à annulation. Vous pouvez l’annuler à tout moment dans Facturation. Nous vous le rappellerons une fois au maximum." }),
        footer: [
          tr(l, { en: "You’re receiving this because you have a Parlé 7 account. Questions? Write to hello@parle7.com.", fr: "Vous recevez ce courriel parce que vous avez un compte Parlé 7. Une question ? Écrivez à hello@parle7.com." }),
          v.address ? `Parlé 7, ${v.address}.` : "",
        ].filter(Boolean).join(" "),
      };
    }
    case "engage_upgrade": {
      const n = v.sessions ?? 20;
      return {
        subject: tr(l, { en: "🍁 You’re using Parlé 7 a lot. Ready for your NCLC 7?", fr: "🍁 Vous utilisez beaucoup Parlé 7. Prêt pour votre NCLC 7 ?" }),
        preheader: tr(l, { en: `${n} free practice sessions. Premium opens everything, with no limits.`, fr: `${n} séances gratuites. Premium ouvre tout, sans limite.` }),
        heading: tr(l, { en: `${n} sessions. Your PR is getting closer 🇨🇦`, fr: `${n} séances. Votre RP se rapproche 🇨🇦` }),
        paras: [
          tr(l, {
            en: `You’ve done ${n} free practice sessions on Parlé 7. That’s not luck, that’s commitment 💪 People who practise like you are the ones who reach NCLC 7 and get their PR.`,
            fr: `Vous avez fait ${n} séances de pratique gratuites sur Parlé 7. Ce n’est pas de la chance, c’est de l’engagement 💪 Ceux qui pratiquent comme vous atteignent le NCLC 7 et obtiennent leur RP.`,
          }),
          tr(l, {
            en: "Premium gives you unlimited practice, no breaks, plus the parts that move a TEF/TCF score most: speaking with the AI examiner, pronunciation scoring, reading and practice exams.",
            fr: "Premium vous donne une pratique illimitée, sans pause, et les parties qui font le plus bouger un score TEF/TCF : l’oral avec l’examinateur IA, la note de prononciation, la lecture et les examens blancs.",
          }),
          tr(l, { en: "Want to clear NCLC 7 and get your PR? Premium is the shortest way there. It renews monthly and you can cancel any time from your account. We’ll only send you this once.", fr: "Vous voulez décrocher le NCLC 7 et votre RP ? Premium est le chemin le plus court. Il se renouvelle chaque mois et vous pouvez l’annuler à tout moment. Nous ne vous l’envoyons qu’une fois." }),
        ],
        cta: { label: tr(l, { en: "Unlock everything 🚀", fr: "Tout débloquer 🚀" }), url: `${v.appUrl}/app/plans?from=email` },
        footer: tr(l, {
          en: "You get this because practice e-mails are on in your Parlé 7 profile; you can turn them off there any time. Parlé 7 · hello@parle7.com",
          fr: "Vous recevez ce courriel parce que les courriels de pratique sont activés dans votre profil Parlé 7 ; vous pouvez les désactiver à tout moment. Parlé 7 · hello@parle7.com",
        }),
      };
    }
    case "engage_winback": {
      const d = v.idleDays ?? 2;
      return {
        subject: d >= 7
          ? tr(l, { en: "Your French is waiting for you", fr: "Votre français vous attend" }) + " 💙"
          : tr(l, { en: "🍁 Still aiming for NCLC 7? 5 minutes today", fr: "🍁 Toujours le NCLC 7 en tête ? 5 minutes aujourd’hui" }),
        preheader: tr(l, { en: "Pick up exactly where you left off. Your level and progress are saved.", fr: "Reprenez exactement où vous en étiez. Votre niveau et vos progrès sont enregistrés." }),
        heading: d >= 7 ? tr(l, { en: "We kept your place 💙", fr: "Nous avons gardé votre place 💙" }) : tr(l, { en: "Your PR dream is still on 🇨🇦", fr: "Votre rêve de RP est toujours là 🇨🇦" }),
        paras: [
          tr(l, {
            en: `It’s been ${d} days since your last practice. Life gets busy, we get it. But your goal hasn’t moved: NCLC 7 and a life in Canada. Five minutes is enough to keep your French warm: one listening set, a few words, or one short text.`,
            fr: `Cela fait ${d} jours depuis votre dernière pratique. La vie est chargée, on comprend. Mais votre objectif n’a pas bougé : le NCLC 7 et une vie au Canada. Cinq minutes suffisent pour garder votre français au chaud : une écoute, quelques mots ou un court texte.`,
          }),
          v.paying
            ? tr(l, { en: "Your Premium is active: every feature is waiting, including the speaking examiner.", fr: "Votre Premium est actif : toutes les fonctions vous attendent, y compris l’examinateur oral." })
            : tr(l, { en: "Writing, listening and vocabulary stay free.", fr: "L’écrit, l’écoute et le vocabulaire restent gratuits." }),
          ...phoneSteps(v, l),
        ],
        cta: { label: tr(l, { en: "Practise for 5 minutes ✨", fr: "Pratiquer 5 minutes ✨" }), url: `${v.appUrl}/app` },
        footer: tr(l, {
          en: "You get this because practice e-mails are on in your Parlé 7 profile; you can turn them off there any time. Parlé 7 · hello@parle7.com",
          fr: "Vous recevez ce courriel parce que les courriels de pratique sont activés dans votre profil Parlé 7 ; vous pouvez les désactiver à tout moment. Parlé 7 · hello@parle7.com",
        }),
      };
    }
    case "cancel_why": {
      const nth = Math.max(1, Math.min(3, v.nth ?? 1));
      const until = longDate(v.date, l, v.timezone);
      const foot = tr(l, {
        en: "You get this because practice e-mails are on in your Parlé 7 profile; you can turn them off there any time. Parlé 7 · hello@parle7.com",
        fr: "Vous recevez ce courriel parce que les courriels de pratique sont activés dans votre profil Parlé 7 ; vous pouvez les désactiver à tout moment. Parlé 7 · hello@parle7.com",
      });
      if (v.stage === "cancelled") {
        const subj: L[] = [
          { en: "💔 We miss you. Is NCLC 7 still your goal?", fr: "💔 Vous nous manquez. Le NCLC 7 est-il toujours votre objectif ?" },
          { en: "🍁 Still dreaming of Canada? Your progress is saved", fr: "🍁 Vous rêvez toujours du Canada ? Vos progrès sont gardés" },
          { en: "🇨🇦 Your PR dream is still waiting for you", fr: "🇨🇦 Votre rêve de RP vous attend toujours" },
        ];
        return {
          subject: tr(l, subj[nth - 1]),
          preheader: tr(l, { en: "Your Premium has ended, but your goal hasn’t. Come back whenever you’re ready.", fr: "Votre Premium est terminé, mais pas votre objectif. Revenez quand vous voulez." }),
          heading: tr(l, { en: "Your Premium has ended. Your dream hasn’t 🇨🇦", fr: "Votre Premium est terminé. Pas votre rêve 🇨🇦" }),
          paras: [
            tr(l, {
              en: "You started Parlé 7 for a reason: NCLC 7, more CRS points, and a life in Canada. Don’t you still want your PR? That goal is still within reach, and your level and progress are saved exactly where you left them.",
              fr: "Vous avez commencé Parlé 7 pour une raison : le NCLC 7, plus de points CRS et une vie au Canada. Vous voulez toujours votre RP ? Cet objectif reste à portée de main, et votre niveau et vos progrès sont gardés exactement où vous les avez laissés.",
            }),
            tr(l, {
              en: "Up to 50 CRS points depend on your French. The speaking examiner, the full feedback and every practice are one tap away.",
              fr: "Jusqu’à 50 points CRS dépendent de votre français. L’examinateur oral, la correction complète et toutes les pratiques sont à un geste.",
            }),
            tr(l, { en: "Writing, listening and vocabulary stay free in the meantime.", fr: "En attendant, l’écrit, l’écoute et le vocabulaire restent gratuits." }),
          ],
          cta: { label: tr(l, { en: "Come back to Premium 🍁", fr: "Revenir au Premium 🍁" }), url: `${v.appUrl}/app/plans` },
          note: tr(l, { en: "Something didn’t work for you? Just reply to this e-mail. We read every answer.", fr: "Quelque chose ne vous a pas convenu ? Répondez simplement à ce courriel. Nous lisons chaque réponse." }),
          footer: foot,
        };
      }
      const subj: L[] = [
        { en: "💔 You turned off auto-pay. Don’t you want your NCLC 7?", fr: "💔 Vous avez désactivé le paiement automatique. Vous ne voulez plus votre NCLC 7 ?" },
        { en: "🇨🇦 Don’t give up on your PR now", fr: "🇨🇦 N’abandonnez pas votre RP maintenant" },
        { en: `⏳ Your Premium stops${until ? ` on ${until}` : " soon"}`, fr: `⏳ Votre Premium s’arrête${until ? ` le ${until}` : " bientôt"}` },
      ];
      return {
        subject: tr(l, subj[nth - 1]),
        preheader: tr(l, { en: "Your Premium stays open until the end of your paid period. One tap keeps it going.", fr: "Votre Premium reste ouvert jusqu’à la fin de la période payée. Un geste le garde actif." }),
        heading: tr(l, { en: "Is NCLC 7 still the dream? 🍁", fr: "Le NCLC 7 est-il toujours votre rêve ? 🍁" }),
        paras: [
          tr(l, {
            en: `We saw you turned off auto-pay. Your Premium stays open${until ? ` until ${until}` : " until the end of the period you paid for"}, then it stops.`,
            fr: `Nous avons vu que vous avez désactivé le paiement automatique. Votre Premium reste ouvert${until ? ` jusqu’au ${until}` : " jusqu’à la fin de la période payée"}, puis il s’arrête.`,
          }),
          tr(l, {
            en: "But think about why you started: NCLC 7, more CRS points, and your PR in Canada. You’ve already done the hardest part, which is starting. Don’t let your plan stop halfway.",
            fr: "Mais pensez à la raison pour laquelle vous avez commencé : le NCLC 7, plus de points CRS et votre RP au Canada. Vous avez déjà fait le plus dur : commencer. Ne laissez pas votre plan s’arrêter à mi-chemin.",
          }),
          tr(l, {
            en: "Turning auto-pay back on takes one tap in Billing, and nothing changes in your plan or price. If something isn’t working for you, tell us why in the app, or simply reply to this e-mail.",
            fr: "Réactiver le paiement automatique prend un geste dans Facturation, et rien ne change dans votre forfait ni votre prix. Si quelque chose ne vous convient pas, dites-nous pourquoi dans l’app, ou répondez simplement à ce courriel.",
          }),
        ],
        cta: { label: tr(l, { en: "Keep my Premium 🇨🇦", fr: "Garder mon Premium 🇨🇦" }), url: `${v.appUrl}/app/billing` },
        footer: foot,
      };
    }
    case "sign_in_code":
      return {
        subject: v.code ? tr(l, { en: `${v.code} is your Parlé 7 code`, fr: `${v.code} est votre code Parlé 7` }) : tr(l, { en: "Your Parlé 7 code", fr: "Votre code Parlé 7" }),
        preheader: tr(l, { en: "Enter this code to sign in. It works for 1 hour.", fr: "Saisissez ce code pour vous connecter. Il est valable 1 heure." }),
        heading: tr(l, { en: "Your sign-in code", fr: "Votre code de connexion" }),
        paras: [tr(l, { en: "Enter this code in Parlé 7 to sign in:", fr: "Saisissez ce code dans Parlé 7 pour vous connecter :" })],
        code: v.code ?? "",
        cta: v.url ? { label: tr(l, { en: "Or sign in with one tap", fr: "Ou connectez-vous en un geste" }), url: v.url } : undefined,
        note: tr(l, {
          en: "The code and the button work for 1 hour. If you didn’t ask to sign in, you can ignore this e-mail: nobody can get in without the code.",
          fr: "Le code et le bouton sont valables 1 heure. Si vous n’avez pas demandé à vous connecter, ignorez ce courriel : personne ne peut entrer sans le code.",
        }),
        footer: tr(l, { en: "Parlé 7 · hello@parle7.com", fr: "Parlé 7 · hello@parle7.com" }),
      };
    case "sign_in": {
      const when = longDate(v.date, l, v.timezone, true);
      const rows: [string, string][] = [];
      if (when) rows.push([tr(l, { en: "When", fr: "Quand" }), when]);
      if (v.device) rows.push([tr(l, { en: "Device", fr: "Appareil" }), v.device]);
      if (v.place) rows.push([tr(l, { en: "Approximate location", fr: "Lieu approximatif" }), v.place]);
      return {
        subject: tr(l, { en: "New sign-in to Parlé 7", fr: "Nouvelle connexion à Parlé 7" }),
        preheader: tr(l, { en: "If this was you, there’s nothing to do.", fr: "Si c’était vous, vous n’avez rien à faire." }),
        heading: tr(l, { en: "You signed in", fr: "Nouvelle connexion" }),
        paras: [
          tr(l, { en: "Your Parlé 7 account was just signed in to. If this was you, there’s nothing to do.", fr: "Quelqu’un vient de se connecter à votre compte Parlé 7. Si c’était vous, vous n’avez rien à faire." }),
          tr(l, {
            en: "If it wasn’t you, sign out on all devices from your profile and reply to this e-mail so we can help.",
            fr: "Si ce n’était pas vous, déconnectez tous vos appareils depuis votre profil et répondez à ce courriel pour que nous puissions vous aider.",
          }),
        ],
        rows,
        cta: { label: tr(l, { en: "Open Parlé 7", fr: "Ouvrir Parlé 7" }), url: `${v.appUrl}/app` },
      };
    }
  }
}

const C = { blue: "#002654", red: "#F91D27", ink: "#0A1A50", slate: "#4b5878", line: "#e6e9f0", light: "#f4f6fa" };
const FONT = "'Quicksand','Segoe UI',Helvetica,Arial,sans-serif";

/** "each month" / "every 6 months" / "each year" */
function renewEvery(months: number | null | undefined, l: "en" | "fr") {
  const m = months ?? 1;
  if (m === 12) return l === "fr" ? "chaque année" : "each year";
  if (m > 1) return l === "fr" ? `tous les ${m} mois` : `every ${m} months`;
  return l === "fr" ? "chaque mois" : "each month";
}
function termText(months: number, l: "en" | "fr") {
  if (months === 12) return l === "fr" ? "1 an" : "1 year";
  return l === "fr" ? `${months} mois` : `${months} months`;
}

/** One more step for learners without notifications (or without the home-screen app), added to streak and come-back e-mails. */
function phoneSteps(v: EmailVars, l: "en" | "fr"): string[] {
  const home = v.installed === false && !!v.method && v.method !== "none";
  const off = v.notifications === false;
  if (!home && !off) return [];
  return [
    home
      ? off
        ? tr(l, { en: "📲 Two quick things so you never lose your place: put Parlé 7 on your home screen, then allow notifications.", fr: "📲 Deux petites choses pour ne jamais perdre le fil : mettez Parlé 7 sur votre écran d’accueil, puis autorisez les notifications." })
        : tr(l, { en: "📲 Put Parlé 7 on your home screen, so it opens like an app:", fr: "📲 Mettez Parlé 7 sur votre écran d’accueil, pour l’ouvrir comme une app :" })
      : tr(l, { en: "🔔 Notifications are off on your phone. Open Parlé 7 and tap “Allow” for one reminder a day, at the time you choose.", fr: "🔔 Les notifications sont désactivées sur votre téléphone. Ouvrez Parlé 7 et touchez « Autoriser » pour un rappel par jour, à l’heure que vous choisissez." }),
    ...(home ? installSteps(v.method, l).map((x, i) => `${i + 1}. ${x}`) : []),
  ];
}

export function render(kind: EmailKind, v: EmailVars): RenderedEmail {
  const l = v.locale === "fr" ? "fr" : "en";
  const vv = { ...v, locale: l } as EmailVars;
  const b = content(kind, vv);
  const name = firstName(v.name);
  const hello = name ? tr(l, { en: `Hi ${name},`, fr: `Bonjour ${name},` }) : tr(l, { en: "Hi,", fr: "Bonjour," });
  const test = v.livemode === false ? tr(l, { en: "Test mode: no real money moved.", fr: "Mode test : aucun argent réel n’a été déplacé." }) : "";
  const subject = v.livemode === false && kind !== "sign_in" ? `[Test] ${b.subject}` : b.subject;
  const footer = b.footer ?? tr(l, {
    en: "You’re getting this because it’s about your Parlé 7 account. Parlé 7 · hello@parle7.com",
    fr: "Vous recevez ce courriel parce qu’il concerne votre compte Parlé 7. Parlé 7 · hello@parle7.com",
  });
  const stopLabel = tr(l, { en: "Stop these e-mails", fr: "Arrêter ces courriels" });
  const rows = (b.rows ?? []).filter(([, val]) => val);

  const html = `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.light};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(b.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.light};"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;border:1px solid ${C.line};">
<tr><td style="padding:28px 32px 8px 32px;"><a href="${esc(v.appUrl)}" style="text-decoration:none;"><img src="${esc(v.appUrl)}/email/logo.png" width="166" height="44" alt="Parlé 7" style="display:block;border:0;width:166px;height:44px;"></a></td></tr>
<tr><td style="padding:16px 32px 0 32px;font-family:${FONT};color:${C.ink};">
<h1 style="margin:0 0 16px 0;font-size:24px;line-height:1.25;font-weight:700;color:${C.blue};">${esc(b.heading)}</h1>
<p style="margin:0 0 12px 0;font-size:16px;line-height:1.55;">${esc(hello)}</p>
${b.paras.map((p) => `<p style="margin:0 0 12px 0;font-size:16px;line-height:1.55;">${esc(p)}</p>`).join("\n")}
</td></tr>
${
  b.hero
    ? `<tr><td style="padding:12px 32px 4px 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.blue};border-radius:16px;"><tr><td align="center" style="padding:28px 20px 24px 20px;font-family:${FONT};color:#ffffff;">
${b.hero.photo ? `<a href="${esc(b.hero.url)}"><img src="${esc(b.hero.photo)}" width="168" height="168" alt="${esc(b.hero.name)}" style="display:block;border:4px solid #ffffff;width:168px;height:168px;border-radius:88px;object-fit:cover;object-position:50% 25%;"></a>` : ""}
<div style="padding-top:16px;font-size:24px;line-height:1.25;font-weight:700;">${esc(b.hero.name)}</div><div style="padding-top:4px;font-size:16px;line-height:1.4;">${esc(b.hero.line)}</div>
</td></tr></table></td></tr>`
    : ""
}
${
  b.people?.length
    ? `<tr><td style="padding:8px 32px 0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${b.people.map((p) => `<tr><td width="64" valign="top" style="padding:8px 0;">${p.photo ? `<a href="${esc(p.url)}"><img src="${esc(p.photo)}" width="64" height="64" alt="" style="display:block;border:0;width:64px;height:64px;border-radius:32px;object-fit:cover;object-position:50% 35%;"></a>` : ""}</td><td valign="middle" style="padding:8px 0 8px 16px;font-family:${FONT};font-size:15px;line-height:1.45;color:${C.ink};"><a href="${esc(p.url)}" style="font-size:17px;font-weight:700;color:${C.blue};text-decoration:none;">${esc(p.name)}</a><br>${esc(p.line)}</td></tr>`).join("\n")}
</table></td></tr>`
    : ""
}
${
  b.more?.length
    ? `<tr><td style="padding:12px 32px 0 32px;font-family:${FONT};color:${C.ink};">
${b.more.map((p) => (p.startsWith("# ") ? `<h2 style="margin:12px 0 8px 0;font-size:18px;line-height:1.3;font-weight:700;color:${C.blue};">${esc(p.slice(2))}</h2>` : `<p style="margin:0 0 8px 0;font-size:16px;line-height:1.55;">${esc(p)}</p>`)).join("\n")}
</td></tr>`
    : ""
}
${
  b.code
    ? `<tr><td style="padding:8px 32px 0 32px;"><div style="background:${C.light};border-radius:14px;padding:18px 12px;text-align:center;font-family:${FONT};font-size:36px;font-weight:700;letter-spacing:10px;color:${C.blue};">${esc(b.code)}</div></td></tr>`
    : ""
}
${
  rows.length
    ? `<tr><td style="padding:8px 32px 0 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.light};border-radius:12px;">
${rows.map(([k, val]) => `<tr><td style="padding:10px 16px;white-space:nowrap;font-family:${FONT};font-size:14px;color:${C.slate};">${esc(k)}</td><td align="right" style="padding:10px 16px;font-family:${FONT};font-size:14px;font-weight:700;color:${C.ink};">${esc(val)}</td></tr>`).join("\n")}
</table></td></tr>`
    : ""
}
${
  b.cta
    ? `<tr><td style="padding:24px 32px 0 32px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:12px;background:${C.blue};">
<a href="${esc(b.cta.url)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">${esc(b.cta.label)}</a>
</td></tr></table></td></tr>`
    : ""
}
${b.note ? `<tr><td style="padding:20px 32px 0 32px;font-family:${FONT};font-size:14px;line-height:1.5;color:${C.slate};">${esc(b.note)}</td></tr>` : ""}
${test ? `<tr><td style="padding:16px 32px 0 32px;font-family:${FONT};font-size:13px;color:#6b4b00;">${esc(test)}</td></tr>` : ""}
<tr><td style="padding:28px 32px 28px 32px;"><div style="border-top:1px solid ${C.line};padding-top:16px;font-family:${FONT};font-size:12px;line-height:1.5;color:${C.slate};">${esc(footer)}${v.stopUrl ? ` <a href="${esc(v.stopUrl)}" style="color:${C.slate};">${esc(stopLabel)}</a>` : ""}</div></td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    b.heading,
    "",
    hello,
    ...b.paras,
    ...(b.hero ? ["", `${b.hero.name}: ${b.hero.line}`] : []),
    ...(b.people ?? []).flatMap((p) => ["", `${p.name}: ${p.line}`, p.url]),
    ...(b.more ?? []).flatMap((p) => (p.startsWith("# ") ? ["", p.slice(2)] : [p])),
    ...(b.code ? ["", b.code, ""] : []),
    ...(rows.length ? ["", ...rows.map(([k, val]) => `${k}: ${val}`)] : []),
    ...(b.cta ? ["", `${b.cta.label}: ${b.cta.url}`] : []),
    ...(b.note ? ["", b.note] : []),
    ...(test ? ["", test] : []),
    "",
    "—",
    footer,
    ...(v.stopUrl ? [`${stopLabel}: ${v.stopUrl}`] : []),
  ].join("\n");

  return { subject, html, text };
}

/** One billing outbox row (as returned by `email_outbox_claim`). */
export interface OutboxRow {
  id: string;
  kind: string;
  ref: string;
  data: Record<string, unknown> | null;
  email: string | null;
  name: string | null;
  locale: string | null;
  timezone: string | null;
  livemode: boolean | null;
  invoice: { number?: string | null; total?: number | null; amount_due?: number | null; currency?: string | null; url?: string | null; pdf?: string | null; period_end?: string | null } | null;
  subscription: { status?: string | null; period_end?: string | null; cancel_at_period_end?: boolean | null; plan?: string | null } | null;
  user_id?: string | null;
}

/** Billing event → e-mail. `null` = this event doesn't send one (it is marked skipped). */
export function fromOutbox(r: OutboxRow, appUrl: string): { kind: EmailKind; vars: EmailVars } | null {
  const d = r.data ?? {};
  const num = (x: unknown) => (x == null || x === "" ? null : Number(x));
  const base: EmailVars = { locale: r.locale === "fr" ? "fr" : "en", name: r.name, timezone: r.timezone, appUrl, livemode: r.livemode };
  const inv = r.invoice;
  switch (r.kind) {
    case "invoice_paid": {
      const total = num(d.total) ?? num(inv?.total);
      if (!total || total <= 0) return null; // $0 invoices (100% coupons, prorations) get no receipt
      return {
        kind: "receipt",
        vars: { ...base, amount: total, currency: (d.currency as string) ?? inv?.currency, invoiceNumber: inv?.number, invoiceUrl: inv?.url, invoicePdf: inv?.pdf, date: r.subscription?.cancel_at_period_end ? null : (r.subscription?.period_end ?? null) },
      };
    }
    case "payment_succeeded": {
      const amount = num(d.amount);
      if (!amount || amount <= 0) return null;
      return { kind: "receipt", vars: { ...base, amount, currency: d.currency as string } };
    }
    case "subscription_active": {
      const prev = (d.previous as string | null) ?? null;
      // a fresh start (or a trial converting); a recovered past-due payment already got its receipt
      if (prev && !["incomplete", "trialing", "incomplete_expired", "canceled"].includes(prev)) return null;
      return { kind: "subscription_started", vars: { ...base, date: r.subscription?.period_end ?? null, plan: String(r.subscription?.plan ?? "").startsWith("pro") ? "pro" : "premium", months: monthsOf(r.subscription?.plan) } };
    }
    case "plan_upgraded":
      // Premium -> Pro inside the same subscription (no new checkout): same welcome, worded as an upgrade
      return { kind: "subscription_started", vars: { ...base, date: r.subscription?.period_end ?? null, plan: String(d.plan ?? "").startsWith("pro") ? "pro" : "premium", months: monthsOf(String(d.plan ?? "")), upgraded: true } };
    case "payment_failed":
      return { kind: "payment_failed", vars: { ...base, amount: num(inv?.amount_due), currency: inv?.currency, invoiceUrl: inv?.url } };
    case "payment_action_required":
      return { kind: "payment_action", vars: { ...base, amount: num(inv?.amount_due), currency: inv?.currency, invoiceUrl: inv?.url } };
    case "subscription_cancel_scheduled": {
      const until = (d.access_until as string) ?? r.subscription?.period_end ?? null;
      // already over (seen late, e.g. by the daily repair job): the "ended" e-mail covers it
      if (r.subscription?.status === "canceled" || (until && new Date(until).getTime() < Date.now())) return null;
      if (r.subscription && r.subscription.cancel_at_period_end === false) return null; // resumed before we sent it
      return { kind: "cancel_scheduled", vars: { ...base, date: until } };
    }
    case "subscription_canceled":
      return { kind: "subscription_ended", vars: base };
    case "refund":
      return { kind: "refund", vars: { ...base, amount: num(d.amount), currency: d.currency as string, fullRefund: d.full === true, reference: r.ref ?? null } };
    default:
      return null; // trialing / past_due / unpaid / incomplete / disputes: no learner e-mail
  }
}

/** "Chrome on Windows" style label from a user agent. Never stores the raw string in the e-mail. */
export function deviceLabel(ua: string | null | undefined, l: Locale = "en") {
  const s = ua ?? "";
  if (!s) return "";
  const browser = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /SamsungBrowser/.test(s) ? "Samsung Internet" : /Firefox\//.test(s) ? "Firefox" : /Chrome\//.test(s) ? "Chrome" : /Safari\//.test(s) ? "Safari" : "";
  const os = /iPhone|iPad|iPod/.test(s) ? (/iPad/.test(s) ? "iPad" : "iPhone") : /Android/.test(s) ? "Android" : /Windows/.test(s) ? "Windows" : /Mac OS X|Macintosh/.test(s) ? "Mac" : /CrOS/.test(s) ? "Chromebook" : /Linux/.test(s) ? "Linux" : "";
  if (browser && os) return l === "fr" ? `${browser} sur ${os}` : `${browser} on ${os}`;
  return browser || os;
}

/** The steps for the learner's last browser, in the e-mail (same words as the in-app guide, short). */
export function installSteps(method: string | null | undefined, l: Locale): string[] {
  const en: Record<string, string[]> = {
    ios_safari_26: ["In Safari, tap ••• at the bottom right.", "Tap Share, then “Add to Home Screen”.", "Keep “Open as Web App” on and tap Add."],
    ios_safari: ["In Safari, tap Share (the square with an arrow) at the bottom.", "Tap “Add to Home Screen”.", "Tap Add."],
    ipad_safari: ["In Safari, tap Share at the top right.", "Tap “Add to Home Screen”.", "Tap Add."],
    ios_chrome: ["In Chrome, tap Share in the address bar.", "Tap “Add to Home Screen”.", "Tap Add."],
    android_chrome: ["In Chrome, tap ⋮ at the top right.", "Tap “Add to home screen” (or “Install app”).", "Tap Install."],
    android_samsung: ["In Samsung Internet, tap ≡ at the bottom right.", "Tap “Add page to”, then “Home screen”.", "Tap Add."],
    android_firefox: ["In Firefox, tap ⋮.", "Tap “Add to Home screen”.", "Tap Add."],
    desktop_chromium: ["Open parle7.com in Chrome or Edge.", "Click the install icon at the right of the address bar.", "Click Install."],
    mac_safari: ["Open parle7.com in Safari.", "Click File › Add to Dock.", "Click Add."],
  };
  const fr: Record<string, string[]> = {
    ios_safari_26: ["Dans Safari, touchez ••• en bas à droite.", "Touchez Partager, puis « Sur l’écran d’accueil ».", "Gardez « Ouvrir comme app web » activé et touchez Ajouter."],
    ios_safari: ["Dans Safari, touchez Partager (le carré avec une flèche) en bas.", "Touchez « Sur l’écran d’accueil ».", "Touchez Ajouter."],
    ipad_safari: ["Dans Safari, touchez Partager en haut à droite.", "Touchez « Sur l’écran d’accueil ».", "Touchez Ajouter."],
    ios_chrome: ["Dans Chrome, touchez Partager dans la barre d’adresse.", "Touchez « Sur l’écran d’accueil ».", "Touchez Ajouter."],
    android_chrome: ["Dans Chrome, touchez ⋮ en haut à droite.", "Touchez « Ajouter à l’écran d’accueil » (ou « Installer l’application »).", "Touchez Installer."],
    android_samsung: ["Dans Samsung Internet, touchez ≡ en bas à droite.", "Touchez « Ajouter la page à », puis « Écran d’accueil ».", "Touchez Ajouter."],
    android_firefox: ["Dans Firefox, touchez ⋮.", "Touchez « Ajouter à l’écran d’accueil ».", "Touchez Ajouter."],
    desktop_chromium: ["Ouvrez parle7.com dans Chrome ou Edge.", "Cliquez sur l’icône d’installation à droite de la barre d’adresse.", "Cliquez sur Installer."],
    mac_safari: ["Ouvrez parle7.com dans Safari.", "Cliquez sur Fichier › Ajouter au Dock.", "Cliquez sur Ajouter."],
  };
  const table = l === "fr" ? fr : en;
  return table[method ?? ""] ?? (l === "fr"
    ? ["Ouvrez parle7.com dans Safari (iPhone) ou Chrome (Android).", "Ouvrez le menu de partage ou ⋮.", "Choisissez « Ajouter à l’écran d’accueil »."]
    : ["Open parle7.com in Safari (iPhone) or Chrome (Android).", "Open the Share menu or ⋮.", "Choose “Add to Home Screen”."]);
}
