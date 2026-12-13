import { z } from "zod";
import { getModelById } from "@/data/pricing";
import { WorkloadInputSchema, type WorkloadLine } from "@/types/workload";

export const WORKLOAD_STORAGE_KEY = "meterline_workload_v1";
export const WORKLOAD_STORAGE_VERSION = 1;

const StoredWorkloadEnvelopeSchema = z.object({
  version: z.literal(WORKLOAD_STORAGE_VERSION),
  lines: WorkloadInputSchema.shape.lines,
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createDefaultWorkloadLine(index = 1): WorkloadLine {
  return {
    id: `line-${index}`,
    label: `Workload ${index}`,
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 25_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.4,
    batchEligibleShare: 0,
    alreadyUsesCaching: false,
    alreadyUsesBatch: false,
    inferredFields: [],
  };
}

export const EXAMPLE_WORKLOAD_LINES: WorkloadLine[] = [
  {
    id: "support-bot",
    label: "Customer Support Bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 3_000,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.5,
    batchEligibleShare: 0,
    alreadyUsesCaching: false,
    alreadyUsesBatch: false,
    inferredFields: [],
  },
  {
    id: "ticket-tagger",
    label: "Nightly Ticket Tagger",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 100,
    taskType: "classification",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.6,
    batchEligibleShare: 1.0,
    alreadyUsesCaching: false,
    alreadyUsesBatch: false,
    inferredFields: [],
  },
];

export function validateWorkloadLines(lines: unknown): {
  ok: true;
  lines: WorkloadLine[];
} | {
  ok: false;
  error: string;
} {
  const parsed = WorkloadInputSchema.safeParse({ lines });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid workload input.",
    };
  }
  for (const line of parsed.data.lines) {
    const model = getModelById(line.modelId);
    if (!model || model.provider !== line.provider) {
      return {
        ok: false,
        error: `Model "${line.modelId}" is no longer supported for provider "${line.provider}".`,
      };
    }
  }
  return { ok: true, lines: parsed.data.lines };
}

export function loadWorkloadFromStorage(storage?: StorageLike | null): {
  lines: WorkloadLine[];
  recoveredFromError: boolean;
} {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) {
    return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: false };
  }

  let raw: string | null = null;
  try {
    raw = target.getItem(WORKLOAD_STORAGE_KEY);
  } catch {
    return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: true };
  }

  if (!raw) {
    return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: false };
  }

  try {
    const json: unknown = JSON.parse(raw);
    const env = StoredWorkloadEnvelopeSchema.safeParse(json);
    if (!env.success) {
      target.removeItem(WORKLOAD_STORAGE_KEY);
      return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: true };
    }
    const valid = validateWorkloadLines(env.data.lines);
    if (!valid.ok) {
      target.removeItem(WORKLOAD_STORAGE_KEY);
      return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: true };
    }
    return { lines: valid.lines, recoveredFromError: false };
  } catch {
    try {
      target.removeItem(WORKLOAD_STORAGE_KEY);
    } catch {
      // ignore storage cleanup errors
    }
    return { lines: [createDefaultWorkloadLine(1)], recoveredFromError: true };
  }
}

export function saveWorkloadToStorage(
  lines: WorkloadLine[],
  storage?: StorageLike | null,
): boolean {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target) return false;
  try {
    target.setItem(
      WORKLOAD_STORAGE_KEY,
      JSON.stringify({ version: WORKLOAD_STORAGE_VERSION, lines }),
    );
    return true;
  } catch {
    return false;
  }
}
