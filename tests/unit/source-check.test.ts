import { describe, expect, it } from "vitest";
import {
  findMissingLines,
  findUnsupportedFields,
} from "@/lib/cv/parser/source-check";
import { createEmptyCv } from "@/lib/cv/schema";
import { readExpectedCv, SAMPLE_NAMES } from "../fixtures/cv";
import { line, readSampleLines } from "../helpers";

describe("findUnsupportedFields", () => {
  it.each(SAMPLE_NAMES)("accepts the correct %s result", async (name) => {
    const lines = await readSampleLines(name);
    expect(findUnsupportedFields(readExpectedCv(name), lines)).toEqual([]);
  });

  it("notices a changed month", async () => {
    const cv = readExpectedCv("english");
    cv.experience[1].startDate = "2024-10";
    expect(
      findUnsupportedFields(cv, await readSampleLines("english")),
    ).toEqual(["experience.1.startDate"]);
  });

  it.each([
    ["IT", "Riverside University", false],
    ["C#", "Java, C++, Python", false],
    ["C++", "Java, C++, Python", true],
    ["HTML/CSS", "HTML, CSS, Git", true],
  ])("looks for %j in %j", (skill, source, isFound) => {
    const cv = createEmptyCv();
    cv.skills = [{ id: "1", category: "", items: [skill] }];
    expect(findUnsupportedFields(cv, [line(source)])).toEqual(
      isFound ? [] : ["skills.0.items.0"],
    );
  });
});

describe("findMissingLines", () => {
  it("reports a lost text that shares a line with a used one", () => {
    const cv = { ...createEmptyCv(), summary: "Cut response times by half" };
    const lines = [line("IELTS 7.0\tCut response times by half")];
    expect(findMissingLines(cv, lines)).toEqual(["IELTS 7.0"]);
  });
});
