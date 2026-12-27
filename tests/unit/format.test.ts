import { describe, expect, it } from "vitest";
import { formatDate, formatDateRange, parseDateInput } from "@/lib/cv/format";

describe("formatDateRange", () => {
  it.each([
    ["2025-06", "", true, "06/2025 – Hiện tại"],
    ["2024-01", "2024-06", false, "01/2024 – 06/2024"],
    ["2020", "2024", false, "2020 – 2024"],
    ["", "2022", false, "2022"],
    ["2022", "", false, "2022"],
    ["", "", false, ""],
  ])("formats %j to %j (current: %j)", (startDate, endDate, isCurrent, text) => {
    expect(formatDateRange({ startDate, endDate, isCurrent })).toBe(text);
  });
});

describe("parseDateInput", () => {
  it.each([
    ["06/2025", "2025-06"],
    ["6/2025", "2025-06"],
    ["2025", "2025"],
    ["06/20", "06/20"],
    ["13/2025", "13/2025"],
    ["6-2025", "6-2025"],
    ["", ""],
  ])("reads %j as %j", (text, expected) => {
    expect(parseDateInput(text)).toBe(expected);
  });

  it("shows unfinished text exactly as typed", () => {
    for (const text of ["0", "06/", "06/20", "6-2025"]) {
      expect(formatDate(parseDateInput(text))).toBe(text);
    }
  });
});

describe("a range that starts and ends in the same year", () => {
  it("shows the year once", () => {
    const range = { startDate: "2023", endDate: "2023", isCurrent: false };
    expect(formatDateRange(range)).toBe("2023");
  });
});
