import type { ExtractedInvoice, InvoiceRecord, LineItem } from "./types";

/**
 * Turn untrusted JSON (model output or a request body) into an ExtractedInvoice.
 * Strings are trimmed, empty strings become null, numbers printed as strings
 * ("1,234.50", "$12") become numbers. Anything unusable becomes null rather than throwing,
 * so the validator can report it as a missing field.
 */
export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  let s = value.trim();
  if (!s) return null;
  // Accounting negatives: (12.50)
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[^0-9.,-]/g, "");
  // "1.234,56" (comma decimal) vs "1,234.56"
  if (/,\d{1,2}$/.test(s) && s.lastIndexOf(",") > s.lastIndexOf(".")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else {
    s = s.replace(/,/g, "");
  }
  const n = Number(s);
  if (!Number.isFinite(n) || s === "" || s === "-") return null;
  return negative ? -n : n;
}

function toText(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t ? t : null;
}

function toLineItem(value: unknown): LineItem | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  return {
    description: toText(v.description) ?? "",
    quantity: toNumber(v.quantity),
    unit_price: toNumber(v.unit_price),
    amount: toNumber(v.amount),
  };
}

export function normalizeInvoice(value: unknown): ExtractedInvoice {
  const v = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const docType = v.document_type;
  const currency = toText(v.currency);
  return {
    document_type: docType === "invoice" || docType === "receipt" ? docType : "other",
    vendor: toText(v.vendor),
    invoice_number: toText(v.invoice_number),
    invoice_date: toText(v.invoice_date),
    currency: currency ? currency.toUpperCase() : null,
    line_items: Array.isArray(v.line_items)
      ? v.line_items.map(toLineItem).filter((x): x is LineItem => x !== null)
      : [],
    subtotal: toNumber(v.subtotal),
    tax: toNumber(v.tax),
    total: toNumber(v.total),
  };
}

/** Parse a list of records from a request body. Returns null when the shape is wrong. */
export function normalizeRecords(body: unknown, max = 200): InvoiceRecord[] | null {
  if (!body || typeof body !== "object") return null;
  const list = (body as { invoices?: unknown }).invoices;
  if (!Array.isArray(list) || list.length === 0 || list.length > max) return null;
  return list.map((item, i) => {
    const r = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    return {
      id: toText(r.id) ?? `doc-${i + 1}`,
      fileName: (toText(r.fileName) ?? `document-${i + 1}.pdf`).slice(0, 200),
      source: r.source === "live" ? "live" : "sample",
      data: normalizeInvoice(r.data),
    };
  });
}
