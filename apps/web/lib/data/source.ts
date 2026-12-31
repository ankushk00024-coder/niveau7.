import type { LoyaltyOffer } from "@/lib/loyalty/shared";
import type { CreatorPortal, Offer } from "@/lib/referral/shared";
import type { DiagnosticStatus, IrtReportT } from "./source-types";
import type { AccuracyReport, Certificate, HumanReview, ModelVersion, ResultPair, RewardChoice, ShadowEntry, TrustSettings, WallEntry } from "@/lib/types";
import type { Prefill } from "@/lib/trust/ocr";
import type { DuelPrompt, DuelSubmission, Feedback, Invoice, LaunchItem, LoadTestResult, Org, OrgInvite, OrgMembership, ThemeReport } from "@/lib/types";
import type { ClientSnapshot, ShareScope } from "@/lib/b2b/cohort";
import type { League, Standing, seasonFor } from "@/lib/duels/league";
import type { ThemeCat, ThemeWeight } from "@/lib/themes/radar";
import type { Currency, guaranteeStatus } from "@/lib/billing/guarantee";
import type { EpisodeProgress, EpisodeStatus, FeatureFlag, GlossaryReview, ShadowResult, ShadowSentence, StoryCharacter, StoryEpisode, StoryMemory } from "@/lib/types";
import type { ModuleKey } from "@/lib/admin/modules";
import type { AdminApi } from "@/lib/admin/types";
import type { AppNotification, BanditArmRow, ChatMessage, DrawDayEvent, ModerationItem, MotivationRun, MySquad, NotificationPrefs, SquadInvitePreview, SquadState, TranslateStatus, WeeklyResetCard } from "@/lib/types";
import type { McqItem, McqMode, McqSet, McqSkill, ListenAccent, Mock, MockKind, ReadinessInfo, Stimulus, ItemStatus as McqStatus } from "@/lib/types";
import type { BillingState, CheckoutConfirmation, CheckoutStart, PortalStart, TrialResult } from "@/lib/billing/types";
import type { Feature } from "@/lib/billing/features";
import type { CourseProgress } from "@/lib/course/engine";
import type { ArmourResult, Entitlement2, GenomeEntry, LevelPoint, Mission, Plan, Product, ProductId, StreakInfo, ReminderPrefs, SkillState, Skill, Accent, LatencyLog, SpeakingMode, SpeakingScenario, SpeakingSession, SpeakingTurn, Attempt, AttemptContext, ContentItem, EvalReport, Examiner, GoldMark, GoldSample, ItemStatus, LevelEstimate, Rubric, TaskBlueprint, AgentRun, AgentRunStatus, AgentName, AnalyticsEvent, DlqMessage, DrawEvent, DrawInput, Entitlement, Goal, GoalInput, LeadInput, Profile, QueueName, QueueStat } from "@/lib/types";

/**
 * Every screen talks to this interface only. Today it is backed by an in-browser
 * mock; when Supabase is connected we add `supabaseSource` with the same shape
 * (auth via Supabase Auth, reads via RLS, writes via /api/v1/*).
 */
export interface Session {
  userId: string;
  email: string;
}

/** Live backend report for /admin/backend (staff only; `infra_report()` in Postgres). */
export interface BackendStatus {
  connected: boolean;
  project_ref: string | null;
  report: {
    generated_at: string;
    postgres: string;
    tables: { name: string; rls: boolean; policies: number; rows: number }[];
    buckets: { id: string; public: boolean; objects: number }[] | null;
    extensions: string[];
    users: number;
    profiles_by_role: Record<string, number> | null;
  } | null;
  error?: string;
}

export interface AgentRunFilter {
  agent?: AgentName | "all";
  status?: AgentRunStatus | "all";
  search?: string;
}

export interface DataSource {
  // Auth (PRD M0)
  getSession(): Promise<Session | null>;
  /** sends a sign-in code (+ one-tap link) from hello@parle7.com; locale picks the e-mail language */
  sendEmailOtp(email: string, locale?: "en" | "fr"): Promise<number>; // resolves with the code length (Supabase uses 8 digits)
  verifyEmailOtp(email: string, code: string): Promise<Session>;
  /** the one-tap button in the sign-in e-mail (/auth/callback?token_hash=…&type=…) */
  verifyEmailLink(tokenHash: string, type: "magiclink" | "signup"): Promise<Session>;
  signInWithProvider(provider: "google"): Promise<Session>;
  signOut(): Promise<void>;
  getBackendStatus(): Promise<BackendStatus>;
  /** Model Gateway: is AI scoring switched on, which provider/models (no secrets). */
  getAiStatus(): Promise<{ configured: boolean; provider: string | null; models: string[]; speech: boolean }>;

