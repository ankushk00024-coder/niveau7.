/**
 * Duel prompts (one per week of a 4-week season, same prompt for everyone in a league) and SAMPLE
 * answers used as preview opponents. All texts are original, written for this project.
 */
import type { DuelPrompt } from "@/lib/types";

export const DUEL_PROMPTS: Omit<DuelPrompt, "week_index">[] = [
  {
    id: "dp-1",
    title_fr: "Le vélo d’hiver",
    title_en: "Winter cycling",
    prompt_fr: "Votre ville veut garder les pistes cyclables ouvertes tout l’hiver, ce qui coûte cher. Convainquez un collègue sceptique que c’est (ou n’est pas) une bonne idée.",
    prompt_en: "Your city wants to keep bike lanes open all winter, which is expensive. Convince a sceptical colleague that it is (or isn’t) a good idea.",
    speak_sec: 120,
  },
  {
    id: "dp-2",
    title_fr: "Quatre jours par semaine",
    title_en: "The four-day week",
    prompt_fr: "Votre employeur propose la semaine de quatre jours, avec des journées plus longues. Persuadez votre équipe de voter pour ou contre.",
    prompt_en: "Your employer offers a four-day week with longer days. Persuade your team to vote for or against it.",
    speak_sec: 120,
  },
  {
    id: "dp-3",
    title_fr: "Le jardin communautaire",
    title_en: "The community garden",
    prompt_fr: "Un terrain vide près de chez vous pourrait devenir un jardin communautaire ou un stationnement. Défendez votre choix devant le conseil de quartier.",
    prompt_en: "An empty lot near you could become a community garden or a car park. Defend your choice in front of the neighbourhood council.",
    speak_sec: 120,
  },
  {
    id: "dp-4",
    title_fr: "Les écrans à l’école",
    title_en: "Screens at school",
    prompt_fr: "L’école de votre quartier veut interdire les téléphones toute la journée. Convainquez un parent d’élève de soutenir (ou non) cette règle.",
    prompt_en: "Your local school wants to ban phones all day. Convince a parent to support (or oppose) the rule.",
    speak_sec: 120,
  },
];

