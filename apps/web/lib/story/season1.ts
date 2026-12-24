/**
 * Canada Life — Season 1 (PRD M8). Original story, fictional people and places of business.
 * Episodes 1–4 are authored and live (behind the `story_s1` flag); 5–8 are announced with teasers.
 * The arc: a box of letters signed “M.” found in your new Moncton apartment leads you across
 * French-speaking Canada to reunite Madeleine with her grandson Antoine.
 * Each live episode embeds 2–3 exam tasks (speaking in the Examiner Twin, writing in the X-Ray,
 * a Canada Ear listening clip). Edited by staff in /admin/story.
 */
import type { ContentItem, Persona, SpeakingScenario, StoryCharacter, StoryEpisode, Stimulus } from "@/lib/types";

export const STORY_CHARACTERS: StoryCharacter[] = [
  { id: "gabrielle", name: "Gabrielle", role_en: "Your new roommate", role_fr: "Votre nouvelle colocataire", hue: 352, accent: "acadian", gender: "f" },
  { id: "rejean", name: "Réjean", role_en: "The landlord", role_fr: "Le propriétaire", hue: 28, accent: "acadian", gender: "m" },
  { id: "odette", name: "Odette", role_en: "Blueberry vendor", role_fr: "Vendeuse de bleuets", hue: 262, accent: "acadian", gender: "f" },
  { id: "maxime", name: "Maxime", role_en: "Café owner, Mile End", role_fr: "Propriétaire de café, Mile End", hue: 196, accent: "qc", gender: "m" },
  { id: "sophie", name: "Sophie", role_en: "Barista and new friend", role_fr: "Barista et nouvelle amie", hue: 152, accent: "qc", gender: "f" },
  { id: "antoine", name: "Antoine", role_en: "Madeleine’s grandson", role_fr: "Le petit-fils de Madeleine", hue: 210, accent: "on", gender: "m" },
];

/** Story characters as examiner personas, so story scenes run in the Examiner Twin (story mode). */
export const STORY_PERSONAS: Persona[] = [
  { id: "st-rejean", name: "Réjean", role_en: "Landlord (Canada Life)", role_fr: "Propriétaire (Canada Life)", temperament: "brisk", hue: 28 },
  { id: "st-gabrielle", name: "Gabrielle", role_en: "Roommate (Canada Life)", role_fr: "Colocataire (Canada Life)", temperament: "sceptical", hue: 352 },
  { id: "st-maxime", name: "Maxime", role_en: "Café owner (Canada Life)", role_fr: "Propriétaire de café (Canada Life)", temperament: "neutral", hue: 196 },
  { id: "st-sophie", name: "Sophie", role_en: "Friend (Canada Life)", role_fr: "Amie (Canada Life)", temperament: "warm", hue: 152 },
];

