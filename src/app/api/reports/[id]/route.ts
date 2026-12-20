import { NextRequest, NextResponse } from 'next/server';
import { getPublicReport } from '@/lib/storage/reports';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = await getPublicReport(id);

  if (!report) {
    return NextResponse.json(
      { ok: false, error: 'Report not found.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    report: {
      publicSlug: report.publicSlug,
      createdAt: report.createdAt,
      workloads: report.workloads,
      result: report.result,
    },
  });
}
