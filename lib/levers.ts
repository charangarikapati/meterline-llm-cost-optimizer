/**
 * The five levers, in the order the brief fixes them:
 *
 *   1. downgrade  - same provider, one tier down
 *   2. routing    - same tier, cheaper provider
 *   3. caching    - prompt cache hits on the models that publish a cache rate
 *   4. batch      - batch API discount on the models that publish one
 *   5. committed  - committed-use discount on what is left
 *
 * Every step works on the same shape: a list of parts, each part being one
 * model's slice of the monthly bill. Caching and batch act per part because
 * whether they are available at all is a property of the model, not of the
 * workload. Each step's "before" is the previous step's "after", and each
 * step's saving is computed from those two numbers, so the savings always add
 * up to baseline minus final. That is what the no-double-counting test checks.
 *
 * No prices are held here; they come from ./models, which carries a source URL
 * per model. Where a provider publishes no cache or batch rate, the lever
 * reports "unsupported" rather than inventing a saving.
 */

import { findModel, alternativesInTier, modelForTier } from "./models";
import type { Model, Tier } from "./models";

/** Discount the brief fixes for committed use. */
export const COMMITTED_DISCOUNT = 0.2;

/** Share of input tokens assumed to be cache hits when caching is switched on. */
export const DEFAULT_CACHE_HIT_SHARE = 0.8;

export type LeverId = "downgrade" | "routing" | "caching" | "batch" | "committed";

export const LEVER_ORDER: LeverId[] = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed",
];

export type LeverStatus = "applied" | "disabled" | "unsupported" | "no-change";

export type Workload = {
  /** Model the workload runs on today. */
  modelId: string;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  requestsPerMonth: number;
  /** Fraction of input tokens served from the prompt cache once caching is on. */
  cacheHitShare?: number;
  /**
   * Fraction of the monthly volume that can wait up to 24 hours and so can go
   * through the batch API. Defaults to 1 when the caller says nothing, which is
   * the old behaviour: batch pricing on everything the model supports it for.
   */
  batchShare?: number;
};

/** One model's slice of the bill. */
export type Part = {
  /** Model id the slice is priced on. */
  model: string;
  /** Fraction of the workload this slice carries. */
  share: number;
  inputTokens: number;
  outputTokens: number;
  inputUsd: number;
  outputUsd: number;
};

export type Cost = {
  parts: Part[];
  total: number;
};

export type LeverResult = {
  lever: LeverId;
  status: LeverStatus;
  before: number;
  after: number;
  saving: number;
  note?: string;
};

export type Plan = {
  workload: Workload;
  baseline: Cost;
  final: Cost;
  lines: LeverResult[];
  /** Sum of every line's saving. Equal to baseline.total - final.total. */
  totalSaving: number;
};

const TIER_ORDER: Tier[] = ["flagship", "mid", "small"];

function nextTierDown(tier: Tier): Tier | undefined {
  const index = TIER_ORDER.indexOf(tier);
  if (index === -1) return undefined;
  return TIER_ORDER[index + 1];
}

function round(value: number): number {
  // Money is summed across parts, so trim float noise without hiding real cents.
  return Math.round(value * 1e9) / 1e9;
}

function tokensFor(workload: Workload, share: number) {
  return {
    inputTokens: workload.inputTokensPerRequest * workload.requestsPerMonth * share,
    outputTokens: workload.outputTokensPerRequest * workload.requestsPerMonth * share,
  };
}

function pricePart(model: Model, inputTokens: number, outputTokens: number, share: number): Part {
  return {
    model: model.id,
    share,
    inputTokens,
    outputTokens,
    inputUsd: (inputTokens / 1_000_000) * model.price.inputPerMillion,
    outputUsd: (outputTokens / 1_000_000) * model.price.outputPerMillion,
  };
}

function totalOf(parts: Part[]): number {
  return round(parts.reduce((sum, part) => sum + part.inputUsd + part.outputUsd, 0));
}

export function costOf(parts: Part[]): Cost {
  return { parts, total: totalOf(parts) };
}

function modelOf(part: Part): Model {
  const model = findModel(part.model);
  if (!model) {
    throw new Error(`unknown model in cost parts: ${part.model}`);
  }
  return model;
}

