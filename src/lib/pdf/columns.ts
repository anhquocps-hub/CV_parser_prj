import { groupIntoRows, type TextItem } from "./lines";

export interface PageColumns {
  /** Full-width text above the columns. */
  header: TextItem[];
  left: TextItem[];
  /** Empty when the page has a single column. */
  right: TextItem[];
}

const MIN_ROWS = 5;
const MIN_TEXT_SHARE = 0.15;

function textLength(items: TextItem[]) {
  return items.reduce((sum, item) => sum + item.text.length, 0);
}

/** A real column has rows that share a left edge. Right-aligned dates do not. */
function isLeftAligned(items: TextItem[]) {
  const starts = groupIntoRows(items).map((row) => row[0].x);
  const edge = Math.min(...starts);
  const aligned = starts.filter((x) => x - edge < 30).length;
  return aligned / starts.length >= 0.7;
}

/**
 * Looks for an empty vertical strip with enough text on both sides. Text may
 * cross the strip only at the top of the page, where a CV has its header.
 */
export function splitColumns(items: TextItem[], pageWidth: number): PageColumns {
  const total = textLength(items);
  let best: { columns: PageColumns; bodyLength: number; gap: number } | null =
    null;

  for (let x = pageWidth * 0.2; x <= pageWidth * 0.75; x += 2) {
    const crossing = items.filter((i) => i.x < x && i.x + i.width > x);
    const headerBottom = Math.min(...crossing.map((item) => item.y));
    const body = items.filter((item) => item.y < headerBottom - 1);
    const bodyLength = textLength(body);
    if (bodyLength < total * 0.6) continue;

    const left = body.filter((item) => item.x < x);
    const right = body.filter((item) => item.x >= x);
    const isSplit = [left, right].every(
      (side) =>
        textLength(side) >= bodyLength * MIN_TEXT_SHARE &&
        groupIntoRows(side).length >= MIN_ROWS &&
        isLeftAligned(side),
    );
    if (!isSplit) continue;

    const gap =
      Math.min(...right.map((item) => item.x)) -
      Math.max(...left.map((item) => item.x + item.width));
    if (
      !best ||
      bodyLength > best.bodyLength ||
      (bodyLength === best.bodyLength && gap > best.gap)
    ) {
      const header = items.filter((item) => !body.includes(item));
      best = { columns: { header, left, right }, bodyLength, gap };
    }
  }

  return best?.columns ?? { header: [], left: items, right: [] };
}
