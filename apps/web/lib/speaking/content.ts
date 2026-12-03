/**
 * PRD M4 seeds: speaking blueprints (public formats only), rubric skeletons, examiner personas,
 * the `voices` config table (persona × accent → provider voice) and original scenarios.
 * TODO(supabase): move into seed.sql; voice_id values are placeholders until ElevenLabs is connected.
 */
import type { Accent, Persona, Rubric, SpeakingScenario, TaskBlueprint, VoiceConfig } from "@/lib/types";

export type SpeakingBlueprint = TaskBlueprint & { prep_time_sec: number; examiner_role_en: string; examiner_role_fr: string };

export const SPEAKING_BLUEPRINTS: SpeakingBlueprint[] = [
  {
    id: "TEF_EO_A",
    exam: "TEF_CANADA",
    skill: "speaking",
    name: "TEF · Section A",
    short_en: "Get information",
    short_fr: "Obtenir des informations",
    instructions_en: "You read a small ad and call to find out more. Ask about ten clear, polite questions. The examiner only answers what you ask.",
    instructions_fr: "Vous lisez une petite annonce et appelez pour en savoir plus. Posez une dizaine de questions claires et polies. L’examinateur répond seulement à ce que vous demandez.",
    time_limit_sec: 5 * 60,
    prep_time_sec: 0,
    min_words: 0,
    max_words: null,
    rubric_id: "TEF_EO",
    examiner_role_en: "plays the person behind the ad",
    examiner_role_fr: "joue la personne de l’annonce",
  },
  {
    id: "TEF_EO_B",
    exam: "TEF_CANADA",
    skill: "speaking",
    name: "TEF · Section B",
    short_en: "Convince a sceptical friend",
    short_fr: "Convaincre un ami sceptique",
    instructions_en: "You present an offer to a friend who isn’t convinced. Give arguments and examples; answer each objection. The examiner only gives in to good arguments.",
    instructions_fr: "Vous présentez une offre à un ami qui n’est pas convaincu. Donnez des arguments et des exemples ; répondez à chaque objection. L’examinateur ne cède qu’aux bons arguments.",
    time_limit_sec: 10 * 60,
    prep_time_sec: 0,
    min_words: 0,
    max_words: null,
    rubric_id: "TEF_EO",
    examiner_role_en: "plays a sceptical friend",
    examiner_role_fr: "joue un ami sceptique",
  },
  {
    id: "TCF_EO_T1",
    exam: "TCF_CANADA",
    skill: "speaking",
    name: "TCF · Tâche 1",
    short_en: "Guided interview",
    short_fr: "Entretien dirigé",
    instructions_en: "The examiner asks you about yourself — your life, work, plans. Answer with detail, not one-word replies.",
    instructions_fr: "L’examinateur vous pose des questions sur vous — votre vie, votre travail, vos projets. Répondez avec des détails.",
    time_limit_sec: 2 * 60,
    prep_time_sec: 0,
    min_words: 0,
    max_words: null,
    rubric_id: "TCF_EO",
    examiner_role_en: "interviews you",
    examiner_role_fr: "vous interroge",
  },
  {
    id: "TCF_EO_T2",
    exam: "TCF_CANADA",
    skill: "speaking",
    name: "TCF · Tâche 2",
    short_en: "Ask the questions",
    short_fr: "Poser des questions",
    instructions_en: "A role-play where you need information. After 2 minutes of preparation, you lead the conversation by asking questions.",
    instructions_fr: "Un jeu de rôle où vous avez besoin d’informations. Après 2 minutes de préparation, c’est vous qui menez l’échange en posant des questions.",
    time_limit_sec: 3 * 60 + 30,
    prep_time_sec: 2 * 60,
    min_words: 0,
    max_words: null,
    rubric_id: "TCF_EO",
    examiner_role_en: "plays the person you question",
    examiner_role_fr: "joue la personne que vous interrogez",
  },
  {
    id: "TCF_EO_T3",
    exam: "TCF_CANADA",
    skill: "speaking",
    name: "TCF · Tâche 3",
    short_en: "Give and defend an opinion",
    short_fr: "Exprimer un point de vue",
    instructions_en: "You answer a question on a topic of general interest, give your opinion and defend it. The examiner probes your reasons.",
    instructions_fr: "Vous répondez à une question d’intérêt général, donnez votre opinion et la défendez. L’examinateur approfondit vos raisons.",
    time_limit_sec: 4 * 60 + 30,
    prep_time_sec: 0,
    min_words: 0,
    max_words: null,
    rubric_id: "TCF_EO",
    examiner_role_en: "probes your opinion",
    examiner_role_fr: "approfondit votre opinion",
  },
];

