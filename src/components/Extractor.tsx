"use client";

import {
  ChevronDown,
  CircleCheck,
  CircleX,
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { Fragment, useId, useMemo, useRef, useState } from "react";
import { ISSUE_LABEL, STATUS_LABEL } from "@/lib/labels";
import { SAMPLE_FILES, SAMPLE_RECORDS } from "@/lib/samples";
import type { InvoiceCheck, InvoiceRecord, InvoiceStatus, Issue } from "@/lib/types";
import { validateBatch } from "@/lib/validate";

type Notice = { tone: "info" | "error"; title: string; body: string; files?: string[] };

const money = (n: number | null) =>
  n === null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const STATUS_STYLE: Record<InvoiceStatus, { cls: string; Icon: typeof CircleCheck }> = {
  passed: { cls: "bg-ok-soft text-ok", Icon: CircleCheck },
  warning: { cls: "bg-warn-soft text-warn", Icon: TriangleAlert },
  error: { cls: "bg-bad-soft text-bad", Icon: CircleX },
};

function StatusPill({ status }: { status: InvoiceStatus }) {
  const { cls, Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${cls}`}>
      <Icon size={14} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Fields that carry an issue get the highlighter mark, the same one used on the hero invoice. */
function flagged(check: InvoiceCheck, field: string) {
  return check.issues.some((i) => i.field === field && i.severity === "error");
}

function Flag({ on, children }: { on: boolean; children: React.ReactNode }) {
  return on ? <span className="marker font-semibold">{children}</span> : <>{children}</>;
}

function IssueList({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return <p className="text-sm text-ok">Every check passed for this document.</p>;
  }
  return (
    <ul className="space-y-2">
      {issues.map((i, k) => (
        <li key={k} className="flex gap-2 text-sm">
          {i.severity === "error" ? (
            <CircleX size={16} className="mt-0.5 shrink-0 text-bad" aria-label="Error" />
          ) : (
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" aria-label="Warning" />
          )}
          <span>
            <span className="font-semibold">{ISSUE_LABEL[i.code]}.</span> {i.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

function LineItems({ check }: { check: InvoiceCheck }) {
  const d = check.record.data;
  if (d.line_items.length === 0) return <p className="text-sm text-muted">No line items were found.</p>;
  return (
    <div>
      <table className="num w-full text-sm">
        <caption className="sr-only">Line items for {d.invoice_number ?? check.record.fileName}</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th className="py-1.5 pr-3 font-medium">Description</th>
            <th className="hidden py-1.5 pr-3 text-right font-medium sm:table-cell">Qty</th>
            <th className="hidden py-1.5 pr-3 text-right font-medium sm:table-cell">Unit price</th>
            <th className="py-1.5 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.line_items.map((li, i) => (
            <tr key={i} className="border-t border-line align-top">
              <td className="py-1.5 pr-3">
                {li.description}
                {/* On phones, quantity and unit price sit under the description instead of in their own columns. */}
                <span className="block text-xs text-muted sm:hidden">
                  {li.quantity ?? "—"} x {money(li.unit_price)}
                </span>
              </td>
              <td className="hidden py-1.5 pr-3 text-right sm:table-cell">{li.quantity ?? "—"}</td>
              <td className="hidden py-1.5 pr-3 text-right sm:table-cell">{money(li.unit_price)}</td>
              <td className="py-1.5 text-right">
                <Flag on={check.issues.some((x) => x.field === `line_items[${i}].amount`)}>{money(li.amount)}</Flag>
              </td>
            </tr>
          ))}
          <tr className="border-t border-line-strong font-semibold">
            <td className="py-1.5 pr-3 sm:hidden">Line items add up to</td>
            <td className="hidden py-1.5 pr-3 sm:table-cell" colSpan={3}>
              Line items add up to
            </td>
            <td className="py-1.5 text-right">{money(check.lineSum)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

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
  const hasResults = records.length > 0;

  const goToResults = () =>
    requestAnimationFrame(() => document.getElementById("results")?.scrollIntoView({ block: "start" }));

  function runSamples() {
    setNotice(null);
    setRecords(SAMPLE_RECORDS);
    setOpen(new Set(SAMPLE_RECORDS.filter((r) => r.id === "sample-3").map((r) => r.id)));
    goToResults();
  }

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

  const needReview = result.counts.error;
  const summary = !hasResults
    ? ""
    : needReview === 0 && result.counts.warning === 0
      ? `All ${result.counts.documents} documents passed every check.`
      : `${needReview} of ${result.counts.documents} documents need review` +
        (result.counts.warning ? `, ${result.counts.warning} with warnings only` : "") +
        `. ${result.counts.issues} issue${result.counts.issues === 1 ? "" : "s"} found.`;

  return (
    <>
      <section id="extract" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-12 md:py-14">
          <div className="md:col-span-7">
            <h2 className="font-display text-2xl font-bold tracking-[-0.01em] sm:text-3xl">Add invoices</h2>
            <p className="mt-2 max-w-[36rem] text-muted">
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
              className={`mt-6 flex min-h-44 cursor-pointer flex-col items-center justify-center gap-3 rounded-[var(--radius-panel)] border-2 border-dashed px-6 py-8 text-center transition-colors focus-within:border-brand ${
                dragging ? "border-brand bg-brand-soft" : "border-line-strong bg-paper hover:border-brand"
              }`}
            >
              {busy === "upload" ? (
                <LoaderCircle size={28} className="animate-spin text-brand" aria-hidden="true" />
              ) : (
                <Upload size={28} className="text-brand" aria-hidden="true" />
              )}
              <span className="font-semibold">{busy === "upload" ? progress : "Drop PDFs here or choose files"}</span>
              <span className="text-sm text-muted">Vendor, number, date, currency, line items, subtotal, tax and total</span>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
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
                    notice.tone === "error" ? "border-bad/30 bg-bad-soft" : "border-warn/30 bg-warn-soft"
                  }`}
                >
                  {notice.tone === "error" ? (
                    <CircleX size={20} className="mt-0.5 shrink-0 text-bad" aria-hidden="true" />
                  ) : (
                    <KeyRound size={20} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">{notice.title}</p>
                    <p className="mt-1 text-sm">{notice.body}</p>
                    {notice.files && notice.files.length > 0 && (
                      <ul className="mt-2 space-y-0.5 text-sm text-muted">
                        {notice.files.map((f) => (
                          <li key={f} className="break-all">
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                    {notice.tone === "info" && (
                      <button
                        type="button"
                        onClick={runSamples}
                        className="mt-3 inline-flex min-h-10 items-center rounded-[var(--radius-control)] bg-ink px-4 text-sm font-semibold text-white hover:bg-brand-dark"
                      >
                        Try sample invoices
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="md:col-span-5 md:border-l md:border-line md:pl-8">
            <h3 className="font-display text-lg font-bold">Sample batch</h3>
            <p className="mt-1 text-sm text-muted">
              Six PDFs from fictional vendors in three currencies. Two have problems planted in them. Open any file to
              compare it with the extracted values.
            </p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {SAMPLE_FILES.map((s) => (
                <li key={s.fileName}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener"
                    className="group flex min-h-11 items-center gap-3 py-2 text-sm"
                  >
                    <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium group-hover:underline">{s.vendor}</span>{" "}
                      <span className="text-muted">{s.number}</span>
                    </span>
                    <ExternalLink size={14} className="shrink-0 text-muted" aria-label="opens in a new tab" />
                  </a>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={runSamples}
              disabled={busy !== null}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
            >
              Try sample invoices
            </button>
          </aside>
        </div>
      </section>

      <section id="results" className="scroll-mt-16 border-t border-line" aria-labelledby="results-title">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-14">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="results-title" className="font-display text-2xl font-bold tracking-[-0.01em] sm:text-3xl">
                Results
              </h2>
              <p className="mt-2 text-muted" aria-live="polite">
                {hasResults ? summary : "Nothing checked yet."}
              </p>
            </div>
            {hasResults && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={download}
                  disabled={busy !== null}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
                >
                  {busy === "export" ? (
                    <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download size={18} aria-hidden="true" />
                  )}
                  {busy === "export" ? "Building spreadsheet" : "Download .xlsx"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRecords([]);
                    setOpen(new Set());
                    setNotice(null);
                  }}
                  disabled={busy !== null}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 font-semibold text-ink transition-colors hover:border-ink disabled:opacity-60"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Clear
                </button>
              </div>
            )}
          </div>

          {!hasResults ? (
            <div className="mt-8 rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-10 text-center">
              <p className="font-semibold">No documents yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Run the sample batch to see a passing invoice, a wrong total and a resent duplicate side by side.
              </p>
              <button
                type="button"
                onClick={runSamples}
                className="mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-brand px-5 font-semibold text-white hover:bg-brand-dark"
              >
                Try sample invoices
              </button>
            </div>
          ) : (
            <div className="rise mt-8">
              {/* Desktop and tablet: a table that expands per row. */}
              <div className="hidden overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface md:block">
                <table className="num w-full text-sm">
                  <caption className="sr-only">Extracted invoices with validation status</caption>
                  <thead className="bg-paper text-left text-xs text-muted">
                    <tr>
                      <th className="w-10 py-3 pl-4" aria-label="Details" />
                      <th className="py-3 pr-3 font-medium">Status</th>
                      <th className="py-3 pr-3 font-medium">Vendor</th>
                      <th className="py-3 pr-3 font-medium">Invoice no.</th>
                      <th className="py-3 pr-3 font-medium">Date</th>
                      <th className="py-3 pr-3 text-right font-medium">Subtotal</th>
                      <th className="py-3 pr-3 text-right font-medium">Tax</th>
                      <th className="py-3 pr-4 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.checks.map((c) => {
                      const d = c.record.data;
                      const isOpen = open.has(c.record.id);
                      const panelId = `detail-${c.record.id}`;
                      return (
                        <Fragment key={c.record.id}>
                          <tr
                            className={`border-t border-line align-top ${c.status === "error" ? "bg-bad-soft/40" : ""}`}
                          >
                            <td className="py-3 pl-4">
                              <button
                                type="button"
                                onClick={() => toggle(c.record.id)}
                                aria-expanded={isOpen}
                                aria-controls={panelId}
                                aria-label={`${isOpen ? "Hide" : "Show"} details for ${d.invoice_number ?? c.record.fileName}`}
                                className="inline-flex size-8 items-center justify-center rounded-[var(--radius-control)] text-muted hover:bg-paper hover:text-ink"
                              >
                                <ChevronDown
                                  size={18}
                                  className={`transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                                  aria-hidden="true"
                                />
                              </button>
                            </td>
                            <td className="py-3 pr-3">
                              <StatusPill status={c.status} />
                            </td>
                            <td className="py-3 pr-3">
                              <span className="font-semibold">
                                <Flag on={flagged(c, "vendor")}>{d.vendor ?? "Missing"}</Flag>
                              </span>
                              <span className="block max-w-[16rem] truncate text-xs text-muted">{c.record.fileName}</span>
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <Flag on={flagged(c, "invoice_number")}>{d.invoice_number ?? "Missing"}</Flag>
                            </td>
                            <td className="py-3 pr-3 whitespace-nowrap">
                              <Flag on={flagged(c, "invoice_date")}>{d.invoice_date ?? "Missing"}</Flag>
                            </td>
                            <td className="py-3 pr-3 text-right whitespace-nowrap">
                              <Flag on={flagged(c, "subtotal")}>{money(d.subtotal)}</Flag>
                            </td>
                            <td className="py-3 pr-3 text-right whitespace-nowrap">{money(d.tax)}</td>
                            <td className="py-3 pr-4 text-right whitespace-nowrap">
                              <span className="font-semibold">
                                <Flag on={flagged(c, "total")}>{money(d.total)}</Flag>
                              </span>{" "}
                              <span className="text-xs text-muted">{d.currency ?? ""}</span>
                              {flagged(c, "total") && c.expectedTotal !== null && (
                                <span className="block text-xs text-bad">expected {money(c.expectedTotal)}</span>
                              )}
                            </td>
                          </tr>
                          {isOpen && (
                            <tr id={panelId} className="border-t border-line bg-paper/60">
                              <td />
                              <td colSpan={7} className="py-4 pr-4">
                                <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
                                  <div>
                                    <h4 className="mb-2 text-xs font-semibold text-muted">Checks</h4>
                                    <IssueList issues={c.issues} />
                                  </div>
                                  <div>
                                    <h4 className="mb-2 text-xs font-semibold text-muted">Line items</h4>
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

              {/* Phones: one card per document. */}
              <ul className="space-y-3 md:hidden">
                {result.checks.map((c) => {
                  const d = c.record.data;
                  const isOpen = open.has(c.record.id);
                  const panelId = `m-detail-${c.record.id}`;
                  return (
                    <li
                      key={c.record.id}
                      data-card
                      className={`rounded-[var(--radius-panel)] border bg-surface p-4 ${
                        c.status === "error" ? "border-bad/35" : "border-line"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            <Flag on={flagged(c, "vendor")}>{d.vendor ?? "Vendor missing"}</Flag>
                          </p>
                          <p className="text-sm text-muted">
                            <Flag on={flagged(c, "invoice_number")}>{d.invoice_number ?? "No number"}</Flag>
                            <span aria-hidden="true">, </span>
                            {d.invoice_date ?? "no date"}
                          </p>
                        </div>
                        <StatusPill status={c.status} />
                      </div>
                      <dl className="num mt-3 grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <dt className="text-xs text-muted">Subtotal</dt>
                          <dd>
                            <Flag on={flagged(c, "subtotal")}>{money(d.subtotal)}</Flag>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted">Tax</dt>
                          <dd>{money(d.tax)}</dd>
                        </div>
                        <div className="text-right">
                          <dt className="text-xs text-muted">Total {d.currency ?? ""}</dt>
                          <dd className="font-semibold">
                            <Flag on={flagged(c, "total")}>{money(d.total)}</Flag>
                          </dd>
                        </div>
                      </dl>
                      {c.issues.length > 0 && (
                        <div className="mt-3 border-t border-line pt-3">
                          <IssueList issues={c.issues} />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => toggle(c.record.id)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand"
                      >
                        {isOpen ? "Hide line items" : `Show ${d.line_items.length} line items`}
                        <ChevronDown
                          size={16}
                          className={`transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div id={panelId} className="mt-2">
                          <LineItems check={c} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <p className="mt-4 text-sm text-muted">
                The download has three sheets: Invoices (one row per document with its status), Line Items, and Issues
                (each problem with the expected and printed value).
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
