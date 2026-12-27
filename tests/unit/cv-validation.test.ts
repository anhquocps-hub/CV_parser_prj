import { describe, expect, it } from "vitest";
import { createEmptyCv, type Cv } from "@/lib/cv/schema";
import { validateCv } from "@/lib/cv/validation";

function cvWithContact(contact: Partial<Cv["contact"]>): Cv {
  const cv = createEmptyCv();
  cv.contact = { ...cv.contact, fullName: "Nguyễn Văn An", ...contact };
  return cv;
}

function cvWithDates(startDate: string, endDate: string, isCurrent = false) {
  const cv = cvWithContact({});
  cv.experience.push({
    id: "exp-1",
    title: "",
    company: "",
    location: "",
    startDate,
    endDate,
    isCurrent,
    bullets: [],
  });
  return cv;
}

describe("validateCv contact rules", () => {
  it("requires a name", () => {
    expect(validateCv(cvWithContact({ fullName: "  " }))).toHaveProperty([
      "contact.fullName",
    ]);
  });

  it("allows other fields to be empty", () => {
    expect(validateCv(cvWithContact({}))).toEqual({});
  });

  it.each(["an@", "an.example.com", "an @example.com"])(
    "rejects the email %j",
    (email) => {
      expect(validateCv(cvWithContact({ email }))).toEqual({
        "contact.email": "Email không hợp lệ.",
      });
    },
  );

  it.each(["0900 000 001", "+84 900-000-001", "(028) 3800 0000"])(
    "accepts the phone number %j",
    (phone) => {
      expect(validateCv(cvWithContact({ phone }))).toEqual({});
    },
  );

  it.each(["12345", "call me", "1234567890123456"])(
    "rejects the phone number %j",
    (phone) => {
      expect(validateCv(cvWithContact({ phone }))).toHaveProperty([
        "contact.phone",
      ]);
    },
  );

  it("reports which link is wrong", () => {
    const links = ["github.com/an", "https://example.com/a?b=1", "javascript:x"];
    expect(Object.keys(validateCv(cvWithContact({ links })))).toEqual([
      "contact.links.2",
    ]);
  });
});

describe("validateCv date rules", () => {
  it.each([
    ["2024-01", "2024-06"],
    ["2024-06", "2024-06"],
    ["2024-06", "2024"],
    ["2024", "2024-01"],
    ["2024-06", ""],
    ["", "2024-06"],
  ])("accepts %j to %j", (start, end) => {
    expect(validateCv(cvWithDates(start, end))).toEqual({});
  });

  it.each([
    ["2024-06", "2024-05"],
    ["2024-06", "2023"],
    ["2024", "2023-12"],
  ])("rejects %j to %j", (start, end) => {
    expect(validateCv(cvWithDates(start, end))).toEqual({
      "experience.0.endDate": "Ngày kết thúc phải sau hoặc trùng ngày bắt đầu.",
    });
  });

  it("ignores the end date of a current job", () => {
    expect(validateCv(cvWithDates("2024-06", "2023", true))).toEqual({});
  });

  it.each(["2024-13", "06/2024", "24"])("rejects the format %j", (date) => {
    expect(validateCv(cvWithDates(date, ""))).toHaveProperty([
      "experience.0.startDate",
    ]);
  });

  it("reports a date error together with an error in another field", () => {
    const cv = cvWithDates("2024-06", "2024-05");
    cv.contact.email = "wrong";
    expect(Object.keys(validateCv(cv)).sort()).toEqual([
      "contact.email",
      "experience.0.endDate",
    ]);
  });
});
