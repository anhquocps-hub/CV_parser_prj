import { describe, expect, it } from "vitest";
import { findHeading } from "@/lib/cv/parser/headings";
import { line } from "../helpers";

describe("findHeading", () => {
  it.each([
    ["Work Experience", "experience"],
    ["KINH NGHIỆM LÀM VIỆC", "experience"],
    ["E D U C A T I O N", "education"],
    ["Kỹ năng:", "skills"],
    ["Chứng chỉ", "other"],
  ])("recognises %j", (text, expected) => {
    expect(findHeading(line(text), 10)).toBe(expected);
  });

  it("needs heading style for wording it does not know", () => {
    const text = "Education and training";
    expect(findHeading(line(text), 10)).toBeNull();
    expect(findHeading(line(text, { size: 14, emphasized: true }), 10)).toBe(
      "education",
    );
  });

  it.each(["I have 3 years of experience.", "Skills: Java, SQL"])(
    "does not mistake %j for a heading",
    (text) => expect(findHeading(line(text), 10)).toBeNull(),
  );
});
