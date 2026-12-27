import { describe, expect, it } from "vitest";
import { formatDateRange } from "@/lib/cv/format";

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
