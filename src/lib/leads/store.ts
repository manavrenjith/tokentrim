import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { calculateWorkloadReport, type WorkloadCostReport } from "@/lib/cost-engine";
import { validateWorkloadLines } from "@/lib/storage/workload-storage";
import type { WorkloadLine } from "@/types/workload";
import type { LeadIntent } from "./schema";

export interface StoredReportRow {
  id: string;
  workloadLines: WorkloadLine[];
  pricingAsOf: string;
  createdAt: string;
}

export interface LeadRecordInput {
  reportId: string;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  intent: LeadIntent;
}

export interface PublicReportData {
  id: string;
  pricingAsOf: string;
  createdAt: string;
  report: WorkloadCostReport;
}

export interface LeadsAndReportsStore {
  saveReportAndLead(args: {
    reportId: string;
    workloadLines: WorkloadLine[];
    pricingAsOf: string;
    lead: LeadRecordInput;
  }): Promise<{ ok: true } | { ok: false; error: string }>;

  getReportById(reportId: string): Promise<StoredReportRow | null>;

  reserveEmailSend(
    emailHash: string,
    sendDate: string,
    maxPerDay: number,
  ): Promise<{ allowed: boolean; unavailable?: boolean }>;
}

export function generateReportId(): string {
  return randomBytes(16).toString("base64url");
}

export function hashEmail(
  email: string,
  salt = process.env.RATE_LIMIT_SALT ?? "tokentrim-email-v1",
): string {
  return createHash("sha256")
    .update(`${salt}:${email.trim().toLowerCase()}`)
    .digest("hex");
}

/**
 * Strips all private lead fields (email, companyName, role, spendBand) and
 * recomputes the cost report deterministically on the server.
 */
export function buildPublicReport(row: StoredReportRow): PublicReportData {
  const valid = validateWorkloadLines(row.workloadLines);
  if (!valid.ok) {
    throw new Error(`Stored report "${row.id}" contains invalid workload lines.`);
  }
  const recomputed = calculateWorkloadReport(valid.lines, row.pricingAsOf);
  return {
    id: row.id,
    pricingAsOf: row.pricingAsOf,
    createdAt: row.createdAt,
    report: recomputed,
  };
}

export class SupabaseLeadsStore implements LeadsAndReportsStore {
  private getClient() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    return createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  async saveReportAndLead(args: {
    reportId: string;
    workloadLines: WorkloadLine[];
    pricingAsOf: string;
    lead: LeadRecordInput;
  }): Promise<{ ok: true } | { ok: false; error: string }> {
    const supabase = this.getClient();
    if (!supabase) {
      return { ok: false, error: "Supabase is not configured." };
    }

    const { error: reportErr } = await supabase.from("reports").insert({
      id: args.reportId,
      workload_lines: args.workloadLines,
      pricing_as_of: args.pricingAsOf,
    });
    if (reportErr) {
      return { ok: false, error: "Failed to store report." };
    }

    const { error: leadErr } = await supabase.from("leads").insert({
      report_id: args.reportId,
      email: args.lead.email,
      company_name: args.lead.companyName || null,
      role: args.lead.role || null,
      monthly_spend_band: args.lead.monthlySpendBand || null,
      intent: args.lead.intent,
    });
    if (leadErr) {
      return { ok: false, error: "Failed to store lead." };
    }

    return { ok: true };
  }

  async getReportById(reportId: string): Promise<StoredReportRow | null> {
    const supabase = this.getClient();
    if (!supabase) return null;

    const { data, error } = await supabase
      .from("reports")
      .select("id, workload_lines, pricing_as_of, created_at")
      .eq("id", reportId)
      .single();

    if (error || !data) return null;
    return {
      id: data.id as string,
      workloadLines: data.workload_lines as WorkloadLine[],
      pricingAsOf: String(data.pricing_as_of).slice(0, 10),
      createdAt: String(data.created_at),
    };
  }

  async reserveEmailSend(
    emailHash: string,
    sendDate: string,
    maxPerDay: number,
  ): Promise<{ allowed: boolean; unavailable?: boolean }> {
    const supabase = this.getClient();
    if (!supabase) return { allowed: false, unavailable: true };

    try {
      const { data, error } = await supabase.rpc(
        "check_and_increment_email_send",
        {
          p_email_hash: emailHash,
          p_send_date: sendDate,
          p_max_sends: maxPerDay,
        },
      );
      if (error) return { allowed: false, unavailable: true };
      return { allowed: Boolean(data) };
    } catch {
      return { allowed: false, unavailable: true };
    }
  }
}
