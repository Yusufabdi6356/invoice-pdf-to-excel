import { ExtractionError, extractInvoice, liveModeEnabled } from "@/lib/claude-extract";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Vercel caps request bodies at 4.5 MB, so files are sent one per request and capped here. */
const MAX_BYTES = 4 * 1024 * 1024;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  if (!liveModeEnabled()) {
    return json(
      {
        error: "live_mode_off",
        message: "Live extraction needs an API key. Set ANTHROPIC_API_KEY on the server, or try the sample invoices.",
      },
      503,
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "bad_request", message: "Send the PDF as multipart form data in a field named file." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return json({ error: "bad_request", message: "No file was attached." }, 400);
  }
  if (file.size > MAX_BYTES) {
    return json({ error: "too_large", message: `${file.name} is over 4 MB. Split it or compress it first.` }, 413);
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the PDF signature rather than trusting the file name or MIME type.
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return json({ error: "not_pdf", message: `${file.name} is not a PDF.` }, 415);
  }

  try {
    const data = await extractInvoice(bytes.toString("base64"));
    return json({ fileName: file.name, data });
  } catch (error) {
    if (error instanceof ExtractionError) {
      return json({ error: "extraction_failed", message: error.message }, error.status);
    }
    console.error("extract failed", error);
    return json({ error: "extraction_failed", message: "Extraction failed. Try again." }, 500);
  }
}
