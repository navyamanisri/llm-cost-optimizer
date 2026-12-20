import { describe, expect, it } from 'vitest';
import { MODELS, getModelById } from '@/data/models';
import {
  calculateModelBaseCost,
  optimizeWorkloadLine,
  optimizeWorkloads,
} from '@/lib/engine/cost-engine';
import { WorkloadLine } from '@/lib/types';

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: 'test-1',
    label: 'Support Bot',
    provider: 'openai',
    modelId: 'gpt-4o',
    monthlyRequests: 100_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 250,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe('Deterministic Cost Engine', () => {
  it('1. calculates exact baseline monthly input and output costs from published rates', () => {
    const gpt4o = getModelById('gpt-4o')!;
    const cost = calculateModelBaseCost(gpt4o, 100_000, 1_000, 250);
    expect(cost.inputCost).toBeCloseTo(250, 5);
    expect(cost.outputCost).toBeCloseTo(250, 5);
    expect(cost.totalCost).toBeCloseTo(500, 5);
  });

  it('2. recommends cheapest eligible model meeting task-specific quality requirement', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        modelId: 'gpt-6.3-astra', // $8 in / $40 out
        qualityRequirement: 'good_enough',
        taskType: 'classification',
      })
    );
    expect(res.recommendedModel.id).not.toBe('gpt-6.3-astra');
    expect(res.downgradeSavings).toBeGreaterThan(0);
    expect(
      res.recommendedModel.taskTiers.classification
    ).toBeGreaterThanOrEqual(2);
  });

  it('3. enforces must_stay_frontier (rank 3) and never routes below quality threshold', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        modelId: 'claude-opus-5-5',
        taskType: 'agentic',
        qualityRequirement: 'must_stay_frontier',
      })
    );
    expect(res.recommendedModel.taskTiers.agentic).toBe(3);
    expect(res.routingSavings).toBe(0);
  });

  it('4. models prompt caching with verified cache-read and cache-write pricing', () => {
    // claude-haiku-5-5: input $0.10, cached read $0.01, cache write $0.125
    const withCache = optimizeWorkloadLine(
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-haiku-5-5',
        taskType: 'code',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 80,
      })
    );
    expect(withCache.cachingSavings).toBeGreaterThan(0);
    // Verify cache-write cost reduces savings compared to naive 100% cache-hit math
    const naiveMax =
      withCache.recommendedModel.inputPer1M *
      100 *
      0.8 *
      (1 - 0.01 / 0.1);
    expect(withCache.cachingSavings).toBeLessThan(naiveMax);
  });

  it('5. applies batch pricing only when provider supports it and excludes unsupported providers', () => {
    const geminiBatch = optimizeWorkloadLine(
      makeLine({
        provider: 'google',
        modelId: 'gemini-2.5-pro',
        taskType: 'agentic',
        qualityRequirement: 'must_stay_frontier',
        batchEligiblePct: 50,
      })
    );
    expect(geminiBatch.recommendedModel.id).toBe('gemini-2.5-pro');
    expect(geminiBatch.batchSavings).toBeGreaterThan(0);

    // DeepSeek has batchDiscount = 0
    const deepseekNoBatch = optimizeWorkloadLine(
      makeLine({
        provider: 'deepseek',
        modelId: 'deepseek-v4-pro',
        taskType: 'code',
        qualityRequirement: 'must_stay_frontier',
        batchEligiblePct: 100,
      })
    );
    expect(deepseekNoBatch.batchSavings).toBe(0);
  });

  it('6. reconciles base alternative cost vs final optimized cost (explains $35 vs $25.26 style gap)', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6.3-astra',
        monthlyRequests: 100_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 60,
        batchEligiblePct: 40,
      })
    );

    // Top alternative shows base model cost BEFORE caching/batch/routing
    expect(res.topAlternatives[0].projectedMonthlyCost).toBeCloseTo(
      res.recommendedBaseCost,
      6
    );
    // Final optimized cost is recommendedBaseCost minus caching, batch, routing
    expect(res.optimizedMonthlyCost).toBeCloseTo(
      res.recommendedBaseCost -
        res.cachingSavings -
        res.batchSavings -
        res.routingSavings,
      6
    );
    // Full waterfall reconciliation
    expect(
      res.downgradeSavings +
        res.cachingSavings +
        res.batchSavings +
        res.routingSavings +
        res.optimizedMonthlyCost
    ).toBeCloseTo(res.currentMonthlyCost, 6);
  });

  it('7. handles zero-volume, negative inputs, and out-of-range percentages safely', () => {
    const zero = optimizeWorkloadLine(
      makeLine({
        monthlyRequests: 0,
        avgInputTokens: -100,
        avgOutputTokens: Number.NaN,
        repeatedPrefixPct: 250,
        batchEligiblePct: -20,
      })
    );
    expect(zero.currentMonthlyCost).toBe(0);
    expect(zero.optimizedMonthlyCost).toBe(0);
    expect(zero.totalLeverSavings).toBe(0);
    expect(Number.isFinite(zero.meterlineFinalMonthlyCost)).toBe(true);
  });

  it('8. aggregates multiple workloads and separates Meterline 20% offer from list-price savings', () => {
    const summary = optimizeWorkloads([
      makeLine({
        id: 'w1',
        modelId: 'gpt-6.3-astra',
        monthlyRequests: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 400,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
      }),
      makeLine({
        id: 'w2',
        modelId: 'claude-opus-5-5',
        monthlyRequests: 150_000,
        avgInputTokens: 800,
        avgOutputTokens: 200,
        taskType: 'classification',
        qualityRequirement: 'cheapest_that_works',
      }),
    ]);

    expect(summary.lines).toHaveLength(2);
    expect(summary.totalMonthlySavings).toBeCloseTo(
      summary.leverBreakdown.downgrade +
        summary.leverBreakdown.caching +
        summary.leverBreakdown.batch +
        summary.leverBreakdown.routing,
      5
    );
    expect(summary.qualifiesForMeterlineBanner).toBe(true);
    expect(summary.totalMeterlineAdditionalSavings).toBeCloseTo(
      summary.totalOptimizedMonthly * 0.2,
      5
    );
    expect(summary.totalMeterlineFinalMonthly).toBeCloseTo(
      summary.totalOptimizedMonthly * 0.8,
      5
    );
  });

  it('9. distinguishes negligible (<$1), low ($1-$50), and meaningful (>=$50) savings tiers honestly', () => {
    const negligible = optimizeWorkloads([
      makeLine({
        provider: 'groq',
        modelId: 'openai/gpt-oss-20b',
        monthlyRequests: 10_000,
        avgInputTokens: 200,
        avgOutputTokens: 50,
        taskType: 'classification',
        qualityRequirement: 'cheapest_that_works',
      }),
    ]);
    expect(negligible.savingsTier).toBe('negligible');
    expect(negligible.isAlreadyEfficient).toBe(true);
    expect(negligible.qualifiesForMeterlineBanner).toBe(false);

    // Positive savings between $1 and $50/mo (e.g. ~$24/mo) must be 'low', NOT 'negligible'
    const lowSavings = optimizeWorkloads([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 150,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
      }),
    ]);
    expect(lowSavings.totalMonthlySavings).toBeGreaterThanOrEqual(1);
    expect(lowSavings.totalMonthlySavings).toBeLessThan(50);
    expect(lowSavings.savingsTier).toBe('low');
    expect(lowSavings.isAlreadyEfficient).toBe(false);
  });

  it('10. validates catalog integrity: all 6 providers have flagship, mid-tier, smallest, and official URLs', () => {
    const providers = [
      'openai',
      'anthropic',
      'google',
      'mistral',
      'deepseek',
      'groq',
    ] as const;

    for (const p of providers) {
      const pModels = MODELS.filter((m) => m.provider === p);
      expect(pModels.some((m) => m.tier === 'flagship')).toBe(true);
      expect(pModels.some((m) => m.tier === 'mid-tier')).toBe(true);
      expect(pModels.some((m) => m.tier === 'smallest')).toBe(true);
    }

    for (const m of MODELS) {
      expect(m.inputPer1M).toBeGreaterThan(0);
      expect(m.outputPer1M).toBeGreaterThan(0);
      expect(m.sourceUrl).toMatch(/^https:\/\//);
      expect(m.checkedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('11. verifies GPT-6 Luna caching (cache-read $0.01, cache-write $0.125, 1,024-token min) and exact reconciliation', () => {
    // Workload with >= 1,024 repeated prefix tokens (2000 * 60% = 1200 tokens)
    const eligible = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 40_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 350,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 60,
        batchEligiblePct: 0,
      })
    );
    expect(eligible.recommendedModel.id).toBe('gpt-6-luna');
    expect(eligible.recommendedModel.cacheWritePer1M).toBe(0.125);
    expect(eligible.cachingSavings).toBeGreaterThan(0);
    expect(
      eligible.downgradeSavings +
        eligible.cachingSavings +
        eligible.batchSavings +
        eligible.routingSavings +
        eligible.optimizedMonthlyCost
    ).toBeCloseTo(eligible.currentMonthlyCost, 6);

    // Workload with < 1,024 repeated prefix tokens (1200 * 40% = 480 tokens)
    const belowMinPrefix = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 50_000,
        avgInputTokens: 1_200,
        avgOutputTokens: 350,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 40,
        batchEligiblePct: 0,
      })
    );
    expect(belowMinPrefix.recommendedModel.id).toBe('gpt-6-luna');
    expect(belowMinPrefix.cachingSavings).toBe(0);
    expect(
      belowMinPrefix.unavailableLevers.some((u) => u.includes('1,024-token'))
    ).toBe(true);
  });

  it('12. enforces $0 OpenAI caching when 100M input has 1,000 in/req * 50% = 500 prefix tokens (< 1,024 min)', () => {
    // 100,000 req * 1,000 input tokens = 100M input tokens; 50% prefix = 500 tokens/req (< 1,024)
    const ineligible = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 100,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 50,
        batchEligiblePct: 0,
      })
    );

    expect(ineligible.currentInputCost).toBeCloseTo(10.0, 6);
    expect(ineligible.currentOutputCost).toBeCloseTo(5.0, 6);
    expect(ineligible.currentMonthlyCost).toBeCloseTo(15.0, 6);
    expect(ineligible.cachingSavings).toBe(0);
    expect(ineligible.cachingBreakdown).toBeUndefined();
    expect(ineligible.optimizedMonthlyCost).toBeCloseTo(15.0, 6);
    expect(
      ineligible.unavailableLevers.some((u) => u.includes('1,024-token'))
    ).toBe(true);
  });

  it('13. reconciles eligible 100M input GPT-6 Luna (>=1,024 prefix tokens), conservative OpenAI batch separation, and Anthropic stacking', () => {
    // 40,000 req * 2,500 input tokens = 100M input tokens; 50% prefix = 1,250 tokens/req (>= 1,024)
    const lunaEligible = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        monthlyRequests: 40_000,
        avgInputTokens: 2_500,
        avgOutputTokens: 100,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 50,
        batchEligiblePct: 0,
      })
    );

    // 100M input @ $0.10 = $10.00; 4M output @ $0.50 = $2.00; total current = $12.00
    expect(lunaEligible.currentInputCost).toBeCloseTo(10.0, 6);
    expect(lunaEligible.currentOutputCost).toBeCloseTo(2.0, 6);
    expect(lunaEligible.currentMonthlyCost).toBeCloseTo(12.0, 6);

    // Caching breakdown: 50M uncached ($5.00) + 42.5M read ($0.425) + 7.5M write ($0.9375) = $6.3625
    expect(lunaEligible.cachingBreakdown).toBeDefined();
    expect(lunaEligible.cachingBreakdown!.uncachedInputCost).toBeCloseTo(5.0, 6);
    expect(lunaEligible.cachingBreakdown!.cacheReadCost).toBeCloseTo(0.425, 6);
    expect(lunaEligible.cachingBreakdown!.cacheWriteCost).toBeCloseTo(0.9375, 6);
    expect(lunaEligible.cachingBreakdown!.cacheWritePremium).toBeCloseTo(0.1875, 6);
    expect(lunaEligible.cachingBreakdown!.totalInputAfterCache).toBeCloseTo(6.3625, 6);
    expect(lunaEligible.cachingSavings).toBeCloseTo(3.6375, 6);
    expect(lunaEligible.optimizedMonthlyCost).toBeCloseTo(8.3625, 6);

    // Conservative non-stacking OpenAI Batch (40% batch -> caching on 60% real-time traffic)
    const openAiBatch = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        monthlyRequests: 40_000,
        avgInputTokens: 2_500,
        avgOutputTokens: 100,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 50,
        batchEligiblePct: 40,
      })
    );
    expect(openAiBatch.cachingSavings).toBeCloseTo(3.6375 * 0.6, 6);
    expect(openAiBatch.batchSavings).toBeCloseTo(12.0 * 0.4 * 0.5, 6);
    expect(
      openAiBatch.downgradeSavings +
        openAiBatch.cachingSavings +
        openAiBatch.batchSavings +
        openAiBatch.routingSavings +
        openAiBatch.optimizedMonthlyCost
    ).toBeCloseTo(openAiBatch.currentMonthlyCost, 6);

    // Documented Anthropic stacking (Claude Haiku 5.5 on code task where it's cheapest Rank 2)
    const anthropicStack = optimizeWorkloadLine(
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-haiku-5-5',
        monthlyRequests: 40_000,
        avgInputTokens: 2_500,
        avgOutputTokens: 100,
        taskType: 'code',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 50,
        batchEligiblePct: 40,
      })
    );
    expect(anthropicStack.recommendedModel.id).toBe('claude-haiku-5-5');
    // Caching applies to 100% ($3.6375), then 50% batch applies to 40% of post-cache ($8.3625 * 0.4 * 0.5 = $1.6725)
    expect(anthropicStack.cachingSavings).toBeCloseTo(3.6375, 6);
    expect(anthropicStack.batchSavings).toBeCloseTo(8.3625 * 0.4 * 0.5, 6);
    expect(
      anthropicStack.downgradeSavings +
        anthropicStack.cachingSavings +
        anthropicStack.batchSavings +
        anthropicStack.routingSavings +
        anthropicStack.optimizedMonthlyCost
    ).toBeCloseTo(anthropicStack.currentMonthlyCost, 6);
  });
});
