import { formatDateRange } from "@/lib/cv/format";
import type { Cv, SkillGroup } from "@/lib/cv/schema";
import { prepareCv, type CvLanguage } from "./prepare";

const TITLES = {
  vi: {
    summary: "Giới thiệu",
    experience: "Kinh nghiệm làm việc",
    education: "Học vấn",
    skills: "Kỹ năng",
    projects: "Dự án",
    present: "Hiện tại",
    role: "Vai trò",
    extra: "Khác",
  },
  en: {
    summary: "Summary",
    experience: "Experience",
    education: "Education",
    skills: "Skills",
    projects: "Projects",
    present: "Present",
    role: "Role",
    extra: "Other",
  },
};

export interface LayoutEntry {
  id: string;
  title: string;
  dates: string;
  subtitle: string;
  link: string;
  bullets: string[];
}

type MainKey = "summary" | "experience" | "education" | "skills" | "projects";

/** Uses only one of `text`, `entries`, `groups` and `items`. */
export interface LayoutSection {
  key: MainKey | `extra-${string}`;
  title: string;
  text: string;
  entries: LayoutEntry[];
  groups: SkillGroup[];
  items: string[];
}

export interface CvLayout {
  name: string;
  details: string;
  links: string[];
  /** Only sections with content, in the order they are shown. */
  sections: LayoutSection[];
}

/**
 * Decides what the new CV shows and in which order. The PDF and the preview
 * both draw this, so their content is always the same.
 */
export function buildLayout(source: Cv, language: CvLanguage): CvLayout {
  const cv = prepareCv(source);
  const titles = TITLES[language];
  const datesOf = (range: Parameters<typeof formatDateRange>[0]) =>
    formatDateRange(range, titles.present);
  const section = (
    key: LayoutSection["key"],
    content: Partial<LayoutSection>,
  ): LayoutSection => ({
    key,
    title: "",
    text: "",
    entries: [],
    groups: [],
    items: [],
    ...content,
  });

  const sections = [
    section("summary", { title: titles.summary, text: cv.summary }),
    section("experience", {
      title: titles.experience,
      entries: cv.experience.map((job) => ({
        id: job.id,
        title: job.title || job.company,
        dates: datesOf(job),
        subtitle: [job.title && job.company, job.location]
          .filter(Boolean)
          .join(", "),
        link: "",
        bullets: job.bullets,
      })),
    }),
    section("education", {
      title: titles.education,
      entries: cv.education.map((entry) => ({
        id: entry.id,
        title: entry.school || entry.degree,
        dates: datesOf(entry),
        subtitle: entry.school && entry.degree,
        link: "",
        bullets: entry.details,
      })),
    }),
    section("skills", { title: titles.skills, groups: cv.skills }),
    section("projects", {
      title: titles.projects,
      entries: cv.projects.map((project) => ({
        id: project.id,
        title: project.name || project.role,
        dates: datesOf(project),
        subtitle:
          project.name && project.role
            ? `${titles.role}: ${project.role}`
            : "",
        link: project.link,
        bullets: project.bullets,
      })),
    }),
    ...cv.extra.map(({ id, title, items }) =>
      section(`extra-${id}`, { title: title || titles.extra, items }),
    ),
  ];

  const { fullName, email, phone, location, links } = cv.contact;
  return {
    name: fullName,
    details: [email, phone, location].filter(Boolean).join("  |  "),
    links,
    sections: sections.filter(
      ({ text, entries, groups, items }) =>
        text !== "" || [entries, groups, items].some((list) => list.length > 0),
    ),
  };
}
