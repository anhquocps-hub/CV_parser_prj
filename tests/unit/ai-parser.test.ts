import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseWithAi } from "@/lib/cv/parser/ai-parser";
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
  vi.useRealTimers();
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

  it("sends dates that look like a phone number", async () => {
    fetchMock.mockResolvedValue(geminiResponse(readExpectedCv("english")));
    const lines = [line("Developer\t10.2024 – 02.2025"), line("+84 000 123 401")];
    const { contact } = await parseWithAi(lines, AI);
    const body = String(fetchMock.mock.calls[0][1]?.body);
    expect(body).toContain("10.2024 – 02.2025");
    expect(contact.phone).toBe("+84 000 123 401");
  });

  it("needs a word such as Present for a current entry", async () => {
    const answer = readExpectedCv("english");
    answer.projects[0] = { ...answer.projects[0], endDate: "", isCurrent: true };
    fetchMock.mockResolvedValue(geminiResponse(answer));
    const { projects } = await parseWithAi([line("MetricNest\t2025 Q1")], AI);
    expect(projects[0].isCurrent).toBe(false);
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

  it("keeps extra sections, but drops lines that are already shown", async () => {
    const answer = readExpectedCv("english");
    answer.extra = [
      { id: "1", title: "Awards", items: ["Open Web finalist", answer.summary] },
      { id: "2", title: "About", items: [answer.summary] },
    ];
    fetchMock.mockResolvedValue(geminiResponse(answer));
    const { extra } = await parseWithAi([line("Awards")], AI);
    expect(extra).toEqual([
      { id: "extra-1", title: "Awards", items: ["Open Web finalist"] },
    ]);
  });

  it("does not use a skill as the name of a group", async () => {
    const answer = readExpectedCv("english");
    answer.skills = [
      { id: "1", category: "Python", items: ["Django"] },
      { id: "2", category: "Docker", items: ["Git"] },
      { id: "3", category: "Tools", items: ["Figma"] },
      { id: "4", category: "Redis, MySQL", items: [] },
    ];
    fetchMock.mockResolvedValue(geminiResponse(answer));
    const lines = [line("Python, Django"), line("Docker, Git"), line("Tools: Figma")];
    // The other sections are not in these lines, so only the skills matter.
    const { skills } = await parseWithAi(lines, AI);
    expect(skills.map(({ category, items }) => [category, items])).toEqual([
      ["", ["Python", "Django", "Docker", "Git", "Redis", "MySQL"]],
      ["Tools", ["Figma"]],
    ]);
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
    const lines = await readSampleLines("english");
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const pending = parseCv(lines, AI);
    await vi.runAllTimersAsync();
    const result = await pending;
    expect(result).toMatchObject({
      cv: readExpectedCv("english"),
      source: "rules",
      aiFailed: true,
    });
  });

  describe("when a date is missing from the answer", () => {
    const complete = readExpectedCv("english");
    const incomplete = readExpectedCv("english");
    incomplete.experience[1].startDate = "";

    it("asks once more and names the date", async () => {
      fetchMock
        .mockResolvedValueOnce(geminiResponse(incomplete))
        .mockResolvedValueOnce(geminiResponse(complete));
      const result = await parseCv(await readSampleLines("english"), AI);
      expect(result.cv).toEqual(complete);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const { input } = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
      expect(input).toContain('left out these values of the CV: ["2024-09"]');
    });

    it.each([
      ["is worse", () => geminiResponse({ ...incomplete, projects: [] })],
      ["fails", () => new Response("", { status: 429 })],
    ])("keeps the first answer when the second %s", async (_, second) => {
      fetchMock
        .mockResolvedValueOnce(geminiResponse(incomplete))
        .mockResolvedValueOnce(second());
      const { cv, source } = await parseCv(await readSampleLines("english"), AI);
      expect(source).toBe("ai");
      expect(cv.projects).toEqual(complete.projects);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("asks only once when nothing is missing", async () => {
      fetchMock.mockResolvedValue(geminiResponse(complete));
      await parseCv(await readSampleLines("english"), AI);
      expect(fetchMock).toHaveBeenCalledOnce();
    });
  });

  it("tries again when Gemini is overloaded", async () => {
    const expected = readExpectedCv("english");
    fetchMock
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(geminiResponse(expected));
    const lines = await readSampleLines("english");
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    const pending = parseCv(lines, AI);
    await vi.runAllTimersAsync();
    const result = await pending;
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result).toMatchObject({ source: "ai", aiFailed: false });
  });

  it("falls back to the rules when the network fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const result = await parseCv(await readSampleLines("english"), AI);
    expect(result.source).toBe("rules");
  });
});
