import { groupIntoRows, type TextItem } from "./lines";

export interface PageColumns {
  /** Full-width text above the columns. */
  header: TextItem[];
  left: TextItem[];
  /** Empty when the page has a single column. */
  right: TextItem[];
  /** Full-width text below the columns. */
  footer: TextItem[];
}

const MIN_ROWS = 5;
const MIN_TEXT_SHARE = 0.15;
/** From this share on, a side is the main column. */
const MAIN_TEXT_SHARE = 0.5;
const EDGE_TOLERANCE = 30;
/** A shorter side is part of a table, not a column. */
const MIN_HEIGHT_SHARE = 1 / 3;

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

function heightOf(items: TextItem[]) {
  const ys = items.map((item) => item.y);
  return Math.max(...ys) - Math.min(...ys);
}

/** The part of the page between two crossing texts that holds the most text. */
function findBody(items: TextItem[], crossing: TextItem[]) {
  const limits = [Infinity, ...crossing.map((item) => item.y), -Infinity];
  limits.sort((a, b) => b - a);
  const parts = limits.slice(1).map((bottom, index) => {
    const inside = items.filter(
      (item) => item.y < limits[index] - 1 && item.y > bottom + 1,
    );
    return { inside, top: limits[index] };
  });
  return parts.reduce((best, part) =>
    textLength(part.inside) > textLength(best.inside) ? part : best,
  );
}

/**
 * Looks for an empty vertical strip with enough text on both sides. Text may
 * cross the strip only above and below, in the header and footer of the page.
 */
export function splitColumns(items: TextItem[], pageWidth: number): PageColumns {
  const total = textLength(items);
  let best: { columns: PageColumns; bodyLength: number; gap: number } | null =
    null;

  for (let x = pageWidth * 0.2; x <= pageWidth * 0.75; x += 2) {
    const crossing = items.filter((i) => i.x < x && i.x + i.width > x);
    const { inside: body, top } = findBody(items, crossing);
    const bodyLength = textLength(body);
    if (bodyLength < total * 0.6) continue;

    const left = body.filter((item) => item.x < x);
    const right = body.filter((item) => item.x >= x);
    const isSplit = [left, right].every(
      (side) =>
        textLength(side) >= bodyLength * MIN_TEXT_SHARE &&
        groupIntoRows(side).length >= MIN_ROWS &&
        heightOf(side) >= heightOf(body) * MIN_HEIGHT_SHARE &&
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
      const outside = items.filter((item) => !body.includes(item));
      const header = outside.filter((item) => item.y >= top - 1);
      const footer = outside.filter((item) => item.y < top - 1);
      best = { columns: { header, left, right, footer }, bodyLength, gap };
    }
  }

  return best?.columns ?? { header: [], left: items, right: [], footer: [] };
}
