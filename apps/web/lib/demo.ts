/**
 * Instructor test site (branch `instructors-test`): the real instructor screens on sample data kept in the visitor's own
 * browser. next.config sets the flag only for that branch or a local run, never for the production site; with it on, Supabase
 * is switched off (lib/supabase/client.ts) and every /api address is closed (next.config rewrites), so nothing real is touched.
 */
export const INSTRUCTOR_DEMO = process.env.NEXT_PUBLIC_INSTRUCTOR_DEMO === "1";
