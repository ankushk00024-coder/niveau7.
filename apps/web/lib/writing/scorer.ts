/**
 * PREVIEW SCORER — a deterministic, rule-based stand-in for the M3 pipeline
 * (Grader Panel ×3 → Judge → Calibrator v0 → Coach) so every screen can be built and tested
 * before the Model Gateway is connected. It detects a curated set of common French learner
 * errors and estimates levels from simple signals. It is NOT the production scorer and the UI
 * labels its output as simulated. TODO(M3 backend): replace with packages/agents graders.
 */
import { anchoredOverall } from "@/lib/speaking/overall";
import type { Drill, ErrorFound, GraderVote, Highlight, TaskBlueprint, WritingResult } from "@/lib/types";

export const PREVIEW_MODEL_VERSION = "preview-rules-v0";

type Rule = {
  type: string;
  severity: 1 | 2 | 3;
  re: RegExp;
  fix: (m: RegExpExecArray) => string;
};

const L = "\\p{L}";
const W = (s: string) => new RegExp(`(?<![${L}'’])(?:${s})(?![${L}])`, "giu");

const SUBJ: Record<string, string> = { est: "soit", vais: "aille", va: "aille", fait: "fasse", peut: "puisse", a: "ait", sommes: "soyons", allons: "allions", avons: "ayons", sont: "soient", font: "fassent", peuvent: "puissent", ont: "aient", peux: "puisse", fais: "fasse", suis: "sois", as: "aies", faisons: "fassions", faites: "fassiez", allez: "alliez", êtes: "soyez", avez: "ayez", pouvons: "puissions", pouvez: "puissiez", vas: "ailles", vont: "aillent", sait: "sache", savons: "sachions", vient: "vienne", prend: "prenne" };
const ETRE_VERBS: Record<string, string> = { allé: "allé(e)", venu: "venu(e)", arrivé: "arrivé(e)", parti: "parti(e)", resté: "resté(e)", né: "né(e)", tombé: "tombé(e)", entré: "entré(e)", retourné: "retourné(e)", devenu: "devenu(e)" };
const PLURAL_GENS: Record<string, string> = { est: "sont", a: "ont", pense: "pensent", aime: "aiment", veut: "veulent", peut: "peuvent", fait: "font", travaille: "travaillent", habite: "habitent", dit: "disent", va: "vont" };
const FEM_FIXES: Record<string, string> = {
  "un idée": "une idée",
  "un bon idée": "une bonne idée",
  "un personne": "une personne",
  "le même chose": "la même chose",
  "un fois": "une fois",
  "le voiture": "la voiture",
  "un chose": "une chose",
  "le ville": "la ville",
  "mon famille": "ma famille",
  "mon ville": "ma ville",
  "un grande": "une grande",
  "le maison": "la maison",
  "un expérience": "une expérience",
  "le société": "la société",
};
const FEM_NOUNS = ["ville", "famille", "idée", "personne", "chose", "voiture", "maison", "société", "expérience", "semaine", "année", "question", "réponse", "vie", "journée", "soirée", "entreprise", "équipe", "école", "fois", "langue", "situation", "solution", "raison"];
const ACCENTS: Record<string, string> = { tres: "très", deja: "déjà", probleme: "problème", problemes: "problèmes", etre: "être", meme: "même", francais: "français", ca: "ça", eleves: "élèves", ecole: "école", societe: "société", region: "région", premiere: "première", derniere: "dernière", reponse: "réponse", interessant: "intéressant", apres: "après", tot: "tôt", bientot: "bientôt" };
const ANGLICISMS: Record<string, string> = {
  "réaliser que": "se rendre compte que",
  "faire du sens": "avoir du sens",
  "fait du sens": "a du sens",
  "en charge de": "responsable de",
  "appliquer pour": "postuler à",
  "définitivement": "certainement",
  "supposé de": "censé",
  "à date": "jusqu’à présent",
  "j’ai réalisé que": "je me suis rendu compte que",
  "j'ai réalisé que": "je me suis rendu compte que",
  "il a réalisé que": "il s’est rendu compte que",
  "elle a réalisé que": "elle s’est rendu compte que",
  "on a réalisé que": "on s’est rendu compte que",
  "nous avons réalisé que": "nous nous sommes rendu compte que",
  "je réalise que": "je me rends compte que",
};

