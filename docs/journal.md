# SCENTLOG JOURNAL

Editorial news section: `/journal`, `/journal/[slug]`, a block on the homepage
and an admin panel at `/admin/journal`.

## Editorial workflow

```
pending ──► approved ──► published ──► archived
   │            │
   └────────────┴──► rejected
```

- **Nothing is public until an admin presses "Publish".** The database only
  shows `published` stories to visitors (RLS), so this does not depend on the
  app code.
- To publish, a story needs title, summary and text **in both languages** plus
  the **source name and link** (database check `news_articles_complete_when_published`).
- Changing status records who reviewed it and when; publishing sets
  `published_at`.
- Only one story is "featured" on the homepage at a time (the most recent one
  otherwise).

## Copyright rules

- Texts are **original**, written from a source's headline and summary — never
  copied. The source is always credited with a link (`rel="nofollow"`).
- **No source images.** Covers are typographic (category colour + headline).
- Sources are read only through official RSS feeds / APIs, never scraped.
- A source can only be switched on after its terms of use are checked: the
  database refuses `is_active = true` without `terms_checked_on` and `feed_url`.

## Tables

| Table                                            | Who can read                            | Who can write         |
| ------------------------------------------------ | --------------------------------------- | --------------------- |
| `news_articles`                                  | everyone (published only); admins (all) | admins                |
| `news_article_fragrances`, `news_article_brands` | same as the article                     | admins                |
| `news_sources`                                   | admins                                  | admins                |
| `news_fetch_logs`                                | admins                                  | server (service role) |

Texts live in `_en` / `_es` columns, like the catalogue. Body = plain text,
paragraphs separated by a blank line.

Links to the catalogue are entered as slugs in the editor; unknown slugs are
rejected, so stories only link to real fragrances and houses.

## SEO

- `NewsArticle` structured data, canonical + hreflang, Open Graph `article`.
- Published, non-demo stories are in `sitemap.xml`.
- Drafts (admin preview) and demo stories are `noindex`; `/admin` is disallowed
  in `robots.txt`.

## Demo data

`supabase/seed.sql` adds a few stories with `is_demo = true` and a visible
**DEMO** label. The seed only runs on the local database; it is never pushed
to production. `is_demo` cannot be set from the app.

## Admin access

The panel is available to profiles with `is_admin = true` (others get a 404).
It is linked from the account menu ("Journal · Panel").

## Roadmap

1. ✅ Tables, security, public pages, homepage block, demo data
2. ✅ Admin panel: stories, sources, logs, preview
3. ⏳ Source research: RSS availability and terms of use, one by one
4. ⏳ Automatic collection every few hours (free: GitHub Actions schedule
   calling a protected route) + duplicate detection
5. ⏳ AI drafting/translation (optional; needs an API key)
6. ✅ SEO
7. ⏳ Final review
