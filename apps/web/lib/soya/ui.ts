/** Soya AI — interface copy and quick actions (EN/FR). The actions say what the learner would type. */

export type QuickAction = {
  id: string;
  label: { en: string; fr: string };
  /** sent straight away… */
  send?: string;
  /** …or placed in the box for the learner to finish */
  prefill?: string;
};

export const QUICK_ACTIONS: QuickAction[] = [
  { id: "grammar", label: { en: "Explain French grammar", fr: "Expliquer la grammaire" }, prefill: "Explain this French grammar point: " },
  { id: "correct", label: { en: "Correct my sentence", fr: "Corriger ma phrase" }, prefill: "Correct my French: " },
  { id: "translate", label: { en: "Translate to French", fr: "Traduire en français" }, prefill: "Translate to French: " },
  { id: "speak", label: { en: "Practise speaking", fr: "Pratiquer l’oral" }, send: "Let’s practise a French conversation at my level. You start, and correct me after a few exchanges." },
  { id: "exam", label: { en: "Prepare for TCF / TEF", fr: "Préparer le TCF / TEF" }, send: "Help me prepare for my exam: give me one practice task at my level and tell me what examiners look for." },
  { id: "words", label: { en: "Learn 5 new words", fr: "Apprendre 5 mots" }, send: "Teach me 5 useful new French words for my level, with gender, meaning, pronunciation and an example." },
  { id: "quiz", label: { en: "Quiz me", fr: "Me tester" }, send: "Quiz me in French, one question at a time, and keep my score." },
  { id: "daily", label: { en: "Daily challenge", fr: "Défi du jour" }, send: "Give me today’s French daily challenge." },
];

export const SUGGESTIONS = ["Passé composé ya imparfait — kab kya use karein?", "How do I write a formal email in French?", "Que veut dire « avoir le cafard » ?", "Mujhe French numbers 1 to 20 sikhao"];

export const WELCOME = `Bonjour ! 👋 Je suis **Soya AI**.

I’m your personal French learning companion. Grammar, vocabulary, pronunciation, or getting ready for **TCF** and **TEF** — I’m here to help, in Hinglish, English or French.

**On commence ?** Let’s make French easy, one conversation at a time!`;

/** Learner-facing text for each error code from data.soyaSend. */
export function soyaError(code: string): { en: string; fr: string } {
  switch (code) {
    case "daily_limit":
      return { en: "You’ve reached today’s questions with Soya. Come back tomorrow, or upgrade your plan for more.", fr: "Vous avez atteint les questions du jour avec Soya. Revenez demain, ou passez à un forfait pour en avoir plus." };
    case "ai_busy":
      return { en: "Soya is very busy right now. Your question is saved — tap “Try again” in a moment.", fr: "Soya est très occupée en ce moment. Votre question est enregistrée — touchez « Réessayer » dans un instant." };
    case "offline":
      return { en: "No connection. Check your internet and try again.", fr: "Pas de connexion. Vérifiez votre internet et réessayez." };
    case "soya_disabled":
      return { en: "Soya is taking a short break. Please try again later.", fr: "Soya fait une petite pause. Réessayez plus tard." };
    case "unauthenticated":
      return { en: "Please sign in again to talk with Soya.", fr: "Reconnectez-vous pour parler avec Soya." };
    case "blocked":
      return { en: "Soya isn’t available on this account right now.", fr: "Soya n’est pas disponible sur ce compte pour le moment." };
    default:
      return { en: "Something went wrong. Your question is saved — tap “Try again”.", fr: "Un problème est survenu. Votre question est enregistrée — touchez « Réessayer »." };
  }
}

export const LANG_OPTIONS = [
  { id: "hinglish", label: { en: "Hinglish", fr: "Hinglish" } },
  { id: "hindi", label: { en: "Hindi", fr: "Hindi" } },
  { id: "english", label: { en: "English", fr: "Anglais" } },
  { id: "french", label: { en: "French", fr: "Français" } },
] as const;

export const LEVEL_OPTIONS = ["A0", "A1", "A2", "B1", "B2", "C1", "C2"] as const;

export const EXAM_OPTIONS = [
  { id: "TCF_CANADA", label: "TCF Canada" },
  { id: "TEF_CANADA", label: "TEF Canada" },
  { id: "TCF_IRN", label: "TCF IRN" },
  { id: "TEF_IRN", label: "TEF IRN" },
  { id: "TCF_TP", label: "TCF Tout Public" },
  { id: "DELF", label: "DELF" },
  { id: "DALF", label: "DALF" },
  { id: "NONE", label: "—" },
] as const;
