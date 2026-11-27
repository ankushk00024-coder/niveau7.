/**
 * Shadow Studio (PRD M8) — PREVIEW scoring. The learner listens, repeats, and we compare what the
 * recogniser heard with the target sentence word by word. Each target word is tagged with the
 * sounds that trip learners up (nasal vowels, French /ʁ/, liaison, u vs ou, closed é); a sound’s
 * score is the share of its words that came through intact. Production replaces this with
 * acoustic phoneme scoring from the fr-CA speech provider behind the same result shape.
 */
import type { PhonemeKey, ShadowResult, ShadowSentence, ShadowWord } from "@/lib/types";

export const STUDIO_SENTENCES: ShadowSentence[] = [
  { id: "sh-a1", fr: "Bonjour, je m’appelle Sara.", en: "Hello, my name is Sara.", source: "studio", level: 2 },
  { id: "sh-a2", fr: "J’habite à Toronto avec ma famille.", en: "I live in Toronto with my family.", source: "studio", level: 2 },
  { id: "sh-a3", fr: "Il fait froid aujourd’hui.", en: "It’s cold today.", source: "studio", level: 2 },
  { id: "sh-a4", fr: "Je voudrais un café, s’il vous plaît.", en: "I’d like a coffee, please.", source: "studio", level: 2.5 },
  { id: "sh-a5", fr: "Où est la station de métro ?", en: "Where is the metro station?", source: "studio", level: 3 },
  { id: "sh-a6", fr: "Mon fils va à l’école en bus.", en: "My son goes to school by bus.", source: "studio", level: 3 },
  { id: "sh-01", fr: "Je voudrais un rendez-vous demain matin.", en: "I’d like an appointment tomorrow morning.", source: "studio", level: 4 },
  { id: "sh-02", fr: "Les enfants sont allés au parc avec leurs amis.", en: "The children went to the park with their friends.", source: "studio", level: 5 },
  { id: "sh-03", fr: "Tu as tout ce qu’il te faut pour la route ?", en: "Do you have everything you need for the road?", source: "studio", level: 5 },
  { id: "sh-04", fr: "Il pleut souvent à Vancouver en novembre.", en: "It often rains in Vancouver in November.", source: "studio", level: 4 },
  { id: "sh-05", fr: "Nous avons trouvé un appartement près du centre-ville.", en: "We found an apartment near downtown.", source: "studio", level: 5 },
  { id: "sh-06", fr: "Est-ce que vous avez réservé une table pour ce soir ?", en: "Did you book a table for tonight?", source: "studio", level: 5 },
  { id: "sh-07", fr: "Le train pour Montréal part dans un quart d’heure.", en: "The train to Montréal leaves in a quarter of an hour.", source: "studio", level: 5 },
  { id: "sh-08", fr: "Je pense que le télétravail rend les employés plus heureux.", en: "I think remote work makes employees happier.", source: "studio", level: 6 },
  { id: "sh-09", fr: "Pourriez-vous répéter plus lentement, s’il vous plaît ?", en: "Could you repeat more slowly, please?", source: "studio", level: 6 },
  { id: "sh-10", fr: "En hiver, il faut sortir malgré le froid et la neige.", en: "In winter, you have to go out despite the cold and the snow.", source: "studio", level: 6 },
  { id: "sh-11", fr: "Elles ont acheté du pain et des croissants ce matin.", en: "They bought bread and croissants this morning.", source: "studio", level: 5 },
  { id: "sh-12", fr: "Cependant, les loyers continuent d’augmenter partout au pays.", en: "However, rents keep rising across the country.", source: "studio", level: 7 },
  { id: "sh-13", fr: "Mon voisin travaille à l’hôpital depuis vingt ans.", en: "My neighbour has worked at the hospital for twenty years.", source: "studio", level: 6 },
  { id: "sh-14", fr: "Il faut que tu prennes une décision avant lundi.", en: "You need to make a decision before Monday.", source: "studio", level: 7 },
  { id: "sh-15", fr: "Ils étaient très contents de recevoir de bonnes nouvelles.", en: "They were very happy to receive good news.", source: "studio", level: 6 },
  { id: "sh-16", fr: "Une rue tranquille, un jardin fleuri et un loyer abordable.", en: "A quiet street, a garden in bloom and an affordable rent.", source: "studio", level: 7 },
];

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[«»"“”.,!?;:…()]/g, " ")
    .replace(/\s+-\s+/g, " ")
    .trim();

export function words(s: string) {
  return clean(s).split(/\s+/).filter(Boolean);
}

const LIAISON_TRIGGERS = new Set(["les", "des", "ces", "mes", "tes", "ses", "nos", "vos", "leurs", "nous", "vous", "ils", "elles", "un", "on", "en", "deux", "trois", "six", "dix", "petit", "grand", "très", "plus", "bien", "quand", "dans", "chez", "sans", "aux", "est", "sont", "ont", "mon", "ton", "son", "aucun", "tout", "bon"]);
const VOWEL_START = /^[aeiouyhàâäéèêëîïôöùûü]/;

/** Sounds each target word exercises (`next` = following word, for liaison). */
export function soundsIn(word: string, next?: string): PhonemeKey[] {
  const w = word.replace(/^[a-z]'/, ""); // l'ami → ami
  const out = new Set<PhonemeKey>();
  if (/(an|am|en|em|on|om|in|im|ain|ein|un|um|aim|ien)(?![aeiouyéèênm])/.test(w)) out.add("nasal");
  if (/r/.test(w)) out.add("r");
  if (next && LIAISON_TRIGGERS.has(word) && VOWEL_START.test(next)) out.add("liaison");
  if (/ou/.test(w) || /(^|[^aoeqg])u(?!n(?![aeiouy]))/.test(w.replace(/ou/g, ""))) out.add("u_ou");
  if (/é|(er|ez)$/.test(w) && w.length > 2) out.add("e_closed");
  return [...out];
}

function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Word-level alignment (edit distance over words; a near-miss counts as “changed”). */
export function alignWords(target: string[], heard: string[]): ShadowWord[] {
  const n = target.length;
  const m = heard.length;
  // integer costs (×10) so the backtrack can compare exactly: match 0, near-miss 6, other 10, gap 10
  const cost = (i: number, j: number) => (target[i] === heard[j] ? 0 : lev(target[i], heard[j]) <= Math.max(1, Math.floor(target[i].length / 3)) ? 6 : 10);
  const D = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i][0] = i * 10;
  for (let j = 1; j <= m; j++) D[0][j] = j * 10;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 10, D[i][j - 1] + 10, D[i - 1][j - 1] + cost(i - 1, j - 1));
  const out: ShadowWord[] = [];
  let i = n;
  let j = m;
  while (i > 0) {
    if (j > 0 && D[i][j] === D[i - 1][j - 1] + cost(i - 1, j - 1)) {
      out.unshift({ word: target[i - 1], status: target[i - 1] === heard[j - 1] ? "ok" : "changed", heard: heard[j - 1] });
      i--;
      j--;
    } else if (D[i][j] === D[i - 1][j] + 10) {
      out.unshift({ word: target[i - 1], status: "missed", heard: null });
      i--;
    } else j--;
  }
  return out;
}

