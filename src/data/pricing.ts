import type { ModelPricingEntry, ProviderMetadata } from "@/types/pricing";
import type { ProviderId } from "@/types/workload";

export const PRICING_CHECKED_DATE = "2026-12-13";

/**
 * DeepSeek official Peak schedule (UTC):
 * 01:00-04:00 (3h) + 06:00-10:00 (4h) = 7h/day Mon-Fri = 35h / 168h per week.
 * Excluding Chinese public holidays makes this 35/168 (~20.83%) peak weight slightly conservative.
 */
export const DEEPSEEK_PEAK_WEIGHT = 35 / 168;
export const DEEPSEEK_OFF_PEAK_WEIGHT = 133 / 168;

export const PROVIDER_METADATA: Record<ProviderId, ProviderMetadata> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    officialPricingUrl: "https://developers.openai.com/api/docs/pricing",
    officialModelsUrl: "https://developers.openai.com/api/docs/models",
    isHostedOpenWeight: false,
    cacheAndBatchStackSummary:
      "Yes — Batch API table explicitly lists 50%-discounted cached input rates (e.g., gpt-6.3-astra $0.20 vs $0.40).",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    officialPricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    officialModelsUrl: "https://platform.claude.com/docs/en/about-claude/models/overview",
    isHostedOpenWeight: false,
    cacheAndBatchStackSummary:
      "Yes — Official docs state Batch API and prompt caching discounts can be combined.",
  },
  google: {
    id: "google",
    name: "Google (Gemini)",
    officialPricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    isHostedOpenWeight: false,
    cacheAndBatchStackSummary:
      "Model-dependent: Gemini 3.8 Flash and 3.1 Flash-Lite stack (50% off standard cached); Gemini 3.1 Pro Preview bills batch cache hits at the Standard cached rate.",
  },
  mistral: {
    id: "mistral",
    name: "Mistral AI",
    officialPricingUrl: "https://mistral.ai/pricing",
    officialModelsUrl: "https://docs.mistral.ai/models",
    isHostedOpenWeight: false,
    cacheAndBatchStackSummary:
      "Unknown — Official batch and prompt-caching docs do not confirm whether the 50% batch discount and 90% cache discount stack.",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    officialPricingUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    isHostedOpenWeight: false,
    cacheAndBatchStackSummary:
      "No dedicated Batch API tier; DeepSeek offers 50% Off-Peak UTC pricing alongside automatic context caching.",
  },
  together: {
    id: "together",
    name: "Together AI (Open-Weight)",
    officialPricingUrl: "https://docs.together.ai/docs/serverless/models",
    officialModelsUrl: "https://docs.together.ai/docs/deprecations",
    isHostedOpenWeight: true,
    cacheAndBatchStackSummary:
      "No batch discount for chat models — official docs state most chat/language models bill at standard real-time serverless rates in Batch API.",
  },
};

