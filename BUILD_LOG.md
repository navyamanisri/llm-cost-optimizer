# Build Log

> **Honest Disclosure:** This entire MVP was engineered, deployed, and verified on **2026-12-20**. Per the ground rules, we do not fabricate historical dates, hours, or Git commit timestamps. Days 2–6 are recorded with `Hours worked: 0` and marked pending for future iterations (customer interviews, screenshots, and demo video).

## Day 1 — 2026-12-20
**Hours worked:** 5.5
**Shipped today:**
- Scaffolded Next.js 16 (App Router) + TypeScript + Tailwind CSS project and configured Vitest, ESLint, and GitHub Actions CI (`.github/workflows/ci.yml`).
- Verified live 2026 pricing and benchmark tiers across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq) against official provider docs (`developers.openai.com`, `platform.claude.com`, `ai.google.dev`, `docs.mistral.ai`, `api-docs.deepseek.com`, `groq.com`) in `src/data/models.ts`, `PRICING_SOURCES.md`, and `MODEL_TIERS.md`.
- Implemented the deterministic sequential cost engine (`src/lib/engine/cost-engine.ts`) with separate cache-read + cache-write math, OpenAI `1,024`-token minimum prefix enforcement, conservative OpenAI vs. documented Anthropic batch/caching compatibility, quality-safe routing, 3-tier savings classification (`negligible`, `low`, `meaningful`), and explicit base-vs-final reconciliation.
- Diagnosed and fixed Gemini AI intake (`POST /api/intake`): replaced deprecated `gemini-2.5-flash` (`404`) with live `gemini-3.5-flash-lite`, added `responseJsonSchema` + Zod validation, dev-only error category diagnostics, `12s` timeout, `2,000`-char cap, IP rate limit, and `$5/day` spend cap.
- Built the landing page, multi-line workload editor with `localStorage` persistence + sequential `Workload #1` normalization + `isStale` guard, Recharts waterfall dashboard, Supabase migration (`supabase/migrations/001_init.sql`), 60s duplicate report deduplication, Resend email integration with fallback, `GET /api/reports/[id]`, unambiguous 8-char public slugs, and privacy-stripped `/r/[id]` public reports with dynamic OG images.
- Hardened WCAG AA contrast (`bg-teal-700`, `text-slate-600`) and added safe security response headers (`CSP`, `COOP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) in `next.config.ts`.
- Wrote **25/25 passing Vitest tests** across 4 test files (`cost-engine.test.ts`, `ai-validation.test.ts`, `public-report.test.ts`, `workload-numbering.test.ts`).
- Deployed to Vercel (`https://llm-cost-optimizer-dun-five.vercel.app/`) and measured Lighthouse scores on December 20, 2026: **Performance 99, Accessibility 100, Best Practices 100, SEO 100**.
**Learned:** Next.js 16 with `cacheComponents: true` rejects `export const dynamic = 'force-dynamic'` and `Date.now()` inside initial client state prerendering; `base64url` slugs can cause `l` vs `1` visual ambiguity; and `bg-teal-600` with white text fails WCAG AA contrast (`~3.74:1`), whereas `bg-teal-700` passes (`~5.43:1`).
**Stuck on:** 3 real customer interviews, screenshots, and demo video recording are still pending.
**Tomorrow:** Conduct 3 real customer conversations and record findings in `CUSTOMER_CONVERSATIONS.md`, then capture screenshots and demo video.

## Day 2 — 2026-12-21
**Hours worked:** 0
**Shipped today:** None (pending customer interviews, screenshots, and demo video).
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
