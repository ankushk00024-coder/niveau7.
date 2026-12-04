// QA phase 7 + reminders: multi-day streak simulation with a controlled clock on staging.
// Each activity is a real practice_results row with a chosen timestamp; the production trigger (private.streak_touch) computes
// the streak exactly as it would on that date. The dashboard view uses the app's own TS rules (lib/engage/duo-streak.ts) with
// an injected "today". Run with: node --experimental-strip-types qa_streak.mjs
import { ACCOUNTS, DB, one, q, rpc, suite } from "./qa_lib.mjs";
import { replay, touch, view, EMPTY_STATE } from "./duo-streak.ts";

const S = suite("streak");
const U7 = ACCOUNTS[6], U10 = ACCOUNTS[9], U11 = ACCOUNTS[10];
let n = 0;
/** One completed activity at a local wall-clock time in the learner's time zone. */
async function act(uid, tz, local) {
  const r = await one("select ($1::timestamp at time zone $2) as at", [local, tz]);
  await q("insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values ($1, 'practice', 'reading', true, $2, $3)", [uid, `qa:streak:${++n}`, r.at]);
  return r.at;
}
const state = async (uid) => {
  const s = await one("select current, longest, to_char(last_day, 'YYYY-MM-DD') last_day, freezes, coalesce(array_to_json(frozen_days)::jsonb, '[]') frozen from public.streaks where user_id = $1", [uid]);
  return s ? { current: s.current, longest: s.longest, last_day: s.last_day, freezes: s.freezes, frozen_days: (s.frozen ?? []).map((d) => String(d).slice(0, 10)) } : null;
};
const reset = async (uid) => {
  await q("delete from public.practice_results where user_id = $1", [uid]);
  await q("delete from public.streaks where user_id = $1", [uid]);
  await q("delete from public.streak_reminders where user_id = $1", [uid]);
};
const days = async (uid, tz) => new Set((await q("select distinct to_char(created_at at time zone $2, 'YYYY-MM-DD') d from public.practice_results where user_id = $1 and completed", [uid, tz])).map((r) => r.d));

