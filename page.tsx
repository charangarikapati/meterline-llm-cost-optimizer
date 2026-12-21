"use client";

import { useEffect, useMemo, useState } from "react";
import { formatUsd } from "@/lib/cost";
import { findModel } from "@/lib/models";
import { LEVER_ORDER } from "@/lib/levers";
import {
  emptyLine,
  modelsForProvider,
  lineIsValid,
  parseLines,
  providerOptions,
  serialiseLines,
  STORAGE_KEY,
  TASK_TYPES,
  QUALITY_LEVELS,
  validateLine,
} from "@/lib/workload";
import type { WorkloadLine } from "@/lib/workload";
import { buildReport, headlineNumbers } from "@/lib/report";
import type { Report } from "@/lib/report";

const LEVER_LABELS: Record<string, string> = {
  downgrade: "Model downgrade",
  routing: "Routing",
  caching: "Prompt caching",
  batch: "Batch pricing",
  committed: "Committed capacity",
};

function PercentInput({
  value,
  onChange,
  label,
  hint,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-neutral-700">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input
          type="number"
          min={0}
          max={100}
          step={5}
          value={Math.round(value * 100)}
          onChange={(event) => {
            const raw = Number(event.target.value);
            const safe = Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : 0;
            onChange(safe / 100);
          }}
          className="w-20 rounded-md border border-neutral-300 px-2 py-1.5 text-sm tabular-nums"
        />
        <span className="text-xs text-neutral-500">%</span>
      </span>
      <span className="mt-1 block text-[11px] leading-snug text-neutral-500">{hint}</span>
    </label>
  );
}

function NumberInput({
  value,
  onChange,
  label,
  hint,
  suffix,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
  hint?: string;
  suffix?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-neutral-700">{label}</span>
      <span className="mt-1 flex items-center gap-2">
        <input
          type="number"
          min={0}
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => {
            const raw = Number(event.target.value);
            onChange(Number.isFinite(raw) ? Math.max(0, raw) : 0);
          }}
          className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm tabular-nums"
        />
        {suffix ? <span className="text-xs text-neutral-500">{suffix}</span> : null}
      </span>
      {hint ? (
        <span className="mt-1 block text-[11px] leading-snug text-neutral-500">{hint}</span>
      ) : null}
    </label>
  );
}

