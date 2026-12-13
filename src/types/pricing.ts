import type { ProviderId, TaskType } from "./workload";

export type ModelTier = "flagship" | "mid" | "small";

export interface PromptCachePricing {
  supported: boolean;
  /** Price per 1M tokens for a cache hit (read). Null if unsupported. */
  readPer1MUsd: number | null;
  /** Price per 1M tokens to write to cache (5m/30m default TTL). Null if free/automatic or unsupported. */
  writePer1MUsd: number | null;
  /** Optional hourly storage fee per 1M cached tokens (e.g., Gemini explicit cache). */
  storagePer1MPerHourUsd?: number | null;
  /** Minimum prefix length in tokens required to trigger caching, if documented. */
  minPrefixTokens?: number | null;
  notes?: string;
}

export interface BatchPricing {
  supported: boolean;
  /** Discount fraction off standard rates (e.g., 0.5 for 50% off). Null if unsupported. */
  discountFraction: number | null;
  /** Direct batch input price per 1M tokens, if explicitly published. */
  inputPer1MUsd: number | null;
  /** Direct batch output price per 1M tokens, if explicitly published. */
  outputPer1MUsd: number | null;
  notes?: string;
}

export interface ModelPricingEntry {
  id: string;
  provider: ProviderId;
  displayName: string;
  tier: ModelTier;
  /** Standard list price per 1M input tokens (USD). */
  inputPer1MUsd: number;
  /** Standard list price per 1M output tokens (USD). */
  outputPer1MUsd: number;
  promptCache: PromptCachePricing;
  batch: BatchPricing;
  /**
   * Whether prompt caching and batch discounts stack on this model/provider.
   * "yes" = both apply together; "no" = mutually exclusive; "unverified" = not confirmed in official docs.
   */
  cacheAndBatchStack: "yes" | "no" | "unverified";
  /** Task-specific quality tier overrides if a model's capability differs by task. */
  taskQualityTier?: Partial<Record<TaskType, ModelTier>>;
  contextWindowTokens: number | null;
  sourceUrl: string;
  checkedAt: string; // YYYY-MM-DD
  /** True if any price or rule could not be verified from an official provider page. */
  unverified?: boolean;
  notes?: string;
}

export interface ProviderMetadata {
  id: ProviderId;
  name: string;
  officialPricingUrl: string;
  isHostedOpenWeight: boolean;
  cacheAndBatchStackSummary: string;
}
