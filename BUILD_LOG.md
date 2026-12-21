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
**Hours worked:** 2
**Shipped today:** Public repo `meterline-llm-cost-optimizer` with a Next.js 15
app-router scaffold in TypeScript and Tailwind v4 (`package.json`,
`tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `app/layout.tsx`,
`app/page.tsx`, `app/globals.css`, `.gitignore`, `README.md`), building clean.
Then deployed it: live at https://meterline-llm-cost-optimizer-weld.vercel.app/,
build Ready, and confirmed it answers with no login in a private window. Also
written today but committed on 20 December, so it appears in Day 3's git
history rather than this one: `lib/cost.ts`, the cost maths with no prices in
it, and `lib/cost.test.ts`, 14 passing tests.
**Learned:** Tailwind v4 needs the `@tailwindcss/postcss` plugin and a single
`@import "tailwindcss";`, with no `tailwind.config.js` step. Also that a Vercel
deployment URL sits behind SSO while the production domain does not, and that
the five-date commit gate means the repo has to exist early in the week.
**Stuck on:** Nothing blocking. Deployment resolved today.
**Tomorrow:** The model table and the pricing data that feeds it, then the cost
engine wired to real prices and the pricing levers, with tests.

**AI assistance so far:** the scaffold, the deployment steps and the Day 2-3
cost maths were produced with an AI coding assistant working from the brief,
reviewed file by file and built and tested before committing.

## Day 2 — 19 December 2026

**Hours worked:** about 3 hours.

**Shipped today:** the cost engine, `lib/cost.ts`, with 14 tests in
`lib/cost.test.ts`. It holds no prices: `costOfRequest`, `costOfRepeatedRequests`,
`monthlyCost`, `savingFraction` and `formatUsd` take a price as an argument, so
the arithmetic can be tested without the price table existing yet. Inputs are
validated, so a negative token count or a NaN price throws instead of producing
a quiet wrong number.

**Learned:** keeping prices out of the maths is what makes the maths testable.
The first version read prices from a module and every test had to know a real
price to assert anything; splitting the two meant the tests could use round
numbers and the price table could change without touching them.

**Stuck on:** nothing that stopped work. The open question was where the price
table should live and how to keep a source per model, which became Day 3.

**Tomorrow:** build the price table from the providers' own pricing pages, with
a source URL and a checked date on every record, and document the gaps rather
than guess a number.

**AI assistance:** the engine and its tests were written with an AI coding
assistant (Claude, through Instinct) from the assignment brief, then read and
run before commit. The decisions about what the module should and should not
contain were mine.

## Day 3 — 20 December 2026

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