export const STORY_SCENARIOS: SpeakingScenario[] = [
  {
    id: "story-s1e1-rejean",
    blueprint_id: "TEF_EO_A",
    level_target: 6.5,
    theme: "housing",
    persona_id: "st-rejean",
    title_fr: "Canada Life · Questions au propriétaire",
    task_fr: "Réjean, le propriétaire, passe faire l’état des lieux. Posez-lui au moins six questions sur l’appartement : loyer, chauffage, buanderie, Internet, règles de l’immeuble, ordures…",
    opening_fr: "Bonjour ! Réjean LeBlanc. Bienvenue dans l’immeuble. Vous avez des questions avant de signer ?",
    info: [
      { slot: "price", keywords: ["loyer", "prix", "combien", "coûte", "par mois", "payer"], answer_fr: "Le loyer est de 1 150 $ par mois, payable le premier du mois." },
      { slot: "heating", keywords: ["chauffage", "chauffé", "électricité", "hydro", "inclus"], answer_fr: "Le chauffage est inclus, mais l’électricité est à vos frais." },
      { slot: "laundry", keywords: ["laveuse", "sécheuse", "lavage", "buanderie", "linge"], answer_fr: "Il y a une buanderie au sous-sol, deux dollars la brassée." },
      { slot: "internet", keywords: ["internet", "wifi", "wi-fi", "connexion"], answer_fr: "Internet n’est pas compris ; Gabrielle a déjà un abonnement que vous pouvez partager." },
      { slot: "rules", keywords: ["règle", "bruit", "fumer", "animaux", "invités", "permis"], answer_fr: "Pas de bruit après 22 h, et on ne fume pas dans l’immeuble." },
      { slot: "garbage", keywords: ["poubelle", "ordures", "recyclage", "déchets", "vidanges"], answer_fr: "Les ordures et le recyclage, c’est le jeudi matin." },
      { slot: "repairs", keywords: ["réparation", "problème", "urgence", "brisé", "contacter", "appeler"], answer_fr: "Pour une réparation, vous m’envoyez un texto ; en cas d’urgence, vous m’appelez." },
      { slot: "parking", keywords: ["stationnement", "voiture", "garer", "parking"], answer_fr: "Il y a une place de stationnement derrière l’immeuble, incluse." },
    ],
  },
  {
    id: "story-s1e2-gabrielle",
    blueprint_id: "TEF_EO_B",
    level_target: 7,
    theme: "travel",
    persona_id: "st-gabrielle",
    title_fr: "Canada Life · Convaincre Gabrielle",
    task_fr: "Vous voulez aller à Montréal pour retrouver Madeleine. Convainquez Gabrielle de venir avec vous la fin de semaine prochaine. Elle hésite : répondez à ses objections avec des arguments et des exemples.",
    opening_fr: "Montréal ? Cette fin de semaine ? Je sais pas trop… Explique-moi pourquoi je devrais venir.",
    objections: [
      "Mais j’ai mon travail au marché le samedi, moi.",
      "Le voyage coûte cher, l’autobus, l’hôtel… Tu y as pensé ?",
      "On ne connaît personne là-bas. Et si Madeleine ne veut pas être retrouvée ?",
      "Bon. Donne-moi une vraie bonne raison, une seule, et je dis oui.",
    ],
  },
  {
    id: "story-s1e3-maxime",
    blueprint_id: "TCF_EO_T1",
    level_target: 6.5,
    theme: "work",
    persona_id: "st-maxime",
    tutoie: true,
    title_fr: "Canada Life · Entrevue au Croissant de Lune",
    task_fr: "Maxime cherche quelqu’un pour le café. Il vous pose des questions sur vous, votre expérience et vos disponibilités. Répondez avec des détails.",
    opening_fr: "Salut, bienvenue au Croissant de Lune ! Assieds-toi. On commence : présente-toi un peu.",
    questions: [
      "Qu’est-ce que tu faisais comme travail avant d’arriver au Canada ?",
      "Pourquoi tu as choisi de venir à Montréal ?",
      "Tu as déjà travaillé avec le public ? Raconte-moi une situation difficile.",
      "Quelles sont tes disponibilités la semaine et la fin de semaine ?",
      "Et dans cinq ans, tu te vois où ?",
    ],
  },
  {
    id: "story-s1e4-sophie",
    blueprint_id: "TCF_EO_T3",
    level_target: 7,
    theme: "travel",
    persona_id: "st-sophie",
    tutoie: true,
    title_fr: "Canada Life · Faut-il suivre Madeleine ?",
    task_fr: "Sophie vous demande votre avis : est-ce une bonne idée de suivre Madeleine jusqu’à Ottawa, ou faut-il respecter son choix de partir ? Donnez votre opinion et justifiez-la.",
    opening_fr: "Bon, on est coincés dans le métro, alors parlons. Toi, tu penses vraiment qu’il faut suivre Madeleine jusqu’à Ottawa ?",
    objections: [
      "Pourquoi tu penses ça ?",
      "Tu peux me donner un exemple concret ?",
      "Pourtant, elle a peut-être de bonnes raisons de partir sans rien dire. Qu’est-ce que t’en dis ?",
      "Et si Antoine ne voulait pas la revoir, ça changerait ton avis ?",
    ],
  },
];

const T0 = "2026-11-24T12:00:00Z";
const wItem = (id: string, blueprint_id: string, level: number, prompt_fr: string, required: string[]): ContentItem => ({
  id,
  blueprint_id,
  skill: "writing",
  level_target: level,
  theme: "daily_life",
  content: { prompt_fr, required_elements: required },
  status: "live",
  source: "human_written",
  reviewed_by: "Story editor",
  reviewed_at: T0,
  qa_notes: [],
  created_at: T0,
});