/** Sample answers per prompt at different levels (labelled “sample learner” in the UI). */
export const DUEL_SAMPLES: Record<string, { alias: string; text: string }[]> = {
  "dp-1": [
    { alias: "Nour", text: "Écoute, je comprends que ça coûte cher, mais pense à tous les gens qui n’ont pas de voiture. Si les pistes restent ouvertes, ils peuvent aller au travail sans attendre l’autobus dans le froid. En plus, à Montréal, l’expérience a montré que le nombre de cyclistes en hiver augmente chaque année. Donc, à mon avis, c’est un investissement qui profite à toute la ville, pas seulement aux sportifs." },
    { alias: "Diego", text: "Moi je pense que c’est pas une bonne idée. Le hiver est très long et il y a beaucoup de neige. Les gens ne vont pas prendre le vélo quand il fait moins vingt. C’est mieux de mettre l’argent dans les autobus parce que tout le monde peut les utiliser. Voilà mon opinion." },
    { alias: "Anaïs", text: "Franchement, je te comprends : déneiger des pistes que peu de gens utilisent, ça peut sembler absurde. Pourtant, c’est justement parce qu’elles ne sont pas entretenues que les gens n’osent pas rouler. Une piste dégagée attire de nouveaux cyclistes, ce qui réduit la circulation et la pollution. Bref, ce n’est pas une dépense, c’est un pari sur l’avenir — et les villes nordiques l’ont déjà gagné." },
    { alias: "Arjun", text: "Je suis pour. Le vélo est bon pour la santé et pour environnement. Mais il faut que la ville nettoie bien les pistes, sinon c’est dangereux. Peut-être on peut ouvrir seulement les pistes principales pour coûter moins cher." },
  ],
  "dp-2": [
    { alias: "Nour", text: "Chers collègues, je vous invite à voter pour la semaine de quatre jours. Bien sûr, les journées seront plus longues, mais nous gagnerons un jour entier pour nos familles et nos rendez-vous. Plusieurs études montrent aussi que les équipes sont plus concentrées et moins absentes. Si ça ne marche pas, on pourra toujours revenir en arrière après un essai de six mois." },
    { alias: "Diego", text: "Je suis contre parce que dix heures de travail c’est trop fatigant. À la fin de la journée on fait des erreurs. Aussi pour les parents c’est difficile avec la garderie qui ferme à six heures. Je préfère cinq jours normals." },
    { alias: "Anaïs", text: "Avant de voter, posons-nous une question simple : qu’est-ce qui compte le plus pour nous, le nombre d’heures ou la qualité de notre travail ? Avec quatre jours, nous aurions un vrai temps de récupération, ce qui réduit l’épuisement. Certes, il faudra réorganiser les réunions, mais c’est un petit prix pour une meilleure qualité de vie. Je vous propose donc de voter pour, avec un bilan dans trois mois." },
    { alias: "Arjun", text: "Je pense que c’est une bonne idée. On a plus de temps libre. Mais les clients ont besoin de nous le vendredi, alors il faut faire un horaire. Je vote pour si on fait des équipes." },
  ],
  "dp-3": [
    { alias: "Nour", text: "Mesdames et messieurs, je défends le jardin communautaire. Un stationnement servirait surtout aux voitures, alors qu’un jardin rassemble les voisins de tous âges. Les familles pourraient cultiver leurs légumes, les aînés partager leur expérience, et les enfants apprendre d’où vient la nourriture. De plus, un espace vert aide à rafraîchir le quartier pendant les canicules." },
    { alias: "Diego", text: "Je choisis le stationnement. Dans notre rue il y a pas de place pour se garer et les gens tournent longtemps. Le jardin c’est joli mais seulement en été. Le stationnement c’est utile toute l’année." },
    { alias: "Anaïs", text: "Je sais que le manque de stationnement exaspère beaucoup d’entre vous, et je ne le nie pas. Mais un stationnement de plus, c’est aussi plus de voitures qui viennent chercher une place. Le jardin, lui, crée quelque chose qui n’existe pas encore ici : un lieu de rencontre. Je propose donc le jardin, accompagné d’une demande à la ville pour des vignettes de stationnement réservées aux résidents." },
    { alias: "Arjun", text: "Pour moi le jardin est mieux. C’est bon pour la nature et pour les voisins. On peut faire des activités ensemble. Le stationnement est moche et il fait plus de pollution." },
  ],
  "dp-4": [
    { alias: "Nour", text: "Madame, je comprends votre inquiétude : vous voulez pouvoir joindre votre enfant. Mais l’école reste joignable par téléphone en cas d’urgence. Sans téléphone, les élèves se parlent davantage pendant les pauses et se concentrent mieux en classe. Plusieurs écoles qui ont essayé ont vu moins de conflits sur les réseaux sociaux. Je vous encourage donc à soutenir cette règle." },
    { alias: "Diego", text: "Je pense que interdire toute la journée c’est trop. Les enfants ont besoin du téléphone pour le transport et pour appeler les parents. Peut-être interdire en classe seulement. C’est plus logique." },
    { alias: "Anaïs", text: "Vous avez raison de vous méfier des interdictions totales ; elles sont souvent contournées. Cependant, celle-ci répond à un vrai problème : l’attention des élèves. Ce que je propose, c’est de la soutenir à condition que l’école prévoie une solution simple pour les urgences, par exemple un téléphone au secrétariat. Ainsi, on protège à la fois la concentration des enfants et la tranquillité des parents." },
    { alias: "Arjun", text: "Je suis d’accord avec la règle. Les élèves regardent trop le téléphone et ils écoutent pas le professeur. Après l’école ils peuvent utiliser le téléphone. C’est bien pour apprendre." },
  ],
};
