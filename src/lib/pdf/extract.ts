import type { getDocument as GetDocument } from "pdfjs-dist";
import { splitColumns } from "./columns";
import { buildLines, type TextItem, type TextLine } from "./lines";

export type PdfErrorCode = "unreadable" | "no-text";

export class PdfError extends Error {
  constructor(readonly code: PdfErrorCode) {
    super(code);
    this.name = "PdfError";
  }
}

/** A scanned CV has no text, apart from a stray page number or watermark. */
const MIN_CHARACTERS = 50;

/** The font that covers the most text. */
function findBodyFont(items: TextItem[]): string {
  const lengths = new Map<string, number>();
  for (const { font, text } of items) {
    lengths.set(font, (lengths.get(font) ?? 0) + text.length);
  }
  return [...lengths].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

interface PageText {
  items: TextItem[];
  /** Vertical text, usually a decoration at the edge of the page. */
  rotated: TextItem[];
  width: number;
}

export function linesFromPages(
  pages: PageText[],
): TextLine[] {
  const bodyFont = findBodyFont(pages.flatMap((page) => page.items));
  const build = (items: TextItem[]) =>
    items.length > 0 ? buildLines(items, bodyFont) : [];

  const lines: TextLine[] = [];
  // Right columns wait until the left column has ended on the following pages.
  let pendingRight: TextLine[] = [];
  for (const page of pages) {
    const { header, left, right, footer } = splitColumns(page.items, page.width);
    if (right.length === 0) {
      lines.push(...pendingRight);
      pendingRight = [];
    }
    lines.push(...build(header), ...build(left));
    pendingRight.push(...build(right), ...build(footer));
  }
  const rotated = pages.flatMap((page) =>
    page.rotated.flatMap((item) => build([item])),
  );
  return [...lines, ...pendingRight, ...rotated];
}

/**
 * Reads the lines of a PDF in reading order. `getDocument` is a parameter
 * because the browser and Node.js use different builds of pdfjs.
 */
export async function extractLines(
  data: Uint8Array,
  getDocument: typeof GetDocument,
): Promise<TextLine[]> {
  const pages: PageText[] = [];
  const task = getDocument({ data, verbosity: 0 });
  try {
    const pdf = await task.promise;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      const items: TextItem[] = [];
      const rotated: TextItem[] = [];
      for (const item of content.items) {
        if (!("str" in item) || item.str.trim() === "") continue;
        // [0] is above zero for normal text, and near zero for vertical text.
        const isRotated = item.transform[0] < Math.abs(item.transform[1]);
        (isRotated ? rotated : items).push({
          text: item.str.normalize("NFC"),
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
          size: item.height || Math.abs(item.transform[3]),
          font: item.fontName,
        });
      }
      pages.push({ items, rotated, width: page.getViewport({ scale: 1 }).width });
    }
  } catch {
    throw new PdfError("unreadable");
  } finally {
    await task.destroy();
  }

  const characters = pages
    .flatMap((page) => page.items)
    .reduce((sum, item) => sum + item.text.trim().length, 0);
  if (characters < MIN_CHARACTERS) throw new PdfError("no-text");

  return linesFromPages(pages);
}