export const STORY_WRITING_ITEMS: ContentItem[] = [
  wItem("story-w-s1e1", "TCF_EE_T1", 6, "Écrivez un message à Gabrielle (60 à 120 mots) : racontez-lui ce que vous avez trouvé dans la boîte et proposez-lui un plan pour demain matin.", ["Ce que vous avez trouvé", "Ce que vous ressentez", "Un plan pour demain"]),
  wItem("story-w-s1e3", "TCF_EE_T2", 6.5, "Écrivez un courriel à Maxime après l’entrevue (120 à 150 mots) : remerciez-le, rappelez pourquoi vous voulez ce poste et posez-lui une question sur Madeleine, la cliente qu’il a mentionnée.", ["Remerciements", "Pourquoi ce poste", "Une question sur Madeleine", "Une formule de politesse"]),
];

const listen = (id: string, title: string, accent: Stimulus["accent"], level: number, lines: [string, "f" | "m", string][], glossary: [string, string, string][]): Stimulus => ({
  id,
  skill: "listening",
  kind: "voicemail",
  title,
  theme: "story",
  accent,
  level,
  text: lines.map(([sp, , tx]) => `${sp} : ${tx}`).join("\n"),
  lines: lines.map(([speaker, gender, text]) => ({ speaker, gender, text })),
  glossary: glossary.map(([term, en, fr]) => ({ term, en, fr })),
});

const VOICEMAIL_REJEAN = listen(
  "story-l-s1e1",
  "Message de Réjean",
  "acadian",
  5,
  [["Réjean", "m", "Bonjour, ici Réjean LeBlanc, le propriétaire. Les clés sont chez la voisine, au numéro douze, madame Thibodeau. Je passe demain matin à huit heures pour l’état des lieux. Si l’heure ne vous convient pas, envoyez-moi un texto ce soir."]],
  [["l’état des lieux", "move-in inspection", "la visite pour vérifier l’état du logement"], ["la voisine", "the neighbour", "la personne qui habite à côté"], ["un texto", "a text message", "un message envoyé par téléphone"]],
);
const MARKET_ANNOUNCE = listen(
  "story-l-s1e2",
  "Annonce au marché",
  "acadian",
  5.5,
  [["Annonce", "f", "Bonjour à tous ! Aujourd’hui, le marché ferme plus tôt, à quatorze heures, à cause de la parade du Festival acadien. Les bénévoles sont attendus au kiosque d’information à midi trente. Et n’oubliez pas : la musique commence sur la place à quinze heures !"]],
  [["la parade", "the parade", "un défilé dans la rue"], ["un kiosque", "a booth", "un petit stand"], ["un bénévole", "a volunteer", "une personne qui aide sans être payée"]],
);
const METRO_ANNOUNCE = listen(
  "story-l-s1e4",
  "Annonce dans le métro",
  "qc",
  6.5,
  [["Annonce", "m", "Votre attention, s’il vous plaît. En raison d’un incident, le service est interrompu sur la ligne orange entre les stations Berri-UQAM et Jean-Talon. Des autobus remplacent le métro à la sortie de la station. Le retour du service est prévu vers dix-neuf heures. Merci de votre patience."]],
  [["interrompu", "suspended", "arrêté pour un moment"], ["remplacer", "to replace", "prendre la place de"], ["prévu", "expected", "annoncé pour"]],
);

