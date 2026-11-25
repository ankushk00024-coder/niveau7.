import { mockSource } from "./mock";
import { supabaseSource } from "./supabase";
import { supabaseEnabled } from "@/lib/supabase/client";
import type { DataSource } from "./source";

/**
 * Single switch point. With NEXT_PUBLIC_SUPABASE_URL + a publishable key set, auth and core data
 * run on Supabase (lib/data/supabase.ts); otherwise everything runs on the in-browser mock.
 * NEXT_PUBLIC_DATA_SOURCE=mock forces the mock (local demos, tests).
 */
export const data: DataSource = supabaseEnabled && process.env.NEXT_PUBLIC_DATA_SOURCE !== "mock" ? supabaseSource : mockSource;
export const backendMode: "supabase" | "mock" = data === mockSource ? "mock" : "supabase";
export type { DataSource, Session, AgentRunFilter, BackendStatus } from "./source";
