import type { Metadata } from "next";
import { BrandMark } from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Page not found | Invoice Checker", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-[1240px] flex-col px-[18px] py-6 md:px-8">
      <a href="/" className="flex min-h-11 w-fit items-center gap-2.5 rounded-lg">
        <BrandMark size={32} />
        <span className="font-display text-[19px] font-extrabold tracking-[-0.02em]">Invoice Checker</span>
      </a>
      <div className="grid flex-1 items-center gap-12 py-12 md:grid-cols-2">
        <div>
          <p className="num text-sm text-coral">Issue · page_missing</p>
          <h1 className="mt-4 font-display text-[clamp(44px,7vw,88px)] leading-[0.95] font-extrabold tracking-[-0.035em]">
            This page <span className="text-coral">doesn&apos;t add up.</span>
          </h1>
          <p className="mt-6 max-w-[440px] text-lg text-soft">
            We checked every line and could not find it. The invoices are back on the home page.
          </p>
          <a
            href="/"
            className="mt-8 inline-flex min-h-[52px] items-center rounded-[var(--radius-control)] bg-lime px-6 font-semibold text-lime-ink"
          >
            Back to Invoice Checker
          </a>
        </div>
        <div className="num rounded-[var(--radius-panel)] border border-line-strong bg-panel text-sm" aria-hidden="true">
          <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-line px-5 py-3 text-muted">
            <span>page</span><span>expected</span><span>found</span>
          </div>
          <div className="grid grid-cols-[1.4fr_1fr_1fr] border-b border-line px-5 py-3">
            <span>/</span><span>1</span><span className="text-pass">1 ✓</span>
          </div>
          <div className="grid grid-cols-[1.4fr_1fr_1fr] bg-coral-cell px-5 py-3">
            <span>this URL</span><span>1</span><span className="font-semibold text-coral">0 ✕</span>
          </div>
        </div>
      </div>
    </main>
  );
}
