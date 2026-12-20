import { NextRequest, NextResponse } from 'next/server';
import { parsePlainEnglishWorkload } from '@/lib/ai/intake';
import {
  canSpendLlmBudget,
  checkRateLimit,
  recordLlmSpend,
} from '@/lib/security/rate-limit';
import { IntakeRequestSchema } from '@/lib/validation/schemas';

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.headers.get('x-real-ip') ?? 'unknown';
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(`intake:${ip}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: true,
        error: `Rate limit reached. Please wait ${rate.retryAfterSec}s or use the manual workload form.`,
      },
      { status: 429 }
    );
  }

  if (!canSpendLlmBudget()) {
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: true,
        error:
          'Daily AI intake budget ($5.00/day) has been reached. Please use the manual workload form below.',
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: true,
        error: 'Invalid JSON request body.',
      },
      { status: 400 }
    );
  }

  const validated = IntakeRequestSchema.safeParse(body);
  if (!validated.success) {
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: false,
        error: validated.error.issues[0]?.message ?? 'Invalid input.',
      },
      { status: 400 }
    );
  }

  const result = await parsePlainEnglishWorkload(validated.data.description);
  if (result.usage) {
    recordLlmSpend(result.usage.inputTokens, result.usage.outputTokens);
  }

  if (!result.ok || !result.workloads) {
    const isDev = process.env.NODE_ENV === 'development';
    return NextResponse.json(
      {
        ok: false,
        fallbackRequired: true,
        error:
          result.error ??
          'Could not parse workload automatically. Please use the manual form.',
        ...(isDev && result.diagnosticCategory
          ? {
              diagnostic: {
                category: result.diagnosticCategory,
                detail: result.diagnosticDetail,
              },
            }
          : {}),
      },
      { status: 200 }
    );
  }

  return NextResponse.json({
    ok: true,
    fallbackRequired: false,
    workloads: result.workloads,
  });
}
