/**
 * Time zones, in one place (pure, tested). A teacher's weekly hours only make sense with the right zone, so a zone is always a real
 * one ("Asia/Kolkata"), never a word like "India": a computer doesn't know the word, and guessing puts demo calls in the middle of
 * the night. Every time shown to somebody carries the name of the place it belongs to.
 */
const ZONES: [id: string, en: string, fr: string, fr_time: string][] = [
  ["Asia/Kolkata", "India", "Inde", "heure de l’Inde"],
  ["America/Toronto", "Toronto", "Toronto", "heure de Toronto"],
  ["America/Winnipeg", "Winnipeg", "Winnipeg", "heure de Winnipeg"],
  ["America/Regina", "Regina", "Regina", "heure de Regina"],
  ["America/Edmonton", "Calgary and Edmonton", "Calgary et Edmonton", "heure de Calgary"],
  ["America/Vancouver", "Vancouver", "Vancouver", "heure de Vancouver"],
  ["America/Halifax", "Halifax", "Halifax", "heure de Halifax"],
  ["America/St_Johns", "St. John’s", "Saint-Jean", "heure de Saint-Jean"],
  ["Europe/Paris", "France", "France", "heure de la France"],
  ["Europe/London", "London", "Londres", "heure de Londres"],
  ["Africa/Casablanca", "Morocco", "Maroc", "heure du Maroc"],
  ["Africa/Algiers", "Algeria", "Algérie", "heure de l’Algérie"],
  ["Africa/Tunis", "Tunisia", "Tunisie", "heure de la Tunisie"],
  ["Africa/Dakar", "Senegal", "Sénégal", "heure du Sénégal"],
  ["Asia/Beirut", "Lebanon", "Liban", "heure du Liban"],
  ["Asia/Dubai", "Dubai", "Dubaï", "heure de Dubaï"],
  ["Asia/Karachi", "Pakistan", "Pakistan", "heure du Pakistan"],
  ["Asia/Manila", "Philippines", "Philippines", "heure des Philippines"],
];
export const ZONE_IDS = ZONES.map((z) => z[0]);
const NAMES = new Map(ZONES.map((z) => [z[0], z]));
/** Other official names of the same place. */
const SAME: Record<string, string> = { "Asia/Calcutta": "Asia/Kolkata", "America/Montreal": "America/Toronto", "America/Calgary": "America/Edmonton" };
/** Words people type. Only places with a single time zone: "Canada" or "IST" could mean several. */
const WORDS: Record<string, string> = {
  india: "Asia/Kolkata", inde: "Asia/Kolkata", kolkata: "Asia/Kolkata", calcutta: "Asia/Kolkata", delhi: "Asia/Kolkata", "new delhi": "Asia/Kolkata", mumbai: "Asia/Kolkata", chandigarh: "Asia/Kolkata", amritsar: "Asia/Kolkata", punjab: "Asia/Kolkata",
  toronto: "America/Toronto", montreal: "America/Toronto", ottawa: "America/Toronto", quebec: "America/Toronto", ontario: "America/Toronto", winnipeg: "America/Winnipeg", regina: "America/Regina", calgary: "America/Edmonton", edmonton: "America/Edmonton",
  vancouver: "America/Vancouver", halifax: "America/Halifax", france: "Europe/Paris", paris: "Europe/Paris", london: "Europe/London", morocco: "Africa/Casablanca", maroc: "Africa/Casablanca", algeria: "Africa/Algiers", algerie: "Africa/Algiers",
  tunisia: "Africa/Tunis", tunisie: "Africa/Tunis", senegal: "Africa/Dakar", lebanon: "Asia/Beirut", liban: "Asia/Beirut", dubai: "Asia/Dubai", pakistan: "Asia/Karachi", philippines: "Asia/Manila",
};

/** The real time zone behind what was saved or typed, or null when it isn't certain. Never a guess. */
export function knownZone(tz: string | null | undefined): string | null {
  const x = (tz ?? "").trim();
  if (!x) return null;
  const word = WORDS[x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()];
  if (word) return word;
  if (!x.includes("/")) return x === "UTC" ? x : null; // "EST", "GMT+5": no daylight saving, or not a place
  if (SAME[x]) return SAME[x];
  try {
    new Intl.DateTimeFormat("en", { timeZone: x });
    return x;
  } catch {
    return null;
  }
}
/**
 * British Columbia, Alberta and Manitoba stopped changing their clocks in 2026: they stay on summer time all year. A phone or server that
 * hasn't been updated still takes an hour off every winter, so for these we count with a place that has always kept the same hour.
 */
const NO_CLOCK_CHANGE: Record<string, string> = {
  "America/Vancouver": "America/Phoenix", // UTC−7: 2 hours behind Toronto in winter, 3 in summer
  "America/Edmonton": "America/Regina", // UTC−6: 1 hour behind Toronto in winter, 2 in summer
  "America/Yellowknife": "America/Regina",
  "America/Inuvik": "America/Regina",
  "America/Winnipeg": "America/Panama", // UTC−5: the same as Toronto in winter, 1 hour behind in summer
};
/** The zone to count with (never to show: the name comes from zoneName). */
export const clockZone = (tz: string): string => NO_CLOCK_CHANGE[tz] ?? tz;

/** The zone this phone or computer is set to. */
export const myZone = (): string => knownZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? "UTC";

/** "India", "Toronto" */
export function zonePlace(tz: string, fr: boolean): string {
  const z = NAMES.get(knownZone(tz) ?? tz);
  return z ? z[fr ? 2 : 1] : tz.split("/").pop()!.replace(/_/g, " ");
}
/** "India time", "heure de l’Inde" */
export function zoneName(tz: string, fr: boolean): string {
  const z = NAMES.get(knownZone(tz) ?? tz);
  return fr ? z?.[3] ?? `heure de ${zonePlace(tz, true)}` : `${zonePlace(tz, false)} time`;
}

const loc = (fr: boolean) => (fr ? "fr-CA" : "en-CA");
const show = (at: string | number, tz: string, fr: boolean, day: boolean) =>
  new Intl.DateTimeFormat(loc(fr), { timeZone: clockZone(tz), ...(day ? { weekday: "short", day: "numeric", month: "short" } : {}), hour: "numeric", minute: "2-digit" }).format(new Date(at));

/** "Wed, Dec 30, 10:00 p.m. India time" */
export const inZone = (at: string, tz: string, fr: boolean): string => `${show(at, tz, fr, true)}${fr ? ", " : " "}${zoneName(tz, fr)}`;
/** What the other person's clock says at that moment: null when it says the same, or when their zone isn't known. */
export function otherClock(at: string, mine: string, theirs: string | null | undefined, fr: boolean): string | null {
  const z = knownZone(theirs);
  if (!z || show(at, z, fr, true) === show(at, mine, fr, true)) return null;
  const day = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: clockZone(tz), dateStyle: "short" }).format(new Date(at));
  return show(at, z, fr, day(z) !== day(mine));
}
/** "10:00 p.m." right now in that zone: the quickest way to see a wrong choice. */
export const nowIn = (tz: string, fr: boolean, now = Date.now()): string => show(now, tz, fr, false);
