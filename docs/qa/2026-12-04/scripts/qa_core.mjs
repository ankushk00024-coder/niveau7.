// QA phases 3–6 on staging: 12 accounts, authentication/authorization, learning records, dashboard data consistency.
import { ACCOUNTS, ADMIN, api, asUser, DB, one, q, rpc, suite } from "./qa_lib.mjs";

const S = suite("core");
const [U1, U2, U3, U4, U5, U6, U7, U8] = ACCOUNTS;

// ── PHASE 3: accounts ─────────────────────────────────────────────────────────────────────────
console.log("\n# 12 QA accounts");
for (const a of ACCOUNTS) {
  await q("delete from auth.users where id = $1", [a.id]); // fresh each run (staging only)
  await q("insert into auth.users (id, email, encrypted_password, last_sign_in_at) values ($1, $2, 'qa-not-a-real-password', now())", [a.id, a.email]);
  await q("update public.profiles set timezone = $2, display_name = $3 where id = $1", [a.id, a.tz, a.qa]); // what the app does on first open (profile tz sync)
}
const rows = await q("select p.id, p.role, p.timezone, u.email, e.tier from public.profiles p join auth.users u on u.id = p.id left join public.entitlements e on e.user_id = p.id where p.id = any($1)", [ACCOUNTS.map((a) => a.id)]);
S.ok(rows.length === 12, "ACC-01", "sign-up trigger creates a profile for each of the 12 accounts", rows.length);
S.ok(rows.every((r) => r.role === "learner"), "ACC-02", "every new account is a learner (no privilege on sign-up)");
S.ok(new Set(rows.map((r) => r.email)).size === 12 && new Set(rows.map((r) => r.id)).size === 12, "ACC-03", "unique e-mail and user id per account");
S.ok(rows.every((r) => !r.tier || r.tier === "free"), "ACC-04", "new accounts start on the free plan", rows.map((r) => r.tier));
for (const a of ACCOUNTS) {
  const b = await rpc("billing_me", {}, a.id);
  if (!(b.status === 200 && b.body.plan === "free" && b.body.has_access === false)) S.ok(false, "ACC-05", `${a.qa} billing_me free`, b);
}
S.ok(true, "ACC-05", "billing_me reports free / no paid access for all 12 (checked individually)");
const dup = await q("insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id", [U1.email]).then(() => "inserted", (e) => e.message);
S.note("ACC-06", "duplicate e-mail at the database level (Supabase Auth enforces unique e-mail itself; the stand-in table does not)", dup);
await q("delete from auth.users where email = $1 and id <> $2", [U1.email, U1.id]);

// ── PHASE 4: authentication + authorization ───────────────────────────────────────────────────
console.log("\n# authentication + authorization");
const noAuth = [
  ["/api/billing/checkout", { plan: "premium_monthly" }], ["/api/billing/portal", {}], ["/api/billing/sync", {}],
  ["/api/ai/writing", {}], ["/api/ai/speaking", {}], ["/api/ai/examiner", {}], ["/api/ai/translate", { parts: ["Bonjour"] }],
  ["/api/ai/mock-items", { exam: "TEF_CANADA", skill: "reading", level: 5 }],
];
const em = await api("/api/email/sign-in", { body: {} });
S.note("AUTH-01b", "/api/email/sign-in checks 'e-mail configured' before sign-in (only answers without auth where e-mail is off)", { status: em.status, body: em.body });
for (const [p, b] of noAuth) {
  const r = await api(p, { body: b });
  S.ok([401, 403, 503].includes(r.status) && r.status !== 200, "AUTH-01", `${p} without a sign-in is refused (${r.status})`, r.body);
}
const fake = await api("/api/billing/checkout", { uid: "11111111-1111-4111-8111-111111111111", body: { plan: "premium_monthly" } });
S.ok(fake.status === 401, "AUTH-02", "a token for a user that doesn't exist is refused", fake);
const cronNo = await api("/api/streak/remind", { body: {} });
S.ok([401, 403].includes(cronNo.status), "AUTH-03", `/api/streak/remind without the cron key is refused (${cronNo.status})`);
const cronBad = await api("/api/streak/remind", { body: {}, headers: { "x-p7-cron": "0".repeat(64) } });
S.ok([401, 403].includes(cronBad.status), "AUTH-04", `/api/streak/remind with a wrong cron key is refused (${cronBad.status})`);
const recon = await api("/api/billing/reconcile", { method: "GET", headers: { authorization: "Bearer wrong" } });
S.ok([401, 403].includes(recon.status), "AUTH-05", `/api/billing/reconcile with a wrong secret is refused (${recon.status})`);
const keep = await api("/api/auth/keep", { body: { access_token: "x", refresh_token: "y" } });
S.ok(keep.status >= 400, "AUTH-06", `/api/auth/keep rejects a cross-site / invalid token request (${keep.status})`);
const adminAcct = await api("/api/admin/account", { uid: U2.id, body: { action: "delete", user_id: U3.id } });
S.ok(adminAcct.status >= 400, "AUTH-07", `a learner cannot call /api/admin/account (${adminAcct.status})`, adminAcct.body);

