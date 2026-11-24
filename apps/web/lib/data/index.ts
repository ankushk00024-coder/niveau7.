import { mockSource } from "./mock";
import type { DataSource } from "./source";

/**
 * Single switch point. TODO(supabase): when NEXT_PUBLIC_DATA_SOURCE=supabase,
 * return a Supabase-backed implementation of DataSource (lib/data/supabase.ts).
 */
export const data: DataSource = mockSource;
export type { DataSource, Session, AgentRunFilter } from "./source";
