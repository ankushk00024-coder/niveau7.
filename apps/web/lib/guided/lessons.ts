/**
 * Guided Speaking lessons (practise before the AI examiner). The same screens play every lesson from this data: listen to the
 * model voice, repeat it, sentence by sentence, then say the whole paragraph with your own details.
 *
 * - Lessons open one by one: finishing a lesson opens the next (`isOpen`). A finished lesson always stays open.
 * - Ids are stable: they name the completion records, so never reuse or rename one.
 * - The paragraph is made only of sentences the learner has just practised (`say` = their numbers, from 1).
 * - Sentences avoid words that change with the speaker's gender, so everyone can say them as they are.
 * - The model voice is the examiner's set of recordings (`guidedClips` in lib/ai/tts-clips.ts), one per sentence.
 */
import type { Bi } from "@/lib/i18n";
import type { Deck } from "@/lib/vocab/content";

export type GuidedLevel = "A1" | "A2" | "B1";
export type GuidedStep = { id: string; fr: string; en: string };
export type GuidedLesson = {
  id: string;
  order: number;
  level: GuidedLevel;
  emoji: string;
  color: Deck["color"];
  /** the model voice */
  voice: "f" | "m";
  title: Bi;
  line: Bi;
  steps: GuidedStep[];
  paragraph: { fr: string; en: string; prompt: Bi };
};

type Raw = Omit<GuidedLesson, "order" | "voice" | "steps" | "paragraph"> & { steps: [fr: string, en: string][]; say: number[]; prompt: Bi };

