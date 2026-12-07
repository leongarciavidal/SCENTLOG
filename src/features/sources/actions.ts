"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/**
 * Admin actions for official fragrance sources. Every change goes through the
 * `admin_set_fragrance_source` RPC, which checks is_admin() in the database.
 */
export type SourceActionResult = { ok: true; message?: string } | { ok: false; error: string };

const httpsUrl = z
  .url()
  .refine((u) => u.startsWith("https://"), "https")
  .refine((u) => {
    // Never let the server fetch internal addresses.
    const host = new URL(u).hostname;
    return !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(host);
  }, "host");

const baseSchema = z.object({
  fragranceId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
});

async function rpc(args: {
  p_fragrance_id: string;
  p_action: "set" | "check" | "accept_candidate" | "dismiss_candidate" | "retry";
  p_url?: string;
  p_status?: string;
  p_kind?: string;
  p_note?: string;
  p_http_status?: number;
}): Promise<SourceActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_fragrance_source", args);
  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "invalid" };
  return { ok: true };
}

function refresh(slug: string) {
  revalidatePath("/[locale]/admin/sources", "page");
  revalidatePath(`/[locale]/fragrances/${slug}`, "page");
}

/** Check a link from the server: final URL after redirects and HTTP status. */
async function checkLink(url: string): Promise<{ status: number; finalUrl: string; note: string }> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
      headers: { "user-agent": "ScentlogSourceCheck/1.0 (+https://www.scentlog.app)" },
    });
    await res.body?.cancel();
    const finalUrl = res.url || url;
    const moved = new URL(finalUrl).hostname !== new URL(url).hostname;
    const note =
      res.status === 200
        ? moved
          ? `redirects to ${new URL(finalUrl).hostname}`
          : finalUrl !== url
            ? `redirects to ${finalUrl}`
            : "link answers 200"
        : `HTTP ${res.status}`;
    return { status: res.status, finalUrl, note: note.slice(0, 300) };
  } catch (error) {
    return { status: 0, finalUrl: url, note: `request failed: ${String(error).slice(0, 200)}` };
  }
}

/** Correct a source by hand (verified official page, or clear it as not found). */
export async function saveSource(formData: FormData): Promise<SourceActionResult> {
  const base = baseSchema.safeParse({
    fragranceId: formData.get("fragranceId"),
    slug: formData.get("slug"),
  });
  if (!base.success) return { ok: false, error: "invalid" };
  const raw = String(formData.get("url") ?? "").trim();
  const status = String(formData.get("status") ?? "verified");
  const kind = String(formData.get("kind") ?? "official_product");
  if (!["verified", "pending", "not_found"].includes(status))
    return { ok: false, error: "invalid" };
  if (!["official_product", "official_catalog", "authorized_retailer"].includes(kind))
    return { ok: false, error: "invalid" };

  if (!raw || status === "not_found") {
    const result = await rpc({
      p_fragrance_id: base.data.fragranceId,
      p_action: "set",
      p_note: "set by admin: no official page",
    });
    if (result.ok) refresh(base.data.slug);
    return result;
  }

  const url = httpsUrl.safeParse(raw);
  if (!url.success) return { ok: false, error: "url" };
  const check = await checkLink(url.data);
  const result = await rpc({
    p_fragrance_id: base.data.fragranceId,
    p_action: "set",
    p_url: url.data,
    p_status: status,
    p_kind: kind,
    p_http_status: check.status,
    p_note: `set by admin; ${check.note}`,
  });
  if (result.ok) refresh(base.data.slug);
  return result.ok ? { ok: true, message: check.note } : result;
}

/** Re-check the current link (detects broken links and redirects). */
export async function recheckSource(formData: FormData): Promise<SourceActionResult> {
  const base = baseSchema.safeParse({
    fragranceId: formData.get("fragranceId"),
    slug: formData.get("slug"),
  });
  const url = httpsUrl.safeParse(String(formData.get("url") ?? ""));
  if (!base.success || !url.success) return { ok: false, error: "invalid" };
  const check = await checkLink(url.data);
  const result = await rpc({
    p_fragrance_id: base.data.fragranceId,
    p_action: "check",
    p_http_status: check.status,
    p_note: check.note,
  });
  if (result.ok) refresh(base.data.slug);
  return result.ok ? { ok: true, message: check.note } : result;
}

/** Accept the better link waiting for review, dismiss it, or queue a new search. */
export async function sourceDecision(formData: FormData): Promise<SourceActionResult> {
  const base = baseSchema.safeParse({
    fragranceId: formData.get("fragranceId"),
    slug: formData.get("slug"),
  });
  const action = String(formData.get("action"));
  if (!base.success || !["accept_candidate", "dismiss_candidate", "retry"].includes(action))
    return { ok: false, error: "invalid" };
  const result = await rpc({
    p_fragrance_id: base.data.fragranceId,
    p_action: action as "accept_candidate" | "dismiss_candidate" | "retry",
    p_note: action === "accept_candidate" ? "candidate accepted by admin" : undefined,
  });
  if (result.ok) refresh(base.data.slug);
  return result;
}
