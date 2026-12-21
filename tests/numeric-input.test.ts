import { describe, expect, it } from 'vitest';
import { WorkloadLine } from '@/lib/types';
import {
  applyNumericDrafts,
  commitNumericValue,
} from '@/lib/utils/numeric-input';

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    id: 'line-1',
    label: 'Workload #1',
    provider: 'openai',
    modelId: 'gpt-4o',
    monthlyRequests: 50_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixPct: 40,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe('Numeric Input Editing & Validation', () => {
  it('1. restores previous valid value when cleared and clamps explicit 0 to min 1 on >=1 fields', () => {
    expect(commitNumericValue('', 'monthlyRequests', 50_000)).toBe(50_000);
    expect(commitNumericValue('   ', 'avgInputTokens', 1_200)).toBe(1_200);
    expect(commitNumericValue('0', 'avgOutputTokens', 350)).toBe(1);
  });

  it('2. restores 0 when percentage fields (prefix %, batch %) are cleared and blurred', () => {
    expect(commitNumericValue('', 'repeatedPrefixPct', 40)).toBe(0);
    expect(commitNumericValue('', 'batchEligiblePct', 25)).toBe(0);
  });

  it('3. accepts typing new values such as 50000 and clamps out-of-range or invalid values', () => {
    expect(commitNumericValue('50000', 'monthlyRequests', 1)).toBe(50_000);
    expect(commitNumericValue('150', 'batchEligiblePct', 0)).toBe(100);
    expect(commitNumericValue('-10', 'repeatedPrefixPct', 40)).toBe(0);
    expect(commitNumericValue('abc', 'avgInputTokens', 1_200)).toBe(1_200);
  });

  it('4. commits pending string drafts cleanly before cost-engine calculation without NaN', () => {
    const lines = [makeLine()];
    const committed = applyNumericDrafts(lines, {
      'line-1': {
        monthlyRequests: '75000',
        avgInputTokens: '',
        batchEligiblePct: '60',
      },
    });
    expect(committed[0].monthlyRequests).toBe(75_000);
    expect(committed[0].avgInputTokens).toBe(1_200);
    expect(committed[0].batchEligiblePct).toBe(60);
    expect(Number.isFinite(committed[0].avgInputTokens)).toBe(true);
  });
});