const RAW: Raw[] = [
  {
    id: "introduction", level: "A1", emoji: "👋", color: "green",
    title: { en: "Introduction", fr: "Se présenter" },
    line: { en: "Say who you are and what you like.", fr: "Dites qui vous êtes et ce que vous aimez." },
    steps: [
      ["Bonjour !", "Hello!"],
      ["Je m’appelle Alex.", "My name is Alex."],
      ["J’ai vingt-trois ans.", "I’m 23 years old."],
      ["J’habite à Toronto.", "I live in Toronto."],
      ["Je parle anglais.", "I speak English."],
      ["J’apprends le français.", "I’m learning French."],
      ["J’aime la musique.", "I like music."],
      ["Pendant mon temps libre, je lis.", "In my free time, I read."],
      ["J’étudie à l’université.", "I study at university."],
      ["Merci et à bientôt !", "Thanks, and see you soon!"],
    ],
    say: [1, 2, 3, 4, 5, 6, 7, 10],
    prompt: { en: "Introduce yourself with your own name, age, city and interests.", fr: "Présentez-vous avec votre nom, votre âge, votre ville et ce que vous aimez." },
  },
  {
    id: "buying-a-coffee", level: "A1", emoji: "☕", color: "gold",
    title: { en: "Buying a coffee", fr: "Acheter un café" },
    line: { en: "Order a drink and pay for it.", fr: "Commander une boisson et payer." },
    steps: [
      ["Bonjour !", "Hello!"],
      ["Je voudrais un café, s’il vous plaît.", "I’d like a coffee, please."],
      ["Avec du lait, s’il vous plaît.", "With milk, please."],
      ["Sans sucre, merci.", "No sugar, thanks."],
      ["Je prends aussi un croissant.", "I’ll also have a croissant."],
      ["C’est pour emporter.", "It’s to go."],
      ["Ça fait combien ?", "How much is it?"],
      ["Je paie par carte.", "I’m paying by card."],
      ["Voici ma carte.", "Here’s my card."],
      ["Merci, bonne journée !", "Thanks, have a good day!"],
    ],
    say: [1, 2, 3, 5, 6, 8, 10],
    prompt: { en: "Order your own favourite drink and snack.", fr: "Commandez votre boisson et votre collation préférées." },
  },
  {
    id: "my-family", level: "A1", emoji: "👨‍👩‍👧", color: "red",
    title: { en: "My family", fr: "Ma famille" },
    line: { en: "Talk about the people close to you.", fr: "Parlez de vos proches." },
    steps: [
      ["Voici ma famille.", "This is my family."],
      ["Nous sommes cinq.", "There are five of us."],
      ["J’ai un frère et une sœur.", "I have a brother and a sister."],
      ["Mon frère s’appelle Daniel.", "My brother’s name is Daniel."],
      ["Il a dix-huit ans.", "He is 18 years old."],
      ["Ma sœur habite à Montréal.", "My sister lives in Montréal."],
      ["Elle travaille dans un hôpital.", "She works in a hospital."],
      ["Mes parents aiment cuisiner.", "My parents like to cook."],
      ["Le dimanche, nous mangeons ensemble.", "On Sundays, we eat together."],
      ["J’aime beaucoup ma famille.", "I love my family very much."],
    ],
    say: [1, 2, 3, 6, 7, 8, 9, 10],
    prompt: { en: "Describe your own family: how many you are, who they are and what they do.", fr: "Décrivez votre famille : combien vous êtes, qui ils sont et ce qu’ils font." },
  },
  {
    id: "my-day", level: "A1", emoji: "⏰", color: "blue",
    title: { en: "My day", fr: "Ma journée" },
    line: { en: "Say what you do from morning to night.", fr: "Dites ce que vous faites du matin au soir." },
    steps: [
      ["Je me lève à sept heures.", "I get up at seven."],
      ["Je prends une douche.", "I take a shower."],
      ["Je mange à la maison.", "I eat at home."],
      ["Je pars à huit heures.", "I leave at eight."],
      ["Je prends l’autobus.", "I take the bus."],
      ["Je travaille jusqu’à cinq heures.", "I work until five."],
      ["Le soir, je prépare le repas.", "In the evening, I make dinner."],
      ["Après, j’étudie le français.", "Then I study French."],
      ["Je regarde parfois une série.", "Sometimes I watch a show."],
      ["Je me couche à onze heures.", "I go to bed at eleven."],
    ],
    say: [1, 3, 4, 5, 6, 7, 8, 10],
    prompt: { en: "Tell us about your own day, with your own times.", fr: "Racontez votre journée, avec vos propres heures." },
  },
  {
    id: "grocery-store", level: "A1", emoji: "🛒", color: "teal",
    title: { en: "At the grocery store", fr: "À l’épicerie" },
    line: { en: "Find what you need and ask the price.", fr: "Trouvez ce qu’il vous faut et demandez le prix." },
    steps: [
      ["Bonjour, je cherche le lait.", "Hello, I’m looking for the milk."],
      ["C’est au fond du magasin ?", "Is it at the back of the store?"],
      ["Je voudrais six pommes.", "I’d like six apples."],
      ["Avez-vous du pain frais ?", "Do you have fresh bread?"],
      ["Combien coûte ce fromage ?", "How much is this cheese?"],
      ["C’est un peu cher.", "It’s a bit expensive."],
      ["Je vais prendre celui-ci.", "I’ll take this one."],
      ["Avez-vous un sac, s’il vous plaît ?", "Do you have a bag, please?"],
      ["Je peux payer ici ?", "Can I pay here?"],
      ["Merci pour votre aide.", "Thank you for your help."],
    ],
    say: [1, 3, 4, 5, 8, 10],
    prompt: { en: "Ask for the things you usually buy.", fr: "Demandez ce que vous achetez d’habitude." },
  },
  {
    id: "my-home", level: "A1", emoji: "🏠", color: "plum",
    title: { en: "My home", fr: "Mon logement" },
    line: { en: "Describe where you live.", fr: "Décrivez l’endroit où vous habitez." },
    steps: [
      ["J’habite dans un appartement.", "I live in an apartment."],
      ["Il est au deuxième étage.", "It’s on the second floor."],
      ["Il y a deux chambres.", "There are two bedrooms."],
      ["La cuisine est petite.", "The kitchen is small."],
      ["Le salon est très lumineux.", "The living room is very bright."],
      ["J’ai une table et quatre chaises.", "I have a table and four chairs."],
      ["Mon quartier est calme.", "My neighbourhood is quiet."],
      ["Il y a un parc tout près.", "There’s a park close by."],
      ["L’arrêt d’autobus est devant l’immeuble.", "The bus stop is in front of the building."],
      ["Je me sens bien chez moi.", "I feel good at home."],
    ],
    say: [1, 2, 3, 4, 5, 7, 8, 10],
    prompt: { en: "Describe your own home and neighbourhood.", fr: "Décrivez votre logement et votre quartier." },
  },
  {
    id: "taking-the-bus", level: "A1", emoji: "🚌", color: "navy",
    title: { en: "Taking the bus", fr: "Prendre l’autobus" },
    line: { en: "Buy a ticket and find your stop.", fr: "Achetez un billet et trouvez votre arrêt." },
    steps: [
      ["Bonjour, je vais au centre-ville.", "Hello, I’m going downtown."],
      ["Quel autobus est-ce que je prends ?", "Which bus do I take?"],
      ["Un billet, s’il vous plaît.", "One ticket, please."],
      ["À quelle heure part le prochain autobus ?", "What time does the next bus leave?"],
      ["Il a dix minutes de retard.", "It’s ten minutes late."],
      ["Cette place est libre ?", "Is this seat free?"],
      ["Je descends au prochain arrêt.", "I’m getting off at the next stop."],
      ["Où est la station de métro ?", "Where is the metro station?"],
      ["Je change de ligne ici.", "I change lines here."],
      ["Merci, bonne soirée !", "Thanks, have a good evening!"],
    ],
    say: [1, 2, 3, 4, 8, 10],
    prompt: { en: "Ask how to get to a place you really go to.", fr: "Demandez comment aller à un endroit que vous connaissez." },
  },
  {
    id: "going-to-the-zoo", level: "A1", emoji: "🦁", color: "gold",
    title: { en: "Going to the zoo", fr: "Aller au zoo" },
    line: { en: "Talk about a fun day out.", fr: "Parlez d’une belle sortie." },
    steps: [
      ["Aujourd’hui, nous allons au zoo.", "Today, we’re going to the zoo."],
      ["Deux billets, s’il vous plaît.", "Two tickets, please."],
      ["Où sont les lions ?", "Where are the lions?"],
      ["Regarde, un éléphant !", "Look, an elephant!"],
      ["Il est énorme !", "It’s huge!"],
      ["Les singes sont très drôles.", "The monkeys are very funny."],
      ["J’aime les ours blancs.", "I like the polar bears."],
      ["Est-ce qu’on peut prendre une photo ?", "Can we take a photo?"],
      ["On fait une pause et on mange.", "We take a break and eat."],
      ["C’est une belle journée !", "It’s a beautiful day!"],
    ],
    say: [1, 4, 5, 6, 7, 9, 10],
    prompt: { en: "Talk about a day out you enjoyed: where you are and what you see.", fr: "Parlez d’une sortie que vous aimez : où vous êtes et ce que vous voyez." },
  },
  {
    id: "asking-directions", level: "A2", emoji: "🗺️", color: "green",
    title: { en: "Asking for directions", fr: "Demander son chemin" },
    line: { en: "Find your way in a new city.", fr: "Trouvez votre chemin dans une nouvelle ville." },
    steps: [
      ["Excusez-moi, je cherche la gare.", "Excuse me, I’m looking for the train station."],
      ["Est-ce que c’est loin d’ici ?", "Is it far from here?"],
      ["Je peux y aller à pied ?", "Can I walk there?"],
      ["Je dois tourner à gauche ?", "Do I have to turn left?"],
      ["Ensuite, je continue tout droit ?", "Then do I keep going straight?"],
      ["C’est à côté de la banque ?", "Is it next to the bank?"],
      ["Combien de temps faut-il ?", "How long does it take?"],
      ["Pouvez-vous me montrer sur la carte ?", "Can you show me on the map?"],
      ["D’accord, j’ai compris.", "Okay, I understand."],
      ["Merci beaucoup, bonne journée !", "Thank you very much, have a good day!"],
    ],
    say: [1, 2, 3, 7, 8, 9, 10],
    prompt: { en: "Ask the way to a place in your own city.", fr: "Demandez le chemin vers un endroit de votre ville." },
  },
  {
    id: "at-the-restaurant", level: "A2", emoji: "🍽️", color: "red",
    title: { en: "At the restaurant", fr: "Au restaurant" },
    line: { en: "Get a table, order and ask for the bill.", fr: "Demandez une table, commandez et payez." },
    steps: [
      ["Bonsoir, une table pour deux, s’il vous plaît.", "Good evening, a table for two, please."],
      ["Est-ce qu’on peut s’asseoir près de la fenêtre ?", "Can we sit near the window?"],
      ["Qu’est-ce que vous nous conseillez ?", "What do you recommend?"],
      ["Je vais prendre la soupe du jour.", "I’ll have the soup of the day."],
      ["Ensuite, je voudrais le poisson.", "Then I’d like the fish."],
      ["Je suis allergique aux noix.", "I’m allergic to nuts."],
      ["On peut avoir de l’eau, s’il vous plaît ?", "Could we have some water, please?"],
      ["C’était délicieux, merci.", "It was delicious, thank you."],
      ["Est-ce que le service est compris ?", "Is the tip included?"],
      ["L’addition, s’il vous plaît.", "The bill, please."],
    ],
    say: [1, 2, 4, 5, 6, 8, 10],
    prompt: { en: "Order the meal you would really choose.", fr: "Commandez le repas que vous choisiriez vraiment." },
  },
  {
    id: "seeing-a-doctor", level: "A2", emoji: "🩺", color: "teal",
    title: { en: "Seeing a doctor", fr: "Chez le médecin" },
    line: { en: "Explain what is wrong and ask what to do.", fr: "Expliquez ce qui ne va pas et demandez quoi faire." },
    steps: [
      ["Bonjour, j’ai un rendez-vous à dix heures.", "Hello, I have an appointment at ten."],
      ["Je ne me sens pas bien depuis trois jours.", "I haven’t been feeling well for three days."],
      ["J’ai mal à la gorge.", "I have a sore throat."],
      ["J’ai aussi un peu de fièvre.", "I also have a slight fever."],
      ["Je tousse surtout la nuit.", "I cough mostly at night."],
      ["Je ne prends pas de médicaments.", "I’m not taking any medication."],
      ["Est-ce que c’est grave ?", "Is it serious?"],
      ["Combien de fois par jour dois-je prendre ce sirop ?", "How many times a day should I take this syrup?"],
      ["Est-ce que je peux travailler demain ?", "Can I work tomorrow?"],
      ["Merci pour vos conseils.", "Thank you for your advice."],
    ],
    say: [1, 2, 3, 4, 5, 6, 9, 10],
    prompt: { en: "Describe a cold or a small pain, real or invented.", fr: "Décrivez un rhume ou une petite douleur, réelle ou inventée." },
  },
  {
    id: "making-plans", level: "A2", emoji: "🎬", color: "plum",
    title: { en: "Making plans", fr: "Proposer une sortie" },
    line: { en: "Invite a friend and agree on a time.", fr: "Invitez un ami et fixez un moment." },
    steps: [
      ["Salut, tu es libre samedi ?", "Hi, are you free on Saturday?"],
      ["On pourrait aller au cinéma.", "We could go to the movies."],
      ["Le film commence à dix-neuf heures.", "The film starts at 7 p.m."],
      ["On peut se retrouver devant le cinéma.", "We can meet in front of the theatre."],
      ["Je préfère y aller en métro.", "I’d rather go by metro."],
      ["Après, on pourrait manger ensemble.", "Afterwards, we could eat together."],
      ["Est-ce que dimanche te convient mieux ?", "Does Sunday work better for you?"],
      ["Je peux réserver les billets.", "I can book the tickets."],
      ["Dis-moi ce que tu préfères.", "Tell me what you prefer."],
      ["À bientôt, j’ai hâte !", "See you soon, I can’t wait!"],
    ],
    say: [1, 2, 3, 4, 6, 8, 10],
    prompt: { en: "Invite a friend to something you like doing.", fr: "Invitez un ami à une activité que vous aimez." },
  },
  {
    id: "weather-and-seasons", level: "A2", emoji: "❄️", color: "blue",
    title: { en: "Weather and seasons", fr: "La météo et les saisons" },
    line: { en: "Talk about winter, summer and what you wear.", fr: "Parlez de l’hiver, de l’été et de vos vêtements." },
    steps: [
      ["Aujourd’hui, il fait très froid.", "Today, it’s very cold."],
      ["Il neige depuis ce matin.", "It’s been snowing since this morning."],
      ["En hiver, je porte un gros manteau.", "In winter, I wear a heavy coat."],
      ["N’oubliez pas vos gants et votre tuque.", "Don’t forget your gloves and your winter hat."],
      ["Les routes sont glissantes.", "The roads are slippery."],
      ["Moi, je préfère l’été.", "I prefer summer."],
      ["En été, il fait beau et chaud.", "In summer, it’s sunny and warm."],
      ["On peut se baigner dans le lac.", "You can swim in the lake."],
      ["En automne, les feuilles changent de couleur.", "In the fall, the leaves change colour."],
      ["Chaque saison a son charme.", "Every season has its charm."],
    ],
    say: [1, 2, 3, 6, 7, 8, 10],
    prompt: { en: "Describe today’s weather and your favourite season.", fr: "Décrivez le temps d’aujourd’hui et votre saison préférée." },
  },
  {
    id: "my-weekend", level: "A2", emoji: "🍕", color: "green",
    title: { en: "My weekend", fr: "Ma fin de semaine" },
    line: { en: "Tell someone what you did, in the past.", fr: "Racontez ce que vous avez fait, au passé." },
    steps: [
      ["Samedi matin, j’ai fait les courses.", "On Saturday morning, I did the shopping."],
      ["L’après-midi, j’ai vu des amis.", "In the afternoon, I saw some friends."],
      ["Nous avons marché au bord du lac.", "We walked by the lake."],
      ["Il a fait beau toute la journée.", "The weather was nice all day."],
      ["Le soir, nous avons mangé une pizza.", "In the evening, we ate a pizza."],
      ["Dimanche, j’ai dormi jusqu’à dix heures.", "On Sunday, I slept until ten."],
      ["J’ai appelé ma famille.", "I called my family."],
      ["Ensuite, j’ai fait le ménage.", "Then I did the cleaning."],
      ["J’ai aussi révisé mon français.", "I also reviewed my French."],
      ["J’ai passé une très bonne fin de semaine.", "I had a very good weekend."],
    ],
    say: [1, 2, 3, 5, 6, 7, 9, 10],
    prompt: { en: "Tell us what you did last weekend.", fr: "Racontez votre dernière fin de semaine." },
  },
  {
    id: "buying-clothes", level: "A2", emoji: "🧥", color: "navy",
    title: { en: "Buying clothes", fr: "Acheter des vêtements" },
    line: { en: "Ask for a size, a colour and a price.", fr: "Demandez une taille, une couleur et un prix." },
    steps: [
      ["Je cherche un manteau d’hiver.", "I’m looking for a winter coat."],
      ["Est-ce que vous l’avez en bleu ?", "Do you have it in blue?"],
      ["Où sont les cabines d’essayage ?", "Where are the fitting rooms?"],
      ["C’est un peu trop grand.", "It’s a little too big."],
      ["Avez-vous une taille plus petite ?", "Do you have a smaller size?"],
      ["Celui-ci me va très bien.", "This one fits me very well."],
      ["Est-ce qu’il est en solde ?", "Is it on sale?"],
      ["Est-ce que je peux l’échanger plus tard ?", "Can I exchange it later?"],
      ["D’accord, je le prends.", "Okay, I’ll take it."],
      ["Merci beaucoup pour votre aide.", "Thank you very much for your help."],
    ],
    say: [1, 2, 4, 5, 6, 7, 9, 10],
    prompt: { en: "Ask for something you need to buy, in your size and colour.", fr: "Demandez un vêtement qu’il vous faut, à votre taille et dans votre couleur." },
  },
  {
    id: "renting-an-apartment", level: "B1", emoji: "🔑", color: "gold",
    title: { en: "Renting an apartment", fr: "Louer un appartement" },
    line: { en: "Call about an ad and ask the right questions.", fr: "Appelez pour une annonce et posez les bonnes questions." },
    steps: [
      ["Bonjour, j’appelle au sujet de l’appartement.", "Hello, I’m calling about the apartment."],
      ["Est-ce qu’il est toujours disponible ?", "Is it still available?"],
      ["De combien est le loyer par mois ?", "How much is the monthly rent?"],
      ["Est-ce que le chauffage est inclus ?", "Is heating included?"],
      ["Je cherche un logement pour le premier juillet.", "I’m looking for a place for July 1st."],
      ["Est-ce que les animaux sont acceptés ?", "Are pets allowed?"],
      ["Quelle est la durée du bail ?", "How long is the lease?"],
      ["J’aimerais le visiter cette semaine.", "I’d like to visit it this week."],
      ["Je peux passer jeudi après dix-sept heures.", "I can come by on Thursday after 5 p.m."],
      ["Merci, j’attends votre appel.", "Thank you, I’ll wait for your call."],
    ],
    say: [1, 2, 3, 4, 5, 8, 9, 10],
    prompt: { en: "Call about the home you would like: your dates, your questions.", fr: "Appelez pour le logement que vous aimeriez : vos dates, vos questions." },
  },
  {
    id: "job-interview", level: "B1", emoji: "💼", color: "blue",
    title: { en: "A job interview", fr: "Un entretien d’embauche" },
    line: { en: "Present your experience with confidence.", fr: "Présentez votre expérience avec assurance." },
    steps: [
      ["Bonjour et merci de me recevoir.", "Hello, and thank you for seeing me."],
      ["J’ai cinq ans d’expérience en vente.", "I have five years of experience in sales."],
      ["Dans mon dernier emploi, je dirigeais une petite équipe.", "In my last job, I led a small team."],
      ["J’aime travailler avec le public.", "I like working with the public."],
      ["Je m’adapte facilement aux changements.", "I adapt easily to change."],
      ["Je parle anglais et j’améliore mon français.", "I speak English and I’m improving my French."],
      ["Votre entreprise m’intéresse pour ses valeurs.", "Your company interests me for its values."],
      ["Quels sont les horaires de travail ?", "What are the working hours?"],
      ["Je peux commencer dans deux semaines.", "I can start in two weeks."],
      ["J’espère avoir de vos nouvelles bientôt.", "I hope to hear from you soon."],
    ],
    say: [1, 2, 3, 4, 6, 7, 9, 10],
    prompt: { en: "Present your own experience and the job you want.", fr: "Présentez votre expérience et l’emploi que vous voulez." },
  },
  {
    id: "solving-a-problem", level: "B1", emoji: "📦", color: "red",
    title: { en: "Solving a problem", fr: "Régler un problème" },
    line: { en: "Explain what went wrong with an order.", fr: "Expliquez un problème avec une commande." },
    steps: [
      ["Bonjour, j’ai un problème avec ma commande.", "Hello, I have a problem with my order."],
      ["J’ai commandé il y a deux semaines.", "I ordered two weeks ago."],
      ["J’ai reçu le mauvais article.", "I received the wrong item."],
      ["De plus, la boîte était ouverte.", "What’s more, the box was open."],
      ["J’ai gardé la facture.", "I kept the receipt."],
      ["Je voudrais échanger cet article.", "I’d like to exchange this item."],
      ["Si ce n’est pas possible, je préfère un remboursement.", "If that’s not possible, I’d prefer a refund."],
      ["Combien de temps cela va-t-il prendre ?", "How long will it take?"],
      ["Pouvez-vous m’envoyer une confirmation par courriel ?", "Can you send me a confirmation by e-mail?"],
      ["Je vous remercie de votre aide.", "Thank you for your help."],
    ],
    say: [1, 2, 3, 4, 5, 6, 7, 10],
    prompt: { en: "Explain a problem you had with a store or a delivery.", fr: "Expliquez un problème que vous avez eu avec un magasin ou une livraison." },
  },
  {
    id: "my-life-in-canada", level: "B1", emoji: "🍁", color: "plum",
    title: { en: "My plans in Canada", fr: "Mes projets au Canada" },
    line: { en: "Explain why you are here and what comes next.", fr: "Expliquez vos raisons et vos projets." },
    steps: [
      ["Je veux m’installer au Canada avec ma famille.", "I want to settle in Canada with my family."],
      ["J’ai choisi ce pays pour la qualité de vie.", "I chose this country for the quality of life."],
      ["Pour cela, je prépare un examen de français.", "For that, I’m preparing for a French exam."],
      ["J’étudie environ une heure par jour.", "I study about an hour a day."],
      ["Le plus difficile, c’est de parler sans hésiter.", "The hardest part is speaking without hesitating."],
      ["Je m’entraîne à voix haute chaque matin.", "I practise out loud every morning."],
      ["Dans un an, j’aimerais travailler en français.", "In a year, I’d like to work in French."],
      ["Plus tard, je voudrais acheter une maison.", "Later, I’d like to buy a house."],
      ["Il me reste beaucoup de choses à apprendre.", "I still have a lot to learn."],
      ["Mais je progresse chaque semaine.", "But I’m making progress every week."],
    ],
    say: [1, 2, 3, 4, 5, 6, 7, 9, 10],
    prompt: { en: "Talk about your own plans: why, how and when.", fr: "Parlez de vos projets : pourquoi, comment et quand." },
  },
  {
    id: "giving-your-opinion", level: "B1", emoji: "💬", color: "teal",
    title: { en: "Giving your opinion", fr: "Donner son opinion" },
    line: { en: "Say what you think and give reasons.", fr: "Dites ce que vous pensez et donnez vos raisons." },
    steps: [
      ["À mon avis, apprendre une langue demande du temps.", "In my opinion, learning a language takes time."],
      ["Je pense qu’il faut pratiquer tous les jours.", "I think you have to practise every day."],
      ["D’abord, cela donne confiance.", "First, it builds confidence."],
      ["Ensuite, on comprend mieux les gens.", "Then, you understand people better."],
      ["Par exemple, je parle français avec mes voisins.", "For example, I speak French with my neighbours."],
      ["Certains disent que c’est trop difficile.", "Some people say it’s too difficult."],
      ["Je ne suis pas d’accord avec eux.", "I don’t agree with them."],
      ["C’est vrai que la grammaire est compliquée.", "It’s true that the grammar is complicated."],
      ["Mais les erreurs nous aident à progresser.", "But mistakes help us improve."],
      ["En conclusion, il ne faut pas abandonner.", "In conclusion, you mustn’t give up."],
    ],
    say: [1, 2, 3, 4, 5, 6, 7, 10],
    prompt: { en: "Give your own opinion on learning languages, with your reasons.", fr: "Donnez votre opinion sur l’apprentissage des langues, avec vos raisons." },
  },
];

