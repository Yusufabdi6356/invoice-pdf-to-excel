import { ScanLine, TriangleAlert, Upload } from "lucide-react";
import { liveModeEnabled } from "@/lib/claude-extract";
import { SAMPLE_RECORDS } from "@/lib/samples";
import { CHECKS } from "@/lib/validate";
import { Extractor } from "@/components/Extractor";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroVisual } from "@/components/HeroVisual";
import { RunSamplesButton } from "@/components/RunSamplesButton";

// Live mode depends on a server env var, so read it per request rather than at build time.
export const dynamic = "force-dynamic";

const STEPS = [
  {
    Icon: Upload,
    color: "text-lime",
    title: "1. Drop your PDFs",
    example: "larkspur-LC-7781.pdf",
    body: "Invoices or receipts, one file or a whole month's batch.",
  },
  {
    Icon: ScanLine,
    color: "text-read",
    title: "2. Fields are read",
    example: "LC-7781 · 2026-10-14 · USD",
    body: "Vendor, number, date, currency, each line item, tax and total.",
  },
  {
    Icon: TriangleAlert,
    color: "text-coral",
    title: "3. Mistakes are flagged",
    example: "2,138.40 ≠ 2,318.40",
    body: "Lines that don't add up, wrong totals, missing fields and duplicates.",
  },
];

// One failing line per check, so each rule is shown as well as described.
const EXAMPLES: Record<string, string> = {
  MISSING_FIELD: "invoice number: (blank)",
  LINES_SUBTOTAL_MISMATCH: "lines 1,980.00 · subtotal 2,160.00",
  TOTAL_MISMATCH: "1,980.00 + 158.40 ≠ 2,318.40",
  DUPLICATE_INVOICE_NUMBER: "BOS-10482 in two files",
  LINE_AMOUNT_MISMATCH: "4 × 45.00 printed as 190.00",
  INVALID_DATE: "2026-02-30",
};

