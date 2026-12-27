import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { describe, expect, it } from "vitest";
import { POST as exportPdf } from "@/app/api/export/route";
import { POST as parse } from "@/app/api/parse/route";
import type { Cv } from "@/lib/cv/schema";
import { extractLines } from "@/lib/pdf/extract";
import { lineText } from "@/lib/pdf/lines";
import { readExpectedCv, SAMPLE_NAMES } from "../fixtures/cv";
import { readSampleLines } from "../helpers";

function request(body: unknown) {
  return new Request("http://localhost/api", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function exportLines(cv: Cv, language: "vi" | "en") {
  const response = await exportPdf(request({ cv, language }));
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  return extractLines(
    new Uint8Array(await response.arrayBuffer()),
    getDocument,
  );
}

async function parseLines(lines: unknown): Promise<Cv> {
  const response = await parse(request({ lines, useAi: false }));
  return (await response.json()).cv;
}

describe("PDF to CV to PDF", () => {
  it.each(SAMPLE_NAMES)(
    "keeps every field of the %s sample when the new PDF is read again",
    async (name) => {
      const cv = await parseLines(await readSampleLines(name));
      const language = name === "english" ? "en" : "vi";
      const again = await parseLines(await exportLines(cv, language));
      expect(again).toEqual(readExpectedCv(name));
    },
  );

  it("exports the edited text instead of the original", async () => {
    const cv = await parseLines(await readSampleLines("vietnamese"));
    cv.contact.fullName = "Đặng Thị Quỳnh Như";
    cv.experience[0].company = "Xưởng Gỗ Ưu Việt";
    cv.experience.reverse();
    cv.projects = [];

    const text = (await exportLines(cv, "vi")).map(lineText).join("\n");
    expect(text).toContain("Đặng Thị Quỳnh Như");
    expect(text).toContain("Xưởng Gỗ Ưu Việt");
    expect(text).not.toContain("NGUYỄN VĂN AN");
    expect(text).not.toContain("Hoa Sen");
    expect(text).not.toContain("Dự án");
    expect(text.indexOf("Nhân viên hỗ trợ")).toBeLessThan(
      text.indexOf("Thực tập sinh Backend"),
    );
  });

  it("keeps extra sections when the new PDF is read again", async () => {
    const cv = readExpectedCv("english");
    cv.extra = [
      { id: "extra-1", title: "Certifications", items: ["Cloud Basics", "IELTS 7.0"] },
    ];
    expect(await parseLines(await exportLines(cv, "en"))).toEqual(cv);
  });

  it("keeps every Vietnamese letter", async () => {
    const letters =
      "aàáảãạ ăằắẳẵặ âầấẩẫậ eèéẻẽẹ êềếểễệ iìíỉĩị oòóỏõọ ôồốổỗộ ơờớởỡợ uùúủũụ ưừứửữự yỳýỷỹỵ đ";
    const cv = readExpectedCv("vietnamese");
    cv.summary = `${letters} ${letters.toUpperCase()}`;

    const text = (await exportLines(cv, "vi")).map(lineText).join(" ");
    for (const word of cv.summary.split(" ")) expect(text).toContain(word);
  });

  it("wraps a long link inside the page without changing it", async () => {
    const link = `example.com/${"abcdefgh/".repeat(18)}`;
    const cv = readExpectedCv("english");
    cv.contact.links = [link];

    const lines = await exportLines(cv, "en");
    expect(lines.map(lineText).join("")).toContain(link);
    expect(lines.some((line) => lineText(line) === link)).toBe(false);
  });

  it("continues a long CV on more pages", async () => {
    const cv = readExpectedCv("english");
    cv.experience[0].bullets = Array.from(
      { length: 120 },
      (_, index) => `Finished task number ${index + 1} of the long list.`,
    );
    const text = (await exportLines(cv, "en")).map(lineText).join("\n");
    expect(text).toContain("task number 1 of");
    expect(text).toContain("task number 120 of");
  });

  it("keeps a bullet and its text on the same page", async () => {
    const cv = readExpectedCv("english");
    // Two-line bullets with changing offsets, so that some reach a page end.
    cv.experience = Array.from({ length: 14 }, (_, index) => ({
      ...cv.experience[1],
      id: `job-${index}`,
      bullets: Array.from(
        { length: 6 },
        () => "A sentence that is long enough to need a second line. ".repeat(3),
      ),
    }));
    const texts = (await exportLines(cv, "en")).map(lineText);
    expect(texts).not.toContain("•");
  });

  it("still splits a paragraph that is longer than a page", async () => {
    const cv = readExpectedCv("english");
    cv.experience[0].bullets = [`${"Many words here. ".repeat(500)}The end.`];
    const text = (await exportLines(cv, "en")).map(lineText).join(" ");
    expect(text).toContain("The end.");
  });
});

describe("POST /api/export", () => {
  it.each([["not json"], [{}], [{ cv: {}, language: "vi" }]])(
    "rejects the body %j",
    async (body) => {
      expect((await exportPdf(request(body))).status).toBe(400);
    },
  );

  it("rejects a CV that is far too long", async () => {
    const cv = readExpectedCv("english");
    cv.summary = "a".repeat(200_000);
    const response = await exportPdf(request({ cv, language: "en" }));
    expect(response.status).toBe(413);
  });
});
