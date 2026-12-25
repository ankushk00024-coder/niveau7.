/**
 * "How it works" for every feature: what it is in one sentence and three short steps. Shown at the top of the
 * feature's main page (never inside a lesson or question set). Exact routes only — sub-pages don't repeat it.
 */
type Bi = { en: string; fr: string };
export interface FeatureIntro {
  what: Bi;
  steps: [Bi, Bi, Bi];
}

export const FEATURE_INTROS: Record<string, FeatureIntro> = {
  "/app/basics": {
    what: { en: "A short course for complete beginners: sounds, greetings, numbers and everyday sentences.", fr: "Un petit cours pour vrais débutants : sons, salutations, nombres et phrases du quotidien." },
    steps: [
      { en: "Tap the next circle on the path to start a 5-minute lesson.", fr: "Touchez le prochain cercle du parcours pour une leçon de 5 minutes." },
      { en: "Listen, choose, build and say short phrases. Skip anything you’re stuck on.", fr: "Écoutez, choisissez, construisez et dites des phrases courtes. Passez si vous bloquez." },
      { en: "Each lesson unlocks the next one. The first 4 are free, the rest come with Premium.", fr: "Chaque leçon débloque la suivante. Les 4 premières sont gratuites, la suite est incluse dans Premium." },
    ],
  },
  "/app/vocab": {
    what: { en: "Learn words with pictures, the way children do — and review them just before you’d forget.", fr: "Apprenez les mots en images, comme les enfants — et révisez-les juste avant de les oublier." },
    steps: [
      { en: "Pick a theme and learn 6 new words: see the picture, hear the word.", fr: "Choisissez un thème et apprenez 6 nouveaux mots : l’image, puis le son." },
      { en: "Play quick games: tap what you hear, un or une, match pairs.", fr: "Jouez à de petits jeux : touchez ce que vous entendez, un ou une, associez." },
      { en: "Come back when “to review” shows a number. Five minutes a day is enough.", fr: "Revenez quand « à revoir » affiche un nombre. Cinq minutes par jour suffisent." },
    ],
  },
  "/app/speak/guided": {
    what: { en: "Practise saying useful French out loud before you meet the examiner.", fr: "Entraînez-vous à dire des phrases utiles à voix haute avant de rencontrer l’examinateur." },
    steps: [
      { en: "Listen to a sentence, then say it into the mic.", fr: "Écoutez une phrase, puis dites-la au micro." },
      { en: "When we can check it, you get one tip. Try again or continue, as you like.", fr: "Quand nous pouvons vérifier, vous recevez un conseil. Réessayez ou continuez, à vous de choisir." },
      { en: "At the end, say it all with your own details. That opens the next lesson.", fr: "À la fin, dites le tout avec vos propres informations. La leçon suivante s’ouvre." },
    ],
  },
  "/app/speak/exam": {
    what: { en: "Speak with an AI examiner who asks real exam-style questions and follows up on your answers.", fr: "Parlez avec un examinateur IA qui pose des questions type examen et rebondit sur vos réponses." },
    steps: [
      { en: "Choose a task and read it. You get preparation time like in the exam.", fr: "Choisissez une tâche et lisez-la. Vous avez un temps de préparation comme à l’examen." },
      { en: "Answer out loud. The examiner listens and replies.", fr: "Répondez à voix haute. L’examinateur écoute et répond." },
      { en: "Get your NCLC estimate, what went well and how to say it better.", fr: "Recevez votre estimation NCLC, vos points forts et comment mieux le dire." },
    ],
  },
  "/app/write": {
    what: { en: "Write an exam task and get it marked like an examiner would, with your mistakes fixed.", fr: "Rédigez une tâche d’examen et recevez une note comme par un examinateur, avec vos erreurs corrigées." },
    steps: [
      { en: "Pick a task. Tap “Show English” under it if you need help with the instructions.", fr: "Choisissez une tâche. Touchez « Afficher l’anglais » si la consigne vous pose problème." },
      { en: "Write within the word count. Exam timing is optional.", fr: "Écrivez dans la limite de mots. Le chrono d’examen est facultatif." },
      { en: "See your level, highlighted mistakes and the one fix that matters most.", fr: "Voyez votre niveau, vos erreurs surlignées et la correction la plus utile." },
    ],
  },
  "/app/listen": {
    what: { en: "Short recordings with Canadian accents, with questions like the real listening test.", fr: "De courts enregistrements aux accents canadiens, avec des questions comme à l’examen." },
    steps: [
      { en: "Choose an accent and start a set. Read the question before you press play.", fr: "Choisissez un accent et lancez une série. Lisez la question avant d’écouter." },
      { en: "All the questions about one recording come together, then the next recording.", fr: "Toutes les questions d’un enregistrement se suivent, puis vient le suivant." },
      { en: "After answering, read the transcript and see exactly where the answer was.", fr: "Après la réponse, lisez la transcription et voyez où était la réponse." },
    ],
  },
  "/app/read": {
    what: { en: "Real-life texts — notices, e-mails, articles — with exam-style questions, at your level.", fr: "Des textes de la vie réelle — avis, courriels, articles — avec des questions type examen, à votre niveau." },
    steps: [
      { en: "Read the text on the left; questions are on the right (below on a phone).", fr: "Lisez le texte à gauche ; les questions sont à droite (en dessous sur téléphone)." },
      { en: "Tap “Show English” under the text to see the translation right there.", fr: "Touchez « Afficher l’anglais » sous le texte pour voir la traduction juste en dessous." },
      { en: "Each answer shows the sentence that proves it. Questions get harder as you improve.", fr: "Chaque réponse montre la phrase qui la prouve. Les questions s’adaptent à vos progrès." },
    ],
  },
  "/app/mock": {
    what: { en: "A full TEF or TCF Canada practice exam with real timing, written fresh for your level.", fr: "Un examen blanc complet TEF ou TCF Canada, minuté comme le vrai, écrit pour votre niveau." },
    steps: [
      { en: "Choose your exam. Plan about 3 hours for the full test, or do writing + speaking only.", fr: "Choisissez votre examen. Prévoyez environ 3 h pour l’examen complet, ou l’écrit + l’oral seulement." },
      { en: "Do the sections in order: listening, reading, writing, speaking. You can pause between them.", fr: "Faites les épreuves dans l’ordre : écoute, lecture, écrit, oral. Pause possible entre elles." },
      { en: "Get your NCLC per skill and how close you are to your target.", fr: "Obtenez votre NCLC par compétence et l’écart avec votre objectif." },
    ],
  },
  "/app/pdfs": {
    what: { en: "Printable question packs on the topics that come up most often, with answers.", fr: "Des recueils de questions à imprimer sur les thèmes les plus fréquents, avec corrigés." },
    steps: [
      { en: "Filter by exam and skill.", fr: "Filtrez par examen et par épreuve." },
      { en: "Open a pack to read it, or download it to print.", fr: "Ouvrez un recueil pour le lire, ou téléchargez-le pour l’imprimer." },
      { en: "New packs are added regularly.", fr: "De nouveaux recueils sont ajoutés régulièrement." },
    ],
  },
  "/app/diagnostic": {
    what: { en: "A short test of all four skills that measures your real level, so your plan fits you.", fr: "Un court test des quatre compétences qui mesure votre vrai niveau, pour un plan adapté." },
    steps: [
      { en: "Do each skill in any order — about 10 minutes each.", fr: "Faites chaque compétence dans l’ordre voulu — environ 10 minutes chacune." },
      { en: "Questions adapt to your answers, so the test stays short.", fr: "Les questions s’adaptent à vos réponses, le test reste court." },
      { en: "Your level and daily plan update straight away.", fr: "Votre niveau et votre plan du jour se mettent à jour aussitôt." },
    ],
  },
  "/app/ghost": {
    what: { en: "Redo a task you did before and race your earlier self.", fr: "Refaites une tâche déjà faite et battez votre propre score." },
    steps: [
      { en: "Pick one of your past attempts.", fr: "Choisissez une de vos tentatives passées." },
      { en: "Do the same task again under the same conditions.", fr: "Refaites la même tâche dans les mêmes conditions." },
      { en: "See side by side what improved.", fr: "Voyez côte à côte ce qui a progressé." },
    ],
  },
  "/app/shadow": {
    what: { en: "Practise French sounds: listen, repeat, and see which sounds need work.", fr: "Travaillez les sons du français : écoutez, répétez, voyez les sons à améliorer." },
    steps: [
      { en: "Listen to the sentence, then record yourself saying it.", fr: "Écoutez la phrase, puis enregistrez-vous." },
      { en: "Each word is coloured by how close it sounded.", fr: "Chaque mot est coloré selon votre prononciation." },
      { en: "Retry the weakest sounds with the tips shown.", fr: "Reprenez les sons les plus faibles avec les conseils affichés." },
    ],
  },
  "/app/genome": {
    what: { en: "Your own mistakes from writing and speaking, turned into short drills so they don’t come back.", fr: "Vos propres erreurs d’écrit et d’oral, transformées en exercices courts pour qu’elles ne reviennent pas." },
    steps: [
      { en: "Mistakes are collected automatically when you practise.", fr: "Les erreurs sont collectées automatiquement quand vous pratiquez." },
      { en: "Fix each sentence; tap “Show English” if you need the meaning.", fr: "Corrigez chaque phrase ; touchez « Afficher l’anglais » si besoin." },
      { en: "Cards you get right come back less often.", fr: "Les cartes réussies reviennent moins souvent." },
    ],
  },
  "/app/armour": {
    what: { en: "Short drills to give and defend an opinion — the core of the exam’s argued tasks.", fr: "De courts exercices pour donner et défendre une opinion — le cœur des tâches argumentées." },
    steps: [
      { en: "Read the statement and pick a side.", fr: "Lisez l’affirmation et choisissez un camp." },
      { en: "Give a reason, an example and an answer to the other side.", fr: "Donnez une raison, un exemple et une réponse à l’autre camp." },
      { en: "See how convincing your argument is and how to strengthen it.", fr: "Voyez la force de votre argument et comment le renforcer." },
    ],
  },
  "/app/story": {
    what: { en: "An interactive story about settling in Canada, with exam tasks hidden inside.", fr: "Une histoire interactive sur l’installation au Canada, avec des tâches d’examen intégrées." },
    steps: [
      { en: "Open the next episode and follow the conversation.", fr: "Ouvrez l’épisode suivant et suivez la conversation." },
      { en: "Answer the characters by speaking or writing.", fr: "Répondez aux personnages à l’oral ou à l’écrit." },
      { en: "Finish missions to unlock the next episode.", fr: "Terminez des missions pour débloquer l’épisode suivant." },
    ],
  },
  "/app/duels": {
    what: { en: "Answer the same task as another learner; the better answer wins the round.", fr: "Répondez à la même tâche qu’un autre apprenant ; la meilleure réponse gagne la manche." },
    steps: [
      { en: "Start a duel and write or speak your answer.", fr: "Lancez un duel et répondez à l’écrit ou à l’oral." },
      { en: "The AI marks both answers; other learners can vote too.", fr: "L’IA note les deux réponses ; d’autres apprenants peuvent voter." },
      { en: "Climb your league over the 4-week season.", fr: "Montez dans votre ligue pendant la saison de 4 semaines." },
    ],
  },
  "/app/squad": {
    what: { en: "Study with friends: a private group that sees each other’s minutes, streaks and level.", fr: "Étudiez entre amis : un groupe privé qui voit les minutes, séries et niveaux de chacun." },
    steps: [
      { en: "Create a squad and share the invite link (up to 8 people).", fr: "Créez une équipe et partagez le lien d’invitation (8 personnes maximum)." },
      { en: "Practise as usual — your minutes are added automatically.", fr: "Pratiquez normalement — vos minutes s’ajoutent automatiquement." },
      { en: "Check the leaderboard for this week and today.", fr: "Consultez le classement de la semaine et du jour." },
    ],
  },
  "/app/plan": {
    what: { en: "Your study plan to your target NCLC, built from your weakest skills and your exam month.", fr: "Votre plan vers votre NCLC cible, construit à partir de vos points faibles et du mois d’examen." },
    steps: [
      { en: "Each day shows a few short missions.", fr: "Chaque jour propose quelques missions courtes." },
      { en: "Do them from here — the plan adjusts to your results.", fr: "Faites-les d’ici — le plan s’ajuste à vos résultats." },
      { en: "See your forecast: when you’ll likely reach your target.", fr: "Voyez votre prévision : quand vous atteindrez probablement votre objectif." },
    ],
  },
  "/app/streak": {
    what: { en: "Your daily streak: practise anything once a day to keep it going.", fr: "Votre série quotidienne : pratiquez une fois par jour pour la garder." },
    steps: [
      { en: "Any finished lesson or question set counts for the day.", fr: "Toute leçon ou série terminée compte pour la journée." },
      { en: "Freezes protect your streak on a day you miss.", fr: "Les gels protègent votre série les jours manqués." },
      { en: "Set a reminder time so you don’t forget.", fr: "Choisissez une heure de rappel pour ne pas oublier." },
    ],
  },
  "/app/results": {
    what: { en: "Add your real TEF or TCF results so we can check and improve our predictions.", fr: "Ajoutez vos vrais résultats TEF ou TCF pour vérifier et améliorer nos prédictions." },
    steps: [
      { en: "Upload your certificate or type your scores.", fr: "Téléversez votre attestation ou saisissez vos scores." },
      { en: "We compare them with our prediction from before the exam.", fr: "Nous les comparons à notre prédiction d’avant l’examen." },
      { en: "Choose a reward once it’s verified.", fr: "Choisissez une récompense une fois vérifié." },
    ],
  },
};

export function introFor(path: string): FeatureIntro | null {
  return FEATURE_INTROS[path.replace(/\/$/, "")] ?? null;
}