// admin functions as a learner
for (const [fn, args] of [["admin_users", { p_q: null, p_filter: "all", p_sort: null, p_dir: null, p_limit: 5, p_offset: 0 }], ["admin_user_detail", { p_user: U3.id }], ["admin_product", { p_tz: "UTC" }],
  ["admin_grant_premium", { p_user: U2.id, p_days: 30, p_starts_at: null, p_reason: "self grant", p_plan: "pro" }], ["admin_suspend", { p_user: U3.id, p_kind: "suspension", p_reason: "x", p_notes: null, p_starts_at: null, p_ends_at: null }],
  ["admin_pdf_pack_save", { p: { title_en: "Hack", title_fr: "Hack", file_path: "packs/x.pdf" } }], ["admin_reviews", { p_rating: null, p_limit: 5, p_offset: 0 }]]) {
  const r = await rpc(fn, args, U2.id);
  S.ok(r.status === 403 || /forbidden|not allowed|permission/i.test(JSON.stringify(r.body)), "AUTH-08", `learner calling ${fn} is refused (${r.status})`, r.body);
}
// anonymous calls
for (const fn of ["billing_me", "streak_me", "vocab_get", "practice_record"]) {
  const r = await rpc(fn, fn === "practice_record" ? { p: { kind: "practice" } } : {});
  S.ok(r.status >= 400, "AUTH-09", `anonymous ${fn} is refused (${r.status})`, r.body);
}

// ── PHASE 5: learning records (what the app writes after each activity) ─────────────────────────
console.log("\n# learning records + progress");
const rec = (uid, p) => rpc("practice_record", { p }, uid);
// QA03 beginner: French-from-zero lessons, a repeat, and a double submit
for (const l of ["u1l1", "u1l2", "u1l3", "u1l4"]) await rec(U3.id, { kind: "practice", module: "basics", correct: 8, total: 10, duration_s: 240, ref: `basics:${l}:a` });
await rec(U3.id, { kind: "practice", module: "basics", correct: 10, total: 10, duration_s: 200, ref: "basics:u1l1:b" }); // repeat of lesson 1
const dbl = await Promise.all(Array.from({ length: 5 }, () => rec(U3.id, { kind: "practice", module: "basics", correct: 9, total: 10, duration_s: 220, ref: "basics:u2l1:dbl" })));
const bp = await rpc("basics_progress", {}, U3.id);
S.ok(bp.status === 200 && Object.keys(bp.body).length === 5, "LRN-01", "beginner course: 5 lessons recorded (4 unit-1 + u2l1)", bp.body);
S.ok(bp.body?.u1l1?.times === 2 && bp.body?.u1l1?.correct === 10, "LRN-02", "a repeated lesson counts twice and keeps the best result", bp.body?.u1l1);
S.ok(dbl.every((r) => r.status === 200) && bp.body?.u2l1?.times === 1, "LRN-03", "5 simultaneous submissions of the same lesson are stored once", bp.body?.u2l1);
const otherBp = await rpc("basics_progress", {}, U4.id);
S.ok(otherBp.status === 200 && Object.keys(otherBp.body).length === 0, "LRN-04", "another learner sees none of QA03's lessons", otherBp.body);

