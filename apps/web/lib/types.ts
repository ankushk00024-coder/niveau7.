/**
 * Front-end mirror of the Supabase schema (PRD §7). When Supabase is connected,
 * replace these with the generated types from packages/db.
 */
export type UserRole = "learner" | "examiner" | "content_editor" | "admin" | "b2b_admin" | "super_admin" | "support";
export type Skill = "listening" | "reading" | "writing" | "speaking";
export type ExamType = "TEF_CANADA" | "TCF_CANADA" | "TCF_QUEBEC" | "TEFAQ" | "SLE" | "CITIZENSHIP";
export type PlanTier = "free" | "sprint" | "exam_pack" | "pro_b2b" | "premium" | "pro";

export interface Profile {
  id: string;
  email: string; // from auth.users, never sent to AI providers
  display_name: string | null;
  role: UserRole;
  ui_locale: "en" | "fr";
  l1: string | null;
  country: string | null;
  province: string | null;
  timezone: string;
  birth_year: number | null;
  consent_voice: boolean;
  consent_research: boolean;
  consent_marketing: boolean;
  audio_retention_days: number;
  ai_budget_cents: number;
  created_at: string;
}

export interface Entitlement {
  tier: PlanTier;
  expires_at: string | null;
}

export type AgentName =
  | "orchestrator"
  | "examiner"
  | "grader"
  | "judge"
  | "coach"
  | "planner"
  | "strategist"
  | "content_studio"
  | "motivation"
  | "story_director"
  | "moderator";

export type AgentRunStatus = "ok" | "retried" | "invalid_output" | "timeout" | "fallback" | "error" | "over_budget";

export interface AgentRun {
  id: number;
  user_id: string | null;
  agent: AgentName;
  prompt_version: string;
  provider: string;
  model: string;
  input_hash: string;
  tokens_in: number;
  tokens_out: number;
  cost_cents: number;
  latency_ms: number;
  status: AgentRunStatus;
  error: string | null;
  created_at: string;
}

export type QueueName =
  | "score_writing"
  | "score_speaking"
  | "plan_refresh"
  | "content_generate"
  | "notify"
  | "calibrate"
  | "media";

export interface QueueStat {
  name: QueueName;
  depth: number;
  in_flight: number;
  dlq_depth: number;
  oldest_age_sec: number;
  processed_24h: number;
  failed_24h: number;
  avg_ms: number;
}

export interface DlqMessage {
  msg_id: number;
  queue: QueueName;
  attempts: number;
  enqueued_at: string;
  last_error: string;
  payload: Record<string, unknown>;
}

export const STAFF_ROLES: UserRole[] = ["admin", "content_editor", "examiner"];
export const ADMIN_ROLES: UserRole[] = ["super_admin", "admin", "support", "content_editor"];
/** Roles that use the Admin Control Center (users, subscriptions, audit). Content editors keep the content tools only. */
export const CONTROL_ROLES: UserRole[] = ["super_admin", "admin", "support"];

// ── M2: goals, draws, leads ──
export type GoalType = "EXPRESS_ENTRY" | "WORK_PERMIT" | "QUEBEC_PEQ" | "QUEBEC_PSTQ" | "CITIZENSHIP" | "SLE" | "CAREER" | "OTHER";

export interface Goal {
  id: string;
  user_id: string;
  goal: GoalType;
  exam: ExamType | null; // null = "help me choose" (Exam Fit Test in M6)
  target_nclc: Record<Skill, number>;
  exam_date: string | null; // YYYY-MM-DD
  exam_booked: boolean;
  hours_per_week: number;
  practice_anchor: string | null;
  current_crs: number | null;
  has_english_test: boolean | null;
  english_clb_min: number | null;
  has_spouse: boolean | null;
  /** Front-end only until M3: self-reported French estimate; null = don't know. */
  french_estimate: number | null;
  is_active: boolean;
  created_at: string;
}

export type GoalInput = Omit<Goal, "id" | "user_id" | "is_active" | "created_at">;

export interface DrawEvent {
  id: string;
  draw_date: string;
  category: string;
  invitations: number;
  crs_cutoff: number;
  source_url: string | null;
  created_at: string;
}
export type DrawInput = Omit<DrawEvent, "id" | "created_at">;

export interface LeadInput {
  email: string;
  locale: "en" | "fr";
  consent_marketing: boolean;
  source: "crs_calculator";
  payload: Record<string, unknown>;
}

