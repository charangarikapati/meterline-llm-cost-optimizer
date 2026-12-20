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
