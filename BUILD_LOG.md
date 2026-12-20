# Build Log

> **Honest Disclosure:** This entire MVP was engineered and verified in a single session on **2026-12-20**. Per the ground rules, we do not fabricate historical dates, hours, or Git commit timestamps. Days 2–6 are recorded with `Hours worked: 0` and marked pending for future iterations (customer interviews, live Vercel deployment, and screenshots).

## Day 1 — 2026-12-20
**Hours worked:** 3.5
**Shipped today:**
- Scaffolded Next.js 16 (App Router) + TypeScript + Tailwind CSS project and configured Vitest, ESLint, and GitHub Actions CI (`.github/workflows/ci.yml`).
- Verified live 2026 pricing and benchmark tiers across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq) against official provider docs (`developers.openai.com`, `platform.claude.com`, `ai.google.dev`, `docs.mistral.ai`, `api-docs.deepseek.com`, `groq.com`) in `src/data/models.ts`, `PRICING_SOURCES.md`, and `MODEL_TIERS.md`.
- Implemented the deterministic sequential cost engine (`src/lib/engine/cost-engine.ts`) with cache-read + cache-write math, quality-safe routing, non-double-counted lever waterfall, and explicit base-vs-final reconciliation.
- Diagnosed and fixed Gemini AI intake (`POST /api/intake`): replaced deprecated `gemini-2.5-flash` (404) with live `gemini-3.5-flash-lite`, added `responseJsonSchema` + Zod validation, dev-only error category diagnostics, 12s timeout, 2,000-char cap, IP rate limit, and $5/day spend cap.
- Built the landing page (with illustrative example card), multi-line workload editor with `localStorage` persistence, Recharts waterfall dashboard, Supabase migration (`supabase/migrations/001_init.sql`), Resend email integration with fallback, and privacy-stripped `/r/[id]` public reports with dynamic OG images.
- Wrote 14 passing Vitest tests (`tests/cost-engine.test.ts`, `tests/ai-validation.test.ts`) and all 13 root documentation files.
**Learned:** Next.js 16 with `cacheComponents: true` rejects `export const dynamic = 'force-dynamic'` and `Date.now()` inside initial client state prerendering; also, `react-hooks/set-state-in-effect` flags synchronous `setState` in `useEffect`.
**Stuck on:** Live Vercel deployment, Supabase credential provisioning, and 3 real customer interviews require user credentials/outreach outside the local workspace.
**Tomorrow:** Deploy to Vercel, run the Supabase SQL migration, capture live screenshots + demo video, and conduct 3 real customer interviews.

## Day 2 — 2026-12-21
**Hours worked:** 0
**Shipped today:** None (implementation completed on Day 1; pending live deployment and customer interviews).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Conduct customer conversations and record findings in `CUSTOMER_CONVERSATIONS.md`.

## Day 3 — 2026-12-22
**Hours worked:** 0
**Shipped today:** None (pending).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** N/A

## Day 4 — 2026-12-23
**Hours worked:** 0
**Shipped today:** None (pending).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** N/A

## Day 5 — 2026-12-24
**Hours worked:** 0
**Shipped today:** None (pending).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** N/A

## Day 6 — 2026-12-25
**Hours worked:** 0
**Shipped today:** None (pending).
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** N/A