export type AnalyticsEvent =
  | { name: "onboarding_step"; props: { step: string } }
  | { name: "crs_aha_viewed"; props: { delta: number } }
  | { name: "score_translated"; props: { exam: string } }
  | { name: "lead_captured"; props: { source: string } }
  | { name: "paywall_viewed"; props: { trigger: string } }
  | { name: "purchase_completed"; props: { tier: string; source: string | null } }
  | { name: "mission_started"; props: { type: string; minutes: number } }
  | { name: "mission_completed"; props: { type: string; minutes: number } }
  | { name: "streak_day_qualified"; props: Record<string, never> }
  | { name: "diagnostic_completed"; props: { skills: string } }
  | { name: "mock_completed"; props: { exam: string; readiness: number | null } }
  | { name: "readiness_viewed"; props: { band: string } }
  | { name: "mcq_set_completed"; props: { skill: string; nclc: number; context: string } }
  | { name: "exam_fit_completed"; props: { exam: string } }
  | { name: "nudge_sent"; props: { arm: string } }
  | { name: "nudge_opened"; props: { arm: string } }
  | { name: "translation_shown"; props: { parts: number; premium: boolean } }
  | { name: "squad_created"; props: { size: number } }
  | { name: "squad_link_copied"; props: { method: string } }
  | { name: "squad_joined"; props: { size: number } }
  | { name: "clip_shared"; props: { skill: string; method: string } }
  | { name: "draw_day_viewed"; props: { cutoff: number } }
  | { name: "weekly_reset_viewed"; props: { week: string } }
  | { name: "experiment_exposure"; props: { flag: string; variant: string } }
  | { name: "episode_started"; props: { id: string } }
  | { name: "episode_completed"; props: { id: string } }
  | { name: "shadow_attempt"; props: { accuracy: number; input: string } }
  | { name: "certificate_uploaded"; props: { exam: string; prefill_fields: number; seconds: number } }
  | { name: "prediction_error"; props: { skill: string; abs_err: number } }
  | { name: "human_review_booked"; props: { price_cents: number } }
  | { name: "wall_opt_in"; props: { on: boolean } }

// ── M3: writing, scoring, gold set, content ──
export type ItemStatus = "draft" | "in_review" | "live" | "retired";
export type AttemptStatus = "draft" | "queued" | "processing" | "scored" | "failed" | "uncertain";
export type AttemptContext = "diagnostic" | "practice" | "mission" | "mock" | "story" | "duel" | "gold";

export interface RubricCriterion {
  key: string;
  label_en: string;
  label_fr: string;
  weight: number;
  anchors: { "4": string; "7": string; "10": string };
}
export interface Rubric {
  id: string;
  exam: ExamType;
  skill: Skill;
  criteria: RubricCriterion[];
  version: number;
  updated_at: string;
}

export interface TaskBlueprint {
  id: string;
  exam: ExamType;
  skill: Skill;
  name: string;
  short_en: string;
  short_fr: string;
  instructions_en: string;
  instructions_fr: string;
  time_limit_sec: number;
  min_words: number;
  max_words: number | null;
  rubric_id: string;
}

export interface WritingItemContent {
  prompt_fr: string;
  /** e.g. "Rédigez la suite de cet article" lead paragraph for TEF A */
  lead_fr?: string;
  required_elements: string[];
  /** a shorter task than the exam format (beginner prompts); falls back to the blueprint's limits */
  min_words?: number;
  max_words?: number | null;
}
export interface ContentItem {
  id: string;
  blueprint_id: string;
  skill: Skill;
  level_target: number;
  theme: string;
  content: WritingItemContent;
  status: ItemStatus;
  source: "ai_generated" | "human_written";
  reviewed_by: string | null;
  reviewed_at: string | null;
  qa_notes: string[];
  created_at: string;
}

export interface ErrorFound {
  type: string;
  excerpt: string;
  correction: string;
  severity: 1 | 2 | 3;
  start: number;
  end: number;
  micro_skill: string;
}
export interface Highlight {
  start: number;
  end: number;
  type: "error" | "strength";
  note_en: string;
  note_fr: string;
  correction?: string;
}
export interface GraderVote {
  grader: string;
  provider: string;
  overall: number;
  criteria: Record<string, number>;
  confidence: number;
}
export interface Drill {
  micro_skill_id: string;
  type: "rewrite" | "fill" | "build";
  prompt_en: string;
  prompt_fr: string;
}
export interface WritingResult {
  overall: number;
  ci_low: number;
  ci_high: number;
  uncertain: boolean;
  disagreement: number;
  criteria: { key: string; nclc: number }[];
  grader_votes: GraderVote[];
  model_version: string;
  /** M9: judge consensus before the active calibrator (absent = v0 identity) */
  raw_overall?: number;
  errors: ErrorFound[];
  feedback: {
    summary_en: string;
    summary_fr: string;
    summary_l1: string | null;
    l1: string | null;
    strength: { en: string; fr: string };
    top_fix: { title_en: string; title_fr: string; why_en: string; why_fr: string; example_before: string; example_after: string };
    highlights: Highlight[];
    rewrite_text: string;
    drills: Drill[];
  };
  signals: { word_count: number; sentences: number; type_token_ratio: number; connectors: string[]; avg_sentence_len: number };
}
export interface Attempt {
  id: string;
  user_id: string;
  item_id: string;
  blueprint_id: string;
  context: AttemptContext;
  skill: Skill;
  response_text: string;
  duration_ms: number;
  word_count: number;
  status: AttemptStatus;
  error_message: string | null;
  created_at: string;
  scored_at: string | null;
  result: WritingResult | null;
  /** M4: speaking attempts carry their own result shape and session link */
  speaking_result?: SpeakingResult | null;
  session_id?: string | null;
  /** M5: the mission this attempt fulfils (context = 'mission') */
  mission_id?: string | null;
  /** M6: Boss Mock this attempt belongs to (context = 'mock'), Ghost Run source attempt */
  mock_id?: string | null;
  ghost_of?: string | null;
}

export interface LevelEstimate {
  skill: Skill;
  nclc_mean: number;
  nclc_sd: number;
  p_at_target: number;
  source: "diagnostic" | "rolling" | "mock" | "placement";
  updated_at: string;
}

