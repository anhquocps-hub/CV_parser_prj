import type { Cv } from "@/lib/cv/schema";

export type CvLanguage = "vi" | "en";

const VIETNAMESE = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;

/** Symbols that our PDF font lacks, with the closest one it has. */
const REPLACEMENTS: [RegExp, string][] = [
  [/[●○■□▪▫◦‣⁃∙➢➤★☆✓✔]/g, "•"],
  [/[→⇒➔]/g, "->"],
  [/[\u2010-\u2012]/g, "-"],
  [/[\t\u2000-\u200a\u202f]/g, " "],
  // Invisible characters.
  [/[\u00ad\u200b-\u200d\u2060\ufe0f\ufeff]/g, ""],
];

/** Everything the PDF font cannot draw, such as emoji and Chinese letters. */
const UNPRINTABLE =
  /[^\n\r\u0020-\u007e\u00a0-\u017eƠơƯư\u1ea0-\u1ef9–—‘’‚“”„†‡•…‰‹›₫€™−≈≠≤≥]/gu;

function replaceSymbols(text: string) {
  return REPLACEMENTS.reduce(
    (result, [pattern, symbol]) => result.replace(pattern, symbol),
    text.normalize("NFC"),
  );
}

function clean(text: string) {
  return replaceSymbols(text)
    .replace(UNPRINTABLE, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** Characters that will be missing from the PDF, each listed once. */
export function findUnprintable(cv: Cv): string[] {
  const text = replaceSymbols(JSON.stringify({ ...cv, unclassified: [] }));
  return [...new Set(text.match(UNPRINTABLE))];
}

function cleanList(items: string[]) {
  return items.map(clean).filter(Boolean);
}

/** Cleans every text of an entry, and drops the entry when nothing is left. */
function cleanEntries<T extends { id: string }>(entries: T[]): T[] {
  return entries.flatMap((entry) => {
    const result = Object.fromEntries(
      Object.entries(entry).map(([key, value]) => [
        key,
        typeof value === "string"
          ? clean(value)
          : Array.isArray(value)
            ? cleanList(value)
            : value,
      ]),
    ) as T;
    const hasContent = Object.entries(result).some(
      ([key, value]) =>
        key !== "id" &&
        (typeof value === "string" || Array.isArray(value)) &&
        value.length > 0,
    );
    return hasContent ? [result] : [];
  });
}

/** Removes the blank lines and empty entries that editing can leave behind. */
export function prepareCv(cv: Cv): Cv {
  const { contact } = cv;
  return {
    contact: {
      fullName: clean(contact.fullName),
      email: clean(contact.email),
      phone: clean(contact.phone),
      location: clean(contact.location),
      links: cleanList(contact.links),
    },
    summary: clean(cv.summary),
    experience: cleanEntries(cv.experience),
    education: cleanEntries(cv.education),
    skills: cleanEntries(cv.skills).filter((group) => group.items.length > 0),
    projects: cleanEntries(cv.projects),
    extra: cleanEntries(cv.extra).filter(({ items }) => items.length > 0),
    // Never exported. The editor tells the user so.
    unclassified: [],
  };
}

/**
 * Suggests a language for the section titles. Names and places are ignored,
 * because an English CV can have a Vietnamese name.
 */
export function detectLanguage(cv: Cv): CvLanguage {
  const texts = [
    cv.summary,
    ...cv.experience.flatMap((job) => [job.title, ...job.bullets]),
    ...cv.education.map((entry) => entry.degree),
    ...cv.projects.flatMap((project) => project.bullets),
  ].filter((text) => text.trim() !== "");
  const count = texts.filter((text) => VIETNAMESE.test(text.normalize("NFC")));
  return texts.length === 0 || count.length >= texts.length / 2 ? "vi" : "en";
}

/** "CV - Nguyễn Văn An.pdf", without characters that Windows forbids. */
export function exportFileName(fullName: string): string {
  const name = clean(fullName)
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return name ? `CV - ${name}.pdf` : "CV.pdf";
}
