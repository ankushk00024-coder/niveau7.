/**
 * PRD M4 seeds: speaking blueprints (public formats only), rubric skeletons, examiner personas,
 * the `voices` config table (persona × accent → provider voice) and original scenarios.
 * TODO(supabase): move into seed.sql; voice_id values are placeholders until ElevenLabs is connected.
 */
import { TCF_SCENARIOS } from "./tcf";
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
    id: "s-tefa-e1",
    blueprint_id: "TEF_EO_A",
    level_target: 3,
    theme: "leisure",
    persona_id: "amina",
    title_fr: "Annonce : cours de natation",
    task_fr: "Vous avez vu cette annonce : « Cours de natation pour adultes, piscine municipale. » Vous téléphonez. Posez des questions simples : le prix, les jours, l’heure, l’adresse.",
    opening_fr: "Bonjour, piscine municipale ! Je vous écoute.",
    info: [
      { slot: "price", keywords: ["prix", "coûte", "combien", "cher"], answer_fr: "C’est 12 $ par cours." },
      { slot: "days", keywords: ["jour", "quand", "lundi", "semaine"], answer_fr: "Le lundi et le jeudi." },
      { slot: "time", keywords: ["heure", "à quelle", "matin", "soir"], answer_fr: "À 18 h 30." },
      { slot: "place", keywords: ["où", "adresse", "rue"], answer_fr: "Au 25, rue du Parc." },
      { slot: "bring", keywords: ["apporter", "besoin", "maillot", "serviette"], answer_fr: "Un maillot et une serviette." },
    ],
  },
  {
    id: "s-tefb-a2",
    blueprint_id: "TEF_EO_B",
    level_target: 3,
    theme: "leisure",
    persona_id: "jp",
    title_fr: "Convaincre un ami : un pique-nique au parc",
    task_fr: "Vous avez vu une affiche : « Grand pique-nique gratuit au parc, samedi, musique et jeux. » Convainquez votre ami de venir avec vous. Donnez deux ou trois raisons simples.",
    opening_fr: "Un pique-nique ? Samedi ? Hmm… Pourquoi tu veux y aller ?",
    objections: ["Je n’aime pas beaucoup la musique.", "Et s’il pleut ?", "Je ne connais personne là-bas."],
  },
  {
    id: "s-tefa-c1",
    blueprint_id: "TEF_EO_A",
    level_target: 10,
    theme: "work",
    persona_id: "luc",
    title_fr: "Annonce : programme de mentorat pour entrepreneurs immigrants",
    task_fr: "Vous avez vu cette annonce : « Programme d’accompagnement de six mois pour entrepreneurs nouvellement arrivés — places limitées, sélection sur dossier. » Vous appelez pour obtenir des informations précises : conditions, sélection, coûts, engagements, résultats.",
    opening_fr: "Bonjour, Luc Tremblay, coordonnateur du programme. Je n’ai que quelques minutes, alors allez-y : qu’est-ce que vous voulez savoir ?",
    info: [
      { slot: "eligibility", keywords: ["admissible", "conditions", "critères", "qui peut", "statut", "résident"], answer_fr: "Il faut être résident permanent depuis moins de cinq ans et avoir un projet d’entreprise déjà structuré, pas seulement une idée." },
      { slot: "selection", keywords: ["sélection", "dossier", "choisis", "comité", "entrevue"], answer_fr: "Un comité étudie les dossiers, puis on convoque environ un tiers des candidats en entrevue devant un jury." },
      { slot: "cost", keywords: ["coûte", "prix", "frais", "gratuit", "payer"], answer_fr: "Le programme est subventionné, mais on demande une contribution de 500 $, remboursée si vous allez jusqu’au bout." },
      { slot: "commitment", keywords: ["engagement", "heures", "temps", "obligatoire", "présence"], answer_fr: "Comptez six heures par semaine, dont une rencontre obligatoire le jeudi soir. Deux absences non justifiées, et vous êtes exclu." },
      { slot: "mentor", keywords: ["mentor", "accompagnateur", "expert", "qui"], answer_fr: "Chaque participant est jumelé à un chef d’entreprise du même secteur, bénévole, qui a au moins dix ans d’expérience." },
      { slot: "results", keywords: ["résultats", "réussite", "taux", "après", "financement"], answer_fr: "Environ deux tiers des participants ont lancé leur entreprise dans l’année, et un sur cinq a obtenu un prêt de démarrage." },
      { slot: "deadline", keywords: ["date", "limite", "quand", "délai", "inscription"], answer_fr: "Le dépôt des dossiers ferme le 15 du mois prochain, à midi, sans exception." },
      { slot: "language", keywords: ["langue", "français", "anglais", "bilingue"], answer_fr: "Tout se déroule en français ; certains ateliers fiscaux sont offerts en anglais." },
    ],
  },
  {
    id: "s-tefb-c1",
    blueprint_id: "TEF_EO_B",
    level_target: 10.5,
    theme: "society",
    persona_id: "jp",
    title_fr: "Convaincre un ami : une année sabbatique de bénévolat",
    task_fr: "Vous avez vu une annonce : « Partez un an comme bénévole dans une coopérative du Grand Nord québécois — logé, nourri, formation incluse. » Votre ami, cadre dans une grande banque, est sceptique. Convainquez-le de postuler avec vous. Il ne sera jamais d’accord facilement.",
    opening_fr: "Une année de bénévolat dans le Nord ? Écoute, c’est très romantique, mais franchement, c’est une fuite. Explique-moi en quoi ce serait autre chose qu’un caprice.",
    objections: [
      "Une année sans salaire, avec mon hypothèque ? Sois réaliste.",
      "Sur un CV, un trou d’un an, ça se paie très cher dans la finance.",
      "Ces communautés n’ont pas besoin de nous ; c’est plutôt nous qui allons nous donner bonne conscience.",
      "Et le froid, l’isolement, la nuit polaire… tu crois vraiment qu’on tiendrait ?",
      "Admettons. Mais pourquoi maintenant, et pas dans dix ans, quand on aura les moyens ?",
    ],
  },
  // ── TCF tasks 1–3: lib/speaking/tcf.ts ──
  ...TCF_SCENARIOS,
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
