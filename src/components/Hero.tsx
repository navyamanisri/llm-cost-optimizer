import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-slate-50 via-white to-white py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deterministic Math • Verified 2026 Provider Pricing • No Login</span>
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Stop overpaying for frontier models on every request
          </h1>

          <p className="mt-5 text-lg leading-relaxed text-slate-600 sm:text-xl">
            Benchmark model downgrades, prompt caching, batch discounts, and
            smart routing across six major LLM providers in under two minutes.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="#optimizer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:w-auto"
            >
              <span>Calculate Your Savings</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="#how-it-works"
              className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              See How Levers Stack
            </a>
          </div>

          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>OpenAI, Anthropic, Gemini, Mistral, DeepSeek &amp; Groq</span>
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>Zero double-counted savings</span>
            </li>
            <li className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>Shareable privacy-stripped reports</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
