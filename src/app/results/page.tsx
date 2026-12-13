import { ResultsView } from "@/components/ResultsView";

export default function ResultsPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-2">
          <p className="inline-block text-xs font-medium uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 rounded-full px-3 py-1">
            [Product Name] • Cost Breakdown
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Your LLM Cost Optimisation Report
          </h1>
        </header>

        <ResultsView />
      </div>
    </main>
  );
}
