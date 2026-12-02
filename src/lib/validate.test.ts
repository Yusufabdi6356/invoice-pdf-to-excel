import { describe, expect, it } from "vitest";
import { normalizeInvoice, normalizeRecords, toNumber } from "./normalize";
import { SAMPLE_RECORDS } from "./samples";
import type { ExtractedInvoice, InvoiceRecord } from "./types";
import { checkInvoice, invoiceNumberKey, isIsoDate, validateBatch } from "./validate";

function invoice(overrides: Partial<ExtractedInvoice> = {}): ExtractedInvoice {
  return {
    document_type: "invoice",
    vendor: "Test Vendor",
    invoice_number: "T-1",
    invoice_date: "2026-10-01",
    currency: "USD",
    line_items: [
      { description: "Widget", quantity: 2, unit_price: 10, amount: 20 },
      { description: "Gadget", quantity: 1, unit_price: 5.5, amount: 5.5 },
    ],
    subtotal: 25.5,
    tax: 2.55,
    total: 28.05,
    ...overrides,
  };
}

function record(data: ExtractedInvoice, id = "r1", fileName = "test.pdf"): InvoiceRecord {
  return { id, fileName, source: "sample", data };
}

const codes = (r: InvoiceRecord) => checkInvoice(r).issues.map((i) => i.code);

describe("checkInvoice", () => {
  it("passes a consistent invoice", () => {
    const result = validateBatch([record(invoice())]);
    expect(result.checks[0].status).toBe("passed");
    expect(result.issues).toEqual([]);
    expect(result.checks[0].lineSum).toBe(25.5);
    expect(result.checks[0].expectedTotal).toBe(28.05);
  });

  it("flags line items that do not add up to the subtotal", () => {
    const r = record(invoice({ subtotal: 30.5, total: 33.05 }));
    const issues = checkInvoice(r).issues;
    expect(issues.map((i) => i.code)).toEqual(["LINES_SUBTOTAL_MISMATCH"]);
    expect(issues[0]).toMatchObject({ severity: "error", expected: 25.5, actual: 30.5, field: "subtotal" });
    expect(issues[0].message).toContain("off by 5.00");
  });

  it("flags subtotal plus tax that does not equal the total", () => {
    const issues = checkInvoice(record(invoice({ total: 82.05 }))).issues;
    expect(issues.map((i) => i.code)).toEqual(["TOTAL_MISMATCH"]);
    expect(issues[0]).toMatchObject({ severity: "error", expected: 28.05, actual: 82.05 });
  });

  it("allows one cent of rounding but not two", () => {
    expect(codes(record(invoice({ total: 28.06 })))).toEqual([]);
    expect(codes(record(invoice({ total: 28.04 })))).toEqual([]);
    expect(codes(record(invoice({ total: 28.07 })))).toEqual(["TOTAL_MISMATCH"]);
  });

  it("does not flag floating point noise such as 0.1 + 0.2", () => {
    const r = record(
      invoice({
        line_items: [
          { description: "a", quantity: 1, unit_price: 0.1, amount: 0.1 },
          { description: "b", quantity: 1, unit_price: 0.2, amount: 0.2 },
        ],
        subtotal: 0.3,
        tax: 0,
        total: 0.3,
      }),
    );
    expect(codes(r)).toEqual([]);
  });

  it("reports each missing required field as an error", () => {
    const r = record(invoice({ vendor: null, invoice_number: null, invoice_date: null, currency: null, total: null }));
    const issues = checkInvoice(r).issues;
    expect(issues.filter((i) => i.code === "MISSING_FIELD").map((i) => i.field)).toEqual([
      "vendor",
      "invoice_number",
      "invoice_date",
      "currency",
      "total",
    ]);
    expect(issues.every((i) => i.severity === "error")).toBe(true);
  });

  it("checks lines plus tax against the total when no subtotal is printed", () => {
    const ok = checkInvoice(record(invoice({ subtotal: null })));
    expect(ok.issues.map((i) => [i.code, i.severity])).toEqual([["MISSING_FIELD", "warning"]]);
    const bad = checkInvoice(record(invoice({ subtotal: null, total: 30 })));
    expect(bad.issues.map((i) => i.code)).toContain("TOTAL_MISMATCH");
    expect(bad.issues.find((i) => i.code === "TOTAL_MISMATCH")?.message).toMatch(/^Line items plus tax/);
  });

  it("treats a missing tax as zero", () => {
    expect(codes(record(invoice({ tax: null, total: 25.5 })))).toEqual([]);
  });

  it("warns when quantity times unit price differs from the line amount", () => {
    const r = record(
      invoice({
        line_items: [{ description: "Widget", quantity: 3, unit_price: 10, amount: 25.5 }],
      }),
    );
    const issues = checkInvoice(r).issues;
    expect(issues.map((i) => [i.code, i.severity])).toEqual([["LINE_AMOUNT_MISMATCH", "warning"]]);
    expect(issues[0].field).toBe("line_items[0].amount");
  });

  it("rejects impossible dates and accepts real ones", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("10/01/2026")).toBe(false);
    expect(isIsoDate("2028-02-29")).toBe(true);
    expect(codes(record(invoice({ invoice_date: "2026-13-01" })))).toEqual(["INVALID_DATE"]);
  });

  it("warns on an unknown currency code and on a document without line items", () => {
    expect(codes(record(invoice({ currency: "US$" })))).toEqual(["INVALID_CURRENCY"]);
    const noLines = record(invoice({ line_items: [], subtotal: 25.5 }));
    expect(codes(noLines)).toEqual(["NO_LINE_ITEMS"]);
    expect(validateBatch([noLines]).checks[0].status).toBe("warning");
  });
});

