# The Lookout: a personal job researcher, career assistant, and application manager

2026-10-29. Built from Jen's master project plan as a module of The Shire. Route `/lookout`, module id `lookout`, Convex tables prefixed `lo`.

The goal, from the plan: **the right job, not more jobs.** The Lookout acts like a personal recruiter for the one of them who is looking for work. It learns his real history, looks for fully remote work that fits his life on the road, rejects anything that breaks a hard requirement, checks what can't be read from a listing, ranks what's left, and drafts truthful, tailored documents. He approves and submits every application himself.

## What Phase One does, screen by screen

| Screen | What it does |
| --- | --- |
| **Overview** (`/lookout`) | Setup progress, Search now, top matches (pass every requirement), promising jobs that need a fact checked, upcoming interviews and follow ups, and counts for every stage (new, waiting for review, saved, preparing, ready for approval, approved, submitted, interviewing, closed). |
| **Interview** (`/lookout/interview`) | The career intake: 26 questions, one on screen at a time, skippable, saved as he goes, each labeled as about him, a requirement, or a preference. Covers contact lines, channels, complaints resolved, software, writing, admin work, real numbers, education, the two sales jobs, an approved transition answer, the pet sitting business, likes and dislikes, industries, pay, benefits, hours, time zone, contact limits, equipment, and whether health details may ever be shared. |
| **Work history** (`/lookout/history`) | Upload a resume (PDF, Word, or text) to fill it in: each job, its dates, duties, achievements, and tools come in as a draft, and contact lines, tools, and education fill unanswered interview questions, all waiting for him to check and confirm. Nothing the resume doesn't say is added, nothing already there is overwritten, and the file isn't kept. Then one entry per job: employer, title, start and end month, channels, duties, achievements, tools, whether it was sales, and a private note on why it ended. The source of truth for every resume. |
| **Assistant** (`/lookout/assistant`) | Plain instructions ("I uploaded the resume, but these two jobs are no longer current; both ended June 2025") are put in the right place at once: work history, interview answers, standing notes for the writer, or a job's status and notes. Each reply lists exactly what it changed, with Undo. Anything unclear (which job, what date) is asked, never guessed, and every change is checked against what exists before it's made. History and answers changed by the partner still wait for the owner's confirmation. |
| **Agencies** (`/lookout/agencies`) | Staffing agencies that place people in remote customer service, admin, operations, and healthcare back office work (14 from Jen's list, 2026-10-30; IT, creative, and clinical agencies left out). Their sites have no open feed, so each has a "Find remote jobs" link (a web search limited to the agency's site), its own site, "Checked today", signed up, recruiter and contact, a follow up date that also shows on the Overview, and notes. Agencies can be hidden or added. A ready first note to a recruiter states his requirements. Jobs found there go in through Add a job. |
| **Jobs** (`/lookout/jobs`) | Every job in one view at a time (best matches, needs checking, each stage, set aside with the reason), best score first. |
| **Job** (`/lookout/jobs/<id>`) | Warnings; each hard requirement as pass, fail, or unknown with the reason; the score and its parts, strengths, gaps, and unknowns; every fact with its source and the listing's own words; "Read the listing for me"; "I checked this" to verify a fact; a ready-to-send note asking the recruiter only what's still unknown; the resume, cover letter, and application answers with their checks; approval; submission; interviews, follow ups, and notes; the listing as found. |
| **Add a job** (`/lookout/add`) | Paste a job found anywhere (Indeed, LinkedIn, an email). It gets every check. |
| **Settings** (`/lookout/settings`) | Minimum guaranteed hourly pay ($25), maximum weekly hours (35), home state; ranking weights; scheduled search (off, daily, weekly); extra title words; sources; let his partner help; whether health details may appear in applications; download everything; delete everything. |

## Recommended technology stack (as built)

