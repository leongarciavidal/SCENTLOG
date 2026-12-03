import { createClient } from "@supabase/supabase-js";
import { ImageResponse } from "next/og";
import { z } from "zod";

import { listTone } from "@/features/lists/tones";
import { routing } from "@/i18n/routing";
import { getSupabaseConfig } from "@/lib/env";
import type { Database } from "@/types/database";

const SIZE = { width: 1200, height: 630 };

const COPY = {
  en: { by: "A list by", count: (n: number) => (n === 1 ? "1 fragrance" : `${n} fragrances`) },
  es: { by: "Una lista de", count: (n: number) => (n === 1 ? "1 perfume" : `${n} perfumes`) },
} as const;

/**
 * Share image for a list without an uploaded cover: a typographic card built
 * from the list's own data (title, author, first fragrance names, family
 * tones). No bottle images are drawn or invented.
 *
 * It reads with an anonymous client (no cookies), so only public lists are
 * ever drawn, and the same image can be cached for everyone.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/og/lists/[id]">) {
  const { id } = await ctx.params;
  const requested = new URL(request.url).searchParams.get("locale");
  const locale = requested === "es" || requested === "en" ? requested : routing.defaultLocale;
  const copy = COPY[locale];
  const fallback = Response.redirect(new URL(`/${locale}/opengraph-image`, request.url), 307);

  const config = getSupabaseConfig();
  if (!config || !z.uuid().safeParse(id).success) return fallback;
  const supabase = createClient<Database>(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: list } = await supabase
    .from("lists")
    .select(
      `title, item_count, is_public,
       author:profiles!lists_user_id_fkey ( username, display_name ),
       preview:list_fragrances ( position, fragrance:fragrances ( name, brand:brands ( name ), family:fragrance_families ( slug ) ) )`,
    )
    .eq("id", id)
    .eq("is_public", true)
    .order("position", { referencedTable: "list_fragrances" })
    .limit(5, { referencedTable: "list_fragrances" })
    .maybeSingle();
  if (!list) return fallback;

  const author = list.author.display_name || list.author.username;
  const preview = [...list.preview].sort((a, b) => a.position - b.position);
  const tones = preview.length
    ? preview.map((p) => listTone(p.fragrance.family?.slug))
    : [listTone()];
  const titleSize = list.title.length > 60 ? 56 : list.title.length > 32 ? 68 : 84;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#0e0e0d",
        color: "#ede8df",
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", fontSize: 24, letterSpacing: 14, fontWeight: 600 }}>
          SCENTLOG
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", fontSize: 26, color: "#9a958c" }}>
            {copy.by} {author} · {copy.count(list.item_count)}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: titleSize,
              fontFamily: "serif",
              lineHeight: 1.02,
              maxWidth: 760,
            }}
          >
            {list.title.length > 90 ? `${list.title.slice(0, 88)}…` : list.title}
          </div>
          <div style={{ display: "flex", width: 120, height: 2, background: "#6f9a7d" }} />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {preview.slice(0, 4).map((item, index) => (
              <div
                key={index}
                style={{
                  display: "flex",
                  fontSize: 20,
                  letterSpacing: 3,
                  color: "#7d786f",
                  textTransform: "uppercase",
                }}
              >
                {`${item.fragrance.brand.name} — ${item.fragrance.name}`.slice(0, 56)}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", width: 300 }}>
        {tones.map((tone, index) => (
          <div key={index} style={{ display: "flex", flex: 1, background: tone }} />
        ))}
      </div>
    </div>,
    {
      ...SIZE,
      headers: {
        "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
