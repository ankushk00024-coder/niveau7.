/**
 * L1 Coach glossaries (PRD M8 — `packages/agents/glossaries` in the target layout).
 * Grammar terms and pronunciation tips in the learner’s first language, used by the Coach so it
 * names things the way the learner learned them at school. Every entry starts as an AI-assisted
 * DRAFT and is shown with that label until a native-speaker reviewer approves it in /admin/l1.
 */
import type { PhonemeKey } from "@/lib/types";

export const COACH_L1 = ["hi", "pa", "ur", "tl", "zh", "ar", "fa", "es", "pt"] as const;
export type CoachL1 = (typeof COACH_L1)[number];
export const RTL: CoachL1[] = ["ur", "ar", "fa"];
export const L1_NAME: Record<CoachL1, string> = { hi: "हिन्दी", pa: "ਪੰਜਾਬੀ", ur: "اردو", tl: "Tagalog", zh: "中文", ar: "العربية", fa: "فارسی", es: "Español", pt: "Português" };

export type TermKey = "verb" | "noun" | "adjective" | "agreement" | "gender" | "plural" | "past_tense" | "imperfect" | "subjunctive" | "connector" | "pronoun" | "preposition" | "negation" | "accent_mark";
export const TERM_EN: Record<TermKey, { en: string; fr: string }> = {
  verb: { en: "verb", fr: "verbe" },
  noun: { en: "noun", fr: "nom" },
  adjective: { en: "adjective", fr: "adjectif" },
  agreement: { en: "agreement", fr: "accord" },
  gender: { en: "gender", fr: "genre" },
  plural: { en: "plural", fr: "pluriel" },
  past_tense: { en: "passé composé (past)", fr: "passé composé" },
  imperfect: { en: "imparfait (imperfect)", fr: "imparfait" },
  subjunctive: { en: "subjunctive", fr: "subjonctif" },
  connector: { en: "connector", fr: "connecteur" },
  pronoun: { en: "pronoun", fr: "pronom" },
  preposition: { en: "preposition", fr: "préposition" },
  negation: { en: "negation", fr: "négation" },
  accent_mark: { en: "accent mark (é, è)", fr: "accent (é, è)" },
};

