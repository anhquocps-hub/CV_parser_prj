import { describe, expect, it } from "vitest";
import { createEmptyCv } from "@/lib/cv/schema";
import { buildLayout } from "@/lib/export/layout";
import { readExpectedCv } from "../fixtures/cv";

const job = {
  id: "experience-1",
  title: "Developer",
  company: "Initech",
  location: "Huế",
  startDate: "2024-06",
  endDate: "",
  isCurrent: true,
  bullets: ["Built an API", " "],
};

describe("buildLayout", () => {
  it("shows the sections in a fixed order", () => {
    const { name, sections } = buildLayout(readExpectedCv("english"), "en");
    expect(name).toBe(readExpectedCv("english").contact.fullName);
    expect(sections.map((section) => section.title)).toEqual([
      "Summary",
      "Experience",
      "Education",
      "Skills",
      "Projects",
    ]);
  });

  it("leaves out sections, entries and lines without content", () => {
    const cv = createEmptyCv();
    cv.experience = [
      job,
      { ...job, id: "new", title: "", company: "", location: "", bullets: [] },
    ];
    cv.experience[1].startDate = "";
    const { sections } = buildLayout(cv, "vi");
    expect(sections.map((section) => section.key)).toEqual(["experience"]);
    expect(sections[0].entries).toEqual([
      {
        id: "experience-1",
        title: "Developer",
        dates: "06/2024 – Hiện tại",
        subtitle: "Initech, Huế",
        link: "",
        bullets: ["Built an API"],
      },
    ]);
  });

  it("uses the company as the title when there is no job title", () => {
    const cv = createEmptyCv();
    cv.experience = [{ ...job, title: "" }];
    const [entry] = buildLayout(cv, "en").sections[0].entries;
    expect(entry).toMatchObject({
      title: "Initech",
      subtitle: "Huế",
      dates: "06/2024 – Present",
    });
  });

  it("does not show unplaced text", () => {
    const cv = { ...createEmptyCv(), unclassified: ["Awards"] };
    expect(buildLayout(cv, "en")).toEqual({
      name: "",
      details: "",
      links: [],
      sections: [],
    });
  });
});
