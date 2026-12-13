import { MODEL_PRICING, getModelById } from "@/data/pricing";
import {
  type ModelPricingEntry,
  type PromptLengthTier,
  resolvePricingSchedule,
  resolvePromptLengthTier,
} from "@/types/pricing";
import type { TaskType, WorkloadLine } from "@/types/workload";
import {
  ROUTING_EASY_SHARE_BY_TASK,
  getTaskTier,
  meetsQualityRequirement,
} from "./model-tiers";

export const METERLINE_DISCOUNT_FRACTION = 0.2;
export const CACHE_HIT_RATE_CEILING = 0.9;
export const DEFAULT_IMPLICIT_CACHE_TTL_MINUTES = 5;
export const HOURS_PER_MONTH = 730;
export const MINUTES_PER_MONTH = HOURS_PER_MONTH * 60;
const TOKENS_PER_MILLION = 1_000_000;

/**
 * Computes effective cache hit rate from request density against cache TTL.
 * Assumes evenly spread / Poisson arrivals over a 730-hour month, capped at 90%
 * steady-state prefix stability: hitRate = 0.90 * (1 - exp(-requests * ttl / 43,800)).
 */
export function computeEffectiveCacheHitRate(
  requestsPerMonth: number,
  ttlMinutes: number,
): number {
  if (requestsPerMonth <= 0 || ttlMinutes <= 0) return 0;
  const expectedArrivalsPerTtl = (requestsPerMonth * ttlMinutes) / MINUTES_PER_MONTH;
  return CACHE_HIT_RATE_CEILING * (1 - Math.exp(-expectedArrivalsPerTtl));
}

export interface ModelOptionSummary {
  modelId: string;
  displayName: string;
  provider: string;
  qualityTier: string;
  /** Strategy used: "keep", "downgrade", or "route" (hybrid with small model). */
  strategy: "keep" | "downgrade" | "route";
  routedSmallModelId?: string;
  routedEasyShare?: number;
  optimisedMonthlyUsd: number;
  monthlySavingsUsd: number;
  cachingApplied: boolean;
  batchApplied: boolean;
  reason: string;
}

export interface CostBreakdown {
  lineId: string;
  label: string;
  currentModelId: string;
  currentMonthlyUsd: number;
  /** Step 1: after model choice (downgrade OR routing). */
  afterModelChoiceUsd: number;
  /** Step 2: after caching on the chosen model(s). */
  afterCachingUsd: number;
  /** Step 3: after batch on the chosen model(s). */
  afterBatchUsd: number;
  optimisedMonthlyUsd: number;
  modelChoiceSavingsUsd: number;
  downgradeSavingsUsd: number;
  routingSavingsUsd: number;
  cachingSavingsUsd: number;
  batchSavingsUsd: number;
  totalLeverSavingsUsd: number;
  annualLeverSavingsUsd: number;
  /** Step 4: Meterline's flat 20% applied to what remains, shown separately. */
  meterlineSavingsUsd: number;
  afterMeterlineMonthlyUsd: number;
  recommendedStrategy: "keep" | "downgrade" | "route";
  recommendedModelId: string;
  routedSmallModelId?: string;
  routedEasyShare?: number;
  cachingApplied: boolean;
  batchApplied: boolean;
  topOptions: ModelOptionSummary[];
  reason: string;
  alreadyEfficient: boolean;
}

export interface WorkloadCostReport {
  asOfDate: string;
  lines: CostBreakdown[];
  currentMonthlyUsd: number;
  optimisedMonthlyUsd: number;
  modelChoiceSavingsUsd: number;
  downgradeSavingsUsd: number;
  routingSavingsUsd: number;
  cachingSavingsUsd: number;
  batchSavingsUsd: number;
  totalLeverSavingsUsd: number;
  annualLeverSavingsUsd: number;
  meterlineSavingsUsd: number;
  afterMeterlineMonthlyUsd: number;
  flags: {
    over1000Savings: boolean;
    under50Savings: boolean;
    alreadyEfficient: boolean;
  };
}

