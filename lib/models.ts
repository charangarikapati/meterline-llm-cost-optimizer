/**
 * Model price table for the Meterline optimizer.
 *
 * Every number here was read off the provider's own published pricing page on
 * the date in `PRICE_CHECKED_ON`. The source URL for each model is carried on
 * the record so the UI and the docs can cite it. Nothing in this file is
 * estimated, rounded from memory, or inferred: where a provider does not
 * publish a number, the field is left out and the gap is listed in
 * PRICING_SOURCES.md.
 *
 * All prices are US dollars per one million tokens, standard (non-batch,
 * short-context) tier.
 */

import type { Price } from "./cost";

export const PRICE_CHECKED_ON = "2026-12-20";

export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "deepseek"
  | "mistral"
  | "groq";

/** Rough position in the provider's own line-up, used for like-for-like swaps. */
export type Tier = "flagship" | "mid" | "small";

export type Model = {
  /** Model name as the provider writes it. */
  id: string;
  provider: ProviderId;
  providerName: string;
  displayName: string;
  tier: Tier;
  price: Price;
  /** Prompt-cache hit price per 1M tokens, where the provider publishes one. */
  cachedInputPerMillion?: number;
  /** Cache write price per 1M tokens, where the provider publishes one. */
  cacheWritePerMillion?: number;
  /** Fraction off input and output when the request goes through the batch API. */
  batchDiscount?: number;
  /** Anything the price depends on that the reader needs to know. */
  note?: string;
  sourceUrl: string;
};

const OPENAI_SOURCE = "https://platform.openai.com/docs/pricing";
const ANTHROPIC_SOURCE = "https://docs.claude.com/en/docs/about-claude/pricing";
const GEMINI_SOURCE = "https://ai.google.dev/gemini-api/docs/pricing";
const DEEPSEEK_SOURCE = "https://api-docs.deepseek.com/quick_start/pricing";
const MISTRAL_SOURCE = "https://mistral.ai/pricing";
const GROQ_SOURCE = "https://console.groq.com/docs/models";

const BATCH_HALF = 0.5;

export const MODELS: Model[] = [
  // OpenAI — standard rates, prompts up to the short-context limit.
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6.3 Astra",
    tier: "flagship",
    price: { inputPerMillion: 8, outputPerMillion: 40 },
    cachedInputPerMillion: 0.4,
    cacheWritePerMillion: 10,
    batchDiscount: BATCH_HALF,
    note: "Short-context rate; long-context prompts cost 2x input and 1.5x output.",
    sourceUrl: OPENAI_SOURCE,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6.2 Sol",
    tier: "mid",
    price: { inputPerMillion: 2, outputPerMillion: 10 },
    cachedInputPerMillion: 0.1,
    cacheWritePerMillion: 2.5,
    batchDiscount: BATCH_HALF,
    sourceUrl: OPENAI_SOURCE,
  },
  {
    id: "gpt-6.1-terra",
    provider: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6.1 Terra",
    tier: "mid",
    price: { inputPerMillion: 1, outputPerMillion: 5 },
    cachedInputPerMillion: 0.05,
    cacheWritePerMillion: 1.25,
    batchDiscount: BATCH_HALF,
    sourceUrl: OPENAI_SOURCE,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    providerName: "OpenAI",
    displayName: "GPT-6 Luna",
    tier: "small",
    price: { inputPerMillion: 0.1, outputPerMillion: 0.5 },
    cachedInputPerMillion: 0.01,
    cacheWritePerMillion: 0.125,
    batchDiscount: BATCH_HALF,
    sourceUrl: OPENAI_SOURCE,
  },

  // Anthropic — standard rates; cache writes at 1.25x input for 5 minutes.
  {
    id: "claude-fable-5.2",
    provider: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Fable 5.2",
    tier: "flagship",
    price: { inputPerMillion: 8, outputPerMillion: 40 },
    cachedInputPerMillion: 0.2,
    cacheWritePerMillion: 10,
    batchDiscount: BATCH_HALF,
    note: "Cache hits cost 0.025x input; a 1-hour cache write costs 2x input.",
    sourceUrl: ANTHROPIC_SOURCE,
  },
  {
    id: "claude-opus-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Opus 5.5",
    tier: "mid",
    price: { inputPerMillion: 4, outputPerMillion: 20 },
    cachedInputPerMillion: 0.2,
    cacheWritePerMillion: 5,
    batchDiscount: BATCH_HALF,
    note: "Cache hits cost 0.05x input.",
    sourceUrl: ANTHROPIC_SOURCE,
  },
  {
    id: "claude-sonnet-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Sonnet 5.5",
    tier: "mid",
    price: { inputPerMillion: 2, outputPerMillion: 10 },
    cachedInputPerMillion: 0.1,
    cacheWritePerMillion: 2.5,
    batchDiscount: BATCH_HALF,
    note: "Cache hits cost 0.05x input.",
    sourceUrl: ANTHROPIC_SOURCE,
  },
  {
    id: "claude-haiku-5.5",
    provider: "anthropic",
    providerName: "Anthropic",
    displayName: "Claude Haiku 5.5",
    tier: "small",
    price: { inputPerMillion: 0.1, outputPerMillion: 0.5 },
    cachedInputPerMillion: 0.01,
    cacheWritePerMillion: 0.125,
    batchDiscount: BATCH_HALF,
    note: "Rate for prompts up to 100k tokens; over 100k it is $0.50 in / $2.50 out.",
    sourceUrl: ANTHROPIC_SOURCE,
  },

  // Google — Gemini Developer API paid tier.
  {
    id: "gemini-4-carbon",
    provider: "google",
    providerName: "Google",
    displayName: "Gemini 4 Carbon",
    tier: "flagship",
    price: { inputPerMillion: 4, outputPerMillion: 20 },
    cachedInputPerMillion: 0.2,
    batchDiscount: BATCH_HALF,
    note: "Output price includes thinking tokens. Implicit caching only.",
    sourceUrl: GEMINI_SOURCE,
  },
  {
    id: "gemini-4-neon",
    provider: "google",
    providerName: "Google",
    displayName: "Gemini 4 Neon",
    tier: "mid",
    price: { inputPerMillion: 3, outputPerMillion: 15 },
    cachedInputPerMillion: 0.15,
    batchDiscount: BATCH_HALF,
    sourceUrl: GEMINI_SOURCE,
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    providerName: "Google",
    displayName: "Gemini 3.8 Flash",
    tier: "mid",
    price: { inputPerMillion: 0.75, outputPerMillion: 3.75 },
    cachedInputPerMillion: 0.075,
    batchDiscount: BATCH_HALF,
    sourceUrl: GEMINI_SOURCE,
  },
  {
    id: "gemini-3.1-flash-lite",
    provider: "google",
    providerName: "Google",
    displayName: "Gemini 3.1 Flash Lite",
    tier: "small",
    price: { inputPerMillion: 0.25, outputPerMillion: 1.5 },
    cachedInputPerMillion: 0.025,
    batchDiscount: BATCH_HALF,
    sourceUrl: GEMINI_SOURCE,
  },

  // DeepSeek — peak rates. Off-peak is half of these.
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    providerName: "DeepSeek",
    displayName: "DeepSeek V4 Pro",
    tier: "flagship",
    price: { inputPerMillion: 1.32, outputPerMillion: 3.96 },
    cachedInputPerMillion: 0.044,
    note: "Peak rate (01:00-04:00 and 06:00-10:00 UTC, Mon-Fri). Off-peak is half: $0.66 in / $1.98 out, cache hit $0.022.",
    sourceUrl: DEEPSEEK_SOURCE,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    providerName: "DeepSeek",
    displayName: "DeepSeek Flash",
    tier: "small",
    price: { inputPerMillion: 0.3, outputPerMillion: 1.2 },
    cachedInputPerMillion: 0.006,
    note: "Peak rate. Off-peak is half: $0.15 in / $0.60 out, cache hit $0.003. No mid-tier model is published.",
    sourceUrl: DEEPSEEK_SOURCE,
  },

  // Mistral — only the flagship has a published per-token rate.
  {
    id: "mistral-large-4",
    provider: "mistral",
    providerName: "Mistral",
    displayName: "Mistral Large 4",
    tier: "flagship",
    price: { inputPerMillion: 0.5, outputPerMillion: 1.5 },
    batchDiscount: BATCH_HALF,
    note: "Batch is 50% cheaper; cached input is up to 90% cheaper but Mistral does not publish the exact cache rate.",
    sourceUrl: MISTRAL_SOURCE,
  },

  // Groq — open-weight models served on their own hardware.
  {
    id: "openai/gpt-oss-120b",
    provider: "groq",
    providerName: "Groq",
    displayName: "GPT-OSS 120B on Groq",
    tier: "flagship",
    price: { inputPerMillion: 0.33, outputPerMillion: 0.71 },
    note: "Groq lists its Llama models as enterprise (contact sales), so this is its most capable published-rate text model.",
    sourceUrl: GROQ_SOURCE,
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "groq",
    providerName: "Groq",
    displayName: "GPT-OSS 20B on Groq",
    tier: "small",
    price: { inputPerMillion: 0.17, outputPerMillion: 0.36 },
    sourceUrl: GROQ_SOURCE,
  },
];

