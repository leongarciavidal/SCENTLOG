-- =============================================================================
-- Rating activity
-- -----------------------------------------------------------------------------
-- Rating (or re-rating) a fragrance already in the diary/collection now shows
-- up in the activity feed as its own event. Only the latest rating of an entry
-- is kept as an event, so changing your mind does not flood followers' feeds.
-- A first rating given when the entry is created is already shown on the
-- "added to collection" event, so it does not create a second one.
-- =============================================================================

alter type public.activity_type add value if not exists 'rating';

create or replace function public.on_user_fragrance_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.refresh_fragrance_diary_stats(new.fragrance_id);
  end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.fragrance_id <> new.fragrance_id) then
    perform public.refresh_fragrance_diary_stats(old.fragrance_id);
  end if;

  -- Activity: log new public entries; drop events when an entry turns private.
  if tg_op = 'INSERT' and not new.is_private then
    insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id)
    values (new.user_id, 'diary_entry', new.fragrance_id, new.id);
  elsif tg_op = 'UPDATE' and new.is_private and not old.is_private then
    delete from public.activity_events where user_fragrance_id = new.id;
  elsif tg_op = 'UPDATE' and not new.is_private
        and new.rating is not null and new.rating is distinct from old.rating then
    delete from public.activity_events where user_fragrance_id = new.id and type = 'rating';
    insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id)
    values (new.user_id, 'rating', new.fragrance_id, new.id);
  elsif tg_op = 'UPDATE' and new.rating is null and old.rating is not null then
    delete from public.activity_events where user_fragrance_id = new.id and type = 'rating';
  end if;

  return coalesce(new, old);
end;
$$;