/** The bill as it stands today: one part, on the model the workload uses. */
export function baselineCost(workload: Workload): Cost {
  const model = findModel(workload.modelId);
  if (!model) {
    throw new Error(`unknown model: ${workload.modelId}`);
  }
  const { inputTokens, outputTokens } = tokensFor(workload, 1);
  return costOf([pricePart(model, inputTokens, outputTokens, 1)]);
}

/** 1. Same provider, one tier down, at the same token volumes. */
export function downgrade(workload: Workload, cost: Cost): { cost: Cost; result: LeverResult } {
  const before = cost.total;
  const current = modelOf(cost.parts[0]);
  const tier = nextTierDown(current.tier);

  if (!tier) {
    return {
      cost,
      result: {
        lever: "downgrade",
        status: "unsupported",
        before,
        after: before,
        saving: 0,
        note: `${current.displayName} is already the smallest tier ${current.providerName} publishes.`,
      },
    };
  }

  const cheaper = modelForTier(current.provider, tier);
  if (!cheaper) {
    return {
      cost,
      result: {
        lever: "downgrade",
        status: "unsupported",
        before,
        after: before,
        saving: 0,
        note: `${current.providerName} publishes no ${tier} model.`,
      },
    };
  }

  const parts = cost.parts.map((part) =>
    pricePart(cheaper, part.inputTokens, part.outputTokens, part.share),
  );
  const next = costOf(parts);
  return {
    cost: next,
    result: {
      lever: "downgrade",
      status: next.total < before ? "applied" : "no-change",
      before,
      after: next.total,
      saving: round(before - next.total),
      note: `${current.displayName} (${current.tier}) to ${cheaper.displayName} (${cheaper.tier}).`,
    },
  };
}

/** 2. Same tier, cheapest model from another provider that is actually cheaper here. */
export function route(workload: Workload, cost: Cost): { cost: Cost; result: LeverResult } {
  const before = cost.total;
  const current = modelOf(cost.parts[0]);
  const candidates = alternativesInTier(current.tier, current.provider)
    .map((model) => {
      const { inputTokens, outputTokens } = tokensFor(workload, 1);
      const priced = pricePart(model, inputTokens, outputTokens, 1);
      return { model, part: priced, total: priced.inputUsd + priced.outputUsd };
    })
    .sort((a, b) => a.total - b.total);

  const best = candidates[0];
  if (!best || best.total >= before) {
    return {
      cost,
      result: {
        lever: "routing",
        status: "unsupported",
        before,
        after: before,
        saving: 0,
        note: `no ${current.tier} model from another provider is cheaper for this workload.`,
      },
    };
  }

  const next = costOf(cost.parts.map(() => best.part));
  return {
    cost: next,
    result: {
      lever: "routing",
      status: "applied",
      before,
      after: next.total,
      saving: round(before - next.total),
      note: `${current.displayName} to ${best.model.displayName} (${best.model.providerName}), same ${current.tier} tier.`,
    },
  };
}

/** 3. Prompt caching, on the models that publish a cache-hit rate. */
export function cache(
  workload: Workload,
  cost: Cost,
): { cost: Cost; result: LeverResult } {
  const before = cost.total;
  const hitShare = workload.cacheHitShare ?? DEFAULT_CACHE_HIT_SHARE;
  if (hitShare <= 0 || hitShare > 1) {
    throw new Error("cacheHitShare must be greater than 0 and at most 1");
  }

  const missing = cost.parts.filter((part) => modelOf(part).cachedInputPerMillion === undefined);
  if (missing.length === cost.parts.length) {
    const names = [...new Set(missing.map((part) => modelOf(part).displayName))].join(", ");
    return {
      cost,
      result: {
        lever: "caching",
        status: "unsupported",
        before,
        after: before,
        saving: 0,
        note: `no published cache-hit rate for ${names}, so no saving is claimed.`,
      },
    };
  }

  const parts = cost.parts.map((part) => {
    const model = modelOf(part);
    if (model.cachedInputPerMillion === undefined) {
      return part;
    }
    const cachedTokens = part.inputTokens * hitShare;
    const freshTokens = part.inputTokens - cachedTokens;
    return {
      ...part,
      inputUsd:
        (freshTokens / 1_000_000) * model.price.inputPerMillion +
        (cachedTokens / 1_000_000) * model.cachedInputPerMillion,
    };
  });

  const next = costOf(parts);
  return {
    cost: next,
    result: {
      lever: "caching",
      status: next.total < before ? "applied" : "no-change",
      before,
      after: next.total,
      saving: round(before - next.total),
      note: `${Math.round(hitShare * 100)}% of input tokens served from cache.`,
    },
  };
}

