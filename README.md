This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Known limitation: audio on iPhone

Word pronunciation uses the browser's `speechSynthesis` API in `components/ui/speak-button.tsx`. On an iPhone in Safari, the audio was observed to be silent without an error while the phone's Silent Mode was enabled. Turning off Silent Mode made pronunciation work. The current implementation does not override this device setting.

If pronunciation must work while Silent Mode is enabled, investigate playing generated audio through an HTML audio element instead of relying on `speechSynthesis`. This would require a text-to-speech source for user-created words and a review of language coverage, caching, privacy, and cost. No such change has been implemented or approved.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Practice and list sharing

Apply `20261228090000_reviews_and_sharing` before serving the updated app. Run
`pnpm exec prisma generate` when changing the data model.

- Flashcards use the selected language and direction. Each rating schedules
  the translation for the signed-in user. Both directions share one schedule.
  Again resets to ten minutes, Hard to one day, and Known starts at three days
  then doubles up to 180 days. Early successes do not postpone a scheduled card.
  The game page shows up to 20 due cards, oldest first, in source-to-target
  order. Replacing a translation also removes its old schedule.
- A sprint runs for 60 seconds or until the list ends. Each word appears once.
  Passing or giving a wrong answer earns no point. Sprints do not affect reviews.
- Owners can issue, replace or revoke a read-only link in the list detail view.
  Anyone with the link can see current words and translations without an account.
  Notes and owner information are omitted. Only the token digest is stored.
  The client reads the URL fragment and sends it in the Authorization header.
  Revocation stops future reads and cannot erase content already received.
  Use the deployed HTTPS origin to create links for other devices.

Run the practice tests with Node 22.23 or later using
`node --experimental-strip-types --test tests/practice.test.mjs`.

## Navigation tests

After building, run `pnpm exec next start -H 127.0.0.1 -p 39731` and, in another
terminal, run `WORDS_TEST_ORIGIN=http://127.0.0.1:39731 node --experimental-strip-types --test tests/*.test.mjs`.
Without the origin, the HTTP tests are skipped.

## Study and administration update

Before serving this version, apply the additive migration
`20270101000000_study_and_admin` with `pnpm exec prisma migrate deploy` on the
intended database and regenerate the Prisma client. Development validation used
a disposable local PostgreSQL database only.

- Goals count words added in the Jerusalem calendar day. Favorites and the
  difficult filter apply to personal words. Short games sample 10, 20 or 50
  words. Full games and sprints still load the whole list.
- The game page shows the latest 15 sessions. Writing, quiz and list flashcard
  rounds save remaining word IDs after the first answer, every fifth answer and
  on explicit exit, up to 5,000 pending words. Scores are self-reported.
  Timed sprints and mixed due reviews do not restore a queue.
- Offline review is opt-in from the words page. A service worker caches only
  the public study shell. The browser stores one deck of displayed words and
  translations and a position in local storage, readable without a session.
  Explicit sign-out and manual deletion clear the deck. Session expiry does not.
  Offline sessions do not affect the server schedule. A separately downloaded
  HTML file stays readable after logout.
- Admins can open /account/admin from the library. Unpublish to keep reviews.
  Permanent deletion removes associated translations, reviews and reports.
- Set WORDS_QUERY_PROFILE=1 to sample 5% of profiled scopes in production logs.
  Counts reflect Prisma operations, not SQL statements or invoices. IP budgets
  are per instance on Vercel. CSP is report-only.
