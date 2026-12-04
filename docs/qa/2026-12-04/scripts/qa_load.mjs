// QA phase 11: 12 learners using Parlé 7 at the same time on staging (controlled, non-production).
// Each learner runs a realistic loop for DURATION seconds: open the dashboard, practise, save progress, heartbeat, vocabulary,
// free-use checks, and page loads from the staging app server. Then the data is checked for loss, duplication and leaks.
import { ACCOUNTS, api, DB, one, q, rpc, suite, APP } from "./qa_lib.mjs";

const S = suite("load");
const DURATION = Number(process.env.SECS ?? 60) * 1000;
const lat = {};
const errors = {};
const sent = {};
const time = async (op, fn) => {
  const t = performance.now();
  let r;
  try { r = await fn(); } catch (e) { r = { status: 599, body: { message: e.message } }; }
  (lat[op] ??= []).push(performance.now() - t);
  if (!r || r.status >= 400) (errors[op] ??= []).push(r?.status ?? 0);
  return r;
};
const page = (path) => fetch(APP + path).then(async (r) => ({ status: r.status, body: await r.text().then((t) => t.length) }));

// baseline: one learner, sequential
for (const op of ["billing_me", "streak_me", "vocab_get"]) await time(`baseline:${op}`, () => rpc(op, {}, ACCOUNTS[11].id));

const before = Object.fromEntries(await Promise.all(ACCOUNTS.map(async (a) => [a.id, (await one("select count(*)::int n from public.practice_results where user_id = $1", [a.id])).n])));
const t0 = Date.now();
await Promise.all(ACCOUNTS.map(async (a, i) => {
  sent[a.id] = 0;
  let k = 0;
  while (Date.now() - t0 < DURATION) {
    k++;
    // dashboard
    await Promise.all([time("dashboard:billing_me", () => rpc("billing_me", {}, a.id)), time("dashboard:streak_me", () => rpc("streak_me", {}, a.id)),
      time("dashboard:basics_progress", () => rpc("basics_progress", {}, a.id)), time("dashboard:reminder_prefs", () => rpc("reminder_prefs_get", {}, a.id))]);
    // a different activity per learner
    if (i % 4 === 0) await time("page:/app", () => page("/app"));
    if (i % 4 === 1) await time("page:/app/vocab", () => page("/app/vocab"));
    if (i % 4 === 2) await time("page:/pricing", () => page("/pricing"));
    if (i % 4 === 3) await time("page:/app/read", () => page("/app/read"));
    // practice result (unique ref, like a finished set/lesson)
    const r = await time("write:practice_record", () => rpc("practice_record", { p: { kind: "practice", module: ["reading", "listening", "vocab", "basics"][i % 4], correct: 7, total: 10, duration_s: 300, ref: `load:${a.id.slice(-2)}:${k}` } }, a.id));
    if (r.status === 200) sent[a.id]++;
    await time("write:activity_beat", () => rpc("activity_beat", { p_module: "reading", p_seconds: 15 }, a.id));
    if (k % 3 === 0) await time("write:vocab_sync", () => rpc("vocab_sync", { p: [{ word_id: `food.w${k % 14}`, card: { due: new Date(Date.now() + 864e5).toISOString(), stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 1, reps: 1, lapses: 0, state: 2, last_review: new Date().toISOString() }, due: new Date(Date.now() + 864e5).toISOString() }] }, a.id));
    if (k % 5 === 0) await time("write:feature_trial_take", () => rpc("feature_trial_take", { p_feature: "speaking" }, a.id));
    if (k % 7 === 0) await time("read:translate_status", () => rpc("translate_status", {}, a.id));
  }
}));
const secs = (Date.now() - t0) / 1000;

let bad = false;
// ── integrity after the run ─────────────────────────────────────────────────────────────────────
for (const a of ACCOUNTS) {
  const n = (await one("select count(*)::int n from public.practice_results where user_id = $1", [a.id])).n - before[a.id];
  if (n !== sent[a.id]) { S.ok(false, "LOAD-I1", `${a.qa}: ${sent[a.id]} activities sent, ${n} stored`); bad = true; }
}
if (!bad) S.ok(true, "LOAD-I1", "every activity sent by the 12 learners was stored exactly once (no loss, no duplicates)", sent);
const leak = await one("select count(*)::int n from public.practice_results where ref like 'load:%' and right(user_id::text, 2) <> split_part(ref, ':', 2)");
S.ok(leak.n === 0, "LOAD-I2", "no activity was stored on another learner's account", leak);
const st = await q("select user_id, current from public.streaks where user_id = any($1)", [ACCOUNTS.map((a) => a.id)]);
S.ok(st.length === 12, "LOAD-I3", "each learner has exactly one streak row after the run", st.length);

const pct = (a, p) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
const table = Object.entries(lat).map(([op, arr]) => {
  const s = [...arr].sort((x, y) => x - y);
  return { op, n: s.length, avg: +(s.reduce((x, y) => x + y, 0) / s.length).toFixed(1), p50: +pct(s, 50).toFixed(1), p95: +pct(s, 95).toFixed(1), p99: +pct(s, 99).toFixed(1), max: +s.at(-1).toFixed(1), errors: errors[op]?.length ?? 0 };
}).sort((a, b) => b.p95 - a.p95);
const total = table.reduce((a, r) => a + r.n, 0);
const errs = table.reduce((a, r) => a + r.errors, 0);
console.table(table);
S.note("LOAD-P1", "12 concurrent learners — latency per operation (ms, staging)", table);
S.note("LOAD-P2", "throughput + error rate", { seconds: secs, requests: total, per_second: +(total / secs).toFixed(1), errors: errs, error_rate: +((errs / total) * 100).toFixed(3) + "%", error_detail: errors });
S.ok(errs === 0, "LOAD-P3", "no failed requests under 12 concurrent users", errors);
S.ok(table.filter((r) => !r.op.startsWith("baseline")).every((r) => r.p95 < 1500), "LOAD-P4", "p95 under 1.5 s for every operation (staging hardware)", table.map((r) => [r.op, r.p95]));
S.save();
await DB.end();
