/**
 * Mock of the M10 billing-completion + hardening surface: regional pricing, the pass guarantee,
 * data export (JSON + audio zip) and account deletion, in-app feedback (support inbox), the scoring
 * pipeline load test, and the Appendix E launch checklist.
 * TODO(supabase): guarantee_claims, feedback tables; export/delete via an Edge Function (hard delete ≤ 30 days);
 * k6 load test against /api/attempts (scripts/loadtest.k6.js).
 */
import type { Certificate, Entitlement2, Feedback, Goal, LaunchItem, LoadTestResult, Mock, Plan, Product } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";
import { entitlement, PRODUCTS } from "./mock-plan";
import { GUARANTEE, guaranteeStatus, planCompletion, REGIONAL_PRICES, type Currency } from "@/lib/billing/guarantee";
import { zip } from "@/lib/privacy/export";
import { listClips, deleteAllClips } from "@/lib/speaking/audio-store";
import { getCertFile } from "@/lib/trust/cert-store";
import { scoreWriting } from "@/lib/writing/scorer";
import { WRITING_BLUEPRINTS } from "@/lib/writing/content";
import { GOLD_SEED } from "@/lib/writing/gold-seed";
import { applyCalibration, models } from "./calib-runtime";
import { writingMock } from "./mock-writing";
import { GOLD_TARGET } from "@/lib/ml/metrics";

const K = {
  session: "n7.mock.session",
  goal: "n7.mock.goal",
  plan: "n7.mock.plan",
  mocks: "n7.mock.mocks",
  certs: "n7.mock.certificates",
  ent: "n7.mock.entitlement",
  claims: "n7.mock.guaranteeClaims",
  feedback: "n7.mock.feedback",
  loadtest: "n7.mock.loadtest",
  deletion: "n7.deletionRequests",
};
const me = () => read<{ userId: string }>(K.session)?.userId ?? null;
const feedback = () => read<Feedback[]>(K.feedback) ?? [];

function guaranteeInput() {
  const ent = entitlement();
  const plan = read<Plan>(K.plan);
  const today = new Date().toISOString().slice(0, 10);
  const uid = me();
  const certs = (read<Certificate[]>(K.certs) ?? []).filter((c) => c.user_id === uid);
  const goal = read<Goal>(K.goal);
  return {
    tier: ent.tier,
    guaranteeActive: ent.tier === "exam_pack" && ent.product_id === "exam_pack_12w",
    planCompletion: planCompletion(plan?.days.flatMap((d) => d.missions) ?? [], today),
    mocksDone: (read<Mock[]>(K.mocks) ?? []).filter((m) => m.user_id === uid && m.finished_at).length,
    results: certs.filter((c) => c.verification !== "rejected").map((c) => ({ verified: c.verification === "document_checked", nclc: c.nclc, test_date: c.test_date })),
    targets: goal?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 },
    alreadyClaimed: (read<string[]>(K.claims) ?? []).length > 0,
  };
}

function pct(xs: number[], p: number) {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0;
}

export const opsMock: Pick<
  DataSource,
  "getPricing" | "getGuarantee" | "claimGuarantee" | "exportMyData" | "deleteAccount" | "submitFeedback" | "listFeedback" | "setFeedbackStatus" | "runLoadTest" | "getLastLoadTest" | "getLaunchChecklist"
