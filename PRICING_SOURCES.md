# Pricing sources

Every rate in `lib/models.ts` was read from the provider's own pricing page on
**2026-12-20**. Nothing here is from memory, a blog, or an aggregator.

| Provider | Page read | Date checked | What it gave us |
| --- | --- | --- | --- |
| OpenAI | https://platform.openai.com/docs/pricing | 2026-12-20 | Standard per-1M input/output, cached input, 30-minute cache write, and the batch table for GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra and GPT-6 Luna |
| Anthropic | https://docs.claude.com/en/docs/about-claude/pricing | 2026-12-20 | Standard per-1M input/output, 5-minute and 1-hour cache writes, cache-hit price, batch table for Claude Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5 |
| Google | https://ai.google.dev/gemini-api/docs/pricing | 2026-12-20 | Paid-tier per-1M input/output and context-caching price for Gemini 4 Carbon, Gemini 4 Neon, Gemini 3.8 Flash and Gemini 3.1 Flash Lite; batch API is 50% off |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | 2026-12-20 | Peak and off-peak per-1M input (cache hit and cache miss) and output for deepseek-v4-pro and deepseek-flash |
| Mistral | https://mistral.ai/pricing | 2026-12-20 | Mistral Large 4 at $0.50 in / $1.50 out, batch 50% off, cached input up to 90% off |
| Groq | https://console.groq.com/docs/models | 2026-12-20 | Per-1M input/output for openai/gpt-oss-120b and openai/gpt-oss-20b |

## What we could not source, and what the app does about it

These are the honest gaps. The app does not invent a number to fill them.

1. **Mistral Small 4 and Ministral 3.** Mistral's pricing page publishes a
   per-token rate for Mistral Large only. The Small and Ministral models appear
   in the models overview with no price. They are therefore absent from
   `MODELS` rather than guessed.
2. **Mistral's cache rate.** The page says cached input is "up to 90%" cheaper
   but does not publish the rate, so `cachedInputPerMillion` is unset for
   Mistral Large 4 and the caching lever reports it as unsupported rather than
   estimating it.
3. **DeepSeek batch pricing.** The page documents peak/off-peak rates but no
   batch discount, so `batchDiscount` is unset for both DeepSeek models.
4. **Groq's Llama models.** Llama 3.1 8B and Llama 3.3 70B now read "Contact
   Sales" on Groq's model list, so only the two GPT-OSS models carry a
   published rate.
5. **Groq cache and batch pricing.** Not published on the model list, so both
   levers are marked unsupported for Groq.
6. **Anthropic and OpenAI long-context rates.** Both publish a higher rate above
   their short-context threshold. We store the short-context rate and say so in
   each model's `note`, rather than modelling the threshold split.

## Model ids

`lib/models.ts` stores the model names as the providers write them
(`gpt-6.3-astra`, `claude-sonnet-5.5`, `gemini-4-carbon`, `deepseek-flash`,
`mistral-large-4`, `openai/gpt-oss-120b`). Meterline is a calculator: it never
calls a provider API, so these are display keys, not verified API identifiers.
Before this table were ever used to drive real requests, each id would need
confirming against the provider's model list.

## How to refresh

Re-read each page, update the numbers, and move `PRICE_CHECKED_ON` in
`lib/models.ts` to the new date. The date is shown next to every price in the
UI so a reader can judge how current it is.
