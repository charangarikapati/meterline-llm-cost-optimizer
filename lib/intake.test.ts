import { describe, expect, it, afterEach } from "vitest";
import { parseIntakeResponse, validateIntakePayload, MAX_LINES } from "./intake-schema";
import { intakeConfigured } from "./intake";

const good = {
  lines: [
    {
      label: "Support bot",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40000,
      inputTokensPerRequest: 1200,
      outputTokensPerRequest: 300,
      taskType: "chat",
      quality: "good-enough",
      prefixShare: 0.6,
      waitShare: 0,
      inferred: ["inputTokensPerRequest"],
    },
  ],
  notes: [],
};

describe("model output validation", () => {
  it("accepts a well-formed payload and keeps the stated fields", () => {
    const result = validateIntakePayload(good);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].line.modelId).toBe("gpt-6.3-astra");
    expect(result.lines[0].line.requestsPerMonth).toBe(40000);
    expect(result.lines[0].inferred).toEqual(["inputTokensPerRequest"]);
  });

  it("rejects a model id that is not in the price table", () => {
    const result = validateIntakePayload({ lines: [{ ...good.lines[0], modelId: "gpt-9-imaginary" }] });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/Unknown model/);
  });

  it("rejects more lines than the form allows", () => {
    const lines = Array.from({ length: MAX_LINES + 1 }, () => good.lines[0]);
    expect(validateIntakePayload({ lines }).ok).toBe(false);
  });

  it("clamps absurd numbers instead of trusting them", () => {
    const result = validateIntakePayload({
      lines: [{ ...good.lines[0], requestsPerMonth: 1e15, inputTokensPerRequest: -5 }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].line.requestsPerMonth).toBeLessThanOrEqual(1_000_000_000);
    expect(result.lines[0].line.inputTokensPerRequest).toBeGreaterThanOrEqual(0);
  });

  it("reads a percentage as a share and ignores unknown task types", () => {
    const result = validateIntakePayload({
      lines: [{ ...good.lines[0], prefixShare: 60, taskType: "interpretive-dance" }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].line.prefixShare).toBeCloseTo(0.6);
    expect(result.lines[0].line.taskType).toBe("chat");
  });

  it("drops inferred fields the app does not recognise", () => {
    const result = validateIntakePayload({
      lines: [{ ...good.lines[0], inferred: ["inputTokensPerRequest", "vibes", "secretKey"] }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lines[0].inferred).toEqual(["inputTokensPerRequest"]);
  });

  it("treats non-JSON text as an error rather than crashing", () => {
    expect(parseIntakeResponse("Sure! Here is your JSON: {oops}").ok).toBe(false);
  });

  it("rejects an empty line list", () => {
    expect(validateIntakePayload({ lines: [] }).ok).toBe(false);
  });
});

describe("intakeConfigured", () => {
  const saved = process.env.GEMINI_API_KEY;
  afterEach(() => {
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  });

  it("is false with no key, so the page can say the box is off", () => {
    delete process.env.GEMINI_API_KEY;
    expect(intakeConfigured()).toBe(false);
  });

  it("is true once a key is present", () => {
    process.env.GEMINI_API_KEY = "test-key";
    expect(intakeConfigured()).toBe(true);
  });
});