describe("duplicate invoice numbers", () => {
  it("flags every document that shares a number, ignoring case, spaces and #", () => {
    const a = record(invoice({ invoice_number: "BOS-10482" }), "a", "a.pdf");
    const b = record(invoice({ invoice_number: "#bos-10482 " }), "b", "b.pdf");
    const c = record(invoice({ invoice_number: "BOS-10483" }), "c", "c.pdf");
    const result = validateBatch([a, b, c]);
    const dupes = result.issues.filter((i) => i.code === "DUPLICATE_INVOICE_NUMBER");
    expect(dupes.map((i) => i.fileName)).toEqual(["a.pdf", "b.pdf"]);
    expect(dupes[0].message).toContain("b.pdf");
    expect(result.checks.map((c) => c.status)).toEqual(["error", "error", "passed"]);
    expect(invoiceNumberKey(" #ab 12")).toBe("AB12");
  });

  it("does not treat two missing numbers as duplicates", () => {
    const a = record(invoice({ invoice_number: null }), "a", "a.pdf");
    const b = record(invoice({ invoice_number: null }), "b", "b.pdf");
    const issues = validateBatch([a, b]).issues;
    expect(issues.some((i) => i.code === "DUPLICATE_INVOICE_NUMBER")).toBe(false);
  });
});

describe("bundled samples", () => {
  it("finds exactly the two planted problems", () => {
    const result = validateBatch(SAMPLE_RECORDS);
    expect(result.counts).toEqual({ documents: 6, passed: 3, warning: 0, error: 3, issues: 3 });
    const summary = result.issues.map((i) => `${i.fileName}:${i.code}`);
    // Issues come out in document order.
    expect(summary).toEqual([
      "bramblewood-office-supply-BOS-10482.pdf:DUPLICATE_INVOICE_NUMBER",
      "larkspur-catering-LC-7781.pdf:TOTAL_MISMATCH",
      "bramblewood-office-supply-BOS-10482-resent.pdf:DUPLICATE_INVOICE_NUMBER",
    ]);
    const larkspur = result.issues.find((i) => i.code === "TOTAL_MISMATCH")!;
    expect(larkspur.expected).toBe(2138.4);
    expect(larkspur.actual).toBe(2318.4);
  });
});

describe("normalize", () => {
  it("parses printed numbers in common formats", () => {
    expect(toNumber("1,234.50")).toBe(1234.5);
    expect(toNumber("1.234,56 €")).toBe(1234.56);
    expect(toNumber("$12")).toBe(12);
    expect(toNumber("(15.00)")).toBe(-15);
    expect(toNumber("")).toBeNull();
    expect(toNumber("n/a")).toBeNull();
    expect(toNumber(Number.NaN)).toBeNull();
  });

  it("cleans untrusted extraction output", () => {
    const n = normalizeInvoice({
      document_type: "bill",
      vendor: "  Acme  ",
      invoice_number: "",
      currency: "usd",
      line_items: [{ description: " Item ", quantity: "2", unit_price: "3.50", amount: "7.00" }, "junk"],
      total: "7",
    });
    expect(n).toMatchObject({
      document_type: "other",
      vendor: "Acme",
      invoice_number: null,
      currency: "USD",
      subtotal: null,
      total: 7,
      line_items: [{ description: "Item", quantity: 2, unit_price: 3.5, amount: 7 }],
    });
  });

  it("rejects request bodies with the wrong shape", () => {
    expect(normalizeRecords(null)).toBeNull();
    expect(normalizeRecords({ invoices: [] })).toBeNull();
    expect(normalizeRecords({ invoices: "x" })).toBeNull();
    expect(normalizeRecords({ invoices: [{}] })?.[0].fileName).toBe("document-1.pdf");
  });
});
