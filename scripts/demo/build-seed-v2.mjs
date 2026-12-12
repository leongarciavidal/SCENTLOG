#!/usr/bin/env node
// Builds the second wave of demo content from data/demo/v2/*.mjs:
//
//   node scripts/demo/build-seed-v2.mjs            # write supabase/demo/v2/*.sql
//   node scripts/demo/build-seed-v2.mjs --check-db # also check every slug in the local DB
//
// Output, one file per step so each import stays small and can be repeated:
//   1-accounts.sql  new demo accounts, taste profiles (all demo accounts), favourites
//   2-reviews.sql   the collection entries behind each review, and the reviews
//   3-lists.sql     themed lists
//   4-social.sql    follows, likes and comments between demo accounts only
//   5-ratings.sql   extra demo ratings and wishlists computed in the database
//
// Every file is idempotent (deterministic ids, "on conflict do nothing"), only
// writes rows that belong to demo accounts and runs with the scentlog.demo_seed
// flag, so demo ratings land in the separate demo aggregates and keep their
// historical dates. Requires supabase/demo/seed-demo.sql (the first 16 accounts)
// and migration 20261229100000_demo_content_v2. See docs/contenido-demo.md.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import profilesA from "../../data/demo/profiles-1.mjs";
import profilesB from "../../data/demo/profiles-2.mjs";
import personasA from "../../data/demo/v2/personas-a.mjs";
import personasB from "../../data/demo/v2/personas-b.mjs";
import personasC from "../../data/demo/v2/personas-c.mjs";
import personasD from "../../data/demo/v2/personas-d.mjs";
import { comments } from "../../data/demo/v2/social.mjs";
import tastesV1 from "../../data/demo/v2/tastes-v1.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const outDir = join(root, "supabase", "demo", "v2");

export const DEMO_EMAIL_DOMAIN = "demo.scentlog.invalid";
const YEAR = 2026;
const TZ = "+01";
const LATEST = Date.parse("2026-12-10T23:59:00+01:00");
const STATUSES = new Set(["owned", "tested", "wishlist", "finished"]);
const DIMENSIONS = ["longevity", "projection", "sillage", "versatility", "value"];
const SEGMENTS = new Set(["designer", "niche", "middle_eastern", "mass"]);
const ACCORDS = new Set(
  "amber animalic aquatic aromatic balsamic citrus coconut coffee earthy floral fresh fresh-spicy fruity gourmand green honey iris lavender leather marine musky oud powdery rose smoky sweet tobacco tropical vanilla warm-spicy white-floral woody".split(
    " ",
  ),
);

// ------------------------------------------------------------------ helpers

const errors = [];
const fail = (msg) => errors.push(msg);

/** Deterministic UUID with the RFC 9562 version-4 layout (same as build-seed.mjs). */
function demoUuid(key) {
  const h = createHash("md5").update(`scentlog-demo:${key}`).digest("hex");
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20)}`;
}

/** Stable pseudo-random number in [0, 1) for a key. */
function unit(key) {
  return parseInt(createHash("md5").update(`v2:${key}`).digest("hex").slice(0, 8), 16) / 2 ** 32;
}
const pick = (key, min, max) => min + Math.floor(unit(key) * (max - min + 1));

/** "MM-DD" + hour window → epoch ms. */
function at(mmdd, key, fromHour, toHour) {
  if (!/^(09|10|11|12)-\d{2}$/.test(mmdd)) fail(`Bad date "${mmdd}" (${key})`);
  const h = pick(`${key}:h`, fromHour, toHour);
  const m = pick(`${key}:m`, 0, 59);
  return Date.parse(
    `${YEAR}-${mmdd}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00${TZ}:00`,
  );
}

const DAY = 86_400_000;
const iso = (ms) => new Date(ms).toISOString();
const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replaceAll("'", "''")}'`);
const num = (v) => (v === null || v === undefined ? "null" : String(v));
const arr = (xs) => `array[${xs.map(q).join(", ")}]::text[]`;

function checkTaste(who, t) {
  if (!t) return fail(`${who}: missing taste`);
  if (!t.archetype) fail(`${who}: taste without archetype`);
  for (const s of t.segments ?? []) if (!SEGMENTS.has(s)) fail(`${who}: bad segment ${s}`);
  for (const a of [...(t.accords ?? []), ...(t.disliked ?? [])])
    if (!ACCORDS.has(a)) fail(`${who}: bad accord ${a}`);
  if (Math.abs(t.bias ?? 0) > 0.5) fail(`${who}: bias out of range`);
  if ((t.reach ?? 0.05) <= 0 || (t.reach ?? 0.05) > 0.2) fail(`${who}: reach out of range`);
}