// ─────────────────────────────── episodes ───────────────────────────────
const E1: StoryEpisode = {
  id: "s1e1",
  season: 1,
  number: 1,
  city: "moncton",
  title_fr: "La boîte de Madeleine",
  title_en: "Madeleine’s box",
  synopsis_fr: "Vous arrivez à Moncton pour un nouveau départ. Une colocataire, un propriétaire pressé… et une boîte de lettres oubliée.",
  synopsis_en: "You arrive in Moncton for a fresh start. A roommate, a busy landlord… and a forgotten box of letters.",
  minutes: 18,
  characters: ["gabrielle", "rejean"],
  start: "arrive",
  live: true,
  version: 1,
  nodes: {
    arrive: {
      id: "arrive",
      kind: "scene",
      place_fr: "Gare d’autobus de Moncton, un mardi soir de septembre",
      place_en: "Moncton bus station, a Tuesday evening in September",
      lines: [
        { who: "narrator", fr: "L’autobus s’arrête. Dehors, l’air sent la pluie et la mer.", en: "The bus stops. Outside, the air smells of rain and the sea." },
        { who: "gabrielle", fr: "Salut ! C’est toi, {{name}} ? Moi, c’est Gabrielle. Bienvenue à Moncton !", en: "Hi! Are you {{name}}? I’m Gabrielle. Welcome to Moncton!" },
        { who: "gabrielle", fr: "Mauvaise nouvelle : Réjean, le propriétaire, n’est pas là ce soir. Il t’a laissé un message.", en: "Bad news: Réjean, the landlord, isn’t here tonight. He left you a message." },
      ],
      next: "voicemail",
    },
    voicemail: {
      id: "voicemail",
      kind: "task",
      intro_fr: "Écoutez le message de Réjean. Où sont les clés ?",
      intro_en: "Listen to Réjean’s message. Where are the keys?",
      task: {
        type: "listening",
        listening: {
          stimulus: VOICEMAIL_REJEAN,
          questions: [
            { stem: "Où sont les clés ?", options: ["Dans la boîte aux lettres.", "Chez la voisine du numéro 12.", "Chez Gabrielle.", "Au bureau de Réjean."], answer: 1, evidence: "Les clés sont chez la voisine, au numéro douze" },
            { stem: "Quand Réjean passe-t-il ?", options: ["Ce soir.", "Demain à midi.", "Demain à huit heures.", "Jeudi matin."], answer: 2, evidence: "Je passe demain matin à huit heures" },
          ],
        },
      },
      next: "rooms",
    },
    rooms: {
      id: "rooms",
      kind: "scene",
      place_fr: "L’appartement, rue Bonaccord",
      place_en: "The apartment, Bonaccord Street",
      lines: [
        { who: "narrator", fr: "Madame Thibodeau vous donne les clés avec un sourire et un pot de confiture de bleuets.", en: "Mrs. Thibodeau hands you the keys with a smile and a jar of blueberry jam." },
        { who: "gabrielle", fr: "Il reste deux chambres. Celle du fond donne sur la rivière Petitcodiac. L’autre est près de la cuisine — plus chaude l’hiver.", en: "There are two rooms left. The one at the back looks onto the Petitcodiac River. The other is by the kitchen — warmer in winter." },
      ],
      next: "pick_room",
    },
    pick_room: {
      id: "pick_room",
      kind: "choice",
      who: "gabrielle",
      prompt_fr: "Alors, tu prends laquelle ?",
      prompt_en: "So, which one do you take?",
      options: [
        { label_fr: "La chambre sur la rivière", label_en: "The river room", next: "rejean", remember: { key: "room", value: "rivière" } },
        { label_fr: "La chambre près de la cuisine", label_en: "The room by the kitchen", next: "rejean", remember: { key: "room", value: "cuisine" }, bond: { who: "gabrielle", delta: 1 } },
      ],
    },
    rejean: {
      id: "rejean",
      kind: "task",
      intro_fr: "Le lendemain matin, Réjean arrive pour l’état des lieux. Posez-lui vos questions avant de signer.",
      intro_en: "Next morning, Réjean arrives for the inspection. Ask your questions before you sign.",
      task: { type: "speaking", scenario_id: "story-s1e1-rejean", blueprint_id: "TEF_EO_A" },
      next: "box",
    },
    box: {
      id: "box",
      kind: "scene",
      place_fr: "Votre chambre, le soir",
      place_en: "Your room, that evening",
      lines: [
        { who: "narrator", fr: "Par la fenêtre, la rivière brille sous la lune. En rangeant le placard, vous trouvez une vieille boîte en bois.", en: "Through the window, the river shines under the moon. Tidying the closet, you find an old wooden box.", when: { key: "room", eq: "rivière" } },
        { who: "narrator", fr: "La cuisine sent encore la confiture de bleuets. En rangeant le placard, vous trouvez une vieille boîte en bois.", en: "The kitchen still smells of blueberry jam. Tidying the closet, you find an old wooden box.", when: { key: "room", eq: "cuisine" } },
        { who: "narrator", fr: "Dedans : une vingtaine de lettres, toutes adressées à « Antoine », toutes signées « M. ».", en: "Inside: about twenty letters, all addressed to “Antoine”, all signed “M.”." },
        { who: "gabrielle", fr: "Madeleine ! C’était l’ancienne locataire. Elle est partie au printemps, sans laisser d’adresse.", en: "Madeleine! She was the previous tenant. She left in the spring, without a forwarding address." },
      ],
      next: "message",
    },
    message: {
      id: "message",
      kind: "task",
      intro_fr: "Gabrielle est partie travailler tôt. Écrivez-lui un message pour lui raconter et proposer un plan.",
      intro_en: "Gabrielle left early for work. Write her a message about it and suggest a plan.",
      task: { type: "writing", item_id: "story-w-s1e1", blueprint_id: "TCF_EE_T1" },
      next: "end",
    },
    end: {
      id: "end",
      kind: "end",
      cliffhanger_fr: "Vous relisez la dernière lettre. Elle est datée… d’hier. Et l’adresse au dos n’est pas à Moncton.",
      cliffhanger_en: "You reread the last letter. It’s dated… yesterday. And the address on the back isn’t in Moncton.",
      teaser_fr: "Épisode 2 — Au marché du samedi, quelqu’un connaît Madeleine. Mais pourquoi refuse-t-on de vous parler ?",
      teaser_en: "Episode 2 — At the Saturday market, someone knows Madeleine. But why won’t anyone talk to you?",
    },
  },
};

