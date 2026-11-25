/**
 * Mock of the M10 B2B surface: orgs (white-label), seats, magic-link invites, cohort dashboard,
 * client snapshots filtered by the learner's consent scope, and monthly seat invoices.
 * TODO(supabase): orgs, org_invites, org_members (scope jsonb) with RLS by org_id; Stripe Billing invoices.
 * Preview: sample clients are generated and labelled; a learner in this browser can join through an invite.
 */
import type { Attempt, Goal, Invoice, LevelEstimate, Org, OrgInvite, OrgMembership, Profile, Skill } from "@/lib/types";
import type { DataSource } from "./source";
import { read, uuid, wait, write } from "./store";
import { clientReadiness, DEFAULT_SCOPE, invoiceFor, inviteToken, isHex, redact, seatUsage, validEmail, type ClientSnapshot, type ShareScope } from "@/lib/b2b/cohort";
import { mulberry32 } from "@/lib/ml/irt";

const K = {
  session: "n7.mock.session",
  profile: "n7.mock.profile",
  goal: "n7.mock.goal",
  levels: "n7.mock.levels",
  ledger: "n7.mock.ledger",
  attempts: "n7.mock.attempts",
  org: "n7.mock.org",
  invites: "n7.mock.orgInvites",
  membership: "n7.mock.orgMembership",
  clientScopes: "n7.mock.sampleScopes",
};
/** Placeholder seat price (CAD / seat / month) until the Stripe product exists. */
export const SEAT_PRICE_CENTS = 1500;
export const TAX_RATE = 0.13; // preview: HST (ON); Stripe Tax computes the real rate by province
const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];
const me = () => read<{ userId: string }>(K.session)?.userId ?? null;
const org = () => read<Org>(K.org);
const invites = () => read<OrgInvite[]>(K.invites) ?? [];

const SAMPLE_NAMES = ["Amrit K.", "Lucía R.", "Bilal H.", "Mei L.", "Joanna P.", "Reza T.", "Kavya S."];
function sampleClients(o: Org): ClientSnapshot[] {
  const scopes = read<Record<string, ShareScope>>(K.clientScopes) ?? {};
  const now = Date.now();
  return SAMPLE_NAMES.map((name, i) => {
    const r = mulberry32(1000 + i * 17);
    const base = 6.3 + i * 0.3 + r() * 0.4;
    const levels = Object.fromEntries(SKILLS.map((s, k) => [s, { mean: Math.round((base + (k === 2 ? -0.6 : k === 0 ? 0.5 : r() * 0.6 - 0.2)) * 10) / 10, sd: Math.round((0.35 + r() * 0.3) * 100) / 100 }])) as Record<Skill, { mean: number; sd: number }>;
    const id = `sample-${o.id.slice(0, 4)}-${i}`;
    const lastDays = [0.5, 1.2, 4, 0.2, 13, 2.5, 7][i];
    return {
      id,
      name,
      exam: i % 3 === 2 ? "TCF_CANADA" : "TEF_CANADA",
      exam_date: new Date(now + [21, 45, 70, 34, 18, 90, 60][i] * 864e5).toISOString().slice(0, 10),
      target: 7,
      levels,
      readiness: clientReadiness(levels, 7),
      last_active: new Date(now - lastDays * 864e5).toISOString(),
      minutes_7d: Math.round([140, 95, 30, 210, 0, 60, 15][i]),
      samples: [{ id: `${id}-w`, skill: "writing", excerpt: "Je pense que le télétravail est une bonne solution pour beaucoup d’employés, car il permet…", nclc: levels.writing.mean, at: new Date(now - (lastDays + 1) * 864e5).toISOString() }],
      scope: scopes[id] ?? (i === 4 ? { levels: true, readiness: false, activity: true, samples: false } : DEFAULT_SCOPE),
      joined_at: new Date(now - (40 + i * 6) * 864e5).toISOString(),
      sample: true,
    };
  });
}

