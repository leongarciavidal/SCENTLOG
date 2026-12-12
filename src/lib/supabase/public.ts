import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * A Supabase client with no session: it sees exactly what an anonymous
 * visitor sees. Use it for public data that is safe to cache and share
 * between everyone (aggregates, catalogue facets), never for personal data.
 */
export function createPublicClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  return createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
