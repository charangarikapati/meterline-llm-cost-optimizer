/**
 * Cost maths for the Meterline optimizer.
 *
 * This module deliberately holds no prices. Prices live in a data module and
 * are filled from the providers' published rates (see PRICING_SOURCES.md), so
 * the arithmetic can be tested on its own.
 */

export type Price = {
  /** US dollars per one million input (prompt) tokens. */
  inputPerMillion: number;
  /** US dollars per one million output (completion) tokens. */
  outputPerMillion: number;
};

export type Usage = {
  inputTokens: number;
  outputTokens: number;
};

function assertNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${name} must be a finite number of zero or more`);
  }
}

/** Cost of a single request in US dollars. */
export function costOfRequest(usage: Usage, price: Price): number {
  assertNonNegative(usage.inputTokens, "inputTokens");
  assertNonNegative(usage.outputTokens, "outputTokens");
  assertNonNegative(price.inputPerMillion, "inputPerMillion");
  assertNonNegative(price.outputPerMillion, "outputPerMillion");

  const input = (usage.inputTokens / 1_000_000) * price.inputPerMillion;
  const output = (usage.outputTokens / 1_000_000) * price.outputPerMillion;
  return input + output;
}

/** Cost of repeating one request `requests` times in US dollars. */
export function costOfRepeatedRequests(
  usage: Usage,
  price: Price,
  requests: number,
): number {
  assertNonNegative(requests, "requests");
  return costOfRequest(usage, price) * requests;
}

/**
 * Monthly cost in US dollars for a workload, given how many times the request
 * runs in a month.
 */
export function monthlyCost(
  usage: Usage,
  price: Price,
  requestsPerMonth: number,
): number {
  return costOfRepeatedRequests(usage, price, requestsPerMonth);
}

/** How much cheaper one option is than another, as a fraction (0.25 = 25% less). */
export function savingFraction(baseline: number, alternative: number): number {
  assertNonNegative(baseline, "baseline");
  assertNonNegative(alternative, "alternative");
  if (baseline === 0) {
    return 0;
  }
  return (baseline - alternative) / baseline;
}

/** US dollars, rounded for display. */
export function formatUsd(amount: number): string {
  assertNonNegative(amount, "amount");
  if (amount < 1) {
    return `$${amount.toFixed(4)}`;
  }
  return `$${amount.toFixed(2)}`;
}
