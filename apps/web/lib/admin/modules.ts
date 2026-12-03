/** Learning modules as the admin console reports them (heartbeats + practice results use the same keys). */
export const MODULES = [
  "home", "plan", "writing", "speaking", "listening", "reading", "pronunciation", "mock", "diagnostic", "genome", "opinion",
  "story", "duels", "squad", "ghost", "tools", "streak", "results", "topics", "profile", "notifications", "premium", "basics", "vocab", "pdfs", "other",
] as const;
export type ModuleKey = (typeof MODULES)[number];

export const MODULE_LABEL: Record<ModuleKey, string> = {
  home: "Home", plan: "Plan", writing: "Writing practice", speaking: "Speaking practice", listening: "Listening practice",
  reading: "Reading practice", pronunciation: "Pronunciation", mock: "Practice exam", diagnostic: "Level test", genome: "Repeat mistakes",
  opinion: "Opinion practice", story: "Story", duels: "Duels", squad: "Squad", ghost: "Beat your score", tools: "Score tools",
  streak: "Streak", results: "Exam results", topics: "Exam topics", profile: "Profile", notifications: "Notifications", premium: "Plans", basics: "French from zero", vocab: "Vocabulary", pdfs: "PDF question packs", other: "Other",
};

/** Modules where time counts as study (the rest is navigation / account pages). */
export const STUDY_MODULES: ReadonlySet<ModuleKey> = new Set(["basics", "vocab", "pdfs", "writing", "speaking", "listening", "reading", "pronunciation", "mock", "diagnostic", "genome", "opinion", "story", "duels", "ghost"]);
/** Modules that count as exam preparation. */
export const EXAM_MODULES: ReadonlySet<ModuleKey> = new Set(["mock", "diagnostic", "ghost"]);

const ROUTES: [RegExp, ModuleKey][] = [
  [/^\/app\/basics/, "basics"],
  [/^\/app\/vocab/, "vocab"],
  [/^\/app\/pdfs/, "pdfs"],
  [/^\/app\/(write|attempts)/, "writing"],
  [/^\/app\/diagnostic/, "diagnostic"],
  [/^\/app\/speak/, "speaking"],
  [/^\/app\/listen/, "listening"],
  [/^\/app\/read/, "reading"],
  [/^\/app\/shadow/, "pronunciation"],
  [/^\/app\/mock/, "mock"],
  [/^\/app\/ghost/, "ghost"],
  [/^\/app\/genome/, "genome"],
  [/^\/app\/armour/, "opinion"],
  [/^\/app\/story/, "story"],
  [/^\/app\/duels/, "duels"],
  [/^\/app\/squad/, "squad"],
  [/^\/app\/tools/, "tools"],
  [/^\/app\/streak/, "streak"],
  [/^\/app\/(results|reviews)/, "results"],
  [/^\/app\/theme-radar/, "topics"],
  [/^\/app\/(me|billing)/, "profile"],
  [/^\/app\/notifications/, "notifications"],
  [/^\/app\/(premium|plans)/, "premium"],
  [/^\/app\/(plan|train)/, "plan"],
  [/^\/app\/?$/, "home"],
];

/** Which module a page belongs to. Practice sets (/app/sets/:id) pass their skill. */
export function moduleForPath(path: string, setSkill?: "listening" | "reading" | null): ModuleKey {
  if (/^\/app\/sets\//.test(path)) return setSkill ?? "listening";
  for (const [re, m] of ROUTES) if (re.test(path)) return m;
  return "other";
}
