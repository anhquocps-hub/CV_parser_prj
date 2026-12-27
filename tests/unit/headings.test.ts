import { describe, expect, it } from "vitest";
import { findHeadings } from "@/lib/cv/parser/headings";
import type { TextLine } from "@/lib/pdf/lines";
import { line } from "../helpers";

const LARGE = { size: 14, emphasized: true };

/** Finds a heading in a CV that also has body text and two known headings. */
function find(text: string, style: Partial<TextLine> = {}, known = LARGE) {
  const target = line(text, style);
  return findHeadings([
    line("Work Experience", known),
    line("Education", known),
    line("A long line of normal text, so that the body size is clear."),
    target,
  ]).get(target);
}

describe("findHeadings", () => {
  it.each([
    ["KINH NGHIỆM LÀM VIỆC", "experience"],
    ["E D U C A T I O N", "education"],
    ["Kỹ năng:", "skills"],
    ["Chứng chỉ", "other"],
    ["Project", "projects"],
    ["III. DỰ ÁN", "projects"],
    ["Dự án học tập", "projects"],
  ])("knows %j without any style", (text, expected) => {
    expect(find(text)).toBe(expected);
  });

  it.each([
    ["Notable Projects", "projects"],
    ["University Projects", "projects"],
    ["Dự án & Hoạt động", "projects"],
    ["Education and training", "education"],
  ])("recognises %j by its style", (text, expected) => {
    expect(find(text)).toBeUndefined();
    expect(find(text, LARGE)).toBe(expected);
  });

  it("recognises upper-case bold headings of normal size", () => {
    const bold = { size: 10, emphasized: true };
    expect(find("NOTABLE PROJECTS", bold, bold)).toBe("projects");
  });

  it("ends a section at an unknown heading with the same style", () => {
    expect(find("Things I made", LARGE)).toBe("other");
  });

  it.each([
    ["I have 3 years of experience.", {}],
    ["Skills: Java, SQL", {}],
    ["experience", { continues: true }],
    ["Project Manager", LARGE],
    ["Dự án Quản lý Thư viện", { emphasized: true }],
  ])("does not mistake %j for a heading", (text, style) => {
    expect(find(text, style)).toBeUndefined();
  });
});
