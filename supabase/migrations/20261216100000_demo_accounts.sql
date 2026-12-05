-- =============================================================================
-- SCENTLOG — Demo accounts
-- -----------------------------------------------------------------------------
--   profiles + is_demo   true for example accounts created by the team to show
--                        how the platform works. Everything they publish
--                        (reviews, ratings, collections, lists, likes, follows)
--                        is identified through its author.
-- Only the database owner can set it: users have no grant on this column, so
-- nobody can mark or unmark themselves. Existing profiles stay false.
-- The app labels demo accounts visibly, keeps them out of search engines, and
-- supabase/demo/remove-demo.sql deletes them with everything they created.
-- =============================================================================

alter table public.profiles
  add column is_demo boolean not null default false;

comment on column public.profiles.is_demo is
  'Example account created by the SCENTLOG team (labelled "Demo" in the app). See supabase/demo/.';

create index profiles_is_demo_idx on public.profiles (is_demo) where is_demo;
