-- =============================================================================
-- Hardening: API roles never need TRUNCATE, REFERENCES or TRIGGER on tables.
-- Supabase's default privileges grant them; RLS does not cover TRUNCATE.
-- No data is touched; only these three privileges are withdrawn.
-- =============================================================================
do $$
declare
  t record;
begin
  -- Tables, views and materialised views alike.
  for t in
    select c.relname as tablename
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
  loop
    execute format(
      'revoke truncate, references, trigger on table public.%I from anon, authenticated',
      t.tablename
    );
  end loop;
end
$$;

alter default privileges in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
