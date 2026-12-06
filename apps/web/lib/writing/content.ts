/**
 * PRD M1/M3 seeds for writing: task blueprints (public formats only), rubric skeletons and
 * original practice prompts. Never real exam items. TODO(supabase): move into supabase/seed.sql.
 */
import type { ContentItem, Rubric, TaskBlueprint } from "@/lib/types";

export const WRITING_BLUEPRINTS: TaskBlueprint[] = [
  {
    id: "TEF_EE_A",
    exam: "TEF_CANADA",
    skill: "writing",
    name: "TEF · Section A",
    short_en: "Continue a news story",
    short_fr: "Suite d’un article",
    instructions_en: "Read the start of a short news article and write what happens next, as a journalist would. Stay factual, keep the same tone and give details.",
    instructions_fr: "Lisez le début d’un court article de presse et rédigez la suite, comme un journaliste. Restez factuel, gardez le même ton et donnez des détails.",
    time_limit_sec: 25 * 60,
    min_words: 80,
    max_words: null,
    rubric_id: "TEF_EE",
  },
  {
    id: "TEF_EE_B",
    exam: "TEF_CANADA",
    skill: "writing",
    name: "TEF · Section B",
    short_en: "Argue your point of view",
    short_fr: "Défendre un point de vue",
    instructions_en: "React to a statement in a letter to a newspaper. Give your opinion and defend it with at least three arguments and examples.",
    instructions_fr: "Réagissez à une affirmation dans une lettre à un journal. Donnez votre opinion et défendez-la avec au moins trois arguments et des exemples.",
    time_limit_sec: 35 * 60,
    min_words: 200,
    max_words: null,
    rubric_id: "TEF_EE",
  },
  {
    id: "TCF_EE_T1",
    exam: "TCF_CANADA",
    skill: "writing",
    name: "TCF · Tâche 1",
    short_en: "Short message",
    short_fr: "Message court",
    instructions_en: "Write a short message to describe, tell or explain something to someone you know.",
    instructions_fr: "Rédigez un message court pour décrire, raconter ou expliquer quelque chose à une personne que vous connaissez.",
    time_limit_sec: 10 * 60,
    min_words: 60,
    max_words: 120,
    rubric_id: "TCF_EE",
  },
  {
    id: "TCF_EE_T2",
    exam: "TCF_CANADA",
    skill: "writing",
    name: "TCF · Tâche 2",
    short_en: "Article or letter",
    short_fr: "Article ou courrier",
    instructions_en: "Write an article, blog post or letter telling about an experience and giving your impressions.",
    instructions_fr: "Rédigez un article, un billet de blogue ou une lettre pour raconter une expérience et donner vos impressions.",
    time_limit_sec: 20 * 60,
    min_words: 120,
    max_words: 150,
    rubric_id: "TCF_EE",
  },
  {
    id: "TCF_EE_T3",
    exam: "TCF_CANADA",
    skill: "writing",
    name: "TCF · Tâche 3",
    short_en: "Compare two opinions",
    short_fr: "Comparer deux opinions",
    instructions_en: "Two short texts give opposite opinions. Summarise both, then give and justify your own position.",
    instructions_fr: "Deux courts textes présentent des opinions opposées. Résumez-les, puis donnez et justifiez votre position.",
    time_limit_sec: 30 * 60,
    min_words: 120,
    max_words: 180,
    rubric_id: "TCF_EE",
  },
];

const ANCHORS_TODO = { "4": "", "7": "", "10": "" };

