import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Supabase client with the SECRET (service role) key, bypassing RLS.
 * Server-only: the key is read from SUPABASE_SECRET_KEY (never NEXT_PUBLIC_)
 * and this module cannot be imported from client code ("server-only").
 * Use it only for writes users must not do themselves (e.g. translations).
 * Returns null when the key is not configured.
 */
export function createAdminClient() {
  const config = getSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!config || !secret) return null;
  return createClient<Database>(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
