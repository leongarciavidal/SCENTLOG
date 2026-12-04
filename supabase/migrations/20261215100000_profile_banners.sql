-- =============================================================================
-- SCENTLOG — Profile banners
-- -----------------------------------------------------------------------------
--   profiles  + banner_path        file inside the "profile-banners" bucket,
--                                  always within the owner's own folder
--             + banner_position_x  horizontal focal point, 0–100 (%)
--             + banner_position_y  vertical focal point, 0–100 (%)
--   storage   NEW bucket "profile-banners": public read, 8 MB, JPEG/PNG/WebP;
--             each user writes, lists and deletes only inside "<their uid>/".
-- The path (not a URL) is stored so a banner can never point at an image
-- outside our storage. Existing rows are untouched (new columns are null/50).
-- =============================================================================

alter table public.profiles
  add column banner_path text,
  add column banner_position_x smallint not null default 50,
  add column banner_position_y smallint not null default 50,
  add constraint profiles_banner_path_own_folder
    check (banner_path is null or banner_path ~ ('^' || id::text || '/[0-9]{1,20}\.(webp|jpg|png)$')),
  add constraint profiles_banner_position_range
    check (banner_position_x between 0 and 100 and banner_position_y between 0 and 100);

grant update (banner_path, banner_position_x, banner_position_y)
  on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('profile-banners', 'profile-banners', true, 8388608,
    array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Users upload banners to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-banners'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users update banners in their own folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-banners'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'profile-banners'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users delete banners in their own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-banners'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users list banners in their own folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-banners'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
