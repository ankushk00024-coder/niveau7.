/**
 * DLQ + backlog alerting rules (PRD M10 hardening). In production the same rules run in the
 * `ops_alerts` cron and page on-call; the admin console and /status read them live.
 */
import type { OpsAlert, QueueStat } from "@/lib/types";

export const BACKLOG_WARN_SEC = 300;
export const BACKLOG_CRIT_SEC = 900;
export const FAIL_RATE_WARN = 0.05;

export function alertsFrom(queues: QueueStat[]): OpsAlert[] {
  const out: OpsAlert[] = [];
  for (const q of queues) {
    if (q.dlq_depth > 0) out.push({ id: `dlq-${q.name}`, severity: q.dlq_depth >= 5 ? "critical" : "warning", title: `${q.dlq_depth} message${q.dlq_depth > 1 ? "s" : ""} in the ${q.name} dead-letter queue`, detail: "Inspect and replay from Queues once the cause is fixed.", queue: q.name });
    if (q.oldest_age_sec >= BACKLOG_WARN_SEC) out.push({ id: `age-${q.name}`, severity: q.oldest_age_sec >= BACKLOG_CRIT_SEC ? "critical" : "warning", title: `${q.name} backlog: oldest job ${Math.round(q.oldest_age_sec / 60)} min`, detail: "Workers may be down or a provider is slow — check fallbacks.", queue: q.name });
    const total = q.processed_24h + q.failed_24h;
    if (total >= 20 && q.failed_24h / total >= FAIL_RATE_WARN) out.push({ id: `fail-${q.name}`, severity: "warning", title: `${q.name}: ${Math.round((q.failed_24h / total) * 100)}% failed in 24 h`, detail: "Above the 5% threshold.", queue: q.name });
  }
  return out.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "critical" ? -1 : 1));
}

/** Public status components derived from the queues that back them. */
export const STATUS_COMPONENTS: { id: string; en: string; fr: string; queues: string[] }[] = [
  { id: "app", en: "Learner app & sign-in", fr: "Application et connexion", queues: [] },
  { id: "writing", en: "Writing scoring", fr: "Correction de l’écrit", queues: ["score_writing"] },
  { id: "speaking", en: "Speaking examiner & scoring", fr: "Examinateur et correction de l’oral", queues: ["score_speaking"] },
  { id: "content", en: "Practice content & audio", fr: "Contenu et audio", queues: ["content_generate", "media"] },
  { id: "notifications", en: "Notifications", fr: "Notifications", queues: ["notify"] },
  { id: "plans", en: "Study plans", fr: "Plans d’étude", queues: ["plan_refresh"] },
];
export function componentStatus(queues: QueueStat[], names: string[]): "operational" | "degraded" | "outage" {
  const qs = queues.filter((q) => names.includes(q.name));
  if (qs.some((q) => q.oldest_age_sec >= BACKLOG_CRIT_SEC)) return "outage";
  if (qs.some((q) => q.dlq_depth > 0 || q.oldest_age_sec >= BACKLOG_WARN_SEC)) return "degraded";
  return "operational";
}