/** 4. Batch API, on the models that publish a batch discount. */
export function batch(workload: Workload, cost: Cost): { cost: Cost; result: LeverResult } {
  const before = cost.total;
  const batchShare = workload.batchShare ?? 1;
  if (batchShare < 0 || batchShare > 1) {
    throw new Error("batchShare must be between 0 and 1");
  }
  if (batchShare === 0) {
    return {
      cost,
      result: {
        lever: "batch",
        status: "disabled",
        before,
        after: before,
        saving: 0,
        note: "none of this workload can wait, so batch pricing does not apply.",
      },
    };
  }
  const supported = cost.parts.filter((part) => modelOf(part).batchDiscount !== undefined);

  if (supported.length === 0) {
    const names = [...new Set(cost.parts.map((part) => modelOf(part).displayName))].join(", ");
    return {
      cost,
      result: {
        lever: "batch",
        status: "unsupported",
        before,
        after: before,
        saving: 0,
        note: `no published batch discount for ${names}, so no saving is claimed.`,
      },
    };
  }

  const parts = cost.parts.map((part) => {
    const model = modelOf(part);
    const discount = model.batchDiscount;
    if (discount === undefined) {
      return part;
    }
    return {
      ...part,
      inputUsd: part.inputUsd * (1 - discount * batchShare),
      outputUsd: part.outputUsd * (1 - discount * batchShare),
    };
  });

  const next = costOf(parts);
  return {
    cost: next,
    result: {
      lever: "batch",
      status: next.total < before ? "applied" : "no-change",
      before,
      after: next.total,
      saving: round(before - next.total),
      note:
        batchShare === 1
          ? "batch rates applied to the models that publish them."
          : `${Math.round(batchShare * 100)}% of the volume moved to batch rates on the models that publish them.`,
    },
  };
}

/** 5. Committed-use discount on whatever is left. */
export function committed(cost: Cost): { cost: Cost; result: LeverResult } {
  const before = cost.total;
  const parts = cost.parts.map((part) => ({
    ...part,
    inputUsd: part.inputUsd * (1 - COMMITTED_DISCOUNT),
    outputUsd: part.outputUsd * (1 - COMMITTED_DISCOUNT),
  }));
  const next = costOf(parts);
  return {
    cost: next,
    result: {
      lever: "committed",
      status: next.total < before ? "applied" : "no-change",
      before,
      after: next.total,
      saving: round(before - next.total),
      note: `${Math.round(COMMITTED_DISCOUNT * 100)}% committed-use discount.`,
    },
  };
}

export type PlanOptions = {
  /** Levers to leave out. Default: every lever is on. */
  disabled?: LeverId[];
};

/**
 * Run the levers in their fixed order and return the bill at every step.
 * `lines` always has one entry per lever in LEVER_ORDER, so a disabled lever
 * shows up as a zero-saving no-op rather than vanishing from the report.
 */
export function planSavings(workload: Workload, options: PlanOptions = {}): Plan {
  const disabled = new Set(options.disabled ?? []);
  const baseline = baselineCost(workload);
  let current = baseline;
  const lines: LeverResult[] = [];

  for (const lever of LEVER_ORDER) {
    const before = current.total;

    if (disabled.has(lever)) {
      lines.push({
        lever,
        status: "disabled",
        before,
        after: before,
        saving: 0,
      });
      continue;
    }

    const step =
      lever === "downgrade"
        ? downgrade(workload, current)
        : lever === "routing"
          ? route(workload, current)
          : lever === "caching"
            ? cache(workload, current)
            : lever === "batch"
              ? batch(workload, current)
              : committed(current);

    current = step.cost;
    // Re-derive the numbers from the chain so a step can never report a saving
    // that does not match what the next step starts from.
    lines.push({
      ...step.result,
      before,
      after: current.total,
      saving: round(before - current.total),
    });
  }

  const totalSaving = round(baseline.total - current.total);
  const summed = round(lines.reduce((sum, line) => sum + line.saving, 0));
  if (Math.abs(summed - totalSaving) > 1e-6) {
    throw new Error(
      `lever savings do not add up: lines ${summed} vs baseline minus final ${totalSaving}`,
    );
  }

  return {
    workload,
    baseline,
    final: current,
    lines,
    totalSaving,
  };
}
