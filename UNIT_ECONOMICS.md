# Unit economics

Every number here is an assumption, stated so it can be argued with. None of it is measured yet;
the point of the file is to say what would have to be true.

## What a converted customer is worth

Meterline sells committed capacity: the customer commits to a monthly volume, Meterline buys it
with a 20% list-price discount and resells it at a margin.

- Average contract: **$2,500 a month** of committed spend. That is a company running roughly
  $40k to $60k a year of model traffic after optimisation, which is the middle of the range the
  calculator produces for a mid-sized product team.
- Gross margin on that contract: **30%**, so **$750 a month** of gross profit. The remaining 70%
  is the wholesale price of tokens, not a marketing cost.
- Retention: assume **14 months** average life. LLM spend is sticky once it is inside a contract,
  and switching means renegotiating, but the market moves fast enough that anything longer is
  optimistic.
- **LTV = $750 x 14 = $10,500.**

Upside not counted: once the customer's traffic is on Meterline, the same account can be sold the
monitoring product and the annual contract.

## Customer acquisition cost by channel

Cash cost first, because that is what the funnel has to beat.

| Channel | Cash cost | Time cost | Notes |
| --- | --- | --- | --- |
| Price index and SEO pages | $0 | 4 h/week | Compounds; the cheapest source of reports by far |
| Community answers and teardowns | $0 | 6 h/week | One good teardown is worth a month of posting |
| Show HN / launch | $0 | 2 days once | Lumpy, mostly one-off |
| Direct messages to eng leads | $0 | 3 h/week | 30 messages a week at 10% reply is 3 conversations |
| Paid search on "llm cost calculator" | $2 to $6 a click | 0 | Deferred until conversion is known |

If a report costs nothing but time, the blended CAC is dominated by the human hours. At a loaded
cost of $60 an hour and 13 hours a week, a month of acquisition labour is about **$3,100**. At 10
new customers a month that is a **$310 CAC**, against $10,500 of LTV: comfortably profitable, but
only if the funnel below actually converts.

## The conversion rates that make this work

The funnel is report to email to call to contract. To cover $3,100 a month of acquisition labour
with $750 of monthly gross profit per customer, Meterline needs **at least 5 new customers a
month**. Working backwards from a month of traffic:

| Step | Rate assumed | Volume | Result |
| --- | --- | --- | --- |
| Reports generated | — | 3,000 | 100 a day across all channels |
| Report to email captured | 8% | 240 emails | Asking after the number is shown |
| Email to call booked | 6% | 14 calls | Only offered above $1,000 a month of savings |
| Call to paying customer | 35% | 5 customers | Committed capacity, so the close is a contract |

5 customers a month x $750 gross profit = **$3,750**, which covers the $3,100 of acquisition
labour with a little margin. The two rates that decide everything are **report to email** and
**call to contract**; a 4% email capture instead of 8% halves the business, and no amount of
traffic fixes it.

The filter that makes the later rates plausible is the one already in the product: the call is only
offered above $1,000 a month of savings, so the calls that get booked are from people with a real
bill.

## What would have to be true for $1M ARR in 18 months

$1M ARR is **$83,300 of MRR**, which at $2,500 a contract is **34 customers**. Over 18 months that
is fewer than two new customers a month, which the funnel above clears at 5.

The harder constraint is the top of the funnel: at 0.17% report to customer (8% x 6% x 35%), 34
customers need about **20,000 reports**, or **37 a day for 18 months**. That is reachable from the
price index and the comparison pages if they rank, and it is not reachable from community posting
alone.

So the business turns on one bet: that the price index becomes the page people find when they
search for a model price. If it does, acquisition is content and the unit economics above hold with
room. If it does not, CAC rises with paid search and the 30% margin gets thin quickly — at $6 a
click and a 0.17% conversion, a customer costs $3,500 in media alone, which is still inside the
LTV but leaves no margin for the labour.
