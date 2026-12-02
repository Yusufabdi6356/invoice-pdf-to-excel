"""Extract a folder of PDF invoices into one checked .xlsx (sheets: Invoices, Line Items, Issues).

Demo mode (no API key, uses the bundled extraction JSON for the sample PDFs):
    python cli/extract.py public/samples --demo --out proof/cli-demo.xlsx

Live mode (reads each PDF with the Claude API; needs ANTHROPIC_API_KEY):
    python cli/extract.py path/to/invoices --out invoices.xlsx

The checks match the web app (src/lib/validate.ts): line items sum to the subtotal,
subtotal plus tax equals the total, required fields are present, dates are real dates,
and no invoice number appears twice in the batch. A one-cent rounding difference is allowed.
"""

from __future__ import annotations

import argparse
import base64
import json
import re
import sys
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
MODEL = "claude-opus-5-5"
TOLERANCE_CENTS = 1

STATUS_LABEL = {"passed": "Passed", "warning": "Check warning", "error": "Needs review"}
ISSUE_LABEL = {
    "MISSING_FIELD": "Missing field",
    "INVALID_DATE": "Invalid date",
    "INVALID_CURRENCY": "Unknown currency",
    "NO_LINE_ITEMS": "No line items",
    "LINE_AMOUNT_MISMATCH": "Qty x price ≠ amount",
    "LINES_SUBTOTAL_MISMATCH": "Lines ≠ subtotal",
    "TOTAL_MISMATCH": "Subtotal + tax ≠ total",
    "DUPLICATE_INVOICE_NUMBER": "Duplicate invoice number",
}
FILL = {"passed": "FFE3F1E8", "warning": "FFFBF0C9", "error": "FFF8DEDB"}


# ---------------------------------------------------------------- extraction


def extract_live(pdf: Path) -> dict:
    """Send one PDF to Claude as a base64 document block and get schema-shaped JSON back."""
    import anthropic

    schema = json.loads((DATA / "invoice-schema.json").read_text(encoding="utf-8"))
    prompt = json.loads((DATA / "extraction-prompt.json").read_text(encoding="utf-8"))
    client = anthropic.Anthropic()
    response = client.messages.create(
        model=MODEL,
        max_tokens=16000,
        system=prompt["system"],
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "document",
                        "source": {
                            "type": "base64",
                            "media_type": "application/pdf",
                            "data": base64.standard_b64encode(pdf.read_bytes()).decode("ascii"),
                        },
                    },
                    {"type": "text", "text": prompt["user"]},
                ],
            }
        ],
        output_config={"format": {"type": "json_schema", "schema": schema}},
    )
    # Check why the model stopped before reading any content.
    if response.stop_reason == "refusal":
        details = getattr(response, "stop_details", None)
        why = getattr(details, "explanation", None) if details else None
        raise RuntimeError(f"the model declined to process this document{': ' + why if why else ''}")
    if response.stop_reason == "max_tokens":
        raise RuntimeError("the output hit max_tokens; split the document")
    text = next((b.text for b in response.content if b.type == "text"), None)
    if not text:
        raise RuntimeError("the API returned no extraction")
    return json.loads(text)


def load_demo() -> dict[str, dict]:
    bundled = json.loads((DATA / "sample-extractions.json").read_text(encoding="utf-8"))
    return {d["fileName"]: d["extraction"] for d in bundled["documents"]}


# ---------------------------------------------------------------- normalising