  // Profile — GET/PATCH /api/v1/me
  getMe(): Promise<{ profile: Profile; entitlement: Entitlement }>;
  updateMe(patch: Partial<Omit<Profile, "id" | "email" | "role" | "created_at">>): Promise<Profile>;
  deleteMyAudio(): Promise<void>;

  // Goals (PRD M2) — POST /goals · GET /goals/active · PATCH /goals/:id
  getActiveGoal(): Promise<Goal | null>;
  createGoal(input: GoalInput): Promise<Goal>;
  updateGoal(id: string, patch: Partial<GoalInput>): Promise<Goal>;

  // French draws (admin-entered, informational)
  listDraws(): Promise<DrawEvent[]>;
  createDraw(input: DrawInput): Promise<DrawEvent>;
  updateDraw(id: string, patch: Partial<DrawInput>): Promise<DrawEvent>;
  deleteDraw(id: string): Promise<void>;

  // Marketing lead capture (public CRS calculator → `leads`)
  createLead(input: LeadInput): Promise<void>;

  // Analytics (PostHog + `events` mirror)
  track(event: AnalyticsEvent): void;

  // Writing feedback (PRD M3) — GET /tasks · GET /items/:id · POST /writing/submissions · GET /attempts/:id (+ realtime)
  listBlueprints(skill: "writing"): Promise<TaskBlueprint[]>;
  listItems(filter: { blueprintId?: string; status?: ItemStatus | "all" }): Promise<ContentItem[]>;
  getItem(id: string): Promise<ContentItem | null>;
  getDiagnosticItem(): Promise<ContentItem>;
  submitWriting(input: { itemId: string; blueprintId: string; text: string; durationMs: number; context: AttemptContext; missionId?: string | null; mockId?: string | null; ghostOf?: string | null }): Promise<Attempt>;
  getAttempt(id: string): Promise<Attempt | null>;
  listAttempts(filter?: { skill?: Skill }): Promise<Attempt[]>;
  getLevelEstimates(): Promise<LevelEstimate[]>;
  /** Quick level check (onboarding): starting estimate for skills not yet measured. */
  applyPlacement(nclc: number): Promise<void>;
  /** Overall NCLC level used to serve content at the learner's level (null = unknown). */
  getLearnerLevel(): Promise<number | null>;

  // Content Studio + review queue (/admin/content)
  updateItem(id: string, patch: Partial<Pick<ContentItem, "status" | "content" | "theme" | "level_target">>): Promise<ContentItem>;
  generateItems(input: { blueprintId: string; theme: string; level: number; count: number }): Promise<ContentItem[]>;

  // Rubrics (/admin/rubrics)
  listRubrics(): Promise<Rubric[]>;
  saveRubric(r: Rubric): Promise<Rubric>;

  // Gold set + examiner portal (/examiner, /admin/gold)
  listExaminers(): Promise<Examiner[]>;
  currentExaminerId(): string;
  listGoldSamples(filter?: { assignedTo?: string }): Promise<GoldSample[]>;
  getGoldSample(id: string): Promise<GoldSample | null>;
  submitGoldMark(sampleId: string, mark: Omit<GoldMark, "id" | "sample_id" | "examiner_id" | "created_at">): Promise<GoldSample>;
  createGoldSample(input: { text: string; blueprintId: string; l1: string; promptFr: string }): Promise<GoldSample>;
  assignGold(sampleId: string, examinerIds: string[]): Promise<GoldSample>;
  adjudicate(sampleId: string, nclc: number): Promise<GoldSample>;
  runEvals(suite: "writing"): Promise<EvalReport>;

  // AI examiner (PRD M4) — POST /speaking/sessions · /turns · /complete
  listSpeakingScenarios(blueprintId?: string, includeId?: string): Promise<SpeakingScenario[]>;
  startSpeaking(input: { scenarioId: string; mode: SpeakingMode; pressure: number; accent: Accent; context: AttemptContext; privateNoScore: boolean; inputMode: "voice" | "typed"; missionId?: string | null; mockId?: string | null; ghostOf?: string | null }): Promise<SpeakingSession>;
  speakingTurn(sessionId: string, input: { text: string; input: "voice" | "typed"; durationMs: number; audioKey: string | null; sttConfidence: number | null; startedMs: number; timeRemainingSec: number | null }): Promise<{ session: SpeakingSession; reply: SpeakingTurn; shouldEnd: boolean }>;
  redoLastAnswer(sessionId: string): Promise<SpeakingSession>;
  completeSpeaking(sessionId: string, opts: { score: boolean }): Promise<{ session: SpeakingSession; attempt: Attempt | null }>;
  abandonSpeaking(sessionId: string): Promise<void>;
  getSpeakingSession(id: string): Promise<SpeakingSession | null>;
  /** consecutive abandoned speaking sessions (anxiety signal → suggest Calm practice) */
  getAbandonStreak(): Promise<number>;
  listLatency(): Promise<LatencyLog[]>;
  createSpeakingGoldSample(sessionId: string): Promise<GoldSample>;
  purgeExpiredAudio(): Promise<number>;

