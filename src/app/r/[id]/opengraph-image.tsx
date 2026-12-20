import { ImageResponse } from 'next/og';
import { getPublicReport } from '@/lib/storage/reports';

export const alt = 'LLM Cost Optimizer Report';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function formatMoney(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReport(id);

  const currentMonthly = report
    ? formatMoney(report.result.totalCurrentMonthly)
    : '$—';
  const optimizedMonthly = report
    ? formatMoney(report.result.totalOptimizedMonthly)
    : '$—';
  const monthlySavings = report
    ? formatMoney(report.result.totalMonthlySavings)
    : '$—';
  const annualSavings = report
    ? formatMoney(report.result.totalAnnualSavings)
    : '$—';
  const pct = report ? `${report.result.savingsPercentage.toFixed(0)}%` : '—%';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0f172a',
          color: '#ffffff',
          padding: '60px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '4px',
                backgroundColor: '#14b8a6',
              }}
            />
            <span style={{ fontSize: '26px', fontWeight: 700, color: '#e2e8f0' }}>
              LLM Cost Optimizer
            </span>
          </div>
          <span style={{ fontSize: '20px', color: '#94a3b8' }}>
            Powered by Meterline
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <span style={{ fontSize: '24px', color: '#5eead4', fontWeight: 600 }}>
            ESTIMATED MONTHLY SAVINGS ({pct} REDUCTION)
          </span>
          <div style={{ fontSize: '96px', fontWeight: 800, color: '#ffffff', lineHeight: 1 }}>
            {monthlySavings}/mo
          </div>
          <div style={{ fontSize: '30px', color: '#cbd5e1' }}>
            {annualSavings} saved per year
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '48px',
            borderTop: '1px solid #334155',
            paddingTop: '28px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '18px', color: '#94a3b8' }}>Current Spend</span>
            <span style={{ fontSize: '32px', fontWeight: 700, color: '#f8fafc' }}>
              {currentMonthly}/mo
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '18px', color: '#94a3b8' }}>Optimized Spend</span>
            <span style={{ fontSize: '32px', fontWeight: 700, color: '#5eead4' }}>
              {optimizedMonthly}/mo
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '18px', color: '#94a3b8' }}>Workloads Analyzed</span>
            <span style={{ fontSize: '32px', fontWeight: 700, color: '#f8fafc' }}>
              {report ? report.result.lines.length : 0}
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