def to_number(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    if not isinstance(v, str) or not v.strip():
        return None
    s = v.strip()
    negative = s.startswith("(") and s.endswith(")")
    s = re.sub(r"[^0-9.,-]", "", s.strip("()"))
    if re.search(r",\d{1,2}$", s) and s.rfind(",") > s.rfind("."):
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", "")
    try:
        n = float(s)
    except ValueError:
        return None
    return -n if negative else n


def to_text(v):
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return str(v)
    if not isinstance(v, str):
        return None
    return v.strip() or None


def normalize(raw: dict) -> dict:
    lines = []
    for li in raw.get("line_items") or []:
        if isinstance(li, dict):
            lines.append(
                {
                    "description": to_text(li.get("description")) or "",
                    "quantity": to_number(li.get("quantity")),
                    "unit_price": to_number(li.get("unit_price")),
                    "amount": to_number(li.get("amount")),
                }
            )
    currency = to_text(raw.get("currency"))
    doc_type = raw.get("document_type")
    return {
        "document_type": doc_type if doc_type in ("invoice", "receipt") else "other",
        "vendor": to_text(raw.get("vendor")),
        "invoice_number": to_text(raw.get("invoice_number")),
        "invoice_date": to_text(raw.get("invoice_date")),
        "currency": currency.upper() if currency else None,
        "line_items": lines,
        "subtotal": to_number(raw.get("subtotal")),
        "tax": to_number(raw.get("tax")),
        "total": to_number(raw.get("total")),
    }


# ---------------------------------------------------------------- validation


def cents(n: float) -> int:
    return round(n * 100)


def round2(n: float) -> float:
    return cents(n) / 100


def differs(a: float, b: float) -> bool:
    return abs(cents(a) - cents(b)) > TOLERANCE_CENTS


def is_iso_date(s: str) -> bool:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        return False
    try:
        date.fromisoformat(s)
        return True
    except ValueError:
        return False


def money(n: float) -> str:
    return f"{n:,.2f}"


def check(doc: dict) -> dict:
    d = doc["data"]
    issues = []

    def add(severity, code, field, message, expected=None, actual=None):
        issues.append(
            {
                "file": doc["file"],
                "number": d["invoice_number"],
                "severity": severity,
                "code": code,
                "field": field,
                "message": message,
                "expected": expected,
                "actual": actual,
            }
        )

    for field, label in [
        ("vendor", "Vendor"),
        ("invoice_number", "Invoice number"),
        ("invoice_date", "Date"),
        ("currency", "Currency"),
        ("total", "Total"),
    ]:
        if d[field] is None:
            add("error", "MISSING_FIELD", field, f"{label} is missing.")
    if d["invoice_date"] and not is_iso_date(d["invoice_date"]):
        add("error", "INVALID_DATE", "invoice_date", f'"{d["invoice_date"]}" is not a valid date.', "YYYY-MM-DD", d["invoice_date"])
    if d["currency"] and not re.fullmatch(r"[A-Z]{3}", d["currency"]):
        add("warning", "INVALID_CURRENCY", "currency", f'"{d["currency"]}" is not a three-letter currency code.', "ISO 4217 code", d["currency"])

    line_sum = 0.0
    complete = bool(d["line_items"])
    if not d["line_items"]:
        add("warning", "NO_LINE_ITEMS", "line_items", "No line items were found, so line totals could not be checked.")
    for i, li in enumerate(d["line_items"]):
        q, p, a = li["quantity"], li["unit_price"], li["amount"]
        if None not in (q, p, a) and differs(q * p, a):
            add("warning", "LINE_AMOUNT_MISMATCH", f"line_items[{i}].amount",
                f"Line {i + 1}: {q:g} x {money(p)} is {money(q * p)}, but the line says {money(a)}.", round2(q * p), a)
        if a is not None:
            line_sum += a
        elif q is not None and p is not None:
            line_sum += q * p
        else:
            complete = False
            add("warning", "MISSING_FIELD", f"line_items[{i}].amount", f"Line {i + 1} has no amount.")
    line_sum = round2(line_sum)

    if d["subtotal"] is None:
        add("warning", "MISSING_FIELD", "subtotal", "No subtotal printed; the line items were checked against the total instead.")
    elif complete and differs(line_sum, d["subtotal"]):
        add("error", "LINES_SUBTOTAL_MISMATCH", "subtotal",
            f"Line items add up to {money(line_sum)}, but the subtotal says {money(d['subtotal'])} "
            f"(off by {money(abs(line_sum - d['subtotal']))}).", line_sum, d["subtotal"])

    base = d["subtotal"] if d["subtotal"] is not None else (line_sum if complete else None)
    expected_total = None if base is None else round2(base + (d["tax"] or 0))
    if expected_total is not None and d["total"] is not None and differs(expected_total, d["total"]):
        what = "Subtotal plus tax" if d["subtotal"] is not None else "Line items plus tax"
        add("error", "TOTAL_MISMATCH", "total",
            f"{what} is {money(expected_total)}, but the total says {money(d['total'])} "
            f"(off by {money(abs(expected_total - d['total']))}).", expected_total, d["total"])

    return {"doc": doc, "issues": issues, "line_sum": line_sum, "expected_total": expected_total}


def validate(docs: list[dict]) -> list[dict]:
    checks = [check(doc) for doc in docs]
    groups: dict[str, list[int]] = {}
    for i, doc in enumerate(docs):
        n = doc["data"]["invoice_number"]
        if n:
            groups.setdefault(re.sub(r"[\s#]", "", n.upper()), []).append(i)
    for idx in groups.values():
        if len(idx) < 2:
            continue
        for i in idx:
            others = ", ".join(docs[j]["file"] for j in idx if j != i)
            n = docs[i]["data"]["invoice_number"]
            checks[i]["issues"].append(
                {"file": docs[i]["file"], "number": n, "severity": "error", "code": "DUPLICATE_INVOICE_NUMBER",
                 "field": "invoice_number", "message": f"Invoice number {n} also appears in {others}.",
                 "expected": None, "actual": n}
            )
    for c in checks:
        sev = {i["severity"] for i in c["issues"]}
        c["status"] = "error" if "error" in sev else ("warning" if sev else "passed")
    return checks


# ---------------------------------------------------------------- workbook


def style(ws, money_cols: list[int], date_cols: tuple[int, ...] = ()):
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFFFF")
        cell.fill = PatternFill("solid", fgColor="FF1A2B3C")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for row in ws.iter_rows(min_row=2):
        for c in money_cols:
            row[c - 1].number_format = "#,##0.00"
        for c in date_cols:
            row[c - 1].number_format = "yyyy-mm-dd"


def write_workbook(checks: list[dict], out: Path) -> None:
    wb = Workbook()
    inv = wb.active
    inv.title = "Invoices"
    inv.append(["File", "Type", "Vendor", "Invoice no.", "Date", "Currency", "Subtotal", "Tax", "Total",
                "Line items", "Line item sum", "Expected total", "Status", "Issues"])
    for c in checks:
        d = c["doc"]["data"]
        dt = d["invoice_date"]
        inv.append([c["doc"]["file"], d["document_type"], d["vendor"], d["invoice_number"],
                    date.fromisoformat(dt) if dt and is_iso_date(dt) else dt, d["currency"],
                    d["subtotal"], d["tax"], d["total"], len(d["line_items"]), c["line_sum"],
                    c["expected_total"], STATUS_LABEL[c["status"]], len(c["issues"])])
        inv.cell(inv.max_row, 13).fill = PatternFill("solid", fgColor=FILL[c["status"]])
    style(inv, [7, 8, 9, 11, 12], (5,))

    lines = wb.create_sheet("Line Items")
    lines.append(["File", "Invoice no.", "Vendor", "Line", "Description", "Quantity", "Unit price", "Amount", "Currency"])
    for c in checks:
        d = c["doc"]["data"]
        for i, li in enumerate(d["line_items"], 1):
            lines.append([c["doc"]["file"], d["invoice_number"], d["vendor"], i, li["description"],
                          li["quantity"], li["unit_price"], li["amount"], d["currency"]])
    style(lines, [7, 8])

    iss = wb.create_sheet("Issues")
    iss.append(["File", "Invoice no.", "Severity", "Check", "Code", "Field", "Message", "Expected", "Actual"])
    all_issues = [i for c in checks for i in c["issues"]]
    if not all_issues:
        iss.append([None, None, None, None, None, None, "No issues found. Every document passed every check."])
    for i in all_issues:
        iss.append([i["file"], i["number"], i["severity"], ISSUE_LABEL[i["code"]], i["code"], i["field"],
                    i["message"], i["expected"], i["actual"]])
        iss.cell(iss.max_row, 3).fill = PatternFill("solid", fgColor=FILL["error" if i["severity"] == "error" else "warning"])
    style(iss, [8, 9])

    for ws, widths in [(inv, [40, 10, 30, 18, 12, 10, 13, 11, 13, 11, 14, 15, 15, 8]),
                       (lines, [40, 18, 30, 6, 44, 10, 12, 13, 10]),
                       (iss, [40, 18, 10, 26, 26, 20, 80, 13, 13])]:
        for col, w in enumerate(widths, 1):
            ws.column_dimensions[ws.cell(1, col).column_letter].width = w

    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)