// --------------------------------------------------------------- validation

const v1 = [...profilesA, ...profilesB];
const v1Names = new Set(v1.map((p) => p.username));
const personas = [...personasA, ...personasB, ...personasC, ...personasD];

for (const name of v1Names) checkTaste(name, tastesV1[name]);
for (const name of Object.keys(tastesV1))
  if (!v1Names.has(name)) fail(`tastes-v1: unknown account ${name}`);

/** Every demo account (v1 and v2), with what the social graph needs. */
const accounts = new Map();
for (const p of v1) {
  accounts.set(p.username, {
    username: p.username,
    id: demoUuid(`user:${p.username}`),
    joinedTs: Date.parse(`${YEAR}-${p.joined}T09:00:00${TZ}:00`),
    taste: tastesV1[p.username],
    v1: true,
  });
}

const allSlugs = new Set();
const reviewIndex = new Map(); // "user|slug" → { id, ts, rating, len }
const listIndex = new Map(); // "user|key" → { id, ts }
const users = [];

for (const p of personas) {
  const who = p.username;
  if (!/^[a-z0-9_]{3,30}$/.test(who)) fail(`Bad username ${who}`);
  if (accounts.has(who)) fail(`Duplicate username ${who}`);
  if (!p.displayName || p.displayName.length > 60) fail(`Bad display name for ${who}`);
  if (!p.bio || p.bio.length > 500) fail(`Bad bio for ${who}`);
  if (p.location && p.location.length > 60) fail(`Bad location for ${who}`);
  if (!["es", "en"].includes(p.locale)) fail(`Bad locale for ${who}`);
  checkTaste(who, p.taste);

  const id = demoUuid(`user:${who}`);
  const joinedTs = at(p.joined, `${who}:joined`, 7, 8);
  const entries = new Map();

  const addEntry = (slug, status, rating, date, key) => {
    allSlugs.add(slug);
    if (entries.has(slug)) fail(`${who}: ${slug} twice in collection`);
    if (!STATUSES.has(status)) fail(`${who}: bad status ${status}`);
    if (status === "wishlist" ? rating !== null : rating === null)
      fail(`${who}: ${slug} rating does not fit status ${status}`);
    if (rating !== null && (rating < 0.5 || rating > 5 || (rating * 2) % 1 !== 0))
      fail(`${who}: bad rating ${rating} for ${slug}`);
    const ts = at(date, `${who}:${key}:${slug}`, 9, 14);
    if (ts < joinedTs) fail(`${who}: ${slug} added before joining`);
    entries.set(slug, { status, rating, ts });
    return ts;
  };

  const reviews = [];
  for (const r of p.reviews) {
    if (r.status === "wishlist") fail(`${who}: review of a wishlist entry ${r.slug}`);
    const entryTs = addEntry(r.slug, r.status ?? "tested", r.rating, r.date, "entry");
    if (reviewIndex.has(`${who}|${r.slug}`)) fail(`${who}: two reviews of ${r.slug}`);
    let ts = at(r.date, `${who}:review:${r.slug}`, 15, 22);
    if (ts <= entryTs) ts = entryTs + 45 * 60_000;
    for (const [k, v] of Object.entries(r.dims ?? {}))
      if (!DIMENSIONS.includes(k) || !Number.isInteger(v) || v < 1 || v > 5)
        fail(`${who}: bad dimension ${k}=${v} on ${r.slug}`);
    if (!r.body || r.body.length < 40 || r.body.length > 10000)
      fail(`${who}: bad review body on ${r.slug}`);
    if (!["es", "en"].includes(r.lang)) fail(`${who}: bad language on ${r.slug}`);
    const reviewId = demoUuid(`review:${who}:${r.slug}`);
    reviewIndex.set(`${who}|${r.slug}`, { id: reviewId, ts, rating: r.rating, len: r.body.length });
    reviews.push({ ...r, id: reviewId, ts });
  }

  for (const [slug, status, rating, date] of p.collection ?? [])
    addEntry(slug, status, rating, date, "entry");

  if (new Set(p.favorites).size !== p.favorites.length || p.favorites.length > 4)
    fail(`${who}: favourites must be up to 4 different perfumes`);
  for (const s of p.favorites)
    if (!entries.get(s)?.rating) fail(`${who}: favourite ${s} is not rated in the collection`);

  const lists = [];
  for (const l of p.lists) {
    if (listIndex.has(`${who}|${l.key}`)) fail(`${who}: duplicate list ${l.key}`);
    if (!l.title || l.title.length > 120) fail(`${who}: bad list title ${l.key}`);
    if (!l.description || l.description.length > 2000) fail(`${who}: bad list description`);
    if (l.items.length < 5 || l.items.length > 15)
      fail(`${who}: list ${l.key} has ${l.items.length} perfumes (5–15 expected)`);
    const seen = new Set();
    for (const [slug, note] of l.items) {
      allSlugs.add(slug);
      if (seen.has(slug)) fail(`${who}: ${slug} twice in list ${l.key}`);
      seen.add(slug);
      if (note && note.length > 500) fail(`${who}: long note in ${l.key}`);
    }
    const listId = demoUuid(`list:${who}:${l.key}`);
    const ts = at(l.date, `${who}:list:${l.key}`, 16, 21);
    if (ts < joinedTs) fail(`${who}: list ${l.key} before joining`);
    listIndex.set(`${who}|${l.key}`, { id: listId, ts, len: l.items.length });
    lists.push({ ...l, id: listId, ts });
  }

  const account = { ...p, id, joinedTs, entries, reviews, lists, v1: false };
  accounts.set(who, account);
  users.push(account);
}