export interface Examiner {
  id: string;
  name: string;
}
export type GoldStatus = "open" | "marked_once" | "marked_twice" | "adjudicated";
export interface GoldMark {
  id: string;
  sample_id: string;
  examiner_id: string;
  criteria: Record<string, number>;
  overall_nclc: number;
  notes: string;
  seconds_spent: number;
  created_at: string;
}
export interface GoldSample {
  id: string;
  skill: Skill;
  blueprint_id: string;
  l1: string;
  text: string;
  prompt_fr: string;
  status: GoldStatus;
  assigned_to: string[];
  /** AI consensus for evals — never shown in the examiner portal */
  ai_overall: number | null;
  marks: GoldMark[];
  adjudicated_nclc: number | null;
  created_at: string;
}

export interface EvalReport {
  suite: "writing";
  n: number;
  qwk: number;
  within1: number;
  mae: number;
  bias_by_l1: { l1: string; n: number; bias: number }[];
  gates: { name: string; value: number; threshold: string; pass: boolean | null }[];
  beta_label: boolean;
  ran_at: string;
}

// ── M4: speaking ──
export type Accent = "qc" | "fr_eu" | "acadian";
export type VoiceStyle = "neutral" | "warm" | "brisk";
export type SpeakingMode = "exam" | "confidence" | "story" | "duel";

export interface Persona {
  id: string;
  name: string;
  role_en: string;
  role_fr: string;
  temperament: "warm" | "neutral" | "brisk" | "sceptical";
  hue: number; // avatar colour
}
export interface VoiceConfig {
  persona: string;
  accent: Accent;
  voice_id: string; // provider voice id (ElevenLabs) — placeholder until connected
  gender: "f" | "m";
  speed: number;
}

export interface SpeakingScenario {
  id: string;
  blueprint_id: string;
  level_target: number;
  theme: string;
  persona_id: string;
  title_fr: string;
  /** What the learner reads before starting */
  task_fr: string;
  /** TEF A / TCF T2: facts the examiner may reveal when asked */
  info?: { slot: string; keywords: string[]; answer_fr: string }[];
  /** TEF B / TCF T3: objections, weakest to strongest */
  objections?: string[];
  /** TCF T1: interview questions */
  questions?: string[];
  /** TCF T1: one tailored follow-up per answer — [0] after the opening, [i + 1] after questions[i] */
  follow?: string[];
  /** the examiner plays a friend and says "tu" (TEF B always does) */
  tutoie?: boolean;
  /** what the examiner says to close (TEF A / TCF T2) */
  closing_fr?: string;
  opening_fr: string;
}

export interface SpeakingTurn {
  idx: number;
  speaker: "examiner" | "learner";
  text: string;
  started_ms: number; // from session start
  ended_ms: number;
  audio_key: string | null; // IndexedDB key for the learner's recording
  stt_confidence: number | null;
  words: { w: string; start_ms: number; end_ms: number }[];
  input: "voice" | "typed" | "examiner";
  latency?: { stt_ms: number; llm_ms: number; tts_ms: number; total_ms: number };
  voice_style?: VoiceStyle;
  /** calm practice, learner turns: shown under the answer. `lost` = the examiner couldn't follow it */
  correction?: { lost: LostKind | null; fix_fr: string | null };
}

export type LostKind = "unclear" | "off_topic" | "not_french";

export interface ExaminerState {
  asked: string[]; // info slots revealed / questions asked
  objection_idx: number;
  conceded: number;
  turns: number;
  notes: string[];
  ended: boolean;
  /** every sentence the examiner has said, so nothing is said twice */
  said?: string[];
  /** last question or answer, for "pouvez-vous répéter ?" */
  last?: string;
}

/** What the AI understood in the learner's last answer. It chooses among the examiner's prepared lines. */
export interface ExaminerInsight {
  /** "off_topic": it makes sense but doesn't answer; "not_french": mostly another language */
  wants: "answer" | "repeat" | "bye" | "unclear" | "off_topic" | "not_french";
  /** calm practice: the learner's sentence in correct French (null = nothing to correct) */
  fix_fr?: string | null;
  mood: "positive" | "empathy" | "surprise" | "neutral";
  /** the answer was too short or empty for this level */
  thin: boolean;
  /** T1/T3: indexes of prepared questions the learner has already answered */
  covered: number[];
  /** T3: the prepared question that follows best from what was said */
  choice: number | null;
  /** TEF A / T2: facts the learner asked about */
  slots: string[];
  /** TEF A / T2: answer to a question the prepared facts don't cover */
  answer_fr: string | null;
}

export interface SpeakingSession {
  id: string;
  user_id: string;
  blueprint_id: string;
  scenario_id: string;
  persona_id: string;
  accent: Accent;
  mode: SpeakingMode;
  pressure_level: number;
  context: AttemptContext;
  private_no_score: boolean;
  state: ExaminerState;
  turns: SpeakingTurn[];
  attempt_id: string | null;
  started_at: string;
  ended_at: string | null;
  abandoned: boolean;
  /** examiner state before each learner turn — lets Confidence Mode "redo last answer" */
  state_history?: ExaminerState[];
  /** M5: mission this session fulfils */
  mission_id?: string | null;
  /** M6: Boss Mock section / Ghost Run source attempt */
  mock_id?: string | null;
  ghost_of?: string | null;
  /** M8: voice provider for this session (realtime_voice A/B) */
  voice_provider?: "turn" | "realtime";
}

