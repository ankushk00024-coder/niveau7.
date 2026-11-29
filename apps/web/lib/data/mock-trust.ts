/**
 * Mock of the M9 surface: certificates (upload, prefill, verification queue, rewards), the Results
 * Loop, Calibrator v1/v2 (fit → candidate → shadow → active, gated), the public accuracy report,
 * the Results Wall and the Human Examiner Review marketplace.
 * TODO(supabase): certificates (+ bucket), result_pairs, model_versions, accuracy_reports,
 * human_reviews tables; `calibrate` job; POST /certificates · GET /results-wall · POST /reviews/human.
 */
import type { Certificate, Entitlement2, Goal, GoldSample, HumanReview, LevelPoint, Mock, ModelVersion, Profile, ResultPair, ReviewItem, Skill, TrustSettings, AccuracyReport, WallEntry, Attempt, SpeakingResult, WritingResult } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";
import { toNclc } from "@/lib/core/nclc";
import { prefillFromFile } from "@/lib/trust/ocr";
import { getCertFile, saveCertFile } from "@/lib/trust/cert-store";
import { linkPredictions, predictionAccuracy, wallStory } from "@/lib/trust/results";
import { evaluateCalibrator, fitCalibrator, promotionBlockers, simulatePilot, type CalibPair } from "@/lib/ml/calibrator";
import { mulberry32 } from "@/lib/ml/irt";
import { models, saveModels, shadowLog } from "./calib-runtime";
import { insertGold, needsAdjudication, writingMock } from "./mock-writing";
import { scenarioById } from "@/lib/speaking/content";
import { WRITING_BLUEPRINTS } from "@/lib/writing/content";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  history: "n7.mock.levelhist",
  attempts: "n7.mock.attempts",
  mocks: "n7.mock.mocks",
  ent: "n7.mock.entitlement",
  events: "n7.mock.events",
  certs: "n7.mock.certificates",
  pairs: "n7.mock.resultPairs",
  settings: "n7.mock.trustSettings",
  reports: "n7.mock.accuracyReports",
  reviews: "n7.mock.humanReviews",
};

/** Placeholder CAD price until the store/Stripe product exists. */
export const DEFAULT_TRUST: TrustSettings = { reward: "choice", donation_partner: "a newcomer-support charity (to be chosen)", donation_cents: 1000, review_price_cents: 3900, review_turnaround_days: 5, reviews_enabled: true };

const me = () => read<{ userId: string }>(K.session)?.userId ?? null;
const certs = () => read<Certificate[]>(K.certs) ?? [];
const pairs = () => read<ResultPair[]>(K.pairs) ?? [];
const reviews = () => read<HumanReview[]>(K.reviews) ?? [];
const settings = () => ({ ...DEFAULT_TRUST, ...(read<Partial<TrustSettings>>(K.settings) ?? {}) });
function track(name: string, props: Record<string, unknown>) {
  const list = read<unknown[]>(K.events) ?? [];
  write(K.events, [...list.slice(-199), { name, props, at: new Date().toISOString() }]);
}

function applyReward(c: Certificate): Pick<Certificate, "reward_status" | "reward_note"> {
  if (!c.reward_choice) return { reward_status: "none", reward_note: null };
  if (c.reward_choice === "donation") {
    const s = settings();
    return { reward_status: "applied", reward_note: `$${(s.donation_cents / 100).toFixed(0)} donation to ${s.donation_partner} (preview — no money moves yet)` };
  }
  // one free month: extend a paid period, or open a 30-day Sprint
  const e = read<Entitlement2>(K.ent);
  const now = Date.now();
  const base = e && e.tier !== "free" && e.expires_at && new Date(e.expires_at).getTime() > now ? new Date(e.expires_at).getTime() : now;
  const next: Entitlement2 = e && e.tier !== "free" && base > now ? { ...e, expires_at: new Date(base + 30 * 864e5).toISOString() } : { tier: "premium", source: "manual", expires_at: new Date(now + 30 * 864e5).toISOString(), will_renew: false, product_id: null };
  write(K.ent, next);
  return { reward_status: "applied", reward_note: `1 free month — access until ${next.expires_at!.slice(0, 10)}` };
}

