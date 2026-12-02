"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "#extract", label: "Extract" },
  { href: "#results", label: "Results" },
  { href: "#checks", label: "Checks" },
];

function Mark() {
  // A folded invoice corner with a tick: the product in one shape.
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M5 2.5h11l5 5v16H5z" fill="var(--color-brand)" />
      <path d="M16 2.5v5h5" fill="var(--color-brand-dark)" />
      <path d="M9 15.5l3 3 5.5-6" fill="none" stroke="var(--color-marker)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SiteHeader({ live }: { live: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const badge = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        live ? "border-brand/30 bg-brand-soft text-brand" : "border-line-strong bg-surface text-muted"
      }`}
      title={live ? "ANTHROPIC_API_KEY is set: uploads are read live." : "No API key on the server: sample invoices only."}
    >
      <span className={`size-1.5 rounded-full ${live ? "bg-brand" : "bg-muted"}`} aria-hidden="true" />
      {live ? "Live mode" : "Demo mode"}
    </span>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#" className="flex items-center gap-2.5 font-display text-[1.05rem] font-bold tracking-[-0.01em]">
          <Mark />
          Invoice Extractor
        </a>

        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-sm font-medium text-muted transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
          {badge}
        </nav>

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Main" className="rise border-t border-line bg-surface px-4 pb-4 md:hidden">
          <ul>
            {LINKS.map((l) => (
              <li key={l.href} className="border-b border-line">
                <a href={l.href} className="flex min-h-12 items-center font-medium" onClick={() => setOpen(false)}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="pt-4">{badge}</div>
        </nav>
      )}
    </header>
  );
}
