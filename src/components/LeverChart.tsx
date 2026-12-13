interface LeverChartProps {
  downgradeUsd: number;
  cachingUsd: number;
  batchUsd: number;
  routingUsd: number;
}

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function LeverChart({
  downgradeUsd,
  cachingUsd,
  batchUsd,
  routingUsd,
}: LeverChartProps) {
  const items = [
    { label: "Model downgrade", value: downgradeUsd, color: "bg-emerald-400" },
    { label: "Prompt caching", value: cachingUsd, color: "bg-sky-400" },
    { label: "Batch pricing", value: batchUsd, color: "bg-violet-400" },
    { label: "Smart routing", value: routingUsd, color: "bg-amber-400" },
  ];

  const total = items.reduce((acc, item) => acc + item.value, 0);
  const max = Math.max(...items.map((i) => i.value), 1);

  return (
    <figure className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 space-y-5">
      <figcaption className="space-y-1">
        <h2 className="text-lg font-semibold text-white">
          Monthly savings by lever
        </h2>
        <p className="text-xs text-slate-400">
          Applied in order (model choice, then caching on the chosen model, then
          batch) with zero double-counting. Meterline&apos;s 20% is shown separately.
        </p>
      </figcaption>

      <div className="space-y-3" aria-hidden="true">
        {items.map((item) => {
          const widthPct = total > 0 ? Math.max((item.value / max) * 100, item.value > 0 ? 3 : 0) : 0;
          return (
            <div key={item.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">{item.label}</span>
                <span className="text-slate-200 tabular-nums">
                  {formatUsd(item.value)}/mo
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                <div
                  className={`h-full rounded-full ${item.color}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Text alternative for screen readers and exact tabular inspection */}
      <div className="overflow-x-auto pt-2 border-t border-slate-800">
        <table className="w-full text-left text-xs text-slate-300">
          <caption className="sr-only">
            Text table of monthly savings contributed by each optimisation lever
          </caption>
          <thead>
            <tr className="text-slate-400 border-b border-slate-800">
              <th scope="col" className="py-1.5 pr-4 font-medium">
                Lever
              </th>
              <th scope="col" className="py-1.5 pr-4 font-medium text-right">
                Monthly savings
              </th>
              <th scope="col" className="py-1.5 font-medium text-right">
                Share of savings
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const share = total > 0 ? (item.value / total) * 100 : 0;
              return (
                <tr key={item.label} className="border-b border-slate-800/60 last:border-0">
                  <td className="py-1.5 pr-4">{item.label}</td>
                  <td className="py-1.5 pr-4 text-right tabular-nums">
                    {formatUsd(item.value)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {share.toFixed(1)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
