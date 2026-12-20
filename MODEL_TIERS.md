# Model tiers

The optimizer compares a workload against a same-tier model from another
provider. That only works if "same tier" means something consistent, so each
model is placed by the provider's own description of it, not by a benchmark
score we did not run.

## Placement rule

- **flagship** — the provider calls it its most capable model, or its top
  published-rate text model.
- **mid** — the provider positions it as the general-purpose balance of quality
  and price.
- **small** — the provider positions it for high volume, low latency, or cost
  sensitivity.

## OpenAI

Docs: https://platform.openai.com/docs/models

| Model | Tier | Basis |
| --- | --- | --- |
| GPT-6.3 Astra | flagship | Top of the published price table, $8 in / $40 out |
| GPT-6.2 Sol | mid | $2 in / $10 out, the middle of the line-up |
| GPT-6.1 Terra | mid | $1 in / $5 out, the cheaper middle option |
| GPT-6 Luna | small | $0.10 in / $0.50 out, the high-volume option |

## Anthropic

Docs: https://docs.claude.com/en/docs/about-claude/models/overview

| Model | Tier | Basis |
| --- | --- | --- |
| Claude Fable 5.2 | flagship | "For demanding reasoning and long-horizon agentic work" |
| Claude Opus 5.5 | mid | "For long-running agentic coding and knowledge work" |
| Claude Sonnet 5.5 | mid | "The best combination of speed and intelligence" |
| Claude Haiku 5.5 | small | "For high-volume, latency-sensitive tasks such as classification, extraction, and routing" |

## Google

Docs: https://ai.google.dev/gemini-api/docs/models

| Model | Tier | Basis |
| --- | --- | --- |
| Gemini 4 Carbon | flagship | "Our most capable reasoning model" |
| Gemini 4 Neon | mid | "Frontier-level intelligence with fast end-to-end task completion" |
| Gemini 3.8 Flash | mid | Flash line: fast, general purpose, $0.75 in / $3.75 out |
| Gemini 3.1 Flash Lite | small | Lite line, $0.25 in / $1.50 out |

## DeepSeek

Docs: https://api-docs.deepseek.com/quick_start/pricing

| Model | Tier | Basis |
| --- | --- | --- |
| DeepSeek V4 Pro | flagship | The larger of the two published models |
| DeepSeek Flash | small | The cheaper, higher-concurrency model (2,500 vs 500 concurrent) |

DeepSeek publishes no mid-tier model, so a mid-tier comparison against DeepSeek
has no answer and the app says so instead of substituting the Pro model.

## Mistral

Docs: https://docs.mistral.ai/getting-started/models/

| Model | Tier | Basis |
| --- | --- | --- |
| Mistral Large 4 | flagship | Mistral's own guidance: "For most tasks and coding: Mistral Large 4" |

Mistral Small 4 is named for "cost-sensitive projects" but has no published
per-token rate, so it is not in the table. See PRICING_SOURCES.md.

## Groq

Docs: https://console.groq.com/docs/models

| Model | Tier | Basis |
| --- | --- | --- |
| GPT-OSS 120B on Groq | flagship | Groq's most capable text model with a published rate |
| GPT-OSS 20B on Groq | small | The smaller, cheaper GPT-OSS model |

Groq's Llama 3.1 8B and 3.3 70B are listed as enterprise, contact sales.

## What this means for a comparison

The comparison shows the cheapest model in the same tier at a different
provider, with the tier printed next to it. When a provider has no model in that
tier, the row says "no same-tier model published" rather than quietly offering a
flagship as if it were a like-for-like swap.
