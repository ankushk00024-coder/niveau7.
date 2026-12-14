/**
 * B2B clients (Admin → Clients): shared types and pure helpers (browser + server, tested in shared.test.ts).
 * A client platform reports its numbers in the "parle7-stats/1" format (see `platform_stats()` in SQL and /api/platform/stats).
 */

export type ClientStatus = "active" | "paused" | "archived";

export interface PlatformStats {
  format: "parle7-stats/1";
  generated_at: string;
  users: { total: number; new_7d?: number; new_30d?: number; active_today?: number; active_7d?: number; active_30d?: number };
  paying?: { subscribers?: number; complimentary?: number };
  revenue?: { currency?: string; last_30d?: number };
  learning?: { minutes_7d?: number; practice_7d?: number; avg_nclc?: number | null; at_nclc7?: number };
  daily?: { day: string; new: number; active: number }[];
}

export interface ClientSnapshot {
  id: number;
  taken_at: string;
  source: "auto" | "manual";
  users: number | null;
  paying: number | null;
  active_7d: number | null;
  new_30d: number | null;
  data: Partial<PlatformStats> & { note?: string | null };
}

export interface AdminClient {
  id: string;
  name: string;
  website: string | null;
  admin_url: string;
  stats_url: string | null;
  contact_name: string | null;
  contact_email: string | null;
  notes: string | null;
  status: ClientStatus;
  last_checked_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  has_key: boolean;
  latest: ClientSnapshot | null;
}

export interface AdminClientDetail {
  client: AdminClient;
  history: { day: string; users: number | null; paying: number | null; active_7d: number | null }[];
  month_ago: { users: number | null; paying: number | null; active_7d: number | null; taken_at: string } | null;
}

export interface ClientFields {
  id?: string;
  name: string;
  website: string;
  admin_url: string;
  stats_url: string;
  /** only sent when staff type a new one; never read back */
  stats_key?: string;
  clear_key?: boolean;
  contact_name: string;
  contact_email: string;
  notes: string;
  status?: ClientStatus;
}

const num = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 10) / 10 : undefined);

/** Checks and cleans a stats answer from a client platform. Returns null when it isn't usable (no user total). */
export function cleanStats(raw: unknown): PlatformStats | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, Record<string, unknown> | unknown>;
  const u = (r.users ?? {}) as Record<string, unknown>;
  const total = num(u.total);
  if (total === undefined) return null;
  const p = (r.paying ?? {}) as Record<string, unknown>;
  const rev = (r.revenue ?? {}) as Record<string, unknown>;
  const l = (r.learning ?? {}) as Record<string, unknown>;
  const cur = typeof rev.currency === "string" && /^[a-z]{3}$/i.test(rev.currency) ? rev.currency.toLowerCase() : undefined;
  const daily = Array.isArray(r.daily)
    ? (r.daily as unknown[])
        .slice(-60)
        .map((d) => d as Record<string, unknown>)
        .filter((d) => typeof d.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.day as string))
        .map((d) => ({ day: d.day as string, new: num(d.new) ?? 0, active: num(d.active) ?? 0 }))
    : undefined;
  const at = typeof r.generated_at === "string" && !Number.isNaN(Date.parse(r.generated_at)) ? r.generated_at : new Date().toISOString();
  return {
    format: "parle7-stats/1",
    generated_at: at,
    users: { total, new_7d: num(u.new_7d), new_30d: num(u.new_30d), active_today: num(u.active_today), active_7d: num(u.active_7d), active_30d: num(u.active_30d) },
    paying: { subscribers: num(p.subscribers), complimentary: num(p.complimentary) },
    revenue: { currency: cur, last_30d: num(rev.last_30d, 1e12) },
    learning: { minutes_7d: num(l.minutes_7d), practice_7d: num(l.practice_7d), avg_nclc: num(l.avg_nclc, 12) ?? null, at_nclc7: num(l.at_nclc7) },
    daily,
  };
}

/** Only public https addresses: no IP literals, no localhost / internal names (the server fetches this URL). */
export function safeStatsUrl(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
  const h = u.hostname.toLowerCase();
  if (!h.includes(".") || h.endsWith(".local") || h.endsWith(".internal") || h === "localhost" || h.endsWith(".localhost")) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.startsWith("[") || h.includes(":")) return false;
  return true;
}

export const isHttps = (s: string) => {
  try {
    const u = new URL(s.trim());
    return u.protocol === "https:" && !!u.hostname;
  } catch {
    return false;
  }
};

/** "+12" / "−3" / "" change label vs a month ago. */
export function change(now: number | null | undefined, before: number | null | undefined): string {
  if (now == null || before == null) return "";
  const d = now - before;
  if (d === 0) return "no change";
  return `${d > 0 ? "+" : "−"}${Math.abs(d).toLocaleString("en-CA")}`;
}

export function pct(part: number | null | undefined, whole: number | null | undefined): string {
  if (!whole || part == null) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

/** Up-to-date enough? Auto numbers older than 12 h count as stale (the job runs every 6 h). */
export function stale(s: ClientSnapshot | null, now = Date.now()): boolean {
  if (!s) return true;
  return s.source === "auto" && now - Date.parse(s.taken_at) > 12 * 3600_000;
}

export const CLIENT_ERRORS: Record<string, string> = {
  name_required: "Give the client a name (2 characters or more).",
  bad_admin_url: "The admin panel link must start with https://",
  bad_website: "The website must start with https://",
  bad_stats_url: "The stats link must start with https://",
  bad_email: "That e-mail address doesn't look right.",
  bad_key: "The stats key must be 16 to 200 characters.",
  bad_numbers: "Check the numbers: paying and active users can't be more than total users.",
  rate_limited: "Too many changes in a minute. Wait a moment and try again.",
  forbidden: "Your role can't do this.",
  not_found: "This client no longer exists.",
  no_stats_link: "Add a stats link and key first (Edit).",
};
export const clientError = (code: string) => CLIENT_ERRORS[code] ?? "Something went wrong. Try again.";
