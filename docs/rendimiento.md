# Performance

## Baseline (production, 2 Dec 2026, Lighthouse 12, mobile)

| Page                       | Score | LCP       | TBT        | CLS | Server response |
| -------------------------- | ----- | --------- | ---------- | --- | --------------- |
| `/es`                      | 88–97 | 1.8–2.3 s | 130–300 ms | 0   | 1.14 s          |
| `/es/fragrances`           | 95    | 2.4 s     | 180 ms     | 0   | 0.75 s          |
| `/es/fragrances/ysl-y-edp` | 95    | 2.4 s     | 140 ms     | 0   | 0.89 s          |
| `/es/21leeo`               | 89    | 3.2 s     | 210 ms     | 0   | 1.00 s          |
| `/es/rankings`             | 97    | 2.4 s     | 110 ms     | 0   | 0.66 s          |
| `/es/discover`             | 98    | 2.3 s     | 50 ms      | 0   | —               |

"Server response" = time to first byte measured with curl from the US east coast.

## Main bottleneck: region

Supabase runs in **eu-west-1 (Ireland)** (found from the database host's AWS
address) while Vercel Functions ran in **iad1 (Washington)**. Every query
crossed the Atlantic (~70–140 ms) and pages make several in sequence.
`vercel.json` now pins functions to **dub1 (Dublin)**, next to the database.

If the Supabase project ever moves region, change `regions` in `vercel.json`
to the closest Vercel region.

## Other changes

- Fewer sequential database waits: fragrance page (6 → 2 waves), profile
  shell (3 → 2), homepage Journal block now loads in parallel.
- Liked reviews on a fragrance page: one join query instead of waiting for the
  review list first.
- Profile overview fetches 2 reviews / 2 lists instead of up to 100 / all.
- Star ratings: CSS mask (`.star-row`) instead of 10 SVGs per rating (the
  rankings page went from 1,000 SVG elements to 1).
- Profile header avatar (the profile's LCP image): `fetchpriority="high"`,
  eager; other avatars lazy, with width/height.
- Only the translation namespaces used by Client Components are sent to the
  browser (`CLIENT_NAMESPACES` in the locale layout; checked by
  `scripts/check-client-messages.mjs`, part of `npm run check`).
- Catalogue and rankings filters use `next/form` (client navigation instead of
  a full page reload).
- `proxy.ts` skips the Supabase session refresh for visitors without a
  session cookie.

## Keeping it fast

- Load independent data with `Promise.all`; never `await` one query just to
  start an unrelated one.
- Always paginate or `limit()` lists; select only the columns a view uses.
- New filters on large tables need an index (see existing trigram / GIN ones).
- Prefer Server Components; add `"use client"` only for interaction.
- New client translation namespace → add it to `CLIENT_NAMESPACES`.
