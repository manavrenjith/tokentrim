import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportDetails, formatUsd } from "@/components/ReportDetails";
import { SupabaseLeadsStore, buildPublicReport } from "@/lib/leads/store";

async function fetchPublicReport(id: string) {
  const store = new SupabaseLeadsStore();
  const row = await store.getReportById(id);
  if (!row) return null;
  return buildPublicReport(row);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const data = await fetchPublicReport(id);
  if (!data) {
    return {
      title: "Report Not Found — TokenTrim",
    };
  }

  const annual = formatUsd(data.report.annualLeverSavingsUsd);
  const monthly = formatUsd(data.report.totalLeverSavingsUsd);
  const title = `Save ${annual}/yr on LLM APIs — TokenTrim Report`;
  const description = `Current spend ${formatUsd(data.report.currentMonthlyUsd)}/mo → optimised ${formatUsd(data.report.optimisedMonthlyUsd)}/mo (${monthly}/mo savings).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

async function PublicReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await fetchPublicReport(id);
  if (!data) {
    notFound();
  }
  return <ReportDetails report={data.report} />;
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-2">
          <p className="inline-block text-xs font-medium uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 rounded-full px-3 py-1">
            TokenTrim • Public Cost Report
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            LLM Cost Optimisation Report
          </h1>
          <p className="text-xs text-slate-400">
            Recomputed deterministically on the server. Email and company name are
            stripped from all public report URLs.
          </p>
        </header>

        <Suspense
          fallback={
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-sm text-slate-300">
              Loading report...
            </div>
          }
        >
          <PublicReportContent params={params} />
        </Suspense>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-emerald-300"
          >
            Calculate your own LLM savings →
          </Link>
        </div>
      </div>
    </main>
  );
}
