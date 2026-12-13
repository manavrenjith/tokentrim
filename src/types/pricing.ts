import type { ProviderId, TaskType } from "./workload";

export type ModelTier = "flagship" | "mid" | "small";

export type DiscountSupport =
  | { status: "supported"; discountFraction: number; notes?: string }
  | { status: "unsupported"; notes?: string }
  | { status: "unknown"; reason: string };

export interface CacheWriteTier {
  /** Cache lifetime in minutes (e.g., 5, 30, 60, 720). */
  ttlMinutes: number;
  label: string;
  pricePer1MUsd: number;
  multiplierOfInput?: number;
}

export interface PromptCacheSpec {
  supported: boolean;
  /** Minimum prefix length in tokens required to trigger caching, if documented. */
  minPrefixTokens: number | null;
  /** Explicit cache write tiers with TTLs; empty if cache writes are free/automatic. */
  writeTiers: CacheWriteTier[];
  /** Hourly storage fee per 1M cached tokens (USD), if applicable (e.g., Gemini explicit cache). */
  storagePer1MPerHourUsd: number | null;
  notes?: string;
}

export interface PromptLengthTier {
  /**
   * Inclusive upper bound on input tokens for this tier (e.g., 100_000, 200_000, 272_000).
   * `null` denotes the unbounded top tier (all prompts larger than the previous tier).
   * Tiers in an array must be strictly increasing, with at most one `null` at the end.
   */
  maxInputTokens: number | null;
  inputPer1MUsd: number;
  outputPer1MUsd: number;
  cacheReadPer1MUsd: number | null;
  /** Tier-specific cache write prices (aligned with PromptCacheSpec.writeTiers order if they scale with prompt length). */
  cacheWritePer1MUsd?: CacheWriteTier[];
  /** Batch prices for this prompt-length tier, if batch is supported. */
  batchInputPer1MUsd: number | null;
  batchOutputPer1MUsd: number | null;
  batchCacheReadPer1MUsd: number | null;
  batchStoragePer1MPerHourUsd?: number | null;
}

export interface TimeOfDayRates {
  peakWeight: number;
  offPeakWeight: number;
  assumption: string;
  peak: {
    inputPer1MUsd: number;
    outputPer1MUsd: number;
    cacheReadPer1MUsd: number;
  };
  offPeak: {
    inputPer1MUsd: number;
    outputPer1MUsd: number;
    cacheReadPer1MUsd: number;
  };
}

export interface DatedPricingSchedule {
  /** Inclusive start date (YYYY-MM-DD). */
  effectiveFrom: string;
  /** Inclusive end date (YYYY-MM-DD), or null if open-ended. */
  effectiveUntil: string | null;
  promptLengthTiers: PromptLengthTier[];
  /** Optional override for cache storage fee during this effective window (e.g. Gemini 3.8 Flash promo). */
  storagePer1MPerHourUsd?: number | null;
  /** Optional time-of-day schedule (e.g. DeepSeek Peak vs Off-Peak). */
  timeOfDay?: TimeOfDayRates;
  notes?: string;
}

export interface ModelPricingEntry {
  id: string;
  provider: ProviderId;
  displayName: string;
  tier: ModelTier;
  contextWindowTokens: number | null;
  promptCache: PromptCacheSpec;
  batch: DiscountSupport;
  /**
   * Whether prompt caching and batch discounts stack on this model.
   * "unknown" must be treated as 0 additional stacking savings.
   */
  cacheAndBatchStack: "yes" | "no" | "unknown";
  /** Date-effective pricing schedules, ordered chronologically by effectiveFrom. */
  schedules: DatedPricingSchedule[];
  /** Task-specific quality tier overrides if a model's capability differs by task. */
  taskQualityTier?: Partial<Record<TaskType, ModelTier>>;
  sourceUrl: string;
  checkedAt: string; // YYYY-MM-DD
  notes?: string;
}

export interface ProviderMetadata {
  id: ProviderId;
  name: string;
  officialPricingUrl: string;
  officialModelsUrl?: string;
  isHostedOpenWeight: boolean;
  cacheAndBatchStackSummary: string;
}

/** Returns 0 when discount support is "unknown" or "unsupported" — never guesses savings. */
export function getEffectiveDiscountFraction(support: DiscountSupport): number {
  return support.status === "supported" ? support.discountFraction : 0;
}

/** Resolves the active DatedPricingSchedule for a given YYYY-MM-DD date. */
export function resolvePricingSchedule(
  model: ModelPricingEntry,
  asOfDate: string,
): DatedPricingSchedule {
  const match = model.schedules.find(
    (s) =>
      asOfDate >= s.effectiveFrom &&
      (s.effectiveUntil === null || asOfDate <= s.effectiveUntil),
  );
  if (!match) {
    throw new Error(
      `No pricing schedule found for model "${model.id}" on date "${asOfDate}".`,
    );
  }
  return match;
}

/** Resolves the matching PromptLengthTier for a given input token count. */
export function resolvePromptLengthTier(
  schedule: DatedPricingSchedule,
  inputTokens: number,
): PromptLengthTier {
  for (const tier of schedule.promptLengthTiers) {
    if (tier.maxInputTokens === null || inputTokens <= tier.maxInputTokens) {
      return tier;
    }
  }
  throw new Error(
    `No prompt-length tier matched inputTokens=${inputTokens}.`,
  );
}