const RULES: Rule[] = [
  { type: "PREPOSITION", severity: 2, re: W("à le"), fix: () => "au" },
  { type: "PREPOSITION", severity: 2, re: W("à les"), fix: () => "aux" },
  { type: "PREPOSITION", severity: 2, re: W("de le"), fix: () => "du" },
  { type: "PREPOSITION", severity: 2, re: W("de les"), fix: () => "des" },
  { type: "ELISION", severity: 1, re: W("si (ils?)"), fix: (m) => `s’${m[1]}` },
  { type: "ELISION", severity: 1, re: W("(parce |lors|puis)?que (il|ils|elle|elles|on)"), fix: (m) => `${m[1] ?? ""}qu’${m[2]}` },
  { type: "ELISION", severity: 1, re: W("je (ai|aime|habite|étais|avais|espère|adore|irai|écris|arrive)"), fix: (m) => `j’${m[1]}` },
  { type: "ELISION", severity: 1, re: W("ne (est|a|ai|avons|aime)"), fix: (m) => `n’${m[1]}` },
  { type: "ARTICLE_PARTITIVE", severity: 2, re: /(?<![\p{L}'’])(beaucoup|peu|trop|assez) des (?=([aeiouéèh])?)/giu, fix: (m) => (m[2] ? `${m[1]} d’` : `${m[1]} de `) },
  { type: "COMPARATIVE", severity: 2, re: W("plus (mieux|pire)"), fix: (m) => m[1] },
  { type: "PASSE_COMPOSE_AUX", severity: 3, re: W(`j(?:e |[’'] ?)ai (${Object.keys(ETRE_VERBS).join("|")})`), fix: (m) => `je suis ${ETRE_VERBS[m[1].toLowerCase()] ?? m[1]}` },
  { type: "PASSE_COMPOSE_AUX", severity: 3, re: W(`(il|elle|on) a (${Object.keys(ETRE_VERBS).join("|")})`), fix: (m) => `${m[1]} est ${m[2]}${m[1].toLowerCase() === "elle" ? "e" : ""}` },
  { type: "PASSE_COMPOSE_AUX", severity: 3, re: W(`(ils|elles) ont (${Object.keys(ETRE_VERBS).join("|")})`), fix: (m) => `${m[1]} sont ${m[2]}${m[1].toLowerCase() === "elles" ? "es" : "s"}` },
  { type: "PASSE_COMPOSE_AUX", severity: 3, re: W(`nous avons (${Object.keys(ETRE_VERBS).join("|")})`), fix: (m) => `nous sommes ${m[1]}s` },
  { type: "VERB_AGREEMENT", severity: 3, re: W(`les gens (${Object.keys(PLURAL_GENS).join("|")})`), fix: (m) => `les gens ${PLURAL_GENS[m[1].toLowerCase()]}` },
  {
    type: "SUBJONCTIF_MISSING",
    severity: 3,
    re: W(`(il faut que|bien que|pour que|afin que|avant que|je veux que|il est important que) (je|j’|tu|il|elle|on|nous|vous|ils|elles) ?(${Object.keys(SUBJ).join("|")})`),
    fix: (m) => {
      const verb = SUBJ[m[3].toLowerCase()];
      const subj = m[2].toLowerCase() === "je" || m[2] === "j’" ? (/^[aeiouéè]/i.test(verb) ? "j’" : "je ") : `${m[2]} `;
      return `${m[1]} ${subj}${verb}`;
    },
  },
  { type: "SUBJONCTIF_MISSING", severity: 3, re: W("(bien que|pour que|afin que|avant que|il faut que) c[’']est"), fix: (m) => `${m[1]} ce soit` },
  { type: "REGISTER_MISMATCH", severity: 1, re: /(?<![\p{L}'’])malgré qu(?:e(?![\p{L}])|[’'])/giu, fix: (m) => m[0].replace(/^malgré/i, "bien") },
  { type: "NEGATION", severity: 1, re: W("c[’']est pas"), fix: () => "ce n’est pas" },
  { type: "NEGATION", severity: 1, re: W("j[’']ai pas"), fix: () => "je n’ai pas" },
  { type: "NEGATION", severity: 1, re: W("il y a pas"), fix: () => "il n’y a pas" },
  { type: "NEGATION", severity: 1, re: W("je (peux|veux|sais|suis|vais) pas"), fix: (m) => `je ne ${m[1]} pas` },
  { type: "GENDER_AGREEMENT", severity: 2, re: W(Object.keys(FEM_FIXES).join("|")), fix: (m) => FEM_FIXES[m[0].toLowerCase()] ?? m[0] },
  {
    // masculine determiner (+ optional adjective) before a common feminine noun
    type: "GENDER_AGREEMENT",
    severity: 2,
    re: W(`(le|un|mon|ton|son|ce) (?:(même|grand|petit|bon|nouveau|beau|premier|dernier) )?(${FEM_NOUNS.join("|")})`),
    fix: (m) => {
      const det = m[1].toLowerCase();
      const adj = m[2]?.toLowerCase();
      const noun = m[3];
      // "mon idée", "son entreprise" are correct: possessives stay masculine before a vowel
      if (!adj && ["mon", "ton", "son"].includes(det) && /^[aeiouéèêh]/i.test(noun)) return m[0];
      const fd = { le: "la", un: "une", mon: "ma", ton: "ta", son: "sa", ce: "cette" }[det]!;
      const fa = adj ? { même: "même", grand: "grande", petit: "petite", bon: "bonne", nouveau: "nouvelle", beau: "belle", premier: "première", dernier: "dernière" }[adj]! : "";
      const d2 = fd === "la" && !fa && /^[aeiouéèêh]/i.test(noun) ? "l’" : `${fd} `;
      return `${d2}${fa ? `${fa} ` : ""}${noun}`;
    },
  },
  { type: "SPELLING_ACCENT", severity: 1, re: W(Object.keys(ACCENTS).join("|")), fix: (m) => ACCENTS[m[0].toLowerCase()] ?? m[0] },
  { type: "SPELLING_ACCENT", severity: 1, re: W("a cause"), fix: () => "à cause" },
  { type: "ANGLICISM", severity: 1, re: W(Object.keys(ANGLICISMS).join("|")), fix: (m) => ANGLICISMS[m[0].toLowerCase()] ?? m[0] },
];

export const ERROR_META: Record<string, { micro: string; en: string; fr: string; why_en: string; why_fr: string; drill_en: string; drill_fr: string }> = {
  PREPOSITION: { micro: "WRT_ARTICLES", en: "Contract à/de with le/les", fr: "Contracter à/de avec le/les", why_en: "“à le” becomes “au” and “de les” becomes “des” — examiners notice this quickly.", why_fr: "« à le » devient « au » et « de les » devient « des » — les correcteurs le remarquent vite.", drill_en: "Rewrite 5 phrases: je vais (à le) marché, le prix (de les) billets…", drill_fr: "Réécrivez 5 phrases : je vais (à le) marché, le prix (de les) billets…" },
  ELISION: { micro: "WRT_SPELLING_ACCENTS", en: "Use elision before vowels", fr: "Faire l’élision devant une voyelle", why_en: "Before a vowel, que → qu’, je → j’, si il → s’il.", why_fr: "Devant une voyelle : que → qu’, je → j’, si il → s’il.", drill_en: "Fix 6 short sentences that need qu’, j’ or s’il.", drill_fr: "Corrigez 6 phrases qui demandent qu’, j’ ou s’il." },
  ARTICLE_PARTITIVE: { micro: "WRT_ARTICLES", en: "Quantity + de", fr: "Quantité + de", why_en: "After beaucoup, peu, trop, use “de”, not “des”.", why_fr: "Après beaucoup, peu, trop, on emploie « de », pas « des ».", drill_en: "Complete 6 sentences with beaucoup de / peu de / trop de.", drill_fr: "Complétez 6 phrases avec beaucoup de / peu de / trop de." },
  COMPARATIVE: { micro: "WRT_RANGE", en: "Mieux and pire stand alone", fr: "Mieux et pire s’emploient seuls", why_en: "“Mieux” already means “more good”; “plus mieux” is a common slip.", why_fr: "« Mieux » veut déjà dire « plus bien » ; « plus mieux » est une erreur fréquente.", drill_en: "Write 4 comparisons using mieux, meilleur, pire.", drill_fr: "Écrivez 4 comparaisons avec mieux, meilleur, pire." },
  PASSE_COMPOSE_AUX: { micro: "WRT_PASSE_IMPARFAIT", en: "Movement verbs take être", fr: "Les verbes de mouvement prennent être", why_en: "Aller, venir, arriver, partir, rester… use “être” in the passé composé, and agree with the subject.", why_fr: "Aller, venir, arriver, partir, rester… se conjuguent avec « être » au passé composé, avec accord.", drill_en: "Tell your last weekend in 5 sentences using allé, venu, arrivé, parti, resté.", drill_fr: "Racontez votre dernière fin de semaine en 5 phrases avec allé, venu, arrivé, parti, resté." },
  VERB_AGREEMENT: { micro: "WRT_VERB_AGREEMENT", en: "“Les gens” is plural", fr: "« Les gens » est pluriel", why_en: "The verb after “les gens” takes the plural: les gens pensent, sont, ont.", why_fr: "Le verbe après « les gens » est au pluriel : les gens pensent, sont, ont.", drill_en: "Write 5 sentences starting with “Les gens…”.", drill_fr: "Écrivez 5 phrases qui commencent par « Les gens… »." },
  SUBJONCTIF_MISSING: { micro: "WRT_SUBJONCTIF", en: "Use the subjunctive after “il faut que”", fr: "Le subjonctif après « il faut que »", why_en: "Il faut que, bien que, pour que, avant que are always followed by the subjunctive — a strong NCLC 7+ signal.", why_fr: "Il faut que, bien que, pour que, avant que sont toujours suivis du subjonctif — un bon signal du NCLC 7+.", drill_en: "Finish 5 sentences: Il faut que je…, Bien que ce…, Pour que nous…", drill_fr: "Terminez 5 phrases : Il faut que je…, Bien que ce…, Pour que nous…" },
  REGISTER_MISMATCH: { micro: "WRT_REGISTER_LETTER", en: "Keep a formal register", fr: "Garder un registre soutenu", why_en: "In a formal text, prefer “bien que” to “malgré que”.", why_fr: "Dans un texte formel, préférez « bien que » à « malgré que ».", drill_en: "Rewrite 4 informal sentences in a formal letter style.", drill_fr: "Réécrivez 4 phrases familières dans un style de lettre formelle." },
  NEGATION: { micro: "WRT_REGISTER_LETTER", en: "Write both parts of the negation", fr: "Écrire les deux parties de la négation", why_en: "In writing, keep “ne … pas”: ce n’est pas, je n’ai pas.", why_fr: "À l’écrit, gardez « ne … pas » : ce n’est pas, je n’ai pas.", drill_en: "Make 6 sentences negative with ne … pas / ne … jamais.", drill_fr: "Mettez 6 phrases à la forme négative avec ne … pas / ne … jamais." },
  GENDER_AGREEMENT: { micro: "WRT_GENDER_AGREEMENT", en: "Check noun gender", fr: "Vérifier le genre des noms", why_en: "Idée, personne, chose, ville, voiture are feminine — the article and adjective follow.", why_fr: "Idée, personne, chose, ville, voiture sont féminins — l’article et l’adjectif suivent.", drill_en: "Sort 10 common nouns into le / la and add an adjective.", drill_fr: "Classez 10 noms courants en le / la et ajoutez un adjectif." },
  SPELLING_ACCENT: { micro: "WRT_SPELLING_ACCENTS", en: "Add the missing accents", fr: "Ajouter les accents manquants", why_en: "Accents change meaning (a / à) and count in the spelling score.", why_fr: "Les accents changent le sens (a / à) et comptent dans l’orthographe.", drill_en: "Correct the accents in a 40-word paragraph.", drill_fr: "Corrigez les accents d’un paragraphe de 40 mots." },
  ANGLICISM: { micro: "WRT_RANGE", en: "Replace English calques", fr: "Remplacer les calques de l’anglais", why_en: "“Réaliser que” and “faire du sens” come from English; French says “se rendre compte” and “avoir du sens”.", why_fr: "« Réaliser que » et « faire du sens » viennent de l’anglais ; on dit « se rendre compte » et « avoir du sens ».", drill_en: "Rewrite 5 sentences that contain common anglicisms.", drill_fr: "Réécrivez 5 phrases qui contiennent des anglicismes courants." },
  CONNECTOR_REPETITION: { micro: "WRT_CONNECTORS", en: "Vary your connectors", fr: "Varier les connecteurs", why_en: "Repeating “et” and “mais” keeps you around NCLC 5–6. Cependant, en revanche, par conséquent show control.", why_fr: "Répéter « et » et « mais » vous maintient vers le NCLC 5–6. Cependant, en revanche, par conséquent montrent votre maîtrise.", drill_en: "Link 5 pairs of ideas with a different connector each time.", drill_fr: "Reliez 5 paires d’idées avec un connecteur différent à chaque fois." },
  TASK_ELEMENT_MISSING: { micro: "WRT_TASK_COMPLETION", en: "Meet the length and required elements", fr: "Respecter la longueur et les éléments demandés", why_en: "Texts below the word count or missing a required element can’t reach the top bands for task completion.", why_fr: "Un texte trop court ou sans un élément demandé ne peut pas atteindre les meilleurs niveaux pour la tâche.", drill_en: "Plan the next task in 3 bullet points before writing.", drill_fr: "Planifiez la prochaine tâche en 3 points avant d’écrire." },
};

const SIMPLE_LINKS = ["mais", "parce que", "parce qu’", "parce qu'", "donc", "alors", "ensuite", "puis", "car", "aussi", "pourtant", "enfin", "d’abord", "d'abord", "quand", "comme", "pour que", "si bien que", "à cause de", "par exemple", "en plus", "après", "avant de", "même si", "sinon", "ou bien", "au contraire", "en fait"];
/** Distinct linking words in the text: the precise ones already found + common simple ones ("et" is not counted). */
export function linkingWords(text: string, precise: string[] = []): string[] {
  const low = ` ${text.toLowerCase().replace(/[’]/g, "’")} `;
  const found = new Set(precise.map((c) => c.toLowerCase()));
  for (const w of SIMPLE_LINKS) {
    const re = new RegExp(`(^|[\\s,.;:!?«»()"-])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s,.;:!?«»()"-]|$)`, "i");
    if (re.test(low)) found.add(w.replace("'", "’").replace(/ qu’$/, " que"));
  }
  return [...found];
}

const BASIC_CONNECTORS = new Set(["premièrement", "deuxièmement", "finalement", "de plus", "en conclusion", "pour conclure", "ainsi", "malgré"]);
const ADVANCED_CONNECTORS = ["cependant", "néanmoins", "toutefois", "en revanche", "par conséquent", "d’ailleurs", "d'ailleurs", "en effet", "d’une part", "d'une part", "d’autre part", "d'autre part", "ainsi", "puisque", "bien que", "alors que", "tandis que", "afin de", "afin que", "grâce à", "en outre", "de plus", "pour conclure", "en conclusion", "c’est pourquoi", "c'est pourquoi", "malgré", "premièrement", "deuxièmement", "finalement", "par ailleurs", "certes", "or"];
const SUBJ_FORMS = ["soit", "soient", "aille", "puisse", "puissent", "fasse", "fassent", "ait", "aient", "sache", "vienne", "prenne"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
const clamp = (v: number, lo = 3, hi = 10) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export function countWords(text: string) {
  return (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

function matchCase(original: string, fix: string) {
  return original[0] && original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase() ? fix[0].toUpperCase() + fix.slice(1) : fix;
}

export function findErrors(text: string): ErrorFound[] {
  const found: ErrorFound[] = [];
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.re.exec(text))) {
      const correction = matchCase(m[0], rule.fix(m));
      if (correction.toLowerCase() === m[0].toLowerCase()) continue;
      found.push({ type: rule.type, severity: rule.severity, excerpt: m[0], correction, start: m.index, end: m.index + m[0].length, micro_skill: ERROR_META[rule.type].micro });
    }
  }
  // keep the earliest, then longest, non-overlapping matches
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: ErrorFound[] = [];
  for (const e of found) if (!out.length || e.start >= out[out.length - 1].end) out.push(e);
  return out;
}

export function applyFixes(text: string, errors: ErrorFound[]) {
  let s = text;
  for (const e of [...errors].sort((a, b) => b.start - a.start)) s = s.slice(0, e.start) + e.correction + s.slice(e.end);
  return s;
}

function findStrengths(text: string): Highlight[] {
  const out: Highlight[] = [];
  const lower = text.toLowerCase();
  const seen = new Set<string>();
  for (const c of ADVANCED_CONNECTORS) {
    const re = new RegExp(`(?<![\\p{L}])${c.replace(/[’']/g, "['’]")}(?![\\p{L}])`, "iu");
    const m = re.exec(lower);
    if (m && !seen.has(c.replace("'", "’"))) {
      seen.add(c.replace("'", "’"));
      out.push({ start: m.index, end: m.index + m[0].length, type: "strength", note_en: "Precise connector — shows control of cohesion.", note_fr: "Connecteur précis — montre la maîtrise de la cohésion." });
    }
  }
  for (const f of SUBJ_FORMS) {
    const m = new RegExp(`(?<![\\p{L}])${f}(?![\\p{L}])`, "iu").exec(text);
    if (m) {
      out.push({ start: m.index, end: m.index + m[0].length, type: "strength", note_en: "Subjunctive used — a strong NCLC 7+ signal.", note_fr: "Subjonctif employé — un bon signal du NCLC 7+." });
      break;
    }
  }
  return out.sort((a, b) => a.start - b.start).slice(0, 6);
}

export interface ScoreInput {
  text: string;
  blueprint: TaskBlueprint;
  requiredElements: string[];
  l1: string | null;
}

export function scoreWriting({ text, blueprint, l1 }: ScoreInput): WritingResult {
  const wc = countWords(text);
  const words = (text.toLowerCase().match(/[\p{L}]+(?:['’-][\p{L}]+)*/gu) ?? []) as string[];
  const sentences = text.split(/[.!?…]+/).filter((s) => countWords(s) > 0);
  const paragraphs = text.split(/\n\s*\n|\n/).filter((p) => countWords(p) > 3).length;
  const sample = words.slice(0, 120);
  const ttr = sample.length ? new Set(sample).size / sample.length : 0;
  const longShare = words.length ? words.filter((w) => w.length >= 9).length / words.length : 0;
  const avgLen = sentences.length ? wc / sentences.length : wc;

  const errors = findErrors(text);
  const strengths = findStrengths(text);
  const connectors = [...new Set(strengths.filter((h) => h.note_en.startsWith("Precise")).map((h) => text.slice(h.start, h.end).toLowerCase()))];
  // every linking word the learner used (simple ones too), for the "connectors" stat — the AI coach counts "parce que",
  // "donc", "ensuite"… as connectors, so the stat must as well or the page contradicts itself
  const linking = linkingWords(text, connectors);
  const subjUsed = strengths.some((h) => h.note_en.startsWith("Subjunctive"));

  const etCount = words.filter((w) => w === "et").length;
  const maisCount = words.filter((w) => w === "mais").length;
  if (wc >= 40 && (etCount > Math.max(4, wc / 18) || maisCount >= 4) && connectors.length < 2) {
    const target = maisCount >= 4 ? "mais" : "et";
    const idx = [...text.matchAll(new RegExp(`(?<![\\p{L}])${target}(?![\\p{L}])`, "giu"))][2]?.index;
    if (idx != null && !errors.some((e) => idx >= e.start && idx < e.end))
      errors.push({ type: "CONNECTOR_REPETITION", severity: 1, excerpt: target, correction: target === "mais" ? "cependant" : "de plus", start: idx, end: idx + target.length, micro_skill: "WRT_CONNECTORS" });
  }

  const lenRatio = wc / blueprint.min_words;
  const isLetter = blueprint.id === "TEF_EE_B";
  const hasLetterFormula = /madame|monsieur|cordialement|salutations|chers? /i.test(text);
  if (lenRatio < 1) errors.push({ type: "TASK_ELEMENT_MISSING", severity: lenRatio < 0.6 ? 3 : 2, excerpt: "", correction: "", start: -1, end: -1, micro_skill: "WRT_TASK_COMPLETION" });

  // ── criterion estimates ──
  let task = lenRatio < 0.5 ? 4 : lenRatio < 0.8 ? 5 : lenRatio < 1 ? 6 : 7.2;
  if (paragraphs >= 2) task += 0.4;
  if (isLetter) task += hasLetterFormula ? 0.4 : -0.6;
  if (blueprint.max_words && wc > blueprint.max_words * 1.2) task -= 0.5;
  if (lenRatio >= 1 && connectors.length >= 3) task += 0.5;

  const advanced = connectors.filter((c) => !BASIC_CONNECTORS.has(c.replace("'", "’"))).length;
  const basic = connectors.length - advanced;
  let coherence = 4.4 + Math.min(advanced, 4) * 0.6 + Math.min(basic, 3) * 0.25 + (paragraphs >= 2 ? 0.4 : 0) + (avgLen >= 9 && avgLen <= 26 ? 0.3 : -0.2);
  if (errors.some((e) => e.type === "CONNECTOR_REPETITION")) coherence -= 0.6;

  // short texts naturally have a high type-token ratio — discount it below 120 words
  const ttrAdj = ttr - (sample.length < 120 ? (120 - sample.length) / 600 : 0);
  const lexicon = 4.4 + (ttrAdj - 0.45) * 10 + longShare * 5 + (errors.some((e) => e.type === "ANGLICISM") ? -0.4 : 0);

  const weighted = errors.filter((e) => e.start >= 0).reduce((s, e) => s + (e.severity === 3 ? 1 : e.severity === 2 ? 0.6 : 0.3), 0);
  const density = (weighted / Math.max(wc, 50)) * 100;
  const grammar = 9.2 - density * 1.15 + (subjUsed ? 0.5 : 0) + (avgLen > 16 ? 0.3 : 0);

  // frequent errors also cap how clear and how rich the text can be judged
  const gCap = clamp(grammar) + 1.5;
  const raw: Record<string, number> = { task: clamp(task), coherence: clamp(Math.min(coherence, gCap)), lexicon: clamp(Math.min(lexicon, gCap)), grammar: clamp(grammar) };
  if (wc < 25) for (const k in raw) raw[k] = Math.min(raw[k], 4.5);

  // ── grader panel: three votes with provider-like variation ──
  const h1 = hash(text);
  const h2 = hash(text + "#2");
  const h3 = hash(text + "#3");
  const offsets = [0, 0.15 + h2 * 0.55, -(0.1 + h3 * 0.5)];
  const providers = ["anthropic", "provider-b", "provider-c"];
  const votes: GraderVote[] = offsets.map((off, i) => {
    const criteria = Object.fromEntries(Object.entries(raw).map(([k, v], j) => [k, r1(clamp(v + off + (hash(text + k + i) - 0.5) * 0.3 * (j % 2 ? 1 : -1), 1, 12))]));
    const overall = anchoredOverall(criteria).overall;
    return { grader: `g${i + 1}`, provider: providers[i], overall, criteria, confidence: r1(0.62 + h1 * 0.3) };
  });

  // ── judge: median per criterion ──
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[1];
  const criteria = Object.keys(raw).map((key) => ({ key, nclc: r1(median(votes.map((v) => v.criteria[key]))) }));
  // anchored to the weakest of grammar / vocabulary / task, +1 at most (never a plain average)
  const anchored = anchoredOverall(criteria);
  const consensus = anchored.overall;
  const overalls = votes.map((v) => v.overall);
  const disagreement = r1(Math.max(...overalls) - Math.min(...overalls));

  // ── calibrator v0: identity, CI = ±(0.5 + disagreement/2) ──
  const overall = r1(consensus);
  const half = 0.5 + disagreement / 2;
  const uncertain = disagreement > 1.0;

  // ── coach ──
  const counts = new Map<string, number>();
  for (const e of errors) counts.set(e.type, (counts.get(e.type) ?? 0) + e.severity);
  const topType = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const weakestCrit = [...criteria].sort((a, b) => a.nclc - b.nclc)[0].key;
  const fallbackType = weakestCrit === "coherence" ? "CONNECTOR_REPETITION" : weakestCrit === "task" ? "TASK_ELEMENT_MISSING" : weakestCrit === "lexicon" ? "ANGLICISM" : "SUBJONCTIF_MISSING";
  const fixType = topType ?? fallbackType;
  const meta = ERROR_META[fixType];
  const example = errors.find((e) => e.type === fixType && e.start >= 0);
  const top_fix = {
    title_en: meta.en,
    title_fr: meta.fr,
    why_en: meta.why_en,
    why_fr: meta.why_fr,
    example_before: example ? exampleFor(text, example.start, []) : FALLBACK_EXAMPLES[fixType]?.[0] ?? "—",
    example_after: example ? exampleFor(text, example.start, errors.filter((e) => e.start >= 0)) : FALLBACK_EXAMPLES[fixType]?.[1] ?? "—",
  };

  const bestCrit = [...criteria].sort((a, b) => b.nclc - a.nclc)[0].key;
  const strength =
    connectors.length >= 2
      ? { en: `you link ideas with precise connectors (${connectors.slice(0, 2).join(", ")})`, fr: `vous reliez vos idées avec des connecteurs précis (${connectors.slice(0, 2).join(", ")})` }
      : subjUsed
        ? { en: "you used the subjunctive correctly", fr: "vous employez correctement le subjonctif" }
        : bestCrit === "task"
          ? { en: "you answer the task and cover what was asked", fr: "vous répondez à la consigne et couvrez ce qui est demandé" }
          : bestCrit === "lexicon"
            ? { en: "your vocabulary is varied for the topic", fr: "votre vocabulaire est varié pour le sujet" }
            : bestCrit === "grammar"
              ? { en: "your sentences are mostly accurate", fr: "vos phrases sont surtout correctes" }
              : { en: "your text is easy to follow", fr: "votre texte se suit facilement" };

  const top = Math.min(clamp(overall + half, 1, 12), anchored.ceiling); // the range never goes past the ceiling
  const lvl = uncertain ? `${r1(overall - half)}–${r1(top)}` : overall.toFixed(1);
  const summary_en = `Your best point: ${strength.en}. Estimated level ${lvl}. One fix will move you most: ${meta.en.toLowerCase()}. Try the drill below, then write the next task.`;
  const summary_fr = `Votre point fort : ${strength.fr}. Niveau estimé ${lvl}. Une seule correction vous fera le plus progresser : ${meta.fr.toLowerCase()}. Faites l’exercice ci-dessous, puis la prochaine tâche.`;
  // L1 explanations come from the Coach agent (LLM); the preview scorer never fakes a translation
  const summary_l1: string | null = null;

  const positioned = errors.filter((e) => e.start >= 0);
  const highlights: Highlight[] = [
    ...positioned.map((e) => ({ start: e.start, end: e.end, type: "error" as const, note_en: ERROR_META[e.type].en, note_fr: ERROR_META[e.type].fr, correction: e.correction })),
    ...strengths.filter((s) => !positioned.some((e) => s.start < e.end && s.end > e.start)),
  ].sort((a, b) => a.start - b.start);

  const drillTypes = [...new Set([fixType, ...[...counts.keys()].filter((k) => k !== fixType)])].slice(0, 3);
  const drills: Drill[] = drillTypes.map((t, i) => ({ micro_skill_id: ERROR_META[t].micro, type: i === 0 ? "rewrite" : i === 1 ? "fill" : "build", prompt_en: ERROR_META[t].drill_en, prompt_fr: ERROR_META[t].drill_fr }));

  return {
    overall,
    ci_low: r1(clamp(overall - half, 1, 12)),
    ci_high: r1(top),
    uncertain,
    disagreement,
    criteria,
    grader_votes: votes,
    model_version: PREVIEW_MODEL_VERSION,
    errors,
    feedback: { summary_en, summary_fr, summary_l1, l1, strength, top_fix, highlights, rewrite_text: applyFixes(text, positioned), drills },
    signals: { word_count: wc, sentences: sentences.length, type_token_ratio: r1(ttr * 100) / 100, connectors: linking, avg_sentence_len: r1(avgLen) },
  };
}

const FALLBACK_EXAMPLES: Record<string, [string, string]> = {
  CONNECTOR_REPETITION: ["C’est cher et c’est loin et c’est long.", "C’est cher ; de plus, c’est loin. Par conséquent, le trajet est long."],
  SUBJONCTIF_MISSING: ["Il faut que je vais au bureau.", "Il faut que j’aille au bureau."],
  TASK_ELEMENT_MISSING: ["(texte de 50 mots, sans conclusion)", "(texte de 90 mots : introduction, deux idées, conclusion)"],
  ANGLICISM: ["Je réalise que ça fait du sens.", "Je me rends compte que cela a du sens."],
};

/** The sentence containing `at`, with the given fixes applied inside it. */
export function exampleFor(text: string, at: number, fixes: ErrorFound[]) {
  let start = at;
  while (start > 0 && !/[.!?\n]/.test(text[start - 1])) start--;
  let end = at;
  while (end < text.length && !/[.!?\n]/.test(text[end])) end++;
  if (end < text.length && text[end] !== "\n") end++;
  const inside = fixes.filter((e) => e.start >= start && e.end <= end).map((e) => ({ ...e, start: e.start - start, end: e.end - start }));
  return applyFixes(text.slice(start, end), inside).trim();
}
