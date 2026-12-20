import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getPublicReport } from '@/lib/storage/reports';
import { TASK_TYPE_LABELS } from '@/data/models';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount < 100 && amount > 0 ? 2 : 0,
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReport(id);
  if (!report) {
    return {
      title: 'Report Not Found | LLM Cost Optimizer',
    };
  }

  const monthlySavings = formatCurrency(report.result.totalMonthlySavings);
  const annualSavings = formatCurrency(report.result.totalAnnualSavings);
  const title = `LLM Cost Report: Save ${monthlySavings}/mo (${report.result.savingsPercentage.toFixed(0)}%)`;
  const description = `Current spend ${formatCurrency(report.result.totalCurrentMonthly)}/mo -> Optimized ${formatCurrency(report.result.totalOptimizedMonthly)}/mo. ${annualSavings} annual savings across ${report.result.lines.length} workload(s).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

async function ReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReport(id);

  if (!report) {
    notFound();
  }

  const { result, createdAt } = report;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
            Public Shared Report • Privacy Stripped
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            LLM Workload Optimization Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generated{' '}
            {new Date(createdAt).toLocaleDateString('en-US', {
              dateStyle: 'medium',
            })}{' '}
            • No email or company information is exposed on this URL.
          </p>
        </div>
      </div>

      {/* Headline KPIs */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            Current Monthly Spend
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {formatCurrency(result.totalCurrentMonthly)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-slate-500">
            Optimized (Before Meterline)
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-700">
            {formatCurrency(result.totalOptimizedMonthly)}
          </p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-6 shadow-sm">
          <p className="text-sm font-medium text-teal-800">
            Potential Annual Savings ({result.savingsPercentage.toFixed(0)}%)
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-900">
            {formatCurrency(result.totalAnnualSavings)}
          </p>
          <p className="mt-1 text-xs text-teal-700">
            {formatCurrency(result.totalMonthlySavings)} saved / month
          </p>
        </div>
      </section>

      {/* Sequential Cost Reconciliation */}
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">
          Sequential Cost Reconciliation (Zero Double-Counting)
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-900">
            Current: {formatCurrency(result.totalCurrentMonthly)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
            Downgrade: {formatCurrency(result.leverBreakdown.downgrade)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
            Caching: {formatCurrency(result.leverBreakdown.caching)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
            Batch: {formatCurrency(result.leverBreakdown.batch)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-slate-700">
            Routing: {formatCurrency(result.leverBreakdown.routing)}
          </span>
          <span className="text-slate-400">=</span>
          <span className="rounded-lg bg-teal-700 px-3 py-1.5 font-bold text-white">
            Optimized: {formatCurrency(result.totalOptimizedMonthly)}
          </span>
        </div>
      </section>

      {/* Lever Breakdown */}
      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Savings by Optimization Lever
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          {[
            { label: 'Model Downgrade', val: result.leverBreakdown.downgrade },
            { label: 'Prompt Caching', val: result.leverBreakdown.caching },
            { label: 'Batch Pricing', val: result.leverBreakdown.batch },
            { label: 'Smart Routing', val: result.leverBreakdown.routing },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-slate-100 bg-slate-50 p-4"
            >
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatCurrency(item.val)}/mo
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Per-line Breakdown */}
      <section className="mt-8 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Per-Workload Breakdown
        </h2>
        {result.lines.map((line, i) => {
          const workload = report.workloads[i];
          return (
            <div
              key={line.lineId}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {line.label}
                  </h3>
                  {workload && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {workload.monthlyRequests.toLocaleString()} req/mo •{' '}
                      {workload.avgInputTokens.toLocaleString()} in /{' '}
                      {workload.avgOutputTokens.toLocaleString()} out tokens •{' '}
                      {TASK_TYPE_LABELS[workload.taskType]}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="mr-2 text-sm text-slate-500 line-through">
                    {formatCurrency(line.currentMonthlyCost)}/mo
                  </span>
                  <span className="text-lg font-bold text-teal-700">
                    {formatCurrency(line.optimizedMonthlyCost)}/mo
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-700">{line.reason}</p>
            </div>
          );
        })}
      </section>

      {result.qualifiesForMeterlineBanner && (
        <section className="mt-8 rounded-xl bg-slate-900 p-8 text-white shadow-md">
          <h2 className="text-xl font-bold">
            Unlock an Extra{' '}
            {formatCurrency(result.totalMeterlineAdditionalSavings)}/mo with
            Meterline
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Assuming a 20% committed-capacity discount on top of your optimized
            stack, your monthly spend drops to{' '}
            <strong className="text-teal-300">
              {formatCurrency(result.totalMeterlineFinalMonthly)}/mo
            </strong>
            .
          </p>
        </section>
      )}
    </main>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-slate-900"
          >
            <span className="inline-block h-3 w-3 rounded-sm bg-teal-600" />
            <span>LLM Cost Optimizer</span>
          </Link>
          <Link
            href="/#optimizer"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            Run Your Own Audit
          </Link>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">
            Loading optimization report...
          </div>
        }
      >
        <ReportContent params={params} />
      </Suspense>
    </div>
  );
}
