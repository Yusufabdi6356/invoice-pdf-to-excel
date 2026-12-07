"use client";

import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { ISSUE_LABEL } from "@/lib/labels";
import { SAMPLE_FILES, SAMPLE_RECORDS } from "@/lib/samples";
import type { InvoiceCheck, InvoiceRecord, InvoiceStatus, Issue, IssueCode } from "@/lib/types";
import { CHECKS, validateBatch } from "@/lib/validate";
import { RUN_SAMPLES_EVENT } from "./RunSamplesButton";

type Notice = { tone: "info" | "error"; title: string; body: string; files?: string[] };

const money = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Flagged documents first (errors, then warnings), each group in upload order. */
const RANK: Record<InvoiceStatus, number> = { error: 0, warning: 1, passed: 2 };

/** A two-word reason for the status column, taken from the first blocking issue. */
const SHORT_REASON: Partial<Record<IssueCode, string>> = {
  TOTAL_MISMATCH: "Total off",
  LINES_SUBTOTAL_MISMATCH: "Lines off",
  DUPLICATE_INVOICE_NUMBER: "Duplicate",
  MISSING_FIELD: "Missing field",
  INVALID_DATE: "Bad date",
};

function firstIssue(c: InvoiceCheck) {
  return c.issues.find((i) => i.severity === "error") ?? c.issues[0];
}

function reason(c: InvoiceCheck, long = false) {
  if (c.status === "passed") return "Passed";
  const i = firstIssue(c);
  if (c.status === "warning") return long ? ISSUE_LABEL[i.code] : "Warning";
  if (long && i.code === "TOTAL_MISMATCH" && typeof i.expected === "number" && typeof i.actual === "number") {
    return `Total off by ${money(Math.abs(i.expected - i.actual))}`;
  }
  if (long && i.code === "DUPLICATE_INVOICE_NUMBER") return "Duplicate number";
  return SHORT_REASON[i.code] ?? ISSUE_LABEL[i.code];
}

const STATUS_TONE: Record<InvoiceStatus, { cls: string; Icon: typeof Check }> = {
  passed: { cls: "text-pass", Icon: Check },
  warning: { cls: "text-warn", Icon: TriangleAlert },
  error: { cls: "text-coral", Icon: X },
};

