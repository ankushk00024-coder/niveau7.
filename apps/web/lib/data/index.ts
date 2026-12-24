import { mockSource } from "./mock";
import { supabaseSource } from "./supabase";
import { supabaseEnabled } from "@/lib/supabase/client";
import type { DataSource } from "./source";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { demoSource } from "@/lib/instructors/demo/source";
import { setRemoteEntitlement } from "./mock-plan";

/**
 * Single switch point. With NEXT_PUBLIC_SUPABASE_URL + a publishable key set, auth and core data
 * run on Supabase (lib/data/supabase.ts); otherwise everything runs on the in-browser mock.
 * NEXT_PUBLIC_DATA_SOURCE=mock forces the mock (local demos, tests).
 */
export const data: DataSource = INSTRUCTOR_DEMO ? demoSource : supabaseEnabled && process.env.NEXT_PUBLIC_DATA_SOURCE !== "mock" ? supabaseSource : mockSource;
export const backendMode: "supabase" | "mock" = data === mockSource || INSTRUCTOR_DEMO ? "mock" : "supabase";
// With a real backend, paid access comes only from the server (never from the local preview record).
if (backendMode === "supabase") setRemoteEntitlement(null);
export type { DataSource, Session, AgentRunFilter, BackendStatus } from "./source";