// ------------------------------------------------------------ social graph
// Generated from the taste profiles so it is coherent and repeatable. Only
// demo accounts take part; at least one side of each row is a new account,
// so nothing here duplicates supabase/demo/seed-demo.sql.

function affinity(a, b) {
  const shared = (x = [], y = []) => x.filter((v) => y.includes(v)).length;
  return (
    shared(a.taste.segments, b.taste.segments) * 0.5 +
    shared(a.taste.accords, b.taste.accords) * 0.3 +
    shared(a.taste.brands, b.taste.brands) * 0.4 -
    shared(a.taste.accords, b.taste.disliked) * 0.4
  );
}

const everyone = [...accounts.values()];
const followRows = [];
for (const a of everyone) {
  const ranked = everyone
    .filter((b) => b !== a && !(a.v1 && b.v1))
    .map((b) => ({ b, score: affinity(a, b) + unit(`follow:${a.username}:${b.username}`) * 1.2 }))
    .sort((x, y) => y.score - x.score);
  const n = a.v1 ? pick(`nf:${a.username}`, 1, 4) : pick(`nf:${a.username}`, 4, 9);
  for (const { b } of ranked.slice(0, n)) {
    const from = Math.max(a.joinedTs, b.joinedTs) + 3 * 3_600_000;
    if (from >= LATEST) continue;
    const ts =
      from +
      Math.floor(unit(`fts:${a.username}:${b.username}`) * Math.min(20 * DAY, LATEST - from));
    followRows.push({ follower: a.id, target: b.id, ts });
  }
}

const likeTime = (key, after, joined) => {
  const from = Math.max(after + 30 * 60_000, joined + 3_600_000);
  if (from >= LATEST) return null;
  return from + Math.floor(unit(key) * Math.min(12 * DAY, LATEST - from));
};

const reviewLikeRows = [];
for (const author of users) {
  for (const r of author.reviews) {
    const info = reviewIndex.get(`${author.username}|${r.slug}`);
    const n = Math.max(0, Math.round(unit(`nrl:${info.id}`) * 4 + (info.len > 400 ? 1.5 : 0) - 1));
    const likers = everyone
      .filter((b) => b !== author)
      .map((b) => ({ b, score: affinity(author, b) + unit(`rl:${info.id}:${b.username}`) * 1.5 }))
      .sort((x, y) => y.score - x.score)
      .slice(0, n);
    for (const { b } of likers) {
      const ts = likeTime(`rlts:${info.id}:${b.username}`, info.ts, b.joinedTs);
      if (ts) reviewLikeRows.push({ user: b.id, review: info.id, ts });
    }
  }
}

const listLikeRows = [];
for (const owner of users) {
  for (const l of owner.lists) {
    const n = pick(`nll:${l.id}`, 1, 6);
    const likers = everyone
      .filter((b) => b !== owner)
      .map((b) => ({ b, score: affinity(owner, b) + unit(`ll:${l.id}:${b.username}`) * 1.5 }))
      .sort((x, y) => y.score - x.score)
      .slice(0, n);
    for (const { b } of likers) {
      const ts = likeTime(`llts:${l.id}:${b.username}`, l.ts, b.joinedTs);
      if (ts) listLikeRows.push({ user: b.id, list: l.id, ts });
    }
  }
}