function Status({ check, long = false, className = "" }: { check: InvoiceCheck; long?: boolean; className?: string }) {
  const { cls, Icon } = STATUS_TONE[check.status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${cls} ${className}`}>
      <Icon size={15} strokeWidth={2.6} aria-hidden="true" />
      {reason(check, long)}
    </span>
  );
}

/** Fields that carry a blocking issue are set in coral. */
function flagged(check: InvoiceCheck, field: string) {
  return check.issues.some((i) => i.field === field && i.severity === "error");
}

function Flag({ on, children }: { on: boolean; children: React.ReactNode }) {
  return on ? <span className="flag">{children}</span> : <>{children}</>;
}

function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return <p className="text-sm text-pass">Every check passed for this document.</p>;
  }
  return (
    <ul className="space-y-2">
      {issues.map((i, k) => (
        <li key={k} className="flex gap-2 text-sm text-soft">
          {i.severity === "error" ? (
            <X size={16} strokeWidth={2.4} className="mt-0.5 shrink-0 text-coral" aria-label="Error" />
          ) : (
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" aria-label="Warning" />
          )}
          <span>
            <span className="font-semibold text-ink">{ISSUE_LABEL[i.code]}.</span> {i.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

function LineItems({ check }: { check: InvoiceCheck }) {
  const d = check.record.data;
  const totalOff = flagged(check, "total") && check.expectedTotal !== null;
  return (
    <div>
      {d.line_items.length === 0 && <p className="mb-2 text-sm text-soft">No line items were found.</p>}
      <table className="num w-full text-[13px]">
        <caption className="sr-only">Line items for {d.invoice_number ?? check.record.fileName}</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="py-1.5 pr-3 font-normal">Description</th>
            <th className="hidden py-1.5 pr-3 text-right font-normal sm:table-cell">Qty</th>
            <th className="hidden py-1.5 pr-3 text-right font-normal sm:table-cell">Unit price</th>
            <th className="py-1.5 text-right font-normal">Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.line_items.map((li, i) => (
            <tr key={i} className="border-t border-rule align-top">
              <td className="py-1.5 pr-3 font-sans text-sm">
                {li.description}
                {/* On phones, quantity and unit price sit under the description instead of in their own columns. */}
                <span className="num block text-xs text-muted sm:hidden">
                  {li.quantity ?? "—"} x {money(li.unit_price)}
                </span>
              </td>
              <td className="hidden py-1.5 pr-3 text-right sm:table-cell">{li.quantity ?? "—"}</td>
              <td className="hidden py-1.5 pr-3 text-right sm:table-cell">{money(li.unit_price)}</td>
              <td className="py-1.5 text-right whitespace-nowrap">
                <Flag on={check.issues.some((x) => x.field === `line_items[${i}].amount`)}>{money(li.amount)}</Flag>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {[
            { label: "Line items add up to", value: money(check.lineSum), flag: false, strong: true },
            { label: "Subtotal (printed)", value: money(d.subtotal), flag: flagged(check, "subtotal"), strong: false },
            { label: "Tax (printed)", value: money(d.tax), flag: false, strong: false },
            { label: `Total (printed) ${d.currency ?? ""}`, value: money(d.total), flag: flagged(check, "total"), strong: true },
            ...(totalOff ? [{ label: "Total should be", value: money(check.expectedTotal), flag: false, strong: false }] : []),
          ].map((r, k) => (
            <tr key={r.label} className={k === 0 ? "border-t border-line-strong" : ""}>
              <td className={`py-1 pr-3 font-sans text-sm ${r.strong ? "font-semibold" : "text-soft"} sm:hidden`}>{r.label}</td>
              <td className={`hidden py-1 pr-3 font-sans text-sm sm:table-cell ${r.strong ? "font-semibold" : "text-soft"}`} colSpan={3}>
                {r.label}
              </td>
              <td className={`py-1 text-right whitespace-nowrap ${r.strong ? "font-semibold" : ""}`}>
                <Flag on={r.flag}>{r.value}</Flag>
              </td>
            </tr>
          ))}
        </tfoot>
      </table>
    </div>
  );
}

function ToggleLines({
  check,
  isOpen,
  panelId,
  onClick,
}: {
  check: InvoiceCheck;
  isOpen: boolean;
  panelId: string;
  onClick: () => void;
}) {
  const n = check.record.data.line_items.length;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-controls={panelId}
      className="-mx-1 mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm text-soft transition-colors hover:text-ink"
    >
      {isOpen ? "Hide line items" : `Show ${n} line item${n === 1 ? "" : "s"}`}
      <ChevronDown
        size={16}
        className={`transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
        aria-hidden="true"
      />
    </button>
  );
}

const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] bg-lime font-semibold text-lime-ink transition-colors hover:bg-lime-hover disabled:opacity-60";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] border border-line-strong font-medium text-ink transition-colors hover:border-lime hover:text-lime disabled:opacity-60";

// Real findings for the bundled samples, shown before anything is run.
const SAMPLE_FINDINGS = validateBatch(SAMPLE_RECORDS).checks.filter((c) => c.status !== "passed");

