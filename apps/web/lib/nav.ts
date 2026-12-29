/**
 * One navigation map for the learner app: the desktop sidebar and the phone menu sheet render the same groups in the
 * same order, so a feature is always in the same place on every device.
 */
import { AudioLines, Bell, FileText, Gem, GraduationCap, MessagesSquare, Shapes, Sprout, BookHeart, BookOpen, CalendarRange, CreditCard, Dna, Dumbbell, Flame, Ghost, Headphones, Home, Medal, Mic, PenLine, Radar, Swords, Trophy, Users } from "lucide-react";
import type { Bi } from "@/lib/i18n";

export type NavItem = { href: string; label: Bi; icon: typeof Home };
export type NavGroup = { title: Bi | null; items: NavItem[] };

export const MAIN_TABS: NavItem[] = [
  { href: "/app", label: { en: "Home", fr: "Accueil" }, icon: Home },
  { href: "/app/train", label: { en: "Practice", fr: "Pratique" }, icon: Dumbbell },
  { href: "/app/plan", label: { en: "Plan", fr: "Plan" }, icon: CalendarRange },
  { href: "/app/squad", label: { en: "Squad", fr: "Escouade" }, icon: Users },
];

/** The phone's bottom bar: the main tabs with Teachers in third place (laptops have their own row for it). Short labels: six tabs share 320 px. */
export const PHONE_TABS: NavItem[] = [
  ...MAIN_TABS.slice(0, 2),
  { href: "/app/instructors", label: { en: "Teachers", fr: "Profs" }, icon: GraduationCap },
  ...MAIN_TABS.slice(2),
];

export const NAV_GROUPS: NavGroup[] = [
  {
    title: { en: "Start here", fr: "Commencer ici" },
    items: [
      { href: "/app/basics", label: { en: "French from zero", fr: "Français depuis zéro" }, icon: Sprout },
      { href: "/app/vocab", label: { en: "Vocabulary", fr: "Vocabulaire" }, icon: Shapes },
    ],
  },
  {
    title: { en: "The four skills", fr: "Les quatre compétences" },
    items: [
      { href: "/app/speak", label: { en: "Speaking", fr: "Oral" }, icon: Mic },
      { href: "/app/write", label: { en: "Writing", fr: "Écrit" }, icon: PenLine },
      { href: "/app/listen", label: { en: "Listening", fr: "Écoute" }, icon: Headphones },
      { href: "/app/read", label: { en: "Reading", fr: "Lecture" }, icon: BookOpen },
    ],
  },
  {
    title: { en: "Exam preparation", fr: "Préparation à l’examen" },
    items: [
      { href: "/app/mock", label: { en: "Full mock test", fr: "Examen blanc complet" }, icon: Trophy },
      { href: "/app/pdfs", label: { en: "PDF question packs", fr: "Recueils PDF" }, icon: FileText },
      { href: "/app/diagnostic", label: { en: "Level test", fr: "Test de niveau" }, icon: Radar },
      { href: "/app/ghost", label: { en: "Beat your score", fr: "Battre votre score" }, icon: Ghost },
    ],
  },
  {
    title: { en: "Skill drills", fr: "Exercices ciblés" },
    items: [
      { href: "/app/shadow", label: { en: "Pronunciation", fr: "Prononciation" }, icon: AudioLines },
      { href: "/app/genome", label: { en: "Repeat mistakes", fr: "Erreurs fréquentes" }, icon: Dna },
      { href: "/app/armour", label: { en: "Opinion practice", fr: "Défendre une opinion" }, icon: Swords },
    ],
  },
  {
    title: { en: "Personal teacher", fr: "Professeur particulier" },
    items: [
      { href: "/app/instructors", label: { en: "Instructors", fr: "Professeurs" }, icon: GraduationCap },
      { href: "/app/instructors/messages", label: { en: "My messages", fr: "Mes messages" }, icon: MessagesSquare },
    ],
  },
  {
    title: { en: "Play and compete", fr: "Jouer et se mesurer" },
    items: [
      { href: "/app/story", label: { en: "Story mode", fr: "Mode histoire" }, icon: BookHeart },
      { href: "/app/duels", label: { en: "Duels", fr: "Duels" }, icon: Swords },
    ],
  },
  {
    title: { en: "Your progress", fr: "Vos progrès" },
    items: [
      { href: "/app/streak", label: { en: "Streak", fr: "Série" }, icon: Flame },
      { href: "/app/results", label: { en: "Exam results", fr: "Résultats d’examen" }, icon: Medal },
      { href: "/app/notifications", label: { en: "Notifications", fr: "Notifications" }, icon: Bell },
    ],
  },
  {
    title: { en: "Plans", fr: "Forfaits" },
    items: [
      { href: "/app/plans", label: { en: "Plans and pricing", fr: "Forfaits et prix" }, icon: Gem },
      { href: "/app/billing", label: { en: "Billing", fr: "Facturation" }, icon: CreditCard },
    ],
  },
];

