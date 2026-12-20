# Automated Tests

All automated tests run with **Vitest** (`npm test`) and are executed automatically on every push to `main` via `.github/workflows/ci.yml`.

## Running Tests

```bash
npm test
```

## Test Inventory (11 Tests)

### 1. `tests/cost-engine.test.ts` (8 tests)
- **Test 1:** Verifies exact baseline monthly input and output cost math against published per-1M token rates (`gpt-4o`).
- **Test 2:** Verifies model downgrade recommendation when `qualityRequirement` is `good_enough`, confirming the recommended model meets the task tier (`>= 2`) and reduces cost.
- **Test 3:** Verifies `must_stay_frontier` enforces task capability rank `3` and disables smart routing (`routingSavings === 0`).
- **Test 4:** Verifies prompt caching savings apply when `repeatedPrefixPct > 0` on a model with verified cache pricing (`claude-haiku-5.5`), and remain `0` when `repeatedPrefixPct === 0`.
- **Test 5:** Verifies 24-hour batch pricing savings apply to eligible traffic when supported by the target model (`gemini-2.5-pro`).
- **Test 6 (No Double-Counting):** Proves that sequential lever savings (`downgrade + caching + batch + routing + optimizedMonthlyCost`) sum exactly to `currentMonthlyCost` without overlapping or double-counting.
- **Test 7:** Verifies threshold flags: `isAlreadyEfficient` (`totalMonthlySavings < $50/mo`) and `qualifiesForMeterlineBanner` (`totalMonthlySavings >= $1,000/mo` with 20% committed capacity math).
- **Test 8:** Verifies that all 6 required providers (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `groq`) include `flagship`, `mid-tier`, and `smallest` models.

### 2. `tests/ai-validation.test.ts` (3 tests)
- **Test 1:** Validates and normalizes well-formed multi-line Gemini JSON output and preserves `inferredFields`.
- **Test 2:** Verifies graceful rejection of malformed JSON and schema-invalid payloads so the UI falls back to the manual form.
- **Test 3:** Verifies input length bounds (`2,000` char cap on intake descriptions) and lead-capture email validation.
