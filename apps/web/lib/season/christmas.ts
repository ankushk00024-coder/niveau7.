/**
 * Christmas season for Parlé 7 ("Noël en français"). Pure: dates in, answers out (tested).
 * Decorations run from 1 December to 6 January (Epiphany / la fête des Rois, when French and Québec homes take decorations
 * down). The advent calendar has 24 doors, one per day 1–24 December; a door opens on its day, in the learner's own time
 * zone, and stays open until the season ends.
 */

export const OFF_KEY = "p7.xmas.off"; // device: "1" = the learner turned decorations off
export const CAUGHT_KEY = "p7.xmas.caught"; // device: words caught in the snow (JSON array of ids)
export const ADVENT_KEY = "p7.xmas.advent"; // device: doors opened (JSON array of day numbers)

/** In season: 1 Dec – 6 Jan (local date). */
export function inSeason(d: Date): boolean {
  const m = d.getMonth(); // 0-based
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

/** Days until Christmas Eve night (0 on the 24th and 25th, null outside December). */
export function daysToChristmas(d: Date): number | null {
  if (d.getMonth() !== 11) return null;
  return Math.max(0, 25 - d.getDate());
}

/** Advent door `day` (1–24) can open on date `d`. In January every door is open (catch up after the holidays). */
export function doorOpen(day: number, d: Date): boolean {
  if (day < 1 || day > 24) return false;
  if (d.getMonth() === 0) return inSeason(d);
  return d.getMonth() === 11 && d.getDate() >= day;
}

/** Today's door (1–24) or null. */
export function todaysDoor(d: Date): number | null {
  return d.getMonth() === 11 && d.getDate() <= 24 ? d.getDate() : null;
}

export type Lang = { en: string; fr: string };
export interface AdventWord {
  day: number;
  word: string; // French, with article
  en: string;
  emoji: string;
  /** a short French sentence using it */
  example: string;
  exampleEn: string;
  /** something true about Christmas in France or Québec */
  note: Lang;
}

/** 24 doors — words a TEF/TCF learner can actually use, each with a real custom from France or Québec. */
export const ADVENT: AdventWord[] = [
  { day: 1, word: "Noël", en: "Christmas", emoji: "🎄", example: "Joyeux Noël à toute la famille !", exampleEn: "Merry Christmas to the whole family!", note: { en: "“Noël” comes from the Latin “natalis” (birth). In Québec you’ll also hear “les Fêtes” for the whole holiday season.", fr: "« Noël » vient du latin « natalis » (naissance). Au Québec, on dit aussi « les Fêtes » pour toute la période." } },
  { day: 2, word: "le sapin", en: "the fir tree / Christmas tree", emoji: "🌲", example: "Nous décorons le sapin ce soir.", exampleEn: "We’re decorating the tree tonight.", note: { en: "Alsace, in eastern France, has one of the oldest written mentions of a decorated Christmas tree, from 1521 in Sélestat.", fr: "L’Alsace possède l’une des plus anciennes mentions écrites d’un sapin décoré, en 1521 à Sélestat." } },
  { day: 3, word: "la neige", en: "snow", emoji: "❄️", example: "Il neige depuis ce matin !", exampleEn: "It’s been snowing since this morning!", note: { en: "Québec gets a lot of snow: Québec City averages about 3 metres a winter.", fr: "Le Québec reçoit beaucoup de neige : la ville de Québec en reçoit environ 3 mètres par hiver en moyenne." } },
  { day: 4, word: "le Père Noël", en: "Santa Claus", emoji: "🎅", example: "Le Père Noël passe par la cheminée.", exampleEn: "Santa comes down the chimney.", note: { en: "Canada Post answers letters to Santa: the address is Santa Claus, North Pole, H0H 0H0, and he replies in French or English.", fr: "Postes Canada répond aux lettres au Père Noël : l’adresse est Père Noël, Pôle Nord, H0H 0H0, et il répond en français ou en anglais." } },
  { day: 5, word: "un cadeau", en: "a present", emoji: "🎁", example: "J’ai emballé tous les cadeaux.", exampleEn: "I’ve wrapped all the presents.", note: { en: "Plural: des cadeaux (with an x). Most nouns in -eau take -x in the plural: un gâteau, des gâteaux.", fr: "Au pluriel : des cadeaux (avec un x). La plupart des noms en -eau prennent un x : un gâteau, des gâteaux." } },
  { day: 6, word: "la Saint-Nicolas", en: "St Nicholas’ Day (6 Dec)", emoji: "🍬", example: "À la Saint-Nicolas, les enfants reçoivent des bonbons.", exampleEn: "On St Nicholas’ Day, children get sweets.", note: { en: "Today, 6 December, is St Nicholas’ Day, celebrated in eastern France (Lorraine, Alsace) with gingerbread and parades.", fr: "Aujourd’hui, le 6 décembre, c’est la Saint-Nicolas, fêtée dans l’est de la France (Lorraine, Alsace) avec pain d’épices et défilés." } },
  { day: 7, word: "les guirlandes", en: "tinsel / string lights", emoji: "✨", example: "On accroche des guirlandes lumineuses à la fenêtre.", exampleEn: "We hang string lights in the window.", note: { en: "“Une guirlande lumineuse” is a string of lights; “une guirlande” alone is often tinsel or a garland.", fr: "« Une guirlande lumineuse », ce sont des lumières ; « une guirlande » seule est souvent une décoration." } },
  { day: 8, word: "la fête des Lumières", en: "the Festival of Lights", emoji: "🕯️", example: "Lyon brille pendant la fête des Lumières.", exampleEn: "Lyon shines during the Festival of Lights.", note: { en: "Since 1852, people in Lyon put candles in their windows around 8 December; today it’s a huge light festival.", fr: "Depuis 1852, les Lyonnais posent des bougies aux fenêtres autour du 8 décembre ; c’est aujourd’hui un grand festival de lumières." } },
  { day: 9, word: "le marché de Noël", en: "the Christmas market", emoji: "🏘️", example: "On boit du chocolat chaud au marché de Noël.", exampleEn: "We drink hot chocolate at the Christmas market.", note: { en: "Strasbourg’s Christkindelsmärik dates from 1570 and calls itself the capital of Christmas.", fr: "Le Christkindelsmärik de Strasbourg date de 1570 et se dit la capitale de Noël." } },
  { day: 10, word: "une étoile", en: "a star", emoji: "⭐", example: "Il y a une étoile en haut du sapin.", exampleEn: "There’s a star at the top of the tree.", note: { en: "Feminine: une étoile. Remember “une étoile filante” = a shooting star.", fr: "Féminin : une étoile. Retenez « une étoile filante »." } },
  { day: 11, word: "le chocolat chaud", en: "hot chocolate", emoji: "☕", example: "Je voudrais un chocolat chaud, s’il vous plaît.", exampleEn: "I’d like a hot chocolate, please.", note: { en: "“Je voudrais…, s’il vous plaît” is the polite way to order — perfect for a TEF speaking role-play.", fr: "« Je voudrais…, s’il vous plaît » est la formule polie pour commander, idéale à l’oral du TEF." } },
  { day: 12, word: "les patins", en: "skates", emoji: "⛸️", example: "On va patiner sur le canal Rideau ?", exampleEn: "Shall we go skating on the Rideau Canal?", note: { en: "In winter, Ottawa’s Rideau Canal becomes a 7.8 km skateway, one of the longest in the world.", fr: "L’hiver, le canal Rideau à Ottawa devient une patinoire de 7,8 km, l’une des plus longues au monde." } },
  { day: 13, word: "Sainte-Lucie", en: "St Lucy’s Day (13 Dec)", emoji: "🌟", example: "Le 13 décembre, c’est la Sainte-Lucie.", exampleEn: "13 December is St Lucy’s Day.", note: { en: "An old French saying: “À la Sainte-Luce, les jours croissent du saut d’une puce” — after it, days grow by a flea’s hop.", fr: "Un vieux dicton : « À la Sainte-Luce, les jours croissent du saut d’une puce. »" } },
  { day: 14, word: "le bonhomme de neige", en: "the snowman", emoji: "⛄", example: "Les enfants font un bonhomme de neige.", exampleEn: "The children are making a snowman.", note: { en: "Québec’s Winter Carnival mascot is Bonhomme, a snowman with a red cap, since 1955.", fr: "La mascotte du Carnaval de Québec est Bonhomme, un bonhomme de neige au bonnet rouge, depuis 1955." } },
  { day: 15, word: "la carte de vœux", en: "the greeting card", emoji: "💌", example: "J’écris une carte de vœux à mes amis.", exampleEn: "I’m writing a greeting card to my friends.", note: { en: "In France, “les vœux” are sent until the end of January. Useful phrase: “Meilleurs vœux pour la nouvelle année !”", fr: "En France, on envoie ses vœux jusqu’à fin janvier : « Meilleurs vœux pour la nouvelle année ! »" } },
  { day: 16, word: "la crèche", en: "the nativity scene", emoji: "⭐", example: "Ma grand-mère installe la crèche chaque année.", exampleEn: "My grandmother sets up the nativity scene every year.", note: { en: "In Provence, nativity scenes have “santons”, small clay figures of village people. “La crèche” also means daycare!", fr: "En Provence, les crèches ont des santons, petites figurines d’argile. « La crèche », c’est aussi la garderie !" } },
  { day: 17, word: "la bûche de Noël", en: "the Yule log cake", emoji: "🍰", example: "Au dessert, on mange une bûche au chocolat.", exampleEn: "For dessert, we eat a chocolate Yule log.", note: { en: "The bûche is a rolled sponge cake shaped like a log — the classic French Christmas dessert.", fr: "La bûche est un gâteau roulé en forme de bûche, le dessert de Noël classique en France." } },
  { day: 18, word: "la tourtière", en: "Québec meat pie", emoji: "🥧", example: "Au Québec, on sert la tourtière au réveillon.", exampleEn: "In Québec, meat pie is served at the Christmas Eve dinner.", note: { en: "Tourtière, a spiced meat pie, is a Québec holiday classic, often served with ketchup aux fruits.", fr: "La tourtière, une tarte à la viande épicée, est un classique des Fêtes au Québec." } },
  { day: 19, word: "les vacances de Noël", en: "the Christmas holidays", emoji: "🧳", example: "Pendant les vacances, je révise mon français.", exampleEn: "During the holidays, I’m reviewing my French.", note: { en: "“Les vacances” is always plural. Ten minutes a day over the holidays keeps your streak — and your level — alive.", fr: "« Les vacances » est toujours au pluriel. Dix minutes par jour pendant les vacances gardent votre série et votre niveau." } },
  { day: 20, word: "emballer", en: "to wrap", emoji: "🎀", example: "Tu peux m’aider à emballer ce cadeau ?", exampleEn: "Can you help me wrap this present?", note: { en: "Opposite: déballer (to unwrap). The paper is “le papier cadeau”.", fr: "Le contraire : déballer. Le papier, c’est « le papier cadeau »." } },
  { day: 21, word: "le solstice d’hiver", en: "the winter solstice", emoji: "🌙", example: "Le 21 décembre est le jour le plus court de l’année.", exampleEn: "21 December is the shortest day of the year.", note: { en: "Around 21 December: the longest night in the northern hemisphere. From now on, days get longer.", fr: "Vers le 21 décembre : la nuit la plus longue de l’hémisphère nord. Ensuite, les jours rallongent." } },
  { day: 22, word: "les retrouvailles", en: "the reunion (of family/friends)", emoji: "🤗", example: "Les retrouvailles en famille, c’est le plus beau cadeau.", exampleEn: "Getting together as a family is the best present.", note: { en: "A lovely word with no single English equivalent: the joy of seeing people again after time apart.", fr: "Un beau mot sans équivalent exact en anglais : la joie de se revoir après une séparation." } },
  { day: 23, word: "la messe de minuit", en: "midnight Mass", emoji: "🔔", example: "Ils vont à la messe de minuit le 24.", exampleEn: "They go to midnight Mass on the 24th.", note: { en: "In Québec the réveillon traditionally followed midnight Mass, with a big meal late into the night.", fr: "Au Québec, le réveillon suivait traditionnellement la messe de minuit, avec un grand repas tard dans la nuit." } },
  { day: 24, word: "le réveillon", en: "Christmas Eve dinner", emoji: "🥂", example: "Bon réveillon et joyeux Noël !", exampleEn: "Have a lovely Christmas Eve and merry Christmas!", note: { en: "“Réveillon” comes from “réveiller” (to wake): a long night meal on 24 December — and again on 31 December for the New Year.", fr: "« Réveillon » vient de « réveiller » : un long repas de nuit le 24 décembre, et de nouveau le 31 pour le Nouvel An." } },
];

/** Words that drift down in the snow and can be caught (tapped). Short and useful. */
export const SNOW_WORDS: { id: string; fr: string; en: string }[] = [
  { id: "neige", fr: "la neige", en: "snow" },
  { id: "flocon", fr: "un flocon", en: "a snowflake" },
  { id: "etoile", fr: "une étoile", en: "a star" },
  { id: "sapin", fr: "le sapin", en: "the Christmas tree" },
  { id: "cadeau", fr: "un cadeau", en: "a present" },
  { id: "pere-noel", fr: "le Père Noël", en: "Santa Claus" },
  { id: "traineau", fr: "le traîneau", en: "the sleigh" },
  { id: "renne", fr: "un renne", en: "a reindeer" },
  { id: "cloche", fr: "une cloche", en: "a bell" },
  { id: "bougie", fr: "une bougie", en: "a candle" },
  { id: "hiver", fr: "l’hiver", en: "winter" },
  { id: "froid", fr: "il fait froid", en: "it’s cold" },
  { id: "tuque", fr: "une tuque", en: "a winter hat (Québec)" },
  { id: "mitaines", fr: "des mitaines", en: "mittens (Québec)" },
  { id: "joie", fr: "la joie", en: "joy" },
  { id: "fete", fr: "la fête", en: "the party / celebration" },
  { id: "chocolat", fr: "le chocolat chaud", en: "hot chocolate" },
  { id: "guirlande", fr: "une guirlande", en: "a garland" },
  { id: "bonhomme", fr: "le bonhomme de neige", en: "the snowman" },
  { id: "voeux", fr: "meilleurs vœux", en: "best wishes" },
];

export function readList(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" || typeof x === "number").map(String).slice(0, 200) : [];
  } catch {
    return [];
  }
}

/**
 * How much Christmas a screen gets. `calm` = light snow only, no sleigh or word flakes. The ❄ button is hidden where a bottom
 * bar holds the screen's own buttons (it covered "Back"), and the sign-up steps have no lights: their progress bar sits there.
 * Teachers at work get none: a full screen of moving snow took their dashboard from 60 to about 25 frames a second.
 */
export function decorFor(path: string, focus: boolean) {
  const steps = /^\/onboarding(\/|$)/.test(path);
  const task = focus || steps || /^\/app\/(speak\/(session|TEF_|TCF_)|mock\/)/.test(path);
  const none = /^\/teach\/./.test(path);
  return { none, calm: task || path.startsWith("/admin"), lights: !steps, button: !task };
}
