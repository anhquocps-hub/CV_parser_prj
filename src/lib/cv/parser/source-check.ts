import { lineText, type TextLine } from "@/lib/pdf/lines";
import type { Cv } from "../schema";
import { takeDateRange } from "./dates";
import { findHeadings } from "./headings";

/** Compares text without case, spaces or punctuation. */
function compact(text: string) {
  return text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function toWords(text: string): string[] {
  return text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** Every string in the CV with its path, except ids and unplaced text. */
function listTexts(cv: Cv): { path: string; text: string }[] {
  const texts: { path: string; text: string }[] = [];
  const visit = (value: unknown, path: string) => {
    if (typeof value === "string") {
      if (value && !path.endsWith(".id")) texts.push({ path, text: value });
    } else if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        visit(child, path ? `${path}.${key}` : key);
      }
    }
  };
  visit({ ...cv, unclassified: [] }, "");
  return texts;
}

/** Paths of values that are not in the PDF, so the AI may have made them up. */
export function findUnsupportedFields(cv: Cv, lines: TextLine[]): string[] {
  const source = compact(lines.map(lineText).join(" "));
  return listTexts(cv)
    .filter(({ path, text }) => {
      const isDate = /\.(?:startDate|endDate)$/.test(path);
      return !source.includes(compact(isDate ? text.slice(0, 4) : text));
    })
    .map(({ path }) => path);
}

/** Lines of the PDF that are missing from the CV. */
export function findMissingLines(cv: Cv, lines: TextLine[]): string[] {
  const headings = findHeadings(lines);
  // Counts words instead of only knowing them: a school that is also an
  // employer must appear twice, or one of the two entries was dropped.
  const available = new Map<string, number>();
  for (const text of [
    ...listTexts(cv).map((item) => item.text),
    ...cv.unclassified,
  ]) {
    for (const word of toWords(text)) {
      available.set(word, (available.get(word) ?? 0) + 1);
    }
  }
  const take = (word: string) => {
    const count = available.get(word) ?? 0;
    if (count > 0) available.set(word, count - 1);
    return count > 0;
  };

  return lines
    .filter((line) => !headings.has(line))
    .filter((line) => {
      // Dates are reformatted and labels such as "Email:" are dropped, so
      // neither shows whether the line was used.
      const text = line.cells
        .map((cell) => takeDateRange(cell.text)?.rest ?? cell.text)
        .join(" ")
        .replace(/^[^:]{1,20}:\s/, "");
      const words = toWords(text);
      const found = words.filter(take).length;
      return words.length > 0 && found / words.length < 0.6;
    })
    .map(lineText);
}
