// PRD M10 hardening: 100 concurrent writing submissions through the real scoring pipeline.
// Run against a staging deployment once the backend exists:
//   k6 run -e BASE_URL=https://staging.example -e TOKEN=<test user JWT> apps/web/scripts/loadtest.k6.js
// Pass criteria: no failed submissions, p95 submit < 800 ms, every attempt scored within 60 s.
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  scenarios: { burst: { executor: "per-vu-iterations", vus: 100, iterations: 1, maxDuration: "3m" } },
  thresholds: { http_req_failed: ["rate==0"], "http_req_duration{kind:submit}": ["p(95)<800"], checks: ["rate==1"] },
};

const TEXT = "Madame, Monsieur, je vous écris pour exprimer mon opinion sur le télétravail. Je pense qu’il permet de gagner du temps, cependant il isole certains employés. Par conséquent, je propose deux jours au bureau par semaine.";

export default function () {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${__ENV.TOKEN}` };
  const res = http.post(`${__ENV.BASE_URL}/api/v1/attempts`, JSON.stringify({ blueprint_id: "TEF_EE_B", item_id: "load-test", text: TEXT, context: "practice" }), { headers, tags: { kind: "submit" } });
  check(res, { "accepted (202)": (r) => r.status === 202 });
  const id = res.json("id");
  let status = "queued";
  for (let i = 0; i < 30 && status !== "scored" && status !== "failed"; i++) {
    sleep(2);
    status = http.get(`${__ENV.BASE_URL}/api/v1/attempts/${id}`, { headers, tags: { kind: "poll" } }).json("status");
  }
  check(status, { "scored within 60 s": (s) => s === "scored" });
}
