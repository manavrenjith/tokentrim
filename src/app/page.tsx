import { WorkloadForm } from "@/components/WorkloadForm";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="space-y-3">
          <p className="inline-block text-xs font-medium uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 rounded-full px-3 py-1">
            [Product Name] • Powered by Meterline
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Find out what your LLM API bill actually needs to cost
          </h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Describe your LLM workloads below. We calculate deterministic savings
            across model downgrades, routing, prompt caching, and batch pricing—no
            login required.
          </p>
        </header>

        <WorkloadForm />
      </div>
    </main>
  );
}