export const TERMS: Record<CoachL1, Record<TermKey, string>> = {
  hi: { verb: "क्रिया", noun: "संज्ञा", adjective: "विशेषण", agreement: "मेल (अन्विति)", gender: "लिंग", plural: "बहुवचन", past_tense: "भूतकाल (passé composé)", imperfect: "अपूर्ण भूतकाल", subjunctive: "संभावनार्थ (subjonctif)", connector: "संयोजक शब्द", pronoun: "सर्वनाम", preposition: "पूर्वसर्ग", negation: "निषेध", accent_mark: "उच्चारण चिह्न (é, è)" },
  pa: { verb: "ਕਿਰਿਆ", noun: "ਨਾਂਵ", adjective: "ਵਿਸ਼ੇਸ਼ਣ", agreement: "ਮੇਲ", gender: "ਲਿੰਗ", plural: "ਬਹੁਵਚਨ", past_tense: "ਭੂਤਕਾਲ (passé composé)", imperfect: "ਅਪੂਰਨ ਭੂਤਕਾਲ", subjunctive: "ਸੰਭਾਵਨਾਰਥ (subjonctif)", connector: "ਜੋੜਨ ਵਾਲੇ ਸ਼ਬਦ", pronoun: "ਪੜਨਾਂਵ", preposition: "ਸੰਬੰਧਕ", negation: "ਨਾਂਹ-ਵਾਚਕ", accent_mark: "ਲਹਿਜਾ ਚਿੰਨ੍ਹ (é, è)" },
  ur: { verb: "فعل", noun: "اسم", adjective: "صفت", agreement: "مطابقت", gender: "جنس", plural: "جمع", past_tense: "ماضی (passé composé)", imperfect: "ماضی استمراری", subjunctive: "صیغۂ تمنائی (subjonctif)", connector: "ربط کے الفاظ", pronoun: "ضمیر", preposition: "حرفِ جار", negation: "نفی", accent_mark: "اعرابی نشان (é، è)" },
  tl: { verb: "pandiwa", noun: "pangngalan", adjective: "pang-uri", agreement: "pagkakatugma (agreement)", gender: "kasarian (panlalaki/pambabae)", plural: "maramihan", past_tense: "pangnagdaan (passé composé)", imperfect: "imperpekto (patuloy na nakaraan)", subjunctive: "subjunctive (pagnanais o pag-aalinlangan)", connector: "pang-ugnay", pronoun: "panghalip", preposition: "pang-ukol", negation: "pagtanggi (negasyon)", accent_mark: "tuldik (é, è)" },
  zh: { verb: "动词", noun: "名词", adjective: "形容词", agreement: "性数配合", gender: "阴阳性", plural: "复数", past_tense: "复合过去时", imperfect: "未完成过去时", subjunctive: "虚拟式", connector: "连接词", pronoun: "代词", preposition: "介词", negation: "否定", accent_mark: "重音符号（é、è）" },
  ar: { verb: "فعل", noun: "اسم", adjective: "صفة", agreement: "المطابقة", gender: "التذكير والتأنيث", plural: "الجمع", past_tense: "الماضي المركّب", imperfect: "الماضي الناقص", subjunctive: "صيغة الشرط والتمني (subjonctif)", connector: "أدوات الربط", pronoun: "ضمير", preposition: "حرف جر", negation: "النفي", accent_mark: "علامة النبر (é، è)" },
  fa: { verb: "فعل", noun: "اسم", adjective: "صفت", agreement: "مطابقت", gender: "جنس دستوری", plural: "جمع", past_tense: "گذشتهٔ مرکب", imperfect: "گذشتهٔ استمراری", subjunctive: "وجه التزامی", connector: "حرف ربط", pronoun: "ضمیر", preposition: "حرف اضافه", negation: "منفی‌سازی", accent_mark: "علامت آوایی (é، è)" },
  es: { verb: "verbo", noun: "sustantivo", adjective: "adjetivo", agreement: "concordancia", gender: "género", plural: "plural", past_tense: "pretérito perfecto compuesto (passé composé)", imperfect: "pretérito imperfecto", subjunctive: "subjuntivo", connector: "conector", pronoun: "pronombre", preposition: "preposición", negation: "negación", accent_mark: "tilde (é, è)" },
  pt: { verb: "verbo", noun: "substantivo", adjective: "adjetivo", agreement: "concordância", gender: "gênero", plural: "plural", past_tense: "pretérito perfeito composto (passé composé)", imperfect: "pretérito imperfeito", subjunctive: "subjuntivo", connector: "conector", pronoun: "pronome", preposition: "preposição", negation: "negação", accent_mark: "acento gráfico (é, è)" },
};

