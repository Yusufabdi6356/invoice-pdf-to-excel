import { liveModeEnabled } from "@/lib/claude-extract";
import { CHECKS } from "@/lib/validate";
import { Extractor } from "@/components/Extractor";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroCatch } from "@/components/HeroCatch";

// Live mode depends on a server env var, so read it per request rather than at build time.
export const dynamic = "force-dynamic";

export default function Home() {
  const live = liveModeEnabled();

  return (
    <>
      <SiteHeader live={live} />

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 pb-14 sm:px-6 md:grid-cols-12 md:gap-8 md:pt-16 md:pb-20">
          <div className="md:col-span-7">
            <h1 className="font-display text-[2.25rem] leading-[1.08] font-bold tracking-[-0.02em] text-ink sm:text-5xl md:text-[3.5rem]">
              Turn a pile of PDF invoices into one checked spreadsheet.
            </h1>
            <p className="mt-5 max-w-[34rem] text-lg text-muted">
              Each invoice or receipt is read into vendor, number, date, currency, line items and totals. Then the
              arithmetic is checked, repeated invoice numbers are caught, and you download a single Excel file with
              every problem listed next to the numbers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#extract"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                Start with the sample invoices
              </a>
              <a
                href="#checks"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-line-strong bg-surface px-5 font-semibold text-ink transition-colors hover:border-ink"
              >
                See what gets checked
              </a>
            </div>
          </div>
          <div className="md:col-span-5 md:pt-4">
            <HeroCatch />
          </div>
        </section>

        <Extractor live={live} />

        <section id="checks" className="scroll-mt-20 border-t border-line bg-surface">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-12">
            <div className="md:col-span-4">
              <h2 className="font-display text-2xl font-bold tracking-[-0.01em] sm:text-3xl">What gets checked</h2>
              <p className="mt-3 text-muted">
                The same checks run in the browser and again on the server when the spreadsheet is built, so the file
                never depends on what the page shows.
              </p>
            </div>
            <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 md:col-span-8">
              {CHECKS.map((c) => (
                <div key={c.code} className="border-l-2 border-line pl-4">
                  <dt className="flex items-baseline justify-between gap-3 font-semibold">
                    <span>{c.title}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        c.severity === "error" ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn"
                      }`}
                    >
                      {c.severity === "error" ? "Blocks" : "Warns"}
                    </span>
                  </dt>
                  <dd className="mt-1 text-sm text-muted">{c.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:px-6 md:flex-row md:justify-between">
          <p>Every vendor, customer and document on this page is fictional.</p>
          <p>{live ? "Live mode: uploads are read with the Claude API." : "Demo mode: no API key is set on this server."}</p>
        </div>
      </footer>
    </>
  );
}
