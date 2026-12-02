/** One printed line on an invoice or receipt. Values are copied as printed. */
export interface LineItem {
  description: string;
  quantity: number | null;
  unit_price: number | null;
  amount: number | null;
}

/** What the extractor returns for one document (matches src/data/invoice-schema.json). */
export interface ExtractedInvoice {
  document_type: "invoice" | "receipt" | "other";
  vendor: string | null;
  invoice_number: string | null;
  /** ISO date, YYYY-MM-DD */
  invoice_date: string | null;
  /** ISO 4217 code, for example USD */
  currency: string | null;
  line_items: LineItem[];
  subtotal: number | null;
  tax: number | null;
  total: number | null;
}

/** An extracted document plus where it came from. */
export interface InvoiceRecord {
  id: string;
  fileName: string;
  source: "sample" | "live";
  data: ExtractedInvoice;
}

export type Severity = "error" | "warning";

export type IssueCode =
  | "MISSING_FIELD"
  | "INVALID_DATE"
  | "INVALID_CURRENCY"
  | "NO_LINE_ITEMS"
  | "LINE_AMOUNT_MISMATCH"
  | "LINES_SUBTOTAL_MISMATCH"
  | "TOTAL_MISMATCH"
  | "DUPLICATE_INVOICE_NUMBER";

export interface Issue {
  invoiceId: string;
  fileName: string;
  invoiceNumber: string | null;
  severity: Severity;
  code: IssueCode;
  field: string;
  message: string;
  expected?: number | string | null;
  actual?: number | string | null;
}

export type InvoiceStatus = "passed" | "warning" | "error";

export interface InvoiceCheck {
  record: InvoiceRecord;
  status: InvoiceStatus;
  issues: Issue[];
  /** Sum of the line item amounts, rounded to cents. */
  lineSum: number;
  /** Subtotal (or line sum when no subtotal was printed) plus tax. */
  expectedTotal: number | null;
}

export interface BatchResult {
  checks: InvoiceCheck[];
  issues: Issue[];
  counts: { documents: number; passed: number; warning: number; error: number; issues: number };
}
