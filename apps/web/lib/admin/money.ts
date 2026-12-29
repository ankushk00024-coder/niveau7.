/** Admin → Money: types and the small sums of the page (pure, tested). All amounts are Canadian cents. */
export type MoneyKind = "in" | "out";
export type Repeats = "once" | "monthly" | "yearly";
export interface MoneyEntry {
  id: string;
  starts: string;
  repeats: Repeats;
  ends: string | null;
  currency: string;
  orig_cents: number | null;
}
export interface MoneyLine {
  key: string;
  kind: MoneyKind;
  sector: string;
  title: string;
  cents: number;
  /** automatic lines only: the number we worked out, before any correction */
  calc?: number;
  fixed?: boolean;
  day?: string;
  note?: string;
  /** lines added by hand only */
  entry?: MoneyEntry;
}
export interface MoneyCreator {
  id: string;
  name: string;
  owed: number;
  paid: number;
}
export interface AdminMoney {
  month: string;
  today: string;
  lines: MoneyLine[];
  history: { month: string; in: number; out: number }[];
  ahead: { month: string; planned: number; budget: number }[];
  budgets: Record<string, number>;
  sectors: { in: string[]; out: string[] };
  total: { in: number; out: number; since: string | null };
  creators: MoneyCreator[];
  payouts: { id: string; name: string; cents: number; on: string; note?: string }[];
  not_set: number;
  held: number;
}
export interface MoneyInput {
  id?: string;
  /** a month: change a repeating line from that month on */
  from?: string | null;
  kind: MoneyKind;
  sector: string;
  title: string;
  cents: number;
  currency: string;
  orig_cents: number | null;
  starts: string;
  repeats: Repeats;
  ends: string | null;
  note: string | null;
}

export const CREATORS = "Creators";
export const FEES = "Payment fees";
export const OUT_SECTORS = ["Subscriptions and tools", "Running costs", "Marketing", CREATORS, "Team and freelancers", FEES, "Taxes and accounting", "Other costs"];
export const IN_SECTORS = ["Clients and partners", "Money put in by the owners", "Other income"];
export const CURRENCIES = ["CAD", "USD", "INR", "EUR", "GBP"];
/** Services Parlé 7 runs on: offered as one-tap starters, never with a made-up price. */
export const STARTERS = [
  { title: "Vercel (website)", sector: "Running costs" },
  { title: "Supabase (database)", sector: "Running costs" },
  { title: "Brevo (e-mails)", sector: "Running costs" },
  { title: "Google AI", sector: "Running costs" },
  { title: "ElevenLabs (voices)", sector: "Subscriptions and tools" },
  { title: "Instagram ads", sector: "Marketing" },
];

/** "1,250.50", "$20", "20" → cents; null when it isn't an amount above zero (or zero, when allowed). */
export function parseMoney(text: string, zero = false): number | null {
  const s = text.replace(/[\s$,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const c = Math.round(Number(s) * 100);
  return (c > 0 || zero) && c <= 100_000_000 ? c : null;
}
export const asInput = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

export const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}
export const monthLabel = (month: string, short = false) =>
  new Date(`${month}T00:00:00Z`).toLocaleDateString("en-CA", { month: short ? "short" : "long", year: short ? undefined : "numeric", timeZone: "UTC" });
export const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const sum = (lines: { cents: number }[]) => lines.reduce((a, l) => a + l.cents, 0);

/** Spending per sector next to its budget: everything spent on or budgeted for, biggest first. */
export function bySector(lines: MoneyLine[], budgets: Record<string, number>) {
  const spent = new Map<string, number>(Object.keys(budgets).map((s) => [s, 0]));
  for (const l of lines) if (l.kind === "out") spent.set(l.sector, (spent.get(l.sector) ?? 0) + l.cents);
  return [...spent].map(([sector, cents]) => ({ sector, cents, budget: budgets[sector] ?? null })).sort((a, b) => b.cents - a.cents || (b.budget ?? 0) - (a.budget ?? 0));
}
/** Known sectors first, then the ones the team made up. */
export const sectorsFor = (kind: MoneyKind, used: string[]) => [...new Set([...(kind === "out" ? OUT_SECTORS : IN_SECTORS), ...used])];

export const csvRows = (m: AdminMoney) =>
  m.lines.map((l) => ({
    month: m.month.slice(0, 7),
    direction: l.kind === "in" ? "money in" : "money out",
    sector: l.sector,
    what: l.title,
    amount_cad: (l.cents / 100).toFixed(2),
    date: l.day ?? "",
    source: l.entry ? "added by hand" : l.fixed ? "automatic, corrected" : "automatic",
    note: l.note ?? "",
  }));
