import { NextResponse } from "next/server";
import { runIntake, estimateCallCostUsd, intakeConfigured, MAX_DESCRIPTION_CHARS } from "@/lib/intake";
import { dbConfig } from "@/lib/db";
import { checkIntakeLimit, recordModelCall } from "@/lib/limits";

export const runtime = "nodejs";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(request: Request) {
  const ip = clientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  const description =
    body && typeof body === "object" && typeof (body as { description?: unknown }).description === "string"
      ? ((body as { description: string }).description ?? "").trim()
      : "";

  if (!description) {
    return NextResponse.json({ ok: false, error: "Describe the workload first." }, { status: 400 });
  }
  if (description.length > MAX_DESCRIPTION_CHARS) {
    return NextResponse.json(
      { ok: false, error: `Keep the description under ${MAX_DESCRIPTION_CHARS} characters.` },
      { status: 400 },
    );
  }

  const limit = await checkIntakeLimit(ip);
  if (!limit.allowed) {
    const configured = Boolean(dbConfig()) && intakeConfigured();
    return NextResponse.json(
      { ok: false, code: configured ? "rate_limited" : "not_configured", error: limit.reason },
      { status: 429 },
    );
  }

  const outcome = await runIntake(description);

  // Rough token accounting for the daily cap: four characters per token.
  const promptTokens = Math.ceil(description.length / 4) + 400;
  const outputTokens = outcome.ok ? 400 : 100;
  await recordModelCall({
    ip,
    promptTokens,
    outputTokens,
    costUsd: estimateCallCostUsd(promptTokens, outputTokens),
    ok: outcome.ok,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      { ok: false, code: outcome.kind, error: outcome.error },
      { status: 200 },
    );
  }

  return NextResponse.json({ ok: true, lines: outcome.lines, notes: outcome.notes });
}
