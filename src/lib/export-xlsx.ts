import ExcelJS from "exceljs";
import { ISSUE_LABEL, STATUS_LABEL } from "./labels";
import type { InvoiceRecord, InvoiceStatus } from "./types";
import { isIsoDate, validateBatch } from "./validate";

export { ISSUE_LABEL, STATUS_LABEL };
export const SHEET_NAMES = ["Invoices", "Line Items", "Issues"] as const;

const MONEY = "#,##0.00";
const STATUS_FILL: Record<InvoiceStatus, string> = {
  passed: "FFE3F1E8",
  warning: "FFFBF0C9",
  error: "FFF8DEDB",
};

function excelDate(iso: string | null): Date | string | null {
  if (!iso) return null;
  if (!isIsoDate(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function styleHeader(sheet: ExcelJS.Worksheet) {
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A2B3C" } };
  header.alignment = { vertical: "middle" };
  header.height = 20;
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
}

/** Build the workbook for a batch. Validation runs here too, so the file never trusts client-side results. */
export async function buildWorkbook(records: InvoiceRecord[], createdAt = new Date()): Promise<Buffer> {
  const result = validateBatch(records);
  const wb = new ExcelJS.Workbook();
  wb.creator = "Invoice Extractor";
  wb.created = createdAt;

  const inv = wb.addWorksheet("Invoices");
  inv.columns = [
    { header: "File", key: "file", width: 40 },
    { header: "Type", key: "type", width: 10 },
    { header: "Vendor", key: "vendor", width: 30 },
    { header: "Invoice no.", key: "number", width: 18 },
    { header: "Date", key: "date", width: 12, style: { numFmt: "yyyy-mm-dd" } },
    { header: "Currency", key: "currency", width: 10 },
    { header: "Subtotal", key: "subtotal", width: 13, style: { numFmt: MONEY } },
    { header: "Tax", key: "tax", width: 11, style: { numFmt: MONEY } },
    { header: "Total", key: "total", width: 13, style: { numFmt: MONEY } },
    { header: "Line items", key: "lines", width: 11 },
    { header: "Line item sum", key: "lineSum", width: 14, style: { numFmt: MONEY } },
    { header: "Expected total", key: "expected", width: 15, style: { numFmt: MONEY } },
    { header: "Status", key: "status", width: 15 },
    { header: "Issues", key: "issues", width: 8 },
  ];
  for (const c of result.checks) {
    const d = c.record.data;
    const row = inv.addRow({
      file: c.record.fileName,
      type: d.document_type,
      vendor: d.vendor,
      number: d.invoice_number,
      date: excelDate(d.invoice_date),
      currency: d.currency,
      subtotal: d.subtotal,
      tax: d.tax,
      total: d.total,
      lines: d.line_items.length,
      lineSum: c.lineSum,
      expected: c.expectedTotal,
      status: STATUS_LABEL[c.status],
      issues: c.issues.length,
    });
    row.getCell("status").fill = { type: "pattern", pattern: "solid", fgColor: { argb: STATUS_FILL[c.status] } };
  }
  styleHeader(inv);

  const lines = wb.addWorksheet("Line Items");
  lines.columns = [
    { header: "File", key: "file", width: 40 },
    { header: "Invoice no.", key: "number", width: 18 },
    { header: "Vendor", key: "vendor", width: 30 },
    { header: "Line", key: "line", width: 6 },
    { header: "Description", key: "description", width: 44 },
    { header: "Quantity", key: "quantity", width: 10 },
    { header: "Unit price", key: "unitPrice", width: 12, style: { numFmt: MONEY } },
    { header: "Amount", key: "amount", width: 13, style: { numFmt: MONEY } },
    { header: "Currency", key: "currency", width: 10 },
  ];
  for (const c of result.checks) {
    const d = c.record.data;
    d.line_items.forEach((li, i) =>
      lines.addRow({
        file: c.record.fileName,
        number: d.invoice_number,
        vendor: d.vendor,
        line: i + 1,
        description: li.description,
        quantity: li.quantity,
        unitPrice: li.unit_price,
        amount: li.amount,
        currency: d.currency,
      }),
    );
  }
  styleHeader(lines);

  const iss = wb.addWorksheet("Issues");
  iss.columns = [
    { header: "File", key: "file", width: 40 },
    { header: "Invoice no.", key: "number", width: 18 },
    { header: "Severity", key: "severity", width: 10 },
    { header: "Check", key: "check", width: 26 },
    { header: "Code", key: "code", width: 26 },
    { header: "Field", key: "field", width: 20 },
    { header: "Message", key: "message", width: 80 },
    { header: "Expected", key: "expected", width: 13, style: { numFmt: MONEY } },
    { header: "Actual", key: "actual", width: 13, style: { numFmt: MONEY } },
  ];
  if (result.issues.length === 0) {
    iss.addRow({ message: "No issues found. Every document passed every check." });
  }
  for (const i of result.issues) {
    const row = iss.addRow({
      file: i.fileName,
      number: i.invoiceNumber,
      severity: i.severity,
      check: ISSUE_LABEL[i.code],
      code: i.code,
      field: i.field,
      message: i.message,
      expected: i.expected ?? null,
      actual: i.actual ?? null,
    });
    row.getCell("severity").fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: i.severity === "error" ? STATUS_FILL.error : STATUS_FILL.warning },
    };
  }
  styleHeader(iss);

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
