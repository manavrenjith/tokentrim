"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PRICING_CHECKED_DATE } from "@/data/pricing";
import { calculateWorkloadReport } from "@/lib/cost-engine";
import { SPEND_BANDS, type LeadIntent } from "@/lib/leads/schema";
import { loadWorkloadFromStorage } from "@/lib/storage/workload-storage";
import type { WorkloadLine } from "@/types/workload";
import { ReportDetails, formatUsd } from "./ReportDetails";

export function ResultsView() {
  const [lines, setLines] = useState<WorkloadLine[] | null>(null);
  const [recoveredNotice, setRecoveredNotice] = useState(false);

  // Lead capture form state
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    reportUrl: string;
    emailSent: boolean;
    emailNote?: string;
  } | null>(null);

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

  if (!report || !lines) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-sm text-slate-300">
        Calculating workload breakdown...
      </div>
    );
  }

  const intent: LeadIntent = report.flags.over1000Savings
    ? "meterline_call"
    : report.flags.alreadyEfficient || report.flags.under50Savings
      ? "price_drop_alert"
      : "save_report";

  const ctaHeading =
    intent === "meterline_call"
      ? `Capture another ${formatUsd(report.meterlineSavingsUsd)}/mo with Meterline`
      : intent === "price_drop_alert"
        ? "Tell me when prices drop for my stack"
        : "Save & email your shareable report";

  const ctaDescription =
    intent === "meterline_call"
      ? "Enter your email to save a shareable report URL and request a Meterline committed-capacity call. Your email and company name are never shown on the public link."
      : intent === "price_drop_alert"
        ? report.flags.alreadyEfficient
          ? "Your setup is already efficient—we won't invent savings. Leave your email to save this report and get notified if provider rates drop."
          : `Savings are modest (${formatUsd(report.totalLeverSavingsUsd)}/mo). Leave your email to save this report and get notified when model prices drop.`
        : "Enter your email to get a permanent public URL for this report. Your email and company name are stripped from the public link.";

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || undefined,
          role: role || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          intent,
          workloadLines: lines,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        reportUrl?: string;
        emailSent?: boolean;
        emailNote?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.reportUrl) {
        setSubmitError(data.error ?? "Could not save report. Please try again.");
        return;
      }
      setSavedResult({
        reportUrl: data.reportUrl,
        emailSent: Boolean(data.emailSent),
        emailNote: data.emailNote,
      });
    } catch {
      setSubmitError("Network error saving report. Please try again.");
    } finally {
      setSubmitting(false);
    }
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

      <ReportDetails report={report} />

      {/* Lead capture / Save & share report */}
      <section
        aria-label="Save report or request Meterline call"
        className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
          intent === "meterline_call"
            ? "border-emerald-500/50 bg-emerald-950/30"
            : "border-slate-700 bg-slate-900/80"
        }`}
      >
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-white">{ctaHeading}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {ctaDescription}
          </p>
        </div>

        {savedResult ? (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-slate-950/70 p-4 space-y-2 text-sm"
          >
            <p className="font-semibold text-emerald-300">
              Report saved! Shareable public URL:
            </p>
            <p className="break-all">
              <Link
                href={savedResult.reportUrl}
                className="text-sky-400 underline hover:text-sky-300"
              >
                {savedResult.reportUrl}
              </Link>
            </p>
            {savedResult.emailSent ? (
              <p className="text-xs text-slate-300">
                We also emailed a copy of this link to {email}.
              </p>
            ) : (
              savedResult.emailNote && (
                <p className="text-xs text-amber-300">{savedResult.emailNote}</p>
              )
            )}
          </div>
        ) : (
          <form onSubmit={handleLeadSubmit} className="space-y-4" noValidate>
            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/50 bg-rose-950/50 p-3 text-xs text-rose-200"
              >
                {submitError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="lead-email"
                  className="block text-xs font-medium text-slate-200 mb-1"
                >
                  Work email *
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-company"
                  className="block text-xs font-medium text-slate-200 mb-1"
                >
                  Company (optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Inc."
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-role"
                  className="block text-xs font-medium text-slate-200 mb-1"
                >
                  Role (optional)
                </label>
                <input
                  id="lead-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="CTO / Staff Engineer"
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-emerald-400"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-spend"
                  className="block text-xs font-medium text-slate-200 mb-1"
                >
                  Monthly LLM spend (optional)
                </label>
                <select
                  id="lead-spend"
                  value={monthlySpendBand}
                  onChange={(e) => setMonthlySpendBand(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-emerald-400"
                >
                  <option value="">Select spend band...</option>
                  {SPEND_BANDS.map((band) => (
                    <option key={band} value={band}>
                      {band}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-emerald-300 cursor-pointer"
            >
              {submitting
                ? "Saving..."
                : intent === "meterline_call"
                  ? "Save report & request Meterline call"
                  : intent === "price_drop_alert"
                    ? "Save report & get price-drop alerts"
                    : "Save & email report link"}
            </button>
          </form>
        )}
      </section>

      <div className="pt-2">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-400"
        >
          ← Edit workload
        </Link>
      </div>
    </div>
  );
}
