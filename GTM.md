# Go to market

## Who this is for, exactly

The buyer is the **Head of Platform or the engineering lead who owns the LLM line item**, at a
**Series A to Series C SaaS company with 15 to 80 engineers** that already ships a feature calling a
frontier model in production. They do not own the model research; they own the bill, the latency
budget and the on-call rota for the service that calls it. In smaller companies it is the CTO. In
larger ones it is an AI platform team of two to five people.

Not "AI startups". Not students. Not someone experimenting with a hobby project, because they have
nothing to optimise.

## The moment they need it

Three moments, in order of how often they happen:

1. **The bill arrives and someone asks about it.** Finance sees the API line up 2 to 4x quarter on
   quarter, and the platform lead is asked to justify it by Friday.
2. **A provider changes prices.** A model gets cheaper, a cache tier appears, a batch discount
   lands. The team knows it should re-check its routing and never does, because re-checking means
   rebuilding the spreadsheet.
3. **Budget planning.** Someone is asked what next year's model spend will be, and the honest
   answer is "whatever last month's was, times growth".

What they type into a search bar: "gpt-5 vs claude price", "how much does batch api save",
"prompt caching savings calculator", "llm cost per 1000 requests". The tool has to be the answer to
those queries, not a destination they remember.

## Where they already are

- r/LocalLLaMA and r/MachineLearning for the price-per-token threads.
- Hacker News, particularly the "Show HN" and the pricing-change discussions.
- Latent Space's Discord and the MLOps Community Slack, where people post their cost graphs.
- Newsletters that engineers actually open: Import AI, TLDR AI, Ben's Bites.
- X, on the lists around AI infrastructure: the people who post evals, not the people who post
  threads about AGI.

## First 100 users in 30 days, no paid budget

- **Week 1: build the reason to visit.** Publish a public "LLM price change log" page, one row per
  change, with the source URL. It is the page people search for and it is the page nobody keeps.
- **Week 1-2: two teardowns with real numbers.** "What a support bot on a frontier model actually
  costs at 40k chats a month, and the four levers that halve it" — posted to r/LocalLLaMA, HN and
  the two Discords. The calculator link sits inside the worked example, not in a banner.
- **Week 2: Show HN.** Title it with the outcome, not the product: "Show HN: I priced my LLM
  workload across 15 models and found 61% of the bill was avoidable".
- **Week 3: comparison pages.** One page per common pairing — flagship versus mid-tier, provider
  versus provider — generated from the same price table, each with the calculator embedded.
- **Week 3-4: 30 direct messages.** Not a blast: 30 engineering leads who have posted publicly
  about their LLM bill, each with their own workload priced in the message.
- **Throughout: answer the pricing questions** in the communities above with the actual arithmetic
  and a link only where it genuinely helps.

Target for the month: 100 people who have priced a real workload, not 100 visitors.

## The channel only Meterline could use

**The Meterline price index.** A weekly, public, versioned page that prices one fixed, realistic
workload — 40k chats, 1,200 input tokens, 300 output, 50% repeated prefix — across every model and
provider, with the cheapest option and the percentage it moved. It is only credible from a company
that already maintains the price table and sees real workloads. Nobody else can publish it, and
every price change in the market becomes a reason for the page to be re-shared.

## What a good week one looks like

300 reports generated, 40 emails captured, 6 calls booked, 2 pilots started, and one number that
matters more than all of them: the share of reports showing more than $500 a month of savings. If
that share is under 20%, the targeting is wrong, not the funnel.
