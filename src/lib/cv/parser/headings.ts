import { lineText, type TextLine } from "@/lib/pdf/lines";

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
    "career objective", "career goals",
    "giới thiệu", "giới thiệu bản thân", "về tôi", "tóm tắt", "mục tiêu",
    "mục tiêu nghề nghiệp",
  ],
  experience: [
    "experience", "experiences", "work experience", "work experiences",
    "professional experience", "relevant experience", "employment",
    "employment history", "work history", "career history",
    "kinh nghiệm", "kinh nghiệm làm việc", "quá trình làm việc",
    "kinh nghiệm nghề nghiệp",
  ],
  education: [
    "education", "academic background", "educational background",
    "học vấn", "trình độ học vấn", "quá trình học tập", "giáo dục",
  ],
  skills: [
    "skills", "technical skills", "key skills", "core skills", "soft skills",
    "professional skills", "skills summary", "technologies", "tech stack",
    "languages",
    "kỹ năng", "kĩ năng", "các kỹ năng", "kỹ năng chuyên môn", "kỹ năng mềm",
    "ngoại ngữ",
  ],
  projects: [
    "projects", "personal projects", "academic projects", "selected projects",
    "side projects", "key projects", "project experience",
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
  ],
};

const SECTIONS = Object.entries(KEYWORDS) as [SectionName, string[]][];

/** Keeps letters only, so "E D U C A T I O N :" equals "education". */
function compact(text: string) {
  return text.normalize("NFC").toLowerCase().replace(/[^\p{L}]/gu, "");
}

const EXACT = new Map(
  SECTIONS.flatMap(([name, words]) =>
    words.map((word) => [compact(word), name] as const),
  ),
);

/** Returns the section a line opens, or null when it is not a heading. */
export function findHeading(
  line: TextLine,
  bodySize: number,
): SectionName | null {
  const text = lineText(line);
  if (text.length > 60 || line.bullet || line.continues) return null;

  const exact = EXACT.get(compact(text));
  if (exact) return exact;

  // Other wording, such as "Education and training", must also look like one.
  const isUpperCase = text === text.toUpperCase() && /\p{L}/u.test(text);
  const style =
    Number(line.size > bodySize * 1.1) +
    Number(line.emphasized) +
    Number(isUpperCase);
  if (style < 2 || /[.,\d]/.test(text)) return null;

  const lower = text.toLowerCase();
  const match = SECTIONS.find(([, words]) =>
    words.some((word) => lower.startsWith(`${word} `)),
  );
  return match?.[0] ?? null;
}
