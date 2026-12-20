import { describe, expect, it } from "vitest";
import {
  MODELS,
  PRICE_CHECKED_ON,
  PROVIDERS,
  alternativesInTier,
  findModel,
  modelForTier,
  modelsByProvider,
} from "./models";

describe("price table", () => {
  it("gives every model a positive price and a source page", () => {
    for (const model of MODELS) {
      expect(model.price.inputPerMillion, model.id).toBeGreaterThan(0);
      expect(model.price.outputPerMillion, model.id).toBeGreaterThan(0);
      expect(model.sourceUrl, model.id).toMatch(/^https:\/\//);
    }
  });

  it("has no duplicate model ids", () => {
    const ids = MODELS.map((model) => model.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers at least six providers", () => {
    expect(PROVIDERS.length).toBeGreaterThanOrEqual(6);
    for (const provider of PROVIDERS) {
      const models = MODELS.filter((model) => model.provider === provider.id);
      expect(models.length, provider.name).toBeGreaterThan(0);
    }
  });

  it("carries a checked date", () => {
    expect(PRICE_CHECKED_ON).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("lookups", () => {
  it("finds a model by id and by display name", () => {
    expect(findModel("gpt-6-luna")?.displayName).toBe("GPT-6 Luna");
    expect(findModel("Claude Haiku 5.5")?.id).toBe("claude-haiku-5.5");
    expect(findModel("not-a-model")).toBeUndefined();
  });

  it("groups every model under its provider", () => {
    const grouped = modelsByProvider();
    const total = grouped.reduce((sum, group) => sum + group.models.length, 0);
    expect(total).toBe(MODELS.length);
  });

  it("picks the cheapest model in a tier, not the first one listed", () => {
    // OpenAI lists GPT-6.2 Sol ($2 in / $10 out) before GPT-6.1 Terra ($1 / $5).
    expect(modelForTier("openai", "mid")?.id).toBe("gpt-6.1-terra");
  });

  it("returns nothing when a provider has no model in that tier", () => {
    expect(modelForTier("deepseek", "mid")).toBeUndefined();
    expect(modelForTier("mistral", "small")).toBeUndefined();
  });

  it("offers alternatives from other providers, cheapest first", () => {
    const alternatives = alternativesInTier("small", "openai");
    expect(alternatives.length).toBeGreaterThan(0);
    expect(alternatives.every((model) => model.provider !== "openai")).toBe(true);
    const costs = alternatives.map(
      (model) => model.price.inputPerMillion + model.price.outputPerMillion,
    );
    expect([...costs].sort((a, b) => a - b)).toEqual(costs);
  });
});