const commentRows = [];
const seenComments = new Set();
for (const [who, author, slug, date, body] of comments) {
  const review = reviewIndex.get(`${author}|${slug}`);
  const commenter = accounts.get(who);
  if (!review) {
    fail(`Comment on missing review ${author}/${slug}`);
    continue;
  }
  if (!commenter) {
    fail(`Comment by unknown account ${who}`);
    continue;
  }
  if (who === author && !seenComments.has(`${author}|${slug}`))
    fail(`${who} opens the thread on their own review ${slug}`);
  seenComments.add(`${author}|${slug}`);
  if (!body || body.length > 2000) fail(`Bad comment by ${who} on ${slug}`);
  const ts = Math.max(
    at(date, `comment:${who}:${author}:${slug}`, 12, 23),
    review.ts + 40 * 60_000,
    commenter.joinedTs + 3_600_000,
  );
  commentRows.push({
    id: demoUuid(`comment:${who}:${author}:${slug}:${date}`),
    user: commenter.id,
    review: review.id,
    body,
    ts,
  });
}

const allTimes = [
  ...users.flatMap((p) => [
    ...[...p.entries.values()].map((e) => e.ts),
    ...p.reviews.map((r) => r.ts),
    ...p.lists.map((l) => l.ts),
  ]),
  ...commentRows.map((r) => r.ts),
];
if (Math.max(...allTimes) > LATEST) fail("Some demo activity is dated after 10 December 2026");

// Optional: check every slug against a local database.
if (process.argv.includes("--check-db")) {
  const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  const found = new Set(
    execFileSync(
      "psql",
      [
        url,
        "-X",
        "-A",
        "-t",
        "-c",
        "select slug from public.fragrances where coalesce(confidence, 'medium') <> 'low'",
      ],
      {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      },
    )
      .split("\n")
      .filter(Boolean),
  );
  for (const s of allSlugs)
    if (!found.has(s)) fail(`Perfume not in the catalogue (or low confidence): ${s}`);
}

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s) in data/demo/v2:\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

// ---------------------------------------------------------------------- SQL

const v1Ids = [...accounts.values()].filter((a) => a.v1).map((a) => a.id);
const allIds = [...accounts.values()].map((a) => a.id);

function header(step, what) {
  return [
    `-- SCENTLOG demo content, second wave — step ${step}: ${what}`,
    "-- GENERATED by scripts/demo/build-seed-v2.mjs from data/demo/v2/*.mjs; do not edit by hand.",
    "-- Docs: docs/contenido-demo.md. Remove all demo content with supabase/demo/remove-demo.sql.",
    "--",
    "-- Safe to run more than once. Only touches demo accounts (profiles.is_demo = true).",
    "-- One statement, all-or-nothing: any error undoes the whole step.",
    "do $seed$",
    "declare",
    "  missing text;",
    "  taken text;",
    "begin",
    "  -- Demo writes: ratings go to the demo aggregates and keep their dates.",
    "  perform set_config('scentlog.demo_seed', 'on', true);",
    "",
    "  if (select count(*) from public.profiles p",
    `      where p.is_demo and p.id = any (array[${v1Ids.map(q).join(", ")}]::uuid[])) < ${v1Ids.length} then`,
    "    raise exception 'Demo seed v2 aborted: load supabase/demo/seed-demo.sql first.';",
    "  end if;",
    "  if to_regclass('public.demo_personas') is null then",
    "    raise exception 'Demo seed v2 aborted: apply migration 20261229100000_demo_content_v2 first.';",
    "  end if;",
    "",
  ];
}

function slugCheck(slugs) {
  return [
    "  select string_agg(s, ', ') into missing",
    `  from unnest(array[${[...slugs].sort().map(q).join(", ")}]) s`,
    "  where not exists (select 1 from public.fragrances f where f.slug = s);",
    "  if missing is not null then",
    "    raise exception 'Demo seed v2 aborted: perfumes missing from the catalogue: %', missing;",
    "  end if;",
    "",
  ];
}

const requireAccounts = [
  "  if (select count(*) from public.profiles p",
  `      where p.is_demo and p.id = any (array[${allIds.map(q).join(", ")}]::uuid[])) < ${allIds.length} then`,
  "    raise exception 'Demo seed v2 aborted: run 1-accounts.sql first.';",
  "  end if;",
  "",
];

const footer = ["end", "$seed$;", ""];

