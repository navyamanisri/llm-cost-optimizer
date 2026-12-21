# Development Log — LLM Cost Optimizer

**Repository:** https://github.com/navyamanisri/llm-cost-optimizer  
**Live Deployment:** https://llm-cost-optimizer-dun-five.vercel.app/  
**Primary Development Date:** `2026-12-20` (17 commits on `main`: `0b28d56` through `f7a5234`)

---

## 1. Project Setup & Technology Choices
- **Stack (`0b28d56`):** Initialized Next.js 16 (App Router) with TypeScript, Tailwind CSS, Zod, Recharts, `@google/genai`, `@supabase/supabase-js`, Resend, and Vitest.
- **Font & Build Reliability:** Replaced `next/font/google` with a native system UI and monospace font stack in `src/app/globals.css` so production builds succeed offline/in CI without external font fetch failures.
- **CI Pipeline (`daa1425`, `4fbe666`):** Configured `.github/workflows/ci.yml` to run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` on pushes and PRs to `main`.

## 2. Main Features Implemented (`3e06ea4`, `2410dba`, `4bff47a`, `5bccc70`)
- **Landing Page & Interactive Calculator:** Built a navy/teal SaaS interface (`Navbar`, `Hero` with illustrative example card, `LandingSections` with FAQ and pricing transparency, and `WorkloadOptimizer`).
- **Multi-Line Workload Editor:** Supports 6 providers (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq) with flagship, mid-tier, and smallest models, `localStorage` persistence across reloads, automatic `modelId` migration, sequential `Workload #1` label normalization, and an `isStale` guard when inputs change after calculation.
- **Results Dashboard:** Displays headline spend/savings cards, a sequential cost reconciliation bar, a Recharts savings-by-lever bar chart, top-3 model alternatives with official pricing source links, and a 3-tier savings summary (`negligible < $1`, `low $1–$50`, `meaningful >= $50`) plus Meterline's 20% offer for `>= $1,000/mo` savings.

## 3. Cost Optimization Engine Development (`131d788`, `37e5363`, `e8b1f02`, `40f4b04`)
- **Verified Pricing Catalog (`src/data/models.ts`):** Compiled official per-1M token input, output, cached-read, cache-write, and batch rates checked on `2026-12-20`, along with task-specific capability ranks (`1`–`3`) across 6 task types.
- **Sequential Waterfall (`src/lib/engine/cost-engine.ts`):** Applies levers in strict order (`Downgrade -> Prompt Caching -> Batch Pricing -> Smart Routing -> Meterline 20%`) on remaining eligible spend to prevent double-counting.
- **Refinements:** Modeled cache-read (`85%`) and cache-write (`15%`, including `$0.125/MTok` write premium on `gpt-6-luna` and `claude-haiku-5-5`) separately, enforced OpenAI's `1,024`-token minimum cacheable prefix, separated conservative OpenAI Batch assumptions from documented Anthropic Batch+caching stacking, and added `recommendedBaseCost` to reconcile the base alternative cost vs. post-lever optimized cost.

## 4. Gemini Integration (`3cbae02`, `37e5363`)
- **Plain-English Intake (`POST /api/intake`):** Uses `gemini-3.5-flash-lite` via `@google/genai` with `responseMimeType: 'application/json'`, `responseJsonSchema`, and Zod (`AIWorkloadResponseSchema`) to extract structured workload lines and mark `inferredFields`. AI never calculates prices or savings.
- **Diagnosis & Repair:** Initial calls to `gemini-2.5-flash` returned `HTTP 404 NOT_FOUND`; switching to `gemini-3.5-flash-lite` and adding dev-only error category diagnostics resolved it while preserving automatic fallback to the manual form.
- **Abuse & Cost Controls:** Enforces a `2,000`-character input limit, `12s` `AbortSignal` timeout, `10` requests / `10` min per IP rate limit, and a `$5.00/day` LLM spend cap.

## 5. Supabase & Public Report Implementation (`994c742`, `a741ea2`, `40f4b04`)
- **Database & RLS (`supabase/migrations/001_init.sql`):** Created `public.reports` with Row Level Security denying direct `anon` access.
- **Lead Capture & Deduplication (`POST /api/reports`):** Recalculates costs server-side, prevents duplicate submissions within 60 seconds via SHA-256 request fingerprinting, stores leads/reports in Supabase (with an in-memory fallback when credentials are absent), and sends report links via Resend when `RESEND_API_KEY` is configured.
- **Privacy-Stripped Public Reports (`/r/[id]` & `GET /api/reports/[id]`):** Queries only `public_slug, created_at, workloads, result` using `SUPABASE_SERVICE_ROLE_KEY` server-side—never exposing `email`, `company_name`, `role`, or `spend_band`—and generates dynamic `1200x630` Open Graph images. Switched `generatePublicSlug()` from `base64url` to an unambiguous 55-character alphabet after encountering `l` vs `1` slug confusion (`VZ3b7lRI` vs `VZ3b71RI`).

## 6. Testing, Debugging & Deployment (`daa1425`, `4fbe666`, `5bccc70`, `5d5f35b`, `f7a5234`)
- **Automated Tests:** **25/25 Vitest tests passing** across 4 suites (`tests/cost-engine.test.ts`, `tests/ai-validation.test.ts`, `tests/public-report.test.ts`, `tests/workload-numbering.test.ts`), alongside `npm run lint`, `npm run typecheck`, and `npm run build`.
- **Accessibility & Security Headers:** Fixed WCAG AA contrast issues (`bg-teal-700`, `text-slate-600`) and added `CSP`, `COOP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` in `next.config.ts`.
- **Live Verification:** Deployed to Vercel (`https://llm-cost-optimizer-dun-five.vercel.app/`). Measured Lighthouse scores on `2026-12-20`: **Performance 99, Accessibility 100, Best Practices 100, SEO 100**. Added two application screenshots to `README.md`.

## 7. Actual Development Dates & Known Limitations
- **Actual Dates:** All 17 commits to date were made on **2026-12-20**. The assignment's 5-distinct-calendar-days commit requirement is not yet satisfied; no commits or dates have been backdated.
- **Known Limitations:**
  - Rate limiting, `$5/day` spend tracking, and 60-second report deduplication use in-memory `Map` stores and reset on serverless cold starts (documented for Upstash Redis at scale in `ARCHITECTURE.md`).
  - Resend email delivery falls back gracefully (`skipped_no_key`) until `RESEND_API_KEY` and a verified sender domain are configured.

## 8. Pending Work
- **Customer Interviews (`CUSTOMER_CONVERSATIONS.md`):** **Pending (0 of 3 completed)** — requires three 10–15 minute conversations with developers, founders, or engineering leads who pay for LLM APIs.
- **Demo Video (`README.md`):** **Pending** — short walkthrough video not yet recorded.
- **Multi-Day Commit Cadence (`BUILD_LOG.md`):** **Pending** — Days 2–6 currently have `Hours worked: 0` until follow-up work (e.g., interview-driven improvements and demo video) is completed.
