/**
 * Whether Next's image optimiser may resize this URL: only public files in a
 * hosted Supabase project's Storage (the `images.remotePatterns` in
 * next.config.ts). Anything else (local Supabase in development, other hosts)
 * is shown as-is instead of failing.
 */
export function canOptimize(url: string) {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//.test(url);
}