/** Rubric skeletons — version 0 until examiners author the anchors in /admin/rubrics. */
export const SEED_RUBRICS: Rubric[] = [
  {
    id: "TEF_EE",
    exam: "TEF_CANADA",
    skill: "writing",
    version: 0,
    updated_at: "2026-11-01T00:00:00Z",
    criteria: [
      { key: "task", label_en: "Task completion", label_fr: "Réalisation de la tâche", weight: 0.25, anchors: { "4": "Answers part of the task; key elements missing.", "7": "Covers every required element with relevant detail.", "10": "Fully and precisely developed; well adapted to the reader." } },
      { key: "coherence", label_en: "Coherence & cohesion", label_fr: "Cohérence et cohésion", weight: 0.25, anchors: { "4": "Ideas listed with simple links (et, mais).", "7": "Clear paragraphs; varied connectors used correctly.", "10": "Smooth, logical progression; wide range of linking devices." } },
      { key: "lexicon", label_en: "Vocabulary range", label_fr: "Étendue lexicale", weight: 0.25, anchors: { "4": "Basic, repetitive vocabulary.", "7": "Good range for the topic; some precise words.", "10": "Precise, idiomatic and varied." } },
      { key: "grammar", label_en: "Grammar & spelling", label_fr: "Morphosyntaxe et orthographe", weight: 0.25, anchors: { "4": "Frequent errors that sometimes block meaning.", "7": "Good control; errors don’t block meaning.", "10": "Consistently accurate, including complex forms." } },
    ],
  },
  {
    id: "TCF_EE",
    exam: "TCF_CANADA",
    skill: "writing",
    version: 0,
    updated_at: "2026-11-01T00:00:00Z",
    criteria: [
      { key: "task", label_en: "Task completion", label_fr: "Réalisation de la tâche", weight: 0.25, anchors: ANCHORS_TODO },
      { key: "coherence", label_en: "Coherence & cohesion", label_fr: "Cohérence et cohésion", weight: 0.25, anchors: ANCHORS_TODO },
      { key: "lexicon", label_en: "Vocabulary range", label_fr: "Étendue lexicale", weight: 0.25, anchors: ANCHORS_TODO },
      { key: "grammar", label_en: "Grammar & spelling", label_fr: "Morphosyntaxe et orthographe", weight: 0.25, anchors: ANCHORS_TODO },
    ],
  },
];

const T = "2026-10-15T12:00:00Z";
function item(id: string, blueprint_id: string, theme: string, level: number, content: ContentItem["content"]): ContentItem {
  return { id, blueprint_id, skill: "writing", level_target: level, theme, content, status: "live", source: "human_written", reviewed_by: "seed", reviewed_at: T, qa_notes: [], created_at: T };
}

/** Word limits for this prompt: a beginner prompt can ask for less than the exam format. */
export function withItemLimits<B extends { min_words: number; max_words: number | null }>(bp: B, item?: Pick<ContentItem, "content"> | null): B {
  const c = item?.content;
  if (!c || c.min_words == null) return bp;
  return { ...bp, min_words: c.min_words, max_words: c.max_words !== undefined ? c.max_words : bp.max_words };
}

