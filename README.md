# Meterline LLM Cost Optimizer

Meterline shows a team what its LLM workload costs today, which cheaper models
would still meet the quality bar, and what caching, batch pricing, routing and
committed capacity are each worth. Describe the workload in plain English or
fill the form by hand, then save a public report with its own preview card.

Live: https://meterline-llm-cost-optimizer-weld.vercel.app/

Demo: [63-second walkthrough](https://meterline-llm-cost-optimizer-weld.vercel.app/demo.mp4) - the plain-English intake, the review step, the calculation, the save and the public report, captioned, no audio.

Meterline is a fictional company built for the Credex Round 1 take-home.

## Screenshots

| | |
|---|---|
| ![The form and the plain-English box](public/screens/form.png) | ![A description typed into the plain-English box](public/screens/intake.png) |
| ![Results: $1,080 today, $65 optimised, $12,182 a year](public/screens/results.png) | |

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in what you have; see below
npm run dev                  # http://localhost:3000
npm test                     # 70 unit tests
npm run build
```

Deploy is a normal Vercel project pointed at this repo; the build needs no
custom settings. Environment variables:

| Variable | Needed for | Without it |
|---|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | saved reports, leads, abuse counters | saving a report returns a clear "could not save" message; intake reports itself off |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `MAIL_FROM` | the email with the report link, sent from Charan's own Gmail address | the lead is still stored and the link is still shown on screen; the page says the email could not be sent |
| `RESEND_API_KEY`, `RESEND_FROM` | fallback send path for anyone with a verified sender | the lead is still stored and the link is still shown on screen; the email is skipped and said to be skipped |
| `GEMINI_API_KEY` | plain-English intake | the AI box says it is off and the manual form is the only path |
| `INTAKE_DAILY_CAP_USD` | hard daily model spend ceiling | defaults to 5 |

The Supabase tables are in `supabase/schema.sql`; run it once in the SQL editor.

## Decisions

1. **No client library for Supabase or Resend, just `fetch`.** Three tables and
   two endpoints do not justify two dependencies and their lockfile weight, and
   the service key never has to be wrapped in a library that could leak it to
   the client. Trade-off: no typed query builder, so every query is a string I
   have to get right, and `supabase/schema.sql` has to stay in step by hand.
2. **The model writes JSON, the code decides.** The intake is the only place an
   LLM runs. Its output is validated against the same rules the manual form
   uses, and a bad reply is treated exactly like a timeout: the form stays. It
   would have been easier to let the model fill state directly and trust it;
   that is how a hallucinated model id becomes a wrong price.
3. **The spend cap is counted in the database, not in memory.** Serverless
   functions get a fresh process whenever they feel like it, so an in-memory
   counter is a suggestion. Every call writes an audit row and the cap sums the
   day's rows before the next call is allowed. Trade-off: one extra write per
   intake call, and the cap check costs a query.
4. **Public reports store a stripped snapshot, not the lead.** `/r/[id]` reads a
   `payload` with model names and dollars only, so the public page cannot leak
   an email even if someone later changes how the page renders. Trade-off: a
   report saved before a price change does not update itself.
5. **AI off is a supported state, not an error.** Every AI and storage path
   degrades to something usable: no key means the manual form, no email key
   means the link on screen. That costs a little honesty in the UI (it has to
   say what is off) and it is why the app never white-screens during a demo.

## What it does with no keys at all

The deployment works out what it can do from its own environment, and says so
instead of failing when you click. With no model key and no storage key the
page renders the plain-English box as a switched-off panel that explains why and
points at the manual form; the save card says shared links are off and that the
report on screen is the whole thing. The calculator itself is pure code with no
network call, so it calculates in full. The report route answers with the same
limit rather than a 404 when storage is absent. Nothing here is a stub that
pretends to work.

## What is not done

- No component or end-to-end tests; the checks are unit tests on the pure
  functions plus a manual pass through the UI.
- The email leg sends from Charan's own Gmail address, through an OAuth client on
  his Google Cloud project, with one scope (`gmail.send`). The OAuth app is
  External and still in Testing, so the consent screen is unverified and Google's
  100-user cap applies; the refresh token is issued under that status. That is
  enough to prove the path works and not what a real product would ship, which
  would need Google's verification. Mail arriving in a stranger's inbox therefore
  comes from a personal Gmail address, not from a domain Meterline owns.
- The email leg runs on a Testing-mode OAuth app, so Google expires its refresh
  token seven days after it was issued. This token was issued on 22 December
  2026, which means it is expected to stop working around 29 December 2026, and
  any reviewer opening the demo after that date will see the fallback rather
  than a delivered email. Publishing the app to Production would avoid the
  seven-day clock, but `gmail.send` is a restricted scope and Google
  verification is not something this assignment can complete, so it was not
  done. The seven-day limit is written down rather than hidden.
- The fallback is deliberate. When the token is expired or rejected the send
  path says so in a plain sentence, the report link stays on screen and keeps
  working, and the lead is still stored. An email that fails quietly would be
  worse than one that says it could not send.
- The public report page is server-rendered per request; a cache would be the
  next thing to add at volume.