/** French spacing: the mark never wraps to a new line on its own. */
const nbsp = (s: string) => s.replace(/ ([!?:;])/g, "\u00a0$1");

export const GUIDED_LESSONS: GuidedLesson[] = RAW.map(({ steps: raw, say, prompt, ...l }, i) => {
  const steps = raw.map(([fr, en], j) => ({ id: `s${String(j + 1).padStart(2, "0")}`, fr: nbsp(fr), en }));
  const own = say.map((n) => steps[n - 1]);
  return { ...l, order: i + 1, voice: i % 2 ? "m" : "f", steps, paragraph: { fr: own.map((s) => s.fr).join(" "), en: own.map((s) => s.en).join(" "), prompt } };
});

export const findLesson = (id: string, list = GUIDED_LESSONS) => list.find((l) => l.id === id) ?? null;
export const nextLesson = (id: string, list = GUIDED_LESSONS) => {
  const at = list.findIndex((l) => l.id === id);
  return at < 0 ? null : (list[at + 1] ?? null);
};
/** Open = the first lesson, a finished one, or the one right after a finished lesson. */
export function isOpen(id: string, done: string[], list = GUIDED_LESSONS) {
  const at = list.findIndex((l) => l.id === id);
  return at === 0 || (at > 0 && (done.includes(id) || done.includes(list[at - 1].id)));
}
/** Where to go on: the first open lesson that isn't finished, or null when everything is done. */
export const currentLesson = (done: string[], list = GUIDED_LESSONS) => list.find((l) => !done.includes(l.id) && isOpen(l.id, done, list)) ?? null;