/** Give activity-feed events created by the triggers the date of their action. */
const fixDates = [
  "  -- The triggers stamped the activity feed with the time of this script; give",
  "  -- each event the date of the action it describes. Demo rows only.",
  "  update public.activity_events ae set created_at = r.created_at",
  "  from public.reviews r",
  "  where ae.type = 'review' and ae.review_id = r.id",
  "    and ae.actor_id in (select id from public.profiles where is_demo);",
  "  update public.activity_events ae set created_at = l.created_at",
  "  from public.lists l",
  "  where ae.type = 'list' and ae.list_id = l.id",
  "    and ae.actor_id in (select id from public.profiles where is_demo);",
  "  update public.activity_events ae set created_at = rl.created_at",
  "  from public.review_likes rl",
  "  where ae.type = 'review_like' and ae.review_id = rl.review_id and ae.actor_id = rl.user_id",
  "    and ae.actor_id in (select id from public.profiles where is_demo);",
  "  update public.activity_events ae set created_at = ll.created_at",
  "  from public.list_likes ll",
  "  where ae.type = 'list_like' and ae.list_id = ll.list_id and ae.actor_id = ll.user_id",
  "    and ae.actor_id in (select id from public.profiles where is_demo);",
  "  update public.activity_events ae set created_at = f.created_at",
  "  from public.follows f",
  "  where ae.type = 'follow' and ae.actor_id = f.follower_id and ae.target_user_id = f.following_id",
  "    and ae.actor_id in (select id from public.profiles where is_demo);",
  "  update public.activity_events ae set created_at = p.created_at + interval '30 minutes'",
  "  from public.profiles p",
  "  where ae.type = 'favorite' and ae.actor_id = p.id and p.is_demo;",
  "",
];

const files = {};

