import type {
  BatchResult,
  InvoiceCheck,
  InvoiceRecord,
  InvoiceStatus,
  Issue,
  IssueCode,
  Severity,
} from "./types";

/** Amounts may differ by up to one cent from rounding before they count as a mismatch. */
export const TOLERANCE_CENTS = 1;

const toCents = (n: number) => Math.round(n * 100);
export const round2 = (n: number) => toCents(n) / 100;
export const differs = (a: number, b: number) => Math.abs(toCents(a) - toCents(b)) > TOLERANCE_CENTS;

/** Key for spotting the same invoice number written two ways: case, spaces and "#" are ignored, so "bos 10482" matches "#BOS10482". */
export function invoiceNumberKey(n: string): string {
  return n.toUpperCase().replace(/[\s#]/g, "");
}

export function isIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const CHECKS: { code: IssueCode; severity: Severity; title: string; detail: string }[] = [
  {
    code: "MISSING_FIELD",
    severity: "error",
    title: "Required fields are present",
    detail: "Vendor, invoice number, date, currency and total must all be on the document.",
  },
  {
    code: "LINES_SUBTOTAL_MISMATCH",
    severity: "error",
    title: "Line items add up to the subtotal",
    detail: "The printed line amounts are summed and compared with the printed subtotal.",
  },
  {
    code: "TOTAL_MISMATCH",
    severity: "error",
    title: "Subtotal plus tax equals the total",
    detail: "Catches typos, missing charges and totals copied from another bill.",
  },
  {
    code: "DUPLICATE_INVOICE_NUMBER",
    severity: "error",
    title: "No invoice number appears twice",
    detail: "Checked across the whole batch, so a resent bill is not paid twice.",
  },
  {
    code: "LINE_AMOUNT_MISMATCH",
    severity: "warning",
    title: "Quantity times unit price equals the line amount",
    detail: "Flagged as a warning: some vendors round per line.",
  },
  {
    code: "INVALID_DATE",
    severity: "error",
    title: "The date is a real calendar date",
    detail: "Dates are stored as YYYY-MM-DD so Excel can sort and filter them.",
  },
];

function issue(
  record: InvoiceRecord,
  severity: Severity,
  code: IssueCode,
  field: string,
  message: string,
  expected?: number | string | null,
  actual?: number | string | null,
): Issue {
  return {
    invoiceId: record.id,
    fileName: record.fileName,
    invoiceNumber: record.data.invoice_number,
    severity,
    code,
    field,
    message,
    ...(expected !== undefined ? { expected } : {}),
    ...(actual !== undefined ? { actual } : {}),
  };
}

const money = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Checks that need only one document. */
export function checkInvoice(record: InvoiceRecord): Omit<InvoiceCheck, "status"> {
  const d = record.data;
  const issues: Issue[] = [];

  const required: [keyof typeof d, string][] = [
    ["vendor", "Vendor"],
    ["invoice_number", "Invoice number"],
    ["invoice_date", "Date"],
    ["currency", "Currency"],
    ["total", "Total"],
  ];
  for (const [field, label] of required) {
    if (d[field] === null || d[field] === undefined) {
      issues.push(issue(record, "error", "MISSING_FIELD", field, `${label} is missing.`));
    }
  }

  if (d.invoice_date && !isIsoDate(d.invoice_date)) {
    issues.push(
      issue(record, "error", "INVALID_DATE", "invoice_date", `"${d.invoice_date}" is not a valid date.`, "YYYY-MM-DD", d.invoice_date),
    );
  }
  if (d.currency && !/^[A-Z]{3}$/.test(d.currency)) {
    issues.push(
      issue(record, "warning", "INVALID_CURRENCY", "currency", `"${d.currency}" is not a three-letter currency code.`, "ISO 4217 code", d.currency),
    );
  }

  let lineSum = 0;
  let linesComplete = d.line_items.length > 0;
  if (d.line_items.length === 0) {
    issues.push(issue(record, "warning", "NO_LINE_ITEMS", "line_items", "No line items were found, so line totals could not be checked."));
  }
  d.line_items.forEach((line, i) => {
    const n = i + 1;
    const { quantity: q, unit_price: p, amount: a } = line;
    if (q !== null && p !== null && a !== null && differs(q * p, a)) {
      issues.push(
        issue(
          record,
          "warning",
          "LINE_AMOUNT_MISMATCH",
          `line_items[${i}].amount`,
          `Line ${n}: ${q} × ${money(p)} is ${money(q * p)}, but the line says ${money(a)}.`,
          round2(q * p),
          a,
        ),
      );
    }
    if (a !== null) lineSum += a;
    else if (q !== null && p !== null) lineSum += q * p;
    else {
      linesComplete = false;
      issues.push(issue(record, "warning", "MISSING_FIELD", `line_items[${i}].amount`, `Line ${n} has no amount.`));
    }
  });
  lineSum = round2(lineSum);

  if (d.subtotal === null) {
    issues.push(issue(record, "warning", "MISSING_FIELD", "subtotal", "No subtotal printed; the line items were checked against the total instead."));
  } else if (linesComplete && differs(lineSum, d.subtotal)) {
    issues.push(
      issue(
        record,
        "error",
        "LINES_SUBTOTAL_MISMATCH",
        "subtotal",
        `Line items add up to ${money(lineSum)}, but the subtotal says ${money(d.subtotal)} (off by ${money(Math.abs(lineSum - d.subtotal))}).`,
        lineSum,
        d.subtotal,
      ),
    );
  }

  const base = d.subtotal ?? (linesComplete ? lineSum : null);
  const expectedTotal = base === null ? null : round2(base + (d.tax ?? 0));
  if (expectedTotal !== null && d.total !== null && differs(expectedTotal, d.total)) {
    const what = d.subtotal !== null ? "Subtotal plus tax" : "Line items plus tax";
    issues.push(
      issue(
        record,
        "error",
        "TOTAL_MISMATCH",
        "total",
        `${what} is ${money(expectedTotal)}, but the total says ${money(d.total)} (off by ${money(Math.abs(expectedTotal - d.total))}).`,
        expectedTotal,
        d.total,
      ),
    );
  }

  return { record, issues, lineSum, expectedTotal };
}

function statusOf(issues: Issue[]): InvoiceStatus {
  if (issues.some((i) => i.severity === "error")) return "error";
  if (issues.length > 0) return "warning";
  return "passed";
}

/** Run every check on every document, including the cross-document duplicate check. */
export function validateBatch(records: InvoiceRecord[]): BatchResult {
  const partial = records.map(checkInvoice);

  const groups = new Map<string, number[]>();
  records.forEach((r, i) => {
    if (!r.data.invoice_number) return;
    const key = invoiceNumberKey(r.data.invoice_number);
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    for (const i of indexes) {
      const r = records[i];
      const others = indexes.filter((j) => j !== i).map((j) => records[j].fileName);
      partial[i].issues.push(
        issue(
          r,
          "error",
          "DUPLICATE_INVOICE_NUMBER",
          "invoice_number",
          `Invoice number ${r.data.invoice_number} also appears in ${others.join(", ")}.`,
          null,
          r.data.invoice_number,
        ),
      );
    }
  }

  const checks: InvoiceCheck[] = partial.map((p) => ({ ...p, status: statusOf(p.issues) }));
  const issues = checks.flatMap((c) => c.issues);
  return {
    checks,
    issues,
    counts: {
      documents: checks.length,
      passed: checks.filter((c) => c.status === "passed").length,
      warning: checks.filter((c) => c.status === "warning").length,
      error: checks.filter((c) => c.status === "error").length,
      issues: issues.length,
    },
  };
}
