# Architecture

Meterline is a single Next.js app that turns a described LLM workload into a
monthly bill, then prices five levers one after another and shows what each one
is worth. There is no database and no API call to a model. Everything is
deterministic: the same input always produces the same report, and every dollar
in the output traces back to a published price with a source URL.

## The layers

Five modules, each with one job, each tested on its own.

1. **`lib/models.ts` - the price table.** 15 models across 6 providers. Every
   record carries standard input and output rates per million tokens, the
   cache-hit and cache-write rates where the provider publishes them, the batch
   discount where it exists, the tier the provider itself puts the model in, and
   the pricing page it was read from. `PRICE_CHECKED_ON` is the date the table
   was last verified against those pages. Where a provider publishes nothing,
   the field is `undefined` rather than a guessed number.

2. **`lib/cost.ts` - the arithmetic.** It holds no prices. `costOfRequest`,
   `costOfRepeatedRequests`, `monthlyCost`, `savingFraction` and `formatUsd`
   take a price as an argument, so the maths can be tested with round numbers
   and the price table can change without touching a test. Bad input throws.

3. **`lib/levers.ts` - the plan.** The bill is carried as a list of parts, one
   per model, so a lever acts on each part separately. The five levers run in
   the order the brief fixes: downgrade, routing, caching, batch, committed.
   Each step starts from the previous step's total, and every line's saving is
   the difference between two consecutive totals, so the savings add up to
   baseline minus final exactly. A lever that a model cannot support reports
   `unsupported` and claims nothing.

4. **`lib/workload.ts` - the input.** One line is one job on one model:
   requests a month, average input and output tokens, task type, quality
   requirement, the share of input that repeats, and the share that can wait 24
   hours. It validates, maps a line onto the engine's `Workload`, and reads and
   writes the saved workload in the browser.

5. **`lib/report.ts` - the output.** It takes the validated lines and produces
   the numbers the page shows: per-line current and optimised cost, the lever
   chart across the whole workload, and a like-for-like alternative per line
   with its monthly cost and its trade-off sentence.

`app/page.tsx` is the only place that knows about the screen. It holds the form
state, keeps the workload in `localStorage` so a reload does not lose it, and
renders the results from a single `buildReport` call.

## Data flow

```
form input
  -> WorkloadLine[]            (lib/workload.ts, validated)
  -> Workload                  (toWorkload)
  -> Plan                      (lib/levers.ts, five steps, parts per model)
  -> LineReport / Report       (lib/report.ts)
  -> results on the page       (app/page.tsx)
```

Nothing flows backwards. The page never computes a number itself; if a figure
appears on screen it came out of the report.

## Decisions worth knowing

**Prices are data, not code.** Keeping the price table out of the maths is what
makes both testable. It also makes a stale price a one-line fix with a source,
not a hunt through arithmetic.

**The lever order is part of the answer.** Batch before caching gives a
different, larger saving than batch after caching, because each discount is a
percentage of what is left. The engine chains the steps and derives each saving
from consecutive totals, so nothing is counted twice. A test asserts the sum.

**Unsupported is not zero.** Where a provider publishes no cache or batch rate,
the lever says so and claims no saving. A quiet zero would read as "this lever
does not help you", which would be wrong.

**Batch applies to the share that can wait.** The batch lever takes a share of
the volume, defaulting to all of it, so a workload with urgent traffic does not
get credit for a discount it cannot use.

**The report is pure.** Given the same lines it returns the same report, with no
clock, no randomness and no network, which is what lets the tests assert exact
dollars.

## What is deliberately not here

No accounts, no server, no database. The workload lives in the browser and the
page works with the network off after load. There is no model call in the
product; the intelligence is the price table and the arithmetic, and both are
checkable by hand.

## The intake, the lead and the public report

Three flows were added after the first architecture pass; they keep the same
rule as the rest of the app, that the only untrusted input is the model's reply.

```
plain English  ->  POST /api/intake  ->  Gemini (JSON mode, 900 tokens, 12s)
                          |                     |
                    rate limit +          validateIntakePayload
                    daily spend cap       (schema, ranges, known models)
                          |                     |
                          +--> { lines, inferred[] } -> form, with estimates marked
                          |
                    any failure -> { ok: false } -> the manual form is untouched

form + report  ->  POST /api/leads  ->  validateLead -> Supabase (reports, leads)
                          |                     |
                    per-IP limit          publicReport() strips email/company
                          |
                    email with /r/<id>, sent through the
                    Gmail API as Charan's own address
                    (Resend is the fallback); if the
                    sending key is expired or rejected
                    the page says so and keeps the link

/r/<id>  ->  Supabase select by id  ->  server-rendered page + generated OG image
```

Why the model cannot corrupt the numbers: `modelId` must exist in `lib/models.ts`
or the whole reply is rejected, so a made-up model can never be priced. Numbers
are clamped, shares accept `0.6` or `60`, and unknown task types and quality
levels fall back to the safest value rather than being passed through.

Why the spend cap is enforced in the database: serverless instances do not share
memory, so `llm_calls` rows are the only honest place to count from. The check
sums today's rows before the call and writes one row after it, including failed
calls, so a loop of failures still costs against the ceiling.

What happens at the cap: the route returns a 429 with a sentence the UI shows
("the daily AI budget is used up, the manual form still works") and no request
leaves the server. The manual path has no LLM in it at all, so the tool keeps
working with the AI off, which the brief requires.