export const PHONEME_TIPS_L1: Record<CoachL1, Record<PhonemeKey, string>> = {
  hi: {
    nasal: "नासिक्य स्वर (an, on, in): हवा नाक से निकलने दें और n का उच्चारण न करें।",
    r: "फ्रेंच R गले से बोला जाता है, हल्के गरारे जैसा — जीभ से नहीं घुमाया जाता।",
    liaison: "liaison: अगला शब्द स्वर से शुरू हो तो अंतिम मौन व्यंजन जोड़ें — les amis ऐसे: ले-ज़ामी।",
    u_ou: "u और ou: u (tu) के लिए होंठ गोल करके «ई» बोलें; ou (tout) «ऊ» जैसा है।",
    e_closed: "é और -er/-ez वाले अंत: बंद «ए» ध्वनि, छोटी और बिना खिंचाव के।",
  },
  pa: {
    nasal: "ਨਾਸਿਕ ਸੁਰ (an, on, in): ਹਵਾ ਨੱਕ ਰਾਹੀਂ ਜਾਣ ਦਿਓ ਅਤੇ n ਨਾ ਬੋਲੋ।",
    r: "ਫ਼ਰਾਂਸੀਸੀ R ਗਲੇ ਤੋਂ ਬੋਲਿਆ ਜਾਂਦਾ ਹੈ, ਹਲਕੇ ਗਰਾਰੇ ਵਾਂਗ — ਜੀਭ ਨਾਲ ਨਹੀਂ।",
    liaison: "liaison: ਅਗਲਾ ਸ਼ਬਦ ਸੁਰ ਨਾਲ ਸ਼ੁਰੂ ਹੋਵੇ ਤਾਂ ਆਖ਼ਰੀ ਚੁੱਪ ਵਿਅੰਜਨ ਜੋੜੋ — les amis: ਲੇ-ਜ਼ਾਮੀ।",
    u_ou: "u ਅਤੇ ou: u (tu) ਲਈ ਬੁੱਲ੍ਹ ਗੋਲ ਕਰਕੇ «ਈ» ਬੋਲੋ; ou (tout) «ਊ» ਵਰਗਾ ਹੈ।",
    e_closed: "é ਅਤੇ -er/-ez ਵਾਲੇ ਅੰਤ: ਬੰਦ «ਏ» ਧੁਨੀ, ਛੋਟੀ ਅਤੇ ਬਿਨਾਂ ਖਿੱਚ ਦੇ।",
  },
  ur: {
    nasal: "ناک سے بولے جانے والے حروفِ علت (an, on, in): ہوا ناک سے نکلنے دیں اور n نہ بولیں۔",
    r: "فرانسیسی R گلے سے بولا جاتا ہے، ہلکے غرارے کی طرح — زبان سے نہیں۔",
    liaison: "liaison: اگلا لفظ حرفِ علت سے شروع ہو تو آخری خاموش حرف جوڑیں — les amis: لے-زامی۔",
    u_ou: "u اور ou: u (tu) کے لیے ہونٹ گول کر کے «ای» بولیں؛ ou (tout) «او» جیسا ہے۔",
    e_closed: "é اور -er/-ez والے اختتام: بند «اے» کی آواز، مختصر اور کھینچے بغیر۔",
  },
  tl: {
    nasal: "Mga patinig na pailong (an, on, in): palabasin ang hangin sa ilong at huwag bigkasin ang n.",
    r: "Ang French na R ay binibigkas sa lalamunan, parang mahinang pagmumumog — hindi iniikot ang dila.",
    liaison: "Liaison: ikabit ang tahimik na huling katinig sa kasunod na patinig — ang les amis ay parang lé-z-ami.",
    u_ou: "u at ou: para sa u (tu), sabihin ang “i” nang nakabilog ang labi; ang ou (tout) ay parang “u”.",
    e_closed: "Ang é at mga dulong -er/-ez ay saradong tunog na “e”, maikli at walang dulas.",
  },
  zh: {
    nasal: "鼻化元音（an、on、in）：让气流从鼻子出来，不要发出 n 的音。",
    r: "法语的 R 在喉咙里发音，像轻轻漱口——不是用舌头打卷。",
    liaison: "联诵（liaison）：词尾不发音的辅音要和下一个元音连读——les amis 读作 lé-z-ami。",
    u_ou: "u 和 ou：u（tu）像汉语拼音的 ü；ou（tout）像拼音的 u。",
    e_closed: "é 以及 -er/-ez 结尾发闭口的 é 音，短促，不要滑动。",
  },
  ar: {
    nasal: "الحروف الأنفية (an، on، in): دع الهواء يخرج من الأنف ولا تنطق حرف n.",
    r: "حرف R الفرنسي يُنطق من الحلق، قريب من صوت الغين الخفيف — وليس بلفّ اللسان.",
    liaison: "الوصل (liaison): صِل الحرف الساكن الأخير بالحرف المتحرك التالي — les amis تُنطق «لي-زامي».",
    u_ou: "u و ou: لنطق u (tu) قل «ي» مع ضمّ الشفتين؛ أما ou (tout) فهي مثل «و».",
    e_closed: "é ونهايات ‎-er/-ez‎: صوت «إي» مغلق وقصير بلا امتداد.",
  },
  fa: {
    nasal: "مصوت‌های خیشومی (an، on، in): بگذارید هوا از بینی خارج شود و n را تلفظ نکنید.",
    r: "R فرانسوی از ته حلق تلفظ می‌شود، شبیه «غ» نرم — نه با لرزاندن زبان.",
    liaison: "پیوند (liaison): صامت پایانیِ بی‌صدا را به مصوت بعدی وصل کنید — les amis مثل «له-زامی».",
    u_ou: "u و ou: برای u (tu) «ای» بگویید و لب‌ها را گرد کنید؛ ou (tout) مثل «او» است.",
    e_closed: "é و پایانه‌های ‎-er/-ez‎: صدای «اِ» بسته، کوتاه و بدون کشش.",
  },
  es: {
    nasal: "Vocales nasales (an, on, in): deja salir el aire por la nariz y no pronuncies la n.",
    r: "La R francesa se pronuncia en la garganta, como una gárgara suave — no se vibra con la lengua.",
    liaison: "Liaison: une la consonante final muda con la vocal siguiente — les amis suena «lé-z-ami».",
    u_ou: "u y ou: para la u (tu), di «i» con los labios redondeados; ou (tout) suena como la «u» española.",
    e_closed: "La é y las terminaciones -er/-ez son una «e» cerrada, corta y sin diptongo.",
  },
  pt: {
    nasal: "Vogais nasais (an, on, in): deixe o ar sair pelo nariz e não pronuncie o n.",
    r: "O R francês é feito na garganta, como um gargarejo suave — não com a ponta da língua.",
    liaison: "Liaison: ligue a consoante final muda à vogal seguinte — les amis soa «lé-z-ami».",
    u_ou: "u e ou: para o u (tu), diga «i» com os lábios arredondados; ou (tout) soa como o «u» português.",
    e_closed: "O é e as terminações -er/-ez são um «ê» fechado, curto e sem ditongo.",
  },
};