  // Learner model, plan & engagement (PRD M5)
  getPlan(): Promise<Plan>;
  refreshPlan(): Promise<Plan>;
  updateMission(id: string, status: Mission["status"]): Promise<Mission>;
  setActiveMission(id: string | null): Promise<void>;
  getActiveMission(): Promise<string | null>;
  getStreak(): Promise<StreakInfo>;
  /** Practice minutes this week (Mon–today) vs the weekly goal — Home goal card. */
  getWeekProgress(): Promise<{ week_start: string; minutes: number; goal_minutes: number }>;
  /** Time the learner actively spent in the app (tab visible, recent interaction), in seconds. */
  logActiveTime(seconds: number): void;
  // Admin Control Center tracking: real active time per module, finished practice (scores only), app opens, account blocks
  trackActivity(module: ModuleKey, seconds: number): Promise<void>;
  recordPractice(p: PracticeRecord): Promise<void>;
  appOpened(via: "sign_in" | "open"): Promise<void>;
  /** Engagement intelligence: on a free feature, may this learner keep going, see a nudge, or take a 30-minute pause? */
  engageCheck(module: string): Promise<EngageCheck>;
  engageSeen(kind: "nudge" | "nudge_upgrade" | "nudge_dismiss", module: string): Promise<void>;
  /** Everyone's leaderboard (real learners who practised in the period, first name + initial only). */
  leaderboard(period: "week" | "all"): Promise<GlobalBoard>;
  leaderboardHide(hidden: boolean): Promise<void>;
  // Instructor marketplace (everything stays on Parlé 7: chat, sessions, notes)
  instructorsList(): Promise<import("@/lib/instructors/shared").InstructorsList>;
  instructorGet(slug: string): Promise<import("@/lib/instructors/shared").InstructorProfile | null>;
  /** "Tell me when instructors arrive" (launching soon). */
  instructorInterest(): Promise<void>;
  /** First message to an instructor (opens or reuses the conversation). */
  instructorConnect(instructorId: string, body: string): Promise<{ thread: string; message: { reasons?: string[] } }>;
  learnerThreads(): Promise<import("@/lib/instructors/shared").LearnerThreadSummary[]>;
  learnerThread(threadId: string, after?: number): Promise<import("@/lib/instructors/shared").LearnerThread>;
  learnerThreadSend(threadId: string, body: string): Promise<{ reasons?: string[] }>;
  /** Says whether I'm typing; answers whether the instructor is typing right now. */
  learnerThreadTyping(threadId: string, typing: boolean): Promise<boolean>;
  /** Asks for a free demo call at one of the instructor's open times; opens the conversation. */
  instructorBookDemo(instructorId: string, startsAt: string): Promise<{ thread: string }>;
  instructorReview(instructorId: string, rating: number, body: string): Promise<void>;
  /** Pay, cancel, confirm or report a session paid through Parlé 7. */
  /** Pays for a service: `url` = continue on the card page, `thread` = paid, the conversation is open. */
  instructorBuy?(instructorId: string, service: { title: string; price_cents: number; questions?: string; asked_for?: string; minutes?: number }): Promise<{ url: string } | { thread: string }>;
  /** Back from the card page. */
  instructorBuyDone?(checkout: string): Promise<{ thread: string }>;
  /** Stops a paid service: everything not given yet is refunded. */
  instructorOrderStop?(orderId: string): Promise<void>;
  instructorSessionAct(sessionId: string, action: import("@/lib/instructors/money").SessionAction, detail?: string): Promise<void>;
  /** A paying learner who turned renewal off: should we ask why? */
  cancelAskState(): Promise<{ ask: boolean; answered?: boolean; ends_at?: string }>;
  cancelAskDismiss(): Promise<void>;
  cancelFeedback(reason: CancelReason, details: string | null): Promise<void>;
  /** This browser (kind + whether Parlé 7 is on its home screen), told to the server once per app session. */
  devicePing(d: import("@/lib/install/device").DeviceInfo, key: string, model?: string | null): Promise<void>;
  getAccountState(): Promise<AccountState>;
  /** Staff console (Supabase only; the browser preview has no other accounts to administer). */
  admin: AdminApi;
  // French from zero (beginner course) + streak reminders
  /** Vocabulary: spaced-repetition cards of the words the learner has met (word id → card). */
  getVocabCards(): Promise<import("@/lib/vocab/engine").VocabCards>;
  /** Save a finished vocabulary session (cards + a practice record for the streak). */
  saveVocabSession(r: { deckId: string | null; updates: import("@/lib/vocab/engine").VocabCards; correct: number; total: number; seconds: number }): Promise<{ xp: number; before: import("@/lib/types").StreakInfo; streak: import("@/lib/types").StreakInfo }>;
  // PDF question packs (Pro) — learners see published packs; staff see all and manage them
  listPdfPacks(): Promise<import("@/lib/types").PdfPack[]>;
  /** A short-lived download link (Pro or staff only; counts the download). */
  openPdfPack(id: string): Promise<string>;
  uploadPdfPack(file: File): Promise<{ path: string; size: number }>;
  savePdfPack(p: import("@/lib/types").PdfPackInput): Promise<string>;
  deletePdfPack(id: string): Promise<void>;
  /** Rating pop-up (out of 5 + suggestion), asked after 3 days of use. */
  getReviewState(): Promise<import("@/lib/types").ReviewState>;
  submitReview(r: { rating: number; comment: string | null; source: "popup" | "email" | "profile" | "home" }): Promise<void>;
  dismissReview(): Promise<void>;
  /** "I'm starting from zero" vs "I already know some French" (onboarding) */
  setStartMode(mode: "zero" | "some"): Promise<void>;
  /** Beginner mode for practice: very basic content and short sets until "French from zero" is done. */
  getPracticeProfile(): Promise<import("@/lib/core/beginner").PracticeProfile>;
  getCourseProgress(): Promise<CourseProgress>;
  /** A finished lesson (or the final checkpoint): saves it, counts for the streak, returns the new state. */
  completeLesson(id: string, r: { correct: number; total: number; seconds: number }): Promise<{ progress: CourseProgress; streak: StreakInfo; before: StreakInfo; xp: number }>;
  getReminderPrefs(): Promise<ReminderPrefs>;
  setReminderPrefs(p: Omit<ReminderPrefs, "push_devices">): Promise<ReminderPrefs>;
  /** Ask for notification permission and subscribe this browser to streak reminders. */
  enablePush(): Promise<"granted" | "denied" | "unsupported" | "error">;
  /** A natural-voice recording of a listening clip (made once on the server, shared), or null to use the device voice. */
  naturalClip(stim: Stimulus): Promise<Blob | null>;
  /** examiner sentences already recorded in this voice: their audio addresses, null where there is no recording yet */
  examinerClipUrls(sentences: string[], gender: "f" | "m", cast?: string, set?: "cast" | "shared"): Promise<{ urls: (string | null)[]; set: "cast" | "shared" } | null>;
  /** Creator referrals: the public offer behind a link, crediting the signed-in learner, and their own offer. */
  referralInfo(slug: string): Promise<{ slug: string; offer: Offer | null } | null>;
  referralAttach(slug: string, source: string | null): Promise<{ slug: string; offer: Offer | null } | null>;
  myReferralOffer(): Promise<Offer | null>;
  /** The learner's own $11 thank-you price, if they have one. */
  myLoyaltyOffer(): Promise<LoyaltyOffer | null>;
  loyaltyOfferSeen(): Promise<void>;
  /** A creator's own read-only dashboard from the key in their private link (null = link not valid any more). */
  creatorPortal(key: string): Promise<CreatorPortal | null>;
  /** Soya AI, the French tutor: availability, conversations, messages, one turn, preferences. */
  soyaStatus(): Promise<{ enabled: boolean }>;
  soyaConversations(): Promise<SoyaConversation[]>;
  soyaMessages(conversationId: string): Promise<SoyaMessage[]>;
  soyaSend(input: { conversationId: string | null; text?: string; regenerate?: boolean }): Promise<SoyaSendResult>;
  soyaDelete(conversationId: string): Promise<void>;
  soyaGetPrefs(): Promise<SoyaPrefsRow>;
  soyaSetPrefs(p: Partial<SoyaPrefsRow>): Promise<void>;
  /** What the learner said, transcribed on the server from their recording (null = couldn't). */
  /** server transcription; "lesson" = a short sentence in the free course (no Premium needed) */
  transcribeSpeech(recording: Blob, purpose?: "lesson"): Promise<string | null>;
  /** One recording checked against the exact sentence that was shown. Says why when there is no result; the audio is not stored. */
  checkPronunciation(input: { sentence: string; audio: Blob | null; wav: Blob | null; signal?: AbortSignal }): Promise<import("@/lib/guided/feedback").PronunciationCheck>;
  /** Guided Speaking: ids of the lessons this learner has completed, and marking one complete (complete, not mastered: no score). */
  getGuidedDone(): Promise<string[]>;
  completeGuided(id: string, seconds: number): Promise<void>;
  /** Send one test notification to this learner's browsers (server: at most one a minute). */
  sendTestPush(locale: "en" | "fr"): Promise<"sent" | "no_device" | "too_soon" | "error">;
  getRestWeekdays(): Promise<number[]>;
  setRestWeekdays(days: number[]): Promise<void>;
  getGenome(): Promise<GenomeEntry[]>;
  reviewGenome(errorType: string, grade: "again" | "hard" | "good" | "easy", seconds: number): Promise<GenomeEntry>;
  getSkillStates(): Promise<SkillState[]>;
  getLevelHistory(): Promise<LevelPoint[]>;
  submitArmour(drillId: string, input: { text: string; input: "voice" | "typed"; durationMs: number; missionId: string | null }): Promise<ArmourResult>;

