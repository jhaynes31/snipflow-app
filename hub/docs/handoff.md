# Handoff: where The Shire stands

Last updated 2026-12-29. Read this first in a new session, after `AGENTS.md`.
Update it at the end of any session that changes what is open, held, or waiting.

## Who and what

- The Shire is a private wellness home for Jen and John: Next.js 16 + Convex in
  `hub/`, Vercel project `the-shire` (https://the-shire-lilac.vercel.app),
  deploying from `main`. Jen is not a developer; explain things click by click.
- Design rules that keep coming up: privacy first (each person's data is their
  own; the coach never sees the partner's private words), shame-free (no streaks,
  scores, or guilt), plain words. Jen dislikes Google products and uses Brave.
- The rules, names, and history live in `docs/hub-contract.md` (dated notes per
  change), `docs/foundation.md` (where things live, how to add a module), and one
  spec per module in this folder. `docs/lookout-spec.md` has dated sections for
  the job-search changes.

## How a change ships

Jen's request is the approval. On a branch from `origin/main`: build it, then in
`hub/` run `npx tsc --noEmit -p .`, `npx tsc --noEmit -p convex`, `npm test`,
eslint on the changed files, and `npm run build`. Open the pull request and merge
it into `main` (the GitHub REST API via `gh api` works; `gh pr` does not here),
then wait for the `Vercel – the-shire` status on the merge commit to read
success. Tell her what changed and what, if anything, she must do herself.

Things that bite:

- `convex/_generated/api.d.ts` is kept by hand: a new Convex module needs an
  import line and a `fullApi` entry.
- Node tests (`tests/*.test.ts`) import pure modules by relative path with the
  `.ts` extension and never import from `_generated`.
- `public/love-and-release/app` and `public/fitness/app` are embedded Vite builds
  and are gitignored. If a fresh container lacks them, `npm run build` still
  passes; Vercel builds them itself.
- `node scripts/check-copy.mjs` reports 6 pre-existing lines on `main`; don't add
  to them.

## Recently shipped (December 2026)

- John's home page closed with "This page couldn't load" (2026-12-29). Likely
  cause, from the code (production logs aren't reachable from here): the
  Lookout's home line read every job ever found and outgrew Convex's 16 MiB per
  query. Now `today` is bounded, the Lookout's lists load in pages
  (`modules/lookout/useJobs.ts`), and searches use `newestJobs`. Each home page
  piece sits in `core/shell/SafePiece.tsx`; `app/error.tsx` and
  `app/global-error.tsx` cover the rest and show the technical message. If John
  still sees a failure, that message names the failing query.
  Not yet bounded: `refreshReadings`, `deleteMySearch`, `giveToPartner`. The
  empty `lookout.data.jobs` is only for old tabs and can go in January.

- Coach replies come back finished (PR #44): output caps raised, a cut-off reply
  is finished with one follow-up call (`convex/coach/complete.ts`).
- Crisis detection has two levels plus a model-judged `[[crisis]]` tag and a
  correction path (`convex/coach/safety.ts`; see the contract's coach section).
- Embedded apps (Love & Release "Everyone, and me", Heartwood fitness) run inside
  the Shire frame under the toolbar (`core/embed/`).
- The Lookout: insurance-sales preset, watchlist, fit scoring, forgotten list,
  "Not for me / Not qualified / Not open to WV" buttons, employer-posting reader.
- Noticed (Re-Centered) with multi-line evidence; Evidence for the New (Renewed
  Mind) reshaped: moment first, chips for lines, typed lines, "Read them to me".

## Waiting on Jen

- Whether John's home page stays open now (2026-12-29).
- Storehouse: the ODT budget figures.
- The Well: her review of the passages flow.
- The Well: ESV and NIV API keys (the Berean Standard Bible is used meanwhile).
- The blessing text she wanted to write herself.

## Settled (don't raise again)

- The coach's Anthropic key needs no replacing. The key that expired around
  2026-12-29 is named "hearthstead" and had never been used. The Shire uses the
  key named "the-shire", which has no expiry date; Jen confirmed on 2026-12-28
  that the coach was still answering. It lives only on the Convex Production
  deployment as `ANTHROPIC_API_KEY`.

## Held for later, at her request

- A simpler home screen.
- Seasonal novelty across the Shire.
- John's side-quest hooks.
- Pip (The Shire Friend) phases 3 and 4 of `docs/friend-spec.md`.
- Evidence for the New, suggestions not yet built: "How true does it feel today?"
  and a coach door ("That proved it") that files a moment straight into Evidence.

## Declined (don't propose again)

- Recents and favorites on the home screen.
