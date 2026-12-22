"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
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

function FieldLabel({ children, estimated }: { children: ReactNode; estimated?: boolean }) {
  return (
    <span className="text-xs font-medium text-neutral-700">
      {children}
      {estimated ? (
        <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
          estimated
        </span>
      ) : null}
    </span>
  );
}

function PercentInput({
  value,
  onChange,
  label,
  hint,
  estimated,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
  hint: string;
  estimated?: boolean;
}) {
  return (
    <label className="block">
      <FieldLabel estimated={estimated}>{label}</FieldLabel>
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
  estimated,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
  hint?: string;
  suffix?: string;
  estimated?: boolean;
}) {
  return (
    <label className="block">
      <FieldLabel estimated={estimated}>{label}</FieldLabel>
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
  inferred = [],
}: {
  line: WorkloadLine;
  index: number;
  onChange: (next: WorkloadLine) => void;
  onRemove: () => void;
  canRemove: boolean;
  inferred?: string[];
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
          estimated={inferred.includes("requestsPerMonth")}
          value={line.requestsPerMonth}
          onChange={(next) => onChange({ ...line, requestsPerMonth: next })}
        />
        <NumberInput
          label="Average input tokens per request"
          estimated={inferred.includes("inputTokensPerRequest")}
          value={line.inputTokensPerRequest}
          onChange={(next) => onChange({ ...line, inputTokensPerRequest: next })}
        />
        <NumberInput
          label="Average output tokens per request"
          estimated={inferred.includes("outputTokensPerRequest")}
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
          estimated={inferred.includes("prefixShare")}
          value={line.prefixShare}
          onChange={(next) => onChange({ ...line, prefixShare: next })}
          hint="Share of input that is the same every call: system prompt, shared context."
        />
        <PercentInput
          label="Can wait 24 hours"
          estimated={inferred.includes("waitShare")}
          value={line.waitShare}
          onChange={(next) => onChange({ ...line, waitShare: next })}
          hint="Share of traffic that is not urgent and can use batch pricing."
        />
      </div>

      {inferred.some((field) => ["modelId", "taskType", "quality"].includes(field)) ? (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Estimated from your description:{" "}
          {inferred
            .filter((field) => ["modelId", "taskType", "quality"].includes(field))
            .map((field) =>
              field === "modelId" ? "the model" : field === "taskType" ? "the task type" : "the quality bar",
            )
            .join(", ")}
          . Check them before you trust the number.
        </p>
      ) : null}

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

type ExtractedLine = { line: WorkloadLine; inferred: string[] };

function IntakeBox({
  onExtract,
  enabled,
}: {
  onExtract: (lines: ExtractedLine[], notes: string[]) => void;
  enabled: boolean | null;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotes([]);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ description: text }),
      });
      const data = (await response.json()) as {
        ok: boolean;
        lines?: ExtractedLine[];
        notes?: string[];
        error?: string;
      };
      if (!data.ok || !data.lines) {
        setError(data.error ?? "Could not read that. Fill the form in below instead.");
        return;
      }
      onExtract(data.lines, data.notes ?? []);
      setNotes(data.notes ?? []);
    } catch {
      setError("The model did not answer, so the form below still works.");
    } finally {
      setBusy(false);
    }
  }

  if (enabled === false) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Describe it in plain English</h2>
        <p className="mt-1 text-xs text-neutral-600">
          Normally you would type something like &ldquo;a support bot on GPT-class models, 40k chats a
          month, plus a nightly tagging job&rdquo; and the form below would fill itself in.
        </p>
        <p className="mt-3 rounded-md border border-dashed border-neutral-300 bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-600">
          This box is switched off in this build: reading plain English needs a model key, and none is
          wired up here. Nothing below depends on it. Fill the form in by hand and you get the same
          report, worked out by code you can read.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <h2 className="text-sm font-semibold text-neutral-900">Describe it in plain English</h2>
      <p className="mt-1 text-xs text-neutral-600">
        For example: &ldquo;We run a support bot on GPT-class models, about 40k chats a month, long system
        prompt, and a nightly job that tags 200k tickets.&rdquo; We fill the form in below and mark
        anything we had to estimate. Nothing is calculated until you press the button.
      </p>
      <form className="mt-3 space-y-2" onSubmit={submit}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={3}
          maxLength={1200}
          placeholder="What do you run, on which model, and how much?"
          disabled={enabled !== true}
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm disabled:bg-neutral-50"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy || !text.trim() || enabled !== true}
            className="rounded-md bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            {busy ? "Reading it…" : "Fill the form from this"}
          </button>
          <span className="text-[11px] text-neutral-500">
            AI reads the text once. If it fails, the manual form stays exactly as it is.
          </span>
        </div>
      </form>
      {error ? (
        <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>
      ) : null}
      {notes.length > 0 ? (
        <ul className="mt-2 space-y-1 rounded-md bg-neutral-50 px-3 py-2 text-xs text-neutral-700">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SaveReportForm({
  report,
  enabled,
  emailReady,
}: {
  report: Report;
  enabled: boolean | null;
  emailReady: boolean;
}) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [band, setBand] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ url: string; emailSent: boolean; emailNote: string | null } | null>(
    null,
  );

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          company,
          role,
          spendBand: band || undefined,
          report,
        }),
      });
      const data = (await response.json()) as {
        ok: boolean;
        url?: string;
        emailSent?: boolean;
        emailNote?: string | null;
        error?: string;
      };
      if (!data.ok || !data.url) {
        setError(data.error ?? "Could not save it just now.");
        return;
      }
      setSaved({ url: data.url, emailSent: Boolean(data.emailSent), emailNote: data.emailNote ?? null });
    } catch {
      setError("Could not save it just now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (enabled === false) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-neutral-900">Save this report</h3>
        <p className="mt-1 rounded-md border border-dashed border-neutral-300 bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-600">
          Shared links are switched off in this build: a public report page needs a storage key, and
          none is wired up here. The numbers above are the whole report, and your entries are kept in
          this browser. Connect storage and this turns into a link plus one email.
        </p>
      </div>
    );
  }

  if (saved) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <h3 className="text-sm font-semibold text-emerald-900">Saved</h3>
        <p className="mt-1 text-xs text-emerald-800">
          This link is public and leaves your email and company out:{" "}
          <a className="underline" href={saved.url}>
            {saved.url}
          </a>
        </p>
        <p className="mt-1 text-xs text-emerald-800">
          {saved.emailSent
            ? "The link is in your inbox."
            : saved.emailNote
              ? `Email not sent (${saved.emailNote}), but the link above works.`
              : "The link above works."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-neutral-900">Save this report</h3>
      <p className="mt-1 text-xs text-neutral-600">
        Email me the link. It gets its own public page with a preview card you can paste anywhere;
        your email and company stay off it.
      </p>
      <form className="mt-3 space-y-2" onSubmit={submit}>
        <input
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@company.com"
          className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            placeholder="Company (optional)"
            maxLength={120}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <input
            value={role}
            onChange={(event) => setRole(event.target.value)}
            placeholder="Role (optional)"
            maxLength={120}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
          <select
            value={band}
            onChange={(event) => setBand(event.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Spend a month (optional)</option>
            <option value="under-100">Under $100</option>
            <option value="100-1000">$100 to $1,000</option>
            <option value="1000-10000">$1,000 to $10,000</option>
            <option value="over-10000">Over $10,000</option>
            <option value="not-sure">Not sure</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-neutral-300"
          >
            {busy ? "Saving…" : "Email me the link"}
          </button>
          <span className="text-[11px] text-neutral-500">
            {emailReady ? "No login, no newsletter, one email." : "Saved as a link you can copy; email is not wired up in this build."}
          </span>
        </div>
      </form>
      {error ? (
        <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>
      ) : null}
    </div>
  );
}

export default function Home({
  intake,
  saving,
  email,
}: {
  intake: boolean;
  saving: boolean;
  email: boolean;
}) {
  const [lines, setLines] = useState<WorkloadLine[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [inferred, setInferred] = useState<Record<string, string[]>>({});
  // `email` is read by the save card once storage is on; kept in the props so
  // the server, not the browser, decides what this build can do.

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
        <IntakeBox
          enabled={intake}
          onExtract={(extracted, _notes) => {
            setLines(extracted.map((entry) => entry.line));
            setInferred(
              Object.fromEntries(extracted.map((entry) => [entry.line.id, entry.inferred])),
            );
            setReport(null);
          }}
        />
      </section>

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
              inferred={inferred[line.id] ?? []}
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
              <SaveReportForm report={report} enabled={saving} emailReady={email} />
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
