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

/** A scanned page has no text, apart from a page number or watermark. */
const MIN_CHARACTERS = 50;

/** The font that covers the most text. */
function findBodyFont(items: TextItem[]): string {
  const lengths = new Map<string, number>();
  for (const { font, text } of items) {
    lengths.set(font, (lengths.get(font) ?? 0) + text.length);
  }
  return [...lengths].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/** The codes pdfjs uses for drawing an image. */
const IMAGE_CODES = [83, 85, 86];
/** Some programs export letters as shapes. */
const SHAPE_CODE = 91;

export interface PageText {
  items: TextItem[];
  /** Vertical text, usually a decoration at the edge of the page. */
  rotated: TextItem[];
  width: number;
  /** Shows something, but has no text to read. An empty page is not a scan. */
  isImage: boolean;
}

/** `imageLines` holds the lines of scanned pages, by the index of the page. */
export function linesFromPages(
  pages: PageText[],
  imageLines = new Map<number, TextLine[]>(),
): TextLine[] {
  const bodyFont = findBodyFont(pages.flatMap((page) => page.items));
  const build = (items: TextItem[]) =>
    items.length > 0 ? buildLines(items, bodyFont) : [];

  const lines: TextLine[] = [];
  // Right columns wait until the left column has ended on the following pages.
  let pendingRight: TextLine[] = [];
  for (const [index, page] of pages.entries()) {
    const { header, left, right, footer } = splitColumns(page.items, page.width);
    const scanned = imageLines.get(index);
    if (scanned || right.length === 0) {
      lines.push(...pendingRight);
      pendingRight = [];
    }
    if (scanned) {
      lines.push(...scanned);
      continue;
    }
    lines.push(...build(header), ...build(left));
    pendingRight.push(...build(right), ...build(footer));
  }
  const rotated = pages.flatMap((page) =>
    page.rotated.flatMap((item) => build([item])),
  );
  return [...lines, ...pendingRight, ...rotated];
}

function countCharacters({ items }: PageText) {
  return items.reduce((sum, item) => sum + item.text.trim().length, 0);
}

export function hasText(pages: PageText[]): boolean {
  const total = pages.reduce((sum, page) => sum + countCharacters(page), 0);
  return total >= MIN_CHARACTERS;
}

/**
 * Reads the text of a PDF. `getDocument` is a parameter because the browser and
 * Node.js use different builds of pdfjs.
 */
export async function readPages(
  data: Uint8Array,
  getDocument: typeof GetDocument,
): Promise<PageText[]> {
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
      const result: PageText = {
        items,
        rotated,
        width: page.getViewport({ scale: 1 }).width,
        isImage: false,
      };
      const characters = countCharacters(result);
      if (characters < MIN_CHARACTERS) {
        const { fnArray } = await page.getOperatorList();
        result.isImage =
          IMAGE_CODES.some((code) => fnArray.includes(code)) ||
          // A short last page has lines and boxes too, but also some text.
          (characters === 0 && fnArray.includes(SHAPE_CODE));
      }
      pages.push(result);
    }
  } catch {
    throw new PdfError("unreadable");
  } finally {
    await task.destroy();
  }

  return pages;
}

/** Reads the lines of a PDF in reading order. */
export async function extractLines(
  data: Uint8Array,
  getDocument: typeof GetDocument,
): Promise<TextLine[]> {
  const pages = await readPages(data, getDocument);
  if (!hasText(pages)) throw new PdfError("no-text");
  return linesFromPages(pages);
}
