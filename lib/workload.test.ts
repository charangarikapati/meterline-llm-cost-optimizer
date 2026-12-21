import { describe, expect, it } from "vitest";
import {
  disabledLevers,
  emptyLine,
  lineIsValid,
  modelsForProvider,
  parseLines,
  providerOptions,
  serialiseLines,
  toWorkload,
  validateLine,
} from "./workload";

describe("validateLine", () => {
  it("accepts the default line", () => {
    expect(validateLine(emptyLine())).toEqual({});
  });

  it("rejects zero requests a month", () => {
    const line = { ...emptyLine(), requestsPerMonth: 0 };
    expect(validateLine(line).requestsPerMonth).toBeTruthy();
    expect(lineIsValid(line)).toBe(false);
  });

  it("rejects negative token counts", () => {
    expect(validateLine({ ...emptyLine(), inputTokensPerRequest: -1 }).inputTokensPerRequest).toBeTruthy();
    expect(validateLine({ ...emptyLine(), outputTokensPerRequest: -1 }).outputTokensPerRequest).toBeTruthy();
  });

  it("rejects a request with no tokens at all", () => {
    const line = { ...emptyLine(), inputTokensPerRequest: 0, outputTokensPerRequest: 0 };
    expect(validateLine(line).inputTokensPerRequest).toBeTruthy();
  });

  it("rejects shares outside zero to one", () => {
    expect(validateLine({ ...emptyLine(), prefixShare: 1.2 }).prefixShare).toBeTruthy();
    expect(validateLine({ ...emptyLine(), waitShare: -0.1 }).waitShare).toBeTruthy();
  });

  it("rejects a model that is not in the price table", () => {
    expect(validateLine({ ...emptyLine(), modelId: "not-a-model" }).modelId).toBeTruthy();
  });
});

describe("disabledLevers", () => {
  it("blocks the downgrade when quality must stay frontier", () => {
    expect(disabledLevers({ ...emptyLine(), quality: "frontier" })).toContain("downgrade");
  });

  it("allows the downgrade when good enough is fine", () => {
    expect(disabledLevers({ ...emptyLine(), quality: "good-enough" })).not.toContain("downgrade");
  });

  it("blocks caching when nothing is repeated", () => {
    expect(disabledLevers({ ...emptyLine(), prefixShare: 0 })).toContain("caching");
  });

  it("blocks batch when nothing can wait", () => {
    expect(disabledLevers({ ...emptyLine(), waitShare: 0 })).toContain("batch");
  });
});

describe("toWorkload", () => {
  it("maps the prefix share onto the cache hit share", () => {
    const workload = toWorkload({ ...emptyLine(), prefixShare: 0.4 });
    expect(workload.cacheHitShare).toBe(0.4);
  });

  it("maps the wait share onto the batch share", () => {
    const workload = toWorkload({ ...emptyLine(), waitShare: 0.25 });
    expect(workload.batchShare).toBe(0.25);
  });

  it("leaves both undefined when the shares are zero", () => {
    const workload = toWorkload({ ...emptyLine(), prefixShare: 0, waitShare: 0 });
    expect(workload.cacheHitShare).toBeUndefined();
    expect(workload.batchShare).toBeUndefined();
  });
});

describe("persistence helpers", () => {
  it("round trips a line", () => {
    const lines = [emptyLine(), { ...emptyLine(), label: "Nightly tagging" }];
    const back = parseLines(serialiseLines(lines));
    expect(back).toHaveLength(2);
    expect(back[1].label).toBe("Nightly tagging");
  });

  it("drops anything that is not a line", () => {
    expect(parseLines(null)).toEqual([]);
    expect(parseLines("not json")).toEqual([]);
    expect(parseLines(JSON.stringify({ nope: true }))).toEqual([]);
  });

  it("drops a line whose model is no longer priced", () => {
    const raw = JSON.stringify([{ ...emptyLine(), modelId: "retired-model" }]);
    expect(parseLines(raw)).toEqual([]);
  });
});

describe("provider options", () => {
  it("covers the six providers the brief requires", () => {
    const ids = providerOptions().map((option) => option.id);
    expect(ids).toEqual(
      expect.arrayContaining(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]),
    );
  });

  it("returns models for a provider", () => {
    expect(modelsForProvider("openai").length).toBeGreaterThan(0);
    expect(modelsForProvider("nobody").length).toBe(0);
  });
});
