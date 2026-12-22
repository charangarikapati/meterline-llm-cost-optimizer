# Meterline LLM Cost Optimizer

Meterline shows a team what its LLM workload costs today, which cheaper models
would still meet the quality bar, and what caching, batch pricing, routing and
committed capacity are each worth. Describe the workload in plain English or
fill the form by hand, then save a public report with its own preview card.

Live: https://meterline-llm-cost-optimizer-weld.vercel.app/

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
| `RESEND_API_KEY`, `RESEND_FROM` | the email with the report link | the lead is still stored and the link is still shown on screen; the email is skipped and said to be skipped |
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
- The email leg is not live on the deployed build. Saving a report creates the
  public link and stores it, and the page then says "email is not configured"
  rather than pretending it sent something. The code path is the Gmail API
  (`lib/email.ts`) with Resend as a fallback; it needs an OAuth client on the
  owner's own Google Cloud project. Until that exists: the link works, the
  email does not.
- The public report page is server-rendered per request; a cache would be the
  next thing to add at volume.
