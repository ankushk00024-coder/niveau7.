/**
 * Seed item bank for Reading Speed Lab and Canada Ear (PRD M6). Original texts written for the
 * public task formats — never real exam items. Levels are NCLC targets (v0 IRT b comes from them); A1/A2 starters (NCLC 2–3.5) keep beginners at their own level.
 * Places, programmes and people are fictional. The launch target (300 reading + 300 listening)
 * is reached through Content Studio + human QA in /admin/items.
 */
import type { GlossEntry, ListenAccent, McqItem, McqQType, McqSkill, Stimulus, StimulusKind } from "@/lib/types";

const T0 = "2026-11-20T12:00:00Z";

type Line = [speaker: string, gender: "f" | "m", text: string];

function S(id: string, skill: McqSkill, kind: StimulusKind, title: string, theme: string, accent: ListenAccent | null, level: number, body: string | Line[], glossary: [string, string, string][]): Stimulus {
  const lines = typeof body === "string" ? undefined : body.map(([speaker, gender, text]) => ({ speaker, gender, text }));
  return {
    id,
    skill,
    kind,
    title,
    theme,
    accent,
    level,
    text: typeof body === "string" ? body : body.map(([sp, , tx]) => `${sp} : ${tx}`).join("\n"),
    lines,
    glossary: glossary.map(([term, en, fr]): GlossEntry => ({ term, en, fr })),
  };
}

function Q(id: string, stimulus: Stimulus, level: number, qtype: McqQType, micro: string[], stem: string, options: string[], answer: number, evidence: string): McqItem {
  return {
    id,
    stimulus_id: stimulus.id,
    skill: stimulus.skill,
    level_target: level,
    qtype,
    micro_skills: micro,
    stem,
    options,
    answer,
    evidence,
    status: "live",
    source: "human_written",
    irt_b: null,
    irt_n: 0,
    reviewed_by: "Parlé 7 content team",
    reviewed_at: T0,
    created_at: T0,
  };
}

// ───────────────────────────── LISTENING (Canada Ear) ─────────────────────────────
const L01 = S("L01", "listening", "announcement", "Panne de métro", "transport", "qc", 4, [
  ["Annonce", "f", "Bonjour à tous. En raison d’une panne sur la ligne verte, le métro ne s’arrête pas aux stations Berri-UQAM et Beaudry ce matin. Des autobus remplacent le métro entre ces deux stations. Prévoyez environ vingt minutes de plus pour votre trajet. Merci de votre compréhension."],
], [["une panne", "a breakdown", "un arrêt dû à un problème technique"], ["le trajet", "the trip, commute", "le chemin parcouru d’un endroit à un autre"], ["prévoir", "to plan for", "organiser à l’avance"]]);

const L02 = S("L02", "listening", "voicemail", "Message de la clinique", "health", "qc", 5, [
  ["Julie", "f", "Bonjour, ici Julie de la clinique médicale Saint-Roch. Je vous appelle pour confirmer votre rendez-vous de jeudi à dix heures trente avec la docteure Gagnon. Si vous ne pouvez pas venir, appelez-nous au moins vingt-quatre heures à l’avance, sinon des frais de quarante dollars s’appliquent. N’oubliez pas votre carte d’assurance maladie. Bonne journée !"],
], [["un rendez-vous", "an appointment", "une rencontre fixée à une heure précise"], ["des frais", "a fee, charges", "une somme à payer"], ["la carte d’assurance maladie", "health insurance card", "la carte qui donne accès aux soins publics"]]);

const L03 = S("L03", "listening", "dialogue", "Le festival acadien", "community", "acadian", 5, [
  ["Marc", "m", "Chantal, t’as vu l’annonce ? La coopérative cherche des bénévoles pour le festival acadien, au mois d’août."],
  ["Chantal", "f", "Oui, mais moi je travaille les fins de semaine. C’est quand, exactement ?"],
  ["Marc", "m", "Du dix au quinze août. Ils ont besoin de monde surtout le soir, pour les spectacles."],
  ["Chantal", "f", "Ah ben, le soir, ça marche pour moi. Je vais m’inscrire demain."],
], [["un bénévole", "a volunteer", "une personne qui aide sans être payée"], ["la fin de semaine", "the weekend (Canada)", "le samedi et le dimanche"], ["s’inscrire", "to sign up", "donner son nom pour participer"]]);

const L04 = S("L04", "listening", "interview", "De Dakar à Sherbrooke", "work", "west_africa", 6, [
  ["Animatrice", "f", "Moussa, vous êtes arrivé de Dakar il y a deux ans. Qu’est-ce qui a été le plus difficile ?"],
  ["Moussa", "m", "Honnêtement, ce n’est pas le froid. On m’avait prévenu, j’avais acheté un bon manteau. Le plus difficile, c’est que mon diplôme d’infirmier n’était pas reconnu tout de suite. J’ai dû suivre une formation d’appoint pendant huit mois."],
  ["Animatrice", "f", "Et aujourd’hui ?"],
  ["Moussa", "m", "Aujourd’hui, je travaille à l’hôpital de Sherbrooke, et je forme moi-même de nouveaux collègues."],
], [["reconnu", "recognized (credential)", "accepté officiellement"], ["une formation d’appoint", "a bridging course", "une formation courte pour compléter un diplôme"], ["prévenir", "to warn", "informer à l’avance"]]);

const L05 = S("L05", "listening", "announcement", "Fermeture de la bibliothèque", "services", "fr_eu", 6, [
  ["Annonce", "f", "Mesdames et messieurs, la bibliothèque fermera ses portes dans quinze minutes. Nous vous invitons à vous diriger vers les bornes de prêt au rez-de-chaussée. Les ordinateurs du deuxième étage seront éteints automatiquement à vingt heures cinquante. Nous vous rappelons que, à partir du premier mars, la bibliothèque sera également ouverte le dimanche après-midi."],
], [["une borne de prêt", "self-checkout kiosk", "une machine pour emprunter des livres"], ["le rez-de-chaussée", "the ground floor", "l’étage au niveau de la rue"], ["également", "also", "aussi"]]);

const L06 = S("L06", "listening", "dialogue", "Visite d’un logement", "housing", "qc", 6.5, [
  ["Propriétaire", "m", "Le logement est libre à partir du premier juillet. C’est un quatre et demie, chauffé, éclairé."],
  ["Sophie", "f", "Chauffé, ça veut dire que le chauffage est inclus dans le loyer ?"],
  ["Propriétaire", "m", "Exactement. L’électricité aussi. Par contre, le stationnement est en plus : trente-cinq piastres par mois."],
  ["Sophie", "f", "Et les animaux ?"],
  ["Propriétaire", "m", "Un chat, pas de problème. Les chiens, malheureusement, c’est non, à cause des voisins."],
], [["un quatre et demie", "a 4½ (two-bedroom flat)", "logement de quatre pièces plus une salle de bain"], ["chauffé, éclairé", "heat and electricity included", "le chauffage et l’électricité sont compris"], ["une piastre", "a dollar (informal, Québec)", "un dollar, en langue familière"]]);

const L07 = S("L07", "listening", "interview", "Entrevue au centre d’appels", "work", "on", 7, [
  ["Employeuse", "f", "Dans ce poste, vous allez répondre aux clients en français et en anglais. Est-ce que ça vous convient ?"],
  ["Candidat", "m", "Tout à fait. Dans mon emploi actuel, je fais déjà ça, surtout au téléphone."],
  ["Employeuse", "f", "Parfait. Je dois aussi vous prévenir : pendant la période des impôts, de février à avril, on demande des heures supplémentaires, parfois le samedi."],
  ["Candidat", "m", "Je comprends. Tant que c’est prévu à l’avance, je peux m’organiser."],
], [["convenir", "to suit", "être acceptable pour quelqu’un"], ["les heures supplémentaires", "overtime", "les heures de travail en plus de l’horaire normal"], ["tant que", "as long as", "à condition que"]]);

