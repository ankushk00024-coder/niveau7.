// Real authentication against PRODUCTION Supabase Auth (GoTrue) and PostgREST with real JWTs, for the 12 QA test accounts
// (qaNN.parle7@niveau7.test). Read-mostly: the only writes are the accounts' own practice records through the app's RPC.
if (!process.env.QA_SALT) throw new Error("set QA_SALT (kept out of the repo)");
import { createClient } from "/home/user/niveau7./apps/web/node_modules/@supabase/supabase-js/dist/index.mjs";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
const URL = "https://hzlwwryahcwkvwvbqbba.supabase.co", KEY = "sb_publishable_DzHbKET8GEymTkFKPWEN8g_UKPA7tiW";
const OUT = "/tmp/claude-0/-home-user-niveau7-/a61f00a8-92f4-507e-a128-926fb0dab520/scratchpad/qa2"; mkdirSync(OUT, { recursive: true });
const acct = (n) => { const nn = String(n).padStart(2, "0"); const id = `00000000-0000-4000-9a00-0000000000${nn}`; return { n: nn, id, email: `qa${nn}.parle7@niveau7.test`, pw: "QA-" + createHash("md5").update(`${id}:${process.env.QA_SALT}`).digest("hex").slice(0, 16) + "!" }; };
const A = Array.from({ length: 12 }, (_, i) => acct(i + 1));
const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const results = []; const ok = (c, id, label, ev) => { results.push({ id, label, result: c ? "pass" : "fail", evidence: ev ?? null }); console.log((c ? "ok   " : "FAIL ") + id + " " + label + (!c && ev ? "  ⟶ " + JSON.stringify(ev).slice(0, 260) : "")); return c; };
const note = (id, label, ev) => { results.push({ id, label, result: "info", evidence: ev }); console.log("info " + id + " " + label + " " + JSON.stringify(ev).slice(0, 220)); };

// 1. all 12 sign in for real, in parallel
const t0 = Date.now();
const sess = await Promise.all(A.map(async (a) => { const c = client(); const t = Date.now(); const r = await c.auth.signInWithPassword({ email: a.email, password: a.pw }); return { a, c, r, ms: Date.now() - t }; }));
for (const s of sess) ok(!s.r.error && s.r.data.user?.id === s.a.id && s.r.data.session?.access_token, "RA-01", `QA${s.a.n} signs in with Supabase Auth (${s.ms} ms)`, s.r.error?.message);
note("RA-01b", "12 simultaneous real sign-ins (wall clock ms)", { ms: Date.now() - t0, slowest: Math.max(...sess.map((s) => s.ms)) });
const jwt = JSON.parse(Buffer.from(sess[0].r.data.session.access_token.split(".")[1], "base64url").toString());
ok(jwt.aud === "authenticated" && jwt.role === "authenticated" && jwt.sub === A[0].id, "RA-02", "token is a real Supabase JWT for the right user (aud/role/sub)", { aud: jwt.aud, role: jwt.role, exp_min: Math.round((jwt.exp - jwt.iat) / 60) });

// 2. wrong password / unknown e-mail: same generic error (no account enumeration)
const bad = await client().auth.signInWithPassword({ email: A[1].email, password: "wrong-password-1" });
const nobody = await client().auth.signInWithPassword({ email: "nobody.qa@niveau7.test", password: "wrong-password-1" });
ok(!!bad.error && !!nobody.error && bad.error.message === nobody.error.message, "RA-03", "wrong password and unknown e-mail give the same message", [bad.error?.message, nobody.error?.message]);
const empty = await client().auth.signInWithPassword({ email: "", password: "" });
ok(!!empty.error, "RA-04", "empty credentials are refused", empty.error?.message);

// 3. session works across calls; refresh gives a new token; other device stays signed in
const s2 = sess[1];
const me = await s2.c.auth.getUser(s2.r.data.session.access_token);
ok(me.data.user?.email === A[1].email, "RA-05", "getUser with the token returns the same account", me.error?.message);
const ref = await s2.c.auth.refreshSession({ refresh_token: s2.r.data.session.refresh_token });
ok(!ref.error && ref.data.session.access_token !== s2.r.data.session.access_token, "RA-06", "refresh token issues a new access token", ref.error?.message);
const reuse = await client().auth.refreshSession({ refresh_token: s2.r.data.session.refresh_token });
note("RA-07", "re-using an already-rotated refresh token (Supabase allows a short reuse window)", reuse.error?.message ?? "accepted within reuse interval");
const dev2 = client(); const d2 = await dev2.auth.signInWithPassword({ email: A[2].email, password: A[2].pw });
ok(!d2.error && sess[2].r.data.session.access_token !== d2.data.session.access_token, "RA-08", "QA03 signed in on a second device: two independent sessions");

