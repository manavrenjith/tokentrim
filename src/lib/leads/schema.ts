import { z } from "zod";
import { WorkloadInputSchema } from "@/types/workload";

export const SPEND_BANDS = [
  "<$500/mo",
  "$500-$2,000/mo",
  "$2,000-$10,000/mo",
  "$10,000+/mo",
] as const;

export const LEAD_INTENTS = [
  "meterline_call",
  "price_drop_alert",
  "save_report",
] as const;

export type LeadIntent = (typeof LEAD_INTENTS)[number];

export const LeadSubmissionSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(254),
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
  role: z.string().trim().max(80).optional().or(z.literal("")),
  monthlySpendBand: z.enum(SPEND_BANDS).optional(),
  intent: z.enum(LEAD_INTENTS),
  workloadLines: WorkloadInputSchema.shape.lines,
});

export type LeadSubmissionInput = z.infer<typeof LeadSubmissionSchema>;
