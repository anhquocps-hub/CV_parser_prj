import type { TextLine } from "@/lib/pdf/lines";
import type { Education, Experience, Project } from "../schema";
import { findLink, isLocation } from "./contact";
import { takeDateRange, type DateRange } from "./dates";

/** One job, school or project before its header lines are given a meaning. */
interface RawEntry {
  headers: string[];
  body: string[];
  range: DateRange | null;
  emphasized: boolean;
  /** How many headers were found when the date appeared. */
  headersAtDate: number;
}

const NO_DATES: DateRange = { startDate: "", endDate: "", isCurrent: false };
const LABELED_DETAIL = /^[^:]{2,30}:\s/;
const HEADER_LABEL =
  /^(?:role|position|company|school|major|vai trò|vị trí|chức vụ|công ty|trường|chuyên ngành|ngành)\s*:\s*/i;

function readLine(line: TextLine) {
  let range = null as DateRange | null;
  const cells: { text: string; x: number }[] = [];
  for (const cell of line.cells) {
    // A line with only a date never continues the line above it.
    const found: ReturnType<typeof takeDateRange> =
      range || line.bullet ? null : takeDateRange(cell.text);
    if (found && line.continues && found.rest) {
      cells.push(cell);
      continue;
    }
    if (!found) {
      cells.push(cell);
      continue;
    }
    range = found.range;
    if (found.rest) cells.push({ text: found.rest, x: cell.x });
  }
  return { line, range, texts: cells.map((cell) => cell.text), x: cells[0]?.x };
}

/** Splits the lines of a section into entries. */
export function splitEntries(lines: TextLine[]): RawEntry[] {
  const rows = lines.map(readLine);
  const left = Math.min(...rows.map((row) => row.x ?? Infinity));
  const entries: RawEntry[] = [];
  let lastPart: "headers" | "body" = "headers";

  for (const { line, range, texts, x } of rows) {
    const text = texts.join(" ");
    let entry = entries.at(-1);

    if (line.continues && !range && entry && entry[lastPart].length > 0) {
      entry[lastPart][entry[lastPart].length - 1] += ` ${text}`;
      continue;
    }

    // Many PDFs draw bullets as shapes, so an indent also marks a detail.
    const isIndented = x !== undefined && x > left + 5 && !line.emphasized;
    const isSentence = text.length > 90 || /[.;]$/.test(text);
    const isDetail =
      !range &&
      (line.bullet ||
        (isIndented && entry !== undefined) ||
        (isSentence && entry !== undefined) ||
        (entry !== undefined &&
          entry.body.length > 0 &&
          !line.emphasized &&
          (entry.emphasized || LABELED_DETAIL.test(text))));

    if (isDetail && entry) {
      entry.body.push(text);
      lastPart = "body";
      continue;
    }

    const isNew =
      !entry ||
      entry.body.length > 0 ||
      (entry.range !== null &&
        (range !== null || (entry.emphasized && line.emphasized)));
    if (isNew) {
      const next: RawEntry = {
        headers: [],
        body: [],
        range: null,
        emphasized: line.emphasized,
        headersAtDate: 0,
      };
      // A date on its own line belongs to the headers just above it.
      if (entry && range && !text && entry.body.length === 0) {
        next.headers = entry.headers.splice(Math.max(entry.headersAtDate, 1));
      }
      entries.push(next);
      entry = next;
    }

    entry!.headers.push(...texts);
    if (range) {
      entry!.range = range;
      entry!.headersAtDate = entry!.headers.length;
    }
    lastPart = "headers";
  }
  return entries;
}

function words(list: string) {
  return new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, "iu");
}

