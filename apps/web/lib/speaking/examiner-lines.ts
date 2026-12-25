/**
 * Everything the examiner can say besides a scenario's own lines, grouped by what it is for. Recorded ahead of time.
 * Rules: short, spoken French; reactions carry no "tu"/"vous" so every examiner can use them; within one session no line
 * is said twice (see pickFresh in examiner.ts), so each bank holds several genuinely different lines.
 */
export const REACT = {
  neutral: ["D’accord, je vois.", "Très bien, merci.", "Ah, d’accord.", "C’est intéressant, ça.", "Oui, je comprends.", "Hmm, je vois.", "Entendu.", "C’est clair, merci."],
  positive: ["Ah, très bien !", "Oh, c’est chouette !", "Ah oui, c’est super !", "Ça fait plaisir à entendre.", "Ah, j’aime beaucoup !"],
  empathy: ["Oui, j’imagine que ce n’est pas toujours facile.", "Ah, ce n’est pas évident, ça.", "C’est tout à fait normal."],
  surprise: ["Tiens, je ne m’y attendais pas !", "Oh, c’est étonnant !", "Ah oui ? C’est original !"],
  debate: ["C’est un point de vue intéressant.", "Hmm, ça se discute.", "Oui, l’argument se tient.", "D’accord, je comprends l’idée.", "Je ne l’avais pas vu comme ça."],
} as const;

/** the neutral reactions that also fit "oui", "non" or "je ne sais pas" (nothing to call interesting) */
export const PLAIN = [REACT.neutral[0], REACT.neutral[2], REACT.neutral[4], REACT.neutral[6], REACT.neutral[5]];

type Reg = { vous: string[]; tu: string[] };
export const ASK = {
  /** the answer was thin and there is no tailored follow-up */
  more: {
    vous: ["Dites-m’en un peu plus.", "Ça m’intéresse, racontez-moi.", "Vous pouvez me donner un petit exemple ?", "Et pourquoi, à votre avis ?"],
    tu: ["Dis-m’en un peu plus.", "Ça m’intéresse, raconte-moi.", "Tu peux me donner un petit exemple ?", "Et pourquoi, à ton avis ?"],
  },
  repeat: {
    vous: ["Bien sûr, je répète.", "Oui, pas de problème.", "Je vous repose la question."],
    tu: ["Bien sûr, je répète.", "Oui, pas de problème.", "Je te repose la question."],
  },
  unclear: {
    vous: ["Pardon, je n’ai pas bien saisi. Vous pouvez me le dire autrement ?", "Excusez-moi, je ne vous suis pas tout à fait. Vous voulez dire quoi, exactement ?"],
    tu: ["Pardon, je n’ai pas bien saisi. Tu peux me le dire autrement ?", "Excuse-moi, je ne te suis pas tout à fait. Tu veux dire quoi, exactement ?"],
  },
  /** the learner answered in another language */
  notFrench: {
    vous: ["Pardon, en français, s’il vous plaît.", "Essayez de me le dire en français, même très simplement.", "On continue en français, d’accord ?"],
    tu: ["Pardon, en français, s’il te plaît.", "Essaie de me le dire en français, même très simplement.", "On continue en français, d’accord ?"],
  },
  /** the answer has nothing to do with the question: said before the question is asked again */
  offTopic: {
    vous: ["Hmm, ça ne répond pas vraiment à ma question.", "Là, vous parlez d’autre chose. Je reprends."],
    tu: ["Hmm, ça ne répond pas vraiment à ma question.", "Là, tu parles d’autre chose. Je reprends."],
  },
  /** information tasks: the learner spoke but asked nothing */
  question: {
    vous: ["Qu’est-ce que vous aimeriez savoir ?", "Allez-y, posez-moi votre question.", "Il y a un point qui vous intéresse en particulier ?", "Je suis là pour ça, demandez-moi."],
    tu: ["Qu’est-ce que tu aimerais savoir ?", "Vas-y, pose-moi ta question.", "Il y a un point qui t’intéresse en particulier ?", "Je suis là pour ça, demande-moi."],
  },
  /** information tasks: a question nobody can answer */
  unknown: {
    vous: ["Ah, ça, je ne pourrais pas vous le dire.", "Bonne question, il faudrait que je vérifie.", "Honnêtement, je ne sais pas.", "Là, vous me posez une colle !"],
    tu: ["Ah, ça, je ne pourrais pas te le dire.", "Bonne question, il faudrait que je vérifie.", "Honnêtement, je ne sais pas.", "Là, tu me poses une colle !"],
  },
  already: {
    vous: ["Comme je vous l’ai dit…", "Oui, je vous le confirme."],
    tu: ["Comme je te l’ai dit…", "Oui, je te le confirme."],
  },
  allTold: {
    vous: ["Je crois que je vous ai tout dit. Il vous reste une question ?"],
    tu: ["Je crois que je t’ai tout dit. Il te reste une question ?"],
  },
  bye: {
    vous: ["Avec plaisir. Bonne journée, au revoir !"],
    tu: ["Avec plaisir. Allez, à bientôt !"],
  },
  timeUp: {
    vous: ["Nous allons nous arrêter ici. Merci beaucoup, c’est terminé."],
    tu: ["On doit s’arrêter là. Merci, c’était une bonne discussion !"],
  },
  interrupt: { vous: ["Pardon de vous interrompre.", "Excusez-moi, je vous coupe un instant."], tu: ["Attends, attends.", "Attends, je te coupe."] },
} satisfies Record<string, Reg>;

