import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildWorkbook, SHEET_NAMES } from "./export-xlsx";
import { SAMPLE_RECORDS } from "./samples";
import type { InvoiceRecord } from "./types";

async function load(buffer: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  return wb;
}

function rows(sheet: ExcelJS.Worksheet) {
  const out: unknown[][] = [];
  sheet.eachRow((row) => out.push((row.values as unknown[]).slice(1)));
  return out;
}

describe("buildWorkbook", () => {
  it("writes the three sheets in order with a zip signature", async () => {
    const buffer = await buildWorkbook(SAMPLE_RECORDS, new Date("2026-11-01T00:00:00Z"));
    expect(buffer.subarray(0, 2).toString("latin1")).toBe("PK");
    const wb = await load(buffer);
    expect(wb.worksheets.map((s) => s.name)).toEqual([...SHEET_NAMES]);
  });

  it("puts one row per document on Invoices with numeric amounts and real dates", async () => {
    const wb = await load(await buildWorkbook(SAMPLE_RECORDS));
    const sheet = wb.getWorksheet("Invoices")!;
    const data = rows(sheet);
    expect(data[0]).toEqual([
      "File",
      "Type",
      "Vendor",
      "Invoice no.",
      "Date",
      "Currency",
      "Subtotal",
      "Tax",
      "Total",
      "Line items",
      "Line item sum",
      "Expected total",
      "Status",
      "Issues",
    ]);
    expect(data).toHaveLength(1 + SAMPLE_RECORDS.length);

    const larkspur = data.find((r) => r[0] === "larkspur-catering-LC-7781.pdf")!;
    expect(larkspur.slice(2, 4)).toEqual(["Larkspur Catering", "LC-7781"]);
    expect(larkspur[4]).toBeInstanceOf(Date);
    expect((larkspur[4] as Date).toISOString().slice(0, 10)).toBe("2026-10-14");
    expect(larkspur.slice(5, 14)).toEqual(["USD", 1980, 158.4, 2318.4, 4, 1980, 2138.4, "Needs review", 1]);

    const kestrel = data.find((r) => r[3] === "KCH-2026-0311")!;
    expect(kestrel[12]).toBe("Passed");
    expect(sheet.getCell("G2").numFmt).toBe("#,##0.00");
    expect(sheet.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
  });

  it("lists every line item", async () => {
    const wb = await load(await buildWorkbook(SAMPLE_RECORDS));
    const data = rows(wb.getWorksheet("Line Items")!);
    const expectedLines = SAMPLE_RECORDS.reduce((n, r) => n + r.data.line_items.length, 0);
    expect(data).toHaveLength(1 + expectedLines);
    const halfHour = data.find((r) => r[4] === "Design proof revisions, hours")!;
    expect(halfHour.slice(5, 9)).toEqual([1.5, 60, 90, "USD"]);
  });

  it("lists every issue with expected and actual values", async () => {
    const wb = await load(await buildWorkbook(SAMPLE_RECORDS));
    const data = rows(wb.getWorksheet("Issues")!);
    expect(data).toHaveLength(1 + 3);
    const total = data.find((r) => r[4] === "TOTAL_MISMATCH")!;
    expect(total.slice(0, 6)).toEqual([
      "larkspur-catering-LC-7781.pdf",
      "LC-7781",
      "error",
      "Subtotal + tax ≠ total",
      "TOTAL_MISMATCH",
      "total",
    ]);
    expect(total.slice(7, 9)).toEqual([2138.4, 2318.4]);
    expect(data.filter((r) => r[4] === "DUPLICATE_INVOICE_NUMBER").map((r) => r[1])).toEqual(["BOS-10482", "BOS-10482"]);
  });

  it("re-runs validation itself instead of trusting the caller", async () => {
    const tampered: InvoiceRecord[] = [
      { id: "x", fileName: "x.pdf", source: "live", data: { ...SAMPLE_RECORDS[1].data, total: 1 } },
    ];
    const wb = await load(await buildWorkbook(tampered));
    const issues = rows(wb.getWorksheet("Issues")!);
    expect(issues[1][4]).toBe("TOTAL_MISMATCH");
  });

  it("says so when there are no issues, and keeps empty fields empty", async () => {
    const clean: InvoiceRecord = { ...SAMPLE_RECORDS[1], data: { ...SAMPLE_RECORDS[1].data, tax: null, total: 379.5 } };
    const wb = await load(await buildWorkbook([clean]));
    const issues = rows(wb.getWorksheet("Issues")!);
    expect(issues).toHaveLength(2);
    expect(issues[1]).toContain("No issues found. Every document passed every check.");
    const inv = wb.getWorksheet("Invoices")!;
    expect(inv.getCell("H2").value).toBeNull();
  });
});
