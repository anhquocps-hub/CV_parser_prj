import { describe, expect, it } from "vitest";
import { validateCv } from "@/lib/cv/validation";
import { readExpectedCv, readSamplePdf, SAMPLE_NAMES } from "../fixtures/cv";

const MAX_PDF_BYTES = 5 * 1024 * 1024;

describe.each(SAMPLE_NAMES)("sample CV %s", (name) => {
  it("is a PDF within the upload limit", () => {
    const pdf = readSamplePdf(name);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeLessThan(MAX_PDF_BYTES);
  });

  it("has a valid expected result with all six sections filled in", () => {
    const cv = readExpectedCv(name);
    expect(validateCv(cv)).toEqual({});
    expect(cv.contact.email).not.toBe("");
    expect(cv.summary).not.toBe("");
    expect(cv.experience).not.toHaveLength(0);
    expect(cv.education).not.toHaveLength(0);
    expect(cv.skills).not.toHaveLength(0);
    expect(cv.projects).not.toHaveLength(0);
  });
});
