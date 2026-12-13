import { createClient } from "@supabase/supabase-js";
import { getModelById } from "@/data/pricing";
import { resolvePricingSchedule, resolvePromptLengthTier } from "@/types/pricing";
import { MAX_INTAKE_OUTPUT_TOKENS } from "./schema";

export const DEFAULT_DAILY_CAP_USD = 1.0;
export const HARD_MAX_DAILY_CAP_USD = 5.0;
const MICRO_USD_PER_USD = 1_000_000;
/**
 * System prompt + catalog (~650 tokens) + 2,000-char untrusted input (~2,000 worst-case tokens)
 * + XML wrapper & formatting margin = 3,000 input tokens worst case.
 */
export const WORST_CASE_INPUT_TOKENS = 3_000;

export interface SpendReservationResult {
  allowed: boolean;
  reason?: "cap_reached" | "store_unavailable";
}

export interface SpendCapStore {
  reserve(
    spendDate: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<SpendReservationResult>;
}

export function getDailyCapMicroUsd(): number {
  const raw = Number(process.env.INTAKE_DAILY_CAP_USD ?? DEFAULT_DAILY_CAP_USD);
  const safeUsd =
    Number.isFinite(raw) && raw > 0
      ? Math.min(raw, HARD_MAX_DAILY_CAP_USD)
      : DEFAULT_DAILY_CAP_USD;
  return Math.round(safeUsd * MICRO_USD_PER_USD);
}

/**
 * Computes conservative worst-case cost (in micro-USD) for one intake call
 * so we reserve BEFORE calling the model.
 */
export function computeWorstCaseIntakeMicroUsd(
  modelId: string,
  asOfDate: string,
): number {
  const model = getModelById(modelId);
  if (!model) {
    // Fallback conservative reservation: $0.01
    return 10_000;
  }
  const schedule = resolvePricingSchedule(model, asOfDate);
  const tier = resolvePromptLengthTier(schedule, WORST_CASE_INPUT_TOKENS);
  const usd =
    (WORST_CASE_INPUT_TOKENS / 1_000_000) * tier.inputPer1MUsd +
    (MAX_INTAKE_OUTPUT_TOKENS / 1_000_000) * tier.outputPer1MUsd;
  return Math.max(1, Math.ceil(usd * MICRO_USD_PER_USD));
}

/**
 * Fail-closed Supabase spend cap store.
 * If SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing or the RPC errors, returns store_unavailable.
 */
export class SupabaseSpendCapStore implements SpendCapStore {
  async reserve(
    spendDate: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<SpendReservationResult> {
    const url = process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return { allowed: false, reason: "store_unavailable" };
    }

    try {
      const supabase = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await supabase.rpc("reserve_daily_llm_spend", {
        p_spend_date: spendDate,
        p_reserve_micro_usd: reserveMicroUsd,
        p_cap_micro_usd: capMicroUsd,
      });
      if (error || !Array.isArray(data) || data.length === 0) {
        return { allowed: false, reason: "store_unavailable" };
      }
      const row = data[0] as { allowed?: boolean };
      return row.allowed
        ? { allowed: true }
        : { allowed: false, reason: "cap_reached" };
    } catch {
      return { allowed: false, reason: "store_unavailable" };
    }
  }
}
