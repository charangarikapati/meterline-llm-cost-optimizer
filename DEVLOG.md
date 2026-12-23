# Dev Log

This file mirrors `BUILD_LOG.md` exactly, and `BUILD_LOG.md` is the one that is
maintained. The brief calls for a build log; the submission form names a dev log.
Rather than keep two documents that drift, this file carries the same text and
says so here. If they ever disagree, `BUILD_LOG.md` is correct.

Last mirrored: 24 December 2026.

---

# Build Log

One entry per day for all six days, in the format the brief asks for. Hours
are hours worked on the project that day. AI assistance is named where it was
used. Where code was written on one day and committed on the next, both dates
are stated so this log and the git history can be read against each other.

## Day 1 — 2026-12-18
**Hours worked:** 0
**Shipped today:** Nothing. The shortlist and the assignment arrived at 12:38 pm
and the brief was read through; no code was written and no repository existed.
**Learned:** The brief is a six-day take-home worth 100 points, 25 of them
entrepreneurial, with five pass-fail gates and a fixed list of required files.
**Stuck on:** Nothing technical. The build had not started.
**Tomorrow:** Create the repository and get a base app running.

## Day 2 — 2026-12-19

**Hours worked:** about 5 hours, in two sittings.

**Shipped today:** Public repo `meterline-llm-cost-optimizer` with a Next.js 15
app-router scaffold in TypeScript and Tailwind v4 (`package.json`,
`tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `app/layout.tsx`,
`app/page.tsx`, `app/globals.css`, `.gitignore`, `README.md`), building clean.
Then deployed it: live at https://meterline-llm-cost-optimizer-weld.vercel.app/,
build Ready, and confirmed it answers with no login in a private window.

The second sitting was the cost engine, `lib/cost.ts`, with 14 tests in
`lib/cost.test.ts`. It holds no prices: `costOfRequest`,
`costOfRepeatedRequests`, `monthlyCost`, `savingFraction` and `formatUsd` take a
price as an argument, so the arithmetic can be tested without the price table
existing yet. Inputs are validated, so a negative token count or a NaN price
throws instead of producing a quiet wrong number. Written on the 19th and
committed on the 20th, so it appears in Day 3's git history rather than this
one.

**Learned:** Tailwind v4 needs the `@tailwindcss/postcss` plugin and a single
`@import "tailwindcss";`, with no `tailwind.config.js` step. A Vercel
deployment URL sits behind SSO while the production domain does not, and the
five-date commit gate means the repo has to exist early in the week. On the
engine: keeping prices out of the maths is what makes the maths testable. The
first version read prices from a module and every test had to know a real price
to assert anything; splitting the two meant the tests could use round numbers
and the price table could change without touching them.

**Stuck on:** Nothing blocking. Deployment resolved today. The open question was
where the price table should live and how to keep a source per model, which
became Day 3.

**Tomorrow:** The model table and the pricing data that feeds it, then the cost
engine wired to real prices and the pricing levers, with tests.

**AI assistance:** the scaffold, the deployment steps and the cost engine were
produced with an AI coding assistant (Claude, through Instinct) working from the
brief, reviewed file by file and built and tested before committing. The
decision about what the engine should and should not contain was mine.

## Day 3 — 2026-12-20

**Hours worked:** about 4 hours, in two sittings (an early-morning one and an
evening one).

**Shipped today:**

- `lib/models.ts`: 15 models across 6 providers, each with its tier, standard
  rates, cache-hit and cache-write rates where published, batch discount where
  published, and the pricing page it was read from. `PRICE_CHECKED_ON` is
  2026-12-20. Helpers: `modelsByProvider`, `findModel`, `modelForTier`,
  `alternativesInTier`.
- `lib/models.test.ts`: 9 tests, including that `modelForTier` returns the
  cheapest model in a tier rather than the first one listed.
- `PRICING_SOURCES.md`: every pricing page read, with the date, plus the six
  things that could not be sourced (Mistral Small and Ministral unpriced, the
  Mistral cache rate, DeepSeek batch, Groq Llama at contact-sales, Groq cache
  and batch, and long-context rates).
- `MODEL_TIERS.md`: tier placement per provider with the provider's own wording
  and a link.
- `lib/levers.ts`: the five levers in the order the brief fixes (downgrade,
  routing, caching, batch, committed). The bill is carried as parts, one per
  model, so caching and batch act per model and each step starts from the
  previous step's total. Where a provider publishes no cache or batch rate the
  lever reports `unsupported` and claims no saving.
- `lib/levers.test.ts`: 9 tests. The important one is the no-double-counting
  test: the line savings must add up to baseline minus final exactly, and the
  engine throws if they do not.
- Whole suite: 32 tests passing, `tsc --noEmit` clean, `next build` clean.

**Learned:** the order of the levers is not cosmetic. Applying batch before
caching gives a different (larger) saving for the same workload, because each
discount is a percentage of whatever is left. Chaining the steps and deriving
every saving from the difference between consecutive totals is what makes the
report honest, and it caught my own first attempt at pricing caching off the
baseline.

**Stuck on:** two price gaps I could not close without guessing. Mistral does
not publish a prompt-cache rate for the models in the table, and Groq does not
publish batch or cache rates for the Llama models it lists at contact-sales.
Both are recorded as gaps and both levers report `unsupported` for those
models rather than assuming a number.

**Tomorrow:** the UI. A form that takes a workload, shows the five steps with
before and after, and a table of like-for-like alternatives with the source
link for every price.

**AI assistance:** the price table, both docs and the levers engine were
written with an AI coding assistant (Claude, through Instinct) working from the
assignment brief. Every price came from the provider's own page and the URL is
on the record; the tier placement, the lever order and the decision to report
gaps instead of filling them were mine. The work was written on the 19th and
the 20th and committed on the 20th, in the order shown above.

## Day 4 — 2026-12-21

**Hours worked:** about 3 hours, evening.

**Shipped today:**

- `lib/workload.ts`: the shape of one workload line (model, requests a month, average input and
  output tokens, task type, quality requirement, repeated-prefix share, share that can wait) plus
  validation, the mapping onto the engine, and the read/write helpers for browser storage. The
  quality requirement gates the downgrade rather than the code guessing what a task tolerates; a
  zero prefix switches caching off and a zero wait share switches batch off, so neither reports a
  saving that cannot be taken.
- `lib/levers.ts`: the batch lever now takes the share of traffic that can wait (`batchShare`),
  defaulting to 1 so the old behaviour and every existing test are unchanged. Discounting the
  whole bill when only a fifth of the traffic can wait was the first real bug this caught.
- `lib/report.ts`: lines to a report — current and optimised totals, per-line saving, a one-
  sentence reason naming the model to move to and the levers that carry the saving, the three
  cheapest defensible alternatives, the contribution of each lever, and the headline treatment
  (>$1,000 a month, $50 to $1,000, under $50).
- `app/page.tsx`: the form and the results page. Multi-line workload with add and remove, every
  field the brief lists, state persisted to local storage and restored on reload, then the results:
  three headline cards, per-line breakdown with the reason, the top-three comparison table, a bar
  chart of lever contributions, the Meterline call block above $1,000, and the honest "already
  close to the floor" message with the price-drop signup under $50.
- `lib/workload.test.ts` and `lib/report.test.ts`: 30 new tests, including that the lever totals
  add up to the headline saving, that half the batch share saves half as much, that a frontier
  quality requirement keeps the alternatives in the flagship tier, and that the Meterline call
  only appears above a thousand a month. Suite now 62 tests, `tsc --noEmit` clean, `next build`
  clean.
- `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, `METRICS.md`: the entrepreneurial files, with
  the assumptions stated rather than buried. The unit economics work backwards from 3,000 reports
  a month to five customers, and the $1M ARR section shows the funnel it needs.

**Learned:** the honest branch is the hard one to design. It is easy to render a saving; deciding
when to tell someone their setup is already fine, and putting the price-drop signup there instead
of a sales call, is a product decision that has to live in the report rather than in the page, so
that the page cannot show a call to action the numbers do not support.

**Stuck on:** the lead capture is not wired to a backend yet — the price-drop form saves on the
device and says so — and the results are not yet shareable by URL. Both are tomorrow's work, with
the plain-English intake.

**Tomorrow:** the plain-English intake with a schema-checked LLM call and a manual fallback, then
the results permalink with its link preview, and email capture into a real store.

**AI assistance:** the form, the report builder, the tests and the four documents were written
with an AI coding assistant (Claude, through Instinct) from the brief, then read, run and tested
before each commit. The decisions about lever order, what the quality setting is allowed to change,
and when the page should refuse to sell anything were mine.

**The repair, in the early hours of 22 December.** Most of what happened after
the Day 4 commits was not new work. The uploads that evening landed with their
indentation collapsed and with stray copies left at the repo root, and the
deployed page was still the old scaffold. The first hours of 22 December went
on restoring the tree byte for byte from the tested local snapshot: six stray
files deleted, twenty-two files re-uploaded, and each one checked against the
snapshot hash before its commit. Then all 26 files were pulled back through the
GitHub contents API and diffed against the snapshot until every one matched
exactly, the build went green, and the live page showed the form and the results
for the first time. No feature was written in those hours, and this entry says
so rather than counting them as Day 4 delivery.

## Day 5 — 2026-12-22

**Hours worked:** about 5 hours: two in the morning on the documents and CI, three in the evening on the three missing MVP features below.

**Shipped today:**

- `ARCHITECTURE.md`: the five layers and what each one owns, the data flow from
  form to report, and the decisions that would otherwise be invisible in the
  code — prices kept out of the maths, the lever order as part of the answer,
  unsupported reported instead of zero, batch applied to the share that can
  wait, and the report kept pure so its dollars can be asserted in tests.
- `TESTS.md`: all 62 tests by file, what each one proves, how to run the three
  checks, and an honest list of what is not covered — no component or end-to-end
  test, no automatic price scrape, and browser storage only exercised by hand.
- `PROMPTS.md`: how the AI assistant was used, the standing rules it worked
  under, what was asked for each day, and what it did not do. Written plainly
  rather than as a transcript, and it says so.
- `.github/workflows/ci.yml`: tests, `tsc --noEmit` and `next build` on every
  push and pull request to main, on Node 20, with `npm ci`.
- `package-lock.json` committed for the first time, so CI installs the exact
  tree that was tested rather than whatever the ranges resolve to that day.
- `BUILD_LOG.md` itself: two entries both headed Day 2 were merged into one, and
  the repair above is now part of the record.

**Learned:** writing the architecture down after the code is written is worth
more than writing it before. Three decisions I had made by feel turned out to be
load-bearing when I had to state them: that the report never reads the clock or
the network, that `unsupported` is a different answer from zero, and that the
lever order changes the number. A reviewer reading only the code would have had
to infer all three.

**Added later the same evening, after re-reading the brief's MVP list:** the
brief says "MVP features (all six required)" and three of them were missing:
plain-English intake, lead capture with storage and abuse protection, and the
shareable report URL. They landed tonight rather than being discovered tomorrow.

- `lib/intake-schema.ts` and `lib/intake.ts`: the one place a model runs. A
  single user turn to `gemini-2.5-flash` with `responseMimeType: json`, a 900
  token output cap and a 12 second timeout. The reply is validated against the
  same rules the manual form uses, every field the model had to guess is
  reported back so the form can mark it, and any failure (no key, timeout, bad
  JSON, unknown model id) leaves the manual form exactly as it was.
- `app/api/intake/route.ts`: the endpoint, with a 1,200 character input cap, 20
  calls per IP per hour and a daily spend ceiling checked before the call.
- `lib/leads.ts`, `app/api/leads/route.ts`: email required, company, role and
  spend band optional, validated server-side, rate limited per IP, written to
  Supabase, then one Resend email with the public link. If either key is absent
  the lead is still stored and the link is still shown, and the UI says which
  part did not happen instead of pretending.
- `app/r/[id]/page.tsx` and `opengraph-image.tsx`: the public report, rendered
  from a stripped snapshot (models and dollars only, never the email or the
  company) with a generated preview card showing the annual saving.
- `lib/intake.test.ts`: eight tests on the model's output, including the two the
  brief asks for. The suite is 70 tests now, up from 62.
- `supabase/schema.sql`, `.env.example`, and `README.md` rewritten to say what
  actually works, with the five trade-offs the brief asks for.

**Learned:** I had been treating the documents as the deliverable because they
were what the last instruction mentioned. The brief was in the repo the whole
time and I did not re-read its MVP list before declaring the day done. Reading
the source before the summary of the source is the lesson, and it cost an
evening.

**Stuck on:** the same thing as before, `CUSTOMER_CONVERSATIONS.md`, and now
also the fact that the email path only proves itself once a Resend key exists.

**Stuck on:** `CUSTOMER_CONVERSATIONS.md` is still not written. The brief asks
for three conversations with initials, consent and rough spend, and I am not
going to write them up until the notes are in front of me rather than from
memory. `RETRO.md` is tomorrow's, once the week is finished.

**Tomorrow:** wire the Gemini key and the Resend sender into Vercel, screenshot
the four states for the README, the customer conversations file from the actual
notes, `RETRO.md` with the AI disclosure, a last read against the brief's file
list, and the submission itself.

**AI assistance:** the four documents and the CI file were drafted with an AI
coding assistant (Claude, through Instinct) working from the code and the brief,
then read and corrected against both. The judgement about what to claim in them,
including refusing to write the customer conversations from memory, was mine.

### Day 5, 7:20 PM: the build with no keys

The evaluator may open the site before the keys land, so I made the empty state
a designed state rather than an error page. The page now asks the server what
this build can do, decided from the environment, and passes three booleans down:
intake, saving, email.

- With no model key or storage key, the plain-English panel renders as a
  switched-off box that says so and points at the manual form, instead of a
  textarea that returns an error after a click.
- The save card says shared links are off, that the report on screen is the whole
  report, and that entries stay in the browser. No form, no retry-forever message.
- `/r/[id]` answers "Saved report links are switched off in this build" rather
  than "this report is not here", which was true but read like a broken link.
- The two API routes return `code: "not_configured"` with plain copy, so any
  other client of them can tell a limit from a failure.
- The calculator still runs in full with nothing configured, because it never
  calls the network.

**AI assistance:** written by the AI coding assistant (Claude, through Instinct)
against the running build, then checked by loading the page with no environment
variables set and by the two new unit tests.


### Day 5, 9:00 PM: keys wired into production

The Supabase URL, the service-role key and the Gemini key are now set as
production environment variables on the Vercel project, so the plain-English
box and the saved report links are live rather than switched off. The empty
state above is still what the code does when a key is missing; it is not a
special build.

**AI assistance:** the wiring was done by the AI coding assistant (Claude,
through Instinct) at Charan's instruction, with the keys entered directly into
Vercel and never written into the repository.

### Day 5, 10:35 PM: the email leg is live

The Gmail OAuth client now exists on the same Google Cloud project as the Gemini
key, with one scope: send mail as Charan. The client id, client secret, refresh
token and sender address are production environment variables in Vercel. A
direct send through the Gmail API from the app's credentials returned a message
id, so the path works end to end.

One honest limit, recorded here rather than discovered later: the OAuth app is
External and still in Testing, so the consent screen is unverified and the
100-user cap applies. That is fine for this assignment and would not be for a
real product, which would need Google's verification.

**AI assistance:** the console work, the token exchange and this entry were done
by the AI coding assistant (Claude, through Instinct) with Charan's approval of
the Google prompt and the consent screen.

## Day 6 — 2026-12-23

**Hours worked:** not recorded as a separate figure; this was one short evening
pass of edits (the demo video, the contrast fix, the icon and this entry), not a
build day.

**Shipped today:** the demo video at `/demo.mp4` linked from the top of the
README, the primary-button contrast fix, `app/icon.svg`, and this entry.

**Learned:** the first Lighthouse pass scored accessibility 94 because white on
the old green measured 3.9:1 against white text; emerald-700 and emerald-800 took
it to 100. The tab also had no icon until `app/icon.svg` went in.

**Stuck on:** nothing blocking. The demo needed a captioned, no-audio cut served
from the deployment itself, so its link cannot rot separately from the app.

**Tomorrow:** submit the assignment through Internshala before the 24 December
23:59 deadline.

The demo video now sits at `/demo.mp4` and is linked near the top of the README:
63 seconds, captioned throughout, no audio, showing the plain-English intake,
the review step, the calculation, the save and the public report. It is served
from the deployment itself, so the link cannot rot separately from the app.

The buttons failed accessibility on the first Lighthouse pass (94). The primary
button was white on a green that measured 3.9:1 against white text. Moving the
primary and hover states to emerald-700 and emerald-800 took that to 100, and the
app icon (`app/icon.svg`) went in at the same time so the tab no longer shows a
blank square. The mobile pass now reads Performance 100, Accessibility 100, Best
practices 100, up from 100 / 94 / 96.

The commit days are five: 19, 20, 21, 22 and 23 December, counted in UTC, which
is what the repository records.

**AI assistance:** the demo recording script, the contrast change, the icon and
this entry were produced by the AI coding assistant (Claude, through Instinct) at
Charan's instruction and under his review of the deployed result.