  // Billing — Stripe Checkout / Billing / customer portal. Access is granted only by the server from Stripe's state.
  /** Signed-in learner's plan, subscription, invoices and free tries. */
  getBilling(): Promise<BillingState>;
  /** Server creates (or reuses) a Stripe Checkout session for a plan id from the trusted catalogue. */
  startCheckout(planId: string): Promise<CheckoutStart>;
  /** Stripe customer portal (cards, invoices, cancel). */
  openBillingPortal(): Promise<PortalStart>;
  /** Ask the server to re-read this learner's subscription from Stripe (after returning from Checkout). */
  syncBilling(): Promise<void>;
  /** Back from Stripe Checkout: the server confirms that session with Stripe and applies the subscription. */
  confirmCheckout(sessionId: string): Promise<CheckoutConfirmation>;
  /** Start / check the one free try of a Premium feature. */
  tryFeature(feature: Feature): Promise<TrialResult>;

  // Legacy billing (preview products; kept for the mock data source)
  listProducts(): Promise<Product[]>;
  getEntitlement(): Promise<Entitlement2>;
  checkout(productId: ProductId, platform: "web" | "ios" | "android"): Promise<Entitlement2>;
  restorePurchases(): Promise<Entitlement2>;
  cancelSubscription(): Promise<Entitlement2>;
  getScoringAllowance(context: AttemptContext): Promise<{ allowed: boolean; used: number; limit: number | null; tier: string }>;