/** The learner in this browser, if they joined the org through an invite. */
function selfClient(o: Org): ClientSnapshot | null {
  const m = read<OrgMembership>(K.membership);
  const uid = me();
  if (!m || m.org_id !== o.id || !uid) return null;
  const p = read<Profile>(K.profile);
  const g = read<Goal>(K.goal);
  const lv = read<Partial<Record<Skill, LevelEstimate>>>(K.levels) ?? {};
  const levels = Object.fromEntries(SKILLS.filter((s) => lv[s]).map((s) => [s, { mean: lv[s]!.nclc_mean, sd: lv[s]!.nclc_sd }])) as Partial<Record<Skill, { mean: number; sd: number }>>;
  const ledger = read<Record<string, { day: string; effort_minutes: number }>>(K.ledger) ?? {};
  const days = Object.values(ledger).filter((d) => d.effort_minutes > 0).map((d) => d.day).sort();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const target = g ? Math.min(...SKILLS.map((s) => g.target_nclc[s])) : 7;
  const att = (read<Attempt[]>(K.attempts) ?? []).filter((a) => a.user_id === uid && a.skill === "writing" && a.result);
  return {
    id: uid,
    name: p?.display_name ?? "You",
    exam: g?.exam === "TCF_CANADA" ? "TCF_CANADA" : "TEF_CANADA",
    exam_date: g?.exam_date ?? null,
    target,
    levels: Object.keys(levels).length ? levels : null,
    readiness: clientReadiness(levels, target),
    last_active: days.length ? `${days[days.length - 1]}T12:00:00.000Z` : null,
    minutes_7d: Math.round(Object.values(ledger).filter((d) => d.day >= weekAgo).reduce((s, d) => s + d.effort_minutes, 0)),
    samples: att.slice(0, 3).map((a) => ({ id: a.id, skill: "writing" as const, excerpt: a.response_text.slice(0, 140) + (a.response_text.length > 140 ? "…" : ""), nclc: a.result!.overall, at: a.created_at })),
    scope: m.scope,
    joined_at: m.joined_at,
    sample: false,
  };
}
function clients(o: Org) {
  const self = selfClient(o);
  return [...(self ? [self] : []), ...sampleClients(o)].map(redact);
}

export const b2bMock: Pick<
  DataSource,
  "getOrg" | "createOrg" | "updateOrg" | "listClients" | "getClient" | "setSampleClientScope" | "listInvites" | "createInvite" | "revokeInvite" | "getInvite" | "acceptInvite" | "getMembership" | "updateMembershipScope" | "leaveOrg" | "listInvoices"