/** Original practice prompts (4 per blueprint). TODO(M3 content): Content Studio tops each up to 20. */
export const SEED_ITEMS: ContentItem[] = [
  // ── first steps (A1): a few short sentences, served while a beginner finishes "French from zero" ──
  item("w-tcf1-a1", "TCF_EE_T1", "daily_life", 2, {
    prompt_fr: "Écrivez un petit message à un ami : dites bonjour, donnez votre prénom et dites ce que vous faites aujourd’hui (20 à 40 mots).",
    required_elements: ["Bonjour + votre prénom", "Ce que vous faites aujourd’hui", "Au revoir"],
    min_words: 20,
    max_words: 40,
  }),
  item("w-tcf2-a1", "TCF_EE_T2", "daily_life", 2, {
    prompt_fr: "Présentez-vous : votre prénom, votre âge, votre ville et une chose que vous aimez (25 à 50 mots).",
    required_elements: ["Prénom et âge", "Votre ville", "Une chose que vous aimez"],
    min_words: 25,
    max_words: 50,
  }),
  item("w-tcf3-a1", "TCF_EE_T3", "daily_life", 2.5, {
    prompt_fr: "Vous préférez le café ou le thé ? Dites ce que vous aimez et pourquoi, en 2 ou 3 phrases (20 à 50 mots).",
    required_elements: ["Votre choix", "Pourquoi (parce que…)"],
    min_words: 20,
    max_words: 50,
  }),
  item("w-tefa-a1", "TEF_EE_A", "community", 2.5, {
    lead_fr: "Lundi matin, Ana arrive à Montréal. Il fait froid…",
    prompt_fr: "Continuez l’histoire en 3 ou 4 phrases simples : où va Ana ? Qu’est-ce qu’elle fait ? (25 à 50 mots)",
    required_elements: ["Où va Ana", "Ce qu’elle fait"],
    min_words: 25,
    max_words: 50,
  }),
  item("w-tefb-a1", "TEF_EE_B", "leisure", 2.5, {
    prompt_fr: "« Le week-end, c’est pour se reposer. » Vous êtes d’accord ? Écrivez 3 phrases simples avec votre avis (20 à 50 mots).",
    required_elements: ["Oui ou non", "Une raison", "Ce que vous faites le week-end"],
    min_words: 20,
    max_words: 50,
  }),
  // ── easier prompts (A2 → B1) so beginners write at their own level; the planner picks by level ──
  item("w-tcf1-e1", "TCF_EE_T1", "daily_life", 3.5, {
    prompt_fr: "Écrivez un message à un ami pour l’inviter à manger chez vous samedi. Dites l’heure et ce que vous allez manger (60 à 120 mots).",
    required_elements: ["L’invitation (jour, heure)", "Le repas", "Une question à votre ami"],
  }),
  item("w-tcf2-e1", "TCF_EE_T2", "daily_life", 4, {
    prompt_fr: "Vous avez passé un bon week-end. Écrivez un court texte pour le blogue de votre cours de français : où êtes-vous allé et qu’avez-vous fait ? (120 à 150 mots)",
    required_elements: ["Le lieu", "Deux activités au passé", "Votre impression"],
  }),
  item("w-tcf3-e1", "TCF_EE_T3", "daily_life", 4.5, {
    prompt_fr: "Document 1 : « Le vélo, c’est bon pour la santé. » Document 2 : « En hiver, le vélo est dangereux. » Donnez votre avis en comparant les deux idées (120 à 180 mots).",
    required_elements: ["Une idée du document 1", "Une idée du document 2", "Votre opinion"],
  }),
  item("w-tefa-e1", "TEF_EE_A", "community", 4, {
    lead_fr: "Laval, dimanche. Ce matin, un petit chien a été retrouvé devant l’école du quartier. Il portait un collier rouge…",
    prompt_fr: "Continuez cet article : qui a trouvé le chien, et que s’est-il passé ensuite ? (80 mots minimum)",
    required_elements: ["Qui a trouvé le chien", "Ce qui s’est passé", "La fin de l’histoire"],
  }),
  item("w-tefb-e1", "TEF_EE_B", "leisure", 4.5, {
    prompt_fr: "« Les enfants passent trop de temps devant les écrans. » Écrivez une lettre au journal pour donner votre opinion avec deux exemples (200 mots minimum).",
    required_elements: ["Votre opinion", "Deux exemples", "Une conclusion"],
  }),
  item("w-tefa-1", "TEF_EE_A", "community", 7, {
    lead_fr: "Sherbrooke, samedi matin. Une cinquantaine de bénévoles se sont retrouvés au parc Jacques-Cartier pour une grande corvée de nettoyage des berges. Vers 10 h, l’un d’eux a fait une découverte inattendue…",
    prompt_fr: "Rédigez la suite de cet article (80 mots minimum).",
    required_elements: ["Ce qui a été découvert", "La réaction des bénévoles", "Ce qui s’est passé ensuite"],
  }),
  item("w-tefa-2", "TEF_EE_A", "transport", 7, {
    lead_fr: "Moncton, mardi. En pleine heure de pointe, un autobus de la ville s’est arrêté brusquement sur la rue Main. Le chauffeur a demandé aux passagers de rester calmes…",
    prompt_fr: "Rédigez la suite de cet article (80 mots minimum).",
    required_elements: ["La cause de l’arrêt", "Le comportement des passagers", "La fin de l’incident"],
  }),
  item("w-tefa-3", "TEF_EE_A", "weather", 6, {
    lead_fr: "Gatineau, jeudi soir. Une panne d’électricité a plongé trois quartiers dans le noir pendant plusieurs heures. Dans une petite épicerie de la rue Principale, la propriétaire a eu une idée…",
    prompt_fr: "Rédigez la suite de cet article (80 mots minimum).",
    required_elements: ["L’idée de la propriétaire", "La réaction des voisins", "Le retour du courant"],
  }),
  item("w-tefa-4", "TEF_EE_A", "work", 8, {
    lead_fr: "Québec, lundi. Une jeune entreprise de la Basse-Ville a annoncé qu’elle passait à la semaine de quatre jours pour tous ses employés. Trois mois plus tard, les premiers résultats surprennent…",
    prompt_fr: "Rédigez la suite de cet article (80 mots minimum).",
    required_elements: ["Les résultats observés", "Le témoignage d’un employé", "Les projets de l’entreprise"],
  }),
  item("w-tefb-1", "TEF_EE_B", "work", 7, {
    prompt_fr: "« Le télétravail devrait devenir la norme pour tous les emplois de bureau. » Vous écrivez au courrier des lecteurs d’un journal pour donner votre opinion. Développez au moins trois arguments (200 mots minimum).",
    required_elements: ["Une opinion claire", "Trois arguments au moins", "Des exemples concrets", "Une formule de lettre"],
  }),
  item("w-tefb-2", "TEF_EE_B", "environment", 7, {
    prompt_fr: "« Les voitures devraient être interdites au centre-ville des grandes villes canadiennes. » Vous réagissez dans une lettre au journal local. Développez au moins trois arguments (200 mots minimum).",
    required_elements: ["Une opinion claire", "Trois arguments au moins", "Des exemples concrets", "Une formule de lettre"],
  }),
  item("w-tefb-3", "TEF_EE_B", "technology", 8, {
    prompt_fr: "« Les téléphones cellulaires devraient être interdits dans toutes les écoles secondaires. » Donnez votre avis dans une lettre au journal de votre quartier (200 mots minimum).",
    required_elements: ["Une opinion claire", "Trois arguments au moins", "Des exemples concrets", "Une formule de lettre"],
  }),
  item("w-tefb-4", "TEF_EE_B", "housing", 7, {
    prompt_fr: "« Chaque ville devrait limiter la location de logements aux touristes. » Vous écrivez au courrier des lecteurs pour défendre votre position (200 mots minimum).",
    required_elements: ["Une opinion claire", "Trois arguments au moins", "Des exemples concrets", "Une formule de lettre"],
  }),
  item("w-tcf1-1", "TCF_EE_T1", "daily_life", 6, {
    prompt_fr: "Vous venez d’emménager dans un nouvel appartement. Écrivez un message à un ami pour lui décrire votre logement et votre quartier (60 à 120 mots).",
    required_elements: ["Description du logement", "Description du quartier", "Une invitation ou une question"],
  }),
  item("w-tcf1-2", "TCF_EE_T1", "leisure", 6, {
    prompt_fr: "Un collègue vous demande conseil pour passer une fin de semaine dans votre ville. Écrivez-lui un message avec vos suggestions (60 à 120 mots).",
    required_elements: ["Deux activités au moins", "Une recommandation de restaurant ou de lieu", "Une formule amicale"],
  }),
  item("w-tcf1-3", "TCF_EE_T1", "work", 6, {
    prompt_fr: "Vous ne pourrez pas assister à une réunion d’équipe demain. Écrivez un message à votre responsable pour l’informer et proposer une solution (60 à 120 mots).",
    required_elements: ["La raison de l’absence", "Une solution proposée", "Une formule de politesse"],
  }),
  item("w-tcf1-4", "TCF_EE_T1", "health", 5, {
    prompt_fr: "Vous avez commencé un nouveau sport. Écrivez un message à une amie pour lui raconter votre première séance (60 à 120 mots).",
    required_elements: ["Le sport choisi", "Le déroulement de la séance", "Vos impressions"],
  }),
  item("w-tcf2-1", "TCF_EE_T2", "travel", 7, {
    prompt_fr: "Vous avez participé à un voyage organisé qui ne s’est pas passé comme prévu. Vous écrivez un billet de blogue pour raconter cette expérience et donner vos impressions (120 à 150 mots).",
    required_elements: ["Le récit du voyage", "Les problèmes rencontrés", "Vos impressions et conseils"],
  }),
  item("w-tcf2-2", "TCF_EE_T2", "community", 7, {
    prompt_fr: "Vous avez fait du bénévolat dans un organisme de votre ville. Écrivez un article pour le bulletin de votre quartier afin de raconter cette expérience (120 à 150 mots).",
    required_elements: ["L’organisme et votre rôle", "Un moment marquant", "Ce que vous en retenez"],
  }),
  item("w-tcf2-3", "TCF_EE_T2", "education", 7, {
    prompt_fr: "Vous avez suivi une formation en ligne. Écrivez une lettre à l’organisme de formation pour donner votre avis sur ce cours (120 à 150 mots).",
    required_elements: ["Le cours suivi", "Les points positifs", "Les points à améliorer"],
  }),
  item("w-tcf2-4", "TCF_EE_T2", "culture", 7, {
    prompt_fr: "Vous avez assisté à un festival au Canada. Écrivez un billet de blogue pour raconter la journée et donner vos impressions (120 à 150 mots).",
    required_elements: ["Le festival", "Le déroulement de la journée", "Vos impressions"],
  }),
  item("w-tcf3-1", "TCF_EE_T3", "technology", 8, {
    prompt_fr:
      "Document 1 : « Les applications de rencontre ont rendu les relations plus simples et plus accessibles. » Document 2 : « Ces applications rendent les relations plus superficielles. » Résumez les deux points de vue, puis donnez votre opinion en la justifiant (120 à 180 mots).",
    required_elements: ["Résumé du document 1", "Résumé du document 2", "Votre opinion justifiée"],
  }),
  item("w-tcf3-2", "TCF_EE_T3", "environment", 8, {
    prompt_fr:
      "Document 1 : « Acheter des vêtements d’occasion est le meilleur moyen de protéger la planète. » Document 2 : « Ce n’est pas aux consommateurs, mais aux entreprises de changer. » Résumez les deux points de vue, puis donnez votre opinion (120 à 180 mots).",
    required_elements: ["Résumé du document 1", "Résumé du document 2", "Votre opinion justifiée"],
  }),
  item("w-tcf3-3", "TCF_EE_T3", "education", 7, {
    prompt_fr:
      "Document 1 : « Les devoirs à la maison sont indispensables à la réussite scolaire. » Document 2 : « Les devoirs créent du stress et des inégalités entre les élèves. » Résumez les deux points de vue, puis donnez votre opinion (120 à 180 mots).",
    required_elements: ["Résumé du document 1", "Résumé du document 2", "Votre opinion justifiée"],
  }),
  item("w-tcf3-4", "TCF_EE_T3", "work", 8, {
    prompt_fr:
      "Document 1 : « Changer souvent d’emploi permet d’apprendre plus vite. » Document 2 : « Rester longtemps dans la même entreprise apporte stabilité et reconnaissance. » Résumez les deux points de vue, puis donnez votre opinion (120 à 180 mots).",
    required_elements: ["Résumé du document 1", "Résumé du document 2", "Votre opinion justifiée"],
  }),
  // ── advanced (C1 → C2): served in practice exams when a learner picks the top levels ──
  item("w-tefa-c1", "TEF_EE_A", "work", 10, {
    lead_fr: "Montréal, mercredi. Une entreprise de logiciels de la rue Saint-Laurent a annoncé qu’elle confiait désormais le recrutement de ses employés à un algorithme. Dès le premier mois, plusieurs candidats écartés ont décidé de contester publiquement cette décision…",
    prompt_fr: "Rédigez la suite de cet article de presse (80 mots minimum). Variez les points de vue (entreprise, candidats, experts) et adoptez le style journalistique.",
    required_elements: ["Les arguments des candidats", "La réponse de l’entreprise", "L’avis d’un expert ou d’une autorité", "Un dénouement crédible"],
  }),
  item("w-tefa-c2", "TEF_EE_A", "culture", 11.5, {
    lead_fr: "Trois-Rivières, dimanche. Le manuscrit inédit d’un poète québécois disparu en 1962 a été retrouvé dans le grenier d’une maison promise à la démolition. Sa publication, annoncée en grande pompe, divise déjà les héritiers, l’éditeur et les spécialistes…",
    prompt_fr: "Rédigez la suite de cet article (80 mots minimum) dans un registre soutenu : rapportez les positions en présence avec nuance, sans prendre parti.",
    required_elements: ["Les enjeux juridiques ou moraux", "Les positions divergentes", "Un discours rapporté maîtrisé", "Une chute qui ouvre le débat"],
  }),
  item("w-tefb-c1", "TEF_EE_B", "society", 10, {
    prompt_fr:
      "« Le vote devrait être obligatoire au Canada, comme en Australie, avec une amende pour les abstentionnistes. » Vous réagissez dans une lettre ouverte au journal. Défendez une position nuancée, réfutez au moins un contre-argument et appuyez-vous sur des exemples précis (200 mots minimum).",
    required_elements: ["Une thèse nuancée", "Trois arguments développés", "Une concession suivie d’une réfutation", "Des exemples précis", "Une conclusion qui élargit"],
  }),
  item("w-tefb-c2", "TEF_EE_B", "technology", 11.5, {
    prompt_fr:
      "« À l’ère de l’intelligence artificielle, apprendre une langue étrangère n’a plus aucune utilité. » Rédigez une tribune argumentée pour un grand quotidien. Votre texte doit montrer la complexité de la question, discuter les présupposés de cette affirmation et convaincre un lectorat exigeant (200 mots minimum).",
    required_elements: ["Analyse des présupposés", "Argumentation dialectique", "Registre soutenu et lexique précis", "Exemples ou références pertinents", "Une conclusion percutante"],
  }),
  item("w-tcf1-c1", "TCF_EE_T1", "work", 10, {
    prompt_fr:
      "Vous êtes responsable d’une équipe. Un projet important a pris du retard à cause d’une erreur de votre service. Écrivez un courriel à votre client pour l’informer, reconnaître le problème sans l’exagérer et proposer des solutions concrètes (60 à 120 mots).",
    required_elements: ["Un registre professionnel", "La situation expliquée avec tact", "Des solutions concrètes", "Une formule de clôture adaptée"],
  }),
  item("w-tcf1-c2", "TCF_EE_T1", "community", 11.5, {
    prompt_fr:
      "Votre association de quartier a reçu une lettre très critique d’un voisin influent au sujet du festival que vous organisez. Rédigez une réponse diplomatique qui apaise le conflit tout en défendant fermement le projet (60 à 120 mots).",
    required_elements: ["Un ton diplomatique et ferme", "Une réponse aux critiques", "Une proposition de compromis", "Une concision maîtrisée"],
  }),
  item("w-tcf2-c1", "TCF_EE_T2", "environment", 10, {
    prompt_fr:
      "Votre municipalité a remplacé un stationnement du centre-ville par un parc urbain. Rédigez un article pour le journal local qui raconte la transformation et en analyse les effets, positifs et négatifs, sur la vie du quartier (120 à 150 mots).",
    required_elements: ["Le récit de la transformation", "Des effets positifs et négatifs", "Des témoignages ou des faits", "Une conclusion analytique"],
  }),
  item("w-tcf2-c2", "TCF_EE_T2", "culture", 11.5, {
    prompt_fr:
      "Vous avez assisté à une pièce de théâtre très controversée. Rédigez une critique pour un blogue culturel exigeant : évoquez la mise en scène, les réactions du public et votre jugement personnel, argumenté et nuancé (120 à 150 mots).",
    required_elements: ["Une présentation de l’œuvre", "Une analyse de la mise en scène", "Les réactions du public", "Un jugement argumenté et nuancé"],
  }),
  item("w-tcf3-c1", "TCF_EE_T3", "health", 10, {
    prompt_fr:
      "Document 1 : « Taxer fortement les boissons sucrées est le moyen le plus efficace de lutter contre l’obésité : l’expérience de plusieurs pays le prouve. » Document 2 : « Ces taxes frappent d’abord les ménages modestes et infantilisent les citoyens ; seule l’éducation change durablement les habitudes. » Comparez ces deux positions, puis donnez votre point de vue argumenté (120 à 180 mots).",
    required_elements: ["Synthèse du document 1", "Synthèse du document 2", "Mise en relation des deux positions", "Votre opinion argumentée"],
  }),
  item("w-tcf3-c2", "TCF_EE_T3", "society", 11.5, {
    prompt_fr:
      "Document 1 : « La méritocratie est le fondement d’une société juste : chacun est récompensé selon ses efforts et ses talents. » Document 2 : « La méritocratie est un mythe commode qui légitime des inégalités héritées dès la naissance. » Confrontez ces deux thèses, puis exposez votre position de manière nuancée et rigoureuse (120 à 180 mots).",
    required_elements: ["Reformulation fidèle des deux thèses", "Analyse de leurs limites", "Position personnelle nuancée", "Registre soutenu"],
  }),
];