  // Reading & Listening (PRD M6) — POST /mcq/sets · POST /mcq/answer
  /** `withMock` adds this learner's AI-written full-mock questions (the set runner needs them; the staff bank doesn't) */
  listStimuli(opts?: { withMock?: boolean }): Promise<Stimulus[]>;
  listMcqItems(filter?: { skill?: McqSkill; status?: McqStatus | "all"; withMock?: boolean }): Promise<McqItem[]>;
  startMcqSet(input: { skill: McqSkill; mode: McqMode; accent?: ListenAccent | "mix" | null; speed?: number; noise?: boolean; context: AttemptContext; size?: number; fixedItems?: string[]; timeLimitSec?: number | null; missionId?: string | null; mockId?: string | null; ghostOf?: string | null }): Promise<McqSet>;
  answerMcq(setId: string, input: { itemId: string; selected: number | null; ms: number; plays: number }): Promise<{ set: McqSet; correct: boolean; item: McqItem }>;
  finishMcqSet(setId: string): Promise<McqSet>;
  getMcqSet(id: string): Promise<McqSet | null>;
  listMcqSets(filter?: { skill?: McqSkill }): Promise<McqSet[]>;
  getListeningLadder(): Promise<{ accent: ListenAccent | "mix"; answered: number; correct: number; unlocked: boolean; mastered: boolean }[]>;
  // MCQ bank admin (/admin/items): Content Studio for MCQ, QA, human audio, IRT refit
  generateMcq(input: { templateKey: string; count: number; accent: ListenAccent | null }): Promise<{ items: McqItem[]; rejected: number }>;
  reviewMcqItem(id: string, status: McqStatus): Promise<McqItem>;
  markHumanAudio(stimulusId: string): Promise<void>;
  simulatePilot(personsPerItem?: number): Promise<number>;
  refitIrt(): Promise<IrtReportT>;
  getIrtReport(): Promise<IrtReportT | null>;
  // Practice exams — POST /mocks · POST /mocks/:id/finish
  createMock(input: { exam: "TEF_CANADA" | "TCF_CANADA"; kind: MockKind; level?: number | null; missionId?: string | null }): Promise<Mock>;
  getMock(id: string): Promise<Mock | null>;
  listMocks(): Promise<Mock[]>;
  /** `progressive`: open the section with its first texts and add questions while the AI writes them. */
  startMockSection(mockId: string, idx: number, opts?: { progressive?: boolean }): Promise<Mock>;
  // Readiness + full Level test — GET /readiness · /diagnostic/*
  getReadiness(): Promise<ReadinessInfo>;
  getDiagnosticStatus(): Promise<DiagnosticStatus>;
  startDiagnostic(): Promise<void>;