function LineCard({
  line,
  index,
  onChange,
  onRemove,
  canRemove,
}: {
  line: WorkloadLine;
  index: number;
  onChange: (next: WorkloadLine) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const errors = validateLine(line);
  const providers = useMemo(() => providerOptions(), []);
  const currentModel = findModel(line.modelId);
  const provider = currentModel?.provider ?? providers[0]?.id ?? "openai";
  const models = modelsForProvider(provider);

  return (
    <fieldset className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
            Line {index + 1}
          </span>
          <input
            value={line.label}
            onChange={(event) => onChange({ ...line, label: event.target.value })}
            className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm font-medium"
            placeholder="Chat assistant"
          />
        </div>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="mt-5 rounded-md px-2 py-1 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
          >
            Remove
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Provider</span>
          <select
            value={provider}
            onChange={(event) => {
              const next = modelsForProvider(event.target.value)[0];
              if (next) onChange({ ...line, modelId: next.id });
            }}
            className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            {providers.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Current model</span>
          <select
            value={line.modelId}
            onChange={(event) => onChange({ ...line, modelId: event.target.value })}
            className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.displayName} ({model.tier})
              </option>
            ))}
          </select>
        </label>

        <NumberInput
          label="Requests per month"
          value={line.requestsPerMonth}
          onChange={(next) => onChange({ ...line, requestsPerMonth: next })}
        />
        <NumberInput
          label="Average input tokens per request"
          value={line.inputTokensPerRequest}
          onChange={(next) => onChange({ ...line, inputTokensPerRequest: next })}
        />
        <NumberInput
          label="Average output tokens per request"
          value={line.outputTokensPerRequest}
          onChange={(next) => onChange({ ...line, outputTokensPerRequest: next })}
        />

        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Task type</span>
          <select
            value={line.taskType}
            onChange={(event) =>
              onChange({ ...line, taskType: event.target.value as WorkloadLine["taskType"] })
            }
            className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            {TASK_TYPES.map((task) => (
              <option key={task.id} value={task.id}>
                {task.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-neutral-700">Quality requirement</span>
          <select
            value={line.quality}
            onChange={(event) =>
              onChange({ ...line, quality: event.target.value as WorkloadLine["quality"] })
            }
            className="mt-1 w-full rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            {QUALITY_LEVELS.map((level) => (
              <option key={level.id} value={level.id}>
                {level.label}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-[11px] leading-snug text-neutral-500">
            {QUALITY_LEVELS.find((level) => level.id === line.quality)?.hint}
          </span>
        </label>

        <PercentInput
          label="Repeated prefix"
          value={line.prefixShare}
          onChange={(next) => onChange({ ...line, prefixShare: next })}
          hint="Share of input that is the same every call: system prompt, shared context."
        />
        <PercentInput
          label="Can wait 24 hours"
          value={line.waitShare}
          onChange={(next) => onChange({ ...line, waitShare: next })}
          hint="Share of traffic that is not urgent and can use batch pricing."
        />
      </div>

      {Object.keys(errors).length > 0 ? (
        <ul className="mt-3 space-y-1 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {Object.entries(errors).map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}

function LeverChart({ report }: { report: Report }) {
  const max = Math.max(...report.leverTotals.map((entry) => entry.usd), 1);
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-neutral-900">
        What each lever contributes
      </h3>
      <p className="mt-1 text-xs text-neutral-500">
        Monthly saving from each step, applied in this order so nothing is counted twice.
      </p>
      <ul className="mt-4 space-y-3">
        {report.leverTotals.map((entry) => (
          <li key={entry.lever}>
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium text-neutral-700">
                {LEVER_LABELS[entry.lever] ?? entry.lever}
              </span>
              <span className="tabular-nums text-neutral-600">{formatUsd(entry.usd)}</span>
            </div>
            <div className="mt-1 h-2.5 w-full rounded-full bg-neutral-100">
              <div
                className="h-2.5 rounded-full bg-emerald-500"
                style={{ width: `${Math.max((entry.usd / max) * 100, entry.usd > 0 ? 3 : 0)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LineResult({ report, index }: { report: Report["lines"][number]; index: number }) {
  const currentModel = findModel(report.line.modelId);
  const finalModel = findModel(report.plan.final.parts[0].model);
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold text-neutral-900">
          {index + 1}. {report.line.label}
        </h4>
        <span className="text-xs text-neutral-500">
          {report.line.requestsPerMonth.toLocaleString("en-US")} requests a month
        </span>
      </div>

      <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <div className="text-[11px] uppercase tracking-wide text-neutral-500">Today</div>
          <div className="font-medium text-neutral-900">
            {currentModel?.displayName ?? report.line.modelId}
          </div>
          <div className="tabular-nums text-neutral-600">{formatUsd(report.currentUsd)} / mo</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-neutral-500">Optimised</div>
          <div className="font-medium text-neutral-900">
            {finalModel?.displayName ?? report.plan.final.parts[0].model}
          </div>
          <div className="tabular-nums text-neutral-600">{formatUsd(report.optimisedUsd)} / mo</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wide text-neutral-500">Saving</div>
          <div className="font-semibold text-emerald-700 tabular-nums">
            {formatUsd(report.monthlySavingUsd)} / mo
          </div>
          <div className="text-xs text-neutral-500 tabular-nums">
            {formatUsd(report.monthlySavingUsd * 12)} a year
          </div>
        </div>
      </div>

      <p className="mt-3 rounded-md bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-700">
        {report.reason}
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-neutral-500">
              <th className="pb-1 font-medium">Top three options</th>
              <th className="pb-1 font-medium">Monthly</th>
              <th className="pb-1 font-medium">Tier</th>
              <th className="pb-1 font-medium">Trade-off</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {report.alternatives.map((option) => (
              <tr key={option.model.id}>
                <td className="py-1.5 pr-3 font-medium text-neutral-800">
                  {option.model.displayName}
                  <span className="ml-1 text-neutral-400">({option.model.providerName})</span>
                </td>
                <td className="py-1.5 pr-3 tabular-nums text-neutral-700">
                  {formatUsd(option.monthlyUsd)}
                </td>
                <td className="py-1.5 pr-3 text-neutral-600">{option.model.tier}</td>
                <td className="py-1.5 text-neutral-600">{option.tradeoff}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EmailSignup({ title, blurb, cta }: { title: string; blurb: string; cta: string }) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-neutral-900">{title}</h3>
      <p className="mt-1 text-xs text-neutral-600">{blurb}</p>
      {done ? (
        <p className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          Saved on this device. Email delivery is wired in the next build.
        </p>
      ) : (
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (!email.includes("@")) return;
            setDone(true);
          }}
        >
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
          >
            {cta}
          </button>
        </form>
      )}
    </div>
  );
}

export default function Home() {
  const [lines, setLines] = useState<WorkloadLine[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = parseLines(window.localStorage.getItem(STORAGE_KEY));
    setLines(stored.length > 0 ? stored : [emptyLine()]);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(STORAGE_KEY, serialiseLines(lines));
  }, [lines, hydrated]);

  const allValid = lines.length > 0 && lines.every(lineIsValid);
  const headline = report ? headlineNumbers(report) : null;

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          Meterline
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-neutral-900">
          What is your LLM workload actually costing you?
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          Describe each job you run, and see the monthly bill, the levers that would bring it
          down, and what each one is worth. Every price is read from the provider&apos;s own
          pricing page; the maths is deterministic, so you can check it.
        </p>
      </header>

      <section className="mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Your workload
          </h2>
          <button
            type="button"
            onClick={() => {
              setLines([emptyLine()]);
              setReport(null);
            }}
            className="text-xs font-medium text-neutral-500 hover:text-neutral-800"
          >
            Start over
          </button>
        </div>

        <div className="mt-3 space-y-4">
          {lines.map((line, index) => (
            <LineCard
              key={line.id}
              line={line}
              index={index}
              canRemove={lines.length > 1}
              onChange={(next) =>
                setLines((current) => current.map((item) => (item.id === next.id ? next : item)))
              }
              onRemove={() =>
                setLines((current) => current.filter((item) => item.id !== line.id))
              }
            />
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setLines((current) => [...current, emptyLine()])}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Add another line
          </button>
          <button
            type="button"
            disabled={!allValid}
            onClick={() => setReport(buildReport(lines))}
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            Calculate my savings
          </button>
          <span className="text-xs text-neutral-500">
            {allValid
              ? "Your entries are kept in this browser."
              : "Fix the highlighted fields to calculate."}
          </span>
        </div>
      </section>

      {report && headline ? (
        <section className="mt-10 space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="text-[11px] uppercase tracking-wide text-neutral-500">
                Current monthly spend
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-neutral-900">
                {headline.current}
              </div>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="text-[11px] uppercase tracking-wide text-neutral-500">
                Optimised monthly spend
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-neutral-900">
                {headline.optimised}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-[11px] uppercase tracking-wide text-emerald-700">
                Annual saving
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-emerald-800">
                {headline.annual}
              </div>
            </div>
          </div>

          {report.headline === "meterline" ? (
            <div className="rounded-xl border border-emerald-300 bg-emerald-600 p-5 text-white">
              <h3 className="text-lg font-semibold">
                That is {formatUsd(report.monthlySavingUsd)} a month on the table
              </h3>
              <p className="mt-1 text-sm text-emerald-50">
                The levers above are the ones you can pull yourself. Meterline adds committed
                capacity on top and keeps the prices current as they change, which is where the
                rest of the saving sits.
              </p>
              <a
                href="mailto:hello@meterline.dev?subject=Meterline%20call"
                className="mt-3 inline-block rounded-md bg-white px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                Book a 20-minute call
              </a>
            </div>
          ) : null}

          {report.headline === "nothing" ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900">
                You are already close to the floor
              </h3>
              <p className="mt-1 text-sm text-neutral-600">
                Nothing here is worth moving: the best lever saves {formatUsd(report.monthlySavingUsd)}{" "}
                a month, which is not worth the engineering time. We would rather tell you that
                than invent a saving.
              </p>
            </div>
          ) : null}

          {report.headline === "modest" ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900">
                A modest saving, worth taking
              </h3>
              <p className="mt-1 text-sm text-neutral-600">
                {formatUsd(report.monthlySavingUsd)} a month, {formatUsd(report.annualSavingUsd)} a
                year. Small enough to do yourself; we would not sell you a call for this.
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-4">
              {report.lines.map((entry, index) => (
                <LineResult key={entry.line.id} report={entry} index={index} />
              ))}
            </div>
            <div className="space-y-4">
              <LeverChart report={report} />
              {report.headline === "nothing" || report.headline === "modest" ? (
                <EmailSignup
                  title="Tell me when prices drop for my stack"
                  blurb="We will email you when a model in your stack changes price, so you can re-run this."
                  cta="Notify me"
                />
              ) : null}
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-neutral-500">
            Prices are the standard published rates checked on the date in PRICING_SOURCES.md.
            Caching assumes the repeated prefix is served from cache; batch pricing applies only
            to the share of traffic you said can wait. Committed capacity is a flat 20% off list
            price, applied last. Levers run in a fixed order so the same dollar is never counted
            twice.
          </p>
        </section>
      ) : null}

      <footer className="mt-12 border-t border-neutral-200 pt-4 text-xs text-neutral-500">
        {LEVER_ORDER.length} levers,{" "}
        {providerOptions().reduce((sum, option) => sum + modelsForProvider(option.id).length, 0)} models from{" "}
        {providerOptions().length} providers. Meterline is a fictional company built for this
        assignment.
      </footer>
    </main>
  );
}
