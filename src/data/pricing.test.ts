import { describe, expect, it } from "vitest";
import {
  DEEPSEEK_OFF_PEAK_WEIGHT,
  DEEPSEEK_PEAK_WEIGHT,
  MODEL_PRICING,
  PROVIDER_METADATA,
  getModelById,
} from "./pricing";
import {
  getEffectiveDiscountFraction,
  resolvePricingSchedule,
  resolvePromptLengthTier,
} from "@/types/pricing";
import { PROVIDERS } from "@/types/workload";

describe("pricing data integrity", () => {
  it("covers all six required providers", () => {
    const covered = new Set(MODEL_PRICING.map((m) => m.provider));
    for (const provider of PROVIDERS) {
      expect(covered.has(provider)).toBe(true);
      expect(PROVIDER_METADATA[provider].officialPricingUrl).toMatch(/^https:\/\//);
    }
  });

  it("has unique model IDs per provider and across the catalog", () => {
    const perProvider = new Map<string, Set<string>>();
    const globalIds = new Set<string>();

    for (const model of MODEL_PRICING) {
      expect(globalIds.has(model.id)).toBe(false);
      globalIds.add(model.id);

      const set = perProvider.get(model.provider) ?? new Set<string>();
      expect(set.has(model.id)).toBe(false);
      set.add(model.id);
      perProvider.set(model.provider, set);
    }
  });

  it("has ordered prompt-length tier thresholds with at most one unbounded tail", () => {
    for (const model of MODEL_PRICING) {
      expect(model.schedules.length).toBeGreaterThan(0);
      for (const schedule of model.schedules) {
        const tiers = schedule.promptLengthTiers;
        expect(tiers.length).toBeGreaterThan(0);

        for (let i = 0; i < tiers.length; i++) {
          const curr = tiers[i];
          expect(curr.inputPer1MUsd).toBeGreaterThan(0);
          expect(curr.outputPer1MUsd).toBeGreaterThan(0);

          if (i < tiers.length - 1) {
            expect(curr.maxInputTokens).not.toBeNull();
            const next = tiers[i + 1];
            if (next.maxInputTokens !== null) {
              expect(curr.maxInputTokens!).toBeLessThan(next.maxInputTokens);
            }
          } else {
            expect(curr.maxInputTokens).toBeNull();
          }
        }
      }
    }
  });

  it("resolves Gemini 3.8 Flash dated prices correctly on 2026-12-31 vs 2027-01-01", () => {
    const flash = getModelById("gemini-3.8-flash");
    expect(flash).toBeDefined();

    const dec31 = resolvePricingSchedule(flash!, "2026-12-31");
    const dec31Tier = resolvePromptLengthTier(dec31, 10_000);
    expect(dec31Tier.inputPer1MUsd).toBe(0.75);
    expect(dec31Tier.outputPer1MUsd).toBe(3.75);
    expect(dec31Tier.cacheReadPer1MUsd).toBe(0.075);
    expect(dec31.storagePer1MPerHourUsd).toBe(0.5);

    const jan01 = resolvePricingSchedule(flash!, "2027-01-01");
    const jan01Tier = resolvePromptLengthTier(jan01, 10_000);
    expect(jan01Tier.inputPer1MUsd).toBe(1.5);
    expect(jan01Tier.outputPer1MUsd).toBe(7.5);
    expect(jan01Tier.cacheReadPer1MUsd).toBe(0.15);
    expect(jan01.storagePer1MPerHourUsd).toBe(1.0);
  });

  it("resolves prompt-length tiers accurately across Haiku, OpenAI, and Gemini Pro", () => {
    const haiku = getModelById("claude-haiku-5-5")!;
    const haikuSched = resolvePricingSchedule(haiku, "2026-12-13");
    expect(resolvePromptLengthTier(haikuSched, 100_000).inputPer1MUsd).toBe(0.1);
    expect(resolvePromptLengthTier(haikuSched, 100_001).inputPer1MUsd).toBe(0.5);

    const astra = getModelById("gpt-6.3-astra")!;
    const astraSched = resolvePricingSchedule(astra, "2026-12-13");
    expect(resolvePromptLengthTier(astraSched, 272_000).inputPer1MUsd).toBe(8.0);
    expect(resolvePromptLengthTier(astraSched, 272_001).inputPer1MUsd).toBe(16.0);

    const gemPro = getModelById("gemini-3.1-pro-preview")!;
    const gemProSched = resolvePricingSchedule(gemPro, "2026-12-13");
    expect(resolvePromptLengthTier(gemProSched, 200_000).inputPer1MUsd).toBe(2.0);
    expect(resolvePromptLengthTier(gemProSched, 200_001).inputPer1MUsd).toBe(4.0);
  });

  it("returns zero savings for unknown or unsupported discounts and validates DeepSeek weights", () => {
    expect(
      getEffectiveDiscountFraction({ status: "unknown", reason: "not documented" }),
    ).toBe(0);
    expect(getEffectiveDiscountFraction({ status: "unsupported" })).toBe(0);
    expect(
      getEffectiveDiscountFraction({ status: "supported", discountFraction: 0.5 }),
    ).toBe(0.5);
    expect(DEEPSEEK_PEAK_WEIGHT + DEEPSEEK_OFF_PEAK_WEIGHT).toBeCloseTo(1, 10);
  });
});
