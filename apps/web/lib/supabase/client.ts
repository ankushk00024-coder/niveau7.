import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { INSTRUCTOR_DEMO } from "@/lib/demo";

/**
 * Browser Supabase client. Only the PUBLIC project URL + publishable key live here —
 * every table is protected by row-level security. Never put a service key in client code.
 */
export const SUPABASE_URL = INSTRUCTOR_DEMO ? "" : (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
export const SUPABASE_KEY = INSTRUCTOR_DEMO ? "" : (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "");
export const supabaseEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!supabaseEnabled) throw new Error("SUPABASE_NOT_CONFIGURED");
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}

/** Project ref, e.g. "hzlwwryahcwkvwvbqbba" — shown in the backend portal. */
export const projectRef = () => SUPABASE_URL.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? null;
