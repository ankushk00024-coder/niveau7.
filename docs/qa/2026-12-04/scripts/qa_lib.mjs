// Shared QA helpers: staging Postgres (verification + clock simulation), the Supabase stand-in (calls made AS a user,
// exactly what the browser's supabase-js does), the staging app server, and a result log written to qa/results/*.json.
import pg from "pg";
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";

export const QA = "/tmp/claude-0/-home-user-niveau7-/a61f00a8-92f4-507e-a128-926fb0dab520/scratchpad/qa";
mkdirSync(`${QA}/results`, { recursive: true });
export const DB = new pg.Pool({ host: "127.0.0.1", user: "postgres", password: "localpw", database: "n7test", max: 30 });
export const SHIM = "http://127.0.0.1:54321";
export const APP = "http://127.0.0.1:3100";
export const q = async (sql, args = []) => (await DB.query(sql, args)).rows;
export const one = async (sql, args = []) => (await q(sql, args))[0];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Call an RPC as a signed-in user (role authenticated, auth.uid() = uid), or anonymously. Returns { status, body, ms }. */
export async function rpc(fn, args = {}, uid = null) {
  const t = performance.now();
  const r = await fetch(`${SHIM}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "content-type": "application/json", ...(uid ? { authorization: `Bearer user:${uid}` } : {}) }, body: JSON.stringify(args) });
  const body = await r.json().catch(() => null);
  return { status: r.status, body, ms: performance.now() - t };
}
/** Call a staging app route. */
export async function api(path, { uid, body, method = "POST", headers = {} } = {}) {
  const t = performance.now();
  const r = await fetch(APP + path, { method, headers: { "content-type": "application/json", ...(uid ? { authorization: `Bearer user:${uid}` } : {}), ...headers }, body: method === "GET" || method === "HEAD" ? undefined : typeof body === "string" ? body : JSON.stringify(body ?? {}) });
  let j = null;
  try { j = await r.json(); } catch {}
  return { status: r.status, body: j, ms: performance.now() - t };
}
/** Run SQL as a user (RLS applies), inside a transaction that is rolled back. */
export async function asUser(uid, sql, args = []) {
  const c = await DB.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "authenticated", sub: uid })]);
    return (await c.query(sql, args)).rows;
  } catch (e) {
    return { error: e.message, code: e.code };
  } finally {
    await c.query("rollback").catch(() => {});
    c.release();
  }
}

export function suite(name) {
  const results = [];
  const t0 = Date.now();
  const ok = (cond, id, label, evidence = null) => {
    results.push({ id, label, result: cond ? "pass" : "fail", evidence });
    console.log(`${cond ? "ok  " : "FAIL"} ${id} ${label}${!cond && evidence ? "  ⟶ " + JSON.stringify(evidence).slice(0, 300) : ""}`);
    return cond;
  };
  const blocked = (id, label, why) => {
    results.push({ id, label, result: "blocked", evidence: why });
    console.log(`BLKD ${id} ${label} — ${why}`);
  };
  const note = (id, label, evidence) => {
    results.push({ id, label, result: "info", evidence });
    console.log(`info ${id} ${label} ${JSON.stringify(evidence).slice(0, 300)}`);
  };
  const save = () => {
    const sum = results.reduce((a, r) => ((a[r.result] = (a[r.result] ?? 0) + 1), a), {});
    writeFileSync(`${QA}/results/${name}.json`, JSON.stringify({ suite: name, ran_at: new Date().toISOString(), seconds: (Date.now() - t0) / 1000, summary: sum, results }, null, 2));
    console.log(`\n── ${name}: ${JSON.stringify(sum)}`);
    return sum;
  };
  return { ok, blocked, note, save, results };
}

// The 12 QA learners (staging). Fixed ids so every artefact is traceable to an account.
export const ACCOUNTS = Array.from({ length: 12 }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return {
    qa: `QA User ${n}`,
    id: `00000000-0000-4000-9a00-0000000000${n}`,
    email: `qa${n}.parle7@test.n7`,
    tz: { 7: "America/Toronto", 10: "America/Vancouver", 11: "Asia/Kolkata", 12: "Europe/Paris" }[i + 1] ?? "America/Toronto",
    purpose: ["Registration + onboarding", "Profile + dashboard", "Beginner learning", "Intermediate learning", "Advanced learning", "Quizzes + exams",
      "Daily streak", "Repeated sessions + sync", "Subscription + payment", "Multiple sessions/devices", "Time zone + reminders", "Concurrency + performance"][i],
  };
});
export const ADMIN = "00000000-0000-4000-8000-0000000000e1";
export const loadJson = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : d);