const ANCH = (a: string, b: string, c: string) => ({ "4": a, "7": b, "10": c });
const SPEAKING_CRITERIA = [
  { key: "task", label_en: "Task & interaction", label_fr: "Réalisation et interaction", weight: 0.2, anchors: ANCH("Partly does the task; relies on the examiner.", "Does the task fully; keeps the exchange going.", "Leads naturally; adapts to every turn.") },
  { key: "coherence", label_en: "Coherence", label_fr: "Cohérence", weight: 0.2, anchors: ANCH("Short, disconnected answers.", "Clear, linked ideas with examples.", "Well-structured, nuanced argument.") },
  { key: "lexicon", label_en: "Vocabulary range", label_fr: "Étendue lexicale", weight: 0.2, anchors: ANCH("Basic everyday words.", "Good range for the topic.", "Precise and idiomatic.") },
  { key: "grammar", label_en: "Grammar", label_fr: "Morphosyntaxe", weight: 0.2, anchors: ANCH("Frequent errors that block meaning.", "Good control; errors don’t block meaning.", "Accurate, including complex forms.") },
  { key: "fluency", label_en: "Fluency", label_fr: "Aisance", weight: 0.2, anchors: ANCH("Many long pauses; hard to follow.", "Natural pace with some hesitation.", "Effortless, natural rhythm.") },
];
export const SPEAKING_RUBRICS: Rubric[] = [
  { id: "TEF_EO", exam: "TEF_CANADA", skill: "speaking", version: 0, updated_at: "2026-11-01T00:00:00Z", criteria: SPEAKING_CRITERIA },
  { id: "TCF_EO", exam: "TCF_CANADA", skill: "speaking", version: 0, updated_at: "2026-11-01T00:00:00Z", criteria: SPEAKING_CRITERIA },
];

/** Illustrated personas — never photos of real people. */
export const PERSONAS: Persona[] = [
  { id: "elise", name: "Élise", role_en: "Patient examiner", role_fr: "Examinatrice patiente", temperament: "warm", hue: 196 },
  { id: "marc", name: "Marc", role_en: "Brisk examiner", role_fr: "Examinateur pressé", temperament: "brisk", hue: 352 },
  { id: "nadia", name: "Nadia", role_en: "Neutral examiner", role_fr: "Examinatrice neutre", temperament: "neutral", hue: 160 },
  { id: "jp", name: "Jean-Philippe", role_en: "Sceptical friend", role_fr: "Ami sceptique", temperament: "sceptical", hue: 28 },
  { id: "amina", name: "Amina", role_en: "Friendly host", role_fr: "Hôtesse chaleureuse", temperament: "warm", hue: 268 },
  { id: "luc", name: "Luc", role_en: "Busy landlord", role_fr: "Propriétaire occupé", temperament: "brisk", hue: 40 },
];

export const ACCENTS: { id: Accent; en: string; fr: string; lang: string }[] = [
  { id: "qc", en: "Québec", fr: "Québec", lang: "fr-CA" },
  { id: "fr_eu", en: "France", fr: "France", lang: "fr-FR" },
  { id: "acadian", en: "Acadie", fr: "Acadie", lang: "fr-CA" },
];

/** `voices` config table: persona × accent → provider voice. */
export const VOICES: VoiceConfig[] = PERSONAS.flatMap((p, i) =>
  ACCENTS.map((a, j) => ({
    persona: p.id,
    accent: a.id,
    voice_id: `el_${p.id}_${a.id}`,
    gender: (["f", "m", "f", "m", "f", "m"] as const)[i],
    speed: p.temperament === "brisk" ? 1.1 : p.temperament === "warm" ? 0.92 : 1,
  })).map((v, k) => ({ ...v, speed: Math.round((v.speed + (k % 3 === 1 ? 0.02 : 0)) * 100) / 100 })),
);

