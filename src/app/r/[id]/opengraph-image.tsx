import { ImageResponse } from "next/og";
import { SupabaseLeadsStore, buildPublicReport } from "@/lib/leads/store";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

function fmt(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const store = new SupabaseLeadsStore();
  const row = await store.getReportById(id);
  const data = row ? buildPublicReport(row) : null;

  const annual = data ? fmt(data.report.annualLeverSavingsUsd) : "$0";
  const current = data ? fmt(data.report.currentMonthlyUsd) : "$0";
  const optimised = data ? fmt(data.report.optimisedMonthlyUsd) : "$0";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#020617",
          color: "#f8fafc",
          padding: "64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            fontSize: 24,
            color: "#34d399",
            fontWeight: 600,
          }}
        >
          TokenTrim • Powered by Meterline
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 32, color: "#94a3b8" }}>
            Potential Annual LLM API Savings
          </div>
          <div style={{ fontSize: 96, fontWeight: 700, color: "#34d399" }}>
            {annual}/yr
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 48,
            fontSize: 28,
            color: "#cbd5e1",
            borderTop: "2px solid #1e293b",
            paddingTop: 28,
          }}
        >
          <div>Current: {current}/mo</div>
          <div>Optimised: {optimised}/mo</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
