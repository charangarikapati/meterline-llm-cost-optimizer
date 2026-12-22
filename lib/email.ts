/**
 * The transactional email with the report link, through Resend's REST API.
 *
 * If RESEND_API_KEY is unset the send is skipped and reported as skipped, so a
 * lead is never lost because email is not configured; the page still shows the
 * report link.
 */

export type SendResult = { sent: boolean; skipped?: string; error?: string };

export function reportUrl(baseUrl: string, id: string): string {
  return `${baseUrl.replace(/\/$/, "")}/r/${id}`;
}

export async function sendReportEmail(input: {
  to: string;
  company?: string | null;
  url: string;
  annualSavingUsd: number;
}): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM ?? "Meterline <onboarding@resend.dev>";
  if (!key) return { sent: false, skipped: "email is not configured" };

  const money = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  const html = [
    `<p>Here is the report you saved.</p>`,
    `<p><a href="${input.url}">${input.url}</a></p>`,
    `<p>It shows ${money(input.annualSavingUsd)} a year of potential savings on the workload you entered.</p>`,
    `<p>If you want help capturing more of it, reply to this email and we will set up a short call.</p>`,
    `<p>Meterline</p>`,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: input.to,
        subject: "Your Meterline savings report",
        html,
      }),
    });
    if (!response.ok) {
      return { sent: false, error: `resend responded ${response.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, error: "resend request failed" };
  }
}
