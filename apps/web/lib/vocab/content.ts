/**
 * Vocabulary decks: picture words the way children learn them — a picture, the word with its article (le / la), the
 * sound, and one short sentence. Original content. Levels follow CEFR (A1 → B1); the last decks are exam themes.
 * Gender colours in the UI: le = blue, la = red (the article is part of the word in French).
 */
import type { Bi } from "@/lib/i18n";

export type VocabLevel = "A1" | "A2" | "B1";
export type Gender = "m" | "f" | "pl";
export interface VocabWord {
  id: string;
  /** with its article: "le pain", "l’eau", "les gants" (verbs/adjectives without) */
  fr: string;
  en: string;
  emoji: string;
  gender?: Gender;
  /** one short example */
  ex: { fr: string; en: string };
}
export interface Deck {
  id: string;
  title: Bi;
  level: VocabLevel;
  /** cover picture */
  emoji: string;
  /** tile colour token (AA with white text) */
  color: "blue" | "red" | "green" | "gold" | "teal" | "navy" | "plum";
  words: VocabWord[];
}

const w = (deck: string) => (slug: string, fr: string, en: string, emoji: string, gender: Gender | undefined, exFr: string, exEn: string): VocabWord => ({
  id: `${deck}.${slug}`,
  fr,
  en,
  emoji,
  gender,
  ex: { fr: exFr, en: exEn },
});

const food = w("food");
const home = w("home");
const nat = w("nature");
const ani = w("animals");
const body = w("body");
const clo = w("clothes");
const fam = w("family");
const col = w("colours");
const town = w("town");
const tr = w("transport");
const act = w("actions");
const feel = w("feelings");
const job = w("work");
const hea = w("health");
const can = w("canada");
const soc = w("society");

