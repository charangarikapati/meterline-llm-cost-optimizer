/**
 * The shape the plain-English intake is allowed to produce, and the code that
 * checks it.
 *
 * The model never writes into the app directly: it returns JSON, this file
 * validates that JSON against the same rules the manual form enforces, and
 * only then does anything reach the cost engine. A response that fails here is
 * treated exactly like a timeout: the user keeps the manual form.
 *
 * Kept free of network calls so it can be tested without a key.
 */

import { findModel } from "./models";
import { QUALITY_LEVELS, TASK_TYPES } from "./workload";
import type { Quality, TaskType, WorkloadLine } from "./workload";

export const MAX_LINES = 6;
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_TOKENS_PER_REQUEST = 10_000_000;

const TASK_IDS = TASK_TYPES.map((t) => t.id) as readonly string[];
const QUALITY_IDS = QUALITY_LEVELS.map((q) => q.id) as readonly string[];

/** Fields the model may declare it had to guess. Anything else is dropped. */
export const INFERRABLE_FIELDS = [
  "modelId",
  "requestsPerMonth",
  "inputTokensPerRequest",
  "outputTokensPerRequest",
  "taskType",
  "quality",
  "prefixShare",
  "waitShare",
] as const;

export type InferrableField = (typeof INFERRABLE_FIELDS)[number];

export type IntakeLine = {
  line: WorkloadLine;
  /** Fields whose value the model filled in rather than read from the text. */
  inferred: InferrableField[];
};

export type IntakeResult =
  | { ok: true; lines: IntakeLine[]; notes: string[] }
  | { ok: false; error: string };

type RawLine = Record<string, unknown>;

function num(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function share(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  // Accept both 0.4 and 40 for "40% of input is a repeated prefix".
  const scaled = n > 1 ? n / 100 : n;
  return Math.min(1, Math.max(0, scaled));
}

function pick<T extends string>(value: unknown, allowed: readonly string[], fallback: T): T {
  return typeof value === "string" && allowed.includes(value) ? (value as T) : fallback;
}

let counter = 0;
function nextId(): string {
  counter += 1;
  return `ai-${Date.now().toString(36)}-${counter}`;
}

/**
 * Validate one parsed JSON payload from the model.
 *
 * Returns ok:false when the payload is not an object, has no lines, or asks for
 * more lines than the form allows. Individual fields are clamped rather than
 * rejected, and every field the model did not read from the text is reported in
 * `inferred` so the UI can mark it.
 */
export function validateIntakePayload(raw: unknown): IntakeResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "The model did not return a JSON object." };
  }
  const payload = raw as { lines?: unknown; notes?: unknown };
  if (!Array.isArray(payload.lines) || payload.lines.length === 0) {
    return { ok: false, error: "The model returned no workload lines." };
  }
  if (payload.lines.length > MAX_LINES) {
    return { ok: false, error: `The model returned more than ${MAX_LINES} lines.` };
  }

  const lines: IntakeLine[] = [];
  for (const candidate of payload.lines) {
    if (!candidate || typeof candidate !== "object") {
      return { ok: false, error: "A workload line was not an object." };
    }
    const item = candidate as RawLine;
    const modelId = typeof item.modelId === "string" ? item.modelId : "";
    if (!findModel(modelId)) {
      return { ok: false, error: `Unknown model "${String(item.modelId)}".` };
    }

    const declared = Array.isArray(item.inferred) ? item.inferred : [];
    const inferred = INFERRABLE_FIELDS.filter((field) => declared.includes(field));

    const line: WorkloadLine = {
      id: nextId(),
      label:
        typeof item.label === "string" && item.label.trim()
          ? item.label.trim().slice(0, 80)
          : "Workload",
      modelId,
      requestsPerMonth: Math.round(
        num(item.requestsPerMonth, 10_000, 1, MAX_REQUESTS_PER_MONTH),
      ),
      inputTokensPerRequest: Math.round(
        num(item.inputTokensPerRequest, 800, 0, MAX_TOKENS_PER_REQUEST),
      ),
      outputTokensPerRequest: Math.round(
        num(item.outputTokensPerRequest, 200, 0, MAX_TOKENS_PER_REQUEST),
      ),
      taskType: pick<TaskType>(item.taskType, TASK_IDS, "chat"),
      quality: pick<Quality>(item.quality, QUALITY_IDS, "good-enough"),
      prefixShare: share(item.prefixShare, 0),
      waitShare: share(item.waitShare, 0),
    };

    if (line.inputTokensPerRequest + line.outputTokensPerRequest === 0) {
      line.inputTokensPerRequest = 800;
      if (!inferred.includes("inputTokensPerRequest")) inferred.push("inputTokensPerRequest");
    }

    lines.push({ line, inferred });
  }

  const notes = Array.isArray(payload.notes)
    ? payload.notes.filter((n): n is string => typeof n === "string").slice(0, 4)
    : [];

  return { ok: true, lines, notes };
}

/** Parse then validate. Text that is not JSON is an error, never a crash. */
export function parseIntakeResponse(text: string): IntakeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "The model's reply was not valid JSON." };
  }
  return validateIntakePayload(parsed);
}
