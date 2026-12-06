"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#extract", label: "Upload" },
  { href: "#results", label: "Results" },
];

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[9px] bg-lime"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.53} height={size * 0.53} viewBox="0 0 24 24" fill="none" stroke="#0d1015" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 13l4 4L19 7" />
      </svg>
    </span>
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
      className={`num inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
        live ? "border-lime-edge bg-lime-wash text-lime" : "border-line-strong text-soft"
      }`}
      title={live ? "ANTHROPIC_API_KEY is set: uploads are read live." : "No API key on the server: sample invoices only."}
    >
      <span className={`size-1.5 rounded-full ${live ? "bg-lime" : "bg-muted"}`} aria-hidden="true" />
      {live ? "Live mode" : "Demo mode"}
    </span>
  );

  return (
    <header className="sticky top-0 z-30 bg-night/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1240px] items-center justify-between gap-4 px-[18px] md:h-[78px] md:px-8">
        <a href="#top" className="flex min-h-11 items-center gap-2.5 rounded-lg">
          <BrandMark size={32} />
          <span className="font-display text-[17px] font-extrabold tracking-[-0.02em] md:text-[19px]">Invoice Checker</span>
        </a>

        <nav aria-label="Main" className="hidden items-center gap-6 text-sm md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-md px-1 text-soft transition-colors hover:text-ink">
              {l.label}
            </a>
          ))}
          {badge}
          <a
            href="#extract"
            className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 font-medium text-ink transition-colors hover:border-lime hover:text-lime"
          >
            Try the samples
          </a>
        </nav>

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-[var(--radius-control)] border border-line-strong text-ink md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Main" className="rise border-t border-line bg-panel px-[18px] pb-4 md:hidden">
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