/** Which grammar terms name each Error Genome type (for the Coach’s L1 chips). */
export const ERROR_TERMS: Record<string, TermKey[]> = {
  PREPOSITION: ["preposition"],
  ARTICLE_PARTITIVE: ["preposition", "noun"],
  ELISION: ["pronoun"],
  SPELLING_ACCENT: ["accent_mark"],
  COMPARATIVE: ["adjective"],
  PASSE_COMPOSE_AUX: ["past_tense", "verb"],
  VERB_AGREEMENT: ["verb", "agreement"],
  SUBJONCTIF_MISSING: ["subjunctive"],
  NEGATION: ["negation"],
  GENDER_AGREEMENT: ["gender", "agreement"],
  CONNECTOR_REPETITION: ["connector"],
};

export function isCoachL1(l1: string | null | undefined): l1 is CoachL1 {
  return !!l1 && (COACH_L1 as readonly string[]).includes(l1);
}

/** Every glossary entry as a review row key `${l1}:${kind}:${key}`. */
export function glossaryKeys() {
  const out: { l1: CoachL1; kind: "term" | "tip"; key: string; text: string }[] = [];
  for (const l1 of COACH_L1) {
    for (const [k, v] of Object.entries(TERMS[l1])) out.push({ l1, kind: "term", key: k, text: v });
    for (const [k, v] of Object.entries(PHONEME_TIPS_L1[l1])) out.push({ l1, kind: "tip", key: k, text: v });
  }
  return out;
}
