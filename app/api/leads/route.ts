import { NextResponse } from "next/server";
import { newReportId, publicReport, validateLead } from "@/lib/leads";
import { checkLeadLimit } from "@/lib/limits";
import { dbConfig, insertRow } from "@/lib/db";
import { reportUrl, sendReportEmail } from "@/lib/email";

export const runtime = "nodejs";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

function baseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured;
  const host = request.headers.get("host");
  const proto = host?.startsWith("localhost") ? "http" : "https";
  return host ? `${proto}://${host}` : "https://meterline-llm-cost-optimizer-weld.vercel.app";
}

export async function POST(request: Request) {
  const ip = clientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send a JSON body." }, { status: 400 });
  }

  const validated = validateLead(body);
  if (!validated.ok) {
    return NextResponse.json({ ok: false, error: validated.error }, { status: 400 });
  }

  const limit = await checkLeadLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json({ ok: false, error: limit.reason }, { status: 429 });
  }

  if (!dbConfig()) {
    return NextResponse.json(
      {
        ok: false,
        code: "not_configured",
        error:
          "Saved links are switched off in this build. The report above is the whole thing, and your entries stay in this browser.",
      },
      { status: 503 },
    );
  }

  const report = (body as { report?: unknown }).report;
  const payload = publicReport(report);
  const id = newReportId();
  const url = reportUrl(baseUrl(request), id);

  try {
    await insertRow("reports", { id, payload });
    await insertRow("leads", {
      email: validated.lead.email,
      company: validated.lead.company,
      role: validated.lead.role,
      spend_band: validated.lead.spendBand,
      report_id: id,
      ip,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save the report just now. Try again in a minute." },
      { status: 503 },
    );
  }

  const email = await sendReportEmail({
    to: validated.lead.email,
    company: validated.lead.company,
    url,
    annualSavingUsd: Number(payload.annualSavingUsd ?? 0),
  });

  return NextResponse.json({
    ok: true,
    id,
    url,
    emailSent: email.sent,
    emailNote: email.sent ? null : (email.skipped ?? email.error ?? null),
  });
}
