import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import schema from "@/data/invoice-schema.json";
import prompt from "@/data/extraction-prompt.json";
import { normalizeInvoice } from "./normalize";
import type { ExtractedInvoice } from "./types";

export const MODEL = "claude-opus-5-5";

export class ExtractionError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export function liveModeEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/**
 * Send one PDF to Claude as a base64 document block and get the invoice fields back
 * as JSON that follows src/data/invoice-schema.json (structured outputs).
 */
export async function extractInvoice(pdfBase64: string): Promise<ExtractedInvoice> {
  const client = new Anthropic();

  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: prompt.system,
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfBase64 } },
            { type: "text", text: prompt.user },
          ],
        },
      ],
      output_config: { format: { type: "json_schema", schema } },
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      throw new ExtractionError("The API key was rejected. Check ANTHROPIC_API_KEY.", 502);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new ExtractionError("The API is rate limiting requests. Try again in a minute.", 429);
    }
    if (error instanceof Anthropic.BadRequestError) {
      throw new ExtractionError(`The API could not read this file: ${error.message}`, 422);
    }
    if (error instanceof Anthropic.APIError) {
      throw new ExtractionError(`The API returned an error (${error.status ?? "no status"}).`, 502);
    }
    throw error;
  }

  // Check why the model stopped before reading any content.
  if (response.stop_reason === "refusal") {
    const why = response.stop_details?.explanation;
    throw new ExtractionError(`The model declined to process this document${why ? `: ${why}` : "."}`, 422);
  }
  if (response.stop_reason === "max_tokens") {
    throw new ExtractionError("The document produced more output than allowed. Try splitting it into smaller files.", 422);
  }

  const text = response.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
  if (!text) throw new ExtractionError("The API returned no extraction.", 502);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ExtractionError("The API returned data that was not valid JSON.", 502);
  }
  return normalizeInvoice(parsed);
}
