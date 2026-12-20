export type ProviderId =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq';

export type ModelTier = 'flagship' | 'mid-tier' | 'smallest';

export type TaskType =
  | 'chat'
  | 'classification'
  | 'summarisation'
  | 'code'
  | 'rag'
  | 'agentic';

export type QualityRequirement =
  | 'must_stay_frontier'
  | 'good_enough'
  | 'cheapest_that_works';

/**
 * Capability rank per task type (1 = basic/smallest, 2 = solid mid-tier, 3 = frontier).
 */
export type TaskCapabilityRank = 1 | 2 | 3;

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  tier: ModelTier;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached input tokens, or null if unavailable/unverified */
  cachedInputPer1M: number | null;
  /** Batch discount fraction (e.g. 0.50 for 50% off), or 0 if not supported/unverified */
  batchDiscount: number;
  contextWindow: number;
  /** Task-specific quality tier (1 = cheapest/basic, 2 = good enough/mid, 3 = frontier) */
  taskTiers: Record<TaskType, TaskCapabilityRank>;
  sourceUrl: string;
  checkedDate: string;
  notes?: string;
}

export interface WorkloadLine {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Percentage of input tokens that are a repeated prefix (0-100) */
  repeatedPrefixPct: number;
  /** Percentage of requests eligible for 24-hour batch processing (0-100) */
  batchEligiblePct: number;
  /** Optional metadata from AI intake */
  inferredFields?: string[];
}

export interface ModelAlternative {
  model: ModelSpec;
  projectedMonthlyCost: number;
  monthlySavings: number;
  qualityTierForTask: TaskCapabilityRank;
  tradeOff: string;
}

export interface LineOptimizationResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentInputCost: number;
  currentOutputCost: number;
  currentMonthlyCost: number;
  /** Sequential, non-double-counted lever savings */
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  totalLeverSavings: number;
  optimizedMonthlyCost: number;
  /** Meterline 20% committed capacity discount applied on top of optimizedMonthlyCost */
  meterlineAdditionalSavings: number;
  meterlineFinalMonthlyCost: number;
  reason: string;
  assumptions: string[];
  topAlternatives: ModelAlternative[];
}

export interface OptimizationSummary {
  totalCurrentMonthly: number;
  totalOptimizedMonthly: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  leverBreakdown: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
  };
  totalMeterlineAdditionalSavings: number;
  totalMeterlineFinalMonthly: number;
  lines: LineOptimizationResult[];
  /** True when totalMonthlySavings < 50 */
  isAlreadyEfficient: boolean;
  /** True when totalMonthlySavings >= 1000 */
  qualifiesForMeterlineBanner: boolean;
}

export interface PublicReportData {
  publicSlug: string;
  createdAt: string;
  workloads: WorkloadLine[];
  result: OptimizationSummary;
}