const L08 = S("L08", "listening", "radio", "La saison du homard", "environment", "acadian", 7, [
  ["Radio Péninsule", "f", "Ici Radio Péninsule. Les pêcheurs de homard de la Péninsule acadienne commencent leur saison plus tard que prévu cette année. La glace est restée longtemps près des côtes, et les autorités ont jugé que c’était trop dangereux de sortir les bateaux. Selon l’association des pêcheurs, ce retard d’une semaine ne devrait pas avoir d’effet important sur les prix, parce que la demande reste stable."],
], [["le homard", "lobster", "un crustacé pêché en mer"], ["la côte", "the coast", "le bord de la mer"], ["juger", "to judge, consider", "estimer après réflexion"]]);

const L09 = S("L09", "listening", "dialogue", "Rencontre parents-enseignant", "education", "west_africa", 7.5, [
  ["Enseignant", "m", "Madame Diallo, je voulais vous parler d’Ibrahim. Il participe beaucoup en classe, c’est un plaisir."],
  ["Aminata", "f", "Merci, ça me fait plaisir. Mais j’ai l’impression qu’il a du mal en mathématiques, non ?"],
  ["Enseignant", "m", "Un peu, oui, surtout avec les problèmes écrits. Ce n’est pas le calcul, c’est la lecture des consignes. L’école offre de l’aide aux devoirs le mardi et le jeudi après les cours ; je pense que ça l’aiderait."],
  ["Aminata", "f", "D’accord. Il prend l’autobus à quinze heures trente, mais je peux venir le chercher ces jours-là."],
], [["avoir du mal", "to struggle", "avoir des difficultés"], ["les consignes", "instructions", "ce qu’on demande de faire dans un exercice"], ["l’aide aux devoirs", "homework help", "un soutien pour faire les devoirs"]]);

const L10 = S("L10", "listening", "radio", "La semaine de quatre jours", "work", "fr_eu", 8, [
  ["Chroniqueur", "m", "On présente souvent la semaine de quatre jours comme une solution miracle. Les premières expériences sont encourageantes : moins d’absences, des employés plus motivés. Mais attention aux conclusions hâtives. Dans beaucoup d’entreprises, on a simplement concentré cinq jours de travail en quatre, avec des journées plus longues et plus de stress. Pour moi, la vraie question n’est pas le nombre de jours, mais la manière dont on organise le travail."],
], [["hâtif", "hasty", "fait trop vite"], ["encourageant", "encouraging", "qui donne de l’espoir"], ["concentrer", "to compress", "réunir dans un espace ou un temps plus petit"]]);

const L11 = S("L11", "listening", "interview", "Les ruelles vertes", "environment", "qc", 8.5, [
  ["Animatrice", "f", "Les ruelles vertes se multiplient à Montréal. Qu’est-ce qui explique ce succès ?"],
  ["Urbaniste", "m", "D’abord, ce sont les résidents eux-mêmes qui en font la demande. La Ville fournit le financement et l’expertise, mais sans un comité de voisins motivés, le projet ne démarre pas. Ensuite, les bénéfices se voient vite : moins de chaleur l’été, des enfants qui jouent dehors, et des voisins qui finissent par se connaître."],
  ["Animatrice", "f", "Il y a des critiques, quand même ?"],
  ["Urbaniste", "m", "Certains commerçants craignent de perdre des accès pour les livraisons. C’est pourquoi chaque projet doit être négocié au cas par cas."],
], [["une ruelle", "a back lane, alley", "une petite rue derrière les maisons"], ["craindre", "to fear", "avoir peur de"], ["au cas par cas", "case by case", "en examinant chaque situation séparément"]]);

const L12 = S("L12", "listening", "radio", "Le marché locatif", "housing", "on", 9, [
  ["Journaliste", "f", "Le marché locatif à Ottawa reste tendu. Le taux d’inoccupation est passé sous la barre des deux pour cent, ce qui signifie qu’à peine deux logements sur cent sont libres à un moment donné. Les associations de locataires réclament davantage de logements sociaux, tandis que les promoteurs affirment que la lenteur des permis de construction freine l’offre. Les deux camps s’entendent toutefois sur un point : sans nouvelles constructions, les loyers continueront de grimper."],
], [["le taux d’inoccupation", "vacancy rate", "la part des logements vides"], ["réclamer", "to call for", "demander avec insistance"], ["freiner", "to slow down", "ralentir"]]);

const L13 = S("L13", "listening", "interview", "Écrire entre deux langues", "culture", "west_africa", 9.5, [
  ["Journaliste", "m", "Vous écrivez en français, mais vous avez grandi en parlant baoulé et dioula. Est-ce un déchirement ?"],
  ["Écrivaine", "f", "Non, je dirais plutôt une richesse, même si ça n’a pas toujours été simple. Enfant, on me reprenait dès que je mélangeais les langues. Aujourd’hui, c’est justement ce mélange qui donne sa couleur à mes romans. Mes lecteurs au Québec me disent souvent qu’ils s’y retrouvent, parce qu’eux aussi vivent entre deux langues."],
], [["un déchirement", "a painful split", "une souffrance d’être partagé entre deux choses"], ["reprendre quelqu’un", "to correct someone", "corriger une personne"], ["s’y retrouver", "to see oneself in it", "se reconnaître dans quelque chose"]]);

const L14 = S("L14", "listening", "radio", "Planter des arbres suffit-il ?", "environment", "fr_eu", 10, [
  ["Chroniqueur", "m", "Contrairement à une idée reçue, planter des arbres ne suffit pas, à lui seul, à compenser nos émissions. Un jeune arbre absorbe relativement peu de carbone pendant ses premières années, et il faut des décennies avant que la forêt joue pleinement son rôle. Encore faut-il qu’elle survive aux sécheresses et aux incendies, de plus en plus fréquents. La plantation reste utile, mais elle doit accompagner la réduction des émissions, et non la remplacer."],
], [["une idée reçue", "a common misconception", "une opinion répandue mais pas vérifiée"], ["compenser", "to offset", "équilibrer un effet négatif"], ["une sécheresse", "a drought", "une longue période sans pluie"]]);

const L15 = S("L15", "listening", "phone_menu", "Menu téléphonique", "services", "qc", 4.5, [
  ["Message", "m", "Vous avez joint Services Québec. Pour poursuivre en français, restez en ligne. Pour un changement d’adresse, faites le un. Pour des renseignements sur l’assurance maladie, faites le deux. Pour parler à un agent, faites le zéro. Le temps d’attente est actuellement d’environ douze minutes."],
], [["joindre", "to reach (by phone)", "réussir à contacter"], ["rester en ligne", "to stay on the line", "ne pas raccrocher"], ["des renseignements", "information", "des informations"]]);

const L16 = S("L16", "listening", "dialogue", "Au marché du samedi", "community", "acadian", 5.5, [
  ["Vendeuse", "f", "Bonjour ! Les bleuets sont à cinq dollars le casseau aujourd’hui, ou deux casseaux pour neuf dollars."],
  ["Client", "m", "Ils viennent d’où ?"],
  ["Vendeuse", "f", "De chez nous, à Memramcook. On les a cueillis hier matin."],
  ["Client", "m", "Parfait, je vais en prendre deux. Est-ce que vous acceptez les cartes ?"],
  ["Vendeuse", "f", "Malheureusement, juste l’argent comptant. Il y a un guichet automatique à côté de la boulangerie."],
], [["un bleuet", "a blueberry (Canada)", "un petit fruit bleu"], ["un casseau", "a small fruit basket (Acadie, Québec)", "un petit contenant pour les fruits"], ["l’argent comptant", "cash", "les billets et les pièces"]]);


