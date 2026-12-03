import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["600", "800"],
});

const body = Inter({
  variable: "--font-body-face",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const mono = JetBrains_Mono({
  variable: "--font-mono-face",
  subsets: ["latin"],
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: "Invoice Checker: PDF invoices to a checked Excel file",
  description:
    "Drop in PDF invoices and receipts. Vendor, number, date, line items and totals land in one spreadsheet, and every number is added up again so wrong totals and duplicate invoices are flagged.",
  applicationName: "Invoice Checker",
  openGraph: {
    title: "Invoice Checker",
    description: "PDF invoices to one checked Excel file. Wrong totals and duplicate invoice numbers are flagged.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0d1015",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
