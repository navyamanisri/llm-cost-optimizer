import { WorkloadLine } from '@/lib/types';

export type NumericFieldKey =
  | 'monthlyRequests'
  | 'avgInputTokens'
  | 'avgOutputTokens'
  | 'repeatedPrefixPct'
  | 'batchEligiblePct';

export type NumericDraftMap = Record<
  string,
  Partial<Record<NumericFieldKey, string>>
>;

export const NUMERIC_FIELD_RULES: Record<
  NumericFieldKey,
  { min: number; max: number; integer: boolean; emptyFallback: 'previous' | number }
> = {
  monthlyRequests: { min: 1, max: 1_000_000_000, integer: true, emptyFallback: 'previous' },
  avgInputTokens: { min: 1, max: 2_000_000, integer: true, emptyFallback: 'previous' },
  avgOutputTokens: { min: 1, max: 500_000, integer: true, emptyFallback: 'previous' },
  repeatedPrefixPct: { min: 0, max: 100, integer: false, emptyFallback: 0 },
  batchEligiblePct: { min: 0, max: 100, integer: false, emptyFallback: 0 },
};

/**
 * Parses and validates a user-entered numeric string on blur or submit.
 * Never returns NaN or out-of-bounds values.
 */
export function commitNumericValue(
  raw: string,
  field: NumericFieldKey,
  previousValue: number
): number {
  const rule = NUMERIC_FIELD_RULES[field];
  const trimmed = raw.trim();

  if (trimmed === '') {
    if (rule.emptyFallback === 'previous') {
      return Number.isFinite(previousValue) && previousValue >= rule.min
        ? previousValue
        : rule.min;
    }
    return rule.emptyFallback;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return Number.isFinite(previousValue) && previousValue >= rule.min
      ? previousValue
      : rule.min;
  }

  const rounded = rule.integer ? Math.round(parsed) : parsed;
  return Math.min(rule.max, Math.max(rule.min, rounded));
}

/**
 * Commits any pending string drafts into clean WorkloadLine numbers before calculation.
 */
export function applyNumericDrafts(
  workloads: WorkloadLine[],
  drafts: NumericDraftMap
): WorkloadLine[] {
  return workloads.map((line) => {
    const lineDrafts = drafts[line.id];
    if (!lineDrafts) return line;

    const updated = { ...line };
    (Object.keys(NUMERIC_FIELD_RULES) as NumericFieldKey[]).forEach((field) => {
      const raw = lineDrafts[field];
      if (raw !== undefined) {
        updated[field] = commitNumericValue(raw, field, line[field]);
      }
    });
    return updated;
  });
}