// ── A1/A2 beginner clips (NCLC 2–3.5) so beginners practise at their own level ──
const LA1 = S("LA1", "listening", "dialogue", "À la boulangerie", "shopping", "qc", 2, [
  ["Vendeuse", "f", "Bonjour madame ! Vous désirez ?"],
  ["Cliente", "f", "Bonjour. Je voudrais deux croissants et une baguette, s’il vous plaît."],
  ["Vendeuse", "f", "Voilà. Ça fait cinq dollars."],
], [["une baguette", "a French loaf", "un pain long"], ["ça fait", "that comes to", "le prix total est"], ["vous désirez ?", "what would you like?", "que voulez-vous ?"]]);
const LA2 = S("LA2", "listening", "voicemail", "Rendez-vous chez le dentiste", "health", "qc", 2.5, [
  ["Marc", "m", "Bonjour, c’est Marc du cabinet dentaire. Votre rendez-vous est mardi à neuf heures. Merci et à mardi !"],
], [["un cabinet dentaire", "a dental office", "le lieu où travaille le dentiste"], ["un rendez-vous", "an appointment", "une rencontre à une heure fixe"], ["à mardi", "see you Tuesday", "on se voit mardi"]]);
const LA3 = S("LA3", "listening", "announcement", "Le bus 24", "transport", "qc", 3, [
  ["Annonce", "f", "Attention : aujourd’hui, le bus 24 ne passe pas rue Sainte-Catherine. Prenez le bus 15. Merci."],
], [["passer", "to go by", "aller par un endroit"], ["aujourd’hui", "today", "ce jour"], ["prendre le bus", "to take the bus", "monter dans le bus"]]);
const LA4 = S("LA4", "listening", "dialogue", "Le week-end de Sami", "leisure", "on", 3.5, [
  ["Sami", "m", "Salut Léa ! Tu fais quoi samedi ?"],
  ["Léa", "f", "Je vais au cinéma avec ma sœur. Tu veux venir ?"],
  ["Sami", "m", "Oui, super ! Le film commence à quelle heure ?"],
  ["Léa", "f", "À sept heures et demie."],
], [["tu veux venir ?", "do you want to come?", "invitation"], ["ma sœur", "my sister", "la fille de mes parents"], ["et demie", "half past", "trente minutes après l’heure"]]);

// ── very first steps (A1, NCLC 1.5–2): greetings, names, numbers — served in beginner mode ──
const LA0 = S("LA0", "listening", "dialogue", "Bonjour, je m’appelle…", "daily_life", "qc", 1.5, [
  ["Homme", "m", "Bonjour ! Je m’appelle Paul. Et vous ?"],
  ["Femme", "f", "Bonjour Paul. Moi, c’est Nadia. J’habite à Montréal."],
], [["je m’appelle", "my name is", "mon nom est"], ["j’habite", "I live", "ma maison est"], ["et vous ?", "and you?", "et toi ?"]]);
const LA00 = S("LA00", "listening", "voicemail", "Le numéro de téléphone", "daily_life", "fr_eu", 1.5, [
  ["Sophie", "f", "Salut, c’est Sophie. Mon numéro, c’est le cinq, un, quatre… Rappelle-moi ce soir. Merci !"],
], [["mon numéro", "my number", "mon téléphone"], ["rappelle-moi", "call me back", "téléphone-moi"], ["ce soir", "tonight", "aujourd’hui le soir"]]);

export const LISTENING_STIMULI: Stimulus[] = [LA0, LA00, LA1, LA2, LA3, LA4, L01, L02, L03, L04, L05, L06, L07, L08, L09, L10, L11, L12, L13, L14, L15, L16];