export const SPEAKING_SCENARIOS: SpeakingScenario[] = [
  // ── first steps (A1): very short answers about yourself — served while a beginner finishes "French from zero" ──
  {
    id: "s-tcf1-a1",
    blueprint_id: "TCF_EO_T1",
    level_target: 2,
    theme: "daily_life",
    persona_id: "elise",
    title_fr: "Bonjour ! Présentez-vous",
    task_fr: "L’examinatrice vous pose des questions très simples. Répondez avec une petite phrase : « Je m’appelle… », « J’habite à… ».",
    opening_fr: "Bonjour ! Comment vous appelez-vous ?",
    questions: ["Vous habitez où ?", "Vous parlez quelles langues ?", "Vous aimez le café ?"],
  },
  // ── easier scenarios (A2 → B1): short, everyday, slow-paced; picked for beginners ──
  {
    id: "s-tcf1-e1",
    blueprint_id: "TCF_EO_T1",
    level_target: 3,
    theme: "daily_life",
    persona_id: "elise",
    title_fr: "Entretien simple : vous et votre famille",
    task_fr: "L’examinatrice vous pose des questions simples sur vous. Répondez avec des phrases courtes.",
    opening_fr: "Bonjour ! Comment vous appelez-vous ?",
    questions: ["Où habitez-vous ?", "Vous avez des enfants ou des frères et sœurs ?", "Qu’est-ce que vous aimez manger ?", "Qu’est-ce que vous faites le week-end ?"],
  },
  {
    id: "s-tcf3-e1",
    blueprint_id: "TCF_EO_T3",
    level_target: 4,
    theme: "leisure",
    persona_id: "marc",
    title_fr: "Le sport, c’est important ?",
    task_fr: "Question : « Est-ce que le sport est important dans la vie ? » Donnez votre avis avec un exemple.",
    opening_fr: "Voici la question : est-ce que le sport est important dans la vie ? Qu’en pensez-vous ?",
    objections: ["Pourquoi ?", "Vous faites du sport, vous ?", "Et si on n’a pas le temps ?"],
  },
  {
    id: "s-tefb-e1",
    blueprint_id: "TEF_EO_B",
    level_target: 4.5,
    theme: "leisure",
    persona_id: "jp",
    title_fr: "Convaincre un ami : un cours de cuisine",
    task_fr: "Vous avez vu une annonce : « Cours de cuisine, le mardi soir, 10 $. » Vous voulez convaincre votre ami de venir avec vous.",
    opening_fr: "Un cours de cuisine ? Bof, je ne sais pas… Pourquoi tu veux y aller ?",
    objections: ["Je ne sais pas cuisiner.", "Le mardi soir, je suis fatigué.", "C’est loin de chez moi ?"],
  },
  {
    id: "s-tefa-1",
    blueprint_id: "TEF_EO_A",
    level_target: 7,
    theme: "housing",
    persona_id: "luc",
    title_fr: "Annonce : appartement 4 ½ à louer, Plateau",
    task_fr: "Vous avez vu cette annonce : « 4 ½ lumineux à louer, Plateau-Mont-Royal, libre bientôt. » Vous téléphonez pour obtenir des informations.",
    opening_fr: "Bonjour, Luc à l’appareil. Vous appelez pour l’appartement, c’est ça ? Je vous écoute.",
    info: [
      { slot: "price", keywords: ["prix", "loyer", "coûte", "combien", "cher", "par mois"], answer_fr: "Le loyer est de 1 650 $ par mois, chauffage compris." },
      { slot: "location", keywords: ["où", "adresse", "quartier", "rue", "situé", "métro"], answer_fr: "C’est sur la rue Rachel, à cinq minutes à pied du métro Mont-Royal." },
      { slot: "size", keywords: ["chambres", "grand", "taille", "pièces", "pieds", "superficie"], answer_fr: "Deux chambres fermées, un salon double et une cuisine rénovée." },
      { slot: "availability", keywords: ["quand", "disponible", "libre", "date", "emménager"], answer_fr: "Il est libre à partir du 1er février." },
      { slot: "pets", keywords: ["animaux", "chat", "chien"], answer_fr: "Les chats sont acceptés, mais pas les chiens, désolé." },
      { slot: "lease", keywords: ["bail", "durée", "contrat", "an"], answer_fr: "C’est un bail d’un an, renouvelable." },
      { slot: "deposit", keywords: ["dépôt", "garantie", "caution", "enquête"], answer_fr: "Pas de dépôt, mais je fais une enquête de crédit." },
      { slot: "laundry", keywords: ["laveuse", "sécheuse", "lavage", "buanderie"], answer_fr: "Il y a des entrées pour laveuse et sécheuse." },
      { slot: "parking", keywords: ["stationnement", "voiture", "garer", "parking"], answer_fr: "Pas de stationnement privé, mais des vignettes de rue." },
      { slot: "visit", keywords: ["visiter", "visite", "voir"], answer_fr: "On peut visiter samedi matin, entre 10 h et midi." },
    ],
  },
  {
    id: "s-tefa-2",
    blueprint_id: "TEF_EO_A",
    level_target: 7,
    theme: "education",
    persona_id: "amina",
    title_fr: "Annonce : cours de cuisine du monde",
    task_fr: "Vous avez vu cette annonce : « Ateliers de cuisine du monde — petits groupes, tous niveaux. » Vous appelez pour vous renseigner.",
    opening_fr: "Bonjour ! Ateliers Saveurs du monde, Amina à l’appareil. Comment puis-je vous aider ?",
    info: [
      { slot: "price", keywords: ["prix", "coûte", "combien", "tarif", "payer"], answer_fr: "C’est 45 $ par atelier, ou 160 $ pour quatre ateliers." },
      { slot: "schedule", keywords: ["quand", "horaire", "jour", "heure", "soir"], answer_fr: "Les ateliers ont lieu le mardi et le jeudi, de 18 h 30 à 21 h." },
      { slot: "location", keywords: ["où", "adresse", "situé", "endroit"], answer_fr: "Nous sommes au centre communautaire, au 220 rue Saint-Joseph." },
      { slot: "group", keywords: ["groupe", "personnes", "combien de participants", "taille"], answer_fr: "Huit personnes au maximum par groupe." },
      { slot: "level", keywords: ["niveau", "débutant", "expérience"], answer_fr: "Tous les niveaux sont bienvenus, même les grands débutants." },
      { slot: "material", keywords: ["apporter", "matériel", "ingrédients", "tablier"], answer_fr: "Tout est fourni ; apportez seulement des contenants pour rapporter vos plats." },
      { slot: "allergies", keywords: ["allergie", "végétarien", "régime", "gluten"], answer_fr: "Oui, on adapte les recettes aux allergies si vous nous prévenez." },
      { slot: "register", keywords: ["inscrire", "inscription", "réserver"], answer_fr: "Vous pouvez vous inscrire en ligne ou par téléphone." },
    ],
  },
  {
    id: "s-tefb-1",
    blueprint_id: "TEF_EO_B",
    level_target: 7,
    theme: "community",
    persona_id: "jp",
    title_fr: "Convaincre un ami de s’inscrire à un club de vélo",
    task_fr: "Vous avez trouvé une annonce pour un club de vélo urbain dans votre ville. Vous essayez de convaincre votre ami Jean-Philippe de s’y inscrire avec vous.",
    opening_fr: "Un club de vélo en ville ? Franchement, je ne vois pas l’intérêt. Pourquoi tu veux m’embarquer là-dedans ?",
    objections: [
      "Mouais. Mais il pleut la moitié de l’année ici, non ?",
      "D’accord, mais ça coûte combien ? Je n’ai pas envie de payer pour transpirer.",
      "Et le soir, je suis épuisé après le travail. Où est-ce que je trouve le temps ?",
      "Rouler en ville, c’est dangereux. Tu as vu les voitures ?",
      "Bon… et si je n’aime pas ça après deux semaines ?",
    ],
  },
  {
    id: "s-tefb-2",
    blueprint_id: "TEF_EO_B",
    level_target: 8,
    theme: "work",
    persona_id: "jp",
    title_fr: "Convaincre un ami de suivre une formation en ligne",
    task_fr: "Vous avez vu une offre de formation en ligne en gestion de projet. Vous voulez convaincre votre ami de la suivre pour changer de poste.",
    opening_fr: "Une formation en ligne ? J’en ai déjà commencé deux et je ne les ai jamais finies. Pourquoi celle-là serait différente ?",
    objections: [
      "Les diplômes en ligne, les employeurs ne les prennent pas au sérieux.",
      "C’est cher, et je ne suis pas sûr que ça rapporte quelque chose.",
      "Je travaille déjà quarante heures par semaine. Quand est-ce que j’étudierais ?",
      "Et si je perds ma motivation au bout d’un mois, comme d’habitude ?",
    ],
  },
  {
    id: "s-tcf1-1",
    blueprint_id: "TCF_EO_T1",
    level_target: 6,
    theme: "daily_life",
    persona_id: "elise",
    title_fr: "Entretien : parlez-moi de vous",
    task_fr: "L’examinatrice vous pose des questions sur vous. Répondez en donnant des détails et des exemples.",
    opening_fr: "Bonjour, installez-vous. Pour commencer, pouvez-vous vous présenter ?",
    questions: [
      "Qu’est-ce que vous faites dans la vie ? Parlez-moi de votre travail ou de vos études.",
      "Comment se passe une journée typique pour vous ?",
      "Qu’est-ce que vous aimez faire pendant votre temps libre ?",
      "Pourquoi avez-vous choisi le Canada, ou cette ville ?",
      "Quels sont vos projets pour les prochaines années ?",
    ],
  },
  {
    id: "s-tcf2-1",
    blueprint_id: "TCF_EO_T2",
    level_target: 7,
    theme: "travel",
    persona_id: "nadia",
    title_fr: "Préparer un voyage avec une collègue",
    task_fr: "Votre collègue Nadia revient d’un voyage en Gaspésie. Vous voulez y aller cet été : posez-lui des questions pour organiser votre séjour.",
    opening_fr: "Ah, tu veux aller en Gaspésie ? Super idée ! Vas-y, demande-moi ce que tu veux.",
    info: [
      { slot: "transport", keywords: ["aller", "voiture", "train", "avion", "comment", "route"], answer_fr: "J’y suis allée en voiture, c’est le plus pratique. Compte environ dix heures depuis Montréal." },
      { slot: "duration", keywords: ["combien de jours", "longtemps", "durée", "semaine"], answer_fr: "Je dirais une semaine au minimum, sinon on passe sa vie dans l’auto." },
      { slot: "lodging", keywords: ["dormir", "hôtel", "logement", "camping", "chalet"], answer_fr: "On a fait du camping et deux nuits dans un gîte à Percé." },
      { slot: "budget", keywords: ["coûte", "budget", "cher", "prix", "argent"], answer_fr: "Pour une semaine, environ 900 $ chacun, essence comprise." },
      { slot: "activities", keywords: ["faire", "visiter", "activités", "voir"], answer_fr: "Le rocher Percé, l’île Bonaventure pour les fous de Bassan, et la randonnée au parc Forillon." },
      { slot: "season", keywords: ["quand", "saison", "mois", "période", "météo"], answer_fr: "Fin juin ou septembre : il y a moins de monde et il fait encore beau." },
      { slot: "food", keywords: ["manger", "restaurant", "nourriture", "plat"], answer_fr: "Il faut absolument goûter le homard et la morue fraîche !" },
    ],
  },
  {
    id: "s-tcf3-1",
    blueprint_id: "TCF_EO_T3",
    level_target: 7,
    theme: "technology",
    persona_id: "marc",
    title_fr: "Les écrans à l’école",
    task_fr: "Question : « Faut-il interdire les téléphones cellulaires à l’école ? » Donnez votre opinion et justifiez-la.",
    opening_fr: "Voici la question : faut-il interdire les téléphones cellulaires à l’école ? Qu’en pensez-vous ?",
    objections: ["Pourquoi pensez-vous cela ?", "Pouvez-vous me donner un exemple concret ?", "Pourtant, certains parents disent que le téléphone rassure. Qu’en dites-vous ?", "Et pour les élèves plus âgés, au secondaire, ce serait pareil ?"],
  },
  {
    id: "s-tcf3-2",
    blueprint_id: "TCF_EO_T3",
    level_target: 7,
    theme: "work",
    persona_id: "nadia",
    title_fr: "La semaine de quatre jours",
    task_fr: "Question : « La semaine de travail de quatre jours est-elle une bonne idée ? » Donnez votre opinion et justifiez-la.",
    opening_fr: "Voici la question : la semaine de quatre jours, est-ce une bonne idée selon vous ?",
    objections: ["Qu’est-ce qui vous fait dire ça ?", "Avez-vous un exemple, dans votre expérience ?", "Mais certaines entreprises disent que la productivité baisse. Qu’en pensez-vous ?", "Est-ce que ce serait possible dans tous les métiers ?"],
  },
];

