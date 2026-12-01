-- =============================================================================
-- Tags on collection entries
-- -----------------------------------------------------------------------------
-- The same tag vocabulary used by diary logs can now be added to fragrances in
-- the collection / wishlist ("invierno", "oficina"...). The profile Tags tab
-- merges both. Same validation as diary logs; users write only their own rows.
-- =============================================================================

alter table public.user_fragrances
  add column tags text[] not null default '{}',
  add constraint user_fragrances_tags_valid check (public.tags_are_valid(tags));

create index user_fragrances_tags_idx on public.user_fragrances using gin (tags);

grant insert (tags) on public.user_fragrances to authenticated;
grant update (tags) on public.user_fragrances to authenticated;