export const DECKS: Deck[] = [
  {
    id: "food",
    title: { en: "Food and drinks", fr: "Nourriture et boissons" },
    level: "A1",
    emoji: "🥐",
    color: "gold",
    words: [
      food("bread", "le pain", "bread", "🍞", "m", "Je mange du pain.", "I eat bread."),
      food("cheese", "le fromage", "cheese", "🧀", "m", "J’aime le fromage.", "I like cheese."),
      food("apple", "la pomme", "apple", "🍎", "f", "La pomme est rouge.", "The apple is red."),
      food("coffee", "le café", "coffee", "☕", "m", "Un café, s’il vous plaît.", "A coffee, please."),
      food("tea", "le thé", "tea", "🍵", "m", "Le thé est chaud.", "The tea is hot."),
      food("water", "l’eau", "water", "💧", "f", "Je bois de l’eau.", "I drink water."),
      food("milk", "le lait", "milk", "🥛", "m", "Le lait est froid.", "The milk is cold."),
      food("egg", "l’œuf", "egg", "🥚", "m", "Un œuf pour le déjeuner.", "An egg for breakfast."),
      food("chicken", "le poulet", "chicken", "🍗", "m", "Le poulet est délicieux.", "The chicken is delicious."),
      food("rice", "le riz", "rice", "🍚", "m", "Du riz avec des légumes.", "Rice with vegetables."),
      food("soup", "la soupe", "soup", "🍲", "f", "La soupe est prête.", "The soup is ready."),
      food("cake", "le gâteau", "cake", "🍰", "m", "Un gâteau pour ton anniversaire.", "A cake for your birthday."),
      food("carrot", "la carotte", "carrot", "🥕", "f", "Le lapin mange une carotte.", "The rabbit eats a carrot."),
      food("banana", "la banane", "banana", "🍌", "f", "La banane est jaune.", "The banana is yellow."),
    ],
  },
  {
    id: "home",
    title: { en: "At home", fr: "À la maison" },
    level: "A1",
    emoji: "🏠",
    color: "blue",
    words: [
      home("house", "la maison", "house", "🏠", "f", "Ma maison est petite.", "My house is small."),
      home("door", "la porte", "door", "🚪", "f", "Ferme la porte, s’il te plaît.", "Close the door, please."),
      home("window", "la fenêtre", "window", "🪟", "f", "J’ouvre la fenêtre.", "I open the window."),
      home("bed", "le lit", "bed", "🛏️", "m", "Le lit est confortable.", "The bed is comfortable."),
      home("chair", "la chaise", "chair", "🪑", "f", "Assieds-toi sur la chaise.", "Sit on the chair."),
      home("kitchen", "la cuisine", "kitchen", "🍳", "f", "Je suis dans la cuisine.", "I’m in the kitchen."),
      home("bathroom", "la salle de bain", "bathroom", "🛁", "f", "La salle de bain est à gauche.", "The bathroom is on the left."),
      home("key", "la clé", "key", "🔑", "f", "J’ai perdu ma clé.", "I lost my key."),
      home("sofa", "le canapé", "sofa", "🛋️", "m", "Le chat dort sur le canapé.", "The cat sleeps on the sofa."),
      home("lamp", "la lampe", "lamp", "💡", "f", "Allume la lampe.", "Turn on the lamp."),
      home("mirror", "le miroir", "mirror", "🪞", "m", "Le miroir est dans la chambre.", "The mirror is in the bedroom."),
      home("phone", "le téléphone", "phone", "📱", "m", "Mon téléphone sonne.", "My phone is ringing."),
    ],
  },
  {
    id: "nature",
    title: { en: "Nature and weather", fr: "Nature et météo" },
    level: "A1",
    emoji: "☀️",
    color: "teal",
    words: [
      nat("sun", "le soleil", "sun", "☀️", "m", "Le soleil brille.", "The sun is shining."),
      nat("moon", "la lune", "moon", "🌙", "f", "La lune est belle ce soir.", "The moon is beautiful tonight."),
      nat("star", "l’étoile", "star", "⭐", "f", "Je vois une étoile.", "I see a star."),
      nat("rain", "la pluie", "rain", "🌧️", "f", "Il y a de la pluie aujourd’hui.", "There is rain today."),
      nat("snow", "la neige", "snow", "❄️", "f", "La neige tombe en hiver.", "Snow falls in winter."),
      nat("cloud", "le nuage", "cloud", "☁️", "m", "Un gros nuage gris.", "A big grey cloud."),
      nat("wind", "le vent", "wind", "🌬️", "m", "Le vent est fort.", "The wind is strong."),
      nat("tree", "l’arbre", "tree", "🌳", "m", "L’arbre est grand.", "The tree is tall."),
      nat("flower", "la fleur", "flower", "🌸", "f", "Une fleur pour toi.", "A flower for you."),
      nat("sea", "la mer", "sea", "🌊", "f", "La mer est bleue.", "The sea is blue."),
      nat("mountain", "la montagne", "mountain", "⛰️", "f", "La montagne est haute.", "The mountain is high."),
      nat("forest", "la forêt", "forest", "🌲", "f", "Nous marchons dans la forêt.", "We walk in the forest."),
      nat("rainbow", "l’arc-en-ciel", "rainbow", "🌈", "m", "Regarde l’arc-en-ciel !", "Look at the rainbow!"),
    ],
  },
  {
    id: "animals",
    title: { en: "Animals", fr: "Les animaux" },
    level: "A1",
    emoji: "🐻",
    color: "green",
    words: [
      ani("dog", "le chien", "dog", "🐶", "m", "Le chien joue dans le parc.", "The dog plays in the park."),
      ani("cat", "le chat", "cat", "🐱", "m", "Le chat dort.", "The cat is sleeping."),
      ani("bird", "l’oiseau", "bird", "🐦", "m", "L’oiseau chante.", "The bird is singing."),
      ani("fish", "le poisson", "fish", "🐟", "m", "Le poisson nage.", "The fish swims."),
      ani("horse", "le cheval", "horse", "🐴", "m", "Le cheval court vite.", "The horse runs fast."),
      ani("cow", "la vache", "cow", "🐮", "f", "La vache donne du lait.", "The cow gives milk."),
      ani("bear", "l’ours", "bear", "🐻", "m", "L’ours vit dans la forêt.", "The bear lives in the forest."),
      ani("moose", "l’orignal", "moose", "🫎", "m", "L’orignal est un animal du Canada.", "The moose is a Canadian animal."),
      ani("beaver", "le castor", "beaver", "🦫", "m", "Le castor construit un barrage.", "The beaver builds a dam."),
      ani("rabbit", "le lapin", "rabbit", "🐰", "m", "Le lapin est blanc.", "The rabbit is white."),
      ani("mouse", "la souris", "mouse", "🐭", "f", "La souris est petite.", "The mouse is small."),
      ani("duck", "le canard", "duck", "🦆", "m", "Le canard est sur le lac.", "The duck is on the lake."),
    ],
  },
  {
    id: "body",
    title: { en: "The body", fr: "Le corps" },
    level: "A1",
    emoji: "✋",
    color: "red",
    words: [
      body("eye", "l’œil", "eye", "👁️", "m", "J’ai mal à l’œil.", "My eye hurts."),
      body("ear", "l’oreille", "ear", "👂", "f", "L’oreille sert à écouter.", "The ear is for listening."),
      body("nose", "le nez", "nose", "👃", "m", "J’ai le nez qui coule.", "My nose is running."),
      body("mouth", "la bouche", "mouth", "👄", "f", "Ouvrez la bouche.", "Open your mouth."),
      body("hand", "la main", "hand", "✋", "f", "Lève la main.", "Raise your hand."),
      body("foot", "le pied", "foot", "🦶", "m", "J’ai mal au pied.", "My foot hurts."),
      body("arm", "le bras", "arm", "💪", "m", "Il a le bras cassé.", "He has a broken arm."),
      body("leg", "la jambe", "leg", "🦵", "f", "Ma jambe est fatiguée.", "My leg is tired."),
      body("tooth", "la dent", "tooth", "🦷", "f", "Je me brosse les dents.", "I brush my teeth."),
      body("heart", "le cœur", "heart", "❤️", "m", "Le cœur bat vite.", "The heart beats fast."),
      body("head", "la tête", "head", "👤", "f", "J’ai mal à la tête.", "I have a headache."),
      body("brain", "le cerveau", "brain", "🧠", "m", "Le cerveau aime apprendre.", "The brain likes learning."),
    ],
  },
  {
    id: "clothes",
    title: { en: "Clothes for every season", fr: "Vêtements de saison" },
    level: "A1",
    emoji: "🧣",
    color: "plum",
    words: [
      clo("coat", "le manteau", "coat", "🧥", "m", "Mets ton manteau, il fait froid.", "Put on your coat, it’s cold."),
      clo("shirt", "la chemise", "shirt", "👔", "f", "Une chemise blanche pour l’entrevue.", "A white shirt for the interview."),
      clo("pants", "le pantalon", "pants", "👖", "m", "Ce pantalon est trop long.", "These pants are too long."),
      clo("dress", "la robe", "dress", "👗", "f", "Elle porte une robe rouge.", "She’s wearing a red dress."),
      clo("shoes", "les chaussures", "shoes", "👟", "pl", "Enlève tes chaussures.", "Take off your shoes."),
      clo("hat", "le chapeau", "hat", "👒", "m", "Elle porte un chapeau d’été.", "She’s wearing a summer hat."),
      clo("gloves", "les gants", "gloves", "🧤", "pl", "Mes gants sont chauds.", "My gloves are warm."),
      clo("scarf", "le foulard", "scarf", "🧣", "m", "Un foulard bleu.", "A blue scarf."),
      clo("socks", "les chaussettes", "socks", "🧦", "pl", "Des chaussettes de laine.", "Wool socks."),
      clo("tshirt", "le t-shirt", "T-shirt", "👕", "m", "Un t-shirt pour l’été.", "A T-shirt for summer."),
      clo("boots", "les bottes", "boots", "🥾", "pl", "Des bottes pour la neige.", "Boots for the snow."),
      clo("glasses", "les lunettes", "glasses", "👓", "pl", "Je ne trouve pas mes lunettes.", "I can’t find my glasses."),
    ],
  },
  {
    id: "family",
    title: { en: "Family and people", fr: "Famille et personnes" },
    level: "A1",
    emoji: "👨‍👩‍👧",
    color: "red",
    words: [
      fam("mother", "la mère", "mother", "👩", "f", "Ma mère s’appelle Anita.", "My mother’s name is Anita."),
      fam("father", "le père", "father", "👨", "m", "Mon père travaille à Toronto.", "My father works in Toronto."),
      fam("brother", "le frère", "brother", "👦", "m", "J’ai un frère.", "I have a brother."),
      fam("sister", "la sœur", "sister", "👧", "f", "Ma sœur a dix ans.", "My sister is ten."),
      fam("child", "l’enfant", "child", "🧒", "m", "L’enfant joue dehors.", "The child is playing outside."),
      fam("baby", "le bébé", "baby", "👶", "m", "Le bébé dort.", "The baby is sleeping."),
      fam("woman", "la femme", "woman / wife", "👩‍🦱", "f", "C’est ma femme.", "This is my wife."),
      fam("man", "l’homme", "man", "🧔", "m", "L’homme attend le bus.", "The man is waiting for the bus."),
      fam("friend", "l’ami", "friend", "🤝", "m", "C’est mon ami Karim.", "This is my friend Karim."),
      fam("grandmother", "la grand-mère", "grandmother", "👵", "f", "Ma grand-mère fait la cuisine.", "My grandmother is cooking."),
      fam("grandfather", "le grand-père", "grandfather", "👴", "m", "Mon grand-père lit le journal.", "My grandfather reads the paper."),
      fam("neighbour", "le voisin", "neighbour", "🏘️", "m", "Notre voisin est gentil.", "Our neighbour is kind."),
    ],
  },
  {
    id: "colours",
    title: { en: "Colours", fr: "Les couleurs" },
    level: "A1",
    emoji: "🎨",
    color: "navy",
    words: [
      col("red", "rouge", "red", "🟥", undefined, "La pomme est rouge.", "The apple is red."),
      col("blue", "bleu", "blue", "🟦", undefined, "Le ciel est bleu.", "The sky is blue."),
      col("green", "vert", "green", "🟩", undefined, "L’arbre est vert.", "The tree is green."),
      col("yellow", "jaune", "yellow", "🟨", undefined, "Le soleil est jaune.", "The sun is yellow."),
      col("black", "noir", "black", "⬛", undefined, "Le chat est noir.", "The cat is black."),
      col("white", "blanc", "white", "⬜", undefined, "La neige est blanche.", "The snow is white."),
      col("orange", "orange", "orange", "🟧", undefined, "La carotte est orange.", "The carrot is orange."),
      col("purple", "violet", "purple", "🟪", undefined, "Une fleur violette.", "A purple flower."),
      col("brown", "brun", "brown", "🟫", undefined, "L’ours est brun.", "The bear is brown."),
      col("pink", "rose", "pink", "🩷", undefined, "Un t-shirt rose.", "A pink T-shirt."),
    ],
  },
  {
    id: "town",
    title: { en: "Places in town", fr: "Les lieux en ville" },
    level: "A1",
    emoji: "🏙️",
    color: "blue",
    words: [
      town("bank", "la banque", "bank", "🏦", "f", "La banque ouvre à neuf heures.", "The bank opens at nine."),
      town("hospital", "l’hôpital", "hospital", "🏥", "m", "L’hôpital est près d’ici.", "The hospital is near here."),
      town("school", "l’école", "school", "🏫", "f", "Les enfants vont à l’école.", "The children go to school."),
      town("pharmacy", "la pharmacie", "pharmacy", "💊", "f", "La pharmacie est fermée le dimanche.", "The pharmacy is closed on Sundays."),
      town("grocery", "l’épicerie", "grocery store", "🛒", "f", "Je vais à l’épicerie.", "I’m going to the grocery store."),
      town("restaurant", "le restaurant", "restaurant", "🍽️", "m", "On mange au restaurant ce soir.", "We’re eating at the restaurant tonight."),
      town("library", "la bibliothèque", "library", "📚", "f", "La bibliothèque est gratuite.", "The library is free."),
      town("station", "la gare", "train station", "🚉", "f", "Le train part de la gare.", "The train leaves from the station."),
      town("airport", "l’aéroport", "airport", "🛫", "m", "Je vais à l’aéroport.", "I’m going to the airport."),
      town("park", "le parc", "park", "🏞️", "m", "On se retrouve au parc.", "Let’s meet at the park."),
      town("postoffice", "le bureau de poste", "post office", "📮", "m", "J’envoie une lettre au bureau de poste.", "I send a letter at the post office."),
      town("office", "le bureau", "office", "🏢", "m", "Mon bureau est au centre-ville.", "My office is downtown."),
    ],
  },
  {
    id: "transport",
    title: { en: "Getting around", fr: "Se déplacer" },
    level: "A1",
    emoji: "🚌",
    color: "teal",
    words: [
      tr("car", "la voiture", "car", "🚗", "f", "La voiture est garée devant.", "The car is parked in front."),
      tr("bus", "l’autobus", "bus", "🚌", "m", "Je prends l’autobus le matin.", "I take the bus in the morning."),
      tr("train", "le train", "train", "🚆", "m", "Le train est en retard.", "The train is late."),
      tr("subway", "le métro", "subway", "🚇", "m", "Le métro de Montréal est rapide.", "The Montreal subway is fast."),
      tr("bike", "le vélo", "bike", "🚲", "m", "Je vais au travail à vélo.", "I bike to work."),
      tr("plane", "l’avion", "plane", "✈️", "m", "L’avion arrive à midi.", "The plane arrives at noon."),
      tr("boat", "le bateau", "boat", "⛵", "m", "Le bateau traverse le lac.", "The boat crosses the lake."),
      tr("taxi", "le taxi", "taxi", "🚕", "m", "Appelle un taxi, s’il te plaît.", "Call a taxi, please."),
      tr("truck", "le camion", "truck", "🚚", "m", "Le camion livre des meubles.", "The truck delivers furniture."),
      tr("ticket", "le billet", "ticket", "🎫", "m", "J’achète un billet de train.", "I buy a train ticket."),
      tr("road", "la route", "road", "🛣️", "f", "La route est glissante.", "The road is slippery."),
      tr("light", "le feu rouge", "red light", "🚦", "m", "Arrête-toi au feu rouge.", "Stop at the red light."),
    ],
  },
  {
    id: "actions",
    title: { en: "Everyday actions", fr: "Actions de tous les jours" },
    level: "A1",
    emoji: "🏃",
    color: "green",
    words: [
      act("eat", "manger", "to eat", "🍽️", undefined, "Nous mangeons à midi.", "We eat at noon."),
      act("drink", "boire", "to drink", "🥤", undefined, "Il faut boire de l’eau.", "You need to drink water."),
      act("sleep", "dormir", "to sleep", "😴", undefined, "Je dors huit heures.", "I sleep eight hours."),
      act("speak", "parler", "to speak", "🗣️", undefined, "Je parle un peu français.", "I speak a little French."),
      act("read", "lire", "to read", "📖", undefined, "J’aime lire le soir.", "I like reading in the evening."),
      act("write", "écrire", "to write", "✍️", undefined, "J’écris un courriel.", "I’m writing an email."),
      act("walk", "marcher", "to walk", "🚶", undefined, "Je marche jusqu’au parc.", "I walk to the park."),
      act("run", "courir", "to run", "🏃", undefined, "Elle court tous les matins.", "She runs every morning."),
      act("work", "travailler", "to work", "💼", undefined, "Je travaille de neuf à cinq.", "I work nine to five."),
      act("cook", "cuisiner", "to cook", "🍳", undefined, "Il cuisine pour sa famille.", "He cooks for his family."),
      act("buy", "acheter", "to buy", "🛍️", undefined, "J’achète du pain.", "I’m buying bread."),
      act("listen", "écouter", "to listen", "🎧", undefined, "J’écoute la radio.", "I listen to the radio."),
      act("watch", "regarder", "to watch", "👀", undefined, "On regarde un film.", "We’re watching a movie."),
      act("study", "étudier", "to study", "📝", undefined, "J’étudie le français chaque jour.", "I study French every day."),
    ],
  },
  {
    id: "feelings",
    title: { en: "Feelings", fr: "Les émotions" },
    level: "A2",
    emoji: "😊",
    color: "gold",
    words: [
      feel("happy", "content", "happy", "😊", undefined, "Je suis content de te voir.", "I’m happy to see you."),
      feel("sad", "triste", "sad", "😢", undefined, "Elle est triste aujourd’hui.", "She’s sad today."),
      feel("tired", "fatigué", "tired", "🥱", undefined, "Je suis fatigué après le travail.", "I’m tired after work."),
      feel("angry", "fâché", "angry", "😠", undefined, "Il est fâché contre son frère.", "He’s angry with his brother."),
      feel("sick", "malade", "sick", "🤒", undefined, "Je suis malade, je reste à la maison.", "I’m sick, I’m staying home."),
      feel("surprised", "surpris", "surprised", "😲", undefined, "Nous sommes surpris par la nouvelle.", "We’re surprised by the news."),
      feel("stressed", "stressé", "stressed", "😰", undefined, "Je suis stressé avant l’examen.", "I’m stressed before the exam."),
      feel("calm", "calme", "calm", "😌", undefined, "Reste calme, tout va bien.", "Stay calm, everything is fine."),
      feel("proud", "fier", "proud", "😤", undefined, "Je suis fier de mes progrès.", "I’m proud of my progress."),
      feel("worried", "inquiet", "worried", "😟", undefined, "Ma mère est inquiète.", "My mother is worried."),
      feel("inlove", "amoureux", "in love", "😍", undefined, "Ils sont amoureux.", "They’re in love."),
      feel("nervous", "nerveux", "nervous", "😬", undefined, "Je suis nerveux avant l’entrevue.", "I’m nervous before the interview."),
    ],
  },
  {
    id: "work",
    title: { en: "Work and jobs", fr: "Le travail" },
    level: "A2",
    emoji: "💼",
    color: "navy",
    words: [
      job("doctor", "le médecin", "doctor", "🩺", "m", "Le médecin arrive à dix heures.", "The doctor arrives at ten."),
      job("nurse", "l’infirmière", "nurse", "🧑‍⚕️", "f", "L’infirmière prend ma température.", "The nurse takes my temperature."),
      job("teacher", "l’enseignant", "teacher", "🧑‍🏫", "m", "L’enseignant explique la leçon.", "The teacher explains the lesson."),
      job("cook", "le cuisinier", "cook", "🧑‍🍳", "m", "Le cuisinier prépare le repas.", "The cook prepares the meal."),
      job("engineer", "l’ingénieur", "engineer", "👷", "m", "Elle travaille comme ingénieure.", "She works as an engineer."),
      job("police", "le policier", "police officer", "👮", "m", "Le policier aide les gens.", "The police officer helps people."),
      job("firefighter", "le pompier", "firefighter", "🧑‍🚒", "m", "Le pompier éteint le feu.", "The firefighter puts out the fire."),
      job("boss", "le patron", "boss", "🧑‍💼", "m", "Mon patron est gentil.", "My boss is nice."),
      job("salary", "le salaire", "salary", "💵", "m", "Le salaire est payé chaque mois.", "The salary is paid every month."),
      job("resume", "le CV", "résumé (CV)", "📄", "m", "J’envoie mon CV.", "I send my résumé."),
      job("interview", "l’entrevue", "job interview", "🤝", "f", "J’ai une entrevue demain.", "I have an interview tomorrow."),
      job("job", "l’emploi", "job", "🧰", "m", "Je cherche un emploi à Ottawa.", "I’m looking for a job in Ottawa."),
    ],
  },
  {
    id: "health",
    title: { en: "Health and the doctor", fr: "Santé et médecin" },
    level: "A2",
    emoji: "🩺",
    color: "red",
    words: [
      hea("appointment", "le rendez-vous", "appointment", "📅", "m", "J’ai un rendez-vous chez le médecin.", "I have a doctor’s appointment."),
      hea("prescription", "l’ordonnance", "prescription", "📝", "f", "Le médecin me donne une ordonnance.", "The doctor gives me a prescription."),
      hea("medicine", "le médicament", "medicine", "💊", "m", "Prends ce médicament le soir.", "Take this medicine in the evening."),
      hea("fever", "la fièvre", "fever", "🤒", "f", "L’enfant a de la fièvre.", "The child has a fever."),
      hea("cold", "le rhume", "cold (illness)", "🤧", "m", "J’ai un rhume.", "I have a cold."),
      hea("pain", "la douleur", "pain", "🤕", "f", "J’ai une douleur au dos.", "I have pain in my back."),
      hea("emergency", "l’urgence", "emergency room", "🚑", "f", "Il va à l’urgence.", "He’s going to the emergency room."),
      hea("dentist", "le dentiste", "dentist", "🦷", "m", "Le dentiste est très doux.", "The dentist is very gentle."),
      hea("healthcard", "la carte d’assurance maladie", "health card", "💳", "f", "Montrez votre carte d’assurance maladie.", "Show your health card."),
      hea("rest", "se reposer", "to rest", "🛌", undefined, "Vous devez vous reposer.", "You need to rest."),
      hea("cough", "la toux", "cough", "😷", "f", "J’ai une toux depuis lundi.", "I’ve had a cough since Monday."),
      hea("vaccine", "le vaccin", "vaccine", "💉", "m", "Le vaccin est gratuit.", "The vaccine is free."),
    ],
  },
  {
    id: "canada",
    title: { en: "Life in Canada", fr: "La vie au Canada" },
    level: "B1",
    emoji: "🍁",
    color: "red",
    words: [
      can("pr", "la résidence permanente", "permanent residence", "🍁", "f", "J’ai fait ma demande de résidence permanente.", "I applied for permanent residence."),
      can("workpermit", "le permis de travail", "work permit", "🪪", "m", "Mon permis de travail expire en mai.", "My work permit expires in May."),
      can("citizenship", "la citoyenneté", "citizenship", "🇨🇦", "f", "Elle a obtenu la citoyenneté canadienne.", "She got Canadian citizenship."),
      can("form", "le formulaire", "form", "📋", "m", "Remplissez le formulaire en ligne.", "Fill out the form online."),
      can("application", "la demande", "application", "📨", "f", "Ma demande est en traitement.", "My application is being processed."),
      can("passport", "le passeport", "passport", "🛂", "m", "Mon passeport est valide.", "My passport is valid."),
      can("rent", "le loyer", "rent", "🏠", "m", "Le loyer est payé le premier du mois.", "Rent is paid on the first of the month."),
      can("lease", "le bail", "lease", "✍️", "m", "J’ai signé un bail d’un an.", "I signed a one-year lease."),
      can("tax", "l’impôt", "tax", "🧾", "m", "Je fais ma déclaration d’impôt en avril.", "I file my taxes in April."),
      can("insurance", "l’assurance", "insurance", "🛡️", "f", "L’assurance couvre les médicaments.", "The insurance covers medication."),
      can("daycare", "la garderie", "daycare", "🧸", "f", "Ma fille va à la garderie.", "My daughter goes to daycare."),
      can("winter", "l’hiver", "winter", "⛄", "m", "L’hiver canadien est long.", "The Canadian winter is long."),
    ],
  },
  {
    id: "society",
    title: { en: "Exam topics: society", fr: "Thèmes d’examen : société" },
    level: "B1",
    emoji: "🌍",
    color: "green",
    words: [
      soc("environment", "l’environnement", "environment", "🌍", "m", "Il faut protéger l’environnement.", "We must protect the environment."),
      soc("recycling", "le recyclage", "recycling", "♻️", "m", "Le recyclage est obligatoire ici.", "Recycling is mandatory here."),
      soc("pollution", "la pollution", "pollution", "🏭", "f", "La pollution de l’air augmente.", "Air pollution is increasing."),
      soc("climate", "le réchauffement climatique", "global warming", "🌡️", "m", "Le réchauffement climatique nous concerne tous.", "Global warming concerns us all."),
      soc("energy", "l’énergie", "energy", "⚡", "f", "Économisons l’énergie.", "Let’s save energy."),
      soc("transit", "les transports en commun", "public transit", "🚇", "pl", "Les transports en commun sont pratiques.", "Public transit is convenient."),
      soc("volunteering", "le bénévolat", "volunteering", "🤲", "m", "Je fais du bénévolat le samedi.", "I volunteer on Saturdays."),
      soc("technology", "la technologie", "technology", "💻", "f", "La technologie change le travail.", "Technology is changing work."),
      soc("socialmedia", "les réseaux sociaux", "social media", "📲", "pl", "Les jeunes utilisent les réseaux sociaux.", "Young people use social media."),
      soc("education", "l’éducation", "education", "🎓", "f", "L’éducation est gratuite jusqu’à 18 ans.", "Education is free until 18."),
      soc("housing", "le logement", "housing", "🏘️", "m", "Le logement coûte cher en ville.", "Housing is expensive in the city."),
      soc("opinion", "à mon avis", "in my opinion", "💬", undefined, "À mon avis, c’est une bonne idée.", "In my opinion, it’s a good idea."),
    ],
  },
];

export const ALL_WORDS: VocabWord[] = DECKS.flatMap((d) => d.words);
export const WORDS_BY_ID = new Map(ALL_WORDS.map((x) => [x.id, x]));
export const deckOf = (wordId: string) => DECKS.find((d) => wordId.startsWith(`${d.id}.`)) ?? null;
export const LEVEL_NCLC: Record<VocabLevel, number> = { A1: 2, A2: 4, B1: 5.5 };
