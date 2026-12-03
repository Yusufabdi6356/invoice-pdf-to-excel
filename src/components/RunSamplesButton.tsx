"use client";

import { ArrowRight } from "lucide-react";

/** Fired by buttons outside the tool; Extractor listens and runs the bundled sample batch. */
export const RUN_SAMPLES_EVENT = "invoice-checker:run-samples";

export function RunSamplesButton({ count, className = "" }: { count: number; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(RUN_SAMPLES_EVENT))}
      className={`inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-[var(--radius-control)] bg-lime px-6 text-base font-semibold text-lime-ink transition-colors hover:bg-lime-hover ${className}`}
    >
      Run {count} sample invoices
      <ArrowRight size={16} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
