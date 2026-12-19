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
