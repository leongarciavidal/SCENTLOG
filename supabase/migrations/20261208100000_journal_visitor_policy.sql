-- =============================================================================
-- Journal: visitor read policy without is_admin()
-- -----------------------------------------------------------------------------
-- The original policy ("published or is_admin()") applied to anon too. Where
-- anon has no EXECUTE on is_admin() (hosted projects can differ from the local
-- stack's default privileges), every anonymous read of news_articles failed.
-- Visitors now get a policy that only checks the status; signed-in users keep
-- the admin branch. Visibility is unchanged.
-- =============================================================================

drop policy "Published articles are public; admins see all" on public.news_articles;

create policy "Visitors read published articles" on public.news_articles
  for select to anon
  using (status = 'published');

create policy "Members read published articles; admins see all" on public.news_articles
  for select to authenticated
  using (status = 'published' or (select public.is_admin()));

-- Make sure the API picks up the latest tables and columns.
notify pgrst, 'reload schema';