const E2: StoryEpisode = {
  id: "s1e2",
  season: 1,
  number: 2,
  city: "moncton",
  title_fr: "Le marché du samedi",
  title_en: "The Saturday market",
  synopsis_fr: "Au marché de Moncton, une vendeuse de bleuets se souvient de Madeleine. Il va falloir convaincre Gabrielle de partir.",
  synopsis_en: "At the Moncton market, a blueberry vendor remembers Madeleine. Now you have to convince Gabrielle to leave town.",
  minutes: 16,
  characters: ["gabrielle", "odette"],
  start: "market",
  live: true,
  version: 1,
  nodes: {
    market: {
      id: "market",
      kind: "scene",
      place_fr: "Marché de Moncton, samedi matin",
      place_en: "Moncton market, Saturday morning",
      lines: [
        { who: "narrator", fr: "Des drapeaux acadiens partout : bleu, blanc, rouge, avec une étoile jaune.", en: "Acadian flags everywhere: blue, white, red, with a yellow star." },
        { who: "gabrielle", fr: "{{name}}, écoute — ils annoncent quelque chose.", en: "{{name}}, listen — they’re announcing something." },
      ],
      next: "announce",
    },
    announce: {
      id: "announce",
      kind: "task",
      intro_fr: "Écoutez l’annonce du marché.",
      intro_en: "Listen to the market announcement.",
      task: {
        type: "listening",
        listening: {
          stimulus: MARKET_ANNOUNCE,
          questions: [
            { stem: "Pourquoi le marché ferme-t-il plus tôt ?", options: ["À cause de la pluie.", "À cause de la parade du festival.", "Parce qu’il manque de bénévoles.", "Pour un concert privé."], answer: 1, evidence: "à cause de la parade du Festival acadien" },
            { stem: "À quelle heure commence la musique ?", options: ["À midi trente.", "À quatorze heures.", "À quinze heures.", "À seize heures."], answer: 2, evidence: "la musique commence sur la place à quinze heures" },
          ],
        },
      },
      next: "odette",
    },
    odette: {
      id: "odette",
      kind: "scene",
      place_fr: "Le kiosque d’Odette",
      place_en: "Odette’s stand",
      lines: [
        { who: "odette", fr: "Madeleine ? Bien sûr que je la connais. Elle m’achetait deux casseaux de bleuets chaque samedi.", en: "Madeleine? Of course I know her. She bought two baskets of blueberries from me every Saturday." },
        { who: "odette", fr: "Mais elle m’a fait promettre de ne rien dire…", en: "But she made me promise not to say anything…" },
      ],
      next: "ask",
    },
    ask: {
      id: "ask",
      kind: "choice",
      who: "odette",
      prompt_fr: "Comment insistez-vous ?",
      prompt_en: "How do you press her?",
      options: [
        { label_fr: "Lui montrer les lettres pour Antoine", label_en: "Show her the letters for Antoine", next: "reveal", remember: { key: "approach", value: "lettres" } },
        { label_fr: "Laisser Gabrielle lui parler, entre Acadiennes", label_en: "Let Gabrielle talk to her, Acadian to Acadian", next: "reveal", remember: { key: "approach", value: "gabrielle" }, bond: { who: "gabrielle", delta: 1 } },
      ],
    },
    reveal: {
      id: "reveal",
      kind: "scene",
      place_fr: "Le kiosque d’Odette",
      place_en: "Odette’s stand",
      lines: [
        { who: "odette", fr: "Ces lettres… elle les écrivait à son petit-fils et ne les envoyait jamais.", en: "Those letters… she wrote them to her grandson and never sent them.", when: { key: "approach", eq: "lettres" } },
        { who: "gabrielle", fr: "Odette, c’est important. On veut juste l’aider.", en: "Odette, this matters. We just want to help her.", when: { key: "approach", eq: "gabrielle" } },
        { who: "odette", fr: "Bon. Elle est partie à Montréal. Elle travaille dans un café du Mile End, le Croissant de Lune.", en: "All right. She went to Montréal. She works at a café in the Mile End, the Croissant de Lune." },
      ],
      next: "convince",
    },
    convince: {
      id: "convince",
      kind: "task",
      intro_fr: "Il faut aller à Montréal. Convainquez Gabrielle de venir avec vous.",
      intro_en: "You have to go to Montréal. Convince Gabrielle to come with you.",
      task: { type: "speaking", scenario_id: "story-s1e2-gabrielle", blueprint_id: "TEF_EO_B" },
      next: "end",
    },
    end: {
      id: "end",
      kind: "end",
      cliffhanger_fr: "Deux billets d’autobus pour Montréal. Puis votre téléphone vibre, un numéro inconnu : « Ne cherchez pas Madeleine. »",
      cliffhanger_en: "Two bus tickets to Montréal. Then your phone buzzes, an unknown number: “Don’t look for Madeleine.”",
      teaser_fr: "Épisode 3 — Au Croissant de Lune, on cherche du personnel. Et le patron pose beaucoup de questions.",
      teaser_en: "Episode 3 — The Croissant de Lune is hiring. And the owner asks a lot of questions.",
    },
  },
};

