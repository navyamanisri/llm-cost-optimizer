/**
 * In-memory IP rate limiter and daily LLM spend cap ($5/day).
 * Note: In multi-instance serverless deployments (10k+ reports/day),
 * swap this store for Upstash Redis or Vercel KV (documented in ARCHITECTURE.md).
 */

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);

  if (!existing || now > existing.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: maxRequests - 1,
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: maxRequests - existing.count,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

const DAILY_LLM_SPEND_CAP_USD = 5.0;

interface DailySpendState {
  dateKey: string;
  spentUsd: number;
}

let dailySpend: DailySpendState = {
  dateKey: new Date().toISOString().slice(0, 10),
  spentUsd: 0,
};

function rollDateIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailySpend.dateKey !== today) {
    dailySpend = { dateKey: today, spentUsd: 0 };
  }
}

export function canSpendLlmBudget(estimatedCostUsd = 0.005): boolean {
  rollDateIfNeeded();
  return dailySpend.spentUsd + estimatedCostUsd <= DAILY_LLM_SPEND_CAP_USD;
}

export function recordLlmSpend(
  inputTokens: number,
  outputTokens: number
): number {
  rollDateIfNeeded();
  // Gemini 3.5 Flash-Lite pricing: $0.30 / 1M input, $2.50 / 1M output
  const cost =
    (inputTokens / 1_000_000) * 0.3 + (outputTokens / 1_000_000) * 2.5;
  dailySpend.spentUsd += cost;
  return cost;
}

interface RecentReportEntry {
  publicSlug: string;
  storageMode: 'supabase' | 'memory';
  expiresAt: number;
}

const recentSubmissions = new Map<string, RecentReportEntry>();

export function getRecentDuplicateReport(
  fingerprint: string
): { publicSlug: string; storageMode: 'supabase' | 'memory' } | null {
  const now = Date.now();
  const entry = recentSubmissions.get(fingerprint);
  if (!entry || now > entry.expiresAt) {
    recentSubmissions.delete(fingerprint);
    return null;
  }
  return { publicSlug: entry.publicSlug, storageMode: entry.storageMode };
}

export function recordRecentReport(
  fingerprint: string,
  publicSlug: string,
  storageMode: 'supabase' | 'memory',
  ttlMs = 60_000
): void {
  recentSubmissions.set(fingerprint, {
    publicSlug,
    storageMode,
    expiresAt: Date.now() + ttlMs,
  });
}

export function getDailySpendStatus(): {
  dateKey: string;
  spentUsd: number;
  capUsd: number;
  remainingUsd: number;
} {
  rollDateIfNeeded();
  return {
    dateKey: dailySpend.dateKey,
    spentUsd: Number(dailySpend.spentUsd.toFixed(6)),
    capUsd: DAILY_LLM_SPEND_CAP_USD,
    remainingUsd: Math.max(
      0,
      Number((DAILY_LLM_SPEND_CAP_USD - dailySpend.spentUsd).toFixed(6))
    ),
  };
}
