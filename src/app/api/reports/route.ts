import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Resend } from 'resend';
import { optimizeWorkloads } from '@/lib/engine/cost-engine';
import {
  checkRateLimit,
  getRecentDuplicateReport,
  recordRecentReport,
} from '@/lib/security/rate-limit';
import { saveReport } from '@/lib/storage/reports';
import { LeadCaptureSchema } from '@/lib/validation/schemas';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(`reports:${ip}`, 20, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { ok: false, error: `Rate limit exceeded. Try again in ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid JSON payload.' },
      { status: 400 }
    );
  }

  const validated = LeadCaptureSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      {
        ok: false,
        error: validated.error.issues[0]?.message ?? 'Invalid report submission.',
      },
      { status: 400 }
    );
  }

  const { workloads, email, companyName, role, spendBand, wantsPriceAlerts } =
    validated.data;

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin || 'http://localhost:3000';

  const fingerprint = crypto
    .createHash('sha256')
    .update(JSON.stringify({ ip, workloads, email, companyName, role, spendBand }))
    .digest('hex');

  const duplicate = getRecentDuplicateReport(fingerprint);
  if (duplicate) {
    const reportUrl = `${baseUrl.replace(/\/$/, '')}/r/${duplicate.publicSlug}`;
    return NextResponse.json({
      ok: true,
      publicSlug: duplicate.publicSlug,
      reportUrl,
      storageMode: duplicate.storageMode,
      emailStatus: email ? 'skipped_duplicate' : 'skipped_no_email',
      deduplicated: true,
    });
  }

  // Deterministic recalculation server-side so client cannot spoof savings
  const result = optimizeWorkloads(workloads);

  const { publicSlug, storageMode } = await saveReport({
    workloads,
    result,
    email: email || undefined,
    companyName: companyName || undefined,
    role: role || undefined,
    spendBand: spendBand || undefined,
    wantsPriceAlerts,
  });

  recordRecentReport(fingerprint, publicSlug, storageMode);

  const reportUrl = `${baseUrl.replace(/\/$/, '')}/r/${publicSlug}`;

  let emailStatus: 'sent' | 'skipped_no_email' | 'skipped_no_key' | 'failed' =
    'skipped_no_email';

  if (email) {
    const resendKey = process.env.RESEND_API_KEY;
    if (!resendKey) {
      emailStatus = 'skipped_no_key';
    } else {
      try {
        const resend = new Resend(resendKey);
        const monthlySavingsStr = `$${Math.round(result.totalMonthlySavings).toLocaleString()}`;
        await resend.emails.send({
          from: 'LLM Cost Optimizer <onboarding@resend.dev>',
          to: email,
          subject: `Your LLM Cost Report: Save ${monthlySavingsStr}/mo`,
          html: `
            <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
              <h2>Your LLM Cost Optimization Report</h2>
              <p>Current monthly spend: <strong>$${result.totalCurrentMonthly.toFixed(2)}</strong></p>
              <p>Optimized monthly spend: <strong>$${result.totalOptimizedMonthly.toFixed(2)}</strong></p>
              <p>Estimated monthly savings: <strong style="color: #0d9488;">$${result.totalMonthlySavings.toFixed(2)} (${result.savingsPercentage.toFixed(1)}%)</strong></p>
              <p style="margin: 24px 0;">
                <a href="${reportUrl}" style="background: #0d9488; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
                  View Public Report
                </a>
              </p>
              <p style="font-size: 12px; color: #64748b;">
                Public links strip your email and company name automatically.
              </p>
            </div>
          `,
        });
        emailStatus = 'sent';
      } catch (err) {
        console.error('Resend error:', err);
        emailStatus = 'failed';
      }
    }
  }

  return NextResponse.json({
    ok: true,
    publicSlug,
    reportUrl,
    storageMode,
    emailStatus,
  });
}