const E3: StoryEpisode = {
  id: "s1e3",
  season: 1,
  number: 3,
  city: "montreal",
  title_fr: "Le Croissant de Lune",
  title_en: "The Croissant de Lune",
  synopsis_fr: "Mile End, Montréal. Pour approcher le café de Madeleine, vous passez une entrevue d’embauche.",
  synopsis_en: "Mile End, Montréal. To get close to Madeleine’s café, you sit a job interview.",
  minutes: 20,
  characters: ["maxime", "sophie", "gabrielle"],
  start: "mileend",
  live: true,
  version: 1,
  nodes: {
    mileend: {
      id: "mileend",
      kind: "scene",
      place_fr: "Rue Saint-Viateur, Montréal",
      place_en: "Saint-Viateur Street, Montréal",
      lines: [
        { who: "narrator", fr: "Une odeur de bagels sortis du four. Sur la vitrine du café : « On embauche ! »", en: "The smell of fresh bagels. On the café window: “We’re hiring!”" },
        { who: "gabrielle", fr: "C’est notre chance. Va passer l’entrevue, moi je surveille la porte.", en: "This is our chance. Go do the interview, I’ll watch the door." },
      ],
      next: "interview",
    },
    interview: {
      id: "interview",
      kind: "task",
      intro_fr: "Maxime, le propriétaire, vous reçoit pour une entrevue.",
      intro_en: "Maxime, the owner, sees you for an interview.",
      task: { type: "speaking", scenario_id: "story-s1e3-maxime", blueprint_id: "TCF_EO_T1" },
      next: "truth",
    },
    truth: {
      id: "truth",
      kind: "choice",
      who: "maxime",
      prompt_fr: "« Une dernière chose : pourquoi notre café, en particulier ? »",
      prompt_en: "“One last thing: why our café, in particular?”",
      options: [
        { label_fr: "Dire la vérité sur Madeleine", label_en: "Tell the truth about Madeleine", next: "after", remember: { key: "told", value: "oui" } },
        { label_fr: "Garder le secret pour l’instant", label_en: "Keep the secret for now", next: "after", remember: { key: "told", value: "non" } },
      ],
    },
    after: {
      id: "after",
      kind: "scene",
      place_fr: "Le Croissant de Lune",
      place_en: "The Croissant de Lune",
      lines: [
        { who: "maxime", fr: "Madeleine… c’est ma tante. Elle travaille ici le matin. Enfin, elle travaillait.", en: "Madeleine… she’s my aunt. She works here in the mornings. Well, she did.", when: { key: "told", eq: "oui" } },
        { who: "sophie", fr: "Tu cherches Madeleine ? J’ai entendu Maxime au téléphone. Elle a démissionné ce matin.", en: "You’re looking for Madeleine? I heard Maxime on the phone. She quit this morning.", when: { key: "told", eq: "non" } },
        { who: "sophie", fr: "Moi, c’est Sophie. Si tu as le poste, on sera collègues. Écris-lui vite un courriel, il aime ça.", en: "I’m Sophie. If you get the job, we’ll be colleagues. Email him quickly, he likes that." },
      ],
      next: "email",
    },
    email: {
      id: "email",
      kind: "task",
      intro_fr: "Écrivez à Maxime après l’entrevue.",
      intro_en: "Write to Maxime after the interview.",
      task: { type: "writing", item_id: "story-w-s1e3", blueprint_id: "TCF_EE_T2" },
      next: "end",
    },
    end: {
      id: "end",
      kind: "end",
      cliffhanger_fr: "La réponse de Maxime arrive à minuit : « Le poste est à toi. Mais Madeleine est partie hier soir… pour Ottawa. »",
      cliffhanger_en: "Maxime’s reply arrives at midnight: “The job is yours. But Madeleine left last night… for Ottawa.”",
      teaser_fr: "Épisode 4 — Une panne sur la ligne orange, Sophie et une grande question : faut-il la suivre ?",
      teaser_en: "Episode 4 — A breakdown on the orange line, Sophie, and a big question: should you follow her?",
    },
  },
};

