/**
 * The e-mails and phone notifications a learner gets around a free demo call (EN/FR, pure words, tested). Times are on the learner's own
 * clock. The database decides what is due (public.demo_mail_claim); lib/instructors/server/demo-mail.ts sends it.
 */
import type { Block, Locale } from "@/lib/email/templates";
import { DEMO_MINUTES } from "./intro";
import { inZone } from "./zones";

export type DemoMailKind = "confirmed" | "day" | "hours" | "soon" | "missed" | "dropped" | "off";
export interface DemoCall {
  kind: DemoMailKind;
  instructor: string;
  starts_at: string;
  timezone: string;
  meet_url: string | null;
  /** How many demos this learner missed in the last 60 days, this one included. */
  missed: number;
  /** Their conversation with the teacher, and the teacher's profile. */
  chat: string;
  profile: string;
}

export function demoMail(d: DemoCall, l: Locale, now = Date.now()): Block & { push: { title: string; body: string; url: string } } {
  const tr = (en: string, fr: string) => (l === "fr" ? fr : en);
  const first = d.instructor.split(/\s+/)[0];
  const when = inZone(d.starts_at, d.timezone, l === "fr");
  const mins = (new Date(d.starts_at).getTime() - now) / 60_000;
  const hours = Math.max(1, Math.round(mins / 60));
  const mk = (title: string, line: string, paras: string[], cta: { label: string; url: string }, x: Partial<Block> = {}) => ({
    subject: title, preheader: line, heading: title, paras, cta, footer: "Parlé 7 · hello@parle7.com", ...x, push: { title, body: line, url: cta.url.startsWith("https://meet.google.com") ? d.chat : cta.url },
  });
  const ahead: Partial<Block> = {
    rows: [[tr("When", "Quand"), when], [tr("Length", "Durée"), tr(`${DEMO_MINUTES} minutes, free`, `${DEMO_MINUTES} minutes, gratuit`)], ...(d.meet_url ? [["Google Meet", d.meet_url] as [string, string]] : [])],
    note: tr(`Can’t make it? Open your demo and tap “Cancel demo”, so ${first} can give the time to someone else.`, `Un empêchement ? Ouvrez votre démo et touchez « Annuler la démo » : ${first} pourra proposer cette heure à quelqu’un d’autre.`),
  };
  const see = { label: tr("See my demo", "Voir ma démo"), url: d.chat };
  const again = { label: tr("Choose another time", "Choisir une autre heure"), url: d.profile };
  switch (d.kind) {
    case "confirmed":
      return mk(tr(`Your demo with ${first} is confirmed`, `Votre démo avec ${first} est confirmée`), when, [
        tr(`${first} will meet you on Google Meet. Say what you need for your exam, ask your questions, and decide after.`, `${first} vous attend sur Google Meet. Dites ce qu’il vous faut pour votre examen, posez vos questions, et décidez ensuite.`),
        tr("We’ll remind you before it starts.", "Nous vous le rappellerons avant le début."),
      ], see, ahead);
    case "day":
      return mk(tr(`Reminder: your demo with ${first}`, `Rappel : votre démo avec ${first}`), when, [
        tr(`Your free demo with ${first} is coming up. ${first} is keeping this time for you.`, `Votre démo gratuite avec ${first} approche. ${first} garde cette heure pour vous.`),
        tr("Tip: think of one or two questions about your exam before you join.", "Conseil : préparez une ou deux questions sur votre examen avant de vous connecter."),
      ], see, ahead);
    case "hours":
      return mk(tr(`In about ${hours} hour${hours > 1 ? "s" : ""}: your demo with ${first}`, `Dans environ ${hours} heure${hours > 1 ? "s" : ""} : votre démo avec ${first}`), when, [
        tr("You only need your phone or computer and a quiet place. The Google Meet link is below.", "Il vous faut seulement votre téléphone ou votre ordinateur et un endroit calme. Le lien Google Meet est ci-dessous."),
      ], see, ahead);
    case "soon":
      return mk(tr(`Starting soon: your demo with ${first}`, `Ça commence bientôt : votre démo avec ${first}`), when, [
        tr(`Your demo starts in about ${Math.max(5, Math.round(mins / 5) * 5)} minutes. Tap the button to join ${first} on Google Meet.`, `Votre démo commence dans environ ${Math.max(5, Math.round(mins / 5) * 5)} minutes. Touchez le bouton pour rejoindre ${first} sur Google Meet.`),
      ], d.meet_url ? { label: tr("Join on Google Meet", "Rejoindre sur Google Meet"), url: d.meet_url } : see, ahead);
    case "missed": {
      const open = d.missed < 2;
      return mk(tr(`We missed you at your demo with ${first}`, `Nous ne vous avons pas vu à votre démo avec ${first}`), open ? tr("It happens. You can choose another time.", "Ça arrive. Vous pouvez choisir une autre heure.") : tr(`You can still write to ${first}.`, `Vous pouvez toujours écrire à ${first}.`), [
        tr(`${first} told us you couldn’t join the demo on ${when}. It happens to everyone.`, `${first} nous a dit que vous n’avez pas pu rejoindre la démo du ${when}. Ça arrive à tout le monde.`),
        open
          ? tr("Your free demo is still there for you. Choose a time that suits you better, and cancel it if something comes up.", "Votre démo gratuite vous attend toujours. Choisissez une heure qui vous convient mieux, et annulez-la si vous avez un empêchement.")
          : tr(`This was the second demo you couldn’t join, so free demos are closed for you for now. You can still write to ${first} and plan a lesson.`, `C’est la deuxième démo que vous ne pouvez pas rejoindre : les démos gratuites vous sont fermées pour le moment. Vous pouvez toujours écrire à ${first} et prévoir un cours.`),
      ], open ? again : { label: tr(`Write to ${first}`, `Écrire à ${first}`), url: d.chat }, { note: tr("You were there? Reply to this e-mail and we’ll correct it.", "Vous étiez là ? Répondez à ce courriel et nous corrigerons.") });
    }
    case "dropped":
      return mk(tr(`Your demo with ${first} won’t take place`, `Votre démo avec ${first} n’aura pas lieu`), when, [
        tr(`${first} didn’t confirm your demo in time, so we cancelled it. You don’t need to wait for it. We’re sorry.`, `${first} n’a pas confirmé votre démo à temps : nous l’avons annulée. Inutile de l’attendre. Nous en sommes désolés.`),
        tr("You can choose another time, or meet another teacher.", "Vous pouvez choisir une autre heure, ou rencontrer un autre professeur."),
      ], again);
    case "off":
      return mk(tr(`${first} had to cancel your demo`, `${first} a dû annuler votre démo`), when, [
        tr(`${first} can’t make it at this time. We’re sorry for the change.`, `${first} ne peut pas à cette heure. Désolés pour ce changement.`),
        tr("Your free demo is still there for you: choose another time.", "Votre démo gratuite vous attend toujours : choisissez une autre heure."),
      ], again);
  }
}
