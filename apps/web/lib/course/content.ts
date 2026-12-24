/**
 * "French from zero" — the beginner course (A0 → A1), taught from English.
 * 7 units × 4 lessons, each lesson a small set of words or phrases, then a final checkpoint.
 * Every lesson is generated into exercises by `engine.ts` (recognise → listen → build → type → say).
 * Content is original; French is standard (France / Canada-neutral), with Canadian context in the last unit.
 */

export type Item = {
  /** what the learner learns, in French */
  fr: string;
  /** meaning in English */
  en: string;
  /** a picture for word cards */
  emoji?: string;
  /** how to say it, for letters / tricky sounds */
  say?: string;
  /** what to read aloud when it differs from `fr` (letter names, numbers…) */
  audio?: string;
  /** short tip shown when the item is introduced */
  tip?: string;
};

export type Sentence = { fr: string; en: string };

export type Lesson = {
  id: string;
  title: string;
  /** one-line goal: "Say hello and thank you" */
  goal: string;
  icon: "chat" | "abc" | "hash" | "user" | "cube" | "star" | "home" | "food" | "clock" | "sun" | "run" | "help" | "maple";
  items: Item[];
  sentences?: Sentence[];
  /** letters / numbers lessons: listen-and-pick exercises use the audio, not the meaning */
  kind?: "words" | "letters" | "numbers";
};

export type Unit = {
  n: number;
  title: string;
  goal: string;
  color: "blue" | "red" | "navy" | "teal" | "gold" | "mint" | "maple";
  lessons: Lesson[];
  /** the unit's Guidebook: short explanations in English */
  guide: { h: string; p: string; table?: [string, string][] }[];
};

export const COURSE_TITLE = { en: "French from zero", fr: "Le français depuis zéro" };

