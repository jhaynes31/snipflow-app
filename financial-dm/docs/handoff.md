# Handoff notes: John Haynes | Money, Broken Down

Plain notes for whoever works on this site next (Jen, John, or Claude).

## The branch that matters

All of this work lives on the branch `claude/intelligent-rubin-0dq794` in the
`financial-dm` folder, and that branch auto-deploys to Vercel. **The `main`
branch of this repository is a different app.** Do not merge this branch into
`main` as-is; if the time comes to make it the main line, do that on purpose
with a fresh look at what `main` holds.

## Where things are set

| What | Where |
|------|-------|
| Name, tagline, handle, social links, opener and sign off, domain, daily video mix, colors, quiz names | `src/lib/brand.ts` |
| The topic bank (facts, pain points, stats, practical moves) and the sources behind it | `src/server/seed-facts.ts`, `docs/content-sources.md` |
| The content pillars, video formats, series, and length targets | `src/lib/scriptFormats.ts` |
| The Money Check-Up questions, tips, and result copy | `src/lib/moneyCheck.ts`, `src/lib/moneyProfile.ts` |
| The Life Insurance Check questions, copy, and estimate numbers | `src/lib/lifeCheck.ts`, `src/lib/coverageConfig.ts` |
| The free guides (web page and PDF come from the same words) | `src/lib/guides.ts`, then `bun scripts/guide-pdf.ts` with the site running |
| Every How To page | `src/lib/howTo.ts` (the list) and `src/components/admin/ToolGuide.tsx` (the words) |

Secrets never live in the code. They are Vercel environment variables:
`ADMIN_PASSWORD`, `DATABASE_URL`, `ANTHROPIC_API_KEY`, `PEXELS_API_KEY`,
`PIXABAY_API_KEY`, `CALENDLY_TOKEN`, the `SMTP_*` settings with `MAIL_FROM`
and `NOTIFY_TO`, and optionally `PRACTICE_MODEL`, `PROMPTER_MODEL`,
`BLOB_READ_WRITE_TOKEN`, `AUTH_SECRET`. `.env` is never committed.

## Still to decide or fill in

- **Domain.** `BRAND_DOMAIN` in `src/lib/brand.ts` is empty until the new
  domain is chosen; links in emails stay relative until then.
- **LinkedIn.** The LinkedIn address in `src/lib/brand.ts` is a placeholder.
- **Headshot.** `public/john.jpg` is a placeholder circle. Replace it with a
  real photo of John (square, at least 600 by 600) and keep the file name.
- **John's sign-off on the words.** Settings has a read-only view of the quiz
  copy, the estimate numbers, and every guide, with a "reviewed" tick for each.
- **The topic bank's reach.** It holds 47 topics and about 360 topic-and-fact
  pairs. A week of content uses 84 pieces, so topics come back during a week
  with a different fact and series. To stretch further, add topics to
  `src/server/seed-facts.ts` (each needs a pillar, facts with a number, pain
  points, and practical moves) and list the sources in
  `docs/content-sources.md`.
- **Ask John.** The planner never writes an Ask John video by itself; add one
  to a day and type the viewer's question in their own words, never their name.

## What was removed in the rebrand (recoverable from git history)

The Guild and recruiting, Practice, the Quest Board and campaigns, the DM
Screen presentation scripts, approvals, the meme generator, every dice, loot,
armor, and character sheet mechanic in the two quizzes, the share cards, the
tavern and dragon artwork, and the old "Financial DM" logo. Leads keep their
old columns so earlier rows still read; the old guide ids map onto the new
guides so an old lead still shows a guide title.

## Testing without touching the live site

`scripts/test/rig.sh up` starts a local Postgres, a stand-in for the Neon
driver, a stand-in for the AI service that answers with canned content, and
the built site on `http://127.0.0.1:3000` (password `smoke-pass-123`). Then:

```
bunx vite build          # also regenerates the route tree
bunx tsc --noEmit        # type check (serve.ts and vercel-entry errors before a build are expected)
bun test src/lib         # unit tests
node scripts/test/smoke.mjs   # the browser walk-through; screenshots land in .run/shots
scripts/test/rig.sh down
```

The rig switches off the "does this email domain receive mail" check
(`MAIL_DOMAIN_CHECK=off`) because the sandbox has no DNS. Never set that in
Vercel. The browser used here is Chromium; Brave is built on the same engine
but was not tested directly.
