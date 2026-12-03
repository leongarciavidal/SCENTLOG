-- =============================================================================
-- Lists for creators: an optional link to the video or post the list goes with
-- =============================================================================
-- Additive only: three nullable columns. Existing lists keep working as before
-- (all three stay null). Visibility is unchanged: the columns live on
-- public.lists, so the existing RLS policies (public, or owner only) apply.
-- Nothing is embedded or fetched: the site only shows a link.

alter table public.lists
  add column if not exists video_url text,
  add column if not exists video_title text,
  add column if not exists video_platform text;

-- Only plain web links (never javascript:, data:, …), with sensible lengths.
alter table public.lists
  drop constraint if exists lists_video_url_format,
  add constraint lists_video_url_format
    check (video_url is null or (video_url ~* '^https?://[^\s/]+\.[^\s]+$' and char_length(video_url) <= 500));

alter table public.lists
  drop constraint if exists lists_video_title_length,
  add constraint lists_video_title_length
    check (video_title is null or char_length(video_title) between 1 and 200);

alter table public.lists
  drop constraint if exists lists_video_platform_values,
  add constraint lists_video_platform_values
    check (video_platform is null or video_platform in ('youtube', 'tiktok', 'instagram', 'other'));

-- A title or platform without a link would point nowhere.
alter table public.lists
  drop constraint if exists lists_video_needs_url,
  add constraint lists_video_needs_url
    check (video_url is not null or (video_title is null and video_platform is null));

-- Owners may write the new columns (column grants, like the existing ones).
grant insert (video_url, video_title, video_platform) on public.lists to authenticated;
grant update (video_url, video_title, video_platform) on public.lists to authenticated;
