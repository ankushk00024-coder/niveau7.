/**
 * Original learner-style texts used to demo the gold-set workflow (examiner marking, evals).
 * Written for this project; any resemblance to real candidates is coincidental.
 */
export const GOLD_SEED: { id: string; blueprint_id: string; l1: string; prompt_fr: string; text: string; marks: { examiner: string; overall: number }[] }[] = [
  {
    id: "gs-01",
    blueprint_id: "TCF_EE_T1",
    l1: "hi",
    prompt_fr: "Écrivez un message à un ami pour lui décrire votre nouveau logement et votre quartier.",
    text: "Salut Karim,\n\nJe suis dans mon nouveau appartement depuis une semaine. Il est petit mais tres lumineux et il y a un grand fenêtre dans le salon. Le quartier est calme et il y a beaucoup des magasins près de chez moi. J'ai allé au parc hier et c'est vraiment beau. Tu veux venir samedi ? On peut manger ensemble.\n\nÀ bientôt,\nRavi",
    marks: [{ examiner: "ex-b", overall: 5 }],
  },
  {
    id: "gs-02",
    blueprint_id: "TCF_EE_T2",
    l1: "tl",
    prompt_fr: "Racontez une expérience de bénévolat dans un article pour le bulletin de votre quartier.",
    text: "L’été dernier, j’ai fait du bénévolat dans une banque alimentaire de Winnipeg. Au début, je trouvais le travail répétitif : nous triions des boîtes pendant des heures. Cependant, un samedi, une famille récemment arrivée au Canada est venue chercher de l’aide. La mère m’a remerciée en tagalog, ma langue maternelle, et nous avons discuté longtemps.\n\nCe moment m’a fait comprendre que ce travail avait un vrai sens. Par conséquent, je continue d’y aller deux fois par mois. Je conseille à tout le monde de donner un peu de temps, car on reçoit beaucoup en retour.",
    marks: [
      { examiner: "ex-b", overall: 8 },
      { examiner: "ex-c", overall: 7 },
    ],
  },
  {
    id: "gs-03",
    blueprint_id: "TEF_EE_B",
    l1: "pa",
    prompt_fr: "« Le télétravail devrait devenir la norme pour tous les emplois de bureau. » Donnez votre opinion.",
    text: "Madame, Monsieur,\n\nJe pense que le télétravail est une bon idée pour beaucoup de personnes. Premièrement, on économise du temps parce que on ne prend pas le bus. Deuxièmement, c'est moins cher pour les employés. Mais il y a aussi des problèmes. Les gens est souvent seuls à la maison et c'est pas bon pour la santé mentale. Il faut que les entreprises fait des réunions au bureau une fois par semaine.\n\nEn conclusion, je suis pour le télétravail mais pas tous les jours.\n\nCordialement,\nHarpreet",
    marks: [
      { examiner: "ex-b", overall: 6 },
      { examiner: "ex-c", overall: 6 },
    ],
  },
  {
    id: "gs-04",
    blueprint_id: "TEF_EE_B",
    l1: "es",
    prompt_fr: "« Les voitures devraient être interdites au centre-ville des grandes villes canadiennes. » Donnez votre opinion.",
    text: "Madame, Monsieur,\n\nC’est avec intérêt que j’ai lu votre article sur l’interdiction des voitures au centre-ville. Bien que cette mesure puisse sembler radicale, je suis convaincue qu’elle serait bénéfique.\n\nD’une part, la qualité de l’air s’améliorerait nettement ; en effet, plusieurs villes européennes ont observé une baisse importante de la pollution après des mesures semblables. D’autre part, les rues libérées pourraient accueillir des terrasses, des pistes cyclables et des espaces verts.\n\nCertes, les commerçants craignent de perdre des clients. Toutefois, des études montrent que les piétons fréquentent davantage les commerces de proximité. Il faudrait néanmoins que les transports en commun soient renforcés avant toute interdiction.\n\nEn conclusion, une transition progressive me semble la meilleure solution.\n\nVeuillez agréer, Madame, Monsieur, mes salutations distinguées.",
    marks: [
      { examiner: "ex-b", overall: 9 },
      { examiner: "ex-c", overall: 9 },
    ],
  },
  {
    id: "gs-05",
    blueprint_id: "TCF_EE_T3",
    l1: "zh",
    prompt_fr: "Résumez deux opinions sur les devoirs à la maison, puis donnez votre avis.",
    text: "Le premier document dit que les devoirs sont importants pour réussir à l'école. Le deuxième document dit que les devoirs donnent du stress aux élèves. Je pense que les deux ont raison. Les devoirs aident à pratiquer mais si il y a trop de devoirs les enfants sont fatigués. À mon avis il faut donner peu de devoirs, par exemple trente minutes par jour. Comme ça les élèves peuvent pratiquer et aussi jouer et faire du sport.",
    // examiners disagree by 2 levels → needs adjudication (demo of the workflow)
    marks: [
      { examiner: "ex-b", overall: 6 },
      { examiner: "ex-c", overall: 8 },
    ],
  },
  {
    id: "gs-06",
    blueprint_id: "TEF_EE_A",
    l1: "ar",
    prompt_fr: "Rédigez la suite de l’article : corvée de nettoyage au parc, une découverte inattendue.",
    text: "Sous un tas de feuilles, un bénévole a trouvé une vieille valise en cuir. À l’intérieur, il y avait des lettres datant des années 1950 et une photo de mariage. Les organisateurs ont immédiatement contacté la Société d’histoire locale, qui a identifié le couple : ils avaient habité une maison voisine du parc pendant plus de quarante ans.\n\nLa petite-fille du couple, jointe par téléphone, était très émue. Elle a expliqué que la valise avait disparu lors d’un déménagement. Les lettres seront exposées à la bibliothèque municipale le mois prochain.",
    marks: [{ examiner: "ex-c", overall: 8 }],
  },
  {
    id: "gs-07",
    blueprint_id: "TCF_EE_T1",
    l1: "fa",
    prompt_fr: "Écrivez à votre responsable pour l’informer de votre absence à une réunion.",
    text: "Bonjour Madame Tremblay,\n\nJe ne pourrai pas venir à la réunion de demain matin parce que j'ai un rendez-vous médical. Je suis désolé. Je peux vous envoyer mes notes sur le projet ce soir. Si vous voulez, on peut parler jeudi après-midi.\n\nMerci de votre compréhension,\nDariush",
    marks: [],
  },
  {
    id: "gs-08",
    blueprint_id: "TCF_EE_T2",
    l1: "ur",
    prompt_fr: "Racontez un festival auquel vous avez assisté et donnez vos impressions.",
    text: "Le mois dernier je suis allé au festival de jazz a Montréal avec mes amis. Il y avait beaucoup de monde et la musique était super. On a mangé des poutines et on a dansé dans la rue. Mais le problème c'est que il faisait très chaud et il y avait pas assez d'eau gratuite. Je réalise que les festivals sont très importants pour la ville parce que ça donne de l'énergie. Je veux retourner l'année prochaine.",
    marks: [],
  },
];
