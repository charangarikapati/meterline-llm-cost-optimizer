# Prompts

This file holds the prompts the app actually sends. The text lives in
`lib/intake.ts` (`buildPrompt`) so the code and this file cannot drift apart:
if you change one, change the other.

The AI is used in exactly one place, the plain-English intake. Cost maths,
recommendations and the report are deterministic code, because a number a
customer will act on should not be sampled.

## The intake prompt

Sent as a single user turn to `gemini-3.1-flash-lite` with
`responseMimeType: "application/json"`, `temperature: 0` and
`maxOutputTokens: 900`.

```
You turn a description of an LLM workload into structured lines for a cost calculator.

Rules:
- Return one line per distinct job the user describes (a chat assistant, a nightly tagging job).
- Use only model ids from this list: <every id in lib/models.ts, with provider and tier>.
- Pick the model the user says they use today. If they name a model that is not in the list, pick the closest listed model in the same provider and tier.
- requestsPerMonth, inputTokensPerRequest and outputTokensPerRequest are numbers. Estimate from the text when it gives a hint; otherwise use a sensible default.
- taskType is one of: chat, classification, summarisation, code, rag, agentic.
- quality is one of: frontier, good-enough, cheapest.
- prefixShare and waitShare are fractions between 0 and 1, for repeated prompt prefixes and traffic that can wait 24 hours.
- In `inferred`, list the field names you had to guess instead of reading from the text. Do not list a field the user stated.
- `notes` is up to three short sentences for the user, only when something in the description was ambiguous.

Reply with JSON only, in this shape:
{"lines":[{"label":"Chat assistant","modelId":"gpt-6.3-astra","requestsPerMonth":40000,"inputTokensPerRequest":1200,"outputTokensPerRequest":300,"taskType":"chat","quality":"good-enough","prefixShare":0.6,"waitShare":0,"inferred":["inputTokensPerRequest"]}],"notes":[]}

The user's description:
<the user's text, capped at 1200 characters>
```

## The schema, in code

The prompt describes the shape; `lib/intake-schema.ts` is what actually
enforces it. `validateIntakePayload` checks, in this order:

- the reply parses as JSON (otherwise the manual form stays);
- the payload is an object with a `lines` array of between 1 and 6 entries;
- every `modelId` exists in the price table, so the model can never invent a
  price;
- numbers are clamped: requests per month to 1 to 1,000,000,000, tokens per
  request to 0 to 10,000,000;
- shares accept both `0.6` and `60`, and are clamped to 0 to 1;
- `taskType` and `quality` fall back to `chat` and `good-enough` when the model
  returns something unknown;
- `inferred` is filtered to the eight field names the form knows, so the model
  cannot smuggle anything else into the UI;
- an empty line list, more than six lines, or an unknown model rejects the whole
  reply rather than half-applying it.

Eight tests in `lib/intake.test.ts` cover those rules, including the two the
brief asks for: a good payload is accepted, and a payload that fails validation
(unknown model, too many lines, non-JSON) is rejected.

## Where the AI is deliberately not used

- Cost arithmetic, lever ordering and the savings totals: pure functions with
  their own tests.
- Model recommendations: looked up from `MODEL_TIERS.md`'s tiers in code.
- The report's headline decision (sell a call, take the saving, or say there is
  nothing to save): a threshold, not a judgement call.

## Cost and abuse limits

- 1,200 characters in, 900 output tokens out, 12 second timeout.
- 20 intake calls per IP per hour, counted from `llm_calls`.
- A hard daily ceiling of `INTAKE_DAILY_CAP_USD` (default $5). When it is hit
  the route returns "the daily AI budget is used up, the manual form still
  works" and no model call is made.