const E4: StoryEpisode = {
  id: "s1e4",
  season: 1,
  number: 4,
  city: "montreal",
  title_fr: "Ligne orange",
  title_en: "Orange line",
  synopsis_fr: "Coincé dans le métro avec Sophie, vous devez décider : suivre Madeleine à Ottawa, ou respecter son silence ?",
  synopsis_en: "Stuck in the metro with Sophie, you have to decide: follow Madeleine to Ottawa, or respect her silence?",
  minutes: 15,
  characters: ["sophie", "antoine"],
  start: "metro",
  live: true,
  version: 1,
  nodes: {
    metro: {
      id: "metro",
      kind: "scene",
      place_fr: "Station Mont-Royal, 17 h 40",
      place_en: "Mont-Royal station, 5:40 p.m.",
      lines: [
        { who: "narrator", fr: "Le train s’arrête entre deux stations. Les lumières clignotent.", en: "The train stops between two stations. The lights flicker." },
        { who: "sophie", fr: "Ah non, pas encore… Écoute l’annonce, {{name}}.", en: "Oh no, not again… Listen to the announcement, {{name}}." },
      ],
      next: "announce",
    },
    announce: {
      id: "announce",
      kind: "task",
      intro_fr: "Écoutez l’annonce dans le métro.",
      intro_en: "Listen to the metro announcement.",
      task: {
        type: "listening",
        listening: {
          stimulus: METRO_ANNOUNCE,
          questions: [
            { stem: "Où le service est-il interrompu ?", options: ["Sur toute la ligne orange.", "Entre Berri-UQAM et Jean-Talon.", "Seulement à la station Mont-Royal.", "Sur la ligne verte."], answer: 1, evidence: "entre les stations Berri-UQAM et Jean-Talon" },
            { stem: "Quand le service doit-il reprendre ?", options: ["Dans dix minutes.", "Demain matin.", "Vers dix-neuf heures.", "On ne le sait pas."], answer: 2, evidence: "Le retour du service est prévu vers dix-neuf heures" },
          ],
        },
      },
      next: "debate",
    },
    debate: {
      id: "debate",
      kind: "task",
      intro_fr: "Dans l’autobus de remplacement, Sophie vous demande ce que vous pensez vraiment.",
      intro_en: "On the replacement bus, Sophie asks what you really think.",
      task: { type: "speaking", scenario_id: "story-s1e4-sophie", blueprint_id: "TCF_EO_T3" },
      next: "decide",
    },
    decide: {
      id: "decide",
      kind: "choice",
      who: "sophie",
      prompt_fr: "« Alors, qu’est-ce que tu fais ? »",
      prompt_en: "“So, what are you going to do?”",
      options: [
        { label_fr: "Prendre le train pour Ottawa ce soir", label_en: "Take the train to Ottawa tonight", next: "end", remember: { key: "plan", value: "train" } },
        { label_fr: "Écrire d’abord à Antoine et attendre sa réponse", label_en: "Write to Antoine first and wait for his reply", next: "end", remember: { key: "plan", value: "antoine" } },
      ],
    },
    end: {
      id: "end",
      kind: "end",
      cliffhanger_fr: "Un message d’un numéro d’Ottawa : « Ici Antoine. Grand-maman ne vous a pas tout dit. Je vous attends demain, devant le Parlement. »",
      cliffhanger_en: "A message from an Ottawa number: “This is Antoine. Grandma hasn’t told you everything. I’ll wait for you tomorrow, in front of Parliament.”",
      teaser_fr: "Épisode 5 — Ottawa. Antoine, un bureau du gouvernement et une lettre jamais envoyée.",
      teaser_en: "Episode 5 — Ottawa. Antoine, a government office and a letter never sent.",
    },
  },
};

