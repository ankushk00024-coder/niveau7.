/**
 * Cached micro-drills. In production the Coach agent generates these per error type + level and
 * they are cached (PRD M5); this seed is the cache for the preview. All sentences are original.
 */
import type { ArmourDrill, GenomeDrillItem } from "@/lib/types";

const I = (wrong: string, answers: string[], hint_en: string, hint_fr: string): GenomeDrillItem => ({ wrong, answers, hint_en, hint_fr });

export const GENOME_DRILLS: Record<string, GenomeDrillItem[]> = {
  PREPOSITION: [
    I("Je vais à le marché samedi.", ["Je vais au marché samedi."], "à + le = au", "à + le = au"),
    I("Le prix de les billets a augmenté.", ["Le prix des billets a augmenté."], "de + les = des", "de + les = des"),
    I("Elle parle à les enfants.", ["Elle parle aux enfants."], "à + les = aux", "à + les = aux"),
  ],
  ARTICLE_PARTITIVE: [
    I("Il y a beaucoup des voitures en ville.", ["Il y a beaucoup de voitures en ville."], "beaucoup + de", "beaucoup + de"),
    I("J’ai peu des amis ici.", ["J’ai peu d’amis ici.", "J'ai peu d'amis ici."], "peu + d’ before a vowel", "peu + d’ devant une voyelle"),
    I("Nous avons trop des réunions.", ["Nous avons trop de réunions."], "trop + de", "trop + de"),
  ],
  ELISION: [
    I("Je pense que il a raison.", ["Je pense qu’il a raison.", "Je pense qu'il a raison."], "que → qu’ before a vowel", "que → qu’ devant une voyelle"),
    I("Si il pleut, on reste ici.", ["S’il pleut, on reste ici.", "S'il pleut, on reste ici."], "si il → s’il", "si il → s’il"),
    I("Je ai fini mon travail.", ["J’ai fini mon travail.", "J'ai fini mon travail."], "je → j’", "je → j’"),
  ],
  SPELLING_ACCENT: [
    I("C’est tres interessant.", ["C’est très intéressant.", "C'est très intéressant."], "très, intéressant", "très, intéressant"),
    I("Il est deja parti a cause de la neige.", ["Il est déjà parti à cause de la neige."], "déjà, à cause", "déjà, à cause"),
    I("Le probleme de l’ecole est connu.", ["Le problème de l’école est connu.", "Le problème de l'école est connu."], "problème, école", "problème, école"),
  ],
  COMPARATIVE: [
    I("Ce restaurant est plus mieux.", ["Ce restaurant est meilleur.", "Ce restaurant est mieux."], "mieux / meilleur alone", "mieux / meilleur seuls"),
    I("La situation est plus pire qu’avant.", ["La situation est pire qu’avant.", "La situation est pire qu'avant."], "pire alone", "pire seul"),
  ],
  ANGLICISM: [
    I("J’ai réalisé que j’étais en retard.", ["Je me suis rendu compte que j’étais en retard.", "Je me suis rendu compte que j'étais en retard."], "se rendre compte", "se rendre compte"),
    I("Ça fait du sens.", ["Ça a du sens.", "Cela a du sens."], "avoir du sens", "avoir du sens"),
    I("Elle est en charge de l’équipe.", ["Elle est responsable de l’équipe.", "Elle est responsable de l'équipe."], "responsable de", "responsable de"),
  ],
  PASSE_COMPOSE_AUX: [
    I("Hier, j’ai allé au cinéma.", ["Hier, je suis allé au cinéma.", "Hier, je suis allée au cinéma."], "aller → être", "aller → être"),
    I("Ils ont arrivé en retard.", ["Ils sont arrivés en retard."], "arriver → être + agreement", "arriver → être + accord"),
    I("Elle a resté à la maison.", ["Elle est restée à la maison."], "rester → être + agreement", "rester → être + accord"),
  ],
  VERB_AGREEMENT: [
    I("Les gens pense que c’est cher.", ["Les gens pensent que c’est cher.", "Les gens pensent que c'est cher."], "les gens → plural", "les gens → pluriel"),
    I("Les gens est contents.", ["Les gens sont contents."], "les gens sont", "les gens sont"),
    I("Les gens a souvent raison.", ["Les gens ont souvent raison."], "les gens ont", "les gens ont"),
  ],
  SUBJONCTIF_MISSING: [
    I("Il faut que je vais au bureau.", ["Il faut que j’aille au bureau.", "Il faut que j'aille au bureau."], "aller → que j’aille", "aller → que j’aille"),
    I("Bien que c’est cher, j’y vais.", ["Bien que ce soit cher, j’y vais.", "Bien que ce soit cher, j'y vais."], "être → ce soit", "être → ce soit"),
    I("Il faut que nous faisons un effort.", ["Il faut que nous fassions un effort."], "faire → que nous fassions", "faire → que nous fassions"),
  ],
  REGISTER_MISMATCH: [
    I("Malgré qu’il pleuve, nous sortons.", ["Bien qu’il pleuve, nous sortons.", "Bien qu'il pleuve, nous sortons."], "bien que", "bien que"),
  ],
  NEGATION: [
    I("C’est pas possible.", ["Ce n’est pas possible.", "Ce n'est pas possible."], "ne … pas in writing", "ne … pas à l’écrit"),
    I("J’ai pas le temps.", ["Je n’ai pas le temps.", "Je n'ai pas le temps."], "je n’ai pas", "je n’ai pas"),
    I("Il y a pas de problème.", ["Il n’y a pas de problème.", "Il n'y a pas de problème."], "il n’y a pas", "il n’y a pas"),
  ],
  GENDER_AGREEMENT: [
    I("C’est un bon idée.", ["C’est une bonne idée.", "C'est une bonne idée."], "idée is feminine", "idée est féminin"),
    I("J’habite dans le même ville.", ["J’habite dans la même ville.", "J'habite dans la même ville."], "ville is feminine", "ville est féminin"),
    I("Mon famille est grande.", ["Ma famille est grande."], "famille is feminine", "famille est féminin"),
  ],
  CONNECTOR_REPETITION: [
    I("C’est cher et c’est loin et c’est long.", ["C’est cher ; de plus, c’est loin. Par conséquent, c’est long.", "C'est cher ; de plus, c'est loin. Par conséquent, c'est long."], "de plus / par conséquent", "de plus / par conséquent"),
    I("J’aime le vélo mais il pleut mais je roule.", ["J’aime le vélo ; cependant, il pleut. Pourtant, je roule.", "J'aime le vélo ; cependant, il pleut. Pourtant, je roule."], "cependant / pourtant", "cependant / pourtant"),
  ],
};

