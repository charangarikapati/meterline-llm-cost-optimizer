/**
 * The workload a user types in, and the bridge from that to the cost engine.
 *
 * One workload is a list of lines. Each line is one job on one model: a chat
 * assistant on a flagship, a nightly tagging job on something small. The form
 * edits lines; the report prices them. Everything here is plain data plus
 * validation, so the same shapes can come from the manual form today and from
 * the plain-English intake later without the cost engine noticing.
 */

import { findModel, modelsByProvider } from "./models";
import type { Model } from "./models";
import type { LeverId, Workload } from "./levers";

export const TASK_TYPES = [
  { id: "chat", label: "Chat" },
  { id: "classification", label: "Classification / extraction" },
  { id: "summarisation", label: "Summarisation" },
  { id: "code", label: "Code generation" },
  { id: "rag", label: "RAG / Q&A over documents" },
  { id: "agentic", label: "Agentic / multi-step" },
] as const;

export type TaskType = (typeof TASK_TYPES)[number]["id"];

export const QUALITY_LEVELS = [
  {
    id: "frontier",
    label: "Must stay frontier",
    hint: "No downgrade. Caching, batch and committed pricing still apply.",
  },
  {
    id: "good-enough",
    label: "Good enough is fine",
    hint: "One tier down is allowed where the task tolerates it.",
  },
  {
    id: "cheapest",
    label: "Cheapest that works",
    hint: "Go as small as the task allows.",
  },
] as const;

export type Quality = (typeof QUALITY_LEVELS)[number]["id"];

export type WorkloadLine = {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: number;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  taskType: TaskType;
  quality: Quality;
  /** Share of input tokens that is a repeated prefix, 0 to 1. */
  prefixShare: number;
  /** Share of requests that can wait up to 24 hours, 0 to 1. */
  waitShare: number;
};

export const STORAGE_KEY = "meterline.workload.v1";

let lineCounter = 0;

/** A blank line, starting on the most common flagship so the form is never invalid. */
export function emptyLine(modelId = "gpt-6.3-astra"): WorkloadLine {
  lineCounter += 1;
  return {
    id: `line-${Date.now().toString(36)}-${lineCounter}`,
    label: "Chat assistant",
    modelId,
    requestsPerMonth: 50_000,
    inputTokensPerRequest: 1_200,
    outputTokensPerRequest: 300,
    taskType: "chat",
    quality: "good-enough",
    prefixShare: 0.5,
    waitShare: 0,
  };
}

export type LineErrors = Partial<Record<keyof WorkloadLine, string>>;

/** Errors that stop a line being priced. Empty object means the line is usable. */
export function validateLine(line: WorkloadLine): LineErrors {
  const errors: LineErrors = {};
  if (!findModel(line.modelId)) {
    errors.modelId = "Pick a model.";
  }
  if (!(line.requestsPerMonth > 0)) {
    errors.requestsPerMonth = "Requests a month must be more than zero.";
  }
  if (!(line.inputTokensPerRequest >= 0)) {
    errors.inputTokensPerRequest = "Input tokens cannot be negative.";
  }
  if (!(line.outputTokensPerRequest >= 0)) {
    errors.outputTokensPerRequest = "Output tokens cannot be negative.";
  }
  if (line.inputTokensPerRequest + line.outputTokensPerRequest === 0) {
    errors.inputTokensPerRequest = "A request needs at least one token.";
  }
  if (line.prefixShare < 0 || line.prefixShare > 1) {
    errors.prefixShare = "Repeated prefix must be between 0% and 100%.";
  }
  if (line.waitShare < 0 || line.waitShare > 1) {
    errors.waitShare = "Share that can wait must be between 0% and 100%.";
  }
  return errors;
}

export function lineIsValid(line: WorkloadLine): boolean {
  return Object.keys(validateLine(line)).length === 0;
}

/**
 * Which levers this line is allowed to use.
 *
 * The quality requirement is the user's own statement of what the task can
 * tolerate, so it gates the downgrade rather than the code guessing. A zero
 * repeated prefix means caching has nothing to cache, and zero wait share means
 * the batch API has nothing to batch, so both are switched off instead of
 * reporting a saving that cannot be taken.
 */
export function disabledLevers(line: WorkloadLine): LeverId[] {
  const disabled: LeverId[] = [];
  if (line.quality === "frontier") {
    disabled.push("downgrade");
  }
  if (line.prefixShare <= 0) {
    disabled.push("caching");
  }
  if (line.waitShare <= 0) {
    disabled.push("batch");
  }
  return disabled;
}

/** The engine's view of one line. */
export function toWorkload(line: WorkloadLine): Workload {
  return {
    modelId: line.modelId,
    inputTokensPerRequest: line.inputTokensPerRequest,
    outputTokensPerRequest: line.outputTokensPerRequest,
    requestsPerMonth: line.requestsPerMonth,
    cacheHitShare: line.prefixShare > 0 ? line.prefixShare : undefined,
    batchShare: line.waitShare > 0 ? line.waitShare : undefined,
  };
}

export function providerOptions(): { id: string; name: string }[] {
  return modelsByProvider()
    .map((group) => ({ id: group.provider, name: group.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function modelsForProvider(provider: string): Model[] {
  return modelsByProvider().find((group) => group.provider === provider)?.models ?? [];
}

/** Read lines back from storage, dropping anything that no longer parses. */
export function parseLines(raw: string | null): WorkloadLine[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const lines: WorkloadLine[] = [];
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) continue;
      const candidate = item as Partial<WorkloadLine>;
      if (typeof candidate.modelId !== "string") continue;
      if (!findModel(candidate.modelId)) continue;
      lines.push({
        ...emptyLine(candidate.modelId),
        ...candidate,
        id: typeof candidate.id === "string" ? candidate.id : emptyLine().id,
      } as WorkloadLine);
    }
    return lines;
  } catch {
    return [];
  }
}

export function serialiseLines(lines: WorkloadLine[]): string {
  return JSON.stringify(lines);
}
