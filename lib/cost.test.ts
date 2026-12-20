import { describe, expect, it } from "vitest";
import {
  costOfRepeatedRequests,
  costOfRequest,
  formatUsd,
  monthlyCost,
  savingFraction,
} from "./cost";

const price = { inputPerMillion: 3, outputPerMillion: 15 };

describe("costOfRequest", () => {
  it("prices input and output tokens separately", () => {
    // 1,000,000 input at $3 and 1,000,000 output at $15.
    expect(
      costOfRequest({ inputTokens: 1_000_000, outputTokens: 1_000_000 }, price),
    ).toBeCloseTo(18, 10);
  });

  it("handles a small request without rounding to zero", () => {
    const cost = costOfRequest({ inputTokens: 1000, outputTokens: 500 }, price);
    expect(cost).toBeCloseTo(0.003 + 0.0075, 10);
    expect(cost).toBeGreaterThan(0);
  });

  it("returns zero for an empty request", () => {
    expect(costOfRequest({ inputTokens: 0, outputTokens: 0 }, price)).toBe(0);
  });

  it("rejects negative token counts", () => {
    expect(() => costOfRequest({ inputTokens: -1, outputTokens: 0 }, price)).toThrow();
    expect(() => costOfRequest({ inputTokens: 0, outputTokens: -5 }, price)).toThrow();
  });

  it("rejects negative prices", () => {
    expect(() =>
      costOfRequest(
        { inputTokens: 10, outputTokens: 10 },
        { inputPerMillion: -1, outputPerMillion: 1 },
      ),
    ).toThrow();
  });

  it("rejects a price that is not a number", () => {
    expect(() =>
      costOfRequest(
        { inputTokens: 10, outputTokens: 10 },
        { inputPerMillion: Number.NaN, outputPerMillion: 1 },
      ),
    ).toThrow();
  });
});

describe("monthlyCost", () => {
  it("multiplies one request by the monthly request count", () => {
    const one = costOfRequest({ inputTokens: 2000, outputTokens: 1000 }, price);
    expect(
      monthlyCost({ inputTokens: 2000, outputTokens: 1000 }, price, 10_000),
    ).toBeCloseTo(one * 10_000, 8);
  });

  it("is zero when the workload runs zero times", () => {
    expect(
      costOfRepeatedRequests({ inputTokens: 500, outputTokens: 500 }, price, 0),
    ).toBe(0);
  });

  it("rejects a negative request count", () => {
    expect(() =>
      costOfRepeatedRequests({ inputTokens: 1, outputTokens: 1 }, price, -2),
    ).toThrow();
  });
});

describe("savingFraction", () => {
  it("reports the fraction saved against a baseline", () => {
    expect(savingFraction(100, 75)).toBeCloseTo(0.25, 10);
  });

  it("returns a negative fraction when the alternative costs more", () => {
    expect(savingFraction(100, 125)).toBeCloseTo(-0.25, 10);
  });

  it("returns zero when there is no baseline to compare against", () => {
    expect(savingFraction(0, 10)).toBe(0);
  });
});

describe("formatUsd", () => {
  it("keeps four decimals for amounts under a dollar", () => {
    expect(formatUsd(0.0032)).toBe("$0.0032");
  });

  it("uses two decimals from a dollar up", () => {
    expect(formatUsd(12.3456)).toBe("$12.35");
  });
});
