# Tests

62 tests in five files, one file per module. They run with `npm test`
(Vitest), and the same three checks run in CI on every push: tests,
`tsc --noEmit`, and `next build`.

```
npm test          # 62 tests
npx tsc --noEmit  # types
npm run build     # production build
```

## What each file proves

### `lib/cost.test.ts` (14)

The arithmetic. Input and output tokens are priced separately, a small request
does not round to zero, an empty request costs nothing, and a negative token
count, a negative price or a price that is not a number throws instead of
returning a quiet wrong answer. Monthly cost multiplies one request by the
count and is zero at zero. `savingFraction` reports the share saved, goes
negative when the alternative costs more, and returns zero with no baseline.
`formatUsd` keeps four decimals under a dollar and two from a dollar up.

### `lib/models.test.ts` (9)

The price table. Every model has a positive price and a source page, no ids are
duplicated, at least six providers are covered, and the table carries a checked
date. Lookups work by id and by display name, every model is grouped under its
provider, `modelForTier` returns the cheapest model in a tier rather than the
first one listed, a provider with no model in a tier returns nothing, and
alternatives come from other providers cheapest first.

### `lib/levers.test.ts` (9)

The plan. The important one is the no-double-counting test: the five line
savings must add up to baseline minus final exactly, and the engine throws if
they do not. Caching on an already discounted bill saves less than it would on
the baseline, which is the proof that each lever is priced off what is left
rather than off the original bill. A disabled lever is a no-op. A model with no
published cache rate or batch rate reports `unsupported` and claims no saving.
Downgrade moves within the provider to the cheapest model one tier down,
routing moves to a cheaper model in the same tier from another provider and
leaves the bill alone when there is nothing cheaper, and committed applies the
fixed discount to what remains.

### `lib/report.test.ts` (12)

The numbers on the page. The current and optimised models are priced, the
recommendation names the model to move to, no more than three alternatives are
offered and they come cheapest first, flagship options appear only when the
quality requirement is frontier, the lines add up, and the lever totals add up
to the headline saving. Every lever appears once and in order. The Meterline
call prompt appears only above a thousand dollars a month. A workload with
almost nothing to save says so instead of inventing a headline. The three
headline numbers are formatted without cents. Halving the share that can wait
roughly halves the batch saving.

### `lib/workload.test.ts` (18)

The input. The default line is accepted. Zero requests a month, negative token
counts, a request with no tokens, a share outside zero to one, and a model that
is not in the price table are all rejected with a message. The quality
requirement blocks downgrade when it must stay frontier and allows it when good
enough is fine. Caching is blocked when nothing repeats and batch is blocked
when nothing can wait. The repeated-prefix share maps onto the cache hit share
and the wait share maps onto the batch share, with both left undefined when the
shares are zero. A line round trips through storage, anything that is not a
line is dropped, and a line whose model is no longer priced is dropped rather
than crashing. The provider list covers the six the brief requires.

## What the tests do not cover

- The React page itself. There is no component test and no end-to-end test; the
  page is checked by hand against the live deployment, including a reload with a
  saved workload and a cold load in a private window.
- The price table against the live pricing pages. Prices are verified by reading
  each page and recording the URL and date in `PRICING_SOURCES.md`; nothing
  fetches them automatically, because a scraper that breaks silently is worse
  than a date a reviewer can check.
- Browser storage across browsers. It is `localStorage` with a try/catch around
  it, so a browser that refuses storage loses the saved workload but not the
  page.

## lib/intake.test.ts (10 tests)

The model's output is the only untrusted input in the app, so it gets the most
suspicious tests: a good payload is accepted and keeps the values it stated; an
unknown model id is rejected outright; more than six lines is rejected; absurd
numbers are clamped instead of trusted; `60` is read as 60%; unknown task types
fall back to chat; `inferred` is filtered to the eight known field names; and
non-JSON text is an error, never a crash. Two more cover the capability flag the
page uses to decide whether to offer the box at all: no key means off, a key
means on.