export interface SpeechSignals {
  speech_rate_wpm: number;
  articulation_rate_wpm: number;
  pause_count: number;
  pause_mean_ms: number;
  long_pause_ratio: number;
  filled_pauses: number;
  mean_length_of_run: number;
  type_token_ratio: number;
  advanced_vocab_share: number;
  learner_words: number;
  learner_seconds: number;
  estimated: boolean; // true when timings were estimated (typed input / no word timestamps)
}

export interface SpeakingMoment {
  turn_idx: number;
  start_ms: number;
  end_ms: number;
  excerpt: string;
  type: "error" | "strength";
  note_en: string;
  note_fr: string;
  correction?: string;
}

export interface SpeakingResult extends Omit<WritingResult, "signals"> {
  signals: SpeechSignals;
  moments: SpeakingMoment[];
  say_it_better: { turn_idx: number; original: string; better: string } | null;
}

export interface LatencyLog {
  session_id: string;
  blueprint_id: string;
  at: string;
  stt_ms: number;
  llm_ms: number;
  tts_ms: number;
  total_ms: number;
  /** M8: which voice provider served the turn (A/B behind the realtime_voice flag) */
  provider?: "turn" | "realtime";
}

// ── M5: plan, missions, streak, genome, armour, billing ──
export type MissionType = "examiner_session" | "xray" | "armour_drill" | "genome_review" | "listening_set" | "reading_set" | "mock" | "story_episode" | "shadowing" | "draw_challenge";
export interface Mission {
  id: string;
  for_date: string; // YYYY-MM-DD
  sort: number;
  type: MissionType;
  target_skill: Skill | null;
  target_micro_skill: string | null;
  est_minutes: number;
  payload: { blueprint_id?: string; note?: string; accent?: string; timed?: boolean; draw_id?: string };
  status: "todo" | "done" | "skipped";
  completed_at: string | null;
  effort_minutes: number | null;
}
export interface PlanDay {
  date: string;
  rest: boolean;
  missions: Mission[];
}
export interface SkillForecast {
  current: number | null;
  target: number;
  weeks_to_target: number | null; // null = unknown (no estimate yet)
  on_track: boolean | null;
}
export interface Plan {
  id: string;
  generated_at: string;
  horizon_end: string;
  weakest: Skill | null;
  allocation: Partial<Record<Skill, number>>;
  forecast: Record<Skill, SkillForecast>;
  rationale_en: string;
  rationale_fr: string;
  days: PlanDay[];
  version: number;
}
export interface PracticeDay {
  day: string;
  effort_minutes: number;
  weakest_skill_minutes: number;
  by_skill: Partial<Record<Skill, number>>;
  rest_day: boolean; // chosen in advance
}
/** Daily streak, Duolingo-style (lib/engage/duo-streak.ts). */
export type StreakInfo = import("@/lib/engage/duo-streak").DuoStreak;
/** Streak reminder settings (server: reminder_prefs). */
export interface ReminderPrefs {
  enabled: boolean;
  /** local time "HH:MM", 06:00–22:00 */
  remind_at: string;
  email: boolean;
  push: boolean;
  /** devices subscribed to push reminders */
  push_devices: number;
}
export interface GenomeEntry {
  error_type: string;
  count: number;
  last_seen: string;
  first_seen: string;
  weekly: number[]; // last 6 weeks, oldest → newest
  card: import("@/lib/ml/fsrs").StoredCard;
  due: boolean;
  micro_skill: string | null;
}
export interface SkillState {
  micro_skill_id: string;
  p_mastery: number;
  n_obs: number;
  updated_at: string;
}
export type ProductId = "sprint_monthly" | "exam_pack_12w" | import("@/lib/billing/catalog").PlanId;
export interface Product {
  id: ProductId;
  tier: PlanTier;
  name_en: string;
  name_fr: string;
  price_cents: number;
  currency: "CAD" | "INR";
  period_en: string;
  period_fr: string;
  ai_budget_cents: number;
}
export interface Entitlement2 {
  tier: PlanTier;
  source: "revenuecat" | "stripe" | "b2b" | "manual" | null;
  expires_at: string | null;
  will_renew: boolean;
  product_id: ProductId | null;
}
export type PaywallTrigger = "diagnostic_result" | "weekly_limit" | "manual" | "mock";

export interface LevelPoint {
  skill: Skill;
  at: string;
  mean: number;
  sd: number;
}
export interface ArmourDrill {
  id: string;
  kind: "frame" | "ladder" | "objection";
  format: "written" | "spoken";
  level: number;
  title_en: string;
  title_fr: string;
  prompt_fr: string;
  hint_en: string;
  hint_fr: string;
  /** frame steps the answer should contain (claim, reason, example, concession, rebuttal) */
  steps?: ("claim" | "reason" | "example" | "concession" | "rebuttal")[];
  /** connectors that count for this drill */
  connectors: string[];
  seconds?: number; // spoken: 30–60
  model_fr: string;
}
export interface ArmourResult {
  drill_id: string;
  nclc: number;
  steps_found: string[];
  steps_missing: string[];
  connectors_used: string[];
  errors: { excerpt: string; correction: string; type: string }[];
  feedback_en: string;
  feedback_fr: string;
  improved_fr: string;
}
export interface GenomeDrillItem {
  wrong: string;
  answers: string[];
  hint_en: string;
  hint_fr: string;
}