/** Short speaking diagnostic (≈ 3 minutes) for the Gap Radar. */
export const SPEAKING_DIAGNOSTIC_SCENARIO_ID = "s-tcf1-1";

// ── M8: Canada Life story personas + scenarios run through the same Examiner Twin ──
import { STORY_CHARACTERS, STORY_PERSONAS, STORY_SCENARIOS } from "@/lib/story/season1";
export const ALL_PERSONAS: Persona[] = [...PERSONAS, ...STORY_PERSONAS];
export function personaById(id: string | null | undefined): Persona {
  return ALL_PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
}
export function scenarioById(id: string | null | undefined): SpeakingScenario | undefined {
  return SPEAKING_SCENARIOS.find((s) => s.id === id) ?? STORY_SCENARIOS.find((s) => s.id === id);
}
/** Voice for a persona + accent; story characters get a voice matching their gender. */
export function voiceFor(personaId: string, accent: Accent): VoiceConfig {
  const v = VOICES.find((x) => x.persona === personaId && x.accent === accent);
  if (v) return v;
  const ch = STORY_CHARACTERS.find((c) => `st-${c.id}` === personaId);
  return { persona: personaId, accent, voice_id: `el_${personaId}_${accent}`, gender: ch?.gender ?? "f", speed: 1 };
}