// ── calibration data ──
async function goldPairs(skill: "writing" | "speaking"): Promise<{ pairs: CalibPair[]; dates: string[] }> {
  const gold = await writingMock.listGoldSamples();
  const ok = gold.filter((g) => g.skill === skill && g.marks.length > 0 && g.ai_overall != null && !needsAdjudication(g));
  return {
    pairs: ok.map((g) => ({ x: g.ai_overall!, y: g.adjudicated_nclc ?? g.marks.reduce((s, m) => s + m.overall_nclc, 0) / g.marks.length, l1: g.l1 || "unknown", source: "gold" as const })),
    dates: ok.flatMap((g) => g.marks.map((m) => m.created_at)),
  };
}
function certPairs(skill: Skill): CalibPair[] {
  return pairs()
    .filter((p) => p.verified && p.skill === skill && p.predicted != null)
    .map((p) => ({ x: p.predicted!, y: p.actual, l1: p.l1, source: "certificate" as const, p: p.p_at_target, hit: p.hit }));
}

// ── reviews ──
async function reviewItemsFor(mock: Mock): Promise<ReviewItem[]> {
  const all = read<Attempt[]>(K.attempts) ?? [];
  const out: ReviewItem[] = [];
  for (const sec of mock.sections) {
    if (sec.skill !== "writing" && sec.skill !== "speaking") continue;
    const a = all.find((x) => x.id === sec.ref_id);
    if (!a) continue;
    const r = (sec.skill === "writing" ? a.result : a.speaking_result) as (WritingResult | SpeakingResult) | null;
    if (!r) continue;
    let prompt = "";
    if (sec.skill === "writing") prompt = (await writingMock.getItem(a.item_id))?.content.prompt_fr ?? WRITING_BLUEPRINTS.find((b) => b.id === a.blueprint_id)?.name ?? "";
    else prompt = scenarioById(a.item_id)?.task_fr ?? "";
    out.push({ skill: sec.skill, attempt_id: a.id, blueprint_id: a.blueprint_id, prompt, text: a.response_text, ai_overall: r.overall, ai_criteria: r.criteria, mark: null });
  }
  return out;
}

export const trustMock: Pick<
  DataSource,
  | "getTrustSettings"
  | "saveTrustSettings"
  | "prefillCertificate"
  | "submitCertificate"
  | "listCertificates"
  | "updateCertificate"
  | "getCertificateFile"
  | "listCertificateQueue"
  | "verifyCertificate"
  | "listResultPairs"
  | "listModelVersions"
  | "fitCalibrator"
  | "setModelStatus"
  | "listShadowLog"
  | "generateAccuracyReport"
  | "getAccuracyReport"
  | "getResultsWall"
  | "listReviewableMocks"
  | "bookHumanReview"
  | "listMyReviews"
  | "getHumanReview"
  | "cancelHumanReview"
  | "listAllReviews"
  | "assignReview"
  | "listExaminerReviews"
  | "submitReviewMark"
