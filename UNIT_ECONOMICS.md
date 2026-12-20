# Unit Economics

## What a Converted Customer Is Worth (LTV)
Assume Meterline's core customer is a Series A/B team spending **$10,000/month** on LLM APIs after list-price optimizations:
- **Gross API Spend Managed:** $10,000/mo ($120,000/yr)
- **Meterline Committed-Capacity Discount to Customer:** 20% off list ($8,000/mo billed to customer)
- **Meterline Wholesale Margin:** Assume Meterline secures volume/committed-use wholesale rates at ~30% off list ($7,000/mo COGS), yielding a **12.5% net take-rate ($1,000/mo gross profit)** on customer spend, or **$12,000/yr gross profit per customer**.
- **Retention:** Assuming 85% annual logo retention (avg ~24-month lifetime with modest net dollar expansion), **LTV ≈ $24,000 gross profit**.

## Customer Acquisition Cost (CAC) by GTM Channel
With a $0 paid ad budget, CAC is driven by founder/engineer time and tool hosting:
- **Show HN / X Organic:** ~12 hours of prep + engagement @ $75/hr = $900 -> 40 audits -> 1.5 customers = **$600 CAC**.
- **Community Teardowns (MLOps / Discord):** ~15 hours/mo = $1,125 -> 30 audits -> 2 customers = **$560 CAC**.
- **Shareable `/r/[id]` Viral Loop & Newsletter Directories:** ~$300/mo content + infra (Vercel/Supabase/Gemini capped at $150/mo) -> 30+ audits -> 1.5 customers = **$200 CAC**.
- **Blended Organic CAC:** **~$450 per paying customer** (LTV:CAC ≈ 53:1, payback < 1 month).

## Required Conversion Funnel
Let's trace 1,000 monthly tool visitors:
1. **Visitor -> Completed Audit:** 35% = **350 audits**
2. **Audit -> Lead Capture (`/r/` save with email):** 20% = **70 leads**
3. **Lead -> Qualified High-Spend (`>$1,000/mo` savings) & Call Booked:** 15% of leads = **10.5 calls booked**
4. **Call Booked -> Paying Meterline Customer:** 25% close rate = **2.6 new customers/month** (overall visitor-to-customer = **0.26%**).

At **$450 CAC**, 2.6 customers/month costs ~$1,170/mo in effort/infra while adding **$31,200/yr in new gross profit** ($2,600/mo recurring gross margin). Even if conversion drops by 50% (0.13%), the funnel remains strongly profitable.

## Path to $1M ARR in 18 Months
If Meterline counts **net revenue (gross profit take)** as ARR ($12,000/yr per $10k/mo customer):
- **$1,000,000 ARR / $12,000 per customer = ~84 active paying customers** in 18 months (~4.7 net new customers/month).
- Working backward at our 0.26% visitor-to-customer rate, the optimizer needs **~1,800–2,200 monthly visitors** (or ~650–800 monthly audits).
- **What must be true:**
  1. At least **15% of saved reports** belong to teams spending >=$5,000/mo.
  2. The `/r/[id]` share loop generates a **1.2x+ viral coefficient** inside engineering teams (engineers sharing audits with CTOs/finance).
  3. Onboarding onto Meterline's routing gateway takes **<15 minutes** (drop-in OpenAI-compatible base URL swap) so booked calls convert at >=25%.
