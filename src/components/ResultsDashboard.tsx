'use client';

import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Bell,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { OptimizationSummary, WorkloadLine } from '@/lib/types';

function fmt(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: amount < 100 && amount > 0 ? 2 : 0,
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

interface ResultsDashboardProps {
  workloads: WorkloadLine[];
  summary: OptimizationSummary;
  isStale?: boolean;
}

export function ResultsDashboard({
  workloads,
  summary,
  isStale = false,
}: ResultsDashboardProps) {
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [spendBand, setSpendBand] = useState('');
  const [wantsPriceAlerts, setWantsPriceAlerts] = useState(
    summary.savingsTier !== 'meaningful'
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<{
    reportUrl: string;
    publicSlug: string;
    emailStatus: string;
    storageMode: string;
    deduplicated?: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const chartData = [
    {
      name: 'Model Downgrade',
      savings: Number(summary.leverBreakdown.downgrade.toFixed(2)),
      color: '#0f172a',
    },
    {
      name: 'Prompt Caching',
      savings: Number(summary.leverBreakdown.caching.toFixed(2)),
      color: '#0d9488',
    },
    {
      name: 'Batch Pricing',
      savings: Number(summary.leverBreakdown.batch.toFixed(2)),
      color: '#14b8a6',
    },
    {
      name: 'Smart Routing',
      savings: Number(summary.leverBreakdown.routing.toFixed(2)),
      color: '#5eead4',
    },
  ];

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim(),
          role: role.trim(),
          spendBand,
          wantsPriceAlerts,
          workloads,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setSaveError(data.error ?? 'Could not save report.');
      } else {
        setSavedReport({
          reportUrl: data.reportUrl,
          publicSlug: data.publicSlug,
          emailStatus: data.emailStatus,
          storageMode: data.storageMode,
          deduplicated: Boolean(data.deduplicated),
        });
      }
    } catch {
      setSaveError('Network error while saving report. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function handleCopy() {
    if (!savedReport) return;
    navigator.clipboard.writeText(savedReport.reportUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div id="results" className="mt-12 space-y-8">
      {isStale && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            You edited your workload inputs. Click{' '}
            <strong>Calculate Savings</strong> above to refresh these results
            before saving or sharing.
          </span>
        </div>
      )}

      {/* Headline Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Current Monthly Spend
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {fmt(summary.totalCurrentMonthly)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {summary.lines.length} workload{summary.lines.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Optimized (Before Meterline)
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-700">
            {fmt(summary.totalOptimizedMonthly)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            After downgrade, caching, batch &amp; routing
          </p>
        </div>

        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            Monthly Savings (List Levers)
          </p>
          <p className="mt-2 text-3xl font-bold text-teal-900">
            {fmt(summary.totalMonthlySavings)}
          </p>
          <p className="mt-1 text-xs font-semibold text-teal-700">
            {summary.savingsPercentage.toFixed(1)}% reduction •{' '}
            {fmt(summary.totalAnnualSavings)}/yr
          </p>
        </div>

        <div className="rounded-xl border border-slate-900 bg-slate-900 p-5 text-white shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">
            With Meterline (Assumed -20%)
          </p>
          <p className="mt-2 text-3xl font-bold">
            {fmt(summary.totalMeterlineFinalMonthly)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Extra {fmt(summary.totalMeterlineAdditionalSavings)}/mo commercial
            offer
          </p>
        </div>
      </div>

      {/* Sequential Cost Reconciliation Waterfall */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h3 className="text-sm font-bold text-slate-900">
          Sequential Cost Reconciliation (Zero Double-Counting)
        </h3>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-900">
            Current: {fmt(summary.totalCurrentMonthly)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
            Downgrade: {fmt(summary.leverBreakdown.downgrade)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
            Caching: {fmt(summary.leverBreakdown.caching)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
            Batch: {fmt(summary.leverBreakdown.batch)}
          </span>
          <span className="text-slate-400">−</span>
          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
            Routing: {fmt(summary.leverBreakdown.routing)}
          </span>
          <span className="text-slate-400">=</span>
          <span className="rounded-lg bg-teal-700 px-3 py-1.5 font-bold text-white">
            Optimized: {fmt(summary.totalOptimizedMonthly)}
          </span>
          <span className="text-slate-400">→</span>
          <span className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-teal-300">
            Meterline (-20%): {fmt(summary.totalMeterlineFinalMonthly)}
          </span>
        </div>
      </div>

      {/* Honest negligible (<$1) vs modest (<$50) savings notice */}
      {(() => {
        const hasModelChange = summary.lines.some(
          (l) => l.recommendedModel.id !== l.currentModel.id
        );
        if (summary.savingsTier === 'negligible') {
          if (hasModelChange || summary.totalMonthlySavings > 0) {
            return (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                  <div>
                    <h3 className="text-base font-bold text-amber-950">
                      Small potential savings: {fmt(summary.totalMonthlySavings)}/mo (
                      {summary.savingsPercentage.toFixed(1)}% reduction)
                    </h3>
                    <p className="mt-1 text-sm text-amber-900">
                      The recommendations below can reduce your spend by{' '}
                      {summary.savingsPercentage.toFixed(1)}%, though at under
                      $1/month in absolute savings, migration effort may
                      outweigh immediate dollar gains unless your volume grows.
                      Sign up below for <strong>price-change alerts</strong>.
                    </p>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-amber-950">
                    Already at lowest verified cost ({fmt(summary.totalMonthlySavings)}/mo)
                  </h3>
                  <p className="mt-1 text-sm text-amber-900">
                    Your current model and configuration are already at the
                    lowest verified cost for your quality requirement. We
                    don&apos;t invent savings—sign up below for{' '}
                    <strong>price-change alerts</strong> when providers drop
                    rates.
                  </p>
                </div>
              </div>
            </div>
          );
        }
        if (summary.savingsTier === 'low') {
          return (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-6">
              <div className="flex items-start gap-3">
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-bold text-sky-950">
                    Modest savings available: {fmt(summary.totalMonthlySavings)}/mo (
                    {summary.savingsPercentage.toFixed(1)}% reduction)
                  </h3>
                  <p className="mt-1 text-sm text-sky-900">
                    You can save {fmt(summary.totalAnnualSavings)}/year with the
                    changes below. Because total monthly savings are under $50,
                    migration effort may outweigh the immediate dollar gain
                    unless your request volume grows—you can also enable{' '}
                    <strong>price-change alerts</strong> below.
                  </p>
                </div>
              </div>
            </div>
          );
        }
        return null;
      })()}

      {summary.qualifiesForMeterlineBanner && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-teal-950 p-6 text-white shadow-md sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>High-Savings Stack (&gt;$1,000/mo)</span>
              </div>
              <h3 className="mt-3 text-xl font-bold sm:text-2xl">
                Save an extra {fmt(summary.totalMeterlineAdditionalSavings)}/mo
                with Meterline Committed Capacity
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                On top of the {fmt(summary.totalMonthlySavings)}/mo list-price
                optimizations above, Meterline&apos;s assumed 20% committed-capacity
                commercial offer brings your monthly bill down to{' '}
                <strong className="text-teal-300">
                  {fmt(summary.totalMeterlineFinalMonthly)}/mo
                </strong>
                .
              </p>
            </div>
            <a
              href="#save-report"
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-teal-400"
            >
              Lock In Report &amp; Request Review
            </a>
          </div>
        </div>
      )}

      {/* Savings Contribution Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Savings Contribution by Lever (Monthly)
            </h3>
            <p className="text-xs text-slate-500">
              Each lever operates only on remaining eligible spend after prior
              levers.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
            <TrendingDown className="h-4 w-4" aria-hidden="true" />
            Deterministic waterfall
          </span>
        </div>

        <div
          className="mt-6 h-64 w-full"
          role="img"
          aria-label="Bar chart showing monthly savings contribution by optimization lever"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                tick={{ fill: '#334155', fontSize: 12 }}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                tickFormatter={(v) => `$${v}`}
                tick={{ fill: '#334155', fontSize: 12 }}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <Tooltip
                formatter={(value) => [
                  fmt(Number(value ?? 0)),
                  'Monthly Savings',
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#cbd5e1',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="savings" radius={[6, 6, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Per-Line Breakdown & Top 3 Model Alternatives */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold text-slate-900">
          Per-Workload Recommendations
        </h3>

        {summary.lines.map((line) => (
          <div
            key={line.lineId}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  {line.label}
                </h4>
                <p className="mt-1 text-sm text-slate-700">{line.reason}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Current split: {fmt(line.currentInputCost)} input +{' '}
                  {fmt(line.currentOutputCost)} output •{' '}
                  <a
                    href={line.recommendedModel.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-teal-700"
                  >
                    Official pricing source
                  </a>
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">
                  {line.currentModel.name} ({fmt(line.currentMonthlyCost)}/mo) →{' '}
                  <strong className="text-teal-700">
                    {line.recommendedModel.name}
                  </strong>
                </div>
                <div className="mt-1 text-lg font-bold text-teal-700">
                  Final: {fmt(line.optimizedMonthlyCost)}/mo (Save{' '}
                  {fmt(line.totalLeverSavings)}/mo)
                </div>
              </div>
            </div>

            {/* Lever pills */}
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Downgrade: {fmt(line.downgradeSavings)}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Caching: {fmt(line.cachingSavings)}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Batch: {fmt(line.batchSavings)}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Routing: {fmt(line.routingSavings)}
              </span>
            </div>

            {line.cachingBreakdown && (
              <div className="mt-4 rounded-lg border border-teal-100 bg-teal-50/40 p-3.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Prompt Caching Breakdown ({Math.round(line.cachingBreakdown.appliedTrafficShare * 100)}% real-time traffic eligible)
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-600">
                  Uncached ({fmt(line.cachingBreakdown.uncachedInputCost)}) + Cache Reads ({line.cachingBreakdown.cacheReadTokensM.toFixed(2)}M = {fmt(line.cachingBreakdown.cacheReadCost)}) + Cache Writes ({line.cachingBreakdown.cacheWriteTokensM.toFixed(2)}M = {fmt(line.cachingBreakdown.cacheWriteCost)}, incl. {fmt(line.cachingBreakdown.cacheWritePremium)} write premium) = {fmt(line.cachingBreakdown.totalInputAfterCache)} → Net Caching Savings: {fmt(line.cachingSavings)}
                </p>
              </div>
            )}

            {/* Top 3 Alternatives Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-semibold">Top Alternatives</th>
                    <th className="py-2 pr-4 font-semibold">Quality Tier</th>
                    <th className="py-2 pr-4 font-semibold">
                      Base Cost (Before Caching/Batch)
                    </th>
                    <th className="py-2 pr-4 font-semibold">Downgrade Savings</th>
                    <th className="py-2 font-semibold">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {line.topAlternatives.map((alt) => (
                    <tr key={alt.model.id}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        <div>
                          {alt.model.name}{' '}
                          <span className="font-normal text-slate-500">
                            ({alt.model.providerName})
                          </span>
                        </div>
                        <a
                          href={alt.model.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-normal text-teal-700 underline hover:text-teal-800"
                        >
                          Official pricing ({alt.model.checkedDate}) ↗
                        </a>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          Tier {alt.qualityTierForTask}/3
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-slate-800">
                        {fmt(alt.projectedMonthlyCost)}
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-teal-700">
                        {fmt(alt.monthlySavings)}
                      </td>
                      <td className="py-2.5 text-slate-600">{alt.tradeOff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Assumptions & Unavailable Levers */}
            <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Applied Assumptions
                </p>
                <ul className="mt-1 space-y-1 text-xs text-slate-500">
                  {line.assumptions.map((a, idx) => (
                    <li key={idx}>• {a}</li>
                  ))}
                </ul>
              </div>
              {line.unavailableLevers.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    Levers Not Applied
                  </p>
                  <ul className="mt-1 space-y-1 text-xs text-slate-500">
                    {line.unavailableLevers.map((u, idx) => (
                      <li key={idx}>• {u}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Save & Share Report (Lead Capture) */}
      <section
        id="save-report"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="max-w-2xl">
          <h3 className="text-xl font-bold text-slate-900">
            Save &amp; Share This Report
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Generate a unique public link (email and company name are
            automatically stripped from the shared URL). Enter your email to
            receive a copy or price-change alerts.
          </p>
        </div>

        <form onSubmit={handleSaveReport} className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="lead-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Work or Personal Email (optional for public link, required for email copy)
            </label>
            <input
              id="lead-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@company.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>

          <div>
            <label
              htmlFor="lead-company"
              className="block text-xs font-semibold text-slate-700"
            >
              Company Name (optional, never shown publicly)
            </label>
            <input
              id="lead-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Acme AI"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>

          <div>
            <label
              htmlFor="lead-role"
              className="block text-xs font-semibold text-slate-700"
            >
              Role (optional)
            </label>
            <input
              id="lead-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="CTO / Staff Engineer / Founder"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>

          <div>
            <label
              htmlFor="lead-spend"
              className="block text-xs font-semibold text-slate-700"
            >
              Monthly LLM Spend Band (optional)
            </label>
            <select
              id="lead-spend"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            >
              <option value="">Select spend band...</option>
              <option value="under_500">Under $500 / mo</option>
              <option value="500_2k">$500 – $2,000 / mo</option>
              <option value="2k_10k">$2,000 – $10,000 / mo</option>
              <option value="10k_50k">$10,000 – $50,000 / mo</option>
              <option value="over_50k">$50,000+ / mo</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              id="lead-alerts"
              type="checkbox"
              checked={wantsPriceAlerts}
              onChange={(e) => setWantsPriceAlerts(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            <label htmlFor="lead-alerts" className="text-sm text-slate-700">
              Tell me when providers drop prices for my stack
            </label>
          </div>

          {saveError && (
            <div className="sm:col-span-2 flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{saveError}</span>
            </div>
          )}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving || isStale}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-60"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>
                {saving
                  ? 'Saving Report...'
                  : isStale
                    ? 'Recalculate Above Before Saving'
                    : 'Generate Shareable Report Link'}
              </span>
            </button>
          </div>
        </form>

        {savedReport && (
          <div className="mt-6 rounded-xl border border-teal-200 bg-teal-50 p-4">
            <p className="text-sm font-semibold text-teal-900">
              Report saved! Shareable public URL:
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={savedReport.reportUrl}
                aria-label="Shareable public report URL"
                className="min-w-0 flex-1 rounded-lg border border-teal-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <a
                href={`/r/${savedReport.publicSlug}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <span>Open Report</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <p className="mt-2 text-xs text-teal-800">
              Storage:{' '}
              {savedReport.storageMode === 'supabase'
                ? 'Saved to Supabase Postgres'
                : 'In-memory fallback (Supabase not configured or unreachable)'}
              {' • '}
              Email:{' '}
              {savedReport.emailStatus === 'sent'
                ? 'Sent via Resend'
                : savedReport.emailStatus === 'skipped_duplicate'
                  ? 'Already sent for this report'
                  : savedReport.emailStatus === 'skipped_no_key'
                    ? 'Skipped (RESEND_API_KEY not configured)'
                    : savedReport.emailStatus === 'skipped_no_email'
                      ? 'No email entered'
                      : 'Delivery failed (link still active above)'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
