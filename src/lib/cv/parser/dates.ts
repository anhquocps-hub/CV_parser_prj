export interface DateRange {
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const MONTH_NAME =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const YEAR = "(?:19|20)\\d{2}";

const DATE = [
  `${MONTH_NAME}\\.?,?\\s+${YEAR}`, // Jun 2025
  `(?:tháng\\s*)?\\d{1,2}\\s*[/.,-]\\s*${YEAR}`, // 06/2025, Tháng 6/2025
  `\\d{1,2}/\\d{1,2}/${YEAR}`, // 15/06/2025
  `tháng\\s*\\d{1,2}(?:\\s+năm)?\\s+${YEAR}`, // Tháng 6 năm 2025
  `${YEAR}[-/.](?:0[1-9]|1[0-2])`, // 2025-06
  YEAR,
].join("|");
const PRESENT = "present|now|current|today|hiện tại|hiện nay|đến nay|nay";
const SEPARATOR = "\\s*(?:-|–|—|~|→|to|until|đến)\\s*";

const START = "(?<![\\p{L}\\d/])";
const END = "(?![\\p{L}\\d/])";
const RANGE = new RegExp(
  `${START}(${DATE})(?:${SEPARATOR}(${DATE}|${PRESENT})|\\s+(đến nay))${END}`,
  "iu",
);
/** One date alone, or in brackets at the end: "Churn Prediction (2022)". */
const SINGLE = new RegExp(`^(${DATE})$|\\((${DATE})\\)$`, "iu");

const SHARED_YEAR = new RegExp(
  `${START}(${MONTH_NAME})\\.?(?=\\s*[-–—]\\s*${MONTH_NAME}\\.?\\s+(${YEAR}))`,
  "giu",
);

/** "Jun – Sep 2023" becomes "Jun 2023 – Sep 2023". */
function repeatYear(text: string): string {
  return text.replace(SHARED_YEAR, "$1 $2");
}

/** Converts any supported date to "YYYY-MM", or "YYYY" without a month. */
export function normalizeDate(text: string): string {
  const year = text.match(new RegExp(YEAR))?.[0];
  if (!year) return "";

  const name = text.toLowerCase().match(/[a-z]{3}/)?.[0] ?? "";
  // The last number before the year is the month: 15/06/2025.
  const numbers = text.replace(year, " ").match(/\d{1,2}/g);
  const month = MONTHS.indexOf(name) + 1 || Number(numbers?.at(-1) ?? 0);
  return month >= 1 && month <= 12
    ? `${year}-${String(month).padStart(2, "0")}`
    : year;
}

const ALL_DATES = new RegExp(`${START}(?:${DATE})${END}`, "giu");

const PRESENT_WORD = new RegExp(`${START}(?:${PRESENT})${END}`, "iu");

export function hasPresentWord(text: string): boolean {
  return PRESENT_WORD.test(text);
}

/** Every date in the text, as "YYYY-MM" or "YYYY". */
export function findDates(text: string): string[] {
  return (repeatYear(text).match(ALL_DATES) ?? []).map(normalizeDate);
}

/** Finds a date range and returns the text without it. */
export function takeDateRange(
  original: string,
): { range: DateRange; rest: string } | null {
  const text = repeatYear(original);
  const match = text.match(RANGE);
  if (!match) {
    const single = text.trim().match(SINGLE);
    if (!single) return null;
    return {
      range: {
        startDate: "",
        endDate: normalizeDate(single[1] ?? single[2]),
        isCurrent: false,
      },
      rest: text.replace(single[0], "").trim(),
    };
  }

  const end = match[2] ?? match[3];
  const isCurrent = new RegExp(`^(?:${PRESENT})$`, "iu").test(end);
  const rest = text
    .replace(match[0], " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s|,:–—-]+|[\s|,:–—-]+$/g, "");
  return {
    range: {
      startDate: normalizeDate(match[1]),
      endDate: isCurrent ? "" : normalizeDate(end),
      isCurrent,
    },
    rest,
  };
}
