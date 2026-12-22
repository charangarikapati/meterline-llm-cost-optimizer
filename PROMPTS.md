# Prompts

The brief allows AI assistance as long as it is disclosed. This file records how
it was used, so a reviewer can judge how much of the build was mine.

The prompts below are the standing instructions I worked from, written out
plainly. They are not a transcript: the work ran as a series of short
back-and-forth exchanges over five days, and the wording changed as the brief
came into focus. What stayed constant is the set of rules below.

## The standing brief I gave the assistant

> You are helping me build a six-day take-home for a Web Development Intern
> role. The product is Meterline, a fictional company selling an LLM cost
> optimizer. The employer will read the code, run it, and score it on five
> pass-fail gates plus 25 points of entrepreneurial thinking.
>
> Rules for everything you write:
>
> 1. Never invent a price. Every rate must come from the provider's own pricing
>    page, and the URL and the date checked go on the record. If a rate is not
>    published, leave it out and write down that it is missing.
> 2. No dependency I cannot explain. If a library is not needed, do not add it.
> 3. Every module gets tests, and the tests must be able to fail. Do not write a
>    test that only asserts the code does what the code does.
> 4. Write the smallest piece that works, run it, then the next piece. No
>    generated file dumps.
> 5. If something is a guess, say it is a guess in the file, in the comment, and
>    in the build log.

## Day by day, what I asked for

**Day 1.** Read the brief, list the required files and the gates, and say what
the smallest honest product is. No code.

**Day 2.** A Next.js 15 app-router scaffold in TypeScript and Tailwind v4 that
builds clean, then deploy it and prove the live URL works without a login. Then
the cost arithmetic with no prices in it, and tests that use round numbers.

**Day 3.** Build the price table from the providers' own pages, one record per
model with tier, standard rates, cache and batch rates where published, and a
source URL. Then the five levers, chained so each step starts from the previous
total, with a test that proves the savings add up to baseline minus final.

**Day 4.** The workload model and the form. One line is one job; validate it,
map it onto the engine, keep it in browser storage. Then the results page: the
bill, the five steps with before and after, and like-for-like alternatives with
a trade-off sentence each.

**Day 5.** The engineering documents a reviewer reads before the code:
architecture, the test inventory, this file, and CI that runs tests, types and
the build on every push.

## What I checked every time

- Ran the tests, the type check and the build before committing, and fixed what
  failed rather than adjusting the test.
- Read every price against the provider's page myself before it went in.
- Rejected anything that made a number look better than the evidence supported,
  including a first version of the caching lever that priced itself off the
  baseline and overstated the saving.
- Rewrote the parts where the assistant's answer was plausible but wrong, and
  noted it in the build log.

## What the assistant did not do

It did not decide the product, the lever order, the pricing gaps, or what to
claim. It did not touch the deployment, the repository settings or the customer
conversations. Those were mine.
