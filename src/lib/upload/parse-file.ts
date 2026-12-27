import { parseResultSchema, type ParseResult } from "@/lib/cv/parse-result";
import { extractLines, PdfError } from "@/lib/pdf/extract";
import type { TextLine } from "@/lib/pdf/lines";
import { checkFile, hasPdfSignature, UploadError } from "./file-rules";

export type ParseStage = "reading" | "analyzing";

const TIMEOUT_MS = 40_000;

async function readPdf(file: File): Promise<TextLine[]> {
  const data = new Uint8Array(await file.arrayBuffer());
  if (!hasPdfSignature(data)) throw new UploadError("not-pdf");

  // Loaded on demand, because pdfjs is large and only needed here.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  try {
    return await extractLines(data, pdfjs.getDocument);
  } catch (error) {
    throw new UploadError(
      error instanceof PdfError ? error.code : "unreadable",
    );
  }
}

async function requestParse(
  lines: TextLine[],
  useAi: boolean,
): Promise<ParseResult> {
  try {
    const response = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines, useAi }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 413) throw new UploadError("too-long");
    if (response.status === 429) throw new UploadError("too-many-requests");
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return parseResultSchema.parse(await response.json());
  } catch (error) {
    throw error instanceof UploadError ? error : new UploadError("network");
  }
}

/**
 * Reads the PDF in the browser, so the file itself is never uploaded, and sends
 * its lines to the API. Every failure is an `UploadError`.
 */
export async function parseFile(
  file: File,
  useAi: boolean,
  onStage: (stage: ParseStage) => void,
): Promise<ParseResult> {
  const problem = checkFile(file);
  if (problem) throw new UploadError(problem);

  onStage("reading");
  const lines = await readPdf(file);
  onStage("analyzing");
  return requestParse(lines, useAi);
}
