import "server-only";

import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cache } from "react";

import { getSupabaseConfig } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Public, cached client: these checks read only public data (demo flags) and
 * may lag a few minutes behind the database, which is fine for a disclaimer.
 */
function publicClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  return createAnonClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, next: { revalidate: 300 } }),
    },
  });
}

/** Whether any demo account exists (see supabase/demo/). */
export const hasDemoContent = cache(async (): Promise<boolean> => {
  const supabase = publicClient();
  if (!supabase) return false;
  const { data, error } = await supabase.from("profiles").select("id").eq("is_demo", true).limit(1);
  return !error && (data?.length ?? 0) > 0;
});

/**
 * Whether a fragrance's community rating includes ratings from demo accounts.
 * Used to say so next to the score and to keep that score out of structured
 * data for search engines.
 */
export const fragranceHasDemoRatings = cache(async (fragranceId: string): Promise<boolean> => {
  const supabase = publicClient();
  if (!supabase) return false;
  const { data, error } = await supabase
    .from("user_fragrances")
    .select("user_id, profile:profiles!user_fragrances_user_id_fkey!inner ( is_demo )")
    .eq("fragrance_id", fragranceId)
    .not("rating", "is", null)
    .eq("profile.is_demo", true)
    .limit(1);
  return !error && (data?.length ?? 0) > 0;
});
