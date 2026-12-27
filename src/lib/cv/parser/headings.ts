import { lineText, type TextLine } from "@/lib/pdf/lines";
import { JOB_TITLE, ORGANIZATION } from "./entries";

export type SectionName =
  | "contact"
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  /** A known heading that has no section in our model, such as awards. */
  | "other";

const KEYWORDS: Record<SectionName, string[]> = {
  contact: [
    "contact", "contact me", "contact details", "contact information",
    "contact info", "personal information", "personal details",
    "liên hệ", "thông tin liên hệ", "thông tin cá nhân",
  ],
  summary: [
    "summary", "professional summary", "career summary", "profile",
    "professional profile", "about", "about me", "objective",
    "career objective", "career goals", "brief",
    "giới thiệu", "giới thiệu bản thân", "về tôi", "tóm tắt", "mục tiêu",
    "mục tiêu nghề nghiệp",
  ],
  experience: [
    "experience", "experiences", "work experience", "work experiences",
    "professional experience", "relevant experience", "employment",
    "employment history", "employment record", "work history",
    "career history", "career journey", "hành trình nghề nghiệp",
    "kinh nghiệm", "kinh nghiệm làm việc", "quá trình làm việc",
    "kinh nghiệm nghề nghiệp",
  ],
  education: [
    "education", "academic background", "academic journey", "educational background",
    "học vấn", "trình độ học vấn", "quá trình học tập", "giáo dục",
    "trình độ chuyên môn",
  ],
  skills: [
    "skills", "technical skills", "key skills", "core skills", "soft skills",
    "professional skills", "skills summary", "toolbox", "technologies", "tech stack",
    "languages",
    "kỹ năng", "kĩ năng", "các kỹ năng", "kỹ năng chuyên môn", "kỹ năng mềm",
    "ngoại ngữ",
  ],
  projects: [
    "project", "projects", "personal project", "personal projects",
    "academic project", "project experiences", "portfolio", "academic projects", "selected projects",
    "side projects", "key projects", "project experience",
    "kinh nghiệm dự án", "kinh nghiệm làm dự án", "dự án thực tế",
    "dự án học tập", "dự án đã thực hiện", "các dự án đã thực hiện",
    "dự án", "dự án cá nhân", "các dự án", "dự án nổi bật", "dự án tiêu biểu",
    "dự án đã tham gia", "đồ án",
  ],
  other: [
    "certifications", "certificates", "certification", "awards",
    "honors and awards", "honors awards", "achievements", "activities",
    "extracurricular activities", "volunteer experience", "volunteering",
    "interests", "hobbies", "references", "publications",
    "chứng chỉ", "giải thưởng", "danh hiệu và giải thưởng", "thành tích",
    "hoạt động", "hoạt động ngoại khóa", "sở thích", "người tham chiếu",
    "người giới thiệu", "thông tin thêm",
    "bằng cấp", "bằng cấp và chứng chỉ",
  ],
};

const SECTIONS = Object.entries(KEYWORDS) as [SectionName, string[]][];

/** Words that identify a section inside a longer heading. */
const CORE_WORDS: [SectionName, RegExp][] = [
  ["contact", /contact|liên hệ/],
  ["summary", /summary|objective|about me|mục tiêu|giới thiệu/],
  ["experience", /experience|employment|kinh nghiệm/],
  ["education", /education|học vấn/],
  ["skills", /skills?(?!\p{L})|k[ỹĩ] năng/u],
  ["projects", /projects?(?!\p{L})|dự án|đồ án/u],
  ["other", /certificat|award|activit|chứng chỉ|giải thưởng|hoạt động/],
];

/** Drops numbering such as "3." or "III.". */
function cleanHeading(text: string) {
  return text.normalize("NFC").replace(/^\s*(?:\d+|[IVX]+)[.):]\s*/, "");
}

/** Keeps letters only, so "E D U C A T I O N :" equals "education". */
function compact(text: string) {
  return cleanHeading(text).toLowerCase().replace(/[^\p{L}]/gu, "");
}

const EXACT = new Map(
  SECTIONS.flatMap(([name, words]) =>
    words.map((word) => [compact(word), name] as const),
  ),
);

/** The size of most of the text. */
export function findBodySize(lines: TextLine[]): number {
  const lengths = new Map<number, number>();
  for (const line of lines) {
    const size = Math.round(line.size * 2) / 2;
    lengths.set(size, (lengths.get(size) ?? 0) + lineText(line).length);
  }
  return [...lengths].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

function findExact(line: TextLine): SectionName | null {
  const text = lineText(line);
  if (text.length > 60) return null;
  // The wrapped end of a sentence can be a single word, such as "experience".
  if (line.continues && /^\p{Ll}/u.test(text)) return null;
  return EXACT.get(compact(text)) ?? null;
}

/** The section whose word comes first: "Projects and activities" is projects. */
function findCoreWord(text: string): SectionName | null {
  const lower = cleanHeading(text).toLowerCase();
  let first: { name: SectionName; index: number } | null = null;
  for (const [name, pattern] of CORE_WORDS) {
    const index = lower.search(pattern);
    if (index >= 0 && (!first || index < first.index)) first = { name, index };
  }
  return first?.name ?? null;
}

function isUpperCase(text: string) {
  return text === text.toUpperCase() && /\p{L}/u.test(text);
}

/**
 * Finds the headings of a CV in two passes. The first knows common wordings.
 * The second looks at how those headings are styled, and accepts other lines
 * with the same style.
 */
export function findHeadings(lines: TextLine[]): Map<TextLine, SectionName> {
  const bodySize = findBodySize(lines);
  const styleOf = (line: TextLine) =>
    [Math.round(line.size), line.emphasized, isUpperCase(lineText(line))].join();

  const headings = new Map<TextLine, SectionName>();
  const styles = new Map<string, number>();
  for (const line of lines) {
    const name = findExact(line);
    if (!name) continue;
    headings.set(line, name);
    styles.set(styleOf(line), (styles.get(styleOf(line)) ?? 0) + 1);
  }

  for (const line of lines) {
    const text = lineText(line);
    const isLarge = line.size > bodySize * 1.1;
    // Bold alone is not enough, because job titles are often bold as well.
    const stands = isLarge || (line.emphasized && isUpperCase(text));
    if (
      headings.has(line) ||
      !stands ||
      line.bullet ||
      line.continues ||
      text.length > 60 ||
      /\d{4}|[@|]/.test(text) ||
      JOB_TITLE.test(text)
    ) {
      continue;
    }

    const sameStyle = styles.get(styleOf(line)) ?? 0;
    // Allows "University Projects", but only when it looks like the others.
    if (ORGANIZATION.test(text) && !(isLarge && sameStyle > 0)) continue;

    const name = findCoreWord(text);
    if (name && (sameStyle > 0 || line.emphasized)) headings.set(line, name);
    // An unknown heading still ends the section above it.
    else if (!name && sameStyle >= 2 && isLarge) headings.set(line, "other");
  }

  // Keep the order of the page.
  return new Map(
    lines.flatMap((line) => {
      const name = headings.get(line);
      return name ? [[line, name] as const] : [];
    }),
  );
}