interface MonthlyEvalResult {
  monthlyUsd: number;
  cachingApplied: boolean;
  batchApplied: boolean;
}

function getStorageFeePer1MPerHour(
  model: ModelPricingEntry,
  tier: PromptLengthTier,
  scheduleStorage: number | null | undefined,
  isBatch: boolean,
): number {
  if (isBatch && tier.batchStoragePer1MPerHourUsd !== undefined) {
    return tier.batchStoragePer1MPerHourUsd ?? 0;
  }
  if (scheduleStorage !== undefined) {
    return scheduleStorage ?? 0;
  }
  return model.promptCache.storagePer1MPerHourUsd ?? 0;
}

/**
 * Computes monthly cost for a single model over `requests` requests/month.
 * Caching is only applied if prefix >= minPrefixTokens AND caching strictly reduces cost.
 * Batch and caching never double-count when cacheAndBatchStack !== "yes".
 */
export function evaluateModelMonthlyCost(
  model: ModelPricingEntry,
  line: WorkloadLine,
  asOfDate: string,
  options: { useCaching: boolean; useBatch: boolean; requestsOverride?: number },
): MonthlyEvalResult {
  const requests = options.requestsOverride ?? line.requestsPerMonth;
  if (requests <= 0) {
    return { monthlyUsd: 0, cachingApplied: false, batchApplied: false };
  }

  const schedule = resolvePricingSchedule(model, asOfDate);
  const tier = resolvePromptLengthTier(schedule, line.avgInputTokens);
  const inputM = (requests * line.avgInputTokens) / TOKENS_PER_MILLION;
  const outputM = (requests * line.avgOutputTokens) / TOKENS_PER_MILLION;

  const prefixTokens = Math.floor(line.avgInputTokens * line.repeatedPrefixShare);
  const minPrefix = model.promptCache.minPrefixTokens;
  // If minPrefixTokens is null (unknown), never claim caching savings.
  const cacheEligible =
    options.useCaching &&
    model.promptCache.supported &&
    tier.cacheReadPer1MUsd !== null &&
    minPrefix !== null &&
    prefixTokens > 0 &&
    prefixTokens >= minPrefix;

  const batchEligible =
    options.useBatch &&
    model.batch.status === "supported" &&
    line.batchEligibleShare > 0 &&
    tier.batchInputPer1MUsd !== null &&
    tier.batchOutputPer1MUsd !== null;

  const computeSegmentCost = (
    segRequests: number,
    isBatch: boolean,
    allowCache: boolean,
  ): { cost: number; usedCache: boolean } => {
    if (segRequests <= 0) return { cost: 0, usedCache: false };

    const segInputM = (segRequests * line.avgInputTokens) / TOKENS_PER_MILLION;
    const segOutputM = (segRequests * line.avgOutputTokens) / TOKENS_PER_MILLION;

    const inRate =
      isBatch && tier.batchInputPer1MUsd !== null
        ? tier.batchInputPer1MUsd
        : tier.inputPer1MUsd;
    const outRate =
      isBatch && tier.batchOutputPer1MUsd !== null
        ? tier.batchOutputPer1MUsd
        : tier.outputPer1MUsd;

    const uncachedCost = segInputM * inRate + segOutputM * outRate;

    if (!allowCache || tier.cacheReadPer1MUsd === null) {
      return { cost: uncachedCost, usedCache: false };
    }

    const cacheReadRate =
      isBatch && model.cacheAndBatchStack === "yes" && tier.batchCacheReadPer1MUsd !== null
        ? tier.batchCacheReadPer1MUsd
        : tier.cacheReadPer1MUsd;

    const writeTier = tier.cacheWritePer1MUsd?.[0] ?? model.promptCache.writeTiers[0];
    const ttlMinutes = writeTier?.ttlMinutes ?? DEFAULT_IMPLICIT_CACHE_TTL_MINUTES;
    const effectiveHitRate = computeEffectiveCacheHitRate(segRequests, ttlMinutes);

    const uncachedTokensPerReq = line.avgInputTokens - prefixTokens;
    const uncachedPrefixPartM = (segRequests * uncachedTokensPerReq) / TOKENS_PER_MILLION;
    const prefixTotalM = (segRequests * prefixTokens) / TOKENS_PER_MILLION;

    const hitReadsM = prefixTotalM * effectiveHitRate;
    const missReadsM = prefixTotalM * (1 - effectiveHitRate);

    const missRate = writeTier
      ? isBatch && model.cacheAndBatchStack === "yes"
        ? writeTier.pricePer1MUsd *
          (1 - (model.batch.status === "supported" ? model.batch.discountFraction : 0))
        : writeTier.pricePer1MUsd
      : inRate;

    const storageRate = getStorageFeePer1MPerHour(
      model,
      tier,
      schedule.storagePer1MPerHourUsd,
      isBatch,
    );
    const storageCost = (prefixTokens / TOKENS_PER_MILLION) * storageRate * HOURS_PER_MONTH;

    const cachedCost =
      uncachedPrefixPartM * inRate +
      hitReadsM * cacheReadRate +
      missReadsM * missRate +
      storageCost +
      segOutputM * outRate;

    // If caching costs more or breaks even, do not apply it.
    if (cachedCost >= uncachedCost) {
      return { cost: uncachedCost, usedCache: false };
    }
    return { cost: cachedCost, usedCache: true };
  };

  if (!batchEligible) {
    const res = computeSegmentCost(requests, false, cacheEligible);
    return {
      monthlyUsd: res.cost,
      cachingApplied: res.usedCache,
      batchApplied: false,
    };
  }

  const batchShare = line.batchEligibleShare;
  const syncShare = 1 - batchShare;
  const syncRes = computeSegmentCost(requests * syncShare, false, cacheEligible);

  if (model.cacheAndBatchStack === "yes") {
    const batchRes = computeSegmentCost(requests * batchShare, true, cacheEligible);
    return {
      monthlyUsd: syncRes.cost + batchRes.cost,
      cachingApplied: syncRes.usedCache || batchRes.usedCache,
      batchApplied: true,
    };
  }

  // Stacking is "no" or "unknown": never apply both discounts on the same tokens.
  const batchOnly = computeSegmentCost(requests * batchShare, true, false);
  const cacheOnly = cacheEligible
    ? computeSegmentCost(requests * batchShare, false, true)
    : batchOnly;

  if (batchOnly.cost <= cacheOnly.cost) {
    return {
      monthlyUsd: syncRes.cost + batchOnly.cost,
      cachingApplied: syncRes.usedCache,
      batchApplied: true,
    };
  }

  // Caching alone beats batch alone on the batch-eligible share
  void inputM;
  void outputM;
  return {
    monthlyUsd: syncRes.cost + cacheOnly.cost,
    cachingApplied: syncRes.usedCache || cacheOnly.usedCache,
    batchApplied: false,
  };
}

