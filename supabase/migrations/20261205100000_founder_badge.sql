-- =============================================================================
-- Founder badge
-- -----------------------------------------------------------------------------
-- A profile flag shown as a badge on the avatar. Users cannot set it
-- themselves: it is not among the columns `authenticated` may update (column
-- grants in the initial schema), so only migrations / the SQL editor can.
-- =============================================================================

alter table public.profiles
  add column is_founder boolean not null default false;

-- The founder of SCENTLOG (no-op where this account does not exist).
update public.profiles set is_founder = true where username = '21leeo';
