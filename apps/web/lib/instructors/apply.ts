/**
 * Instructor application: one validator used by the form (field errors as you go) and by /api/teach/apply (the database
 * checks the same limits again). Field names follow the brief: about you, teaching background, first offer, acknowledgement.
 */
export interface ApplicationInput {
  name: string;
  email: string;
  country: string;
  website: string;
  experience: string;
  qualifications: string;
  evidence_links: string[];
  offer_type: "course" | "one_on_one" | "other" | "";
  offer_other: string;
  offer_title: string;
  offer_description: string;
  locale: "en" | "fr";
  accept: boolean;
}
export type ApplicationField = keyof ApplicationInput;
export type ApplicationErrors = Partial<Record<ApplicationField, "required" | "email" | "url" | "short" | "long" | "accept">>;

export const EMPTY_APPLICATION: ApplicationInput = {
  name: "",
  email: "",
  country: "",
  website: "",
  experience: "",
  qualifications: "",
  evidence_links: [""],
  offer_type: "",
  offer_other: "",
  offer_title: "",
  offer_description: "",
  locale: "en",
  accept: false,
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const HTTPS = /^https:\/\/[^\s]+\.[^\s]+$/;

export function validateApplication(raw: Partial<ApplicationInput>): { ok: true; value: Omit<ApplicationInput, "accept"> } | { ok: false; errors: ApplicationErrors } {
  const s = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const v = {
    name: s(raw.name, 80),
    email: s(raw.email, 200).toLowerCase(),
    country: s(raw.country, 60),
    website: s(raw.website, 300),
    experience: s(raw.experience, 3000),
    qualifications: s(raw.qualifications, 2000),
    evidence_links: (Array.isArray(raw.evidence_links) ? raw.evidence_links : []).map((x) => s(x, 300)).filter(Boolean).slice(0, 5),
    offer_type: (["course", "one_on_one", "other"].includes(String(raw.offer_type)) ? raw.offer_type : "") as ApplicationInput["offer_type"],
    offer_other: s(raw.offer_other, 120),
    offer_title: s(raw.offer_title, 120),
    offer_description: s(raw.offer_description, 3000),
    locale: (raw.locale === "fr" ? "fr" : "en") as "en" | "fr",
  };
  const e: ApplicationErrors = {};
  if (v.name.length < 2) e.name = "required";
  if (!EMAIL.test(v.email)) e.email = v.email ? "email" : "required";
  if (v.country.length < 2) e.country = "required";
  if (v.website && !HTTPS.test(v.website)) e.website = "url";
  if (!v.experience) e.experience = "required";
  else if (v.experience.length < 20) e.experience = "short";
  if (!v.qualifications) e.qualifications = "required";
  else if (v.qualifications.length < 10) e.qualifications = "short";
  if (!v.evidence_links.length) e.evidence_links = "required";
  else if (v.evidence_links.some((x) => !HTTPS.test(x))) e.evidence_links = "url";
  if (!v.offer_type) e.offer_type = "required";
  if (v.offer_type === "other" && v.offer_other.length < 2) e.offer_other = "required";
  if (v.offer_title.length < 3) e.offer_title = "required";
  if (!v.offer_description) e.offer_description = "required";
  else if (v.offer_description.length < 20) e.offer_description = "short";
  if (raw.accept !== true) e.accept = "accept";
  return Object.keys(e).length ? { ok: false, errors: e } : { ok: true, value: v };
}