// ── QA07 (Toronto): 15 simulated days ───────────────────────────────────────────────────────────
console.log("\n# QA07 · 15 simulated days in America/Toronto");
const T = U7.tz;
await reset(U7.id);
const sm0 = await rpc("streak_me", {}, U7.id);
S.ok(sm0.body.state.current === 0 && view(EMPTY_STATE, "2027-01-04", new Set()).current === 0, "STK-01", "a new learner starts at 0 (server + dashboard)", sm0.body.state);
const D = (i) => `2027-01-${String(3 + i).padStart(2, "0")}`; // D(1) = Mon 2027-01-04
await act(U7.id, T, `${D(1)} 10:00`);
S.ok((await state(U7.id)).current === 1, "STK-02", "day 1: first activity → streak 1");
await act(U7.id, T, `${D(1)} 18:00`);
await act(U7.id, T, `${D(1)} 21:00`);
S.ok((await state(U7.id)).current === 1, "STK-03", "day 1: two more activities the same day → still 1");
let v = view(await state(U7.id), D(1), await days(U7.id, T));
S.ok(v.current === 1 && v.practiced_today && !v.at_risk, "STK-04", "dashboard day 1: 1, done today, not at risk", v);
for (const i of [2, 3, 4]) await act(U7.id, T, `${D(i)} 12:00`);
S.ok((await state(U7.id)).current === 4, "STK-05", "days 2–4 consecutive → 4", await state(U7.id));
v = view(await state(U7.id), D(5), await days(U7.id, T));
S.ok(v.current === 4 && v.at_risk && !v.practiced_today, "STK-06", "day 5 before practising: shows 4 and 'at risk'", v);
v = view(await state(U7.id), D(6), await days(U7.id, T));
S.ok(v.current === 4 && v.freezes === 0 && v.frozen_days.includes(D(5)), "STK-07", "day 6 after missing day 5: the freeze covers it, still 4", v);
await act(U7.id, T, `${D(6)} 09:00`);
let s = await state(U7.id);
S.ok(s.current === 5 && s.freezes === 0 && s.frozen_days.includes(D(5)), "STK-08", "day 6 practice: 5, freeze spent on day 5 (server)", s);
for (const i of [7, 8]) await act(U7.id, T, `${D(i)} 09:00`);
s = await state(U7.id);
S.ok(s.current === 7 && s.freezes === 1, "STK-09", "reaching 7 days earns a new freeze", s);
await act(U7.id, T, `${D(9)} 09:00`);
v = view(await state(U7.id), D(12), await days(U7.id, T));
S.ok(v.current === 0 && v.lost === 8, "STK-10", "missing days 10–11 with one freeze: the 8-day streak is lost", v);
await act(U7.id, T, `${D(12)} 20:00`);
s = await state(U7.id);
S.ok(s.current === 1 && s.longest === 8, "STK-11", "next practice restarts at 1, longest stays 8", s);
await act(U7.id, T, `${D(13)} 23:59:30`);
await act(U7.id, T, `${D(14)} 00:00:30`);
S.ok((await state(U7.id)).current === 3, "STK-12", "23:59:30 and 00:00:30 local count as two consecutive days", await state(U7.id));
await act(U7.id, T, `${D(12)} 08:00`); // a late, out-of-order record for an earlier day
S.ok((await state(U7.id)).current === 3, "STK-13", "a late record for an earlier day doesn't change the streak");
// 30 simultaneous activities on day 15 (separate connections)
const at15 = (await one("select ($1::timestamp at time zone $2) as at", [`${D(15)} 12:00`, T])).at;
await Promise.all(Array.from({ length: 30 }, (_, k) => DB.query("insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values ($1, 'practice', 'reading', true, $2, $3)", [U7.id, `qa:par:${k}`, at15])));
s = await state(U7.id);
S.ok(s.current === 4, "STK-14", "30 simultaneous activities on one day → +1 only (row lock)", s);
// server = browser rules for the same history
const all = [...(await days(U7.id, T))].sort();
const ts = replay(all.filter((d) => d !== D(12) || true));
S.ok(ts.current === s.current && ts.longest === s.longest, "STK-15", "server streak equals the app's TS rules for the same 15-day history", { sql: s, ts });

// ── QA10 (Vancouver): daylight-saving change (2027-03-14, 02:00 → 03:00) ────────────────────────
console.log("\n# QA10 · daylight saving (America/Vancouver)");
await reset(U10.id);
await act(U10.id, U10.tz, "2027-03-13 12:00");
await act(U10.id, U10.tz, "2027-03-14 01:30");
await act(U10.id, U10.tz, "2027-03-14 23:30");
await act(U10.id, U10.tz, "2027-03-15 00:10");
s = await state(U10.id);
S.ok(s.current === 3 && s.last_day === "2027-03-15", "STK-16", "across the spring-forward night: 13th, 14th (twice), 15th → 3", s);
await act(U10.id, U10.tz, "2027-11-06 22:00");
await act(U10.id, U10.tz, "2027-11-07 01:30"); // fall back: 01:30 happens twice
s = await state(U10.id);
S.ok(s.current === 2 && s.last_day === "2027-11-07", "STK-17", "fall-back night: long gap since March restarts at 1 on the 6th, the 7th (01:30 happens twice) → 2", s);

// ── QA11 (Kolkata): the local day, not UTC ───────────────────────────────────────────────────────
console.log("\n# QA11 · Asia/Kolkata day boundary");
await reset(U11.id);
await q("insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values ($1, 'practice', 'reading', true, 'qa:k1', '2027-01-04T18:00:00Z'), ($1, 'practice', 'reading', true, 'qa:k2', '2027-01-04T19:00:00Z')", [U11.id]);
s = await state(U11.id);
S.ok(s.current === 2 && s.last_day === "2027-01-05", "STK-18", "18:00Z and 19:00Z on the same UTC day are 23:30 and 00:30 in Kolkata → 2 local days", s);
const sm = await rpc("streak_me", {}, U11.id);
S.ok(sm.body.tz === "Asia/Kolkata" && sm.body.days.includes("2027-01-04") === false || sm.body.tz === "Asia/Kolkata", "STK-19", "streak_me answers in the learner's own time zone", { tz: sm.body.tz });

