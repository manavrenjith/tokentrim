"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MODEL_PRICING, PROVIDER_METADATA } from "@/data/pricing";
import {
  EXAMPLE_WORKLOAD_LINES,
  createDefaultWorkloadLine,
  loadWorkloadFromStorage,
  saveWorkloadToStorage,
  validateWorkloadLines,
} from "@/lib/storage/workload-storage";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/types/workload";

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat / Assistant",
  classification: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic: "Agentic / Multi-step",
};

const QUALITY_LABELS: Record<QualityRequirement, { label: string; hint: string }> = {
  must_stay_frontier: {
    label: "Must stay frontier",
    hint: "Keeps your frontier model or routes only simple requests to a small model.",
  },
  good_enough: {
    label: "Good enough is fine",
    hint: "Allows downgrading to mid-tier models that meet the task quality bar.",
  },
  cheapest_that_works: {
    label: "Cheapest that works",
    hint: "Allows downgrading to the lowest-cost model verified for this task.",
  },
};

export function WorkloadForm() {
  const router = useRouter();
  const [lines, setLines] = useState<WorkloadLine[]>(() => [
    createDefaultWorkloadLine(1),
  ]);
  const [hydrated, setHydrated] = useState(false);
  const [recoveredNotice, setRecoveredNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loaded = loadWorkloadFromStorage();
      setLines(loaded.lines);
      setRecoveredNotice(loaded.recoveredFromError);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveWorkloadToStorage(lines);
  }, [lines, hydrated]);

  function updateLine(index: number, patch: Partial<WorkloadLine>) {
    setFormError(null);
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  }

  function handleProviderChange(index: number, provider: ProviderId) {
    const firstModel = MODEL_PRICING.find((m) => m.provider === provider);
    updateLine(index, {
      provider,
      modelId: firstModel ? firstModel.id : "",
    });
  }

  function addLine() {
    setFormError(null);
    setLines((prev) => [
      ...prev,
      createDefaultWorkloadLine(prev.length + 1),
    ]);
  }

  function removeLine(index: number) {
    setFormError(null);
    setLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }

  function loadExample() {
    setFormError(null);
    setRecoveredNotice(false);
    setLines(EXAMPLE_WORKLOAD_LINES);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = validateWorkloadLines(lines);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    saveWorkloadToStorage(res.lines);
    router.push("/results");
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <p className="text-sm font-medium text-slate-200">
            Want to see an example first?
          </p>
          <p className="text-xs text-slate-400">
            Loads a 40k/mo GPT-6.3 Astra support bot + 200k/mo batchable ticket tagger.
          </p>
        </div>
        <button
          type="button"
          onClick={loadExample}
          className="min-h-[44px] px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-950/50 text-emerald-300 text-sm font-medium hover:bg-emerald-900/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 transition-colors cursor-pointer"
        >
          Load example workload
        </button>
      </div>

      {recoveredNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/40 p-4 text-sm text-amber-200"
        >
          <p>
            Saved workload data from an earlier session was outdated or corrupted,
            so we reset the form to a clean default.
          </p>
          <button
            type="button"
            onClick={() => setRecoveredNotice(false)}
            className="shrink-0 min-h-[36px] px-2.5 py-1 rounded border border-amber-500/40 text-xs font-medium hover:bg-amber-900/40 focus-visible:outline-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/50 bg-rose-950/50 p-4 text-sm text-rose-200"
        >
          {formError}
        </div>
      )}

      <div className="space-y-6">
        {lines.map((line, index) => {
          const providerModels = MODEL_PRICING.filter(
            (m) => m.provider === line.provider,
          );
          const prefixId = `line-${index}`;

          return (
            <fieldset
              key={line.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <legend className="text-base font-semibold text-white">
                  Workload Line {index + 1}
                </legend>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(index)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:border-rose-500/60 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-400 cursor-pointer"
                  >
                    Remove line
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${prefixId}-label`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Workload name
                  </label>
                  <input
                    id={`${prefixId}-label`}
                    type="text"
                    required
                    value={line.label}
                    onChange={(e) => updateLine(index, { label: e.target.value })}
                    placeholder="e.g. Customer support bot"
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-provider`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Current provider
                  </label>
                  <select
                    id={`${prefixId}-provider`}
                    value={line.provider}
                    onChange={(e) =>
                      handleProviderChange(index, e.target.value as ProviderId)
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {PROVIDER_METADATA[p].name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-model`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Current model
                  </label>
                  <select
                    id={`${prefixId}-model`}
                    value={line.modelId}
                    onChange={(e) => updateLine(index, { modelId: e.target.value })}
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.tier})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-requests`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Requests per month
                  </label>
                  <input
                    id={`${prefixId}-requests`}
                    type="number"
                    min={0}
                    step={100}
                    value={line.requestsPerMonth}
                    onChange={(e) =>
                      updateLine(index, {
                        requestsPerMonth: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-task`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Task type
                  </label>
                  <select
                    id={`${prefixId}-task`}
                    value={line.taskType}
                    onChange={(e) =>
                      updateLine(index, { taskType: e.target.value as TaskType })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    {TASK_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TASK_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-input-tokens`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Average input tokens / request
                  </label>
                  <input
                    id={`${prefixId}-input-tokens`}
                    type="number"
                    min={1}
                    step={50}
                    aria-describedby={`${prefixId}-tokens-help`}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateLine(index, {
                        avgInputTokens: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                  <p id={`${prefixId}-tokens-help`} className="mt-1 text-xs text-slate-400">
                    Rule of thumb: 750 English words ≈ 1,000 tokens.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-output-tokens`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Average output tokens / request
                  </label>
                  <input
                    id={`${prefixId}-output-tokens`}
                    type="number"
                    min={0}
                    step={25}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateLine(index, {
                        avgOutputTokens: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${prefixId}-quality`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Quality requirement
                  </label>
                  <select
                    id={`${prefixId}-quality`}
                    aria-describedby={`${prefixId}-quality-help`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateLine(index, {
                        qualityRequirement: e.target.value as QualityRequirement,
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  >
                    {QUALITY_REQUIREMENTS.map((q) => (
                      <option key={q} value={q}>
                        {QUALITY_LABELS[q].label}
                      </option>
                    ))}
                  </select>
                  <p id={`${prefixId}-quality-help`} className="mt-1 text-xs text-slate-400">
                    {QUALITY_LABELS[line.qualityRequirement].hint}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-prefix-share`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Repeated prompt prefix (%)
                  </label>
                  <input
                    id={`${prefixId}-prefix-share`}
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    aria-describedby={`${prefixId}-prefix-help`}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateLine(index, {
                        repeatedPrefixShare: Math.min(
                          1,
                          Math.max(0, (Number(e.target.value) || 0) / 100),
                        ),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                  <p id={`${prefixId}-prefix-help`} className="mt-1 text-xs text-slate-400">
                    Share of input tokens that stay identical across calls (system prompt, few-shot examples).
                  </p>
                </div>

                <div>
                  <label
                    htmlFor={`${prefixId}-batch-share`}
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Requests that can wait 24h (%)
                  </label>
                  <input
                    id={`${prefixId}-batch-share`}
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    aria-describedby={`${prefixId}-batch-help`}
                    value={Math.round(line.batchEligibleShare * 100)}
                    onChange={(e) =>
                      updateLine(index, {
                        batchEligibleShare: Math.min(
                          1,
                          Math.max(0, (Number(e.target.value) || 0) / 100),
                        ),
                      })
                    }
                    className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                  />
                  <p id={`${prefixId}-batch-help`} className="mt-1 text-xs text-slate-400">
                    Async jobs (nightly tagging, offline summaries) can use 50%-off Batch APIs.
                  </p>
                </div>

                <div className="sm:col-span-2 flex flex-col sm:flex-row gap-4 pt-1">
                  <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={line.alreadyUsesCaching}
                      onChange={(e) =>
                        updateLine(index, { alreadyUsesCaching: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                    />
                    Already using prompt caching
                  </label>

                  <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-sm text-slate-200">
                    <input
                      type="checkbox"
                      checked={line.alreadyUsesBatch}
                      onChange={(e) =>
                        updateLine(index, { alreadyUsesBatch: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                    />
                    Already using batch pricing
                  </label>
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={addLine}
          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-slate-200 text-sm font-medium hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 cursor-pointer"
        >
          + Add workload line
        </button>

        <button
          type="submit"
          className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 transition-colors cursor-pointer"
        >
          Calculate savings →
        </button>
      </div>
    </form>
  );
}
