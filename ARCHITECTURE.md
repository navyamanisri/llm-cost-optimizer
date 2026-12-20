# Architecture

## System Diagram

```mermaid
flowchart LR
  U[Visitor Browser] -->|1. Plain-English Text| API_I["POST /api/intake"]
  API_I -->|Rate Limit & $5/day Cap| GEM[Gemini 3.5 Flash-Lite]
  GEM -->|JSON Schema + Zod Validation| API_I
  API_I -->|Structured Fields + Inferred Badges| U

  U -->|2. Manual Edits & Calculate| ENG[Deterministic TS Cost Engine]
  ENG -->|Sequential Waterfall Math| U

  U -->|3. Save & Share Lead Form| API_R["POST /api/reports"]
  API_R -->|60s Deduplication + Server Recalc| ENG
  API_R -->|Insert Report + Lead| DB[(Supabase Postgres)]
  API_R -->|Send Link| RES[Resend Email API]
  API_R -->|Public Slug /r/id| U

  V[Shared Link Visitor] -->|GET /r/id or GET /api/reports/id| PUB[Public Report Page / API + OG Image]
  PUB -->|Select Non-PII Columns Only| DB
```

## Data Flow: Plain-English Input to Final Report

1. **Intake (Optional AI):** The user types a workload description (max `2,000` chars) in `WorkloadOptimizer.tsx` and submits to `POST /api/intake`.
2. **Abuse & Budget Guard:** `src/lib/security/rate-limit.ts` enforces `10` requests per `10` minutes per IP and checks the `$5.00/day` daily spend cap.
3. **Structured Extraction:** `src/lib/ai/intake.ts` calls `gemini-3.5-flash-lite` with `responseMimeType: 'application/json'`, `responseJsonSchema`, a `12`-second `AbortSignal` timeout, and `temperature: 0.1`. The response is parsed and validated against `AIWorkloadResponseSchema` (Zod). Any failure triggers `fallbackRequired: true` (with dev-only diagnostic categories) so the user seamlessly continues in the manual form.
4. **Review & Persistence:** Extracted lines populate the manual form with `AI inferred` badges on estimated fields. Form state persists in `localStorage` across page reloads (with automatic `modelId` migration for older entries and sequential `Workload #1` label normalization).
5. **Deterministic Calculation:** Clicking **Calculate Savings** runs `optimizeWorkloads()` in `src/lib/engine/cost-engine.ts` against verified pricing in `src/data/models.ts`. Editing inputs marks displayed results stale until recalculated.
6. **Lead Capture & Deduplication:** Submitting the Save & Share form hits `POST /api/reports`. A 60-second SHA-256 fingerprint cache (`getRecentDuplicateReport` / `recordRecentReport`) prevents duplicate DB inserts and duplicate emails on accidental repeat submissions. The server recalculates the summary deterministically, stores the report in Supabase `public.reports` (or in-memory fallback if unconfigured), optionally emails the link via Resend, and returns `/r/[slug]`.
7. **Public Report & API Access:**
   - **Slug Generation:** `generatePublicSlug()` in `src/lib/storage/reports.ts` generates 8-character slugs from an unambiguous 55-character alphabet (`23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ`), excluding `0`, `O`, `1`, `l`, `I`, `-`, and `_`.
   - **PII Stripping:** Both `/r/[id]` (`src/app/r/[id]/page.tsx`) and `GET /api/reports/[id]` (`src/app/api/reports/[id]/route.ts`) call `getPublicReport(slug)`, which uses `SUPABASE_SERVICE_ROLE_KEY` server-side to query only `public_slug, created_at, workloads, result`—never `email`, `company_name`, `role`, or `spend_band`.
   - **OG Card:** `/r/[id]/opengraph-image.tsx` renders a dynamic `1200x630` PNG card.

## Technology Choices

- **Next.js (App Router) + TypeScript:** Single codebase for React UI, server API routes (`/api/intake`, `/api/reports`, `/api/reports/[id]`), dynamic SSR public reports (`/r/[id]`), and built-in `next/og` image generation.
- **Tailwind CSS:** Rapid, consistent styling with deep navy (`#0f172a`) and teal (`#0f766e` / `#0d9488`) WCAG AA-compliant tokens and minimal CSS bundle size.
- **Zod:** Runtime schema validation for both AI JSON responses and API request payloads.
- **Recharts:** Lightweight, responsive SVG charting for the savings-by-lever waterfall bar chart.
- **Supabase + Resend:** Managed Postgres with Row Level Security (`RLS` denying direct `anon` access) for PII protection and simple transactional email delivery.
- **Vitest:** Fast TypeScript-native unit and integration testing for deterministic math, validation, and report privacy.

## Cost, Latency & Security Controls

- **Hard $5/day LLM Spend Cap:** Every Gemini call records token cost (`$0.30/1M` input, `$2.50/1M` output) against a `$5.00` daily ceiling. Once reached, `/api/intake` returns HTTP `503` with `fallbackRequired: true`.
- **Input & Output Bounds:** Intake descriptions are capped at `2,000` characters; Gemini `maxOutputTokens` is capped at `1,500`; requests time out at `12s`.
- **Per-IP Rate Limiting & Deduplication:** `10` intake requests per `10` minutes, `20` report saves per `10` minutes per IP, and `60`-second in-memory duplicate report deduplication. *(Limitation: In-memory rate-limit, spend-cap, and deduplication maps are per-serverless-instance and reset on cold starts.)*
- **Security Response Headers (`next.config.ts`):** Configured on `/(.*)` with `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, allowing Next.js inline hydration/Recharts styles and Vercel analytics), `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.

## Scaling to 10,000 Reports Daily

1. **Distributed Rate Limiting, Spend Counter & Deduplication:** Replace the in-memory `Map` stores in `src/lib/security/rate-limit.ts` with Upstash Redis (atomic `INCR` + `EXPIRE` and idempotency keys) so limits and deduplication are shared across all serverless instances.
2. **Database Indexing & Edge Caching:** `public_slug` is indexed (`idx_reports_public_slug`). At 10k reports/day (~300k/month), add CDN/edge caching (`Cache-Control: public, s-maxage=3600`) on `/r/[id]` and `/r/[id]/opengraph-image` since saved reports are immutable.
3. **Async Email Queue:** Offload Resend calls to a background queue so `POST /api/reports` responds in `<50ms` without waiting on email API round-trips.
4. **Automated Pricing Sync:** Add a scheduled job to check provider pricing endpoints weekly and flag diffs before updating `src/data/models.ts`.
