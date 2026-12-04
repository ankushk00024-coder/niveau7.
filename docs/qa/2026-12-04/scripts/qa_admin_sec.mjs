import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, ADMIN, api, DB, one, q, rpc, suite, APP } from "./qa_lib.mjs";
const S = suite("admin_security");
const [U1, U2, , U4, U5] = ACCOUNTS;
// admin views of the QA accounts
const pro = await rpc("admin_users", { p_q: "qa", p_filter: "pro", p_sort: null, p_dir: null, p_limit: 50, p_offset: 0 }, ADMIN);
const proNames = (pro.body?.rows ?? []).map((r) => r.name).sort();
S.ok(pro.status === 200 && proNames.length >= 3, "ADM-02", "admin Users → Pro filter lists the Pro QA learners", proNames);
const prem = await rpc("admin_users", { p_q: "qa", p_filter: "premium", p_sort: null, p_dir: null, p_limit: 50, p_offset: 0 }, ADMIN);
S.ok((prem.body?.rows ?? []).every((r) => r.plan.startsWith("premium")), "ADM-03", "Premium filter shows only $29 learners", (prem.body?.rows ?? []).map((r) => [r.name, r.plan]));
const prod = await rpc("admin_product", { p_tz: "America/Toronto" }, ADMIN);
S.note("ADM-04", "admin Product & plans after the 12 payments", { plans: prod.body?.plans, subs: prod.body?.subs, vocab: { learners: prod.body?.vocab?.learners, words: prod.body?.vocab?.words } });
const sumPaid = (prod.body?.plans?.premium_paid ?? 0) + (prod.body?.plans?.pro_paid ?? 0);
S.ok(sumPaid >= 12, "ADM-05", "admin counts every paying QA learner", prod.body?.plans);
// grant + revoke complimentary Pro to QA02 (staging)
const g = await rpc("admin_grant_premium", { p_user: U2.id, p_days: 7, p_starts_at: null, p_reason: "QA grant", p_plan: "pro" }, ADMIN);
S.ok(g.status === 200, "ADM-06", "admin grants 7 days of complimentary Pro (audited)", g.body);
const aud = await one("select count(*)::int n from public.admin_audit_logs where action = 'premium.grant' and target_user_id = $1", [U2.id]);
S.ok(aud.n >= 1, "ADM-07", "the grant is in the audit log", aud);
// suspend QA05: learning writes are ignored, AI quota closed, admin sees it; then lift
const sus = await rpc("admin_suspend", { p_user: U5.id, p_kind: "suspension", p_reason: "QA test", p_notes: null, p_starts_at: null, p_ends_at: null }, ADMIN);
S.ok(sus.status === 200, "ADM-08", "admin suspends QA05", sus.body);
const before = (await one("select count(*)::int n from public.practice_results where user_id = $1", [U5.id])).n;
await rpc("practice_record", { p: { kind: "practice", module: "reading", ref: "qa:suspended" } }, U5.id);
const after = (await one("select count(*)::int n from public.practice_results where user_id = $1", [U5.id])).n;
const quota = await rpc("ai_quota_take", { p_kind: "writing" }, U5.id);
const st = await rpc("account_state", {}, U5.id);
S.ok(after === before && quota.body === false, "ADM-09", "a suspended learner can't record practice or use AI", { before, after, quota: quota.body, state: st.body });
const lift = await rpc("admin_lift", { p_user: U5.id, p_reason: "QA done" }, ADMIN);
S.ok(lift.status === 200 && (await rpc("ai_quota_take", { p_kind: "writing" }, U5.id)).body === true, "ADM-10", "lifting the suspension restores access", lift.body);
// learner XSS payload in a review is stored as text; the admin UI never injects HTML
await rpc("review_submit", { p_rating: 1, p_comment: "<img src=x onerror=alert(1)><script>alert(2)</script>", p_source: "profile", p_platform: "desktop", p_locale: "en" }, U4.id);
const rv = await rpc("admin_reviews", { p_rating: 1, p_limit: 5, p_offset: 0 }, ADMIN);
S.note("SEC-06", "review stored verbatim (React renders it as text)", (rv.body?.rows ?? rv.body?.reviews ?? []).slice(0, 1));
const dang = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (!/node_modules|\.next/.test(p)) walk(p); } else if (/\.(tsx|ts)$/.test(f) && readFileSync(p, "utf8").includes("dangerouslySetInnerHTML")) dang.push(p.replace("/home/user/niveau7./apps/web/", "")); } };
walk("/home/user/niveau7./apps/web/app"); walk("/home/user/niveau7./apps/web/components");
S.note("SEC-07", "files using dangerouslySetInnerHTML (review each for user input)", dang);
// secrets in the browser bundle
const bad = [];
const scan = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) scan(p); else if (/\.js$/.test(f)) { const t = readFileSync(p, "utf8"); for (const re of [/sk_(test|live)_[A-Za-z0-9]{10,}/, /whsec_[A-Za-z0-9]{10,}/, /sb_secret_[A-Za-z0-9_]{10,}/, /AIza[0-9A-Za-z_-]{30,}/, /xkeysib-[a-f0-9]{20,}/, /service_role/]) if (re.test(t)) bad.push([p.split(".next/")[1], String(re)]); } } };
scan("/home/user/niveau7./apps/web/.next/static");
S.ok(bad.length === 0, "SEC-08", "no secret keys in the browser bundle (Stripe, webhook, Supabase secret, Gemini, Brevo)", bad);
// headers
const h = await fetch(APP + "/app").then((r) => Object.fromEntries(r.headers));
const want = ["x-frame-options", "x-content-type-options", "referrer-policy", "strict-transport-security", "content-security-policy", "permissions-policy"];
S.note("SEC-09", "security headers on /app (local build; Vercel adds HSTS on its domains)", Object.fromEntries(want.map((k) => [k, h[k] ?? null])));
// admin pages are client-guarded + every admin RPC is server-guarded (AUTH-08); the HTML shell itself is public
const adm = await fetch(APP + "/admin/users");
S.note("SEC-10", "/admin/* HTML shell loads for anyone (data needs an admin RPC → 403); robots/noindex", { status: adm.status, robots: adm.headers.get("x-robots-tag") });
S.save();
await DB.end();
