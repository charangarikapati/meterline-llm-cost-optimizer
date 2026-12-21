/**
 * From a list of workload lines to the numbers on the results page.
 *
 * Everything here is deterministic: given the same lines it always produces the
 * same report, and every dollar traces back to a published price in
 * ./models. No model is called and nothing is estimated.
 */

import { findModel, modelForTier, MODELS } from "./models";
import type { Model, Tier } from "./models";
import { planSavings, LEVER_ORDER } from "./levers";
import type { LeverId, Plan } from "./levers";
import { disabledLevers, toWorkload } from "./workload";
import type { Quality, WorkloadLine } from "./workload";

const TIER_ORDER: Tier[] = ["flagship", "mid", "small"];

export type Alternative = {
  model: Model;
  monthlyUsd: number;
  tradeoff: string;
};

export type LineReport = {
  line: WorkloadLine;
  plan: Plan;
  currentUsd: number;
  optimisedUsd: number;
  monthlySavingUsd: number;
  /** One sentence, shown next to the line. */
  reason: string;
  /** The three cheapest defensible options for this line. */
  alternatives: Alternative[];
};

export type Report = {
  lines: LineReport[];
  currentUsd: number;
  optimisedUsd: number;
  monthlySavingUsd: number;
  annualSavingUsd: number;
  /** Saving contributed by each lever, summed across lines. */
  leverTotals: { lever: LeverId; usd: number }[];
  /** Which of the three headline treatments the page should use. */
  headline: "meterline" | "modest" | "nothing";
};

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/** The cheapest model at this tier or below that the quality requirement allows. */
function allowedTiers(quality: Quality, current: Tier): Tier[] {
  const index = TIER_ORDER.indexOf(current);
  if (quality === "frontier") {
    return [current];
  }
  if (quality === "good-enough") {
    return TIER_ORDER.slice(index);
  }
  return TIER_ORDER;
}

function monthlyFor(line: WorkloadLine, model: Model): number {
  const input = (line.inputTokensPerRequest / 1_000_000) * model.price.inputPerMillion;
  const output = (line.outputTokensPerRequest / 1_000_000) * model.price.outputPerMillion;
  return round((input + output) * line.requestsPerMonth);
}

function tradeoffFor(model: Model, current: Model, quality: Quality): string {
  if (model.id === current.id) {
    return "What you run today.";
  }
  const tierNote =
    model.tier === current.tier
      ? "Same tier, different provider"
      : model.tier === "small"
        ? "Smallest tier"
        : "Mid tier";
  const qualityNote =
    quality === "frontier"
      ? "keeps frontier quality"
      : quality === "cheapest"
        ? "cheapest that fits the task"
        : "one step down, still fits the task";
  const cacheNote =
    model.cachedInputPerMillion === undefined
      ? "no published cache rate, so caching cannot help here"
      : "cache rate published";
  return `${tierNote}; ${qualityNote}; ${cacheNote}.`;
}

export function alternativesFor(line: WorkloadLine, count = 3): Alternative[] {
  const current = findModel(line.modelId);
  if (!current) return [];
  const tiers = allowedTiers(line.quality, current.tier);
  const priced = MODELS.filter((model) => tiers.includes(model.tier))
    .map((model) => ({
      model,
      monthlyUsd: monthlyFor(line, model),
      tradeoff: tradeoffFor(model, current, line.quality),
    }))
    .sort((a, b) => a.monthlyUsd - b.monthlyUsd);
  return priced.slice(0, count);
}

/** The one sentence that says what to change and why. */
function reasonFor(line: WorkloadLine, plan: Plan): string {
  const current = findModel(line.modelId);
  const moved = plan.lines.filter((entry) => entry.saving > 0.005);
  if (!current) {
    return "This line cannot be priced.";
  }
  if (moved.length === 0) {
    return `${current.displayName} is already the cheapest defensible option for this line at the quality you asked for.`;
  }
  const onlyCommitted = moved.every((entry) => entry.lever === "committed");
  if (onlyCommitted) {
    return `Already on the cheapest defensible model for this line; the only saving left is committed pricing, which Meterline supplies.`;
  }
  const finalModel = findModel(plan.final.parts[0].model);
  const named = moved
    .sort((a, b) => b.saving - a.saving)
    .map((entry) => (entry.lever === "committed" ? "committed pricing" : entry.lever))
    .join(", ");
  const head =
    finalModel && finalModel.id !== current.id
      ? `Move from ${current.displayName} to ${finalModel.displayName}`
      : `Keep ${current.displayName} and change how it is bought`;
  return `${head}, then take ${named}: $${Math.round(plan.totalSaving).toLocaleString("en-US")} a month.`;
}

export function reportLine(line: WorkloadLine): LineReport {
  const plan = planSavings(toWorkload(line), { disabled: disabledLevers(line) });
  return {
    line,
    plan,
    currentUsd: round(plan.baseline.total),
    optimisedUsd: round(plan.final.total),
    monthlySavingUsd: round(plan.totalSaving),
    reason: reasonFor(line, plan),
    alternatives: alternativesFor(line),
  };
}

export function buildReport(lines: WorkloadLine[]): Report {
  const reports = lines.map(reportLine);
  const currentUsd = round(reports.reduce((sum, entry) => sum + entry.currentUsd, 0));
  const optimisedUsd = round(reports.reduce((sum, entry) => sum + entry.optimisedUsd, 0));
  const monthlySavingUsd = round(currentUsd - optimisedUsd);
  const leverTotals = LEVER_ORDER.map((lever) => ({
    lever,
    usd: round(
      reports.reduce((sum, entry) => {
        const found = entry.plan.lines.find((item) => item.lever === lever);
        return sum + (found?.saving ?? 0);
      }, 0),
    ),
  }));

  return {
    lines: reports,
    currentUsd,
    optimisedUsd,
    monthlySavingUsd,
    annualSavingUsd: round(monthlySavingUsd * 12),
    leverTotals,
    headline:
      monthlySavingUsd >= 1000 ? "meterline" : monthlySavingUsd >= 50 ? "modest" : "nothing",
  };
}

/** The three headline numbers, formatted once so the page cannot disagree with itself. */
export function headlineNumbers(report: Report): {
  current: string;
  optimised: string;
  annual: string;
} {
  const usd = (value: number) =>
    `$${Math.round(value).toLocaleString("en-US")}`;
  return {
    current: usd(report.currentUsd),
    optimised: usd(report.optimisedUsd),
    annual: usd(report.annualSavingUsd),
  };
}

export { modelForTier };
