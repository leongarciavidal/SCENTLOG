#!/usr/bin/env node
// Builds supabase/demo/seed-demo.sql from data/demo/*.mjs.
//
//   node scripts/demo/build-seed.mjs
//
// The SQL is idempotent (deterministic ids + "on conflict do nothing"), only
// touches demo accounts, and lets the database triggers compute every counter
// and average. See docs/contenido-demo.md.

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import profilesA from "../../data/demo/profiles-1.mjs";
import profilesB from "../../data/demo/profiles-2.mjs";
import { comments, follows, listLikes, reviewLikes } from "../../data/demo/social.mjs";
import personasA from "../../data/demo/v2/personas-a.mjs";
import personasB from "../../data/demo/v2/personas-b.mjs";
import personasC from "../../data/demo/v2/personas-c.mjs";
import personasD from "../../data/demo/v2/personas-d.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const profiles = [...profilesA, ...profilesB];

export const DEMO_EMAIL_DOMAIN = "demo.scentlog.invalid";
const YEAR = 2026;
const TZ = "+01"; // Europe/Madrid in winter
const LATEST = Date.parse("2026-12-05T00:00:00+01:00");
const STATUSES = new Set(["owned", "tested", "wishlist", "finished"]);
const DIMENSIONS = ["longevity", "projection", "sillage", "versatility", "value"];

// ------------------------------------------------------------------ helpers

const errors = [];
const fail = (msg) => errors.push(msg);

/**
 * Deterministic UUID with the RFC 9562 version-4 layout (version nibble 4,
 * variant 10xx), so the app's strict UUID validation (z.uuid()) accepts it.
 */
