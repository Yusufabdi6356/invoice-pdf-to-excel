/**
 * Opens exported workbooks, prints every sheet, and checks the contents against the sample batch.
 *   node scripts/read-xlsx.mjs proof/ui-export.xlsx proof/cli-demo.xlsx
 * Exits 1 if any check fails.
 */
import ExcelJS from "exceljs";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("usage: node scripts/read-xlsx.mjs <file.xlsx> [...]");
  process.exit(2);
}

const show = (v) => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && "result" in v) return String(v.result);
  return String(v);
};

let failures = 0;
const check = (ok, label) => {
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failures++;
};

for (const file of files) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  console.log(`\n==== ${file}`);
  const data = {};
  for (const ws of wb.worksheets) {
    const rows = [];
    ws.eachRow((row) => rows.push(row.values.slice(1).map(show)));
    data[ws.name] = rows;
    console.log(`\n-- sheet "${ws.name}" (${rows.length} rows incl. header)`);
    for (const r of rows) console.log("  " + r.join(" | "));
  }

  console.log("\nChecks:");
  const names = wb.worksheets.map((s) => s.name);
  check(JSON.stringify(names) === JSON.stringify(["Invoices", "Line Items", "Issues"]), `sheets are ${names.join(", ")}`);
  const inv = data["Invoices"] ?? [];
  check(inv.length === 7, `Invoices has 6 document rows (got ${inv.length - 1})`);
  const statusCol = inv[0]?.indexOf("Status");
  const statuses = inv.slice(1).map((r) => r[statusCol]);
  check(statuses.filter((s) => s === "Needs review").length === 3 && statuses.filter((s) => s === "Passed").length === 3,
    `3 Needs review and 3 Passed (got ${statuses.join(", ")})`);
  const lark = inv.find((r) => r[3] === "LC-7781");
  check(lark && lark[8] === "2318.4" && lark[11] === "2138.4" && lark[4] === "2026-10-14",
    `Larkspur total 2318.4, expected 2138.4, date 2026-10-14 (got ${lark?.[8]}, ${lark?.[11]}, ${lark?.[4]})`);
  const lines = data["Line Items"] ?? [];
  check(lines.length === 1 + 24, `Line Items has 24 lines (got ${lines.length - 1})`);
  const issues = data["Issues"] ?? [];
  const codes = issues.slice(1).map((r) => r[4]).sort();
  check(JSON.stringify(codes) === JSON.stringify(["DUPLICATE_INVOICE_NUMBER", "DUPLICATE_INVOICE_NUMBER", "TOTAL_MISMATCH"]),
    `Issues are 2 duplicates + 1 total mismatch (got ${codes.join(", ")})`);
  const totalIssue = issues.find((r) => r[4] === "TOTAL_MISMATCH");
  check(totalIssue && totalIssue[7] === "2138.4" && totalIssue[8] === "2318.4", "total mismatch row has expected 2138.4 and actual 2318.4");
  const ws = wb.getWorksheet("Invoices");
  check(ws.getCell("I2").numFmt === "#,##0.00", `Total column uses number format #,##0.00 (got ${ws.getCell("I2").numFmt})`);
  check(typeof ws.getCell("I2").value === "number", "amounts are stored as numbers, not text");
}

console.log(`\n${failures === 0 ? "All checks passed." : `${failures} check(s) failed.`}`);
process.exit(failures === 0 ? 0 : 1);