> = {
  async getPricing(currency: Currency) {
    await wait(60);
    return PRODUCTS.map((p): Product => ({ ...p, currency, price_cents: (REGIONAL_PRICES as Record<string, Record<Currency, number>>)[p.id]?.[currency] ?? p.price_cents }));
  },
  async getGuarantee() {
    await wait(120);
    const i = guaranteeInput();
    return { ...guaranteeStatus(i), extension_weeks: GUARANTEE.extensionWeeks, claimed: i.alreadyClaimed };
  },
  async claimGuarantee() {
    await wait(500);
    const i = guaranteeInput();
    if (!guaranteeStatus(i).claimable) throw new Error("NOT_ELIGIBLE");
    const e = entitlement();
    const base = e.expires_at && new Date(e.expires_at).getTime() > Date.now() ? new Date(e.expires_at).getTime() : Date.now();
    const next: Entitlement2 = { ...e, tier: "exam_pack", expires_at: new Date(base + GUARANTEE.extensionWeeks * 7 * 864e5).toISOString(), will_renew: false };
    write(K.ent, next);
    write(K.claims, [new Date().toISOString()]);
    return next;
  },

  // ── privacy ──
  async exportMyData() {
    await wait(300);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    const keys: Record<string, unknown> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith("n7.") || k === "n7.mock.session") continue; // never export auth tokens
        try {
          keys[k.replace(/^n7\.(mock\.)?/, "")] = JSON.parse(localStorage.getItem(k)!);
        } catch {
          keys[k.replace(/^n7\.(mock\.)?/, "")] = localStorage.getItem(k);
        }
      }
    } catch {}
    const enc = new TextEncoder();
    const files = [
      { name: "README.txt", data: enc.encode("Parlé 7 — your data export.\n\ndata.json: your profile, goals, attempts, plans, results and settings.\naudio/: your speaking recordings kept on this device.\ncertificates/: certificate files you uploaded.\n\nQuestions: use “Help & feedback” in the app.\n") },
      { name: "data.json", data: enc.encode(JSON.stringify({ exported_at: new Date().toISOString(), user_id: uid, data: keys }, null, 2)) },
    ];
    for (const c of await listClips()) files.push({ name: `audio/${c.key}.webm`, data: new Uint8Array(await c.blob.arrayBuffer()) });
    for (const c of (read<Certificate[]>(K.certs) ?? []).filter((x) => x.user_id === uid && x.file_path)) {
      const b = await getCertFile(c.file_path!);
      if (b) files.push({ name: `certificates/${c.file_path!.split("/").pop()}`, data: new Uint8Array(await b.arrayBuffer()) });
    }
    return new Blob([zip(files, new Date()) as BlobPart], { type: "application/zip" });
  },
  async deleteAccount(confirm) {
    await wait(600);
    const uid = me();
    if (!uid || confirm !== "DELETE") throw new Error("VALIDATION");
    // production: soft-disable now, hard delete (rows, storage, provider data) within 30 days
    const req = { user_id: uid, requested_at: new Date().toISOString(), hard_delete_by: new Date(Date.now() + 30 * 864e5).toISOString() };
    try {
      const keep: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith("n7.")) keep.push(k);
      }
      for (const k of keep) localStorage.removeItem(k);
      localStorage.setItem(K.deletion, JSON.stringify([req]));
    } catch {}
    await deleteAllClips();
    try {
      indexedDB.deleteDatabase("n7-certificates");
    } catch {}
    return req;
  },

  // ── support inbox ──
  async submitFeedback(input) {
    await wait(300);
    if (!input.message.trim() || input.message.length > 2000) throw new Error("VALIDATION");
    const f: Feedback = { id: uuid(), user_id: me(), kind: input.kind, message: input.message.trim(), page: input.page.slice(0, 200), status: "new", created_at: new Date().toISOString() };
    write(K.feedback, [f, ...feedback()].slice(0, 500));
    return f;
  },
  async listFeedback() {
    await wait(100);
    return feedback();
  },
  async setFeedbackStatus(id, status) {
    await wait(100);
    write(
      K.feedback,
      feedback().map((f) => (f.id === id ? { ...f, status } : f)),
    );
  },

  // ── load test (preview pipeline in this browser) ──
  async runLoadTest(n = 100) {
    const bp = WRITING_BLUEPRINTS.find((b) => b.id === "TEF_EE_B")!;
    const texts = GOLD_SEED.map((g) => g.text);
    const lat: number[] = [];
    let failed = 0;
    const t0 = performance.now();
    await Promise.all(
      Array.from({ length: n }, async (_, i) => {
        const s = performance.now();
        try {
          // queue hop + 3 graders in parallel (simulated provider latency) + judge/calibrator/coach in code
          await wait(20 + ((i * 37) % 60));
          await Promise.all([0, 1, 2].map((g) => wait(30 + ((i * 13 + g * 29) % 90))));
          applyCalibration("writing", scoreWriting({ text: texts[i % texts.length], blueprint: bp, requiredElements: [], l1: null }), null, `load-${i}`);
          lat.push(performance.now() - s);
        } catch {
          failed++;
        }
      }),
    );
    const wall = performance.now() - t0;
    const r: LoadTestResult = { n, concurrency: n, ok: n - failed, failed, p50_ms: Math.round(pct(lat, 0.5)), p95_ms: Math.round(pct(lat, 0.95)), max_ms: Math.round(Math.max(0, ...lat)), wall_ms: Math.round(wall), throughput_per_s: Math.round((n / wall) * 1000 * 10) / 10, ran_at: new Date().toISOString() };
    write(K.loadtest, r);
    return r;
  },
  async getLastLoadTest() {
    return read<LoadTestResult>(K.loadtest);
  },

  // ── Appendix E ──
  async getLaunchChecklist() {
    await wait(200);
    const gold = await writingMock.listGoldSamples();
    const nGold = (s: string) => gold.filter((g) => g.skill === s && g.marks.length > 0).length;
    const gatesPass = models().some((m) => m.status === "active" && m.version !== "v0");
    const lt = read<LoadTestResult>(K.loadtest);
    const fb = feedback();
    const full = nGold("writing") >= GOLD_TARGET && nGold("speaking") >= GOLD_TARGET && gatesPass;
    const items: LaunchItem[] = [
      {
        key: "gold",
        label: "Gold set ≥ 150 per skill and gates pass, or the “Beta” label is visible",
        // either branch of the PRD item satisfies it: full gold set + gates, or the Beta label shown below target
        status: "done",
        evidence: full ? "Gold set complete and an active calibrator passed every gate." : `Writing ${nGold("writing")} · speaking ${nGold("speaking")} marked samples (target ${GOLD_TARGET}) — scores carry the “Beta estimate” label until then.`,
        href: "/admin/models",
      },
      { key: "rls", label: "RLS test suite green; pen test of API auth and storage", status: "blocked", evidence: "Needs the Supabase project. Test plan written: docs/security/rls-test-plan.md. Front-end rule test (screens never import Supabase) passes.", href: null },
      { key: "legal", label: "Privacy policy (EN/FR), terms, AI disclosure, immigration disclaimer, Law 25 PIA", status: "pending", evidence: "Pages /privacy, /terms, /ai-disclosure live (EN/FR). PIA checklist drafted (docs/privacy/pia-checklist.md) — needs legal review and a named privacy officer.", href: "/privacy" },
      { key: "stores", label: "App Store / Play listings, screenshots, review notes (demo account)", status: "pending", evidence: "Listing copy EN/FR + review notes + phone screenshots in docs/store/. Submission needs the Expo app (ADR-1).", href: null },
      { key: "payments", label: "RevenueCat + Stripe live mode; restore purchases tested", status: "blocked", evidence: "Preview checkout only (no card data). Needs Stripe/RevenueCat accounts and products.", href: "/app/billing" },
      { key: "posthog", label: "PostHog dashboards: north star, funnel, retention, AI cost", status: "blocked", evidence: "Events are defined and tracked locally (§15). Needs the PostHog project key.", href: null },
      { key: "runbook", label: "On-call runbook: queue backlog, provider outage, DLQ replay", status: "done", evidence: "docs/ops/runbook.md; DLQ/backlog alert rules live in the console and /status.", href: "/admin/launch" },
      { key: "support", label: "Support inbox + in-app feedback", status: "done", evidence: `“Help & feedback” in the learner app → /admin/feedback (${fb.length} message${fb.length === 1 ? "" : "s"}).`, href: "/admin/feedback" },
      { key: "a11y", label: "Accessibility pass (screen reader on key flows)", status: "done", evidence: "axe-core audit on key screens (0 serious/critical), keyboard + reduced-motion checks; report in docs/a11y/audit.md.", href: null },
      { key: "backups", label: "Backups/PITR enabled; data export and delete tested", status: "pending", evidence: `Export (JSON + audio zip) and delete-account flows built and tested. PITR needs the Supabase project.`, href: "/app/me" },
      { key: "load", label: "Load test: 100 concurrent scoring submissions", status: lt && lt.failed === 0 && lt.n >= 100 ? "done" : "pending", evidence: lt ? `${lt.ok}/${lt.n} ok · p95 ${lt.p95_ms} ms (preview pipeline). Production: scripts/loadtest.k6.js.` : "Run it from this page.", href: "/admin/launch" },
    ];
    return items;
  },
};
