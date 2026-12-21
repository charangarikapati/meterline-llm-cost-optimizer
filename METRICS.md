# Metrics

## North Star

**Qualified reports per week**: reports where the calculator finds at least $500 a month of
defensible savings. Not visits, not reports, not signups. A report with $40 of savings is a correct
answer to a question nobody needed to ask; a report with $500 is a company with a bill worth
changing, which is the only thing that leads to a call, a contract, or even a useful word of mouth.
It is also the number that tells us whether the traffic we are buying with content is the right
traffic.

## Three input metrics

1. **Lines priced per report.** If people fill in one line and stop, they are describing a toy and
   the savings will be small. Two or more lines is the signal that someone is describing a real
   production workload, and it is the strongest early predictor of a qualified report.
2. **Plain-English intake success rate.** Share of intake attempts that produce a valid, schema-
   checked set of lines without falling back to the manual form. If this sits below 70%, the AI
   feature is decoration and users are typing tokens by hand — which is the exact friction the
   feature exists to remove.
3. **Report to email capture rate.** Share of people who, having seen their number, leave an email.
   This is the only step between an anonymous visit and a conversation, and it is the rate that
   the unit economics are most sensitive to.

## What to instrument first

- Intake attempts, successes and fallbacks, with the failure reason (timeout, invalid JSON, schema
  mismatch) — before anything else, because it is the feature most likely to be silently broken.
- Time from first field to report. If it is over three minutes, the form is too long.
- Savings distribution of every report, in bands ($0 to 50, $50 to 500, $500 to 1,000, $1,000+),
  so the North Star can be read off the same table as traffic.
- Which lever carries the saving in each report. If downgrade dominates every report, the model
  tier advice is doing the work and the caching and batch features are not being used.

## What would make me change direction

If fewer than **20% of reports** land above $500 a month of savings, the audience is wrong: the
tool is being found by students and side projects rather than by people with a bill. The response
is to stop writing general content and go directly to engineering leads with their own workload
priced in the message.

If more than **60% of qualified reports** never capture an email, the report is interesting but not
urgent, and the product needs a reason to come back — a saved report, a price-change alert, or a
monthly re-run — rather than more acquisition.

And if the **intake fallback rate** stays above 30% after two rounds of prompt work, the plain-
English feature comes out of the hero and becomes an option behind the manual form.
