import extractions from "@/data/sample-extractions.json";
import { normalizeInvoice } from "./normalize";
import type { InvoiceRecord } from "./types";

/** The bundled sample documents with their precomputed extraction (demo mode). */
export const SAMPLE_RECORDS: InvoiceRecord[] = extractions.documents.map((doc, i) => ({
  id: `sample-${i + 1}`,
  fileName: doc.fileName,
  source: "sample",
  data: normalizeInvoice(doc.extraction),
}));

export const SAMPLE_FILES = SAMPLE_RECORDS.map((r) => ({
  fileName: r.fileName,
  href: `/samples/${r.fileName}`,
  vendor: r.data.vendor ?? r.fileName,
  number: r.data.invoice_number ?? "",
  type: r.data.document_type,
}));