export const MODEL_PRICING: ModelPricingEntry[] = [
  // =========================================================================
  // OpenAI (https://developers.openai.com/api/docs/pricing.md)
  // Short context: <=272K input tokens. Long context: >272K input tokens.
  // =========================================================================
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    tier: "flagship",
    contextWindowTokens: 1_050_000,
    promptCache: {
      supported: true,
      minPrefixTokens: 1024,
      writeTiers: [
        { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 10.0, multiplierOfInput: 1.25 },
        { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 20.0, multiplierOfInput: 2.5 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: 272_000,
            inputPer1MUsd: 8.0,
            outputPer1MUsd: 40.0,
            cacheReadPer1MUsd: 0.4,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 10.0, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 20.0, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 4.0,
            batchOutputPer1MUsd: 20.0,
            batchCacheReadPer1MUsd: 0.2,
          },
          {
            maxInputTokens: null,
            inputPer1MUsd: 16.0,
            outputPer1MUsd: 60.0,
            cacheReadPer1MUsd: 0.8,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 20.0, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 40.0, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 8.0,
            batchOutputPer1MUsd: 30.0,
            batchCacheReadPer1MUsd: 0.4,
          },
        ],
      },
    ],
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    tier: "mid",
    contextWindowTokens: 1_050_000,
    promptCache: {
      supported: true,
      minPrefixTokens: 1024,
      writeTiers: [
        { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 2.5, multiplierOfInput: 1.25 },
        { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 5.0, multiplierOfInput: 2.5 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: 272_000,
            inputPer1MUsd: 2.0,
            outputPer1MUsd: 10.0,
            cacheReadPer1MUsd: 0.1,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 2.5, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 5.0, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 1.0,
            batchOutputPer1MUsd: 5.0,
            batchCacheReadPer1MUsd: 0.05,
          },
          {
            maxInputTokens: null,
            inputPer1MUsd: 4.0,
            outputPer1MUsd: 15.0,
            cacheReadPer1MUsd: 0.2,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 5.0, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 10.0, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 2.0,
            batchOutputPer1MUsd: 7.5,
            batchCacheReadPer1MUsd: 0.1,
          },
        ],
      },
    ],
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    tier: "small",
    contextWindowTokens: 1_050_000,
    promptCache: {
      supported: true,
      minPrefixTokens: 1024,
      writeTiers: [
        { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 0.125, multiplierOfInput: 1.25 },
        { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 0.25, multiplierOfInput: 2.5 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: 272_000,
            inputPer1MUsd: 0.1,
            outputPer1MUsd: 0.5,
            cacheReadPer1MUsd: 0.01,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 0.125, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 0.25, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 0.05,
            batchOutputPer1MUsd: 0.25,
            batchCacheReadPer1MUsd: 0.005,
          },
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.2,
            outputPer1MUsd: 0.75,
            cacheReadPer1MUsd: 0.02,
            cacheWritePer1MUsd: [
              { ttlMinutes: 30, label: "30m TTL write", pricePer1MUsd: 0.25, multiplierOfInput: 1.25 },
              { ttlMinutes: 720, label: "12h TTL write", pricePer1MUsd: 0.5, multiplierOfInput: 2.5 },
            ],
            batchInputPer1MUsd: 0.1,
            batchOutputPer1MUsd: 0.375,
            batchCacheReadPer1MUsd: 0.01,
          },
        ],
      },
    ],
    sourceUrl: "https://developers.openai.com/api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },

  // =========================================================================
  // Anthropic (https://platform.claude.com/docs/en/about-claude/pricing)
  // Claude Opus 5.5 & Sonnet 5.5: flat across 1M context.
  // Claude Haiku 5.5: <=100,000 tokens vs >100,000 tokens.
  // =========================================================================
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    tier: "flagship",
    contextWindowTokens: 1_000_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [
        { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 5.0, multiplierOfInput: 1.25 },
        { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 8.0, multiplierOfInput: 2.0 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 4.0,
            outputPer1MUsd: 20.0,
            cacheReadPer1MUsd: 0.2,
            cacheWritePer1MUsd: [
              { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 5.0, multiplierOfInput: 1.25 },
              { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 8.0, multiplierOfInput: 2.0 },
            ],
            batchInputPer1MUsd: 2.0,
            batchOutputPer1MUsd: 10.0,
            batchCacheReadPer1MUsd: 0.1,
          },
        ],
      },
    ],
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    tier: "mid",
    contextWindowTokens: 1_000_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [
        { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 2.5, multiplierOfInput: 1.25 },
        { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 4.0, multiplierOfInput: 2.0 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 2.0,
            outputPer1MUsd: 10.0,
            cacheReadPer1MUsd: 0.1,
            cacheWritePer1MUsd: [
              { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 2.5, multiplierOfInput: 1.25 },
              { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 4.0, multiplierOfInput: 2.0 },
            ],
            batchInputPer1MUsd: 1.0,
            batchOutputPer1MUsd: 5.0,
            batchCacheReadPer1MUsd: 0.05,
          },
        ],
      },
    ],
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    tier: "small",
    contextWindowTokens: null,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [
        { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 0.125, multiplierOfInput: 1.25 },
        { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 0.2, multiplierOfInput: 2.0 },
      ],
      storagePer1MPerHourUsd: null,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: 100_000,
            inputPer1MUsd: 0.1,
            outputPer1MUsd: 0.5,
            cacheReadPer1MUsd: 0.01,
            cacheWritePer1MUsd: [
              { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 0.125, multiplierOfInput: 1.25 },
              { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 0.2, multiplierOfInput: 2.0 },
            ],
            batchInputPer1MUsd: 0.05,
            batchOutputPer1MUsd: 0.25,
            batchCacheReadPer1MUsd: 0.005,
          },
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.5,
            outputPer1MUsd: 2.5,
            cacheReadPer1MUsd: 0.05,
            cacheWritePer1MUsd: [
              { ttlMinutes: 5, label: "5m cache write", pricePer1MUsd: 0.625, multiplierOfInput: 1.25 },
              { ttlMinutes: 60, label: "1h cache write", pricePer1MUsd: 1.0, multiplierOfInput: 2.0 },
            ],
            batchInputPer1MUsd: 0.25,
            batchOutputPer1MUsd: 1.25,
            batchCacheReadPer1MUsd: 0.025,
          },
        ],
      },
    ],
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },

  // =========================================================================
  // Google (Gemini) (https://ai.google.dev/gemini-api/docs/pricing)
  // =========================================================================
  {
    id: "gemini-3.1-pro-preview",
    provider: "google",
    displayName: "Gemini 3.1 Pro Preview",
    tier: "flagship",
    contextWindowTokens: 1_048_576,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: 4.5,
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "no",
    notes: "On Batch tab, context caching price is explicitly 'Same as Standard' ($0.20 <=200k, $0.40 >200k).",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        storagePer1MPerHourUsd: 4.5,
        promptLengthTiers: [
          {
            maxInputTokens: 200_000,
            inputPer1MUsd: 2.0,
            outputPer1MUsd: 12.0,
            cacheReadPer1MUsd: 0.2,
            batchInputPer1MUsd: 1.0,
            batchOutputPer1MUsd: 6.0,
            batchCacheReadPer1MUsd: 0.2,
            batchStoragePer1MPerHourUsd: 4.5,
          },
          {
            maxInputTokens: null,
            inputPer1MUsd: 4.0,
            outputPer1MUsd: 18.0,
            cacheReadPer1MUsd: 0.4,
            batchInputPer1MUsd: 2.0,
            batchOutputPer1MUsd: 9.0,
            batchCacheReadPer1MUsd: 0.4,
            batchStoragePer1MPerHourUsd: 4.5,
          },
        ],
      },
    ],
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-3.8-flash",
    provider: "google",
    displayName: "Gemini 3.8 Flash",
    tier: "mid",
    contextWindowTokens: 1_050_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: 0.5,
      notes: "Storage is $0.50/1M/hr through 2026-12-31 and $1.00/1M/hr starting 2027-01-01.",
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: "2026-12-31",
        storagePer1MPerHourUsd: 0.5,
        notes: "Promotional pricing through December 31, 2026.",
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.75,
            outputPer1MUsd: 3.75,
            cacheReadPer1MUsd: 0.075,
            batchInputPer1MUsd: 0.375,
            batchOutputPer1MUsd: 1.875,
            batchCacheReadPer1MUsd: 0.0375,
            batchStoragePer1MPerHourUsd: 0.5,
          },
        ],
      },
      {
        effectiveFrom: "2027-01-01",
        effectiveUntil: null,
        storagePer1MPerHourUsd: 1.0,
        notes: "Standard pricing starting January 1, 2027.",
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 1.5,
            outputPer1MUsd: 7.5,
            cacheReadPer1MUsd: 0.15,
            batchInputPer1MUsd: 0.75,
            batchOutputPer1MUsd: 3.75,
            batchCacheReadPer1MUsd: 0.075,
            batchStoragePer1MPerHourUsd: 1.0,
          },
        ],
      },
    ],
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "gemini-3.1-flash-lite",
    provider: "google",
    displayName: "Gemini 3.1 Flash-Lite",
    tier: "small",
    contextWindowTokens: 1_050_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: 1.0,
      notes: "Text/image/video rates shown; audio input is $0.50/1M ($0.05 cached). Batch storage is $0.50/1M/hr.",
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "yes",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        storagePer1MPerHourUsd: 1.0,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.25,
            outputPer1MUsd: 1.5,
            cacheReadPer1MUsd: 0.025,
            batchInputPer1MUsd: 0.125,
            batchOutputPer1MUsd: 0.75,
            batchCacheReadPer1MUsd: 0.0125,
            batchStoragePer1MPerHourUsd: 0.5,
          },
        ],
      },
    ],
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    checkedAt: PRICING_CHECKED_DATE,
  },

  // =========================================================================
  // Mistral AI (https://docs.mistral.ai/models & official pricing/batch/cache docs)
  // =========================================================================
  {
    id: "mistral-large-latest",
    provider: "mistral",
    displayName: "Mistral Large 4",
    tier: "flagship",
    contextWindowTokens: null,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Cached prompt tokens billed at 10% of standard input price ($0.07/1M).",
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "unknown",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.7,
            outputPer1MUsd: 2.1,
            cacheReadPer1MUsd: 0.07,
            batchInputPer1MUsd: 0.35,
            batchOutputPer1MUsd: 1.05,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.mistral.ai/models",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "mistral-small-latest",
    provider: "mistral",
    displayName: "Mistral Small 4",
    tier: "mid",
    contextWindowTokens: null,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Mistral prompt caching doc states cached tokens are billed at 10% of standard input unless overridden ($0.015/1M).",
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "unknown",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.15,
            outputPer1MUsd: 0.6,
            cacheReadPer1MUsd: 0.015,
            batchInputPer1MUsd: 0.075,
            batchOutputPer1MUsd: 0.3,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.mistral.ai/models",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "ministral-3b-latest",
    provider: "mistral",
    displayName: "Ministral 3 (3B)",
    tier: "small",
    contextWindowTokens: null,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "10% cached input rule from official prompt-caching docs ($0.01/1M).",
    },
    batch: { status: "supported", discountFraction: 0.5 },
    cacheAndBatchStack: "unknown",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.1,
            outputPer1MUsd: 0.1,
            cacheReadPer1MUsd: 0.01,
            batchInputPer1MUsd: 0.05,
            batchOutputPer1MUsd: 0.05,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.mistral.ai/models",
    checkedAt: PRICING_CHECKED_DATE,
  },

  // =========================================================================
  // DeepSeek (https://api-docs.deepseek.com/quick_start/pricing/)
  // Only two active API models exist on DeepSeek's official pricing page.
  // =========================================================================
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek-V4 Pro (DeepSeek-V4-Pro-0813)",
    tier: "flagship",
    contextWindowTokens: 1_000_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Automatic context caching. Time-weighted default blends Peak (35/168) and Off-Peak (133/168).",
    },
    batch: {
      status: "unsupported",
      notes: "DeepSeek has no dedicated Batch API; uses Off-Peak UTC hours (50% off Peak).",
    },
    cacheAndBatchStack: "no",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        timeOfDay: {
          peakWeight: DEEPSEEK_PEAK_WEIGHT,
          offPeakWeight: DEEPSEEK_OFF_PEAK_WEIGHT,
          assumption:
            "Uniform 24/7 traffic over 168h/wk: Peak 01:00-04:00 & 06:00-10:00 UTC Mon-Fri = 35h/wk (20.83%), Off-Peak = 133h/wk (79.17%), excluding Chinese public holidays.",
          peak: { inputPer1MUsd: 1.32, outputPer1MUsd: 3.96, cacheReadPer1MUsd: 0.044 },
          offPeak: { inputPer1MUsd: 0.66, outputPer1MUsd: 1.98, cacheReadPer1MUsd: 0.022 },
        },
        promptLengthTiers: [
          {
            maxInputTokens: null,
            // Time-weighted default: 35/168 * peak + 133/168 * offPeak
            inputPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 1.32 + DEEPSEEK_OFF_PEAK_WEIGHT * 0.66).toFixed(6)),
            outputPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 3.96 + DEEPSEEK_OFF_PEAK_WEIGHT * 1.98).toFixed(6)),
            cacheReadPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 0.044 + DEEPSEEK_OFF_PEAK_WEIGHT * 0.022).toFixed(6)),
            batchInputPer1MUsd: null,
            batchOutputPer1MUsd: null,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek-V4.1 Flash (DeepSeek-V4.1-Flash-1017)",
    tier: "small",
    contextWindowTokens: 1_000_000,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Automatic context caching. Time-weighted default blends Peak (35/168) and Off-Peak (133/168).",
    },
    batch: {
      status: "unsupported",
      notes: "DeepSeek has no dedicated Batch API; uses Off-Peak UTC hours (50% off Peak).",
    },
    cacheAndBatchStack: "no",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        timeOfDay: {
          peakWeight: DEEPSEEK_PEAK_WEIGHT,
          offPeakWeight: DEEPSEEK_OFF_PEAK_WEIGHT,
          assumption:
            "Uniform 24/7 traffic over 168h/wk: Peak 01:00-04:00 & 06:00-10:00 UTC Mon-Fri = 35h/wk (20.83%), Off-Peak = 133h/wk (79.17%), excluding Chinese public holidays.",
          peak: { inputPer1MUsd: 0.3, outputPer1MUsd: 1.2, cacheReadPer1MUsd: 0.006 },
          offPeak: { inputPer1MUsd: 0.15, outputPer1MUsd: 0.6, cacheReadPer1MUsd: 0.003 },
        },
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 0.3 + DEEPSEEK_OFF_PEAK_WEIGHT * 0.15).toFixed(6)),
            outputPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 1.2 + DEEPSEEK_OFF_PEAK_WEIGHT * 0.6).toFixed(6)),
            cacheReadPer1MUsd: Number((DEEPSEEK_PEAK_WEIGHT * 0.006 + DEEPSEEK_OFF_PEAK_WEIGHT * 0.003).toFixed(6)),
            batchInputPer1MUsd: null,
            batchOutputPer1MUsd: null,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    checkedAt: PRICING_CHECKED_DATE,
  },

  // =========================================================================
  // Together AI (https://docs.together.ai/docs/serverless/models.md)
  // Current non-deprecated serverless open-weight models.
  // =========================================================================
  {
    id: "meta-models/Muse-Spark-Open-816B-A42B",
    provider: "together",
    displayName: "Muse Spark Open 816B A42B",
    tier: "flagship",
    contextWindowTokens: 1_048_576,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Automatic shared-fleet serverless prompt caching ($0.15/1M cached input).",
    },
    batch: {
      status: "unsupported",
      notes: "Together AI Batch docs state most chat/language models bill at standard real-time serverless rates.",
    },
    cacheAndBatchStack: "no",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 1.25,
            outputPer1MUsd: 4.25,
            cacheReadPer1MUsd: 0.15,
            batchInputPer1MUsd: null,
            batchOutputPer1MUsd: null,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "meta-models/Muse-Glimmer-30B",
    provider: "together",
    displayName: "Muse Glimmer 30B",
    tier: "mid",
    contextWindowTokens: 131_072,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Automatic shared-fleet serverless prompt caching ($0.04/1M cached input).",
    },
    batch: {
      status: "unsupported",
      notes: "Together AI Batch docs state most chat/language models bill at standard real-time serverless rates.",
    },
    cacheAndBatchStack: "no",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.35,
            outputPer1MUsd: 1.5,
            cacheReadPer1MUsd: 0.04,
            batchInputPer1MUsd: null,
            batchOutputPer1MUsd: null,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedAt: PRICING_CHECKED_DATE,
  },
  {
    id: "zai-org/GLM-5.3-Flash",
    provider: "together",
    displayName: "GLM-5.3 Flash",
    tier: "small",
    contextWindowTokens: 1_048_575,
    promptCache: {
      supported: true,
      minPrefixTokens: null,
      writeTiers: [],
      storagePer1MPerHourUsd: null,
      notes: "Automatic shared-fleet serverless prompt caching ($0.03/1M cached input).",
    },
    batch: {
      status: "unsupported",
      notes: "Together AI Batch docs state most chat/language models bill at standard real-time serverless rates.",
    },
    cacheAndBatchStack: "no",
    schedules: [
      {
        effectiveFrom: "2026-01-01",
        effectiveUntil: null,
        promptLengthTiers: [
          {
            maxInputTokens: null,
            inputPer1MUsd: 0.15,
            outputPer1MUsd: 0.5,
            cacheReadPer1MUsd: 0.03,
            batchInputPer1MUsd: null,
            batchOutputPer1MUsd: null,
            batchCacheReadPer1MUsd: null,
          },
        ],
      },
    ],
    sourceUrl: "https://docs.together.ai/docs/serverless/models",
    checkedAt: PRICING_CHECKED_DATE,
  },
];

export function getModelById(modelId: string): ModelPricingEntry | undefined {
  return MODEL_PRICING.find((m) => m.id === modelId);
}
