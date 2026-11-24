/**
 * PRD A10 Community Moderator (preview: rules; production adds the `fast` LLM classifier).
 * - abusive / harassing messages are hidden
 * - pasted real exam questions (leaks) are flagged and held for staff review
 * - personal contact details are hidden to protect the poster
 */
export type ModerationAction = "allow" | "hide" | "flag";
export interface ModerationResult {
  action: ModerationAction;
  reasons: ("abuse" | "exam_leak" | "contact_details" | "spam")[];
}

const ABUSE = [
  /\b(idiot|stupid|moron|loser|dumb|shut up|stfu|hate you|kill yourself|kys|go back to your country)\b/i,
  /\b(imb[ée]cile|cr[ée]tin|d[ée]bile|connard|connasse|ta gueule|ferme[- ]la|va te faire|abruti|nul(le)? comme toi|retourne dans ton pays)\b/i,
  /\b(f+u+c+k+ (you|off)|bitch|salope|pute)\b/i,
];

// real-exam leak signals: claims about real items + exam names, or a pasted MCQ block with an exam name
const LEAK_CLAIM = /\b(vrais? sujets?|sujets? r[ée]els?|vraie[s]? questions?|fuites?|leak(ed)?|real (exam )?questions?|actual (exam )?questions?|j'ai eu (cette|ces) questions?|on a eu (cette|ces) questions?|questions? (exactes?|officielles?) (du|de l')|got this (question )?on (my|the) (exam|test|tef|tcf)|from (my|the) (exam|test|tef|tcf)( today| yesterday)?|(était|étaient) (à|au|dans le) (l'examen|tef|tcf))\b/i;
const EXAM_NAME = /\b(TEF|TCF|TEFAQ|DELF|DALF)\b/i;
const MCQ_BLOCK = /(^|\n)\s*[AaBb][).]\s.+\n\s*[BbCc][).]\s.+\n\s*[CcDd][).]\s/;
const QNUM = /\b(question|q|item)\s*(n[°o]\s*)?\d{1,3}\b.*\b(TEF|TCF)\b|\b(TEF|TCF)\b.*\b(question|q)\s*(n[°o]\s*)?\d{1,3}\b/i;

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(\+?\d[\d\s().-]{8,}\d)/;

export function moderate(text: string): ModerationResult {
  const reasons: ModerationResult["reasons"] = [];
  if (ABUSE.some((r) => r.test(text))) reasons.push("abuse");
  if ((LEAK_CLAIM.test(text) && EXAM_NAME.test(text)) || (MCQ_BLOCK.test(text) && EXAM_NAME.test(text)) || QNUM.test(text)) reasons.push("exam_leak");
  if (EMAIL.test(text) || PHONE.test(text)) reasons.push("contact_details");
  if (/(.)\1{9,}/.test(text) || /(https?:\/\/\S+.*){3,}/.test(text)) reasons.push("spam");
  if (reasons.includes("abuse") || reasons.includes("contact_details") || reasons.includes("spam")) return { action: "hide", reasons };
  if (reasons.includes("exam_leak")) return { action: "flag", reasons };
  return { action: "allow", reasons };
}

export const REASON_LABEL: Record<ModerationResult["reasons"][number], { en: string; fr: string }> = {
  abuse: { en: "Unkind or abusive", fr: "Propos blessants" },
  exam_leak: { en: "Looks like real exam content", fr: "Semble être un vrai sujet d’examen" },
  contact_details: { en: "Personal contact details", fr: "Coordonnées personnelles" },
  spam: { en: "Spam", fr: "Indésirable" },
};