function evaluateRouteMonthlyCost(
  frontierModel: ModelPricingEntry,
  smallModel: ModelPricingEntry,
  easyShare: number,
  line: WorkloadLine,
  asOfDate: string,
  options: { useCaching: boolean; useBatch: boolean },
): MonthlyEvalResult {
  const easyReqs = line.requestsPerMonth * easyShare;
  const hardReqs = line.requestsPerMonth * (1 - easyShare);

  const hardRes = evaluateModelMonthlyCost(frontierModel, line, asOfDate, {
    ...options,
    requestsOverride: hardReqs,
  });
  const easyRes = evaluateModelMonthlyCost(smallModel, line, asOfDate, {
    ...options,
    requestsOverride: easyReqs,
  });

  return {
    monthlyUsd: hardRes.monthlyUsd + easyRes.monthlyUsd,
    cachingApplied: hardRes.cachingApplied || easyRes.cachingApplied,
    batchApplied: hardRes.batchApplied || easyRes.batchApplied,
  };
}

function buildOptionReason(
  strategy: "keep" | "downgrade" | "route",
  model: ModelPricingEntry,
  taskType: TaskType,
  cachingApplied: boolean,
  batchApplied: boolean,
  savingsUsd: number,
  routedSmallModel?: ModelPricingEntry,
  easyShare?: number,
): string {
  const levers: string[] = [];
  if (cachingApplied) levers.push("prompt caching");
  if (batchApplied) levers.push("batch pricing");
  const leverText = levers.length > 0 ? ` with ${levers.join(" and ")}` : "";

  if (strategy === "route" && routedSmallModel && easyShare !== undefined) {
    return `Keep ${model.displayName} for complex ${taskType.replace("_", " ")} requests and route ${Math.round(easyShare * 100)}% of easy traffic to ${routedSmallModel.displayName}${leverText}, saving $${savingsUsd.toFixed(2)}/mo.`;
  }
  if (strategy === "downgrade") {
    return `Switch to ${model.displayName}${leverText} while meeting your ${taskType.replace("_", " ")} quality bar, saving $${savingsUsd.toFixed(2)}/mo.`;
  }
  if (savingsUsd > 0.01) {
    return `Keep ${model.displayName} and enable ${levers.join(" and ")} to save $${savingsUsd.toFixed(2)}/mo.`;
  }
  return `Keep ${model.displayName}; your current setup is already at or near the lowest cost for this quality tier.`;
}

