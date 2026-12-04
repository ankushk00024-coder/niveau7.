// Local stand-in for Supabase's REST + auth endpoints, backed by the local Postgres that has every migration applied.
//   apikey sb_secret_local_e2e_0001      → role service_role  (the server's secret key)
//   Bearer user:<uuid>          → role authenticated, auth.uid() = <uuid>
//   anything else               → role anon
import http from "node:http";
import pg from "pg";

const pool = new pg.Pool({ host: "127.0.0.1", user: "postgres", password: "localpw", database: process.env.DB ?? "n7test", max: 40 });
const PORT = Number(process.env.PORT ?? 54321);

function who(req) {
  const apikey = req.headers["apikey"] ?? "";
  const auth = (req.headers["authorization"] ?? "").replace(/^Bearer /, "");
  if (apikey === "sb_secret_local_e2e_0001" && !auth) return { role: "service_role", claims: { role: "service_role" } };
  if (auth.startsWith("user:")) return { role: "authenticated", claims: { role: "authenticated", sub: auth.slice(5) }, uid: auth.slice(5) };
  return { role: "anon", claims: { role: "anon" } };
}

const send = (res, code, body) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const w = who(req);
    if (req.method === "GET" && url.pathname === "/auth/v1/user") {
      if (!w.uid) return send(res, 401, { message: "invalid token" });
      const r = await pool.query("select id, email from auth.users where id = $1", [w.uid]);
      return r.rows[0] ? send(res, 200, r.rows[0]) : send(res, 401, { message: "no user" });
    }
    const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (req.method !== "POST" || !m) return send(res, 404, { message: "not found" });
    let raw = "";
    for await (const c of req) raw += c;
    const args = raw ? JSON.parse(raw) : {};
    const names = Object.keys(args);
    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query(`set local role ${w.role}`);
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(w.claims)]);
      const call = `select to_jsonb(public.${m[1]}(${names.map((n, i) => `${n} => $${i + 1}`).join(", ")})) as r`;
      const r = await client.query(call, names.map((n) => (args[n] !== null && typeof args[n] === "object" ? JSON.stringify(args[n]) : args[n])));
      await client.query("commit");
      send(res, 200, r.rows[0].r);
    } catch (e) {
      await client.query("rollback").catch(() => {});
      send(res, e.code === "42501" ? 403 : 400, { message: e.message, code: e.code });
    } finally {
      client.release();
    }
  })
  .listen(PORT, () => console.log("shim on", PORT));
