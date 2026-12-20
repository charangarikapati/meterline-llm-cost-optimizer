import { describe, expect, it } from "vitest";
import {
  COMMITTED_DISCOUNT,
  LEVER_ORDER,
  baselineCost,
  planSavings,
} from "./levers";
import type { Workload } from "./levers";

const workload: Workload = {
  modelId: "gpt-6.3-astra",
  inputTokensPerRequest: 4_000,
  outputTokensPerRequest: 800,
  requestsPerMonth: 20_000,
  cacheHitShare: 0.7,
};

describe("planSavings", () => {
  it("chains the levers so the line savings add up to baseline minus final", () => {
    const plan = planSavings(workload);

    expect(plan.lines.map((line) => line.lever)).toEqual(LEVER_ORDER);

    for (let i = 1; i < plan.lines.length; i += 1) {
      expect(plan.lines[i].before, plan.lines[i].lever).toBe(plan.lines[i - 1].after);
    }

    const summed = plan.lines.reduce((sum, line) => sum + line.saving, 0);
    expect(summed).toBeCloseTo(plan.baseline.total - plan.final.total, 9);
    expect(plan.totalSaving).toBeCloseTo(plan.baseline.total - plan.final.total, 9);
    expect(plan.final.total).toBeLessThan(plan.baseline.total);
  });

  it("counts each token once: caching on an already discounted bill saves less than on the baseline", () => {
    const plan = planSavings(workload);
    const caching = plan.lines.find((line) => line.lever === "caching");
    const batch = plan.lines.find((line) => line.lever === "batch");

    expect(caching?.status).toBe("applied");
    expect(batch?.status).toBe("applied");
    // Batch runs after caching, so its saving is a share of the post-cache bill,
    // not a share of the original one. If the two levers were both priced off
    // the baseline the sum below would overshoot.
    const cachingSavingOnBaseline =
      (plan.baseline.parts[0].inputUsd * (workload.cacheHitShare ?? 0) * 0.95) as number;
    expect(caching!.saving).toBeLessThan(cachingSavingOnBaseline);
    expect(plan.final.total).toBeGreaterThan(0);
  });

  it("treats a disabled lever as a no-op and leaves the bill where it was", () => {
    const plan = planSavings(workload, { disabled: ["caching"] });
    const caching = plan.lines.find((line) => line.lever === "caching");

    expect(caching?.status).toBe("disabled");
    expect(caching?.saving).toBe(0);
    expect(caching?.before).toBe(caching?.after);

    const withCaching = planSavings(workload);
    expect(plan.final.total).toBeGreaterThan(withCaching.final.total);
  });

  it("reports unsupported instead of inventing a saving when no cache rate is published", () => {
    // Mistral publishes no prompt-cache rate.
    const plan = planSavings(
      { ...workload, modelId: "mistral-large-4" },
      { disabled: ["downgrade", "routing"] },
    );
    const caching = plan.lines.find((line) => line.lever === "caching");

    expect(caching?.status).toBe("unsupported");
    expect(caching?.saving).toBe(0);
    expect(caching?.after).toBe(caching?.before);
    expect(caching?.note).toContain("Mistral");
  });

  it("reports unsupported for batch when the provider publishes no batch rate", () => {
    // Groq publishes neither a cache rate nor a batch discount for these models.
    const plan = planSavings({ ...workload, modelId: "openai/gpt-oss-120b" });
    const batchLine = plan.lines.find((line) => line.lever === "batch");
    const cacheLine = plan.lines.find((line) => line.lever === "caching");

    expect(batchLine?.status).toBe("unsupported");
    expect(batchLine?.saving).toBe(0);
    expect(cacheLine?.status).toBe("unsupported");
    expect(cacheLine?.saving).toBe(0);
  });
});

describe("individual levers", () => {
  it("downgrades within the provider to the cheapest model in the next tier down", () => {
    const plan = planSavings(workload, {
      disabled: ["routing", "caching", "batch", "committed"],
    });
    const line = plan.lines.find((entry) => entry.lever === "downgrade");

    expect(line?.status).toBe("applied");
    // GPT-6.3 Astra (flagship) drops to GPT-6.1 Terra, the cheapest mid model
    // OpenAI publishes, not the first mid model listed (GPT-6.2 Sol).
    expect(plan.final.parts[0].model).toBe("gpt-6.1-terra");
    expect(line?.saving).toBeGreaterThan(0);
  });

  it("routes to a cheaper model in the same tier from another provider", () => {
    const plan = planSavings(workload, { disabled: ["downgrade", "caching", "batch", "committed"] });
    const line = plan.lines.find((entry) => entry.lever === "routing");

    expect(line?.status).toBe("applied");
    // Cheapest flagship-tier model from another provider for this workload.
    expect(plan.final.parts[0].model).toBe("openai/gpt-oss-120b");
    expect(plan.final.total).toBeLessThan(plan.baseline.total);
  });

  it("leaves the bill alone when no other provider is cheaper", () => {
    const plan = planSavings(
      { ...workload, modelId: "gpt-6-luna" },
      { disabled: ["downgrade", "caching", "batch", "committed"] },
    );
    const line = plan.lines.find((entry) => entry.lever === "routing");

    expect(line?.saving).toBe(0);
    expect(line?.after).toBe(line?.before);
    expect(plan.final.parts[0].model).toBe("gpt-6-luna");
  });

  it("applies the fixed committed-use discount to what is left", () => {
    const plan = planSavings(workload, {
      disabled: ["downgrade", "routing", "caching", "batch"],
    });
    const line = plan.lines.find((entry) => entry.lever === "committed");
    const expected = baselineCost(workload).total * (1 - COMMITTED_DISCOUNT);

    expect(line?.status).toBe("applied");
    expect(plan.final.total).toBeCloseTo(expected, 9);
  });
});