export const PROVIDERS: { id: ProviderId; name: string }[] = [
  { id: "openai", name: "OpenAI" },
  { id: "anthropic", name: "Anthropic" },
  { id: "google", name: "Google" },
  { id: "deepseek", name: "DeepSeek" },
  { id: "mistral", name: "Mistral" },
  { id: "groq", name: "Groq" },
];

/** Every model, grouped by provider in PROVIDERS order. */
export function modelsByProvider(): { provider: ProviderId; name: string; models: Model[] }[] {
  return PROVIDERS.map((provider) => ({
    provider: provider.id,
    name: provider.name,
    models: MODELS.filter((model) => model.provider === provider.id),
  }));
}

/** Look a model up by id, or by display name when someone types that instead. */
export function findModel(idOrName: string): Model | undefined {
  const needle = idOrName.trim().toLowerCase();
  return MODELS.find(
    (model) =>
      model.id.toLowerCase() === needle || model.displayName.toLowerCase() === needle,
  );
}

/**
 * The model a tier maps to for a provider: the cheapest one that provider
 * publishes in that tier, so a comparison never silently picks a pricier
 * model than the tier implies.
 */
export function modelForTier(provider: ProviderId, tier: Tier): Model | undefined {
  const candidates = MODELS.filter(
    (model) => model.provider === provider && model.tier === tier,
  );
  if (candidates.length === 0) {
    return undefined;
  }
  return candidates.reduce((cheapest, model) =>
    model.price.inputPerMillion + model.price.outputPerMillion <
    cheapest.price.inputPerMillion + cheapest.price.outputPerMillion
      ? model
      : cheapest,
  );
}

/** The same tier at another provider, for the cheaper-alternative comparison. */
export function alternativesInTier(tier: Tier, excludeProvider?: ProviderId): Model[] {
  return MODELS.filter(
    (model) => model.tier === tier && model.provider !== excludeProvider,
  ).sort(
    (a, b) =>
      a.price.inputPerMillion +
      a.price.outputPerMillion -
      (b.price.inputPerMillion + b.price.outputPerMillion),
  );
}
