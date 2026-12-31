import type { AdminApi } from "@/lib/admin/types";

/** The browser preview has no other accounts to administer: every admin call says the backend is required. */
const need = async (): Promise<never> => {
  throw new Error("backend_required");
};
export const previewAdmin: AdminApi = {
  me: need, overview: need, learning: need, exams: need, users: need, findUser: need, userDetail: need, userDevices: need, growth: need, cancellations: need, instructors: need, instructor: need, instructorSave: need, instructorStatus: need, instructorUpload: need, instructorResumeUrl: need, instructorPortalSend: need, instructorPortalLink: need, instructorPortalRevoke: need, instructorFlagReviewed: need, instructorReviewHide: need, instructorApplications: need, instructorDecide: need, instructorFromApplication: need, userEngagement: need, squads: need, squad: need, userActivity: need, subscriptions: need,
  audit: need, staff: need, grantPremium: need, revokeGrant: need, suspend: need, lift: need, deleteAccount: need, testPush: need, setRole: need,
  notifications: need, markNotificationsRead: need, setNotificationPrefs: need, reviews: need, beginners: need, product: need,
  creators: need, creator: need, createCreator: need, saveCreator: need, addCode: need, setCodeStatus: need, portalSend: need, portalLink: need, portalRevoke: need,
  netRevenue: need, money: need, moneySave: need, moneyDelete: need, moneyFix: need, moneyBudget: need, moneyCreatorPaid: need, moneyCreatorUnpaid: need, loyalty: need, loyaltySet: need, campaigns: need, campaignsSet: need, sorryGifts: need, sorryGive: need, teacherWaitlist: need,
  refundPeople: need, refunds: need, refund: need,
  clients: need, client: need, saveClient: need, clientNumbers: need, refreshClient: need,
};