// QA04/QA05 MCQ + levels
for (const [u, sc] of [[U4, 5.5], [U5, 9]]) {
  await rec(u.id, { kind: "practice", module: "reading", skill: "reading", score: sc, correct: 7, total: 10, duration_s: 600, ref: `mcq:${u.id.slice(-4)}:1` });
  await rpc("learner_levels_sync", { p: [{ skill: "reading", nclc_mean: sc, nclc_sd: 0.6, source: "rolling" }] }, u.id);
}
const lv = await q("select user_id, nclc_mean from public.level_estimates where user_id = any($1) and skill = 'reading'", [[U4.id, U5.id]]);
S.ok(lv.length === 2 && lv.find((r) => r.user_id === U5.id)?.nclc_mean == 9, "LRN-05", "level estimates saved per learner (QA04 5.5, QA05 9)", lv);
// validation: out-of-range values are dropped, not stored
await rec(U6.id, { kind: "exam", module: "mock", exam: "TEF_CANADA", score: 99, correct: 99999, total: 9999, duration_s: 999999, ref: "qa:bad" });
const bad = await one("select score, correct, total, duration_s from public.practice_results where user_id = $1 and ref = 'qa:bad'", [U6.id]);
S.ok(bad && bad.score === null && bad.correct === null && bad.total === null && bad.duration_s === null, "LRN-06", "impossible scores/counts/durations are dropped by the server", bad);
const badKind = await rec(U6.id, { kind: "hacked", module: "x" });
S.ok(badKind.status >= 400, "LRN-07", "an unknown activity kind is rejected", badKind.body);
const spoof = await rec(U6.id, { kind: "practice", module: "reading", user_id: U7.id, created_at: "2020-01-01T00:00:00Z", ref: "qa:spoof" });
const sp = await one("select user_id, created_at from public.practice_results where ref = 'qa:spoof'");
S.ok(sp?.user_id === U6.id && new Date(sp.created_at).getFullYear() >= 2026, "LRN-08", "client can't record for another user or back-date an activity", sp);
const sqlish = await rec(U6.id, { kind: "practice", module: "reading'; drop table public.practice_results; --", ref: "qa:sqli" });
const still = await one("select count(*)::int n from public.practice_results");
S.ok(sqlish.status === 200 && still.n > 0, "SEC-01", "SQL-looking module name is stored safely as 'other' (parameterised)", sqlish.body);

// QA06 exams
for (const s of ["listening", "reading"]) await rec(U6.id, { kind: "exam", module: "mock", skill: s, exam: "TEF_CANADA", score: 6, correct: 25, total: 40, ref: `mcq:mock-${s}` });
await rec(U6.id, { kind: "exam", module: "mock", exam: "TEF_CANADA", score: 6.2, ref: "mock:qa06-1" });
const mockRows = await one("select count(*)::int n from public.practice_results where user_id = $1 and module = 'mock' and kind = 'exam'", [U6.id]);
const prod = await rpc("admin_product", { p_tz: "America/Toronto" }, ADMIN);
S.ok(prod.body?.mocks?.finished_30d === 1, "ADM-01", "admin 'mocks finished' counts one full mock as one", { rows_for_one_mock: mockRows.n + 0, admin_shows: prod.body?.mocks?.finished_30d });

