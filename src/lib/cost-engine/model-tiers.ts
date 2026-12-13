import type { ModelTier } from "@/types/pricing";
import type { QualityRequirement, TaskType } from "@/types/workload";

export type TaskTierPlacement = ModelTier | "not_recommended";

/**
 * Per-task-type quality placements matching MODEL_TIERS.md.
 * Models marked "not_recommended" lack verified evidence for that task and are excluded.
 */
export const MODEL_TASK_TIERS: Record<string, Record<TaskType, TaskTierPlacement>> = {
  "gpt-6.3-astra": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "gpt-6.2-sol": {
    chat: "mid",
    classification: "mid",
    summarisation: "mid",
    code_generation: "mid",
    rag_qa: "mid",
    agentic: "mid",
  },
  "gpt-6-luna": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "small",
    rag_qa: "small",
    agentic: "not_recommended",
  },
  "claude-opus-5-5": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "claude-sonnet-5-5": {
    chat: "mid",
    classification: "mid",
    summarisation: "mid",
    code_generation: "mid",
    rag_qa: "mid",
    agentic: "mid",
  },
  "claude-haiku-5-5": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "small",
    rag_qa: "small",
    agentic: "not_recommended",
  },
  "gemini-3.1-pro-preview": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "gemini-3.8-flash": {
    chat: "mid",
    classification: "mid",
    summarisation: "mid",
    code_generation: "mid",
    rag_qa: "mid",
    agentic: "mid",
  },
  "gemini-3.1-flash-lite": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "not_recommended",
    rag_qa: "small",
    agentic: "not_recommended",
  },
  "mistral-large-latest": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "mistral-small-latest": {
    chat: "mid",
    classification: "mid",
    summarisation: "mid",
    code_generation: "mid",
    rag_qa: "mid",
    agentic: "mid",
  },
  "ministral-3b-latest": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "not_recommended",
    rag_qa: "small",
    agentic: "not_recommended",
  },
  "deepseek-v4-pro": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "deepseek-flash": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "small",
    rag_qa: "small",
    agentic: "not_recommended",
  },
  "meta-models/Muse-Spark-Open-816B-A42B": {
    chat: "flagship",
    classification: "flagship",
    summarisation: "flagship",
    code_generation: "flagship",
    rag_qa: "flagship",
    agentic: "flagship",
  },
  "meta-models/Muse-Glimmer-30B": {
    chat: "mid",
    classification: "mid",
    summarisation: "mid",
    code_generation: "mid",
    rag_qa: "mid",
    agentic: "not_recommended",
  },
  "zai-org/GLM-5.3-Flash": {
    chat: "small",
    classification: "small",
    summarisation: "small",
    code_generation: "small",
    rag_qa: "small",
    agentic: "not_recommended",
  },
};

export function getTaskTier(modelId: string, taskType: TaskType): TaskTierPlacement {
  return MODEL_TASK_TIERS[modelId]?.[taskType] ?? "not_recommended";
}

export function meetsQualityRequirement(
  placement: TaskTierPlacement,
  requirement: QualityRequirement,
): boolean {
  if (placement === "not_recommended") return false;
  if (requirement === "must_stay_frontier") return placement === "flagship";
  if (requirement === "good_enough") return placement === "flagship" || placement === "mid";
  return true; // cheapest_that_works accepts flagship, mid, or small
}

/**
 * Easy-request share routable to a small model when qualityRequirement === "must_stay_frontier".
 * Documented in MODEL_TIERS.md.
 */
export const ROUTING_EASY_SHARE_BY_TASK: Record<TaskType, number> = {
  classification: 0.7,
  rag_qa: 0.5,
  chat: 0.4,
  summarisation: 0.4,
  code_generation: 0.25,
  agentic: 0.0,
};
