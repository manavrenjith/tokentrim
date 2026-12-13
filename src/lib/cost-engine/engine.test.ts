import { describe, expect, it } from "vitest";
import { MODEL_PRICING, getModelById } from "@/data/pricing";
import type { WorkloadLine } from "@/types/workload";
import {
  calculateWorkloadLineCost,
  calculateWorkloadReport,
  evaluateModelMonthlyCost,
} from "./index";
import { getTaskTier, meetsQualityRequirement } from "./model-tiers";

const AS_OF_DATE = "2026-12-13";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: "line-1",
    label: "Test Workload",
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
    ...overrides,
  };
}

describe("cost engine", () => {
  it("1. prevents double-counting: computes caching savings on the downgraded model, not the old frontier model", () => {
    const line = makeLine({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.6, // 1,200 tokens (>= 1,024)
      batchEligibleShare: 0,
    });

    const res = calculateWorkloadLineCost(line, AS_OF_DATE);
    // Current: (100k*2000/1M)*$8 + (100k*200/1M)*$40 = $1600 + $800 = $2400
    expect(res.currentMonthlyUsd).toBeCloseTo(2400, 6);
    expect(res.recommendedStrategy).toBe("downgrade");
    // Caching savings on the downgraded small model must be small (<$25/mo), never frontier-scale ($1,500+)
    expect(res.cachingSavingsUsd).toBeGreaterThanOrEqual(0);
    expect(res.cachingSavingsUsd).toBeLessThan(25);
  });

  it("2. enforces exact lever sum invariant and separates Meterline's 20% discount", () => {
    const line = makeLine({
      requestsPerMonth: 50_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 300,
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0.5,
    });

    const res = calculateWorkloadLineCost(line, AS_OF_DATE);
    const leverSum =
      res.modelChoiceSavingsUsd + res.cachingSavingsUsd + res.batchSavingsUsd;
    expect(leverSum).toBeCloseTo(res.currentMonthlyUsd - res.optimisedMonthlyUsd, 9);
    expect(res.meterlineSavingsUsd).toBeCloseTo(res.optimisedMonthlyUsd * 0.2, 9);
    expect(res.afterMeterlineMonthlyUsd).toBeCloseTo(
      res.optimisedMonthlyUsd * 0.8,
      9,
    );
  });

  it("3. picks prompt-length tiers accurately at exact boundaries (Claude Haiku 5.5 100k)", () => {
    const haiku = getModelById("claude-haiku-5-5")!;
    const baseLine = makeLine({
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      requestsPerMonth: 10_000,
      avgOutputTokens: 1_000,
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });

    // <= 100k: 1000M * $0.10 + 10M * $0.50 = $105.00
    const at100k = evaluateModelMonthlyCost(
      haiku,
      { ...baseLine, avgInputTokens: 100_000 },
      AS_OF_DATE,
      { useCaching: false, useBatch: false },
    );
    expect(at100k.monthlyUsd).toBeCloseTo(105.0, 6);

    // > 100k: 1000.01M * $0.50 + 10M * $2.50 = $525.005
    const over100k = evaluateModelMonthlyCost(
      haiku,
      { ...baseLine, avgInputTokens: 100_001 },
      AS_OF_DATE,
      { useCaching: false, useBatch: false },
    );
    expect(over100k.monthlyUsd).toBeCloseTo(525.005, 6);
  });

  it("4. refuses to apply caching when storage/write fees exceed read savings", () => {
    const gemPro = getModelById("gemini-3.1-pro-preview")!;
    const lowVolumeLine = makeLine({
      provider: "google",
      modelId: "gemini-3.1-pro-preview",
      requestsPerMonth: 100,
      avgInputTokens: 10_000,
      avgOutputTokens: 500,
      repeatedPrefixShare: 0.5, // 5,000 tokens (>= 4,096), storage = $16.425/mo > $2.00 input
      batchEligibleShare: 0,
    });

    const evalRes = evaluateModelMonthlyCost(gemPro, lowVolumeLine, AS_OF_DATE, {
      useCaching: true,
      useBatch: false,
    });
    expect(evalRes.cachingApplied).toBe(false);
    // Uncached: 1M * $2.00 + 0.05M * $12.00 = $2.60
    expect(evalRes.monthlyUsd).toBeCloseTo(2.6, 6);
  });

  it("5. never stacks batch and caching on the same tokens when stacking is unknown (Mistral)", () => {
    const mistralLarge = getModelById("mistral-large-latest")!;
    const line = makeLine({
      provider: "mistral",
      modelId: "mistral-large-latest",
      requestsPerMonth: 100_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "agentic",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 1.0,
    });

    // Batch-only: 200M * $0.35 + 50M * $1.05 = $70 + $52.50 = $122.50
    // Cache-only: (100M * $0.70 + 90M * $0.07 + 10M * $0.70) + 50M * $2.10 = $188.30
    // Must pick Batch-only ($122.50) and NEVER double-discount cached input to $0.035.
    const evalRes = evaluateModelMonthlyCost(mistralLarge, line, AS_OF_DATE, {
      useCaching: true,
      useBatch: true,
    });
    expect(evalRes.monthlyUsd).toBeCloseTo(122.5, 6);
    expect(evalRes.batchApplied).toBe(true);
    expect(evalRes.cachingApplied).toBe(false);
  });

  it("6. respects must_stay_frontier: 0% routing on agentic, 70% easy-share routing on classification", () => {
    const agenticLine = makeLine({
      taskType: "agentic",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });
    const agenticRes = calculateWorkloadLineCost(agenticLine, AS_OF_DATE);
    expect(agenticRes.recommendedStrategy).toBe("keep");
    expect(agenticRes.recommendedModelId).toBe("gpt-6.3-astra");

    const classLine = makeLine({
      taskType: "classification",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixShare: 0,
      batchEligibleShare: 0,
    });
    const classRes = calculateWorkloadLineCost(classLine, AS_OF_DATE);
    expect(classRes.recommendedStrategy).toBe("route");
    expect(classRes.routedEasyShare).toBe(0.7);
  });

  it("7. detects already-efficient workloads and never invents savings", () => {
    const efficientLine = makeLine({
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      requestsPerMonth: 200_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.6,
      batchEligibleShare: 1.0,
      alreadyUsesCaching: true,
      alreadyUsesBatch: true,
    });

    const res = calculateWorkloadLineCost(efficientLine, AS_OF_DATE);
    expect(res.alreadyEfficient).toBe(true);
    expect(res.totalLeverSavingsUsd).toBeCloseTo(0, 6);

    const report = calculateWorkloadReport([efficientLine], AS_OF_DATE);
    expect(report.flags.alreadyEfficient).toBe(true);
    expect(report.flags.under50Savings).toBe(true);
    expect(report.flags.over1000Savings).toBe(false);
  });

  it("8. aggregates multiple workload lines (support bot 40k/mo + batchable ticket tagger 200k/mo)", () => {
    const supportBot = makeLine({
      id: "support-bot",
      label: "Support Bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.5,
      batchEligibleShare: 0,
    });

    const ticketTagger = makeLine({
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
    });

    const report = calculateWorkloadReport([supportBot, ticketTagger], AS_OF_DATE);
    expect(report.lines).toHaveLength(2);
    // Support bot current: 120M*$8 + 16M*$40 = $960 + $640 = $1600
    // Ticket tagger current: 300M*$8 + 20M*$40 = $2400 + $800 = $3200
    expect(report.currentMonthlyUsd).toBeCloseTo(4800, 6);
    expect(report.flags.over1000Savings).toBe(true);
    expect(report.flags.alreadyEfficient).toBe(false);
    expect(report.lines[0].topOptions.length).toBeGreaterThanOrEqual(1);
    expect(
      report.modelChoiceSavingsUsd + report.cachingSavingsUsd + report.batchSavingsUsd,
    ).toBeCloseTo(report.currentMonthlyUsd - report.optimisedMonthlyUsd, 9);

    // Ticket tagger: claude-haiku-5-5 with batch + caching stacked = $6.00 + $0.81 + $1.125 + $5.00 = $12.935/mo
    const taggerRes = report.lines[1];
    expect(taggerRes.recommendedModelId).toBe("claude-haiku-5-5");
    expect(taggerRes.optimisedMonthlyUsd).toBeCloseTo(12.935, 3);
  });

  it("9. matches brute-force minimum across all eligible models", () => {
    const cases: WorkloadLine[] = [
      makeLine({
        id: "bf-1",
        taskType: "classification",
        qualityRequirement: "cheapest_that_works",
        requestsPerMonth: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 100,
        repeatedPrefixShare: 0.6,
        batchEligibleShare: 1.0,
      }),
      makeLine({
        id: "bf-2",
        taskType: "chat",
        qualityRequirement: "good_enough",
        requestsPerMonth: 40_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 400,
        repeatedPrefixShare: 0.5,
        batchEligibleShare: 0,
      }),
      makeLine({
        id: "bf-3",
        taskType: "code_generation",
        qualityRequirement: "cheapest_that_works",
        requestsPerMonth: 25_000,
        avgInputTokens: 4_000,
        avgOutputTokens: 800,
        repeatedPrefixShare: 0.5,
        batchEligibleShare: 0.2,
      }),
    ];

    for (const line of cases) {
      const res = calculateWorkloadLineCost(line, AS_OF_DATE);
      const eligible = MODEL_PRICING.filter((m) =>
        meetsQualityRequirement(getTaskTier(m.id, line.taskType), line.qualityRequirement),
      );
      let minCost = Infinity;
      for (const candidate of eligible) {
        const c = evaluateModelMonthlyCost(candidate, line, AS_OF_DATE, {
          useCaching: true,
          useBatch: true,
        }).monthlyUsd;
        if (c < minCost) minCost = c;
      }
      expect(res.optimisedMonthlyUsd).toBeCloseTo(minCost, 6);
    }
  });

  it("10. rejects caching on sparse low-volume traffic where hit rate collapses below break-even", () => {
    const haiku = getModelById("claude-haiku-5-5")!;
    // 100 requests/month (~1 every 7.3 hours) vs 5-minute TTL -> ~1% hit rate.
    // With 1.25x write price on misses, caching costs more than uncached input and must be rejected.
    const sparseLine = makeLine({
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      requestsPerMonth: 100,
      avgInputTokens: 2_000,
      avgOutputTokens: 200,
      taskType: "classification",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.6, // 1,200 tokens >= 512
      batchEligibleShare: 0,
    });

    const evalRes = evaluateModelMonthlyCost(haiku, sparseLine, AS_OF_DATE, {
      useCaching: true,
      useBatch: false,
    });
    expect(evalRes.cachingApplied).toBe(false);
    // Uncached: 0.2M * $0.10 + 0.02M * $0.50 = $0.02 + $0.01 = $0.03
    expect(evalRes.monthlyUsd).toBeCloseTo(0.03, 6);
  });
});