function selectBestRoutingTarget(
  line: WorkloadLine,
  asOfDate: string,
): ModelPricingEntry | undefined {
  const smallCandidates = MODEL_PRICING.filter(
    (m) => getTaskTier(m.id, line.taskType) === "small",
  );
  if (smallCandidates.length === 0) return undefined;

  let best = smallCandidates[0];
  let bestCost = evaluateModelMonthlyCost(best, line, asOfDate, {
    useCaching: true,
    useBatch: true,
  }).monthlyUsd;

  for (let i = 1; i < smallCandidates.length; i++) {
    const candidate = smallCandidates[i];
    const cost = evaluateModelMonthlyCost(candidate, line, asOfDate, {
      useCaching: true,
      useBatch: true,
    }).monthlyUsd;
    if (cost < bestCost) {
      best = candidate;
      bestCost = cost;
    }
  }
  return best;
}

/**
 * Pure, deterministic cost engine for a single workload line.
 * Lever order: 1) model choice (downgrade OR routing), 2) caching, 3) batch, 4) Meterline 20% separate.
 */
export function calculateWorkloadLineCost(
  line: WorkloadLine,
  asOfDate: string,
): CostBreakdown {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown modelId "${line.modelId}".`);
  }

  const currentEval = evaluateModelMonthlyCost(currentModel, line, asOfDate, {
    useCaching: line.alreadyUsesCaching ?? false,
    useBatch: line.alreadyUsesBatch ?? false,
  });
  const currentMonthlyUsd = currentEval.monthlyUsd;

  interface CandidatePlan {
    strategy: "keep" | "downgrade" | "route";
    model: ModelPricingEntry;
    routedSmallModel?: ModelPricingEntry;
    easyShare?: number;
    afterModelChoiceUsd: number;
    afterCachingUsd: number;
    afterBatchUsd: number;
    cachingApplied: boolean;
    batchApplied: boolean;
  }

  const plans: CandidatePlan[] = [];

  // Always include "keep current model"
  const keepStep1 = currentMonthlyUsd;
  const keepStep2 = evaluateModelMonthlyCost(currentModel, line, asOfDate, {
    useCaching: true,
    useBatch: line.alreadyUsesBatch ?? false,
  });
  const keepStep3 = evaluateModelMonthlyCost(currentModel, line, asOfDate, {
    useCaching: true,
    useBatch: true,
  });
  plans.push({
    strategy: "keep",
    model: currentModel,
    afterModelChoiceUsd: keepStep1,
    afterCachingUsd: keepStep2.monthlyUsd,
    afterBatchUsd: keepStep3.monthlyUsd,
    cachingApplied: keepStep3.cachingApplied,
    batchApplied: keepStep3.batchApplied,
  });

  if (line.qualityRequirement === "must_stay_frontier") {
    const easyShare = ROUTING_EASY_SHARE_BY_TASK[line.taskType];
    const smallModel = easyShare > 0 ? selectBestRoutingTarget(line, asOfDate) : undefined;

    if (smallModel && easyShare > 0) {
      const rStep1 = evaluateRouteMonthlyCost(
        currentModel,
        smallModel,
        easyShare,
        line,
        asOfDate,
        {
          useCaching: line.alreadyUsesCaching ?? false,
          useBatch: line.alreadyUsesBatch ?? false,
        },
      );
      const rStep2 = evaluateRouteMonthlyCost(
        currentModel,
        smallModel,
        easyShare,
        line,
        asOfDate,
        {
          useCaching: true,
          useBatch: line.alreadyUsesBatch ?? false,
        },
      );
      const rStep3 = evaluateRouteMonthlyCost(
        currentModel,
        smallModel,
        easyShare,
        line,
        asOfDate,
        {
          useCaching: true,
          useBatch: true,
        },
      );
      if (rStep3.monthlyUsd <= currentMonthlyUsd) {
        plans.push({
          strategy: "route",
          model: currentModel,
          routedSmallModel: smallModel,
          easyShare,
          afterModelChoiceUsd: rStep1.monthlyUsd,
          afterCachingUsd: rStep2.monthlyUsd,
          afterBatchUsd: rStep3.monthlyUsd,
          cachingApplied: rStep3.cachingApplied,
          batchApplied: rStep3.batchApplied,
        });
      }
    }
  } else {
    // good_enough or cheapest_that_works: downgrade among eligible models, no routing.
    for (const candidate of MODEL_PRICING) {
      if (candidate.id === currentModel.id) continue;
      const placement = getTaskTier(candidate.id, line.taskType);
      if (!meetsQualityRequirement(placement, line.qualityRequirement)) continue;

      const dStep1 = evaluateModelMonthlyCost(candidate, line, asOfDate, {
        useCaching: line.alreadyUsesCaching ?? false,
        useBatch: line.alreadyUsesBatch ?? false,
      });
      const dStep2 = evaluateModelMonthlyCost(candidate, line, asOfDate, {
        useCaching: true,
        useBatch: line.alreadyUsesBatch ?? false,
      });
      const dStep3 = evaluateModelMonthlyCost(candidate, line, asOfDate, {
        useCaching: true,
        useBatch: true,
      });

      // Never recommend a change that costs more than current spend.
      if (dStep3.monthlyUsd <= currentMonthlyUsd) {
        plans.push({
          strategy: "downgrade",
          model: candidate,
          afterModelChoiceUsd: dStep1.monthlyUsd,
          afterCachingUsd: dStep2.monthlyUsd,
          afterBatchUsd: dStep3.monthlyUsd,
          cachingApplied: dStep3.cachingApplied,
          batchApplied: dStep3.batchApplied,
        });
      }
    }
  }

  // Rank candidates by cost AFTER caching and batch, never by list price.
  plans.sort((a, b) => a.afterBatchUsd - b.afterBatchUsd);
  const best = plans[0];

  const modelChoiceSavingsUsd = currentMonthlyUsd - best.afterModelChoiceUsd;
  const cachingSavingsUsd = best.afterModelChoiceUsd - best.afterCachingUsd;
  const batchSavingsUsd = best.afterCachingUsd - best.afterBatchUsd;
  const optimisedMonthlyUsd = best.afterBatchUsd;
  const totalLeverSavingsUsd = currentMonthlyUsd - optimisedMonthlyUsd;
  const meterlineSavingsUsd = optimisedMonthlyUsd * METERLINE_DISCOUNT_FRACTION;
  const afterMeterlineMonthlyUsd = optimisedMonthlyUsd - meterlineSavingsUsd;

  const topOptions: ModelOptionSummary[] = plans.slice(0, 3).map((p) => {
    const savings = currentMonthlyUsd - p.afterBatchUsd;
    return {
      modelId: p.model.id,
      displayName: p.model.displayName,
      provider: p.model.provider,
      qualityTier: getTaskTier(p.model.id, line.taskType),
      strategy: p.strategy,
      routedSmallModelId: p.routedSmallModel?.id,
      routedEasyShare: p.easyShare,
      optimisedMonthlyUsd: p.afterBatchUsd,
      monthlySavingsUsd: savings,
      cachingApplied: p.cachingApplied,
      batchApplied: p.batchApplied,
      reason: buildOptionReason(
        p.strategy,
        p.model,
        line.taskType,
        p.cachingApplied,
        p.batchApplied,
        savings,
        p.routedSmallModel,
        p.easyShare,
      ),
    };
  });

  return {
    lineId: line.id,
    label: line.label,
    currentModelId: currentModel.id,
    currentMonthlyUsd,
    afterModelChoiceUsd: best.afterModelChoiceUsd,
    afterCachingUsd: best.afterCachingUsd,
    afterBatchUsd: best.afterBatchUsd,
    optimisedMonthlyUsd,
    modelChoiceSavingsUsd,
    downgradeSavingsUsd: best.strategy === "downgrade" ? modelChoiceSavingsUsd : 0,
    routingSavingsUsd: best.strategy === "route" ? modelChoiceSavingsUsd : 0,
    cachingSavingsUsd,
    batchSavingsUsd,
    totalLeverSavingsUsd,
    annualLeverSavingsUsd: totalLeverSavingsUsd * 12,
    meterlineSavingsUsd,
    afterMeterlineMonthlyUsd,
    recommendedStrategy: best.strategy,
    recommendedModelId: best.model.id,
    routedSmallModelId: best.routedSmallModel?.id,
    routedEasyShare: best.easyShare,
    cachingApplied: best.cachingApplied,
    batchApplied: best.batchApplied,
    topOptions,
    reason: topOptions[0].reason,
    alreadyEfficient: totalLeverSavingsUsd < 0.01,
  };
}

/**
 * Computes the aggregate cost breakdown across all workload lines.
 */
export function calculateWorkloadReport(
  lines: WorkloadLine[],
  asOfDate: string,
): WorkloadCostReport {
  const breakdowns = lines.map((line) => calculateWorkloadLineCost(line, asOfDate));

  const sum = (fn: (b: CostBreakdown) => number) =>
    breakdowns.reduce((acc, b) => acc + fn(b), 0);

  const currentMonthlyUsd = sum((b) => b.currentMonthlyUsd);
  const optimisedMonthlyUsd = sum((b) => b.optimisedMonthlyUsd);
  const modelChoiceSavingsUsd = sum((b) => b.modelChoiceSavingsUsd);
  const downgradeSavingsUsd = sum((b) => b.downgradeSavingsUsd);
  const routingSavingsUsd = sum((b) => b.routingSavingsUsd);
  const cachingSavingsUsd = sum((b) => b.cachingSavingsUsd);
  const batchSavingsUsd = sum((b) => b.batchSavingsUsd);
  const totalLeverSavingsUsd = currentMonthlyUsd - optimisedMonthlyUsd;
  const meterlineSavingsUsd = optimisedMonthlyUsd * METERLINE_DISCOUNT_FRACTION;
  const afterMeterlineMonthlyUsd = optimisedMonthlyUsd - meterlineSavingsUsd;

  const alreadyEfficient =
    breakdowns.length > 0 && breakdowns.every((b) => b.alreadyEfficient);

  return {
    asOfDate,
    lines: breakdowns,
    currentMonthlyUsd,
    optimisedMonthlyUsd,
    modelChoiceSavingsUsd,
    downgradeSavingsUsd,
    routingSavingsUsd,
    cachingSavingsUsd,
    batchSavingsUsd,
    totalLeverSavingsUsd,
    annualLeverSavingsUsd: totalLeverSavingsUsd * 12,
    meterlineSavingsUsd,
    afterMeterlineMonthlyUsd,
    flags: {
      over1000Savings: totalLeverSavingsUsd > 1000,
      under50Savings: totalLeverSavingsUsd < 50,
      alreadyEfficient,
    },
  };
}
