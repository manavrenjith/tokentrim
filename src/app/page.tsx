export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-6 py-16">
      <div className="max-w-2xl w-full space-y-6 border border-slate-800 bg-slate-900/60 rounded-2xl p-8">
        <span className="inline-block text-xs font-medium uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 rounded-full px-3 py-1">
          Meterline • Day 1 Placeholder
        </span>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
          LLM Cost Optimizer
        </h1>
        <p className="text-slate-300 text-base leading-relaxed">
          See what you spend on LLM APIs today, which cheaper models meet your
          quality bar, and how much prompt caching, batch pricing, and routing
          could save each month.
        </p>
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
          Status: Day 1 scaffold, type definitions, and verified 6-provider
          pricing catalog are in place. Interactive workload intake and
          deterministic cost engine coming next.
        </div>
      </div>
    </main>
  );
}
