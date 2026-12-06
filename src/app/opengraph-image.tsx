import { ImageResponse } from "next/og";

export const alt = "Invoice Checker: PDF invoices to a checked Excel file";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0d1015", color: "#f3f5f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: "#c5ff3d", display: "flex", alignItems: "center", justifyContent: "center", color: "#0d1015", fontSize: 36 }}><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#0d1015" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 13l4 4L19 7" /></svg></div>
          Invoice Checker
        </div>
        <div style={{ marginTop: 40, fontSize: 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2 }}>Stop retyping invoices.</div>
        <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, color: "#c5ff3d" }}>Start catching mistakes.</div>
        <div style={{ marginTop: 36, fontSize: 30, color: "#a7b0bb" }}>PDF invoices to one checked Excel file. Wrong totals flagged.</div>
      </div>
    ),
    size,
  );
}
