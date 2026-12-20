import { describe, expect, it } from 'vitest';
import { normalizeDefaultWorkloadLabels } from '@/components/WorkloadOptimizer';
import { optimizeWorkloads } from '@/lib/engine/cost-engine';
import { WorkloadLine } from '@/lib/types';

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: 'w-1',
    label: 'Workload #1',
    provider: 'openai',
    modelId: 'gpt-4o-mini',
    monthlyRequests: 5_000,
    avgInputTokens: 1_000,
    avgOutputTokens: 1_000,
    taskType: 'chat',
    qualityRequirement: 'cheapest_that_works',
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe('Workload Numbering & Summary Consistency', () => {
  it('1. keeps a single workload numbered Workload #1 even if previously #2', () => {
    const normalized = normalizeDefaultWorkloadLabels([
      makeLine({ id: 'line-2', label: 'Workload #2' }),
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0].label).toBe('Workload #1');
  });

  it('2. renumbers multiple default workloads sequentially while preserving custom names', () => {
    const normalized = normalizeDefaultWorkloadLabels([
      makeLine({ id: 'a', label: 'Workload #2' }),
      makeLine({ id: 'b', label: 'Support Bot' }),
      makeLine({ id: 'c', label: 'Workload #5' }),
    ]);
    expect(normalized.map((w) => w.label)).toEqual([
      'Workload #1',
      'Support Bot',
      'Workload #3',
    ]);
  });

  it('3. verifies GPT-4o-mini -> GPT-OSS 20B ($1.35 -> $0.68, 50% savings) flags a model change consistently', () => {
    // 4,500 req * 1,000 in ($0.15/M = $0.675) + 250 out ($0.60/M = $0.675) = $1.35/mo
    const res = optimizeWorkloads([
      makeLine({
        id: 'line-1',
        label: 'Workload #1',
        provider: 'openai',
        modelId: 'gpt-4o-mini',
        monthlyRequests: 4_500,
        avgInputTokens: 1_000,
        avgOutputTokens: 250,
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
      }),
    ]);

    expect(res.totalCurrentMonthly).toBeCloseTo(1.35, 2);
    expect(res.lines[0].recommendedModel.id).toBe('openai/gpt-oss-20b');
    expect(res.totalOptimizedMonthly).toBeCloseTo(0.675, 2);
    expect(res.totalMonthlySavings).toBeCloseTo(0.675, 2);
    expect(res.savingsPercentage).toBeCloseTo(50, 1);
    expect(res.savingsTier).toBe('negligible');
    expect(
      res.lines.some((l) => l.recommendedModel.id !== l.currentModel.id)
    ).toBe(true);
  });

  it('4. distinguishes zero-savings already-efficient, low ($1-$50), and meaningful (>=$50) tiers', () => {
    const zeroSavings = optimizeWorkloads([
      makeLine({
        provider: 'groq',
        modelId: 'openai/gpt-oss-20b',
        monthlyRequests: 5_000,
        avgInputTokens: 200,
        avgOutputTokens: 50,
        taskType: 'chat',
        qualityRequirement: 'cheapest_that_works',
      }),
    ]);
    expect(zeroSavings.totalMonthlySavings).toBe(0);
    expect(zeroSavings.savingsTier).toBe('negligible');
    expect(zeroSavings.lines[0].recommendedModel.id).toBe('openai/gpt-oss-20b');

    const lowSavings = optimizeWorkloads([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 10_000,
        avgInputTokens: 500,
        avgOutputTokens: 150,
      }),
    ]);
    expect(lowSavings.savingsTier).toBe('low');

    const meaningful = optimizeWorkloads([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-4o',
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 250,
      }),
    ]);
    expect(meaningful.savingsTier).toBe('meaningful');
  });
});
