import { z } from "zod";

/** A piece of text as pdfjs reports it. `y` grows upwards. */
export interface TextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
  font: string;
}

export const textLineSchema = z.object({
  /** Parts of the line separated by a wide gap, such as a title and its dates. */
  cells: z
    .array(z.object({ text: z.string().max(5000), x: z.number() }))
    .min(1)
    .max(50),
  size: z.number(),
  /** Uses another font than most of the CV, which usually means bold. */
  emphasized: z.boolean(),
  /** Starts with a bullet character. The character itself is removed. */
  bullet: z.boolean(),
  /** Is the wrapped rest of the line before it. */
  continues: z.boolean(),
});

export type TextLine = z.infer<typeof textLineSchema>;

const BULLET = /^[•●○◦▪■□‣⁃∙·➢➤✓✔*\-–—\uf0b7\uf0a7]\s*(?=\S)/;
const BULLET_ONLY = /^[•●○◦▪■□‣⁃∙·➢➤✓✔*\-–—\uf0b7\uf0a7]$/;

export function lineText(line: TextLine): string {
  return line.cells.map((cell) => cell.text).join(" ");
}

/** Puts items with nearly the same baseline in one row, top to bottom. */
export function groupIntoRows(items: TextItem[]): TextItem[][] {
  const rows: TextItem[][] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const row = rows.at(-1);
    if (row && row[0].y - item.y < Math.max(row[0].size, item.size) * 0.4) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x));
}

/** Joins the items of a row. PDFs often omit spaces, so gaps decide. */
function joinRow(row: TextItem[]): { text: string; x: number }[] {
  const cells: { text: string; x: number }[] = [];
  let end = -Infinity;
  for (const item of row) {
    const gap = item.x - end;
    const cell = cells.at(-1);
    if (!cell || gap > item.size * 2) {
      cells.push({ text: item.text, x: item.x });
    } else {
      cell.text += (gap > item.size * 0.15 ? " " : "") + item.text;
    }
    end = item.x + item.width;
  }
  return cells
    .map(({ text, x }) => ({ text: text.replace(/\s+/g, " ").trim(), x }))
    .filter((cell) => cell.text !== "");
}

/** Removes a leading bullet and moves `x` to where the text starts. */
function stripBullet(cells: { text: string; x: number }[], row: TextItem[]) {
  if (BULLET_ONLY.test(cells[0].text) && cells.length > 1) {
    return { cells: cells.slice(1), bullet: true };
  }
  if (!BULLET.test(cells[0].text)) return { cells, bullet: false };

  const isSeparateItem = BULLET_ONLY.test(row[0].text.trim());
  const first = {
    text: cells[0].text.replace(BULLET, ""),
    x: isSeparateItem && row[1] ? row[1].x : cells[0].x,
  };
  return { cells: [first, ...cells.slice(1)], bullet: true };
}

/** Turns the items of one column into lines. */
export function buildLines(items: TextItem[], bodyFont: string): TextLine[] {
  const rows = groupIntoRows(items);
  const rightOf = (row: TextItem[]) =>
    Math.max(...row.map((item) => item.x + item.width));
  const columnRight = Math.max(...rows.map(rightOf));

  const lines: TextLine[] = [];
  let previousRow: TextItem[] | undefined;

  for (const row of rows) {
    const joined = joinRow(row);
    if (joined.length === 0) continue;

    const { cells, bullet } = stripBullet(joined, row);
    const size = Math.max(...row.map((item) => item.size));
    const emphasized = row[0].font !== bodyFont;
    const gap = previousRow ? previousRow[0].y - row[0].y : 0;
    const previous = lines.at(-1);

    let continues = false;
    if (previous && previousRow && !bullet) {
      // A line wraps only when the next word did not fit in the column.
      const firstWord = cells[0].text.split(" ")[0];
      const width = rightOf(row) - row[0].x;
      const wordWidth =
        (firstWord.length / cells[0].text.length) * width + size * 0.25;
      continues =
        cells.length === 1 &&
        previous.cells.length === 1 &&
        Math.abs(cells[0].x - previous.cells[0].x) < 3 &&
        previous.emphasized === emphasized &&
        Math.abs(previous.size - size) < 0.5 &&
        gap < size * 1.8 &&
        rightOf(previousRow) + wordWidth > columnRight - 2;
    }

    lines.push({ cells, size, emphasized, bullet, continues });
    previousRow = row;
  }
  return lines;
}
