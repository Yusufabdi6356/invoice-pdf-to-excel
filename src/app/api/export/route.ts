import { buildWorkbook } from "@/lib/export-xlsx";
import { normalizeRecords } from "@/lib/normalize";

export const runtime = "nodejs";

/** Build the .xlsx in memory and stream it back. Nothing is written to disk. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "bad_request", message: "Send the documents as JSON." }, { status: 400 });
  }
  const records = normalizeRecords(body);
  if (!records) {
    return Response.json(
      { error: "bad_request", message: "Expected { invoices: [...] } with 1 to 200 documents." },
      { status: 400 },
    );
  }

  const buffer = await buildWorkbook(records);
  const date = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="invoices-${date}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