export function Extractor({ live }: { live: boolean }) {
  const [records, setRecords] = useState<InvoiceRecord[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<null | "upload" | "export">(null);
  const [progress, setProgress] = useState("");
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const result = useMemo(() => validateBatch(records), [records]);
  const ordered = useMemo(
    () => result.checks.map((c, i) => ({ c, i })).sort((a, b) => RANK[a.c.status] - RANK[b.c.status] || a.i - b.i).map((x) => x.c),
    [result],
  );
  const flaggedChecks = ordered.filter((c) => c.status !== "passed");
  const passedChecks = ordered.filter((c) => c.status === "passed");
  const hasResults = records.length > 0;

  const goToResults = () =>
    requestAnimationFrame(() => document.getElementById("results")?.scrollIntoView({ block: "start" }));

  function runSamples() {
    setNotice(null);
    setRecords(SAMPLE_RECORDS);
    setOpen(new Set(SAMPLE_RECORDS.filter((r) => r.id === "sample-3").map((r) => r.id)));
    goToResults();
  }

  // The hero's "Run sample invoices" button lives outside this component and asks for a run by event.
  const runRef = useRef(runSamples);
  runRef.current = runSamples;
  useEffect(() => {
    const onRun = () => runRef.current();
    window.addEventListener(RUN_SAMPLES_EVENT, onRun);
    return () => window.removeEventListener(RUN_SAMPLES_EVENT, onRun);
  }, []);

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleFiles(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    const pdfs = files.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    const skipped = files.filter((f) => !pdfs.includes(f)).map((f) => f.name);
    if (pdfs.length === 0) {
      setNotice({ tone: "error", title: "Only PDF files can be read", body: "None of the files you added is a PDF.", files: skipped });
      return;
    }

    setBusy("upload");
    setNotice(null);
    const added: InvoiceRecord[] = [];
    const failed: string[] = [];
    try {
      for (const [i, file] of pdfs.entries()) {
        setProgress(`Reading ${i + 1} of ${pdfs.length}: ${file.name}`);
        const form = new FormData();
        form.append("file", file);
        let res: Response;
        try {
          res = await fetch("/api/extract", { method: "POST", body: form });
        } catch {
          failed.push(`${file.name}: the server could not be reached.`);
          continue;
        }
        const body = await res.json().catch(() => ({}));
        if (res.status === 503 && body.error === "live_mode_off") {
          setNotice({
            tone: "info",
            title: "Live extraction needs an API key",
            body: "This server is running in demo mode, so uploaded PDFs are not read. Set ANTHROPIC_API_KEY on the server to turn on live extraction, or run the six sample invoices to see the full check and export.",
            files: pdfs.map((f) => f.name),
          });
          return;
        }
        if (!res.ok) {
          failed.push(`${file.name}: ${body.message ?? `error ${res.status}`}`);
          continue;
        }
        added.push({ id: `live-${Date.now()}-${i}`, fileName: file.name, source: "live", data: body.data });
      }
      if (added.length) {
        setRecords((prev) => [...prev, ...added]);
        goToResults();
      }
      if (failed.length || skipped.length) {
        setNotice({
          tone: "error",
          title: `${failed.length + skipped.length} file${failed.length + skipped.length === 1 ? "" : "s"} could not be read`,
          body: added.length ? `${added.length} other file${added.length === 1 ? " was" : "s were"} added to the results.` : "Nothing was added.",
          files: [...failed, ...skipped.map((s) => `${s}: not a PDF.`)],
        });
      }
    } finally {
      setBusy(null);
      setProgress("");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function download() {
    setBusy("export");
    setNotice(null);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoices: records }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? `The server returned ${res.status}.`);
      }
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "invoices.xlsx";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setNotice({ tone: "error", title: "The spreadsheet could not be built", body: e instanceof Error ? e.message : "Try again." });
    } finally {
      setBusy(null);
    }
  }

  const { documents, error, warning, issues } = result.counts;

  return (
    <>
      <section id="extract" className="mx-auto max-w-[1240px] scroll-mt-20 px-[18px] py-10 md:px-8">
        <div className="grid gap-8 rounded-[20px] border border-line bg-well p-5 md:grid-cols-12 md:p-8">
          <div className="min-w-0 md:col-span-7">
            <h2 className="font-display text-[26px] font-extrabold tracking-[-0.02em] md:text-[32px]">Add invoices</h2>
            <p className="mt-2 max-w-[36rem] text-soft">
              PDF invoices and receipts, one or many at once, up to 4 MB each.
              {live ? " Each file is read by the Claude API on the server." : " This copy runs in demo mode, so start with the samples."}
            </p>

            <label
              htmlFor={inputId}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void handleFiles(e.dataTransfer.files);
              }}
              className={`mt-6 flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-[var(--radius-panel)] border-2 border-dashed px-6 py-8 text-center transition-colors focus-within:border-lime focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-lime ${
                dragging ? "border-lime bg-lime-wash" : "border-line-strong bg-panel hover:border-lime"
              }`}
            >
              {busy === "upload" ? (
                <LoaderCircle size={28} className="animate-spin text-lime motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <Upload size={28} strokeWidth={1.8} className="text-lime" aria-hidden="true" />
              )}
              <span className="font-semibold">{busy === "upload" ? progress : "Drop PDFs here or choose files"}</span>
              <span className="text-sm text-soft">Vendor, number, date, currency, line items, subtotal, tax and total</span>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                aria-label="Choose PDF invoices"
                accept="application/pdf,.pdf"
                multiple
                className="sr-only"
                disabled={busy !== null}
                onChange={(e) => void handleFiles(e.target.files)}
              />
            </label>

            <div aria-live="polite">
              {notice && (
                <div
                  role={notice.tone === "error" ? "alert" : "status"}
                  className={`rise mt-4 flex gap-3 rounded-[var(--radius-panel)] border p-4 ${
                    notice.tone === "error" ? "border-coral-edge bg-coral-card" : "border-lime-edge bg-lime-wash"
                  }`}
                >
                  {notice.tone === "error" ? (
                    <X size={20} className="mt-0.5 shrink-0 text-coral" aria-hidden="true" />
                  ) : (
                    <KeyRound size={20} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">{notice.title}</p>
                    <p className="mt-1 text-sm text-soft">{notice.body}</p>
                    {notice.files && notice.files.length > 0 && (
                      <ul className="num mt-2 space-y-0.5 text-xs text-muted">
                        {notice.files.map((f) => (
                          <li key={f} className="break-all">
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    {notice.tone === "info" && (
                      <button type="button" onClick={runSamples} className={`${primaryBtn} mt-3 min-h-11 px-4 text-sm`}>
                        Try sample invoices
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="min-w-0 md:col-span-5 md:border-l md:border-line md:pl-8">
            <h3 className="font-display text-lg font-extrabold">Sample batch</h3>
            <p className="mt-1 text-sm text-soft">
              Six PDFs from fictional vendors in three currencies. Two have problems planted in them. Open any file to
              compare it with the extracted values.
            </p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {SAMPLE_FILES.map((s, i) => (
                <li key={s.fileName}>
                  <a href={s.href} target="_blank" rel="noopener" className="group flex min-h-11 items-center gap-3 rounded-md py-2 text-sm transition-transform duration-200 hover:translate-x-1">
                    <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium group-hover:underline">{s.vendor}</span>{" "}
                      <span className="num text-xs text-muted">{s.number}</span>
                      {SAMPLE_FILES.findIndex((x) => x.number && x.number === s.number) < i && (
                        <span className="num ml-2 rounded-full border border-coral-edge px-1.5 py-px text-[10px] text-coral">resent duplicate</span>
                      )}
                    </span>
                    <ExternalLink size={14} className="shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-lime" aria-label="opens in a new tab" />
                  </a>
                </li>
              ))}
            </ul>
            <button type="button" onClick={runSamples} disabled={busy !== null} className={`${primaryBtn} mt-5 min-h-12 w-full px-5`}>
              Try sample invoices
            </button>
          </aside>
        </div>
      </section>

      <section id="results" className="mx-auto max-w-[1240px] scroll-mt-20 px-[18px] pt-6 pb-[88px] md:px-8 md:pt-10" aria-labelledby="results-title">
        <div className="mb-[18px] flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 id="results-title" className="font-display text-[26px] font-extrabold tracking-[-0.02em] md:text-[32px]">
              Results
            </h2>
            <p className="mt-1 text-sm text-soft md:mt-1.5 md:text-base" aria-live="polite">
              {!hasResults ? (
                "Nothing checked yet."
              ) : (
                <>
                  {documents}
                  <span className="max-md:hidden"> document{documents === 1 ? "" : "s"}</span> read
                  {error > 0 ? (
                    <>
                      {" · "}
                      <span className="font-semibold text-coral">{error} need{error === 1 ? "s" : ""} a look</span>
                    </>
                  ) : warning === 0 ? (
                    <>
                      {" · "}
                      <span className="font-semibold text-pass">all passed</span>
                    </>
                  ) : null}
                  {warning > 0 && (
                    <>
                      {" · "}
                      <span className="font-semibold text-warn">{warning} with warnings</span>
                    </>
                  )}
                  <span className="hidden md:inline">
                    {" · "}
                    {issues} issue{issues === 1 ? "" : "s"} found
                  </span>
                </>
              )}
            </p>
          </div>
          {hasResults && (
            <div className="flex shrink-0 gap-2 md:gap-3">
              <button
                type="button"
                onClick={() => {
                  setRecords([]);
                  setOpen(new Set());
                  setNotice(null);
                }}
                disabled={busy !== null}
                className={`${ghostBtn} size-12 md:size-auto md:min-h-12 md:px-4`}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span className="max-md:sr-only">Clear</span>
              </button>
              <button type="button" onClick={download} disabled={busy !== null} className={`${primaryBtn} size-12 md:size-auto md:min-h-12 md:px-5`}>
                {busy === "export" ? (
                  <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                ) : (
                  <Download size={18} strokeWidth={2.2} aria-hidden="true" />
                )}
                <span className="max-md:sr-only">{busy === "export" ? "Building spreadsheet" : "Download .xlsx"}</span>
              </button>
            </div>
          )}
        </div>

        {!hasResults ? (
          <div className="rounded-[var(--radius-panel)] border border-dashed border-line-strong p-5 md:p-6">
            <p className="font-semibold">Preview: what the checks find in the sample batch</p>
            <ul className="mt-4 divide-y divide-line border-y border-line" aria-label="Example findings">
              {SAMPLE_FINDINGS.map((c) => (
                <li key={c.record.id} className="grid gap-1 py-3 text-sm md:grid-cols-[14rem_1fr] md:gap-4">
                  <span className="font-medium">
                    {c.record.data.vendor} <span className="num text-xs text-muted">{c.record.data.invoice_number}</span>
                  </span>
                  <span className="text-coral">{c.issues[0].message}</span>
                </li>
              ))}
            </ul>
            <button type="button" onClick={runSamples} className={`${primaryBtn} mt-5 min-h-12 px-5`}>
              Try sample invoices
            </button>
          </div>
        ) : (
          <div className="rise">
            {/* Desktop and tablet: a dark table, flagged rows first, each row opens to its issues and line items. */}
            <div className="hidden overflow-x-auto rounded-[var(--radius-panel)] border border-line bg-well md:block">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <caption className="sr-only">Extracted invoices with validation status, flagged documents first</caption>
                <thead>
                  <tr className="text-left text-xs tracking-[0.06em] text-muted uppercase">
                    <th className="w-14 py-4 pl-3" aria-label="Details" />
                    <th className="px-4 py-4 font-semibold">Status</th>
                    <th className="px-4 py-4 font-semibold">Vendor</th>
                    <th className="px-4 py-4 font-semibold">Invoice</th>
                    <th className="px-4 py-4 font-semibold">Date</th>
                    <th className="py-4 pr-5 pl-4 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((c) => {
                    const d = c.record.data;
                    const isOpen = open.has(c.record.id);
                    const panelId = `detail-${c.record.id}`;
                    const totalOff = flagged(c, "total") && c.expectedTotal !== null;
                    return (
                      <Fragment key={c.record.id}>
                        <tr className={`border-t border-rule align-top ${c.status === "error" ? "bg-coral-row" : ""}`}>
                          <td className="py-2.5 pl-3">
                            <button
                              type="button"
                              onClick={() => toggle(c.record.id)}
                              aria-expanded={isOpen}
                              aria-controls={panelId}
                              aria-label={`${isOpen ? "Hide" : "Show"} details for ${d.invoice_number ?? c.record.fileName}`}
                              className="inline-flex size-11 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-panel hover:text-ink"
                            >
                              <ChevronDown
                                size={18}
                                className={`transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                aria-hidden="true"
                              />
                            </button>
                          </td>
                          <td className="px-4 py-4" data-status>
                            <Status check={c} />
                          </td>
                          <td className="px-4 py-4">
                            <Flag on={flagged(c, "vendor")}>{d.vendor ?? "Missing"}</Flag>
                            <span className="num mt-0.5 block max-w-[18rem] truncate text-xs text-muted">{c.record.fileName}</span>
                          </td>
                          <td className="num px-4 py-4 whitespace-nowrap">
                            <Flag on={flagged(c, "invoice_number")}>{d.invoice_number ?? "Missing"}</Flag>
                          </td>
                          <td className="num px-4 py-4 whitespace-nowrap">
                            <Flag on={flagged(c, "invoice_date")}>{d.invoice_date ?? "Missing"}</Flag>
                          </td>
                          <td className="num py-4 pr-5 pl-4 text-right whitespace-nowrap">
                            <Flag on={flagged(c, "total")}>
                              {money(d.total)} {d.currency ?? ""}
                            </Flag>
                            {totalOff && <span className="block text-xs text-muted">should be {money(c.expectedTotal)}</span>}
                            {flagged(c, "subtotal") && <span className="block text-xs text-muted">subtotal does not match lines</span>}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr id={panelId} className="border-t border-rule bg-[#0f1318]">
                            <td />
                            <td colSpan={5} className="px-4 pt-4 pb-6">
                              <div className="grid gap-8 lg:grid-cols-[1fr_1.25fr]">
                                <div>
                                  <h4 className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Checks</h4>
                                  <IssueList issues={c.issues} />
                                </div>
                                <div>
                                  <h4 className="mb-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase">Line items</h4>
                                  <LineItems check={c} />
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Phones: flagged cards first with the reason up top, then compact passed cards. */}
            <ul className="grid gap-3 md:hidden" aria-label="Checked documents, flagged first">
              {flaggedChecks.map((c) => {
                const d = c.record.data;
                const isOpen = open.has(c.record.id);
                const panelId = `m-detail-${c.record.id}`;
                const totalOff = flagged(c, "total") && c.expectedTotal !== null;
                const others = c.issues.filter((i) => !(totalOff && i.code === "TOTAL_MISMATCH"));
                const isError = c.status === "error";
                return (
                  <li
                    key={c.record.id}
                    data-card
                    data-status={c.status}
                    className={`rounded-[var(--radius-panel)] border p-4 ${isError ? "border-coral-edge bg-coral-card" : "border-[#4d4020] bg-panel"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Status check={c} long className="text-[13px]" />
                      <span className="num truncate text-xs text-muted">
                        <Flag on={flagged(c, "invoice_number")}>{d.invoice_number ?? "No number"}</Flag>
                      </span>
                    </div>
                    <p className="mt-2 text-[17px] font-semibold">
                      <Flag on={flagged(c, "vendor")}>{d.vendor ?? "Vendor missing"}</Flag>
                    </p>
                    {totalOff ? (
                      <div className="num mt-3 grid gap-1.5 text-[13px]">
                        <div className="flex justify-between px-2.5 text-soft">
                          <span>Lines + tax</span>
                          <span>{money(c.expectedTotal)}</span>
                        </div>
                        <div className="flex justify-between rounded-lg bg-coral-cell px-2.5 py-2">
                          <span>Printed total</span>
                          <span className="font-semibold text-coral">{money(d.total)}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="num mt-1.5 text-sm text-soft">
                        <Flag on={flagged(c, "invoice_date")}>{d.invoice_date ?? "no date"}</Flag> ·{" "}
                        <Flag on={flagged(c, "total")}>
                          {money(d.total)} {d.currency ?? ""}
                        </Flag>
                      </p>
                    )}
                    {others.length > 0 && (
                      <div className="mt-3">
                        <IssueList issues={others} />
                      </div>
                    )}
                    <ToggleLines check={c} isOpen={isOpen} panelId={panelId} onClick={() => toggle(c.record.id)} />
                    {isOpen && (
                      <div id={panelId} className="mt-1">
                        <LineItems check={c} />
                      </div>
                    )}
                  </li>
                );
              })}

              {passedChecks.length > 0 && (
                <li className="mt-2.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                  Passed
                </li>
              )}
              {passedChecks.map((c) => {
                const d = c.record.data;
                const isOpen = open.has(c.record.id);
                const panelId = `m-detail-${c.record.id}`;
                return (
                  <li key={c.record.id} data-card data-status={c.status} className="rounded-[var(--radius-panel)] border border-line bg-panel px-4 pt-3.5 pb-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold">{d.vendor}</p>
                        <p className="mt-1 inline-flex items-center gap-1 text-xs text-pass">
                          <Check size={13} strokeWidth={2.6} aria-hidden="true" />
                          all {CHECKS.length} checks passed
                        </p>
                      </div>
                      <span className="num shrink-0 text-sm whitespace-nowrap">
                        {money(d.total)} {d.currency ?? ""}
                      </span>
                    </div>
                    <ToggleLines check={c} isOpen={isOpen} panelId={panelId} onClick={() => toggle(c.record.id)} />
                    {isOpen && (
                      <div id={panelId} className="mt-1 pb-3">
                        <LineItems check={c} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <p className="mt-4 text-[13px] text-muted">
              The download has three sheets: Invoices (one row per document with its status), Line Items, and Issues
              (each problem with the expected and printed value). Sample vendors are fictional.
            </p>
          </div>
        )}
      </section>
    </>
  );
}
