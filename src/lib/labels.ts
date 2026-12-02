import type { InvoiceStatus, IssueCode } from "./types";

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  passed: "Passed",
  warning: "Check warning",
  error: "Needs review",
};

export const ISSUE_LABEL: Record<IssueCode, string> = {
  MISSING_FIELD: "Missing field",
  INVALID_DATE: "Invalid date",
  INVALID_CURRENCY: "Unknown currency",
  NO_LINE_ITEMS: "No line items",
  LINE_AMOUNT_MISMATCH: "Qty x price ≠ amount",
  LINES_SUBTOTAL_MISMATCH: "Lines ≠ subtotal",
  TOTAL_MISMATCH: "Subtotal + tax ≠ total",
  DUPLICATE_INVOICE_NUMBER: "Duplicate invoice number",
};
