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

  it('9. flags already-efficient workloads (< $50/mo savings) honestly', () => {
    const tiny = optimizeWorkloads([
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
    expect(tiny.isAlreadyEfficient).toBe(true);
    expect(tiny.qualifiesForMeterlineBanner).toBe(false);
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
});
