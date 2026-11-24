/**
 * PRD Appendix B — micro-skills (≈ 60) with BKT priors, and the maps that route scored evidence
 * (rubric criteria and error types) onto them. TODO(supabase): seed `micro_skills`.
 */
import type { Skill } from "@/lib/types";

export type MicroSkill = { id: string; skill: Skill; name_en: string; name_fr: string; prior: number; p_learn: number; p_slip: number; p_guess: number };

const M = (id: string, skill: Skill, en: string, fr: string, prior = 0.3): MicroSkill => ({ id, skill, name_en: en, name_fr: fr, prior, p_learn: 0.1, p_slip: 0.1, p_guess: 0.2 });

export const MICRO_SKILLS: MicroSkill[] = [
  // speaking
  M("SPK_FLUENCY", "speaking", "Fluency", "Aisance"),
  M("SPK_PRON_NASALS", "speaking", "Nasal vowels", "Voyelles nasales"),
  M("SPK_PRON_R", "speaking", "French R", "Le R français"),
  M("SPK_LIAISON", "speaking", "Liaison", "Liaison"),
  M("SPK_QUESTIONS", "speaking", "Asking questions", "Poser des questions"),
  M("SPK_ARGUMENT", "speaking", "Arguing a point", "Argumenter"),
  M("SPK_CONCESSION", "speaking", "Conceding", "Concéder"),
  M("SPK_REBUTTAL", "speaking", "Rebutting", "Réfuter"),
  M("SPK_REGISTER", "speaking", "Register", "Registre"),
  M("SPK_INTERACTION", "speaking", "Interaction", "Interaction"),
  M("SPK_TENSES", "speaking", "Tenses in speech", "Temps à l’oral"),
  M("SPK_RANGE", "speaking", "Spoken range", "Étendue à l’oral"),
  M("SPK_DESCRIBE", "speaking", "Describing", "Décrire"),
  M("SPK_NARRATE", "speaking", "Narrating", "Raconter"),
  M("SPK_OPINION", "speaking", "Giving opinions", "Donner son avis"),
  M("SPK_FILLERS", "speaking", "Thinking phrases", "Formules de réflexion"),
  // writing
  M("WRT_TASK_COMPLETION", "writing", "Task completion", "Réalisation de la tâche"),
  M("WRT_CONNECTORS", "writing", "Connectors", "Connecteurs"),
  M("WRT_PARAGRAPHING", "writing", "Paragraphing", "Paragraphes"),
  M("WRT_GENDER_AGREEMENT", "writing", "Gender agreement", "Accord en genre"),
  M("WRT_VERB_AGREEMENT", "writing", "Verb agreement", "Accord du verbe"),
  M("WRT_PASSE_IMPARFAIT", "writing", "Past tenses", "Passé composé / imparfait"),
  M("WRT_SUBJONCTIF", "writing", "Subjunctive", "Subjonctif"),
  M("WRT_PRONOUNS_Y_EN", "writing", "Pronouns y / en", "Pronoms y / en"),
  M("WRT_REGISTER_LETTER", "writing", "Formal letters", "Lettre formelle"),
  M("WRT_ARGUMENT", "writing", "Written argument", "Argumentation écrite"),
  M("WRT_RANGE", "writing", "Written range", "Étendue lexicale"),
  M("WRT_SPELLING_ACCENTS", "writing", "Spelling & accents", "Orthographe et accents"),
  M("WRT_ARTICLES", "writing", "Articles & contractions", "Articles et contractions"),
  M("WRT_NEGATION", "writing", "Negation", "Négation"),
  M("WRT_RELATIVES", "writing", "Relative pronouns", "Pronoms relatifs"),
  M("WRT_CONDITIONAL", "writing", "Conditional", "Conditionnel"),
  M("WRT_NARRATION", "writing", "Narrating events", "Récit"),
  M("WRT_SUMMARY", "writing", "Summarising", "Résumer"),
  M("WRT_COMPARE", "writing", "Comparing views", "Comparer des points de vue"),
  // listening
  M("LIS_GIST", "listening", "Gist", "Idée générale"),
  M("LIS_DETAIL", "listening", "Details", "Détails"),
  M("LIS_NUMBERS_DATES", "listening", "Numbers & dates", "Nombres et dates"),
  M("LIS_IMPLICIT", "listening", "Implied meaning", "Implicite"),
  M("LIS_ACCENT_QC", "listening", "Québec accent", "Accent québécois"),
  M("LIS_ACCENT_ACADIAN", "listening", "Acadian accent", "Accent acadien"),
  M("LIS_ACCENT_WAFR", "listening", "West African accent", "Accent d’Afrique de l’Ouest"),
  M("LIS_SPEED", "listening", "Fast speech", "Débit rapide"),
  M("LIS_NOISE", "listening", "Background noise", "Bruit de fond"),
  M("LIS_ATTITUDE", "listening", "Speaker attitude", "Attitude du locuteur"),
  M("LIS_INSTRUCTIONS", "listening", "Instructions", "Consignes"),
  M("LIS_ANNOUNCEMENTS", "listening", "Announcements", "Annonces"),
  M("LIS_INTERVIEWS", "listening", "Interviews", "Entrevues"),
  // reading
  M("REA_SKIM", "reading", "Skimming", "Lecture rapide"),
  M("REA_SCAN", "reading", "Scanning", "Repérage"),
  M("REA_INFERENCE", "reading", "Inference", "Inférence"),
  M("REA_VOCAB_CONTEXT", "reading", "Vocabulary in context", "Vocabulaire en contexte"),
  M("REA_TEXT_TYPE", "reading", "Text types", "Types de textes"),
  M("REA_TIME_MGMT", "reading", "Time management", "Gestion du temps"),
  M("REA_ARGUMENT", "reading", "Following an argument", "Suivre une argumentation"),
  M("REA_DOCUMENTS", "reading", "Everyday documents", "Documents courants"),
  M("REA_OPINION", "reading", "Opinion pieces", "Textes d’opinion"),
  M("REA_DETAIL", "reading", "Precise details", "Détails précis"),
  M("REA_REFERENCE", "reading", "Reference words", "Mots de référence"),
  M("REA_LONG", "reading", "Long texts", "Textes longs"),
];

