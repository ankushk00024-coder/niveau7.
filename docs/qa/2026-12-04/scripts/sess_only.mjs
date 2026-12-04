if (!process.env.QA_SALT) throw new Error("set QA_SALT (kept out of the repo)");
import { createClient } from "/home/user/niveau7./apps/web/node_modules/@supabase/supabase-js/dist/index.mjs";
import { createHash } from "node:crypto"; import { writeFileSync } from "node:fs";
const URL = "https://hzlwwryahcwkvwvbqbba.supabase.co", KEY = "sb_publishable_DzHbKET8GEymTkFKPWEN8g_UKPA7tiW";
const A = Array.from({ length: 12 }, (_, i) => { const nn = String(i + 1).padStart(2, "0"); const id = `00000000-0000-4000-9a00-0000000000${nn}`; return { n: nn, id, email: `qa${nn}.parle7@niveau7.test`, pw: "QA-" + createHash("md5").update(`${id}:${process.env.QA_SALT}`).digest("hex").slice(0, 16) + "!" }; });
const out = await Promise.all(A.map(async (a) => { const r = await createClient(URL, KEY, { auth: { persistSession: false } }).auth.signInWithPassword({ email: a.email, password: a.pw }); return { n: a.n, id: a.id, email: a.email, session: r.data.session }; }));
writeFileSync("qa2/.sessions.json", JSON.stringify(out)); console.log(out.filter(x => x.session).length, "sessions");
