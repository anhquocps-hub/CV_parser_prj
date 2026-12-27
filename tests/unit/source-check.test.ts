import { describe, expect, it } from "vitest";
import {
  findMissingLines,
  findMissingValues,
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

  it("reads a sentence that is split over the rows of a table", () => {
    const cv = { ...createEmptyCv(), summary: "Wrote APIs and tests" };
    const lines = [line("2023\tWrote APIs"), line("2024\tand tests")];
    expect(findUnsupportedFields(cv, lines)).toEqual([]);
  });

  it("wants the name of an extra section to be a line of the PDF", () => {
    const lines = [line("06 Outside the job"), line("Won awards at school")];
    const extra = (title: string) => ({
      ...createEmptyCv(),
      extra: [{ id: "1", title, items: ["Won awards at school"] }],
    });
    expect(findUnsupportedFields(extra("Outside the job"), lines)).toEqual([]);
    expect(findUnsupportedFields(extra("awards"), lines)).toEqual([
      "extra.0.title",
    ]);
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

describe("findMissingValues", () => {
  it.each(SAMPLE_NAMES)("finds nothing in the correct %s result", async (name) => {
    const lines = await readSampleLines(name);
    expect(findMissingValues(readExpectedCv(name), lines)).toEqual([]);
  });

  it("finds dates and links, but not email addresses or product names", () => {
    const lines = [
      line("Developer\t10.2024 – 02.2025"),
      line("me@example.com | example.com/me"),
      line("Built with ASP.NET in 2023"),
    ];
    const cv = { ...createEmptyCv(), summary: "From 10/2024. Built in 2023" };
    expect(findMissingValues(cv, lines)).toEqual(["2025-02", "example.com/me"]);
  });
});

describe("findMissingLines", () => {
  it("does not let a headline use up the words of a job title", () => {
    const cv = readExpectedCv("english");
    cv.experience[0].title = "Backend Trainee";
    const lines = [line("Backend, data, platform"), line("Backend Trainee")];
    expect(findMissingLines(cv, lines)).toEqual(["Backend, data, platform"]);
  });

  it("reports a lost text that shares a line with a used one", () => {
    const cv = { ...createEmptyCv(), summary: "Cut response times by half" };
    const lines = [line("IELTS 7.0\tCut response times by half")];
    expect(findMissingLines(cv, lines)).toEqual(["IELTS 7.0"]);
  });
});
