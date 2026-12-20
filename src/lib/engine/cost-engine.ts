import { MODELS, TASK_TYPE_LABELS, getModelById } from '@/data/models';
import {
  LineOptimizationResult,
  ModelAlternative,
  ModelSpec,
  OptimizationSummary,
  QualityRequirement,
  TaskCapabilityRank,
  WorkloadLine,
} from '@/lib/types';

const METERLINE_COMMITTED_DISCOUNT = 0.2;
const CACHE_HIT_EFFICIENCY = 0.85; // Conservative 85% hit rate accounting for TTL & cache writes

export function getRequiredRank(req: QualityRequirement): TaskCapabilityRank {
  switch (req) {
    case 'must_stay_frontier':
      return 3;
    case 'good_enough':
      return 2;
    case 'cheapest_that_works':
      return 1;
  }
}

export function calculateModelBaseCost(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): { inputCost: number; outputCost: number; totalCost: number } {
  const inputTokensM = (monthlyRequests * avgInputTokens) / 1_000_000;
  const outputTokensM = (monthlyRequests * avgOutputTokens) / 1_000_000;
  const inputCost = inputTokensM * model.inputPer1M;
  const outputCost = outputTokensM * model.outputPer1M;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

function getRoutingSplit(req: QualityRequirement): number {
  switch (req) {
    case 'must_stay_frontier':
      return 0;
    case 'good_enough':
      return 0.3;
    case 'cheapest_that_works':
      return 0.5;
  }
}

function buildTradeOffNote(
  candidate: ModelSpec,
  current: ModelSpec,
  rank: TaskCapabilityRank
): string {
  const tierLabel =
    rank === 3 ? 'Frontier' : rank === 2 ? 'Mid-tier' : 'Economy';
  if (candidate.id === current.id) {
    return `${tierLabel} quality — your current baseline model.`;
  }
  const speedNote =
    candidate.provider === 'groq'
      ? 'Ultra-low latency open-weight inference'
      : candidate.tier === 'smallest'
        ? 'Lowest cost & fast response'
        : candidate.tier === 'mid-tier'
          ? 'Strong quality-to-cost balance'
          : 'Frontier-grade capability';
  return `${tierLabel} quality for this task. ${speedNote}.`;
}

export function optimizeWorkloadLine(line: WorkloadLine): LineOptimizationResult {
  const currentModel = getModelById(line.modelId) ?? MODELS[0];
  const baseCurrent = calculateModelBaseCost(
    currentModel,
    line.monthlyRequests,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  const requiredRank = getRequiredRank(line.qualityRequirement);

  // Eligible models meeting the task-specific quality threshold
  const eligibleModels = MODELS.filter(
    (m) => m.taskTiers[line.taskType] >= requiredRank
  ).map((m) => ({
    model: m,
    cost: calculateModelBaseCost(
      m,
      line.monthlyRequests,
      line.avgInputTokens,
      line.avgOutputTokens
    ),
  }));

  eligibleModels.sort((a, b) => a.cost.totalCost - b.cost.totalCost);

  // Step 1: Model Downgrade
  const cheapestEligible = eligibleModels[0];
  let recommendedModel = currentModel;
  let recBase = baseCurrent;

  if (
    cheapestEligible &&
    cheapestEligible.cost.totalCost < baseCurrent.totalCost
  ) {
    recommendedModel = cheapestEligible.model;
    recBase = cheapestEligible.cost;
  }

  const downgradeSavings = Math.max(
    0,
    baseCurrent.totalCost - recBase.totalCost
  );

  // Remaining costs on the recommended model (prevents double-counting!)
  let remainingInputAfterCache = recBase.inputCost;
  const remainingOutputBase = recBase.outputCost;

  // Step 2: Prompt Caching (applied ONLY to recommendedModel's input cost)
  const prefixFraction = clampPct(line.repeatedPrefixPct) / 100;
  let cachingSavings = 0;
  if (
    prefixFraction > 0 &&
    recommendedModel.cachedInputPer1M !== null &&
    recommendedModel.cachedInputPer1M < recommendedModel.inputPer1M
  ) {
    const discountRatio =
      1 - recommendedModel.cachedInputPer1M / recommendedModel.inputPer1M;
    cachingSavings =
      recBase.inputCost *
      prefixFraction *
      CACHE_HIT_EFFICIENCY *
      discountRatio;
    remainingInputAfterCache = Math.max(0, recBase.inputCost - cachingSavings);
  }

  // Step 3: Batch Pricing (applied to eligible share of post-downgrade, post-cache cost)
  const batchFraction = clampPct(line.batchEligiblePct) / 100;
  const costAfterCache = remainingInputAfterCache + remainingOutputBase;
  let batchSavings = 0;
  if (batchFraction > 0 && recommendedModel.batchDiscount > 0) {
    batchSavings =
      costAfterCache * batchFraction * recommendedModel.batchDiscount;
  }

  // Step 4: Routing (applied ONLY to non-batched traffic when not already on cheapest small model)
  const routingSplit = getRoutingSplit(line.qualityRequirement);
  let routingSavings = 0;
  const nonBatchedCostAfterCache = costAfterCache * (1 - batchFraction);

  if (routingSplit > 0 && nonBatchedCostAfterCache > 0) {
    const smallestModels = MODELS.filter(
      (m) => m.taskTiers[line.taskType] >= 1
    ).sort(
      (a, b) =>
        calculateModelBaseCost(
          a,
          line.monthlyRequests,
          line.avgInputTokens,
          line.avgOutputTokens
        ).totalCost -
        calculateModelBaseCost(
          b,
          line.monthlyRequests,
          line.avgInputTokens,
          line.avgOutputTokens
        ).totalCost
    );
    const smallModel = smallestModels[0];
    if (smallModel && smallModel.id !== recommendedModel.id) {
      const smallCost = calculateModelBaseCost(
        smallModel,
        line.monthlyRequests,
        line.avgInputTokens,
        line.avgOutputTokens
      ).totalCost;
      if (smallCost < recBase.totalCost && recBase.totalCost > 0) {
        const relativeReduction = 1 - smallCost / recBase.totalCost;
        routingSavings =
          nonBatchedCostAfterCache * routingSplit * relativeReduction;
      }
    }
  }

  const totalLeverSavings =
    downgradeSavings + cachingSavings + batchSavings + routingSavings;
  const optimizedMonthlyCost = Math.max(
    0,
    baseCurrent.totalCost - totalLeverSavings
  );

  // Step 5: Meterline 20% committed capacity (shown separately)
  const meterlineAdditionalSavings =
    optimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT;
  const meterlineFinalMonthlyCost = Math.max(
    0,
    optimizedMonthlyCost - meterlineAdditionalSavings
  );

  // Top 3 alternatives
  const topAlternatives: ModelAlternative[] = eligibleModels
    .slice(0, 3)
    .map((entry) => ({
      model: entry.model,
      projectedMonthlyCost: entry.cost.totalCost,
      monthlySavings: Math.max(0, baseCurrent.totalCost - entry.cost.totalCost),
      qualityTierForTask: entry.model.taskTiers[line.taskType],
      tradeOff: buildTradeOffNote(
        entry.model,
        currentModel,
        entry.model.taskTiers[line.taskType]
      ),
    }));

  // One-sentence human-readable reason
  const taskLabel = TASK_TYPE_LABELS[line.taskType].toLowerCase();
  let reason = '';
  if (recommendedModel.id !== currentModel.id) {
    reason = `Switch ${taskLabel} from ${currentModel.name} to ${recommendedModel.name} to meet your quality requirement at a lower per-token rate`;
    if (cachingSavings > 0 || batchSavings > 0) {
      reason += ', combined with prompt caching and batch discounts on remaining traffic.';
    } else {
      reason += '.';
    }
  } else if (totalLeverSavings > 0) {
    reason = `Keep ${currentModel.name} for ${taskLabel} and capture savings via caching, batching, or routing.`;
  } else {
    reason = `${currentModel.name} is already the most cost-effective choice for your ${taskLabel} quality requirement.`;
  }

  const assumptions: string[] = [
    `Levers applied sequentially: Downgrade -> Prompt Caching (${Math.round(CACHE_HIT_EFFICIENCY * 100)}% hit efficiency) -> Batch -> Routing -> Meterline 20%.`,
  ];
  if (routingSavings > 0) {
    assumptions.push(
      `Routing assumes ${Math.round(routingSplit * 100)}% of real-time requests are simple enough for a small model.`
    );
  }
  if (
    prefixFraction > 0 &&
    recommendedModel.cachedInputPer1M === null
  ) {
    assumptions.push(
      `Prompt caching not applied: ${recommendedModel.name} has no verified cached-input rate in our catalog.`
    );
  }

  return {
    lineId: line.id,
    label: line.label || `${currentModel.name} (${taskLabel})`,
    currentModel,
    recommendedModel,
    currentInputCost: baseCurrent.inputCost,
    currentOutputCost: baseCurrent.outputCost,
    currentMonthlyCost: baseCurrent.totalCost,
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    totalLeverSavings,
    optimizedMonthlyCost,
    meterlineAdditionalSavings,
    meterlineFinalMonthlyCost,
    reason,
    assumptions,
    topAlternatives,
  };
}

export function optimizeWorkloads(
  workloads: WorkloadLine[]
): OptimizationSummary {
  const lines = workloads.map(optimizeWorkloadLine);

  const totalCurrentMonthly = lines.reduce(
    (sum, l) => sum + l.currentMonthlyCost,
    0
  );
  const totalOptimizedMonthly = lines.reduce(
    (sum, l) => sum + l.optimizedMonthlyCost,
    0
  );
  const totalMonthlySavings = Math.max(
    0,
    totalCurrentMonthly - totalOptimizedMonthly
  );
  const totalAnnualSavings = totalMonthlySavings * 12;
  const savingsPercentage =
    totalCurrentMonthly > 0
      ? (totalMonthlySavings / totalCurrentMonthly) * 100
      : 0;

  const leverBreakdown = {
    downgrade: lines.reduce((sum, l) => sum + l.downgradeSavings, 0),
    caching: lines.reduce((sum, l) => sum + l.cachingSavings, 0),
    batch: lines.reduce((sum, l) => sum + l.batchSavings, 0),
    routing: lines.reduce((sum, l) => sum + l.routingSavings, 0),
  };

  const totalMeterlineAdditionalSavings = lines.reduce(
    (sum, l) => sum + l.meterlineAdditionalSavings,
    0
  );
  const totalMeterlineFinalMonthly = lines.reduce(
    (sum, l) => sum + l.meterlineFinalMonthlyCost,
    0
  );

  return {
    totalCurrentMonthly,
    totalOptimizedMonthly,
    totalMonthlySavings,
    totalAnnualSavings,
    savingsPercentage,
    leverBreakdown,
    totalMeterlineAdditionalSavings,
    totalMeterlineFinalMonthly,
    lines,
    isAlreadyEfficient: totalMonthlySavings < 50,
    qualifiesForMeterlineBanner: totalMonthlySavings >= 1000,
  };
}
