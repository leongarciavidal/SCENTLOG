-- =============================================================================
-- SCENTLOG — Photos in reviews
-- -----------------------------------------------------------------------------
--   review_photos  NEW: a user's own photos attached to their review. Each row
--                  points at two files in the "review-photos" bucket: a large
--                  version (≤ 1600 px) and a thumbnail (≤ 640 px), both made
--                  in the browser and checked on the server. Paths, never
--                  URLs or Base64, and always inside
--                  "<user id>/<review id>/" so a row cannot point elsewhere.
--   storage        NEW bucket "review-photos": public read (reviews are
--                  public), 3 MB, JPEG/WebP; users write, list and delete only
--                  in their own folder; admins can delete (moderation).
-- Limits: 6 photos per review, 60 uploads per user per hour.
-- Rows go away with their review (cascade); the files are removed by the app
-- (author, admin, account deletion) and orphans are pruned on the next upload.
-- =============================================================================

create table public.review_photos (
  id            uuid primary key default gen_random_uuid(),
  review_id     uuid not null references public.reviews (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  fragrance_id  uuid not null references public.fragrances (id) on delete cascade,
  path          text not null,
  thumb_path    text not null,
  width         smallint not null,
  height        smallint not null,
  position      smallint not null default 0,
  created_at    timestamptz not null default now(),

  constraint review_photos_path_own_folder check (
    path ~ ('^' || user_id::text || '/' || review_id::text || '/[0-9a-f-]{36}\.(webp|jpg)$')
  ),
  constraint review_photos_thumb_own_folder check (
    thumb_path ~ ('^' || user_id::text || '/' || review_id::text || '/[0-9a-f-]{36}-t\.(webp|jpg)$')
  ),
  constraint review_photos_size_range check (
    width between 1 and 4000 and height between 1 and 4000
  ),
  constraint review_photos_position_range check (position between 0 and 99)
);

create index review_photos_review_idx on public.review_photos (review_id, position);
create index review_photos_fragrance_recent_idx on public.review_photos (fragrance_id, created_at desc);
create index review_photos_user_idx on public.review_photos (user_id);

-- The photo must belong to the author's own review; the fragrance is copied
-- from the review, and a review holds at most 6 photos.
create or replace function public.review_photos_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  r record;
begin
  select user_id, fragrance_id into r from public.reviews where id = new.review_id;
  if r is null or r.user_id <> new.user_id then
    raise exception 'photo must belong to the author''s review' using errcode = '42501';
  end if;
  new.fragrance_id := r.fragrance_id;
  if tg_op = 'INSERT' and (
    select count(*) from public.review_photos where review_id = new.review_id
  ) >= 6 then
    raise exception 'a review holds at most 6 photos' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger review_photos_check
  before insert or update of review_id, user_id on public.review_photos
  for each row execute function public.review_photos_check();

create trigger rate_limit_review_photos before insert on public.review_photos
  for each row execute function public.enforce_rate_limit('60', '1 hour', 'user_id');

alter table public.review_photos enable row level security;

-- Visible exactly when its review is visible (reviews' own policies apply).
create policy "Review photos follow their review" on public.review_photos
  for select to anon, authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id));
create policy "Users add photos to their own reviews" on public.review_photos
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users reorder their own photos" on public.review_photos
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users delete their own photos" on public.review_photos
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

grant select on public.review_photos to anon, authenticated;
grant insert (id, review_id, user_id, fragrance_id, path, thumb_path, width, height, position)
  on public.review_photos to authenticated;
grant update (position) on public.review_photos to authenticated;
grant delete on public.review_photos to authenticated;
grant all on public.review_photos to service_role;

-- -----------------------------------------------------------------------------
-- Storage
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('review-photos', 'review-photos', true, 3145728, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "Users upload review photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'review-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users list review photos in their own folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'review-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users and admins delete review photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'review-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );
