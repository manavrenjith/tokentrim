import { describe, expect, it } from "vitest";
import { MODEL_PRICING, PROVIDER_METADATA } from "./pricing";
import { PROVIDERS } from "@/types/workload";

describe("pricing data integrity", () => {
  it("covers all six required providers", () => {
    const covered = new Set(MODEL_PRICING.map((m) => m.provider));
    for (const provider of PROVIDERS) {
      expect(covered.has(provider)).toBe(true);
      expect(PROVIDER_METADATA[provider].officialPricingUrl).toMatch(/^https:\/\//);
    }
  });

  it("includes a valid sourceUrl and checkedAt date for every model", () => {
    for (const model of MODEL_PRICING) {
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(model.inputPer1MUsd).toBeGreaterThan(0);
      expect(model.outputPer1MUsd).toBeGreaterThan(0);
    }
  });
});