/** Which main tab a route belongs to (for the highlighted tab). */
export function tabFor(path: string): string | null {
  if (path === "/app") return "/app";
  if (path.startsWith("/app/plan") || path.startsWith("/app/tools")) return "/app/plan";
  if (path.startsWith("/app/squad")) return "/app/squad";
  if (path.startsWith("/app/instructors")) return "/app/instructors";
  if (/^\/app\/(train|basics|vocab|pdfs|write|speak|attempts|diagnostic|genome|armour|listen|read|sets|mock|ghost|story|shadow|duels)/.test(path)) return "/app/train";
  return null;
}

/** Exact or nested match for a sidebar/menu item. */
export function itemActive(href: string, path: string) {
  if (href === "/app/instructors" && path.startsWith("/app/instructors/messages")) return false;
  return path === href || path.startsWith(`${href}/`) || (href === "/app/write" && path.startsWith("/app/attempts"));
}

/**
 * Task screens (a question set, an exam, a speaking session, an editor): the phone tab bar steps aside so the
 * question and its Back / Check / Next buttons own the screen.
 */
export function isFocusRoute(path: string) {
  return /^\/app\/(basics\/(?!guide)[^/]+|vocab\/session|sets\/[^/]+|mock\/[^/]+|speak\/session\/[^/]+|speak\/guided\/[^/]+|diagnostic\/(listening|reading|speaking|writing)|write\/[^/]+|story\/[^/]+|reviews\/[^/]+|results\/new|ghost\/compare|instructors\/messages)$/.test(path);
}

/** Where "Back" goes from a task screen when there is no history (opened from a link). */
export function parentOf(path: string) {
  if (path.startsWith("/app/basics/")) return "/app/basics";
  if (path.startsWith("/app/vocab/")) return "/app/vocab";
  if (path.startsWith("/app/sets/")) return "/app/train";
  if (path.startsWith("/app/mock/")) return "/app/mock";
  if (path.startsWith("/app/speak/guided/")) return "/app/speak/guided";
  if (path.startsWith("/app/speak/session/")) return "/app/speak/exam";
  if (path.startsWith("/app/speak/")) return "/app/speak";
  if (path.startsWith("/app/diagnostic/")) return "/app/diagnostic";
  if (path.startsWith("/app/write/")) return "/app/write";
  if (path.startsWith("/app/story/")) return "/app/story";
  if (path.startsWith("/app/reviews/")) return "/app/reviews";
  if (path.startsWith("/app/results/")) return "/app/results";
  if (path.startsWith("/app/ghost/")) return "/app/ghost";
  if (path.startsWith("/app/instructors/")) return "/app/instructors";
  return "/app";
}

/** Every feature in the menu, flat (for the desktop sidebar's "Jump back in"). */
export const ALL_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
/** Shown until the learner has opened some features: the four skills. */
export const DEFAULT_RECENT = ["/app/speak", "/app/write", "/app/listen", "/app/read"];
const NOT_RECENT = new Set(["/app/plans", "/app/billing", "/app/notifications", "/app/streak"]);
/** The feature a route belongs to (null for main tabs, profile, plans and the like). */
export function featureOf(path: string): NavItem | null {
  return ALL_ITEMS.find((it) => !NOT_RECENT.has(it.href) && itemActive(it.href, path)) ?? null;
}
/** Most recent first, no duplicates, at most `max`. */
export function pushRecent(list: string[], href: string, max = 4): string[] {
  return [href, ...list.filter((h) => h !== href)].slice(0, max);
}
