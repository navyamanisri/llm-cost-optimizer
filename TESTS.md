# Automated Tests

All automated tests run with **Vitest** (`npm test`) and are executed automatically on every push to `main` via `.github/workflows/ci.yml` alongside `npm run lint`, `npm run typecheck`, and `npm run build`.

## Running Tests

```bash
npm test
```

## Test Inventory (14 Tests)

### 1. `tests/cost-engine.test.ts` (10 tests)
- **Test 1:** Verifies exact baseline monthly input and output cost math against published per-1M token rates (`gpt-4o`).
- **Test 2:** Verifies model downgrade recommendation when `qualityRequirement` is `good_enough`, confirming the recommended model meets the task tier (`>= 2`).
- **Test 3:** Verifies `must_stay_frontier` enforces task capability rank `3` and disables smart routing (`routingSavings === 0`).
- **Test 4:** Verifies prompt caching models both cache-read (`$0.01/MTok`) and cache-write (`$0.125/MTok`) pricing on `claude-haiku-5-5`, proving realistic savings are lower than naive 100%-hit math.
- **Test 5:** Verifies batch pricing applies only when supported (`gemini-2.5-pro` 50% off) and remains `0` when unsupported (`deepseek-v4-pro`).
- **Test 6 (Reconciliation & No Double-Counting):** Reconciles `topAlternatives[0].projectedMonthlyCost === recommendedBaseCost` and proves `downgrade + caching + batch + routing + optimizedMonthlyCost === currentMonthlyCost`.
- **Test 7:** Verifies zero-volume, negative token inputs, `NaN`, and out-of-range percentage clamping (`>100%` / `<0%`).
- **Test 8:** Verifies multi-workload aggregation and separate Meterline 20% committed-capacity math (`totalMeterlineFinalMonthly === totalOptimizedMonthly * 0.8`).
- **Test 9:** Verifies honest already-efficient threshold (`totalMonthlySavings < $50/mo`).
- **Test 10:** Validates catalog integrity across all 6 providers (flagship, mid-tier, smallest, positive rates, HTTPS official source URLs, ISO dates).

### 2. `tests/ai-validation.test.ts` (4 tests)
- **Test 1:** Validates and normalizes well-formed multi-line Gemini JSON output and preserves `inferredFields`.
- **Test 2:** Rejects malformed JSON (`invalid_json`) and schema-invalid payloads (`schema_mismatch`) with diagnostic categories.
- **Test 3:** Verifies clean fallback to manual form when `GEMINI_API_KEY` is missing (`missing_key`).
- **Test 4:** Enforces intake max length (`2,000` chars) and lead-capture email validation.
