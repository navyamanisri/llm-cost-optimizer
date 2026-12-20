# Product Metrics

Because an LLM cost calculator is used episodically (when bills spike or before quarterly planning—a few times per year per team), **Daily Active Users (DAU) is the wrong metric**. Success is measured by high-intent audits that convert into qualified pipeline for Meterline.

## North Star Metric
**Qualified High-Savings Reports Generated per Week (`totalMonthlySavings >= $1,000` with captured email).**  
Why: This single metric proves both sides of value—the user discovered meaningful, defensible savings on a real production stack, and Meterline acquired a high-intent lead whose spend justifies committed capacity.

## 3 Input Metrics That Drive It
1. **Landing-to-Calculation Completion Rate:** `%` of unique visitors who run at least one deterministic calculation (measures intake friction and whether Plain-English AI intake lowers the token-estimation barrier).
2. **Calculation-to-Share/Save Rate:** `%` of completed calculations saved to a `/r/[id]` URL (measures trust in the recommendations and willingness to share with a team).
3. **Share-Loop Referral Rate:** New unique visitors arriving directly via `/r/[id]` links who subsequently start their own audit (measures organic viral distribution).

## What We Would Instrument First
1. Server-side event on `POST /api/reports` logging `total_monthly_savings_band`, `storage_mode`, and `qualifies_for_meterline` (without logging PII in analytics).
2. Client-side funnel events: `intake_ai_used` (success vs. fallback), `calculate_clicked`, and `public_report_cta_clicked` on `/r/[id]`.

## Decision Threshold (When to Pivot)
- If **Landing-to-Calculation Completion < 15%** after 200 visitors: the form is still too complex—add pre-filled one-click stack templates ("RAG Bot", "Support Agent", "Batch Classifier") and OpenAI/Anthropic CSV usage upload.
- If **Qualified Report -> Booked Call < 5%** after 30 high-savings leads: users trust the math but don't believe they need Meterline—add a live side-by-side prompt spot-check to prove quality parity before switching.