- **Next.js 16 and React 19** for the screens, inside The Shire's existing shell (one login, one deploy).
- **Convex** for the database, server functions, the scheduled search, and access checks. Every function goes through `requireLookout` in `convex/lookout/data.ts`.
- **Claude** (`claude-opus-5-5`) through the official Anthropic SDK, called only from Convex actions, for drafting documents and reading listings. Structured JSON output in a fixed shape, server side fallback on a refusal (`fallbacks: "default"`), and the key only in Convex's environment (`ANTHROPIC_API_KEY`, the same one the coach uses).
- **Public job posting APIs** (below) for discovery. No scraping.
- **JSZip** in the browser to build the Word file; the browser's print dialog for PDF.

## Architecture

```
Browser (modules/lookout)            Convex (convex/lookout)                         Outside
─────────────────────────            ─────────────────────────                       ───────
Interview, History  ── mutations ──▶ data.ts: gate, answers, roles  ──┐
Add a job           ── mutation  ──▶ data.ts: insertJob ─▶ pure.ts scanListing
Job screen          ── queries   ◀── data.ts: job + rank(facts) (pure.ts)
"Read the listing"  ── action    ──▶ ai.ts readListing ─────────────────────────▶ Claude
"Draft the resume"  ── action    ──▶ ai.ts draftResume ─▶ writing.ts render ────▶ Claude
                                        └─▶ data.ts writeDoc: scrubDashes + reviewDocument
Approve             ── mutation  ──▶ data.ts approve: verdict must be eligible, no blocking issue,
                                        freezes the exact texts in loApplications
"It's submitted"    ── mutation  ──▶ data.ts markSubmitted: needs approval and a confirmation
Search now / cron   ── action    ──▶ discover.ts ─▶ sources.ts parsers ─────────▶ posting APIs
"Is it still open?" ── action    ──▶ discover.ts recheck ─▶ openFromPage ───────▶ listing page
```