/** Short diagnostic task (Gap Radar writing part) — one per exam. */
export const DIAGNOSTIC_ITEM: ContentItem = item("w-diag-1", "TCF_EE_T1", "daily_life", 6, {
  prompt_fr: "Présentez-vous à un nouveau collègue : parlez de votre parcours, de votre arrivée au Canada (ou de votre projet) et de ce que vous aimez faire le week-end (60 à 120 mots).",
  required_elements: ["Votre parcours", "Votre arrivée ou votre projet au Canada", "Vos loisirs"],
});

export const THEME_LABEL: Record<string, { en: string; fr: string }> = {
  community: { en: "Community", fr: "Communauté" },
  transport: { en: "Transport", fr: "Transport" },
  weather: { en: "Everyday events", fr: "Faits divers" },
  work: { en: "Work", fr: "Travail" },
  environment: { en: "Environment", fr: "Environnement" },
  technology: { en: "Technology", fr: "Technologie" },
  housing: { en: "Housing", fr: "Logement" },
  daily_life: { en: "Daily life", fr: "Vie quotidienne" },
  leisure: { en: "Leisure", fr: "Loisirs" },
  health: { en: "Health", fr: "Santé" },
  travel: { en: "Travel", fr: "Voyage" },
  education: { en: "Education", fr: "Éducation" },
  culture: { en: "Culture", fr: "Culture" },
};