export default function Home() {
  const live = liveModeEnabled();
  const sampleCount = SAMPLE_RECORDS.length;

  return (
    <div id="top">
      <SiteHeader live={live} />

      <main id="main" tabIndex={-1} className="focus:outline-none">
        {/* Hero */}
        <section className="mx-auto grid max-w-[1240px] items-center gap-16 px-[18px] pt-[26px] pb-[30px] md:px-8 md:pt-14 md:pb-[72px] lg:grid-cols-2">
          <div>
            <span className="num inline-flex items-center gap-2 rounded-full border border-lime-edge bg-lime-wash px-2.5 py-[5px] text-[11px] text-lime md:px-3 md:py-1.5 md:text-xs">
              <span className="size-1.5 rounded-full bg-lime" aria-hidden="true" />
              PDF → checked Excel<span className="hidden md:inline"> in one step</span>
            </span>
            <h1 className="mt-[18px] font-display text-[40px] leading-none font-extrabold tracking-[-0.03em] md:mt-6 md:text-[clamp(44px,5.6vw,76px)] md:leading-[0.98] md:tracking-[-0.035em]">
              Stop retyping invoices. <br className="hidden md:block" />
              <span className="text-lime">Start catching mistakes.</span>
            </h1>
            <p className="mt-4 text-base leading-[1.55] text-soft md:hidden">
              Every total added up again, wrong ones flagged before they reach your books.
            </p>
            <p className="mt-6 hidden max-w-[500px] text-lg leading-[1.6] text-soft md:block">
              Drop in PDF invoices and receipts. Every vendor, date, line item and total lands in one spreadsheet, and
              every number is added up again, so wrong totals and duplicate invoices are flagged before they reach your
              books.
            </p>
            <div className="mt-[22px] flex flex-col gap-3 sm:flex-row sm:flex-wrap md:mt-[34px]">
              <RunSamplesButton count={sampleCount} className="w-full sm:w-auto" />
              <a
                href="#how"
                className="hidden min-h-[52px] items-center justify-center rounded-[var(--radius-control)] border border-line-strong px-[22px] text-base font-medium transition-colors hover:border-lime hover:text-lime sm:inline-flex"
              >
                How it works
              </a>
            </div>
          </div>

          {/* Phones get the same scene, scaled down, so the mismatch is still the first thing you see. */}
          <div className="h-[300px] overflow-hidden pt-4 sm:hidden" aria-hidden="true">
            <div className="w-[172%] origin-top-left scale-[0.58]">
              <HeroVisual />
            </div>
          </div>
          <div className="hidden pt-4 sm:block lg:pt-0">
            <HeroVisual />
          </div>
        </section>

        {/* Stats */}
        <section aria-label="At a glance" className="border-y border-rule bg-band">
          <dl className="mx-auto grid max-w-[1240px] grid-cols-1 gap-6 px-[18px] py-[26px] sm:grid-cols-3 md:px-8">
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-soft">on every document</dt>
              <dd className="font-display text-[30px] font-extrabold text-lime md:text-[34px]">{CHECKS.length} checks</dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-soft">Invoices, Line Items, Issues</dt>
              <dd className="font-display text-[30px] font-extrabold md:text-[34px]">3 sheets</dd>
            </div>
            <div className="flex flex-col-reverse">
              <dt className="mt-1 text-sm text-soft">drag in a whole batch</dt>
              <dd className="font-display text-[30px] font-extrabold md:text-[34px]">PDF + receipts</dd>
            </div>
          </dl>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-[1240px] scroll-mt-20 px-[18px] pt-14 pb-10 md:px-8 md:pt-20">
          <h2 className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.02em] md:text-[40px]">
            Three steps, nothing to set up
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map(({ Icon, color, title, body, example }) => (
              <li key={title} className="rounded-[var(--radius-panel)] border border-line bg-panel p-[26px]">
                <Icon size={28} strokeWidth={1.8} className={color} aria-hidden="true" />
                <h3 className="mt-[18px] mb-2 text-[19px] font-semibold">{title}</h3>
                <p className="text-[15px] leading-[1.55] text-soft">{body}</p>
                <p className={`num mt-5 border-t border-dashed border-line-strong pt-3 text-xs ${color}`}>{example}</p>
              </li>
            ))}
          </ol>
        </section>

        <Extractor live={live} />

        {/* What gets checked */}
        <section id="checks" className="scroll-mt-20 border-t border-rule bg-band">
          <div className="mx-auto grid max-w-[1240px] gap-8 px-[18px] py-14 md:grid-cols-12 md:px-8">
            <div className="md:col-span-4">
              <h2 className="font-display text-[26px] font-extrabold tracking-[-0.02em] md:text-[32px]">What gets checked</h2>
              <p className="mt-3 text-soft">
                The same checks run in the browser and again on the server when the spreadsheet is built, so the file
                never depends on what the page shows.
              </p>
            </div>
            <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 md:col-span-8">
              {CHECKS.map((c) => (
                <div key={c.code} className="border-l-2 border-line-strong pl-4">
                  <dt className="flex items-baseline justify-between gap-3 font-semibold">
                    <span>{c.title}</span>
                    <span
                      className={`num shrink-0 rounded-full border px-2 py-0.5 text-xs ${
                        c.severity === "error" ? "border-coral-edge text-coral" : "border-[#4d4020] text-warn"
                      }`}
                    >
                      {c.severity === "error" ? "Blocks" : "Warns"}
                    </span>
                  </dt>
                  <dd className="mt-1 text-sm text-soft">{c.detail}</dd>
                  <dd className="num mt-1.5 text-xs text-coral">e.g. {EXAMPLES[c.code]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-2 px-[18px] py-8 text-sm text-muted md:flex-row md:justify-between md:px-8">
          <p>Sample vendors are fictional. Live mode reads your own PDFs with an API key.</p>
          <p>{live ? "Live mode: uploads are read with the Claude API." : "Demo mode: no API key is set on this server."}</p>
        </div>
      </footer>
    </div>
  );
}
