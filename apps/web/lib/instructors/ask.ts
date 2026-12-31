/**
 * "Ask a question" on an instructor's profile: instant answers read from the profile itself and from Parlé 7's rules. No AI and
 * nothing invented: a question we have no fact for gives null, and the page offers to send it to the instructor instead.
 */
import { comingSoon, DEMO_MINUTES, hoursIn, hoursLines, serviceLine, servicesOf } from "./intro";
import { knownZone, myZone, zoneName } from "./zones";
import { FREE_CANCEL_HOURS, money } from "./money";
import { isAdvisor, type InstructorProfile } from "./shared";

export type Topic = "demo" | "refund" | "price" | "hours" | "language" | "exam" | "background" | "how";
/** First match wins, so the narrow topics come first. */
const TOPICS: [Topic, RegExp][] = [
  ["refund", /refund|cancel|reschedul|money back|no.?show|rembours|annul|report(er)? (la|ma|une)/i],
  ["demo", /demo|démo|trial|first (call|session|lesson)|intro|essai|premi[eè]re? (séance|appel|cours)/i],
  ["price", /price|cost|how much|fee|rate|charge|\$|pay|prix|co[uû]t|combien|tarif|payer|paiement/i],
  ["hours", /when|availab|time|hour|schedule|weekend|evening|morning|slot|quand|disponib|horaire|heure|soir|matin|week.?end/i],
  ["exam", /\btef\b|\btcf\b|delf|dalf|exam|level|beginner|\b[abc][12]\b|nclc|clb|niveau|d[eé]butant/i],
  ["language", /language|speak (english|hindi|punjabi|arabic|spanish)|english|hindi|punjabi|gujarati|tamil|urdu|arabic|langue|anglais|arabe|parlez/i],
  ["background", /experience|qualif|diploma|degree|certif|years|teach(ing)? style|background|exp[eé]rience|dipl[oô]me|ann[eé]es|formation/i],
  ["how", /how (does it|does this|do (the |these )?(sessions?|lessons?|calls?|classes|we)|will|is it)|where|zoom|meet|online|video|\bcomment\b|\bo[uù] |en ligne|vid[eé]o/i],
];
export const topicOf = (q: string): Topic | null => TOPICS.find(([, re]) => re.test(q))?.[0] ?? null;

const and = (x: string[], fr: boolean) => (x.length < 2 ? x.join("") : `${x.slice(0, -1).join(", ")} ${fr ? "et" : "and"} ${x[x.length - 1]}`);

export function answerFor(q: string, p: InstructorProfile, fr: boolean, zone = myZone()): string | null {
  const first = p.name.split(" ")[0];
  const loc = fr ? "fr" : "en";
  const paid = p.hourly_cents != null || !!p.services?.length;
  switch (topicOf(q)) {
    case "refund":
      return paid ? (fr ? `Remboursement complet jusqu’à ${FREE_CANCEL_HOURS} heures avant la séance, ou à tout moment si ${first} annule.` : `Full refund until ${FREE_CANCEL_HOURS} hours before the session, or any time if ${first} cancels.`) : null;
    case "demo":
      if (isAdvisor(p) && !p.my_demo)
        return fr
          ? `Il n’y a pas de démo : vous réservez directement une séance avec ${first}. En réservant, vous écrivez les questions à régler, pour que ${first} les lise avant.`
          : `There is no demo: you book a session with ${first} directly. When you book, you write down the questions you want solved, so ${first} can read them first.`;
      return p.demo_slots
        ? fr
          ? `La démo est gratuite et dure ${DEMO_MINUTES} minutes sur Google Meet. Choisissez une heure, ${first} confirme et votre lien apparaît dans vos messages.`
          : `The demo is free and lasts ${DEMO_MINUTES} minutes on Google Meet. Pick a time, ${first} confirms, and your link appears in your messages.`
        : null;
    case "price": {
      const s = servicesOf(p, fr);
      return s.length ? `${s.map((x) => `${x.title} (${serviceLine(x, fr)})${fr ? " : " : ": "}${comingSoon(x) ? (fr ? "bientôt" : "coming soon") : money(x.price_cents, loc)}`).join(". ")}.` : null;
    }
    case "hours": {
      const h = hoursLines(hoursIn(p.hours ?? [], p.timezone, zone), fr);
      if (h.length) return `${h.map((x) => `${x.days}, ${x.time}`).join(". ")}${knownZone(p.timezone) ? ` (${zoneName(zone, fr)})` : ""}.`;
      return p.availability;
    }
    case "language":
      return p.languages.length ? (fr ? `Langues de ${first} : ${and(p.languages, fr)}.` : `${first} speaks ${and(p.languages, fr)}.`) : null;
    case "exam": {
      const a = p.exams.length ? (fr ? `Examens : ${and(p.exams, fr)}.` : `${first} prepares learners for ${and(p.exams, fr)}.`) : "";
      const b = p.levels.length ? (fr ? `Niveaux : ${and(p.levels, fr)}.` : `Levels: ${and(p.levels, fr)}.`) : "";
      return [a, b].filter(Boolean).join(" ") || null;
    }
    case "background": {
      const a = isAdvisor(p) ? (fr ? "Conseil pour l’examen, pas de cours de français." : "Exam advice, not French lessons.") : p.years_teaching != null ? (fr ? `Années d’enseignement : ${p.years_teaching}.` : `Years teaching: ${p.years_teaching}.`) : "";
      const b = p.qualifications.length ? (fr ? `Diplômes : ${p.qualifications.map((x) => x.title).join(" ; ")}.` : `Qualifications: ${p.qualifications.map((x) => x.title).join("; ")}.`) : "";
      return [a, b].filter(Boolean).join(" ") || null;
    }
    case "how":
      return fr ? "Les séances ont lieu en direct sur Google Meet. Discussion, lien et notes restent dans vos messages Parlé 7." : "Sessions are live on Google Meet. The chat, the link and your notes all stay in your Parlé 7 messages.";
    default:
      return null;
  }
}
