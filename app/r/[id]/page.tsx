import type { Metadata } from "next";
import { dbConfig, selectOne } from "@/lib/db";
import { formatUsd } from "@/lib/cost";

export const dynamic = "force-dynamic";

type PublicReport = {
  currentUsd: number;
  optimisedUsd: number;
  monthlySavingUsd: number;
  annualSavingUsd: number;
  headline: string;
  lines: {
    label: string;
    modelId: string;
    currentUsd: number;
    optimisedUsd: number;
    monthlySavingUsd: number;
    reason: string;
  }[];
};

async function loadReport(id: string): Promise<PublicReport | null> {
  try {
    const row = await selectOne<{ payload: PublicReport }>("reports", `id=eq.${encodeURIComponent(id)}`);
    return row?.payload ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const report = await loadReport(id);
  const title = report
    ? `${formatUsd(report.annualSavingUsd)} a year on LLM costs`
    : "Meterline report";
  const description = report
    ? `Current spend ${formatUsd(report.currentUsd)} a month, optimised ${formatUsd(report.optimisedUsd)}.`
    : "A shared Meterline LLM cost report.";
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!dbConfig()) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p className="text-xs uppercase tracking-wide text-neutral-500">Meterline report</p>
        <h1 className="mt-2 text-2xl font-semibold">Saved report links are switched off in this build</h1>
        <p className="mt-3 text-neutral-600">
          A shared link needs a storage key, and none is wired up here, so there is nothing at this
          address. The calculator itself runs in full:{" "}
          <a className="underline" href="/">
            run your own numbers
          </a>
          .
        </p>
      </main>
    );
  }

  const report = await loadReport(id);

  if (!report) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold">This report is not here</h1>
        <p className="mt-3 text-neutral-600">
          The link may be wrong, or the report was never saved.{" "}
          <a className="underline" href="/">
            Run your own numbers
          </a>
          .
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-xs uppercase tracking-wide text-neutral-500">Meterline report</p>
      <h1 className="mt-2 text-3xl font-semibold tabular-nums">
        {formatUsd(report.annualSavingUsd)} a year of potential savings
      </h1>
      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">Spend today</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{formatUsd(report.currentUsd)}</dd>
        </div>
        <div className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">Optimised</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{formatUsd(report.optimisedUsd)}</dd>
        </div>
        <div className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-xs text-neutral-500">Saving a month</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{formatUsd(report.monthlySavingUsd)}</dd>
        </div>
      </dl>

      <table className="mt-8 w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-neutral-500">
          <tr>
            <th className="py-2">Workload</th>
            <th className="py-2">Model</th>
            <th className="py-2 text-right">Today</th>
            <th className="py-2 text-right">Optimised</th>
          </tr>
        </thead>
        <tbody>
          {report.lines.map((line, index) => (
            <tr key={`${line.label}-${index}`} className="border-t border-neutral-200 align-top">
              <td className="py-3 pr-3">
                <div className="font-medium">{line.label}</div>
                <div className="text-neutral-600">{line.reason}</div>
              </td>
              <td className="py-3 pr-3 font-mono text-xs">{line.modelId}</td>
              <td className="py-3 text-right tabular-nums">{formatUsd(line.currentUsd)}</td>
              <td className="py-3 text-right tabular-nums">{formatUsd(line.optimisedUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-10 text-sm text-neutral-600">
        Numbers only: this shared view leaves out the email and company of whoever saved it.{" "}
        <a className="underline" href="/">
          Run your own
        </a>
        .
      </p>
    </main>
  );
}
