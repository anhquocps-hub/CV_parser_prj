import { lineText, type TextLine } from "@/lib/pdf/lines";
import type { Cv } from "../schema";
import { takeDateRange } from "./dates";
import { findHeading } from "./headings";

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
export function findMissingLines(
  cv: Cv,
  lines: TextLine[],
  bodySize: number,
): string[] {
  const known = new Set(
    [...listTexts(cv).map(({ text }) => text), ...cv.unclassified].flatMap(
      toWords,
    ),
  );
  return lines
    .filter((line) => findHeading(line, bodySize) === null)
    .filter((line) => {
      // Dates are reformatted and labels such as "Email:" are dropped, so
      // neither shows whether the line was used.
      const text = line.cells
        .map((cell) => takeDateRange(cell.text)?.rest ?? cell.text)
        .join(" ")
        .replace(/^[^:]{1,20}:\s/, "");
      const words = toWords(text);
      const found = words.filter((word) => known.has(word)).length;
      return words.length > 0 && found / words.length < 0.6;
    })
    .map(lineText);
}
