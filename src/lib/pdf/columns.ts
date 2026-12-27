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
/** From this share on, a side is the main column. */
const MAIN_TEXT_SHARE = 0.5;
const EDGE_TOLERANCE = 30;

function textLength(items: TextItem[]) {
  return items.reduce((sum, item) => sum + item.text.length, 0);
}

/**
 * A real column has rows that share a left edge. Right-aligned dates do not.
 * The main column may have a second edge, for text to the right of its dates.
 */
function isLeftAligned(items: TextItem[], isMain: boolean) {
  const starts = groupIntoRows(items).map((row) => row[0].x);
  const outsideOf = (values: number[]) => {
    const edge = Math.min(...values);
    return values.filter((x) => x - edge >= EDGE_TOLERANCE);
  };
  let rest = outsideOf(starts);
  if (isMain) rest = outsideOf(rest);
  return rest.length / starts.length <= 0.3;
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
        isLeftAligned(side, textLength(side) >= bodyLength * MAIN_TEXT_SHARE),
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
