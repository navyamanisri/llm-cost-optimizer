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
    // 100k req * 1000 in = 100M input tokens * $2.50 = $250
    // 100k req * 250 out = 25M output tokens * $10.00 = $250
    const cost = calculateModelBaseCost(gpt4o, 100_000, 1_000, 250);
    expect(cost.inputCost).toBeCloseTo(250, 5);
    expect(cost.outputCost).toBeCloseTo(250, 5);
    expect(cost.totalCost).toBeCloseTo(500, 5);
  });

  it('2. recommends a cheaper eligible model when quality requirement is good_enough', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        modelId: 'gpt-6-astra', // $10 in / $50 out
        qualityRequirement: 'good_enough',
        taskType: 'classification',
      })
    );
    expect(res.recommendedModel.id).not.toBe('gpt-6-astra');
    expect(res.downgradeSavings).toBeGreaterThan(0);
    expect(res.recommendedModel.taskTiers.classification).toBeGreaterThanOrEqual(2);
  });

  it('3. respects must_stay_frontier by never downgrading to rank < 3 and disabling routing', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        modelId: 'claude-opus-5.5',
        taskType: 'agentic',
        qualityRequirement: 'must_stay_frontier',
      })
    );
    expect(res.recommendedModel.taskTiers.agentic).toBe(3);
    expect(res.routingSavings).toBe(0);
  });

  it('4. applies prompt caching only when repeatedPrefixPct > 0 and model has verified cache pricing', () => {
    const withCache = optimizeWorkloadLine(
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-haiku-5.5', // verified cachedInputPer1M = $0.01
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 80,
      })
    );
    expect(withCache.cachingSavings).toBeGreaterThan(0);

    const withoutCache = optimizeWorkloadLine(
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-haiku-5.5',
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 0,
      })
    );
    expect(withoutCache.cachingSavings).toBe(0);
  });

  it('5. applies batch pricing savings on eligible 24h traffic when supported by target model', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        provider: 'google',
        modelId: 'gemini-2.5-pro',
        taskType: 'agentic',
        qualityRequirement: 'must_stay_frontier',
        batchEligiblePct: 50,
      })
    );
    expect(res.recommendedModel.id).toBe('gemini-2.5-pro');
    expect(res.batchSavings).toBeGreaterThan(0);
  });

  it('6. NEVER double-counts savings across sequential levers (sum of levers + optimized == current)', () => {
    const res = optimizeWorkloadLine(
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-astra',
        monthlyRequests: 250_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: 'summarisation',
        qualityRequirement: 'good_enough',
        repeatedPrefixPct: 70,
        batchEligiblePct: 60,
      })
    );

    const sumOfParts =
      res.downgradeSavings +
      res.cachingSavings +
      res.batchSavings +
      res.routingSavings +
      res.optimizedMonthlyCost;

    expect(sumOfParts).toBeCloseTo(res.currentMonthlyCost, 6);
    expect(res.totalLeverSavings).toBeLessThanOrEqual(res.currentMonthlyCost);
  });

  it('7. flags already-efficient workloads (< $50/mo savings) honestly and high-savings (>= $1,000/mo) for Meterline', () => {
    const tiny = optimizeWorkloads([
      makeLine({
        provider: 'groq',
        modelId: 'llama-3.1-8b-instant',
        monthlyRequests: 10_000,
        avgInputTokens: 200,
        avgOutputTokens: 50,
        taskType: 'classification',
        qualityRequirement: 'cheapest_that_works',
      }),
    ]);
    expect(tiny.isAlreadyEfficient).toBe(true);
    expect(tiny.qualifiesForMeterlineBanner).toBe(false);

    const large = optimizeWorkloads([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-astra',
        monthlyRequests: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 400,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
      }),
    ]);
    expect(large.totalMonthlySavings).toBeGreaterThanOrEqual(1000);
    expect(large.qualifiesForMeterlineBanner).toBe(true);
    expect(large.totalMeterlineAdditionalSavings).toBeCloseTo(
      large.totalOptimizedMonthly * 0.2,
      5
    );
  });

  it('8. catalog includes flagship, mid-tier, and smallest models for all 6 required providers', () => {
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
  });
});
