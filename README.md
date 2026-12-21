# LLM Cost Optimizer

A free, deterministic LLM API cost audit and optimization calculator built for engineering leads and founders by **Meterline** (fictional company created for the Credex Web Development Intern assignment). Visitors describe their workloads in plain English or enter exact token volumes, then get an instant breakdown of model downgrades, prompt caching, 24-hour batch discounts, smart routing, and a shareable, privacy-stripped report URL.

- **Live URL:** https://llm-cost-optimizer-dun-five.vercel.app/
- **GitHub Repository:** https://github.com/navyamanisri/llm-cost-optimizer
- **Demo Video:** [Watch LLM Cost Optimizer Demo](https://drive.google.com/file/d/18R7RVwdIKR0CFJo9moGpkepU5vjxpvmu/view?usp=sharing)

## Demo Video

[Watch LLM Cost Optimizer Demo](https://drive.google.com/file/d/18R7RVwdIKR0CFJo9moGpkepU5vjxpvmu/view?usp=sharing)

## Verified Quality & Performance

- **Automated Tests:** **29/29 passing** across 5 Vitest test files/suites (`cost-engine.test.ts`, `ai-validation.test.ts`, `public-report.test.ts`, `workload-numbering.test.ts`, `numeric-input.test.ts`).
- **Lighthouse (Measured on deployed URL, December 20, 2026):**
  - Performance: **99**
  - Accessibility: **100**
  - Best Practices: **100**
  - SEO: **100**

## Application Screenshots

![Workload configuration with Gemini-powered plain-English AI intake](screenshots/01-workload-input.png)
*Workload configuration with Gemini-powered plain-English AI intake.*

![Cost optimization results, savings breakdown, and deterministic reconciliation chart](screenshots/02-results-dashboard.png)
*Cost optimization results, savings breakdown, and deterministic reconciliation chart.*

![Privacy-stripped shareable public report page](screenshots/03-public-report.png)
*Privacy-stripped shareable public report page (`/r/[id]`) with sequential cost reconciliation.*

## Quick Start

### 1. Installation

```bash
git clone https://github.com/navyamanisri/llm-cost-optimizer.git
cd llm-cost-optimizer
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and configure:

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (falls back to manual form) | Server-side plain-English workload parsing via `gemini-3.5-flash-lite` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional (falls back to in-memory) | Supabase project URL for report persistence |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase anonymous public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional (falls back to in-memory) | Server-side key for inserting/reading `public.reports` |
| `RESEND_API_KEY` | Optional (skips email if missing) | Sends transactional report link emails |
| `NEXT_PUBLIC_APP_URL` | Recommended | Base URL for Open Graph metadata and emailed report links |

### 3. Local Development

```bash
npm run dev
```

Open `http://localhost:3000`.

### 4. Verification Commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 5. Deployment (Vercel + Supabase)

1. Run the SQL migration in `supabase/migrations/001_init.sql` in your Supabase SQL Editor.
2. Import `navyamanisri/llm-cost-optimizer` into Vercel.
3. Add the environment variables from `.env.example` in Vercel Project Settings (setting `NEXT_PUBLIC_APP_URL` to `https://llm-cost-optimizer-dun-five.vercel.app`).
4. Deploy from `main`.

## Decisions (5 Engineering Trade-offs)

1. **Sequential Lever Waterfall vs. Independent Percentages:** Applying caching, batching, and routing independently to the baseline cost inflates projected savings above 100% or double-counts savings on replaced models. We apply levers strictly in order (`Downgrade -> Caching -> Batch -> Routing -> Meterline 20%`) on remaining cost only, trading slightly lower headline numbers for audit-grade accuracy.
2. **Gemini for Intake Only, TypeScript for Math:** LLMs are great at turning messy prose ("40k chats, long system prompt") into structured JSON, but unreliable at arithmetic and prone to hallucinating pricing. Restricting `gemini-3.5-flash-lite` to Zod-validated field extraction—with an automatic manual-form fallback—keeps costs deterministic and debuggable.
3. **In-Memory Fallback for Supabase & Resend:** Requiring external credentials just to boot locally slows down reviewers and tests. Our storage and email layers detect missing keys and fall back cleanly (reporting `storageMode: 'memory'` and `emailStatus: 'skipped_no_key'`) while using real Supabase Postgres and Resend when configured.
4. **System Font Stack over `next/font/google`:** Fetching Google Fonts at build time fails in offline/sandboxed CI environments and adds external network latency. Using a native system UI and monospace font stack ensures 100% offline build reliability and zero font-blocking LCP delay.
5. **Conservative 85% Cache-Hit Efficiency & Cache-Write Modeling:** Provider cache-read discounts look dramatic on paper (up to 90%+), but real workloads pay cache-write overhead (e.g. `$0.125/MTok` on `gpt-6-luna` and `claude-haiku-5-5`) and experience TTL misses. Modeling `85%` cache reads + `15%` cache writes and enforcing OpenAI's `1,024`-token minimum prefix prevents over-promising caching savings.