> = {
  async getTrustSettings() {
    return settings();
  },
  async saveTrustSettings(s) {
    await wait(200);
    if (s.review_price_cents != null && (s.review_price_cents < 0 || s.review_price_cents > 100000)) throw new Error("VALIDATION");
    const next = { ...settings(), ...s };
    write(K.settings, next);
    return next;
  },

  // ── certificates ──
  async prefillCertificate(file) {
    await wait(500);
    return prefillFromFile(file);
  },
  async submitCertificate(input) {
    await wait(400);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    const nclc: Partial<Record<Skill, number>> = {};
    for (const [skill, score] of Object.entries(input.raw_scores) as [Skill, number][]) {
      const r = toNclc(input.exam, skill, score);
      if (!r.ok) throw new Error("VALIDATION");
      nclc[skill] = r.nclc;
    }
    if (!Object.keys(nclc).length || !/^\d{4}-\d{2}-\d{2}$/.test(input.test_date) || input.test_date > new Date().toISOString().slice(0, 10)) throw new Error("VALIDATION");
    const id = uuid();
    let file_path: string | null = null;
    if (input.file) {
      const ext = input.file.type === "application/pdf" ? "pdf" : input.file.type.startsWith("image/") ? input.file.type.split("/")[1] : "bin";
      file_path = `certificates/${uid}/${id}.${ext}`;
      await saveCertFile(file_path, input.file);
    }
    const s = settings();
    const profile = read<Profile>(K.profile);
    const c: Certificate = {
      id,
      user_id: uid,
      exam: input.exam,
      test_date: input.test_date,
      raw_scores: input.raw_scores,
      nclc,
      file_path,
      file_name: input.file_name ?? null,
      file_type: input.file?.type ?? null,
      file_size: input.file?.size ?? null,
      verification: "self_reported",
      reject_reason: null,
      verified_at: null,
      verified_by: null,
      consent_research: input.consent_research,
      wall_opt_in: input.wall_opt_in,
      reward_choice: s.reward === "choice" ? (input.reward_choice ?? "free_month") : s.reward,
      reward_status: "pending",
      reward_note: null,
      prefill_fields: input.prefill_fields,
      upload_ms: input.upload_ms,
      l1: profile?.l1 ?? null,
      created_at: new Date().toISOString(),
    };
    write(K.certs, [c, ...certs()]);
    // Results Loop: pair the certificate with what we predicted in the 14 days before the test
    const goal = read<Goal>(K.goal);
    const linked = linkPredictions(c.test_date, nclc, read<LevelPoint[]>(K.history) ?? [], goal?.target_nclc ?? {});
    const rows: ResultPair[] = linked.map((l) => ({ id: uuid(), certificate_id: id, exam: c.exam, l1: c.l1 ?? "unknown", verified: false, created_at: c.created_at, ...l }));
    write(K.pairs, [...rows, ...pairs()]);
    track("certificate_uploaded", { exam: c.exam, prefill_fields: input.prefill_fields, seconds: Math.round((input.upload_ms ?? 0) / 1000) });
    for (const r of rows) if (r.abs_err != null) track("prediction_error", { skill: r.skill, abs_err: r.abs_err });
    return c;
  },
  async listCertificates() {
    await wait(100);
    const uid = me();
    return certs().filter((c) => c.user_id === uid);
  },
  async updateCertificate(id, patch) {
    await wait(150);
    const list = certs();
    const i = list.findIndex((c) => c.id === id && c.user_id === me());
    if (i < 0) throw new Error("NOT_FOUND");
    list[i] = { ...list[i], ...(patch.wall_opt_in != null ? { wall_opt_in: patch.wall_opt_in } : {}), ...(patch.consent_research != null ? { consent_research: patch.consent_research } : {}) };
    write(K.certs, list);
    if (patch.wall_opt_in != null) track("wall_opt_in", { on: patch.wall_opt_in });
    return list[i];
  },
  async getCertificateFile(id) {
    const c = certs().find((x) => x.id === id);
    return c?.file_path ? getCertFile(c.file_path) : null;
  },
  async listCertificateQueue() {
    await wait(150);
    const order = { self_reported: 0, document_checked: 1, rejected: 2 };
    return [...certs()].sort((a, b) => order[a.verification] - order[b.verification] || (a.created_at < b.created_at ? 1 : -1));
  },
  async verifyCertificate(id, decision, reason) {
    await wait(300);
    const list = certs();
    const i = list.findIndex((c) => c.id === id);
    if (i < 0) throw new Error("NOT_FOUND");
    if (decision === "rejected" && !reason?.trim()) throw new Error("VALIDATION");
    const prof = read<Profile>(K.profile);
    let c: Certificate = { ...list[i], verification: decision, reject_reason: decision === "rejected" ? reason!.trim() : null, verified_at: new Date().toISOString(), verified_by: prof?.display_name ?? "staff" };
    // the reward is applied once, after verification (PRD AC)
    if (decision === "document_checked" && c.reward_status === "pending") c = { ...c, ...applyReward(c) };
    if (decision === "rejected" && c.reward_status === "pending") c = { ...c, reward_status: "none", reward_note: null };
    list[i] = c;
    write(K.certs, list);
    write(
      K.pairs,
      pairs().map((p) => (p.certificate_id === id ? { ...p, verified: decision === "document_checked" } : p)),
    );
    return c;
  },
  async listResultPairs() {
    await wait(80);
    return pairs();
  },

  // ── calibrators ──
  async listModelVersions() {
    await wait(100);
    return models();
  },
  async fitCalibrator(skill, version, opts) {
    await wait(900);
    const gp = await goldPairs(skill);
    const data = opts?.simulate ? simulatePilot(skill, 400, mulberry32(skill === "writing" ? 11 : 23)) : [...gp.pairs, ...(version === "v2" ? certPairs(skill) : [])];
    const params = fitCalibrator(version, data);
    const metrics = evaluateCalibrator(version, data);
    const dates = opts?.simulate ? [] : [...gp.dates, ...pairs().filter((p) => p.verified && p.skill === skill).map((p) => p.created_at)].sort();
    const stamp = new Date().toISOString().slice(0, 10);
    const n = models().filter((m) => m.kind === `calibrator_${skill}` && m.version === version).length + 1;
    const m: ModelVersion = {
      id: `calib-${skill}-${version}-${stamp}${opts?.simulate ? "-sim" : ""}-${n}`,
      kind: `calibrator_${skill}`,
      version,
      params,
      metrics,
      status: "candidate",
      simulated: !!opts?.simulate,
      data_from: dates[0]?.slice(0, 10) ?? null,
      data_to: dates[dates.length - 1]?.slice(0, 10) ?? null,
      created_at: new Date().toISOString(),
      promoted_at: null,
      promoted_by: null,
    };
    saveModels([m, ...models()]);
    return m;
  },
  async setModelStatus(id, status) {
    await wait(300);
    const list = models();
    const m = list.find((x) => x.id === id);
    if (!m) throw new Error("NOT_FOUND");
    if (status === "active") {
      const blockers = promotionBlockers(m.metrics, m.simulated);
      if (blockers.length) return { model: m, blockers };
    }
    if (m.status === "active" && status !== "active") return { model: m, blockers: ["Promote another version first — a skill always has one active calibrator."] };
    const prof = read<Profile>(K.profile);
    const next = list.map((x) => {
      if (x.kind !== m.kind) return x;
      if (x.id === id) return { ...x, status, ...(status === "active" ? { promoted_at: new Date().toISOString(), promoted_by: prof?.display_name ?? "admin" } : {}) };
      if (status === "active" && x.status === "active") return { ...x, status: "retired" as const };
      if (status === "shadow" && x.status === "shadow") return { ...x, status: "candidate" as const };
      return x;
    });
    saveModels(next);
    return { model: next.find((x) => x.id === id)!, blockers: [] };
  },
  async listShadowLog() {
    await wait(80);
    return shadowLog();
  },

  // ── public accuracy report ──
  async generateAccuracyReport() {
    await wait(700);
    const scoring: AccuracyReport["scoring"] = [];
    const byL1 = new Map<string, { n: number; ok: number }>();
    const dates: string[] = [];
    for (const skill of ["writing", "speaking"] as const) {
      const active = models().find((m) => m.kind === `calibrator_${skill}` && m.status === "active");
      const gp = await goldPairs(skill);
      dates.push(...gp.dates);
      const version = active?.version ?? "v0";
      const data = [...gp.pairs, ...(version === "v2" ? certPairs(skill) : [])];
      const ev = evaluateCalibrator(version, data);
      scoring.push({ skill, n: ev.n, within1: ev.within1, mae: ev.mae, model_id: active?.id ?? "v0" });
      // per-L1 within-1 for the fairness table (out-of-fold for v1/v2)
      for (const b of ev.bias_by_l1) {
        const g = byL1.get(b.l1) ?? { n: 0, ok: 0 };
        byL1.set(b.l1, { n: g.n + b.n, ok: g.ok + b.within1 * b.n });
      }
    }
    const verified = pairs().filter((p) => p.verified);
    dates.push(...verified.map((p) => p.created_at));
    const ece = verified.filter((p) => p.p_at_target != null && p.hit != null);
    let readiness_ece: number | null = null;
    if (ece.length >= 10) {
      let t = 0;
      for (let b = 0; b < 10; b++) {
        const inBin = ece.filter((p) => p.p_at_target! >= b / 10 && (b === 9 ? true : p.p_at_target! < (b + 1) / 10));
        if (inBin.length) t += (inBin.length / ece.length) * Math.abs(inBin.reduce((s, p) => s + p.p_at_target!, 0) / inBin.length - inBin.reduce((s, p) => s + p.hit!, 0) / inBin.length);
      }
      readiness_ece = t;
    }
    const sorted = dates.sort();
    const r: AccuracyReport = {
      id: uuid(),
      generated_at: new Date().toISOString(),
      date_from: sorted[0]?.slice(0, 10) ?? null,
      date_to: sorted[sorted.length - 1]?.slice(0, 10) ?? null,
      scoring,
      predictions: predictionAccuracy(verified),
      by_l1: [...byL1.entries()].map(([l1, v]) => ({ l1, n: v.n, within1: v.ok / v.n })).sort((a, b) => b.n - a.n),
      readiness_ece,
      n_certificates: new Set(verified.map((p) => p.certificate_id)).size,
    };
    write(K.reports, [r, ...(read<AccuracyReport[]>(K.reports) ?? [])].slice(0, 20));
    return r;
  },
  async getAccuracyReport() {
    await wait(120);
    return (read<AccuracyReport[]>(K.reports) ?? [])[0] ?? null;
  },

  // ── Results Wall ──
  async getResultsWall() {
    await wait(150);
    const uid = me();
    const history = read<LevelPoint[]>(K.history) ?? [];
    return certs()
      .filter((c) => c.verification === "document_checked" && c.wall_opt_in)
      .map((c): WallEntry | null => {
        const s = wallStory(c.test_date, c.nclc, c.user_id === uid ? history : []);
        if (!s) return null;
        return { id: c.id, exam: c.exam, l1: c.l1, verified_at: c.verified_at!, mine: c.user_id === uid, ...s };
      })
      .filter((x): x is WallEntry => !!x);
  },

  // ── Human Examiner Review marketplace ──
  async listReviewableMocks() {
    await wait(120);
    const uid = me();
    const booked = new Set(reviews().filter((r) => r.status !== "cancelled").map((r) => r.mock_id));
    const all = read<Attempt[]>(K.attempts) ?? [];
    return (read<Mock[]>(K.mocks) ?? []).filter(
      (m) => m.user_id === uid && m.finished_at && !booked.has(m.id) && m.sections.some((s) => (s.skill === "writing" || s.skill === "speaking") && s.ref_id && all.some((a) => a.id === s.ref_id)),
    );
  },
  async bookHumanReview(mockId, consentGold) {
    await wait(1200);
    const uid = me();
    const s = settings();
    if (!s.reviews_enabled) throw new Error("UNAVAILABLE");
    const mock = (read<Mock[]>(K.mocks) ?? []).find((m) => m.id === mockId && m.user_id === uid);
    if (!mock || !mock.finished_at) throw new Error("NOT_FOUND");
    if (reviews().some((r) => r.mock_id === mockId && r.status !== "cancelled")) throw new Error("ALREADY_BOOKED");
    const items = await reviewItemsFor(mock);
    if (!items.length) throw new Error("VALIDATION");
    // assign to the least-loaded examiner
    const exams = await writingMock.listExaminers();
    const load = (id: string) => reviews().filter((r) => r.examiner_id === id && r.status === "assigned").length;
    const examiner = [...exams].sort((a, b) => load(a.id) - load(b.id))[0];
    const now = new Date();
    const r: HumanReview = {
      id: uuid(),
      user_id: uid!,
      mock_id: mockId,
      exam: mock.exam,
      l1: read<Profile>(K.profile)?.l1 ?? null,
      items,
      price_cents: s.review_price_cents,
      status: examiner ? "assigned" : "requested",
      examiner_id: examiner?.id ?? null,
      consent_gold: consentGold,
      gold_sample_ids: [],
      created_at: now.toISOString(),
      assigned_at: examiner ? now.toISOString() : null,
      due_at: new Date(now.getTime() + s.review_turnaround_days * 864e5).toISOString(),
      done_at: null,
    };
    write(K.reviews, [r, ...reviews()]);
    track("human_review_booked", { price_cents: r.price_cents });
    return r;
  },
  async listMyReviews() {
    await wait(100);
    return reviews().filter((r) => r.user_id === me());
  },
  async getHumanReview(id) {
    await wait(100);
    return reviews().find((r) => r.id === id) ?? null;
  },
  async cancelHumanReview(id) {
    await wait(300);
    const list = reviews();
    const i = list.findIndex((r) => r.id === id && r.user_id === me());
    if (i < 0) throw new Error("NOT_FOUND");
    if (list[i].status === "done" || list[i].items.some((x) => x.mark)) throw new Error("VALIDATION");
    list[i] = { ...list[i], status: "cancelled" };
    write(K.reviews, list);
    return list[i];
  },
  async listAllReviews() {
    await wait(120);
    return reviews();
  },
  async assignReview(id, examinerId) {
    await wait(200);
    const list = reviews();
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) throw new Error("NOT_FOUND");
    if (list[i].status === "done" || list[i].status === "cancelled") throw new Error("VALIDATION");
    list[i] = { ...list[i], examiner_id: examinerId, status: "assigned", assigned_at: new Date().toISOString() };
    write(K.reviews, list);
    return list[i];
  },
  async listExaminerReviews() {
    await wait(100);
    const ex = writingMock.currentExaminerId();
    // blind: examiners never see the AI score or the learner's identity
    return reviews()
      .filter((r) => r.examiner_id === ex && (r.status === "assigned" || r.status === "done"))
      .map((r) => ({ ...r, user_id: "", items: r.items.map((x) => ({ ...x, ai_overall: 0, ai_criteria: x.ai_criteria.map((c) => ({ key: c.key, nclc: 0 })) })) }));
  },
  async submitReviewMark(id, attemptId, mark) {
    await wait(300);
    const list = reviews();
    const i = list.findIndex((r) => r.id === id);
    if (i < 0) throw new Error("NOT_FOUND");
    const r = list[i];
    if (r.examiner_id !== writingMock.currentExaminerId() || r.status !== "assigned") throw new Error("FORBIDDEN");
    if (!(mark.overall >= 1 && mark.overall <= 12) || !mark.comments.trim()) throw new Error("VALIDATION");
    const items = r.items.map((x) => (x.attempt_id === attemptId ? { ...x, mark: { ...mark, comments: mark.comments.trim() } } : x));
    let next: HumanReview = { ...r, items };
    if (items.every((x) => x.mark)) {
      next = { ...next, status: "done", done_at: new Date().toISOString() };
      // with consent, each marked sample joins the gold set (one examiner mark so far)
      if (r.consent_gold) {
        const all = read<Attempt[]>(K.attempts) ?? [];
        const ids: string[] = [];
        for (const it of items) {
          const a = all.find((x) => x.id === it.attempt_id);
          const res = (it.skill === "writing" ? a?.result : a?.speaking_result) as (WritingResult | SpeakingResult) | null | undefined;
          const g: GoldSample = {
            id: `gs-rv-${uuid().slice(0, 8)}`,
            skill: it.skill,
            blueprint_id: it.blueprint_id,
            l1: r.l1 ?? "unknown",
            text: it.text,
            prompt_fr: it.prompt,
            status: "marked_once",
            assigned_to: [r.examiner_id!],
            ai_overall: res?.raw_overall ?? it.ai_overall,
            marks: [{ id: uuid(), sample_id: "", examiner_id: r.examiner_id!, criteria: it.mark!.criteria, overall_nclc: it.mark!.overall, notes: it.mark!.comments, seconds_spent: 0, created_at: new Date().toISOString() }],
            adjudicated_nclc: null,
            created_at: new Date().toISOString(),
          };
          g.marks[0].sample_id = g.id;
          insertGold(g);
          ids.push(g.id);
        }
        next = { ...next, gold_sample_ids: ids };
      }
    }
    list[i] = next;
    write(K.reviews, list);
    return next;
  },
};
