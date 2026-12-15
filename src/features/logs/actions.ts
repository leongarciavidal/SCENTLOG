"use server";

import { refreshAfterChange, revalidateFragrance } from "@/lib/revalidate";
import { z } from "zod";

import { text, toFieldErrors, type FormState } from "@/lib/forms";
import { isRateLimited } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

import { logSchema } from "./schemas";

export type LogField =
  | "worn_on"
  | "rating"
  | "note"
  | "occasion"
  | "tags"
  | "is_private"
  | "worn_at"
  | "weather"
  | "temperature_c"
  | "feelings";

const uuid = z.uuid();

/**
 * Creates (logId = null) or edits a diary log: one wear or try of a
 * fragrance on a given day. RLS limits writes to the user's own logs.
 */
export async function saveLog(
  fragranceId: string,
  logId: string | null,
  _prev: FormState<LogField>,
  formData: FormData,
): Promise<FormState<LogField>> {
  const values = {
    worn_on: text(formData, "worn_on"),
    rating: text(formData, "rating"),
    note: text(formData, "note"),
    occasion: text(formData, "occasion"),
    tags: text(formData, "tags"),
    worn_at: text(formData, "worn_at"),
    weather: text(formData, "weather"),
    temperature_c: text(formData, "temperature_c"),
  };
  const parsed = logSchema.safeParse({
    ...values,
    feelings: formData.getAll("feelings").map(String),
    // Private unless the person chose to share it on their profile.
    is_private: formData.get("share") !== "on",
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  if (!uuid.safeParse(fragranceId).success || (logId && !uuid.safeParse(logId).success)) {
    return { status: "error", formError: "unknown", values };
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { status: "error", formError: "sessionExpired", values };

  const { error } = logId
    ? await supabase.from("diary_logs").update(parsed.data).eq("id", logId).eq("user_id", userId)
    : await supabase
        .from("diary_logs")
        .insert({ ...parsed.data, user_id: userId, fragrance_id: fragranceId });

  if (error) {
    if (isRateLimited(error)) return { status: "error", formError: "rateLimited", values };
    console.error("[log]", error.code, error.message);
    return { status: "error", formError: "unknown", values };
  }

  // A wear can add the fragrance to the diary, whose counts its page shows.
  await revalidateFragrance(fragranceId);
  // A new log starts empty again; an edited one keeps its values.
  return logId
    ? { status: "success", success: "logSaved", values }
    : { status: "success", success: "logSaved" };
}

export async function deleteLog(logId: string): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(logId).success) return { ok: false };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false };
  const { error } = await supabase
    .from("diary_logs")
    .delete()
    .eq("id", logId)
    .eq("user_id", userId);
  if (error) return { ok: false };
  refreshAfterChange();
  return { ok: true };
}

/** Hearts (like = true) or un-hearts a fragrance as the signed-in user. */
export async function setFragranceLike(
  fragranceId: string,
  like: boolean,
): Promise<{ ok: boolean }> {
  if (!uuid.safeParse(fragranceId).success) return { ok: false };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { ok: false };
  const { error } = like
    ? await supabase.from("fragrance_likes").insert({ user_id: userId, fragrance_id: fragranceId })
    : await supabase
        .from("fragrance_likes")
        .delete()
        .eq("user_id", userId)
        .eq("fragrance_id", fragranceId);
  if (error && error.code !== "23505") return { ok: false };
  await revalidateFragrance(fragranceId);
  return { ok: true };
}
