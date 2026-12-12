"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/**
 * Admin action for brand logos. The change goes through the
 * `admin_set_brand_logo` RPC, which checks is_admin() in the database.
 * Nothing is downloaded: only the source, the lookup domain and links are kept.
 */
export type BrandLogoResult = { ok: true } | { ok: false; error: "forbidden" | "invalid" | "url" };

const optionalHttps = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(
    z
      .url()
      .refine((u) => u.startsWith("https://"))
      .nullable(),
  );

const schema = z.object({
  brandId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  source: z.enum(["brandfetch", "official", "none"]),
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .transform(
      (v) =>
        v
          .replace(/^https?:\/\//, "")
          .replace(/^www\./, "")
          .replace(/\/.*$/, "") || null,
    )
    .pipe(
      z
        .string()
        .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/)
        .nullable(),
    ),
  logoUrl: optionalHttps,
  logoDarkUrl: optionalHttps,
});

export async function saveBrandLogo(fd: FormData): Promise<BrandLogoResult> {
  const parsed = schema.safeParse({
    brandId: fd.get("brandId"),
    slug: fd.get("slug"),
    source: fd.get("source"),
    domain: fd.get("domain") ?? "",
    logoUrl: fd.get("logoUrl") ?? "",
    logoDarkUrl: fd.get("logoDarkUrl") ?? "",
  });
  if (!parsed.success) {
    const urlIssue = parsed.error.issues.some(
      (i) => i.path[0] === "logoUrl" || i.path[0] === "logoDarkUrl",
    );
    return { ok: false, error: urlIssue ? "url" : "invalid" };
  }
  const v = parsed.data;
  if (v.source === "official" && !v.logoUrl) return { ok: false, error: "url" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_brand_logo", {
    p_brand_id: v.brandId,
    p_source: v.source,
    p_domain: v.domain ?? undefined,
    p_logo_url: v.logoUrl ?? undefined,
    p_logo_dark_url: v.logoDarkUrl ?? undefined,
  });
  if (error) return { ok: false, error: error.code === "42501" ? "forbidden" : "invalid" };

  revalidatePath("/[locale]/admin/brands", "page");
  revalidatePath(`/[locale]/brands/${v.slug}`, "page");
  return { ok: true };
}