export const UNITS: Unit[] = [
  {
    n: 1,
    title: "First words and sounds",
    goal: "Say hello, thank you, and read French letters and accents.",
    color: "blue",
    guide: [
      { h: "French is spelled with the same 26 letters as English", p: "But the letters have different names, and some sounds don’t exist in English. Listen to every new word — reading alone is not enough." },
      { h: "Accents change the sound", p: "é sounds like the “ay” in “day” (café). è and ê sound like the “e” in “bed” (mère, fête). ç sounds like “s” (ça). Accents are part of the spelling.", table: [["é", "café — “ay”"], ["è / ê", "mère, fête — “eh”"], ["ç", "ça — “s”"], ["ou", "vous — “oo”"], ["on / an", "bonjour, enfant — nasal, through the nose"]] },
      { h: "Silent letters", p: "The last consonant is usually silent: “salut” sounds like “sa-lu”, “vous” like “voo”. The letter h is always silent: “hôtel” sounds like “otel”." },
    ],
    lessons: [
      {
        id: "u1l1",
        title: "Hello!",
        goal: "Say hello, goodbye and thank you",
        icon: "chat",
        items: [
          { fr: "bonjour", en: "hello", emoji: "👋", tip: "Use it all day, with anyone." },
          { fr: "salut", en: "hi", emoji: "🙌", tip: "Informal — with friends. The t is silent." },
          { fr: "merci", en: "thank you", emoji: "🙏" },
          { fr: "au revoir", en: "goodbye", emoji: "👋" },
          { fr: "oui", en: "yes", emoji: "✅" },
          { fr: "non", en: "no", emoji: "❌" },
          { fr: "s’il vous plaît", en: "please", emoji: "🤲", tip: "Polite form, for strangers and at work." },
        ],
        sentences: [
          { fr: "Bonjour, merci.", en: "Hello, thank you." },
          { fr: "Oui, merci.", en: "Yes, thank you." },
          { fr: "Non, merci.", en: "No, thank you." },
          { fr: "Merci, au revoir.", en: "Thank you, goodbye." },
        ],
      },
      {
        id: "u1l2",
        title: "Letters A to M",
        goal: "Recognise the first half of the alphabet",
        icon: "abc",
        kind: "letters",
        items: [
          { fr: "A", en: "A", say: "ah", audio: "a" },
          { fr: "B", en: "B", say: "bay", audio: "bé" },
          { fr: "C", en: "C", say: "say", audio: "cé" },
          { fr: "D", en: "D", say: "day", audio: "dé" },
          { fr: "E", en: "E", say: "uh", audio: "e", tip: "Like the “u” in “fur”, without the r." },
          { fr: "F", en: "F", say: "eff", audio: "effe" },
          { fr: "G", en: "G", say: "zhay", audio: "gé" },
          { fr: "H", en: "H", say: "ash", audio: "ache" },
          { fr: "I", en: "I", say: "ee", audio: "i" },
          { fr: "J", en: "J", say: "zhee", audio: "ji" },
          { fr: "K", en: "K", say: "kah", audio: "ka" },
          { fr: "L", en: "L", say: "ell", audio: "elle" },
          { fr: "M", en: "M", say: "em", audio: "emme" },
        ],
      },
      {
        id: "u1l3",
        title: "Letters N to Z",
        goal: "Recognise the rest of the alphabet and spell your name",
        icon: "abc",
        kind: "letters",
        items: [
          { fr: "N", en: "N", say: "en", audio: "enne" },
          { fr: "O", en: "O", say: "oh", audio: "o" },
          { fr: "P", en: "P", say: "pay", audio: "pé" },
          { fr: "Q", en: "Q", say: "kü", audio: "ku" },
          { fr: "R", en: "R", say: "air", audio: "erre", tip: "The French r is made at the back of the throat." },
          { fr: "S", en: "S", say: "ess", audio: "esse" },
          { fr: "T", en: "T", say: "tay", audio: "té" },
          { fr: "U", en: "U", say: "ü", audio: "u", tip: "Say “ee” with your lips rounded like for “oo”." },
          { fr: "V", en: "V", say: "vay", audio: "vé" },
          { fr: "W", en: "W", say: "doo-bluh-vay", audio: "double vé" },
          { fr: "X", en: "X", say: "eeks", audio: "ixe" },
          { fr: "Y", en: "Y", say: "ee-grek", audio: "i grec" },
          { fr: "Z", en: "Z", say: "zed", audio: "zède" },
        ],
      },
      {
        id: "u1l4",
        title: "Accents and French sounds",
        goal: "Hear and read é, è, ç, ou and nasal sounds",
        icon: "star",
        items: [
          { fr: "café", en: "coffee", emoji: "☕", tip: "é = “ay”." },
          { fr: "mère", en: "mother", emoji: "👩", tip: "è = “eh”." },
          { fr: "fête", en: "party", emoji: "🎉", tip: "ê = “eh”." },
          { fr: "ça", en: "that", emoji: "👉", tip: "ç = “s”." },
          { fr: "vous", en: "you (polite)", emoji: "🫵", tip: "ou = “oo”." },
          { fr: "enfant", en: "child", emoji: "🧒", tip: "an / en = nasal sound." },
          { fr: "pain", en: "bread", emoji: "🥖", tip: "ain = nasal sound, like “an” in “bank” without the k." },
        ],
        sentences: [
          { fr: "Un café, s’il vous plaît.", en: "A coffee, please." },
          { fr: "Merci, c’est la fête !", en: "Thank you, it’s a party!" },
        ],
      },
    ],
  },
  {
    n: 2,
    title: "Numbers",
    goal: "Count, give your age and understand prices.",
    color: "red",
    guide: [
      { h: "0 to 20", p: "Learn these by heart — every other number is built from them.", table: [["0 zéro", "11 onze"], ["1 un", "12 douze"], ["2 deux", "13 treize"], ["3 trois", "14 quatorze"], ["4 quatre", "15 quinze"], ["5 cinq", "16 seize"], ["6 six", "17 dix-sept"], ["7 sept", "18 dix-huit"], ["8 huit", "19 dix-neuf"], ["9 neuf", "20 vingt"], ["10 dix", ""]] },
      { h: "70, 80 and 90 are special", p: "70 is “sixty-ten” (soixante-dix), 80 is “four-twenties” (quatre-vingts), 90 is “four-twenty-ten” (quatre-vingt-dix). In Belgium and Switzerland people say septante and nonante, but in Canada and France use soixante-dix and quatre-vingt-dix." },
      { h: "Age uses avoir", p: "In French you “have” years: J’ai trente ans = I am thirty (literally “I have thirty years”)." },
    ],
    lessons: [
      {
        id: "u2l1",
        title: "0 to 10",
        goal: "Count from zero to ten",
        icon: "hash",
        kind: "numbers",
        items: [
          { fr: "zéro", en: "0" },
          { fr: "un", en: "1" },
          { fr: "deux", en: "2" },
          { fr: "trois", en: "3" },
          { fr: "quatre", en: "4" },
          { fr: "cinq", en: "5" },
          { fr: "six", en: "6" },
          { fr: "sept", en: "7", tip: "The p is silent: “set”." },
          { fr: "huit", en: "8" },
          { fr: "neuf", en: "9" },
          { fr: "dix", en: "10" },
        ],
      },
      {
        id: "u2l2",
        title: "11 to 20",
        goal: "Count up to twenty",
        icon: "hash",
        kind: "numbers",
        items: [
          { fr: "onze", en: "11" },
          { fr: "douze", en: "12" },
          { fr: "treize", en: "13" },
          { fr: "quatorze", en: "14" },
          { fr: "quinze", en: "15" },
          { fr: "seize", en: "16" },
          { fr: "dix-sept", en: "17" },
          { fr: "dix-huit", en: "18" },
          { fr: "dix-neuf", en: "19" },
          { fr: "vingt", en: "20" },
        ],
      },
      {
        id: "u2l3",
        title: "Tens up to 100",
        goal: "Say 30, 40… up to 100",
        icon: "hash",
        kind: "numbers",
        items: [
          { fr: "trente", en: "30" },
          { fr: "quarante", en: "40" },
          { fr: "cinquante", en: "50" },
          { fr: "soixante", en: "60" },
          { fr: "soixante-dix", en: "70" },
          { fr: "quatre-vingts", en: "80" },
          { fr: "quatre-vingt-dix", en: "90" },
          { fr: "cent", en: "100" },
          { fr: "vingt et un", en: "21", tip: "21, 31, 41… use “et un”." },
        ],
      },
      {
        id: "u2l4",
        title: "Age and prices",
        goal: "Say your age and understand a price",
        icon: "hash",
        items: [
          { fr: "j’ai", en: "I have", emoji: "🙋" },
          { fr: "ans", en: "years (old)", emoji: "🎂" },
          { fr: "ça coûte", en: "it costs", emoji: "🏷️" },
          { fr: "dollars", en: "dollars", emoji: "💵" },
          { fr: "combien", en: "how much / how many", emoji: "❓" },
        ],
        sentences: [
          { fr: "J’ai vingt ans.", en: "I am twenty years old." },
          { fr: "J’ai trente ans.", en: "I am thirty years old." },
          { fr: "Ça coûte dix dollars.", en: "It costs ten dollars." },
          { fr: "Combien ça coûte ?", en: "How much does it cost?" },
          { fr: "Ça coûte quinze dollars.", en: "It costs fifteen dollars." },
        ],
      },
    ],
  },
  {
    n: 3,
    title: "Meeting people",
    goal: "Greet someone, introduce yourself and handle a first conversation.",
    color: "navy",
    guide: [
      { h: "Tu or vous?", p: "Vous is polite and plural: use it with strangers, at work and in any exam. Tu is for friends, family and children. If you are unsure, use vous." },
      { h: "Introducing yourself", p: "Je m’appelle Asha = my name is Asha (literally “I call myself Asha”). Je suis = I am. Je viens de = I come from." },
      { h: "Masculine and feminine", p: "Many describing words change with who you are: a man says “Je suis indien”, a woman says “Je suis indienne”. You will see this a lot — the feminine form often adds an e." },
    ],
    lessons: [
      {
        id: "u3l1",
        title: "How are you?",
        goal: "Greet someone and ask how they are",
        icon: "chat",
        items: [
          { fr: "bonsoir", en: "good evening", emoji: "🌙" },
          { fr: "Comment ça va ?", en: "How are you?", emoji: "🙂" },
          { fr: "Ça va bien.", en: "I’m fine.", emoji: "😊" },
          { fr: "Et vous ?", en: "And you?", emoji: "🫵" },
          { fr: "très bien", en: "very well", emoji: "👍" },
          { fr: "à demain", en: "see you tomorrow", emoji: "📅" },
        ],
        sentences: [
          { fr: "Bonjour, comment ça va ?", en: "Hello, how are you?" },
          { fr: "Ça va très bien, merci.", en: "I’m very well, thank you." },
          { fr: "Très bien, et vous ?", en: "Very well, and you?" },
          { fr: "Bonsoir, à demain.", en: "Good evening, see you tomorrow." },
        ],
      },
      {
        id: "u3l2",
        title: "My name is…",
        goal: "Say your name and ask someone theirs",
        icon: "user",
        items: [
          { fr: "je m’appelle", en: "my name is", emoji: "📛" },
          { fr: "Comment vous appelez-vous ?", en: "What is your name?", emoji: "❔" },
          { fr: "enchanté", en: "nice to meet you", emoji: "🤝", tip: "A woman writes “enchantée” — it sounds the same." },
          { fr: "je suis", en: "I am", emoji: "🙋" },
          { fr: "monsieur", en: "sir / Mr", emoji: "👨" },
          { fr: "madame", en: "madam / Mrs", emoji: "👩" },
        ],
        sentences: [
          { fr: "Je m’appelle Asha.", en: "My name is Asha." },
          { fr: "Bonjour madame, je m’appelle Ravi.", en: "Hello madam, my name is Ravi." },
          { fr: "Enchanté, monsieur.", en: "Nice to meet you, sir." },
          { fr: "Comment vous appelez-vous ?", en: "What is your name?" },
        ],
      },
      {
        id: "u3l3",
        title: "Where I’m from",
        goal: "Say where you’re from and what languages you speak",
        icon: "user",
        items: [
          { fr: "je viens de", en: "I come from", emoji: "🧭" },
          { fr: "l’Inde", en: "India", emoji: "🇮🇳" },
          { fr: "le Canada", en: "Canada", emoji: "🇨🇦" },
          { fr: "je parle", en: "I speak", emoji: "🗣️" },
          { fr: "anglais", en: "English", emoji: "🇬🇧" },
          { fr: "français", en: "French", emoji: "🇫🇷" },
          { fr: "un peu", en: "a little", emoji: "🤏" },
        ],
        sentences: [
          { fr: "Je viens de l’Inde.", en: "I come from India." },
          { fr: "Je parle anglais.", en: "I speak English." },
          { fr: "Je parle un peu français.", en: "I speak a little French." },
          { fr: "J’habite au Canada.", en: "I live in Canada." },
        ],
      },
      {
        id: "u3l4",
        title: "Polite help",
        goal: "Ask someone to repeat and say you don’t understand",
        icon: "help",
        items: [
          { fr: "excusez-moi", en: "excuse me", emoji: "🙋" },
          { fr: "pardon", en: "sorry / pardon", emoji: "😅" },
          { fr: "de rien", en: "you’re welcome", emoji: "😊" },
          { fr: "Je ne comprends pas.", en: "I don’t understand.", emoji: "🤔" },
          { fr: "Pouvez-vous répéter ?", en: "Can you repeat?", emoji: "🔁" },
          { fr: "lentement", en: "slowly", emoji: "🐢" },
        ],
        sentences: [
          { fr: "Excusez-moi, je ne comprends pas.", en: "Excuse me, I don’t understand." },
          { fr: "Pouvez-vous répéter lentement ?", en: "Can you repeat slowly?" },
          { fr: "Merci. De rien.", en: "Thank you. You’re welcome." },
        ],
      },
    ],
  },
  {
    n: 4,
    title: "Things around you",
    goal: "Name everyday things with un, une, le, la and colours.",
    color: "teal",
    guide: [
      { h: "Every noun is masculine or feminine", p: "Un livre (a book) is masculine, une table (a table) is feminine. There is no simple rule — learn each word with its article." },
      { h: "A / the", p: "", table: [["a (masculine)", "un livre"], ["a (feminine)", "une table"], ["the (masculine)", "le livre"], ["the (feminine)", "la table"], ["the (before a vowel)", "l’eau, l’école"], ["the (plural)", "les livres"]] },
      { h: "Colours come after the noun", p: "Une voiture rouge = a red car. Most colours add an e for feminine words: un sac vert, une pomme verte." },
    ],
    lessons: [
      {
        id: "u4l1",
        title: "A book, a table",
        goal: "Use un and une with everyday things",
        icon: "cube",
        items: [
          { fr: "un livre", en: "a book", emoji: "📕" },
          { fr: "une table", en: "a table", emoji: "🪑" },
          { fr: "un téléphone", en: "a phone", emoji: "📱" },
          { fr: "une voiture", en: "a car", emoji: "🚗" },
          { fr: "un sac", en: "a bag", emoji: "👜" },
          { fr: "une maison", en: "a house", emoji: "🏠" },
          { fr: "une clé", en: "a key", emoji: "🔑" },
        ],
        sentences: [
          { fr: "C’est un livre.", en: "It’s a book." },
          { fr: "C’est une voiture.", en: "It’s a car." },
          { fr: "C’est une maison.", en: "It’s a house." },
        ],
      },
      {
        id: "u4l2",
        title: "The…",
        goal: "Use le, la, l’ and les",
        icon: "cube",
        items: [
          { fr: "le café", en: "the coffee", emoji: "☕" },
          { fr: "la pomme", en: "the apple", emoji: "🍎" },
          { fr: "l’eau", en: "the water", emoji: "💧" },
          { fr: "l’école", en: "the school", emoji: "🏫" },
          { fr: "les enfants", en: "the children", emoji: "🧒" },
          { fr: "le travail", en: "the work / job", emoji: "💼" },
        ],
        sentences: [
          { fr: "Le café est chaud.", en: "The coffee is hot." },
          { fr: "La pomme est rouge.", en: "The apple is red." },
          { fr: "Les enfants sont à l’école.", en: "The children are at school." },
        ],
      },
      {
        id: "u4l3",
        title: "Colours",
        goal: "Describe things by colour",
        icon: "star",
        items: [
          { fr: "rouge", en: "red", emoji: "🟥" },
          { fr: "bleu", en: "blue", emoji: "🟦" },
          { fr: "blanc", en: "white", emoji: "⬜", tip: "Feminine: blanche." },
          { fr: "noir", en: "black", emoji: "⬛" },
          { fr: "vert", en: "green", emoji: "🟩" },
          { fr: "jaune", en: "yellow", emoji: "🟨" },
        ],
        sentences: [
          { fr: "Une voiture rouge.", en: "A red car." },
          { fr: "Un sac noir.", en: "A black bag." },
          { fr: "La maison est blanche.", en: "The house is white." },
          { fr: "Le drapeau est rouge et blanc.", en: "The flag is red and white." },
        ],
      },
      {
        id: "u4l4",
        title: "It is / there is",
        goal: "Say c’est and il y a",
        icon: "cube",
        items: [
          { fr: "c’est", en: "it is / this is", emoji: "👉" },
          { fr: "il y a", en: "there is / there are", emoji: "📍" },
          { fr: "un chat", en: "a cat", emoji: "🐈" },
          { fr: "un chien", en: "a dog", emoji: "🐕" },
          { fr: "dans", en: "in", emoji: "📥" },
          { fr: "sur", en: "on", emoji: "⬆️" },
        ],
        sentences: [
          { fr: "C’est un chien.", en: "It’s a dog." },
          { fr: "Il y a un chat dans la maison.", en: "There is a cat in the house." },
          { fr: "Il y a un livre sur la table.", en: "There is a book on the table." },
        ],
      },
    ],
  },
  {
    n: 5,
    title: "To be and to have",
    goal: "Use être and avoir, say no, and describe people.",
    color: "gold",
    guide: [
      { h: "Être (to be)", p: "", table: [["je suis", "I am"], ["tu es", "you are (friend)"], ["il / elle est", "he / she is"], ["nous sommes", "we are"], ["vous êtes", "you are (polite / plural)"], ["ils / elles sont", "they are"]] },
      { h: "Avoir (to have)", p: "", table: [["j’ai", "I have"], ["tu as", "you have"], ["il / elle a", "he / she has"], ["nous avons", "we have"], ["vous avez", "you have"], ["ils / elles ont", "they have"]] },
      { h: "Saying no: ne … pas", p: "Put ne before the verb and pas after it: Je suis fatigué → Je ne suis pas fatigué. Before a vowel, ne becomes n’: Je n’ai pas de voiture." },
    ],
    lessons: [
      {
        id: "u5l1",
        title: "I am, you are",
        goal: "Use être with every person",
        icon: "user",
        items: [
          { fr: "je suis", en: "I am" },
          { fr: "tu es", en: "you are (friend)" },
          { fr: "il est", en: "he is" },
          { fr: "elle est", en: "she is" },
          { fr: "nous sommes", en: "we are" },
          { fr: "vous êtes", en: "you are (polite)" },
          { fr: "ils sont", en: "they are" },
        ],
        sentences: [
          { fr: "Je suis étudiant.", en: "I am a student." },
          { fr: "Elle est contente.", en: "She is happy." },
          { fr: "Nous sommes au Canada.", en: "We are in Canada." },
          { fr: "Vous êtes très gentil.", en: "You are very kind." },
        ],
      },
      {
        id: "u5l2",
        title: "I have",
        goal: "Use avoir with every person",
        icon: "user",
        items: [
          { fr: "j’ai", en: "I have" },
          { fr: "tu as", en: "you have (friend)" },
          { fr: "il a", en: "he has" },
          { fr: "nous avons", en: "we have" },
          { fr: "vous avez", en: "you have (polite)" },
          { fr: "ils ont", en: "they have" },
        ],
        sentences: [
          { fr: "J’ai une voiture.", en: "I have a car." },
          { fr: "Il a un chien.", en: "He has a dog." },
          { fr: "Nous avons deux enfants.", en: "We have two children." },
          { fr: "Vous avez un téléphone ?", en: "Do you have a phone?" },
        ],
      },
      {
        id: "u5l3",
        title: "Saying no",
        goal: "Make sentences negative with ne … pas",
        icon: "help",
        items: [
          { fr: "ne … pas", en: "not", emoji: "🚫" },
          { fr: "fatigué", en: "tired", emoji: "😴" },
          { fr: "occupé", en: "busy", emoji: "📆" },
          { fr: "pas de", en: "no / not any", emoji: "0️⃣", tip: "After a negative, un / une becomes de: J’ai une voiture → Je n’ai pas de voiture." },
        ],
        sentences: [
          { fr: "Je ne suis pas fatigué.", en: "I am not tired." },
          { fr: "Elle n’est pas occupée.", en: "She is not busy." },
          { fr: "Je n’ai pas de voiture.", en: "I don’t have a car." },
          { fr: "Ce n’est pas un chat.", en: "It’s not a cat." },
        ],
      },
      {
        id: "u5l4",
        title: "Describing people",
        goal: "Say what people are like",
        icon: "user",
        items: [
          { fr: "grand", en: "tall / big", emoji: "🦒", tip: "Feminine: grande." },
          { fr: "petit", en: "small / short", emoji: "🐭", tip: "Feminine: petite." },
          { fr: "content", en: "happy", emoji: "😄", tip: "Feminine: contente." },
          { fr: "gentil", en: "kind", emoji: "💛", tip: "Feminine: gentille." },
          { fr: "jeune", en: "young", emoji: "🧑" },
          { fr: "intelligent", en: "smart", emoji: "🧠" },
        ],
        sentences: [
          { fr: "Il est grand.", en: "He is tall." },
          { fr: "Elle est petite.", en: "She is short." },
          { fr: "Mon frère est très gentil.", en: "My brother is very kind." },
          { fr: "Nous sommes contents.", en: "We are happy." },
        ],
      },
    ],
  },
  {
    n: 6,
    title: "Everyday life",
    goal: "Talk about family, food, days, time and the weather.",
    color: "mint",
    guide: [
      { h: "My, your", p: "Mon / ma / mes = my. Use mon for masculine words (mon frère), ma for feminine (ma sœur), mes for plural (mes enfants)." },
      { h: "Ordering politely", p: "Je voudrais… (I would like…) is the polite way to order or ask for something: Je voudrais un café, s’il vous plaît." },
      { h: "Telling the time", p: "Quelle heure est-il ? = What time is it? Il est huit heures = It is eight o’clock. Canadians and the French often use the 24-hour clock: dix-huit heures = 6 p.m." },
    ],
    lessons: [
      {
        id: "u6l1",
        title: "Family",
        goal: "Name the people in your family",
        icon: "home",
        items: [
          { fr: "la mère", en: "the mother", emoji: "👩" },
          { fr: "le père", en: "the father", emoji: "👨" },
          { fr: "le frère", en: "the brother", emoji: "👦" },
          { fr: "la sœur", en: "the sister", emoji: "👧" },
          { fr: "le mari", en: "the husband", emoji: "🤵" },
          { fr: "la femme", en: "the wife / the woman", emoji: "👰" },
          { fr: "mon / ma", en: "my", emoji: "🫶" },
        ],
        sentences: [
          { fr: "Ma mère est gentille.", en: "My mother is kind." },
          { fr: "J’ai un frère et une sœur.", en: "I have a brother and a sister." },
          { fr: "Mon mari travaille au Canada.", en: "My husband works in Canada." },
        ],
      },
      {
        id: "u6l2",
        title: "Food and drinks",
        goal: "Order food and drinks politely",
        icon: "food",
        items: [
          { fr: "je voudrais", en: "I would like", emoji: "🙋" },
          { fr: "le pain", en: "the bread", emoji: "🥖" },
          { fr: "le thé", en: "the tea", emoji: "🍵" },
          { fr: "le riz", en: "the rice", emoji: "🍚" },
          { fr: "le poulet", en: "the chicken", emoji: "🍗" },
          { fr: "l’addition", en: "the bill", emoji: "🧾" },
        ],
        sentences: [
          { fr: "Je voudrais un thé, s’il vous plaît.", en: "I would like a tea, please." },
          { fr: "Je voudrais du riz et du poulet.", en: "I would like some rice and some chicken." },
          { fr: "L’addition, s’il vous plaît.", en: "The bill, please." },
        ],
      },
      {
        id: "u6l3",
        title: "Days and time",
        goal: "Say the days of the week and the time",
        icon: "clock",
        items: [
          { fr: "lundi", en: "Monday" },
          { fr: "mardi", en: "Tuesday" },
          { fr: "mercredi", en: "Wednesday" },
          { fr: "jeudi", en: "Thursday" },
          { fr: "vendredi", en: "Friday" },
          { fr: "samedi", en: "Saturday" },
          { fr: "dimanche", en: "Sunday" },
          { fr: "aujourd’hui", en: "today", emoji: "📍" },
          { fr: "demain", en: "tomorrow", emoji: "➡️" },
        ],
        sentences: [
          { fr: "Aujourd’hui, c’est lundi.", en: "Today is Monday." },
          { fr: "Quelle heure est-il ?", en: "What time is it?" },
          { fr: "Il est huit heures.", en: "It is eight o’clock." },
          { fr: "À demain, à dix heures.", en: "See you tomorrow, at ten o’clock." },
        ],
      },
      {
        id: "u6l4",
        title: "Weather and seasons",
        goal: "Talk about the weather — important in Canada!",
        icon: "sun",
        items: [
          { fr: "il fait froid", en: "it’s cold", emoji: "🥶" },
          { fr: "il fait chaud", en: "it’s hot", emoji: "🥵" },
          { fr: "il neige", en: "it’s snowing", emoji: "🌨️" },
          { fr: "il pleut", en: "it’s raining", emoji: "🌧️" },
          { fr: "l’hiver", en: "winter", emoji: "❄️" },
          { fr: "l’été", en: "summer", emoji: "☀️" },
        ],
        sentences: [
          { fr: "En hiver, il fait froid.", en: "In winter, it’s cold." },
          { fr: "Aujourd’hui, il neige.", en: "Today, it’s snowing." },
          { fr: "En été, il fait chaud.", en: "In summer, it’s hot." },
        ],
      },
    ],
  },
  {
    n: 7,
    title: "Daily verbs and questions",
    goal: "Say what you do, ask questions and talk about life in Canada.",
    color: "maple",
    guide: [
      { h: "Regular -er verbs", p: "Most French verbs end in -er (parler, travailler, habiter). Drop -er and add the ending. The je, tu, il and ils forms all sound the same!", table: [["je parle", "I speak"], ["tu parles", "you speak"], ["il / elle parle", "he / she speaks"], ["nous parlons", "we speak"], ["vous parlez", "you speak"], ["ils parlent", "they speak"]] },
      { h: "Question words", p: "", table: [["Où ?", "Where?"], ["Quand ?", "When?"], ["Comment ?", "How?"], ["Combien ?", "How much / many?"], ["Pourquoi ?", "Why?"], ["Qui ?", "Who?"]] },
      { h: "Yes / no questions", p: "The easiest way: add Est-ce que in front of a sentence. Vous parlez français → Est-ce que vous parlez français ? In speech, you can also just raise your voice at the end." },
    ],
    lessons: [
      {
        id: "u7l1",
        title: "I speak, I work",
        goal: "Use everyday -er verbs",
        icon: "run",
        items: [
          { fr: "parler", en: "to speak" },
          { fr: "travailler", en: "to work (do a job)" },
          { fr: "habiter", en: "to live (somewhere)" },
          { fr: "aimer", en: "to like / to love" },
          { fr: "étudier", en: "to study" },
          { fr: "chercher", en: "to look for" },
        ],
        sentences: [
          { fr: "Je travaille dans un bureau.", en: "I work in an office." },
          { fr: "Elle habite à Toronto.", en: "She lives in Toronto." },
          { fr: "Nous aimons le Canada.", en: "We love Canada." },
          { fr: "Vous parlez français ?", en: "Do you speak French?" },
        ],
      },
      {
        id: "u7l2",
        title: "I go, I do",
        goal: "Use aller and faire",
        icon: "run",
        items: [
          { fr: "je vais", en: "I go / I’m going" },
          { fr: "tu vas", en: "you go" },
          { fr: "il va", en: "he goes" },
          { fr: "je fais", en: "I do / I make" },
          { fr: "au travail", en: "to / at work (the place)", emoji: "💼" },
          { fr: "à l’école", en: "to school", emoji: "🏫" },
        ],
        sentences: [
          { fr: "Je vais au travail.", en: "I’m going to work." },
          { fr: "Il va à l’école.", en: "He goes to school." },
          { fr: "Je fais du sport.", en: "I do sport." },
          { fr: "Qu’est-ce que tu fais ?", en: "What are you doing?" },
        ],
      },
      {
        id: "u7l3",
        title: "Asking questions",
        goal: "Ask where, when, how and why",
        icon: "help",
        items: [
          { fr: "où", en: "where", emoji: "📍" },
          { fr: "quand", en: "when", emoji: "⏰" },
          { fr: "comment", en: "how", emoji: "🛠️" },
          { fr: "pourquoi", en: "why", emoji: "❓" },
          { fr: "qui", en: "who", emoji: "👤" },
          { fr: "est-ce que", en: "(turns a sentence into a question)", emoji: "🔄" },
        ],
        sentences: [
          { fr: "Où est la gare ?", en: "Where is the station?" },
          { fr: "Quand est-ce que tu travailles ?", en: "When do you work?" },
          { fr: "Pourquoi tu apprends le français ?", en: "Why are you learning French?" },
          { fr: "Est-ce que vous parlez anglais ?", en: "Do you speak English?" },
        ],
      },
      {
        id: "u7l4",
        title: "Life in Canada",
        goal: "Talk about moving to and living in Canada",
        icon: "maple",
        items: [
          { fr: "j’apprends le français", en: "I’m learning French", emoji: "📚" },
          { fr: "un appartement", en: "an apartment", emoji: "🏢" },
          { fr: "un emploi", en: "a job", emoji: "💼" },
          { fr: "la ville", en: "the city", emoji: "🏙️" },
          { fr: "immigrer", en: "to immigrate", emoji: "✈️" },
          { fr: "la résidence permanente", en: "permanent residence", emoji: "🍁" },
        ],
        sentences: [
          { fr: "J’apprends le français pour le Canada.", en: "I’m learning French for Canada." },
          { fr: "Je cherche un appartement à Montréal.", en: "I’m looking for an apartment in Montreal." },
          { fr: "Je voudrais immigrer au Canada.", en: "I would like to immigrate to Canada." },
          { fr: "Je cherche un emploi.", en: "I’m looking for a job." },
        ],
      },
    ],
  },
];

export const ALL_LESSONS: Lesson[] = UNITS.flatMap((u) => u.lessons);
export const LESSON_COUNT = ALL_LESSONS.length;
export const CHECKPOINT_ID = "final";

export function lessonById(id: string) {
  return ALL_LESSONS.find((l) => l.id === id) ?? null;
}
export function unitOf(lessonId: string) {
  return UNITS.find((u) => u.lessons.some((l) => l.id === lessonId)) ?? null;
}
