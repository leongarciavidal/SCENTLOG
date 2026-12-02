# Automatic review translation

Every review is shown in the reader's language (the next-intl locale chosen
with the existing language switcher). The original is never modified.

## How it works

1. Review queries embed the stored translations
   (`translations:review_translations(target_language, translated_body)`), so
   pages get them in the same query — no extra round trips, no N+1.
2. `ReviewText` (client component, used by `ReviewCard`, the homepage block
   and the activity feed) picks the translation for the current locale:
   - stored → shown immediately, with "Translated automatically · See original";
   - the original is already in that language (`reviews.language`) → shown as is,
     nothing requested;
   - otherwise → the original is shown and `requestReviewTranslation` (Server
     Action) is called in the background; the text swaps when ready.
3. `requestReviewTranslation(reviewId, locale)`:
   - accepts only site locales and existing review ids; the text is always read
     from the database, never sent by the client;
   - returns the stored translation if there is one;
   - otherwise claims the job by inserting a `pending` row (primary key
     `review_id + target_language`): simultaneous requests see the claim and wait,
     so one review is translated **once per language** (tested: 6 simultaneous
     visits → 1 translation);
   - calls Claude, stores the result and the detected original language.
4. Editing a review deletes its translations and its language (trigger), so they
   are regenerated from the new text.

## Failures

Nothing invented: if the provider fails, the row is marked `failed` (retried up
to 3 times, at least 10 minutes apart) and readers keep seeing the original.
Without `ANTHROPIC_API_KEY` or `SUPABASE_SECRET_KEY`, the feature is off and
originals are shown.

## Configuration (Vercel → Settings → Environment Variables)

| Variable                       | Where to get it                                               |
| ------------------------------ | ------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`            | console.anthropic.com → API Keys (needs billing)              |
| `SUPABASE_SECRET_KEY`          | Supabase → Project Settings → API Keys → Secret keys          |
| `TRANSLATION_MODEL` (optional) | default `claude-opus-5-5`; `claude-haiku-5-5` is ~40× cheaper |

Both keys are server-only (never `NEXT_PUBLIC_`).

## Security

- `review_translations`: visitors read only `done` rows (RLS + column grants);
  nobody but the server (service role) can write.
- `reviews.language` is not writable by users.

## Adding a language

1. Add the locale to `src/i18n/routing.ts` and its messages file (next-intl).
2. Add its English name to `LANGUAGE_NAMES` in
   `src/features/translations/languages.ts` (used in the prompt).

Reviews are then translated into it on demand, like the others.

## Local development / tests

`TRANSLATION_FAKE=1` (in `.env.local`, ignored in production builds) uses a
deterministic stand-in that prefixes `[en] ` / `[es] `, so storage, reuse and
concurrency can be tested without an API key.
