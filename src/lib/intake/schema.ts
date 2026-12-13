import { z } from "zod";
import { getModelById } from "@/data/pricing";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type WorkloadLine,
} from "@/types/workload";

export const MAX_INTAKE_DESCRIPTION_CHARS = 2000;
export const MAX_INTAKE_OUTPUT_TOKENS = 1024;
export const INTAKE_TIMEOUT_MS = 12_000;

export const TRACKABLE_WORKLOAD_FIELDS = [
  "label",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchEligibleShare",
] as const;

export type TrackableWorkloadField = (typeof TRACKABLE_WORKLOAD_FIELDS)[number];

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS} characters or fewer.`,
    ),
});

export const ExtractedLineSchema = z.object({
  label: z.string().trim().min(1).max(120),
  provider: z.enum(PROVIDERS),
  modelId: z.string().trim().min(1),
  requestsPerMonth: z.number().int().nonnegative().max(1_000_000_000),
  avgInputTokens: z.number().int().positive().max(2_000_000),
  avgOutputTokens: z.number().int().nonnegative().max(500_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchEligibleShare: z.number().min(0).max(1),
  inferredFields: z.array(z.enum(TRACKABLE_WORKLOAD_FIELDS)).default([]),
  assumptions: z.array(z.string().trim().min(1).max(240)).default([]),
});

export const ExtractedIntakeSchema = z.object({
  lines: z.array(ExtractedLineSchema).min(1).max(10),
  assumptions: z.array(z.string().trim().min(1).max(240)).default([]),
});

export type ExtractedIntake = z.infer<typeof ExtractedIntakeSchema>;

/**
 * Strict JSON Schema compatible with both Anthropic `output_config.format`
 * and OpenAI `response_format` (`json_schema`, `strict: true`).
 */
export const INTAKE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["lines", "assumptions"],
  properties: {
    assumptions: {
      type: "array",
      items: { type: "string" },
    },
    lines: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "label",
          "provider",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "batchEligibleShare",
          "inferredFields",
          "assumptions",
        ],
        properties: {
          label: { type: "string" },
          provider: { type: "string", enum: [...PROVIDERS] },
          modelId: { type: "string" },
          requestsPerMonth: { type: "integer" },
          avgInputTokens: { type: "integer" },
          avgOutputTokens: { type: "integer" },
          taskType: { type: "string", enum: [...TASK_TYPES] },
          qualityRequirement: { type: "string", enum: [...QUALITY_REQUIREMENTS] },
          repeatedPrefixShare: { type: "number" },
          batchEligibleShare: { type: "number" },
          inferredFields: {
            type: "array",
            items: { type: "string", enum: [...TRACKABLE_WORKLOAD_FIELDS] },
          },
          assumptions: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
    },
  },
} as const;

export interface ParsedIntakeResult {
  lines: WorkloadLine[];
  assumptions: string[];
}

function stripMarkdownJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

/**
 * Parses raw LLM JSON output, validates against ExtractedIntakeSchema,
 * and ensures every modelId maps to an exact catalog entry in MODEL_PRICING.
 */
export function parseAndValidateIntakeOutput(rawText: string): ParsedIntakeResult {
  let json: unknown;
  try {
    json = JSON.parse(stripMarkdownJsonFences(rawText));
  } catch {
    throw new Error("Model output was not valid JSON.");
  }

  const parsed = ExtractedIntakeSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(
      `Model output failed schema validation: ${issue?.path.join(".") || "root"} ${issue?.message ?? "invalid"}`,
    );
  }

  const lines: WorkloadLine[] = [];
  const allAssumptions = new Set<string>(parsed.data.assumptions);

  for (let i = 0; i < parsed.data.lines.length; i++) {
    const item = parsed.data.lines[i];
    const catalogModel = getModelById(item.modelId);
    if (!catalogModel || catalogModel.provider !== item.provider) {
      throw new Error(
        `Model "${item.modelId}" for provider "${item.provider}" is not in the verified catalog.`,
      );
    }

    for (const a of item.assumptions) {
      allAssumptions.add(a);
    }

    lines.push({
      id: `ai-line-${i + 1}`,
      label: item.label,
      provider: item.provider,
      modelId: item.modelId,
      requestsPerMonth: item.requestsPerMonth,
      avgInputTokens: item.avgInputTokens,
      avgOutputTokens: item.avgOutputTokens,
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixShare: item.repeatedPrefixShare,
      batchEligibleShare: item.batchEligibleShare,
      alreadyUsesCaching: false,
      alreadyUsesBatch: false,
      inferredFields: item.inferredFields,
    });
  }

  return {
    lines,
    assumptions: Array.from(allAssumptions),
  };
}
