import { lineText, type TextLine } from "@/lib/pdf/lines";
import type { Cv } from "../schema";
import { EMAIL, findLink } from "./contact";
import { findDates, takeDateRange } from "./dates";
import { findHeadings } from "./headings";

/** An estimate. A few differences are normal, a third of the CV is not. */
const MAX_UNSUPPORTED_SHARE = 0.3;

/** Ignores case and punctuation, but keeps "C++" and "C#" apart. */
function toWords(text: string): string[] {
  return text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [];
}

/** The spaces at both ends stop "IT" from matching inside "university". */
export function normalize(text: string): string {
  return ` ${toWords(text).join(" ")} `;
}

/** Every string in the CV with its path, except ids and unplaced text. */
export function listTexts(cv: object): { path: string; text: string }[] {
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

/** The text line by line, and again down each column of a table. */
function readBothWays(lines: TextLine[]): string {
  const columns = new Map<number, string[]>();
  for (const cell of lines.flatMap((line) => line.cells)) {
    const x = Math.round(cell.x / 5);
    columns.set(x, [...(columns.get(x) ?? []), cell.text]);
  }
  return [...lines.map(lineText), ...[...columns.values()].flat()].join(" ");
}

/** Tells whether a text is a whole line of the PDF, apart from its number. */
function createLineCheck(lines: TextLine[]) {
  const clean = (text: string) => normalize(text.replace(/^\s*\d+[.):]?\s/, ""));
  const texts = new Set(
    lines.flatMap((line) => [
      clean(lineText(line)),
      ...line.cells.map((cell) => clean(cell.text)),
    ]),
  );
  return (text: string) => texts.has(clean(text));
}

/** Paths of values that are not in the PDF, so the AI may have made them up. */
export function findUnsupportedFields(cv: Cv, lines: TextLine[]): string[] {
  const source = normalize(readBothWays(lines));
  const isLine = createLineCheck(lines);
  const sourceDates = new Set(lines.flatMap((line) => findDates(lineText(line))));
  return listTexts(cv)
    .filter(({ path, text }) => {
      // Stricter than for other texts, so that the AI cannot name a section
      // after some words from the middle of a sentence.
      if (/^extra\.\d+\.title$/.test(path)) return !isLine(text);
      const isDate = /\.(?:startDate|endDate)$/.test(path);
      return isDate
        ? !sourceDates.has(text)
        : !source.includes(normalize(text));
    })
    .map(({ path }) => path);
}

/**
 * True when so much of the CV is not in the PDF that the AI cannot be trusted,
 * for example because it followed instructions hidden in the CV.
 */
export function isUnreliable(cv: Cv, unsupported: string[]): boolean {
  return unsupported.length > listTexts(cv).length * MAX_UNSUPPORTED_SHARE;
}

/**
 * Dates and links of the PDF that are nowhere in the CV. Unlike other texts,
 * they can be recognised without knowing the layout.
 */
export function findMissingValues(cv: Cv, lines: TextLine[]): string[] {
  const texts = listTexts(cv).map((item) => item.text);
  const dates = texts.flatMap(findDates);
  const allText = normalize(texts.join(" "));

  const cells = lines.flatMap((line) => line.cells.map((cell) => cell.text));
  const missingDates = cells
    .flatMap(findDates)
    // "2025" is also covered by "2025-01".
    .filter((date) => !dates.some((used) => used.startsWith(date)));
  const missingLinks = cells
    .flatMap((text) => text.split(/\s*[|•·]\s*/))
    .map((text) => findLink(text.replace(EMAIL, "").trim()))
    .filter((link) => link && !allText.includes(normalize(link)));
  return [...new Set([...missingDates, ...missingLinks])];
}

/** Text of the PDF that is missing from the CV, line by line. */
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
  /** Uses up the words that are available and returns how many there were. */
  const take = (words: string[]) =>
    words.filter((word) => {
      const count = available.get(word) ?? 0;
      if (count > 0) available.set(word, count - 1);
      return count > 0;
    }).length;
  const isComplete = (words: string[]) =>
    words.every(
      (word) =>
        (available.get(word) ?? 0) >=
        words.filter((other) => other === word).length,
    );

  // Cells are checked one by one, because a line can hold unrelated texts.
  const cells = lines
    .filter((line) => !headings.has(line))
    .flatMap((line) =>
      line.cells.map(({ text }) => {
        // Dates are reformatted and labels such as "Email:" are dropped, so
        // neither shows whether the text was used.
        const content = (takeDateRange(text)?.rest ?? text).replace(
          /^[^:]{1,20}:(?:\s|$)/,
          "",
        );
        return { line, text, words: toWords(content) };
      }),
    );

  // Complete matches go first. Otherwise a headline such as "Backend, data"
  // would use up the words of the job title "Backend".
  const partial = cells.filter(({ words }) => {
    if (!isComplete(words)) return true;
    take(words);
    return false;
  });
  const missing = new Map<TextLine, string[]>();
  for (const { line, text, words } of partial) {
    if (take(words) / words.length >= 0.6) continue;
    missing.set(line, [...(missing.get(line) ?? []), text]);
  }
  return [...missing.values()].map((texts) => texts.join(" "));
}
