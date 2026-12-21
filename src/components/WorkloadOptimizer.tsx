'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Info,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MODELS,
  PROVIDERS,
  TASK_TYPE_LABELS,
  getModelById,
  getModelsByProvider,
} from '@/data/models';
import { optimizeWorkloads } from '@/lib/engine/cost-engine';
import {
  OptimizationSummary,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from '@/lib/types';
import {
  NumericDraftMap,
  NumericFieldKey,
  applyNumericDrafts,
  commitNumericValue,
} from '@/lib/utils/numeric-input';
import { ResultsDashboard } from '@/components/ResultsDashboard';

const STORAGE_KEY = 'llm_cost_optimizer_workloads_v1';

const EXAMPLE_DESCRIPTION =
  'We run a support bot using GPT-4o, around 40k chats monthly, with a long system prompt (~1500 tokens) and 350 output tokens, plus a nightly job that tags 200k tickets using Claude Sonnet 5.5.';

function createDefaultLine(index = 1, idOverride?: string): WorkloadLine {
  return {
    id: idOverride ?? `line-${index}`,
    label: `Workload #${index}`,
    provider: 'openai',
    modelId: 'gpt-4o',
    monthlyRequests: 50000,
    avgInputTokens: 1200,
    avgOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixPct: 40,
    batchEligiblePct: 0,
  };
}

export function normalizeDefaultWorkloadLabels(
  lines: WorkloadLine[]
): WorkloadLine[] {
  return lines.map((line, idx) => {
    if (/^Workload #\d+$/.test(line.label.trim())) {
      return { ...line, label: `Workload #${idx + 1}` };
    }
    return line;
  });
}

export function WorkloadOptimizer() {
  const [workloads, setWorkloads] = useState<WorkloadLine[]>([
    createDefaultLine(1),
  ]);
  const [hydrated, setHydrated] = useState(false);

  // Plain-English AI intake state
  const [description, setDescription] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    type: 'info' | 'warning';
    text: string;
    diagnostic?: string;
  } | null>(null);

  // Results state
  const [summary, setSummary] = useState<OptimizationSummary | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [numericDrafts, setNumericDrafts] = useState<NumericDraftMap>({});

  // Load persisted form state on mount (avoiding synchronous setState in effect)
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const migrated = parsed.map((line: WorkloadLine) => {
              if (getModelById(line.modelId)) return line;
              const fallback =
                getModelsByProvider(line.provider)[0] ?? MODELS[0];
              return { ...line, provider: fallback.provider, modelId: fallback.id };
            });
            setWorkloads(normalizeDefaultWorkloadLabels(migrated));
          }
        }
      } catch {
        // Ignore malformed localStorage
      } finally {
        setHydrated(true);
      }
    });
  }, []);

  // Persist form state across reloads
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
    } catch {
      // Ignore storage quota errors
    }
  }, [workloads, hydrated]);

  async function handleAiParse(e: React.FormEvent) {
    e.preventDefault();
    if (description.trim().length < 10) {
      setAiNotice({
        type: 'warning',
        text: 'Please enter at least 10 characters describing your workload.',
      });
      return;
    }

    setAiLoading(true);
    setAiNotice(null);

    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description }),
      });
      const data = await res.json();

      if (data.ok && Array.isArray(data.workloads) && data.workloads.length > 0) {
        setWorkloads(data.workloads);
        setSummary(null);
        setAiNotice({
          type: 'info',
          text: `Extracted ${data.workloads.length} workload line(s). Fields marked "AI inferred" were estimated—review or edit them below, then click Calculate Savings.`,
        });
      } else {
        setAiNotice({
          type: 'warning',
          text:
            data.error ??
            'Could not parse automatically. Please edit the manual workload form below.',
          diagnostic: data.diagnostic
            ? `${data.diagnostic.category}: ${data.diagnostic.detail}`
            : undefined,
        });
      }
    } catch {
      setAiNotice({
        type: 'warning',
        text: 'AI intake request failed. Switched to manual workload form below.',
      });
    } finally {
      setAiLoading(false);
    }
  }

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    setWorkloads((prev) =>
      prev.map((line) => (line.id === id ? { ...line, ...patch } : line))
    );
    if (summary) setIsStale(true);
  }

  function handleProviderChange(id: string, provider: ProviderId) {
    const providerModels = getModelsByProvider(provider);
    const defaultModel = providerModels[0] ?? MODELS[0];
    updateLine(id, { provider, modelId: defaultModel.id });
  }

  function addLine() {
    setWorkloads((prev) =>
      normalizeDefaultWorkloadLabels([
        ...prev,
        createDefaultLine(
          prev.length + 1,
          `line-${Date.now()}-${prev.length + 1}`
        ),
      ])
    );
    if (summary) setIsStale(true);
  }

  function removeLine(id: string) {
    if (workloads.length <= 1) return;
    setWorkloads((prev) =>
      normalizeDefaultWorkloadLabels(prev.filter((l) => l.id !== id))
    );
    if (summary) setIsStale(true);
  }

  function handleNumericChange(
    id: string,
    field: NumericFieldKey,
    raw: string
  ) {
    setNumericDrafts((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [field]: raw },
    }));
    if (summary) setIsStale(true);

    const trimmed = raw.trim();
    if (trimmed !== '' && Number.isFinite(Number(trimmed))) {
      const currentLine = workloads.find((l) => l.id === id);
      if (currentLine) {
        const committed = commitNumericValue(raw, field, currentLine[field]);
        updateLine(id, { [field]: committed });
      }
    }
  }

  function handleNumericBlur(id: string, field: NumericFieldKey) {
    const raw = numericDrafts[id]?.[field];
    if (raw === undefined) return;

    const currentLine = workloads.find((l) => l.id === id);
    if (currentLine) {
      const committed = commitNumericValue(raw, field, currentLine[field]);
      updateLine(id, { [field]: committed });
    }

    setNumericDrafts((prev) => {
      const lineDrafts = { ...(prev[id] ?? {}) };
      delete lineDrafts[field];
      return { ...prev, [id]: lineDrafts };
    });
  }

  function getNumericDisplayValue(
    line: WorkloadLine,
    field: NumericFieldKey
  ): string {
    const draft = numericDrafts[line.id]?.[field];
    return draft !== undefined ? draft : String(line[field]);
  }

  function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    const committedWorkloads = applyNumericDrafts(workloads, numericDrafts);
    setWorkloads(committedWorkloads);
    setNumericDrafts({});
    const res = optimizeWorkloads(committedWorkloads);
    setSummary(res);
    setIsStale(false);
    setTimeout(() => {
      document
        .getElementById('results')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }

  return (
    <section id="optimizer" className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Interactive Cost Audit
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            1. Describe Your Workload or Enter Numbers Directly
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Use Gemini to extract structured fields from plain English, or
            configure each workload line manually below.
          </p>
        </div>

        {/* Plain-English AI Intake */}
        <form
          onSubmit={handleAiParse}
          className="mt-8 rounded-2xl border border-teal-200 bg-teal-50/40 p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="plain-english-input"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>Plain-English AI Intake (Powered by Gemini 3.5 Flash-Lite)</span>
            </label>
            <button
              type="button"
              onClick={() => setDescription(EXAMPLE_DESCRIPTION)}
              className="text-xs font-semibold text-teal-700 underline-offset-2 hover:underline"
            >
              Insert example description
            </button>
          </div>

          <textarea
            id="plain-english-input"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='e.g. "We run a support bot using GPT-4o, around 40k chats monthly, with a long system prompt and a nightly job that tags 200k tickets."'
            className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {description.length} / 2,000 characters • AI extracts fields only
              (never calculates prices)
            </span>
            <button
              type="submit"
              disabled={aiLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-teal-400" aria-hidden="true" />
              <span>
                {aiLoading ? 'Extracting Fields...' : 'Extract Workload Fields'}
              </span>
            </button>
          </div>

          {aiNotice && (
            <div
              role="status"
              className={`mt-4 flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm ${
                aiNotice.type === 'warning'
                  ? 'border border-amber-200 bg-amber-50 text-amber-900'
                  : 'border border-teal-200 bg-white text-teal-900'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p>{aiNotice.text}</p>
                {aiNotice.diagnostic && (
                  <p className="mt-1 font-mono text-xs text-amber-800">
                    Dev diagnostic: {aiNotice.diagnostic}
                  </p>
                )}
              </div>
            </div>
          )}
        </form>

        {/* Multi-line Manual Workload Form */}
        <form onSubmit={handleCalculate} className="mt-8 space-y-6">
          {workloads.map((line, idx) => {
            const providerModels = getModelsByProvider(line.provider);
            const inferred = new Set(line.inferredFields ?? []);

            const InferredBadge = ({ field }: { field: string }) =>
              inferred.has(field) ? (
                <span className="ml-1.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                  AI inferred
                </span>
              ) : null;

            return (
              <div
                key={line.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      aria-label={`Workload ${idx + 1} name`}
                      value={line.label}
                      onChange={(e) =>
                        updateLine(line.id, { label: e.target.value })
                      }
                      className="rounded-md border border-transparent px-2 py-1 text-base font-bold text-slate-900 hover:border-slate-200 focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  {workloads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor={`${line.id}-provider`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Provider
                      <InferredBadge field="provider" />
                    </label>
                    <select
                      id={`${line.id}-provider`}
                      value={line.provider}
                      onChange={(e) =>
                        handleProviderChange(
                          line.id,
                          e.target.value as ProviderId
                        )
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-model`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Current Model
                      <InferredBadge field="modelId" />
                    </label>
                    <select
                      id={`${line.id}-model`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(line.id, { modelId: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-task`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Task Type
                      <InferredBadge field="taskType" />
                    </label>
                    <select
                      id={`${line.id}-task`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(line.id, {
                          taskType: e.target.value as TaskType,
                        })
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      {Object.entries(TASK_TYPE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-quality`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Quality Requirement
                      <InferredBadge field="qualityRequirement" />
                    </label>
                    <select
                      id={`${line.id}-quality`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(line.id, {
                          qualityRequirement: e.target
                            .value as QualityRequirement,
                        })
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="must_stay_frontier">
                        Must stay frontier
                      </option>
                      <option value="good_enough">Good enough is fine</option>
                      <option value="cheapest_that_works">
                        Cheapest that works
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-requests`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Monthly Requests
                      <InferredBadge field="monthlyRequests" />
                    </label>
                    <input
                      id={`${line.id}-requests`}
                      type="number"
                      min={1}
                      required
                      value={getNumericDisplayValue(line, 'monthlyRequests')}
                      onChange={(e) =>
                        handleNumericChange(
                          line.id,
                          'monthlyRequests',
                          e.target.value
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, 'monthlyRequests')
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-input-tokens`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Avg Input Tokens / Req
                      <InferredBadge field="avgInputTokens" />
                    </label>
                    <input
                      id={`${line.id}-input-tokens`}
                      type="number"
                      min={1}
                      required
                      value={getNumericDisplayValue(line, 'avgInputTokens')}
                      onChange={(e) =>
                        handleNumericChange(
                          line.id,
                          'avgInputTokens',
                          e.target.value
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, 'avgInputTokens')
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <p className="mt-1 text-[11px] text-slate-600">
                      ~750 words = 1,000 tokens
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`${line.id}-output-tokens`}
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Avg Output Tokens / Req
                      <InferredBadge field="avgOutputTokens" />
                    </label>
                    <input
                      id={`${line.id}-output-tokens`}
                      type="number"
                      min={1}
                      required
                      value={getNumericDisplayValue(line, 'avgOutputTokens')}
                      onChange={(e) =>
                        handleNumericChange(
                          line.id,
                          'avgOutputTokens',
                          e.target.value
                        )
                      }
                      onBlur={() =>
                        handleNumericBlur(line.id, 'avgOutputTokens')
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`${line.id}-prefix`}
                        title="Percentage of input tokens shared across requests (e.g. system prompt or RAG docs)"
                        className="flex items-center gap-1 text-xs font-semibold text-slate-700"
                      >
                        <span>Prefix %</span>
                        <Info className="h-3 w-3 text-slate-600" aria-hidden="true" />
                        <InferredBadge field="repeatedPrefixPct" />
                      </label>
                      <input
                        id={`${line.id}-prefix`}
                        type="number"
                        min={0}
                        max={100}
                        value={getNumericDisplayValue(line, 'repeatedPrefixPct')}
                        onChange={(e) =>
                          handleNumericChange(
                            line.id,
                            'repeatedPrefixPct',
                            e.target.value
                          )
                        }
                        onBlur={() =>
                          handleNumericBlur(line.id, 'repeatedPrefixPct')
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`${line.id}-batch`}
                        title="Share of requests that can wait up to 24 hours for async batch processing"
                        className="flex items-center gap-1 text-xs font-semibold text-slate-700"
                      >
                        <span>Batch 24h %</span>
                        <Info className="h-3 w-3 text-slate-600" aria-hidden="true" />
                        <InferredBadge field="batchEligiblePct" />
                      </label>
                      <input
                        id={`${line.id}-batch`}
                        type="number"
                        min={0}
                        max={100}
                        value={getNumericDisplayValue(line, 'batchEligiblePct')}
                        onChange={(e) =>
                          handleNumericChange(
                            line.id,
                            'batchEligiblePct',
                            e.target.value
                          )
                        }
                        onBlur={() =>
                          handleNumericBlur(line.id, 'batchEligiblePct')
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Another Workload Line</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-7 py-3 text-base font-bold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Calculator className="h-5 w-5" aria-hidden="true" />
              <span>Calculate Savings</span>
            </button>
          </div>
        </form>

        {summary && (
          <ResultsDashboard
            workloads={workloads}
            summary={summary}
            isStale={isStale}
          />
        )}
      </div>
    </section>
  );
}