// 1 — accounts, taste profiles, favourites ---------------------------------
{
  const w = header(1, "accounts and taste profiles");
  w.push(...slugCheck(new Set(users.flatMap((p) => p.favorites))));
  w.push(
    "  select string_agg(p.username, ', ') into taken",
    "  from public.profiles p",
    `  where p.username = any (array[${users.map((p) => q(p.username)).join(", ")}])`,
    `    and p.id <> all (array[${users.map((p) => q(p.id)).join(", ")}]::uuid[]);`,
    "  if taken is not null then",
    "    raise exception 'Demo seed v2 aborted: usernames already used by real accounts: %', taken;",
    "  end if;",
    "",
    "  -- No password, a reserved .invalid email domain and a permanent ban: nobody",
    "  -- can sign in as a demo account. handle_new_user() creates each profile.",
    "  insert into auth.users (",
    "    instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,",
    "    created_at, updated_at, banned_until, confirmation_token, recovery_token,",
    "    email_change_token_new, email_change, email_change_token_current, phone_change,",
    "    phone_change_token, reauthentication_token, is_sso_user, is_anonymous",
    "  ) values",
    users
      .map((p) => {
        const meta = JSON.stringify({
          username: p.username,
          display_name: p.displayName,
          locale: p.locale,
          scentlog_demo: true,
        });
        const app = JSON.stringify({
          provider: "email",
          providers: ["email"],
          scentlog_demo: true,
        });
        return `    ('00000000-0000-0000-0000-000000000000', ${q(p.id)}, 'authenticated', 'authenticated', ${q(`${p.username}@${DEMO_EMAIL_DOMAIN}`)}, '', ${q(app)}::jsonb, ${q(meta)}::jsonb, ${q(iso(p.joinedTs))}, ${q(iso(p.joinedTs))}, '2999-12-31 00:00:00+00', '', '', '', '', '', '', '', '', false, false)`;
      })
      .join(",\n"),
    "  on conflict (id) do nothing;",
    "",
    "  update public.profiles p",
    "  set is_demo = true, display_name = v.display_name, bio = v.bio, location = v.location,",
    "      locale = v.locale, created_at = v.created_at::timestamptz",
    "  from (values",
    users
      .map(
        (p) =>
          `    (${q(p.id)}::uuid, ${q(p.username)}, ${q(p.displayName)}, ${q(p.bio)}, ${q(p.location)}, ${q(p.locale)}, ${q(iso(p.joinedTs))})`,
      )
      .join(",\n"),
    "  ) v(id, username, display_name, bio, location, locale, created_at)",
    "  where p.id = v.id and p.username = v.username;",
    "",
    ...requireAccounts,
    "  -- Taste profiles for demo_fill_ratings(): demo accounts only.",
    "  insert into public.demo_personas as dp (profile_id, archetype, segments, liked_brands, liked_accords,",
    "                                    disliked_accords, bias, reach, active_from, active_to, batch)",
    "  select p.id, v.archetype, v.segments, v.brands, v.accords, v.disliked, v.bias, v.reach,",
    "         least(p.created_at::date, date '2026-12-10'), date '2026-12-10', v.batch",
    "  from (values",
    [...accounts.values()]
      .map((a) => {
        const t = a.taste;
        return `    (${q(a.id)}::uuid, ${q(t.archetype)}, ${arr(t.segments)}, ${arr(t.brands)}, ${arr(t.accords)}, ${arr(t.disliked)}, ${num(t.bias ?? 0)}::numeric, ${num(t.reach ?? 0.05)}::numeric, ${q(a.v1 ? "v1" : "v2")})`;
      })
      .join(",\n"),
    "  ) v(id, archetype, segments, brands, accords, disliked, bias, reach, batch)",
    "  join public.profiles p on p.id = v.id and p.is_demo",
    "  on conflict (profile_id) do update",
    "  set archetype = excluded.archetype, segments = excluded.segments,",
    "      liked_brands = excluded.liked_brands, liked_accords = excluded.liked_accords,",
    "      disliked_accords = excluded.disliked_accords, bias = excluded.bias, reach = excluded.reach,",
    "      active_from = excluded.active_from, active_to = excluded.active_to, batch = excluded.batch;",
    "",
    "  -- Favourites need the perfume in the collection; they are added after it.",
    "  insert into public.user_fragrances (user_id, fragrance_id, status, rating, added_on, created_at, updated_at, rated_at)",
    "  select v.user_id::uuid, f.id, v.status::public.diary_status, v.rating::numeric, v.ts::timestamptz::date,",
    "         v.ts::timestamptz, v.ts::timestamptz, case when v.rating is null then null else v.ts::timestamptz end",
    "  from (values",
    users
      .flatMap((p) =>
        p.favorites.map((slug) => {
          const e = p.entries.get(slug);
          return `    (${q(p.id)}, ${q(slug)}, ${q(e.status)}, ${num(e.rating)}, ${q(iso(e.ts))})`;
        }),
      )
      .join(",\n"),
    "  ) v(user_id, slug, status, rating, ts)",
    "  join public.fragrances f on f.slug = v.slug",
    "  on conflict (user_id, fragrance_id) do nothing;",
    "",
    "  insert into public.profile_favorites (user_id, fragrance_id, position)",
    "  select v.user_id::uuid, f.id, v.position",
    "  from (values",
    users
      .flatMap((p) => p.favorites.map((slug, i) => `    (${q(p.id)}, ${q(slug)}, ${i + 1})`))
      .join(",\n"),
    "  ) v(user_id, slug, position)",
    "  join public.fragrances f on f.slug = v.slug",
    "  where not exists (select 1 from public.profile_favorites pf where pf.user_id = v.user_id::uuid);",
    "",
    ...fixDates,
    "  set local session_replication_role = replica;",
    "  update public.profiles p set updated_at = p.created_at",
    `  where p.is_demo and p.id = any (array[${users.map((p) => q(p.id)).join(", ")}]::uuid[]);`,
    "  set local session_replication_role = origin;",
    "",
    ...footer,
  );
  files["1-accounts.sql"] = w;
}

// 2 — collection entries and reviews ---------------------------------------
{
  const w = header(2, "collections and reviews");
  w.push(...requireAccounts);
  w.push(...slugCheck(new Set(users.flatMap((p) => [...p.entries.keys()]))));
  w.push(
    "  insert into public.user_fragrances (user_id, fragrance_id, status, rating, added_on, created_at, updated_at, rated_at)",
    "  select v.user_id::uuid, f.id, v.status::public.diary_status, v.rating::numeric, v.ts::timestamptz::date,",
    "         v.ts::timestamptz, v.ts::timestamptz, case when v.rating is null then null else v.ts::timestamptz end",
    "  from (values",
    users
      .flatMap((p) =>
        [...p.entries].map(
          ([slug, e]) =>
            `    (${q(p.id)}, ${q(slug)}, ${q(e.status)}, ${num(e.rating)}, ${q(iso(e.ts))})`,
        ),
      )
      .join(",\n"),
    "  ) v(user_id, slug, status, rating, ts)",
    "  join public.fragrances f on f.slug = v.slug",
    "  on conflict (user_id, fragrance_id) do nothing;",
    "",
    "  insert into public.reviews (id, user_id, fragrance_id, body, longevity, projection, sillage,",
    "                              versatility, value, language, created_at, updated_at)",
    "  select v.id::uuid, v.user_id::uuid, f.id, v.body, v.longevity, v.projection, v.sillage,",
    "         v.versatility, v.value, v.language, v.ts::timestamptz, v.ts::timestamptz",
    "  from (values",
    users
      .flatMap((p) =>
        p.reviews.map(
          (r) =>
            `    (${q(r.id)}, ${q(p.id)}, ${q(r.slug)}, ${q(r.body)}, ${DIMENSIONS.map((d) => num(r.dims?.[d])).join(", ")}, ${q(r.lang)}, ${q(iso(r.ts))})`,
        ),
      )
      .join(",\n"),
    "  ) v(id, user_id, slug, body, longevity, projection, sillage, versatility, value, language, ts)",
    "  join public.fragrances f on f.slug = v.slug",
    "  on conflict do nothing;",
    "",
    ...fixDates,
    "  set local session_replication_role = replica;",
    "  update public.reviews r set updated_at = r.created_at",
    "  where r.user_id in (select id from public.profiles where is_demo) and r.updated_at > r.created_at;",
    "  set local session_replication_role = origin;",
    "",
    ...footer,
  );
  files["2-reviews.sql"] = w;
}

