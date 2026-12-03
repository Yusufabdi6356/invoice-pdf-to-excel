# Invoice Checker

**Live demo:** https://invoice-extractor-lake-delta.vercel.app (demo mode, made-up data)

![Dark results table: the duplicate invoice numbers and the wrong Larkspur total are listed first in coral, with the Larkspur row opened to its issue and line items](proof/desktop-03-sample-results.png)

> **Design direction.** Bricolage Grotesque for headings, Inter for body text, JetBrains Mono for every number.
> Dark base (#0d1015) with #151a21 panels and #252c35 borders. Lime (#c6f432) for actions, coral (#ff8c6b, #ff5d3a) only for values that fail a check, blue (#4fb3ff) for fields that were read, green (#9be37a) for passed checks.
> The hero shows a tilted paper invoice over a spreadsheet preview, built in HTML and CSS. Radius: 12px on controls, 16px on panels. All text is at least 4.5:1 against its background, every control is at least 44px tall, and the entrance motion is off under `prefers-reduced-motion`.

Upload PDF invoices or receipts and get one Excel file back. Each document is read into vendor, invoice number, date, currency, line items (description, quantity, unit price, amount), subtotal, tax and total. Every document is then checked, and the problems are listed in the page and in the spreadsheet.

Next.js (App Router) + TypeScript + Tailwind, exceljs for the workbook, the Claude API for live extraction, and a Python CLI that does the same job for a folder.

## Features

- **Upload** one or many PDFs (drag and drop or file picker, 4 MB each).
- **Checks** on every document:
  - line items add up to the subtotal
  - subtotal plus tax equals the total
  - vendor, invoice number, date, currency and total are present
  - the date is a real calendar date
  - no invoice number appears twice in the batch (case, spaces and `#` are ignored, so `#bos 10482` matches `BOS-10482`)
  - quantity x unit price equals the line amount (a warning, since some vendors round per line)

  A one-cent difference is allowed for rounding.
- **Results table** with a status for each document, flagged documents first. Wrong values are set in coral, and each row opens to show the issue text, the line items and the printed subtotal, tax and total. On phones the table becomes one card per document: flagged cards first with the reason on top, then compact passed cards.
- **Download .xlsx** with three sheets: `Invoices`, `Line Items`, `Issues`. Amounts are stored as numbers with a `#,##0.00` format and dates as real Excel dates. The header row is frozen and filterable. The server runs the validation again when it builds the file, so the spreadsheet does not rely on what the browser sent.
- **Python CLI** (`cli/extract.py`) that does the same for a folder of PDFs.

## Demo mode and live mode

| | Demo mode (default) | Live mode |
|---|---|---|
| When | `ANTHROPIC_API_KEY` is not set | `ANTHROPIC_API_KEY` is set on the server |
| Sample invoices | "Run 6 sample invoices" (hero) or "Try sample invoices" runs the full check and export on 6 bundled PDFs, using the precomputed extraction in `src/data/sample-extractions.json` | Same |
| Your own PDFs | The upload returns a clear message that live extraction needs an API key | Each PDF is posted to `/api/extract`, sent to Claude as a base64 `document` block, and returned as JSON that follows `src/data/invoice-schema.json` (structured outputs) |

The six samples are fictional vendors in USD, GBP and EUR. Two have planted problems:

- `larkspur-catering-LC-7781.pdf` prints a total of 2,318.40 where subtotal plus tax is 2,138.40 (two digits swapped).
- `bramblewood-office-supply-BOS-10482-resent.pdf` reuses invoice number BOS-10482.

The live path uses the official `@anthropic-ai/sdk` with model `claude-opus-5-5`. It checks `stop_reason` (including `refusal` and `max_tokens`) before reading the content, and it maps API errors to plain messages. The PDF signature is checked on the server, so a renamed file is rejected.

## Run it

```bash
npm install
npm run dev            # http://localhost:3101
```

Other scripts:

```bash
npm test               # Vitest: validation and xlsx export (23 tests)
npm run typecheck
npm run build && npm start      # production build on port 3101
npm run samples        # regenerate the 6 sample PDFs and their extraction JSON
npm run screenshots    # with the app running: Edge screenshots into proof/
node scripts/read-xlsx.mjs proof/ui-export.xlsx proof/cli-demo.xlsx   # read exported workbooks back and check them
```

### Python CLI

```bash
python -m venv .venv
.venv/Scripts/pip install -r cli/requirements.txt      # anthropic, openpyxl

# Demo: uses the bundled JSON for the sample PDFs, no API key needed
.venv/Scripts/python cli/extract.py public/samples --demo --out invoices.xlsx

# Live: reads each PDF with the Claude API
ANTHROPIC_API_KEY=... .venv/Scripts/python cli/extract.py path/to/pdfs --out invoices.xlsx
```

The CLI prints a status line per document and writes the same three sheets. Without `--demo` and without a key it stops with a message and writes nothing.

## Environment variables

| Name | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Turns on live extraction in the web app and the CLI. Leave it unset for demo mode. |

`.env.example` has a placeholder only.

## Deploying

The app is built for Vercel: no file system writes at runtime, no background work, and the workbook is built in memory. Uploads go one file per request to stay under Vercel's 4.5 MB request limit, and `/api/extract` allows up to 60 seconds per file.

## Project layout

```
src/app/page.tsx              hero, stats, how it works, the tool, checks
src/app/api/extract/route.ts  live extraction (503 with a clear message in demo mode)
src/app/api/export/route.ts   builds the .xlsx in memory
src/components/               Extractor (upload, results, download), SiteHeader, HeroVisual, RunSamplesButton
src/lib/validate.ts           all checks
src/lib/export-xlsx.ts        workbook builder (exceljs)
src/lib/claude-extract.ts     Claude API call with structured output
src/data/                     JSON schema, prompt, precomputed sample extraction
scripts/generate-samples.ts   makes the sample PDFs (pdf-lib)
scripts/screenshots.mjs       Playwright + installed Edge
scripts/read-xlsx.mjs         opens exported workbooks and checks their contents
cli/extract.py                Python CLI (anthropic + openpyxl)
```

## Proof

Everything in `proof/` was produced in this build:

| File | What it shows |
|---|---|
| `desktop-01-landing.png`, `desktop-02-landing-full.png` | Landing page at 1440x900: header, hero with the paper invoice over the spreadsheet preview, stats; then the full page |
| `desktop-03-sample-results.png` | Sample batch run from the hero button: 3 flagged rows first (two duplicates, one wrong total with "should be 2,138.40"), then 3 passed; the Larkspur row is open |
| `desktop-04-row-details.png` | Two rows opened, with issue text and line items |
| `desktop-05-upload-demo-message.png` | The upload panel after uploading a PDF in demo mode: the API key message |
| `desktop-06-full-with-results.png` | Full page after a run |
| `mobile-01-landing.png` to `mobile-07-full-with-results.png` | The same flow at 375x812: landing, menu open, Upload link, result cards (flagged first, then passed), the Larkspur card with its line items, upload message, full page |
| `screenshots-log.txt` | What the screenshot run clicked and read: the "How it works" anchor, summary text, row and card order, flagged cells, horizontal overflow (0 px at both sizes), console errors |
| `ui-export.xlsx` | The workbook downloaded with the Download .xlsx button |
| `cli-demo.xlsx`, `cli-demo-output.txt` | Python CLI run in demo mode, and the no-key run that refuses to write |
| `xlsx-readback.txt` | Both workbooks opened again and checked: sheet names, row counts, statuses, the Larkspur values, issue codes, number formats (all checks pass) |
| `test-output.txt` | Vitest: 2 files, 23 tests passed |
| `build-output.txt` | `tsc --noEmit` and `next build` both exit 0 |
| `generate-samples-output.txt` | Sample regeneration, with the files byte-identical before and after |

## Known gaps

- **Live extraction was not run.** The brief forbids calling the API during testing, so the Claude path in `/api/extract` and in the CLI was type-checked and built but never sent a real request. How well it reads real-world scans has not been measured.
- The six PDFs are clean, machine-generated documents. Scanned or photographed receipts were not tested.
- The console error in `screenshots-log.txt` is the expected 503 from `/api/extract` in demo mode; there are no other console errors.
- Multi-page invoices, credit notes and mixed-currency batches are not treated specially. Totals are not converted between currencies.
