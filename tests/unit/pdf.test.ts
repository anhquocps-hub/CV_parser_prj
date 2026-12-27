import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { splitColumns } from "@/lib/pdf/columns";
import { extractLines, linesFromPages, readPages } from "@/lib/pdf/extract";
import { buildLines, lineText, type TextItem } from "@/lib/pdf/lines";
import { line } from "../helpers";

function item(text: string, x: number, y: number, width = 100): TextItem {
  return { text, x, y, width, size: 10, font: "body" };
}

const EMPTY_PAGE_PDF = `%PDF-1.4
1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj
2 0 obj <</Type/Pages/Kids[3 0 R]/Count 1>> endobj
3 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>> endobj
trailer <</Root 1 0 R>>`;

/** Two pages without text. Only the first one draws an image. */
const IMAGE_PDF = `%PDF-1.4
1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj
2 0 obj <</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>> endobj
3 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 5 0 R>> endobj
4 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>> endobj
5 0 obj <</Length 60>> stream
q 595 0 0 842 0 0 cm BI /W 1 /H 1 /BPC 8 /CS /G ID a EI Q   
endstream endobj
trailer <</Root 1 0 R>>`;

describe("readPages", () => {
  it("tells a scanned page from an empty one", async () => {
    const data = new TextEncoder().encode(IMAGE_PDF);
    const pages = await readPages(data, getDocument);
    expect(pages.map((page) => page.isImage)).toEqual([true, false]);
  });
});

describe("linesFromPages", () => {
  it("puts the lines of a scanned page in their place", () => {
    const page = { rotated: [], width: 595 };
    const scan = { ...page, items: [], isImage: true };
    const text = { ...page, items: [item("Page two", 20, 700)], isImage: false };
    const scanned = new Map([[0, [line("Page one")]]]);
    expect(linesFromPages([scan, text], scanned).map(lineText)).toEqual([
      "Page one",
      "Page two",
    ]);
  });

  it("keeps vertical text away from the lines beside it", () => {
    const items = [item("Data Engineer", 20, 700), item("Silver Fern", 20, 680)];
    const rotated = [item("PORTFOLIO", 580, 700, 10)];
    const lines = linesFromPages([
      { items, rotated, width: 595, isImage: false },
    ]);
    expect(lines.map(lineText)).toEqual([
      "Data Engineer",
      "Silver Fern",
      "PORTFOLIO",
    ]);
  });
});

describe("extractLines", () => {
  const encode = (text: string) => new TextEncoder().encode(text);

  it("reports a PDF without text, such as a scan", async () => {
    await expect(
      extractLines(encode(EMPTY_PAGE_PDF), getDocument),
    ).rejects.toMatchObject({ code: "no-text" });
  });

  it("reports a file that is not a PDF", async () => {
    await expect(
      extractLines(encode("hello"), getDocument),
    ).rejects.toMatchObject({ code: "unreadable" });
  });
});

describe("buildLines", () => {
  it("adds spaces by distance and splits cells at wide gaps", () => {
    const [first] = buildLines(
      [item("Front", 0, 100, 25), item("end", 25, 100, 15),
       item("Intern", 43, 100, 30), item("2024", 300, 100, 20)],
      "body",
    );
    expect(first.cells.map((cell) => cell.text)).toEqual([
      "Frontend Intern",
      "2024",
    ]);
  });

  it("detects a sentence that wraps to the next line", () => {
    const lines = buildLines(
      [item("A long sentence that", 0, 100, 195), item("continues here", 0, 88, 70),
       item("Short", 0, 76, 30), item("Separate", 0, 64, 40)],
      "body",
    );
    expect(lines.map((line) => line.continues)).toEqual([
      false, true, false, false,
    ]);
  });

  it("removes bullet characters", () => {
    const [first] = buildLines([item("• Built an API", 0, 100)], "body");
    expect(first.bullet).toBe(true);
    expect(lineText(first)).toBe("Built an API");
  });
});

describe("splitColumns", () => {
  const rows = Array.from({ length: 8 }, (_, index) => 700 - index * 20);

  it("separates a sidebar and keeps the header on top", () => {
    const columns = splitColumns(
      [
        item("Header across the page", 20, 800, 500),
        ...rows.map((y) => item("sidebar text", 20, y, 120)),
        ...rows.map((y) => item("main column text", 220, y, 300)),
      ],
      595,
    );
    expect(columns.header).toHaveLength(1);
    expect(columns.left).toHaveLength(8);
    expect(columns.right).toHaveLength(8);
  });

  it("splits columns above a footer that crosses the page", () => {
    const columns = splitColumns(
      [
        ...rows.map((y) => item("sidebar text", 20, y, 120)),
        ...rows.map((y) => item("main column text", 220, y, 300)),
        item("Footer across the page", 20, 30, 500),
      ],
      595,
    );
    expect(columns.right).toHaveLength(8);
    expect(columns.footer).toHaveLength(1);
  });

  it("does not treat one cell of a table as a column", () => {
    const page = Array.from({ length: 30 }, (_, index) => 800 - index * 25);
    const columns = splitColumns(
      [
        ...page.map((y) => item("text on the left", 20, y, 150)),
        ...rows.slice(0, 6).map((y) => item("a long table cell ".repeat(3), 300, y, 250)),
      ],
      595,
    );
    expect(columns.right).toHaveLength(0);
  });

  it("splits a sidebar from entries with dates on their left", () => {
    const columns = splitColumns(
      rows.flatMap((y, index) => [
        item("sidebar text", 20, y, 120),
        ...(index % 4 === 0 ? [item("03/2024", 220, y, 60)] : []),
        item("a longer description", 300, y - 4, 250),
      ]),
      595,
    );
    expect(columns.left).toHaveLength(8);
    expect(columns.right).toHaveLength(10);
  });

  it("does not treat dates on the right as a column", () => {
    const columns = splitColumns(
      rows.flatMap((y) => [
        item("A job title with a longer company name", 20, y, 250),
        item("2024", 500, y, 40),
      ]),
      595,
    );
    expect(columns.right).toHaveLength(0);
  });
});
