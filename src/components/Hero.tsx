import { ArrowRight, CheckCircle2, ShieldCheck, TrendingDown } from 'lucide-react';

const PROVIDERS_LIST = [
  'OpenAI',
  'Anthropic',
  'Google Gemini',
  'Mistral AI',
  'DeepSeek',
  'Groq',
];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-slate-50 via-white to-white py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deterministic Math • Verified Provider Pricing • No Login</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Stop overpaying for frontier models on every request
            </h1>

            <p className="mt-4 text-lg leading-relaxed text-slate-600">
              Benchmark model downgrades, prompt caching, batch discounts, and
              smart routing across six major LLM providers in under two minutes.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <a
                href="#optimizer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <span>Calculate Your Savings</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                See How Levers Stack
              </a>
            </div>

            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span>Zero double-counted savings</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span>Cache-write &amp; hit-rate aware</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span>Privacy-stripped public URLs</span>
              </li>
            </ul>

            <div className="mt-8 border-t border-slate-200 pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Supported Providers
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {PROVIDERS_LIST.map((name) => (
                  <span
                    key={name}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Illustrative Example Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                  Illustrative Example
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  Sample Stack
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-slate-600">Current Monthly Spend</span>
                  <span className="font-mono text-lg font-bold text-slate-900">
                    $1,920/mo
                  </span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-slate-600">
                    Optimized (Before Meterline)
                  </span>
                  <span className="font-mono text-lg font-bold text-teal-700">
                    $148/mo
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs">
                <div className="flex justify-between text-slate-700">
                  <span>1. Model Downgrade (GPT-4o → GPT-4o-mini)</span>
                  <span className="font-mono font-semibold text-slate-900">-$1,640</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>2. Prompt Caching (60% prefix, 85% hits)</span>
                  <span className="font-mono font-semibold text-slate-900">-$78</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>3. 24h Batch API (Nightly jobs)</span>
                  <span className="font-mono font-semibold text-slate-900">-$54</span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
                <div className="flex items-center gap-2 text-xs font-medium text-teal-300">
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  <span>Projected Annual Savings</span>
                </div>
                <span className="font-mono text-lg font-extrabold">$21,264/yr</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
