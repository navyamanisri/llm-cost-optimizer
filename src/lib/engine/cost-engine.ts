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
const CACHE_HIT_EFFICIENCY = 0.85; // 85% cache hit, 15% cache write/refresh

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

function safeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function calculateModelBaseCost(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): { inputCost: number; outputCost: number; totalCost: number } {
  const reqs = safeNonNegative(monthlyRequests);
  const inTok = safeNonNegative(avgInputTokens);
  const outTok = safeNonNegative(avgOutputTokens);

  const inputTokensM = (reqs * inTok) / 1_000_000;
  const outputTokensM = (reqs * outTok) / 1_000_000;
  const inputCost = inputTokensM * model.inputPer1M;
  const outputCost = outputTokensM * model.outputPer1M;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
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
      ? 'High-throughput open-weight inference'
      : candidate.tier === 'smallest'
        ? 'Lowest cost & fast response'
        : candidate.tier === 'mid-tier'
          ? 'Strong quality-to-cost balance'
          : 'Frontier-grade capability';
  return `${tierLabel} quality for this task. ${speedNote}.`;
}

export function optimizeWorkloadLine(line: WorkloadLine): LineOptimizationResult {
  const currentModel = getModelById(line.modelId) ?? MODELS[0];
  const reqs = safeNonNegative(line.monthlyRequests);
  const inTok = safeNonNegative(line.avgInputTokens);
  const outTok = safeNonNegative(line.avgOutputTokens);

  const baseCurrent = calculateModelBaseCost(currentModel, reqs, inTok, outTok);
  const requiredRank = getRequiredRank(line.qualityRequirement);

  // Eligible models meeting the task-specific quality threshold
  const eligibleModels = MODELS.filter(
    (m) => m.taskTiers[line.taskType] >= requiredRank
  ).map((m) => ({
    model: m,
    cost: calculateModelBaseCost(m, reqs, inTok, outTok),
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
  const recommendedBaseCost = recBase.totalCost;

  const unavailableLevers: string[] = [];
  const assumptions: string[] = [
    'Sequential waterfall: Downgrade -> Prompt Caching -> Batch Pricing -> Smart Routing -> Meterline 20% (prevents double-counting).',
  ];

  // Step 2: Prompt Caching (applied ONLY to recommendedModel's input tokens, including cache-write cost)
  const prefixFraction = clampPct(line.repeatedPrefixPct) / 100;
  let cachingSavings = 0;
  let remainingInputAfterCache = recBase.inputCost;

  if (prefixFraction === 0) {
    unavailableLevers.push('Prompt caching: 0% repeated prefix specified.');
  } else if (
    recommendedModel.cachedInputPer1M === null ||
    recommendedModel.cachedInputPer1M >= recommendedModel.inputPer1M
  ) {
    unavailableLevers.push(
      `Prompt caching: ${recommendedModel.name} has no verified cached-input rate in our catalog.`
    );
  } else if (recBase.inputCost > 0) {
    const inputTokensM = (reqs * inTok) / 1_000_000;
    const uncachedInputCost = recBase.inputCost * (1 - prefixFraction);
    const cacheReadCost =
      inputTokensM *
      prefixFraction *
      CACHE_HIT_EFFICIENCY *
      recommendedModel.cachedInputPer1M;
    const cacheWriteRate =
      recommendedModel.cacheWritePer1M ?? recommendedModel.inputPer1M;
    const cacheWriteCost =
      inputTokensM *
      prefixFraction *
      (1 - CACHE_HIT_EFFICIENCY) *
      cacheWriteRate;

    const totalInputAfterCache =
      uncachedInputCost + cacheReadCost + cacheWriteCost;
    cachingSavings = Math.max(0, recBase.inputCost - totalInputAfterCache);
    remainingInputAfterCache = Math.max(0, recBase.inputCost - cachingSavings);

    assumptions.push(
      `Prompt caching assumes ${Math.round(CACHE_HIT_EFFICIENCY * 100)}% cache hits at $${recommendedModel.cachedInputPer1M}/MTok and ${Math.round((1 - CACHE_HIT_EFFICIENCY) * 100)}% cache writes at $${cacheWriteRate}/MTok.`
    );
  }

  // Step 3: Batch Pricing (applied to eligible share of post-downgrade, post-cache cost)
  const batchFraction = clampPct(line.batchEligiblePct) / 100;
  const costAfterCache = remainingInputAfterCache + recBase.outputCost;
  let batchSavings = 0;

  if (batchFraction === 0) {
    unavailableLevers.push('Batch pricing: 0% batch-eligible traffic specified.');
  } else if (recommendedModel.batchDiscount <= 0) {
    unavailableLevers.push(
      `Batch pricing: ${recommendedModel.name} has no verified Batch API discount.`
    );
  } else if (costAfterCache > 0) {
    batchSavings =
      costAfterCache * batchFraction * recommendedModel.batchDiscount;
    assumptions.push(
      `Batch pricing applies ${Math.round(recommendedModel.batchDiscount * 100)}% off to ${Math.round(batchFraction * 100)}% of post-cache spend.`
    );
  }

  // Step 4: Smart Routing (only routes to models that ALSO meet requiredRank)
  const routingSplit = getRoutingSplit(line.qualityRequirement);
  let routingSavings = 0;
  const nonBatchedCostAfterCache = costAfterCache * (1 - batchFraction);

  if (routingSplit === 0) {
    unavailableLevers.push(
      'Smart routing: disabled because quality requirement is "Must stay frontier".'
    );
  } else if (nonBatchedCostAfterCache > 0) {
    const cheapestQualitySafe = eligibleModels[0];
    if (
      cheapestQualitySafe &&
      cheapestQualitySafe.model.id !== recommendedModel.id &&
      cheapestQualitySafe.cost.totalCost < recBase.totalCost &&
      recBase.totalCost > 0
    ) {
      const relativeReduction =
        1 - cheapestQualitySafe.cost.totalCost / recBase.totalCost;
      routingSavings =
        nonBatchedCostAfterCache * routingSplit * relativeReduction;
      assumptions.push(
        `Smart routing sends ${Math.round(routingSplit * 100)}% of real-time traffic to ${cheapestQualitySafe.model.name} (meets quality threshold).`
      );
    } else {
      unavailableLevers.push(
        `Smart routing: ${recommendedModel.name} is already the lowest-cost model meeting your quality threshold.`
      );
    }
  }

  const totalLeverSavings = Math.min(
    baseCurrent.totalCost,
    downgradeSavings + cachingSavings + batchSavings + routingSavings
  );
  const optimizedMonthlyCost = Math.max(
    0,
    baseCurrent.totalCost - totalLeverSavings
  );

  // Step 5: Meterline 20% committed capacity (assumed commercial offer, shown separately)
  const meterlineAdditionalSavings =
    optimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT;
  const meterlineFinalMonthlyCost = Math.max(
    0,
    optimizedMonthlyCost - meterlineAdditionalSavings
  );

  // Top 3 alternatives (base cost before caching/batch/routing)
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

  const taskLabel = TASK_TYPE_LABELS[line.taskType].toLowerCase();
  let reason = '';
  if (recommendedModel.id !== currentModel.id) {
    reason = `Switch ${taskLabel} from ${currentModel.name} to ${recommendedModel.name} (base cost $${recommendedBaseCost.toFixed(2)}/mo) to meet your quality requirement at a lower per-token rate`;
    if (cachingSavings > 0 || batchSavings > 0) {
      reason += `, then apply caching/batching to reach $${optimizedMonthlyCost.toFixed(2)}/mo.`;
    } else {
      reason += '.';
    }
  } else if (totalLeverSavings > 0) {
    reason = `Keep ${currentModel.name} for ${taskLabel} and capture $${totalLeverSavings.toFixed(2)}/mo via caching and batching.`;
  } else {
    reason = `${currentModel.name} is already the most cost-effective choice for your ${taskLabel} quality requirement.`;
  }

  return {
    lineId: line.id,
    label: line.label || `${currentModel.name} (${taskLabel})`,
    currentModel,
    recommendedModel,
    currentInputCost: baseCurrent.inputCost,
    currentOutputCost: baseCurrent.outputCost,
    currentMonthlyCost: baseCurrent.totalCost,
    recommendedBaseCost,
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
    unavailableLevers,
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
