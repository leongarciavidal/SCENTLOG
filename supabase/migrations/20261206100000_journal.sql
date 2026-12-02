-- =============================================================================
-- SCENTLOG JOURNAL — editorial news
-- -----------------------------------------------------------------------------
-- Articles go through an editorial workflow and are NEVER public until an
-- admin publishes them:
--   pending → approved → published   (or rejected / archived)
--
-- Visibility rules (RLS):
--   * news_articles:      everyone reads PUBLISHED rows; admins read/write all.
--   * article ↔ fragrance / brand links: visible when the article is visible.
--   * news_sources, news_fetch_logs: admins only.
-- Automatic collection (a later phase) writes with the service role on the
-- server; that key never reaches the browser.
--
-- Copyright: articles are original texts written from a source's headline and
-- summary, always credited with a link (source_name + source_url). No source
-- images are stored; the UI renders a typographic cover.
-- =============================================================================

-- "journal" and "news" become app routes, so they can no longer be usernames.
create or replace function public.is_reserved_username(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(name) = any (array[
    'admin', 'administrator', 'api', 'auth', 'about', 'account', 'brands',
    'brand', 'discover', 'explore', 'feed', 'fragrances', 'fragrance', 'help',
    'home', 'lists', 'list', 'login', 'logout', 'me', 'members', 'new',
    'notes', 'perfumers', 'perfumer', 'privacy', 'profile', 'reviews',
    'review', 'scentlog', 'search', 'settings', 'signin', 'signup', 'support',
    'terms', 'user', 'users', 'en', 'es', 'diary', 'activity', 'popular',
    'journal', 'news'
  ]);
$$;

create type public.news_status as enum
  ('pending', 'approved', 'published', 'rejected', 'archived');

create type public.news_category as enum
  ('new_releases', 'industry', 'trends', 'niche', 'ingredients', 'events');

-- -----------------------------------------------------------------------------
-- Sources (RSS feeds / official APIs). A source can only be switched on once
-- its terms of use have been checked and noted.
-- -----------------------------------------------------------------------------
create table public.news_sources (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 1 and 80),
  homepage_url     text not null check (homepage_url ~ '^https://'),
  feed_url         text unique check (feed_url ~ '^https://'),
  language         text not null default 'en' check (language in ('en', 'es', 'fr', 'it', 'de')),
  is_active        boolean not null default false,
  terms_url        text check (terms_url ~ '^https://'),
  terms_checked_on date,
  terms_notes      text check (char_length(terms_notes) <= 1000),
  last_fetched_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint news_sources_terms_before_active
    check (not is_active or (terms_checked_on is not null and feed_url is not null))
);

create trigger news_sources_set_updated_at
  before update on public.news_sources
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Articles. Texts live side by side in both languages, like the catalogue.
-- Body: plain text, paragraphs separated by a blank line.
-- -----------------------------------------------------------------------------
create table public.news_articles (
  id                  uuid primary key default gen_random_uuid(),
  slug                text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  status              public.news_status not null default 'pending',
  category            public.news_category not null,
  is_featured         boolean not null default false,
  -- Sample content for local development; shown with a DEMO label.
  is_demo             boolean not null default false,
  -- Written with AI assistance (always reviewed by an admin before publishing).
  ai_assisted         boolean not null default false,
  title_en            text check (char_length(title_en) between 1 and 200),
  title_es            text check (char_length(title_es) between 1 and 200),
  excerpt_en          text check (char_length(excerpt_en) between 1 and 400),
  excerpt_es          text check (char_length(excerpt_es) between 1 and 400),
  body_en             text check (char_length(body_en) between 1 and 20000),
  body_es             text check (char_length(body_es) between 1 and 20000),
  source_id           uuid references public.news_sources (id) on delete set null,
  source_name         text check (char_length(source_name) between 1 and 120),
  source_url          text check (source_url ~ '^https?://'),
  source_published_at timestamptz,
  published_at        timestamptz,
  reviewed_by         uuid references public.profiles (id) on delete set null,
  reviewed_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- Nothing goes live half-written or without its credit.
  constraint news_articles_complete_when_published check (
    status <> 'published' or (
      published_at is not null
      and title_en is not null and title_es is not null
      and excerpt_en is not null and excerpt_es is not null
      and body_en is not null and body_es is not null
      and (is_demo or (source_name is not null and source_url is not null))
    )
  ),
  -- At least one language has a headline from the start.
  constraint news_articles_has_title check (title_en is not null or title_es is not null)
);

create index news_articles_published_idx
  on public.news_articles (published_at desc) where status = 'published';
create index news_articles_category_idx
  on public.news_articles (category, published_at desc) where status = 'published';
create index news_articles_status_idx on public.news_articles (status, created_at desc);
create index news_articles_source_idx on public.news_articles (source_id);
create unique index news_articles_source_url_key
  on public.news_articles (source_url) where source_url is not null;

