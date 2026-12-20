# Architecture

## System Diagram

```mermaid
flowchart LR
  U[Visitor Browser] -->|1. Plain-English Text| API_I["POST /api/intake"]
  API_I -->|Rate Limit & $5/day Cap| GEM[Gemini 2.5 Flash]
  GEM -->|JSON + Zod Validation| API_I
  API_I -->|Structured Fields + Inferred Badges| U

  U -->|2. Manual Edits & Calculate| ENG[Deterministic TS Cost Engine]
  ENG -->|Sequential Waterfall Math| U

  U -->|3. Save & Share Lead Form| API_R["POST /api/reports"]
  API_R -->|Server Recalculation| ENG
  API_R -->|Insert Report + Lead| DB[(Supabase Postgres)]
  API_R -->|Send Link| RES[Resend Email API]
  API_R -->|Public Slug /r/id| U

  V[Shared Link Visitor] -->|GET /r/id| PUB[Public Report Page + OG Image]
  PUB -->|Select Non-PII Columns Only| DB
```

## Data Flow: Plain-English Input to Final Report

1. **Intake (Optional AI):** The user types a workload description (max 2,000 chars) in `WorkloadOptimizer.tsx` and submits to `POST /api/intake`.
2. **Abuse & Budget Guard:** `src/lib/security/rate-limit.ts` enforces 10 requests per 10 minutes per IP and checks the `$5.00/day` daily spend cap.
3. **Structured Extraction:** `src/lib/ai/intake.ts` calls `gemini-2.5-flash` with `responseMimeType: 'application/json'`, a 12-second `AbortSignal` timeout, and `temperature: 0.1`. The response is parsed and validated against `AIWorkloadResponseSchema` (Zod). Any failure triggers `fallbackRequired: true` so the user seamlessly continues in the manual form.
4. **Review & Persistence:** Extracted lines populate the manual form with `AI inferred` badges on estimated fields. Form state persists in `localStorage` across page reloads.
5. **Deterministic Calculation:** Clicking **Calculate Savings** runs `optimizeWorkloads()` in `src/lib/engine/cost-engine.ts` against verified pricing in `src/data/models.ts`.
6. **Lead Capture & Public Sharing:** Submitting the Save & Share form hits `POST /api/reports`, which recalculates the summary server-side (preventing client tampering), stores the report in Supabase `public.reports` (or in-memory fallback if unconfigured), optionally emails the link via Resend, and returns `/r/[slug]`.
7. **Public Report & OG Card:** `/r/[id]` queries only `public_slug, created_at, workloads, result`—never `email` or `company_name`—and `/r/[id]/opengraph-image.tsx` renders a dynamic `1200x630` PNG card.

## Technology Choices

- **Next.js (App Router) + TypeScript:** Single codebase for React UI, server API routes (`/api/intake`, `/api/reports`), dynamic SSR public reports (`/r/[id]`), and built-in `next/og` image generation.
- **Tailwind CSS:** Rapid, consistent styling with deep navy (`#0f172a`) and teal (`#0d9488`) design tokens and minimal CSS bundle size.
- **Zod:** Runtime schema validation for both AI JSON responses and API request payloads.
- **Recharts:** Lightweight, responsive SVG charting for the savings-by-lever waterfall bar chart.
- **Supabase + Resend:** Managed Postgres with Row Level Security (`RLS`) for PII protection and simple transactional email delivery.
- **Vitest:** Fast TypeScript-native unit testing without heavy browser overhead for deterministic math and schema tests.

## Cost & Latency Controls

- **Hard $5/day LLM Spend Cap:** Every Gemini call estimates and records token cost (`$0.30/1M` input, `$2.50/1M` output) against a `$5.00` daily ceiling. Once reached, `/api/intake` returns HTTP 503 with `fallbackRequired: true`.
- **Input & Output Bounds:** Intake descriptions are capped at `2,000` characters; Gemini `maxOutputTokens` is capped at `1,500`; requests time out at `12s`.
- **Per-IP Rate Limiting:** `10` intake requests per 10 minutes and `20` report saves per 10 minutes per IP.
- **Zero LLM Calls in Calculation:** Cost math runs deterministically in ~1ms with zero network latency.

## Scaling to 10,000 Reports Daily

1. **Distributed Rate Limiting & Spend Counter:** Replace the in-memory `Map` in `src/lib/security/rate-limit.ts` with Upstash Redis (atomic `INCR` + `EXPIRE` and daily spend key) so limits are shared across all serverless function instances.
2. **Database Indexing & Read Replicas:** `public_slug` is already indexed (`idx_reports_public_slug`). At 10k reports/day (~300k/month), add CDN/edge caching (`Cache-Control: public, s-maxage=3600`) on `/r/[id]` and `/r/[id]/opengraph-image` since saved reports are immutable.
3. **Async Email Queue:** Offload Resend calls to a background queue (e.g. Inngest or Vercel Queues) so `/api/reports` responds in <50ms without waiting on SMTP/API round-trips.
4. **Automated Pricing Sync:** Add a scheduled cron job to check provider pricing endpoints weekly and flag diffs before updating `src/data/models.ts`.