export function modelMs(sentence: string, speed = 1) {
  return Math.round((words(sentence).length / 2.7 / speed) * 1000) + 300;
}

export function scoreShadow(args: { sentence: ShadowSentence; heard: string; durationMs: number; input: "voice" | "typed"; id: string; at: string }): ShadowResult {
  const target = words(args.sentence.fr);
  const heardW = words(args.heard);
  const aligned = alignWords(target, heardW);
  const okCount = aligned.filter((w) => w.status === "ok").length;
  const by: Partial<Record<PhonemeKey, { ok: number; total: number; words: string[] }>> = {};
  aligned.forEach((w, i) => {
    for (const k of soundsIn(target[i], target[i + 1])) {
      const e = (by[k] ??= { ok: 0, total: 0, words: [] });
      e.total++;
      // a liaison only lands if both words of the pair came through
      const okHere = w.status === "ok" && (k !== "liaison" || aligned[i + 1]?.status === "ok");
      if (okHere) e.ok++;
      else e.words.push(k === "liaison" ? `${target[i]} ${target[i + 1] ?? ""}`.trim() : target[i]);
    }
  });
  const phonemes = (Object.entries(by) as [PhonemeKey, { ok: number; total: number; words: string[] }][])
    .map(([key, v]) => ({ key, score: Math.round((v.ok / v.total) * 100), words: v.words }))
    .sort((a, b) => a.score - b.score || b.words.length - a.words.length);
  const model = modelMs(args.sentence.fr);
  const dur = Math.max(1, args.durationMs || model);
  return {
    id: args.id,
    sentence_id: args.sentence.id,
    at: args.at,
    input: args.input,
    heard: args.heard,
    words: aligned,
    accuracy: target.length ? Math.round((okCount / target.length) * 100) : 0,
    phonemes,
    duration_ms: dur,
    model_ms: model,
    pace: Math.round((dur / model) * 100) / 100,
    wpm: Math.round(target.length / (dur / 60000)),
  };
}

export const PHONEME_LABEL: Record<PhonemeKey, { en: string; fr: string; ipa: string }> = {
  nasal: { en: "Nasal vowels", fr: "Voyelles nasales", ipa: "ɑ̃ ɔ̃ ɛ̃" },
  r: { en: "French R", fr: "Le R français", ipa: "ʁ" },
  liaison: { en: "Liaison", fr: "Liaison", ipa: "‿" },
  u_ou: { en: "u vs ou", fr: "u ou ou", ipa: "y / u" },
  e_closed: { en: "Closed é", fr: "é fermé", ipa: "e" },
};

export const PHONEME_TIP: Record<PhonemeKey, { en: string; fr: string }> = {
  nasal: { en: "Let the air through your nose and don’t pronounce the n: « an » in « enfant », « on » in « bonjour ».", fr: "Laissez passer l’air par le nez et ne prononcez pas le n : « an » dans « enfant », « on » dans « bonjour »." },
  r: { en: "The French R is made in the throat, like a soft gargle — not rolled with the tongue.", fr: "Le R français se fait dans la gorge, comme un léger gargarisme — on ne roule pas la langue." },
  liaison: { en: "Link a silent final consonant to the next vowel: « les amis » sounds like « lé-z-ami ».", fr: "Reliez la consonne finale muette à la voyelle suivante : « les amis » se dit « lé-z-ami »." },
  u_ou: { en: "For u (tu), say “ee” with rounded lips; ou (tout) is like “oo”.", fr: "Pour u (tu), dites « i » les lèvres arrondies ; ou (tout) se dit comme « ou » bien rond." },
  e_closed: { en: "é and -er/-ez endings are a short, closed “ay” — no glide at the end.", fr: "é et les finales en -er/-ez : un « é » court et fermé, sans glissement." },
};
