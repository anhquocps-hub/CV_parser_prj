import { describe, expect, it } from "vitest";
import {
  checkFile,
  formatFileSize,
  hasPdfSignature,
  MAX_FILE_BYTES,
} from "@/lib/upload/file-rules";

describe("checkFile", () => {
  it.each([
    ["cv.pdf", 1000, null],
    ["CV.PDF", MAX_FILE_BYTES, null],
    ["cv.pdf", MAX_FILE_BYTES + 1, "too-large"],
    ["cv.docx", 1000, "not-pdf"],
    ["pdf", 1000, "not-pdf"],
  ])("checks %s with %i bytes", (name, size, expected) => {
    expect(checkFile({ name, size })).toBe(expected);
  });
});

describe("hasPdfSignature", () => {
  const encode = (text: string) => new TextEncoder().encode(text);

  it("accepts a PDF and rejects a renamed file", () => {
    expect(hasPdfSignature(encode("%PDF-1.7 ..."))).toBe(true);
    expect(hasPdfSignature(encode("PK a Word document"))).toBe(false);
  });
});

describe("formatFileSize", () => {
  it.each([
    [10, "1 KB"],
    [63_640, "62 KB"],
    [MAX_FILE_BYTES, "5 MB"],
    [1.5 * 1024 * 1024, "1,5 MB"],
  ])("formats %d bytes as %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});
