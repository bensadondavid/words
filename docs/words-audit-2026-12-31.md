# Words review — 2026-12-31

Baseline bdd075d. Defensive source and dependency review, local Webpack build and Neon branch metadata. No live attack testing, load testing, production database queries or billing access.

## Security priorities

1. Re-run `pnpm audit --prod` on the upgrade branch. The lockfile returned 138 advisories across 29 package names (8 critical, 48 high, 68 moderate, 14 low). Five critical entries concern Next 16.3.0, one concerns Better Auth 1.6.22, and two reach proxy-addr and cross-spawn through shadcn. Review the runtime dependency graph separately from tooling. The [Better Auth advisory](https://github.com/advisories/GHSA-965c-763c-88jm) requires Magic Link, absent in lib/auth/auth.ts. The two reader illustrations bypass optimization, which alone does not establish whether the deployed image endpoint is disabled. Upgrade Next and eslint-config-next together, then Better Auth and passkey together. Verify login, Google, passkeys, verification, reset, session revocation, private routes and image rendering before release.
2. Restrict localhost in lib/auth/auth.ts to development. Verify deployed response headers and request limits before adding edge rules. Start CSP in report-only mode. Check that logs exclude personal data and credentials. Add cross-account regression tests with isolated fixtures for word writes, imports, reviews and sharing. Include revoked links and non-admin publication attempts.
3. Preserve server-side session and ownership checks. The proxy only checks cookie presence. Library actions recheck ADMIN in the database. Shared lists expose a separate projection without notes or owner details and use no-store. Official publication intentionally copies notes. Preview those notes before publication.

## Performance and usage

- In components/pages/GamePage.tsx, the default ten-question round receives all matching words from both game handlers. Build bounded rounds server-side with a separate distractor pool. Preserve full-list and sprint behavior. Precompute normalized choices once. Filtering and shuffling all choices per question can become quadratic for full quizzes. Compare 50, 500 and 5,000 words using payload bytes, time to first question and main-thread time.
- app/api/partage/route.ts returns every word. Introduce cursor pagination with authorization on each page. Existing private readers page by 50 and dueCards caps reviews at 20.
- app/account/home/page.tsx fetches all list summaries and aggregates 30 days of activity. Compute the Jerusalem date boundary once and compare the raw timestamp column. Check the plan on representative data before adding an index. Preserve daylight-saving boundaries. Benchmark the shared official catalog separately from private data and invalidate any catalog cache on publish, unpublish and deletion.
- app/account/test/actions.ts reads the target and usually upserts a review per rating. At 1,000 daily learners rating 20 cards each, expect 20,000 actions and up to 40,000 top-level business Prisma operations per day, excluding authentication, navigation and refresh. These are neither SQL counts nor measured capacity. Preserve per-card durability. Measure p95 latency and error rates before batching.
- Neon production snapshot showed 34,275,328 logical bytes, 12,308 active seconds, 3,127 compute seconds and 1,145,618 transfer bytes. No confirmed period breakdown. Check Vercel function duration, requests and egress by route, Neon compute and transfer, and Resend sends over the same interval. Development query profiling alone cannot establish production costs.

## Product priorities

Expose due reviews on home, let learners resume interrupted sessions, and allow filtering difficult words. For admins, prioritize unpublishing over permanent deletion. The current schema cascades deletion from official lists to translations and linked reviews. Update the confirmation to describe this impact and show counts before deletion. Add a publication preview and aggregate usage reporting with minimal personal data.
