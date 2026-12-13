import { describe, expect, it } from "vitest";
import { MemoryRateLimiter } from "@/lib/intake/rate-limit";
import { EXAMPLE_WORKLOAD_LINES } from "@/lib/storage/workload-storage";
import type { EmailSender, ReportEmailArgs } from "./email";
import { handleLeadSubmission } from "./service";
import {
  buildPublicReport,
  type LeadRecordInput,
  type LeadsAndReportsStore,
  type StoredReportRow,
} from "./store";

class MemoryLeadsStore implements LeadsAndReportsStore {
  reports = new Map<string, StoredReportRow>();
  leads: LeadRecordInput[] = [];
  emailCounts = new Map<string, number>();

  async saveReportAndLead(args: {
    reportId: string;
    workloadLines: StoredReportRow["workloadLines"];
    pricingAsOf: string;
    lead: LeadRecordInput;
  }): Promise<{ ok: true } | { ok: false; error: string }> {
    this.reports.set(args.reportId, {
      id: args.reportId,
      workloadLines: args.workloadLines,
      pricingAsOf: args.pricingAsOf,
      createdAt: "2026-12-13T12:00:00Z",
    });
    this.leads.push(args.lead);
    return { ok: true };
  }

  async getReportById(reportId: string): Promise<StoredReportRow | null> {
    return this.reports.get(reportId) ?? null;
  }

  async reserveEmailSend(
    emailHash: string,
    sendDate: string,
    maxPerDay: number,
  ): Promise<{ allowed: boolean }> {
    const key = `${emailHash}:${sendDate}`;
    const count = this.emailCounts.get(key) ?? 0;
    if (count >= maxPerDay) return { allowed: false };
    this.emailCounts.set(key, count + 1);
    return { allowed: true };
  }
}

describe("leads and public reports", () => {
  it("1. validates lead input and rejects invalid emails", async () => {
    const res = await handleLeadSubmission(
      {
        email: "not-an-email",
        intent: "save_report",
        workloadLines: EXAMPLE_WORKLOAD_LINES,
      },
      {
        clientIp: "1.2.3.4",
        appOrigin: "https://tokentrim.example",
        store: new MemoryLeadsStore(),
        rateLimiter: new MemoryRateLimiter(5, 60_000),
        emailSender: { sendReportLink: async () => ({ sent: true }) },
      },
    );

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
  });

  it("2. strips all private lead fields (email, company, role, spendBand) from public report", async () => {
    const store = new MemoryLeadsStore();
    const res = await handleLeadSubmission(
      {
        email: "secret-founder@acme.com",
        companyName: "Secret Acme Corp",
        role: "CTO",
        monthlySpendBand: "$2,000-$10,000/mo",
        intent: "meterline_call",
        workloadLines: EXAMPLE_WORKLOAD_LINES,
      },
      {
        clientIp: "1.2.3.4",
        appOrigin: "https://tokentrim.example",
        store,
        rateLimiter: new MemoryRateLimiter(5, 60_000),
        emailSender: { sendReportLink: async () => ({ sent: true }) },
      },
    );

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    if (!res.body.ok) return;

    const stored = await store.getReportById(res.body.reportId);
    expect(stored).not.toBeNull();
    const publicData = buildPublicReport(stored!);
    const serialized = JSON.stringify(publicData);

    expect(serialized).not.toContain("secret-founder@acme.com");
    expect(serialized).not.toContain("Secret Acme Corp");
    expect(serialized).not.toContain("CTO");
    expect(serialized).not.toContain("$2,000-$10,000/mo");
    expect(res.body.reportId.length).toBeGreaterThanOrEqual(20);
  });

  it("3. recomputes totals on the server and ignores any client-supplied totals", async () => {
    const store = new MemoryLeadsStore();
    let emailedArgs: ReportEmailArgs | null = null;
    const emailSender: EmailSender = {
      sendReportLink: async (args) => {
        emailedArgs = args;
        return { sent: true };
      },
    };

    const res = await handleLeadSubmission(
      {
        email: "eng@acme.com",
        intent: "meterline_call",
        workloadLines: EXAMPLE_WORKLOAD_LINES,
        // Extra bogus client totals that must be ignored
        currentMonthlyUsd: 999_999,
        annualLeverSavingsUsd: 12_000_000,
      },
      {
        clientIp: "1.2.3.4",
        appOrigin: "https://tokentrim.example",
        store,
        rateLimiter: new MemoryRateLimiter(5, 60_000),
        emailSender,
      },
    );

    expect(res.status).toBe(200);
    expect(emailedArgs).not.toBeNull();
    // Exact server-recomputed current spend for Support Bot ($1,600) + Ticket Tagger ($3,200) = $4,800
    expect(emailedArgs!.currentMonthlyUsd).toBeCloseTo(4800, 4);
    expect(emailedArgs!.annualSavingsUsd).toBeLessThan(100_000);
  });

  it("4. enforces per-recipient email spam cap (max 2/day) and per-IP rate limit", async () => {
    const store = new MemoryLeadsStore();
    const limiter = new MemoryRateLimiter(5, 60_000);
    let sends = 0;
    const emailSender: EmailSender = {
      sendReportLink: async () => {
        sends += 1;
        return { sent: true };
      },
    };

    const deps = {
      clientIp: "9.9.9.9",
      appOrigin: "https://tokentrim.example",
      store,
      rateLimiter: limiter,
      emailSender,
    };

    const payload = {
      email: "target@victim.com",
      intent: "save_report" as const,
      workloadLines: EXAMPLE_WORKLOAD_LINES,
    };

    const r1 = await handleLeadSubmission(payload, deps);
    const r2 = await handleLeadSubmission(payload, deps);
    const r3 = await handleLeadSubmission(payload, deps);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(200);
    expect(sends).toBe(2); // 3rd request saved report but did NOT spam email
    if (r3.body.ok) expect(r3.body.emailSent).toBe(false);

    // 4th and 5th allowed, 6th hits per-IP rate limit (5/window)
    await handleLeadSubmission(payload, deps);
    await handleLeadSubmission(payload, deps);
    const r6 = await handleLeadSubmission(payload, deps);
    expect(r6.status).toBe(429);
  });
});