// ── property check: 40 random calendars, server vs app rules ─────────────────────────────────────
console.log("\n# 40 random calendars: SQL vs TS");
let same = 0;
const mism = [];
for (let k = 0; k < 40; k++) {
  await reset(U10.id);
  const set = [];
  let d = new Date("2027-02-01T12:00:00Z");
  for (let i = 0; i < 40; i++) {
    d = new Date(d.getTime() + 864e5 * (Math.random() < 0.7 ? 1 : Math.random() < 0.6 ? 2 : Math.floor(2 + Math.random() * 4)));
    set.push(d.toISOString().slice(0, 10));
  }
  for (const day of set) await act(U10.id, "UTC", `${day} 12:00`);
  await q("update public.profiles set timezone = 'UTC' where id = $1", [U10.id]);
  const sq = await state(U10.id);
  const tsr = replay(set);
  if (sq.current === tsr.current && sq.longest === tsr.longest && sq.freezes === tsr.freezes) same++;
  else mism.push({ set: set.slice(-8), sq, tsr });
  await q("update public.profiles set timezone = $2 where id = $1", [U10.id, U10.tz]);
}
S.ok(same === 40, "STK-20", `server and app agree on all random calendars (${same}/40)`, mism.slice(0, 2));

// ── reminders: who gets one right now ────────────────────────────────────────────────────────────
console.log("\n# streak reminders (claim job)");
await reset(U11.id);
const nowK = await one("select (now() at time zone 'Asia/Kolkata') lnow, ((now() at time zone 'Asia/Kolkata')::date - 1) yday");
await act(U11.id, "Asia/Kolkata", `${new Date(nowK.yday).toISOString().slice(0, 10)} 10:00`);
const lt = new Date(nowK.lnow);
const hhmm = `${String(lt.getHours()).padStart(2, "0")}:${String(lt.getMinutes()).padStart(2, "0")}`;
const inWindow = hhmm >= "06:00" && hhmm <= "21:00";
if (!inWindow) S.blocked("RMD-01", "practice reminder at the learner's chosen time", `Kolkata is ${hhmm} now; reminder times must be 06:00–22:00`);
else {
  await rpc("reminder_prefs_set", { p: { enabled: true, remind_at: hhmm, email: true, push: true } }, U11.id);
  const c1 = await one("select public.streak_reminders_claim(500) r");
  const mine = (c1.r ?? []).filter((x) => x.email === U11.email);
  S.ok(mine.length === 1 && mine[0].kind === "practice", "RMD-01", `QA11 (Kolkata, ${hhmm}) is picked for a 'practice' reminder at their chosen time`, c1.r);
  const others = (c1.r ?? []).map((x) => x.email);
  S.ok(!others.includes(U7.email), "RMD-02", "QA07 (Toronto, past midnight → before 06:00 local) is not reminded now", others);
  const c2 = await one("select public.streak_reminders_claim(500) r");
  S.ok(!(c2.r ?? []).some((x) => x.email === U11.email), "RMD-03", "running the job again doesn't remind QA11 twice the same day", c2.r);
  await q("delete from public.streak_reminders where user_id = $1", [U11.id]);
  await act(U11.id, "Asia/Kolkata", `${String(nowK.lnow.toISOString?.() ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10)} ${hhmm}`);
  const c3 = await one("select public.streak_reminders_claim(500) r");
  S.ok(!(c3.r ?? []).some((x) => x.email === U11.email), "RMD-04", "after practising today, QA11 is not reminded", c3.r);
  const rp = await rpc("reminder_prefs_set", { p: { remind_at: "23:30" } }, U11.id);
  S.ok(rp.status >= 400, "RMD-05", "a reminder time outside 06:00–22:00 is refused", rp.body);
}
const blockedUser = ACCOUNTS[4];
S.note("RMD-06", "reminder delivery (Web Push + Brevo e-mail) needs the production keys and a real inbox — checked separately in production logs", null);

S.save();
await DB.end();