const LISTENING_ITEMS: McqItem[] = [
  Q("LA0a", LA0, 1.5, "detail", ["LIS_DETAIL"], "Comment s’appelle la femme ?", ["Paul.", "Nadia.", "Sophie.", "Marie."], 1, "Moi, c’est Nadia."),
  Q("LA0b", LA0, 2, "detail", ["LIS_DETAIL"], "Où habite Nadia ?", ["À Paris.", "À Toronto.", "À Montréal.", "À Québec."], 2, "J’habite à Montréal."),
  Q("LA00a", LA00, 1.5, "gist", ["LIS_GIST"], "Qui téléphone ?", ["Sophie.", "Paul.", "Le dentiste.", "Nadia."], 0, "Salut, c’est Sophie."),
  Q("LA00b", LA00, 2, "detail", ["LIS_DETAIL"], "Quand faut-il rappeler Sophie ?", ["Ce matin.", "Demain.", "Ce soir.", "Lundi."], 2, "Rappelle-moi ce soir."),
  Q("LA1a", LA1, 2, "detail", ["LIS_DETAIL"], "Qu’est-ce que la cliente achète ?", ["Du fromage et du lait.", "Deux croissants et une baguette.", "Un gâteau.", "Trois baguettes."], 1, "Je voudrais deux croissants et une baguette"),
  Q("LA1b", LA1, 2.5, "numbers", ["LIS_NUMBERS_DATES"], "Combien ça coûte ?", ["Deux dollars.", "Cinq dollars.", "Dix dollars.", "Quinze dollars."], 1, "Ça fait cinq dollars."),
  Q("LA2a", LA2, 2.5, "numbers", ["LIS_NUMBERS_DATES"], "Quand est le rendez-vous ?", ["Lundi à neuf heures.", "Mardi à neuf heures.", "Mardi à dix heures.", "Jeudi à neuf heures."], 1, "Votre rendez-vous est mardi à neuf heures."),
  Q("LA2b", LA2, 2, "gist", ["LIS_GIST"], "Qui appelle ?", ["Le cabinet dentaire.", "L’école.", "La banque.", "Un ami."], 0, "c’est Marc du cabinet dentaire"),
  Q("LA3a", LA3, 3, "instructions", ["LIS_ANNOUNCEMENTS", "LIS_INSTRUCTIONS"], "Quel bus faut-il prendre aujourd’hui ?", ["Le bus 24.", "Le bus 15.", "Le bus 50.", "Le métro."], 1, "Prenez le bus 15."),
  Q("LA3b", LA3, 3, "detail", ["LIS_ANNOUNCEMENTS", "LIS_DETAIL"], "Où le bus 24 ne passe-t-il pas ?", ["Rue Sainte-Catherine.", "Rue Saint-Denis.", "Au centre-ville.", "À l’aéroport."], 0, "le bus 24 ne passe pas rue Sainte-Catherine"),
  Q("LA4a", LA4, 3.5, "detail", ["LIS_DETAIL"], "Que fait Léa samedi ?", ["Elle travaille.", "Elle va au cinéma.", "Elle va au restaurant.", "Elle reste à la maison."], 1, "Je vais au cinéma avec ma sœur."),
  Q("LA4b", LA4, 3.5, "numbers", ["LIS_NUMBERS_DATES"], "À quelle heure commence le film ?", ["À 7 h.", "À 7 h 30.", "À 8 h 30.", "À 9 h."], 1, "À sept heures et demie."),
  Q("L01a", L01, 4, "detail", ["LIS_ANNOUNCEMENTS", "LIS_DETAIL"], "Pourquoi le métro ne s’arrête-t-il pas à certaines stations ?", ["Il y a une grève.", "Il y a une panne.", "Il y a des travaux.", "Il neige trop."], 1, "En raison d’une panne sur la ligne verte"),
  Q("L01b", L01, 4.5, "numbers", ["LIS_NUMBERS_DATES"], "Combien de temps de plus faut-il prévoir ?", ["Dix minutes.", "Quinze minutes.", "Vingt minutes.", "Trente minutes."], 2, "Prévoyez environ vingt minutes de plus"),
  Q("L02a", L02, 4.5, "gist", ["LIS_GIST"], "Quel est le but de l’appel ?", ["Annuler un rendez-vous.", "Confirmer un rendez-vous.", "Changer de médecin.", "Demander un paiement."], 1, "pour confirmer votre rendez-vous"),
  Q("L02b", L02, 5.5, "inference", ["LIS_IMPLICIT", "LIS_DETAIL"], "Vous annulez la veille au soir, moins de 24 heures avant. Que se passe-t-il ?", ["Rien du tout.", "Vous devez payer 40 $.", "Vous perdez votre médecin.", "Vous devez venir quand même."], 1, "sinon des frais de quarante dollars s’appliquent"),
  Q("L02c", L02, 5, "detail", ["LIS_DETAIL"], "Qu’est-ce que vous devez apporter ?", ["Votre carte d’assurance maladie.", "Une ordonnance.", "40 $ comptant.", "Vos résultats d’analyse."], 0, "N’oubliez pas votre carte d’assurance maladie"),
  Q("L03a", L03, 5, "gist", ["LIS_GIST", "LIS_ACCENT_ACADIAN"], "Qu’est-ce que la coopérative cherche ?", ["Des musiciens.", "Des employés à temps plein.", "Des bénévoles.", "Des clients."], 2, "cherche des bénévoles"),
  Q("L03b", L03, 6, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_ACADIAN"], "Pourquoi Chantal décide-t-elle de participer ?", ["Elle ne travaille plus.", "Marc l’oblige à venir.", "Le festival est payé.", "On a surtout besoin d’aide le soir."], 3, "le soir, ça marche pour moi"),
  Q("L04a", L04, 5.5, "detail", ["LIS_DETAIL", "LIS_ACCENT_WAFR", "LIS_INTERVIEWS"], "Selon Moussa, qu’est-ce qui a été le plus difficile ?", ["Le froid.", "Trouver un logement.", "La reconnaissance de son diplôme.", "Apprendre le français."], 2, "mon diplôme d’infirmier n’était pas reconnu tout de suite"),
  Q("L04b", L04, 6, "numbers", ["LIS_NUMBERS_DATES", "LIS_ACCENT_WAFR"], "Combien de temps a duré sa formation ?", ["Huit mois.", "Deux mois.", "Six mois.", "Deux ans."], 0, "pendant huit mois"),
  Q("L04c", L04, 7, "inference", ["LIS_IMPLICIT", "LIS_INTERVIEWS"], "Que montre la dernière réponse de Moussa ?", ["Il regrette d’être venu.", "Il a réussi son intégration professionnelle.", "Il veut retourner à Dakar.", "Il cherche encore un emploi."], 1, "je forme moi-même de nouveaux collègues"),
  Q("L05a", L05, 5.5, "instructions", ["LIS_INSTRUCTIONS", "LIS_ANNOUNCEMENTS"], "Où faut-il aller pour emprunter des livres ?", ["Au deuxième étage.", "Au rez-de-chaussée.", "À l’accueil du premier étage.", "À la sortie."], 1, "les bornes de prêt au rez-de-chaussée"),
  Q("L05b", L05, 6.5, "detail", ["LIS_DETAIL"], "Quelle nouveauté est annoncée ?", ["De nouveaux ordinateurs.", "Une fermeture plus tôt.", "Des frais de prêt.", "L’ouverture le dimanche après-midi."], 3, "ouverte le dimanche après-midi"),
  Q("L06a", L06, 6, "detail", ["LIS_DETAIL", "LIS_ACCENT_QC"], "Qu’est-ce qui n’est PAS inclus dans le loyer ?", ["Le chauffage.", "L’électricité.", "Le stationnement.", "L’éclairage."], 2, "le stationnement est en plus"),
  Q("L06b", L06, 7, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_QC"], "Sophie a un chien. Que peut-on conclure ?", ["Elle pourra le garder.", "Ce logement ne lui convient pas.", "Elle devra payer plus.", "Elle doit demander aux voisins."], 1, "Les chiens, malheureusement, c’est non"),
  Q("L07a", L07, 6.5, "gist", ["LIS_GIST", "LIS_INTERVIEWS"], "De quel type de conversation s’agit-il ?", ["Une entrevue d’embauche.", "Un appel de client.", "Une réunion d’équipe.", "Une évaluation annuelle."], 0, "Dans ce poste, vous allez répondre aux clients"),
  Q("L07b", L07, 7, "numbers", ["LIS_NUMBERS_DATES"], "Quand faut-il faire des heures supplémentaires ?", ["Toute l’année.", "En été.", "De février à avril.", "Seulement le dimanche."], 2, "de février à avril"),
  Q("L07c", L07, 7.5, "attitude", ["LIS_ATTITUDE"], "Quelle est l’attitude du candidat face aux heures supplémentaires ?", ["Il refuse.", "Il accepte à une condition.", "Il est très enthousiaste.", "Il ne comprend pas la question."], 1, "Tant que c’est prévu à l’avance"),
  Q("L08a", L08, 6.5, "detail", ["LIS_DETAIL", "LIS_ACCENT_ACADIAN"], "Pourquoi la saison commence-t-elle en retard ?", ["Les prix sont trop bas.", "Il y a trop de glace près des côtes.", "Les bateaux sont en réparation.", "Il manque de pêcheurs."], 1, "La glace est restée longtemps près des côtes"),
  Q("L08b", L08, 7.5, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_ACADIAN"], "Selon l’association, quel sera l’effet du retard sur les prix ?", ["Ils vont beaucoup augmenter.", "Ils vont baisser.", "On ne le sait pas encore.", "Probablement peu d’effet."], 3, "ne devrait pas avoir d’effet important sur les prix"),
  Q("L09a", L09, 7, "detail", ["LIS_DETAIL", "LIS_ACCENT_WAFR"], "Selon l’enseignant, quelle est la vraie difficulté d’Ibrahim ?", ["Le calcul.", "Comprendre les consignes écrites.", "Participer en classe.", "Arriver à l’heure."], 1, "Ce n’est pas le calcul, c’est la lecture des consignes"),
  Q("L09b", L09, 8, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_WAFR"], "Que va probablement faire Madame Diallo ?", ["Venir chercher son fils le mardi et le jeudi.", "Changer Ibrahim d’école.", "Demander un autre enseignant.", "Inscrire Ibrahim à l’autobus."], 0, "je peux venir le chercher ces jours-là"),
  Q("L10a", L10, 7.5, "attitude", ["LIS_ATTITUDE", "LIS_GIST"], "Quelle est la position du chroniqueur sur la semaine de quatre jours ?", ["Il y est totalement opposé.", "Il la trouve parfaite.", "Il reste prudent et nuancé.", "Il n’en parle pas vraiment."], 2, "Mais attention aux conclusions hâtives"),
  Q("L10b", L10, 8, "detail", ["LIS_DETAIL"], "Quel problème mentionne-t-il ?", ["Des salaires plus bas.", "Des journées plus longues et plus stressantes.", "Plus d’absences.", "Des clients mécontents."], 1, "avec des journées plus longues et plus de stress"),
  Q("L10c", L10, 8.5, "inference", ["LIS_IMPLICIT"], "Selon lui, qu’est-ce qui compte vraiment ?", ["L’organisation du travail.", "Le nombre d’heures.", "Le salaire.", "Les vacances."], 0, "la manière dont on organise le travail"),
  Q("L11a", L11, 8, "detail", ["LIS_DETAIL", "LIS_ACCENT_QC", "LIS_INTERVIEWS"], "Qui est à l’origine des projets de ruelles vertes ?", ["La Ville.", "Les commerçants.", "Les résidents.", "Les écoles."], 2, "ce sont les résidents eux-mêmes qui en font la demande"),
  Q("L11b", L11, 8.5, "detail", ["LIS_DETAIL", "LIS_ACCENT_QC"], "Quelle critique est mentionnée ?", ["Le coût trop élevé.", "Des problèmes de livraison pour certains commerces.", "Le bruit des enfants.", "Le manque d’arbres."], 1, "craignent de perdre des accès pour les livraisons"),
  Q("L11c", L11, 9, "vocab", ["LIS_IMPLICIT"], "Que signifie « au cas par cas » ici ?", ["De la même façon partout.", "Très rapidement.", "Sans discussion.", "Selon chaque situation."], 3, "négocié au cas par cas"),
  Q("L12a", L12, 8.5, "detail", ["LIS_DETAIL", "LIS_NUMBERS_DATES"], "Que signifie un taux d’inoccupation sous deux pour cent ?", ["Les loyers baissent.", "Très peu de logements sont disponibles.", "Beaucoup de logements sont vides.", "Les permis sont faciles à obtenir."], 1, "à peine deux logements sur cent sont libres"),
  Q("L12b", L12, 9.5, "inference", ["LIS_IMPLICIT"], "Sur quoi les locataires et les promoteurs sont-ils d’accord ?", ["Il faut plus de logements sociaux.", "Les permis sont trop lents.", "Il faut construire pour freiner la hausse des loyers.", "Le marché va se calmer seul."], 2, "sans nouvelles constructions, les loyers continueront de grimper"),
  Q("L13a", L13, 9, "attitude", ["LIS_ATTITUDE", "LIS_ACCENT_WAFR"], "Comment l’écrivaine perçoit-elle son multilinguisme aujourd’hui ?", ["Comme une souffrance.", "Comme une richesse.", "Comme un détail sans importance.", "Comme un obstacle à l’écriture."], 1, "je dirais plutôt une richesse"),
  Q("L13b", L13, 10, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_WAFR"], "Pourquoi ses lecteurs québécois s’identifient-ils à ses romans ?", ["Ils parlent baoulé.", "Ils ont grandi en Côte d’Ivoire.", "Ils préfèrent les romans courts.", "Ils vivent aussi entre deux langues."], 3, "eux aussi vivent entre deux langues"),
  Q("L14a", L14, 9.5, "argument", ["LIS_GIST"], "Quelle idée le chroniqueur critique-t-il ?", ["Il faut réduire les émissions.", "Planter des arbres suffit à compenser nos émissions.", "Les forêts sont menacées.", "Les incendies sont rares."], 1, "planter des arbres ne suffit pas, à lui seul, à compenser nos émissions"),
  Q("L14b", L14, 10.5, "reference", ["LIS_IMPLICIT", "LIS_SPEED"], "Dans « Encore faut-il qu’elle survive », que désigne « elle » ?", ["L’idée reçue.", "La réduction.", "La forêt.", "La sécheresse."], 2, "Encore faut-il qu’elle survive aux sécheresses"),
  Q("L15a", L15, 4, "instructions", ["LIS_INSTRUCTIONS", "LIS_ACCENT_QC"], "Vous voulez changer d’adresse. Que faites-vous ?", ["Le zéro.", "Le un.", "Le deux.", "Vous raccrochez."], 1, "Pour un changement d’adresse, faites le un"),
  Q("L16a", L16, 5, "numbers", ["LIS_NUMBERS_DATES", "LIS_ACCENT_ACADIAN"], "Combien coûtent deux casseaux ?", ["Cinq dollars.", "Neuf dollars.", "Dix dollars.", "Quatorze dollars."], 1, "deux casseaux pour neuf dollars"),
  Q("L16b", L16, 6, "inference", ["LIS_IMPLICIT", "LIS_ACCENT_ACADIAN"], "Que doit faire le client pour payer ?", ["Payer par carte.", "Revenir demain.", "Retirer de l’argent au guichet.", "Payer à la boulangerie."], 2, "juste l’argent comptant"),
  Q("L15b", L15, 5, "numbers", ["LIS_NUMBERS_DATES"], "Combien de temps faut-il attendre environ ?", ["Deux minutes.", "Dix minutes.", "Douze minutes.", "Vingt minutes."], 2, "environ douze minutes"),
];

// ───────────────────────────── READING (Speed Lab) ─────────────────────────────
const R01 = S("R01", "reading", "notice", "Avis aux locataires", "housing", null, 4, `AVIS AUX LOCATAIRES

Le nettoyage des tapis des corridors aura lieu le mercredi 12 mars, de 9 h à 15 h. Pendant ces heures, merci de ne pas laisser vos chaussures ni vos sacs devant votre porte. L’ascenseur fonctionnera normalement. Pour toute question, contactez le concierge au poste 104.

La gestion`, [["un locataire", "a tenant", "une personne qui loue un logement"], ["le concierge", "the building caretaker", "la personne qui s’occupe de l’immeuble"], ["un poste", "an extension (phone)", "un numéro de téléphone interne"]]);

const R02 = S("R02", "reading", "email", "Formation obligatoire", "work", null, 5, `Objet : Formation obligatoire – sécurité

Bonjour à toutes et à tous,

Comme chaque année, la formation sur la sécurité au travail est obligatoire pour l’ensemble du personnel. Elle a lieu en ligne et dure environ deux heures. Vous pouvez la suivre quand vous voulez, mais elle doit être terminée avant le 30 avril. Les heures de formation sont rémunérées : inscrivez-les dans votre feuille de temps sous le code FORM-01.

Merci,
Karine Lavoie, Ressources humaines`, [["obligatoire", "mandatory", "qu’on doit faire"], ["rémunéré", "paid", "payé"], ["la feuille de temps", "timesheet", "le document où l’on note ses heures de travail"]]);

const R03 = S("R03", "reading", "ad", "Épicerie solidaire", "community", null, 5.5, `ÉPICERIE SOLIDAIRE DU QUARTIER

Vous avez un budget serré ? Notre épicerie offre des fruits, des légumes et des produits de base à prix réduits, jusqu’à 40 % moins cher qu’en magasin. Pour faire vos achats, il suffit d’habiter le quartier et de présenter une preuve d’adresse lors de votre première visite.

Ouvert du mardi au samedi, de 10 h à 18 h.
Nous cherchons aussi des bénévoles pour l’accueil et le tri des aliments !`, [["un budget serré", "a tight budget", "peu d’argent disponible"], ["une preuve d’adresse", "proof of address", "un document qui montre où l’on habite"], ["le tri", "sorting", "l’action de séparer et classer"]]);

const R04 = S("R04", "reading", "article", "Pneus d’hiver : ce qu’il faut savoir", "transport", null, 6, `Pneus d’hiver : ce qu’il faut savoir

Au Québec, les pneus d’hiver sont obligatoires du 1er décembre au 15 mars pour les véhicules de promenade immatriculés dans la province. Les automobilistes qui ne respectent pas cette règle s’exposent à une amende. Les spécialistes recommandent toutefois de les installer dès que la température descend régulièrement sous les 7 °C, car le caoutchouc des pneus d’été durcit et adhère moins bien à la route, même sans neige.`, [["immatriculé", "registered (vehicle)", "inscrit officiellement avec une plaque"], ["une amende", "a fine", "une somme à payer comme punition"], ["adhérer", "to grip", "bien tenir sur une surface"]]);

const R05 = S("R05", "reading", "letter", "Courrier des lecteurs", "community", null, 6.5, `Courrier des lecteurs

Depuis l’ouverture de la nouvelle piste cyclable sur la rue Principale, on entend beaucoup de plaintes : moins de places de stationnement, des commerçants inquiets. Je comprends ces craintes. Pourtant, depuis six mois, je constate exactement le contraire de ce qu’on annonçait : la boutique où je travaille n’a jamais eu autant de clients. Les cyclistes s’arrêtent plus facilement que les automobilistes, et ils reviennent souvent. Avant de juger, donnons-nous au moins une année complète.

— Nadia B., Sherbrooke`, [["une piste cyclable", "a bike lane", "une voie réservée aux vélos"], ["une plainte", "a complaint", "l’expression d’un mécontentement"], ["constater", "to observe", "remarquer un fait"]]);

const R06 = S("R06", "reading", "document", "Programme Rénov’Éco", "housing", null, 7, `Programme Rénov’Éco — Ville de Saint-Laurent-du-Lac

La Ville rembourse jusqu’à 50 % des coûts d’isolation des maisons construites avant 1990, pour un maximum de 3 000 $. Pour être admissible, le propriétaire doit habiter la maison et faire réaliser les travaux par un entrepreneur détenant une licence valide. La demande doit être déposée AVANT le début des travaux ; aucune demande ne sera acceptée une fois les travaux commencés. Le remboursement est versé dans les 90 jours suivant la remise des factures.`, [["admissible", "eligible", "qui remplit les conditions"], ["un entrepreneur", "a contractor", "une entreprise qui fait des travaux"], ["déposer une demande", "to submit an application", "envoyer officiellement une demande"]]);

const R07 = S("R07", "reading", "article", "Le retour au bureau divise", "work", null, 7.5, `Télétravail : le retour au bureau divise

Trois ans après la généralisation du télétravail, de nombreuses entreprises demandent à leurs employés de revenir au bureau au moins trois jours par semaine. Les dirigeants invoquent la collaboration et la culture d’entreprise. Les employés, eux, mettent en avant le temps gagné sur les déplacements et un meilleur équilibre avec la vie familiale. Selon un sondage récent, près de la moitié des travailleurs se disent prêts à changer d’emploi si on leur impose un retour complet. Plusieurs experts suggèrent donc des formules hybrides, définies équipe par équipe plutôt qu’imposées à tous.`, [["invoquer", "to cite (a reason)", "donner comme justification"], ["mettre en avant", "to emphasize", "présenter comme important"], ["une formule hybride", "a hybrid arrangement", "un mélange de bureau et de télétravail"]]);

const R08 = S("R08", "reading", "opinion", "Apprendre le français : obligation ou occasions ?", "education", null, 8, `Faut-il rendre l’apprentissage du français obligatoire pour tous les nouveaux arrivants ? La question revient régulièrement. Imposer des cours, c’est envoyer un message clair sur l’importance de la langue commune. Mais l’obligation ne garantit pas la motivation. Ce qui fait réellement progresser, ce sont des occasions concrètes d’utiliser la langue : au travail, à l’école des enfants, dans le quartier. Plutôt que de multiplier les contraintes, il vaudrait mieux multiplier ces occasions, et les rendre accessibles à ceux qui travaillent le soir ou la fin de semaine.`, [["un nouvel arrivant", "a newcomer", "une personne récemment immigrée"], ["une contrainte", "a constraint", "une obligation qui limite"], ["il vaudrait mieux", "it would be better", "ce serait préférable"]]);

const R09 = S("R09", "reading", "article", "Le sommeil des adolescents", "health", null, 8.5, `Le sommeil des adolescents : une question d’horloge

On reproche souvent aux adolescents de se coucher tard. Or, la recherche montre qu’à la puberté, l’horloge biologique se décale naturellement : la mélatonine, l’hormone qui favorise l’endormissement, est sécrétée plus tard dans la soirée. Résultat : un adolescent qui se couche à 23 h n’est pas forcément paresseux ou indiscipliné ; il est simplement incapable de s’endormir plus tôt. C’est pourquoi certaines écoles ont choisi de retarder le début des cours. Là où l’expérience a été tentée, on observe une meilleure assiduité et, dans plusieurs cas, de meilleurs résultats scolaires.`, [["reprocher", "to criticize, blame", "dire à quelqu’un qu’il a mal agi"], ["se décaler", "to shift", "se déplacer dans le temps"], ["l’assiduité", "regular attendance", "le fait d’être présent régulièrement"]]);

const R10 = S("R10", "reading", "opinion", "L’IA et les traducteurs", "work", null, 9, `L’intelligence artificielle va-t-elle remplacer les traducteurs ? Posée ainsi, la question est sans doute mal formulée. Les outils automatiques produisent aujourd’hui des traductions acceptables pour des textes simples, ce qui réduit certes la demande pour ce type de travail. En revanche, dès qu’un texte engage une responsabilité juridique, une image de marque ou une nuance culturelle, l’intervention humaine redevient indispensable. Le métier ne disparaît donc pas : il se déplace vers la révision, l’adaptation et le conseil, des tâches moins répétitives, mais qui exigent une expertise accrue.`, [["certes", "admittedly", "il est vrai que"], ["engager une responsabilité", "to carry liability", "avoir des conséquences légales"], ["accru", "increased", "plus grand"]]);

const R11 = S("R11", "reading", "opinion", "L’hiver, une épreuve ?", "culture", null, 9.5, `L’hiver, disait un poète, n’est pas une saison mais une épreuve. Il y a pourtant quelque chose de trompeur dans cette formule. Ceux qui arrivent ici en redoutant le froid découvrent souvent que l’obstacle principal n’est pas la température, mais l’obscurité : à la mi-décembre, le soleil se couche avant 16 h 30. Paradoxalement, ce sont les activités extérieures – patiner, marcher dans la neige, sortir malgré tout – qui rendent la saison supportable. Se calfeutrer chez soi, réflexe pourtant naturel, ne fait souvent qu’aggraver la morosité.`, [["une épreuve", "an ordeal", "une situation difficile à traverser"], ["redouter", "to dread", "craindre beaucoup"], ["la morosité", "gloominess", "la tristesse, le manque d’entrain"]]);

const R12 = S("R12", "reading", "article", "Mesurer l’intégration", "society", null, 10, `On a longtemps mesuré l’intégration des immigrants à l’aune d’un seul critère : l’emploi. Si cet indicateur demeure essentiel, il masque des réalités plus subtiles. Un ingénieur qui occupe un poste de technicien est, statistiquement, « intégré » ; il n’en subit pas moins un déclassement professionnel dont les effets — sur son revenu, sa santé et sa participation civique — peuvent se faire sentir pendant des années. Les chercheurs plaident désormais pour des indicateurs composites, qui tiennent compte non seulement de l’accès à l’emploi, mais aussi de l’adéquation entre la formation et le poste occupé.`, [["à l’aune de", "by the yardstick of", "en prenant comme mesure"], ["le déclassement", "downgrading (job below one’s skills)", "occuper un poste inférieur à sa formation"], ["plaider pour", "to argue for", "défendre une idée"]]);


// ── A1/A2 beginner texts (NCLC 2–3.5) ──
const RA1 = S("RA1", "reading", "notice", "Horaire de la piscine", "leisure", null, 2, `PISCINE MUNICIPALE

Ouverte du lundi au vendredi, de 7 h à 20 h.
Samedi et dimanche : de 9 h à 17 h.
Le bonnet de bain est obligatoire.`, [["un bonnet de bain", "a swim cap", "un chapeau pour nager"], ["obligatoire", "required", "qu’on doit faire"], ["ouverte", "open", "qui n’est pas fermée"]]);
const RA2 = S("RA2", "reading", "email", "Invitation", "community", null, 2.5, `Salut Priya,

Samedi, c’est mon anniversaire ! Je fais une petite fête chez moi à 18 h. Apporte une boisson si tu veux.

À samedi,
Camille`, [["un anniversaire", "a birthday", "le jour de la naissance"], ["apporter", "to bring", "venir avec quelque chose"], ["une fête", "a party", "une réunion pour s’amuser"]]);
const RA3 = S("RA3", "reading", "ad", "Appartement à louer", "housing", null, 3, `À LOUER – 3 ½, 2e étage
Près de l’école et du parc. Cuisine neuve.
950 $ par mois. Électricité non incluse.
Libre le 1er juillet. Pas d’animaux.
Appelez Nadia : 514 555-0198`, [["un 3 ½", "a one-bedroom (Québec)", "un logement de trois pièces et demie"], ["libre", "available", "disponible"], ["un étage", "a floor", "un niveau d’un immeuble"]]);
const RA4 = S("RA4", "reading", "notice", "Fermeture de la bibliothèque", "community", null, 3.5, `AVIS

La bibliothèque sera fermée le lundi 2 septembre (fête du Travail).
Vous pouvez rendre vos livres dans la boîte à l’entrée.
Nous serons ouverts mardi à 10 h.`, [["rendre", "to return", "redonner ce qu’on a emprunté"], ["la fête du Travail", "Labour Day", "jour férié en septembre"], ["fermée", "closed", "qui n’est pas ouverte"]]);

const RA0 = S("RA0", "reading", "notice", "Café Soleil", "shopping", null, 1.5, `CAFÉ SOLEIL

Ouvert tous les jours
Café : 2 $
Thé : 2 $
Croissant : 3 $`, [["ouvert", "open", "pas fermé"], ["tous les jours", "every day", "chaque jour"], ["un thé", "a tea", "une boisson chaude"]]);
const RA00 = S("RA00", "reading", "email", "Bonjour !", "daily_life", null, 2, `Bonjour Amir,

Je m’appelle Julie. J’ai 30 ans. J’habite à Ottawa avec mon chat.
J’aime le café et le cinéma.

À bientôt,
Julie`, [["j’ai 30 ans", "I am 30", "mon âge est 30 ans"], ["un chat", "a cat", "un animal"], ["à bientôt", "see you soon", "au revoir"]]);

export const READING_STIMULI: Stimulus[] = [RA0, RA00, RA1, RA2, RA3, RA4, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12];

const READING_ITEMS: McqItem[] = [
  Q("RA0a", RA0, 1.5, "numbers", ["REA_SCAN"], "Combien coûte un croissant ?", ["2 $.", "3 $.", "5 $.", "1 $."], 1, "Croissant : 3 $"),
  Q("RA0b", RA0, 1.5, "detail", ["REA_DETAIL"], "Quand le café est-il ouvert ?", ["Le lundi.", "Le week-end.", "Tous les jours.", "Le soir."], 2, "Ouvert tous les jours"),
  Q("RA00a", RA00, 2, "detail", ["REA_DETAIL"], "Où habite Julie ?", ["À Ottawa.", "À Montréal.", "À Paris.", "À Toronto."], 0, "J’habite à Ottawa avec mon chat."),
  Q("RA00b", RA00, 2, "numbers", ["REA_SCAN"], "Quel âge a Julie ?", ["20 ans.", "13 ans.", "30 ans.", "40 ans."], 2, "J’ai 30 ans."),
  Q("RA00c", RA00, 2, "detail", ["REA_DETAIL"], "Qu’est-ce que Julie aime ?", ["Le sport et la musique.", "Le café et le cinéma.", "Le thé et les livres.", "Les chiens."], 1, "J’aime le café et le cinéma."),
  Q("RA1a", RA1, 2, "numbers", ["REA_SCAN"], "À quelle heure ferme la piscine le samedi ?", ["À 17 h.", "À 20 h.", "À 9 h.", "À 7 h."], 0, "Samedi et dimanche : de 9 h à 17 h."),
  Q("RA1b", RA1, 2.5, "instructions", ["REA_DOCUMENTS", "REA_DETAIL"], "Qu’est-ce qui est obligatoire ?", ["Un maillot rouge.", "Le bonnet de bain.", "Une carte de membre.", "Des lunettes."], 1, "Le bonnet de bain est obligatoire."),
  Q("RA2a", RA2, 2.5, "gist", ["REA_SKIM"], "Pourquoi Camille écrit-elle ?", ["Pour inviter Priya à sa fête.", "Pour annuler un rendez-vous.", "Pour demander de l’argent.", "Pour parler du travail."], 0, "Je fais une petite fête chez moi"),
  Q("RA2b", RA2, 2.5, "detail", ["REA_DETAIL"], "Qu’est-ce que Priya peut apporter ?", ["Un gâteau.", "Une boisson.", "Des fleurs.", "Un livre."], 1, "Apporte une boisson si tu veux."),
  Q("RA3a", RA3, 3, "numbers", ["REA_SCAN"], "Combien coûte l’appartement ?", ["850 $ par mois.", "950 $ par mois.", "1 050 $ par mois.", "550 $ par mois."], 1, "950 $ par mois."),
  Q("RA3b", RA3, 3.5, "detail", ["REA_DOCUMENTS", "REA_DETAIL"], "Qu’est-ce qui n’est pas inclus ?", ["Le chauffage.", "L’électricité.", "La cuisine.", "Le parc."], 1, "Électricité non incluse."),
  Q("RA4a", RA4, 3.5, "gist", ["REA_DOCUMENTS", "REA_SKIM"], "Quand la bibliothèque est-elle fermée ?", ["Le lundi 2 septembre.", "Le mardi 3 septembre.", "Tous les lundis.", "Tout le mois de septembre."], 0, "La bibliothèque sera fermée le lundi 2 septembre"),
  Q("RA4b", RA4, 3.5, "instructions", ["REA_DOCUMENTS", "REA_DETAIL"], "Où peut-on rendre ses livres ?", ["Au bureau de poste.", "Dans la boîte à l’entrée.", "À l’école.", "Chez la bibliothécaire."], 1, "Vous pouvez rendre vos livres dans la boîte à l’entrée."),
  Q("R01a", R01, 4, "gist", ["REA_DOCUMENTS", "REA_SKIM"], "Que se passe-t-il le 12 mars ?", ["L’ascenseur sera fermé.", "On nettoie les tapis des corridors.", "Le concierge part en vacances.", "Les loyers augmentent."], 1, "Le nettoyage des tapis des corridors aura lieu le mercredi 12 mars"),
  Q("R01b", R01, 4.5, "instructions", ["REA_DOCUMENTS", "REA_DETAIL"], "Qu’est-ce qu’on demande aux locataires ?", ["De rester chez eux.", "D’appeler le concierge.", "De ne rien laisser devant leur porte.", "D’utiliser l’escalier."], 2, "merci de ne pas laisser vos chaussures ni vos sacs devant votre porte"),
  Q("R02a", R02, 4.5, "gist", ["REA_SKIM", "REA_TEXT_TYPE"], "Quel est le but de ce courriel ?", ["Annoncer une fête.", "Rappeler une formation obligatoire.", "Demander des congés.", "Présenter une nouvelle employée."], 1, "la formation sur la sécurité au travail est obligatoire"),
  Q("R02b", R02, 5, "numbers", ["REA_SCAN"], "Quelle est la date limite ?", ["Le 30 avril.", "Le 1er avril.", "Le 30 mai.", "Il n’y en a pas."], 0, "elle doit être terminée avant le 30 avril"),
  Q("R02c", R02, 5.5, "detail", ["REA_DETAIL"], "Comment noter le temps de formation ?", ["On ne le note pas.", "Par courriel à Karine.", "Avec un code dans la feuille de temps.", "Sur une feuille papier."], 2, "inscrivez-les dans votre feuille de temps sous le code FORM-01"),
  Q("R03a", R03, 5, "detail", ["REA_SCAN", "REA_DOCUMENTS"], "Que faut-il apporter à la première visite ?", ["Une carte de crédit.", "Une preuve d’adresse.", "Une lettre de recommandation.", "Un sac réutilisable."], 1, "présenter une preuve d’adresse lors de votre première visite"),
  Q("R03b", R03, 5.5, "inference", ["REA_SCAN", "REA_INFERENCE"], "Quel jour l’épicerie est-elle fermée ?", ["Le lundi.", "Le mardi.", "Le jeudi.", "Le samedi."], 0, "Ouvert du mardi au samedi"),
  Q("R03c", R03, 6, "inference", ["REA_INFERENCE"], "À qui s’adresse surtout cette épicerie ?", ["Aux touristes.", "Aux restaurants.", "Aux grandes familles seulement.", "Aux gens du quartier avec un petit budget."], 3, "Vous avez un budget serré ?"),
  Q("R04a", R04, 5.5, "numbers", ["REA_SCAN"], "Pendant quelle période les pneus d’hiver sont-ils obligatoires ?", ["D’octobre à avril.", "Du 1er décembre au 15 mars.", "Du 15 novembre au 1er avril.", "Seulement quand il neige."], 1, "obligatoires du 1er décembre au 15 mars"),
  Q("R04b", R04, 6.5, "inference", ["REA_INFERENCE", "REA_DETAIL"], "Pourquoi les spécialistes conseillent-ils de les installer plus tôt ?", ["Pour éviter l’attente au garage.", "Parce que la loi va changer.", "Parce que les pneus d’été sont moins efficaces au froid.", "Parce qu’il neige dès octobre."], 2, "le caoutchouc des pneus d’été durcit et adhère moins bien"),
  Q("R04c", R04, 6.5, "vocab", ["REA_VOCAB_CONTEXT"], "Dans le texte, « s’exposent à » signifie…", ["risquent", "évitent", "paient toujours", "montrent"], 0, "s’exposent à une amende"),
  Q("R05a", R05, 6, "attitude", ["REA_OPINION"], "Quelle est l’opinion de Nadia sur la piste cyclable ?", ["Plutôt positive.", "Très négative.", "Indifférente.", "Elle veut la déplacer."], 0, "la boutique où je travaille n’a jamais eu autant de clients"),
  Q("R05b", R05, 7, "argument", ["REA_ARGUMENT"], "Quel argument utilise-t-elle ?", ["Une étude scientifique.", "L’avis du maire.", "Son expérience personnelle au travail.", "Le prix de l’essence."], 2, "la boutique où je travaille"),
  Q("R05c", R05, 7, "inference", ["REA_INFERENCE", "REA_ARGUMENT"], "Que propose-t-elle à la fin ?", ["Fermer la piste.", "Attendre un an avant de juger.", "Ajouter des stationnements.", "Organiser une manifestation."], 1, "donnons-nous au moins une année complète"),
  Q("R06a", R06, 6.5, "numbers", ["REA_SCAN", "REA_DOCUMENTS"], "Quel est le montant maximal remboursé ?", ["50 $.", "1 990 $.", "3 000 $.", "Tous les coûts."], 2, "pour un maximum de 3 000 $"),
  Q("R06b", R06, 7.5, "inference", ["REA_INFERENCE", "REA_DOCUMENTS"], "Martin a fini ses travaux le mois dernier et veut maintenant faire une demande. Que va-t-il se passer ?", ["Il recevra 50 %.", "Sa demande sera refusée.", "Il doit attendre 90 jours.", "Il doit changer d’entrepreneur."], 1, "aucune demande ne sera acceptée une fois les travaux commencés"),
  Q("R06c", R06, 7, "detail", ["REA_DETAIL"], "Quelle condition est obligatoire ?", ["Habiter la maison.", "Avoir une maison neuve.", "Faire les travaux soi-même.", "Habiter en ville depuis 1990."], 0, "le propriétaire doit habiter la maison"),
  Q("R07a", R07, 7, "gist", ["REA_SKIM", "REA_LONG"], "Quelle est l’idée principale du texte ?", ["Le télétravail est interdit.", "Le retour au bureau oppose dirigeants et employés.", "Tous les employés veulent revenir.", "Les entreprises ferment leurs bureaux."], 1, "le retour au bureau divise"),
  Q("R07b", R07, 7.5, "detail", ["REA_DETAIL", "REA_ARGUMENT"], "Quel argument avancent les dirigeants ?", ["Les économies d’énergie.", "Le prix des loyers.", "La collaboration et la culture d’entreprise.", "La sécurité informatique."], 2, "Les dirigeants invoquent la collaboration et la culture d’entreprise"),
  Q("R07c", R07, 8, "reference", ["REA_REFERENCE"], "Dans « Les employés, eux, mettent en avant… », le mot « eux » sert à…", ["opposer le point de vue des employés à celui des dirigeants.", "désigner les experts.", "remplacer le mot « déplacements ».", "parler des familles."], 0, "Les employés, eux, mettent en avant"),
  Q("R08a", R08, 7.5, "attitude", ["REA_OPINION", "REA_ARGUMENT"], "Que pense l’auteur de l’obligation des cours ?", ["C’est la meilleure solution.", "Elle devrait être plus stricte.", "Il n’a pas d’opinion.", "Elle ne suffit pas à créer la motivation."], 3, "l’obligation ne garantit pas la motivation"),
  Q("R08b", R08, 8.5, "argument", ["REA_ARGUMENT"], "Que propose l’auteur ?", ["Supprimer les cours.", "Multiplier les occasions réelles d’utiliser le français.", "Imposer des examens.", "Réserver les cours aux enfants."], 1, "il vaudrait mieux multiplier ces occasions"),
  Q("R08c", R08, 8.5, "inference", ["REA_INFERENCE"], "Pourquoi l’auteur mentionne-t-il « ceux qui travaillent le soir » ?", ["Pour critiquer ces travailleurs.", "Pour dire qu’ils parlent mieux.", "Pour montrer que l’accès doit s’adapter aux horaires.", "Pour proposer des cours obligatoires le soir."], 2, "les rendre accessibles à ceux qui travaillent le soir"),
  Q("R09a", R09, 8, "detail", ["REA_DETAIL", "REA_LONG"], "Qu’est-ce qui change à la puberté, selon le texte ?", ["La mélatonine est sécrétée plus tard.", "Les adolescents dorment moins longtemps.", "Les écoles commencent plus tôt.", "Les résultats scolaires baissent."], 0, "la mélatonine, l’hormone qui favorise l’endormissement, est sécrétée plus tard"),
  Q("R09b", R09, 9, "inference", ["REA_INFERENCE", "REA_ARGUMENT"], "Quelle idée reçue le texte remet-il en question ?", ["Les écoles sont trop strictes.", "Les adolescents se couchent tard par paresse.", "La mélatonine est dangereuse.", "Le sommeil n’a pas d’effet sur l’école."], 1, "n’est pas forcément paresseux ou indiscipliné"),
  Q("R09c", R09, 9, "vocab", ["REA_VOCAB_CONTEXT"], "« L’assiduité » est le plus proche de…", ["l’intelligence", "la fatigue", "la présence régulière", "la discipline sévère"], 2, "une meilleure assiduité"),
  Q("R10a", R10, 8.5, "argument", ["REA_ARGUMENT", "REA_OPINION"], "Selon l’auteur, la question de départ est…", ["mal posée.", "très originale.", "impossible à étudier.", "déjà réglée."], 0, "la question est sans doute mal formulée"),
  Q("R10b", R10, 9.5, "inference", ["REA_INFERENCE"], "Pour quel texte un traducteur humain est-il le plus nécessaire ?", ["Un menu simple.", "Un contrat juridique.", "Une liste d’épicerie.", "Un court message entre amis."], 1, "dès qu’un texte engage une responsabilité juridique"),
  Q("R10c", R10, 9.5, "detail", ["REA_DETAIL", "REA_LONG"], "Comment le métier évolue-t-il selon l’auteur ?", ["Il disparaît rapidement.", "Il devient plus répétitif.", "Il se limite aux textes simples.", "Il se déplace vers des tâches plus expertes."], 3, "il se déplace vers la révision, l’adaptation et le conseil"),
  Q("R11a", R11, 9, "detail", ["REA_DETAIL"], "Selon le texte, quel est l’obstacle principal de l’hiver ?", ["Le froid.", "L’obscurité.", "La neige.", "Le coût du chauffage."], 1, "l’obstacle principal n’est pas la température, mais l’obscurité"),
  Q("R11b", R11, 10, "inference", ["REA_INFERENCE", "REA_ARGUMENT"], "Pourquoi l’auteur parle-t-il de paradoxe ?", ["Parce que sortir dans le froid aide à mieux vivre l’hiver.", "Parce que l’hiver est court.", "Parce que le poète a tort sur tout.", "Parce qu’il fait plus chaud la nuit."], 0, "ce sont les activités extérieures"),
  Q("R11c", R11, 10, "vocab", ["REA_VOCAB_CONTEXT"], "« Se calfeutrer chez soi » signifie ici…", ["inviter des amis.", "déménager.", "s’enfermer bien au chaud chez soi.", "faire le ménage."], 2, "Se calfeutrer chez soi"),
  Q("R12a", R12, 9.5, "argument", ["REA_ARGUMENT", "REA_LONG"], "Que reproche l’auteur à l’indicateur de l’emploi ?", ["Il est inutile.", "Il cache des situations comme le déclassement.", "Il est trop difficile à calculer.", "Il favorise les ingénieurs."], 1, "il masque des réalités plus subtiles"),
  Q("R12b", R12, 10, "vocab", ["REA_VOCAB_CONTEXT"], "« À l’aune de » signifie…", ["contre", "malgré", "avant", "en se servant comme mesure de"], 3, "à l’aune d’un seul critère"),
  Q("R12c", R12, 10.5, "inference", ["REA_INFERENCE", "REA_REFERENCE"], "Pourquoi le mot « intégré » est-il entre guillemets ?", ["Pour marquer une réserve sur ce mot dans ce cas.", "Pour citer le ministre.", "Parce que c’est un mot anglais.", "Pour le mettre en valeur positivement."], 0, "« intégré »"),
];

export const SEED_STIMULI: Stimulus[] = [...LISTENING_STIMULI, ...READING_STIMULI];
export const SEED_MCQ: McqItem[] = [...LISTENING_ITEMS, ...READING_ITEMS];

export const ACCENT_LADDER: { accent: ListenAccent | "mix"; en: string; fr: string; flag: string }[] = [
  { accent: "qc", en: "Québec", fr: "Québec", flag: "QC" },
  { accent: "acadian", en: "Acadie", fr: "Acadie", flag: "AC" },
  { accent: "west_africa", en: "West Africa", fr: "Afrique de l’Ouest", flag: "AO" },
  { accent: "mix", en: "Mix + France", fr: "Mélange + France", flag: "MX" },
];

export const ACCENT_LABEL: Record<ListenAccent | "mix", { en: string; fr: string }> = {
  qc: { en: "Québec", fr: "Québec" },
  acadian: { en: "Acadian", fr: "Acadien" },
  on: { en: "Franco-Ontarian", fr: "Franco-ontarien" },
  west_africa: { en: "West African", fr: "Ouest-africain" },
  fr_eu: { en: "France", fr: "France" },
  mix: { en: "Mixed", fr: "Mélange" },
};

export const QTYPE_LABEL: Record<McqQType, { en: string; fr: string }> = {
  gist: { en: "Main idea", fr: "Idée générale" },
  detail: { en: "Detail", fr: "Détail" },
  numbers: { en: "Numbers & dates", fr: "Nombres et dates" },
  inference: { en: "Inference", fr: "Inférence" },
  attitude: { en: "Attitude & opinion", fr: "Attitude et opinion" },
  vocab: { en: "Words in context", fr: "Mots en contexte" },
  reference: { en: "Reference words", fr: "Mots de référence" },
  instructions: { en: "Instructions", fr: "Consignes" },
  argument: { en: "Argument", fr: "Argumentation" },
};

export function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}