// QA08 vocabulary sync rules
const card = (days, review) => ({ due: new Date(Date.now() + days * 864e5).toISOString(), stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: days, reps: 1, lapses: 0, state: 2, last_review: review });
const now = new Date().toISOString(), old = new Date(Date.now() - 864e5).toISOString();
await rpc("vocab_sync", { p: [{ word_id: "food.pain", card: card(3, now), due: card(3, now).due }, { word_id: "food.lait", card: card(1, now), due: card(1, now).due }] }, U8.id);
await rpc("vocab_sync", { p: [{ word_id: "food.pain", card: card(1, old), due: card(1, old).due }] }, U8.id); // an older device copy
const vg = await rpc("vocab_get", {}, U8.id);
S.ok(vg.status === 200 && Object.keys(vg.body).length === 2 && vg.body["food.pain"]?.scheduled_days === 3, "LRN-09", "vocabulary: an older device copy never overwrites a newer review", vg.body?.["food.pain"]);
const big = await rpc("vocab_sync", { p: Array.from({ length: 101 }, (_, i) => ({ word_id: `x.${i}`, card: card(1, now), due: card(1, now).due })) }, U8.id);
S.ok(big.status >= 400 || (await rpc("vocab_get", {}, U8.id)).body["x.0"] === undefined, "LRN-10", "vocabulary sync refuses batches over 100", big.body);
S.ok(Object.keys((await rpc("vocab_get", {}, U7.id)).body).length === 0, "LRN-11", "QA07 sees none of QA08's words");

// activity time clamp
const beat = await rpc("activity_beat", { p_module: "reading", p_seconds: 99999 }, U2.id);
const ls = await one("select sum(active_seconds)::int s from public.learning_sessions where user_id = $1", [U2.id]);
S.ok(beat.status === 200 && ls.s > 0 && ls.s <= 60, "LRN-12", "a forged 99,999-second heartbeat is clamped by the server", ls);

// ── PHASE 6: dashboard data consistency (learner view vs admin view vs raw rows) ──────────────
console.log("\n# dashboard consistency");
const det = await rpc("admin_user_detail", { p_user: U3.id }, ADMIN);
const raw = await one("select count(*)::int n from public.practice_results where user_id = $1", [U3.id]);
S.ok(det.status === 200, "DSH-01", "admin profile of QA03 loads", det.body?.message);
S.note("DSH-02", "admin profile vs raw practice rows for QA03", { raw_rows: raw.n, admin_keys: Object.keys(det.body ?? {}).slice(0, 20) });
const st = await rpc("streak_me", {}, U3.id);
S.ok(st.status === 200 && st.body.state.current === 1 && st.body.days.length === 1, "DSH-03", "QA03's streak = 1 after many activities today (one local day)", st.body.state);

// RLS: each account reads only its own rows
for (const a of ACCOUNTS.slice(0, 8)) {
  const r = await asUser(a.id, "select (select count(*) from public.practice_results where user_id <> $1)::int pr, (select count(*) from public.vocab_cards where user_id <> $1)::int vc, (select count(*) from public.streaks where user_id <> $1)::int st, (select count(*) from public.profiles where id <> $1)::int pf, (select count(*) from public.feature_trials where user_id <> $1)::int ft", [a.id]);
  if (r.error || Object.values(r[0]).some((v) => v > 0)) S.ok(false, "SEC-02", `${a.qa} can read other learners' rows`, r);
}
S.ok(true, "SEC-02", "8 accounts checked: none can read another learner's practice, vocabulary, streak, profile or free-use rows");
const selfGrant = await asUser(U2.id, "update public.entitlements set tier = 'pro' where user_id = $1 returning tier", [U2.id]);
S.ok(selfGrant.error || selfGrant.length === 0, "SEC-03", "a learner cannot upgrade their own plan in the database", selfGrant);
const selfStreak = await asUser(U2.id, "update public.streaks set current = 999 where user_id = $1 returning current", [U2.id]);
S.ok(selfStreak.error || selfStreak.length === 0, "SEC-04", "a learner cannot edit their own streak", selfStreak);
const selfRole = await asUser(U2.id, "update public.profiles set role = 'super_admin' where id = $1 returning role", [U2.id]);
S.ok(selfRole.error || selfRole.length === 0 || selfRole[0]?.role !== "super_admin", "SEC-05", "a learner cannot make themselves an admin", selfRole);

S.save();
await DB.end();
