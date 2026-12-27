import { describe, expect, it } from "vitest";
import { createEmptyCv } from "@/lib/cv/schema";
import {
  detectLanguage,
  exportFileName,
  findUnprintable,
  prepareCv,
} from "@/lib/export/prepare";
import { readExpectedCv, SAMPLE_NAMES } from "../fixtures/cv";

describe("prepareCv", () => {
  it.each(SAMPLE_NAMES)("does not change the clean %s sample", (name) => {
    const cv = readExpectedCv(name);
    expect(prepareCv(cv)).toEqual(cv);
  });

  it("removes blank lines, empty entries and unplaced text", () => {
    const cv = readExpectedCv("english");
    cv.experience[0].bullets = ["", "  Kept  ", " "];
    cv.projects = [
      { ...cv.projects[0], name: " ", link: "", bullets: [""], startDate: "", endDate: "" },
    ];
    cv.skills[0].items = [""];
    cv.unclassified = ["Not placed"];

    const result = prepareCv(cv);
    expect(result.experience[0].bullets).toEqual(["Kept"]);
    expect(result.projects).toEqual([]);
    expect(result.skills.map((group) => group.category)).toEqual(["Tools"]);
    expect(result.unclassified).toEqual([]);
  });
});

describe("characters the PDF font lacks", () => {
  it("replaces known symbols and removes the rest", () => {
    const cv = readExpectedCv("vietnamese");
    cv.summary = "🚀 Thiết kế → lập trình ✓ 日本 Giá: 5 ₫";
    expect(prepareCv(cv).summary).toBe("Thiết kế -> lập trình • Giá: 5 ₫");
    expect(findUnprintable(cv)).toEqual(["🚀", "日", "本"]);
  });

  it.each(SAMPLE_NAMES)("finds none in the %s sample", (name) => {
    expect(findUnprintable(readExpectedCv(name))).toEqual([]);
  });
});

describe("detectLanguage", () => {
  it.each([
    ["english", "en"],
    ["vietnamese", "vi"],
    ["two-column", "vi"],
  ] as const)("detects the %s sample as %s", (name, expected) => {
    expect(detectLanguage(readExpectedCv(name))).toBe(expected);
  });

  it("ignores a Vietnamese name in an English CV", () => {
    const cv = readExpectedCv("english");
    cv.contact.fullName = "Nguyễn Văn An";
    expect(detectLanguage(cv)).toBe("en");
  });

  it("uses Vietnamese for an empty CV", () => {
    expect(detectLanguage(createEmptyCv())).toBe("vi");
  });
});

describe("exportFileName", () => {
  it.each([
    ["Nguyễn Văn An", "CV - Nguyễn Văn An.pdf"],
    ["A/B: C?", "CV - A B C.pdf"],
    ["  ", "CV.pdf"],
  ])("names the file of %j", (name, expected) => {
    expect(exportFileName(name)).toBe(expected);
  });
});
