/**
 * Admin Control Center API over Supabase. Every call runs as the signed-in staff member (their JWT); the database
 * functions check the role/permission, validate input and write the audit log. Two operations also need the server's
 * secret key and go through /api/admin/* (which re-checks the permission first): syncing a Supabase Auth ban with a
 * suspension, and permanently deleting an account.
 */
import { supabase } from "@/lib/supabase/client";
import type { AdminApi, AdminInstructorMoney } from "@/lib/admin/types";
import { adminInfoOf, withTotals, type RawState } from "@/lib/instructors/account";
import { shrink } from "@/lib/instructors/image";
import { portrait } from "@/lib/instructors/portrait";
import { totals } from "@/lib/instructors/money";

/** Database error → stable code the UI can translate (e.g. "forbidden", "user_not_found", "active_subscription"). */
function code(e: { message?: string; code?: string } | null | undefined): string {
  const m = (e?.message ?? "").toLowerCase();
  for (const k of ["unsigned", "incomplete", "held", "email_taken", "amount_changed", "no_payout_details", "bad_state", "forbidden_target", "forbidden", "not signed in", "user_not_found", "reason_required", "invalid_duration", "lifetime_super_admin_only",
    "invalid_start", "invalid_end", "not_on_yourself", "not_complimentary", "already_inactive", "not_blocked", "confirmation_mismatch",
    "active_subscription", "last_super_admin", "rate_limited", "validation", "name_required", "bad_slug", "slug_taken", "bad_code", "code_taken",
    "bad_discount", "bad_duration", "bad_dates", "locked", "not_found", "no_email", "bad_email", "bad_commission", "bad_admin_url", "bad_website", "bad_stats_url", "bad_key", "bad_numbers", "no_stats_link", "incomplete"]) if (m.includes(k)) return k.replace("not signed in", "unauthenticated");
  if (e?.code === "42501") return "forbidden";
  return "admin_failed";
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(code(error));
  return data as T;
}

async function server<T>(path: string, body: unknown): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("unauthenticated");
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || `http_${r.status}`);
  return j;
}

/** Keep Supabase Auth's ban in step with the suspension table (new sign-ins blocked while suspended). */
async function syncBan(userId: string): Promise<boolean> {
  try {
    await server<{ ok: boolean }>("/api/admin/account", { action: "sync_ban", user_id: userId });
    return true;
  } catch {
    return false;
  }
}

