/**
 * Generates the six bundled sample documents (all vendors are fictional) and the
 * precomputed extraction JSON used by demo mode.
 *
 *   npm run samples
 *
 * Writes:
 *   public/samples/*.pdf
 *   src/data/sample-extractions.json
 *
 * The JSON records the values as printed on each PDF. Two documents carry deliberate
 * problems: Larkspur Catering prints a wrong total, and Bramblewood resent invoice
 * BOS-10482 under the same number.
 */
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb, type RGB } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pdfDir = join(root, "public", "samples");
const jsonPath = join(root, "src", "data", "sample-extractions.json");

type Layout = "classic" | "band" | "receipt";

interface SampleLine {
  description: string;
  qty: number;
  unit: number;
}

interface Sample {
  file: string;
  docType: "invoice" | "receipt";
  layout: Layout;
  vendor: string;
  vendorLines: string[];
  accent: RGB;
  number: string;
  isoDate: string;
  printedDate: string;
  dueText?: string;
  currency: string;
  /** How money is printed on this document. */
  fmt: (n: number) => string;
  taxLabel: string;
  taxRate: number;
  lines: SampleLine[];
  billTo?: string[];
  terms: string;
  banner?: string;
  /** Printed total when it deliberately differs from subtotal + tax. */
  printedTotal?: number;
  pageSize: [number, number];
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const grouped = (n: number, dec: string, group: string) => {
  const [i, f] = n.toFixed(2).split(".");
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, group)}${dec}${f}`;
};
const usd = (n: number) => `$${grouped(n, ".", ",")}`;
const gbp = (n: number) => `£${grouped(n, ".", ",")}`;
const eur = (n: number) => `${grouped(n, ",", ".")} €`;

const BILL_TO = ["Harrow & Finch Studio", "Accounts payable", "22 Quarry Lane, Suite 4", "Millbrook, Fictionshire"];
const LETTER: [number, number] = [612, 792];
const A4: [number, number] = [595.28, 841.89];

const bramblewoodLines: SampleLine[] = [
  { description: "Copy paper, letter, 10-ream case", qty: 4, unit: 52.0 },
  { description: "Gel pens, black, box of 12", qty: 6, unit: 14.5 },
  { description: "Archive storage boxes, pack of 10", qty: 3, unit: 38.75 },
  { description: "Desk organiser, steel mesh", qty: 2, unit: 24.9 },
];

const SAMPLES: Sample[] = [
  {
    file: "bramblewood-office-supply-BOS-10482.pdf",
    docType: "invoice",
    layout: "classic",
    vendor: "Bramblewood Office Supply Co.",
    vendorLines: ["1180 Tanner Street", "Ashford Falls, Fictionshire", "billing@bramblewood.example"],
    accent: rgb(0.2, 0.36, 0.25),
    number: "BOS-10482",
    isoDate: "2026-10-06",
    printedDate: "October 6, 2026",
    dueText: "Net 30",
    currency: "USD",
    fmt: usd,
    taxLabel: "Sales tax (8.25%)",
    taxRate: 0.0825,
    lines: bramblewoodLines,
    billTo: BILL_TO,
    terms: "Payment due within 30 days. Please quote the invoice number with your payment.",
    pageSize: LETTER,
  },
  {
    file: "kestrel-cloud-hosting-KCH-2026-0311.pdf",
    docType: "invoice",
    layout: "band",
    vendor: "Kestrel Cloud Hosting Ltd",
    vendorLines: ["Unit 9, Harbourside Works", "Port Elham, Fictionshire", "accounts@kestrelcloud.example"],
    accent: rgb(0.13, 0.25, 0.45),
    number: "KCH-2026-0311",
    isoDate: "2026-10-01",
    printedDate: "01/10/2026",
    dueText: "14 days",
    currency: "GBP",
    fmt: gbp,
    taxLabel: "VAT @ 20%",
    taxRate: 0.2,
    lines: [
      { description: "Managed VPS, 4 vCPU / 8 GB (October)", qty: 3, unit: 64.0 },
      { description: "Block storage, per 100 GB", qty: 5, unit: 8.5 },
      { description: "Daily off-site backups", qty: 1, unit: 25.0 },
      { description: "Priority support plan", qty: 1, unit: 120.0 },
    ],
    billTo: BILL_TO,
    terms: "Billing period 1–31 October 2026. Direct debit will be collected on the due date.",
    pageSize: A4,
  },
  {
    file: "larkspur-catering-LC-7781.pdf",
    docType: "invoice",
    layout: "classic",
    vendor: "Larkspur Catering",
    vendorLines: ["47 Orchard Parade", "Wexley Green, Fictionshire", "hello@larkspurcatering.example"],
    accent: rgb(0.48, 0.24, 0.45),
    number: "LC-7781",
    isoDate: "2026-10-14",
    printedDate: "14 Oct 2026",
    dueText: "On receipt",
    currency: "USD",
    fmt: usd,
    taxLabel: "Tax (8%)",
    taxRate: 0.08,
    lines: [
      { description: "Working lunch buffet, per guest", qty: 40, unit: 32.5 },
      { description: "Coffee and tea service, per guest", qty: 40, unit: 6.0 },
      { description: "Pastry platter", qty: 4, unit: 45.0 },
      { description: "Event staff, hours", qty: 4, unit: 65.0 },
    ],
    billTo: BILL_TO,
    terms: "Event: quarterly planning day, 13 October. Thank you for choosing Larkspur.",
    // Deliberate error: subtotal 1,980.00 + tax 158.40 = 2,138.40, but the total is printed with two digits swapped.
    printedTotal: 2318.4,
    pageSize: LETTER,
  },
  {
    file: "tidewater-print-sign-TPS-55120.pdf",
    docType: "invoice",
    layout: "band",
    vendor: "Tidewater Print & Sign",
    vendorLines: ["300 Ferry Road", "Saltmarsh, Fictionshire", "orders@tidewaterprint.example"],
    accent: rgb(0.06, 0.4, 0.45),
    number: "TPS-55120",
    isoDate: "2026-10-09",
    printedDate: "10/09/2026",
    dueText: "Net 15",
    currency: "USD",
    fmt: usd,
    taxLabel: "Sales tax 6.5%",
    taxRate: 0.065,
    lines: [
      { description: "Vinyl banner 3 x 8 ft, full colour", qty: 2, unit: 89.0 },
      { description: "Foam board signs 18 x 24 in", qty: 12, unit: 14.25 },
      { description: "Business cards, box of 500", qty: 5, unit: 29.0 },
      { description: "Tri-fold brochures, run of 1,000", qty: 1, unit: 312.0 },
      { description: "Design proof revisions, hours", qty: 1.5, unit: 60.0 },
    ],
    billTo: BILL_TO,
    terms: "Proofs approved 7 October. Goods collected in store.",
    pageSize: LETTER,
  },
  {
    file: "fernhill-coffee-receipt-R-0093.pdf",
    docType: "receipt",
    layout: "receipt",
    vendor: "Fernhill Coffee Roasters",
    vendorLines: ["Kanalstraat 12", "Veldhaven, Fictionland"],
    accent: rgb(0, 0, 0),
    number: "R-0093",
    isoDate: "2026-10-17",
    printedDate: "17.10.2026  09:42",
    currency: "EUR",
    fmt: eur,
    taxLabel: "VAT 10%",
    taxRate: 0.1,
    lines: [
      { description: "Single-origin beans 1 kg", qty: 2, unit: 34.0 },
      { description: "House espresso blend 1 kg", qty: 3, unit: 26.5 },
      { description: "Paper filters, pack of 100", qty: 4, unit: 3.2 },
    ],
    terms: "Paid by card. Thank you!",
    pageSize: [252, 400],
  },
  {
    file: "bramblewood-office-supply-BOS-10482-resent.pdf",
    docType: "invoice",
    layout: "classic",
    vendor: "Bramblewood Office Supply Co.",
    vendorLines: ["1180 Tanner Street", "Ashford Falls, Fictionshire", "billing@bramblewood.example"],
    accent: rgb(0.2, 0.36, 0.25),
    number: "BOS-10482",
    isoDate: "2026-10-20",
    printedDate: "October 20, 2026",
    dueText: "Net 30",
    currency: "USD",
    fmt: usd,
    taxLabel: "Sales tax (8.25%)",
    taxRate: 0.0825,
    lines: bramblewoodLines,
    billTo: BILL_TO,
    banner: "Resent copy. Please disregard if already paid.",
    terms: "Payment due within 30 days. Please quote the invoice number with your payment.",
    pageSize: LETTER,
  },
];

interface Totals {
  amounts: number[];
  subtotal: number;
  tax: number;
  total: number;
}

function totals(s: Sample): Totals {
  const amounts = s.lines.map((l) => round2(l.qty * l.unit));
  const subtotal = round2(amounts.reduce((a, b) => a + b, 0));
  const tax = round2(subtotal * s.taxRate);
  const total = s.printedTotal ?? round2(subtotal + tax);
  return { amounts, subtotal, tax, total };
}

const INK = rgb(0.1, 0.12, 0.15);
const GREY = rgb(0.4, 0.42, 0.45);
const RULE = rgb(0.82, 0.84, 0.86);
const qtyText = (q: number) => (Number.isInteger(q) ? String(q) : String(q));

function right(page: PDFPage, text: string, x: number, y: number, font: PDFFont, size: number, color = INK) {
  page.drawText(text, { x: x - font.widthOfTextAtSize(text, size), y, size, font, color });
}

function center(page: PDFPage, text: string, cx: number, y: number, font: PDFFont, size: number, color = INK) {
  page.drawText(text, { x: cx - font.widthOfTextAtSize(text, size) / 2, y, size, font, color });
}

function drawInvoice(page: PDFPage, s: Sample, t: Totals, reg: PDFFont, bold: PDFFont) {
  const [w, h] = s.pageSize;
  const L = 50;
  const R = w - 50;
  let y = h - 60;

  if (s.layout === "band") {
    page.drawRectangle({ x: 0, y: h - 110, width: w, height: 110, color: s.accent });
    page.drawText(s.vendor, { x: L, y: h - 58, size: 22, font: bold, color: rgb(1, 1, 1) });
    page.drawText(s.vendorLines.join("   "), { x: L, y: h - 80, size: 9, font: reg, color: rgb(0.88, 0.92, 0.95) });
    right(page, "INVOICE", R, h - 58, bold, 14, rgb(1, 1, 1));
    y = h - 150;
  } else {
    page.drawText(s.vendor, { x: L, y, size: 20, font: bold, color: s.accent });
    s.vendorLines.forEach((line, i) => page.drawText(line, { x: L, y: y - 18 - i * 12, size: 9, font: reg, color: GREY }));
    right(page, "Invoice", R, y, bold, 26, INK);
    y -= 90;
  }

  if (s.banner) {
    page.drawRectangle({ x: L, y: y + 2, width: R - L, height: 24, color: rgb(0.99, 0.93, 0.9), borderColor: rgb(0.75, 0.25, 0.2), borderWidth: 1 });
    page.drawText(s.banner, { x: L + 10, y: y + 10, size: 10, font: bold, color: rgb(0.65, 0.18, 0.13) });
    y -= 30;
  }

  // Bill-to block and invoice meta
  page.drawText("Bill to", { x: L, y, size: 9, font: bold, color: GREY });
  (s.billTo ?? []).forEach((line, i) => page.drawText(line, { x: L, y: y - 14 - i * 13, size: 10, font: i === 0 ? bold : reg, color: INK }));
  const meta: [string, string][] = [
    ["Invoice no.", s.number],
    ["Invoice date", s.printedDate],
    ["Terms", s.dueText ?? ""],
    ["Currency", s.currency],
  ];
  meta.forEach(([k, v], i) => {
    right(page, k, R - 120, y - i * 15, reg, 9, GREY);
    right(page, v, R, y - i * 15, bold, 10, INK);
  });
  y -= 90;

  // Line item table
  const cols = { desc: L + 8, qty: R - 190, unit: R - 95, amount: R - 8 };
  page.drawRectangle({ x: L, y: y - 6, width: R - L, height: 22, color: s.layout === "band" ? rgb(0.93, 0.95, 0.97) : rgb(0.94, 0.95, 0.94) });
  page.drawText("Description", { x: cols.desc, y, size: 9, font: bold, color: INK });
  right(page, "Qty", cols.qty, y, bold, 9);
  right(page, "Unit price", cols.unit, y, bold, 9);
  right(page, "Amount", cols.amount, y, bold, 9);
  y -= 26;
  s.lines.forEach((line, i) => {
    page.drawText(line.description, { x: cols.desc, y, size: 10, font: reg, color: INK });
    right(page, qtyText(line.qty), cols.qty, y, reg, 10);
    right(page, s.fmt(line.unit), cols.unit, y, reg, 10);
    right(page, s.fmt(t.amounts[i]), cols.amount, y, reg, 10);
    page.drawLine({ start: { x: L, y: y - 8 }, end: { x: R, y: y - 8 }, thickness: 0.5, color: RULE });
    y -= 24;
  });

  // Totals
  y -= 10;
  const rows: [string, number][] = [
    ["Subtotal", t.subtotal],
    [s.taxLabel, t.tax],
  ];
  rows.forEach(([k, v]) => {
    right(page, k, R - 110, y, reg, 10, GREY);
    right(page, s.fmt(v), cols.amount, y, reg, 10);
    y -= 18;
  });
  page.drawLine({ start: { x: R - 220, y: y + 8 }, end: { x: R, y: y + 8 }, thickness: 1, color: INK });
  y -= 8;
  right(page, `Total due (${s.currency})`, R - 110, y, bold, 12);
  right(page, s.fmt(t.total), cols.amount, y, bold, 13);

  // Footer
  page.drawLine({ start: { x: L, y: 90 }, end: { x: R, y: 90 }, thickness: 0.5, color: RULE });
  page.drawText(s.terms, { x: L, y: 72, size: 9, font: reg, color: GREY });
  page.drawText("Sample document for a software demo. The vendor and customer are fictional.", { x: L, y: 56, size: 7.5, font: reg, color: GREY });
}

function drawReceipt(page: PDFPage, s: Sample, t: Totals, mono: PDFFont, monoBold: PDFFont) {
  const [w, h] = s.pageSize;
  const cx = w / 2;
  const L = 18;
  const R = w - 18;
  let y = h - 40;
  center(page, s.vendor, cx, y, monoBold, 11);
  s.vendorLines.forEach((line) => {
    y -= 13;
    center(page, line, cx, y, mono, 8.5, GREY);
  });
  y -= 24;
  page.drawText(`Receipt ${s.number}`, { x: L, y, size: 9, font: mono, color: INK });
  y -= 12;
  page.drawText(s.printedDate, { x: L, y, size: 9, font: mono, color: INK });
  y -= 10;
  const dash = (yy: number) => center(page, "-".repeat(38), cx, yy, mono, 9, GREY);
  dash(y);
  y -= 16;
  s.lines.forEach((line, i) => {
    page.drawText(line.description, { x: L, y, size: 9, font: mono, color: INK });
    y -= 12;
    page.drawText(`  ${qtyText(line.qty)} x ${s.fmt(line.unit)}`, { x: L, y, size: 9, font: mono, color: GREY });
    right(page, s.fmt(t.amounts[i]), R, y, mono, 9);
    y -= 16;
  });
  dash(y + 4);
  y -= 10;
  page.drawText("Net", { x: L, y, size: 9, font: mono, color: INK });
  right(page, s.fmt(t.subtotal), R, y, mono, 9);
  y -= 13;
  page.drawText(s.taxLabel, { x: L, y, size: 9, font: mono, color: INK });
  right(page, s.fmt(t.tax), R, y, mono, 9);
  y -= 16;
  page.drawText("TOTAL EUR", { x: L, y, size: 11, font: monoBold, color: INK });
  right(page, s.fmt(t.total), R, y, monoBold, 11);
  y -= 30;
  center(page, s.terms, cx, y, mono, 8.5, GREY);
  center(page, "Fictional vendor, demo document.", cx, 24, mono, 7, GREY);
}

async function main() {
  mkdirSync(pdfDir, { recursive: true });
  mkdirSync(dirname(jsonPath), { recursive: true });
  const documents = [];

  for (const s of SAMPLES) {
    const t = totals(s);
    const pdf = await PDFDocument.create();
    pdf.setTitle(`${s.vendor} ${s.docType} ${s.number}`);
    pdf.setAuthor(s.vendor);
    pdf.setCreator("invoice-extractor sample generator");
    // Fixed dates keep the generated files byte-stable between runs.
    pdf.setCreationDate(new Date(`${s.isoDate}T09:00:00Z`));
    pdf.setModificationDate(new Date(`${s.isoDate}T09:00:00Z`));
    const page = pdf.addPage(s.pageSize);
    if (s.layout === "receipt") {
      drawReceipt(page, s, t, await pdf.embedFont(StandardFonts.Courier), await pdf.embedFont(StandardFonts.CourierBold));
    } else {
      drawInvoice(page, s, t, await pdf.embedFont(StandardFonts.Helvetica), await pdf.embedFont(StandardFonts.HelveticaBold));
    }
    writeFileSync(join(pdfDir, s.file), await pdf.save({ useObjectStreams: false }));

    documents.push({
      fileName: s.file,
      extraction: {
        document_type: s.docType,
        vendor: s.vendor,
        invoice_number: s.number,
        invoice_date: s.isoDate,
        currency: s.currency,
        line_items: s.lines.map((l, i) => ({
          description: l.description,
          quantity: l.qty,
          unit_price: l.unit,
          amount: t.amounts[i],
        })),
        subtotal: t.subtotal,
        tax: t.tax,
        total: t.total,
      },
    });
    console.log(`wrote public/samples/${s.file}  subtotal ${t.subtotal}  tax ${t.tax}  total ${t.total}`);
  }

  const out = {
    description:
      "Precomputed extraction for the bundled sample PDFs, used by demo mode. Values are copied as printed on each PDF and come from the same source data as scripts/generate-samples.ts; they were not produced by a live model call.",
    documents,
  };
  writeFileSync(jsonPath, JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote src/data/sample-extractions.json (${documents.length} documents)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
