"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PRICING_CHECKED_DATE } from "@/data/pricing";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { loadWorkloadFromStorage } from "@/lib/storage/workload-storage";
import type { WorkloadLine } from "@/types/workload";
import { LeverChart } from "./LeverChart";

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function ResultsView() {
  const [lines, setLines] = useState<WorkloadLine[] | null>(null);
  const [recoveredNotice, setRecoveredNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const loaded = loadWorkloadFromStorage();
      setLines(loaded.lines);
      setRecoveredNotice(loaded.recoveredFromError);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const report = useMemo(() => {
    if (!lines) return null;
    return calculateWorkloadReport(lines, PRICING_CHECKED_DATE);
  }, [lines]);

  if (!report) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-sm text-slate-300">
        Calculating workload breakdown...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {recoveredNotice && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-4 text-sm text-amber-200"
        >
          Saved workload data was outdated or corrupted, so we are showing results
          for a clean default workload.
        </div>
      )}

      {/* Headline numbers */}
      <section aria-label="Headline cost summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Current monthly spend
          </p>
          <p className="mt-2 text-3xl font-semibold text-white tabular-nums">
            {formatUsd(report.currentMonthlyUsd)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Optimised monthly spend
          </p>
          <p className="mt-2 text-3xl font-semibold text-emerald-400 tabular-nums">
            {formatUsd(report.optimisedMonthlyUsd)}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
            Annual savings
          </p>
          <p className="mt-2 text-3xl font-semibold text-emerald-300 tabular-nums">
            {formatUsd(report.annualLeverSavingsUsd)}
          </p>
          <p className="mt-1 text-xs text-emerald-200/80 tabular-nums">
            {formatUsd(report.totalLeverSavingsUsd)}/month before Meterline
          </p>
        </div>
      </section>

      {/* Honest threshold callouts */}
      {report.flags.alreadyEfficient && (
        <section
          aria-label="Already efficient notice"
          className="rounded-2xl border border-slate-700 bg-slate-900/80 p-5 space-y-2"
        >
          <h2 className="text-base font-semibold text-white">
            Your setup is already efficient
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            We could not find a cheaper combination that meets your quality bar
            without inventing savings. You can still watch for future model price
            drops.
          </p>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 text-xs font-medium cursor-not-allowed"
          >
            Tell me when prices drop for my stack (not yet available)
          </button>
        </section>
      )}

      {!report.flags.alreadyEfficient && report.flags.under50Savings && (
        <section
          aria-label="Modest savings notice"
          className="rounded-2xl border border-slate-700 bg-slate-900/80 p-5 space-y-2"
        >
          <h2 className="text-base font-semibold text-white">
            Modest savings under \$50/month
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Your potential savings are {formatUsd(report.totalLeverSavingsUsd)}/month.
            At this volume, switching models may not be worth the migration effort
            unless your traffic grows.
          </p>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-950 text-slate-400 text-xs font-medium cursor-not-allowed"
          >
            Tell me when prices drop for my stack (not yet available)
          </button>
        </section>
      )}

      {report.flags.over1000Savings && (
        <section
          aria-label="Meterline committed capacity offer"
          className="rounded-2xl border border-emerald-500/50 bg-emerald-950/30 p-5 sm:p-6 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white">
                Capture another 20% with Meterline committed capacity
              </h2>
              <p className="text-sm text-slate-300">
                On top of your {formatUsd(report.totalLeverSavingsUsd)}/mo lever
                savings, Meterline&apos;s flat 20% committed-capacity discount
                saves an extra{" "}
                <strong className="text-emerald-300">
                  {formatUsd(report.meterlineSavingsUsd)}/mo
                </strong>{" "}
                (bringing your bill down to{" "}
                <strong className="text-white">
                  {formatUsd(report.afterMeterlineMonthlyUsd)}/mo
                </strong>
                ).
              </p>
            </div>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="shrink-0 min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-500/40 bg-slate-950/80 text-emerald-300/70 text-xs font-medium cursor-not-allowed"
            >
              Book a Meterline call (not yet available)
            </button>
          </div>
        </section>
      )}

      {/* Meterline 20% shown separately for all non-over-1000 cases too */}
      {!report.flags.over1000Savings && (
        <section
          aria-label="Meterline committed capacity estimate"
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-white">
              Meterline 20% committed-capacity discount (shown separately)
            </h2>
            <p className="text-xs text-slate-400">
              Applies to what remains after model choice, caching, and batch: extra{" "}
              {formatUsd(report.meterlineSavingsUsd)}/mo savings →{" "}
              {formatUsd(report.afterMeterlineMonthlyUsd)}/mo final.
            </p>
          </div>
          <span className="text-sm font-semibold text-emerald-400 tabular-nums">
            -{formatUsd(report.meterlineSavingsUsd)}/mo
          </span>
        </section>
      )}

      {/* Chart */}
      <LeverChart
        downgradeUsd={report.downgradeSavingsUsd}
        cachingUsd={report.cachingSavingsUsd}
        batchUsd={report.batchSavingsUsd}
        routingUsd={report.routingSavingsUsd}
      />

      {/* Per-line breakdown & top 3 options */}
      <section aria-label="Per-workload breakdown" className="space-y-6">
        <h2 className="text-xl font-semibold text-white">
          Per-workload breakdown
        </h2>

        {report.lines.map((line) => (
          <article
            key={line.lineId}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-semibold text-white">{line.label}</h3>
                <p className="text-sm text-slate-300 mt-1">{line.reason}</p>
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-xs text-slate-400">
                  {formatUsd(line.currentMonthlyUsd)} →{" "}
                  <span className="text-emerald-400 font-semibold">
                    {formatUsd(line.optimisedMonthlyUsd)}
                  </span>
                  /mo
                </p>
                <p className="text-sm font-semibold text-emerald-300 tabular-nums">
                  Save {formatUsd(line.totalLeverSavingsUsd)}/mo
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-medium uppercase tracking-wider text-slate-400 mb-3">
                Top 3 options for this workload
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-300">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Option
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Tier
                      </th>
                      <th scope="col" className="py-2 pr-3 font-medium text-right">
                        Optimised / mo
                      </th>
                      <th scope="col" className="py-2 font-medium">
                        Trade-off / Reason
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {line.topOptions.map((opt, idx) => (
                      <tr
                        key={`${opt.modelId}-${opt.strategy}-${idx}`}
                        className="border-b border-slate-800/60 last:border-0"
                      >
                        <td className="py-2.5 pr-3 font-medium text-white whitespace-nowrap">
                          {opt.displayName}
                          {opt.strategy === "route" && opt.routedSmallModelId && (
                            <span className="block text-[11px] text-amber-300 font-normal">
                              + {Math.round((opt.routedEasyShare ?? 0) * 100)}% routed
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 capitalize">{opt.qualityTier}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">
                          {formatUsd(opt.optimisedMonthlyUsd)}
                        </td>
                        <td className="py-2.5 text-slate-300">{opt.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Assumptions & price check dates */}
      <section
        aria-label="Assumptions and pricing sources"
        className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 space-y-2 text-xs text-slate-400"
      >
        <h2 className="text-sm font-semibold text-slate-200">
          Assumptions &amp; Pricing Date
        </h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Prices checked:</strong> {report.asOfDate} against official
            provider rate cards (OpenAI, Anthropic, Google Gemini, Mistral AI,
            DeepSeek, Together AI).
          </li>
          <li>
            <strong>Cache hit rate:</strong> Density-dependent Poisson model around
            evenly spread traffic over a 730-hour month, capped at 90% steady-state
            prefix stability. Models with unknown minimum prefix lengths yield
            \$0 caching savings, and caching is skipped if write/storage fees
            exceed read savings.
          </li>
          <li>
            <strong>Batch &amp; stacking:</strong> Batch discounts apply only to
            your 24h-tolerant share and never stack with caching unless officially
            documented.
          </li>
          <li>
            <strong>DeepSeek Peak/Off-Peak:</strong> Time-weighted blend of 20.83%
            Peak (35h/wk UTC) and 79.17% Off-Peak (133h/wk UTC, excluding holidays).
          </li>
          <li>
            <strong>Meterline 20%:</strong> Shown separately on remaining spend
            after deterministic levers.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          ← Edit workload
        </Link>
        <p className="text-xs text-slate-500">
          Shareable public URLs and email reports are not yet available.
        </p>
      </div>
    </div>
  );
}
