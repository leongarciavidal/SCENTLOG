"use server";

import { revalidateFragrance } from "@/lib/revalidate";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

import { isValidRating } from "./scale";

export type RateResult = { ok: true } | { ok: false; error: "sessionExpired" | "unknown" };

/**
 * Sets (0.5–5) or removes (null) the signed-in user's rating of a fragrance.
 * The user comes from the session inside the database function (auth.uid()),
 * never from the client; the database also re-checks the scale.
 */
export async function rateFragrance(
  fragranceId: string,
  rating: number | null,
): Promise<RateResult> {
  if (!z.uuid().safeParse(fragranceId).success) return { ok: false, error: "unknown" };
  if (rating !== null && !isValidRating(rating)) return { ok: false, error: "unknown" };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return { ok: false, error: "sessionExpired" };

  const { error } = await supabase.rpc("rate_fragrance", {
    p_fragrance_id: fragranceId,
    // The database function accepts NULL to remove the rating.
    p_rating: rating as number,
  });
  if (error) {
    console.error("[ratings]", error.code, error.message);
    return { ok: false, error: "unknown" };
  }
  await revalidateFragrance(fragranceId);
  return { ok: true };
}
