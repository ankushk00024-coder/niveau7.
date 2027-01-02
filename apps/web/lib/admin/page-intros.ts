/**
 * Plain-English intro shown at the top of every admin page: what the page is for, what you see on it and what you can do.
 * Written for a non-technical team member. Keep each one short (a sentence or two, then up to four points).
 */
export type PageIntro = { title: string; about: string; points: string[] };

export const PAGE_INTROS: Record<string, PageIntro> = {
  "/admin": {
    title: "Overview",
    about: "The health of Parlé 7 at a glance: how many people signed up, who is active, what they practise and how much money comes in.",
    points: ["New sign-ups, daily and weekly active learners", "Practice time and the most used features", "Paying learners, revenue, and actual revenue after the referral bonus to creators", "Click any number to open the detailed page behind it"],
  },
  "/admin/users": {
    title: "Users",
    about: "Every account on Parlé 7. Search by name or e-mail, filter by plan or status, and open a person to see their full profile.",
    points: ["See each learner's plan, level, streak and last activity", "Open a profile to view progress, payments, sessions and history", "Give free access to everything, suspend, reactivate or delete an account (every action is recorded in the audit log)"],
  },
  "/admin/learning": {
    title: "Learning analytics",
    about: "How learners actually use the app: time spent, which skills they practise and how their scores move over time.",
    points: ["Hours learned and active learners per day, week and month", "Most popular features by time spent", "Streaks: how many learners practise every day"],
  },
  "/admin/exams": {
    title: "Examinations",
    about: "Which exam learners are preparing for (TEF Canada or TCF Canada), when they plan to take it, and how ready they are.",
    points: ["Learners by exam and by exam month", "Practice exams taken and their results", "Who is close to their target level"],
  },
  "/admin/beginners": {
    title: "French from zero",
    about: "Progress of learners who started the free beginner course, lesson by lesson.",
    points: ["Lessons and units completed by each learner", "Accuracy, final test result and next lesson", "Who has stopped, so the team can encourage them"],
  },
  "/admin/ratings": {
    title: "Reviews & suggestions",
    about: "Star ratings and written suggestions that learners send from inside the app.",
    points: ["Average rating and how it changes", "Every suggestion with the learner's name and e-mail", "Use it to decide what to improve next"],
  },
  "/admin/product": {
    title: "Product & plans",
    about: "How the Free, Premium and Pro plans are being used, and the monthly revenue each plan brings in.",
    points: ["Number of learners on each plan and monthly revenue", "Free learners using their 5 free minutes a day", "Use of vocabulary, full mock tests, PDF packs and AI today"],
  },
  "/admin/instructors": {
    title: "Instructors",
    about: "The instructor marketplace: the teachers learners can find in the app, their applications, and how each one is doing. Learners, chats, sessions and notes all stay on Parlé 7.",
    points: [
      "Open an instructor to edit their profile, send their welcome video script (Welcome video) and see the video they send back",
      "Approve an application and the teacher sets up their own profile; it then waits for your check: approve it and it goes live, or say what to change",
      "Demos lists every free demo call: confirmed or not, who didn’t show up, and the reminders sent. Updates shows what each teacher changed and asked for",
      "Payments shows what we owe each teacher (send it yourself, then mark it as paid); Waiting for launch shows who tapped Notify me",
    ],
  },
  "/admin/growth": {
    title: "Growth",
    about: "The engagement engine: who uses Parlé 7 a lot, who is likely to pay, and every nudge, pause and message it sent. Free features stay free; only heavy free use gets nudges and a short break.",
    points: [
      "Segments: light, regular, heavy, power (free users using it a lot), dormant (14+ days away) and paying",
      "Potential customers: free learners sorted by a 0–100 score (practice, active days, paid features tried, plans viewed, app installed)",
      "Campaigns you switch on: the New Year price, one reminder of the $11 price, one reminder of an unfinished payment, and one teacher a day. Below them, the $11 price for warm and hot free learners",
      "Automatic e-mails and notifications: install the app, upgrade, come back after inactivity, and why did you cancel (with the answers)",
    ],
  },
  "/admin/squads": {
    title: "Squads",
    about: "Every squad learners created with an invite link: who owns it, who joined, and how much each member practised — the same view members see in the app.",
    points: ["Owner, plan and members for each squad", "Each member's level, minutes today and this week, streak and last activity", "Open a squad to see its full leaderboard"],
  },
  "/admin/clients": {
    title: "Clients",
    about: "The businesses that buy Parlé 7 (B2B). Each client has its own platform and admin panel; here you see their key numbers at a glance and open their full admin panel in one tap.",
    points: [
      "Press + to add a client: name, website and the link to their admin panel",
      "Each client is a tab: users, paying users, active this week and learning progress, with a graph",
      "Numbers update by themselves every 6 hours once a stats link is connected, or you can type them in",
      "\"Open admin panel\" shows everything else in the client's own admin (signed in with the Parlé 7 Google account)",
    ],
  },
  "/admin/creators": {
    title: "Creators",
    about: "Creators who promote Parlé 7. Each one gets a tracking link and a promo code that gives a real discount at checkout (it works in Stripe).",
    points: [
      "Press + to add a creator, choose their code and discount; the link and QR code appear straight away",
      "See clicks, sign-ups, paying learners, revenue and the referral bonus for each creator. People who pay our $11 or New Year price count for no creator",
      "Open a creator to see who joined and what they bought, set their commission and send them their private dashboard link",
      "Pause, resume or end a code at any time (Stripe follows within seconds)",
    ],
  },
  "/admin/voices": {
    title: "Voices",
    about: "The voices learners hear: the speaking characters and the listening clips. Every sentence is recorded once with an AI voice and shared by all learners.",
    points: ["Hear each speaking character and see how many sentences are recorded", "Listen to any listening clip", "Record missing listening clips now with one button", "Missing clips are also recorded automatically every 15 minutes"],
  },
  "/admin/subscriptions": {
    title: "Subscriptions",
    about: "Every paid subscription from Stripe: who pays, which plan and for how long (1, 3, 6 or 12 months), how much they have paid so far and when it renews.",
    points: ["Plan and term of each subscriber, with the money received so far", "Monthly revenue (a 6-month payment counts as one sixth each month)", "Active, late-payment and cancelled subscriptions", "Free (complimentary) access given by the team"],
  },
  "/admin/money": {
    title: "Money",
    about: "What Parlé 7 earns, what it spends and what is left over, month by month, with a budget for each sector.",
    points: [
      "Plan payments, teachers’ fees, creators’ bonuses and card fees fill in by themselves",
      "Add your other costs and income: one time, every month or every year",
      "Set a monthly budget per sector and see when one goes over",
      "The pencil changes any line, also an automatic one. No money moves from here",
    ],
  },
  "/admin/refunds": {
    title: "Refunds",
    about: "Send money back to a learner through Stripe, all of a payment or part of it, and see every refund made so far. Only super admins see this page.",
    points: ["Find the person by name or e-mail, choose the payment and type the amount", "The money goes back to the card or account they paid with; banks take up to 5–10 business days to show it", "The learner gets an e-mail by itself, and revenue goes down here and in Stripe", "Refunding the whole latest payment also ends their plan, so they aren't charged again"],
  },
  "/admin/premium": {
    title: "Premium access",
    about: "Give a learner free access to everything (for example a partner, a tester or a support case), or remove access you gave before. Free access opens every Premium and Pro feature, including full mock tests and PDF packs.",
    points: ["Find the account by e-mail", "Choose how long it lasts", "Free access never touches Stripe and every change is recorded in the audit log"],
  },
  "/admin/notifications": {
    title: "Notifications",
    about: "Alerts for the team: new payments, refunds, reviews, support messages and anything that needs attention.",
    points: ["Opening this page marks everything as read", "Click a notification to go to the related page"],
  },
  "/admin/administrators": {
    title: "Administrators",
    about: "The team members who can open this admin panel and what each of them is allowed to do.",
    points: ["Roles: super admin, admin and support", "Change someone's role or remove their access", "Only a super admin can add or remove other admins"],
  },
  "/admin/audit": {
    title: "Audit logs",
    about: "A permanent record of every action taken in the admin panel: who did what, to which account and when. Nothing here can be edited or deleted.",
    points: ["Filter by admin, action or date", "Check what happened to a specific account", "Export the list as a CSV file"],
  },
  "/admin/settings": {
    title: "Settings",
    about: "General settings for the admin panel and which alerts the team receives.",
    points: ["Choose the notifications you want to receive (applies to your account only)", "See the platform rules: plan prices, free daily use and limits"],
  },
  "/admin/profile": {
    title: "Your admin profile",
    about: "Your own admin account: your name, photo, role and the permissions that role gives you.",
    points: ["Update your name and photo", "See exactly what you are allowed to do in the admin panel"],
  },
  "/admin/ops": {
    title: "AI & jobs",
    about: "A technical health check of the AI services and background jobs that power the app (scoring, voices, reminders, e-mails).",
    points: ["How many AI requests were made and what they cost", "How fast the AI answers and how often it fails", "Recent background jobs; useful when something in the app seems slow or broken"],
  },
  "/admin/agent-runs": {
    title: "Agent runs",
    about: "A log of each time the AI did a task, such as scoring a piece of writing or giving speaking feedback.",
    points: ["Which AI task ran, when, how long it took and whether it worked", "Open a run to see its details", "Use it to investigate a wrong or missing score"],
  },
  "/admin/queues": {
    title: "Queues",
    about: "Work waiting to be done in the background, such as scoring, e-mails and reminders. Tasks that failed several times are parked here.",
    points: ["How many tasks are waiting in each queue", "Failed tasks and the error message", "Retry a failed task with one click"],
  },
  "/admin/draws": {
    title: "Express Entry draws",
    about: "The list of Canada's Express Entry draws (date, type and minimum CRS score). The CRS calculator and the draw-day messages use this list.",
    points: ["Add a new draw when the government announces one", "Edit or remove a draw", "Learners see the latest cut-off scores in the app"],
  },
  "/admin/content": {
    title: "Content",
    about: "Writing and speaking tasks that learners practise with. New tasks written by AI wait here until a team member checks them.",
    points: ["Review, edit and approve new tasks", "Retire tasks that are no longer good", "Only approved tasks are shown to learners"],
  },
  "/admin/items": {
    title: "Reading & listening bank",
    about: "All reading and listening questions (texts, recordings and multiple-choice questions) with their difficulty level.",
    points: ["Check new questions before they go live", "Upload a real human recording for a listening clip", "See how hard each question really is, based on learners' answers"],
  },
  "/admin/pdfs": {
    title: "PDF packs",
    about: "Downloadable PDF question packs for Pro learners. Upload a file, describe it and publish it.",
    points: ["Upload and publish packs", "Hide or delete a pack", "See how often each pack is opened"],
  },
  "/admin/gold": {
    title: "Gold set",
    about: "Writing and speaking samples marked by real certified examiners. They are the reference used to check that the AI scores fairly.",
    points: ["Add samples and assign them to examiners", "Compare the two examiners' marks and settle disagreements", "These marks feed the accuracy checks (Evals)"],
  },
  "/admin/rubrics": {
    title: "Rubrics",
    about: "The marking criteria for writing and speaking (for example task completion, grammar, vocabulary), as used by TEF and TCF examiners.",
    points: ["View and edit the criteria and level descriptions", "The AI uses these rubrics when it scores learners"],
  },
  "/admin/evals": {
    title: "Evals",
    about: "Accuracy checks for AI scoring: how close the AI's scores are to the real examiners' marks in the gold set.",
    points: ["Agreement with examiners and average difference", "Fairness by first language", "Run a new check after changing a rubric or model"],
  },
  "/admin/speaking": {
    title: "Speaking",
    about: "Settings and health of speaking practice with the AI examiner: voices, examiner characters and response speed.",
    points: ["How fast the examiner answers", "Available voices and accents", "Recent speaking sessions"],
  },
  "/admin/community": {
    title: "Community & motivation",
    about: "Study groups (squads) and the reminder messages that encourage learners to practise.",
    points: ["Reminder messages sent and how many were opened", "Which message styles work best (the app learns this by itself)", "Reported messages waiting for moderation"],
  },
  "/admin/story": {
    title: "Story · Canada Life",
    about: "The story-based course where learners follow characters through life in Canada, with exam tasks built into each episode.",
    points: ["Edit episodes, scenes and their exam tasks", "Check an episode for mistakes before it goes live", "Choose which episodes learners can open"],
  },
  "/admin/l1": {
    title: "L1 Coach",
    about: "Short tips written in the learner's first language (Hindi, Punjabi, Tagalog, Arabic and more) that explain common French mistakes.",
    points: ["Read and correct each tip", "Approve a tip once a native speaker has checked it", "Unapproved tips are labelled as drafts in the app"],
  },
  "/admin/flags": {
    title: "Feature flags",
    about: "On/off switches to turn features on or off, or show them to only some learners, without releasing a new version.",
    points: ["Turn a feature on or off", "Test a new feature with a share of learners first"],
  },
  "/admin/certificates": {
    title: "Certificates",
    about: "Official TEF or TCF results that learners upload. The team checks them before they are counted.",
    points: ["Verify or reject an uploaded certificate", "Send the reward the learner chose", "Verified results improve how accurately we predict scores"],
  },
  "/admin/models": {
    title: "Models · Calibrators",
    about: "The settings that turn raw AI scores into predicted exam scores. A new version goes live only after it passes the accuracy checks.",
    points: ["Compare the current version with a new one", "See why a version is not ready yet", "Make a version live when every check passes"],
  },
  "/admin/reviews": {
    title: "Human reviews",
    about: "Paid reviews where a real examiner marks a learner's writing or speaking.",
    points: ["Bookings and their status", "Assign an examiner", "Compare the examiner's mark with the AI's score"],
  },
  "/admin/arena": {
    title: "Arena",
    about: "Examiner Duels and exam topics: learners answer the same task, and the AI and other learners vote on the better answer.",
    points: ["Duels, leagues and seasons", "Moderate answers and votes", "Exam topics that learners report seeing in their exam"],
  },
  "/admin/feedback": {
    title: "Support inbox",
    about: "Messages and bug reports that learners send from the app.",
    points: ["Read and reply to messages", "Mark a message as solved", "See which page the learner was on"],
  },
  "/admin/launch": {
    title: "Launch",
    about: "The checklist of everything needed before and after launch (payments, privacy, security, app stores).",
    points: ["What is done and what is still blocked", "Who needs to act on each item"],
  },
  "/admin/backend": {
    title: "Backend",
    about: "A technical view of the database and the services behind the app.",
    points: ["Whether the database, sign-in, AI and e-mail are working", "Number of tables, files and security rules", "Setup guides, for example Google sign-in"],
  },
};

/** The intro for a path: the exact page, or the closest parent page (e.g. a user's profile uses "Users"). */
export function introFor(path: string): PageIntro | null {
  const clean = path.replace(/\/+$/, "") || "/admin";
  if (PAGE_INTROS[clean]) return PAGE_INTROS[clean];
  const parents = Object.keys(PAGE_INTROS)
    .filter((k) => k !== "/admin" && clean.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length);
  return parents.length ? PAGE_INTROS[parents[0]] : null;
}