The rules live in pure, unit-tested files: `pure.ts` (facts, hard filters, ranking, listing scanner, duplicates, statuses, recruiter questions), `writing.ts` (the dash rule, the resume renderer, the document review), `sources.ts` (sources and parsers), `prompts.ts` (the writer's instructions and answer shapes), `intake.ts` (the interview). `tests/lookout.test.ts` runs the plan's acceptance tests against them.

## Job sources and authorized integrations

| Source | How | Why |
| --- | --- | --- |
| Employer boards on **Greenhouse**, **Lever**, **Ashby**, **Workday**, **Workable**, **SmartRecruiters**, **BambooHR**, **Breezy**, **Recruitee** | Each system's public posting API | The employer's own official listing and application page. Highest priority. Follow a company by pasting its careers page link or any of its job links (Settings, Follow a company; or "Follow" on a job found elsewhere). |
| **Remotive** | Public API, by category | Remote board; asks for a link back (shown on each job) and a few requests a day. |
| **Himalayas** | Public search API | Remote board with salary and location restrictions. |
| **Remote OK** | Public API (newest jobs) | Remote board; asks for a link back. |
| **Jobicy** | Public API, US only, by tag | Remote board with salaries. |
| **Working Nomads** | Public API (newest jobs) | Remote board. |
| **The Muse** | Public API, "Flexible / Remote", by category | Broad US employers, including non tech ones. |
| **USAJOBS** | Official search API, remote jobs only, with a free key (Settings) | Federal jobs: claims, contact representative (customer service), administrative, records, benefits. Pay and closing dates are always stated. |
| **Jooble** | Official API with a free key (Settings), US, "remote" plus the search words | Another search across many job sites. |
| **Adzuna** | Official search API with a free app ID and key (Settings), US, last 30 days | One search across many job sites and company pages. Adzuna's estimated salaries don't count as stated pay. |
| **Indeed, LinkedIn, Glassdoor, ZipRecruiter** | Pasted by hand; Indeed and ZipRecruiter also opened as a remote search from the Overview and Add a job (`researchLinks`, 2026-11-20) | Their terms don't allow automated reading. Add a job runs every check on a pasted listing, and offers to follow the employer when its link is on a readable board. |
| **We Work Remotely** (retired 2026-11-20) | No longer searched; `RETIRED_KINDS` drops it from every saved search on the next version merge (SOURCES_VERSION 8) and the hand-add list | Jen: applying there costs a monthly subscription, and the feed names the company but never gives the company's own application page. Finds from before that weren't saved move to Earlier finds; saved ones show "Apply at the company" with `findAtEmployer` links (the company's careers page by web search, and the job by name on Indeed and ZipRecruiter) instead of an apply button. |

**Accuracy rules (review of 2026-11-02).** A location that only says "remote" no longer counts as open to the US when it names another country. Titles from other lines of work (engineering, clinical, HR and people operations, finance and equity, IT administration, director level) are left out even when a broad word like "administrator" or "coordinator" matches, unless he added that word himself. Dollar figures that are funding, revenue, bonuses, stipends, or budgets aren't read as pay. Jobs from remote-only boards count as remote unless the listing says hybrid or on site. **Level and experience (2026-11-13).** A job is also too senior when the site marks it so (Himalayas and Jobicy levels, federal grade GS-11 and up from USAJOBS, written into the description as "Level:" or "Grade:") or the listing says "senior-level" or "mid-senior". A required "N years of experience in X" (two years or more, not marked preferred) where X appears nowhere in his confirmed history or interview answers leaves the job out; general asks (customer service, call center, relevant or professional experience) never count against him, and nothing is judged while his profile is empty. Both are counted in the search log, and finds already listed move to Earlier finds (SCAN_VERSION 6). **Degree (2026-11-12).** Jobs that make a bachelor's degree or higher a must (required, minimum, must have, or listed under required qualifications with no softener) are left out of searches, counted in the search log, and set aside with the reason when already found. A degree that's preferred, a plus, or replaceable by equivalent experience doesn't count, nor does an associate's degree. Settings switch, on by default. **Seniority (2026-11-04).** Management and leadership titles (manager, supervisor, team lead, director, head, principal, staff, consultant and up) are always left out, and so are listings that manage people (direct reports, leading a team, years of supervisory experience). Senior, Sr., Lead, and level III and up are left out unless Settings, "Include Senior and Lead titles", is on. Finds already listed that these rules leave out move to Earlier finds. **Only jobs that state their pay are kept** (Settings switch, on by default); the count left out for no pay is in the search log. Jobs found before these rules that would now be left out move to Earlier finds, never deleted.

**Refresh.** "Refresh the list" on the Overview moves every find that hasn't been saved or worked on to **Earlier finds**, then searches, then checks that saved and listed jobs are still open. Nothing is deleted: Earlier finds is a group on the Jobs page, any job there can be brought back, saving one brings it back, each job has a Hide button, and a search box on the Jobs page finds any job by title or company across every group. "Search now, keep the list" searches without moving anything. Manual searches can run every half hour.

**Proof the search ran.** Every search is logged with its time and, for each site, how many listings it actually returned, how many fit, and how many were left out for not stating pay, or why the site didn't answer. Every job links to its original listing.

All sources are read at the same time, and the search keeps the newest fitting jobs from each site in turn (at most 80 a search), so one busy site can't crowd out the others. The Overview shows what each site gave at the last search. New default sources reach existing searches once (`SOURCES_VERSION`) without bringing back ones removed. "Search now" can run every two hours; the scheduled search once a day or week.

Searches run at most once every twenty hours, keep only titles in his discovery categories (documentation, operations, back office, order processing, ticket and email support, quality, process improvement, records and data, content review, onboarding administration, claims and benefits, CRM data, coordination, administration), drop sales titles and other-country listings before storing anything, and keep at most sixty per search, newest first. **Before relying on the scheduled search, run Search now once and read the note it leaves; it names any source that didn't answer.** The source endpoints were written against each API's published format and tested with sample answers, not live calls from the build machine.

Later additions worth considering: USAJOBS (free key; federal remote roles), Adzuna (free key; wide coverage, but an aggregator), Workable and SmartRecruiters boards (public posting endpoints, same pattern as Greenhouse).

**More options (2026-11-28, Jen).** Adzuna, Jooble, and The Muse are read two pages deep on every search (as the preset already was); the window is sixty days instead of forty-five; the main search keeps up to 150 listings per refresh instead of 80; the defaults gain searches for the same work by other names (receptionist, scheduling, intake, enrollment, member services, patient access, help desk, dispatcher, records, virtual assistant; SOURCES_VERSION 9); and each extra title word he adds in Settings is itself searched for on Adzuna, Jooble, Himalayas, and Remotive (`keywordSources`). The three switches that most limit the list stay his to set: the Adzuna and Jooble keys, "only bring in jobs that state their pay", and the extra title words.

## The Insurance Sales, Inbound/W-2 preset (2026-11-20)

A saved search on John's profile for life insurance sales jobs that fit what he wants: inbound calls, warm transfers, or provided leads; no warm market; paid, structured training; W-2 with an hourly or base wage; remote and open to West Virginia. Built to keep out the Globe Life and Primerica kind of job. Everything it judges by lives in **one file**, `convex/lookout/insurance.ts`: the search words, the green and red flag patterns, the company blocklist, the company watchlist, and the screening checklist. The words, blocklist, watchlist, and "show hidden" are editable under Settings (`modules/lookout/Insurance.tsx`); the flag patterns are in the file.

- **Off until switched on** (Settings, "Search for insurance sales jobs"). Nothing about the main search changes: its sources, title words, and hard checks are untouched, and Jen's own search (if any) has its own settings row.
- **Sources** (`insuranceSources`): the remote boards' search for insurance and inbound sales words (Remotive, Himalayas, Jobicy, The Muse's Sales category), Adzuna and Jooble with the search words when their keys are in, and every watchlist company whose careers page is on a readable board (Ethos on Greenhouse: `boards-api.greenhouse.io/v1/boards/ethoslife/jobs`). Each source carries `preset: "insurance"`; its postings keep insurance sales titles (`insuranceTitleFits`) instead of the main search's title list, and aren't dropped for missing pay or years of experience, since the fit badge reads both. Country, seniority, and degree rules still apply. All fetching is server side (Convex actions), never from the browser.
- **Fit badge** (`fitOf`): Strong fit, Maybe, or Avoid, with every flag as a tag. Green: W-2, hourly, base pay, inbound, warm transfers, leads provided, no cold calling, paid training, licensing paid, benefits, established carrier. Red, each Avoid or Maybe: 1099 or contractor, commission only, you pay for leads, recruiting or team building, warm market, cold calling, hype language (Maybe), travel or door-to-door. Negations are honored with the existing `negated` helper, so "no cold calling" and "never pay for leads" are green. Strong needs a pay flag and an inbound, leads, or training flag with no red; Maybe is everything else short of Avoid. Jobs in the preset get this verdict instead of the main search's hard checks (which would fail every sales job): Strong is "eligible", Maybe is "check", Avoid is "rejected", so the usual groups work, and the Jobs page has an **Insurance sales** group sorted Strong first, then newest.
- **Blocklist** (starts with Globe Life, American Income Life, Primerica): matching jobs are kept but moved to Earlier finds with the reason, and hidden from the Insurance sales group unless "show hidden" is on. Changing the list applies to found jobs at once.
- **Watchlist** (Mutual of Omaha, SelectQuote, Ethos, Lifequotes.com to start): name, careers link, the words to search for, notes, and "Check now". A readable board is read on the spot (`discover.checkWatch`, which doesn't count as a search); otherwise "Check now" opens the careers page with the search words. No scrapers.
- **Screening checklist** (`SCREENING`, six questions): appears on the job page once the job is saved; checkbox, answer, and notes per question. A bad answer to W-2 vs 1099, who pays for leads, or recruiting/warm market marks the job Avoid with the reason as a tag.
- **Cards** show the badge, tags, West Virginia status (Open to WV / Not open to WV / Check state eligibility; a missing state list never hides a job), pay "as listed on [date]", Apply, Save, and Hide.
- Jobs pasted by hand that look like insurance work get a one-line offer to score them with the preset (`setPreset`); it can be undone from the fit card.
- Nothing is applied to or submitted automatically. No paid services were added.
- **Repeats and reach (2026-11-23, Jen).** The Insurance sales group now leaves out jobs that were hidden, refreshed away, or marked "Not for me" (it didn't, which is why they seemed to repeat). "Not for me" on an insurance job teaches the preset: later jobs from that company get the tag "Passed on this company before", are never Strong on their own, and sort lower. "Block {company}" on a card or job page adds the company to the blocklist at once. For reach: the preset has its own ceiling of 80 kept listings per search instead of sharing the main search's 80; Adzuna, Jooble, and The Muse are read two pages deep for preset sources; the remote boards (Remote OK, Working Nomads, more Himalayas and Remotive searches, Jobicy sales, The Muse customer service) are read for insurance titles; the aggregator searches use short words (`SHORT_SEARCHES`) plus his own; five more employers start on the watchlist (GoHealth, eHealth, Assurance IQ, Spring Venture Group, Fidelity Life; addresses unconfirmed from here, `WATCHLIST_VERSION` 2 merges them into a saved config once); and the watchlist grows on its own when a found insurance job links to a board the Lookout can read (`growWatchlist`).

- **Gone for good (2026-11-24, Jen).** "Remove this job" used to delete the row, so the next search found the same listing and stored it as new. Now removing a job, or marking it "Not for me", writes a `loForgotten` row (link key, and employer-plus-title key, plus any other links it was seen at); `insertJob` drops a found posting that matches either, before anything is stored. Jobs pasted by hand are always added. Settings lists the forgotten jobs with "Let it come back", and moving a passed job onward clears its "passed" entry. For the preset, a listing that says his state isn't eligible is left out at search time (counted in the log as "not open to West Virginia"), and a job whose state fact is "no" (from the listing or verified by a person) is Avoid with the tag "Not open to WV"; an unknown state stays "Check state eligibility".

## The employer's own posting (2026-11-24)

Jen's catch: a job found through Himalayas read "United States only", the board is remote-only (so the Lookout assumed remote), and the job looked like a fit; the employer's own Workday posting listed ten office cities and never said remote, so it wasn't open to West Virginia at all. Now the apply link is followed to the employer's own posting whenever it's on a board the Lookout can read, and what that posting says wins.

- `postingFromUrl` (sources.ts) recognizes a single posting on Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Workday, BambooHR, and Recruitee; `postingUrl` and `parseEmployerPosting` read it through the board's public posting API (Workday: `/wday/cxs/{tenant}/{site}{path}`, `jobPostingInfo` with `location`, `additionalLocations`, `remoteType`).
- `employerLocationFacts` (pure.ts) turns the employer's locations, its own remote/hybrid/on-site word, and its text into `remote`, `noOffice`, and `wvEligible` facts: specific places and no remote word anywhere means not remote and not open to his state; a remote job listing two or more states without his means not eligible; "United States", "anywhere", or his state means eligible; the listing's own state sentences are read as before.
- `applyEmployerRead` (data.ts) keeps the read on the job (`employerRead`: when, which board, locations, the employer's word, a summary or the problem), appends the employer's text to the listing under "From the employer's own posting", sets the job's location to the employer's list, and replaces the board's copy and the remote-only-board assumption with the employer's facts; a person's verified facts stay. A job that now fails gets a warning naming why.
- After every search (`employerSweep`, by hand and scheduled), the newest 25 unread live jobs with a readable employer link are read, six at a time; the search summary says how many were checked and how many turned out not remote or not open to his state. The job page shows the read ("Checked against the employer's own posting (workday) Nov 24, 2026: Locations: …"), a "Read it now" / "Read it again" button, and, for links the Lookout can't read, a plain reminder to open the employer's page and check locations before preparing anything. "Prepare an application" reads the employer's posting first when it hasn't been read, and stops if the job fails.
- **Too strict at first (2026-11-25, Jen: "no new jobs are coming in").** The first rule treated any posting without the word "remote" as not remote, so a Greenhouse or Lever posting whose only location is "United States" was set aside on sight and new finds never showed as new. Now only a real place counts (a state by name or abbreviation, "City, Region", or Workday's "USA - State - City"); a country alone claims nothing; a named place with any mention of remote work becomes an open question (remote "unknown", with the reason) rather than a verdict; and "remote only from these states" needs every location to read like "Remote - Texas". `EMPLOYER_READ_VERSION` 2 re-judges every already-read job once on the next Overview open. The refresh message now also says how many finds were already here and how many were removed or marked not for me before, so "nothing new" is explained.
- **"Not open to WV"** button on the job page (Jen, 2026-11-24): records the state fact as verified by a person, marks the job "Not for me", and forgets it so it never comes back. **"Not qualified"** beside it (same day): for jobs out of his league; notes it on the job, marks "Not for me", and forgets it the same way.

## Verification and matching methodology

**Facts with sources.** A job is judged on 24 facts (fully remote, hires in West Virginia, works while traveling, works internationally, no office or relocation, guaranteed base pay, pay range and unit, commission only, hours, a confirmed reduced schedule, W2 or 1099, benefits, cold calling, sales targets, phone work, meetings, live queues, how much customer contact, schedule kind, weekends or on call, legitimacy, still open). Each fact records yes, no, or unknown; a value; where it came from (the listing's wording, the assistant's reading with a quote, or **verified** by a person with who said it); and the words behind it. A guess never overwrites a verified fact.

**Hard filters first.** Ten mandatory checks, each pass, fail, or unknown: remote from West Virginia; works while traveling; at least $25 an hour guaranteed (salaries are divided by the stated hours, never by an assumed 40); 35 hours or fewer (a 40 hour listing passes only if the employer confirmed a reduced schedule; a listing that only says "full time" is a question for the recruiter, not a rejection); not commission only; no cold calling; no office or relocation; acceptable contact and schedule (no sales targets, heavy phone work, frequent meetings, or constant live contact); a real employer; still open. **Any fail sets the job aside. Any unknown sends it to "needs checking". Only all passes are ranked**, and only those can be approved.

**Ranking.** Jobs that pass get a score out of 100 from configurable weights (starting at the plan's: schedule 20, little customer contact 20, location independence 20, guaranteed pay and benefits 15, independent work 15, skills 10). Contract pay is compared at its employee equivalent (less the 7.65% extra payroll tax) and the gap is named. A rejected job has no score at all.

**Independent work evidence.** The Lookout looks for written evidence (async, documented processes, few meetings, autonomy, results based, focus time, accommodations, clear priorities) and reports what it found. It never labels an employer neurodivergent friendly on its own.

**Warnings.** Gift cards, upfront fees, fake checks for equipment, banking logins, chat app interviews, Social Security numbers before an offer, reshipping or money moving, and too-good earnings promises mark the employer as not legitimate. Customer service titles with sales duties and "earning potential" pay are flagged as misleading.

**Asking.** For every requirement still unknown, the job screen writes a short, polite note to the recruiter asking just those questions (never personal or health details). When they answer, he marks each fact verified with who said it.

**Freshness.** Each job records its original URL, other places it was seen, the date found, the posting date, the deadline, the last verification, and the last check. Rechecks treat a 404, a 410, or a "position filled" page as closed and note when a listing page changes.

## Documents

- **Resume.** The writer returns only wording: a summary, skills, and bullets per role id. Code assembles the resume in standard sections (Summary, Skills, Experience, Education and Training) with **employer names, titles, and dates taken from his confirmed history exactly**. Plain text, no tables or columns. Downloads as a Word file or prints to PDF.
- **Cover letter.** 250 to 380 words, four short paragraphs, specific to the listing, in his voice.
- **Nothing typed is lost.** Every box on a job's page (the pasted application questions, the resume, the letter, each answer) and every interview answer saves a moment after typing stops, on leaving the box, and before the page closes; there's no Save button to forget (2026-10-30: John had to redo the Wesco application's answers). Drafting again keeps every answer already given for that job.
- **Saved application answers.** Answers he gives are kept per question and fill the same question on later applications. Answers about one particular job ("Why do you want to work at Wesco?", "this role") are reused only for that job. They're listed, and can be changed or forgotten, at the bottom of the Interview page.
- **Application answers.** Paste the employer's questions; anything only he can answer (eligibility, salary, start date) comes back as ASK FIRST and blocks approval until he fills it in.
- **The no-dash rule.** Every saved document, drafted or hand edited, is rewritten so no hyphen, en dash, em dash, minus, soft hyphen, or dash separator remains: ranges read "to", clause dashes become commas, known words join ("email", "nonprofit") or split ("follow up", "detail oriented"), phone numbers use dots, dash bullets become bullets. Approval refuses any document that still has one.
- **The review.** Before a document can be approved: no dashes; every number in it appears in his confirmed profile; no health or diagnosis words unless he allowed them; template phrases, repeated openers, and overused words flagged; resume structure and length checked; letter length checked. The writer also returns questions for anything it needed and didn't have, shown above the document.
- **Authenticity, not detector games.** The Lookout makes no promise about AI detection tools. The aim is a truthful application he can comfortably talk through in an interview.

## Applications and status

Status moves by hand only between neighboring stages. **Ready for approval** needs a resume with no blocking issue. **Approve** is his alone, needs every requirement to pass, asks him to confirm he read every document and that it's true, and freezes the exact texts used. **Marking it applied is never more than a tap away** (2026-11-01: John couldn't find it): a "Yes, I applied" card sits right under the job's header, with one tap answers (got a confirmation / no confirmation yet) and a link for another day or a note. "Apply on their site" opens the employer's page and is remembered, so the job's page and the Overview then ask "Did you apply?" ("Not yet" stops asking until the page is opened again). Every job in the Jobs list has an "I applied to this" button too. **"I applied to this"** works from any stage (2026-10-30: John applied straight from two listings and nothing showed it): it records how it's known the application went through (a confirmation email, a confirmation page, "not sure yet", or something else), keeps whatever documents were on file, and moves the job to Submitted; "not sure yet" schedules a next-day reminder to look for the confirmation email. The Assistant can record it too ("he applied to the Acme job this morning"). "Not applied after all" puts it back. A follow up is suggested seven days later. Interviews, follow ups, notes, and how an interview went are kept per job. Nothing is ever submitted to an employer from The Shire.

## Privacy and security

- Each person can have one search, and either can start one for the other (Jen, 2026-10-29: the search is John's; she helps with it and doesn't need her own, but can start one any time). **The partner sees and helps with a search by default**; its owner can turn that off in Settings. A helper can add jobs, check facts, upload a resume, and edit drafts, but interview answers and history they write wait for the owner's confirmation, and approval, privacy settings, export, and deletion stay the owner's. When both searches are open to someone, a switch at the top picks which one is shown. A search started on the wrong account can be given to the partner with everything in it.
- Reached only through signed in Convex functions that check whose search it is, on top of The Shire's two-account login.
- Health details never go into a document unless he turns that on; the review blocks a document that mentions them.
- The private "why it ended" note and the disclosure answer are never sent to the writer.
- Download everything as one JSON file. Delete a search and everything in it in Settings.
- Data sent outside The Shire: his confirmed profile and one listing per draft, to the Claude API; nothing about him to job sites.

## Implementation timeline

| Phase | Scope | Status |
| --- | --- | --- |
| One: the core | Intake, history, discovery from public APIs and pasted jobs, hard filters, verification, ranking, documents with the dash rule and review, approval, submission records, dashboard, export and delete | **Built here.** Next: fill in his real profile, add employers' boards, and run the acceptance walk-through below with real openings. |
| Two: proactive research | Scheduled search, rechecks, change detection, duplicate folding, one quiet notice for strong new matches | **Built, off by default.** Turn on in Settings once Phase One results look right. Add a weekly digest card if wanted. |
| Three: application help | Copy-ready answers and documents (built). Form filling and uploads | Form filling is not built on purpose; see below. |
| Four: career development | Interview preparation from the company and his history, salary research, skills gaps, training ideas, insights from outcomes | Not built. Interview and feedback records are in place to feed it. |

## Estimated costs

**Development.** Phase One as delivered here. For outside quotes on what's left, rough effort: Phase Two polish and a weekly digest, 1 to 2 days; Phase Four interview preparation and salary notes, 3 to 5 days; a browser extension for form filling (Phase Three), 2 to 4 weeks and ongoing upkeep as employer forms change.

**Monthly running costs.**

| Item | Estimate |
| --- | --- |
| Claude, at $4 per million input and $20 per million output tokens: about $0.10 to $0.15 per resume, $0.10 per letter, $0.08 per set of answers or listing read | About $5 to $15 a month for 20 serious applications and 60 listings read |
| Convex and Vercel | Within The Shire's current plans; the Lookout adds a few thousand rows and one daily job |
| Job posting APIs | Free |

## What can't be automated reliably, and the alternative

| Can't be relied on | What the Lookout does instead |
| --- | --- |
| Whether an employer will pay someone in West Virginia, and whether he can work from other states | Reads what the listing says; otherwise writes the question for the recruiter and waits for a verified answer. Never assumes "remote" means either. |
| Whether an employer is legitimate | Flags scam signs and keeps the original employer link; legitimacy is a fact a person verifies (company domain, careers page, real recruiter). |
| Whether a workplace really suits independent, focused work | Reports the evidence in the listing, and the questions about meetings, queues, and schedule. |
| Searching Indeed, LinkedIn, and similar sites | Their terms forbid it; the Lookout opens the search there for him (Indeed, ZipRecruiter) and he pastes listings into Add a job. |
| Filling and submitting employer forms | Every ATS differs and many block automation; he submits on the employer's page with copy-ready documents and answers. |
| Promises about AI detectors | None made. Truthful writing in his own voice, checked against his own facts. |

## Acceptance walk-through (plan, section 16)

Automated in `tests/lookout.test.ts`: finds jobs beyond customer service titles (1); rejects every kind of requirement violation and gives rejected jobs no score (2); West Virginia lists, exclusions, Virginia versus West Virginia, fixed-address rules, and unknown travel (3); sales disguised as service, meetings, live queues, earning potential (4); closed pages, duplicates, scams (5); resumes built from confirmed history only, unsupported numbers blocked, health words blocked, the writer's rules (6); every dash form rewritten without breaking the sentence (7); unknowns go to checking, guesses never beat verified facts, the interview asks one at a time (8); hand moves can't approve or submit (9 to 11); deleting removes every Lookout table (12).

By hand, once his real profile is in: answer the interview; enter and confirm his history; add a few employers' boards and Search now; paste two or three real listings, including one obvious sales role and one with a state list; verify facts for one good match using the recruiter note; draft the resume and letter and read the checks; approve; submit on the employer's page; record the confirmation; download everything; and, on a test account, delete a search.
