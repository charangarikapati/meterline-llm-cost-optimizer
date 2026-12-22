import { ImageResponse } from "next/og";
import { selectOne } from "@/lib/db";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Meterline savings report";

function money(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let annual = 0;
  let current = 0;
  let optimised = 0;
  try {
    const row = await selectOne<{ payload: { annualSavingUsd: number; currentUsd: number; optimisedUsd: number } }>(
      "reports",
      `id=eq.${encodeURIComponent(id)}`,
    );
    annual = Number(row?.payload?.annualSavingUsd ?? 0);
    current = Number(row?.payload?.currentUsd ?? 0);
    optimised = Number(row?.payload?.optimisedUsd ?? 0);
  } catch {
    // A missing report still renders a card, just with zeroes.
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0b0c",
          color: "#fafafa",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 4, color: "#a3a3a3" }}>METERLINE</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 34, color: "#a3a3a3" }}>Potential savings a year</div>
          <div style={{ display: "flex", fontSize: 132, fontWeight: 700 }}>{money(annual)}</div>
        </div>
        <div style={{ display: "flex", gap: 56, fontSize: 30, color: "#d4d4d4" }}>
          <div style={{ display: "flex" }}>Today {money(current)}/mo</div>
          <div style={{ display: "flex" }}>Optimised {money(optimised)}/mo</div>
        </div>
      </div>
    ),
    size,
  );
}
