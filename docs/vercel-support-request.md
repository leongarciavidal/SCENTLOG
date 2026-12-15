# Vercel Support request — paused Hobby team (SCENTLOG)

Copy everything below the line into the support form. Before sending,
replace the two `[...]` placeholders (they are on your Vercel dashboard).

---

**Subject:** Hobby team paused for Fluid Active CPU — root cause fixed, requesting early reactivation

Hello Vercel team,

My Hobby team was paused on December 14, 2026 for exceeding the Fluid Active
CPU fair-use limit ("This pause ends on Jan 13, 2027"). I'm writing to explain
what caused it, what I have changed, and to ask whether the team could be
reactivated early.

**Team:** [your team name or slug]
**Project:** [project name, e.g. scentlog] — www.scentlog.app (personal, non-commercial project)

**Root cause.** It is a Next.js 16 App Router app where every route is rendered
on demand (the header reads the auth session). By default Next.js prefetches
every `<Link>` that enters the viewport, and for dynamic routes each prefetch is
a function invocation. On a production build, a single page view triggered
between 27 and 110 server renders (e.g. the brands index: 1 document + 109
prefetches). Real traffic was therefore multiplied by roughly 25–100x in
invocations and Active CPU. The default Open Graph image was also generated on
every request.

**Fix (already on the production branch, commit cbf2e10):**
- Link prefetching is disabled by default across the app, so each page view
  is now exactly one function invocation (measured: 27–110 → 1).
- The default Open Graph image is prerendered at build time.
- An unbounded set of URLs (/compare?f=…) is disallowed in robots.txt.

Next, I plan to make public catalogue pages cacheable (ISR) to cut CPU further.

I understand Hobby usage is limited and I don't intend to exceed it. I'm not
looking to upgrade. I'd simply like to know whether, now that the cause is fixed,
the team can be resumed before January 13. If not, could you confirm whether the
team resumes automatically on that date or whether I need to take any action?

Thank you for your help.

Best regards,
Leo
