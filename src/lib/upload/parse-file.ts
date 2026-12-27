import { z } from "zod";
import { parseResultSchema, type ParseResult } from "@/lib/cv/parse-result";
import {
  hasText,
  linesFromPages,
  readPages,
  type PageText,
} from "@/lib/pdf/extract";
import { textLineSchema, type TextLine } from "@/lib/pdf/lines";
import {
  checkFile,
  hasPdfSignature,
  MAX_IMAGE_PAGES,
  ScannedPagesError,
  UploadError,
} from "./file-rules";

export type ParseStage = "reading" | "scanning" | "analyzing";

export interface ParseOptions {
  useAi: boolean;
  /** What to do with pages that are images. "ask" throws ScannedPagesError. */
  scans: "ask" | "read" | "skip";
  onStage: (stage: ParseStage) => void;
}

export interface UploadResult extends ParseResult {
  /** Pages that Gemini read from an image, counted from 1. */
  imagePages: number[];
  /** Image pages that were left out, counted from 1. */
  skippedPages: number[];
}

const TIMEOUT_MS = 40_000;
/** Wide enough to read small print, and about 300 KB as a JPEG. */
const IMAGE_WIDTH = 1500;

const imageResultSchema = z.object({
  pages: z.array(z.array(textLineSchema)),
});

async function loadPdfjs() {
  // Loaded on demand, because pdfjs is large and only needed here.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  return pdfjs;
}

/** Draws pages as JPEG images and returns them as base64. */
async function drawPages(data: Uint8Array, numbers: number[]) {
  const { getDocument } = await loadPdfjs();
  const task = getDocument({ data, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const images: string[] = [];
    for (const number of numbers) {
      const page = await pdf.getPage(number);
      const { width } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: IMAGE_WIDTH / width });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      images.push(canvas.toDataURL("image/jpeg", 0.8).split(",")[1]);
    }
    return images;
  } finally {
    await task.destroy();
  }
}

/** Sends JSON and turns every failure into an UploadError. */
async function post<T extends z.ZodType>(
  url: string,
  body: unknown,
  schema: T,
  otherError: "network" | "images-failed",
): Promise<z.infer<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 413) throw new UploadError("too-long");
    if (response.status === 429) throw new UploadError("too-many-requests");
    if (!response.ok) throw new UploadError(otherError);
    return schema.parse(await response.json());
  } catch (error) {
    throw error instanceof UploadError ? error : new UploadError("network");
  }
}

/** Reads image pages with Gemini. Returns their lines by page index. */
async function readScans(data: Uint8Array, numbers: number[]) {
  if (numbers.length > MAX_IMAGE_PAGES) throw new UploadError("too-long");
  const images = await drawPages(data, numbers);
  const { pages } = await post(
    "/api/read-images",
    { images },
    imageResultSchema,
    "images-failed",
  );
  return new Map<number, TextLine[]>(
    pages.map((lines, index) => [numbers[index] - 1, lines]),
  );
}

/**
 * Reads the PDF in the browser, so the file itself is never uploaded, and sends
 * its lines to the API. Every failure is an `UploadError`.
 */
export async function parseFile(
  file: File,
  { useAi, scans, onStage }: ParseOptions,
): Promise<UploadResult> {
  const problem = checkFile(file);
  if (problem) throw new UploadError(problem);

  onStage("reading");
  const data = new Uint8Array(await file.arrayBuffer());
  if (!hasPdfSignature(data)) throw new UploadError("not-pdf");
  const { getDocument } = await loadPdfjs();
  let pages: PageText[];
  try {
    // A copy, because pdfjs takes the data away from this page.
    pages = await readPages(data.slice(), getDocument);
  } catch {
    throw new UploadError("unreadable");
  }

  const imagePages = pages.flatMap((page, index) =>
    page.isImage ? [index + 1] : [],
  );
  const canSkip = hasText(pages);
  if (imagePages.length === 0 && !canSkip) throw new UploadError("no-text");
  if (imagePages.length > 0 && scans === "ask") {
    throw new ScannedPagesError(imagePages, canSkip);
  }

  const isReading = imagePages.length > 0 && scans === "read";
  if (isReading) onStage("scanning");
  const imageLines = isReading ? await readScans(data, imagePages) : undefined;
  const lines = linesFromPages(pages, imageLines);
  if (lines.length === 0) throw new UploadError("no-text");

  onStage("analyzing");
  const result = await post(
    "/api/parse",
    { lines, useAi },
    parseResultSchema,
    "network",
  );
  return {
    ...result,
    imagePages: isReading ? imagePages : [],
    skippedPages: isReading ? [] : imagePages,
  };
}
