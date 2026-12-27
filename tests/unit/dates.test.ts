import { describe, expect, it } from "vitest";
import { normalizeDate, takeDateRange } from "@/lib/cv/parser/dates";

describe("normalizeDate", () => {
  it.each([
    ["Jun 2025", "2025-06"],
    ["September 2024", "2024-09"],
    ["6/2025", "2025-06"],
    ["15/06/2025", "2025-06"],
    ["Tháng 6 năm 2025", "2025-06"],
    ["2025-06", "2025-06"],
    ["2025", "2025"],
    ["13/2025", "2025"],
    ["soon", ""],
  ])("converts %j to %j", (text, expected) => {
    expect(normalizeDate(text)).toBe(expected);
  });
});

describe("takeDateRange", () => {
  it.each([
    ["Jun 2025 – Present", "2025-06", "", true],
    ["06/2025 - Hiện tại", "2025-06", "", true],
    ["06/2024 đến nay", "2024-06", "", true],
    ["Tháng 1/2024 đến Tháng 6/2024", "2024-01", "2024-06", false],
    ["2020 - 2024", "2020", "2024", false],
    ["2024", "", "2024", false],
  ])("reads %j", (text, startDate, endDate, isCurrent) => {
    expect(takeDateRange(text)).toEqual({
      range: { startDate, endDate, isCurrent },
      rest: "",
    });
  });

  it("returns the text around the dates", () => {
    expect(takeDateRange("Intern (01/2024 - 06/2024)")?.rest).toBe("Intern");
    expect(takeDateRange("Chatbot (2022)")?.rest).toBe("Chatbot");
  });

  it.each(["Reached 2000 users", "Call 0900 000 001", "React"])(
    "ignores %j",
    (text) => expect(takeDateRange(text)).toBeNull(),
  );
});
