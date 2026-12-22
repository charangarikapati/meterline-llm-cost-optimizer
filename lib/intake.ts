/**
 * The plain-English intake: one text box in, validated workload lines out.
 *
 * This is the only place the app calls a model. Everything downstream is
 * deterministic code. The call is bounded three ways: a hard timeout, a token
 * cap on the request, and a daily spend cap checked before the request leaves
 * the server. Any failure (no key, timeout, bad JSON, schema mismatch) returns
 * a plain error so the page can fall back to the manual form.
 */

import { parseIntakeResponse } from "./intake-schema";
import type { IntakeLine } from "./intake-schema";
import { MODELS } from "./models";

export const INTAKE_MODEL = "gemini-3.1-flash-lite";
export const INTAKE_TIMEOUT_MS = 12_000;
export const MAX_DESCRIPTION_CHARS = 1_200;

export type IntakeOutcome =
  | { ok: true; lines: IntakeLine[]; notes: string[] }
  | { ok: false; error: string; kind: "disabled" | "invalid" | "upstream" };

const MODEL_LIST = MODELS.map((m) => `${m.id} (${m.provider}, ${m.tier})`).join(", ");

/** The prompt. Kept here so PROMPTS.md and the code cannot drift apart. */
export function buildPrompt(description: string): string {
  return [
    "You turn a description of an LLM workload into structured lines for a cost calculator.",
    "",
    "Rules:",
    "- Return one line per distinct job the user describes (a chat assistant, a nightly tagging job).",
    "- Use only model ids from this list: " + MODEL_LIST + ".",
    "- Pick the model the user says they use today. If they name a model that is not in the list, pick the closest listed model in the same provider and tier.",
    "- requestsPerMonth, inputTokensPerRequest and outputTokensPerRequest are numbers. Estimate from the text when it gives a hint; otherwise use a sensible default.",
    "- taskType is one of: chat, classification, summarisation, code, rag, agentic.",
    "- quality is one of: frontier, good-enough, cheapest.",
    "- prefixShare and waitShare are fractions between 0 and 1, for repeated prompt prefixes and traffic that can wait 24 hours.",
    "- In `inferred`, list the field names you had to guess instead of reading from the text. Do not list a field the user stated.",
    "- `notes` is up to three short sentences for the user, only when something in the description was ambiguous.",
    "",
    "Reply with JSON only, in this shape:",
    '{"lines":[{"label":"Chat assistant","modelId":"gpt-6.3-astra","requestsPerMonth":40000,"inputTokensPerRequest":1200,"outputTokensPerRequest":300,"taskType":"chat","quality":"good-enough","prefixShare":0.6,"waitShare":0,"inferred":["inputTokensPerRequest"]}],"notes":[]}',
    "",
    "The user's description:",
    description,
  ].join("\n");
}

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
};

/** Rough cost of one intake call, in dollars, for the daily cap. */
export function estimateCallCostUsd(promptTokens: number, outputTokens: number): number {
  // Deliberately conservative: the cap is a ceiling on spend, so this uses a
  // frontier-ish rate rather than the cheapest published one. That means the
  // ceiling trips earlier than a true cost, never later.
  return (promptTokens / 1_000_000) * 0.3 + (outputTokens / 1_000_000) * 2.5;
}

/** True when a model key is present, so the plain-English box can be offered. */
export function intakeConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function runIntake(
  description: string,
  options: { apiKey?: string; fetchImpl?: typeof fetch } = {},
): Promise<IntakeOutcome> {
  const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      kind: "disabled",
      error: "The plain-English box is switched off in this build. The manual form does the same job.",
    };
  }
  const text = description.trim();
  if (!text) {
    return { ok: false, kind: "invalid", error: "Describe the workload first." };
  }
  if (text.length > MAX_DESCRIPTION_CHARS) {
    return {
      ok: false,
      kind: "invalid",
      error: `Keep the description under ${MAX_DESCRIPTION_CHARS} characters.`,
    };
  }

  const doFetch = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), INTAKE_TIMEOUT_MS);

  try {
    const response = await doFetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: buildPrompt(text) }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 900,
            responseMimeType: "application/json",
          },
        }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return {
        ok: false,
        kind: "upstream",
        error: "The model call failed, so the manual form is still here.",
      };
    }

    const data = (await response.json()) as GeminiResponse;
    const reply = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!reply.trim()) {
      return {
        ok: false,
        kind: "upstream",
        error: "The model returned nothing usable, so the manual form is still here.",
      };
    }

    const parsed = parseIntakeResponse(reply);
    if (!parsed.ok) {
      return { ok: false, kind: "upstream", error: parsed.error };
    }
    return { ok: true, lines: parsed.lines, notes: parsed.notes };
  } catch {
    return {
      ok: false,
      kind: "upstream",
      error: "The model did not answer in time, so the manual form is still here.",
    };
  } finally {
    clearTimeout(timer);
  }
}
