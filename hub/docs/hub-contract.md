# Hub Contract: Wellness Hub Foundation Spec

2026-09-18 · Jen. Revised the same day to match `spec-update-1.md` (names and theme).

## Naming

The user-facing name of the Hub is **The Shire**. It comes from `APP_DISPLAY_NAME` in `core/config.ts` and is never written into a screen by hand. In this document, "the Hub" is the internal name for the foundation; the words a person sees are always "The Shire."

The four first modules are Every Box, Tend (the support app), Heartwood Fitness (the fitness module; id and route stay `fitness`), and Love & Release. Module display names come only from each module's manifest.

## Purpose and how to use this contract

The Hub is one private wellness home for Jen and John, where each of them logs into their own profile and reaches every app they use together through tabs. The first four apps (called modules here) are Every Box, the fitness module, Love & Release, and Tend. More modules will be added later, so the Hub must make adding one routine.

This contract defines everything the modules share: login, profiles, privacy, reminders, gentle day mode, shame-free rules, design, and AI safety. Every module spec points back to this document.

**Instructions for Claude Code:**

- Build the foundation once, in shared code. Modules must use it and never re-implement login, privacy, reminders, or gentle mode.
- When a module spec seems to conflict with this contract, the contract wins. Stop and flag the conflict rather than choosing silently.
- Diagnose root causes before fixing bugs. Explain the cause in one or two sentences before changing code, and don't patch symptoms.
- Keep this contract updated in the repo as `/docs/hub-contract.md` whenever the foundation changes.

## Users, profiles, and the user manual

There are exactly two accounts, Jen and John, linked as partners. There is no public sign-up. Each account has one profile, and every module reads from it.

Each profile holds a **user manual** that the person writes and edits themselves in plain language. Modules and the AI coach use it as context:

| Manual section | What it holds |
| --- | --- |
| What I struggle with | Their own words for what's hard, in any terms they choose |
| Early warning signs | What it looks like when they're starting to slide |
| What helps | Actions, words, and conditions that help |
| What makes it worse | Things to avoid, including well-meant ones |
| How to love me when I'm low | Practical, emotional, and spiritual support, in their own words |
| Communication needs | For example: literal language, time to process, no surprise conversations |
| Sensory needs | Light, noise, touch, and texture preferences |
| Faith anchors | Scriptures, prayers, or worship songs that ground them (optional) |

Each manual section has its own privacy setting (see Privacy model). The manual starts nearly empty. The Hub offers a gentle guided setup that can be skipped and never nags.

Other profile fields: display name, photo, time zone, reminder preferences, and module-specific settings stored under that module's own key.

## Hub shell and home screen

The shell is the frame around every module: a top bar with the name The Shire, one tab per module, the check-in button, and the profile menu. The "How are you, really?" check-in button belongs to the shell, not to any module, and is visible on every screen. Tend enriches what it opens, but the button itself is always there.

The home screen greets the person by name ("Welcome home, Jen.") and shows, top to bottom:

1. **Heads-up cards** from the partner that are still open, newest first.
2. **Gentle day banner**, if either person has gentle mode on.
3. **Pinned places** (added 2026-09-18 at Jen's direction): each person picks, in Settings, which places sit on their own home screen as widgets. John might pin Every Box; Jen might pin Love & Release. A pinned place shows its `homeWidget` card, or an enlarged tile until it has one. Pins are per person and never affect the partner's home screen.
4. **Today across modules**: at most one small item from each module that has something worth showing, such as a fitness session or an Every Box category. Modules that have nothing to show stay silent.
5. **Module tiles** that open each module, drawn as little places in the village, each with its own icon and accent.

On phones, the tabs become a bottom navigation bar, and the check-in button floats in a corner. Each module also gets its own direct URL (for example, `/tend`) so it can be bookmarked or pinned as a phone shortcut. That way either person can go straight to what they need on a hard day without passing through anything else.

The home screen should be settable as John's browser homepage and installable as a phone app (PWA) with an icon badge.

## Module autonomy: what each place is for

Added 2026-09-18 from Jen's direction. The apps work together, but each one keeps its own purpose, its own screens, and its own say over what it shows. No module changes, hides, or overrides what another module shows. Cross-module hooks carry information; what a module does with that information happens inside its own screens, on its own terms.

| Place | What it is for |
| --- | --- |
| Every Box | So John can visually see every box in his brain: every facet of life and the relationship, laid out where it can be remembered. Also where Jen adds to-dos and shares feedback instead of having the same conversation again. |
| Tend | So Jen and John can support each other where each is weak. Especially so John has skills, tools, and resources to know what Jen needs and show up for her, and she for him. |
| Heartwood Fitness | So Jen and John have an easier time caring for their bodies and managing their physical fitness. |
| Re-Centered (was Love & Release; module id `love-and-release`) | Made for Jen and likely used mostly by her, and open to John if it is a blessing to him too. Two doors: "Everyone, and me" and "{partner}, and me." |

Places for faith and finances are planned later, once The Shire is more complete.

## Notifications (added 2026-09-21)

A fourth delivery channel, off until a person turns it on for a device (Settings, "Reaching
you", or the one-time line on the home screen). The browser's push subscription is kept in
`pushSubscriptions`; the signing keys (VAPID) are generated once by the build and live only in
the Convex environment. A notification goes out only when the other person did something that
involves you: a heads-up (urgent ones get through quiet hours), a heads-up response, an ask or
a word or "I heard you say" in Kept Word, a repair invite or answer, a shared tender-week
forecast, a blessing left in Metamorphosis, and a season together. The text says only what the
recipient would see in the app anyway. Quiet hours are per person, in their time zone.
`convex/push/notify.ts` is the one door; `convex/push/send.ts` delivers.

## The front desk (added 2026-09-21)

The Shire is organized by place, but people arrive with a situation. So the home page has
a front desk: one box ("What's going on?") that finds the three best tools for a few
typed words, wherever they live, and one row of doors in feeling language, different for
each person ("Something stung," "I'm about to overfunction," "I can't get started"). Both
read `convex/toolIndex.ts`, the one list of every tool with the words people say for it.
The coach reads the same list and marks a tool it recommends with `[[tool:key]]`, which the
chat turns into an "Open …" button. "Talk it through" sits in the top bar and as a phone
button on every screen (`/talk?place=…`), and knows which place you are in: the mentor in
Metamorphosis, Re-Centered's tools in Re-Centered, the plain coach elsewhere. Room tools
show only for the room's owner, in the search and in the coach alike. No recents, no
favorites, on purpose: the home page stays quiet.

## Module system and adding future apps

Every module registers itself with the Hub through one manifest file. Adding a new app means writing a manifest plus the module's own screens, with no changes to the shell.

Each manifest declares:

| Field | Purpose |
| --- | --- |
| `id`, `name`, `icon`, `route` | Tab and URL |
| `theme` | The module's own palette and accents inside the Hub frame |
| `todayWidget` | Optional small item for the home screen's "Today" row |
| `homeWidget` | Optional larger card shown when a person pins this place to their home screen |
| `headsUpTypes` | Heads-up cards this module can send, if any |
| `sharedData` | Which data types are shared by default (everything else is private) |
| `crossModuleHooks` | Events it emits or listens for (see below) |
| `usesAICoach` | Whether it calls the AI coach layer |

**Cross-module hooks** let modules help each other through named events instead of reaching into each other's data. For example:

- Tend emits `checkin.low`; any module may listen, and what it does in response stays inside its own screens.
- Tend emits `forecast.tenderWeek`, and the fitness module suggests lighter sessions that week.
- Every Box emits `category.stuck`, and Tend offers to open Project Thinker for it.
- Tend emits `loveAction.done`, and Every Box can count it toward a relationship category if the couple turns that on.

A module works fully on its own even if no other module is installed. Hooks are bonuses, never dependencies.

Every module is always on for both people (decided 2026-09-18). Each person can rearrange the tab order in settings.

## Privacy model

Everything a person writes is private to them unless it is shared on purpose. This holds in every module, and it is enforced in the database layer, not just hidden in the interface.

Every record has one of three visibility levels:

| Level | Who sees it | Examples |
| --- | --- | --- |
| Private | Only the author | Journals, loop lists, story checks, mood logs, Love & Release circles |
| Shared | Both partners | Every Box categories, heads-up cards, repair conversations, the Evidence Bank |
| Shared summary | Partner sees a summary the author approves | For example, "Jen's tender week starts Tuesday" without the underlying tracking data |

Rules:

- Private is the default for any new data type unless a module's manifest names it as shared.
- Sharing is always an explicit action, with a preview of exactly what the partner will see.
- A lock icon marks private items. A two-person icon marks shared ones.
- Either person can un-share something they shared, and it disappears from the partner's view.
- Neither account can view, export, or reset the other's private data. There is no admin override.
- Deleting something deletes it, rather than hiding it.
- Each person can export all of their own data as a readable file.

## Heads-ups and the reminder system

The Hub owns the one channel for reaching the partner. Modules never send their own notifications. They hand a heads-up to the Hub, and the Hub delivers it.

**A heads-up card** holds:

- Who sent it and when.
- A short, plain status line in the sender's words ("Rough day").
- What would help, chosen by the sender: space, quiet presence, practical help, words, or "please don't fix it."
- Do / Say / Skip suggestions, drawn from the sender's user manual.
- Response buttons: "I'm on it," "Send a hug," and "Can we talk later?"

The card stays open until the receiver responds or the sender closes it. The sender sees the response.

**Delivery uses three channels**, because generic push notifications get lost among everything else on a phone:

1. **Home screen.** Open cards appear at the top of the home screen, which John can set as his browser homepage.
2. **Icon badge.** The installed app's badge counts open heads-ups only, never chores or reminders.
3. **Calendar invite.** A recurring daily check-in invite links to The Shire. Time-sensitive heads-ups can also add a one-off calendar event if the sender chooses.

Push notifications are optional and off by default. Each person sets quiet hours. A heads-up marked urgent by the sender can break quiet hours. (Push delivery and quiet hours are not built yet; see "Build phases".)

## Gentle day mode

A gentle day is a signal, not a mode. It is per person, and it tells the partner that today is a hard one. Revised 2026-09-18 at Jen's direction: **a gentle day never hides, removes, or changes anything in any module or on any home screen.** Every app looks and works exactly the same on a gentle day as on any other day.

**It turns on** when a person taps the gentle day toggle in the top bar, or when a check-in comes in low and the person accepts the offer to turn it on. It never turns on silently.

**While it's on:**

- The person's own top bar shows the toggle as on, so they can see it at a glance.
- The partner's home screen shows a quiet banner ("Jen's having a gentle day") with a link to her heads-up card, if she sent one.
- That is all. Modules do not react to it, and no screen simplifies, filters, or rearranges itself.

**It turns off** by tapping the toggle, or at the next check-in if the person chooses "Feeling steadier." If they don't, it stays on. There is no time limit and no counter of gentle days.

**Low-demand screens** still exist, but as a fixed design for the screens that need them (the check-in and "Need help now"), not as something that switches on. See Visual design.

## Shame-free design rules

Both users wrestle with shame and perfectionism, so the Hub must never make either of them feel behind, failing, or graded. These rules apply to every module, copy line, and notification, and they override any module spec.

**Never:**

- Streaks, or anything that can "break."
- Scores, grades, percentages of completion toward a personal standard, or leaderboards between the two users.
- Red overdue badges, missed-day counters, or "you haven't done X in N days" messages.
- Guilt copy such as "Don't forget!", "You missed…", or "Get back on track."
- Comparing one partner's activity with the other's.

**Always:**

- Treat "done" as the win, and "good enough" as done.
- Greet a return after a gap with "Welcome back," never with what was missed.
- Celebrate small actions specifically ("You got the first step down") rather than with generic praise.
- Offer the smallest possible version of anything (a 2-minute option, a one-line option).
- Make every reminder easy to snooze or dismiss without explanation.

**The one exception** is Every Box's freshness indicators, because noticing what needs tending is its whole purpose. Freshness stays inside Every Box, uses soft colors (never red), and is never counted toward anything elsewhere in the Hub.

`npm run check-copy` scans every screen for the forbidden phrases and fails the build if one appears.

## Visual design, accessibility, and low-demand mode

The Hub frame is a cozy village: green, mossy, woodsy, and welcoming, like coming home to a warm hearth at the end of a long day. Each module brings its own personality inside it. The fitness module keeps its sunflower and sunshine accents; Tend is a hearth corner of sage green, warm wood, and candlelight gold. Jen is a visual learner, so the Hub leans on icons, color, and simple diagrams over long text.

**Frame design** (from `spec-update-1.md`):

- Color tokens live in one theme file, `core/theme/tokens.ts`, in light mode (parchment) and dark mode ("lantern-lit evening"). Every text and background pairing passes WCAG AA in both modes, and a test enforces it.
- Headings in a warm, rounded serif (Fraunces); body text in a friendly sans-serif (Nunito), at least 16px.
- Rounded corners everywhere, round-topped cards, and arched, doorway-style tab buttons.
- One outline icon set (Lucide), leaning on garden, hearth, lantern, cottage, leaf, and path icons.
- Subtle wood-grain, paper, and moss textures, soft and flat. They turn off completely in the "quiet visuals" setting and in low-demand mode.
- Original artwork only: nothing borrowed from any book or film.
- Motion is minimal and respects the device's reduce-motion setting. No flashing, no sudden pop-ups, and no autoplaying sound.

**Accessibility and sensory comfort:**

- Text size and contrast controls in settings.
- A "quiet visuals" setting that mutes colors and removes all animation.
- Plain, literal wording in all copy. No sarcasm, idioms, or vague phrases like "soon."
- Clear, predictable layouts that don't move around between visits.
- Every screen reachable by keyboard and labeled for screen readers.

**Low-demand screens** are a fixed design, not a switch: at most three large choices per screen, one idea per screen, and short text. The shell uses it for the check-in and "Need help now." A module may design any of its own screens this way, but nothing turns it on or off.

## AI coach layer and safety guardrails

The Hub provides one shared AI coach service, powered by the Claude API, that any module can call. Modules must not call the API directly. Routing every call through one service keeps the safety rules consistent.

**How it works:**

- Each call includes the current person's user manual (only the sections they've allowed the coach to use) plus the module's own task prompt.
- The coach sees only the current person's private data, never the partner's. It can see the partner's manual sections that the partner has shared.
- The API key lives on the server only, never in the browser.
- Conversations are private to the person, and each person can delete them.
- A reply always comes back finished (2026-12-28). The model's thinking and its visible words share one output cap, and at the old cap of 1024 tokens the thinking could use most of it, so replies stopped mid-sentence. The cap is now 8000 for the coach and 4000 for Pip and the one-shot writers (letters, seasons, circle sort), and a reply that still runs out is finished with one follow-up call (`convex/coach/complete.ts`) or, failing that, trimmed back to its last whole sentence (`convex/coach/finish.ts`).

**Coach character (the base system prompt):** warm, plain-spoken, and practical. It gives concrete next steps over general comfort, uses literal language, and keeps answers short unless asked for more. It can draw on the person's faith anchors when they've enabled that.

**Hard guardrails (built into the shared service, not left to modules):**

- The coach is a support tool, not a therapist or doctor. It never diagnoses, never adjusts medication, and encourages professional care when patterns suggest it would help.
- **Crisis detection.** If a message suggests thoughts of suicide, self-harm, or being unsafe, the coach stops its normal flow. It responds with care and shows the 988 Suicide & Crisis Lifeline (call or text 988 in the US) and 911 for immediate danger. It offers to send the partner an urgent heads-up with one tap. This screen must also be reachable from a "Need help now" link in the profile menu at all times.
- It never takes sides in a conflict between the two partners. It helps each person understand themselves and the other.
- It does not endlessly repeat reassurance. When someone asks for the same reassurance again and again, it gently names the loop and offers a grounding or "sit with it" tool instead.
- It never shames, lectures, or uses guilt, in line with the shame-free rules.

**Safety plan:** each person can fill in a simple personal safety plan (warning signs, what calms them, people to call, reasons to hold on). It lives behind the "Need help now" link and is optionally shared with the partner.

## Tech stack and data architecture

The original recommendation was Supabase. Every Box already runs on Next.js with Convex and Convex Auth, and this contract says to keep Every Box's stack when it differs, so the foundation is built on the same stack. The trade-off is in `docs/foundation.md`, "Why Convex".

| Layer | Choice | Why |
| --- | --- | --- |
| App | Next.js with TypeScript, installable as a PWA | One codebase for browser and phone, with icon badges |
| Database and login | Convex with Convex Auth (email and password; exactly two accounts) | Same as Every Box, so phase 2 is a move, not a rewrite. Clients can only reach data through Convex functions, and every function runs the privacy gate. |
| Live updates | Convex reactive queries | Heads-up cards appear instantly for the partner |
| AI | Claude API, called only from a Convex action | Keeps the key secret and routes everything through the guardrails |
| Calendar | Per-person `.ics` feed at a secret URL | Works with any calendar app, no extra accounts |
| Hosting | Vercel | Simple deploys from the repo |

**Repo layout:**

```
/app            Hub shell routes, home screen, settings
/core           config, theme, copy, modules registry, shell, ui, calendar, manual
/convex         schema, auth, privacy gate, profiles, manual, heads-ups, gentle mode, events
/modules/<id>   one folder per module, each with its manifest.tsx
/docs           hub-contract.md, spec-update-1.md, foundation.md, and one spec per module
```

**Core tables:** `profiles`, `userManualSections`, `headsUps`, `gentleModeState`, `events` (the cross-module event log), `checkIns`, `coachConversations`, and `safetyPlans`. Every owned table has `ownerId` and `visibility` fields, and `convex/lib.ts` enforces the privacy model on every read. Module tables live in the same schema, prefixed with the module id (Every Box uses `eb`), and follow the same rules.

## Build phases and moving Every Box in

Build the foundation first, then add modules one at a time. Each phase ends with something Jen and John can actually use.

| Phase | What gets built | Done when |
| --- | --- | --- |
| 1. Foundation | Shell, login, profiles, user manual, privacy, heads-ups, three delivery channels, gentle mode, shame-free copy, event bus | Both can log in, fill a manual section, and send and answer a heads-up |
| 2. Every Box | Move the existing Every Box code into `/modules/every-box` and connect it to the foundation | Every Box works as before, inside The Shire, using its login and reminders |
| 3. Tend | Build from its own spec | Check-in, core tools, and partner cards work end to end |
| 4. AI coach and safety *(built 2026-09-19)* | Shared coach service (`convex/coach/`), crisis flow, safety plan | Crisis detection tested and "Need help now" works from every screen |
| 5. Fitness module *(moved in 2026-09-19)* | Heartwood, built on its own, moved in as an embedded app at `/fitness/app/` (docs/heartwood-migration-plan.md) | First generated plan runs inside The Shire |
| 9. The Apothecary *(built 2026-09-23)* | Its own place, from docs/apothecary-spec.md | An ask saves an entry and gets the six-part answer; the daily line and patterns work; Where to go points at real finders |
| 8. The Orchard *(built 2026-09-22)* | Its own place, from docs/orchard-spec.md | A person can be planted with a story and pearls, checked (halo, safe, compass), moved with the slow-trust rule said out loud, and shared |
| 7. Renewed Mind *(built 2026-09-21)* | Its own place, from docs/renewed-mind-spec.md | A line can be written, rehearsed, captured against, and backed by evidence; the coach hands lines back word for word |
| 6. Love & Release *(moved in 2026-09-19)* | Built on its own, moved in as an embedded app at `/love-and-release/app/`; Re-Centered became its second door the same day (docs/love-and-release-migration.md) | Circles work with private-by-default data |

Deferred from phase 1 on purpose: optional push notifications and quiet hours (no channel exists yet to apply them to). The crisis screen with 988, 911, the one-tap urgent heads-up, and the safety plan editor are built.

**How the coach is wired (phase 4):** the only model call is the Node action `convex/coach/chat.ts`, which reads `ANTHROPIC_API_KEY` from the Convex environment. Modules pass a task key (never prompt text) and a conversation id. The system prompt is built in `convex/coach/prompt.ts` from the base character, the guardrails, the person's coach-allowed manual sections, and the partner's shared sections. Crisis wording is checked by the pure `convex/coach/safety.ts` both in the browser (every text field shows the crisis card as someone types) and on the server (the coach answers with a fixed care message and never calls the model). Since 2026-11-29 (Jen: "it constantly takes what I am saying out of context") the check has two levels: **crisis** for explicit wording (suicide, kill myself, end my life, a plan, took the pills, he is going to hurt me, "I don't want to live" said flat or with "anymore"), which still gets the fixed reply and the card before any model call; and **concern** for wording that can mean that but often doesn't ("I don't want to live in a body that...", "I don't want to live like this", "I can't do this anymore", "I feel unsafe"), and for any explicit phrase that is negated ("I do not want to die", "I'm not suicidal", "I would never kill myself") or about someone else ("my friend wanted to die"). A concern goes to the coach, the Hearth, and Pip as a normal turn with `CONCERN_NOTE` in the system prompt: read the whole message; if it really is about dying, self-harm, or danger, ask one plain question about safety and give 988 and 911; if it is plainly about something else, don't bring up crisis lines at all. Text fields show the card only for crisis. **2026-12-10 (Jen: "it doesn't matter what I say, I cannot get through"):** "killing myself to make them comfortable" fired the fixed reply, so the approach changed. The fixed, model-free reply now covers only unmistakable statements: intent said plainly ("I'm going to kill myself", "thinking about killing myself", "I want to end it all"), suicidal, end my life, a plan, a goodbye note, the pills, cutting myself, "I don't want to live" said flat, no reason to live, better off dead, and physical danger ("I'm not safe", "he is going to hurt me"). "I want to die", "killing myself", "hurt myself" and the like are concern, read whole by the coach. The coach (and Pip) may themselves judge a message as real risk after reading it: they begin the reply with the tag `[[crisis]]`, which is stripped (`takeCrisisTag`) and brings up the card. And when the previous assistant message was the automatic reply (`wasAutoSafetyReply`), the next message never gets the fixed reply again whatever it matches; it goes to the coach with `CORRECTION_NOTE`: believe a correction, say in one sentence that the earlier reply misread them, and go on. Reassurance loops are detected the same way and the coach is told to name them.

**Moving Every Box in:** before changing any code, Claude Code should read the current Every Box project and write a short migration plan. The plan covers what it will keep, what it will switch to the foundation (login, reminders, notifications), and how existing data will move over. Jen approves the plan before migration starts. No existing data should be lost.

**Adding a future module:** write its spec with a reference to this contract, create its manifest, and build it in `/modules/<id>`. The shell should need no changes.

## Paths (2026-09-23)

A path is two to five tools in a row for one situation, walked one step at a time
with a single Next button (`convex/paths.ts`, `core/paths/`). The front desk offers
one when the words fit ("Walk me through it"), the coach can propose one with a
`[[path:KEY]]` tag that becomes a Start button, and `/paths` lists every path this
person can start plus a builder for their own (kept in `moduleSettings.hub.paths`).
Where someone is on a path lives in `moduleSettings.hub.path`, so the bar under the
top bar follows them across devices and survives a step inside Heartwood or the
Re-Centered app. Heartwood accepts `?session=<templateId>` and `?five=1` on the way
in and offers that session on Today without touching the planned week. A path is
offered only when every step is open to this person (room gates). Nothing is
counted; stopping is just stopping; the last step asks "Did it help?" and keeps
nothing.

## Felt: the wheel and the body (2026-09-28)

One feelings wheel for both people (`core/felt/`): seven cores in the middle ring;
tap one and its slice grows into a ring of finer words, then chips for the finest.
Then a body outline, front and back, tap every area you notice it, then sensation
words and a box per area. Keep logs a `felt` row (feelings, body notes, context,
time), private unless one entry is shared, and drops the words into whatever field
opened it. It sits next to the check-in, every coach chat (Talk it through, Tend,
the Hearth, the mentor), Send a heads-up, Let it land, Whose is this?, John's
Mirror (adds to his feeling and body chips), The Apothecary's log, and its own page
at `/felt` with plain patterns (`patterns()`, `patternLine()`, and a Heartwood
session that fits the areas that keep showing up). The coach sees the last five
entries; Seasons gets counts and the most-named feelings and areas for the person's
own season. Nothing is scored.

## Someone in my circle (2026-09-29)

Jen's ask: a box in Re-Centered for what she knows about a person she is letting in, and the coach sorting it into green flags, red flags, something to confront, something to monitor, and not enough to tell yet. At `/love-and-release/circle`, a fourth tile on Re-Centered's front door. Green and red flags are tappable chips, as many as fit, plus "my own" for each; the note takes rich text up to 20,000 characters. Rows live in `rcCircle` (owner-scoped, always private; `convex/reCentered/circle.ts`). "Sort it with the coach" is one model call (`convex/reCentered/circleSort.ts`) under the coach's usual character and hard rules, with the reply parsed into buckets by `parseSort` in `circlePure.ts`; editing the note clears the old sort. "Talk it through" opens the coach with the note, flags, and sort as its silent opening (task `reCentered.circle`). Tool `rc.circle` and a door for both people, "I'm adding someone to my circle". Not room-gated: each person has their own private rows. Nothing is counted or shared.

### Paths from a coach reply, and picking up a conversation (2026-09-29)

Jen's ask: the coach named several tools in one reply, she completed one, and couldn't find the others afterwards. Two changes. (1) When a reply points to two or more tools, tapping any of them starts a path through all of them, that one first, so the rest wait in the path bar; a button at the end walks them in the coach's order. The path is carried in the path state itself (`PathState.steps`/`name`, `pathFromState`, `replySteps` in `convex/paths.ts`; `startSteps` in `usePath`), since it isn't in PATHS or the person's own list. (2) Coming back to the coach in the same place within a day lands in that conversation again, with a "picking up where you left off" line, unless the chat opens with its own context (a passage, a person in the circle) or they tap New conversation. Every conversation is still under All my conversations.

## Reaching people: channels, Every Box reminders, home-screen icons (2026-10-03)

Jen and John's ask. Three pieces.

**Channels.** `convex/push/channels.ts` names the AREAS (heads-up, tend, every-box, kept-word, seasons, metamorphosis, orchard, other; keyed by the first part of the link a notification opens) and three ways: push (devices, as before), email, text. Each person's choice per area lives in `profile.reminders.channels`, with `reminders.email` (blank = sign-in address) and `reminders.phone`. `notify()` in `push/notify.ts` now fans out by the person's choice for the link's area, or by an explicit `channels` on the notice; push still needs "Notifications on"; quiet hours hold every way back unless urgent. Email goes through Brevo (`push/email.ts`; env BREVO_API_KEY, EMAIL_FROM, optional EMAIL_FROM_NAME), texts through Twilio (`push/text.ts`; env TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM). `push/channelStatus.ts` tells the UI whether each is connected; the Notifications page (`/notifications`, in the account menu and Settings) holds the setup steps, the address and number, and the ways-by-area grid.

**Every Box reminders.** `ebReminders`: one row per person per box (afterDays, hour in their time zone, everyDay, channels, lastSentAt). `convex/everyBox/reminders.ts` has `mine`, `set` (upsert or delete), `setAll` ("remind me about every box"), and `tick`, run hourly by `crons.ts`; `remindersPure.ts` decides when one is due (tested). UI: a "Remind me" card on each box page, a per-box list at `/every-box/reminders` (links from Boxes, Every Box settings, Notifications). The line above every meter now reads "Last done {date} · {n} days ago" (`lastDoneLine`). Reminders are private to the person who set them, and nothing is counted.

**Home-screen icons.** `app/[moduleId]/layout.tsx` gives each place's pages their own manifest (`/m/{id}/manifest.webmanifest`, start_url the place) and icon (`/m/{id}/icon`, drawn with next/og from `core/modules/brand.ts`), so "Add to Home Screen" from inside a place puts that place on the phone on its own. The Shire's own manifest keeps the home page and now lists every place as a shortcut. A website cannot be a live widget on a phone; the icon and the badge are the closest thing, and Settings says so.

## Rooted (2026-11-03)

Jen's ask: a place for attachment work, since her pattern has been disorganized with an anxious lean, drawn to avoidant people, and she is done with the cycle. Its own tile (`modules/rooted`, id `rooted`, route `/rooted`), private to each person, both can use it. Content lives in `core/rooted/content.ts`: the four styles (origins, inner rules, under stress, inside, with, the way toward secure, a faith line each), the anxious–avoidant trap, earned security, protest behaviors with the secure move beside each, practices (pointing at Ground Me, Sit With It, the wheel, Come sit, Repair, Talking with him), secure-voice scripts, twelve early avoidant tells each with a fair exception and the secure contrast, a what-to-watch timeline, fail-safe starters, and anchors. Tables `rtChecks` ("Where I am today": 0–3 per style, what pulled and steadied, note, felt) and `rtPeople` (the map of past people). Fail safes (vow, tripwires, checklist) live in `moduleSettings.rooted` (`convex/rooted/pure.ts`). The coach: `ATTACHMENT_BRIEF` plus her fail safes and latest read go into the prompt for `rooted.*`, `orchard.*`, `reCentered.talk`, `reCentered.circle`, and the Hearth; the circle sorter reads notes against the tells and her tripwires. Tools `rt.*`, two doors, two paths (`her.activated`, `her.newPerson`). Mantel lines: a line handed back in the last two weeks stays out of the coach's list, the rest rotate daily, and the prompt now says at most one per conversation and usually none (Jen, same day).

## Us, inside Rooted (2026-11-06)

Jen's ask, for her and John: the anxious–avoidant (pursue and withdraw) loop in their marriage. A wing of Rooted at `/rooted/us`, open to both. Content in `core/rooted/us.ts`: the dance (six sections, the loop as the enemy), nine self-discovery prompts, thirteen alternative moves by role (pursuer, withdrawer, both; when, instead of, say this, why), six couple practices, six agreement fields with starters, five catch roles. Tables: `rtUs` (one shared row per couple, visibility shared, both edit: trigger, steps with who/does/feels/thinks/needs, ends, agreements, signatures reset on any change), `rtSide` (each person's answers, private, shareable per answer), `rtCatches` (private accountability log). Coach task `rooted.us`; `usContext` (own side, partner's shared answers only, the shared loop and agreements) also goes into Tend's Repair and Talk It Out. Tools `rt.us`, `rt.usInstead`, `rt.usAgreements`, `rt.usCaught`; doors for both; path `us.loop` (Ground Me, Agreements, Instead, Repair). Hard rule 3 (never take sides) is restated in the task prompt.

## Noticed (2026-11-16)

Jen's ask: a gratitude journal and evidence log about John and their marriage, in one place. Lives in her Re-Centered "John, and me" room at `/love-and-release/john/noticed` (`modules/re-centered/screens/Noticed.tsx`, table `rcNoticed`, functions in `convex/reCentered/noticed.ts`, pure helpers in `noticedPure.ts`). A daily entry: ways he showed love (chips plus her own), what he did well, what she's grateful for about us, and optional "evidence against" old lines (several at once since 2026-11-18, `evidence: {line, note?}[]`; `evidenceAgainst` is the older one-line form, folded in by `evidenceOf`) pulled from Renewed Mind and Loop Map beliefs, each with a box for how the specifics went against that line. The notes ride along in the coach's line and the read-backs. "Tell him" sends one entry as a note by the ways he chose and marks it shared; nothing else leaves. "On a hard day, read this" hands back five entries chosen by the date, spread across the log. "This month, read back" lists a month and drafts a letter in her voice to copy. The coach, Mom, and Dad get up to eight recent lines (rotated daily) with the mantel's "rarely, at most one" rule. Tool `rc.noticed`, door "Something good John did". No totals, no streaks.

## Apps built on their own, under the toolbar (2026-11-18)

"Everyone, and me" (`/love-and-release/everyone`) and Heartwood (`/fitness`) open inside
`core/embed/EmbeddedApp.tsx`: a frame fitted between the top bar and the phone's bottom bar,
so every place in The Shire keeps the same toolbar. Each app reports its screen with
`postMessage({ type: "shire:route", app, path })` (same origin only) and the frame keeps the
address bar in step with `history.replaceState`. See docs/love-and-release-migration.md and
docs/heartwood-migration-plan.md.

## Evidence for the New, reshaped (2026-12-01)

Jen's picks from the suggestions. The moment comes first ("What happened"), then "What does this moment say about you?" with her truer lines as tappable chips (several at once; `addEvidenceMany`) and "A line I haven't written yet…" to type one on the spot (`addEvidenceForNewLine` stays for the older form). Each line gathers all its proof in one place (`gathered`): rows written here, Live It steps marked "it proved it" (tagged from their `evidenceId`), Noticed entries filed against the same old line (`noticedMatchesLine`, by words), and Evidence Bank entries about her filed under a line with one tap (`fileFromBank`, `rmEvidence.source`/`sourceId` so nothing files twice; unfiled ones are listed below the lines). "Read them to me" is a deck for a hard day: one line at a time, old line in grey, truer line in bold, the verse if there is one, the proof beneath. The coach, Mom, and Dad get up to six "line plus proof" pairs a day (`evidence` in the coach context) under the mantel's "rarely, at most one" rule.
