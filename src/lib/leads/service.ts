import { PRICING_CHECKED_DATE } from "@/data/pricing";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import type { RateLimiter } from "@/lib/intake/rate-limit";
import { validateWorkloadLines } from "@/lib/storage/workload-storage";
import type { EmailSender } from "./email";
import { LeadSubmissionSchema } from "./schema";
import {
  generateReportId,
  hashEmail,
  type LeadsAndReportsStore,
} from "./store";

export const MAX_EMAILS_PER_RECIPIENT_PER_DAY = 2;

export interface LeadServiceDeps {
  clientIp: string;
  appOrigin: string;
  store: LeadsAndReportsStore;
  rateLimiter: RateLimiter;
  emailSender: EmailSender;
  asOfDate?: string;
}

export interface LeadServiceResponse {
  status: number;
  body:
    | {
        ok: true;
        reportId: string;
        reportUrl: string;
        emailSent: boolean;
        emailNote?: string;
      }
    | { ok: false; code: string; error: string };
}

export async function handleLeadSubmission(
  rawBody: unknown,
  deps: LeadServiceDeps,
): Promise<LeadServiceResponse> {
  const parsed = LeadSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        ok: false,
        code: "invalid_input",
        error: parsed.error.issues[0]?.message ?? "Invalid lead submission.",
      },
    };
  }

  const validLines = validateWorkloadLines(parsed.data.workloadLines);
  if (!validLines.ok) {
    return {
      status: 400,
      body: { ok: false, code: "invalid_workload", error: validLines.error },
    };
  }

  // Per-IP rate limit (distributed, hashed IP)
  const rate = await deps.rateLimiter.check("leads", deps.clientIp);
  if (!rate.allowed) {
    if (rate.unavailable) {
      return {
        status: 503,
        body: {
          ok: false,
          code: "rate_limit_unavailable",
          error: "Lead submission is temporarily unavailable (rate-limit store offline).",
        },
      };
    }
    return {
      status: 429,
      body: {
        ok: false,
        code: "rate_limited",
        error: `Too many submissions. Please wait ${rate.retryAfterSeconds}s.`,
      },
    };
  }

  const asOfDate = deps.asOfDate ?? PRICING_CHECKED_DATE;
  // Recompute deterministically on the server — never trust client totals.
  const computed = calculateWorkloadReport(validLines.lines, asOfDate);
  const reportId = generateReportId();

  const saved = await deps.store.saveReportAndLead({
    reportId,
    workloadLines: validLines.lines,
    pricingAsOf: asOfDate,
    lead: {
      reportId,
      email: parsed.data.email,
      companyName: parsed.data.companyName || undefined,
      role: parsed.data.role || undefined,
      monthlySpendBand: parsed.data.monthlySpendBand,
      intent: parsed.data.intent,
    },
  });

  if (!saved.ok) {
    return {
      status: 503,
      body: {
        ok: false,
        code: "storage_unavailable",
        error: saved.error,
      },
    };
  }

  const reportUrl = `${deps.appOrigin.replace(/\/$/, "")}/r/${reportId}`;
  const todayUtc = new Date().toISOString().slice(0, 10);
  const emailGuard = await deps.store.reserveEmailSend(
    hashEmail(parsed.data.email),
    todayUtc,
    MAX_EMAILS_PER_RECIPIENT_PER_DAY,
  );

  let emailSent = false;
  let emailNote: string | undefined;

  if (!emailGuard.allowed) {
    emailNote = emailGuard.unavailable
      ? "Report saved, but email guard is unavailable."
      : "Report saved. Daily email limit reached for this address.";
  } else {
    const emailRes = await deps.emailSender.sendReportLink({
      to: parsed.data.email,
      reportUrl,
      currentMonthlyUsd: computed.currentMonthlyUsd,
      optimisedMonthlyUsd: computed.optimisedMonthlyUsd,
      annualSavingsUsd: computed.annualLeverSavingsUsd,
    });
    emailSent = emailRes.sent;
    if (!emailRes.sent) {
      emailNote =
        emailRes.reason === "not_configured"
          ? "Report saved. Email delivery is not configured yet (missing Resend key or domain)."
          : "Report saved, but email delivery failed.";
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      reportId,
      reportUrl,
      emailSent,
      emailNote,
    },
  };
}
