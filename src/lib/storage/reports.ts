import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { OptimizationSummary, PublicReportData, WorkloadLine } from '@/lib/types';

interface StoredReportRecord extends PublicReportData {
  email?: string;
  companyName?: string;
  role?: string;
  spendBand?: string;
  wantsPriceAlerts?: boolean;
}

const globalForReports = globalThis as unknown as {
  __meterlineReports?: Map<string, StoredReportRecord>;
};

const memoryStore =
  globalForReports.__meterlineReports ?? new Map<string, StoredReportRecord>();
globalForReports.__meterlineReports = memoryStore;

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}

const UNAMBIGUOUS_ALPHABET =
  '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';

export function generatePublicSlug(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let slug = '';
  for (let i = 0; i < length; i++) {
    slug += UNAMBIGUOUS_ALPHABET[bytes[i] % UNAMBIGUOUS_ALPHABET.length];
  }
  return slug;
}

export async function saveReport(params: {
  workloads: WorkloadLine[];
  result: OptimizationSummary;
  email?: string;
  companyName?: string;
  role?: string;
  spendBand?: string;
  wantsPriceAlerts?: boolean;
}): Promise<{ publicSlug: string; storageMode: 'supabase' | 'memory' }> {
  const publicSlug = generatePublicSlug();
  const createdAt = new Date().toISOString();

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.from('reports').insert({
      public_slug: publicSlug,
      workloads: params.workloads,
      result: params.result,
      total_current_monthly: Number(
        params.result.totalCurrentMonthly.toFixed(2)
      ),
      total_optimized_monthly: Number(
        params.result.totalOptimizedMonthly.toFixed(2)
      ),
      total_monthly_savings: Number(
        params.result.totalMonthlySavings.toFixed(2)
      ),
      email: params.email || null,
      company_name: params.companyName || null,
      role: params.role || null,
      spend_band: params.spendBand || null,
      wants_price_alerts: Boolean(params.wantsPriceAlerts),
    });

    if (!error) {
      return { publicSlug, storageMode: 'supabase' };
    }
    console.error('Supabase insert error, falling back to memory:', error.message);
  }

  memoryStore.set(publicSlug, {
    publicSlug,
    createdAt,
    workloads: params.workloads,
    result: params.result,
    email: params.email,
    companyName: params.companyName,
    role: params.role,
    spendBand: params.spendBand,
    wantsPriceAlerts: params.wantsPriceAlerts,
  });

  return { publicSlug, storageMode: 'memory' };
}

/**
 * Retrieves a public report by slug.
 * Strictly strips all PII (email, companyName, role, spendBand) before returning.
 */
export async function getPublicReport(
  slug: string
): Promise<PublicReportData | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from('reports')
      .select('public_slug, created_at, workloads, result')
      .eq('public_slug', cleanSlug)
      .maybeSingle();

    if (error) {
      console.error('Supabase public report lookup error:', error.message);
    }

    if (!error && data) {
      return {
        publicSlug: data.public_slug as string,
        createdAt: data.created_at as string,
        workloads: data.workloads as WorkloadLine[],
        result: data.result as OptimizationSummary,
      };
    }
  }

  const mem = memoryStore.get(cleanSlug);
  if (!mem) return null;

  return {
    publicSlug: mem.publicSlug,
    createdAt: mem.createdAt,
    workloads: mem.workloads,
    result: mem.result,
  };
}