// ── M6: reading & listening (IRT), mocks, readiness, Ghost Run, Exam Fit, Booking ──
export type McqSkill = "listening" | "reading";
/** Canada Ear accents (items.accent). Separate from the examiner Accent used by speaking personas. */
export type ListenAccent = "qc" | "acadian" | "on" | "west_africa" | "fr_eu";
export type McqQType = "gist" | "detail" | "numbers" | "inference" | "attitude" | "vocab" | "reference" | "instructions" | "argument";
export type StimulusKind = "notice" | "email" | "ad" | "article" | "letter" | "opinion" | "document" | "announcement" | "voicemail" | "dialogue" | "interview" | "radio" | "phone_menu";

export interface GlossEntry {
  term: string;
  en: string;
  fr: string;
}
export interface Stimulus {
  /** "examiner": a speaking-examiner line, recorded with a warm, expressive human delivery (own file set) */
  delivery?: "examiner";
  /** examiner lines: which character speaks, and which set of recordings this session uses */
  cast?: string;
  voice_set?: "cast" | "shared";
  /** a learner is waiting for this examiner line right now: the quickest natural recording */
  live?: boolean;
  id: string;
  skill: McqSkill;
  kind: StimulusKind;
  title: string;
  theme: string;
  accent: ListenAccent | null;
  level: number;
  /** reading: the passage. listening: the script (lines joined) — shown only after answering */
  text: string;
  /** listening: speaker lines */
  lines?: { speaker: string; gender: "f" | "m"; text: string }[];
  glossary: GlossEntry[];
}
export interface McqItem {
  id: string;
  stimulus_id: string;
  skill: McqSkill;
  level_target: number;
  qtype: McqQType;
  micro_skills: string[];
  stem: string;
  options: string[]; // A–D
  answer: number; // index into options
  evidence: string; // the words in the stimulus that justify the answer
  status: ItemStatus;
  source: "ai_generated" | "human_written";
  irt_b: number | null; // fitted difficulty (null until n ≥ 30)
  irt_n: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  qa_notes?: string[];
  has_human_audio?: boolean;
  created_at: string;
}
export type McqMode = "practice" | "exam";
export interface McqResponse {
  item_id: string;
  selected: number | null;
  correct: boolean;
  ms: number;
  plays: number;
  at: string;
}
export interface McqResult {
  nclc: number;
  nclc_sd: number;
  theta: number;
  se: number;
  correct: number;
  total: number;
  avg_ms: number;
  wpm: number | null;
  by_qtype: Partial<Record<McqQType, { correct: number; total: number }>>;
  tips: { en: string; fr: string }[];
}
export interface McqSet {
  id: string;
  user_id: string;
  skill: McqSkill;
  context: AttemptContext;
  mode: McqMode;
  accent: ListenAccent | "mix" | null;
  speed: number;
  noise: boolean;
  size: number;
  time_limit_sec: number | null;
  /** fixed order (mock sections, Ghost Run); otherwise adaptive */
  fixed_items: string[] | null;
  item_ids: string[];
  responses: McqResponse[];
  current_item_id: string | null;
  theta: number;
  se: number;
  prior_theta: number;
  started_at: string;
  finished_at: string | null;
  result: McqResult | null;
  mission_id: string | null;
  mock_id: string | null;
  ghost_of: string | null;
  /** beginner mode: highest item level served (A1), null = normal adaptive selection */
  level_cap?: number | null;
}

export type MockKind = "full" | "output";
export type MockSectionStatus = "todo" | "active" | "submitted" | "done";
export interface MockSection {
  skill: Skill;
  status: MockSectionStatus;
  time_limit_sec: number;
  started_at: string | null;
  /** McqSet id (listening/reading) or Attempt id (writing/speaking) */
  ref_id: string | null;
  blueprint_id: string | null;
  nclc: number | null;
}
export interface MockResult {
  per_skill: Partial<Record<Skill, number>>;
  readiness: number | null;
  band: "ready" | "close" | "not_yet" | null;
  best: { skill: Skill; en: string; fr: string };
  fix: { skill: Skill; en: string; fr: string };
  next: { en: string; fr: string; href: string };
}
export interface Mock {
  id: string;
  user_id: string;
  exam: "TEF_CANADA" | "TCF_CANADA";
  kind: MockKind;
  persona_id: string;
  sections: MockSection[];
  current: number;
  started_at: string;
  finished_at: string | null;
  result: MockResult | null;
  mission_id: string | null;
  /** the level the learner chose for this paper (NCLC centre: A1 = 2 … C2 = 11); older mocks have none */
  level?: number | null;
  /** full mock (Pro): ids of the AI-written questions per section */
  ai_items?: Partial<Record<McqSkill, string[]>>;
}

export interface GhostPair {
  kind: "writing" | "speaking" | "mcq";
  a: string;
  b: string;
}

export interface ReadinessInfo {
  complete: boolean;
  missing: Skill[];
  value: number | null;
  band: "ready" | "close" | "not_yet" | null;
  per_skill: { skill: Skill; p: number; mean: number; sd: number; target: number }[];
  blocker: Skill | null;
  weeks_to_80: number | null;
  date_80: string | null;
}

