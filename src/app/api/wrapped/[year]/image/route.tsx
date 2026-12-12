import { ImageResponse } from "next/og";

import { listTone } from "@/features/lists/tones";
import { getWrappedYear, WRAPPED_MIN_ACTIONS, wrappedActions } from "@/features/wrapped/queries";
import { createClient } from "@/lib/supabase/server";

const SIZE = { width: 1080, height: 1350 };

const COPY = {
  en: {
    title: (y: number) => `My ${y} in fragrance`,
    added: "added",
    rated: "rated",
    reviews: "reviews",
    wears: "wears",
    family: "Leading family",
    house: "Top house",
    best: "Best of the year",
    footer: "scentlog.app",
  },
  es: {
    title: (y: number) => `Mi ${y} en perfume`,
    added: "añadidos",
    rated: "valorados",
    reviews: "reseñas",
    wears: "usos",
    family: "Familia dominante",
    house: "Casa favorita",
    best: "Lo mejor del año",
    footer: "scentlog.app",
  },
} as const;

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * The Wrapped share card for the signed-in person's own year. It reads with
 * their session (never an id in the URL), is not cached anywhere, and is only
 * produced when they open their Wrapped and choose to download or share it.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/wrapped/[year]/image">) {
  const { year: rawYear } = await ctx.params;
  const year = Number(rawYear);
  const now = new Date().getUTCFullYear();
  if (!Number.isInteger(year) || year < 2000 || year > now) {
    return new Response("Not found", { status: 404, headers: NO_STORE });
  }
  const requested = new URL(request.url).searchParams.get("locale");
  const copy = COPY[requested === "en" ? "en" : "es"];
  const locale = requested === "en" ? "en" : "es";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401, headers: NO_STORE });

  const [data, profileRes] = await Promise.all([
    getWrappedYear(year),
    supabase.from("profiles").select("username, display_name").eq("id", user.id).maybeSingle(),
  ]);
  if (!data || wrappedActions(data) < WRAPPED_MIN_ACTIONS) {
    return new Response("Not enough activity", { status: 404, headers: NO_STORE });
  }

  const bestId = data.best_rated[0]?.id ?? data.most_worn[0]?.id;
  const { data: best } = bestId
    ? await supabase
        .from("fragrances")
        .select("name, brand:brands!inner ( name ), family:fragrance_families ( slug )")
        .eq("id", bestId)
        .maybeSingle()
    : { data: null };

  const name = profileRes.data?.display_name || profileRes.data?.username || "";
  const family = data.families[0];
  const familyName = family ? (locale === "es" ? family.name_es : null) || family.name_en : null;
  const figures = [
    { n: data.added, label: copy.added },
    { n: data.rated, label: copy.rated },
    { n: data.reviews, label: copy.reviews },
    { n: data.wears, label: copy.wears },
  ]
    .filter((f) => f.n > 0)
    .slice(0, 4);
  const leader =
    data.brands[0] && (data.brands.length === 1 || data.brands[0].count > data.brands[1].count)
      ? data.brands[0]
      : null;
  const tones = (data.families.length ? data.families : [null]).map((f) => listTone(f?.slug));
  const max = Math.max(1, ...data.months);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: "#141312",
        color: "#ecebe7",
        padding: "80px 84px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 30, letterSpacing: 16, fontWeight: 600 }}>
          SCENTLOG
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#d2ab6c" }}>{String(year)}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: 90, gap: 18 }}>
        <div style={{ display: "flex", fontSize: 30, color: "#b8b4ad" }}>{name}</div>
        <div
          style={{
            display: "flex",
            fontSize: 104,
            lineHeight: 0.98,
            fontFamily: "serif",
            maxWidth: 860,
          }}
        >
          {copy.title(year)}
        </div>
      </div>

      <div style={{ display: "flex", gap: 48, marginTop: 70 }}>
        {figures.map((f) => (
          <div key={f.label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", fontSize: 76, fontWeight: 600 }}>{String(f.n)}</div>
            <div
              style={{
                display: "flex",
                fontSize: 22,
                letterSpacing: 4,
                textTransform: "uppercase",
                color: "#918c84",
              }}
            >
              {f.label}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 120, marginTop: 64 }}>
        {data.months.map((v, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              flex: 1,
              height: Math.max(6, (v / max) * 120),
              background: v === max ? "#d2ab6c" : "#3a3733",
              borderRadius: 3,
            }}
          />
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 26, marginTop: 64 }}>
        {familyName ? <Row label={copy.family} value={familyName} /> : null}
        {leader ? <Row label={copy.house} value={leader.name} /> : null}
        {best ? (
          <Row label={copy.best} value={`${best.brand.name} — ${best.name}`.slice(0, 44)} />
        ) : null}
      </div>

      <div style={{ display: "flex", flex: 1 }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", fontSize: 24, color: "#918c84" }}>{copy.footer}</div>
        <div
          style={{ display: "flex", width: 280, height: 18, borderRadius: 9, overflow: "hidden" }}
        >
          {tones.map((tone, i) => (
            <div key={i} style={{ display: "flex", flex: 1, background: tone }} />
          ))}
        </div>
      </div>
    </div>,
    { ...SIZE, headers: NO_STORE },
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        borderTop: "2px solid #2b2926",
        paddingTop: 22,
        fontSize: 32,
      }}
    >
      <div style={{ display: "flex", color: "#918c84" }}>{label}</div>
      <div style={{ display: "flex" }}>{value}</div>
    </div>
  );
}
