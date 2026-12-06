/**
 * The one real catch from the sample batch: the Larkspur Catering invoice on paper, with the fields
 * that were read outlined, laid over the spreadsheet it turns into. Values match the bundled sample.
 */
const LINES: [string, string][] = [
  ["Working lunch × 40", "1,300.00"],
  ["Coffee service × 40", "240.00"],
  ["Pastry platter × 4", "180.00"],
  ["Event staff × 4 h", "260.00"],
];

const ROWS: { vendor: string; expected: string; printed: string; bad?: boolean }[] = [
  { vendor: "Kestrel Cloud", expected: "455.40", printed: "455.40" },
  { vendor: "Larkspur Catering", expected: "2,138.40", printed: "2,318.40", bad: true },
  { vendor: "Tidewater Print", expected: "954.24", printed: "954.24" },
];

const read = "outline-2 outline-offset-[3px] outline-read outline-solid rounded-[3px]";

export function HeroVisual() {
  return (
    <figure
      className="relative mx-auto min-h-[470px] w-full max-w-[600px] lg:max-w-none"
      role="img"
      aria-label="Example from the sample batch: the Larkspur Catering invoice LC-7781 prints a total of 2,318.40, but its lines plus tax come to 2,138.40, so the spreadsheet flags it as off by 180.00."
    >
      {/* Paper invoice */}
      <div className="hero-paper absolute top-0 left-0 w-[66%] rotate-[-2.5deg] rounded-[10px] bg-paper px-[22px] pt-[22px] pb-[26px] text-paper-ink shadow-[0_30px_60px_-30px_rgba(0,0,0,0.8)]">
        <span className="hero-scan pointer-events-none absolute inset-x-0 h-[3px] bg-read shadow-[0_0_18px_4px_rgba(122,200,255,0.55)]" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div className={read}>
            <p className="text-[15px] leading-tight font-bold">Larkspur Catering</p>
            <p className="mt-0.5 text-[11px] text-paper-soft">47 Orchard Parade, Wexley Green</p>
          </div>
          <div className={`text-right ${read}`}>
            <p className="num text-xs">LC-7781</p>
            <p className="num mt-0.5 text-[11px] text-paper-soft">2026-10-14</p>
          </div>
        </div>
        <div className="num mt-[18px] grid gap-[7px] text-[11px] text-[#3b434d]">
          {LINES.map(([d, a]) => (
            <div key={d} className="flex justify-between gap-3">
              <span>{d}</span>
              <span>{a}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-paper-rule pt-[7px]">
            <span>Tax 8%</span>
            <span>158.40</span>
          </div>
          <div className="flex justify-between rounded-[3px] bg-paper-flag text-[13px] font-semibold text-paper-ink outline-2 outline-offset-[3px] outline-coral-strong outline-solid">
            <span>TOTAL USD</span>
            <span>2,318.40</span>
          </div>
        </div>
      </div>
      <span className="hero-tag num absolute -top-3.5 left-[6%] rounded-md bg-read px-2 py-[3px] text-[11px] font-semibold text-night">
        vendor · read
      </span>

      {/* Spreadsheet preview */}
      <div className="hero-sheet absolute right-0 bottom-0 w-[72%] overflow-hidden rounded-[14px] border border-line-strong bg-panel shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]">
        <div className="num flex gap-1.5 border-b border-line-strong px-3.5 py-2.5 text-[11px] text-muted">
          <span className="text-lime">Invoices</span>
          <span>·</span>
          <span>Line Items</span>
          <span>·</span>
          <span className="text-coral">Issues (3)</span>
        </div>
        <div className="num text-xs">
          <div className="grid grid-cols-[1.6fr_1fr_1fr] border-b border-[#222831] px-3.5 py-[9px] text-muted">
            <span>vendor</span>
            <span>expected</span>
            <span>printed</span>
          </div>
          {ROWS.map((r, i) => (
            <div
              key={r.vendor}
              className={`grid grid-cols-[1.6fr_1fr_1fr] gap-2 px-3.5 py-[9px] ${i < ROWS.length - 1 ? "border-b border-[#222831]" : ""} ${
                r.bad ? "hero-flag bg-coral-cell" : ""
              }`}
            >
              <span className="truncate">{r.vendor}</span>
              <span>{r.expected}</span>
              <span className={r.bad ? "font-semibold text-coral" : "text-pass"}>
                {r.printed} {r.bad ? "✕" : "✓"}
              </span>
            </div>
          ))}
        </div>
      </div>
      <span className="hero-tag hero-tag-late num absolute right-[4%] bottom-[150px] rounded-md bg-coral-strong px-2 py-[3px] text-[11px] font-semibold text-night">
        off by 180.00
      </span>
    </figure>
  );
}