// ── M7: squads, chat + moderation, push/nudges (Motivation agent), Draw-Day, Clip & Share, weekly reset ──
export interface SquadMember {
  id: string;
  name: string;
  hue: number;
  exam: "TEF_CANADA" | "TCF_CANADA" | string;
  exam_date: string | null;
  /** per-skill NCLC estimate — only shared when `visible` (opt-in) */
  levels: Partial<Record<Skill, number>> | null;
  visible: boolean;
  is_me: boolean;
  /** preview only: a sample learner standing in for real squadmates */
  sample: boolean;
  practised_today: boolean;
  mock_this_week: boolean;
  city: string | null;
}
export interface Squad {
  id: string;
  name: string;
  exam: string;
  window_start: string | null;
  window_end: string | null;
  band: string;
  members: SquadMember[];
  created_at: string;
  week_start: string;
}
export type SquadStatus = "not_joined" | "matching" | "matched" | "solo";
export interface SquadState {
  status: SquadStatus;
  variant: "squad" | "solo";
  requested_at: string | null;
  squad: Squad | null;
  visible: boolean;
  blocked: string[];
  solo_reason: "no_exam" | "too_few" | null;
}
export interface ChatMessage {
  id: string;
  squad_id: string;
  author_id: string;
  author_name: string;
  text: string;
  at: string;
  status: "visible" | "hidden" | "flagged" | "removed";
  reasons: string[];
  reported_by_me: boolean;
}
export interface ModerationItem {
  message: ChatMessage;
  squad_name: string;
  source: "auto" | "report";
}
export interface NotificationPrefs {
  enabled: boolean;
  push_permission: "default" | "granted" | "denied" | "unsupported";
  device_registered: boolean;
  timezone: string;
}
export interface AppNotification {
  id: string;
  kind: "nudge" | "draw_day" | "weekly" | "squad" | "welcome";
  arm: string | null;
  bucket: string | null;
  title_en: string;
  title_fr: string;
  body_en: string;
  body_fr: string;
  href: string;
  sent_at: string;
  opened_at: string | null;
  channel: "push" | "in_app";
  reward: number | null;
  rewarded_at: string | null;
  practised_after: boolean | null;
}
export interface MotivationRun {
  sent: AppNotification | null;
  reason: string | null;
}
export interface DrawDayEvent {
  id: string;
  draw: DrawEvent;
  created_at: string;
  seen_at: string | null;
  dismissed_at: string | null;
  mission_id: string | null;
  boost_week: string | null;
  my_crs: number | null;
  projected_crs: number | null;
}
export interface WeeklyResetCard {
  week_start: string;
  effort_minutes: number;
  qualified_days: number;
  active_days: number;
  movement: { skill: Skill; from: number; to: number; delta: number }[];
  focus: Skill | null;
  focus_share: number | null;
  best_day: string | null;
  dismissed: boolean;
}
export interface BanditArmRow {
  bucket: string;
  arm: string;
  a: number;
  b: number;
  n: number;
  mean: number;
}

// ── M8: Canada Life story mode, Shadow Studio, L1 Coach, realtime voice flag ──
export type StoryCity = "moncton" | "montreal" | "ottawa" | "sudbury";
export interface StoryCharacter {
  id: string;
  name: string;
  role_en: string;
  role_fr: string;
  hue: number;
  accent: ListenAccent;
  gender: "f" | "m";
}
/** `{{name}}` = learner first name, `{{mem.key}}` = a remembered fact. `when` shows a line only if memory matches. */
export interface StoryLine {
  who: string; // character id or "narrator"
  fr: string;
  en: string;
  when?: { key: string; eq: string };
}
export interface StoryListening {
  stimulus: Stimulus;
  questions: { stem: string; options: string[]; answer: number; evidence: string }[];
}
export type StoryTask =
  | { type: "speaking"; scenario_id: string; blueprint_id: string }
  | { type: "writing"; item_id: string; blueprint_id: string }
  | { type: "listening"; listening: StoryListening };
export type StoryNode =
  | { id: string; kind: "scene"; place_fr: string; place_en: string; lines: StoryLine[]; next: string }
  | { id: string; kind: "choice"; who: string; prompt_fr: string; prompt_en: string; options: { label_fr: string; label_en: string; next: string; remember?: { key: string; value: string }; bond?: { who: string; delta: number } }[] }
  | { id: string; kind: "task"; intro_fr: string; intro_en: string; task: StoryTask; next: string }
  | { id: string; kind: "end"; cliffhanger_fr: string; cliffhanger_en: string; teaser_fr: string; teaser_en: string };
export interface StoryEpisode {
  id: string; // s1e1
  season: number;
  number: number;
  city: StoryCity;
  title_fr: string;
  title_en: string;
  synopsis_fr: string;
  synopsis_en: string;
  minutes: number;
  characters: string[];
  start: string;
  nodes: Record<string, StoryNode>;
  live: boolean;
  version: number;
}
export type EpisodeStatus = "locked" | "unlocked" | "in_progress" | "completed" | "coming";
export interface EpisodeProgress {
  episode_id: string;
  status: EpisodeStatus;
  node: string | null;
  history: string[];
  tasks: Record<string, { status: "done" | "skipped"; ref: string | null; score: number | null }>;
  started_at: string | null;
  completed_at: string | null;
  missions_needed: number;
}
export interface StoryMemory {
  facts: Record<string, string>;
  bonds: Record<string, number>;
}

