/**
 * Guided Speaking lessons (practise before the AI examiner). The same screens play every lesson from this data: listen to a
 * recorded model, repeat it, sentence by sentence, then say the whole paragraph with your own details.
 *
 * Ids are stable: they name the audio files and the completion records, so never reuse or rename one.
 * Audio lives in public/audio/guided/<lesson id>/<step id>.mp3 (one speaker, consistent level, no music).
 * Only recordings approved by a fluent reviewer go there. While a file is missing the lesson says so; it never falls back to
 * a computer voice.
 */
import type { Bi } from "@/lib/i18n";

export type GuidedStep = { id: string; fr: string; en: string; clip: string };
export type GuidedLesson = {
  id: string;
  order: number;
  title: Bi;
  line: Bi;
  availability: "available";
  steps: GuidedStep[]; // 10–15, in the order they are practised
  paragraph: { id: string; fr: string; en: string; clip: string; prompt: Bi };
};
export type PlannedLesson = { id: string; order: number; title: Bi; line: Bi; availability: "planned" };
export type GuidedEntry = GuidedLesson | PlannedLesson;

export const clipPath = (lessonId: string, stepId: string) => `/audio/guided/${lessonId}/${stepId}.mp3`;

/** Every clip a lesson needs, in order. */
export const clipsOf = (l: GuidedLesson) => [...l.steps.map((s) => s.clip), l.paragraph.clip];

const INTRO = "introduction";
const introSteps: [id: string, fr: string, en: string][] = [
  ["s01", "Bonjour\u00a0!", "Hello!"],
  ["s02", "Je m’appelle Alex.", "My name is Alex."],
  ["s03", "J’ai vingt-trois ans.", "I’m 23 years old."],
  ["s04", "J’habite à Toronto.", "I live in Toronto."],
  ["s05", "Je parle anglais.", "I speak English."],
  ["s06", "J’apprends le français.", "I’m learning French."],
  ["s07", "J’aime la musique.", "I like music."],
  ["s08", "Pendant mon temps libre, je lis.", "In my free time, I read."],
  ["s09", "J’étudie à l’université.", "I study at university."],
  ["s10", "Merci et à bientôt\u00a0!", "Thanks, and see you soon!"],
];

export const GUIDED_LESSONS: GuidedEntry[] = [
  {
    id: INTRO,
    order: 1,
    title: { en: "Introduction", fr: "Se présenter" },
    line: { en: "Say who you are, where you live and what you like.", fr: "Dites qui vous êtes, où vous habitez et ce que vous aimez." },
    availability: "available",
    steps: introSteps.map(([id, fr, en]) => ({ id, fr, en, clip: clipPath(INTRO, id) })),
    paragraph: {
      id: "paragraph",
      fr: "Bonjour\u00a0! Je m’appelle Alex. J’ai vingt-trois ans. J’habite à Toronto. Je parle anglais. J’apprends le français. J’aime la musique. Merci et à bientôt\u00a0!",
      en: "Hello! My name is Alex. I’m 23 years old. I live in Toronto. I speak English. I’m learning French. I like music. Thanks, and see you soon!",
      clip: clipPath(INTRO, "paragraph"),
      prompt: {
        en: "Now introduce yourself. Alex is only an example: say your own name, age, city and interests.",
        fr: "À vous de vous présenter. Alex n’est qu’un exemple : dites votre nom, votre âge, votre ville et ce que vous aimez.",
      },
    },
  },
  {
    id: "buying-a-coffee",
    order: 2,
    title: { en: "Buying a Coffee", fr: "Acheter un café" },
    line: { en: "Order a drink and pay for it.", fr: "Commander une boisson et payer." },
    availability: "planned",
  },
  {
    id: "more",
    order: 99,
    title: { en: "Etc.", fr: "Etc." },
    line: { en: "Future lessons, such as Going to the Zoo.", fr: "Prochaines leçons, comme Aller au zoo." },
    availability: "planned",
  },
];

export const inOrder = (list: GuidedEntry[]) => [...list].sort((a, b) => a.order - b.order);

/** A lesson the learner can open (planned ones never open). */
export function playableLesson(id: string, list: GuidedEntry[] = GUIDED_LESSONS): GuidedLesson | null {
  const l = list.find((x) => x.id === id);
  return l?.availability === "available" ? l : null;
}

/** The next lesson that can be opened after this one, or null (then the learner goes back to the lesson list). */
export function nextLesson(id: string, list: GuidedEntry[] = GUIDED_LESSONS): GuidedLesson | null {
  const sorted = inOrder(list);
  const at = sorted.findIndex((x) => x.id === id);
  if (at < 0) return null;
  return sorted.slice(at + 1).find((x): x is GuidedLesson => x.availability === "available") ?? null;
}
