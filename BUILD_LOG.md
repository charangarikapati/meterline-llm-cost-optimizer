# Build Log

One entry per day for all six days, in the format the brief asks for. Hours
are hours worked on the project that day. AI assistance is named where it was
used.

## Day 1 — 2026-12-18
**Hours worked:** 0
**Shipped today:** Nothing. The shortlist and the assignment arrived at 12:38 pm
and the brief was read through; no code was written and no repository existed.
**Learned:** The brief is a six-day take-home worth 100 points, 25 of them
entrepreneurial, with five pass-fail gates and a fixed list of required files.
**Stuck on:** Nothing technical. The build had not started.
**Tomorrow:** Create the repository and get a base app running.

## Day 2 — 2026-12-19
**Hours worked:** 1
**Shipped today:** Public repo `meterline-llm-cost-optimizer` with a Next.js 15
app-router scaffold in TypeScript and Tailwind v4: `package.json`,
`tsconfig.json`, `next.config.mjs`, `postcss.config.mjs`, `app/layout.tsx`,
`app/page.tsx`, `app/globals.css`, `.gitignore`, `README.md`. The page is a
placeholder that says the app is a scaffold. `npm install && npm run build`
passes with no type errors.
**Learned:** Tailwind v4 needs the `@tailwindcss/postcss` plugin and a single
`@import "tailwindcss";` in the stylesheet; there is no `tailwind.config.js`
step any more. Also that the five-date commit gate means the repo has to exist
early in the week, not on the last day.
**Stuck on:** No deployment host set up yet, so there is no live URL.
**Tomorrow:** Cost engine first slice: a model tier table and a per-request
cost calculation behind a plain function, with tests. No UI yet.

**AI assistance so far:** the Day 2 scaffold was generated with an AI coding
assistant working from the brief, then reviewed file by file before committing.