export const microSkill = (id: string) => MICRO_SKILLS.find((m) => m.id === id);

/** Rubric criterion → micro-skills it evidences, per skill. */
export const CRITERION_MAP: Record<"writing" | "speaking", Record<string, string[]>> = {
  writing: {
    task: ["WRT_TASK_COMPLETION"],
    coherence: ["WRT_CONNECTORS", "WRT_PARAGRAPHING", "WRT_ARGUMENT"],
    lexicon: ["WRT_RANGE"],
    grammar: ["WRT_VERB_AGREEMENT", "WRT_GENDER_AGREEMENT", "WRT_ARTICLES"],
  },
  speaking: {
    task: ["SPK_INTERACTION", "SPK_QUESTIONS"],
    coherence: ["SPK_ARGUMENT", "SPK_OPINION"],
    lexicon: ["SPK_RANGE"],
    grammar: ["SPK_TENSES"],
    fluency: ["SPK_FLUENCY", "SPK_FILLERS"],
  },
};

/** Error type → micro-skill (Error Genome → learner model). */
export const ERROR_MICRO: Record<string, string> = {
  PREPOSITION: "WRT_ARTICLES",
  ARTICLE_PARTITIVE: "WRT_ARTICLES",
  ELISION: "WRT_SPELLING_ACCENTS",
  SPELLING_ACCENT: "WRT_SPELLING_ACCENTS",
  COMPARATIVE: "WRT_RANGE",
  ANGLICISM: "WRT_RANGE",
  PASSE_COMPOSE_AUX: "WRT_PASSE_IMPARFAIT",
  VERB_AGREEMENT: "WRT_VERB_AGREEMENT",
  SUBJONCTIF_MISSING: "WRT_SUBJONCTIF",
  REGISTER_MISMATCH: "WRT_REGISTER_LETTER",
  NEGATION: "WRT_NEGATION",
  GENDER_AGREEMENT: "WRT_GENDER_AGREEMENT",
  CONNECTOR_REPETITION: "WRT_CONNECTORS",
  TASK_ELEMENT_MISSING: "WRT_TASK_COMPLETION",
  FILLED_PAUSES: "SPK_FILLERS",
  SHORT_ANSWERS: "SPK_RANGE",
  QUESTION_FORMS: "SPK_QUESTIONS",
  NO_EXAMPLES: "SPK_ARGUMENT",
};

/** Human labels for Error Genome entries. */
export const ERROR_LABEL: Record<string, { en: string; fr: string }> = {
  PREPOSITION: { en: "à le / de les contractions", fr: "Contractions à le / de les" },
  ARTICLE_PARTITIVE: { en: "Quantity + de", fr: "Quantité + de" },
  ELISION: { en: "Elision (qu’, j’, s’il)", fr: "Élision (qu’, j’, s’il)" },
  SPELLING_ACCENT: { en: "Missing accents", fr: "Accents manquants" },
  COMPARATIVE: { en: "Plus mieux / plus pire", fr: "Plus mieux / plus pire" },
  ANGLICISM: { en: "Anglicisms", fr: "Anglicismes" },
  PASSE_COMPOSE_AUX: { en: "Être with movement verbs", fr: "Être avec les verbes de mouvement" },
  VERB_AGREEMENT: { en: "Verb agreement", fr: "Accord du verbe" },
  SUBJONCTIF_MISSING: { en: "Missing subjunctive", fr: "Subjonctif manquant" },
  REGISTER_MISMATCH: { en: "Informal register", fr: "Registre familier" },
  NEGATION: { en: "Dropped “ne”", fr: "« ne » oublié" },
  GENDER_AGREEMENT: { en: "Noun gender", fr: "Genre des noms" },
  CONNECTOR_REPETITION: { en: "Repeated connectors", fr: "Connecteurs répétés" },
  TASK_ELEMENT_MISSING: { en: "Task length & elements", fr: "Longueur et éléments de la tâche" },
  FILLED_PAUSES: { en: "Filled pauses (euh…)", fr: "Hésitations (euh…)" },
  SHORT_ANSWERS: { en: "Short answers", fr: "Réponses courtes" },
  QUESTION_FORMS: { en: "Question forms", fr: "Forme des questions" },
  NO_EXAMPLES: { en: "Arguments without examples", fr: "Arguments sans exemples" },
};