function demoUuid(key) {
  const h = createHash("md5").update(`scentlog-demo:${key}`).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20)}`;
}

/** Stable pseudo-random integer in [min, max] for a key. */
function pick(key, min, max) {
  const n = parseInt(createHash("md5").update(key).digest("hex").slice(0, 8), 16);
  return min + (n % (max - min + 1));
}

/** "MM-DD" + hour window → epoch ms. */
function at(mmdd, key, fromHour, toHour) {
  if (!/^(11|12)-\d{2}$/.test(mmdd)) fail(`Bad date "${mmdd}" (${key})`);
  const h = pick(`${key}:h`, fromHour, toHour);
  const m = pick(`${key}:m`, 0, 59);
  return Date.parse(
    `${YEAR}-${mmdd}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00${TZ}:00`,
  );
}

const iso = (ms) => new Date(ms).toISOString();
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const num = (v) => (v === null || v === undefined ? "null" : String(v));

// --------------------------------------------------------------- validation

const byUser = new Map();
const allSlugs = new Set();
const reviewIndex = new Map(); // "user|slug" → { id, ts }
const listIndex = new Map(); // "user|key" → { id, ts }

for (const p of profiles) {
  if (!/^[a-z0-9_]{3,30}$/.test(p.username)) fail(`Bad username ${p.username}`);
  if (byUser.has(p.username)) fail(`Duplicate username ${p.username}`);
  if (!p.displayName || p.displayName.length > 60) fail(`Bad display name for ${p.username}`);
  if (!p.bio || p.bio.length > 500) fail(`Bad bio for ${p.username}`);
  if (p.location && p.location.length > 60) fail(`Bad location for ${p.username}`);
  if (!["es", "en"].includes(p.locale)) fail(`Bad locale for ${p.username}`);

  const id = demoUuid(`user:${p.username}`);
  const joinedTs = at(p.joined, `${p.username}:joined`, 7, 8);
  const entries = new Map();

  for (const [slug, status, rating, date] of p.collection) {
    allSlugs.add(slug);
    if (entries.has(slug)) fail(`${p.username}: ${slug} twice in collection`);
    if (!STATUSES.has(status)) fail(`${p.username}: bad status ${status}`);
    if (status === "wishlist" ? rating !== null : rating === null)
      fail(`${p.username}: ${slug} rating does not fit status ${status}`);
    if (rating !== null && (rating < 0.5 || rating > 5 || (rating * 2) % 1 !== 0))
      fail(`${p.username}: bad rating ${rating} for ${slug}`);
    const ts = at(date, `${p.username}:entry:${slug}`, 9, 14);
    if (ts < joinedTs) fail(`${p.username}: ${slug} added before joining`);
    entries.set(slug, { status, rating, ts });
  }
  if (entries.size < 8 || entries.size > 30)
    fail(`${p.username}: collection has ${entries.size} perfumes (8–30 expected)`);

  if (new Set(p.favorites).size !== p.favorites.length || p.favorites.length > 4)
    fail(`${p.username}: favourites must be up to 4 different perfumes`);
  p.favorites.forEach((s) => allSlugs.add(s));

  const reviews = [];
  for (const r of p.reviews) {
    const entry = entries.get(r.slug);
    if (!entry || entry.rating === null) {
      fail(`${p.username}: review of ${r.slug} without a rating in the collection`);
      continue;
    }
    if (reviewIndex.has(`${p.username}|${r.slug}`)) fail(`${p.username}: two reviews of ${r.slug}`);
    let ts = at(r.date, `${p.username}:review:${r.slug}`, 15, 22);
    if (ts <= entry.ts) ts = entry.ts + 45 * 60_000;
    for (const [k, v] of Object.entries(r.dims ?? {})) {
      if (!DIMENSIONS.includes(k) || !Number.isInteger(v) || v < 1 || v > 5)
        fail(`${p.username}: bad dimension ${k}=${v} on ${r.slug}`);
    }
    if (!r.body || r.body.length > 10000) fail(`${p.username}: bad review body on ${r.slug}`);
    if (!["es", "en"].includes(r.lang)) fail(`${p.username}: bad language on ${r.slug}`);
    const reviewId = demoUuid(`review:${p.username}:${r.slug}`);
    reviewIndex.set(`${p.username}|${r.slug}`, { id: reviewId, ts });
    reviews.push({ ...r, id: reviewId, ts, rating: entry.rating });
  }

  const lists = [];
  for (const l of p.lists) {
    if (listIndex.has(`${p.username}|${l.key}`)) fail(`${p.username}: duplicate list ${l.key}`);
    if (!l.title || l.title.length > 120) fail(`${p.username}: bad list title ${l.key}`);
    if (!l.description || l.description.length > 2000) fail(`${p.username}: bad list description`);
    if (l.items.length < 5 || l.items.length > 15)
      fail(`${p.username}: list ${l.key} has ${l.items.length} perfumes (5–15 expected)`);
    const seen = new Set();
    for (const [slug, note] of l.items) {
      allSlugs.add(slug);
      if (seen.has(slug)) fail(`${p.username}: ${slug} twice in list ${l.key}`);
      seen.add(slug);
      if (note && note.length > 500) fail(`${p.username}: long note in ${l.key}`);
    }
    const listId = demoUuid(`list:${p.username}:${l.key}`);
    const ts = at(l.date, `${p.username}:list:${l.key}`, 16, 21);
    listIndex.set(`${p.username}|${l.key}`, { id: listId, ts });
    lists.push({ ...l, id: listId, ts });
  }

  byUser.set(p.username, { ...p, id, joinedTs, entries, reviews, lists });
}

const userId = (u) => {
  const p = byUser.get(u);
  if (!p) fail(`Unknown demo account ${u}`);
  return p?.id;
};

const followRows = [];
for (const [follower, targets] of Object.entries(follows)) {
  const seen = new Set();
  for (const [target, date] of targets) {
    if (follower === target) fail(`${follower} follows themself`);
    if (seen.has(target)) fail(`${follower} follows ${target} twice`);
    seen.add(target);
    const ts = Math.max(
      at(date, `follow:${follower}:${target}`, 10, 23),
      (byUser.get(follower)?.joinedTs ?? 0) + 3_600_000,
      (byUser.get(target)?.joinedTs ?? 0) + 3_600_000,
    );
    followRows.push({ follower: userId(follower), target: userId(target), ts });
  }
}

const reviewLikeRows = [];
const seenLikes = new Set();
for (const [liker, author, slug, date] of reviewLikes) {
  const review = reviewIndex.get(`${author}|${slug}`);
  if (!review) fail(`Like on missing review ${author}/${slug}`);
  if (liker === author) fail(`${liker} likes their own review`);
  if (seenLikes.has(`${liker}|${author}|${slug}`)) fail(`Duplicate like ${liker} ${slug}`);
  seenLikes.add(`${liker}|${author}|${slug}`);
  if (!review) continue;
  const ts = Math.max(
    at(date, `rlike:${liker}:${author}:${slug}`, 12, 23),
    review.ts + 30 * 60_000,
  );
  reviewLikeRows.push({ user: userId(liker), review: review.id, ts });
}

const listLikeRows = [];
for (const [liker, owner, key, date] of listLikes) {
  const list = listIndex.get(`${owner}|${key}`);
  if (!list) fail(`Like on missing list ${owner}/${key}`);
  if (liker === owner) fail(`${liker} likes their own list`);
  if (!list) continue;
  const ts = Math.max(at(date, `llike:${liker}:${owner}:${key}`, 12, 23), list.ts + 30 * 60_000);
  listLikeRows.push({ user: userId(liker), list: list.id, ts });
}

const commentRows = [];
for (const [who, author, slug, date, body] of comments) {
  const review = reviewIndex.get(`${author}|${slug}`);
  if (!review) {
    fail(`Comment on missing review ${author}/${slug}`);
    continue;
  }
  const ts = Math.max(
    at(date, `comment:${who}:${author}:${slug}`, 12, 23),
    review.ts + 40 * 60_000,
  );
  commentRows.push({
    id: demoUuid(`comment:${who}:${author}:${slug}`),
    user: userId(who),
    review: review.id,
    body,
    ts,
  });
}

// Nothing may be dated in the future relative to the content's timeline.
const allTimes = [
  ...[...byUser.values()].flatMap((p) => [
    ...[...p.entries.values()].map((e) => e.ts),
    ...p.reviews.map((r) => r.ts),
    ...p.lists.map((l) => l.ts),
  ]),
  ...followRows.map((r) => r.ts),
  ...reviewLikeRows.map((r) => r.ts),
  ...listLikeRows.map((r) => r.ts),
  ...commentRows.map((r) => r.ts),
];
if (Math.max(...allTimes) >= LATEST) fail("Some demo activity is dated after 4 December 2026");

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s) in data/demo:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

// ---------------------------------------------------------------------- SQL

const users = [...byUser.values()];
const out = [];
const w = (s = "") => out.push(s);

w("-- SCENTLOG demo content. GENERATED by scripts/demo/build-seed.mjs; do not edit by hand.");
w("-- Source: data/demo/*.mjs. Docs: docs/contenido-demo.md.");
w("--");
w(
  `-- ${users.length} demo accounts, ${users.reduce((n, p) => n + p.entries.size, 0)} collection entries,`,
);
w(
  `-- ${users.reduce((n, p) => n + p.reviews.length, 0)} reviews, ${users.reduce((n, p) => n + p.lists.length, 0)} lists.`,
);
w("--");
w("-- Safe to run more than once. It only creates demo accounts (profiles.is_demo = true)");
w("-- and their content; it never updates or deletes anything that belongs to a real user.");
w("-- Counters and averages are computed by the database triggers, never written here.");
w("-- Remove everything with supabase/demo/remove-demo.sql.");
w();
w("-- A single statement, so it runs the same from the SQL Editor, psql or");
w("-- `supabase db query`, and it is all-or-nothing: any error undoes everything.");
w("do $seed$");
w("declare");
w("  missing text;");
w("  taken text;");
w("begin");
w();
w("-- 1. Safety checks ------------------------------------------------------------");
w("  select string_agg(s, ', ') into missing");
w(`  from unnest(array[${[...allSlugs].sort().map(q).join(", ")}]) s`);
w("  where not exists (select 1 from public.fragrances f where f.slug = s);");
w("  if missing is not null then");
w("    raise exception 'Demo seed aborted: perfumes missing from the catalogue: %', missing;");
w("  end if;");
w();
w("  -- Demo accounts from an older version of these scripts (different ids).");
w("  if exists (");
w("    select 1 from public.profiles p");
// Accounts from the second wave (scripts/demo/build-seed-v2.mjs) are expected too.
const secondWave = [...personasA, ...personasB, ...personasC, ...personasD].map((p) =>
  demoUuid(`user:${p.username}`),
);
w(
  `    where p.is_demo and p.id <> all (array[${[...users.map((p) => p.id), ...secondWave].map(q).join(", ")}]::uuid[])`,
);
w("  ) then");
w(
  "    raise exception 'Demo seed aborted: an older version of the demo content is loaded. Run supabase/demo/remove-demo.sql first, then this script again.';",
);
w("  end if;");
w();
w("  select string_agg(p.username, ', ') into taken");
w("  from public.profiles p");
w(`  where p.username = any (array[${users.map((p) => q(p.username)).join(", ")}])`);
w("    -- A demo account left half-created by an earlier run has its fixed id: not a real user.");
w(`    and p.id <> all (array[${users.map((p) => q(p.id)).join(", ")}]::uuid[]);`);
w("  if taken is not null then");
w("    raise exception 'Demo seed aborted: usernames already used by real accounts: %', taken;");
w("  end if;");
w();
w("-- 2. Accounts -------------------------------------------------------------------");
w("-- No password, a reserved .invalid email domain and a permanent ban: nobody can");
w("-- sign in as a demo account. handle_new_user() creates each profile.");
w("insert into auth.users (");
w(
  "  instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,",
);
w("  created_at, updated_at, banned_until, confirmation_token, recovery_token,");
w("  email_change_token_new, email_change, email_change_token_current, phone_change,");
w("  phone_change_token, reauthentication_token, is_sso_user, is_anonymous");
w(") values");
w(
  users
    .map((p) => {
      const meta = JSON.stringify({
        username: p.username,
        display_name: p.displayName,
        locale: p.locale,
        scentlog_demo: true,
      });
      const app = JSON.stringify({ provider: "email", providers: ["email"], scentlog_demo: true });
      return `  ('00000000-0000-0000-0000-000000000000', ${q(p.id)}, 'authenticated', 'authenticated', ${q(`${p.username}@${DEMO_EMAIL_DOMAIN}`)}, '', ${q(app)}::jsonb, ${q(meta)}::jsonb, ${q(iso(p.joinedTs))}, ${q(iso(p.joinedTs))}, '2999-12-31 00:00:00+00', '', '', '', '', '', '', '', '', false, false)`;
    })
    .join(",\n"),
);
w("on conflict (id) do nothing;");
w();
w("update public.profiles p");
w("set is_demo = true, display_name = v.display_name, bio = v.bio, location = v.location,");
w("    locale = v.locale, created_at = v.created_at::timestamptz");
w("from (values");
w(
  users
    .map(
      (p) =>
        `  (${q(p.id)}::uuid, ${q(p.username)}, ${q(p.displayName)}, ${q(p.bio)}, ${q(p.location)}, ${q(p.locale)}, ${q(iso(p.joinedTs))})`,
    )
    .join(",\n"),
);
w(") v(id, username, display_name, bio, location, locale, created_at)");
w("where p.id = v.id and p.username = v.username;");
w();
w(`  if (select count(*) from public.profiles where is_demo) < ${users.length} then`);
w("    raise exception 'Demo seed aborted: some demo profiles were not created';");
w("  end if;");
w();
w("-- 3. Collections and ratings ----------------------------------------------------");
w(
  "insert into public.user_fragrances (user_id, fragrance_id, status, rating, added_on, created_at, updated_at)",
);
w(
  "select v.user_id::uuid, f.id, v.status::public.diary_status, v.rating::numeric, v.ts::timestamptz::date,",
);
w("       v.ts::timestamptz, v.ts::timestamptz");
w("from (values");
w(
  users
    .flatMap((p) =>
      [...p.entries].map(
        ([slug, e]) =>
          `  (${q(p.id)}, ${q(slug)}, ${q(e.status)}, ${num(e.rating)}, ${q(iso(e.ts))})`,
      ),
    )
    .join(",\n"),
);
w(") v(user_id, slug, status, rating, ts)");
w("join public.fragrances f on f.slug = v.slug");
w("on conflict (user_id, fragrance_id) do nothing;");
w();
w("-- 4. Favourites (top four) ------------------------------------------------------");
w("insert into public.profile_favorites (user_id, fragrance_id, position)");
w("select v.user_id::uuid, f.id, v.position");
w("from (values");
w(
  users
    .flatMap((p) => p.favorites.map((slug, i) => `  (${q(p.id)}, ${q(slug)}, ${i + 1})`))
    .join(",\n"),
);
w(") v(user_id, slug, position)");
w("join public.fragrances f on f.slug = v.slug");
w(
  "where not exists (select 1 from public.profile_favorites pf where pf.user_id = v.user_id::uuid);",
);
w();
w("-- 5. Reviews --------------------------------------------------------------------");
w("insert into public.reviews (id, user_id, fragrance_id, body, longevity, projection, sillage,");
w("                            versatility, value, language, created_at, updated_at)");
w("select v.id::uuid, v.user_id::uuid, f.id, v.body, v.longevity, v.projection, v.sillage,");
w("       v.versatility, v.value, v.language, v.ts::timestamptz, v.ts::timestamptz");
w("from (values");
w(
  users
    .flatMap((p) =>
      p.reviews.map(
        (r) =>
          `  (${q(r.id)}, ${q(p.id)}, ${q(r.slug)}, ${q(r.body)}, ${DIMENSIONS.map((d) => num(r.dims?.[d])).join(", ")}, ${q(r.lang)}, ${q(iso(r.ts))})`,
      ),
    )
    .join(",\n"),
);
w(") v(id, user_id, slug, body, longevity, projection, sillage, versatility, value, language, ts)");
w("join public.fragrances f on f.slug = v.slug");
w("on conflict do nothing;");
w();
w("-- 6. Lists -----------------------------------------------------------------------");
w(
  "insert into public.lists (id, user_id, title, description, is_public, is_ranked, created_at, updated_at)",
);
w("values");
w(
  users
    .flatMap((p) =>
      p.lists.map(
        (l) =>
          `  (${q(l.id)}, ${q(p.id)}, ${q(l.title)}, ${q(l.description)}, true, ${l.ranked}, ${q(iso(l.ts))}, ${q(iso(l.ts))})`,
      ),
    )
    .join(",\n"),
);
w("on conflict (id) do nothing;");
w();
w("insert into public.list_fragrances (list_id, fragrance_id, position, note, added_at)");
w("select v.list_id::uuid, f.id, v.position, v.note, v.ts::timestamptz");
w("from (values");
w(
  users
    .flatMap((p) =>
      p.lists.flatMap((l) =>
        l.items.map(
          ([slug, note], i) =>
            `  (${q(l.id)}, ${q(slug)}, ${i}, ${q(note ?? null)}, ${q(iso(l.ts + i * 60_000))})`,
        ),
      ),
    )
    .join(",\n"),
);
w(") v(list_id, slug, position, note, ts)");
w("join public.fragrances f on f.slug = v.slug");
w(
  "where not exists (select 1 from public.list_fragrances lf where lf.list_id = v.list_id::uuid and lf.fragrance_id = f.id);",
);
w();
w("-- 7. Interactions between demo accounts ----------------------------------------");
w("insert into public.follows (follower_id, following_id, created_at)");
w("select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values");
w(followRows.map((r) => `  (${q(r.follower)}, ${q(r.target)}, ${q(iso(r.ts))})`).join(",\n"));
w(") v(a, b, ts)");
w("on conflict do nothing;");
w();
w("insert into public.review_likes (user_id, review_id, created_at)");
w("select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values");
w(reviewLikeRows.map((r) => `  (${q(r.user)}, ${q(r.review)}, ${q(iso(r.ts))})`).join(",\n"));
w(") v(a, b, ts)");
w("on conflict do nothing;");
w();
w("insert into public.list_likes (user_id, list_id, created_at)");
w("select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values");
w(listLikeRows.map((r) => `  (${q(r.user)}, ${q(r.list)}, ${q(iso(r.ts))})`).join(",\n"));
w(") v(a, b, ts)");
w("on conflict do nothing;");
w();
w("insert into public.review_comments (id, review_id, user_id, body, created_at, updated_at)");
w(
  "select v.id::uuid, v.review_id::uuid, v.user_id::uuid, v.body, v.ts::timestamptz, v.ts::timestamptz",
);
w("from (values");
w(
  commentRows
    .map((c) => `  (${q(c.id)}, ${q(c.review)}, ${q(c.user)}, ${q(c.body)}, ${q(iso(c.ts))})`)
    .join(",\n"),
);
w(") v(id, review_id, user_id, body, ts)");
w("on conflict (id) do nothing;");
w();
w("-- 8. Dates -------------------------------------------------------------------------");
w("-- The triggers above stamped the activity feed with the time of this script; give");
w("-- each event the date of the action it describes. Demo rows only.");
w("update public.activity_events ae set created_at = uf.created_at");
w("from public.user_fragrances uf");
w("where ae.user_fragrance_id = uf.id and ae.type in ('diary_entry', 'rating')");
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = r.created_at");
w("from public.reviews r");
w("where ae.type = 'review' and ae.review_id = r.id");
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = rl.created_at");
w("from public.review_likes rl");
w("where ae.type = 'review_like' and ae.review_id = rl.review_id and ae.actor_id = rl.user_id");
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = l.created_at");
w("from public.lists l");
w("where ae.type = 'list' and ae.list_id = l.id");
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = ll.created_at");
w("from public.list_likes ll");
w("where ae.type = 'list_like' and ae.list_id = ll.list_id and ae.actor_id = ll.user_id");
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = f.created_at");
w("from public.follows f");
w(
  "where ae.type = 'follow' and ae.actor_id = f.follower_id and ae.target_user_id = f.following_id",
);
w("  and ae.actor_id in (select id from public.profiles where is_demo);");
w();
w("update public.activity_events ae set created_at = p.created_at + interval '30 minutes'");
w("from public.profiles p");
w("where ae.type = 'favorite' and ae.actor_id = p.id and p.is_demo;");
w();
w("-- Timestamps only (no counter or rating changes), so row triggers are paused for");
w("-- this transaction: otherwise they would stamp now() again.");
w("set local session_replication_role = replica;");
w();
w(
  "update public.user_fragrances uf set rated_at = case when uf.rating is null then null else uf.created_at end,",
);
w("       updated_at = uf.created_at");
w("where uf.user_id in (select id from public.profiles where is_demo);");
w();
w("update public.reviews r set updated_at = r.created_at");
w("where r.user_id in (select id from public.profiles where is_demo);");
w();
w("update public.lists l set updated_at = l.created_at + interval '15 minutes'");
w("where l.user_id in (select id from public.profiles where is_demo);");
w();
w("update public.profiles p set updated_at = p.created_at where p.is_demo;");
w();
w("set local session_replication_role = origin;");
w();
w("end");
w("$seed$;");
w();

const sql = out.join("\n");
const target = join(root, "supabase", "demo", "seed-demo.sql");
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, sql);

const reviewsCount = users.reduce((n, p) => n + p.reviews.length, 0);
console.log(
  `✓ ${target.replace(`${root}/`, "")}: ${users.length} accounts, ` +
    `${users.reduce((n, p) => n + p.entries.size, 0)} collection entries, ` +
    `${reviewsCount} reviews, ${users.reduce((n, p) => n + p.lists.length, 0)} lists, ` +
    `${followRows.length} follows, ${reviewLikeRows.length + listLikeRows.length} likes, ` +
    `${commentRows.length} comments, ${allSlugs.size} different perfumes.`,
);