const coming = (n: number, city: StoryEpisode["city"], title_fr: string, title_en: string, syn_fr: string, syn_en: string): StoryEpisode => ({
  id: `s1e${n}`,
  season: 1,
  number: n,
  city,
  title_fr,
  title_en,
  synopsis_fr: syn_fr,
  synopsis_en: syn_en,
  minutes: 18,
  characters: [],
  start: "",
  nodes: {},
  live: false,
  version: 0,
});

export const SEASON_1: StoryEpisode[] = [
  E1,
  E2,
  E3,
  E4,
  coming(5, "ottawa", "Devant le Parlement", "In front of Parliament", "Antoine vous attend. Ce qu’il raconte change tout.", "Antoine is waiting. What he says changes everything."),
  coming(6, "ottawa", "Bilingue", "Bilingual", "Une entrevue au gouvernement fédéral et une vieille photo de 1974.", "A federal government interview and an old photo from 1974."),
  coming(7, "sudbury", "La Nuit sur l’étang", "La Nuit sur l’étang", "Sudbury, un festival franco-ontarien et une chanson que Madeleine connaît par cœur.", "Sudbury, a Franco-Ontarian festival and a song Madeleine knows by heart."),
  coming(8, "sudbury", "La dernière lettre", "The last letter", "Toutes les lettres arrivent enfin. Mais qui les lira ?", "All the letters finally arrive. But who will read them?"),
];

export const CITY_LABEL: Record<StoryEpisode["city"], { en: string; fr: string; hue: number }> = {
  moncton: { en: "Moncton", fr: "Moncton", hue: 200 },
  montreal: { en: "Montréal", fr: "Montréal", hue: 352 },
  ottawa: { en: "Ottawa", fr: "Ottawa", hue: 152 },
  sudbury: { en: "Sudbury", fr: "Sudbury", hue: 40 },
};

/** Sentences from the story that Shadow Studio can use once an episode is completed. */
export function storyLinesFor(ep: StoryEpisode) {
  const out: { fr: string; en: string }[] = [];
  for (const n of Object.values(ep.nodes)) if (n.kind === "scene") for (const l of n.lines) if (l.who !== "narrator" && !l.fr.includes("{{")) out.push({ fr: l.fr, en: l.en });
  return out;
}
