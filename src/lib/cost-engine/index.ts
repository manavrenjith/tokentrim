import type { WorkloadLine } from "@/types/workload";

export interface CostBreakdown {
  lineId: string;
  currentMonthlyUsd: number;
  /** Applied in strict order: 1) model choice (downgrade OR routing), 2) caching, 3) batch. */
  afterModelChoiceUsd: number;
  afterCachingUsd: number;
  afterBatchUsd: number;
  /** Meterline's flat 20% committed-capacity discount shown separately. */
  meterlineDiscountUsd: number;
  finalMonthlyUsd: number;
  annualSavingsUsd: number;
}

/**
 * Pure, deterministic cost engine entrypoint.
 * TODO(Day 2): Implement full lever math (downgrade OR routing, caching on chosen model,
 * batch respecting cacheAndBatchStack, and Meterline 20% committed-capacity discount).
 */
export function calculateWorkloadLineCost(line: WorkloadLine): CostBreakdown {
  void line;
  throw new Error("TODO: Implement calculateWorkloadLineCost");
}
