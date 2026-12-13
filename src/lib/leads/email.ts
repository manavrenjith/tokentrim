export interface ReportEmailArgs {
  to: string;
  reportUrl: string;
  currentMonthlyUsd: number;
  optimisedMonthlyUsd: number;
  annualSavingsUsd: number;
}

export interface EmailSendResult {
  sent: boolean;
  reason?: "not_configured" | "provider_error";
}

export interface EmailSender {
  sendReportLink(args: ReportEmailArgs): Promise<EmailSendResult>;
}

function formatUsd(n: number): string {
  return `$${n.toFixed(2)}`;
}

export class ResendEmailSender implements EmailSender {
  async sendReportLink(args: ReportEmailArgs): Promise<EmailSendResult> {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      return { sent: false, reason: "not_configured" };
    }

    const html = [
      `<h2>Your TokenTrim LLM Cost Report</h2>`,
      `<p><strong>Current monthly spend:</strong> ${formatUsd(args.currentMonthlyUsd)}/mo</p>`,
      `<p><strong>Optimised monthly spend:</strong> ${formatUsd(args.optimisedMonthlyUsd)}/mo</p>`,
      `<p><strong>Potential annual savings:</strong> ${formatUsd(args.annualSavingsUsd)}/yr</p>`,
      `<p><a href="${args.reportUrl}">View your full report</a></p>`,
      `<p style="color:#64748b;font-size:12px;">Your email and company name are never shown on the public report URL.</p>`,
    ].join("");

    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          from,
          to: [args.to],
          subject: `Your TokenTrim report: save ${formatUsd(args.annualSavingsUsd)}/yr on LLM APIs`,
          html,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      return res.ok ? { sent: true } : { sent: false, reason: "provider_error" };
    } catch {
      return { sent: false, reason: "provider_error" };
    }
  }
}