export const JOB_TITLE = words(
  "intern|internship|engineer|developer|designer|manager|assistant|lead|leader|analyst|tester|teacher|tutor|consultant|specialist|director|coordinator|architect|scientist|freelancer|member|officer|executive|founder|researcher|administrator|sales|marketing|staff|" +
    "thực tập sinh|thực tập|nhân viên|lập trình viên|kỹ sư|trưởng nhóm|trưởng phòng|giám đốc|quản lý|chuyên viên|cộng tác viên|trợ lý|trợ giảng|gia sư|giáo viên|kế toán|thành viên",
);
export const ORGANIZATION = words(
  "company|co|inc|ltd|llc|jsc|corp|corporation|group|software|solutions|technology|technologies|studio|agency|bank|university|college|school|center|labs?|" +
    "công ty|tnhh|cổ phần|tập đoàn|ngân hàng|cửa hàng|trung tâm|trường|đại học|học viện|bệnh viện|câu lạc bộ",
);
const SCHOOL = words(
  "university|college|school|institute|academy|polytechnic|đại học|cao đẳng|học viện|trường|thpt|trung tâm",
);
const DEGREE = words(
  "bachelor|master|bsc?|msc?|ba|ph\\.?d|engineer|degree|diploma|major|certificate|cử nhân|kỹ sư|thạc sĩ|tiến sĩ|chuyên ngành|ngành|bằng",
);

function splitHeaders(headers: string[]): string[] {
  let parts = headers.flatMap((header) => header.split(/\s*[|•·]\s*/));
  if (parts.length === 1) parts = parts[0].split(/\s+(?:[-–—@]|at)\s+/);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Moves "…, Ho Chi Minh City" out of a header. */
function takeLocation(parts: string[]): { parts: string[]; location: string } {
  let location = "";
  const kept = parts.flatMap((part, index) => {
    if (location) return [part];
    const [head, ...tail] = part.split(/,\s*/);
    if (tail.length > 0 && isLocation(tail.join(", "))) {
      location = tail.join(", ");
      return [head];
    }
    if (index > 0 && isLocation(part) && !ORGANIZATION.test(part)) {
      location = part;
      return [];
    }
    return [part];
  });
  return { parts: kept, location };
}

/** Picks the header that matches `wanted` best. The first one wins a tie. */
function takeBest(parts: string[], wanted: RegExp, unwanted: RegExp): string {
  const score = (part: string) =>
    Number(wanted.test(part)) - Number(unwanted.test(part));
  let best = 0;
  parts.forEach((part, index) => {
    if (score(part) > score(parts[best])) best = index;
  });
  return parts.splice(best, 1)[0]?.replace(HEADER_LABEL, "") ?? "";
}

export function parseExperience(lines: TextLine[]): Experience[] {
  return splitEntries(lines).map((entry, index) => {
    const { parts, location } = takeLocation(splitHeaders(entry.headers));
    const title =
      parts.length === 1 && ORGANIZATION.test(parts[0]) && !JOB_TITLE.test(parts[0])
        ? ""
        : takeBest(parts, JOB_TITLE, ORGANIZATION);
    const company = parts.shift()?.replace(HEADER_LABEL, "") ?? "";
    return {
      id: `experience-${index + 1}`,
      title,
      company,
      location,
      ...(entry.range ?? NO_DATES),
      bullets: [...parts, ...entry.body],
    };
  });
}

export function parseEducation(lines: TextLine[]): Education[] {
  return splitEntries(lines).map((entry, index) => {
    const parts = splitHeaders(entry.headers);
    const school =
      parts.length === 1 && DEGREE.test(parts[0]) && !SCHOOL.test(parts[0])
        ? ""
        : takeBest(parts, SCHOOL, DEGREE);
    const degree = parts.shift()?.replace(HEADER_LABEL, "") ?? "";
    return {
      id: `education-${index + 1}`,
      school,
      degree,
      ...(entry.range ?? NO_DATES),
      details: [...parts, ...entry.body],
    };
  });
}

export function parseProjects(lines: TextLine[]): Project[] {
  return splitEntries(lines).map((entry, index) => {
    const [name = "", ...others] = entry.headers.flatMap((header) =>
      header.split(/\s*\|\s*/),
    );
    let role = "";
    let link = "";
    const bullets: string[] = [];
    for (const text of [...others, ...entry.body]) {
      const found = link ? "" : findLink(text);
      const isLinkOnly =
        found !== "" && text.replace(/^[^:/]{1,20}:\s+/, "") === found;
      if (isLinkOnly) link = found;
      else if (
        !role &&
        (HEADER_LABEL.test(text) ||
          (others.includes(text) && JOB_TITLE.test(text)))
      )
        role = text.replace(HEADER_LABEL, "");
      else bullets.push(text);
    }
    return {
      id: `projects-${index + 1}`,
      name,
      role,
      link,
      ...(entry.range ?? NO_DATES),
      bullets,
    };
  });
}
