import { describe, expect, it } from "vitest";
import { parseWithRules } from "@/lib/cv/parser/rule-parser";
import { readExpectedCv, SAMPLE_NAMES } from "../fixtures/cv";
import { line, readSampleLines } from "../helpers";

const heading = (text: string) => line(text, { size: 14, emphasized: true });

describe("parseWithRules", () => {
  it.each(SAMPLE_NAMES)("reads every field of the %s sample", async (name) => {
    expect(parseWithRules(await readSampleLines(name))).toEqual(
      readExpectedCv(name),
    );
  });

  it("returns an empty CV when there are no lines", () => {
    expect(parseWithRules([]).experience).toEqual([]);
  });

  it("keeps sections that the model does not have", () => {
    const cv = parseWithRules([
      line("Lan Tran", { size: 20 }),
      heading("Awards"),
      line("Best student 2023"),
    ]);
    expect(cv.contact.fullName).toBe("Lan Tran");
    expect(cv.extra).toEqual([
      { id: "extra-1", title: "Awards", items: ["Best student 2023"] },
    ]);
  });

  it("separates jobs that have no description", () => {
    const { experience } = parseWithRules([
      heading("Experience"),
      line("Tester"),
      line("Example Company"),
      line("2020 - 2021"),
      line("Developer"),
      line("Sample Studio"),
      line("2021 - 2022"),
    ]);
    expect(
      experience.map((job) => [job.title, job.company, job.startDate]),
    ).toEqual([
      ["Tester", "Example Company", "2020"],
      ["Developer", "Sample Studio", "2021"],
    ]);
  });

  it("reads dates in a column on the left", () => {
    const { experience } = parseWithRules([
      heading("Kinh nghiệm"),
      line("01/2024 - nay\tCông ty Ví Dụ"),
      line("Lập trình viên", { cells: [{ text: "Lập trình viên", x: 200 }] }),
    ]);
    expect(experience).toHaveLength(1);
    expect(experience[0]).toMatchObject({
      title: "Lập trình viên",
      company: "Công ty Ví Dụ",
      startDate: "2024-01",
      isCurrent: true,
    });
  });

  it("does not put projects under education when the heading is unusual", () => {
    const cv = parseWithRules([
      heading("Education"),
      line("Example University"),
      line("2020 - 2024"),
      heading("Notable Projects"),
      line("Chatbot"),
      line("2023 - 2024"),
    ]);
    expect(cv.education.map((entry) => entry.school)).toEqual([
      "Example University",
    ]);
    expect(cv.projects.map((project) => project.name)).toEqual(["Chatbot"]);
  });
});