/** Accept answers ignoring case, curly vs straight apostrophes and spacing. */
export function normAnswer(s: string) {
  return s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").replace(/\s*([;:!?])\s*/g, " $1 ").replace(/\s+/g, " ").trim().replace(/[.]$/, "");
}
export function checkAnswer(item: GenomeDrillItem, given: string) {
  const g = normAnswer(given);
  return item.answers.some((a) => normAnswer(a) === g);
}

export const ARMOUR_DRILLS: ArmourDrill[] = [
  {
    id: "frame-1",
    kind: "frame",
    format: "written",
    level: 6,
    title_en: "Claim → reason → example",
    title_fr: "Idée → raison → exemple",
    prompt_fr: "Le télétravail devrait être un droit. Écrivez 2–3 phrases : votre idée, une raison, un exemple.",
    hint_en: "Use “parce que / car” for the reason and “par exemple” for the example.",
    hint_fr: "Utilisez « parce que / car » pour la raison et « par exemple » pour l’exemple.",
    steps: ["claim", "reason", "example"],
    connectors: ["parce que", "car", "par exemple", "en effet"],
    model_fr: "Je pense que le télétravail devrait être un droit, car il fait gagner du temps. Par exemple, je gagne une heure par jour sans trajet.",
  },
  {
    id: "frame-2",
    kind: "frame",
    format: "written",
    level: 7,
    title_en: "Full frame with concession",
    title_fr: "Cadre complet avec concession",
    prompt_fr: "Les voitures au centre-ville : pour ou contre ? Idée, raison, exemple, puis reconnaissez l’autre point de vue et répondez-y.",
    hint_en: "Concede with “certes / il est vrai que”, then rebut with “cependant / pourtant”.",
    hint_fr: "Concédez avec « certes / il est vrai que », puis réfutez avec « cependant / pourtant ».",
    steps: ["claim", "reason", "example", "concession", "rebuttal"],
    connectors: ["parce que", "car", "par exemple", "certes", "il est vrai que", "cependant", "pourtant", "néanmoins", "toutefois"],
    model_fr: "Je suis contre les voitures au centre-ville, car elles polluent l’air. Par exemple, à Montréal, la rue Sainte-Catherine piétonne est plus agréable. Certes, les commerçants craignent de perdre des clients ; cependant, les piétons s’arrêtent plus souvent dans les boutiques.",
  },
  {
    id: "ladder-6",
    kind: "ladder",
    format: "written",
    level: 6,
    title_en: "Connector ladder · 5 → 6",
    title_fr: "Échelle de connecteurs · 5 → 6",
    prompt_fr: "Reliez ces deux idées avec « mais » puis avec « pourtant » : « Le loyer est cher. » / « J’aime ce quartier. »",
    hint_en: "Write two versions in one answer.",
    hint_fr: "Écrivez les deux versions dans une même réponse.",
    connectors: ["mais", "pourtant"],
    model_fr: "Le loyer est cher, mais j’aime ce quartier. Le loyer est cher ; pourtant, j’aime ce quartier.",
  },
  {
    id: "ladder-7",
    kind: "ladder",
    format: "written",
    level: 7,
    title_en: "Connector ladder · 6 → 7",
    title_fr: "Échelle de connecteurs · 6 → 7",
    prompt_fr: "Reliez ces idées avec « en revanche », « par conséquent » et « d’ailleurs » : la ville investit dans le vélo / les voitures sont moins nombreuses / l’air est plus propre.",
    hint_en: "Each connector once.",
    hint_fr: "Chaque connecteur une fois.",
    connectors: ["en revanche", "par conséquent", "d’ailleurs", "d'ailleurs"],
    model_fr: "La ville investit dans le vélo ; par conséquent, les voitures sont moins nombreuses. D’ailleurs, l’air est plus propre. En revanche, les commerçants s’inquiètent.",
  },
  {
    id: "ladder-8",
    kind: "ladder",
    format: "written",
    level: 8,
    title_en: "Connector ladder · 7 → 8+",
    title_fr: "Échelle de connecteurs · 7 → 8+",
    prompt_fr: "Écrivez une phrase avec « bien que + subjonctif » et une avec « dans la mesure où » sur le thème du travail à distance.",
    hint_en: "bien que + subjonctif (soit, puisse, fasse…).",
    hint_fr: "bien que + subjonctif (soit, puisse, fasse…).",
    connectors: ["bien que", "dans la mesure où"],
    model_fr: "Bien que le travail à distance soit pratique, il peut isoler. Il reste utile dans la mesure où les équipes se voient régulièrement.",
  },
  {
    id: "obj-1",
    kind: "objection",
    format: "spoken",
    level: 7,
    title_en: "Handle an objection · cost",
    title_fr: "Répondre à une objection · le coût",
    prompt_fr: "Votre ami dit : « Un abonnement de vélo, c’est trop cher ! » Répondez en 45 secondes : reconnaissez l’objection, puis convainquez-le avec un exemple.",
    hint_en: "Acknowledge (“je comprends”), counter (“cependant”), prove (“par exemple”).",
    hint_fr: "Reconnaître (« je comprends »), contrer (« cependant »), prouver (« par exemple »).",
    steps: ["concession", "rebuttal", "example"],
    connectors: ["je comprends", "c'est vrai que", "cependant", "par exemple", "en plus", "donc"],
    seconds: 45,
    model_fr: "Je comprends, ça peut sembler cher. Cependant, c’est 20 dollars par mois, alors que tu dépenses plus en essence. Par exemple, moi j’économise 60 dollars par mois depuis que je roule.",
  },
  {
    id: "obj-2",
    kind: "objection",
    format: "spoken",
    level: 7,
    title_en: "Handle an objection · time",
    title_fr: "Répondre à une objection · le temps",
    prompt_fr: "On vous dit : « Je n’ai pas le temps de suivre une formation. » Répondez en 45 secondes pour convaincre.",
    hint_en: "Concede, then show how it fits: “il suffit de…”, “par exemple”.",
    hint_fr: "Concédez, puis montrez comment c’est possible : « il suffit de… », « par exemple ».",
    steps: ["concession", "rebuttal", "example"],
    connectors: ["c'est vrai que", "je comprends", "cependant", "pourtant", "par exemple", "il suffit de"],
    seconds: 45,
    model_fr: "C’est vrai que tu es très occupé. Pourtant, il suffit de trente minutes par jour. Par exemple, tu pourrais écouter les cours dans le métro le matin.",
  },
  {
    id: "obj-3",
    kind: "frame",
    format: "spoken",
    level: 6,
    title_en: "30-second opinion",
    title_fr: "Opinion en 30 secondes",
    prompt_fr: "En 30 secondes : faut-il apprendre une deuxième langue à l’école primaire ? Donnez votre avis, une raison et un exemple.",
    hint_en: "“À mon avis… parce que… par exemple…”",
    hint_fr: "« À mon avis… parce que… par exemple… »",
    steps: ["claim", "reason", "example"],
    connectors: ["à mon avis", "selon moi", "parce que", "car", "par exemple"],
    seconds: 30,
    model_fr: "À mon avis, oui, parce que les enfants apprennent plus facilement. Par exemple, mon fils parle déjà un peu espagnol grâce à l’école.",
  },
  {
    id: "obj-4",
    kind: "objection",
    format: "spoken",
    level: 8,
    title_en: "Rebuttal under pressure · 60 s",
    title_fr: "Réfutation sous pression · 60 s",
    prompt_fr: "« Les études en ligne ne valent rien sur un CV. » Répondez en 60 secondes : concédez un point, réfutez avec deux arguments et concluez.",
    hint_en: "Concede → two arguments → conclusion (“en somme / bref”).",
    hint_fr: "Concession → deux arguments → conclusion (« en somme / bref »).",
    steps: ["concession", "rebuttal", "example", "claim"],
    connectors: ["certes", "il est vrai que", "cependant", "d'une part", "d'autre part", "par exemple", "en somme", "bref"],
    seconds: 60,
    model_fr: "Certes, certains employeurs préfèrent les diplômes classiques. Cependant, d’une part, beaucoup de formations en ligne sont offertes par des universités reconnues ; d’autre part, elles montrent votre autonomie. Par exemple, ma collègue a été embauchée grâce à un certificat en ligne. En somme, tout dépend de la formation choisie.",
  },
];