export type PhonemeKey = "nasal" | "r" | "liaison" | "u_ou" | "e_closed";
export interface ShadowSentence {
  id: string;
  fr: string;
  en: string;
  source: "studio" | "story" | "items";
  level: number;
}
export interface ShadowWord {
  word: string;
  status: "ok" | "missed" | "changed";
  heard: string | null;
}
/** Acoustic pronunciation scores from the speech provider (Lingolix) — per word and syllable. */
export interface AcousticScore {
  provider: "lingolix" | "ai";
  model_version: string | null;
  accuracy: number; // 0–1
  completeness: number; // 0–1
  fluency: number | null;
  speaking_rate: number | null;
  text: string;
  /** what `text` means in English */
  text_en?: string | null;
  /** the AI listener's scores were compared with a transcript made without seeing the sentence */
  blind_checked?: boolean;
  words: { word: string; accuracy: number; syllables: { text: string; expected: string; heard: string; accuracy: number; missing: boolean }[] }[];
}
export interface ShadowResult {
  id: string;
  sentence_id: string;
  at: string;
  input: "voice" | "typed";
  heard: string;
  words: ShadowWord[];
  accuracy: number; // 0–100
  phonemes: { key: PhonemeKey; score: number; words: string[] }[]; // worst first
  duration_ms: number;
  model_ms: number;
  pace: number; // learner / model duration
  wpm: number;
  /** present when the recording was scored acoustically (sound-based); absent = transcript-based */
  acoustic?: AcousticScore | null;
}
export interface FeatureFlag {
  key: "story_s1" | "realtime_voice";
  on: boolean;
  description: string;
}
export interface GlossaryReview {
  l1: string;
  key: string;
  status: "draft" | "approved" | "needs_fix";
  note: string | null;
  reviewer: string | null;
  at: string | null;
}

// ── M9: certificates, Results Loop, calibrators, Results Wall, human review ──
export type Verification = "self_reported" | "document_checked" | "rejected";
export type RewardChoice = "free_month" | "donation";
export interface Certificate {
  id: string;
  user_id: string;
  exam: "TEF_CANADA" | "TCF_CANADA";
  test_date: string;
  /** as printed on the certificate (TEF: the “ancien score” column) */
  raw_scores: Partial<Record<Skill, number>>;
  nclc: Partial<Record<Skill, number>>;
  /** `certificates/{userId}/{id}.pdf|jpg` (preview: this device’s IndexedDB) */
  file_path: string | null;
  file_name: string | null;
  file_type: string | null;
  file_size: number | null;
  verification: Verification;
  reject_reason: string | null;
  verified_at: string | null;
  verified_by: string | null;
  consent_research: boolean;
  wall_opt_in: boolean;
  reward_choice: RewardChoice | null;
  reward_status: "pending" | "applied" | "none";
  reward_note: string | null;
  prefill_fields: number;
  upload_ms: number | null;
  l1: string | null;
  created_at: string;
}
export interface ResultPair {
  id: string;
  certificate_id: string;
  skill: Skill;
  exam: Certificate["exam"];
  l1: string;
  predicted: number | null;
  predicted_sd: number | null;
  predicted_at: string | null;
  target: number | null;
  p_at_target: number | null;
  hit: 0 | 1 | null;
  actual: number;
  abs_err: number | null;
  verified: boolean;
  created_at: string;
}
export type CalibratorKind = "calibrator_writing" | "calibrator_speaking";
export interface ModelVersion {
  id: string;
  kind: CalibratorKind;
  version: "v0" | "v1" | "v2";
  params: import("@/lib/ml/calibrator").CalibParams;
  metrics: import("@/lib/ml/calibrator").CalibMetrics | null;
  status: "candidate" | "shadow" | "active" | "retired";
  simulated: boolean;
  data_from: string | null;
  data_to: string | null;
  created_at: string;
  promoted_at: string | null;
  promoted_by: string | null;
}
export interface ShadowEntry {
  attempt_id: string;
  skill: "writing" | "speaking";
  l1: string | null;
  at: string;
  raw: number;
  active: number;
  active_id: string;
  shadow: number;
  shadow_id: string;
}
export interface AccuracyReport {
  id: string;
  generated_at: string;
  date_from: string | null;
  date_to: string | null;
  scoring: { skill: "writing" | "speaking"; n: number; within1: number; mae: number; model_id: string }[];
  predictions: { skill: Skill; n: number; within1: number; mae: number }[];
  by_l1: { l1: string; n: number; within1: number }[];
  readiness_ece: number | null;
  n_certificates: number;
}
export interface WallEntry {
  id: string;
  exam: Certificate["exam"];
  l1: string | null;
  skill: Skill;
  from: number;
  to: number;
  weeks: number;
  others: { skill: Skill; nclc: number }[];
  verified_at: string;
  mine: boolean;
}
export interface TrustSettings {
  reward: "free_month" | "donation" | "choice";
  donation_partner: string;
  donation_cents: number;
  review_price_cents: number;
  review_turnaround_days: number;
  reviews_enabled: boolean;
}
export interface ReviewItem {
  skill: "writing" | "speaking";
  attempt_id: string;
  blueprint_id: string;
  prompt: string;
  text: string;
  ai_overall: number;
  ai_criteria: { key: string; nclc: number }[];
  mark: { criteria: Record<string, number>; overall: number; comments: string } | null;
}
export interface HumanReview {
  id: string;
  user_id: string;
  mock_id: string;
  exam: Certificate["exam"];
  l1: string | null;
  items: ReviewItem[];
  price_cents: number;
  status: "requested" | "assigned" | "done" | "cancelled";
  examiner_id: string | null;
  consent_gold: boolean;
  gold_sample_ids: string[];
  created_at: string;
  assigned_at: string | null;
  due_at: string;
  done_at: string | null;
}

