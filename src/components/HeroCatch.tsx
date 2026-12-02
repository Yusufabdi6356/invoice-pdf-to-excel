/** The one real catch from the sample batch, drawn as the bottom of an invoice with a highlighter mark. */
export function HeroCatch() {
  return (
    <figure className="relative">
      <div className="rotate-[-1.2deg] rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-[0_1px_0_var(--color-line),0_18px_40px_-24px_rgba(21,33,43,0.35)] sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <p className="font-display text-lg font-bold text-[#7a3d73]">Larkspur Catering</p>
            <p className="text-xs text-muted">47 Orchard Parade, Wexley Green</p>
          </div>
          <div className="text-right text-xs text-muted">
            <p>
              Invoice <span className="font-semibold text-ink">LC-7781</span>
            </p>
            <p>14 Oct 2026</p>
          </div>
        </div>
        <dl className="num mt-4 grid grid-cols-[1fr_auto] gap-y-1.5 text-sm">
          <dt className="text-muted">Working lunch buffet, 40 guests</dt>
          <dd className="text-right">1,300.00</dd>
          <dt className="text-muted">Coffee, pastries, event staff</dt>
          <dd className="text-right">680.00</dd>
          <dt className="mt-2 border-t border-line pt-2 text-muted">Subtotal</dt>
          <dd className="mt-2 border-t border-line pt-2 text-right">1,980.00</dd>
          <dt className="text-muted">Tax (8%)</dt>
          <dd className="text-right">158.40</dd>
          <dt className="mt-1 font-semibold">Total due (USD)</dt>
          <dd className="mt-1 text-right text-lg font-bold">
            <span className="marker marker-draw">$2,318.40</span>
          </dd>
        </dl>
      </div>
      <figcaption className="mt-5 ml-auto max-w-[19rem] border-l-2 border-bad pl-3 text-sm md:mt-4 md:-mr-2">
        <span className="font-semibold text-bad">Total mismatch.</span>{" "}
        <span className="text-muted">
          1,980.00 plus 158.40 is <span className="num font-semibold text-ink">2,138.40</span>. Two digits were
          swapped, which would have overpaid by 180.00.
        </span>
      </figcaption>
    </figure>
  );
}