// 3 — lists -------------------------------------------------------------------
{
  const w = header(3, "themed lists");
  w.push(...requireAccounts);
  w.push(
    ...slugCheck(new Set(users.flatMap((p) => p.lists.flatMap((l) => l.items.map(([s]) => s))))),
  );
  w.push(
    "  insert into public.lists (id, user_id, title, description, is_public, is_ranked, created_at, updated_at)",
    "  values",
    users
      .flatMap((p) =>
        p.lists.map(
          (l) =>
            `    (${q(l.id)}, ${q(p.id)}, ${q(l.title)}, ${q(l.description)}, true, ${l.ranked}, ${q(iso(l.ts))}, ${q(iso(l.ts))})`,
        ),
      )
      .join(",\n"),
    "  on conflict (id) do nothing;",
    "",
    "  insert into public.list_fragrances (list_id, fragrance_id, position, note, added_at)",
    "  select v.list_id::uuid, f.id, v.position, v.note, v.ts::timestamptz",
    "  from (values",
    users
      .flatMap((p) =>
        p.lists.flatMap((l) =>
          l.items.map(
            ([slug, note], i) =>
              `    (${q(l.id)}, ${q(slug)}, ${i}, ${q(note ?? null)}, ${q(iso(l.ts + i * 60_000))})`,
          ),
        ),
      )
      .join(",\n"),
    "  ) v(list_id, slug, position, note, ts)",
    "  join public.fragrances f on f.slug = v.slug",
    "  where not exists (select 1 from public.list_fragrances lf where lf.list_id = v.list_id::uuid and lf.fragrance_id = f.id);",
    "",
    ...fixDates,
    "  set local session_replication_role = replica;",
    "  update public.lists l set updated_at = l.created_at + interval '15 minutes'",
    `  where l.id = any (array[${users.flatMap((p) => p.lists.map((l) => q(l.id))).join(", ")}]::uuid[]);`,
    "  set local session_replication_role = origin;",
    "",
    ...footer,
  );
  files["3-lists.sql"] = w;
}

// 4 — social ------------------------------------------------------------------
{
  const w = header(4, "follows, likes and comments between demo accounts");
  w.push(...requireAccounts);
  w.push(
    "  insert into public.follows (follower_id, following_id, created_at)",
    "  select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values",
    followRows.map((r) => `    (${q(r.follower)}, ${q(r.target)}, ${q(iso(r.ts))})`).join(",\n"),
    "  ) v(a, b, ts)",
    "  on conflict do nothing;",
    "",
    "  -- Only on reviews and lists that exist (steps 2 and 3).",
    "  insert into public.review_likes (user_id, review_id, created_at)",
    "  select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values",
    reviewLikeRows.map((r) => `    (${q(r.user)}, ${q(r.review)}, ${q(iso(r.ts))})`).join(",\n"),
    "  ) v(a, b, ts)",
    "  where exists (select 1 from public.reviews r where r.id = v.b::uuid)",
    "  on conflict do nothing;",
    "",
    "  insert into public.list_likes (user_id, list_id, created_at)",
    "  select v.a::uuid, v.b::uuid, v.ts::timestamptz from (values",
    listLikeRows.map((r) => `    (${q(r.user)}, ${q(r.list)}, ${q(iso(r.ts))})`).join(",\n"),
    "  ) v(a, b, ts)",
    "  where exists (select 1 from public.lists l where l.id = v.b::uuid)",
    "  on conflict do nothing;",
    "",
    "  insert into public.review_comments (id, review_id, user_id, body, created_at, updated_at)",
    "  select v.id::uuid, v.review_id::uuid, v.user_id::uuid, v.body, v.ts::timestamptz, v.ts::timestamptz",
    "  from (values",
    commentRows
      .map((c) => `    (${q(c.id)}, ${q(c.review)}, ${q(c.user)}, ${q(c.body)}, ${q(iso(c.ts))})`)
      .join(",\n"),
    "  ) v(id, review_id, user_id, body, ts)",
    "  where exists (select 1 from public.reviews r where r.id = v.review_id::uuid)",
    "  on conflict (id) do nothing;",
    "",
    ...fixDates,
    "  set local session_replication_role = replica;",
    "  update public.review_comments c set updated_at = c.created_at",
    "  where c.user_id in (select id from public.profiles where is_demo) and c.updated_at > c.created_at;",
    "  set local session_replication_role = origin;",
    "",
    ...footer,
  );
  files["4-social.sql"] = w;
}

