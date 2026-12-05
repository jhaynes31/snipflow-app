# John Haynes | Money, Broken Down

Plain, friendly money education for people who know little or nothing about
money, with John's face and name on every piece. This repo holds the public
site and John's private back office.

- **Public pages**: the landing page (`/`), the Money Check-Up (`/wealth-check`)
  and the Life Insurance Check (`/quiz`). Both quizzes end with a lead form and
  a free guide.
- **Private pages** (password protected, under `/admin`): Home, Content
  (scripts, carousels, social cards, b roll), the Recording Studio, Leads,
  Quizzes, How To, and Settings. The Week Planner (Phase 4 of the rebrand)
  plans a full week of videos and carousels at once.

Brand settings (name, tagline, handle, social links, opener and sign off,
domain, daily video mix, colors) live in one file: `src/lib/brand.ts`.

## Stack

React 19 + [TanStack Start](https://tanstack.com/start) (Vite) + Tailwind,
served by Bun locally and by a Vercel serverless function in production.
Data lives in a Postgres database on Neon. Content generation calls the
Anthropic API from the server only.

```
src/
  routes/            pages. Files under _admin/ require login.
  components/        UI pieces (quizzes, generators, previews, saved views)
  components/generator/  the shared topic/pain point picker, tone controls,
                     caption + hashtag panel, and b roll shot list used by
                     the forge tabs
  server/            server functions (database + AI calls). auth.ts is the
                     password gate, contentVoice.ts is the shared persona and
                     prompt rules, topics.ts is the topic pool with pain points
  lib/               client safe helpers (slide model, PNG export, text export,
                     b roll timing estimates)
public/              John's photo, the self hosted fonts, and the guide PDFs
database/            SQL dump of the five tables plus notes
```

## Configuration

Copy `.env.example` to `.env` and fill it in:

| Variable            | Required | Purpose |
| ------------------- | -------- | ------- |
| `DATABASE_URL`      | yes      | Neon Postgres connection string |
| `ANTHROPIC_API_KEY` | yes      | key for the content forge |
| `ADMIN_PASSWORD`    | yes      | starting and recovery password for `/dashboard` and `/generator` (John can change it on the site) |
| `AUTH_SECRET`       | no       | signs the login cookie; derived from the password when unset |
| `PEXELS_API_KEY`    | no       | free Pexels key; stock footage for the B Roll tab |
| `PIXABAY_API_KEY`   | no       | free Pixabay key; second stock footage source for the B Roll tab |
| `BLOB_READ_WRITE_TOKEN` | no   | Vercel Blob store for uploaded b roll clips (added by Vercel when a Blob store is connected); without it clips are added as links |

Never commit `.env`. The same variables must be set in the Vercel project
(Settings, Environment Variables) for the live site.

## Run locally

```bash
bun install
bun run dev        # http://localhost:3000
```

Other scripts: `bun run build` (production build), `bun run start` (serve the
build on port 3000 via serve.ts), `bun run publish` (build + restart, meant for
the original sandbox host), `bun run go-live` (deploy to Vercel).

Type check with `bunx tsc --noEmit`.

## Deploy

There are two ways to put the site live. Both need `DATABASE_URL`,
`ANTHROPIC_API_KEY`, and `ADMIN_PASSWORD` set in the Vercel project
(Settings, Environment Variables).

**Option A, connect the repository (recommended).** In Vercel choose
"Add New Project", import this repository, and set the Root Directory to
`financial-dm`. `vercel.json` already tells Vercel to install with Bun and
run `build-vercel.sh`, which produces a Build Output bundle in
`.vercel/output`. After that every push to the production branch deploys
automatically and no token is needed.

**Option B, deploy from a computer with the code.**

```bash
export VERCEL_TOKEN=...   # from the Vercel account that owns the project
bash go-live.sh
```

`go-live.sh` builds the same bundle, deploys it to production, passes any
values from a local `.env` as runtime variables, and prints the live URL.
The Vercel project, the Neon database, and this repository should all live
in accounts John controls.

## Authentication

There is one shared password. `src/server/auth.server.ts` issues an HMAC
signed, HttpOnly cookie that lasts 14 days. `src/routes/_admin.tsx` redirects
anonymous visitors to `/login` before any private page renders, and every
private server function runs the `requireAdmin` middleware, so the data is
protected even if the functions are called directly. Wrong passwords are
throttled per address. Only `saveLead` (the quiz submission) is public.

`ADMIN_PASSWORD` is the starting password. `/change-password` (linked from
every private page) stores a new one, hashed with scrypt, in the
`admin_settings` table; that stored password then takes over. Session
tokens carry a password version, so a change signs out every other device.
Forgotten password: set a new `ADMIN_PASSWORD` in Vercel and redeploy; the
next sign in with that new value clears the stored password and becomes
the password again.

## Database

Eight tables: `leads`, `saved_scripts`, `saved_carousels`, `social_cards`,
`meme_concepts`, `saved_broll`, `broll_clips`, `admin_settings`. Each server module creates or upgrades its own table on
first use with `CREATE TABLE IF NOT EXISTS` and `ADD COLUMN IF NOT EXISTS`,
so no separate migration step is needed. `database/the-financial-dm-dump.sql`
restores the schema and the saved content from the last export.

## Content voice

Every generator builds its prompt from `src/server/contentVoice.ts`: the
bartender persona, the plain language rule, tone as a variation within that
character, formatting rules, and the caption and hashtag rules. Topic and
pain point come from `src/server/topics.ts`, which rolls three distinct
topics with every topic name equally likely and skips whatever is already on
screen. The hook rule in
`src/server/scriptGenerator.ts` is intentionally unchanged from the original
and should be left alone; adjust the inputs that reach it instead.

## B roll

The B Roll tab is the script forge followed by footage. Once a script is
on screen, `src/server/brollFinder.ts` asks the model for 6 to 8 concrete
footage searches tied to the script's lines in order, pulls real clips for
each from Pexels and Pixabay (both free for commercial use), and shows them with hover
previews, download links, and a save button. John's own clips live in the
library (`src/server/clips.ts`): uploads go from the browser straight to
Vercel Blob with a short lived token, links (Google Drive and the like) can
be added one at a time or many at once, and matching library clips show
next to the stock results.

The optional shot list (`src/server/brollGenerator.ts`, Step 5 under the
Script tab) turns a script into beats with what to film, on screen text,
and cues in seconds; saved shot lists sit under the Script tab's saved
view.

## The two check-ups

`/wealth-check` is the Money Check-Up: ten questions in
`src/lib/moneyCheck.ts` (copy and tips), scored by `src/lib/moneyProfile.ts`
into five areas (cushion, cash flow, debt load, long game, know-how), a tier,
the weakest area, and the original 0 to 100 lead score. `/quiz` is the Life
Insurance Check: who counts on the person, a few money brackets, and two
coverage questions, estimated by `src/lib/coverageEngine.ts` with the numbers
in `src/lib/coverageConfig.ts` (the DIME method). Both end with a lead form,
then a free guide picked from the answers, never by chance. Progress is kept
in sessionStorage. Tests: `bun test src/lib`.

The guides are plain content in `src/lib/guides.ts`, rendered by one template
at `/guides/<id>` and printed to `public/guides/<id>.pdf` with
`bun scripts/guide-pdf.ts` (the site must be running). Change the words in
the one file and re print.

## PNG export

`src/lib/exportPng.ts` is the single export path for slides and cards. Every
slide is rendered a second time at a true 1080 by 1080 on an offscreen stage
(`src/components/ExportStage.tsx`) and captured one to one, so the PNGs are
sharp and identical on a phone or a desktop.