  // Squads (PRD M7) — matching job, Squad tab, chat (Supabase Realtime) + Community Moderator
  getSquadState(): Promise<SquadState>;
  // Invite-link squads (Premium to create; anyone with the link can join) + leaderboard of members' practice
  getMySquad(): Promise<MySquad | null>;
  createMySquad(name: string): Promise<MySquad>;
  getSquadInvite(token: string): Promise<SquadInvitePreview | null>;
  joinSquadByToken(token: string): Promise<MySquad>;
  leaveMySquad(): Promise<void>;
  resetSquadLink(): Promise<MySquad>;
  /** Shares this learner's level, practice time and best skill with their squad (no-op when not in one). */
  publishSquadStats(): Promise<void>;
  // Translate the French on a practice question into English (5 free in total, unlimited with Premium)
  getTranslateStatus(): Promise<TranslateStatus>;
  /** Throws Error("translate_limit") when the free translations are used up, "translate_unavailable" on failure. */
  translateToEnglish(parts: string[]): Promise<{ en: string[]; status: TranslateStatus }>;
  joinSquadMatching(input: { visible: boolean }): Promise<SquadState>;
  setSquadVisibility(visible: boolean): Promise<SquadState>;
  leaveSquad(): Promise<SquadState>;
  listSquadMessages(): Promise<ChatMessage[]>;
  sendSquadMessage(text: string): Promise<ChatMessage>;
  reportMessage(id: string): Promise<void>;
  blockMember(memberId: string): Promise<void>;
  unblockMember(memberId: string): Promise<void>;
  listModerationQueue(): Promise<ModerationItem[]>;
  resolveModeration(messageId: string, action: "restore" | "remove"): Promise<void>;
  // Push + Motivation agent (A8) — devices, notifications, bandit_state
  getNotificationPrefs(): Promise<NotificationPrefs>;
  setNotificationPrefs(patch: Partial<Pick<NotificationPrefs, "enabled" | "timezone">>): Promise<NotificationPrefs>;
  registerDevice(input: { platform: "web" | "ios" | "android"; permission: NotificationPrefs["push_permission"] }): Promise<NotificationPrefs>;
  listNotifications(): Promise<AppNotification[]>;
  markNotificationOpened(id: string): Promise<AppNotification | null>;
  runMotivation(): Promise<MotivationRun>;
  runRewardJob(shiftHours?: number): Promise<number>;
  getBanditState(): Promise<{ rows: BanditArmRow[]; log: AppNotification[] }>;
  // Draw-Day events + weekly reset + experiments
  getDrawDayEvent(): Promise<DrawDayEvent | null>;
  getDrawEvent(id: string): Promise<DrawDayEvent | null>;
  acceptDrawChallenge(id: string): Promise<DrawDayEvent>;
  dismissDrawDay(id: string): Promise<void>;
  getWeeklyReset(): Promise<WeeklyResetCard>;
  dismissWeeklyReset(weekStart: string): Promise<void>;
  setExperimentOverride(variant: "squad" | "solo" | null): Promise<void>;

  // Canada Life story mode (PRD M8) — episode graph, progress, character memory
  listEpisodes(): Promise<{ episode: StoryEpisode; status: EpisodeStatus; missions_needed: number; progress: EpisodeProgress | null; enabled: boolean }[]>;
  getEpisodeState(id: string): Promise<{ episode: StoryEpisode; status: EpisodeStatus; missions_needed: number; progress: EpisodeProgress | null; memory: StoryMemory; characters: StoryCharacter[] } | null>;
  startEpisode(id: string): Promise<EpisodeProgress>;
  advanceEpisode(id: string, input?: { choice?: number; missionId?: string | null }): Promise<EpisodeProgress>;
  completeStoryTask(id: string, nodeId: string, result: { status: "done" | "skipped"; ref: string | null; score: number | null }): Promise<EpisodeProgress>;
  restartEpisode(id: string): Promise<EpisodeProgress>;
  // /admin/story editor
  saveEpisode(ep: StoryEpisode): Promise<{ episode: StoryEpisode; errors: string[] }>;
  setEpisodeLive(id: string, live: boolean): Promise<{ episode: StoryEpisode; errors: string[] }>;
  validateStoryEpisode(ep: StoryEpisode): Promise<string[]>;
  // Pronunciation
  listShadowSentences(): Promise<ShadowSentence[]>;
  /** `audio` (the learner's recording) is scored by the speech provider when it's connected; `acoustic` is set internally. */
  submitShadow(input: { sentenceId: string; heard: string; durationMs: number; input: "voice" | "typed"; missionId?: string | null; audio?: Blob | null; wav?: Blob | null; acoustic?: import("@/lib/types").AcousticScore | null }): Promise<ShadowResult>;
  listShadowResults(): Promise<ShadowResult[]>;
  // L1 Coach glossary review + feature flags
  listGlossaryReviews(): Promise<GlossaryReview[]>;
  reviewGlossary(l1: string, key: string, status: GlossaryReview["status"], note?: string): Promise<GlossaryReview>;
  listFeatureFlags(): Promise<FeatureFlag[]>;
  setFeatureFlag(key: FeatureFlag["key"], on: boolean): Promise<FeatureFlag[]>;