// ── M10: B2B console, Examiner Duels, Theme Radar, billing completion, ops ──
export interface Org {
  id: string;
  owner_id: string;
  name: string;
  kind: "consultancy" | "school" | "employer";
  seats: number;
  seat_price_cents: number;
  brand_color: string;
  logo_data_url: string | null;
  created_at: string;
}
export interface OrgInvite {
  id: string;
  org_id: string;
  email: string;
  token: string;
  status: "pending" | "accepted" | "revoked";
  created_at: string;
  accepted_at: string | null;
}
export interface OrgMembership {
  org_id: string;
  org_name: string;
  brand_color: string;
  logo_data_url: string | null;
  scope: import("@/lib/b2b/cohort").ShareScope;
  joined_at: string;
}
export interface Invoice {
  id: string;
  month: string;
  seats: number;
  lines: { label: string; qty: number; unit_cents: number; amount_cents: number }[];
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  status: "draft" | "open" | "paid";
  issued_at: string;
}
export interface DuelPrompt {
  id: string;
  week_index: number;
  title_fr: string;
  title_en: string;
  prompt_fr: string;
  prompt_en: string;
  speak_sec: number;
}
export interface DuelSubmission {
  id: string;
  prompt_id: string;
  week_index: number;
  league: string;
  author: string;
  alias: string;
  text: string;
  input: "voice" | "typed";
  ai_nclc: number;
  votes: number;
  wins: number;
  points: number;
  hidden: boolean;
  flags: string[];
  reports: number;
  sample: boolean;
  created_at: string;
}
export interface ThemeReport {
  id: string;
  user_id: string;
  exam: "TEF_CANADA" | "TCF_CANADA";
  test_date: string;
  task: string;
  theme: import("@/lib/themes/radar").ThemeCat;
  difficulty: number;
  note: string | null;
  status: "accepted" | "rejected";
  reasons: string[];
  sample: boolean;
  created_at: string;
}
export interface Feedback {
  id: string;
  user_id: string | null;
  kind: "bug" | "idea" | "praise" | "question";
  message: string;
  page: string;
  status: "new" | "triaged" | "closed";
  created_at: string;
}
export interface LoadTestResult {
  n: number;
  concurrency: number;
  ok: number;
  failed: number;
  p50_ms: number;
  p95_ms: number;
  max_ms: number;
  wall_ms: number;
  throughput_per_s: number;
  ran_at: string;
}
export interface OpsAlert {
  id: string;
  severity: "critical" | "warning";
  title: string;
  detail: string;
  queue: QueueName | null;
}
export interface LaunchItem {
  key: string;
  label: string;
  status: "done" | "pending" | "blocked";
  evidence: string;
  href: string | null;
}

// ── Translate to English (Dec 2026) ──────────────────────────────────────────
export interface TranslateStatus {
  premium: boolean;
  used: number;
  limit: number;
}

// ── Invite-link squads + leaderboard (Dec 2026) ──────────────────────────────
export interface SquadMemberStat {
  user_id: string;
  name: string;
  is_me: boolean;
  is_owner: boolean;
  /** overall NCLC (measured skills only), null until a scored practice */
  level: number | null;
  best_skill: Skill | null;
  minutes_today: number;
  minutes_week: number;
  streak: number;
  practised_today: boolean;
  updated_at: string | null;
}
export interface MySquad {
  id: string;
  name: string;
  token: string;
  is_owner: boolean;
  max_members: number;
  members: SquadMemberStat[];
}
export interface SquadInvitePreview {
  name: string;
  owner_name: string | null;
  members: number;
  max_members: number;
  full: boolean;
  already_member: boolean;
}

/** Has this learner reviewed Parlé 7, and should we ask? */
export interface ReviewState {
  eligible: boolean;
  active_days: number;
  reviewed: boolean;
  rating: number | null;
  comment: string | null;
  dismissed: number;
  /** the card at the top of Home: from the second day of use until a review is sent */
  card: boolean;
  /** show the pop-up now */
  show: boolean;
}

/** A PDF question pack (Pro). Files live in the private `pdf-packs` bucket. */
export interface PdfPack {
  id: string;
  title_en: string;
  title_fr: string;
  summary_en: string;
  summary_fr: string;
  exam: "TEF_CANADA" | "TCF_CANADA" | "both";
  skill: "listening" | "reading" | "writing" | "speaking" | "mixed";
  level: "A1" | "A2" | "B1" | "B2" | "C1";
  pages: number | null;
  questions: number | null;
  file_path: string;
  size_bytes: number | null;
  published: boolean;
  sort: number;
  downloads: number;
  created_at: string;
}
export type PdfPackInput = Partial<Omit<PdfPack, "downloads" | "created_at">>;
