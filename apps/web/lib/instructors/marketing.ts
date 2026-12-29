/**
 * Marketing material for teachers. First item: a personal "welcome" script they read on camera; they send back a link to the video and
 * Parlé 7 posts it with them on Instagram. Pure and shared by the dashboard, the admin card, the e-mail and the server.
 */
import { isAdvisor } from "./shared";
import type { TeacherProfile } from "./teacher";

/** One part of the video: the words to say and what to do on camera. */
export interface Scene { say: string; show: string }
export interface Script { scenes: Scene[]; caption: string }
/** draft = only the team sees it; sent = in the teacher's dashboard; received = their video is waiting for us. */
export type MarketingStatus = "draft" | "sent" | "received" | "changes" | "accepted";
export interface MarketingItem {
  item: "welcome";
  script: Script;
  status: MarketingStatus;
  sent_at: string | null;
  seen_at: string | null;
  video_url: string | null;
  instagram: string | null;
  consent_at: string | null;
  video_at: string | null;
  note: string | null;
  updated_at: string;
}

const text = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
/** Trimmed to our own shape; empty parts disappear. */
export function tidyScript(s: Script): Script {
  return { scenes: (Array.isArray(s?.scenes) ? s.scenes : []).slice(0, 10).map((x) => ({ say: text(x?.say, 600), show: text(x?.show, 200) })).filter((x) => x.say), caption: text(s?.caption, 1000) };
}
/** Reading time at a calm speaking pace (about 2.4 words a second), to the nearest 5 seconds. */
export const seconds = (s: Script) => Math.max(5, Math.round(s.scenes.reduce((n, x) => n + x.say.split(/\s+/).filter(Boolean).length, 0) / 2.4 / 5) * 5);
export const spoken = (s: Script) => s.scenes.map((x) => x.say).join("\n\n");

/** The link to their video (Google Drive, Dropbox, iCloud, WeTransfer…). null when it isn't a web address. */
export function videoLink(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username && !u.password && u.href.length <= 500 ? u.href : null;
  } catch {
    return null;
  }
}
/** "@name", "name" or an instagram.com link → "name". "" when left empty, null when it can't be an Instagram name. */
export function instagramName(raw: string): string | null {
  const s = raw.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").split(/[/?#]/)[0].replace(/^@/, "");
  return !s && !raw.trim() ? "" : /^[A-Za-z0-9._]{1,30}$/.test(s) ? s : null;
}

const list = (x: string[]) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} and ${x[x.length - 1]}`);
const nice = (s: string | null) => (s && s === s.toUpperCase() ? s.charAt(0) + s.slice(1).toLowerCase() : s);
/** A first version from the facts on the profile, for the team to make more personal before sending. Never a promise, never a price. */
export function starterScript(p: Pick<TeacherProfile, "name" | "city" | "country" | "years_teaching" | "learners_taught" | "exams" | "languages" | "formats">): Script {
  const first = p.name.trim().split(/\s+/)[0] || p.name;
  const advisor = isAdvisor(p);
  const place = [nice(p.city), p.country].filter(Boolean).join(", ");
  const exams = p.exams.slice(0, 2);
  const years = p.years_teaching ?? 0;
  const about = advisor
    ? `I help learners plan their ${list(exams) || "French"} exam${p.learners_taught ? `, and I have already helped ${p.learners_taught} people` : ""}.`
    : `I have been teaching French for ${years < 1 ? "less than a year" : years === 1 ? "a year" : `${years} years`}${p.learners_taught ? `, with ${p.learners_taught} learners so far` : ""}.`;
  const talk = p.languages.filter((x) => x !== "French");
  return {
    scenes: [
      { say: `Bonjour ! Hi, I’m ${first}${place ? `, from ${place}` : ""}.`, show: "Smile and look into the camera." },
      { say: `${about}${!advisor && exams.length ? ` I prepare learners for ${list(exams)}.` : ""}`, show: "Speak as you would to a new learner." },
      ...(talk.length ? [{ say: `If French still feels hard, don’t worry. We can talk about it in ${list(talk)} too.`, show: "Slow down here." }] : []),
      { say: `I’m now on Parlé 7 as ${advisor ? "an exam advisor" : "an instructor"}. Open parle7.com, go to Instructors, choose my name and book ${advisor ? "a call" : "a session"} with me.`, show: "Hold up your phone with Parlé 7 open, if you can." },
      { say: "See you soon. À bientôt !", show: "Wave, and stay still for two seconds." },
    ],
    caption: `Meet ${first}, ${advisor ? "exam advisor" : "French instructor"} on Parlé 7. Open parle7.com, sign in, then go to Instructors to book with ${first}.`,
  };
}

type L = { en: string; fr: string };
export const FILMING: L[] = [
  { en: "Hold your phone upright, at eye level.", fr: "Tenez votre téléphone à la verticale, à hauteur des yeux." },
  { en: "Face a window. Keep the light in front of you, never behind.", fr: "Placez-vous face à une fenêtre : la lumière devant vous, jamais derrière." },
  { en: "Choose a quiet room with a plain background.", fr: "Choisissez une pièce calme avec un fond simple." },
  { en: "Say it in your own words. Small mistakes are fine.", fr: "Dites-le avec vos mots. De petites erreurs, ce n’est pas grave." },
  { en: "Send the original video, with no music, text or filters. We add those.", fr: "Envoyez la vidéo d’origine, sans musique, texte ni filtre. Nous les ajoutons." },
];
export const AVOID: L[] = [
  { en: "Don’t promise a score, a level by a date, a visa or PR.", fr: "Ne promettez jamais un résultat, un niveau à une date précise, un visa ou la résidence permanente." },
  { en: "Don’t give your phone number, e-mail or other ways to pay.", fr: "Ne donnez pas votre numéro, votre courriel ni un autre moyen de payer." },
  { en: "Don’t name a student or show their results without their permission.", fr: "Ne nommez pas un élève et ne montrez pas ses résultats sans sa permission." },
];