/** said while a live answer is being prepared, so there is no silence */
export const THINKING = ["Ah, bonne question !", "Alors, voyons…", "Hmm, attendez voir…"];
export const THINKING_TU = ["Ah, bonne question !", "Alors, voyons…", "Hmm, attends voir…"];

export const CLOSE = {
  interview: { vous: ["Merci, c’était très agréable de parler avec vous. Nous allons passer à la suite."], tu: ["Merci, c’était très agréable de parler avec toi. On s’arrête là."] },
  opinion: { vous: ["Merci, vous avez bien défendu votre point de vue. C’est terminé."], tu: ["Merci, tu as bien défendu ton point de vue. On s’arrête là."] },
  info: { vous: ["Très bien, je pense que vous avez toutes les informations. Au revoir !"], tu: ["Voilà, je pense que tu sais tout ! À bientôt !"] },
} satisfies Record<string, Reg>;

/** TEF section B: the sceptical friend */
export const FRIEND = {
  strong: ["Bon, là, tu marques un point.", "Ah oui, je n’y avais pas pensé.", "D’accord, c’est un bon argument.", "Oui, vu comme ça…", "Hmm, tu m’intéresses."],
  weak: ["Mouais, admettons.", "Bon, si tu le dis.", "D’accord, peut-être.", "Bof, pourquoi pas."],
  pass: ["Bon, passons.", "Bon, on en reparlera."],
  offTopicWarm: ["Je ne suis pas sûr de comprendre. Tu peux m’expliquer ?", "Attends, tu m’as perdu. Redis-le-moi autrement ?"],
  offTopic: ["Tu ne réponds pas vraiment à ma question.", "Oui, mais ça ne me répond pas."],
  hard: ["Non, ça ne me convainc pas du tout. Donne-moi un exemple concret.", "C’est un peu facile, ça. Tu as des preuves ?", "Je ne suis vraiment pas convaincu. Pourquoi ce serait vrai ?"],
  soft: ["Hmm, peux-tu m’expliquer un peu plus ?", "Ah oui ? Pourquoi tu dis ça ?", "Donne-moi un petit exemple, pour voir."],
  mid: ["Mouais, pas très convaincant…", "C’est tout ? Il me faut un meilleur argument.", "Hmm, je ne sais pas…"],
  won: "Bon, d’accord, tu m’as convaincu. On essaie ensemble !",
  maybe: "Je vais quand même y réfléchir…",
};

export const OPENING_WARM = "Prenez votre temps, il n’y a pas de piège.";
export const OPENING_WARM_TU = "Prends ton temps, il n’y a pas de piège.";
