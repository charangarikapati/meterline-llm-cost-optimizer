/**
 * The lead form: what a lead is, and what is allowed in it.
 *
 * Validation lives here so the route handler stays small and the rules can be
 * tested without a server. Email is required; company, role and spend band are
 * optional, which is what the brief asks for.
 */

export const MAX_EMAIL_CHARS = 254;
export const MAX_COMPANY_CHARS = 120;
export const MAX_ROLE_CHARS = 120;

export const SPEND_BANDS = [
  "under-100",
  "100-1000",
  "1000-10000",
  "over-10000",
  "not-sure",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export type LeadInput = {
  email: string;
  company?: string;
  role?: string;
  spendBand?: SpendBand;
  /** The report the visitor was looking at, so the email can link to it. */
  report: unknown;
};

export type Lead = {
  email: string;
  company: string | null;
  role: string | null;
  spendBand: SpendBand | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type LeadValidation = { ok: true; lead: Lead } | { ok: false; error: string };

function clean(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function validateLead(raw: unknown): LeadValidation {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Send a JSON body." };
  }
  const body = raw as Record<string, unknown>;

  const email = clean(body.email, MAX_EMAIL_CHARS)?.toLowerCase() ?? "";
  if (!email) return { ok: false, error: "An email is needed to send the report." };
  if (email.length > MAX_EMAIL_CHARS || !EMAIL.test(email)) {
    return { ok: false, error: "That does not look like an email address." };
  }

  const band = typeof body.spendBand === "string" && SPEND_BANDS.includes(body.spendBand as SpendBand)
    ? (body.spendBand as SpendBand)
    : null;

  return {
    ok: true,
    lead: {
      email,
      company: clean(body.company, MAX_COMPANY_CHARS),
      role: clean(body.role, MAX_ROLE_CHARS),
      spendBand: band,
    },
  };
}

/** A short, URL-safe id for a public report. No email or company in it. */
export function newReportId(): string {
  const alphabet = "abcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out;
}

/** What goes in the public report row: numbers and model names, nothing personal. */
export function publicReport(report: unknown): Record<string, unknown> {
  if (!report || typeof report !== "object") return {};
  const r = report as Record<string, unknown>;
  return {
    currentUsd: Number(r.currentUsd ?? 0),
    optimisedUsd: Number(r.optimisedUsd ?? 0),
    monthlySavingUsd: Number(r.monthlySavingUsd ?? 0),
    annualSavingUsd: Number(r.annualSavingUsd ?? 0),
    headline: typeof r.headline === "string" ? r.headline : "modest",
    lines: Array.isArray(r.lines)
      ? r.lines.slice(0, 6).map((line) => {
          const l = line as Record<string, unknown>;
          const ln = (l.line ?? {}) as Record<string, unknown>;
          return {
            label: String(ln.label ?? "Workload").slice(0, 80),
            modelId: String(ln.modelId ?? ""),
            currentUsd: Number(l.currentUsd ?? 0),
            optimisedUsd: Number(l.optimisedUsd ?? 0),
            monthlySavingUsd: Number(l.monthlySavingUsd ?? 0),
            reason: String(l.reason ?? "").slice(0, 240),
          };
        })
      : [],
  };
}
