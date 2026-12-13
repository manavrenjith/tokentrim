import { z } from "zod";

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export type ProviderId = (typeof PROVIDERS)[number];

export const WorkloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().min(1),
  requestsPerMonth: z.number().int().nonnegative(),
  avgInputTokens: z.number().int().positive(),
  avgOutputTokens: z.number().int().nonnegative(),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  /** Fraction of avgInputTokens that is a repeated prefix (0 to 1). */
  repeatedPrefixShare: z.number().min(0).max(1),
  /** Fraction of requests that can tolerate up to 24h async batching (0 to 1). */
  batchEligibleShare: z.number().min(0).max(1),
  /** Whether the workload already uses prompt caching (prevents claiming duplicate savings). */
  alreadyUsesCaching: z.boolean().default(false),
  /** Whether the workload already uses batch pricing (prevents claiming duplicate savings). */
  alreadyUsesBatch: z.boolean().default(false),
  /** Field names inferred by the plain-English intake LLM, shown to user for review. */
  inferredFields: z.array(z.string()).default([]),
});

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

export const WorkloadInputSchema = z.object({
  lines: z.array(WorkloadLineSchema).min(1).max(20),
});

export type WorkloadInput = z.infer<typeof WorkloadInputSchema>;
