"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/**
 * Admin action: one controlled batch of demo ratings for fragrances that have
 * none. The work happens in `admin_demo_fill_ratings`, which checks
 * is_admin() in the database and only ever writes for demo accounts.
 */
export type DemoFillResult =
  { ok: true; added: number } | { ok: false; error: "forbidden" | "invalid" };

export async function fillDemoRatings(fd: FormData): Promise<DemoFillResult> {
  const parsed = z.coerce.number().int().min(1).max(1000).safeParse(fd.get("batch"));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_demo_fill_ratings", { p_batch: parsed.data });
  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "invalid" };
  revalidatePath("/[locale]/admin/demo", "page");
  return { ok: true, added: data ?? 0 };
}