# ---------------------------------------------------------------- main


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("folder", nargs="?", default=str(ROOT / "public" / "samples"), help="folder of PDF files")
    ap.add_argument("--out", default="invoices.xlsx", help="output .xlsx path (default: invoices.xlsx)")
    ap.add_argument("--demo", action="store_true", help="use the bundled extraction JSON instead of the API")
    args = ap.parse_args(argv)

    folder = Path(args.folder)
    pdfs = sorted(p for p in folder.iterdir() if p.suffix.lower() == ".pdf") if folder.is_dir() else []
    if not pdfs:
        print(f"No PDF files found in {folder}", file=sys.stderr)
        return 2

    demo = load_demo() if args.demo else None
    if not args.demo:
        import os

        if not os.environ.get("ANTHROPIC_API_KEY"):
            print("ANTHROPIC_API_KEY is not set. Set it for live extraction, or pass --demo.", file=sys.stderr)
            return 2

    docs = []
    for pdf in pdfs:
        if demo is not None:
            raw = demo.get(pdf.name)
            if raw is None:
                print(f"  skip  {pdf.name}: demo mode only has data for the bundled samples")
                continue
        else:
            try:
                raw = extract_live(pdf)
            except Exception as e:  # report and carry on with the rest of the folder
                print(f"  fail  {pdf.name}: {e}")
                continue
        docs.append({"file": pdf.name, "data": normalize(raw)})
        print(f"  read  {pdf.name}")

    if not docs:
        print("Nothing was extracted.", file=sys.stderr)
        return 1

    checks = validate(docs)
    write_workbook(checks, Path(args.out))
    for c in checks:
        d = c["doc"]["data"]
        print(f"  {STATUS_LABEL[c['status']]:<13} {d['invoice_number'] or '-':<15} {d['vendor'] or '-'}")
        for i in c["issues"]:
            print(f"      {i['severity']}: {i['message']}")
    n_err = sum(c["status"] == "error" for c in checks)
    n_iss = sum(len(c["issues"]) for c in checks)
    print(f"{len(checks)} documents, {n_err} need review, {n_iss} issues. Wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