  // ── M9 trust: certificates (POST /certificates), Results Loop, calibrators, accuracy, wall, reviews ──
  getTrustSettings(): Promise<TrustSettings>;
  saveTrustSettings(s: Partial<TrustSettings>): Promise<TrustSettings>;
  prefillCertificate(file: Blob & { name?: string }): Promise<Prefill>;
  submitCertificate(input: { exam: Certificate["exam"]; test_date: string; raw_scores: Partial<Record<Skill, number>>; file: Blob | null; file_name?: string | null; consent_research: boolean; wall_opt_in: boolean; reward_choice: RewardChoice | null; prefill_fields: number; upload_ms: number | null }): Promise<Certificate>;
  listCertificates(): Promise<Certificate[]>;
  updateCertificate(id: string, patch: { wall_opt_in?: boolean; consent_research?: boolean }): Promise<Certificate>;
  getCertificateFile(id: string): Promise<Blob | null>;
  listCertificateQueue(): Promise<Certificate[]>;
  verifyCertificate(id: string, decision: "document_checked" | "rejected", reason?: string): Promise<Certificate>;
  listResultPairs(): Promise<ResultPair[]>;
  listModelVersions(): Promise<ModelVersion[]>;
  fitCalibrator(skill: "writing" | "speaking", version: "v1" | "v2", opts?: { simulate?: boolean }): Promise<ModelVersion>;
  setModelStatus(id: string, status: ModelVersion["status"]): Promise<{ model: ModelVersion; blockers: string[] }>;
  listShadowLog(): Promise<ShadowEntry[]>;
  generateAccuracyReport(): Promise<AccuracyReport>;
  getAccuracyReport(): Promise<AccuracyReport | null>;
  getResultsWall(): Promise<WallEntry[]>;
  listReviewableMocks(): Promise<Mock[]>;
  bookHumanReview(mockId: string, consentGold: boolean): Promise<HumanReview>;
  listMyReviews(): Promise<HumanReview[]>;
  getHumanReview(id: string): Promise<HumanReview | null>;
  cancelHumanReview(id: string): Promise<HumanReview>;
  listAllReviews(): Promise<HumanReview[]>;
  assignReview(id: string, examinerId: string): Promise<HumanReview>;
  listExaminerReviews(): Promise<HumanReview[]>;
  submitReviewMark(id: string, attemptId: string, mark: { criteria: Record<string, number>; overall: number; comments: string }): Promise<HumanReview>;

