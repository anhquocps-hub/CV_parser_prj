import { lineText, type TextLine } from "@/lib/pdf/lines";
import { createEmptyCv, type Cv } from "../schema";
import { EMAIL, PHONE, parseContact } from "./contact";
import { parseEducation, parseExperience, parseProjects } from "./entries";
import { findBodySize, findHeadings, type SectionName } from "./headings";
import { parseSkills } from "./skills";

interface Section {
  name: SectionName | "header";
  heading: string;
  lines: TextLine[];
}

const PAGE_NUMBER = /^(?:page|trang)?\s*\d+\s*(?:\/|of)\s*\d+$/i;
const GENERAL_SKILLS = /skill|tech|kỹ năng|kĩ năng/i;

export function splitSections(lines: TextLine[]): Section[] {
  const headings = findHeadings(lines);
  const sections: Section[] = [{ name: "header", heading: "", lines: [] }];
  for (const line of lines) {
    if (PAGE_NUMBER.test(lineText(line))) continue;
    const name = headings.get(line);
    if (name) sections.push({ name, heading: lineText(line), lines: [] });
    else sections.at(-1)!.lines.push(line);
  }
  return sections;
}

/** The name is the largest text of the CV, or else its first line. */
function takeName(sections: Section[], bodySize: number): string {
  const canBeName = (line: TextLine) => {
    const text = lineText(line);
    return text.length <= 50 && !/\d/.test(text) && !EMAIL.test(text);
  };
  const lines = sections.flatMap((section) => section.lines).filter(canBeName);
  const largest = lines.reduce<TextLine | undefined>(
    (best, line) => (!best || line.size > best.size ? line : best),
    undefined,
  );
  const name =
    largest && largest.size > bodySize * 1.2
      ? largest
      : sections[0].lines.find(canBeName);
  if (!name) return "";

  for (const section of sections) {
    section.lines = section.lines.filter((line) => line !== name);
  }
  return lineText(name).replace(/^họ (?:và )?tên\s*:\s*/i, "");
}

function joinParagraph(lines: TextLine[]): string {
  return lines
    .map((line, index) => {
      const separator = index === 0 ? "" : line.bullet ? "\n" : " ";
      return separator + lineText(line);
    })
    .join("");
}

/** One text per line, with wrapped lines put back together. */
function joinWrapped(lines: TextLine[]): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const text = lineText(line);
    if (line.continues && items.length > 0) items[items.length - 1] += ` ${text}`;
    else items.push(text);
  }
  return items;
}

export function parseWithRules(lines: TextLine[]): Cv {
  const cv = createEmptyCv();
  const sections = splitSections(lines);
  cv.contact.fullName = takeName(sections, findBodySize(lines));

  const linesOf = (...names: Section["name"][]) =>
    sections
      .filter((section) => names.includes(section.name))
      .flatMap((section) => section.lines);

  const { contact, rest } = parseContact(linesOf("header", "contact"));
  Object.assign(cv.contact, contact);

  cv.summary = joinParagraph(linesOf("summary"));
  for (const text of rest) {
    // Some CVs open with a paragraph that has no heading.
    if (!cv.summary && text.length > 80) cv.summary = text;
    else cv.unclassified.push(text);
  }

  cv.experience = parseExperience(linesOf("experience"));
  cv.education = parseEducation(linesOf("education"));
  cv.projects = parseProjects(linesOf("projects"));
  cv.skills = sections
    .filter((section) => section.name === "skills")
    .flatMap(({ heading, lines }) =>
      parseSkills(lines, GENERAL_SKILLS.test(heading) ? "" : heading),
    )
    .map((group, index) => ({ id: `skills-${index + 1}`, ...group }));

  cv.extra = sections
    .filter(({ name, lines }) => name === "other" && lines.length > 0)
    .map(({ heading, lines }, index) => ({
      id: `extra-${index + 1}`,
      title: heading,
      items: joinWrapped(lines),
    }));

  // Contact details can also sit at the bottom of the page.
  const allText = lines.map(lineText);
  cv.contact.email ||= allText.join("\n").match(EMAIL)?.[0] ?? "";
  cv.contact.phone ||= allText.join("\n").match(PHONE)?.[0] ?? "";
  return cv;
}