// 5 — generated ratings and wishlists -----------------------------------------
{
  const w = header(5, "extra demo ratings and wishlists");
  w.push(...requireAccounts);
  w.push(
    "  -- Ratings: every perfume that is not low-confidence gets at least two demo",
    "  -- ratings, chosen and scored from each account's taste profile. Repeating",
    "  -- this step adds nothing new. Batches keep each statement small.",
    "  perform public.demo_fill_ratings(1200, 2);",
    "  perform public.demo_fill_ratings(1200, 2);",
    "  perform public.demo_fill_ratings(1200, 2);",
    "  perform public.demo_fill_ratings(null, 2);",
    "",
    "  -- Wishlists: a few perfumes from brands or accords each account likes.",
    "  perform set_config('scentlog.demo_seed', 'on', true);",
    "  insert into public.user_fragrances (user_id, fragrance_id, status, rating, added_on, created_at, updated_at)",
    "  select c.profile_id, c.fid, 'wishlist', null, c.ts::date, c.ts, c.ts",
    "  from (",
    "    select dp.profile_id, f.id as fid,",
    "           greatest(p.created_at + interval '1 day',",
    "                    dp.active_from::timestamptz + (dp.active_to - dp.active_from)",
    "                      * public.demo_unit(dp.profile_id::text || f.id::text || ':wish') * interval '1 day') as ts,",
    "           row_number() over (partition by dp.profile_id",
    "                              order by public.demo_unit(dp.profile_id::text || f.id::text || ':wl')) as rn,",
    "           3 + floor(public.demo_unit(dp.profile_id::text || ':nwish') * 6)::int as quota",
    "    from public.demo_personas dp",
    "    join public.profiles p on p.id = dp.profile_id and p.is_demo",
    "    join public.fragrances f on coalesce(f.confidence, 'medium') <> 'low'",
    "    join public.brands b on b.id = f.brand_id",
    "    where (b.slug = any (dp.liked_brands) or f.accords && dp.liked_accords)",
    "      and not (f.accords && dp.disliked_accords)",
    "  ) c",
    "  -- The same candidates every run (perfumes already in the collection are",
    "  -- skipped by the conflict), so repeating this step adds nothing.",
    "  where c.rn <= c.quota and c.ts < date '2026-12-11'",
    "  on conflict (user_id, fragrance_id) do nothing;",
    "",
    ...footer,
  );
  files["5-ratings.sql"] = w;
}

mkdirSync(outDir, { recursive: true });
// An empty VALUES list is a syntax error: drop the statements that have no rows.
const dropEmpty = (text) =>
  text.replace(/\n {2}insert into [^;]*?\(values\n\n {2}\) v\([^;]*?;\n/g, "\n");
for (const [name, lines] of Object.entries(files))
  writeFileSync(join(outDir, name), dropEmpty(lines.join("\n")));

const n = (f) => users.reduce((s, p) => s + f(p), 0);
console.log(
  `✓ supabase/demo/v2: ${users.length} new accounts (+${v1Ids.length} taste profiles), ` +
    `${n((p) => p.entries.size)} collection entries, ${n((p) => p.reviews.length)} reviews, ` +
    `${n((p) => p.lists.length)} lists, ${followRows.length} follows, ` +
    `${reviewLikeRows.length} review likes, ${listLikeRows.length} list likes, ` +
    `${commentRows.length} comments, ${allSlugs.size} different perfumes.`,
);
