/** Data source of the instructor test site: the browser preview, signed in as a sample person, with the sample marketplace. */
import type { AdminApi, AdminPerm } from "@/lib/admin/types";
import type { DataSource, Session } from "@/lib/data/source";
import { mockSource } from "@/lib/data/mock";
import { previewAdmin } from "@/lib/data/admin-preview";
import { read, write } from "@/lib/data/store";
import type { Profile } from "@/lib/types";
import { demoTeachers } from "./account";
import { demoMarketing } from "./marketing";
import { demoAdmin, demoLearner } from "./store";
import { ME } from "./seed";
import { shrink } from "../image";
import { portrait } from "@/lib/instructors/portrait";

const SESSION: Session = { userId: ME, email: "test.learner@example.com" };
const staff = () => typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
const PERMS: AdminPerm[] = ["users.view", "users.manage", "subs.finance"];

const admin: AdminApi = {
  ...previewAdmin,
  me: async () => ({ id: ME, role: "admin", perms: PERMS, blocked: false, email: "team@example.com", name: "Parlé 7 team", avatar: null, created_at: "2026-11-01T00:00:00Z", last_sign_in_at: null, recent: [] }),
  findUser: async () => [],
  instructors: async () => demoAdmin.overview(),
  instructor: async (id) => demoAdmin.one(id),
  instructorSave: async (p) => demoAdmin.save(p),
  instructorStatus: async (id, st) => demoAdmin.status(id, st),
  instructorUpload: async (kind, file) => (kind === "photo" ? (await portrait(file)).image : kind === "gallery" ? shrink(file, false) : `resume:${file.name}`),
  instructorResumeUrl: async () => {
    throw new Error("not_found");
  },
  instructorPortalSend: async (id, email) => (demoAdmin.link(id, email), { sent_to: email }),
  instructorPortalLink: async (id) => demoAdmin.link(id),
  instructorPortalRevoke: async (id) => demoAdmin.revoke(id),
  instructorFlagReviewed: async (m) => demoAdmin.flagReviewed(m),
  instructorReviewHide: async (i, l, h) => demoAdmin.hideReview(i, l, h),
  instructorApplications: async (st) => demoAdmin.applications(st),
  instructorDecide: async (id, st, reason) => demoAdmin.decide(id, st, reason),
  instructorFromApplication: async (id) => demoAdmin.fromApplication(id),
  instructorMoney: {
    load: async () => demoAdmin.money(),
    setCommission: async (pct) => demoAdmin.setCommission(pct),
    settle: async (id, how) => demoAdmin.settle(id, how),
    payOut: async (id, ref) => demoAdmin.payOut(id, ref),
    setOpen: async () => {},
  },
  teachers: {
    info: async (id) => demoTeachers.info(id),
    invite: async (id) => demoTeachers.invite(id),
    review: async (id, x) => demoTeachers.review(id, x),
    setFounder: async (id, on) => demoTeachers.setFounder(id, on),
    events: async () => demoTeachers.events(),
    markRead: async (ids) => demoTeachers.markRead(ids),
    answer: async (id, text) => demoTeachers.answer(id, text),
    demos: async () => demoTeachers.demos(),
    demoSet: async (id, outcome) => demoTeachers.demoSet(id, outcome),
    marketing: async (id) => demoMarketing.load(id),
    marketingSave: async (id, script) => demoMarketing.save(id, script),
    marketingSend: async (id) => demoMarketing.send(id),
    marketingAnswer: async (id, ok, note) => demoMarketing.answer(id, ok, note),
  },
};

export const demoSource: DataSource = {
  ...mockSource,
  admin,
  async getSession() {
    write("n7.mock.session", SESSION);
    const p = read<Profile>("n7.mock.profile");
    if (p?.id !== ME) localStorage.removeItem("n7.mock.profile");
    return SESSION;
  },
  async getMe() {
    const me = await mockSource.getMe();
    return { ...me, profile: { ...me.profile, display_name: staff() ? "Parlé 7 team" : "Test Learner", role: staff() ? "admin" : "learner" } };
  },
  async instructorsList() { return demoLearner.list(); },
  async instructorGet(slug) { return staff() ? demoAdmin.preview(slug) : demoLearner.get(slug); },
  async instructorInterest() { demoLearner.interest(); },
  async instructorConnect(id, body) { return demoLearner.connect(id, body); },
  async learnerThreads() { return demoLearner.threads(); },
  async learnerThread(id, after) { return demoLearner.thread(id, after); },
  async learnerThreadSend(id, body) { return demoLearner.send(id, body); },
  async learnerThreadTyping() { return false; },
  async instructorBookDemo(id, at) { return demoLearner.bookDemo(id, at); },
  async instructorBuy(id, service) { return demoLearner.buy(id, service); },
  async instructorOrderStop(id) { demoLearner.stop(id); },
  async instructorReview(id, stars, body) { demoLearner.review(id, stars, body); },
  async instructorSessionAct(id, action, detail) { demoLearner.act(id, action, detail); },
};