  // ── M10 B2B console (/b2b) — RLS by org_id + learner consent scope ──
  getOrg(): Promise<Org | null>;
  createOrg(input: { name: string; kind: Org["kind"]; seats: number }): Promise<Org>;
  updateOrg(patch: Partial<Pick<Org, "name" | "seats" | "brand_color" | "logo_data_url">>): Promise<Org>;
  listClients(): Promise<ClientSnapshot[]>;
  getClient(id: string): Promise<ClientSnapshot | null>;
  setSampleClientScope(id: string, scope: ShareScope): Promise<void>;
  listInvites(): Promise<OrgInvite[]>;
  createInvite(email: string): Promise<OrgInvite>;
  revokeInvite(id: string): Promise<void>;
  getInvite(token: string): Promise<{ invite: OrgInvite; org: { name: string; brand_color: string; logo_data_url: string | null; kind: Org["kind"] } } | null>;
  acceptInvite(token: string, scope: ShareScope): Promise<OrgMembership>;
  getMembership(): Promise<OrgMembership | null>;
  updateMembershipScope(scope: ShareScope): Promise<OrgMembership>;
  leaveOrg(): Promise<void>;
  listInvoices(): Promise<Invoice[]>;
  // ── M10 Examiner Duels + Exam topics ──
  getDuelHome(): Promise<{ season: ReturnType<typeof seasonFor>; league: League; prompt: DuelPrompt; mine: DuelSubmission | null; field: DuelSubmission[]; table: (Standing & { alias: string; sample: boolean; rounds: number; mine: boolean })[]; votes_cast: number }>;
  submitDuel(input: { text: string; input: "voice" | "typed"; durationMs: number }): Promise<DuelSubmission>;
  getDuelPair(): Promise<[{ id: string; text: string; input: "voice" | "typed" }, { id: string; text: string; input: "voice" | "typed" }] | null>;
  voteDuel(a: string, b: string, winner: string): Promise<void>;
  reportDuel(id: string, reason: string): Promise<void>;
  listDuelModeration(): Promise<DuelSubmission[]>;
  moderateDuel(id: string, hidden: boolean): Promise<void>;
  submitThemeReport(input: { exam: ThemeReport["exam"]; test_date: string; task: string; theme: ThemeCat; difficulty: number; note: string | null }): Promise<ThemeReport>;
  listMyThemeReports(): Promise<ThemeReport[]>;
  getThemeRadar(): Promise<{ weights: ThemeWeight[]; tasks: { task: string; n: number }[]; n_reports: number; n_rejected: number; n_sample: number; recent_rejected: ThemeReport[]; bias_on: boolean }>;
  setThemeBias(on: boolean): Promise<void>;
  // ── M10 billing completion + hardening ──
  getPricing(currency: Currency): Promise<Product[]>;
  getGuarantee(): Promise<ReturnType<typeof guaranteeStatus> & { extension_weeks: number; claimed: boolean }>;
  claimGuarantee(): Promise<Entitlement2>;
  exportMyData(): Promise<Blob>;
  deleteAccount(confirm: string): Promise<{ user_id: string; requested_at: string; hard_delete_by: string }>;
  submitFeedback(input: { kind: Feedback["kind"]; message: string; page: string }): Promise<Feedback>;
  listFeedback(): Promise<Feedback[]>;
  setFeedbackStatus(id: string, status: Feedback["status"]): Promise<void>;
  runLoadTest(n?: number): Promise<LoadTestResult>;
  getLastLoadTest(): Promise<LoadTestResult | null>;
  getLaunchChecklist(): Promise<LaunchItem[]>;

  // Admin (PRD M1)
  listAgentRuns(filter: AgentRunFilter): Promise<AgentRun[]>;
  listQueues(): Promise<QueueStat[]>;
  listDlq(queue: QueueName): Promise<DlqMessage[]>;
  retryDlq(queue: QueueName, msgIds: number[]): Promise<void>;

  // Demo only — lets us preview role-gated screens before real auth exists.
  setDemoRole?(role: Profile["role"]): Promise<void>;
}

/** Soya AI (the French tutor) */
export interface SoyaConversation {
  id: string;
  title: string;
  updated_at: string;
}
export interface SoyaMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}
export interface SoyaPrefsRow {
  french_level: string | null;
  preferred_explanation_language: "hinglish" | "hindi" | "english" | "french";
  exam_target: string | null;
}
/** Error codes thrown by soyaSend: daily_limit, ai_busy, ai_failed, soya_disabled, not_found, offline, unauthenticated */
export type SoyaSendResult = { conversationId: string; reply: string; messageId: string };

export interface PracticeRecord {
  kind: "practice" | "exam" | "diagnostic";
  module: ModuleKey;
  skill?: Skill | null;
  exam?: string | null;
  score?: number | null;
  correct?: number | null;
  total?: number | null;
  duration_s?: number | null;
  completed?: boolean;
  ref: string;
}
export interface AccountState {
  blocked: boolean;
  kind?: "suspension" | "deactivation";
  ends_at?: string | null;
  reason?: string | null;
}

export type EngageCheck =
  | { state: "ok"; exempt?: boolean; free_sessions?: number }
  | { state: "nudge"; level: "soft" | "strong"; free_sessions: number; minutes_today: number; heavy_at: number }
  | { state: "cap"; until: string; started?: boolean };
export type CancelReason = "too_expensive" | "not_using" | "exam_done" | "missing_feature" | "quality" | "technical" | "switching" | "other";
export interface GlobalBoardRow {
  rank: number;
  name: string;
  minutes: number;
  sessions: number;
  streak: number;
  me: boolean;
}
export interface GlobalBoard {
  period: "week" | "all";
  total: number;
  hidden: boolean;
  me: { rank: number; minutes: number; sessions: number; streak: number } | null;
  rows: GlobalBoardRow[];
}
