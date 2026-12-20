import { Layers, Lock, LineChart, Zap } from 'lucide-react';

const FAQS = [
  {
    q: 'Is my data stored?',
    a: 'Your workload inputs are saved locally in your browser so you never lose progress on reload. Nothing is sent to our database unless you explicitly click "Save & Share Report". Even then, public report URLs strip your email and company name completely.',
  },
  {
    q: 'How accurate is this?',
    a: 'Every per-token, cached-input, and batch rate is sourced from official provider pricing pages (checked December 2026). Savings are computed deterministically in TypeScript—never guessed by an LLM—and we apply levers sequentially so savings are never double-counted.',
  },
  {
    q: 'Why does the order of optimization levers matter?',
    a: 'If you downgrade a workload from a flagship model to a mid-tier model, you cannot claim prompt-caching savings at the old flagship rate. We apply Model Downgrade first, then Prompt Caching on the target model, then 24-hour Batch Discounts, and finally Smart Routing on remaining real-time traffic.',
  },
  {
    q: 'What is Meterline committed capacity?',
    a: 'Meterline (our sponsor platform for this tool) aggregates API demand to offer committed-use capacity at an assumed 20% discount off list rates, alongside a routing gateway. We show this 20% discount separately so you can evaluate list-price optimizations independently.',
  },
  {
    q: 'What if I do not know my exact token counts?',
    a: 'Use the Plain-English AI Intake box at the top of the calculator. Describe your workload in normal sentences and Gemini will estimate structured token counts and mark every inferred field so you can review and adjust before calculating.',
  },
];

export function LandingSections() {
  return (
    <>
      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How the optimizer works
            </h2>
            <p className="mt-2 text-base text-slate-600">
              AI parses your description; deterministic code does the math.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Describe or enter workloads',
                body: 'Paste a plain-English description of your bots and batch jobs, or configure each workload line manually with full control over tokens, prefix cache %, and batch eligibility.',
              },
              {
                step: '02',
                title: 'Sequential lever waterfall',
                body: 'Our TypeScript engine evaluates Model Downgrade, Prompt Caching, 24-hour Batching, and Smart Routing in strict order—eliminating phantom, double-counted savings.',
              },
              {
                step: '03',
                title: 'Compare & share the audit',
                body: 'Inspect top-three model alternatives with quality tiers, export a privacy-stripped public link for your team, or lock in committed-capacity discounts.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <span className="font-mono text-xs font-bold text-teal-700">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Layers,
                title: '6 Providers, 3 Tiers Each',
                desc: 'Flagship, mid-tier, and smallest models across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq.',
              },
              {
                icon: LineChart,
                title: 'Task-Specific Quality Tiers',
                desc: 'Models are ranked per task (chat, classification, summarisation, code, RAG, agentic) so you never downgrade blindly.',
              },
              {
                icon: Zap,
                title: 'Plain-English AI Intake',
                desc: 'Powered by Gemini with strict Zod validation and automatic fallback to the manual form if anything fails.',
              },
              {
                icon: Lock,
                title: 'Privacy-First Sharing',
                desc: 'Shareable /r/ links show workloads and savings while stripping email addresses and company names.',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="flex flex-col">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Transparency */}
      <section
        id="pricing"
        className="border-t border-slate-200 bg-slate-900 py-16 text-white sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-teal-400">
                Pricing Transparency
              </span>
              <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
                Free to audit. Honest when you are already optimized.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-300">
                LLM Cost Optimizer is 100% free with no account required. If your
                stack saves less than $50/month, we tell you honestly instead of
                inventing savings.
              </p>
            </div>
            <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-6">
              <h3 className="text-base font-bold text-white">
                How Meterline makes money
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                For teams spending enough to save $1,000+/month, Meterline offers
                committed-capacity contracts (modeled here at an assumed flat 20%
                discount) and an intelligent routing gateway. You see both
                list-price optimizations and the optional Meterline discount
                separately.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Frequently Asked Questions
          </h2>
          <dl className="mt-10 space-y-6 divide-y divide-slate-200">
            {FAQS.map((item) => (
              <div key={item.q} className="pt-6 first:pt-0">
                <dt className="text-base font-bold text-slate-900">{item.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-slate-500 sm:flex-row sm:px-6">
          <p>
            <strong className="text-slate-800">LLM Cost Optimizer</strong> by
            Meterline (fictional company for Credex assignment)
          </p>
          <p>All provider rates verified December 20, 2026.</p>
        </div>
      </footer>
    </>
  );
}