> = {
  async getOrg() {
    await wait(80);
    const o = org();
    return o && o.owner_id === me() ? o : null;
  },
  async createOrg(input) {
    await wait(300);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    if (!input.name.trim() || input.seats < 1 || input.seats > 500) throw new Error("VALIDATION");
    const o: Org = { id: uuid(), owner_id: uid, name: input.name.trim(), kind: input.kind, seats: Math.round(input.seats), seat_price_cents: SEAT_PRICE_CENTS, brand_color: "#14213d", logo_data_url: null, created_at: new Date().toISOString() };
    write(K.org, o);
    return o;
  },
  async updateOrg(patch) {
    await wait(200);
    const o = org();
    if (!o || o.owner_id !== me()) throw new Error("FORBIDDEN");
    if (patch.brand_color != null && !isHex(patch.brand_color)) throw new Error("VALIDATION");
    if (patch.logo_data_url && patch.logo_data_url.length > 400_000) throw new Error("TOO_LARGE");
    if (patch.seats != null && (patch.seats < clients(o).length || patch.seats > 500)) throw new Error("SEATS");
    const next = { ...o, ...patch, name: patch.name?.trim() || o.name };
    write(K.org, next);
    // members see the new white-label too
    const m = read<OrgMembership>(K.membership);
    if (m && m.org_id === o.id) write(K.membership, { ...m, org_name: next.name, brand_color: next.brand_color, logo_data_url: next.logo_data_url });
    return next;
  },
  async listClients() {
    await wait(150);
    const o = org();
    if (!o || o.owner_id !== me()) throw new Error("FORBIDDEN");
    return clients(o);
  },
  async getClient(id) {
    await wait(100);
    const o = org();
    if (!o || o.owner_id !== me()) throw new Error("FORBIDDEN");
    return clients(o).find((c) => c.id === id) ?? null;
  },
  async setSampleClientScope(id, scope) {
    // preview helper so staff can see how consent changes the consultant view
    write(K.clientScopes, { ...(read<Record<string, ShareScope>>(K.clientScopes) ?? {}), [id]: scope });
  },
  async listInvites() {
    await wait(80);
    const o = org();
    return o ? invites().filter((i) => i.org_id === o.id) : [];
  },
  async createInvite(email) {
    await wait(250);
    const o = org();
    if (!o || o.owner_id !== me()) throw new Error("FORBIDDEN");
    if (!validEmail(email)) throw new Error("VALIDATION");
    const pending = invites().filter((i) => i.org_id === o.id && i.status === "pending");
    if (pending.some((i) => i.email.toLowerCase() === email.trim().toLowerCase())) throw new Error("DUPLICATE");
    if (seatUsage(o.seats, clients(o).length, pending.length).full) throw new Error("SEATS_FULL");
    const inv: OrgInvite = { id: uuid(), org_id: o.id, email: email.trim(), token: inviteToken(), status: "pending", created_at: new Date().toISOString(), accepted_at: null };
    write(K.invites, [inv, ...invites()]);
    return inv;
  },
  async revokeInvite(id) {
    await wait(150);
    write(
      K.invites,
      invites().map((i) => (i.id === id && i.status === "pending" ? { ...i, status: "revoked" as const } : i)),
    );
  },
  async getInvite(token) {
    await wait(120);
    const inv = invites().find((i) => i.token === token);
    const o = org();
    if (!inv || !o || inv.org_id !== o.id) return null;
    return { invite: inv, org: { name: o.name, brand_color: o.brand_color, logo_data_url: o.logo_data_url, kind: o.kind } };
  },
  async acceptInvite(token, scope) {
    await wait(400);
    const uid = me();
    if (!uid) throw new Error("UNAUTHENTICATED");
    const list = invites();
    const i = list.findIndex((x) => x.token === token);
    const o = org();
    if (i < 0 || !o || list[i].status !== "pending") throw new Error("INVALID_INVITE");
    list[i] = { ...list[i], status: "accepted", accepted_at: new Date().toISOString() };
    write(K.invites, list);
    const m: OrgMembership = { org_id: o.id, org_name: o.name, brand_color: o.brand_color, logo_data_url: o.logo_data_url, scope, joined_at: new Date().toISOString() };
    write(K.membership, m);
    return m;
  },
  async getMembership() {
    await wait(60);
    return read<OrgMembership>(K.membership);
  },
  async updateMembershipScope(scope) {
    await wait(150);
    const m = read<OrgMembership>(K.membership);
    if (!m) throw new Error("NOT_FOUND");
    const next = { ...m, scope };
    write(K.membership, next);
    return next;
  },
  async leaveOrg() {
    await wait(200);
    try {
      localStorage.removeItem(K.membership);
    } catch {}
  },
  async listInvoices() {
    await wait(120);
    const o = org();
    if (!o || o.owner_id !== me()) throw new Error("FORBIDDEN");
    // one invoice per month since the org was created (seats are billed in advance)
    const out: Invoice[] = [];
    const start = new Date(o.created_at);
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const now = new Date();
    while (d <= now) {
      const month = d.toISOString().slice(0, 7);
      const inv = invoiceFor(o.seats, o.seat_price_cents, TAX_RATE, month);
      // preview: drafts only — Stripe Billing issues and collects the real invoices
      out.unshift({ id: `inv-${o.id.slice(0, 6)}-${month}`, month, seats: o.seats, lines: inv.lines, subtotal_cents: inv.subtotal_cents, tax_cents: inv.tax_cents, total_cents: inv.total_cents, status: "draft", issued_at: d.toISOString() });
      d.setUTCMonth(d.getUTCMonth() + 1);
    }
    return out;
  },
};
