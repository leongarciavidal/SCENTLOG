-- =============================================================================
-- Automatic review translations
-- -----------------------------------------------------------------------------
-- One original per review (reviews.body, never modified here) and at most one
-- stored translation per (review, target language), generated on demand by
-- the server and reused by every visitor.
--
--   * reviews.language: the original's language, detected by the server on
--     the first translation request. Not writable by users (column grants).
--   * review_translations.status: 'pending' (claimed by one server request,
--     so simultaneous visitors never trigger two translations), 'done' or
--     'failed' (retried a few times, never replaced by invented text).
--   * Editing a review's text deletes its translations and its language, so
--     they are regenerated from the new text.
--
-- Visitors read only finished translations. Only the server (service role)
-- writes; users cannot create or change translations.
-- =============================================================================

alter table public.reviews
  add column language text check (language is null or language ~ '^[a-z]{2}$');

create table public.review_translations (
  review_id        uuid not null references public.reviews (id) on delete cascade,
  target_language  text not null check (target_language ~ '^[a-z]{2}$'),
  status           text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  translated_body  text check (char_length(translated_body) <= 20000),
  source_language  text check (source_language is null or source_language ~ '^[a-z]{2}$'),
  model            text,
  attempts         integer not null default 0 check (attempts >= 0),
  error            text check (char_length(error) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (review_id, target_language),
  constraint review_translations_done_has_text
    check (status <> 'done' or translated_body is not null)
);

create trigger review_translations_set_updated_at
  before update on public.review_translations
  for each row execute function public.set_updated_at();

-- A new text invalidates the language and every translation of the old one.
create or replace function public.reviews_reset_translations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.body is distinct from old.body then
    new.language = null;
    delete from public.review_translations where review_id = new.id;
  end if;
  return new;
end;
$$;

create trigger reviews_reset_translations
  before update of body on public.reviews
  for each row execute function public.reviews_reset_translations();

alter table public.review_translations enable row level security;

create policy "Finished translations are public" on public.review_translations
  for select to anon, authenticated
  using (status = 'done');

revoke all on public.review_translations from anon, authenticated;
grant select (review_id, target_language, translated_body, source_language)
  on public.review_translations to anon, authenticated;
grant all on public.review_translations to service_role;
