/** What Soya says in the onboarding. English with a little French: every line is recorded once (public/audio/onboarding/<id>.mp3). */
export const SAY = {
  wake: "Oh! Bonjour!",
  hello: "Bonjour! That means hello. I’m Soya, and I’ll help you get ready for your French exam.",
  name: "What should I call you?",
  name_r: "Enchanté! That means nice to meet you.",
  goal: "So, tell me. Why French?",
  goal_pr: "Parfait! That means perfect. For Canadian PR, the number to remember is seven.",
  goal_work: "Parfait! That means perfect. A few good years in Canada start right here.",
  goal_citizen: "Parfait! That means perfect. Canada is already home. Let’s make it official.",
  goal_other: "Parfait! That means perfect. French opens a lot of doors.",
  target: "Here is the level to aim for, in all four skills.",
  exam: "Which test will you take? If you’re not sure, that’s okay.",
  exam_r: "D’accord! That means okay. I’ll prepare you for that one.",
  exam_help: "D’accord! That means okay. We’ll choose together later.",
  win: "Quick break! What do you think this word means? Merci.",
  win_ok: "Yes! Merci means thank you. See? You’re already learning French.",
  win_no: "Almost! Merci means thank you. And now you know it.",
  level: "How much French do you know today? Be honest. I never judge.",
  level_zero: "I love starting from zero. And look, you already know five French words!",
  quiz: "A few quick questions, from easy to hard. If you don’t know, just tell me.",
  quiz_done: "Bravo! Now I know where we start.",
  lang: "Which language feels like home?",
  lang_r: "Super! I’ll explain the tricky parts in your language too.",
  time: "How much time can you give me each week? Small is fine.",
  time_r: "Petit à petit. That means little by little. That’s how it works.",
  when: "And when will you practise? Pick a moment you can keep.",
  when_r: "I’ll be there. À bientôt! That means see you soon.",
  voice: "Last one. May I listen when you speak? It helps me with your pronunciation. You choose.",
  dots: "Look. Every dot is one hour of French you’ll do this year.",
  dots_r: "Hour by hour, this is where you’re heading.",
  build: "Give me a second. I’m drawing your line.",
  plan: "Here it is. Your own line, from today to your goal. C’est parti! That means, let’s go!",
} as const;
export type SayId = keyof typeof SAY;

/** The French in Soya's lines: shown in colour, and collected as "words you know" on the way. */
export const WORDS = [
  ["Bonjour", "hello"],
  ["Enchanté", "nice to meet you"],
  ["Parfait", "perfect"],
  ["D’accord", "okay"],
  ["Merci", "thank you"],
  ["Petit à petit", "little by little"],
  ["À bientôt", "see you soon"],
  ["C’est parti", "let’s go"],
] as const;
export const FRENCH = /(Bonjour|Enchanté|Parfait|D’accord|Merci|Petit à petit|À bientôt|C’est parti|Bravo)/g;
