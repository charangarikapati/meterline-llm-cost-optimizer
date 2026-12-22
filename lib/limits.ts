/**
 * Abuse protection: per-IP rate limits and a hard daily cap on model spend.
 *
 * Both are counted from the database rather than memory, because the app runs on
 * serverless functions where memory is per-instance and a visitor could
 * otherwise reset the counter by getting a cold start. If the database is not
 * configured the limits fail closed for the model endpoint: no storage means no
 * spend tracking, and the intake reports itself unavailable.
 */

import { countRows, dbConfig, insertRow, selectMany } from "./db";

export const LEAD_LIMIT_PER_HOUR = 5;
export const INTAKE_LIMIT_PER_HOUR = 20;
export const INTAKE_DAILY_CAP_USD = Number(process.env.INTAKE_DAILY_CAP_USD ?? 5);

function hourAgoIso(): string {
  return new Date(Date.now() - 60 * 60 * 1000).toISOString();
}

function startOfUtcDayIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export async function recentCount(table: string, ip: string, since: string): Promise<number> {
  return countRows(table, `ip=eq.${encodeURIComponent(ip)}&created_at=gte.${since}`);
}

export type LimitDecision = { allowed: true } | { allowed: false; reason: string };

export async function checkLeadLimit(ip: string): Promise<LimitDecision> {
  if (!dbConfig()) return { allowed: true };
  try {
    const used = await recentCount("leads", ip, hourAgoIso());
    if (used >= LEAD_LIMIT_PER_HOUR) {
      return { allowed: false, reason: "Too many saves from this connection. Try again later." };
    }
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

export async function checkIntakeLimit(ip: string): Promise<LimitDecision> {
  if (!dbConfig()) {
    return {
      allowed: false,
      reason: "The plain-English box is switched off in this build. The manual form does the same job.",
    };
  }
  try {
    const used = await recentCount("llm_calls", ip, hourAgoIso());
    if (used >= INTAKE_LIMIT_PER_HOUR) {
      return { allowed: false, reason: "That is a lot of tries. Use the form below for now." };
    }
    const spent = await spendTodayUsd();
    if (spent >= INTAKE_DAILY_CAP_USD) {
      return { allowed: false, reason: "The daily AI budget is used up. The manual form still works." };
    }
    return { allowed: true };
  } catch {
    return {
      allowed: false,
      reason: "The plain-English box is not answering just now. The manual form still works.",
    };
  }
}

/** Today's model spend in dollars, summed from the audit rows. */
export async function spendTodayUsd(): Promise<number> {
  const rows = await selectMany<{ cost_usd: number | string }>(
    "llm_calls",
    `created_at=gte.${startOfUtcDayIso()}&select=cost_usd&limit=5000`,
  );
  return rows.reduce((sum, row) => sum + Number(row.cost_usd ?? 0), 0);
}
export async function recordModelCall(input: {
  ip: string;
  promptTokens: number;
  outputTokens: number;
  costUsd: number;
  ok: boolean;
}): Promise<void> {
  if (!dbConfig()) return;
  try {
    await insertRow("llm_calls", {
      ip: input.ip,
      prompt_tokens: input.promptTokens,
      output_tokens: input.outputTokens,
      cost_usd: input.costUsd,
      ok: input.ok,
    });
  } catch {
    // A failed audit row must never break the user's request.
  }
}
