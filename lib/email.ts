/**
 * The transactional email with the report link.
 *
 * Sends through the Gmail API on the account that owns the OAuth client, so a
 * stranger's address receives it without owning a domain. Resend is kept as a
 * second path for anyone who has a verified sender there. If neither is
 * configured the send is skipped and reported as skipped, so a lead is never
 * lost because email is not set up; the page still shows the report link.
 */

export type SendResult = { sent: boolean; skipped?: string; error?: string; via?: "gmail" | "resend" };

export function reportUrl(baseUrl: string, id: string): string {
  return `${baseUrl.replace(/\/$/, "")}/r/${id}`;
}

function base64Url(input: string): string {
  return Buffer.from(input, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

type GmailConfig = { clientId: string; clientSecret: string; refreshToken: string; from: string };

function gmailConfig(): GmailConfig | null {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const from = process.env.MAIL_FROM;
  if (!clientId || !clientSecret || !refreshToken || !from) return null;
  return { clientId, clientSecret, refreshToken, from };
}

/** True when either send path has what it needs, so the page can say email is on. */
export function emailConfigured(): boolean {
  return Boolean(gmailConfig()) || Boolean(process.env.RESEND_API_KEY);
}

type TokenResult = { ok: true; token: string } | { ok: false; reason: string };

/**
 * Exchange the stored refresh token for an access token.
 *
 * Google expires refresh tokens issued to a Testing-mode OAuth app after seven
 * days. When that happens the token endpoint answers 400 `invalid_grant`, and
 * the caller turns it into a plain sentence for the visitor rather than a 500:
 * the report link is already on screen and still works.
 */
async function gmailAccessToken(config: GmailConfig): Promise<TokenResult> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    const expired = body.includes("invalid_grant");
    return { ok: false, reason: expired ? "the sending key has expired" : "the sending key was rejected" };
  }
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) return { ok: false, reason: "the sending key returned no token" };
  return { ok: true, token: data.access_token };
}

function buildMessage(input: { from: string; to: string; subject: string; html: string }): string {
  const message = [
    `From: ${input.from}`,
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    input.html,
  ].join("\r\n");
  return base64Url(message);
}

export async function sendReportEmail(input: {
  to: string;
  company?: string | null;
  url: string;
  annualSavingUsd: number;
}): Promise<SendResult> {
  const money = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  const html = [
    `<p>Here is the report you saved.</p>`,
    `<p><a href="${input.url}">${input.url}</a></p>`,
    `<p>It shows ${money(input.annualSavingUsd)} a year of potential savings on the workload you entered.</p>`,
    `<p>If you want help capturing more of it, reply to this email and we will set up a short call.</p>`,
    `<p>Meterline</p>`,
  ].join("\n");

  const gmail = gmailConfig();
  if (gmail) {
    try {
      const auth = await gmailAccessToken(gmail);
      if (!auth.ok) return { sent: false, via: "gmail", error: auth.reason };
      const token = auth.token;
      const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({
          raw: buildMessage({
            from: gmail.from,
            to: input.to,
            subject: "Your Meterline savings report",
            html,
          }),
        }),
      });
      if (!response.ok) {
        const status = response.status;
        const rejected = status === 401 || status === 403;
        return {
          sent: false,
          via: "gmail",
          error: rejected ? "the sending key was rejected" : `gmail answered ${status}`,
        };
      }
      return { sent: true, via: "gmail" };
    } catch {
      return { sent: false, via: "gmail", error: "gmail request failed" };
    }
  }

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const from = process.env.RESEND_FROM ?? "Meterline <onboarding@resend.dev>";
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${resendKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: input.to, subject: "Your Meterline savings report", html }),
      });
      if (!response.ok) return { sent: false, via: "resend", error: `resend responded ${response.status}` };
      return { sent: true, via: "resend" };
    } catch {
      return { sent: false, via: "resend", error: "resend request failed" };
    }
  }

  return { sent: false, skipped: "email is not configured" };
}
