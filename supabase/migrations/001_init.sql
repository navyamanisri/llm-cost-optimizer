-- Meterline LLM Cost Optimizer — Supabase Schema Migration
-- Run this in your Supabase SQL Editor or via `supabase db push`.

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_slug TEXT UNIQUE NOT NULL,
  -- Workload & Engine Output (Safe for public sharing)
  workloads JSONB NOT NULL,
  result JSONB NOT NULL,
  total_current_monthly NUMERIC(12, 2) NOT NULL,
  total_optimized_monthly NUMERIC(12, 2) NOT NULL,
  total_monthly_savings NUMERIC(12, 2) NOT NULL,
  -- Lead Capture Fields (NEVER exposed on public report endpoints)
  email TEXT,
  company_name TEXT,
  role TEXT,
  spend_band TEXT,
  wants_price_alerts BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_public_slug ON public.reports (public_slug);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON public.reports (created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Only service_role can read/write directly to the raw table (which contains PII like email/company).
-- Public reports are served exclusively through our Next.js server route/page which strips PII.
CREATE POLICY "Deny direct anon access to reports"
  ON public.reports
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);
