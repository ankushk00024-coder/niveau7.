import type { Bi } from "@/lib/i18n";

/** What every paid plan includes (Premium). One list for the pricing page, the in-app plans page and the limit screen. */
export const PREMIUM_LIST: Bi[] = [
  { en: "Speaking practice with an AI examiner, at your level", fr: "L’oral avec un examinateur IA, à votre niveau" },
  { en: "Reading, writing and listening practice with feedback", fr: "Lecture, écrit et écoute avec corrections" },
  { en: "Pronunciation checks, sound by sound", fr: "Prononciation vérifiée, son par son" },
  { en: "Vocabulary with pictures and the whole French from zero course", fr: "Vocabulaire en images et tout le cours de français depuis zéro" },
  { en: "Level test and a daily plan for your weakest skill", fr: "Test de niveau et plan quotidien sur votre point faible" },
  { en: "Unlimited English translations of every question", fr: "Traductions en anglais illimitées" },
  { en: "Repeat mistakes, opinion practice, story mode and duels", fr: "Erreurs fréquentes, défendre une opinion, mode histoire et duels" },
  { en: "Study with friends, streaks and reminders", fr: "Étudier avec des amis, séries et rappels" },
];

/** Only in Pro (shown crossed out on Premium). */
export const PRO_LIST: Bi[] = [
  { en: "Full mock tests: the whole TEF or TCF Canada, timed like the real exam and built by AI for your level", fr: "Examens blancs complets : tout le TEF ou le TCF Canada, chronométré comme le vrai, créé par l’IA pour votre niveau" },
  { en: "PDF question packs on the themes that come up most, to download and print", fr: "Recueils de questions PDF sur les thèmes les plus fréquents, à télécharger et imprimer" },
  { en: "Early access to every new feature", fr: "Accès en avant-première à chaque nouvelle fonction" },
];

/** Short names for the crossed-out lines on Premium. */
export const PRO_SHORT: Bi[] = [
  { en: "Full mock tests built for your level", fr: "Examens blancs complets à votre niveau" },
  { en: "PDF question packs", fr: "Recueils de questions PDF" },
  { en: "Early access to new features", fr: "Accès en avant-première aux nouveautés" },
];

/** What stays free for everyone. */
export const FREE_LIST: Bi[] = [
  { en: "Writing and listening practice", fr: "Écrit et écoute" },
  { en: "Vocabulary with pictures", fr: "Vocabulaire en images" },
  { en: "French from zero: the first 4 lessons", fr: "Français depuis zéro : les 4 premières leçons" },
  { en: "CRS calculator and score translator", fr: "Calculateur CRS et convertisseur de scores" },
  { en: "Every other feature: 5 minutes a day", fr: "Toutes les autres fonctions : 5 minutes par jour" },
];
