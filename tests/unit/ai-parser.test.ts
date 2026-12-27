import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseCv } from "@/lib/cv/parser/parse-cv";
import { readExpectedCv } from "../fixtures/cv";
import { geminiResponse, line, readSampleLines } from "../helpers";

const AI = { apiKey: "test-key", model: "test-model" };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("parseCv", () => {
  it("does not call the AI without a config", async () => {
    const result = await parseCv(await readSampleLines("english"), null);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toMatchObject({ source: "rules", aiFailed: false });
  });

  it("uses the answer of the AI and fills in email and phone", async () => {
    const expected = readExpectedCv("english");
    fetchMock.mockResolvedValue(geminiResponse(expected));

    const result = await parseCv(await readSampleLines("english"), AI);
    expect(result).toEqual({
      cv: expected,
      source: "ai",
      aiFailed: false,
      needsReview: [],
    });
  });

  it("never sends the email or phone number", async () => {
    fetchMock.mockResolvedValue(geminiResponse(readExpectedCv("vietnamese")));
    await parseCv(await readSampleLines("vietnamese"), AI);

    const body = String(fetchMock.mock.calls[0][1]?.body);
    expect(body).toContain("NGUYỄN VĂN AN");
    expect(body).not.toContain("nguyenvanan@example.com");
    expect(body).not.toContain("0900 000 002");
  });

  it("marks values that are not in the PDF", async () => {
    const invented = readExpectedCv("english");
    invented.experience[0].company = "Invented Corporation";
    invented.experience[1].startDate = "1999-01";
    fetchMock.mockResolvedValue(geminiResponse(invented));

    const result = await parseCv(await readSampleLines("english"), AI);
    expect(result.needsReview).toEqual([
      "experience.0.company",
      "experience.1.startDate",
    ]);
  });

  it("keeps lines that the AI left out", async () => {
    const incomplete = readExpectedCv("english");
    incomplete.projects = [];
    fetchMock.mockResolvedValue(geminiResponse(incomplete));

    const { cv } = await parseCv(await readSampleLines("english"), AI);
    expect(cv.unclassified).toContain(
      "Wrote 60 unit tests and set up continuous integration.",
    );
  });

  it("keeps the date of a line that the AI left out", async () => {
    fetchMock.mockResolvedValue(geminiResponse(readExpectedCv("english")));
    const lines = [...(await readSampleLines("english")), line("TOEIC 800 (2021)")];
    const { cv } = await parseCv(lines, AI);
    expect(cv.unclassified).toEqual(["TOEIC 800 (2021)"]);
  });

  it("trusts an end date more than the current flag", async () => {
    const answer = readExpectedCv("english");
    answer.education[0].isCurrent = true;
    fetchMock.mockResolvedValue(geminiResponse(answer));
    const { cv } = await parseCv(await readSampleLines("english"), AI);
    expect(cv.education[0].isCurrent).toBe(false);
  });

  it.each([
    ["an overloaded server", () => new Response("", { status: 503 })],
    ["an answer with the wrong shape", () => geminiResponse({ contact: {} })],
    ["an answer that is not JSON", () => new Response("oops")],
  ])("falls back to the rules after %s", async (_, response) => {
    fetchMock.mockResolvedValue(response());
    const result = await parseCv(await readSampleLines("english"), AI);
    expect(result).toMatchObject({
      cv: readExpectedCv("english"),
      source: "rules",
      aiFailed: true,
    });
  });

  it("falls back to the rules when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const result = await parseCv(await readSampleLines("english"), AI);
    expect(result.source).toBe("rules");
  });
});