-- Keeps the review trail and the publication date consistent.
create or replace function public.news_articles_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status <> 'pending' then
      new.reviewed_by = coalesce((select auth.uid()), new.reviewed_by);
      new.reviewed_at = now();
    end if;
    if new.status = 'published' and new.published_at is null then
      new.published_at = now();
    end if;
  end if;
  return new;
end;
$$;

create trigger news_articles_before_write
  before insert or update on public.news_articles
  for each row execute function public.news_articles_before_write();

-- -----------------------------------------------------------------------------
-- Links to the catalogue (only real fragrances and houses).
-- -----------------------------------------------------------------------------
create table public.news_article_fragrances (
  article_id   uuid not null references public.news_articles (id) on delete cascade,
  fragrance_id uuid not null references public.fragrances (id) on delete cascade,
  primary key (article_id, fragrance_id)
);
create index news_article_fragrances_fragrance_idx
  on public.news_article_fragrances (fragrance_id);

create table public.news_article_brands (
  article_id uuid not null references public.news_articles (id) on delete cascade,
  brand_id   uuid not null references public.brands (id) on delete cascade,
  primary key (article_id, brand_id)
);
create index news_article_brands_brand_idx on public.news_article_brands (brand_id);

-- -----------------------------------------------------------------------------
-- Fetch log: one row per collection run and source.
-- -----------------------------------------------------------------------------
create table public.news_fetch_logs (
  id               uuid primary key default gen_random_uuid(),
  source_id        uuid references public.news_sources (id) on delete set null,
  started_at       timestamptz not null default now(),
  finished_at      timestamptz,
  status           text not null default 'running'
    check (status in ('running', 'ok', 'partial', 'error')),
  items_found      integer not null default 0 check (items_found >= 0),
  items_new        integer not null default 0 check (items_new >= 0),
  items_duplicate  integer not null default 0 check (items_duplicate >= 0),
  ai_input_tokens  integer not null default 0 check (ai_input_tokens >= 0),
  ai_output_tokens integer not null default 0 check (ai_output_tokens >= 0),
  error            text check (char_length(error) <= 2000)
);
create index news_fetch_logs_started_idx on public.news_fetch_logs (started_at desc);
create index news_fetch_logs_source_idx on public.news_fetch_logs (source_id);

-- -----------------------------------------------------------------------------
-- Row level security
-- -----------------------------------------------------------------------------
alter table public.news_sources enable row level security;
alter table public.news_articles enable row level security;
alter table public.news_article_fragrances enable row level security;
alter table public.news_article_brands enable row level security;
alter table public.news_fetch_logs enable row level security;

create policy "Published articles are public; admins see all" on public.news_articles
  for select to anon, authenticated
  using (status = 'published' or (select public.is_admin()));
create policy "Admins add articles" on public.news_articles
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit articles" on public.news_articles
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete articles" on public.news_articles
  for delete to authenticated using ((select public.is_admin()));

create policy "Article fragrances follow the article" on public.news_article_fragrances
  for select to anon, authenticated
  using (exists (select 1 from public.news_articles a where a.id = article_id));
create policy "Admins link fragrances" on public.news_article_fragrances
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins unlink fragrances" on public.news_article_fragrances
  for delete to authenticated using ((select public.is_admin()));

create policy "Article brands follow the article" on public.news_article_brands
  for select to anon, authenticated
  using (exists (select 1 from public.news_articles a where a.id = article_id));
create policy "Admins link brands" on public.news_article_brands
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins unlink brands" on public.news_article_brands
  for delete to authenticated using ((select public.is_admin()));

create policy "Admins manage sources" on public.news_sources
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Admins read fetch logs" on public.news_fetch_logs
  for select to authenticated using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Privileges (RLS above decides which rows; these decide which actions)
-- -----------------------------------------------------------------------------
revoke all on public.news_sources, public.news_articles, public.news_article_fragrances,
  public.news_article_brands, public.news_fetch_logs from anon, authenticated;

grant select on public.news_articles, public.news_article_fragrances, public.news_article_brands
  to anon, authenticated;

grant insert (slug, status, category, is_featured, ai_assisted, title_en, title_es,
              excerpt_en, excerpt_es, body_en, body_es, source_id, source_name, source_url,
              source_published_at, published_at)
  on public.news_articles to authenticated;
grant update (slug, status, category, is_featured, title_en, title_es, excerpt_en, excerpt_es,
              body_en, body_es, source_name, source_url, source_published_at, published_at)
  on public.news_articles to authenticated;
grant delete on public.news_articles to authenticated;

grant insert, delete on public.news_article_fragrances, public.news_article_brands
  to authenticated;

grant select, insert, delete on public.news_sources to authenticated;
grant update (name, homepage_url, feed_url, language, is_active, terms_url, terms_checked_on,
              terms_notes)
  on public.news_sources to authenticated;

grant select on public.news_fetch_logs to authenticated;

grant all on public.news_sources, public.news_articles, public.news_article_fragrances,
  public.news_article_brands, public.news_fetch_logs to service_role;