export const supabaseAdmin: AdminApi = {
  me: () => rpc("admin_me"),
  overview: (from, to, tz) => rpc("admin_overview", { p_from: from, p_to: to, p_tz: tz }),
  learning: (from, to, tz) => rpc("admin_learning", { p_from: from, p_to: to, p_tz: tz }),
  exams: (from, to, tz) => rpc("admin_exams", { p_from: from, p_to: to, p_tz: tz }),
  users: (q) =>
    rpc("admin_users", { p_q: q.search ?? null, p_filter: q.filter ?? "all", p_sort: q.sort ?? "created", p_dir: q.dir ?? "desc", p_limit: q.limit ?? 25, p_offset: q.offset ?? 0 }),
  findUser: (q) => rpc("admin_find_user", { p_q: q }),
  userDetail: (id) => rpc("admin_user_detail", { p_user: id }),
  userDevices: (id) => rpc("admin_user_devices", { p_user: id }),
  growth: (segment, limit) => rpc("admin_growth", { p_segment: segment, p_limit: limit }),
  loyalty: () => rpc("admin_loyalty"),
  campaigns: () => rpc("admin_campaigns"),
  campaignsSet: async (p) => {
    await rpc("admin_campaigns_set", { p_new_year: p.new_year ?? null, p_remind: p.remind ?? null, p_teachers: p.teachers ?? null, p_teacher_emails: p.teacher_emails ?? null, ...(p.checkout == null ? {} : { p_checkout: p.checkout }) });
  },
  sorryGifts: () => rpc("admin_sorry_list"),
  sorryGive: (user) => server("/api/admin/sorry", { user }),
  loyaltySet: async (enabled, address) => {
    await rpc("admin_loyalty_set", { p_enabled: enabled, p_address: address });
  },
  userEngagement: (id) => rpc("admin_user_engagement", { p_user: id }),
  cancellations: () => rpc("admin_cancellations", {}),
  instructors: () => rpc("admin_instructors", {}),
  teacherWaitlist: () => rpc("admin_teacher_waitlist"),
  instructor: (id) => rpc("admin_instructor", { p_id: id }),
  instructorSave: (p) => rpc("admin_instructor_save", { p }),
  instructorStatus: async (id, status) => {
    await rpc("admin_instructor_status", { p_id: id, p_status: status });
  },
  instructorUpload: async (kind, file) => {
    if (kind !== "resume") file = new File([await (await fetch(kind === "photo" ? (await portrait(file)).image : await shrink(file, false))).blob()], "picture.jpg", { type: "image/jpeg" });
    const pic = kind !== "resume";
    const okType = pic ? ["image/jpeg", "image/png", "image/webp"].includes(file.type) : file.type === "application/pdf";
    if (!okType) throw new Error("bad_file");
    if (file.size > (pic ? 5 : 10) * 1024 * 1024) throw new Error("too_big");
    const ext = pic ? (file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg") : "pdf";
    const path = `${pic ? "photos" : "resumes"}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase().storage.from(pic ? "instructor-media" : "instructor-files").upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw new Error(code(error) === "admin_failed" ? "upload_failed" : code(error));
    return path;
  },
  instructorResumeUrl: async (path) => {
    const { data, error } = await supabase().storage.from("instructor-files").createSignedUrl(path, 300, { download: false });
    if (error || !data?.signedUrl) throw new Error("not_found");
    return data.signedUrl;
  },
  instructorPortalSend: (id, email) => server<{ sent_to: string }>("/api/admin/instructors", { action: "portal_send", instructor_id: id, email }),
  instructorPortalLink: (id) => server<{ link: string }>("/api/admin/instructors", { action: "portal_link", instructor_id: id }),
  instructorPortalRevoke: async (id) => {
    await server("/api/admin/instructors", { action: "portal_revoke", instructor_id: id });
  },
  instructorFlagReviewed: async (messageId) => {
    await rpc("admin_instructor_flag_review", { p_message: messageId });
  },
  instructorReviewHide: async (instructorId, learnerId, hidden) => {
    await rpc("admin_instructor_review_hide", { p_instructor: instructorId, p_learner: learnerId, p_hidden: hidden });
  },
  instructorApplications: (status) => rpc("admin_instructor_applications", { p_status: status }),
  instructorDecide: (applicationId, status, reason, notify) =>
    server<{ emailed: boolean }>("/api/admin/instructors", { action: "decide", application_id: applicationId, status, reason, notify }),
  instructorFromApplication: (applicationId) => server<{ id: string }>("/api/admin/instructors", { action: "from_application", application_id: applicationId }),
  instructorMoney: {
    load: async () => {
      type Raw = Omit<AdminInstructorMoney, "totals" | "next_payout" | "instructors"> & { instructors: Omit<AdminInstructorMoney["instructors"][number], "totals">[] };
      const m = await rpc<Raw>("admin_instructor_money");
      return { ...withTotals(m), instructors: m.instructors.map((i) => ({ ...i, totals: totals(m.rows.filter((r) => r.instructor_id === i.id)) })) };
    },
    setCommission: async (pct) => void (await rpc("admin_instructor_commission", { p_pct: Math.round(pct) })),
    settle: async (id, how) => void (await server("/api/admin/instructors", { action: "settle", session_id: id, how })),
    payOut: async (id, reference, amount) => void (await server("/api/admin/instructors", { action: "payout", instructor_id: id, reference, amount })),
    setOpen: async (on) => void (await rpc("admin_instructor_payments", { p_on: on })),
  },
  teachers: {
    info: async (id) => adminInfoOf(await rpc<RawState>("admin_teacher_info", { p_id: id })),
    invite: (id) => server("/api/admin/instructors", { action: "invite", instructor_id: id }),
    review: async (id, x) => void (await server("/api/admin/instructors", { action: "review", instructor_id: id, ok: x.ok, text: x.note, seen: x.seen })),
    setFounder: async (id, on) => void (await rpc("admin_teacher_founder", { p_id: id, p_on: on })),
    events: () => rpc("admin_teacher_events"),
    markRead: async (ids) => void (await rpc("admin_teacher_read", { p_ids: ids })),
    answer: async (id, text) => void (await server("/api/admin/instructors", { action: "answer", request_id: id, text })),
    demos: () => rpc("admin_demos"),
    demoSet: async (id, outcome) => void (await rpc("admin_demo_set", { p_id: id, p_outcome: outcome })),
    marketing: (id) => rpc("admin_teacher_marketing", { p_id: id }),
    marketingSave: async (id, script) => void (await rpc("admin_teacher_marketing_save", { p_id: id, p_script: script })),
    marketingSend: async (id) => void (await server("/api/admin/instructors", { action: "marketing_send", instructor_id: id })),
    marketingAnswer: async (id, ok, note) => void (await server("/api/admin/instructors", { action: "marketing_answer", instructor_id: id, ok, text: note })),
  },
  squads: () => rpc("admin_squads", {}),
  squad: (id) => rpc("admin_squad", { p_id: id }),
  userActivity: (id, from, to) => rpc("admin_user_activity", { p_user: id, p_from: from ?? null, p_to: to ?? null }),
  subscriptions: (status, limit, offset) => rpc("admin_subscriptions", { p_status: status, p_limit: limit, p_offset: offset }),
  refundPeople: (q) => rpc("admin_refund_people", { p_q: q }),
  refunds: (limit, offset) => rpc("admin_refunds", { p_limit: limit, p_offset: offset }),
  refund: (r) => server("/api/admin/refunds", r),
  audit: (q) =>
    rpc("admin_audit_list", { p_admin: q.adminId ?? null, p_user: q.userId ?? null, p_action: q.action ?? null, p_from: q.from ?? null, p_to: q.to ?? null, p_limit: q.limit ?? 50, p_offset: q.offset ?? 0 }),
  staff: () => rpc("admin_staff_list"),
  grantPremium: (userId, days, startsAt, reason, plan = "premium") => rpc("admin_grant_premium", { p_user: userId, p_days: days, p_starts_at: startsAt, p_reason: reason, p_plan: plan }),
  revokeGrant: async (grantId, reason) => {
    await rpc("admin_revoke_grant", { p_grant: grantId, p_reason: reason });
  },
  suspend: async (userId, kind, reason, notes, startsAt, endsAt) => {
    const r = await rpc<{ id: string }>("admin_suspend", { p_user: userId, p_kind: kind, p_reason: reason, p_notes: notes, p_starts_at: startsAt, p_ends_at: endsAt });
    return { id: r.id, ban_synced: await syncBan(userId) };
  },
  lift: async (userId, reason) => {
    await rpc("admin_lift", { p_user: userId, p_reason: reason });
    return { ban_synced: await syncBan(userId) };
  },
  testPush: (userId) => server("/api/admin/account", { action: "test_push", user_id: userId }),
  deleteAccount: (userId, confirmEmail, reason) => server("/api/admin/account", { action: "delete", user_id: userId, confirm_email: confirmEmail, reason }),
  setRole: async (userId, role, reason) => {
    await rpc("admin_set_staff_role", { p_user: userId, p_role: role, p_reason: reason });
  },
  notifications: (limit) => rpc("admin_notifications_list", { p_limit: limit }),
  markNotificationsRead: async (ids) => {
    await rpc("admin_notifications_read", { p_ids: ids });
  },
  setNotificationPrefs: async (kinds) => {
    await rpc("admin_notification_prefs_set", { p_kinds: kinds });
  },
  product: (tz) => rpc("admin_product", { p_tz: tz }),
  reviews: (rating, limit, offset) => rpc("admin_reviews", { p_rating: rating, p_limit: limit, p_offset: offset }),
  beginners: (filter, search, limit, offset) => rpc("admin_beginners", { p_filter: filter, p_search: search, p_limit: limit, p_offset: offset }),
  creators: () => rpc("admin_creators_list"),
  netRevenue: (from, to, tz) => rpc("admin_net_revenue", { p_from: from, p_to: to, p_tz: tz }),
  money: (month) => rpc("admin_money", { p_month: month }),
  moneySave: (line) => rpc("admin_money_save", { p: line }),
  moneyDelete: (id, from) => rpc("admin_money_delete", { p_id: id, p_from: from }),
  moneyFix: (month, key, cents, note) => rpc("admin_money_fix", { p_month: month, p_key: key, p_cents: cents, p_note: note }),
  moneyBudget: (month, budgets) => rpc("admin_money_budget", { p_month: month, p_budgets: budgets }),
  moneyCreatorPaid: (id, cents, on, note) => rpc("admin_money_creator_paid", { p_creator: id, p_cents: cents, p_on: on, p_note: note }),
  moneyCreatorUnpaid: (id) => rpc("admin_money_creator_unpaid", { p_id: id }),
  creator: (id) => rpc("admin_creator_detail", { p_id: id }),
  createCreator: (creator, code) => server<{ creator_id: string }>("/api/admin/referrals", { action: "create", creator, code }),
  saveCreator: async (creator) => {
    await rpc("admin_creator_save", { p: creator });
  },
  addCode: async (code) => {
    await server("/api/admin/referrals", { action: "add_code", code });
  },
  setCodeStatus: async (codeId, status) => {
    await server("/api/admin/referrals", { action: "status", code_id: codeId, status });
  },
  portalSend: (creatorId, email, commission) => server<{ sent_to: string }>("/api/admin/referrals", { action: "portal_send", creator_id: creatorId, email, commission }),
  portalLink: (creatorId) => server<{ link: string }>("/api/admin/referrals", { action: "portal_link", creator_id: creatorId }),
  portalRevoke: async (creatorId) => {
    await server("/api/admin/referrals", { action: "portal_revoke", creator_id: creatorId });
  },
  clients: () => rpc("admin_clients_list"),
  client: (id) => rpc("admin_client_detail", { p_id: id }),
  saveClient: async (fields) => ({ id: await rpc<string>("admin_client_save", { p: fields }) }),
  clientNumbers: async (id, users, paying, active7d, note) => {
    await rpc("admin_client_manual_snapshot", { p_id: id, p_users: users, p_paying: paying, p_active_7d: active7d, p_note: note });
  },
  refreshClient: (id) => server<{ ok: boolean; error_text?: string }>("/api/admin/clients", { action: "refresh", client_id: id }),
};