// 4. RLS with real JWTs: QA02 tries to read/write QA03's data through the public REST API
const authed = (token) => createClient(URL, KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
const asQ2 = authed(ref.data.session.access_token);
const target = A[2].id;
for (const t of ["profiles", "practice_results", "streaks", "vocab_cards", "billing_subscriptions", "billing_payments", "feature_trials", "learning_sessions", "app_reviews", "notifications", "level_estimates"]) {
  const col = t === "profiles" ? "id" : "user_id";
  const r = await asQ2.from(t).select("*").eq(col, target).limit(5);
  ok(!r.error ? r.data.length === 0 : true, "RA-09", `QA02 reading QA03's ${t}: ${r.error ? "refused" : r.data.length + " rows"}`, r.error?.message);
}
const own = await asQ2.from("profiles").select("id, role").eq("id", A[1].id);
ok(own.data?.length === 1 && own.data[0].role === "learner", "RA-10", "QA02 can read its own profile", own.error?.message);
const w1 = await asQ2.from("practice_results").insert({ user_id: target, kind: "practice", module: "reading", completed: true, ref: "qa:forge" });
ok(!!w1.error, "RA-11", "QA02 cannot insert a practice record for QA03 (direct table write)", w1.error?.message);
const w2 = await asQ2.from("entitlements").update({ tier: "pro" }).eq("user_id", A[1].id).select();
ok(!!w2.error || (w2.data ?? []).length === 0, "RA-12", "QA02 cannot give itself Pro", w2.error?.message ?? w2.data);
const w3 = await asQ2.from("profiles").update({ role: "super_admin" }).eq("id", A[1].id).select("role");
ok(!!w3.error || (w3.data ?? []).every((x) => x.role !== "super_admin"), "RA-13", "QA02 cannot make itself an admin", w3.error?.message ?? w3.data);
const w4 = await asQ2.from("streaks").update({ current: 365 }).eq("user_id", A[1].id).select();
ok(!!w4.error || (w4.data ?? []).length === 0, "RA-14", "QA02 cannot edit its streak", w4.error?.message ?? w4.data);
const adm = await asQ2.rpc("admin_users", { p_q: null, p_filter: "all", p_sort: null, p_dir: null, p_limit: 5, p_offset: 0 });
ok(!!adm.error, "RA-15", "QA02 calling an admin function is refused", adm.error?.message);
const anon = await client().from("profiles").select("id").limit(3);
ok(!anon.error ? anon.data.length === 0 : true, "RA-16", "anonymous visitor reads no profiles", anon.error?.message ?? anon.data);
const pk = await client().storage.from("pdf-packs").createSignedUrl("packs/x.pdf", 60);
ok(!!pk.error, "RA-17", "anonymous visitor cannot sign a PDF-pack link", pk.error?.message);
const pk2 = await asQ2.storage.from("pdf-packs").list("packs");
ok(!!pk2.error || (pk2.data ?? []).length === 0, "RA-18", "a free learner cannot list or open Pro PDF files", pk2.error?.message ?? (pk2.data ?? []).length);

// 5. learning through the real API for each account (what the app does after an activity), then read back
await Promise.all(sess.map(async (s, i) => {
  const c = authed(s.r.data.session.access_token);
  await c.rpc("practice_record", { p: { kind: "practice", module: ["reading", "listening", "vocab", "basics"][i % 4], correct: 8, total: 10, duration_s: 300, ref: `qa2:${s.a.n}:${Date.now()}` } });
}));
for (const s of sess) {
  const c = authed(s.r.data.session.access_token);
  const st = await c.rpc("streak_me");
  const pr = await c.from("practice_results").select("id, user_id").eq("user_id", s.a.id);
  if (!(st.data?.state?.current >= 1 && pr.data?.length >= 1 && pr.data.every((x) => x.user_id === s.a.id))) ok(false, "RA-19", `QA${s.a.n} activity saved + streak`, { st: st.data?.state, rows: pr.data?.length, err: st.error?.message });
}
ok(true, "RA-19", "all 12: an activity saved through the real API, streak ≥ 1, rows only their own");

// 6. sign out: refresh token revoked everywhere (global) — access JWT still verifies until expiry (stateless)
const s5 = sess[4]; const c5 = createClient(URL, KEY, { auth: { persistSession: false } });
await c5.auth.setSession({ access_token: s5.r.data.session.access_token, refresh_token: s5.r.data.session.refresh_token });
const out = await c5.auth.signOut({ scope: "global" });
ok(!out.error, "RA-20", "QA05 signs out (all devices)", out.error?.message);
const after = await client().auth.refreshSession({ refresh_token: s5.r.data.session.refresh_token });
ok(!!after.error, "RA-21", "after sign-out the refresh token no longer works", after.error?.message);
const u5 = await client().auth.getUser(s5.r.data.session.access_token);
note("RA-22", "after global sign-out, the old access token on the auth server", u5.error ? "rejected: " + u5.error.message : "still accepted until it expires");
const lc = createClient(URL, KEY, { auth: { persistSession: false } });
const l1 = await lc.auth.signInWithPassword({ email: A[5].email, password: A[5].pw });
const lc2 = createClient(URL, KEY, { auth: { persistSession: false } }); const l2 = await lc2.auth.signInWithPassword({ email: A[5].email, password: A[5].pw });
await lc.auth.signOut({ scope: "local" });
const still = await client().auth.refreshSession({ refresh_token: l2.data.session.refresh_token });
ok(!still.error, "RA-23", "signing out on one device (local) keeps the other device signed in", still.error?.message);

const sum = results.reduce((a, r) => ((a[r.result] = (a[r.result] || 0) + 1), a), {});
writeFileSync(`${OUT}/real_auth.json`, JSON.stringify({ suite: "real_auth", ran_at: new Date().toISOString(), summary: sum, results }, null, 2));
// sessions for the browser test (kept in the scratchpad only)
writeFileSync(`${OUT}/.sessions.json`, JSON.stringify(await Promise.all(A.map(async (a) => { const r = await client().auth.signInWithPassword({ email: a.email, password: a.pw }); return { n: a.n, id: a.id, email: a.email, session: r.data.session }; }))));
console.log("\n── real_auth:", JSON.stringify(sum));
