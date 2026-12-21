import { describe, expect, it } from "vitest";
import { alternativesFor, buildReport, headlineNumbers, reportLine } from "./report";
import { emptyLine, toWorkload } from "./workload";
import { planSavings } from "./levers";
import type { WorkloadLine } from "./workload";

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return { ...emptyLine(), ...overrides };
}

describe("reportLine", () => {
  it("prices the current model and the optimised one", () => {
    const report = reportLine(line());
    expect(report.currentUsd).toBeGreaterThan(0);
    expect(report.optimisedUsd).toBeLessThanOrEqual(report.currentUsd);
    expect(report.monthlySavingUsd).toBeCloseTo(report.currentUsd - report.optimisedUsd, 6);
  });

  it("says the only saving left is committed pricing when every other lever is blocked", () => {
    const report = reportLine(
      line({
        modelId: "deepseek-flash",
        quality: "frontier",
        prefixShare: 0,
        waitShare: 0,
      }),
    );
    const byLever = Object.fromEntries(report.plan.lines.map((entry) => [entry.lever, entry.saving]));
    expect(byLever.downgrade).toBe(0);
    expect(byLever.caching).toBe(0);
    expect(byLever.batch).toBe(0);
    expect(report.reason).toMatch(/routing|committed pricing/i);
  });

  it("names the model it recommends moving to", () => {
    const report = reportLine(line({ modelId: "gpt-6.3-astra", quality: "good-enough" }));
    expect(report.reason).toMatch(/Move from GPT-6\.3 Astra to /);
  });

  it("never recommends more than three alternatives, cheapest first", () => {
    const options = alternativesFor(line());
    expect(options.length).toBeLessThanOrEqual(3);
    const prices = options.map((option) => option.monthlyUsd);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it("keeps flagship options only when the quality requirement is frontier", () => {
    const options = alternativesFor(line({ quality: "frontier" }));
    expect(options.every((option) => option.model.tier === "flagship")).toBe(true);
  });
});

describe("buildReport", () => {
  it("adds the lines up", () => {
    const lines = [line(), line({ label: "Nightly tagging", modelId: "gemini-3.1-flash-lite" })];
    const report = buildReport(lines);
    expect(report.currentUsd).toBeCloseTo(
      report.lines.reduce((sum, entry) => sum + entry.currentUsd, 0),
      6,
    );
    expect(report.optimisedUsd).toBeCloseTo(
      report.lines.reduce((sum, entry) => sum + entry.optimisedUsd, 0),
      6,
    );
    expect(report.annualSavingUsd).toBeCloseTo(report.monthlySavingUsd * 12, 6);
  });

  it("makes the lever totals add up to the headline saving", () => {
    const report = buildReport([line(), line({ modelId: "claude-fable-5.2" })]);
    const summed = report.leverTotals.reduce((sum, entry) => sum + entry.usd, 0);
    expect(summed).toBeCloseTo(report.monthlySavingUsd, 6);
  });

  it("reports every lever once, in order", () => {
    const report = buildReport([line()]);
    expect(report.leverTotals.map((entry) => entry.lever)).toEqual([
      "downgrade",
      "routing",
      "caching",
      "batch",
      "committed",
    ]);
  });

  it("asks for a Meterline call only above a thousand a month", () => {
    const big = buildReport([
      line({ requestsPerMonth: 4_000_000, inputTokensPerRequest: 6_000, outputTokensPerRequest: 1_500 }),
    ]);
    expect(big.monthlySavingUsd).toBeGreaterThan(1000);
    expect(big.headline).toBe("meterline");
  });

  it("is honest when there is almost nothing to save", () => {
    const small = buildReport([
      line({
        modelId: "deepseek-flash",
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 200,
        outputTokensPerRequest: 50,
        quality: "frontier",
        prefixShare: 0,
        waitShare: 0,
      }),
    ]);
    expect(small.monthlySavingUsd).toBeLessThan(50);
    expect(small.headline).toBe("nothing");
  });

  it("formats the three headline numbers without cents", () => {
    const numbers = headlineNumbers(buildReport([line()]));
    expect(numbers.current).toMatch(/^\$[\d,]+$/);
    expect(numbers.optimised).toMatch(/^\$[\d,]+$/);
    expect(numbers.annual).toMatch(/^\$[\d,]+$/);
  });
});

describe("batch share", () => {
  it("saves about half as much when only half the traffic can wait", () => {
    const base = { ...line({ prefixShare: 0, quality: "frontier" }), modelId: "gpt-6.3-astra" };
    const all = planSavings(toWorkload({ ...base, waitShare: 1 }), {
      disabled: ["downgrade", "routing", "caching"],
    });
    const half = planSavings(toWorkload({ ...base, waitShare: 0.5 }), {
      disabled: ["downgrade", "routing", "caching"],
    });
    const batchAll = all.lines.find((entry) => entry.lever === "batch")?.saving ?? 0;
    const batchHalf = half.lines.find((entry) => entry.lever === "batch")?.saving ?? 0;
    expect(batchAll).toBeGreaterThan(0);
    expect(batchHalf).toBeCloseTo(batchAll / 2, 4);
  });
});
