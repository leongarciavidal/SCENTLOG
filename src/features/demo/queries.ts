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
